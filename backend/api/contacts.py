"""
API endpoints для работы с контактами.
Демонстрирует использование схем и сериализации данных.
"""
import csv
import io
import re
from typing import List, Dict, Any
from sqlalchemy import select, func
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload
from fastapi import APIRouter, Depends, Query, UploadFile, File, HTTPException
from fastapi.responses import StreamingResponse
from backend.db.session import get_db
from backend.models.contact import Contact as ContactModel, ContactTag, ContactStage
from backend.schemas.contact import Contact, ContactListResponse, ContactCreate, ContactUpdate, contact_model_to_schema
from openpyxl import load_workbook, Workbook
from openpyxl.utils import get_column_letter

# Поддержка старого формата Excel .xls
try:
    import xlrd  # type: ignore
    HAS_XLRD = True
except ImportError:
    HAS_XLRD = False

router = APIRouter(prefix="/api/contacts", tags=["contacts"])


@router.get("/", response_model=ContactListResponse)
async def get_contacts(
    page: int = Query(1, ge=1),
    per_page: int = Query(20, ge=1, le=100),
    stage: str | None = Query(None),
    search: str | None = Query(None),
    db: AsyncSession = Depends(get_db),
):
    """
    Получить список контактов с пагинацией и фильтрацией.
    Возвращает данные в формате, соответствующем ожиданиям фронтенда.
    """
    # Базовый запрос с загрузкой relationships
    query = select(ContactModel).options(
        selectinload(ContactModel.responsible),
        selectinload(ContactModel.tags_rel)
    )
    
    # Фильтры
    if stage:
        query = query.where(ContactModel.stage == stage)
    
    if search:
        search_filter = (
            ContactModel.name.ilike(f"%{search}%") |
            ContactModel.company.ilike(f"%{search}%") |
            ContactModel.phone.ilike(f"%{search}%") |
            ContactModel.inn.ilike(f"%{search}%")
        )
        query = query.where(search_filter)
    
    # Подсчет общего количества
    count_query = select(func.count()).select_from(ContactModel)
    total = await db.scalar(count_query)
    
    # Пагинация
    offset = (page - 1) * per_page
    query = query.offset(offset).limit(per_page)
    
    # Выполнение запроса
    result = await db.execute(query)
    contacts = result.scalars().all()
    
    # Конвертация в схемы
    items = [contact_model_to_schema(contact) for contact in contacts]
    
    total_pages = (total + per_page - 1) // per_page if total > 0 else 0
    
    return ContactListResponse(
        items=items,
        total=total,
        page=page,
        per_page=per_page,
        total_pages=total_pages,
    )


