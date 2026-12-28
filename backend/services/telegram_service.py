"""Telegram Bot API webhook service with graceful offline/error fallback."""

from __future__ import annotations

from typing import Any

import httpx

from config import settings


def send_rfq_message(
    rfq_message: str,
    store_name: str,
    approval_id: int,
) -> dict[str, Any]:
    """
    Send an approved supplier RFQ message to the configured Telegram Bot chat.

    Never raises so approval execution in SQLite remains resilient even if Telegram
    or internet connectivity is temporarily unavailable.
    """
    token = settings.telegram_bot_token.strip()
    chat_id = settings.telegram_chat_id.strip()

    if not token or not chat_id:
        return {
            "ok": False,
            "status_code": 0,
            "fallback": True,
            "error": "TELEGRAM_BOT_TOKEN atau TELEGRAM_CHAT_ID belum dikonfigurasi.",
        }

    text = (
        f"[RFQ Otomatis — {store_name} | Approval #{approval_id}]\n\n"
        f"{rfq_message}"
    )
    url = f"https://api.telegram.org/bot{token}/sendMessage"
    payload = {
        "chat_id": chat_id,
        "text": text,
    }

    try:
        with httpx.Client(timeout=10.0) as client:
            resp = client.post(url, json=payload)

        try:
            body = resp.json()
        except Exception:
            body = {"raw_text": resp.text}

        is_ok = resp.status_code == 200 and bool(body.get("ok", False))
        result: dict[str, Any] = {
            "ok": is_ok,
            "status_code": resp.status_code,
            "fallback": not is_ok,
            "chat_id": chat_id,
            "response": body,
        }
        if is_ok and isinstance(body.get("result"), dict):
            result["message_id"] = body["result"].get("message_id")
            result["bot_username"] = (
                (body["result"].get("from") or {}).get("username")
            )
        return result
    except Exception as exc:
        return {
            "ok": False,
            "status_code": 0,
            "fallback": True,
            "chat_id": chat_id,
            "error": f"{type(exc).__name__}: {exc}",
        }
