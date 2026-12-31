"""Dual-Layer Price Watcher & Crisis Simulator service."""

from __future__ import annotations

from datetime import datetime, timezone

from sqlalchemy.orm import Session

from models import SKU, User
from schemas import (
    CommodityIndexItem,
    CommodityTrendPoint,
    CrisisSimulationResponse,
    InternalVsMarketAlert,
    MarketIndexResponse,
    SimulatedSKUDelta,
)
from seed import DEMO_EMAIL, DEMO_SKUS
from services.margin_engine import build_dashboard_summary, evaluate_sku

OVERALL_COFFEE_INDEX_CHANGE_PCT = 3.2
OVERALL_RETAIL_INDEX_CHANGE_PCT = 2.4

_RETAIL_KEYWORDS = (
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


def _is_retail_user(user: User | None) -> bool:
    if user is None:
        return False
    lower = (getattr(user, "business_type", None) or "").lower()
    return any(kw in lower for kw in _RETAIL_KEYWORDS)


_RETAIL_COMMODITIES: list[dict] = [
    {
        "commodity_code": "IDX-MNY",
        "name": "Minyak Goreng Kemasan 2L (Grosir)",
        "category": "Sembako & Kebutuhan Pokok",
        "benchmark_price_idr": 34800.0,
        "unit": "2L",
        "weekly_change_pct": 2.8,
        "monthly_change_pct": 4.1,
        "early_warning_level": "WASPADA_RINGAN",
        "note": "Kenaikan pasokan distribusi grosir moderat (+2.8%). Kenaikan distributor > +7% patut dinegosiasikan.",
        "trend": [
            ("Sen", 100.0),
            ("Sel", 100.5),
            ("Rab", 101.0),
            ("Kam", 101.4),
            ("Jum", 102.0),
            ("Sab", 102.4),
            ("Min", 102.8),
        ],
    },
    {
        "commodity_code": "IDX-BRS",
        "name": "Beras Medium / Premium 5kg",
        "category": "Sembako & Kebutuhan Pokok",
        "benchmark_price_idr": 72500.0,
        "unit": "5kg",
        "weekly_change_pct": 2.4,
        "monthly_change_pct": 3.6,
        "early_warning_level": "NORMAL",
        "note": "Harga beras grosir nasional naik tipis +2.4% minggu ini.",
        "trend": [
            ("Sen", 100.0),
            ("Sel", 100.4),
            ("Rab", 100.8),
            ("Kam", 101.2),
            ("Jum", 101.6),
            ("Sab", 102.0),
            ("Min", 102.4),
        ],
    },
    {
        "commodity_code": "IDX-GLP",
        "name": "Gula Pasir Kemasan 1kg",
        "category": "Sembako & Kebutuhan Pokok",
        "benchmark_price_idr": 17200.0,
        "unit": "kg",
        "weekly_change_pct": 1.6,
        "monthly_change_pct": 2.3,
        "early_warning_level": "STABIL",
        "note": "Pasokan gula retail stabil dengan fluktuasi ringan.",
        "trend": [
            ("Sen", 100.0),
            ("Sel", 100.2),
            ("Rab", 100.5),
            ("Kam", 100.8),
            ("Jum", 101.1),
            ("Sab", 101.4),
            ("Min", 101.6),
        ],
    },
    {
        "commodity_code": "IDX-TLR",
        "name": "Telur Ayam Ras & Rokok/FMCG Grosir",
        "category": "FMCG & Harian",
        "benchmark_price_idr": 28400.0,
        "unit": "kg",
        "weekly_change_pct": 3.1,
        "monthly_change_pct": 4.9,
        "early_warning_level": "WASPADA_RINGAN",
        "note": "Harga grosir harian dan produk FMCG bergerak naik +3.1%.",
        "trend": [
            ("Sen", 100.0),
            ("Sel", 100.6),
            ("Rab", 101.1),
            ("Kam", 101.7),
            ("Jum", 102.2),
            ("Sab", 102.7),
            ("Min", 103.1),
        ],
    },
]

_MARKET_COMMODITIES: list[dict] = [
    {
        "commodity_code": "IDX-ARB",
        "name": "Biji Kopi Arabika Specialty (Gayo/Priangan)",
        "category": "Kopi Hijau & Roast",
        "benchmark_price_idr": 143500.0,
        "unit": "kg",
        "weekly_change_pct": 3.2,
        "monthly_change_pct": 4.8,
        "early_warning_level": "WASPADA_RINGAN",
        "note": "Kenaikan musiman panen moderat (+3.2%). Kenaikan supplier di atas +8% terindikasi di atas kewajaran pasar.",
        "trend": [
            ("Sen", 100.0),
            ("Sel", 100.6),
            ("Rab", 101.2),
            ("Kam", 101.8),
            ("Jum", 102.4),
            ("Sab", 102.9),
            ("Min", 103.2),
        ],
    },
    {
        "commodity_code": "IDX-RBT",
        "name": "Biji Kopi Robusta Lampung Fine",
        "category": "Kopi Hijau & Roast",
        "benchmark_price_idr": 88500.0,
        "unit": "kg",
        "weekly_change_pct": 2.6,
        "monthly_change_pct": 3.9,
        "early_warning_level": "NORMAL",
        "note": "Pasokan Sumatra Selatan stabil; kenaikan wajar berkisar 2%–4%.",
        "trend": [
            ("Sen", 100.0),
            ("Sel", 100.4),
            ("Rab", 100.9),
            ("Kam", 101.3),
            ("Jum", 101.9),
            ("Sab", 102.2),
            ("Min", 102.6),
        ],
    },
    {
        "commodity_code": "IDX-DRY",
        "name": "Susu UHT & Dairy Barista Grade",
        "category": "Dairy & Plant-Based",
        "benchmark_price_idr": 16200.0,
        "unit": "liter",
        "weekly_change_pct": 1.4,
        "monthly_change_pct": 2.1,
        "early_warning_level": "STABIL",
        "note": "Harga rantai dingin stabil; alternatif oat milk mengalami tekanan kurs impor.",
        "trend": [
            ("Sen", 100.0),
            ("Sel", 100.2),
            ("Rab", 100.4),
            ("Kam", 100.7),
            ("Jum", 101.0),
            ("Sab", 101.2),
            ("Min", 101.4),
        ],
    },
    {
        "commodity_code": "IDX-OAT",
        "name": "Oat Milk Barista Impor",
        "category": "Dairy & Plant-Based",
        "benchmark_price_idr": 35500.0,
        "unit": "liter",
        "weekly_change_pct": 4.1,
        "monthly_change_pct": 6.5,
        "early_warning_level": "WASPADA",
        "note": "Fluktuasi logistik impor mendorong kenaikan indeks +4.1% minggu ini.",
        "trend": [
            ("Sen", 100.0),
            ("Sel", 100.8),
            ("Rab", 101.5),
            ("Kam", 102.2),
            ("Jum", 103.1),
            ("Sab", 103.7),
            ("Min", 104.1),
        ],
    },
    {
        "commodity_code": "IDX-SYR",
        "name": "Sirup Gula & Perisa Kafe",
        "category": "Pemanis & Sirup",
        "benchmark_price_idr": 34500.0,
        "unit": "500ml",
        "weekly_change_pct": 0.8,
        "monthly_change_pct": 1.2,
        "early_warning_level": "STABIL",
        "note": "Komoditas pemanis cenderung datar; fokus pada perputaran stok agar tidak dead-stock.",
        "trend": [
            ("Sen", 100.0),
            ("Sel", 100.1),
            ("Rab", 100.2),
            ("Kam", 100.4),
            ("Jum", 100.5),
            ("Sab", 100.7),
            ("Min", 100.8),
        ],
    },
]


def _match_commodity_benchmark(sku_name: str) -> float:
    lower = sku_name.lower()
    if "arabika" in lower or "espresso" in lower:
        return 3.2
    if "robusta" in lower:
        return 2.6
    if "oat" in lower:
        return 4.1
    if "susu" in lower or "dairy" in lower:
        return 1.4
    if "sirup" in lower or "gula" in lower:
        return 0.8
    return OVERALL_COFFEE_INDEX_CHANGE_PCT


def apply_hpp_spike(
    db: Session,
    user: User,
    spike_pct: float = 15.0,
    sku_codes: list[str] | None = None,
) -> CrisisSimulationResponse:
    """Apply an HPP spike crisis scenario, preserving previous_hpp before updating."""
    query = db.query(SKU).filter(SKU.user_id == user.id)
    if sku_codes:
        normalized = [code.strip().upper() for code in sku_codes if code.strip()]
        if normalized:
            query = query.filter(SKU.sku_code.in_(normalized))

    target_skus = query.order_by(SKU.id.asc()).all()
    deltas: list[SimulatedSKUDelta] = []
    now = datetime.now(timezone.utc)

    for sku in target_skus:
        old_hpp = float(sku.hpp)
        new_hpp = round(old_hpp * (1.0 + spike_pct / 100.0), 2)
        sku.previous_hpp = old_hpp
        sku.hpp = new_hpp
        sku.updated_at = now

    db.commit()

    for sku in target_skus:
        db.refresh(sku)
        evaluated = evaluate_sku(
            sku=sku,
            min_margin_pct=user.min_margin_pct,
            deadstock_days=user.deadstock_days,
        )
        prev = float(sku.previous_hpp) if sku.previous_hpp is not None else float(sku.hpp)
        delta_idr = round(float(sku.hpp) - prev, 2)
        delta_pct = round(((float(sku.hpp) - prev) / prev) * 100.0, 2) if prev > 0 else 0.0
        deltas.append(
            SimulatedSKUDelta(
                sku_code=sku.sku_code,
                name=sku.name,
                previous_hpp=prev,
                new_hpp=float(sku.hpp),
                delta_idr=delta_idr,
                delta_pct=delta_pct,
                admin_fee_pct=float(sku.admin_fee_pct),
                margin_pct=evaluated.margin_pct,
                status=evaluated.status,
            )
        )

    summary = build_dashboard_summary(db=db, user=user)
    return CrisisSimulationResponse(
        scenario=f"HPP_SPIKE_{spike_pct:g}%",
        updated_count=len(deltas),
        updated_skus=deltas,
        summary=summary,
    )


def apply_admin_hike(
    db: Session,
    user: User,
    admin_fee_pct: float = 8.0,
    sku_codes: list[str] | None = None,
) -> CrisisSimulationResponse:
    """Apply a platform/marketplace admin fee hike crisis scenario on user SKUs."""
    query = db.query(SKU).filter(SKU.user_id == user.id)
    if sku_codes:
        normalized = [code.strip().upper() for code in sku_codes if code.strip()]
        if normalized:
            query = query.filter(SKU.sku_code.in_(normalized))

    target_skus = query.order_by(SKU.id.asc()).all()
    deltas: list[SimulatedSKUDelta] = []
    now = datetime.now(timezone.utc)

    for sku in target_skus:
        if sku.previous_hpp is None:
            sku.previous_hpp = float(sku.hpp)
        sku.admin_fee_pct = float(admin_fee_pct)
        sku.updated_at = now

    db.commit()

    for sku in target_skus:
        db.refresh(sku)
        evaluated = evaluate_sku(
            sku=sku,
            min_margin_pct=user.min_margin_pct,
            deadstock_days=user.deadstock_days,
        )
        prev = float(sku.previous_hpp) if sku.previous_hpp is not None else float(sku.hpp)
        deltas.append(
            SimulatedSKUDelta(
                sku_code=sku.sku_code,
                name=sku.name,
                previous_hpp=prev,
                new_hpp=float(sku.hpp),
                delta_idr=round(float(sku.hpp) - prev, 2),
                delta_pct=round(((float(sku.hpp) - prev) / prev) * 100.0, 2) if prev > 0 else 0.0,
                admin_fee_pct=float(sku.admin_fee_pct),
                margin_pct=evaluated.margin_pct,
                status=evaluated.status,
            )
        )

    summary = build_dashboard_summary(db=db, user=user)
    return CrisisSimulationResponse(
        scenario=f"ADMIN_HIKE_{admin_fee_pct:g}%",
        updated_count=len(deltas),
        updated_skus=deltas,
        summary=summary,
    )


def get_market_index(db: Session, user: User | None = None) -> MarketIndexResponse:
    """
    Return Layer 2 external commodity trends (adaptive for Retail/Kelontong vs F&B)
    plus Layer 1 vs Layer 2 early-warning comparisons for supplier HPP hikes.
    """
    is_retail = _is_retail_user(user)
    source_list = _RETAIL_COMMODITIES if is_retail else _MARKET_COMMODITIES
    overall_pct = OVERALL_RETAIL_INDEX_CHANGE_PCT if is_retail else OVERALL_COFFEE_INDEX_CHANGE_PCT

    commodities = [
        CommodityIndexItem(
            commodity_code=item["commodity_code"],
            name=item["name"],
            category=item["category"],
            benchmark_price_idr=item["benchmark_price_idr"],
            unit=item["unit"],
            weekly_change_pct=item["weekly_change_pct"],
            monthly_change_pct=item["monthly_change_pct"],
            early_warning_level=item["early_warning_level"],
            note=item["note"],
            trend_series=[
                CommodityTrendPoint(day=day, index_value=val)
                for day, val in item["trend"]
            ],
        )
        for item in source_list
    ]

    alerts: list[InternalVsMarketAlert] = []
    if user is not None:
        skus = (
            db.query(SKU)
            .filter(SKU.user_id == user.id)
            .order_by(SKU.id.asc())
            .all()
        )
        for sku in skus:
            if sku.previous_hpp and sku.previous_hpp > 0 and sku.hpp > sku.previous_hpp:
                internal_hike_pct = round(
                    ((sku.hpp - sku.previous_hpp) / sku.previous_hpp) * 100.0, 2
                )
                market_pct = _match_commodity_benchmark(sku.name)
                spread_pct = round(internal_hike_pct - market_pct, 2)
                if spread_pct > 2.0:
                    verdict = "MELEBIHI_INDEKS_PASAR"
                    recommendation = (
                        f"Kenaikan supplier (+{internal_hike_pct:.1f}%) jauh melampaui tren pasar "
                        f"(+{market_pct:.1f}%). Ajukan RFQ negosiasi ulang ke {sku.supplier_name or 'supplier'}."
                    )
                else:
                    verdict = "WAJAR_SESUAI_PASAR"
                    recommendation = (
                        f"Kenaikan HPP (+{internal_hike_pct:.1f}%) sejalan dengan tren komoditas (+{market_pct:.1f}%)."
                    )
                alerts.append(
                    InternalVsMarketAlert(
                        sku_code=sku.sku_code,
                        name=sku.name,
                        supplier_name=sku.supplier_name,
                        previous_hpp=float(sku.previous_hpp),
                        current_hpp=float(sku.hpp),
                        internal_hike_pct=internal_hike_pct,
                        market_benchmark_pct=market_pct,
                        spread_pct=spread_pct,
                        verdict=verdict,
                        recommendation=recommendation,
                    )
                )

    return MarketIndexResponse(
        overall_coffee_index_change_pct=overall_pct,
        updated_at=datetime.now(timezone.utc),
        commodities=commodities,
        internal_vs_market_alerts=alerts,
    )


def reset_demo_skus(db: Session, user: User) -> CrisisSimulationResponse:
    """Restore the 15 demo SKUs (and demo guardrails) back to baseline seed values."""
    now = datetime.now(timezone.utc)
    if user.email.strip().lower() == DEMO_EMAIL:
        user.min_margin_pct = 15.0
        user.deadstock_days = 20

    restored_rows: list[SKU] = []
    for item in DEMO_SKUS:
        existing = (
            db.query(SKU)
            .filter(SKU.user_id == user.id, SKU.sku_code == item["sku_code"])
            .first()
        )
        if existing is not None:
            for field, val in item.items():
                setattr(existing, field, val)
            existing.updated_at = now
            restored_rows.append(existing)
        else:
            new_sku = SKU(user_id=user.id, updated_at=now, **item)
            db.add(new_sku)
            restored_rows.append(new_sku)

    db.commit()

    deltas: list[SimulatedSKUDelta] = []
    for sku in restored_rows:
        db.refresh(sku)
        evaluated = evaluate_sku(
            sku=sku,
            min_margin_pct=user.min_margin_pct,
            deadstock_days=user.deadstock_days,
        )
        prev = float(sku.previous_hpp) if sku.previous_hpp is not None else float(sku.hpp)
        deltas.append(
            SimulatedSKUDelta(
                sku_code=sku.sku_code,
                name=sku.name,
                previous_hpp=prev,
                new_hpp=float(sku.hpp),
                delta_idr=round(float(sku.hpp) - prev, 2),
                delta_pct=round(((float(sku.hpp) - prev) / prev) * 100.0, 2) if prev > 0 else 0.0,
                admin_fee_pct=float(sku.admin_fee_pct),
                margin_pct=evaluated.margin_pct,
                status=evaluated.status,
            )
        )

    summary = build_dashboard_summary(db=db, user=user)
    return CrisisSimulationResponse(
        scenario="RESET_DEMO",
        updated_count=len(deltas),
        updated_skus=deltas,
        summary=summary,
    )
