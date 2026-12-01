# SocialMediaAnalyzer

Веб-приложение для анализа публикаций в социальных сетях (React + Node.js/Express + Socket.IO + PostgreSQL + MongoDB), упакованное в Docker Compose.

## Архитектура контейнеров

- `frontend` (`nginx:alpine`, порт `80`) — многоэтапная сборка React/Vite и Nginx Reverse-Proxy для `/api/` и `/socket.io/`.
- `backend` (`node:22-alpine`, порт `3000`) — REST API, WebSocket-сервер (Socket.IO), проверка состояния `/health`, автоматический запуск миграций PostgreSQL и стартовый посев постов в MongoDB при пустой коллекции.
- `postgres` (`postgres:16-alpine`) — хранение пользователей и ролей (Sequelize) с постоянным томом `pg-data` и healthcheck (`pg_isready`).
- `mongo` (`mongo:7`) — хранение постов, комментариев и журнала активности (Mongoose) с постоянным томом `mongo-data` и healthcheck (`mongosh`).

## Запуск в Docker

```bash
docker compose up --build
```

Или в фоновом режиме:

```bash
docker compose up -d --build
```

При первом запуске PostgreSQL таблицы создаются автоматически через `sequelize-cli db:migrate`, а в пустую MongoDB добавляются стартовые посты.

## Проверка работы

- Frontend (Nginx Reverse-Proxy): http://localhost
- Backend API напрямую: http://localhost:3000/posts
- Healthcheck backend: http://localhost:3000/health (или http://localhost/health)
- Статус контейнеров: `docker compose ps`

## Остановка

```bash
docker compose down
```

Для полной очистки томов баз данных:

```bash
docker compose down -v
```

> Примечание: при ограничениях доступа к Docker Hub можно настроить `registry-mirrors` в конфигурации Docker Engine (`daemon.json`).
