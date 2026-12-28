#!/usr/bin/env bash
# Проверяет автообновление на временном репозитории, docker и curl подменены
set -u
ROOT=$(cd "$(dirname "$0")/.." && pwd); T=$(mktemp -d); trap 'rm -rf "$T"' EXIT
mkdir -p "$T"/{bin,data,img}; export T
export REPO=$T/repo DATA=$T/data STATE=$T/state SITE=http://test TRIES=2 PAUSE=0 PATH="$T/bin:$PATH"
export GIT_AUTHOR_NAME=t GIT_AUTHOR_EMAIL=t@t GIT_COMMITTER_NAME=t GIT_COMMITTER_EMAIL=t@t
cat > "$T/bin/docker" <<'D'
#!/usr/bin/env bash
v=$(cat "$REPO/version")
latest=$(cat "$T/img/latest")
case "$1 ${2:-}" in
  "inspect -f") [[ $3 == *Restart* ]] && { [ "$(cat "$T/img/run")" = crash ] && echo 5 || echo 0; exit; }; [[ $3 == *Health* ]] && { [ "$(cat "$T/img/run")" = bad ] && echo unhealthy || echo healthy; } || cat "$T/img/run";;
  "compose -f") case "$4" in build) [ "$v" = nobuild ] && exit 1; echo "$v" >"$T/img/latest";; up) cp "$T/img/latest" "$T/img/run"; echo up >>"$T/ups"; touch "$T/stale";; esac;;
  "image inspect") [[ $5 == *latest ]] && cat "$T/img/latest" || cat "$T/img/previous" 2>/dev/null;;
  "exec ninestudio-try") [ "$latest" != nostart ];;
  exec*) [[ $* == *reload* ]] && rm -f "$T/stale"; exit 0;;
  # Как настоящий Docker: метку можно поставить только на образ, у которого ещё есть метка
  tag*) cp "$T/img/${2##*:}" "$T/img/${3##*:}";;
esac
D
# Пока nginx не перечитал адреса, сайт не отвечает
printf '#!/bin/sh\n[ ! -f "$T/stale" ]\n' > "$T/bin/curl"
command -v flock >/dev/null || printf '#!/bin/sh\nexit 0\n' > "$T/bin/flock"
chmod +x "$T"/bin/*
git init -q -b main "$T/src"; mkdir "$T/src/deploy"; echo '{}' > "$DATA/db.json"
put() { echo "$1" > "$T/src/version"; git -C "$T/src" add -A; git -C "$T/src" commit -qm "версия $1"; git -C "$T/src" branch -f production; }
put v1; git clone -q "$T/src" "$REPO"; echo v1 | tee "$T/img/latest" > "$T/img/run"
fail=0; is() { if [ "$2" = "$3" ]; then echo "ok   $1"; else echo "FAIL $1: '$2' вместо '$3'"; fail=1; fi; }
run() { bash "$ROOT/deploy/autodeploy.sh" >"$T/log" 2>&1; echo $?; }
ups() { wc -l < "$T/ups" 2>/dev/null | tr -d ' ' || echo 0; }
last() { jq -r '.[0].status' "$DATA/releases.json" | tr -d '\r'; }
is "нет новой версии" "$(run)" 0; is "ничего не запускалось" "$([ -f "$T/ups" ]; echo $?)" 1
put v2; is "обновление" "$(run)" 0; is "работает v2" "$(cat "$T/img/run")" v2; is "журнал" "$(last)" ok; is "прошлый образ" "$(cat "$T/img/previous")" v1
put bad; is "сломанная версия" "$(run)" 1; is "вернулась v2" "$(cat "$T/img/run") $(cat "$REPO/version")" "v2 v2"; is "журнал отката" "$(last)" rolled_back
n=$(ups); is "повтор не ставит сломанную" "$(run) $(ups)" "0 $n"
put nobuild; is "не собралось" "$(run)" 1; is "сайт не тронут" "$(cat "$T/img/run") $(ups) $(last)" "v2 $n build_failed"
put nostart; is "не запустилась" "$(run) $(cat "$T/img/run") $(ups) $(last) $(cat "$T/img/latest")" "1 v2 $n build_failed v2"
put crash; is "падает на настоящей базе" "$(run) $(cat "$T/img/run") $(last)" "1 v2 rolled_back"
put v3; is "исправление" "$(run) $(cat "$T/img/run")" "0 v3"
git -C "$REPO" reset -q --hard "$(cat "$STATE/current")"; put v5; touch "$STATE/busy"; echo v3 >"$T/img/previous"; echo half >"$T/img/latest"; git -C "$T/src" rev-parse HEAD >/dev/null
is "после обрыва" "$(run) $(cat "$T/img/run") $(cat "$T/img/previous") $([ -f "$STATE/busy" ]; echo $?)" "0 v5 v3 1"
# Новая версия ставится своим скриптом
mkdir -p "$T/src/deploy"; sed "s/say \"Готово за/say \"Новый скрипт: готово за/" "$ROOT/deploy/autodeploy.sh" >"$T/src/deploy/autodeploy.sh"; put v6
is "свой скрипт версии" "$(run) $(cat "$T/img/run") $(grep -c "Новый скрипт" "$T/log")" "0 v6 1"
echo правка > "$REPO/version"; put v4; is "ручные правки не затираются" "$(run) $(cat "$REPO/version")" "1 правка"
is "копии базы" "$(ls "$DATA" | grep -c auto-)" "$(ls "$DATA" | grep auto- | sort -u | wc -l | tr -d ' ')"
[ $fail = 0 ] || { cat "$T/log"; exit 1; }
