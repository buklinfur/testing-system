"""Development only: the web UI accounts of the dev stack on judge_test, restored idempotently (docs/DEVELOPMENT.md §1).

    .venv/bin/python deploy/dev/dev-accounts.py

* The database is always JUDGE_TEST_DATABASE_URL of ~/.config/judge/test.env (written by setup-postgres.sh); a
  DATABASE_URL in the environment is ignored. The first line printed is that URL without its password.
* The secrets live in ~/.config/judge/dev.env (0600, outside the repository): JUDGE_SECRET_KEY (a new Fernet key when
  missing), UI_STUDENT_PASSWORD, UI_ADMIN_PASSWORD, UI_ADMIN_TOTP_FILE. Missing values are generated and written there.
* ui-student: a student (zone Asia/Novosibirsk when created). ui-admin: an admin with 2FA; its TOTP secret goes only
  to UI_ADMIN_TOTP_FILE (0600) and an otpauth:// QR for an authenticator app to ui-admin-totp.png next to it (0600).
* A run changes only what does not match: a password that no longer verifies is reset (that ends the user's
  sessions), a TOTP secret the key cannot decrypt or that differs from the file is enrolled anew. A second run prints
  «unchanged» for both. Nothing secret is printed: get a code with deploy/dev/totp-code.py.
"""
from __future__ import annotations

import os
import secrets
import sys
from datetime import datetime, timezone
from pathlib import Path

CONFIG = Path.home() / ".config" / "judge"
TEST_ENV = CONFIG / "test.env"
DEV_ENV = CONFIG / "dev.env"
TOTP_FILE = CONFIG / "ui-admin.totp"
QR_FILE = CONFIG / "ui-admin-totp.png"
STUDENT, ADMIN = "ui-student", "ui-admin"


def read_env(path: Path) -> dict:
    """KEY=value lines of a shell env file (no quoting: the values written here never need it)."""
    out = {}
    if path.exists():
        for line in path.read_text(encoding="utf-8").splitlines():
            line = line.strip()
            if line and not line.startswith("#") and "=" in line:
                key, value = line.split("=", 1)
                out[key.strip()] = value.strip().strip("'\"")
    return out


def write_private(path: Path, data: bytes) -> None:
    """A file only its owner reads (0600), replaced atomically."""
    tmp = path.with_name(path.name + ".tmp")
    fd = os.open(tmp, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600)
    with os.fdopen(fd, "wb") as f:
        f.write(data)
    os.chmod(tmp, 0o600)
    os.replace(tmp, path)


def write_env(path: Path, values: dict) -> None:
    lines = ["# Secrets of the dev stack on judge_test (deploy/dev/dev-accounts.py). Never commit, never print."]
    lines += [f"{k}={v}" for k, v in values.items()]
    write_private(path, ("\n".join(lines) + "\n").encode())