@router.get("/export")
async def export_contacts(
    stage: str | None = Query(default=None, description="Фильтр по этапу"),
    search: str | None = Query(default=None, description="Поиск по имени, компании, телефону, ИНН"),
    db: AsyncSession = Depends(get_db),
):
    """
    Экспортирует контакты в Excel файл (.xlsx).
    Поддерживает фильтрацию по этапу и поиск.
    """
    # Нормализуем параметры (убираем пустые строки)
    if stage is not None and isinstance(stage, str) and stage.strip() == '':
        stage = None
    if search is not None and isinstance(search, str) and search.strip() == '':
        search = None
    # Базовый запрос
    query = select(ContactModel).options(
        selectinload(ContactModel.responsible),
        selectinload(ContactModel.tags_rel)
    )
    
    # Применяем фильтры
    if stage:
        query = query.where(ContactModel.stage == stage)
    
    if search:
        search_filter = (
            ContactModel.name.ilike(f"%{search}%") |
            ContactModel.company.ilike(f"%{search}%") |
            ContactModel.phone.ilike(f"%{search}%") |
            ContactModel.inn.ilike(f"%{search}%")
        )
        query = query.where(search_filter)
    
    # Получаем все контакты (без пагинации для экспорта)
    result = await db.execute(query)
    contacts = result.scalars().all()
    
    # Создаем Excel файл
    workbook = Workbook()
    sheet = workbook.active
    sheet.title = "Контакты"
    
    # Заголовки
    headers = [
        "ID", "Имя", "Компания", "Телефон", "ИНН", "Email", 
        "Адрес", "Регион", "Роль", "Этап", "Теги", 
        "Ответственный", "Заметки", "Последний звонок", "Дата создания"
    ]
    
    for col_idx, header in enumerate(headers, start=1):
        cell = sheet.cell(row=1, column=col_idx)
        cell.value = header
        cell.font = cell.font.copy(bold=True)
    
    # Данные
    stage_labels = {
        ContactStage.ORDER: "Заказ",
        ContactStage.KP_SENT: "Отправлено КП",
        ContactStage.LPR_FOUND: "Выявлен ЛПР",
        ContactStage.CALLBACK: "Перезвон",
        ContactStage.BAD_NUMBER: "Некорректный номер",
        ContactStage.REJECT: "Отказ",
        ContactStage.CLIENT: "Клиент",
        ContactStage.NEW_LEAD: "Новый лид",
    }
    
    for row_idx, contact in enumerate(contacts, start=2):
        tags = ', '.join([tag.tag for tag in contact.tags_rel]) if contact.tags_rel else ''
        responsible = contact.responsible.name if contact.responsible else ''
        last_call = contact.last_call_at.strftime('%d.%m.%Y') if contact.last_call_at else ''
        created_at = contact.created_at.strftime('%d.%m.%Y %H:%M') if contact.created_at else ''
        stage_text = stage_labels.get(contact.stage, str(contact.stage))
        
        row_data = [
            contact.id,
            contact.name or '',
            contact.company or '',
            contact.phone or '',
            contact.inn or '',
            contact.email or '',
            contact.address or '',
            contact.region or '',
            contact.role or '',
            stage_text,
            tags,
            responsible,
            contact.notes or '',
            last_call,
            created_at,
        ]
        
        for col_idx, value in enumerate(row_data, start=1):
            sheet.cell(row=row_idx, column=col_idx).value = value
    
    # Автоподбор ширины колонок
    for col_idx in range(1, len(headers) + 1):
        column_letter = get_column_letter(col_idx)
        max_length = 0
        for row in sheet[column_letter]:
            try:
                if row.value:
                    max_length = max(max_length, len(str(row.value)))
            except:
                pass
        adjusted_width = min(max_length + 2, 50)
        sheet.column_dimensions[column_letter].width = adjusted_width
    
    # Сохраняем в BytesIO
    output = io.BytesIO()
    workbook.save(output)
    output.seek(0)
    
    # Возвращаем файл
    return StreamingResponse(
        io.BytesIO(output.read()),
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={
            "Content-Disposition": f"attachment; filename=contacts_export.xlsx"
        }
    )


