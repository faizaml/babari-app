"""Universal Data Ingestion service using Gemini Structured Output for CSV/Excel & WA Chat."""

from __future__ import annotations

import csv
import io
import re
from datetime import datetime, timezone

from google import genai
from openpyxl import load_workbook
from sqlalchemy.orm import Session

from config import settings
from models import SKU, User
from schemas import (
    IngestConfirmItem,
    IngestConfirmResponse,
    IngestedSKUItem,
    IngestedSKUList,
    IngestPreviewItem,
    IngestPreviewResponse,
    SKUOut,
)
from services.margin_engine import evaluate_sku

GEMINI_MODEL = "gemini-3.5-flash-lite"


def extract_table_text_from_upload(filename: str, raw_bytes: bytes) -> tuple[str, str]:
    """Convert uploaded CSV or Excel bytes into a clean UTF-8 tabular text representation."""
    lower = (filename or "").lower()
    if lower.endswith((".xlsx", ".xlsm")):
        wb = load_workbook(filename=io.BytesIO(raw_bytes), data_only=True, read_only=True)
        sheet = wb.active
        lines: list[str] = []
        for idx, row in enumerate(sheet.iter_rows(values_only=True)):
            if idx >= 200:
                break
            cleaned = [("" if cell is None else str(cell).strip()) for cell in row]
            if any(cleaned):
                lines.append(" | ".join(cleaned))
        wb.close()
        return "\n".join(lines), "excel"

    # CSV / TSV / plain text
    decoded: str | None = None
    for encoding in ("utf-8-sig", "utf-8", "latin-1"):
        try:
            decoded = raw_bytes.decode(encoding)
            break
        except UnicodeDecodeError:
            continue
    if decoded is None:
        decoded = raw_bytes.decode("utf-8", errors="replace")

    sample = decoded[:4096]
    delimiter = ","
    try:
        dialect = csv.Sniffer().sniff(sample, delimiters=",;\t|")
        delimiter = dialect.delimiter
    except csv.Error:
        if ";" in sample and "," not in sample:
            delimiter = ";"

    reader = csv.reader(io.StringIO(decoded), delimiter=delimiter)
    lines = []
    for idx, row in enumerate(reader):
        if idx >= 200:
            break
        cleaned = [cell.strip() for cell in row]
        if any(cleaned):
            lines.append(" | ".join(cleaned))
    return "\n".join(lines), "csv"


def _parse_rupiah(raw_value: str | None) -> float | None:
    if not raw_value:
        return None
    cleaned = raw_value.lower().replace("rp", "").replace(".", "").replace(",", "").strip()
    match = re.search(r"(\d+(?:\.\d+)?)\s*(rb|ribu|k|jt|juta)?", cleaned)
    if not match:
        return None
    num = float(match.group(1))
    unit = match.group(2)
    if unit in ("rb", "ribu", "k"):
        num *= 1000.0
    elif unit in ("jt", "juta"):
        num *= 1_000_000.0
    return num


