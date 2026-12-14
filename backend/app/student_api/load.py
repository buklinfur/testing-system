"""GET /api/load: the load indicator for any fully logged-in user (a student, and an admin too): queue length, busy
workers, expected wait, and for a student their own best place in the queue. One moment of the database (D-067,
docs/QUEUE.md «Снимок на один момент»)."""
from __future__ import annotations

from typing import Literal, Optional

from fastapi import APIRouter, Depends, Request
from pydantic import BaseModel, ConfigDict
from sqlalchemy.orm import Session

from .. import queue
from ..auth_api import Current, current_session, get_db
from ..jsonable import plain
from ..models import Role

router = APIRouter()


class LoadOut(BaseModel):
    """The load indicator; my_position and my_wait_seconds are null unless a student has something queued."""
    model_config = ConfigDict(extra="forbid")
    level: Literal["free", "busy", "overloaded", "offline"]
    queue_length: int
    workers_online: int
    workers_busy: int
    typical_seconds: float
    my_position: Optional[int]
    my_wait_seconds: Optional[int]
    server_time: str


@router.get("/load", response_model=LoadOut)
def get_load(request: Request, db: Session = Depends(get_db), cur: Current = Depends(current_session)) -> LoadOut:
    """Queue length, busy workers, typical judging time and, for a student with something queued, their best place
    and expected wait."""
    me = cur.user.id if cur.user.role == Role.student else None
    db.commit()  # end the transaction the session check read in: the snapshot starts its own (read_one_moment)
    at = queue.read_one_moment(db)
    out = queue.load_snapshot(db, request.app.state.settings.queue, user_id=me).to_dict()
    db.rollback()
    out["server_time"] = at
    return LoadOut.model_validate(plain(out))
