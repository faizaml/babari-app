"""POS Mini Orders, QRIS/Cash payment tracking & Kitchen Display endpoints (/api/orders)."""

from __future__ import annotations

import secrets
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import func
from sqlalchemy.orm import Session, joinedload

from auth import get_current_user
from database import get_db
from models import Order, OrderItem, SKU, User
from schemas import OrderCreateRequest, OrderOut, OrderStatusUpdateRequest

router = APIRouter(prefix="/api/orders", tags=["POS Orders & Kitchen"])

ALLOWED_PAYMENTS = {"QRIS", "TUNAI", "TRANSFER"}
RETAIL_KEYWORDS = (
    "kelontong",
    "sembako",
    "minimarket",
    "warung modern",
    "toko buah",
    "fresh",
    "retail",
    "mart",
    "umkm lainnya",
)


def _is_retail_business(business_type: str | None) -> bool:
    lower = (business_type or "").lower()
    return any(kw in lower for kw in RETAIL_KEYWORDS)


@router.post("", response_model=OrderOut, status_code=status.HTTP_201_CREATED)
def create_order(
    payload: OrderCreateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> OrderOut:
    """
    Create a POS order inside one atomic transaction and automatically deduct SKU stock.
    - TUNAI is marked LUNAS immediately and validates cash_received >= total_amount if given.
    - QRIS / TRANSFER are created as MENUNGGU_BAYAR until confirmed via /confirm-payment.
    """
    payment_method = payload.payment_method.strip().upper()
    if payment_method not in ALLOWED_PAYMENTS:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Metode bayar tidak valid. Pilih QRIS, TUNAI, atau TRANSFER.",
        )

    qty_by_sku: dict[int, int] = {}
    for line in payload.items:
        qty_by_sku[line.sku_id] = qty_by_sku.get(line.sku_id, 0) + int(line.quantity)

    skus = (
        db.query(SKU)
        .filter(SKU.user_id == current_user.id, SKU.id.in_(list(qty_by_sku.keys())))
        .all()
    )
    sku_map = {s.id: s for s in skus}

    if len(sku_map) != len(qty_by_sku):
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Sebagian menu tidak ditemukan di katalog toko Anda.",
        )

    for sku_id, qty in qty_by_sku.items():
        sku = sku_map[sku_id]
        if sku.stock < qty:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail=f"Stok {sku.name} tidak mencukupi (tersisa {sku.stock} pcs, diminta {qty} pcs).",
            )

    existing_count = (
        db.query(func.count(Order.id))
        .filter(Order.user_id == current_user.id)
        .scalar()
        or 0
    )
    order_code = f"ORD-{existing_count + 1:04d}"
    now = datetime.now(timezone.utc)

    total_amount = 0.0
    order_items: list[OrderItem] = []

    for sku_id, qty in qty_by_sku.items():
        sku = sku_map[sku_id]
        unit_price = float(sku.selling_price)
        subtotal = round(unit_price * qty, 2)
        total_amount += subtotal

        sku.stock = int(sku.stock) - qty
        sku.days_unsold = 0
        sku.updated_at = now

        order_items.append(
            OrderItem(
                sku_id=sku.id,
                sku_code=sku.sku_code,
                sku_name=sku.name,
                unit_price=unit_price,
                quantity=qty,
                subtotal=subtotal,
            )
        )

    total_amount = round(total_amount, 2)

    cash_received: float | None = None
    change_amount: float | None = None
    payment_status = "LUNAS"
    payment_ref: str | None = None

    if payment_method == "TUNAI":
        if payload.cash_received is not None:
            cash_received = round(float(payload.cash_received), 2)
            if cash_received < total_amount:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail="Uang diterima kurang dari total pembayaran.",
                )
            change_amount = round(cash_received - total_amount, 2)
        else:
            cash_received = total_amount
            change_amount = 0.0
    else:
        payment_status = "MENUNGGU_BAYAR"
        prefix = "QRIS" if payment_method == "QRIS" else "TRF"
        payment_ref = f"{prefix}-{now.strftime('%m%d')}-{secrets.token_hex(3).upper()}"

    is_retail = _is_retail_business(getattr(current_user, "business_type", None))
    initial_order_status = "SIAP" if (is_retail and payment_status == "LUNAS") else "MENUNGGU"

    order = Order(
        user_id=current_user.id,
        order_code=order_code,
        customer_name=(payload.customer_name or "Pelanggan Umum").strip() or "Pelanggan Umum",
        payment_method=payment_method,
        payment_status=payment_status,
        payment_ref=payment_ref,
        cash_received=cash_received,
        change_amount=change_amount,
        total_amount=total_amount,
        status=initial_order_status,
        notes=payload.notes.strip() if payload.notes else None,
        created_at=now,
        updated_at=now,
        items=order_items,
    )
    db.add(order)
    db.commit()

    created = (
        db.query(Order)
        .options(joinedload(Order.items))
        .filter(Order.id == order.id)
        .first()
    )
    assert created is not None
    return OrderOut.model_validate(created)


@router.post("/{order_id}/confirm-payment", response_model=OrderOut)
def confirm_order_payment(
    order_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> OrderOut:
    """Confirm QRIS/Transfer payment and mark order as LUNAS."""
    order = (
        db.query(Order)
        .options(joinedload(Order.items))
        .filter(Order.id == order_id, Order.user_id == current_user.id)
        .first()
    )
    if order is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Pesanan tidak ditemukan.",
        )

    if order.payment_status != "LUNAS":
        order.payment_status = "LUNAS"
        if _is_retail_business(getattr(current_user, "business_type", None)):
            order.status = "SIAP"
        order.updated_at = datetime.now(timezone.utc)
        db.commit()
        db.refresh(order)

    return OrderOut.model_validate(order)


@router.get("", response_model=list[OrderOut])
def list_orders(
    status_filter: str | None = Query(
        default=None,
        alias="status",
        description="Filter status pesanan: MENUNGGU, DIMASAK, atau SIAP",
    ),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[OrderOut]:
    """Return store orders (newest first) with line items for Kitchen Display."""
    query = (
        db.query(Order)
        .options(joinedload(Order.items))
        .filter(Order.user_id == current_user.id)
    )
    if status_filter:
        query = query.filter(Order.status == status_filter.strip().upper())

    orders = query.order_by(Order.id.desc()).all()
    return [OrderOut.model_validate(o) for o in orders]


@router.patch("/{order_id}/status", response_model=OrderOut)
def update_order_status(
    order_id: int,
    payload: OrderStatusUpdateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> OrderOut:
    """Update Kitchen Display order status: MENUNGGU -> DIMASAK -> SIAP."""
    order = (
        db.query(Order)
        .options(joinedload(Order.items))
        .filter(Order.id == order_id, Order.user_id == current_user.id)
        .first()
    )
    if order is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Pesanan tidak ditemukan.",
        )

    order.status = payload.status.strip().upper()
    order.updated_at = datetime.now(timezone.utc)
    db.commit()
    db.refresh(order)
    return OrderOut.model_validate(order)
