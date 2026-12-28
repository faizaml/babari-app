"""Dashboard KPI summary and SKU listing endpoints."""

from __future__ import annotations

from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from auth import get_current_user
from database import get_db
from models import SKU, User
from schemas import (
    DashboardSummaryResponse,
    SKUCreateRequest,
    SKUListResponse,
    SKUOut,
    SKUUpdateRequest,
    SimulationParams,
)
from services.margin_engine import build_dashboard_summary, evaluate_sku

router = APIRouter(prefix="/api", tags=["Dashboard & SKUs"])


@router.get("/dashboard/summary", response_model=DashboardSummaryResponse)
def get_dashboard_summary(
    hpp_boost_pct: float = Query(
        default=0.0,
        ge=-50.0,
        le=500.0,
        description="Simulasi kenaikan/penurunan HPP dalam persen (mis. 15 untuk +15%)",
    ),
    admin_fee_pct: float | None = Query(
        default=None,
        ge=0.0,
        le=95.0,
        description="Override persentase biaya admin marketplace/platform untuk simulasi",
    ),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> DashboardSummaryResponse:
    """Return deterministic KPI metrics and priority SKU health for the store."""
    return build_dashboard_summary(
        db=db,
        user=current_user,
        hpp_boost_pct=hpp_boost_pct,
        override_admin_fee_pct=admin_fee_pct,
    )


@router.get("/skus", response_model=SKUListResponse)
def list_skus(
    hpp_boost_pct: float = Query(
        default=0.0,
        ge=-50.0,
        le=500.0,
        description="Simulasi kenaikan/penurunan HPP dalam persen",
    ),
    admin_fee_pct: float | None = Query(
        default=None,
        ge=0.0,
        le=95.0,
        description="Override persentase biaya admin untuk simulasi",
    ),
    search: str | None = Query(
        default=None,
        description="Filter berdasarkan kode SKU, nama produk, atau supplier",
    ),
    status_filter: str | None = Query(
        default=None,
        alias="status",
        description="Filter status SKU: BAHAYA, DEAD_STOCK, atau AMAN",
    ),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> SKUListResponse:
    """Return all store SKUs with deterministic margin_bersih and margin_pct."""
    raw_skus = (
        db.query(SKU)
        .filter(SKU.user_id == current_user.id)
        .order_by(SKU.id.asc())
        .all()
    )

    evaluated = [
        evaluate_sku(
            sku=sku,
            min_margin_pct=current_user.min_margin_pct,
            deadstock_days=current_user.deadstock_days,
            hpp_boost_pct=hpp_boost_pct,
            override_admin_fee_pct=admin_fee_pct,
        )
        for sku in raw_skus
    ]

    if search:
        needle = search.strip().lower()
        evaluated = [
            item
            for item in evaluated
            if needle in item.sku_code.lower()
            or needle in item.name.lower()
            or (item.supplier_name and needle in item.supplier_name.lower())
        ]

    if status_filter:
        normalized_status = status_filter.strip().upper()
        evaluated = [item for item in evaluated if item.status == normalized_status]

    return SKUListResponse(
        skus=evaluated,
        total=len(evaluated),
        min_margin_pct=float(current_user.min_margin_pct),
        deadstock_days=int(current_user.deadstock_days),
        simulation=SimulationParams(
            hpp_boost_pct=hpp_boost_pct,
            admin_fee_pct=admin_fee_pct,
        ),
    )


@router.post("/skus", response_model=SKUOut, status_code=status.HTTP_201_CREATED)
def create_sku(
    payload: SKUCreateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> SKUOut:
    """Create a new menu/SKU directly from Katalog & Admin Menu."""
    code = payload.sku_code.strip().upper()
    dup = (
        db.query(SKU)
        .filter(SKU.user_id == current_user.id, SKU.sku_code == code)
        .first()
    )
    if dup is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Kode SKU {code} sudah ada. Gunakan kode unik lain.",
        )

    now = datetime.now(timezone.utc)
    sku = SKU(
        user_id=current_user.id,
        sku_code=code,
        name=payload.name.strip(),
        hpp=float(payload.hpp),
        previous_hpp=float(payload.hpp),
        selling_price=float(payload.selling_price),
        admin_fee_pct=float(payload.admin_fee_pct),
        stock=int(payload.stock),
        days_unsold=int(payload.days_unsold),
        supplier_name=payload.supplier_name.strip() if payload.supplier_name else None,
        is_bundled=False,
        bundle_price=None,
        updated_at=now,
    )
    db.add(sku)
    db.commit()
    db.refresh(sku)
    return evaluate_sku(
        sku=sku,
        min_margin_pct=current_user.min_margin_pct,
        deadstock_days=current_user.deadstock_days,
    )


@router.patch("/skus/{sku_id}", response_model=SKUOut)
def update_sku(
    sku_id: int,
    payload: SKUUpdateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> SKUOut:
    """Update menu item price, HPP, stock, or metadata (preserving previous_hpp on HPP changes)."""
    sku = (
        db.query(SKU)
        .filter(SKU.id == sku_id, SKU.user_id == current_user.id)
        .first()
    )
    if sku is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Menu / SKU tidak ditemukan.",
        )

    if payload.sku_code is not None:
        new_code = payload.sku_code.strip().upper()
        if new_code != sku.sku_code:
            dup = (
                db.query(SKU)
                .filter(SKU.user_id == current_user.id, SKU.sku_code == new_code)
                .first()
            )
            if dup is not None:
                raise HTTPException(
                    status_code=status.HTTP_409_CONFLICT,
                    detail=f"Kode SKU {new_code} sudah dipakai menu lain.",
                )
            sku.sku_code = new_code

    if payload.name is not None:
        sku.name = payload.name.strip()
    if payload.hpp is not None:
        if float(payload.hpp) != float(sku.hpp):
            sku.previous_hpp = float(sku.hpp)
        sku.hpp = float(payload.hpp)
    if payload.selling_price is not None:
        sku.selling_price = float(payload.selling_price)
    if payload.admin_fee_pct is not None:
        sku.admin_fee_pct = float(payload.admin_fee_pct)
    if payload.stock is not None:
        sku.stock = int(payload.stock)
    if payload.days_unsold is not None:
        sku.days_unsold = int(payload.days_unsold)
    if payload.supplier_name is not None:
        sku.supplier_name = payload.supplier_name.strip() or None

    sku.updated_at = datetime.now(timezone.utc)
    db.commit()
    db.refresh(sku)
    return evaluate_sku(
        sku=sku,
        min_margin_pct=current_user.min_margin_pct,
        deadstock_days=current_user.deadstock_days,
    )
