# Airport Ops

Airport operations console covering flights, gates and stands, staff and shifts, and incidents. It also has live updates, alerts, rule-based automation and AI assistance.

| Layer    | Stack                                                                     |
|----------|---------------------------------------------------------------------------|
| Frontend | React 19 (JavaScript), Vite, React Router, TanStack Query, Tailwind CSS v4 |
| Backend  | FastAPI, SQLAlchemy 2.0, Alembic, Pydantic v2, JWT auth (PyJWT, bcrypt)    |
| Database | SQLite for local development; PostgreSQL in Docker or production          |
| AI       | Claude (`claude-opus-5-5`) through the Anthropic Python SDK; a free Hugging Face model as a demo stand-in |

For a plain-language guide to every page and everyday routines, see the [user guide](docs/USER_GUIDE.md).

## Running locally (SQLite)

**Backend** (http://localhost:8000; API docs at `/docs`)

```bash
cd backend
python3 -m venv .venv && source .venv/bin/activate
pip install -r requirements-dev.txt
cp .env.example .env            # then set SECRET_KEY (and optionally HF_TOKEN or ANTHROPIC_API_KEY for AI)
alembic upgrade head
python -m scripts.seed          # demo data; add --reset to start over
uvicorn app.main:app --reload
```

**Frontend** (http://localhost:5173)

```bash
cd frontend
npm install
npm run dev
```

In development, Vite forwards `/api` requests and the WebSocket connection to the backend on port 8000.

**AI features (optional):** without any key they are switched off. For a free demo, set `HF_TOKEN` in `backend/.env`; see [AI](#ai) for how to get one.

**Demo logins**

| Role     | Email                    | Password        |
|----------|--------------------------|-----------------|
| Admin    | `admin@airport.local`    | `admin12345`    |
| Operator | `operator@airport.local` | `operator12345` |

**Tests:** run `cd backend && pytest`. To run the same tests on PostgreSQL, set `TEST_DATABASE_URL=postgresql+psycopg://user@host/db_name` first.

## Running with Docker (PostgreSQL)

```bash
cp .env.example .env        # set POSTGRES_PASSWORD and SECRET_KEY
docker compose up --build   # then open http://localhost:8080
```

Compose starts three services:

- **db:** PostgreSQL 17, with its data in a named volume.
- **api:** FastAPI. It applies database migrations every time it starts, and loads demo data when `SEED_DEMO=true`.
- **web:** nginx. It serves the built React app and forwards `/api` requests and WebSocket connections to the api service.

## Features

- **Dashboard**
  - Live KPIs, today's flights by status, upcoming flights and open incidents.
  - The last 7 days at a glance: on-time rate, average delay, flight count and time to resolve incidents. Each tile has a sparkline and the change versus the 7 days before.
  - Conditions now: the latest weather (wind, visibility, cloud base, temperature, QNH), the runway in use, and check-in, security and immigration waits against their targets.
  - Today's arrivals and departures by hour, and the busiest gates.
  - An AI-written shift briefing (Claude, or the labelled Hugging Face demo model until a Claude key is set).
- **Analytics**
  - Choose a period of 7, 14, 30 or 90 days.
  - KPI tiles: flights, on-time rate, average delay, cancellations, incidents reported and time to resolve. Each tile shows its trend and the change versus the previous period.
  - Charts: daily flights by outcome, on-time rate, delay by airline, delay by hour of day, busiest routes, incidents per day, and incidents by category.
  - Every chart has a hover tooltip, a table view and CSV export.
  - Tabs, each with KPI tiles and bar, line, histogram and scatter charts. The tab and period are kept in the URL.
    - **Overview:** the charts above.
    - **Flights and delays:** delay distribution, minutes lost by delay cause, delay against scheduled time of day (scatter), turnaround time against departure delay (scatter with trend line), and delay by day of week.
    - **Passengers:** passengers per day and by hour, load factor by airline, aircraft types, and passengers against checked bags (scatter).
    - **Airside:** latest weather, movements by hour, taxi times, runway use, traffic against taxi-out time (scatter), wind and visibility over 72 hours, wind against delay (scatter), and hours by weather condition.
    - **Terminal:** checkpoint waits through the day and daily worst wait against targets, a wait histogram, and passengers per hour against wait (scatter).
- **Route map**
  - **A 3D globe of the route network.**
    - The view flies in from space and is seen at a tilt, so the Earth's curve shows.
    - Drag to turn it. There are buttons to zoom, return to the network, or show the whole globe (which turns slowly).
    - Routes are drawn on the ground, thicker for busier routes. Data comes from `/api/map/network?days=N`.
  - **Aircraft in the air.**
    - Each is drawn in yellow on an arc that rises above the surface, with a shadow on the ground.
    - Each has a dotted track: the part already flown is bright, and the rest is faint and flows towards the destination.
    - Selecting an aircraft turns the globe towards it.
  - **Live** follows the current time. **Replay today** plays the day as a time-lapse, with a time slider and speed control.
  - **Tables:** the "In the air" list and the routes table appear in their own cards below the globe. The routes table can be downloaded as a CSV file.
  - **Airline cards:** flights, on-time rate, average delay and destinations. Select an airline to show only its routes and aircraft.
  - **Dashboard:** a compact globe, plus a separate table of the flights in the air.
  - **How positions are worked out:**
    - Airport coordinates are in `app/services/airports.py`. Flights refer to airports as "City (IATA)".
    - Flight time is estimated from distance: about 780 km/h, plus 25 minutes for climb and descent.
    - Departures take off at their estimated time, and arrivals land at theirs.
    - Airports with no coordinates on file are listed under the map instead of being guessed.
  - **Drawing:**
    - The globe's surface is drawn on a canvas: country outlines from Natural Earth (via `world-atlas`), at a coarser scale while it moves and finer at rest.
    - Routes, airports and aircraft are an SVG layer on top, so they can be hovered, tapped and reached with the keyboard.
    - No outside map service is used, and the map loads only when first shown.
- **Flights**
  - Filter and search; change a flight's status from the list.
  - Gate assignments are checked: a gate can't be double-booked or used while it's out of service.
- **Gates and stands:** cards grouped by terminal, each showing its status and the rest of today's flights, plus each gate's utilisation today.
- **Staff and shifts**
  - A 24-hour shift timeline that opens at the current time.
  - A coverage heatmap (role by hour) that highlights hours with nobody on duty.
  - Overlapping shifts for the same person are rejected.
- **Incidents**
  - Grouped by status and sorted by priority.
  - The "Suggest with AI" button fills in the category and priority and proposes next steps.
  - Shows how long each incident has been open, or how long it took to resolve.
  - Summary tiles: open incidents by priority, unassigned incidents, and the 14-day reporting and resolution trends.
- **Flights:** CSV export of the filtered list.
- **Alerts**
  - A list of operational alerts, each of which can be acknowledged.
  - New alerts pop up on screen in real time.
- **Automation:** a page showing each rule, its last result, and a "Run now" button for admins.
- **Users** (admin only): roles and account access.

The interface works on phones, tablets and desktops:

- A slide-out menu replaces the sidebar on smaller screens.
- On phones, a tab bar at the bottom of the screen links to Dashboard, Flights, Gates and Incidents, and "More" opens the full menu.
- Tables become cards.
- Forms open as bottom sheets on phones.

The interface uses text labels, with no emoji. The only icon-like shapes are the sun and moon on the theme controls, and the aircraft on the route map.

### Navigation and themes

- **Go to:** press Ctrl K (Cmd K on a Mac) or `/`, or use "Go to" in the sidebar, to jump to any page or run an action: open alerts, switch theme, sign out. Type to filter, use the arrow keys, and press Enter.
- **Menu:** the sidebar is grouped into Overview, Operations and System. The header shows where you are, and the browser tab is named after the page.
- **Themes:** Light or Dark (light by default). Choose one with the sun and moon switch in the sidebar, the menu or on the sign-in page; the icon button in the header switches between light and dark. The buttons have screen-reader labels and hover titles.
- **Colours:**
  - Light theme: cool grays on a soft off-white background, with a white sidebar and a calm blue accent (`brand-*` in `index.css`).
  - Dark theme: Obsidian dark. Graphite backgrounds close to black (#1e1e1e and #262626), neutral grey text and a violet accent. Tailwind's hues are swapped for the Obsidian accents.
  - Status colours (delayed, critical and so on) keep their meaning in both themes. The choice is saved in the browser and applied before the page first paints, so it never flashes the wrong theme.
- **How dark mode works:** `src/index.css` remaps the colour variables under the `dark` class on `<html>`. The neutral scale is inverted, and tinted backgrounds and dark text steps of each hue are swapped for their dark counterparts. Components keep their ordinary Tailwind classes. Cards use `bg-surface`, and the sidebar uses its own `nav-*` colours in each theme.
- **Charts in dark mode:** chart colours are CSS variables (`--viz-*`). In dark mode the series use blue, orange and pink, which were validated against the dark card surface. The heatmap scale flips so higher values are brighter.
- **Motion:**
  - Switching theme cross-fades the page.
  - Pages fade in.
  - The menu, alerts panel, dialogs and "Go to" box slide or scale in and out.
  - Toasts rise in.
  - All of it is turned off when the device asks for reduced motion.

### Charts and statistics

- **Data:** the statistics come from `/api/analytics/summary?days=N` and `/api/analytics/today`, computed in `app/services/analytics.py`.
- **On time** means within 15 minutes of schedule. The estimated time is treated as the actual time. Incident resolution time is measured from when the incident was reported until it was resolved.
- **Chart code:** the charts are small SVG components in `frontend/src/components/charts`.
- **Colors:**
  - Categories use a validated colorblind-safe palette, three slots at most.
  - Amounts use a single-hue blue scale.
  - Status colors are only used where they mean better or worse, and that meaning is always written out as well.
  - Every chart has a legend or title naming what it shows, a hover and keyboard tooltip, and a table view.
- **Operational insights:** `/api/insights/{flights|passengers|airside|terminal}?days=N` and `/api/insights/now`, computed in `app/services/insights.py`.
  - Flights carry optional ops fields: aircraft type, seats, passengers, bags, runway, taxi minutes, turnaround minutes and an IATA-style delay cause.
  - Hourly weather observations and checkpoint queue samples are stored in their own tables. They can be recorded with `POST /api/weather` and `POST /api/queues` (for example, from a METAR feed or queue sensors).
  - The runway in use is derived from the wind: runway 03 or 21, whichever gives a headwind.
  - Scatter plots show at most 1,500 points. Trend lines are least-squares fits; the correlation is written in words under the chart.
- **Demo data:** `python -m scripts.seed --reset` generates 30 days of flight and incident history, with weather and queue readings, so the trends have data. The demo data is correlated: storms cause weather delays and longer taxi times, short turnarounds cause handling delays, and busy hours make queues longer.

### Live updates

The browser keeps a WebSocket connection open to `/api/ws`.

- Whenever any database transaction commits, whether from an API call or an automation rule, the server tells every browser which data changed. Each browser then refreshes just that data.
- New alerts are pushed the same way.
- The page header shows the connection state.
- If the connection drops, the browser reconnects with increasing delays and refreshes all data once it's back.

### Alerts and messaging

Alerts are raised in these cases:

- A high or critical incident is reported.
- A flight is set to delayed or cancelled.
- A gate with upcoming flights is taken out of service.
- An automation rule fires.

Alerts at or above `ALERT_MIN_SEVERITY` are also sent to external channels:

| Channel | How to enable                                 |
|---------|-----------------------------------------------|
| Log     | Always on                                     |
| Slack   | Set `SLACK_WEBHOOK_URL`                       |
| Email   | Set the `SMTP_*` and `ALERT_EMAIL_*` settings |

To add a new channel (SMS, Teams, push), implement `send()` in `app/services/channels.py`.

### Automation rules

The rules run every `AUTOMATION_INTERVAL_SECONDS`. Each rule de-duplicates its alerts, so it never raises the same alert twice.

| Rule                        | What it does                                                                                           |
|-----------------------------|--------------------------------------------------------------------------------------------------------|
| Overdue flights             | Flags flights that are past their time without moving. With `AUTO_MARK_DELAYED`, marks scheduled ones as delayed. |
| Flights without a gate      | Warns about flights coming up soon that have no gate.                                                  |
| Shift reminders             | Reminds about shifts starting soon.                                                                    |
| Unassigned urgent incidents | Escalates high and critical incidents that nobody has been assigned to.                                |

### AI

Claude is the AI backend. Until you have an Anthropic key, a free open model on Hugging Face can stand in for demos.

| Setting | Backend used |
|---|---|
| `ANTHROPIC_API_KEY` set | Claude (`AI_MODEL`, by default `claude-opus-5-5`) |
| Only `HF_TOKEN` set | Demo model on Hugging Face (`HF_MODEL`, by default `openai/gpt-oss-20b`) |
| Neither | AI features are hidden or disabled |

`AI_PROVIDER` (`auto`, `anthropic`, `huggingface` or `off`) forces a choice; `auto` prefers Claude whenever its key is set, so adding the key later switches over with no other change.

**Demo model setup:** create a free account at huggingface.co, then an access token under Settings, Access Tokens, with the "Make calls to Inference Providers" permission. Put it in `backend/.env` as `HF_TOKEN=...` and restart the API. Free accounts get a small monthly credit; when it runs out, requests return "Free Hugging Face credits are used up for this month". The demo model's answers go through the same schema check as Claude's, but small open models are less reliable, so the app labels them as demo output.

Claude details:

- **Model:** `AI_MODEL`, by default `claude-opus-5-5`.
- **Responses:** Claude returns JSON that must match a defined schema, and the server checks it.
- **Refusals:** the server-side refusal fallback is on (`fallbacks: "default"`). If Claude declines a request, it is retried on a fallback model within the same call.

The two features are:

- **Incident triage:** suggests a category and priority, a summary and next steps.
- **Shift briefing:** a summary of the current flights, gates, staffing, incidents and alerts, with risks and recommended actions.

## Project layout

```
backend/app/
  core/        settings, JWT and password hashing
  db/          SQLAlchemy base (naming convention), engine/session
  models/      SQLAlchemy models and enums
  schemas/     Pydantic request/response models
  services/    scheduling rules, notifications, channels, automation, ai,
               analytics, insights (ops statistics), airports (coordinates),
               network (route map data)
  realtime/    in-process broker, commit hooks, WebSocket endpoint
  api/routes/  auth, dashboard, analytics, insights, observations (weather,
               queues), map, flights, gates, staff, incidents, notifications, automation, ai
frontend/src/
  api/         fetch client, React Query hooks, AI hooks
  live/        WebSocket provider (live updates and alert pop-ups)
  components/  Layout, nav map, CommandPalette (Go to), AlertsPanel, Toasts, Modal, EntityForm, CrudModal, charts/
  theme/       ThemeProvider and the Light / Dark switch
  pages/       one page per area
```

## Scaling notes and known simplifications

- **Run the API as a single process.**
  - The automation runner and the WebSocket broker live inside the API process.
  - To run several API workers, set `AUTOMATION_ENABLED=false` on all but one.
  - Also move the broker to Redis pub/sub or PostgreSQL LISTEN/NOTIFY. The interface in `app/realtime/broker.py` is kept small to make that swap easy.
- **Times:** all times are naive local airport time, with no time zone attached. Switch to timezone-aware UTC before supporting more than one airport.
- **Login tokens:** the JWT is stored in localStorage. Consider refresh tokens or an httpOnly cookie, and rate-limiting the login endpoint.
- **Lists are not paginated.** Add limit/offset parameters once the data grows.
