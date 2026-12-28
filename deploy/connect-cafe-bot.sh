#!/usr/bin/env bash
# Подключает Telegram-бота к демо-кафе PAUZA. Ключ остаётся только на этом сервере.
set -euo pipefail
ENV_FILE=/srv/nine-studio.env
echo
echo "Вставьте ключ нового бота от @BotFather и нажмите Enter:"
read -r TOKEN
TOKEN="$(printf '%s' "$TOKEN" | tr -d '[:space:]')"
if ! [[ "$TOKEN" =~ ^[0-9]{6,}:[A-Za-z0-9_-]{30,}$ ]]; then echo "Это не похоже на ключ бота. Ничего не изменено."; exit 1; fi
# Адрес с ключом передаём через stdin, чтобы его не было видно в списке процессов
ANSWER="$(printf 'url = "https://api.telegram.org/bot%s/getMe"\n' "$TOKEN" | curl -s -m 15 -K - || true)"
NAME="$(printf '%s' "$ANSWER" | sed -n 's/.*"username":"\([^"]*\)".*/\1/p')"
if [ -z "$NAME" ]; then echo "Telegram не принял ключ. Ничего не изменено."; exit 1; fi
if [ "$NAME" = "ninestudio_admin_bot" ]; then echo "Это бот вашей админки. Для кафе нужен отдельный бот. Ничего не изменено."; exit 1; fi
umask 077
TMP="$(mktemp)"
trap 'rm -f "$TMP"' EXIT
grep -v '^CAFE_BOT_TOKEN=' "$ENV_FILE" > "$TMP" || true
[ -z "$(tail -c1 "$TMP")" ] || echo >> "$TMP"
printf 'CAFE_BOT_TOKEN=%s\n' "$TOKEN" >> "$TMP"
cat "$TMP" > "$ENV_FILE"
cd /srv/nine-studio && docker compose -f deploy/docker-compose.yml up -d 2>/dev/null
echo
echo "Готово! Бот @$NAME подключён к кафе: https://t.me/$NAME"