@router.post("/import")
async def import_contacts(
    file: UploadFile = File(...),
    db: AsyncSession = Depends(get_db),
):
    """
    Импортирует контакты из Excel (.xlsx, .xls) или CSV файла.
    Автоматически определяет маппинг колонок на поля контакта.
    """
    # Проверка типа файла по расширению
    file_extension = file.filename.split('.')[-1].lower() if file.filename else ''
    if file_extension not in ['xlsx', 'xls', 'csv']:
        raise HTTPException(
            status_code=400,
            detail="Неподдерживаемый тип файла. Разрешены только Excel (.xlsx, .xls) и CSV (.csv)"
        )
    
    # Читаем файл
    file_content = await file.read()
    
    if len(file_content) > 10 * 1024 * 1024:  # 10 МБ
        raise HTTPException(status_code=400, detail="Файл слишком большой. Максимальный размер: 10 МБ")
    
    # Определяем тип файла по содержимому
    file_type = detect_file_type(file_content, file.filename or '')
    
    # Если файл имеет расширение .xls или .xlsx, приоритетно обрабатываем как Excel
    # даже если detect_file_type определил как CSV (возможно неправильно)
    if file_extension in ['xlsx', 'xls'] and file_type == 'csv':
        # Проверяем, не является ли файл бинарным
        # Если первые байты нечитаемые (>127), это точно бинарный файл
        if len(file_content) > 0 and (file_content[0] > 127 or 
            (len(file_content) > 1 and file_content[1] > 127)):
            file_type = 'excel'  # Принудительно обрабатываем как Excel
    
    # Парсим файл с fallback логикой
    headers = []
    rows = []
    last_error = None
    
    try:
        if file_type == 'csv':
            # Перед обработкой как CSV проверяем, не является ли файл бинарным
            if file_extension in ['xlsx', 'xls']:
                # Если расширение Excel, но определили как CSV, пробуем сначала Excel
                try:
                    headers, rows = parse_excel_file(file_content)
                    file_type = 'excel'  # Обновляем тип
                except Exception:
                    # Если не получилось как Excel, пробуем как CSV
                    headers, rows = parse_csv_file(file_content)
            else:
                headers, rows = parse_csv_file(file_content)
        elif file_type == 'excel':
            try:
                headers, rows = parse_excel_file(file_content)
            except (ValueError, Exception) as excel_error:
                # Если не удалось открыть как Excel
                last_error = excel_error
                # Если расширение .xls/.xlsx, не пробуем CSV - это точно Excel файл
                if file_extension in ['xlsx', 'xls']:
                    raise excel_error
                # Если расширение csv, но определили как excel, пробуем CSV
                elif file_extension == 'csv':
                    try:
                        headers, rows = parse_csv_file(file_content)
                        last_error = None  # Успешно обработали как CSV
                    except Exception as csv_error:
                        last_error = csv_error
                else:
                    raise excel_error
        else:
            # Если не удалось определить тип, пробуем оба варианта
            # Сначала пробуем как Excel (если расширение xlsx/xls)
            if file_extension in ['xlsx', 'xls']:
                try:
                    headers, rows = parse_excel_file(file_content)
                except (ValueError, Exception) as excel_error:
                    # Если не Excel, пробуем как CSV только если файл текстовый
                    last_error = excel_error
                    # Проверяем, является ли файл текстовым
                    try:
                        text = file_content.decode('utf-8-sig')
                        readable_chars = sum(1 for c in text[:100] if c.isprintable() or c in '\n\r\t')
                        if readable_chars > 50:  # Хотя бы половина читаемых символов
                            headers, rows = parse_csv_file(file_content)
                            last_error = None  # Успешно обработали как CSV
                        else:
                            raise excel_error  # Файл бинарный, не может быть CSV
                    except (UnicodeDecodeError, Exception):
                        raise excel_error  # Файл бинарный, не может быть CSV
            else:
                # Если расширение csv, пробуем как CSV
                headers, rows = parse_csv_file(file_content)
    except Exception as e:
        last_error = e
    
    # Если была ошибка и не удалось обработать файл
    if last_error:
        error_msg = str(last_error)
        if "not a zip file" in error_msg.lower() or "File is not a zip file" in error_msg:
            raise HTTPException(
                status_code=400,
                detail="Файл не является валидным Excel файлом. Убедитесь, что файл имеет правильное расширение (.xlsx для Excel или .csv для CSV). Если это CSV файл, убедитесь, что он сохранен с расширением .csv"
            )
        raise HTTPException(status_code=400, detail=f"Ошибка чтения файла: {error_msg}")
    
    if not headers or len(headers) == 0:
        raise HTTPException(status_code=400, detail="Файл пустой или не содержит заголовков")
    
    if len(rows) == 0:
        raise HTTPException(status_code=400, detail="Файл не содержит данных")
    
    # Создаем маппинг колонок на поля
    column_mapping: Dict[int, str] = {}
    for idx, header in enumerate(headers):
        field = auto_map_field(header)
        if field:
            column_mapping[idx] = field
    
    if not column_mapping:
        # Формируем список найденных заголовков для отладки
        headers_list = ', '.join([f'"{h}"' for h in headers[:10]])  # Показываем первые 10
        if len(headers) > 10:
            headers_list += f' ... (всего {len(headers)} колонок)'
        
        raise HTTPException(
            status_code=400,
            detail=f"Не удалось определить маппинг колонок. Найденные заголовки: {headers_list}. "
                   f"Убедитесь, что файл содержит колонки с названиями, содержащими: имя/name, компания/company, "
                   f"телефон/phone, ИНН/inn и т.д. (поддерживаются частичные совпадения)"
        )
    
    # Создаем контакты
    created_count = 0
    skipped_count = 0
    errors = []
    
    for row_idx, row in enumerate(rows, start=2):  # start=2 потому что первая строка - заголовки
        try:
            # Создаем словарь с данными контакта
            contact_data: Dict[str, Any] = {}
            
            for col_idx, field_name in column_mapping.items():
                if col_idx < len(row):
                    value = row[col_idx]
                    if value:
                        contact_data[field_name] = str(value).strip()
            
            # Проверяем обязательные поля (имя или телефон или компания)
            if not (contact_data.get('name') or contact_data.get('phone') or contact_data.get('company')):
                skipped_count += 1
                continue
            
            # Проверяем и обрезаем поле phone, если оно превышает 20 символов
            if 'phone' in contact_data and contact_data['phone']:
                phone_value = contact_data['phone']
                if len(phone_value) > 20:
                    contact_data['phone'] = phone_value[:20]
            
            # Обрабатываем теги (поддерживаем запятую и точку с запятой как разделители)
            tags = []
            if 'tags' in contact_data:
                tags_str = contact_data.pop('tags', '')
                # Разделяем по запятой или точке с запятой
                tags = [t.strip() for t in re.split(r'[,;]', tags_str) if t.strip()]
            
            # Обрабатываем этап
            stage = ContactStage.ORDER  # Значение по умолчанию
            if 'stage' in contact_data:
                stage_str = contact_data.pop('stage', '').strip()
                if stage_str:
                    # Приводим к нижнему регистру для сравнения
                    stage_str_lower = stage_str.lower().strip()
                    try:
                        # Пробуем создать enum напрямую из строки в нижнем регистре
                        stage = ContactStage(stage_str_lower)
                    except ValueError:
                        # Пробуем маппить русские названия и другие варианты
                        stage_mapping = {
                            'заказ': ContactStage.ORDER,
                            'новый': ContactStage.ORDER,
                            'новый лид': ContactStage.ORDER,
                            'order': ContactStage.ORDER,  # Явное указание
                            'отправлено кп': ContactStage.KP_SENT,
                            'кп отправлено': ContactStage.KP_SENT,
                            'kp_sent': ContactStage.KP_SENT,
                            'выявлен лпр': ContactStage.LPR_FOUND,
                            'лпр найден': ContactStage.LPR_FOUND,
                            'lpr_found': ContactStage.LPR_FOUND,
                            'перезвон': ContactStage.CALLBACK,
                            'callback': ContactStage.CALLBACK,
                            'некорректный номер': ContactStage.BAD_NUMBER,
                            'bad_number': ContactStage.BAD_NUMBER,
                            'отказ': ContactStage.REJECT,
                            'reject': ContactStage.REJECT,
                            'клиент': ContactStage.CLIENT,
                            'client': ContactStage.CLIENT,
                        }
                        stage = stage_mapping.get(stage_str_lower, ContactStage.ORDER)
            
            # Убеждаемся, что stage - это enum значение, а не строка
            if not isinstance(stage, ContactStage):
                # Если это строка, пытаемся преобразовать
                if isinstance(stage, str):
                    try:
                        stage = ContactStage(stage.lower())
                    except ValueError:
                        stage = ContactStage.ORDER
                else:
                    stage = ContactStage.ORDER
            
            # Дополнительная проверка: убеждаемся, что значение enum правильное
            # Получаем строковое значение enum (должно быть "order", "kp_sent" и т.д.)
            # и создаем enum заново из значения, чтобы гарантировать правильный тип
            if isinstance(stage, ContactStage):
                stage_value = stage.value  # Получаем строковое значение ("order", "kp_sent" и т.д.)
                stage = ContactStage(stage_value)  # Создаем enum из значения
            else:
                stage = ContactStage.ORDER
            
            # Создаем контакт
            contact = ContactModel(
                name=contact_data.get('name', 'Без имени'),
                company=contact_data.get('company'),
                phone=contact_data.get('phone'),
                inn=contact_data.get('inn'),
                email=contact_data.get('email'),
                address=contact_data.get('address'),
                region=contact_data.get('region'),
                role=contact_data.get('role'),
                stage=stage,  # Передаем enum значение
                notes=contact_data.get('notes'),
            )
            
            db.add(contact)
            # Делаем flush, чтобы получить ID контакта для тегов
            await db.flush()
            
            # Добавляем теги
            if tags:
                for tag in tags:
                    contact_tag = ContactTag(contact_id=contact.id, tag=tag)
                    db.add(contact_tag)
            
            created_count += 1
            
        except Exception as e:
            errors.append(f"Строка {row_idx}: {str(e)}")
            skipped_count += 1
            # Продолжаем обработку следующих строк
            continue
    
    # Коммитим все успешно созданные контакты одним транзакцией
    try:
        await db.commit()
    except Exception as commit_error:
        await db.rollback()
        # Проверяем, не связана ли ошибка с enum
        error_msg = str(commit_error)
        if "enum" in error_msg.lower() or "invalid input value" in error_msg.lower():
            raise HTTPException(
                status_code=400,
                detail=f"Ошибка сохранения данных: неверное значение этапа. Убедитесь, что значения этапа указаны правильно (order, kp_sent, callback и т.д.). Ошибка: {error_msg}"
            )
        raise HTTPException(
            status_code=500,
            detail=f"Ошибка сохранения данных в базу: {error_msg}"
        )
    
    return {
        "success": True,
        "created": created_count,
        "skipped": skipped_count,
        "errors": errors if errors else None,
        "message": f"Импортировано {created_count} контактов"
    }


