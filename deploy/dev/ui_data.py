"""Development only: the data of the web UI screens on judge_test (docs/DEVELOPMENT.md §1). Run by deploy/dev/ui-data.sh,
which loads the environment and starts and stops the internal API and a worker around it:

    ui_data.py seed [--refresh-times]
                         problems, a material, the group ui-class, the contests ui-*, submissions; waits for judging;
                         --refresh-times also gives ui-student a not started ui-personal again (a new generation)
    ui_data.py queued    (worker stopped) two submissions of ui-student that stay «queued» until a worker runs
    ui_data.py needs-worker [--refresh-times]
                         exit 0 when something needs a worker (a check, judging), 3 when nothing does

Everything is written through the paths an admin and a student use: `judgectl problem import`, `material create`,
`group create/add`, `contest apply/publish` and `dev_seed --contest` (student.submissions.submit: entering, the
personal start, the rules of the contest). The database is only read here, to see what is there already and to wait
for checks. Idempotent: a problem with the same content is «already exists», a contest file applied again is «no
changes», a block of submissions is skipped when that student already has submissions in that contest. The last line
says whether anything changed.
"""
from __future__ import annotations

import os
import shutil
import struct
import subprocess
import sys
import tempfile
import time
import zipfile
import zlib
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
DATA = ROOT / "deploy" / "dev" / "ui-data"
SOL = DATA / "solutions"
EX = ROOT / "problems-examples"
CODES_FILE = Path.home() / ".config" / "judge" / "ui-data.txt"
PY = sys.executable

EXAMPLE_PROBLEMS = ["sum-of-two", "pair-with-sum", "guess-number", "quiz-python-basics", "what-is-the-output"]
UI_PROBLEMS = ["ui-verdicts", "ui-files-io", "ui-multifile"]
CONTESTS = ["ui-running", "ui-icpc", "ui-upcoming", "ui-over", "ui-personal", "ui-personal-started",
            "ui-personal-done", "ui-code", "ui-group"]
GROUP, GROUP_MEMBERS = "ui-class", ["ui-student", "dev-student-1", "dev-student-2"]
MATERIAL = "ui-files-io-howto"
QUEUED = ("ui-running", "D")  # ui-student's submissions here are left in the queue on purpose (not waited for)
ME = "ui-student"

PERSONAL = "ui-personal"  # ui-student has not pressed «Начать» here; a start cannot be undone, so it has generations
OLD_COPY = " (старая копия)"

changed: list = []


def say(line: str) -> None:
    print(f"ui-data: {line}", flush=True)


def run(args: list, stdin: bytes = None, ok_codes=(0,)) -> subprocess.CompletedProcess:
    done = subprocess.run(args, input=stdin, capture_output=True, cwd=ROOT)
    if done.returncode not in ok_codes:
        sys.stderr.write(done.stdout.decode(errors="replace") + done.stderr.decode(errors="replace"))
        raise SystemExit(f"ui-data: failed: {' '.join(map(str, args[1:5]))} … (exit {done.returncode})")
    return done


def judgectl(*args, stdin: bytes = None) -> str:
    return run([PY, "-m", "app.judgectl", *map(str, args)], stdin).stdout.decode()


# ------------------------------------------------------------------------------------------------- reading the base
def db():
    from app.db import session_scope
    return session_scope()


def latest_status(slug: str):
    from sqlalchemy import select
    from app.models import Problem, ProblemVersion
    with db() as s:
        return s.execute(select(ProblemVersion.status).join(Problem, Problem.id == ProblemVersion.problem_id)
                         .where(Problem.slug == slug).order_by(ProblemVersion.version.desc()).limit(1)).scalar()


def contest_state(slug: str):
    from sqlalchemy import select
    from app.models import Contest
    with db() as s:
        return s.execute(select(Contest.state).where(Contest.slug == slug)).scalar()


def count_submissions(contest: str, login: str, label: str = None) -> int:
    from sqlalchemy import func, select
    from app.models import Contest, ContestProblem, Submission, User
    query = (select(func.count()).select_from(Submission)
             .join(ContestProblem, ContestProblem.id == Submission.contest_problem_id)
             .join(Contest, Contest.id == ContestProblem.contest_id)
             .join(User, User.id == Submission.user_id)
             .where(Contest.slug == contest, User.login == login))
    if label is not None:
        query = query.where(ContestProblem.label == label)
    with db() as s:
        return s.execute(query).scalar_one()


