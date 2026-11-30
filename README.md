# Airport Ops

Airport operations console: flights, gates and stands, staff and shifts, and incidents.

| Layer    | Stack                                                                  |
|----------|------------------------------------------------------------------------|
| Frontend | React 19 (JS), Vite, React Router, TanStack Query, Tailwind CSS v4     |
| Backend  | FastAPI, SQLAlchemy 2.0, Alembic, Pydantic v2, JWT (PyJWT + bcrypt)    |
| Database | SQLite now (PostgreSQL later)                                          |

## Quick start

**Backend** (http://localhost:8000; API docs at http://localhost:8000/docs)

```bash
cd backend
python3 -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env            # then set SECRET_KEY
alembic upgrade head            # create / migrate the database
python -m scripts.seed          # demo data (use --reset to wipe and reseed)
uvicorn app.main:app --reload
```

**Frontend** (http://localhost:5173)

```bash
cd frontend
npm install
npm run dev
```

Vite proxies `/api` to `localhost:8000`, so the dev setup needs no CORS configuration.

**Demo logins** (created by the seed script)

| Role     | Email                    | Password        |
|----------|--------------------------|-----------------|
| Admin    | `admin@airport.local`    | `admin12345`    |
| Operator | `operator@airport.local` | `operator12345` |

Operators can create and edit records. Admins can also delete records and manage users.

**Tests:** `cd backend && pytest`

## Features

- **Dashboard:** live KPIs that refresh every 30 seconds: flights by status, gates in use, staff on shift, open incidents by priority, and upcoming flights.
- **Flights:** filter by date, direction, status and free text; change a flight's status from the table.
  - The API rejects a gate assignment if the gate is not available or is already booked.
  - A departure holds its gate for `GATE_OCCUPANCY_MINUTES` before its time; an arrival holds it for that long after.
  - The estimated time is used when set. Cancelled flights free their gate.
- **Gates and stands:** cards grouped by terminal, showing status and the gate's remaining flights today.
- **Staff and shifts:** staff directory with on-shift indicators, plus a 24-hour shift timeline. Overlapping shifts for the same person are rejected.
- **Incidents:** sorted by priority, with tabs by status. Each incident can link to a flight, a gate and an assigned staff member.
- **Users** (admin only): create accounts, change roles, deactivate accounts.

## Project layout

```
backend/
  app/
    core/        config (env settings), security (JWT, bcrypt)
    db/          Base with naming convention, engine/session
    models/      SQLAlchemy models + enums
    schemas/     Pydantic request/response models
    services/    business rules (gate conflicts, shift overlaps)
    api/         deps (auth, db, helpers) + routes/
    main.py
  alembic/       migrations
  scripts/seed.py
  tests/
frontend/src/
  api/           fetch client (JWT, errors) + React Query hooks
  auth/          AuthContext
  components/    Layout, Modal, EntityForm (config-driven), CrudModal, Badge
  pages/         Dashboard, Flights, Gates, Staff, Incidents, Users, Login
  lib/           formatting, enum options
```

**Adding a new resource:**

1. Add the model in `models/`.
2. Add schemas in `schemas/`.
3. Add a router in `api/routes/` and register it in `main.py`.
4. Run `alembic revision --autogenerate -m "..."` and then `alembic upgrade head`.
5. Build the frontend page from `useList`, `useResourceMutations` and `CrudModal`.

## Moving to PostgreSQL

The schema was built with this move in mind:

- Enums are stored as VARCHAR values.
- Constraints use an explicit naming convention.
- Alembic uses batch mode only on SQLite.

Steps:

1. `pip install "psycopg[binary]"`
2. In `.env`, set `DATABASE_URL=postgresql+psycopg://user:pass@localhost:5432/airport_ops`.
3. Run `alembic upgrade head`, then optionally `python -m scripts.seed`.

## Known simplifications and next steps

- **Times are naive local airport time.** Before going multi-airport, switch to timezone-aware UTC (`DateTime(timezone=True)`) and convert in the UI.
- **Login tokens:** a single access token, kept in localStorage. Later: refresh tokens or an httpOnly cookie, and rate-limited login.
- **Lists are not paginated.** Add `limit`/`offset` once data grows.
- **Roadmap ideas:**
  - Real-time updates: WebSocket or SSE pushes instead of polling.
  - Background jobs (Celery, RQ or ARQ with Redis) for automation, such as auto-flagging delays and shift reminders.
  - Messaging: SMS, email or Slack alerts for critical incidents.
  - AI: incident triage and summaries, delay prediction, natural-language queries.
  - Docker Compose (api, web, postgres, redis) and CI.
