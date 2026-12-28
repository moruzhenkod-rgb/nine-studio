#!/usr/bin/env bash
# Автообновление сервера. Запускается таймером nine-studio-deploy.timer раз в минуту.
# Ветку production двигает GitHub Actions, и только когда прошли все тесты.
# Сервер сам забирает новую версию, поэтому ключей от него в GitHub нет.
# Если новая версия не заработала, возвращается прошлая, а неудачная больше не ставится.
set -uo pipefail

REPO=${REPO:-/srv/nine-studio}
DATA=${DATA:-/srv/nine-studio-data}
STATE=${STATE:-/var/lib/nine-studio-deploy}
SITE=${SITE:-https://ninestudio.atas-team.com}
TRIES=${TRIES:-40}
PAUSE=${PAUSE:-3}
NGINX=${NGINX:-docker-nginx-1}
# Иначе у образа каждый раз новый номер и перезапускаются даже неизменённые демо
export BUILDX_NO_DEFAULT_ATTESTATIONS=1
SERVICES=(ninestudio booking sales status docs)
PATHS=(/ /api/projects /releases/ /demos/konfigurator/ /demos/cafe/ /demos/booking/ /demos/sales/ /demos/status/ /demos/docs/)

compose() { docker compose -f "$REPO/deploy/docker-compose.yml" "$@"; }
container() { [ "$1" = ninestudio ] && echo ninestudio || echo "ninestudio-$1"; }
say() { echo "$(date '+%F %T') $*"; }

# Пробный запуск новой версии отдельно от посетителей: пустая база, без сети и бота
starts() {
  local i ok=1
  docker rm -f ninestudio-try >/dev/null 2>&1
  docker run -d --name ninestudio-try --network none --memory 512m --read-only --tmpfs /tmp --tmpfs /data:uid=1000,gid=1000 \
    -e SESSION_SECRET=try deploy-ninestudio:latest >/dev/null || return 1
  for ((i = 0; i < 15; i++)); do
    sleep "$PAUSE"
    if docker exec ninestudio-try wget -qO- http://127.0.0.1:3000/ >/dev/null 2>&1; then ok=0; break; fi
  done
  [ $ok = 0 ] || docker logs --tail 15 ninestudio-try
  docker rm -f ninestudio-try >/dev/null 2>&1
  return $ok
}

# После пересоздания у контейнера может быть другой адрес, а nginx помнит прежний.
# Перечитывание настроек не обрывает остальные сайты; при ошибке в них оно не выполняется
switch() {
  compose up -d --no-build 2>&1 | grep -v -E 'Running|Creat|Recreat|Start|Wait'
  [ "${PIPESTATUS[0]}" = 0 ] || return 1
  docker exec "$NGINX" nginx -t >/dev/null 2>&1 && docker exec "$NGINX" nginx -s reload >/dev/null 2>&1
  return 0
}

healthy() {
  local i s p ok
  for ((i = 0; i < TRIES; i++)); do
    # Падает снова и снова: ждать дальше незачем
    [ "$(docker inspect -f '{{.RestartCount}}' ninestudio 2>/dev/null || echo 0)" -ge 3 ] && return 1
    ok=1
    for s in "${SERVICES[@]}"; do
      [ "$(docker inspect -f '{{.State.Health.Status}}' "$(container "$s")" 2>/dev/null)" = healthy ] || { ok=0; break; }
    done
    if [ $ok = 1 ]; then
      for p in "${PATHS[@]}"; do
        curl -fsS -m 10 -o /dev/null "$SITE$p" 2>/dev/null || { ok=0; break; }
      done
    fi
    [ $ok = 1 ] && return 0
    sleep "$PAUSE"
  done
  return 1
}

# Журнал выпусков читает сайт: в нём только открытые данные из публичного репозитория
record() { # версия, итог, секунды
  local file="$DATA/releases.json" old='[]'
  jq -e 'type == "array"' "$file" >/dev/null 2>&1 && old=$(cat "$file")
  jq --arg sha "$1" --arg title "$(git -C "$REPO" log -1 --format=%s "$1")" --arg status "$2" --argjson seconds "$3" \
    --arg at "$(date -u +%FT%TZ)" '[{sha: $sha, title: $title, status: $status, seconds: $seconds, at: $at}] + . | .[:30]' \
    <<<"$old" >"$STATE/releases.tmp" && install -m 644 "$STATE/releases.tmp" "$file"
}

main() {
  mkdir -p "$STATE"
  exec 9>"$STATE/lock"
  flock -n 9 || return 0

  git -C "$REPO" fetch -q origin '+refs/heads/production:refs/remotes/origin/production' || { say "GitHub не ответил"; return 0; }
  local new old started s
  new=$(git -C "$REPO" rev-parse origin/production)
  [ -f "$STATE/current" ] || git -C "$REPO" rev-parse HEAD >"$STATE/current"
  old=$(cat "$STATE/current")
  [ "$new" = "$old" ] && return 0
  [ "$new" = "$(cat "$STATE/failed" 2>/dev/null)" ] && return 0
  if [ -n "$(git -C "$REPO" status --porcelain --untracked-files=no)" ]; then say "В $REPO есть ручные правки, не обновляю"; return 1; fi
  if ! git -C "$REPO" merge-base --is-ancestor "$old" "$new"; then say "Версия ${new:0:7} не продолжает текущую, не обновляю"; return 1; fi

  # Каждую версию ставит её собственный скрипт: он знает о новых сервисах
  if [ -z "${NS_STAGE:-}" ] && git -C "$REPO" show "$new:deploy/autodeploy.sh" >"$STATE/next.sh" 2>/dev/null; then
    NS_STAGE=1 exec bash "$STATE/next.sh"
  fi

  started=$SECONDS
  say "Обновляю ${old:0:7} -> ${new:0:7}"
  # Метка ставится до сборки: образ без метки Docker удаляет сразу.
  # Если прошлый запуск оборвался, метки уже указывают на рабочую версию
  if [ ! -f "$STATE/busy" ]; then
    for s in "${SERVICES[@]}"; do
      # У нового сервиса прошлого образа ещё нет
      docker image inspect "deploy-$s:latest" >/dev/null 2>&1 || { [ "$s" != ninestudio ] && continue; }
      docker tag "deploy-$s:latest" "deploy-$s:previous" || { say "Нет образа $s, не обновляю"; return 1; }
    done
    touch "$STATE/busy"
  fi
  git -C "$REPO" reset -q --hard "$new"

  if ! compose build -q "${SERVICES[@]}" || ! starts; then
    # Сайт при этом не трогали: работает прошлая версия
    for s in "${SERVICES[@]}"; do docker tag "deploy-$s:previous" "deploy-$s:latest" 2>/dev/null; done
    git -C "$REPO" reset -q --hard "$old"
    echo "$new" >"$STATE/failed"
    rm -f "$STATE/busy"
    record "$new" build_failed $((SECONDS - started))
    say "Не собралась или не запустилась, осталась ${old:0:7}"
    return 1
  fi

  cp -p "$DATA/db.json" "$DATA/db.json.auto-$(date +%Y%m%d-%H%M%S)"
  ls -1t "$DATA"/db.json.auto-* | tail -n +11 | xargs -r rm -f --

  # После отката ждём только то, что работало до обновления
  local p s_ok=() p_ok=()
  for s in "${SERVICES[@]}"; do docker inspect "$(container "$s")" >/dev/null 2>&1 && s_ok+=("$s"); done
  for p in "${PATHS[@]}"; do curl -fsS -m 10 -o /dev/null "$SITE$p" 2>/dev/null && p_ok+=("$p"); done

  if switch && healthy; then
    echo "$new" >"$STATE/current"
    rm -f "$STATE/busy"
    record "$new" ok $((SECONDS - started))
    say "Готово за $((SECONDS - started)) с"
    return 0
  fi

  say "Версия ${new:0:7} не заработала, возвращаю ${old:0:7}"
  for s in "${SERVICES[@]}"; do docker tag "deploy-$s:previous" "deploy-$s:latest" 2>/dev/null; done
  git -C "$REPO" reset -q --hard "$old"
  echo "$new" >"$STATE/failed"
  SERVICES=("${s_ok[@]}")
  PATHS=("${p_ok[@]}")
  switch
  rm -f "$STATE/busy"
  if healthy; then record "$new" rolled_back $((SECONDS - started)); say "Прошлая версия работает"; else record "$new" broken $((SECONDS - started)); say "ВНИМАНИЕ: прошлая версия тоже не отвечает"; fi
  return 1
}

# Весь файл прочитан до запуска, поэтому обновление может заменить и его самого
main "$@"
exit $?
