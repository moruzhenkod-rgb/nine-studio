#!/usr/bin/env bash
# Первичная настройка сервера (Ubuntu/Debian) для Nine Studio.
# Запуск от root:  bash setup-server.sh example.com
# Повторный запуск безопасен: уже сделанные шаги пропускаются, данные и .env не трогаются.
set -euo pipefail

DOMAIN="${1:?Укажите домен: bash setup-server.sh example.com}"
REPO="https://github.com/moruzhenkod-rgb/nine-studio.git"
APP=/opt/nine-studio
DATA=/var/lib/nine-studio

echo "==> Пакеты"
export DEBIAN_FRONTEND=noninteractive
apt-get update -qq
apt-get install -y -qq ca-certificates curl git nginx ufw certbot python3-certbot-nginx >/dev/null

if ! command -v node >/dev/null || [ "$(node -v | cut -d. -f1 | tr -d v)" -lt 22 ]; then
  echo "==> Node.js 22"
  curl -fsSL https://deb.nodesource.com/setup_22.x | bash - >/dev/null
  apt-get install -y -qq nodejs >/dev/null
fi

echo "==> Пользователь и папки"
id ninestudio >/dev/null 2>&1 || useradd --system --home "$DATA" --shell /usr/sbin/nologin ninestudio
mkdir -p "$DATA"
chown -R ninestudio:ninestudio "$DATA"
chmod 750 "$DATA"

echo "==> Код"
if [ -d "$APP/.git" ]; then
  git -C "$APP" pull --ff-only
else
  git clone --depth 1 "$REPO" "$APP"
fi
cd "$APP"
npm ci --omit=dev --no-audit --no-fund >/dev/null

if [ ! -f "$APP/.env" ]; then
  echo "==> Настройки (.env)"
  cat > "$APP/.env" <<EOF
PORT=3000
HOST=127.0.0.1
DATA_DIR=$DATA
SESSION_SECRET=$(openssl rand -hex 32)
TRUST_PROXY=1
COOKIE_SECURE=1
EOF
fi
chown root:ninestudio "$APP/.env"
chmod 640 "$APP/.env"

echo "==> Служба"
cp "$APP/deploy/nine-studio.service" /etc/systemd/system/nine-studio.service
systemctl daemon-reload
systemctl enable --now nine-studio
systemctl restart nine-studio

echo "==> nginx"
if [ ! -f /etc/nginx/sites-available/nine-studio ]; then
  sed "s/DOMAIN/$DOMAIN/g" "$APP/deploy/nginx.conf" > /etc/nginx/sites-available/nine-studio
fi
ln -sf /etc/nginx/sites-available/nine-studio /etc/nginx/sites-enabled/nine-studio
rm -f /etc/nginx/sites-enabled/default
nginx -t
systemctl reload nginx

echo "==> Брандмауэр"
ufw allow OpenSSH >/dev/null
ufw allow 'Nginx Full' >/dev/null
ufw --force enable >/dev/null

echo "==> Готово. Сайт: http://$DOMAIN"
echo "    HTTPS:  certbot --nginx -d $DOMAIN -d www.$DOMAIN"
