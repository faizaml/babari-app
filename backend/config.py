"""Application configuration loaded from backend/.env."""

from __future__ import annotations

import os
import secrets
from dataclasses import dataclass
from pathlib import Path

from dotenv import load_dotenv

BACKEND_DIR = Path(__file__).resolve().parent
ENV_PATH = BACKEND_DIR / ".env"
load_dotenv(dotenv_path=ENV_PATH)


def _get_jwt_secret() -> str:
    """Load JWT secret from environment; fall back to ephemeral secret for local dev."""
    val = os.getenv("JWT_SECRET", "").strip()
    if val:
        return val
    return secrets.token_urlsafe(32)


def _resolve_database_url(raw_url: str) -> str:
    """Resolve relative SQLite paths against backend/ regardless of launch cwd."""
    if raw_url.startswith("sqlite:///./"):
        rel_path = raw_url.removeprefix("sqlite:///./")
        return f"sqlite:///{(BACKEND_DIR / rel_path).resolve()}"
    return raw_url


@dataclass(frozen=True)
class Settings:
    """Typed environment settings for the babari backend."""

    gemini_api_key: str
    telegram_bot_token: str
    telegram_chat_id: str
    jwt_secret: str
    jwt_algorithm: str
    jwt_expire_minutes: int
    database_url: str
    cors_origins: tuple[str, ...]
    allow_dev_reset_token: bool = True


def _parse_bool(raw: str, default: bool = False) -> bool:
    val = raw.strip().lower()
    if val in {"1", "true", "yes", "on"}:
        return True
    if val in {"0", "false", "no", "off"}:
        return False
    return default


settings = Settings(
    gemini_api_key=os.getenv("GEMINI_API_KEY", ""),
    telegram_bot_token=os.getenv("TELEGRAM_BOT_TOKEN", ""),
    telegram_chat_id=os.getenv("TELEGRAM_CHAT_ID", ""),
    jwt_secret=_get_jwt_secret(),
    jwt_algorithm="HS256",
    jwt_expire_minutes=60 * 24,
    database_url=_resolve_database_url(os.getenv("DATABASE_URL", "sqlite:///./babari.db")),
    cors_origins=(
        "http://localhost:5173",
        "http://127.0.0.1:5173",
    ),
    allow_dev_reset_token=_parse_bool(os.getenv("ALLOW_DEV_RESET_TOKEN", "true"), True),
)
