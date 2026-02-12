from datetime import datetime
from sqlalchemy import String, Integer, Boolean, DateTime, ForeignKey, Text, Index, Enum as SQLEnum, func
from sqlalchemy.orm import Mapped, mapped_column, relationship
from backend.db.base import Base
import enum

class CallStatus(str, enum.Enum):
    IN_PROGRESS = "in_progress"
    COMPLETED = "completed"
    CANCELLED = "cancelled"

class CallOutcome(str, enum.Enum):
    SUCCESS = "success"
    NO_ANSWER = "no_answer"
    BUSY = "busy"
    REJECTED = "rejected"
    WRONG_NUMBER = "wrong_number"

class Call(Base):
    __tablename__ = "calls"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    contact_id: Mapped[int] = mapped_column(ForeignKey("contacts.id"), nullable=False, index=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"), nullable=False, index=True)
    started_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    finished_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    duration_seconds: Mapped[int] = mapped_column(Integer, default=0)
    status: Mapped[CallStatus] = mapped_column(SQLEnum(CallStatus), default=CallStatus.IN_PROGRESS)
    outcome: Mapped[CallOutcome | None] = mapped_column(SQLEnum(CallOutcome), nullable=True)
    result_comment: Mapped[str | None] = mapped_column(Text, nullable=True)

    checklist: Mapped[list["CallChecklist"]] = relationship(back_populates="call", cascade="all, delete-orphan")

class CallChecklist(Base):
    __tablename__ = "call_checklist"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    call_id: Mapped[int] = mapped_column(ForeignKey("calls.id"), nullable=False, index=True)
    script_step_id: Mapped[int] = mapped_column(ForeignKey("call_script_steps.id"), nullable=False)
    is_checked: Mapped[bool] = mapped_column(Boolean, default=False)
    checked_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))

    call: Mapped["Call"] = relationship(back_populates="checklist")
    script_step: Mapped["CallScriptStep"] = relationship(back_populates="checklist_items")

    __table_args__ = (Index('uq_call_step', 'call_id', 'script_step_id', unique=True),)