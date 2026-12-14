"""Development only: the current TOTP code of ui-admin from its secret file (deploy/dev/dev-accounts.py).

    .venv/bin/python deploy/dev/totp-code.py

Prints only the 6-digit code of this moment and how many seconds it stays valid, never the secret. The file is
UI_ADMIN_TOTP_FILE of ~/.config/judge/dev.env (default ~/.config/judge/ui-admin.totp). A code is accepted once: the
next login needs the next 30-second step.
"""
from __future__ import annotations

import sys
import time
from pathlib import Path

CONFIG = Path.home() / ".config" / "judge"


def main() -> int:
    path = CONFIG / "ui-admin.totp"
    env = CONFIG / "dev.env"
    if env.exists():
        for line in env.read_text(encoding="utf-8").splitlines():
            if line.startswith("UI_ADMIN_TOTP_FILE="):
                path = Path(line.split("=", 1)[1].strip()).expanduser()
    if not path.exists():
        print(f"totp-code: no {path}: run deploy/dev/dev-accounts.py first", file=sys.stderr)
        return 2
    import pyotp
    totp = pyotp.TOTP(path.read_text(encoding="utf-8").strip(), digits=6, interval=30)
    now = time.time()
    print(f"{totp.at(now)}  (valid {30 - int(now) % 30} s more)")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