def main() -> int:
    os.umask(0o077)
    CONFIG.mkdir(mode=0o700, parents=True, exist_ok=True)
    test_env = read_env(TEST_ENV)
    url = test_env.get("JUDGE_TEST_DATABASE_URL")
    if not url:
        print(f"dev-accounts: no JUDGE_TEST_DATABASE_URL in {TEST_ENV} (sudo ./deploy/setup-postgres.sh once)",
              file=sys.stderr)
        return 2
    from sqlalchemy.engine import make_url
    if make_url(url).database != "judge_test":
        print("dev-accounts: JUDGE_TEST_DATABASE_URL does not name the database judge_test: refusing", file=sys.stderr)
        return 2
    os.environ["DATABASE_URL"] = url
    print("database:", make_url(url).render_as_string(hide_password=True))

    from cryptography.fernet import Fernet
    dev = read_env(DEV_ENV)
    dev.setdefault("JUDGE_SECRET_KEY", Fernet.generate_key().decode())
    dev.setdefault("UI_ADMIN_TOTP_FILE", str(TOTP_FILE))
    os.environ["JUDGE_SECRET_KEY"] = dev["JUDGE_SECRET_KEY"]

    from sqlalchemy import select

    from app.auth import audit, users
    from app.auth.passwords import generate_password, verify_password
    from app.auth.totp import SecretBox, TotpConfigError, code_at_step, provisioning_uri, step_at
    from app.db import session_scope
    from app.models import Role, User
    from app.settings import Settings

    settings = Settings.from_env()
    box = SecretBox(dev["JUDGE_SECRET_KEY"])
    totp_path = Path(dev["UI_ADMIN_TOTP_FILE"]).expanduser()
    now = datetime.now(timezone.utc)
    actor = audit.cli_actor()
    report = []

    def ensure_password(db, user: User, key: str, make) -> None:
        password = dev.get(key) or make()
        dev[key] = password
        if verify_password(user.password_hash, password)[0]:
            return
        users.reset_password(db, actor, user, now, new_password=password)
        report.append(f"{user.login}: password set (its sessions ended)")

    with session_scope() as db:
        def find(login: str):
            return db.execute(select(User).where(User.login == login)).scalar_one_or_none()

        student = find(STUDENT)
        if student is None:
            student, _generated = users.create_student(db, actor, now, login=STUDENT, display_name="Ученик Интерфейса",
                                                       timezone="Asia/Novosibirsk")
            report.append(f"{STUDENT}: created")
        elif student.role != Role.student:
            print(f"dev-accounts: {STUDENT} exists and is not a student: refusing", file=sys.stderr)
            return 1
        if not student.is_active:
            users.set_active(db, actor, student, True, now)
            report.append(f"{STUDENT}: enabled")
        ensure_password(db, student, "UI_STUDENT_PASSWORD", generate_password)

        admin = find(ADMIN)
        if admin is None:
            dev.setdefault("UI_ADMIN_PASSWORD", secrets.token_urlsafe(18))
            admin = users.create_admin(db, actor, now, login=ADMIN, display_name="Админ Интерфейса",
                                       password=dev["UI_ADMIN_PASSWORD"])
            report.append(f"{ADMIN}: created")
        elif admin.role != Role.admin:
            print(f"dev-accounts: {ADMIN} exists and is not an admin: refusing", file=sys.stderr)
            return 1
        if not admin.is_active:
            users.set_active(db, actor, admin, True, now)
            report.append(f"{ADMIN}: enabled")
        ensure_password(db, admin, "UI_ADMIN_PASSWORD", lambda: secrets.token_urlsafe(18))

        stored = None
        if admin.totp_secret_enc is not None and admin.totp_enabled_at is not None:
            try:
                stored = box.decrypt(admin.totp_secret_enc)
            except TotpConfigError:
                stored = None  # encrypted with a key that is gone
        on_file = totp_path.read_text(encoding="utf-8").strip() if totp_path.exists() else None
        if stored is None or stored != on_file or not QR_FILE.exists():
            secret = users.enroll_totp(db, actor, admin, box, now)
            if not users.confirm_totp(db, actor, admin, box, code_at_step(secret, step_at(now)), now):
                raise RuntimeError("the fresh TOTP secret did not confirm")
            write_private(totp_path, (secret + "\n").encode())
            import segno
            uri = provisioning_uri(secret, ADMIN, settings.auth.totp_issuer)
            tmp = QR_FILE.with_name(QR_FILE.name + ".tmp")
            segno.make(uri, error="m").save(str(tmp), kind="png", scale=8)
            os.chmod(tmp, 0o600)
            os.replace(tmp, QR_FILE)
            report.append(f"{ADMIN}: 2FA enrolled anew (secret in {totp_path}, QR in {QR_FILE}; its sessions ended)")
        write_env(DEV_ENV, dev)

    for line in report or ["ui-student, ui-admin: unchanged"]:
        print(line)
    print(f"secrets: {DEV_ENV} (0600); TOTP code: .venv/bin/python deploy/dev/totp-code.py")
    return 0


if __name__ == "__main__":
    sys.path[:0] = [str(Path(__file__).resolve().parents[2] / "backend"), str(Path(__file__).resolve().parents[2])]
    raise SystemExit(main())
