import logging
from contextlib import asynccontextmanager

from fastapi import APIRouter, FastAPI
from fastapi.middleware.cors import CORSMiddleware

import app.realtime.db_events  # noqa: F401  (registers commit hooks for live updates)
from app.api.routes import ai, analytics, auth, automation, dashboard, flights, gates, incidents, insights, map, notifications, observations, staff
from app.core.config import settings
from app.realtime import ws
from app.services.automation import runner

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s: %(message)s")


@asynccontextmanager
async def lifespan(_: FastAPI):
    # Run automation in exactly one process. With several API workers, set
    # AUTOMATION_ENABLED=false on all but one (or move it to a worker service).
    if settings.automation_enabled:
        runner.start()
    yield
    await runner.stop()


app = FastAPI(title=settings.app_name, version="0.2.0", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

api = APIRouter(prefix="/api")
for module in (auth, dashboard, analytics, insights, observations, map, flights, gates, staff, incidents, notifications, automation, ai, ws):
    api.include_router(module.router)
app.include_router(api)


@app.get("/health", tags=["meta"])
def health():
    return {"status": "ok", "env": settings.app_env}