@router.get("/{contact_id}", response_model=Contact)
async def get_contact(
    contact_id: int,
    db: AsyncSession = Depends(get_db),
):
    """Получить контакт по ID"""
    query = select(ContactModel).options(
        selectinload(ContactModel.responsible),
        selectinload(ContactModel.tags_rel)
    ).where(ContactModel.id == contact_id)
    
    result = await db.execute(query)
    contact = result.scalar_one_or_none()
    
    if not contact:
        from fastapi import HTTPException
        raise HTTPException(status_code=404, detail="Contact not found")
    
    return contact_model_to_schema(contact)


@router.post("/", response_model=Contact)
async def create_contact(
    contact_data: ContactCreate,
    db: AsyncSession = Depends(get_db),
):
    """Создать новый контакт"""
    # Создаем модель из данных схемы
    contact = ContactModel(**contact_data.model_dump(exclude={"tags"}))
    
    # Добавляем теги через relationship
    if contact_data.tags:
        from backend.models.contact import ContactTag
        contact.tags_rel = [
            ContactTag(tag=tag) for tag in contact_data.tags
        ]
    
    db.add(contact)
    await db.commit()
    await db.refresh(contact)
    
    # Загружаем relationships для сериализации
    await db.refresh(contact, ["responsible", "tags_rel"])
    
    return contact_model_to_schema(contact)


