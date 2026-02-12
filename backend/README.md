# CRM Dialer Backend

Backend API для системы управления контактами и звонками.

## Структура данных

### Синхронизация с фронтендом

Модели и схемы бэкенда синхронизированы с ожиданиями фронтенда:

#### Контакт (Contact)

**Мок-данные фронтенда:**
```javascript
{
  id: 1,
  name: 'Анна Петрова',
  company: 'ООО «СтройИнвест»',
  phone: '+7 (919) 701-83-57',
  inn: '7701234567',
  stage: 'order',  // после нормализации
  tags: ['Февраль стройка 2026'],
  lastCall: '24.01.2026',
  responsible: 'Анна Петрова'
}
```

**Схема API ответа (`Contact`):**
- Все поля из мок-данных присутствуют
- `stage` использует enum `ContactStage` со значениями в формате snake_case
- `tags` сериализуются из таблицы `ContactTag` в массив строк
- `responsible` извлекается из relationship с `User`
- `last_call` форматируется из `last_call_at` в формат `DD.MM.YYYY`

#### Этапы воронки (ContactStage)

Значения enum соответствуют фронтенду:
- `order` - Заказ / Новая заявка
- `kp_sent` - Отправлено КП
- `lpr_found` - Выявлен ЛПР
- `callback` - Перезвон
- `bad_number` - Некорректный номер
- `reject` - Отказ
- `client` - Наш клиент

## Использование

### Сериализация контактов

Для конвертации модели SQLAlchemy в схему Pydantic используйте helper функцию:

```python
from backend.schemas.contact import contact_model_to_schema
from backend.models.contact import Contact

# В endpoint
contact = await db.get(Contact, contact_id)
schema = contact_model_to_schema(contact)
```

Функция автоматически:
- Извлекает теги из `tags_rel` relationship
- Получает имя ответственного из `responsible` relationship
- Форматирует `last_call_at` в строку `last_call`

### API Endpoints

#### GET `/api/contacts/`
Получить список контактов с пагинацией.

**Query параметры:**
- `page` (int, default=1) - номер страницы
- `per_page` (int, default=20) - количество на странице
- `stage` (str, optional) - фильтр по этапу
- `search` (str, optional) - поиск по имени, компании, телефону, ИНН

**Ответ:**
```json
{
  "items": [
    {
      "id": 1,
      "name": "Анна Петрова",
      "company": "ООО «СтройИнвест»",
      "phone": "+7 (919) 701-83-57",
      "inn": "7701234567",
      "stage": "order",
      "tags": ["Февраль стройка 2026"],
      "responsible": "Анна Петрова",
      "responsible_id": 1,
      "last_call": "24.01.2026",
      "created_at": "2026-01-24T10:00:00Z",
      "updated_at": "2026-01-24T10:00:00Z"
    }
  ],
  "total": 100,
  "page": 1,
  "per_page": 20,
  "total_pages": 5
}
```

#### GET `/api/contacts/{contact_id}`
Получить контакт по ID.

#### POST `/api/contacts/`
Создать новый контакт.

#### PATCH `/api/contacts/{contact_id}`
Обновить контакт.

## Запуск

```bash
# Установка зависимостей
uv sync

# Запуск сервера
uv run uvicorn backend.main:app --reload
```

API будет доступен по адресу: http://localhost:8000

Документация API: http://localhost:8000/docs
