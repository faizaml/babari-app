"""Crisis Simulator & Market Index endpoints."""

from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.orm import Session

from auth import decode_access_token, get_current_user
from database import get_db
from models import User
from schemas import (
    AdminHikeRequest,
    CrisisSimulationResponse,
    HPPSpikeRequest,
    MarketIndexResponse,
)
from services.price_watcher import (
    apply_admin_hike,
    apply_hpp_spike,
    get_market_index,
    reset_demo_skus,
)

router = APIRouter(prefix="/api", tags=["Crisis Simulator & Price Watcher"])
_optional_bearer = HTTPBearer(auto_error=False)


def _get_optional_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(_optional_bearer),
    db: Session = Depends(get_db),
) -> User | None:
    if credentials is None or credentials.scheme.lower() != "bearer":
        return None
    payload = decode_access_token(credentials.credentials)
    subject = payload.get("sub")
    if subject is None:
        return None
    try:
        user_id = int(subject)
    except (TypeError, ValueError):
        return None
    return db.query(User).filter(User.id == user_id).first()


@router.post("/simulate/hpp-spike", response_model=CrisisSimulationResponse)
def simulate_hpp_spike(
    payload: HPPSpikeRequest | None = None,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> CrisisSimulationResponse:
    """Trigger an HPP spike crisis on active user SKUs, preserving previous_hpp."""
    req = payload or HPPSpikeRequest()
    result = apply_hpp_spike(
        db=db,
        user=current_user,
        spike_pct=req.spike_pct,
        sku_codes=req.sku_codes,
    )
    if result.updated_count == 0:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Tidak ada SKU yang cocok untuk disimulasikan.",
        )
    return result


@router.post("/simulate/admin-hike", response_model=CrisisSimulationResponse)
def simulate_admin_hike(
    payload: AdminHikeRequest | None = None,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> CrisisSimulationResponse:
    """Trigger a platform admin fee hike crisis on active user SKUs."""
    req = payload or AdminHikeRequest()
    result = apply_admin_hike(
        db=db,
        user=current_user,
        admin_fee_pct=req.admin_fee_pct,
        sku_codes=req.sku_codes,
    )
    if result.updated_count == 0:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Tidak ada SKU yang cocok untuk disimulasikan.",
        )
    return result


@router.get("/market-index", response_model=MarketIndexResponse)
def read_market_index(
    current_user: User | None = Depends(_get_optional_user),
    db: Session = Depends(get_db),
) -> MarketIndexResponse:
    """Return Layer 2 external commodity price trends & Layer 1 supplier spread alerts."""
    return get_market_index(db=db, user=current_user)


@router.post("/simulate/reset-demo", response_model=CrisisSimulationResponse)
def simulate_reset_demo(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> CrisisSimulationResponse:
    """Restore the 15 demo SKUs back to initial baseline HPP, selling price, fee, and stock."""
    return reset_demo_skus(db=db, user=current_user)
