#!/usr/bin/env bash
# Development only: the dev stack of the web UI on judge_test, in the background (docs/DEVELOPMENT.md §1):
#   deploy/dev/dev-stack.sh start [public] [internal] [worker] [vite]    (no names: all four)
#   deploy/dev/dev-stack.sh status
#   deploy/dev/dev-stack.sh stop
# public   - python -m app.public_main, 127.0.0.1:8000, JUDGE_PUBLIC_ORIGIN=http://localhost:5173
# internal - the worker API, uvicorn app.internal_main on 127.0.0.1:8002 (8001 is the installed service)
# worker   - one worker on the UNSAFE dev backend local (no sandbox, D-065), JUDGE_API_URL=:8002
# vite     - the dev server of frontend/ on http://localhost:5173 (proxies /api to :8000)
# Secrets come from ~/.config/judge/test.env and dev.env (deploy/dev/dev-accounts.py) and are never printed. The
# worker token is ~/.config/judge/ui-dev-worker-token (0600; created on first start, named ui-dev-<time>). Each
# process is started with exec, so its PID is the process itself; the PIDs and logs are in a mktemp directory under
# ~/.cache/judge-dev, named in ~/.cache/judge-dev/current; stop kills exactly those PIDs (no pkill by pattern).
set -euo pipefail

ROOT=$(cd "$(dirname "$0")/../.." && pwd)
CONFIG="$HOME/.config/judge"
STATE_ROOT="$HOME/.cache/judge-dev"
CURRENT="$STATE_ROOT/current"
TOKEN_FILE="$CONFIG/ui-dev-worker-token"
ALL=(public internal worker vite)
declare -A PORT=([public]=8000 [internal]=8002 [vite]=5173)

die() { echo "dev-stack: $*" >&2; exit 1; }

state_dir() { [ -f "$CURRENT" ] && cat "$CURRENT" || true; }

alive() {  # alive <dir> <name>: the PID of the file still runs the command it was started with
  local f="$1/$2.pid" pid
  [ -f "$f" ] || return 1
  pid=$(cat "$f")
  [ -d "/proc/$pid" ] && [ "$(tr '\0' ' ' < "/proc/$pid/cmdline")" = "$(cat "$1/$2.cmd")" ]
}

load_env() {
  [ -f "$CONFIG/test.env" ] || die "no $CONFIG/test.env (sudo ./deploy/setup-postgres.sh once)"
  [ -f "$CONFIG/dev.env" ] || die "no $CONFIG/dev.env (.venv/bin/python deploy/dev/dev-accounts.py)"
  unset DATABASE_URL JUDGE_TEST_DATABASE_URL
  set -a; . "$CONFIG/test.env"; . "$CONFIG/dev.env"; set +a
  export DATABASE_URL=$JUDGE_TEST_DATABASE_URL JUDGE_BLOB_DIR=$HOME/.cache/judge-blobs PYTHONPATH="$ROOT:$ROOT/backend"
  export JUDGE_PUBLIC_ORIGIN=http://localhost:5173
  "$ROOT/.venv/bin/python" -c "import os, sys; from sqlalchemy.engine import make_url; u = make_url(os.environ['DATABASE_URL'])
print('database:', u.render_as_string(hide_password=True)); sys.exit(0 if u.database == 'judge_test' else 1)" \
    || die "the database is not judge_test: refusing"
}

launch() {  # launch <dir> <name> <command...>: in the background, exec'd, PID and command line saved
  local dir=$1 name=$2; shift 2
  ( cd "$ROOT"; exec "$@" ) > "$dir/$name.log" 2>&1 &
  local pid=$!
  echo "$pid" > "$dir/$name.pid"
  sleep 0.3
  [ -d "/proc/$pid" ] || { echo "dev-stack: $name exited at once, see $dir/$name.log" >&2; return 1; }
  tr '\0' ' ' < "/proc/$pid/cmdline" > "$dir/$name.cmd"
  echo "started $name (PID $pid), log $dir/$name.log"
}

wait_port() {  # wait_port <name> <port>: up to 30 s
  for _ in $(seq 60); do
    ss -ltnH "sport = :$2" | grep -q . && return 0
    sleep 0.5
  done
  echo "dev-stack: $1 does not listen on :$2 after 30 s" >&2
  return 1
}

