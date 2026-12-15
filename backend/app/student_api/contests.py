"""/api/contests of a student: the list, the page of a contest, entering (with a code), the personal start and the
leaderboard (docs/STUDENT_API.md §6). The services are app/student/contests.py and standings.py."""
from __future__ import annotations

from datetime import timedelta
from typing import Annotated, Literal, Optional

from fastapi import APIRouter, Depends, Request
from pydantic import BaseModel, BeforeValidator, ConfigDict, Field, StrictStr
from sqlalchemy.orm import Session

from ..auth_api import Current, client_ip, get_db, now
from ..ids import Id
from ..jsonable import plain
from ..student import contests as sc
from ..student import standings as ss
from ..student.common import StudentError
from .deps import refused, student_session
from .types import Slug

router = APIRouter()


class EnterBody(BaseModel):
    model_config = ConfigDict(extra="forbid")
    code: Optional[StrictStr] = Field(None, max_length=64, description="the invite code of the contest, if it has one; "
                                      "spaces, dashes and the letter case do not matter")


class Strict(BaseModel):
    """Answers: a key the model does not know is an error (500 and a failing test), never dropped quietly."""
    model_config = ConfigDict(extra="forbid")


# a duration as the JSON of FastAPI has always given it: seconds (plain() leaves timedelta as it is)
Seconds = Annotated[float, BeforeValidator(lambda v: v.total_seconds() if isinstance(v, timedelta) else v)]


class WindowOut(Strict):
    start: str
    end: Optional[str]


class ContestRowOut(Strict):
    """A contest in the list; times are UTC with Z, personal_duration in seconds."""
    slug: str
    title: str
    mode: Literal["full", "own_results"]
    phase: Literal["before", "running", "over"]
    state: Literal["published", "archived"]
    starts_at: str
    ends_at: Optional[str]
    timing_mode: Literal["fixed", "personal"]
    personal_duration: Optional[Seconds]
    access_mode: Literal["open", "code", "groups", "code_or_groups"]
    has_access: bool
    joined: bool
    joined_via: Optional[Literal["open", "code", "group"]]
    started_at: Optional[str]
    window: Optional[WindowOut] = Field(description="the student's window; null: a personal contest not started")
    standings_open: bool


class ContestListOut(Strict):
    items: list[ContestRowOut]
    server_time: str


class GroupRefOut(Strict):
    id: int
    name: str


class AfterDueOut(Strict):
    statement: Literal["visible", "hidden"]
    submit: Literal["no", "late", "yes"]


class MineOut(Strict):
    submissions: int
    best: Optional[str] = Field(description="the best points by the current judgements; null: nothing judged yet")


class ContestProblemRowOut(Strict):
    label: str
    titles: dict[str, str]
    max_score: str
    available_from: Optional[str]
    due_at: Optional[str]
    after_due: AfterDueOut
    statement_open: bool
    mine: MineOut


class ContestPageOut(ContestRowOut):
    """The row and server_time; the rest only with mode full. problems is empty before the student's time begins
    (problem_count says how many). entered only in the answer to enter."""
    server_time: str
    description_md: Optional[str] = None
    groups: list[GroupRefOut] = []
    problem_count: int = 0
    problems: list[ContestProblemRowOut] = []
    entered: Optional[Literal["ok", "rejoin_with_code"]] = None


PAGE = {"response_model": ContestPageOut, "response_model_exclude_unset": True}


@router.get("/contests", response_model=ContestListOut)
def list_contests(request: Request, db: Session = Depends(get_db),
                  cur: Current = Depends(student_session)) -> ContestListOut:
    """Contests the student sees (mode full) or took part in (mode own_results), newest start first."""
    return ContestListOut.model_validate(plain({"items": sc.my_contests(db, cur.user, now(request)),
                                                "server_time": now(request)}))


@router.get("/contests/{slug}", **PAGE)
def get_contest(slug: Slug, request: Request, db: Session = Depends(get_db),
                cur: Current = Depends(student_session)) -> ContestPageOut:
    """The page of a contest with server_time; before the student's time begins the problems are not named (an empty
    list and problem_count). 404 contest_not_found: a draft, a contest of other groups, no such contest."""
    try:
        return ContestPageOut.model_validate(plain(sc.contest_view(db, cur.user, slug, now(request))))
    except StudentError as exc:
        raise refused(exc) from exc


@router.post("/contests/{slug}/enter", **PAGE)
def enter_contest(slug: Slug, request: Request, body: Optional[EnterBody] = None, db: Session = Depends(get_db),
                  cur: Current = Depends(student_session)) -> ContestPageOut:
    """Enter a contest ({code} for a contest with an invite code). Every attempt is recorded, right or wrong; at most
    JUDGE_ENTER_RATE in 10 minutes (429 rate_limited with Retry-After, not recorded). The contest page with
    `entered`: ok | rejoin_with_code."""
    at = now(request)
    try:
        outcome = sc.enter(db, cur.user, slug, at, request.app.state.settings.submit, body.code if body else None,
                           ip=client_ip(request))
    except StudentError as exc:
        db.rollback()
        raise refused(exc) from exc
    db.commit()  # the attempt counts whatever its outcome
    if not outcome.ok:
        raise refused(StudentError(outcome.code))
    page = sc.contest_view(db, cur.user, slug, at)
    page["entered"] = outcome.code
    return ContestPageOut.model_validate(plain(page))


@router.post("/contests/{slug}/start", **PAGE)
def start_contest(slug: Slug, request: Request, db: Session = Depends(get_db),
                  cur: Current = Depends(student_session)) -> ContestPageOut:
    """The personal start («Начать») of a contest with timing personal: once, with access. The contest page."""
    at = now(request)
    try:
        sc.start(db, cur.user, slug, at)
    except StudentError as exc:
        db.rollback()
        raise refused(exc) from exc
    db.commit()
    return ContestPageOut.model_validate(plain(sc.contest_view(db, cur.user, slug, at)))


@router.get("/contests/{slug}/standings")
def get_standings(slug: Slug, request: Request, group: Optional[Id] = None, db: Session = Depends(get_db),
                  cur: Current = Depends(student_session)):
    """The leaderboard as the student may see it now (frozen per the contest), optionally only the current members of
    one of the contest's groups. 403 standings_closed; 404 group_not_found (not a group of this contest)."""
    try:
        return plain(ss.standings(db, cur.user, slug, now(request), group))
    except StudentError as exc:
        raise refused(exc) from exc
