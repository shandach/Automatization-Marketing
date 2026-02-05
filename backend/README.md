# Marketing Autoposting System - Backend

Корпоративная система автопостинга для маркетингового департамента банка.

## Требования

- Python 3.11+
- PostgreSQL 15+

## Быстрый старт

### 1. Создание виртуального окружения

```bash
python3 -m venv venv
source venv/bin/activate  # Linux/Mac
```

### 2. Установка зависимостей

```bash
pip install -r requirements.txt
```

### 3. Настройка базы данных

Создайте базу данных PostgreSQL:

```bash
createdb marketing_db
```

### 4. Настройка переменных окружения

Скопируйте `.env.example` в `.env` и настройте:

```bash
cp .env.example .env
```

### 5. Запуск миграций

```bash
alembic upgrade head
```

### 6. Начальные данные

```bash
python -m app.seed
```

### 7. Запуск сервера

```bash
uvicorn app.main:app --reload
```

Сервер запустится на http://localhost:8000

## API Документация

- Swagger UI: http://localhost:8000/api/docs
- ReDoc: http://localhost:8000/api/redoc

## Пользователи по умолчанию

| Username | Password | Role |
|----------|----------|------|
| admin | admin123 | Admin |
| marketer | marketer123 | Marketer |
| viewer | viewer123 | Viewer |

## Структура проекта

```
backend/
├── app/
│   ├── main.py          # FastAPI приложение
│   ├── config.py        # Конфигурация
│   ├── database.py      # Подключение к БД
│   ├── models/          # SQLAlchemy модели
│   ├── schemas/         # Pydantic схемы
│   ├── routers/         # API endpoints
│   ├── services/        # Бизнес-логика
│   └── utils/           # Утилиты
├── alembic/             # Миграции
├── requirements.txt
└── .env
```
