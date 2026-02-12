from datetime import datetime
from typing import List, Optional
from backend.models.contact import ContactStage, Contact as ContactModel
from pydantic import BaseModel

class ContactBase(BaseModel):
    name: str
    first_name: Optional[str] = None
    last_name: Optional[str] = None
    middle_name: Optional[str] = None
    company: Optional[str] = None
    phone: Optional[str] = None
    phone_formatted: Optional[str] = None
    email: Optional[str] = None
    site: Optional[str] = None
    inn: Optional[str] = None
    address: Optional[str] = None
    region: Optional[str] = None
    role: Optional[str] = None
    time: Optional[str] = None
    stage: ContactStage = ContactStage.ORDER
    tags: List[str] = []
    notes: Optional[str] = None
    comment: Optional[str] = None
    urgent: bool = False

class ContactCreate(ContactBase):
    """Схема для создания контакта"""
    responsible_id: Optional[int] = None

class ContactUpdate(BaseModel):
    """Схема для обновления контакта (все поля опциональны)"""
    name: Optional[str] = None
    first_name: Optional[str] = None
    last_name: Optional[str] = None
    middle_name: Optional[str] = None
    company: Optional[str] = None
    phone: Optional[str] = None
    phone_formatted: Optional[str] = None
    email: Optional[str] = None
    site: Optional[str] = None
    inn: Optional[str] = None
    address: Optional[str] = None
    region: Optional[str] = None
    role: Optional[str] = None
    time: Optional[str] = None
    stage: Optional[ContactStage] = None
    tags: Optional[List[str]] = None
    responsible_id: Optional[int] = None
    notes: Optional[str] = None
    comment: Optional[str] = None
    urgent: Optional[bool] = None

class Contact(ContactBase):
    """Схема ответа API - соответствует ожиданиям фронтенда"""
    id: int
    responsible: Optional[str] = None  # Имя ответственного пользователя
    responsible_id: Optional[int] = None
    last_call: Optional[str] = None  # Форматированная дата последнего звонка (DD.MM.YYYY)
    last_call_at: Optional[datetime] = None  # Полная дата-время для внутреннего использования
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True

class ContactListResponse(BaseModel):
    """Схема для списка контактов с пагинацией"""
    items: List[Contact]
    total: int
    page: int
    per_page: int
    total_pages: int


def contact_model_to_schema(contact: ContactModel) -> Contact:
    """
    Конвертирует SQLAlchemy модель Contact в Pydantic схему Contact.
    Извлекает теги из relationship и имя ответственного.
    """
    # Извлекаем теги из relationship
    tags = [tag.tag for tag in contact.tags_rel] if contact.tags_rel else []
    
    # Извлекаем имя ответственного из relationship
    responsible = contact.responsible.name if contact.responsible else None
    
    # Форматируем дату последнего звонка
    last_call = None
    if contact.last_call_at:
        last_call = contact.last_call_at.strftime('%d.%m.%Y')
    
    return Contact(
        id=contact.id,
        name=contact.name,
        first_name=contact.first_name,
        last_name=contact.last_name,
        middle_name=contact.middle_name,
        company=contact.company,
        phone=contact.phone,
        phone_formatted=contact.phone_formatted,
        email=contact.email,
        site=contact.site,
        inn=contact.inn,
        address=contact.address,
        region=contact.region,
        role=contact.role,
        time=contact.time,
        stage=contact.stage,
        tags=tags,
        notes=contact.notes,
        comment=contact.comment,
        urgent=contact.urgent,
        responsible=responsible,
        responsible_id=contact.responsible_id,
        last_call=last_call,
        last_call_at=contact.last_call_at,
        created_at=contact.created_at,
        updated_at=contact.updated_at,
    )
