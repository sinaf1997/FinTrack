# FinTrack

## Run with Docker

```bash
cp .env.example .env
cp backend/.env.example backend/.env
cp ai-service/.env.example ai-service/.env
docker compose build
docker compose --profile tools run --rm backend-tools npm run db:migrate
docker compose --profile tools run --rm backend-tools npm run db:seed
docker compose up -d
docker compose run --rm ai-service python -m app.ingest
open http://localhost:8080
```

Everyday:

```bash
docker compose up -d
docker compose logs -f backend
docker compose ps
docker compose down
```

Development:

```bash
docker compose -f docker-compose.yml -f docker-compose.dev.yml up
```

FinTrack is a student-focused personal finance management application that helps users track income, manage daily expenses, create budgets, monitor savings goals, and understand their spending habits.

## Technology Stack

- **Frontend:** React + TypeScript
- **Backend:** Node.js + Express + TypeScript
- **Database:** Supabase PostgreSQL
- **ORM:** Drizzle ORM
- **Database Driver:** postgres.js

## Prerequisites

Before running FinTrack, make sure you have installed:

- [Node.js](https://nodejs.org/)
- npm (included with Node.js)
- Git
- A [Supabase](https://supabase.com/) account

**Note:** FinTrack uses Supabase PostgreSQL as its cloud database. You do not need to install PostgreSQL locally.

---

## Getting Started

### 1. Clone the Repository

```bash
git clone YOUR_REPOSITORY_URL
cd FinTrack
```

### 2. Backend Setup

Navigate to the backend directory:

```bash
cd backend
```

Install the dependencies:

```bash
npm install
```

### 3. Configure Environment Variables

Create your private `.env` file by copying the example:

```bash
cp .env.example .env
```

If `.env` already exists, do not overwrite it.

Open `backend/.env` and configure the following variables:

```env
PORT=4000

DATABASE_URL=your_supabase_connection_string

JWT_SECRET=your_generated_jwt_secret
JWT_REFRESH_SECRET=your_generated_refresh_secret

CLIENT_URL=http://localhost:5173
```

**Supabase Database Configuration:**

1. Create a project in Supabase.
2. Open the project's Connect section.
3. Select Direct or Session Pooler, depending on your network and hosting environment.
4. Copy the PostgreSQL connection string.
5. Add it to `DATABASE_URL` in your `.env` file.

**JWT Secret Generation:**

Generate two separate secrets using:

```bash
openssl rand -base64 64
```

Run the command twice and use the generated values for `JWT_SECRET` and `JWT_REFRESH_SECRET`.

Keep your `.env` file private. Never commit it to GitHub.

### 4. Database Migration

FinTrack uses Drizzle ORM to manage database schemas and migrations.

Database tables are defined in:

```text
backend/src/db/schema.ts
```

To generate migration files:

```bash
npm run db:generate
```

Review the generated SQL files in:

```text
backend/drizzle/
```

Before applying migrations, check your Supabase database for existing tables, extensions, and category records. Reconcile existing objects to avoid duplicate definitions or data.

Apply the reviewed migrations:

```bash
npm run db:migrate
```

To open Drizzle Studio:

```bash
npm run db:studio
```

**Important:** Database migrations are not automatically executed during installation. Review them before applying changes to your Supabase database.

### 5. Start the Backend

From the `backend` directory, run:

```bash
npm run dev
```

The backend runs at:

```text
http://localhost:4000
```

---

## AI Service Setup

The AI assistant runs as a separate FastAPI service. Starting the backend alone does not start it; keep this service running in another terminal or AI requests will fail with a connection-refused error.

From the repository root, create its virtual environment and install dependencies:

```bash
python3 -m venv ai-service/.venv
ai-service/.venv/bin/pip install -r ai-service/requirements.txt
```

Create `ai-service/.env` from `ai-service/.env.example` if it does not already exist. Set `GEMINI_API_KEY` there, and set `AI_INTERNAL_KEY` to the same private value configured in `backend/.env`.

Start the AI service from the `backend` directory in a separate terminal:

```bash
npm run dev:ai
```

The AI service listens at `http://127.0.0.1:8001`, which is the backend's default `AI_SERVICE_URL`.

---

## Frontend Setup

### 6. Open a New Terminal

Navigate to the frontend directory from the project root:

```bash
cd frontend
```

Install frontend dependencies:

```bash
npm install
```

### 7. Start the Frontend

Run:

```bash
npm run dev
```

The frontend will be available at:

```text
http://localhost:5173
```

---

## Running the Applications

You need three separate terminals to run FinTrack locally: one for each backend service and one for the frontend.

**Terminal 1 – Backend API**

```bash
cd FinTrack/backend
npm run dev
```

**Terminal 2 – AI service**

```bash
cd FinTrack/backend
npm run dev:ai
```

**Terminal 3 – Frontend**

```bash
cd FinTrack/frontend
npm run dev
```

Once both applications are running, open:

```text
http://localhost:5173
```

---

## Project Architecture

```text
                 User
                   |
                   v
            React Frontend
                   |
                   v
          Node.js + Express API
                   |
                   v
               Drizzle ORM
                   |
                   v
          Supabase PostgreSQL
```

- React provides the user interface.
- Express handles API requests and application logic.
- Drizzle ORM manages database queries and migrations.
- Supabase PostgreSQL stores application data.

## Project Structure

```text
FinTrack/
├── backend/
│   ├── src/
│   │   ├── config/
│   │   ├── controllers/
│   │   ├── db/
│   │   │   ├── index.ts
│   │   │   └── schema.ts
│   │   ├── middleware/
│   │   ├── routes/
│   │   ├── services/
│   │   └── utils/
│   ├── drizzle/
│   ├── drizzle.config.ts
│   ├── .env
│   ├── .env.example
│   └── package.json
│
├── frontend/
├── mobile/
├── docs/
├── tests/
├── .github/
├── docker-compose.yml
├── .gitignore
└── README.md
```

## Troubleshooting

| Problem | Possible Solution |
|---|---|
| Missing `.env` | Copy `.env.example` to `.env` |
| Database connection error | Check your Supabase connection string |
| Missing dependencies | Run `npm install` |
| Port already in use | Stop the application using that port or configure another port |
| Frontend cannot reach backend | Check the backend URL and `CLIENT_URL` configuration |
| AI service connection refused | Start the AI service with `cd backend && npm run dev:ai`; confirm `AI_SERVICE_URL` and matching `AI_INTERNAL_KEY` values |
| Migration error | Inspect existing Supabase tables and migration history before retrying |

## Security Notes

- Never commit `.env` files to GitHub.
- Never expose database credentials in frontend code.
- Generate your own JWT secrets.
- Keep your Supabase credentials private.
- Validate and authorize API requests.
- Protect users' financial information.

---

## License

This project is developed for educational and personal development purposes.