@router.patch("/{contact_id}", response_model=Contact)
async def update_contact(
    contact_id: int,
    contact_data: ContactUpdate,
    db: AsyncSession = Depends(get_db),
):
    """Обновить контакт"""
    query = select(ContactModel).options(
        selectinload(ContactModel.responsible),
        selectinload(ContactModel.tags_rel)
    ).where(ContactModel.id == contact_id)
    
    result = await db.execute(query)
    contact = result.scalar_one_or_none()
    
    if not contact:
        from fastapi import HTTPException
        raise HTTPException(status_code=404, detail="Contact not found")
    
    # Обновляем поля
    update_data = contact_data.model_dump(exclude_unset=True, exclude={"tags"})
    for key, value in update_data.items():
        setattr(contact, key, value)
    
    # Обновляем теги если они переданы
    if contact_data.tags is not None:
        from backend.models.contact import ContactTag
        # Удаляем старые теги
        for tag in contact.tags_rel:
            await db.delete(tag)
        # Добавляем новые
        contact.tags_rel = [
            ContactTag(tag=tag) for tag in contact_data.tags
        ]
    
    await db.commit()
    await db.refresh(contact, ["responsible", "tags_rel"])
    
    return contact_model_to_schema(contact)


def normalize_header(header: str) -> str:
    """Нормализует название колонки для маппинга"""
    return str(header or '').lower().strip()