def _fallback_parse_table(table_text: str) -> IngestedSKUList:
    """Deterministic fallback mapper if Gemini API is unavailable."""
    lines = [line for line in table_text.splitlines() if line.strip()]
    if not lines:
        return IngestedSKUList(items=[], source_summary="Data kosong")

    headers = [col.strip().lower() for col in lines[0].split("|")]
    items: list[IngestedSKUItem] = []

    def _find_col(keywords: tuple[str, ...]) -> int | None:
        for i, h in enumerate(headers):
            if any(kw in h for kw in keywords):
                return i
        return None

    idx_code = _find_col(("sku", "kode", "code"))
    idx_name = _find_col(("nama", "produk", "item", "barang", "name"))
    idx_hpp = _find_col(("hpp", "modal", "beli", "cost"))
    idx_price = _find_col(("jual", "harga", "price", "selling"))
    idx_stock = _find_col(("stok", "stock", "qty", "jumlah"))
    idx_admin = _find_col(("admin", "fee", "komisi"))
    idx_supplier = _find_col(("supplier", "pemasok", "vendor"))

    for row_num, line in enumerate(lines[1:], start=1):
        cols = [c.strip() for c in line.split("|")]
        name = cols[idx_name] if idx_name is not None and idx_name < len(cols) else cols[0]
        if not name:
            continue
        code = (
            cols[idx_code].upper()
            if idx_code is not None and idx_code < len(cols) and cols[idx_code]
            else f"SKU-{row_num:02d}"
        )
        hpp = _parse_rupiah(cols[idx_hpp]) if idx_hpp is not None and idx_hpp < len(cols) else None
        selling_price = (
            _parse_rupiah(cols[idx_price]) if idx_price is not None and idx_price < len(cols) else None
        )
        stock = 0
        if idx_stock is not None and idx_stock < len(cols):
            digits = re.sub(r"\D", "", cols[idx_stock])
            stock = int(digits) if digits else 0
        admin_fee = 6.0
        if idx_admin is not None and idx_admin < len(cols):
            pct_match = re.search(r"(\d+(?:\.\d+)?)", cols[idx_admin])
            if pct_match:
                admin_fee = float(pct_match.group(1))
        supplier = (
            cols[idx_supplier]
            if idx_supplier is not None and idx_supplier < len(cols) and cols[idx_supplier]
            else None
        )

        items.append(
            IngestedSKUItem(
                sku_code=code,
                name=name,
                hpp=hpp,
                selling_price=selling_price,
                admin_fee_pct=admin_fee,
                stock=stock,
                days_unsold=0,
                supplier_name=supplier,
            )
        )

    return IngestedSKUList(
        items=items,
        source_summary=f"Dipetakan secara lokal: {len(items)} baris produk",
    )


def _fallback_parse_chat(text: str) -> IngestedSKUList:
    """Minimal fallback parser for supplier chat snippets when Gemini is unreachable."""
    items: list[IngestedSKUItem] = []
    for idx, line in enumerate(text.splitlines(), start=1):
        stripped = line.strip()
        if not stripped or len(stripped) < 4:
            continue
        price_match = re.search(
            r"(?:rp\.?\s*)?(\d[\d\.,]*)\s*(rb|ribu|k|jt|juta)?",
            stripped,
            flags=re.IGNORECASE,
        )
        hpp = _parse_rupiah(price_match.group(0)) if price_match else None
        if hpp and hpp < 1000 and "rb" not in stripped.lower() and "ribu" not in stripped.lower():
            hpp *= 1000.0
        name_part = re.split(r"(?:rp\.?|harga|naik|jadi|@|-|:)", stripped, maxsplit=1, flags=re.IGNORECASE)[0].strip()
        if not name_part:
            name_part = f"Produk Supplier #{idx}"
        items.append(
            IngestedSKUItem(
                sku_code=f"INP-{idx:02d}",
                name=name_part[:120],
                hpp=hpp,
                selling_price=None,
                admin_fee_pct=6.0,
                stock=0,
                days_unsold=0,
                supplier_name=None,
            )
        )
    return IngestedSKUList(
        items=items,
        source_summary=f"Diparsing secara lokal: {len(items)} item terdeteksi",
    )


