from fastapi import APIRouter, FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.routes import auth, dashboard, flights, gates, incidents, staff
from app.core.config import settings

app = FastAPI(title=settings.app_name, version="0.1.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

api = APIRouter(prefix="/api")
for module in (auth, dashboard, flights, gates, staff, incidents):
    api.include_router(module.router)
app.include_router(api)


@app.get("/health", tags=["meta"])
def health():
    return {"status": "ok", "env": settings.app_env}
