"""Authentication endpoints (/api/auth/register, /api/auth/login, /api/auth/me)."""

from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import func
from sqlalchemy.orm import Session

from auth import (
    create_access_token,
    get_current_user,
    hash_password,
    verify_password,
)
from database import get_db
from models import SKU, User
from schemas import (
    AuthResponse,
    GuardrailUpdateRequest,
    LoginRequest,
    RegisterRequest,
    UserResponse,
)

router = APIRouter(prefix="/api/auth", tags=["Auth"])


def _build_user_response(db: Session, user: User) -> UserResponse:
    sku_count = (
        db.query(func.count(SKU.id))
        .filter(SKU.user_id == user.id)
        .scalar()
        or 0
    )
    return UserResponse(
        id=user.id,
        name=user.name,
        email=user.email,
        store_name=user.store_name,
        business_type=getattr(user, "business_type", None) or "Kopi & Minuman",
        min_margin_pct=float(user.min_margin_pct),
        deadstock_days=int(user.deadstock_days),
        sku_count=int(sku_count),
    )


@router.post(
    "/register",
    response_model=AuthResponse,
    status_code=status.HTTP_201_CREATED,
)
def register(payload: RegisterRequest, db: Session = Depends(get_db)) -> AuthResponse:
    """Register a new store owner account and issue a JWT token."""
    normalized_email = payload.email.strip().lower()
    existing = db.query(User).filter(User.email == normalized_email).first()
    if existing is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Email sudah terdaftar. Silakan masuk.",
        )

    store_name = payload.store_name.strip()
    owner_name = (payload.name or f"Owner {store_name}").strip()

    user = User(
        name=owner_name,
        email=normalized_email,
        password_hash=hash_password(payload.password),
        store_name=store_name,
        business_type=(payload.business_type or "Kopi & Minuman").strip(),
        min_margin_pct=payload.min_margin_pct,
        deadstock_days=payload.deadstock_days,
    )
    db.add(user)
    db.commit()
    db.refresh(user)

    token = create_access_token(user)
    return AuthResponse(
        access_token=token,
        user=_build_user_response(db, user),
    )


@router.post("/login", response_model=AuthResponse)
def login(payload: LoginRequest, db: Session = Depends(get_db)) -> AuthResponse:
    """Authenticate an existing user with email and password and issue a JWT token."""
    normalized_email = payload.email.strip().lower()
    user = db.query(User).filter(User.email == normalized_email).first()
    if user is None or not verify_password(payload.password, user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Email atau password salah.",
        )

    token = create_access_token(user)
    return AuthResponse(
        access_token=token,
        user=_build_user_response(db, user),
    )


@router.get("/me", response_model=UserResponse)
def read_me(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> UserResponse:
    """Return the authenticated store owner profile and SKU count."""
    return _build_user_response(db, current_user)


@router.patch("/guardrails", response_model=UserResponse)
def update_guardrails(
    payload: GuardrailUpdateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> UserResponse:
    """Update store name, min_margin_pct, and deadstock_days guardrails."""
    if payload.store_name is not None:
        current_user.store_name = payload.store_name.strip()
    if payload.business_type is not None:
        current_user.business_type = payload.business_type.strip()
    current_user.min_margin_pct = float(payload.min_margin_pct)
    current_user.deadstock_days = int(payload.deadstock_days)
    db.commit()
    db.refresh(current_user)
    return _build_user_response(db, current_user)