def auto_map_field(header: str) -> str | None:
    """Автоматически определяет поле по названию колонки (поддерживает частичное совпадение)"""
    h = normalize_header(header)
    
    # Используем частичное совпадение для более гибкого определения
    # Имя контакта
    if any(keyword in h for keyword in ['имя', 'name', 'контакт', 'фио', 'fio', 'ф.и.о']):
        return 'name'
    
    # Компания
    if any(keyword in h for keyword in ['компан', 'company', 'организац', 'org', 'фирма', 'firm']):
        return 'company'
    
    # Телефон
    if any(keyword in h for keyword in ['телефон', 'phone', 'тел', 'моб', 'номер', 'number', 'т.']):
        return 'phone'
    
    # ИНН
    if any(keyword in h for keyword in ['инн', 'inn']):
        return 'inn'
    
    # Email
    if any(keyword in h for keyword in ['email', 'почта', 'mail', 'e-mail', 'e_mail', 'электрон']):
        return 'email'
    
    # Теги
    if any(keyword in h for keyword in ['тег', 'tag']):
        return 'tags'
    
    # Ответственный
    if any(keyword in h for keyword in ['ответств', 'responsible', 'менедж', 'manager', 'resp', 'куратор']):
        return 'responsible'
    
    # Этап
    if any(keyword in h for keyword in ['этап', 'stage', 'статус', 'status']):
        return 'stage'
    
    # Заметки
    if any(keyword in h for keyword in ['заметк', 'комментар', 'notes', 'примечан', 'comment', 'описание']):
        return 'notes'
    
    # Адрес
    if any(keyword in h for keyword in ['адрес', 'address']):
        return 'address'
    
    # Регион
    if any(keyword in h for keyword in ['регион', 'region', 'город', 'city']):
        return 'region'
    
    # Роль
    if any(keyword in h for keyword in ['роль', 'role', 'должность', 'position']):
        return 'role'
    
    return None


