# Marketing Automation System

[![License](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
[![Status](https://img.shields.io/badge/status-Active-success.svg)]()

**[English](#english) | [Русский](#русский) | [O'zbek](#ozbek)**

---

<a name="english"></a>
## 🇬🇧 English

### Overview
**Marketing Automation System** is a powerful full-stack application designed to streamline social media management. It allows users to schedule, manage, and analyze posts across multiple platforms (Telegram, Instagram, etc.) from a single, beautiful dashboard.

### Key Features
- **Smart Scheduling**: Plan your content with recurring campaigns and custom schedules.
- **Project Structure**: Clean separation of concerns with a FastAPI backend and React (Vite) frontend.
- **Analytics**: Professional visualization of post performance and status distribution.
- **Theming**: "Cosmic Asteroid" dark theme with a starry background effect.
- **Multi-Platform**: Designed to be extensible for various social networks.

### Tech Stack
- **Backend**: Python, FastAPI, SQLAlchemy, PostgreSQL
- **Frontend**: TypeScript, React, Vite, TailwindCSS
- **Visualization**: Recharts for analytics

### Installation

1. **Clone the repository**
   ```bash
   git clone https://github.com/shandach/Automatization-Marketing.git
   cd Automatization-Marketing
   ```

2. **Backend Setup**
   ```bash
   cd backend
   python -m venv venv
   source venv/bin/activate  # or venv\Scripts\activate on Windows
   pip install -r requirements.txt
   # Configure .env file based on example
   uvicorn app.main:app --reload
   ```

3. **Frontend Setup**
   ```bash
   cd frontend
   npm install
   npm run dev
   ```

---

<a name="русский"></a>
## 🇷🇺 Русский

### Обзор
**Marketing Automation System** — это мощное full-stack приложение для автоматизации управления социальными сетями. Оно позволяет планировать, управлять и анализировать публикации на нескольких платформах (Telegram, Instagram и др.) из единой красивой панели управления.

### Ключевые возможности
- **Умное планирование**: Планируйте контент с помощью повторяющихся кампаний и гибких расписаний.
- **Структура проекта**: Четкое разделение на бэкенд (FastAPI) и фронтенд (React/Vite).
- **Аналитика**: Профессиональная визуализация эффективности постов и распределения статусов.
- **Дизайн**: Темная тема "Cosmic Asteroid" с эффектом звездного неба.
- **Мультиплатформенность**: Архитектура готова к расширению для различных соцсетей.

### Технологический стек
- **Backend**: Python, FastAPI, SQLAlchemy, PostgreSQL
- **Frontend**: TypeScript, React, Vite, TailwindCSS
- **Визуализация**: Recharts для графиков

### Установка

1. **Клонирование репозитория**
   ```bash
   git clone https://github.com/shandach/Automatization-Marketing.git
   cd Automatization-Marketing
   ```

2. **Настройка бэкенда**
   ```bash
   cd backend
   python -m venv venv
   source venv/bin/activate  # или venv\Scripts\activate на Windows
   pip install -r requirements.txt
   # Создайте .env файл по примеру
   uvicorn app.main:app --reload
   ```

3. **Настройка фронтенда**
   ```bash
   cd frontend
   npm install
   npm run dev
   ```

---

<a name="ozbek"></a>
## 🇺🇿 O'zbek

### Umumiy Ma'lumot
**Marketing Automation System** — ijtimoiy tarmoqlarni boshqarishni avtomatlashtirish uchun mo'ljallangan kuchli full-stack ilova. U yagona va chiroyli boshqaruv paneli orqali postlarni rejalashtirish, boshqarish va tahlil qilish imkonini beradi.

### Asosiy Xususiyatlar
- **Aqlli Rejalashtirish**: Takrorlanuvchi kampaniyalar va moslashuvchan jadvallar yordamida kontentingizni rejalashtiring.
- **Loyiha Tuzilmasi**: Backend (FastAPI) va Frontend (React/Vite) aniq ajratilgan.
- **Tahlil (Analytics)**: Postlar samaradorligi va statuslar taqsimotining professional vizualizatsiyasi.
- **Dizayn**: "Cosmic Asteroid" qorong'u mavzusi va yulduzli osmon effekti.
- **Ko'p Platformali**: Turli ijtimoiy tarmoqlar uchun kengaytirilishi mumkin bo'lgan arxitektura.

### Texnologiyalar
- **Backend**: Python, FastAPI, SQLAlchemy, PostgreSQL
- **Frontend**: TypeScript, React, Vite, TailwindCSS
- **Vizualizatsiya**: Grafiklar uchun Recharts

### O'rnatish

1. **Repozitoriyni yuklab olish**
   ```bash
   git clone https://github.com/shandach/Automatization-Marketing.git
   cd Automatization-Marketing
   ```

2. **Backend sozlash**
   ```bash
   cd backend
   python -m venv venv
   source venv/bin/activate  # yoki Windows-da venv\Scripts\activate
   pip install -r requirements.txt
   # Namuna asosida .env faylini yarating
   uvicorn app.main:app --reload
   ```

3. **Frontend sozlash**
   ```bash
   cd frontend
   npm install
   npm run dev
   ```
