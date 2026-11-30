from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.security import OAuth2PasswordRequestForm
from sqlalchemy import select

from app.api.deps import AdminUser, CurrentUser, DbSession, commit, get_or_404
from app.core.security import create_access_token, hash_password, verify_password
from app.models import User
from app.schemas.user import Token, UserCreate, UserRead, UserUpdate

router = APIRouter(tags=["auth"])


@router.post("/auth/login", response_model=Token)
def login(db: DbSession, form: Annotated[OAuth2PasswordRequestForm, Depends()]):
    """OAuth2 password flow: send `username` (email) and `password` as form data."""
    user = db.scalar(select(User).where(User.email == form.username.lower()))
    if not user or not verify_password(form.password, user.hashed_password):
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Incorrect email or password")
    if not user.is_active:
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Account disabled")
    return Token(access_token=create_access_token(user.id, {"role": user.role.value}))


@router.get("/auth/me", response_model=UserRead)
def me(user: CurrentUser):
    return user


@router.get("/users", response_model=list[UserRead])
def list_users(db: DbSession, _: AdminUser):
    return db.scalars(select(User).order_by(User.full_name)).all()


@router.post("/users", response_model=UserRead, status_code=status.HTTP_201_CREATED)
def create_user(db: DbSession, _: AdminUser, payload: UserCreate):
    user = User(
        email=payload.email.lower(),
        full_name=payload.full_name,
        hashed_password=hash_password(payload.password),
        role=payload.role,
    )
    db.add(user)
    commit(db, "Email already registered")
    db.refresh(user)
    return user


@router.patch("/users/{user_id}", response_model=UserRead)
def update_user(user_id: int, db: DbSession, _: AdminUser, payload: UserUpdate):
    user = get_or_404(db, User, user_id)
    data = payload.model_dump(exclude_unset=True)
    if password := data.pop("password", None):
        user.hashed_password = hash_password(password)
    for key, value in data.items():
        setattr(user, key, value)
    commit(db)
    db.refresh(user)
    return user