def detect_file_type(file_content: bytes, filename: str) -> str:
    """Определяет тип файла по содержимому и расширению"""
    file_extension = filename.split('.')[-1].lower() if filename else ''
    
    if len(file_content) < 8:
        # Слишком маленький файл, используем расширение
        if file_extension == 'csv':
            return 'csv'
        elif file_extension in ['xlsx', 'xls']:
            return 'excel'
        return 'unknown'
    
    # Проверяем magic bytes для Excel файлов
    # .xlsx (Office Open XML) начинается с PK (это zip архив)
    if file_content[:2] == b'PK':
        # Это zip файл, вероятно Excel .xlsx
        if file_extension in ['xlsx', 'xls']:
            return 'excel'
        # Если расширение csv, но файл начинается с PK, возможно это переименованный Excel
        elif file_extension == 'csv':
            return 'excel'
    
    # Проверяем на старый формат Excel .xls (BIFF)
    # Старые .xls файлы начинаются с определенных сигнатур
    # OLE2 compound document начинается с D0 CF 11 E0 A1 B1 1A E1
    # BIFF5 начинается с 09 08
    # BIFF2 начинается с 09 00
    is_old_excel = (
        (len(file_content) >= 8 and file_content[:8] == b'\xd0\xcf\x11\xe0\xa1\xb1\x1a\xe1') or  # OLE2 compound document
        (len(file_content) >= 2 and file_content[:2] == b'\x09\x08') or  # BIFF5
        (len(file_content) >= 2 and file_content[:2] == b'\x09\x00')  # BIFF2
    )
    if is_old_excel:
        # Это старый формат Excel .xls
        if file_extension in ['xlsx', 'xls']:
            return 'excel'
        elif file_extension == 'csv':
            return 'excel'  # Попробуем как Excel
    
    # Дополнительная проверка: если файл начинается с D0 CF (первые два байта OLE2)
    # и имеет расширение .xls, считаем его Excel
    if len(file_content) >= 2 and file_content[:2] == b'\xd0\xcf':
        if file_extension in ['xlsx', 'xls']:
            return 'excel'
        elif file_extension == 'csv':
            return 'excel'  # Попробуем как Excel
    
    # Если файл имеет расширение .xls или .xlsx, но не был определен как Excel выше,
    # все равно пробуем как Excel (возможно сигнатура не стандартная)
    if file_extension in ['xlsx', 'xls']:
        # Проверяем, не является ли файл явно текстовым
        # Если файл содержит много нечитаемых байтов (>30% байтов > 127), это бинарный файл
        non_text_bytes = sum(1 for b in file_content[:1000] if b > 127)
        if non_text_bytes > len(file_content[:1000]) * 0.3:
            # Это бинарный файл, точно Excel
            return 'excel'
        # Если файл начинается с нечитаемых символов, это тоже бинарный файл
        if len(file_content) > 0 and file_content[0] > 127:
            return 'excel'
    
    # Проверяем, является ли файл текстовым (CSV)
    # Только если файл не определен как Excel выше
    try:
        # Пробуем декодировать как UTF-8
        text = file_content.decode('utf-8-sig')
        # Проверяем, что это действительно текстовый файл
        # CSV должен содержать читаемые символы и разделители
        if len(text) > 0 and (',' in text or ';' in text):
            # Проверяем, что нет слишком много нечитаемых символов
            readable_chars = sum(1 for c in text[:1000] if c.isprintable() or c in '\n\r\t')
            if readable_chars > len(text[:1000]) * 0.7:  # Хотя бы 70% читаемых символов
                if file_extension == 'csv':
                    return 'csv'
                # Если расширение xlsx/xls, но файл текстовый - возможно это CSV с неправильным расширением
                elif file_extension in ['xlsx', 'xls']:
                    # Но только если это не бинарные данные
                    # Проверяем первые байты - если они нечитаемые, это не CSV
                    if file_content[0] < 128:  # Первый байт должен быть читаемым ASCII
                        return 'csv'
    except (UnicodeDecodeError, AttributeError):
        # Если не удалось декодировать как текст, это бинарный файл
        if file_extension in ['xlsx', 'xls']:
            return 'excel'
        pass
    
    # По умолчанию используем расширение файла
    if file_extension == 'csv':
        return 'csv'
    elif file_extension in ['xlsx', 'xls']:
        return 'excel'
    
    return 'unknown'