def exists(model_name: str, **where) -> bool:
    from sqlalchemy import select
    from app import models
    model = getattr(models, model_name)
    with db() as s:
        return s.execute(select(model.id).filter_by(**where).limit(1)).first() is not None


def members(group: str) -> set:
    from sqlalchemy import select
    from app.models import Group, GroupMember, User
    with db() as s:
        return set(s.execute(select(User.login).join(GroupMember, GroupMember.user_id == User.id)
                             .join(Group, Group.id == GroupMember.group_id)
                             .where(Group.name == group, GroupMember.removed_at.is_(None))).scalars())


def active_judgements() -> int:
    from sqlalchemy import func, select
    from app.models import Contest, ContestProblem, Judgement, Submission, User
    from app.student.submissions import ACTIVE
    with db() as s:
        return s.execute(select(func.count()).select_from(Judgement)
                         .join(Submission, Submission.id == Judgement.submission_id)
                         .join(ContestProblem, ContestProblem.id == Submission.contest_problem_id)
                         .join(Contest, Contest.id == ContestProblem.contest_id)
                         .join(User, User.id == Submission.user_id)
                         .where(Contest.slug.in_(slugs()), Judgement.status.in_(ACTIVE),
                                ~((Contest.slug == QUEUED[0]) & (ContestProblem.label == QUEUED[1])
                                  & (User.login == ME)))).scalar_one()


def wait(what: str, done, timeout_s: int) -> None:
    start = time.monotonic()
    while not done():
        if time.monotonic() - start > timeout_s:
            raise SystemExit(f"ui-data: {what}: not done after {timeout_s} s (is the worker running? "
                             "deploy/dev/dev-stack.sh status, its worker.log)")
        time.sleep(2)


# ------------------------------------------------------------------------------------------------------- problems
def png(width: int, height: int, pixel) -> bytes:
    """A PNG drawn pixel by pixel with zlib: no Pillow, and the same bytes every time (the version stays the same)."""
    raw = b"".join(b"\x00" + bytes(c for x in range(width) for c in pixel(x, y)) for y in range(height))

    def chunk(kind: bytes, data: bytes) -> bytes:
        return struct.pack(">I", len(data)) + kind + data + struct.pack(">I", zlib.crc32(kind + data) & 0xFFFFFFFF)
    return (b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", struct.pack(">IIBBBBB", width, height, 8, 2, 0, 0, 0))
            + chunk(b"IDAT", zlib.compress(raw, 9)) + chunk(b"IEND", b""))


def schema_pixel(x: int, y: int) -> tuple:
    """input.txt (green box) -> program (blue box) -> output.txt (orange box) with arrows, on white."""
    boxes = [((10, 40, 90, 100), (92, 184, 92)), ((125, 30, 215, 110), (30, 144, 255)),
             ((250, 40, 330, 100), (255, 152, 0))]
    for (x0, y0, x1, y1), colour in boxes:
        if x0 <= x < x1 and y0 <= y < y1:
            edge = x in (x0, x1 - 1) or y in (y0, y1 - 1)
            return (40, 40, 40) if edge else colour
    for x0, x1 in ((90, 125), (215, 250)):  # arrows: a shaft and a head
        if x0 <= x < x1 and 68 <= y < 72:
            return (40, 40, 40)
        if x1 - 10 <= x < x1 and abs(y - 70) <= (x1 - x) * 0.8:  # the head: narrower towards the box
            return (40, 40, 40)
    return (255, 255, 255)


def import_problem(directory: Path) -> None:
    out = judgectl("problem", "import", directory).strip()
    say(out)
    if "already exists" not in out:
        changed.append(f"problem {directory.name}")


def packages(tmp: Path) -> list:
    """The package folders in the order of import; ui-files-io is copied into `tmp` and gets its statement images."""
    pkg = tmp / "ui-files-io"
    shutil.copytree(DATA / "problems" / "ui-files-io", pkg)
    images = pkg / "statement" / "images"
    images.mkdir()
    (images / "schema.png").write_bytes(png(340, 140, schema_pixel))
    (images / "notpicture.png").write_bytes(b"This is text, not a picture: the server offers it as a download.\n")
    return [EX / name for name in EXAMPLE_PROBLEMS] + [DATA / "problems" / "ui-verdicts",
                                                       DATA / "problems" / "ui-multifile", pkg]


