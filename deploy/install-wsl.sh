#!/usr/bin/env bash
# Installs or updates the judge services in WSL2. Run as root from the repository root. pip needs the
# Windows HTTP proxy (WSL DNS does not work), and sudo drops the proxy variables unless told to keep them:
#   sudo --preserve-env=HTTP_PROXY,HTTPS_PROXY,NO_PROXY,http_proxy,https_proxy,no_proxy ./deploy/install-wsl.sh
# What it does (docs/DEPLOY_WSL2.md):
#   * the `judge` system user, its data and cache directories, /etc/judge with env templates (kept if present);
#   * copies the code to /opt/judge, root-owned and writable only by root (removed files disappear too), and the
#     built web UI frontend/dist to /opt/judge/frontend/dist (build it first, as yourself: docs/FRONTEND.md);
#   * the venv with the pinned requirements, bytecode compiled in advance (judge cannot write it);
#   * systemd units (not enabled or started);
#   * if /etc/judge/backend.env has a real DATABASE_URL: alembic upgrade head as `judge`, and a worker token
#     written into /etc/judge/worker.env if it still says CHANGE_ME (deploy/lib/worker-token.sh: through a private
#     file, never printed, never on a command line).
# It does not touch /etc/wsl.conf, /mnt/c, the proxy settings, PostgreSQL itself or isolate.
set -euo pipefail
[ "$(id -u)" = 0 ] || { echo "run as root"; exit 1; }
[ -d runner ] && [ -d worker ] && [ -d backend ] && [ -f alembic.ini ] || { echo "run from the repository root"; exit 1; }
export PATH=/usr/sbin:/usr/bin:/sbin:/bin
. "$(dirname "$0")/lib/worker-token.sh"
trap judge_token_cleanup EXIT

# 0. checks that save a half-done installation
command -v rsync >/dev/null || { echo "rsync is missing: apt install rsync"; exit 1; }
# the web UI is built on the developer's machine (Node is not installed here, D-106): without it, stop before
# /opt/judge is touched
[ -f frontend/dist/index.html ] || { echo "frontend/dist/index.html is missing: build the web UI first, as yourself (not root): (cd frontend && npm ci && npm run build)"; exit 1; }
check_pypi() {  # only called when pip really has to download something
  if [ -z "${HTTPS_PROXY:-${https_proxy:-}}" ]; then
    echo "warning: no HTTPS_PROXY in the environment; inside WSL pip usually needs the Windows proxy."
    echo "         Run with: sudo --preserve-env=HTTP_PROXY,HTTPS_PROXY,NO_PROXY,http_proxy,https_proxy,no_proxy $0"
  fi
  python3 - <<'EOF'
import os, sys, urllib.request
proxy = os.environ.get("HTTPS_PROXY") or os.environ.get("https_proxy") or "none"
try:
    urllib.request.urlopen("https://pypi.org/simple/pip/", timeout=10)
except Exception as exc:
    sys.exit(f"PyPI is not reachable through proxy {proxy} ({exc}). Is the proxy on Windows (127.0.0.1:8899) "
             "running, and were the proxy variables passed through sudo (--preserve-env)?")
EOF
}
systemctl is-active --quiet isolate.service || echo "warning: isolate.service (cg-keeper) is not active; judge-worker requires it"
# if the venv lacks a pinned package, check the network now, before /opt/judge is touched: a failed download
# must not leave new code next to old packages
if [ -x /opt/judge/.venv/bin/pip ] && /opt/judge/.venv/bin/pip install -q --disable-pip-version-check --no-index \
     --dry-run -r requirements.txt >/dev/null 2>&1; then
  NEED_DOWNLOAD=0
else
  NEED_DOWNLOAD=1
  check_pypi
fi

