# GEO 平台 · ECS 直部部署手册

> 目标：把本平台直接部署到一台云服务器（ECS），不依赖容器平台 / 编排。
> 架构：**前端（Vue 构建产物）→ Nginx 静态托管 + 反向代理 → 后端 Node（3003）→ MongoDB（本机 27017）**
> 适用：Ubuntu 22.04 / 24.04，systemd 托管后端，ECS 自建 MongoDB。

> **一句话部署**：环境装好后，代码已在 `/opt/geo-platform`，只需两条命令：
> ```bash
> sudo bash setup-ecs.sh     # 仅首次：装 Node/Mongo/Nginx/防火墙
> sudo bash deploy-ecs.sh    # 部署应用（配 .env→装驱动→构建→启服务→健康检查）
> ```
> 后续升级：先 `git pull`，再跑一遍 `sudo bash deploy-ecs.sh` 即可。详细分步说明见下文。

---

## 一、前置条件

- 一台 ECS（建议 2 vCPU / 4 GB 起；MongoDB 较吃内存，生产可 4 GB+）。
- 操作系统 Ubuntu 22.04 / 24.04。
- 安全组已放行 **22**（SSH）、**80/443**（HTTP/HTTPS）；**27017 不要放行**（数据库仅本机访问）。
- （可选）一个已解析到 ECS 公网 IP 的域名，用于 HTTPS。

---

## 二、准备运行环境（一键脚本）

把仓库里的 `deploy/setup-ecs.sh` 上传到 ECS 后执行，会自动安装 Node 22 + MongoDB 8 + Nginx、创建运行用户 `geoapp`、开放防火墙：

```bash
sudo bash setup-ecs.sh
```

脚本完成后，ECS 上会有：
- `/opt/geo-platform/` 目录（属主 `geoapp`，放代码用）
- `mongod`、`nginx` 已设为开机自启并启动
- 防火墙仅开放 22/80/443

---

## 三、上传代码到 ECS

任选一种方式，目标目录 `/opt/geo-platform`。

**方式 A：Git 拉取（推荐，便于后续升级）**

```bash
# 在 ECS 上
sudo -u geoapp git clone <你的仓库地址> /opt/geo-platform
sudo chown -R geoapp:geoapp /opt/geo-platform
```

**方式 B：本地 scp / rsync 推送**

```bash
# 在你本地开发机执行
rsync -avz --exclude 'node_modules' --exclude 'dist' --exclude '.git' \
  /d/GEO/geo-platform/ root@<ECS_IP>:/opt/geo-platform/
ssh root@<ECS_IP> 'chown -R geoapp:geoapp /opt/geo-platform'
```

> 注意：`.env`、`node_modules`、`dist` 已被 `.gitignore` 忽略，不会随 git/scp 带入敏感信息与冗余依赖。

---

## 四、后端配置与依赖

### 4.1 配置 `backend/.env`

```bash
sudo -u geoapp cp /opt/geo-platform/backend/.env.example /opt/geo-platform/backend/.env
sudo -u geoapp vim /opt/geo-platform/backend/.env
```

关键项（与 `.env.example` 一致）：

```ini
PORT=3003
NODE_ENV=production

# MongoDB 连接（零依赖驱动与官方驱动都读这个变量）
# ECS 自建、无鉴权、仅本机：
MONGODB_URI=mongodb://127.0.0.1:27017/geo
# 若启用 MongoDB 鉴权（见第九节）：
# MONGODB_URI=mongodb://geo_user:你的密码@127.0.0.1:27017/geo

# 会话密钥：生产务必改成随机长串
SESSION_SECRET=请改成一段随机长字符串

# 大模型（可选；不填则关键词训练走本地规则兜底）
LLM_API_KEY=sk-xxxx
LLM_BASE_URL=https://api.deepseek.com/v1/chat/completions
LLM_MODEL=deepseek-chat
```

### 4.2 安装后端依赖

**推荐（生产稳定、支持 MongoDB 鉴权）：安装官方驱动**
`db.js` 的 `init()` 会优先使用官方 `mongodb` 驱动（连接池、SCRAM 鉴权），不可用时才退回零依赖 `mongo-lite`。

```bash
cd /opt/geo-platform/backend
sudo -u geoapp npm install mongodb
```

> 若 ECS 无法联网安装，可跳过此步，后端会自动用零依赖 `mongo-lite` 直连 127.0.0.1:27017（此时 MongoDB 不能开启鉴权，靠 bindIp + 防火墙隔离）。

---

## 五、构建前端

