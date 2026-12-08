import os

# Configure before the app (and its settings) are imported.
os.environ["AUTOMATION_ENABLED"] = "false"
os.environ["ANTHROPIC_API_KEY"] = ""
os.environ["HF_TOKEN"] = ""
os.environ["AI_PROVIDER"] = "auto"
os.environ["SLACK_WEBHOOK_URL"] = ""
os.environ["SMTP_HOST"] = ""

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.core.security import hash_password
from app.db.base import Base
from app.db.session import get_db
from app.main import app
from app.models import User
from app.models.enums import UserRole


TEST_DATABASE_URL = os.environ.get("TEST_DATABASE_URL")  # e.g. a throwaway PostgreSQL DB


@pytest.fixture
def session_factory():
    if TEST_DATABASE_URL:
        engine = create_engine(TEST_DATABASE_URL)
        Base.metadata.drop_all(engine)
    else:
        engine = create_engine(
            "sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool
        )
    Base.metadata.create_all(engine)
    yield sessionmaker(bind=engine, autoflush=False, expire_on_commit=False)
    if TEST_DATABASE_URL:
        Base.metadata.drop_all(engine)
    engine.dispose()


@pytest.fixture
def db(session_factory):
    with session_factory() as session:
        yield session


@pytest.fixture
def client(session_factory):
    def override_get_db():
        session = session_factory()
        try:
            yield session
        except Exception:
            session.rollback()
            raise
        finally:
            session.close()

    app.dependency_overrides[get_db] = override_get_db
    yield TestClient(app)
    app.dependency_overrides.clear()


def _make_user(db, email, role):
    db.add(User(email=email, full_name=email, role=role, hashed_password=hash_password("password123")))
    db.commit()


def _login(client, email):
    r = client.post("/api/auth/login", data={"username": email, "password": "password123"})
    assert r.status_code == 200, r.text
    return {"Authorization": f"Bearer {r.json()['access_token']}"}


@pytest.fixture
def admin_headers(client, db):
    _make_user(db, "admin@test.io", UserRole.ADMIN)
    return _login(client, "admin@test.io")


@pytest.fixture
def operator_headers(client, db):
    _make_user(db, "op@test.io", UserRole.OPERATOR)
    return _login(client, "op@test.io")