def _call_gemini_structured_mapping(
    raw_content: str,
    mode: str,
    existing_skus: list[SKU],
) -> tuple[IngestedSKUList, str]:
    """Use Gemini Structured Output to map CSV/Excel or WA chat text to SKU schema."""
    if not settings.gemini_api_key:
        fallback = _fallback_parse_table(raw_content) if mode in ("csv", "excel") else _fallback_parse_chat(raw_content)
        return fallback, "local-fallback"

    existing_context = "\n".join(
        f"- {s.sku_code} | {s.name} | hpp={s.hpp} | selling_price={s.selling_price} | supplier={s.supplier_name}"
        for s in existing_skus[:50]
    ) or "(Belum ada SKU tersimpan)"

    if mode in ("csv", "excel"):
        instruction = (
            "Kamu adalah AI Data Mapper untuk sistem UMKM babari. "
            "Petakan data tabel POS/spreadsheet berikut ke skema SKU baku. "
            "Jika kolom HPP/harga modal tidak ada atau kosong, isi `hpp` dengan `null` (JANGAN mengarang nilai HPP). "
            "Jika kode SKU tidak ada, cocokkan dengan SKU eksisting jika nama cocok atau buat kode singkat uppercase (misal KOP-01). "
            "Konversi angka harga ke Rupiah penuh (misal 45rb -> 45000)."
        )
    else:
        instruction = (
            "Kamu adalah AI Supplier Chat & Nota Parser untuk sistem UMKM babari. "
            "Ekstrak produk, harga supplier (hpp), stok/qty, dan nama supplier dari teks chat WhatsApp atau nota supplier berikut. "
            "Catatan penting: harga yang ditawarkan supplier pada chat/nota supplier adalah `hpp` (harga modal toko). "
            "Cocokkan dengan daftar SKU eksisting jika namanya merujuk ke produk yang sama agar `sku_code` akurat. "
            "Jika `selling_price` tidak disebut di chat, isi `null`."
        )

    prompt = (
        f"Daftar SKU eksisting toko (referensi pencocokan):\n{existing_context}\n\n"
        f"Data sumber ({mode}):\n{raw_content}"
    )

    try:
        client = genai.Client(
            api_key=settings.gemini_api_key,
            http_options={"timeout": 20_000, "retry_options": {"attempts": 1}},
        )
        interaction = client.interactions.create(
            model=GEMINI_MODEL,
            system_instruction=instruction,
            input=prompt,
            generation_config={"thinking_level": "minimal"},
            response_format={
                "type": "text",
                "mime_type": "application/json",
                "schema": IngestedSKUList.model_json_schema(),
            },
        )
        parsed = IngestedSKUList.model_validate_json(interaction.output_text)
        return parsed, GEMINI_MODEL
    except Exception:
        fallback = (
            _fallback_parse_table(raw_content)
            if mode in ("csv", "excel")
            else _fallback_parse_chat(raw_content)
        )
        return fallback, f"{GEMINI_MODEL}-fallback"


def _build_preview_response(
    parsed: IngestedSKUList,
    source_type: str,
    ai_model_used: str,
    existing_skus: list[SKU],
) -> IngestPreviewResponse:
    """Enrich AI-mapped items with DB match info and missing HPP confirmation flags."""
    by_code = {s.sku_code.upper(): s for s in existing_skus}
    by_name = {s.name.strip().lower(): s for s in existing_skus}

    preview_items: list[IngestPreviewItem] = []
    needs_confirmation_count = 0

    for idx, item in enumerate(parsed.items, start=1):
        code = (item.sku_code or f"NEW-{idx:02d}").strip().upper()
        matched = by_code.get(code) or by_name.get(item.name.strip().lower())

        resolved_code = matched.sku_code if matched else code
        resolved_selling_price = item.selling_price
        previous_hpp: float | None = None
        if matched:
            previous_hpp = float(matched.hpp)
            if resolved_selling_price is None or resolved_selling_price <= 0:
                resolved_selling_price = float(matched.selling_price)

        hpp_val = float(item.hpp) if item.hpp is not None and item.hpp > 0 else None
        selling_val = (
            float(resolved_selling_price)
            if resolved_selling_price is not None and resolved_selling_price > 0
            else None
        )

        needs_hpp = hpp_val is None
        needs_selling = selling_val is None

        missing_fields: list[str] = []
        if needs_hpp:
            missing_fields.append("hpp")
        if needs_selling:
            missing_fields.append("selling_price")

        if missing_fields:
            needs_confirmation_count += 1
            note = f"Perlu konfirmasi: {', '.join(missing_fields)} belum lengkap."
        else:
            note = "Siap disimpan ke katalog SKU."

        suggested_hpp = (
            round(selling_val * 0.60, 2)
            if needs_hpp and selling_val is not None
            else None
        )

        preview_items.append(
            IngestPreviewItem(
                sku_code=resolved_code,
                name=item.name.strip(),
                hpp=hpp_val,
                previous_hpp=previous_hpp,
                selling_price=selling_val,
                admin_fee_pct=float(item.admin_fee_pct if item.admin_fee_pct is not None else 6.0),
                stock=int(item.stock if item.stock is not None else (matched.stock if matched else 0)),
                days_unsold=int(item.days_unsold if item.days_unsold is not None else (matched.days_unsold if matched else 0)),
                supplier_name=item.supplier_name or (matched.supplier_name if matched else None),
                is_existing_sku=matched is not None,
                needs_hpp_confirmation=needs_hpp,
                needs_selling_price_confirmation=needs_selling,
                suggested_hpp_estimate=suggested_hpp,
                missing_fields=missing_fields,
                confirmation_note=note,
            )
        )

    total = len(preview_items)
    return IngestPreviewResponse(
        source_type=source_type,
        source_summary=parsed.source_summary,
        ai_model_used=ai_model_used,
        total_detected=total,
        needs_confirmation_count=needs_confirmation_count,
        ready_count=total - needs_confirmation_count,
        items=preview_items,
    )


