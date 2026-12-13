# SocialMediaAnalyzer

Полнофункциональное веб-приложение для мониторинга и анализа публикаций в социальных сетях (курсовой проект по дисциплине «Интернет-технологии и веб-программирование»).

## Функциональные модули

1. **Контент и автоанализ тональности** — CRUD публикаций и вложенных комментариев в MongoDB (доступно администратору), встроенный RU/EN лексико-эвристический анализатор тональности (`POST /posts/analyze`) с расчётом `sentimentScore` (`-1 .. +1`), учётом отрицаний и усилителей.
2. **Аналитика, ER и облако тегов** — KPI-сводка со средним Engagement Rate (`ER = (likes + comments) / views * 100%`), столбчатая диаграмма тональности по платформам, линейный график динамики охвата и интерактивное облако кликабельных тегов.
3. **Персонализация (закладки и пресеты фильтров)** — отслеживаемые публикации и сохранённые наборы фильтров (`/bookmarks`, API `/workspace` в MongoDB для `user` и `admin`, автоматический fallback в `localStorage` для гостей).
4. **Realtime и аудит (`Socket.IO`)** — мгновенная синхронизация ленты, блокировки редактирования постов и комментариев с индикатором `typing...`, мониторинг пользователей онлайн (для администраторов) и журнал событий (`/activity`).

## Технологический стек и стандарты фронтенда

- **Frontend:** React 19, Vite 8, React Router, Axios, Socket.IO Client, Vitest + React Testing Library.
- **Академические стандарты UI:** семантическая вёрстка HTML5 (`<header>`, `<nav>`, `<main>`, `<section>`, `<article>`, `<footer>`), микроразметка `Schema.org` (`SiteNavigationElement`, `SocialMediaPosting`, `Comment`, `InteractionCounter`, `WPFooter`), встроенный SVG-спрайт, модульный Mobile-First CSS на дизайн-токенах с переключением тёмной и светлой тем, доступность A11y (`skip-link`, `aria-*`, `role="dialog"`, закрытие модалок по `Escape`).
- **Backend:** Node.js, Express 5, Socket.IO, JWT + bcrypt + RBAC (`authMiddleware`, `isAdmin`), Jest + Supertest.
- **Базы данных:** PostgreSQL (Sequelize + миграции для пользователей и ролей) и MongoDB (Mongoose для постов, вложенных комментариев, журнала активности и пользовательских закладок/пресетов).
- **Инфраструктура и наблюдаемость:** Docker + Docker Compose (Nginx Reverse-Proxy, healthchecks, volumes), GitHub Actions CI, Render.com Blueprint (`render.yaml`), мониторинг ошибок **GlitchTip** (`@sentry/node` + `@sentry/react`), веб-аналитика **Яндекс.Метрика** (с трекингом SPA-переходов).

## Модель прав доступа

- **Гость:** просмотр аналитики, графиков, ленты постов, автоанализ текста (`POST /posts/analyze`), локальные закладки и пресеты в `localStorage`.
- **Пользователь (`user`):** всё доступное гостю + синхронизация закладок и пресетов фильтров в MongoDB (`/workspace`), просмотр журнала активности и live-обновлений по WebSocket.
- **Администратор (`admin`):** полный CRUD постов и комментариев, онлайн-мониторинг подключённых пользователей и совместное редактирование с блокировками.

## Локальный запуск

1. Создайте `.env` на основе `.env.example` и `client/.env` на основе `client/.env.example`.
2. Установите зависимости и примените миграции PostgreSQL:
   ```bash
   npm install
   npm install --prefix client
   npx sequelize-cli db:migrate
   ```
3. Запустите сервер и клиент в двух терминалах:
   ```bash
   npm run dev
   npm run client
   ```

## Запуск в Docker Compose

```bash
docker compose up --build
```

- Frontend (Nginx Reverse-Proxy): `http://localhost`
- Backend API напрямую: `http://localhost:3000/posts`
- Healthcheck: `http://localhost/health`

Остановка контейнеров: `docker compose down` (с очисткой томов БД: `docker compose down -v`).

## Тестирование и покрытие

```bash
npm run test:all
npm run test:coverage
npm run client:coverage
npm run lint --prefix client
npm run client:build
```

## Деплой на Render.com + MongoDB Atlas + Neon PostgreSQL

В репозитории подготовлен Blueprint [`render.yaml`](./render.yaml) для бесплатного облачного развёртывания с HTTPS и поддержкой WebSocket.

1. **PostgreSQL (Neon или Supabase):** создайте бесплатную базу PostgreSQL и скопируйте строку подключения `DATABASE_URL` (формат `postgres://...`).
2. **MongoDB Atlas:** создайте бесплатный кластер M0, разрешите доступ по сети (`0.0.0.0/0` для Render), создайте пользователя БД и скопируйте `MONGO_URI`.
3. **Render.com (Blueprint или 2 сервиса вручную):**
   - Подключите GitHub-репозиторий (ветка `kursach`) в Render → **New → Blueprint** (выберите `render.yaml`).
   - Для Web Service `social-media-analyzer-api` задайте переменные окружения:
     - `DATABASE_URL` — строка подключения к Neon/Supabase;
     - `DB_SSL=true`;
     - `MONGO_URI` — строка подключения к MongoDB Atlas;
     - `CORS_ORIGIN` — URL фронтенда (например, `https://social-media-analyzer-web.onrender.com`);
     - `SENTRY_DSN` *(опционально)* — DSN проекта из GlitchTip (`https://app.glitchtip.com`).
   - Для Static Site `social-media-analyzer-web` задайте переменные окружения:
     - `VITE_API_URL` — URL бэкенда (например, `https://social-media-analyzer-api.onrender.com`);
     - `VITE_SOCKET_URL` — тот же URL бэкенда;
     - `VITE_SENTRY_DSN` *(опционально)* — DSN клиентского проекта из GlitchTip;
     - `VITE_YM_ID` *(опционально)* — числовой ID счётчика Яндекс.Метрики.
4. После сборки проверьте `https://<backend>.onrender.com/health` (`status: "ok"`) и откройте фронтенд.
