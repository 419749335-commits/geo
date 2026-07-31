#!/usr/bin/env bash
# ============================================================
# GEO 平台 · ECS 应用部署脚本（一键）
# 前置：已执行 setup-ecs.sh 装好环境，且代码已在 /opt/geo-platform
# 作用：配置 .env → 装驱动 → 构建前端 → 部署 systemd + Nginx → 健康检查
# 用法（在 ECS 上，root 执行）：
#   sudo bash deploy-ecs.sh
#   sudo PROJECT_DIR=/data/geo bash deploy-ecs.sh   # 代码不在 /opt/geo-platform 时
# 可重复执行（用于升级：先 git pull 再跑本脚本）
# ============================================================
set -euo pipefail

if [[ $EUID -ne 0 ]]; then
  echo "请使用 root 运行：sudo bash deploy-ecs.sh" >&2
  exit 1
fi

PROJECT_DIR="${PROJECT_DIR:-/opt/geo-platform}"
BACKEND_DIR="$PROJECT_DIR/backend"
FRONTEND_DIR="$PROJECT_DIR/frontend"

if [[ ! -d "$PROJECT_DIR" ]]; then
  echo "未找到代码目录 $PROJECT_DIR，请先上传代码（见 DEPLOY.md 第三节）。" >&2
  exit 1
fi

echo "==> 项目目录：$PROJECT_DIR"

# ---------- 1. 后端 .env 配置 ----------
echo "==> [1/6] 配置 backend/.env"
if [[ ! -f "$BACKEND_DIR/.env" ]]; then
  cp "$BACKEND_DIR/.env.example" "$BACKEND_DIR/.env"
  echo "    已从 .env.example 生成 .env"
else
  echo "    .env 已存在，保留现有配置"
fi
# 确保 NODE_ENV=production
if ! grep -q '^NODE_ENV=' "$BACKEND_DIR/.env"; then
  echo 'NODE_ENV=production' >> "$BACKEND_DIR/.env"
else
  sed -i 's/^NODE_ENV=.*/NODE_ENV=production/' "$BACKEND_DIR/.env"
fi
# 若 SESSION_SECRET 还是占位值或缺失，自动生成随机串
if ! grep -q '^SESSION_SECRET=..' "$BACKEND_DIR/.env" || grep -q 'SESSION_SECRET=请改成' "$BACKEND_DIR/.env"; then
  RAND=$(openssl rand -hex 24 2>/dev/null || head -c 48 /dev/urandom | tr -dc 'a-zA-Z0-9')
  if grep -q '^SESSION_SECRET=' "$BACKEND_DIR/.env"; then
    sed -i "s/^SESSION_SECRET=.*/SESSION_SECRET=$RAND/" "$BACKEND_DIR/.env"
  else
    echo "SESSION_SECRET=$RAND" >> "$BACKEND_DIR/.env"
  fi
  echo "    已自动生成 SESSION_SECRET"
fi
chown geoapp:geoapp "$BACKEND_DIR/.env"

# ---------- 2. 安装官方 MongoDB 驱动（生产稳定 + 支持鉴权）----------
echo "==> [2/6] 安装官方 mongodb 驱动"
cd "$BACKEND_DIR"
if sudo -u geoapp npm install mongodb >/dev/null 2>&1; then
  echo "    mongodb 驱动已安装"
else
  echo "    ⚠️ 安装官方驱动失败（可能 ECS 未联网），将退回零依赖 mongo-lite（此时 MongoDB 不能开鉴权）"
fi

# ---------- 3. 构建前端 ----------
echo "==> [3/6] 构建前端（npm install + build）"
cd "$FRONTEND_DIR"
sudo -u geoapp npm install
sudo -u geoapp npm run build
echo "    前端产物：$(ls -d dist 2>/dev/null && echo OK || echo 'dist 缺失！')"

# ---------- 4. 部署 systemd 服务 ----------
echo "==> [4/6] 部署后端 systemd 服务"
cp "$PROJECT_DIR/deploy/geo-backend.service" /etc/systemd/system/
systemctl daemon-reload
systemctl enable geo-backend
systemctl restart geo-backend
sleep 2
systemctl is-active --quiet geo-backend && echo "    geo-backend: active (running)" || echo "    ⚠️ geo-backend 未运行，请 journalctl -u geo-backend -n 50 排查"

# ---------- 5. 部署 Nginx 反代 ----------
echo "==> [5/6] 部署 Nginx 配置"
cp "$PROJECT_DIR/deploy/nginx-geo.conf" /etc/nginx/sites-available/geo
ln -sf /etc/nginx/sites-available/geo /etc/nginx/sites-enabled/geo
# 移除默认站点，避免占用 80
if [[ -e /etc/nginx/sites-enabled/default ]]; then
  rm -f /etc/nginx/sites-enabled/default
  echo "    已移除 Nginx 默认站点"
fi
if nginx -t >/dev/null 2>&1; then
  systemctl reload nginx
  echo "    Nginx 配置已生效"
else
  echo "    ⚠️ nginx -t 校验失败，配置未重载，请 nginx -t 查看错误"
fi

# ---------- 6. 健康检查 ----------
echo "==> [6/6] 健康检查"
sleep 2
if curl -s --noproxy '*' http://127.0.0.1:3003/api/v1/health >/dev/null 2>&1; then
  echo "    ✅ 后端健康检查通过：curl http://127.0.0.1:3003/api/v1/health"
else
  echo "    ⚠️ 后端健康检查未通过，请检查：systemctl status geo-backend / mongod"
fi
IP=$(curl -s --noproxy '*' --max-time 3 icanhazip.com 2>/dev/null || echo '<ECS_IP>')
echo ""
echo "=================================================="
echo "部署完成！浏览器访问： http://$IP/"
echo "管理员默认账号：admin / admin（生产请改密码）"
echo "若需 HTTPS：sudo apt install -y certbot python3-certbot-nginx && sudo certbot --nginx -d 你的域名"
echo "=================================================="