def parse_excel_file(file_content: bytes) -> tuple[List[str], List[List[Any]]]:
    """Парсит Excel файл и возвращает заголовки и строки (поддерживает .xlsx и .xls)"""
    # Сначала пробуем открыть как новый формат .xlsx через openpyxl
    try:
        workbook = load_workbook(filename=io.BytesIO(file_content), data_only=True)
        sheet = workbook.active
        
        # Читаем заголовки из первой строки
        headers = []
        for cell in sheet[1]:
            headers.append(str(cell.value or '').strip())
        
        # Читаем данные
        rows = []
        for row in sheet.iter_rows(min_row=2, values_only=True):
            row_data = [str(cell or '').strip() if cell is not None else '' for cell in row]
            if any(cell for cell in row_data):  # Пропускаем пустые строки
                rows.append(row_data)
        
        return headers, rows
    except Exception as openpyxl_error:
        # Если openpyxl не смог открыть, пробуем как старый формат .xls через xlrd
        if HAS_XLRD:
            try:
                # xlrd работает с файлами, а не с байтами напрямую, но можно использовать BytesIO
                workbook = xlrd.open_workbook(file_contents=file_content)
                sheet = workbook.sheet_by_index(0)
                
                # Читаем заголовки из первой строки
                headers = []
                if sheet.nrows > 0:
                    for col_idx in range(sheet.ncols):
                        cell_value = sheet.cell_value(0, col_idx)
                        headers.append(str(cell_value or '').strip())
                
                # Читаем данные
                rows = []
                for row_idx in range(1, sheet.nrows):
                    row_data = []
                    for col_idx in range(sheet.ncols):
                        cell_value = sheet.cell_value(row_idx, col_idx)
                        row_data.append(str(cell_value or '').strip() if cell_value else '')
                    if any(cell for cell in row_data):  # Пропускаем пустые строки
                        rows.append(row_data)
                
                return headers, rows
            except Exception as xlrd_error:
                # Если и xlrd не смог, возвращаем ошибку
                raise ValueError(
                    f"Не удалось открыть Excel файл. "
                    f"OpenPyXL ошибка: {str(openpyxl_error)}. "
                    f"XLRD ошибка: {str(xlrd_error)}. "
                    f"Возможно, файл поврежден или имеет неподдерживаемый формат."
                )
        else:
            # Если xlrd не установлен, возвращаем ошибку с подсказкой
            raise ValueError(
                f"Файл не является валидным Excel файлом формата .xlsx. "
                f"Для поддержки старого формата .xls установите библиотеку xlrd. "
                f"Ошибка: {str(openpyxl_error)}"
            )


def parse_csv_file(file_content: bytes) -> tuple[List[str], List[List[str]]]:
    """Парсит CSV файл и возвращает заголовки и строки"""
    # Пробуем разные кодировки
    encodings = ['utf-8-sig', 'utf-8', 'windows-1251', 'cp1251', 'latin-1', 'iso-8859-1']
    text = None
    encoding_used = None
    
    for encoding in encodings:
        try:
            text = file_content.decode(encoding)
            encoding_used = encoding
            break
        except (UnicodeDecodeError, LookupError):
            continue
    
    if text is None:
        raise ValueError("Не удалось определить кодировку файла. Поддерживаются: UTF-8, Windows-1251, Latin-1")
    
    lines = text.replace('\r\n', '\n').replace('\r', '\n').split('\n')
    lines = [line for line in lines if line.strip()]
    
    if not lines:
        return [], []
    
    # Определяем разделитель
    first_line = lines[0]
    delimiter = ';' if first_line.count(';') > first_line.count(',') else ','
    
    reader = csv.reader(lines, delimiter=delimiter)
    headers = [h.strip() for h in next(reader)]
    
    rows = []
    for row in reader:
        row_data = [cell.strip() for cell in row]
        if any(cell for cell in row_data):  # Пропускаем пустые строки
            rows.append(row_data)
    
    return headers, rows