start() {
  local names=("$@") dir
  [ ${#names[@]} -gt 0 ] || names=("${ALL[@]}")
  for n in "${names[@]}"; do
    [[ " ${ALL[*]} " == *" $n "* ]] || die "unknown part $n (one of: ${ALL[*]})"
  done
  dir=$(state_dir)
  if [ -n "$dir" ] && [ -d "$dir" ]; then
    for n in "${ALL[@]}"; do alive "$dir" "$n" && die "already running ($n, $dir): stop first"; done
  fi
  for n in "${names[@]}"; do
    [ -n "${PORT[$n]:-}" ] && ss -ltnH "sport = :${PORT[$n]}" | grep -q . && die "port ${PORT[$n]} ($n) is taken"
  done
  load_env
  mkdir -p -m 700 "$STATE_ROOT"
  dir=$(mktemp -d "$STATE_ROOT/stack.XXXXXX")
  echo "$dir" > "$CURRENT"
  local py="$ROOT/.venv/bin/python"
  for n in "${names[@]}"; do
    case $n in
      public) launch "$dir" public "$py" -m app.public_main; wait_port public 8000 ;;
      internal)
        launch "$dir" internal "$py" -m uvicorn app.internal_main:app --host 127.0.0.1 --port 8002 \
          --timeout-keep-alive 75
        wait_port internal 8002 ;;
      worker)
        if [ ! -f "$TOKEN_FILE" ]; then
          (umask 077; "$py" -m app.judgectl worker token create "ui-dev-$(date +%Y%m%d%H%M%S)" --out "$TOKEN_FILE")
        fi
        JUDGE_BACKEND=local JUDGE_ALLOW_UNSAFE_LOCAL=1 JUDGE_DEV=1 JUDGE_API_URL=http://127.0.0.1:8002 \
          JUDGE_WORKER_TOKEN_FILE="$TOKEN_FILE" JUDGE_WORKERS=1 JUDGE_PIN_CPUS=0 \
          JUDGE_CACHE_DIR="$HOME/.cache/judge-worker-dev" JUDGE_MACHINE_NAME=ui-dev \
          launch "$dir" worker "$py" -m worker run-one --index 0 ;;
      vite)
        # shellcheck disable=SC1091
        . "$HOME/.nvm/nvm.sh" > /dev/null
        launch "$dir" vite node "$ROOT/frontend/node_modules/vite/bin/vite.js" "$ROOT/frontend"
        wait_port vite 5173 ;;
    esac
  done
  echo "open http://localhost:5173 (not 127.0.0.1); stop: deploy/dev/dev-stack.sh stop"
}

status() {
  local dir; dir=$(state_dir)
  [ -n "$dir" ] && [ -d "$dir" ] || { echo "not started"; return 0; }
  echo "state: $dir"
  for n in "${ALL[@]}"; do
    [ -f "$dir/$n.pid" ] || continue
    if alive "$dir" "$n"; then echo "$n: running (PID $(cat "$dir/$n.pid"))"; else echo "$n: stopped"; fi
  done
}

stop() {
  local dir n; dir=$(state_dir)
  [ -n "$dir" ] && [ -d "$dir" ] || { echo "not started"; return 0; }
  # the worker first, and wait for it: it finishes its current job and delivers the result to the internal API,
  # which must still be up then (JUDGE_DRAIN_TIMEOUT_S is 120 s)
  for n in vite public worker internal; do
    alive "$dir" "$n" || continue
    local pid; pid=$(cat "$dir/$n.pid")
    kill "$pid" && echo "stopping $n (PID $pid)"
    local limit=20; [ "$n" = worker ] && limit=300
    for _ in $(seq $limit); do [ -d "/proc/$pid" ] || break; sleep 0.5; done
    [ -d "/proc/$pid" ] && echo "dev-stack: $n (PID $pid) still runs: kill $pid by hand" >&2
  done
  echo "stopped; logs stay in $dir"
}

case "${1:-}" in
  start) shift; start "$@" ;;
  status) status ;;
  stop) stop ;;
  *) sed -n '2,13p' "$0" | sed 's/^# \{0,1\}//'; exit 2 ;;
esac