```bash
cd /opt/geo-platform/frontend
sudo -u geoapp npm install
sudo -u geoapp npm run build      # 产物在 frontend/dist
```

> 前端 `src/api/index.js` 使用相对路径 `/api`，无需配置后端地址——生产环境由 Nginx 反代 `/api` 到后端 3003，部署零改动。

---

## 六、部署后端 systemd 服务

```bash
sudo cp /opt/geo-platform/deploy/geo-backend.service /etc/systemd/system/
sudo systemctl daemon-reload
sudo systemctl enable geo-backend
sudo systemctl start geo-backend
sudo systemctl status geo-backend     # 应显示 active (running)
```

查看日志：`sudo journalctl -u geo-backend -f`

---

## 七、部署 Nginx 反向代理

```bash
sudo cp /opt/geo-platform/deploy/nginx-geo.conf /etc/nginx/sites-available/geo
sudo ln -sf /etc/nginx/sites-available/geo /etc/nginx/sites-enabled/geo
# 若默认站点占用 80 端口，可移除：sudo rm -f /etc/nginx/sites-enabled/default
sudo nginx -t && sudo systemctl reload nginx
```

> 部署要点已在 `nginx-geo.conf` 注释说明：`proxy_pass http://127.0.0.1:3003;` **末尾不要加 `/`**，否则 `/api` 前缀被吞，后端报 404。

---

## 八、启动与验证

```bash
# 1. 后端健康检查
curl --noproxy '*' http://127.0.0.1:3003/api/v1/health
# 期望返回：{"status":"ok",...}

# 2. 通过 Nginx（80 端口）访问前端
curl -I http://<ECS_IP>/            # 期望 200，返回 index.html
curl -I http://<ECS_IP>/api/v1/health   # 期望 200，证明反代通
```

浏览器打开 `http://<ECS_IP>/`，用管理员账号 `admin / admin` 登录验证（生产请改密码）。

---

## 九、可选加固

### 9.1 HTTPS（certbot，免费证书）

```bash
sudo apt install -y certbot python3-certbot-nginx
sudo certbot --nginx -d 你的域名
# 按提示完成后，访问 https://你的域名 自动跳转 HTTPS
```

### 9.2 MongoDB 开启鉴权（推荐生产）

```bash
# 1. 进入 mongo，创建管理员与业务库账号
mongosh
> use admin
> db.createUser({ user: "admin", pwd: "强密码", roles: ["root"] })
> use geo
> db.createUser({ user: "geo_user", pwd: "你的密码", roles: ["readWrite"] })
> exit

# 2. 开启鉴权
sudo sed -i 's/^#security:/security:\n  authorization: enabled/' /etc/mongod.conf
# 若原文件无 security 段，直接在文件末尾追加：
# security:
#   authorization: enabled
sudo systemctl restart mongod

# 3. backend/.env 改用带账号的连接串
# MONGODB_URI=mongodb://geo_user:你的密码@127.0.0.1:27017/geo
sudo systemctl restart geo-backend
```

> 零依赖 `mongo-lite` 驱动**不支持** MongoDB 鉴权握手；开启鉴权后务必先 `npm install mongodb` 使用官方驱动。

---

## 十、升级 / 更新流程

```bash
# 1. 拉取最新代码
cd /opt/geo-platform && sudo -u geoapp git pull

# 2. 若有后端依赖变动
cd backend && sudo -u geoapp npm install mongodb

# 3. 重新构建前端
cd ../frontend && sudo -u geoapp npm run build

# 4. 重启后端（Nginx 静态文件已更新，无需重启）
sudo systemctl restart geo-backend
```

---

## 十一、排错 FAQ

| 现象 | 原因 / 排查 |
|------|------|
| 打开页面空白，控制台 `/api/...` 404 | Nginx `proxy_pass` 末尾多了 `/`，按第七节修正 |
| 后端起不来，`Mongo error` | `MONGODB_URI` 填错或 MongoDB 未启动：`systemctl status mongod` |
| 后端 `not authorized` | 开了 MongoDB 鉴权但未装官方驱动：到第四节装 `mongodb` 包 |
| 端口占满 / EADDRINUSE | 旧进程未退出：`sudo lsof -i:3003` 查 PID 后 `kill` |
| 前端刷新子路由 404 | Nginx 缺 `try_files ... /index.html`，已包含在模板中 |
| 静态资源 403 | `/opt/geo-platform` 目录权限：`chown -R geoapp:geoapp` |
| 训练功能不调大模型 | 未配 `LLM_API_KEY`，走本地兜底；去「系统设置 → 模型管理」配置 |