# 1. user and directories
id judge >/dev/null 2>&1 || useradd --system --create-home --home-dir /var/lib/judge --shell /usr/sbin/nologin judge
install -d -o judge -g judge /var/lib/judge/blobs /var/cache/judge/worker
# files being received (blobstore.Incoming, 0600) and the only place the reaper may write: judge's alone (D-105);
# -m also tightens a directory an earlier install made 755
install -d -o judge -g judge -m 700 /var/lib/judge/blobs/tmp
install -d -o root -g judge -m 750 /etc/judge
install -d -o root -g root -m 755 /opt/judge

# 2. code: root-owned, no group/other write, stale files removed (.venv at the top level is not touched)
rsync -a --delete --chown=root:root --chmod=Dgo-w,Fgo-w --exclude=__pycache__ --exclude='*.pyc' \
  runner worker protocol backend requirements.txt alembic.ini /opt/judge/
# the web UI (JUDGE_FRONTEND_DIST of backend.env.example): readable by judge, which runs the public app
install -d -o root -g root -m 755 /opt/judge/frontend
rsync -a --delete --chown=root:root --chmod=D755,F644 frontend/dist/ /opt/judge/frontend/dist/

# 3. venv with pinned requirements; bytecode compiled now because judge cannot write __pycache__
[ -d /opt/judge/.venv ] || python3 -m venv /opt/judge/.venv
# offline first: succeeds without any network when every pinned package is already installed
if [ "$NEED_DOWNLOAD" = 0 ] && /opt/judge/.venv/bin/pip install -q --disable-pip-version-check --no-index \
     -r /opt/judge/requirements.txt 2>/dev/null; then
  echo "requirements already installed: no download needed"
else
  /opt/judge/.venv/bin/pip install -q --disable-pip-version-check -r /opt/judge/requirements.txt
fi
/opt/judge/.venv/bin/python -m compileall -q /opt/judge/runner /opt/judge/worker /opt/judge/protocol /opt/judge/backend
chown -R root:root /opt/judge
chmod -R go-w /opt/judge

# 4. env files (templates only if missing) and units
for f in backend worker; do
  [ -f /etc/judge/$f.env ] || { install -m 640 -o root -g judge deploy/env/$f.env.example /etc/judge/$f.env; echo "created /etc/judge/$f.env"; }
done
cp deploy/systemd/*.service /etc/systemd/system/
systemctl daemon-reload

# 5. database: migrations and the worker token, as judge
as_judge() {
  env -i PATH=/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin HOME=/var/lib/judge LANG=C.UTF-8 /usr/sbin/runuser -u judge -- /bin/bash -c \
    'set -a; . /etc/judge/backend.env; set +a; cd /opt/judge; export PYTHONPATH=/opt/judge:/opt/judge/backend; exec "$@"' _ "$@"
}
if grep -q '^DATABASE_URL=.*CHANGE_ME' /etc/judge/backend.env; then
  echo "DATABASE_URL is not set yet: run deploy/setup-postgres.sh, then this script again"
else
  as_judge /opt/judge/.venv/bin/alembic -c /opt/judge/alembic.ini upgrade head
  if grep -q '^JUDGE_WORKER_TOKEN=CHANGE_ME' /etc/judge/worker.env; then
    name="$(hostname -s)-$(date +%Y%m%d%H%M%S)"
    judge_worker_token_new "$name" /etc/judge/worker.env as_judge
    echo "worker token '$name' written to /etc/judge/worker.env (not shown)"
  fi
fi
# variables set in the templates but missing in existing env files (templates are copied only once); names only
for f in backend worker; do
  missing=$(comm -23 <(grep -oE '^[A-Z][A-Z0-9_]*=' deploy/env/$f.env.example | tr -d = | sort -u) \
                     <(grep -oE '^[A-Z][A-Z0-9_]*=' /etc/judge/$f.env | tr -d = | sort -u) | tr '\n' ' ')
  [ -z "$missing" ] || echo "warning: /etc/judge/$f.env has no: ${missing% } (see deploy/env/$f.env.example and docs/DEPLOY_WSL2.md, section 2)"
done
echo "installed. Next: docs/DEPLOY_WSL2.md, section 'First start'."
