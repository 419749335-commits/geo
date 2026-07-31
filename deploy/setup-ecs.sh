#!/usr/bin/env bash
# ============================================================
# GEO 平台 · ECS 环境准备脚本
# 适用系统：Ubuntu 22.04 / 24.04
# 作用：安装 Node 22 + MongoDB 8 + Nginx，创建运行用户 geoapp，开放防火墙
# 用法：sudo bash setup-ecs.sh
# 注意：本脚本只准备「运行环境」，不含代码上传与业务配置（见 DEPLOY.md）
# ============================================================
set -euo pipefail

if [[ $EUID -ne 0 ]]; then
  echo "请使用 root 运行：sudo bash setup-ecs.sh" >&2
  exit 1
fi

export DEBIAN_FRONTEND=noninteractive

# 识别 Ubuntu 版本代号，决定 MongoDB 源
. /etc/os-release
CODENAME="${VERSION_CODENAME,,}"
case "$CODENAME" in
  jammy) MONGO_CODENAME=jammy ;;
  noble) MONGO_CODENAME=noble ;;
  *) MONGO_CODENAME=jammy ;; # 兜底
esac

echo "==> [1/6] 系统更新"
apt-get update -y
apt-get upgrade -y

echo "==> [2/6] 创建运行用户 geoapp（无登录 shell）"
id -u geoapp &>/dev/null || useradd -r -s /usr/sbin/nologin -d /opt/geo-platform geoapp
mkdir -p /opt/geo-platform
chown -R geoapp:geoapp /opt/geo-platform

echo "==> [3/6] 安装 Node.js 22（NodeSource）"
if ! command -v node >/dev/null || [[ "$(node -v)" != v22* ]]; then
  curl -fsSL https://deb.nodesource.com/setup_22.x | bash -
  apt-get install -y nodejs
fi
echo "node: $(node -v)  npm: $(npm -v)"

echo "==> [4/6] 安装 MongoDB 8.0（官方源）"
if ! command -v mongod >/dev/null; then
  curl -fsSL https://pgp.mongodb.com/server-8.0.asc | gpg --dearmor -o /usr/share/keyrings/mongodb-server-8.0.gpg
  echo "deb [ signed-by=/usr/share/keyrings/mongodb-server-8.0.gpg ] https://repo.mongodb.org/apt/ubuntu ${MONGO_CODENAME}/mongodb-org/8.0 multiverse" > /etc/apt/sources.list.d/mongodb-org-8.0.list
  apt-get update -y
  apt-get install -y mongodb-org
fi
systemctl enable mongod
systemctl restart mongod
sleep 3
mongosh --quiet --eval 'db.runCommand({ ping: 1 })' && echo "MongoDB 已就绪" || echo "（MongoDB 未就绪，请稍后 systemctl status mongod 排查）"

echo "==> [5/6] 安装 Nginx"
apt-get install -y nginx
systemctl enable nginx
systemctl restart nginx

echo "==> [6/6] 防火墙（仅开放 22/80/443，数据库不对外）"
if command -v ufw >/dev/null; then
  ufw --force enable
  ufw allow 22/tcp
  ufw allow 80/tcp
  ufw allow 443/tcp
  ufw deny 27017/tcp
  ufw status
fi

echo ""
echo "✅ 环境准备完成！部署目录 /opt/geo-platform 已就绪（属主 geoapp）。"
echo "下一步请参考 deploy/DEPLOY.md："
echo "  1. 上传代码到 /opt/geo-platform（git clone 或 scp）"
echo "  2. 配置 backend/.env、构建前端、部署 systemd 与 nginx"
