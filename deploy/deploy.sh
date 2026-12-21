#!/usr/bin/env bash
# Публикация кабинета покупателя на общий VPS (nginx + systemd + Let's Encrypt).
#
#   bash deploy/deploy.sh
#
# Переопределяемые переменные:
#   DEPLOY_HOST  — SSH-алиас/хост (по умолчанию aurlab)
#   DEPLOY_DOMAIN — публичный HTTPS-домен (по умолчанию kabinet.135-106-181-179.sslip.io)
#   DEPLOY_EMAIL — e-mail для Let's Encrypt (по умолчанию pozyalov@gmail.com)
#
# Скрипт идемпотентен: базу данных в /opt/hector-cabinet/data не удаляет.
# Для доступа к серверу нужен SSH-ключ из ~/.ssh/config (алиас aurlab).

set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
HOST="${DEPLOY_HOST:-aurlab}"
DOMAIN="${DEPLOY_DOMAIN:-kabinet.135-106-181-179.sslip.io}"
EMAIL="${DEPLOY_EMAIL:-pozyalov@gmail.com}"
CERTBOT_ACCOUNT="${DEPLOY_CERTBOT_ACCOUNT:-}"
APP_DIR="/opt/hector-cabinet/app"
DATA_DIR="/opt/hector-cabinet/data"
SERVICE="hector-cabinet"
VHOST_NAME="hector-cabinet"
PORT="${DEPLOY_PORT:-8137}"

SSH_OPTS=(-o IPQoS=0 -o ConnectTimeout=15 -o ServerAliveInterval=15)
SSH=(ssh "${SSH_OPTS[@]}" "$HOST")

step() { printf '\n\033[1;36m== %s ==\033[0m\n' "$*"; }

step "0. Проверяю доступ к $HOST"
"${SSH[@]}" 'true'

step "1. Сборка и тесты локально"
cd "$ROOT"
if [ ! -d node_modules ]; then npm ci; fi
npm run build
npm test

step "2. Готовлю каталоги на сервере"
"${SSH[@]}" "mkdir -p '$APP_DIR' '$DATA_DIR'"

step "3. Заливаю приложение"
rsync -az -e "ssh ${SSH_OPTS[*]}" "$ROOT/dist/" "$HOST:$APP_DIR/dist/"
scp -q -o IPQoS=0 "$ROOT/package.json" "$ROOT/package-lock.json" "$HOST:$APP_DIR/"
"${SSH[@]}" "set -euo pipefail; cd '$APP_DIR'; npm ci --omit=dev --no-audit --no-fund >/dev/null"
# сиды и учебные PDF: без --delete, существующая база данных не затрагивается
rsync -az -e "ssh ${SSH_OPTS[*]}" "$ROOT/data/seed/" "$HOST:$DATA_DIR/seed/"
rsync -az -e "ssh ${SSH_OPTS[*]}" "$ROOT/data/invoices/" "$HOST:$DATA_DIR/invoices/"
"${SSH[@]}" "chmod -R a+rX '$APP_DIR'"
"${SSH[@]}" "chown -R www-data:www-data '$DATA_DIR'"

step "4. systemd-юнит"
scp -q -o IPQoS=0 "$ROOT/deploy/hector-cabinet.service" "$HOST:/etc/systemd/system/$SERVICE.service"
"${SSH[@]}" "systemctl daemon-reload && systemctl enable '$SERVICE' >/dev/null && systemctl restart '$SERVICE'"
sleep 1
"${SSH[@]}" "systemctl is-active --quiet '$SERVICE' && curl -fsS http://127.0.0.1:$PORT/api/health >/dev/null && echo 'service: ok'"

step "5. nginx и HTTPS"
sed "s/__DOMAIN__/$DOMAIN/g" "$ROOT/deploy/nginx-hector-cabinet.http.conf" > /tmp/hector-cabinet.http.conf
scp -q -o IPQoS=0 /tmp/hector-cabinet.http.conf "$HOST:/etc/nginx/sites-available/$VHOST_NAME"
"${SSH[@]}" "ln -sfn '/etc/nginx/sites-available/$VHOST_NAME' '/etc/nginx/sites-enabled/$VHOST_NAME' && nginx -t && systemctl reload nginx"

if "${SSH[@]}" "test -f '/etc/letsencrypt/live/$DOMAIN/fullchain.pem'"; then
  echo "сертификат уже есть — пропускаю выпуск"
else
  echo "выпускаю сертификат Let's Encrypt для $DOMAIN"
  if [ -z "$CERTBOT_ACCOUNT" ]; then
    # На общем хосте уже есть аккаунты Certbot. Берём первый из acme-v02, чтобы не спрашивать интерактивно.
    CERTBOT_ACCOUNT=$("${SSH[@]}" "ls /etc/letsencrypt/accounts/acme-v02.api.letsencrypt.org/directory 2>/dev/null | head -n1" || true)
  fi
  if [ -n "$CERTBOT_ACCOUNT" ]; then
    "${SSH[@]}" "certbot --nginx -d '$DOMAIN' --non-interactive --agree-tos --redirect --account '$CERTBOT_ACCOUNT'"
  else
    "${SSH[@]}" "certbot --nginx -d '$DOMAIN' --non-interactive --agree-tos --redirect -m '$EMAIL'"
  fi
fi

sed "s/__DOMAIN__/$DOMAIN/g" "$ROOT/deploy/nginx-hector-cabinet.conf" > /tmp/hector-cabinet.conf
scp -q -o IPQoS=0 /tmp/hector-cabinet.conf "$HOST:/etc/nginx/sites-available/$VHOST_NAME"
"${SSH[@]}" "ln -sfn '/etc/nginx/sites-available/$VHOST_NAME' '/etc/nginx/sites-enabled/$VHOST_NAME' && nginx -t && systemctl reload nginx"

step "6. Проверка публичного HTTPS"
for i in 1 2 3 4 5; do
  if curl -fsS --max-time 15 "https://$DOMAIN/api/health" >/dev/null 2>&1; then break; fi
  sleep 2
done
curl -fsS --max-time 20 "https://$DOMAIN/api/health" | head -c 400 || true
echo
echo "Готово: https://$DOMAIN/"
