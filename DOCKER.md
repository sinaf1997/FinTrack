# FinTrack Docker

## Production-like setup

```bash
cp .env.example .env
cp backend/.env.example backend/.env
cp ai-service/.env.example ai-service/.env
docker compose build
docker compose --profile tools run --rm backend-tools npm run db:migrate
docker compose --profile tools run --rm backend-tools npm run db:seed
docker compose up -d
docker compose run --rm ai-service python -m app.ingest
```

Open `http://localhost:8080`.

## Everyday commands

```bash
docker compose up -d
docker compose logs -f backend
docker compose ps
docker compose down
```

## Development

```bash
docker compose -f docker-compose.yml -f docker-compose.dev.yml up
```

## Optional local PostgreSQL

Set `DATABASE_URL` in both `backend/.env` and `ai-service/.env` to `postgresql://<POSTGRES_USER>:<POSTGRES_PASSWORD>@db:5432/<POSTGRES_DB>`, set `DATABASE_SSL=disable`, then run:

```bash
docker compose --profile localdb up -d db
docker compose --profile tools run --rm backend-tools npm run db:migrate
docker compose --profile tools run --rm backend-tools npm run db:seed
docker compose run --rm ai-service python -m app.ingest
```
