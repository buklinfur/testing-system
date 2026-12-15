#!/usr/bin/env bash
# Development only: the data of the web UI screens on judge_test (docs/DEVELOPMENT.md §1), idempotent:
#   deploy/dev/ui-data.sh [--refresh-times]
# --refresh-times: the times of the contests ui-* again relative to now, each in its intended state (running, upcoming,
# over, personal window open / ended); without it the times in the base are kept and a run changes nothing. If
# ui-student has pressed «Начать» in ui-personal, that generation is archived as an old copy and the next one
# (ui-personal-r2, -r3, ...) is created not started: no admin path takes a start back.
# Needs the dev stack stopped. A worker (with its internal API) is started, and stopped by PID, only when something
# needs one (ui_data.py needs-worker: a new problem version, a contest change, missing submissions, judging left):
# 1. deploy/dev/ui_data.py seed - problems, a material, the group ui-class, the contests ui-*, their
# submissions, waiting until everything is judged; 2. with the worker stopped, ui_data.py queued - two submissions
# that stay «queued» until a worker runs. A second run changes nothing and says so. Invite codes of ui-code and
# ui-upcoming: ~/.config/judge/ui-data.txt (0600).
set -euo pipefail
case "${1:-}" in "" | --refresh-times) ;; *) sed -n '2,11p' "$0" | sed 's/^# \{0,1\}//'; exit 2 ;; esac

ROOT=$(cd "$(dirname "$0")/../.." && pwd)
CONFIG="$HOME/.config/judge"
STACK="$ROOT/deploy/dev/dev-stack.sh"

if "$STACK" status | grep -q ": running"; then
  echo "ui-data: the dev stack is running: deploy/dev/dev-stack.sh stop first (this script starts its own worker)" >&2
  exit 1
fi
[ -f "$CONFIG/test.env" ] && [ -f "$CONFIG/dev.env" ] \
  || { echo "ui-data: run deploy/dev/dev-accounts.py first (test.env and dev.env)" >&2; exit 1; }
unset DATABASE_URL JUDGE_TEST_DATABASE_URL
set -a; . "$CONFIG/test.env"; . "$CONFIG/dev.env"; set +a
export DATABASE_URL=$JUDGE_TEST_DATABASE_URL JUDGE_BLOB_DIR=$HOME/.cache/judge-blobs PYTHONPATH="$ROOT:$ROOT/backend"
export JUDGE_DEV=1 JUDGE_SUBMIT_RATE_PER_MIN=0 JUDGE_PUBLIC_ORIGIN=http://localhost:5173

PY="$ROOT/.venv/bin/python"
NEED=0
"$PY" "$ROOT/deploy/dev/ui_data.py" needs-worker "$@" || NEED=$?
case $NEED in
  0) "$STACK" start internal worker
     trap '"$STACK" stop' EXIT
     "$PY" "$ROOT/deploy/dev/ui_data.py" seed "$@"
     "$STACK" stop
     trap - EXIT ;;
  3) "$PY" "$ROOT/deploy/dev/ui_data.py" seed "$@" ;;   # nothing to check or judge: no worker, the queued ones stay queued
  *) exit "$NEED" ;;
esac
"$PY" "$ROOT/deploy/dev/ui_data.py" queued