def preview_csv_upload(
    db: Session,
    user: User,
    filename: str,
    raw_bytes: bytes,
) -> IngestPreviewResponse:
    """Parse uploaded CSV/Excel file with Gemini Structured Output and return confirmation preview."""
    table_text, source_type = extract_table_text_from_upload(filename, raw_bytes)
    existing_skus = db.query(SKU).filter(SKU.user_id == user.id).all()
    parsed, model_used = _call_gemini_structured_mapping(
        raw_content=table_text,
        mode=source_type,
        existing_skus=existing_skus,
    )
    return _build_preview_response(parsed, source_type, model_used, existing_skus)


def preview_chat_text(
    db: Session,
    user: User,
    text: str,
    source_hint: str = "whatsapp",
) -> IngestPreviewResponse:
    """Parse supplier WA chat / invoice text with Gemini Structured Output and return preview."""
    existing_skus = db.query(SKU).filter(SKU.user_id == user.id).all()
    parsed, model_used = _call_gemini_structured_mapping(
        raw_content=text,
        mode=source_hint,
        existing_skus=existing_skus,
    )
    return _build_preview_response(parsed, source_hint, model_used, existing_skus)


def confirm_ingested_skus(
    db: Session,
    user: User,
    items: list[IngestConfirmItem],
) -> IngestConfirmResponse:
    """Upsert confirmed SKUs into SQLite, preserving previous_hpp on price updates."""
    created_count = 0
    updated_count = 0
    saved_records: list[SKU] = []
    now = datetime.now(timezone.utc)

    for item in items:
        code = item.sku_code.strip().upper()
        existing = (
            db.query(SKU)
            .filter(SKU.user_id == user.id, SKU.sku_code == code)
            .first()
        )
        if existing is not None:
            if float(existing.hpp) != float(item.hpp):
                existing.previous_hpp = float(existing.hpp)
            elif existing.previous_hpp is None:
                existing.previous_hpp = float(item.hpp)
            existing.name = item.name.strip()
            existing.hpp = float(item.hpp)
            existing.selling_price = float(item.selling_price)
            existing.admin_fee_pct = float(item.admin_fee_pct)
            existing.stock = int(item.stock)
            existing.days_unsold = int(item.days_unsold)
            if item.supplier_name is not None:
                existing.supplier_name = item.supplier_name.strip() or existing.supplier_name
            existing.updated_at = now
            updated_count += 1
            saved_records.append(existing)
        else:
            new_sku = SKU(
                user_id=user.id,
                sku_code=code,
                name=item.name.strip(),
                hpp=float(item.hpp),
                previous_hpp=float(item.hpp),
                selling_price=float(item.selling_price),
                admin_fee_pct=float(item.admin_fee_pct),
                stock=int(item.stock),
                days_unsold=int(item.days_unsold),
                is_bundled=False,
                bundle_price=None,
                supplier_name=item.supplier_name.strip() if item.supplier_name else None,
                updated_at=now,
            )
            db.add(new_sku)
            created_count += 1
            saved_records.append(new_sku)

    db.commit()
    evaluated: list[SKUOut] = []
    for sku in saved_records:
        db.refresh(sku)
        evaluated.append(
            evaluate_sku(
                sku=sku,
                min_margin_pct=user.min_margin_pct,
                deadstock_days=user.deadstock_days,
            )
        )

    return IngestConfirmResponse(
        saved_count=len(evaluated),
        created_count=created_count,
        updated_count=updated_count,
        skus=evaluated,
    )