def import_problems() -> None:
    with tempfile.TemporaryDirectory(prefix="ui-packages-") as tmp:
        for directory in packages(Path(tmp)):
            import_problem(directory)
    wait("checks of the problem versions", lambda: all(
        str(getattr(latest_status(p), "value", latest_status(p))) != "pending_check"
        for p in EXAMPLE_PROBLEMS + UI_PROBLEMS), 600)
    failed = [p for p in EXAMPLE_PROBLEMS + UI_PROBLEMS if getattr(latest_status(p), "value", None) != "ready"]
    if failed:
        raise SystemExit(f"ui-data: not ready after the check: {failed} (judgectl problem show <slug>)")


def ensure_material() -> None:
    if exists("Material", slug=MATERIAL):
        return
    body = ("# Файлы в задачах\n\nЕсли в условии сказано читать из `input.txt`, откройте этот файл: стандартный ввод "
            "будет пустым.\n\n```python\nwith open(\"input.txt\") as f:\n    data = f.read()\n```\n")
    judgectl("material", "create", MATERIAL, "--title", "Памятка: ввод и вывод через файлы", "--body-file", "-",
             "--library", "all_students", stdin=body.encode())
    say(f"material {MATERIAL}: created")
    changed.append(f"material {MATERIAL}")


# ------------------------------------------------------------------------------------------------------- contests
def ensure_group() -> None:
    if not exists("Group", name=GROUP):
        judgectl("group", "create", GROUP)
        say(f"group {GROUP}: created")
        changed.append(f"group {GROUP}")


def ensure_members() -> None:
    missing = [m for m in GROUP_MEMBERS if m not in members(GROUP)]
    if missing:
        judgectl("group", "add", GROUP, *missing)
        say(f"group {GROUP}: added {', '.join(missing)}")
        changed.append(f"group {GROUP} members")


# ------------------------------------------------------------------------------------------------- contest times
# The dates in deploy/dev/ui-data/contests/*.yaml are placeholders for the schema. A contest that is not there yet gets
# times relative to now (wanted_times); a normal run keeps the times the base has, so it changes nothing; with
# --refresh-times every time that no longer gives the intended state is computed again from now. A start never moves
# later (the submissions already made stay inside the window), an end moves only for the state it has to show.
DAY, HOUR = 86400, 3600


def generations() -> list:
    """(number, slug, state) of the generations of ui-personal in the base: ui-personal is 1, ui-personal-rN is N."""
    import re
    from sqlalchemy import select
    from app.models import Contest
    with db() as s:
        rows = s.execute(select(Contest.slug, Contest.state).where(Contest.slug.like(f"{PERSONAL}%"))).all()
    out = []
    for slug, state in rows:
        m = re.fullmatch(re.escape(PERSONAL) + r"(?:-r(\d+))?", slug)
        if m:
            out.append((int(m.group(1) or 1), slug, getattr(state, "value", state)))
    return sorted(out)


def personal_slug() -> str:
    """The generation in use: the newest one not archived; when every one is archived, the next (to be created)."""
    gens = generations()
    if not gens:
        return PERSONAL
    number, slug, state = gens[-1]
    return slug if state != "archived" else f"{PERSONAL}-r{number + 1}"


def actual(name: str) -> str:
    """The slug in the base of a contest of ui-data (only ui-personal has generations)."""
    return personal_slug() if name == PERSONAL else name


def slugs() -> list:
    return [actual(name) for name in CONTESTS]


def personal_spent() -> bool:
    """ui-student has pressed «Начать» in the generation in use."""
    slug = personal_slug()
    return bool(contest_state(slug)) and started_at(slug, ME) is not None


def renew_personal() -> None:
    """No admin path takes a personal start back (judgectl has none; a table is never edited here): the spent
    generation is renamed «… (старая копия)» and archived through judgectl, and the next one is created by
    apply_contests like any new contest."""
    import json
    import yaml
    slug = personal_slug()
    spec = json.loads(judgectl("contest", "show", slug, "--json"))["spec"]
    if not spec["title"].endswith(OLD_COPY):
        spec["title"] = "Витрина: личный таймер" + OLD_COPY
        with tempfile.TemporaryDirectory(prefix="ui-personal-") as tmp:
            path = Path(tmp) / f"{slug}.yaml"
            path.write_text(yaml.safe_dump(spec, allow_unicode=True, sort_keys=False), encoding="utf-8")
            judgectl("contest", "apply", path)
    judgectl("contest", "archive", slug)
    say(f"{slug}: ui-student had started it: archived as an old copy; {personal_slug()} comes instead")
    changed.append(f"contest {slug} archived")


