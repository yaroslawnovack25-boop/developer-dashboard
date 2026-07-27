# PRD: СтройКонтроль (StroyKontrol)

## Product
Mobile app for construction quality control, author supervision, and construction supervision. Provides transparency across all processes: documentation upload, planning solutions, deadlines tracking, photo/video defect capture, status tracking with responsible persons and deadlines.

## Users (7 Roles)
- Строительный контроль (Construction Control)
- Авторский надзор (Author Supervision)
- Заказчик (Client)
- Ген. подрядчик (General Contractor)
- Субподрядчик (Subcontractor)
- Прораб (Foreman)
- Руководитель проекта (Project Manager)

## MVP Features
- JWT auth (email/password, register with role)
- Projects: create with cover image, list, detail with tabs (Обзор, Замечания, Документы, Команда)
- Defects/Замечания: create with photos (camera/gallery), priority, deadline, assignee, status flow (Открыто → В работе → На проверке → Закрыто), history log
- AI photo analysis (Claude Sonnet 4.5) for defect classification
- AI report generation per project
- Statistics dashboard (by status, priority, overdue)
- Profile with role badge, logout

## Tech Stack
- Backend: FastAPI + MongoDB (motor), JWT (pyjwt), bcrypt, emergentintegrations (Claude Sonnet 4.5)
- Frontend: Expo Router (React Native), AsyncStorage, expo-image-picker, expo-image, expo-linear-gradient, Ionicons

## Storage
- Photos & docs stored as base64 in MongoDB
- Tokens in AsyncStorage

## Business Enhancement
Add per-role dashboards & premium tier ("Расширенная аналитика") for clients — differential pricing based on role would drive B2B upsell.
