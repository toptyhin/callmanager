from datetime import datetime
from sqlalchemy import String, Integer, Boolean, DateTime, ForeignKey, Text, Index, func, Enum as SQLEnum
from sqlalchemy.orm import Mapped, mapped_column, relationship
from backend.db.base import Base
import enum

class ContactStage(str, enum.Enum):
    """Этапы воронки продаж. Значения соответствуют фронтенду."""
    ORDER = "order"  # Заказ / Новая заявка
    KP_SENT = "kp_sent"  # Отправлено КП
    LPR_FOUND = "lpr_found"  # Выявлен ЛПР
    CALLBACK = "callback"  # Перезвон
    BAD_NUMBER = "bad_number"  # Некорректный номер
    REJECT = "reject"  # Отказ
    CLIENT = "client"  # Наш клиент
    NEW_LEAD = "new_lead"  # Новый лид (legacy, используйте ORDER)

class Contact(Base):
    __tablename__ = "contacts"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    name: Mapped[str] = mapped_column(String(255), nullable=False)
    first_name: Mapped[str | None] = mapped_column(String(100))
    last_name: Mapped[str | None] = mapped_column(String(100))
    middle_name: Mapped[str | None] = mapped_column(String(100))
    company: Mapped[str | None] = mapped_column(String(255))
    phone: Mapped[str | None] = mapped_column(String(20), index=True)
    phone_formatted: Mapped[str | None] = mapped_column(String(30))
    email: Mapped[str | None] = mapped_column(String(255))
    site: Mapped[str | None] = mapped_column(String(255))
    inn: Mapped[str | None] = mapped_column(String(12), index=True)
    address: Mapped[str | None] = mapped_column(Text)
    region: Mapped[str | None] = mapped_column(String(100))
    role: Mapped[str | None] = mapped_column(String(100))
    time: Mapped[str | None] = mapped_column(String(50))
    stage: Mapped[ContactStage] = mapped_column(SQLEnum(ContactStage, native_enum=False), default=ContactStage.ORDER, index=True)
    responsible_id: Mapped[int | None] = mapped_column(ForeignKey("users.id"), nullable=True, index=True)
    last_call_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), index=True)
    notes: Mapped[str | None] = mapped_column(Text)
    comment: Mapped[str | None] = mapped_column(Text)
    urgent: Mapped[bool] = mapped_column(Boolean, default=False, index=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())
    deleted_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)

    __table_args__ = (Index('ix_contact_phone_inn', 'phone', 'inn'),)

    # Relationships
    responsible: Mapped["User | None"] = relationship("User", foreign_keys=[responsible_id], lazy="joined")
    tags_rel: Mapped[list["ContactTag"]] = relationship("ContactTag", back_populates="contact", cascade="all, delete-orphan", lazy="joined")

class ContactTag(Base):
    __tablename__ = "contact_tags"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    contact_id: Mapped[int] = mapped_column(ForeignKey("contacts.id"), nullable=False, index=True)
    tag: Mapped[str] = mapped_column(String(50), nullable=False, index=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())

    # Relationships
    contact: Mapped["Contact"] = relationship("Contact", back_populates="tags_rel")

    __table_args__ = (Index('uq_contact_tag', 'contact_id', 'tag', unique=True),)