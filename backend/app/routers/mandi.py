from typing import Optional
from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session
from app.database import get_db
from app.models import User
from app.auth import require_roles
from app.services.mandi_service import (
    get_mandi_config_status,
    get_live_or_sample_prices,
    get_live_commodities,
    get_live_mandis,
    get_live_price_history,
)

router = APIRouter(prefix="/api/mandi", tags=["Mandi Price Intelligence"])


@router.get("/config")
def mandi_config(_: User = Depends(require_roles("admin"))):
    return get_mandi_config_status()


@router.get("/rates")
async def get_mandi_rates(
    commodity: Optional[str] = None,
    state: Optional[str] = None,
    district: Optional[str] = None,
    mandi: Optional[str] = None,
    limit: int = Query(default=25, ge=1, le=100),
    use_sample_fallback: bool = False,
    db: Session = Depends(get_db),
    _: User = Depends(require_roles("admin")),
):
    return await get_live_or_sample_prices(
        db,
        commodity=commodity,
        state=state,
        district=district,
        mandi=mandi,
        limit=limit,
        use_sample_fallback=use_sample_fallback,
    )


@router.get("/commodities")
async def list_mandi_commodities(_: User = Depends(require_roles("admin"))):
    return await get_live_commodities()


@router.get("/mandis")
async def list_mandis(
    state: Optional[str] = None,
    district: Optional[str] = None,
    _: User = Depends(require_roles("admin")),
):
    return await get_live_mandis(state=state, district=district)


@router.get("/trends")
async def get_mandi_trends(
    commodity: str = "Tomato",
    state: Optional[str] = None,
    district: Optional[str] = None,
    days: int = Query(default=30, ge=1, le=30),
    db: Session = Depends(get_db),
    _: User = Depends(require_roles("admin")),
):
    return await get_live_price_history(db, commodity=commodity, state=state, district=district, days=days)