def iso(t) -> str:
    return t.strftime("%Y-%m-%dT%H:%M:%SZ")


def parse(text):
    from datetime import datetime
    return datetime.fromisoformat(str(text).replace("Z", "+00:00")) if text else None


def started_at(contest: str, login: str):
    from sqlalchemy import select
    from app.models import Contest, Participation, User
    with db() as s:
        return s.execute(select(Participation.started_at).join(Contest, Contest.id == Participation.contest_id)
                         .join(User, User.id == Participation.user_id)
                         .where(Contest.slug == contest, User.login == login)).scalar()


def wanted_times(slug: str, now, current) -> dict:
    """{field: value} and {"problems": {label: {field: value}}} giving `slug` its intended state at `now`; a current
    time (`current`: the spec of the base, or None) is kept while it still does."""
    from datetime import timedelta as td
    cur = current or {}
    start, end = parse(cur.get("starts_at")), parse(cur.get("ends_at"))
    due = {p["label"]: p for p in cur.get("problems") or []}
    out: dict = {"problems": {}}
    if slug == "ui-upcoming":  # starts in a month, four hours long
        start = start if start and start > now + td(days=7) else now + td(days=30)
        out.update(starts_at=iso(start), ends_at=iso(start + td(hours=4)))
        return out
    if slug == "ui-over":  # ended days ago
        end = end if end and end < now - td(days=1) else now - td(days=4)
        start = start if start and start < end - td(days=7) else end - td(days=40)
        out.update(starts_at=iso(start), ends_at=iso(end))
        return out
    start = start if start and start < now - td(days=1) else now - td(days=14)  # never later than it is
    end = end if end and end > now + td(days=60) else now + td(days=365)
    out.update(starts_at=iso(start), ends_at=iso(end))
    if slug == "ui-running":
        b, e, h = (parse(due.get(x, {}).get(k)) for x, k in (("B", "due_at"), ("E", "due_at"), ("H", "available_from")))
        out["problems"] = {
            "B": {"due_at": iso(b if b and start < b < now - td(hours=1) else now - td(days=2))},
            "E": {"due_at": iso(e if e and e > now + td(days=7) else now + td(days=30))},
            "H": {"available_from": iso(h if h and now + td(days=30) < h < end else now + td(days=300))}}
    if slug == "ui-personal-started":  # ui-student's own window stays open: the duration grows from their start
        began = started_at(slug, ME)
        duration = str(cur.get("personal_duration") or "168h")
        hours = int(duration[:-1]) if duration.endswith("h") and duration[:-1].isdigit() else 168
        if began is not None and began + td(hours=hours) < now + td(days=1):
            hours = int((now - began).total_seconds() // HOUR) + 168
        out["personal_duration"] = f"{hours}h"
    return out


def contest_file(name: str, tmp: Path, refresh: bool) -> Path:
    """The contest file of ui-data with its times: those of the base for a normal run, wanted_times otherwise; the
    slug is the one in use (a generation of ui-personal)."""
    import json
    from datetime import datetime, timezone
    import yaml
    slug = actual(name)
    spec = yaml.safe_load((DATA / "contests" / f"{name}.yaml").read_text(encoding="utf-8"))
    spec["slug"] = slug
    current = json.loads(judgectl("contest", "show", slug, "--json"))["spec"] if contest_state(slug) else None
    if current is not None and not refresh:
        times = {k: current[k] for k in ("starts_at", "ends_at", "personal_duration") if current.get(k)}
        times["problems"] = {p["label"]: {k: p[k] for k in ("due_at", "available_from") if p.get(k)}
                             for p in current.get("problems") or []}
    else:
        now = datetime.now(timezone.utc).replace(second=0, microsecond=0)
        times = wanted_times(name, now, current)
    for problem in spec.get("problems") or []:
        problem.update(times["problems"].get(problem["label"], {}))
    spec.update({k: v for k, v in times.items() if k != "problems" and k in spec})
    path = tmp / f"{slug}.yaml"
    path.write_text(yaml.safe_dump(spec, allow_unicode=True, sort_keys=False), encoding="utf-8")
    return path


def apply_contests(refresh: bool = False) -> None:
    if refresh and personal_spent():
        renew_personal()
    with tempfile.TemporaryDirectory(prefix="ui-contests-") as tmp:
        for name in CONTESTS:
            apply_one(actual(name), contest_file(name, Path(tmp), refresh))


def apply_one(slug: str, path: Path) -> None:
    out = judgectl("contest", "apply", path).strip()
    if "no changes" not in out:
        changed.append(f"contest {slug}")
    for line in out.splitlines()[1:] if "no changes" not in out else []:
        say(line.strip())
    say(out.splitlines()[0] if out else f"{slug}: applied")
    state = contest_state(slug)
    if getattr(state, "value", state) == "draft":
        judgectl("contest", "publish", slug)
        say(f"{slug}: published")
        changed.append(f"contest {slug} published")


def pins() -> list:
    """(contest, label, pinned version, latest ready version) of the visible problems of the UI contests."""
    from sqlalchemy import func, select
    from sqlalchemy.orm import aliased
    from app.models import Contest, ContestProblem, ProblemVersion, VersionStatus
    pinned, ready = aliased(ProblemVersion), aliased(ProblemVersion)
    latest = (select(func.max(ready.version)).where(ready.problem_id == ContestProblem.problem_id,
                                                    ready.status == VersionStatus.ready).scalar_subquery())
    with db() as s:
        return [tuple(r) for r in s.execute(
            select(Contest.slug, ContestProblem.label, pinned.version, latest)
            .join(ContestProblem, ContestProblem.contest_id == Contest.id)
            .join(pinned, pinned.id == ContestProblem.problem_version_id)
            .where(Contest.slug.in_(slugs()), ContestProblem.hidden.is_(False))).all()]


def follow_new_versions() -> None:
    """A problem package of ui-data changed (a new ready version): the contests take it, old results stay."""
    for contest, label, version, newest in pins():
        if newest is not None and newest != version:
            judgectl("contest", "pin", contest, label, newest, "--no-rejudge")
            say(f"{contest} {label}: pinned v{newest} (was v{version})")
            changed.append(f"pin {contest} {label}")


def write_codes() -> None:
    import json
    lines = ["# Invite codes of the UI contests on judge_test (deploy/dev/ui-data.sh)."]
    for slug in ("ui-code", "ui-upcoming"):
        data = json.loads(judgectl("contest", "show", slug, "--json"))
        lines.append(f"{slug}: {data.get('invite_code')}")
    text = "\n".join(lines) + "\n"
    if CODES_FILE.exists() and CODES_FILE.read_text(encoding="utf-8") == text:
        return
    fd = os.open(CODES_FILE, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600)
    with os.fdopen(fd, "w", encoding="utf-8") as f:
        f.write(text)
    os.chmod(CODES_FILE, 0o600)
    say(f"invite codes written to {CODES_FILE} (0600)")
    changed.append("invite codes")


# ---------------------------------------------------------------------------------------------------- submissions
def zipped(directory: Path, names: list, into: Path) -> Path:
    with zipfile.ZipFile(into, "w") as z:
        for name in names:
            info = zipfile.ZipInfo(name, date_time=(2026, 12, 1, 0, 0, 0))
            z.writestr(info, (directory / name).read_bytes())
    return into


def plan(tmp: Path) -> list:
    """(contest, student, [(label, solution or None, extra dev_seed arguments)]): a student's block in a contest is
    sent only when they have no submissions there yet. ui-student is --login, dev-student-N is --user N."""
    lang = {".py": "python", ".c": "c", ".cpp": "cpp"}
    py_zip = zipped(SOL / "multifile" / "python", ["main.py", "geometry.py"], tmp / "multifile-python.zip")
    cpp_zip = zipped(SOL / "multifile" / "cpp", ["main.cpp", "geometry.h", "geometry.cpp"], tmp / "multifile-cpp.zip")
    pair, guess = EX / "pair-with-sum" / "solutions", EX / "guess-number" / "solutions"

    def code(label, path, *extra):
        return (label, path, ["--language", lang[path.suffix], *extra])

    def archive(label, path, language):
        return (label, path, ["--language", language, "--archive"] + (["--entry", "main.py"] if language == "python"
                                                                       else []))

    def answers(label, name):
        return (label, None, ["--answers-file", str(DATA / "answers" / name)])

    verdicts = ["ok.py", "wa.py", "pe.py", "partial.py", "tl_cpu.py", "tl_wall.py", "ml.py", "ol.py", "re.py",
                "re_signal.cpp", "ce.cpp", "ok.c", "ok.cpp", "slow.py"]
    return [
        ("ui-running", ME, [code("A", SOL / v) for v in verdicts]
         + [code("B", SOL / "files_stdin.py"), code("B", SOL / "files_ok.py"),
            archive("C", py_zip, "python"), archive("C", cpp_zip, "cpp"),
            code("E", pair / "wa.py"), code("E", pair / "ok.py"),
            answers("F", "quiz-partly.json"), answers("F", "quiz-right.json"),
            answers("G", "output-wrong.json"), answers("G", "output-right.json")]),
        ("ui-running", "1", [code("A", SOL / "ok.py"), code("D", guess / "ok.py"), code("E", pair / "ok.py"),
                             answers("F", "quiz-right.json")]),
        ("ui-running", "2", [code("A", SOL / "partial.py"), code("E", pair / "wa.py")]),
        ("ui-running", "3", [code("A", SOL / "wa.py"), code("A", SOL / "ok.cpp")]),
        ("ui-running", "4", [code("B", SOL / "files_ok.py"), answers("G", "output-right.json")]),
        ("ui-running", "5", [code("A", SOL / "ok.py"), code("B", SOL / "files_ok.py"),
                             archive("C", py_zip, "python")]),
        ("ui-icpc", ME, [code("A", SOL / "ok.py"), code("B", pair / "wa.py"), code("B", pair / "ok.py")]),
        ("ui-icpc", "1", [code("A", SOL / "ok.py"), code("B", pair / "ok.py"), code("C", SOL / "ok.py")]),
        ("ui-icpc", "2", [code("A", SOL / "wa.py"), code("A", SOL / "ok.py"), code("C", SOL / "ok.py")]),
        ("ui-icpc", "3", [code("C", SOL / "ok.py")]),
        ("ui-icpc", "4", [code("A", SOL / "re.py")]),
        ("ui-over", ME, [code("A", SOL / "ok.py")]),
        ("ui-personal", "1", [code("A", SOL / "ok.py")]),
        ("ui-personal", "2", [code("A", SOL / "wa.py")]),
        ("ui-personal-started", ME, [code("A", SOL / "ok.py"), code("B", SOL / "partial.py")]),
        ("ui-personal-started", "1", [code("A", SOL / "ok.py")]),
        ("ui-personal-done", ME, [code("A", SOL / "ok.py")]),
        ("ui-personal-done", "1", [code("A", SOL / "ok.py")]),
        ("ui-personal-done", "2", [code("A", SOL / "wa.py")]),
        ("ui-code", "1", [code("A", SOL / "ok.py")]),
        ("ui-code", "2", [code("A", SOL / "wa.py")]),
        ("ui-code", "3", [code("B", pair / "ok.py")]),
        ("ui-group", "1", [code("A", SOL / "ok.py")]),
        ("ui-group", "2", [code("A", SOL / "partial.py")]),
        ("ui-group", ME, [code("A", SOL / "wa.py")]),
    ]


def who(student: str) -> list:
    return ["--login", student] if not student.isdigit() else ["--user", student]


def login_of(student: str) -> str:
    return student if not student.isdigit() else f"dev-student-{student}"


def send(name: str, student: str, items: list, label: str = None) -> None:
    """The items the student has not sent yet: their submissions in the contest (with `label`: to that problem) are
    counted, and that many items from the start of the list are taken as sent (the order is fixed), so a run that
    stopped half-way is completed and a finished block is skipped."""
    contest = actual(name)
    done = count_submissions(contest, login_of(student), label)
    items = items[done:]
    if not items:
        return
    for label_, path, extra in items:
        args = [PY, "-m", "app.dev_seed", "--contest", contest, "--label", label_, *who(student), *extra]
        if path is not None:
            args += ["--source", str(path)]
        run(args)
    say(f"{contest}: {login_of(student)} sent {len(items)} submission(s)")
    changed.append(f"submissions {contest} {login_of(student)}")


def seed(refresh: bool = False) -> None:
    import_problems()
    ensure_material()
    ensure_group()
    apply_contests(refresh)
    follow_new_versions()
    with tempfile.TemporaryDirectory(prefix="ui-data-") as tmp:
        blocks = plan(Path(tmp))
        for contest, student, items in blocks:
            if contest == "ui-group":
                ensure_members()  # dev-student-1/2 exist by now (dev_seed creates them on their first submission)
            send(contest, student, items)
    write_codes()
    wait("judging of the submissions", lambda: active_judgements() == 0, 900)


def active_queued() -> int:
    from sqlalchemy import func, select
    from app.models import Contest, ContestProblem, Judgement, Submission, User
    from app.student.submissions import ACTIVE
    with db() as s:
        return s.execute(select(func.count()).select_from(Judgement)
                         .join(Submission, Submission.id == Judgement.submission_id)
                         .join(ContestProblem, ContestProblem.id == Submission.contest_problem_id)
                         .join(Contest, Contest.id == ContestProblem.contest_id)
                         .join(User, User.id == Submission.user_id)
                         .where(Contest.slug == QUEUED[0], ContestProblem.label == QUEUED[1], User.login == ME,
                                Judgement.status.in_(ACTIVE))).scalar_one()


def queued() -> None:
    """With no worker running: two submissions of ui-student to the interactive D of ui-running that stay «queued»
    until a worker starts (deploy/dev/dev-stack.sh start public vite: a stack without one). Sent again only when none
    of them is waiting any more (a worker has judged them since)."""
    if active_queued():
        return
    guess = EX / "guess-number" / "solutions"
    for path in (guess / "ok.py", guess / "wa_linear.py"):
        run([PY, "-m", "app.dev_seed", "--contest", QUEUED[0], "--label", QUEUED[1], "--login", ME,
             "--language", "python", "--source", str(path)])
    say(f"{QUEUED[0]} {QUEUED[1]}: {ME} sent 2 submissions left in the queue")
    changed.append("queued submissions")


def needs_worker(refresh: bool = False) -> list:
    """What would need a worker (a check of a new version, judging): nothing - the run goes without one, and the
    submissions left in the queue stay there. Uses the dry runs of judgectl and the same counts as seed."""
    reasons = []
    if refresh and personal_spent():  # a new generation of ui-personal brings its submissions
        reasons.append(f"a new generation of {PERSONAL}")
    with tempfile.TemporaryDirectory(prefix="ui-packages-") as tmp:
        for directory in packages(Path(tmp)):
            if "already exists" not in judgectl("problem", "import", directory, "--dry-run"):
                reasons.append(f"problem {directory.name}")
    for slug in EXAMPLE_PROBLEMS + UI_PROBLEMS:
        if getattr(latest_status(slug), "value", None) == "pending_check":
            reasons.append(f"check of {slug}")
    for slug in slugs():  # a contest to create brings submissions (counted below); times need no worker
        if not contest_state(slug):
            reasons.append(f"contest {slug}")
    if any(newest is not None and newest != version for _c, _l, version, newest in pins()):
        reasons.append("a new version to pin")
    with tempfile.TemporaryDirectory(prefix="ui-data-") as tmp:
        for contest, student, items in plan(Path(tmp)):
            if count_submissions(actual(contest), login_of(student)) < len(items):
                reasons.append(f"submissions {contest} {login_of(student)}")
    if active_judgements():
        reasons.append("submissions waiting for judging")
    return reasons


def main(argv: list) -> int:
    if os.environ.get("JUDGE_DEV") != "1":
        print("ui-data: writes test data: run it through deploy/dev/ui-data.sh", file=sys.stderr)
        return 2
    from sqlalchemy.engine import make_url
    if make_url(os.environ["DATABASE_URL"]).database != "judge_test":
        print("ui-data: DATABASE_URL is not judge_test: refusing", file=sys.stderr)
        return 2
    step = argv[0] if argv else ""
    if step == "seed":
        seed(refresh="--refresh-times" in argv[1:])
    elif step == "queued":
        queued()
    elif step == "needs-worker":
        reasons = needs_worker(refresh="--refresh-times" in argv[1:])
        say("a worker is needed: " + "; ".join(reasons) if reasons else "no worker needed")
        return 0 if reasons else 3
    else:
        print(__doc__, file=sys.stderr)
        return 2
    say("changed: " + ", ".join(changed) if changed else "nothing to change")
    return 0


if __name__ == "__main__":
    raise SystemExit(main(sys.argv[1:]))
