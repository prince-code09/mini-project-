from typing import List
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from app.database import get_db
from app.models import Product, PlatformSetting, User
from app.schemas import PricingUpdateItem, PlatformSettingUpdate
from app.auth import require_roles

router = APIRouter(prefix="/api/pricing", tags=["Pricing & Settings"])


@router.get("/settings")
def get_platform_settings(db: Session = Depends(get_db)):
    rows = db.query(PlatformSetting).all()
    return {r.key: {"value": r.value, "description": r.description} for r in rows}


@router.put("/settings")
def update_platform_setting(
    payload: PlatformSettingUpdate,
    db: Session = Depends(get_db),
    _: User = Depends(require_roles("admin")),
):
    row = db.query(PlatformSetting).filter(PlatformSetting.key == payload.key).first()
    if not row:
        row = PlatformSetting(key=payload.key, value=payload.value, description=payload.description)
        db.add(row)
    else:
        row.value = payload.value
        if payload.description is not None:
            row.description = payload.description
    db.commit()
    return {"key": row.key, "value": row.value}


@router.put("/products")
def bulk_update_product_pricing(
    items: List[PricingUpdateItem],
    db: Session = Depends(get_db),
    _: User = Depends(require_roles("admin")),
):
    updated = 0
    for item in items:
        prod = db.query(Product).filter(Product.id == item.product_id).first()
        if not prod:
            raise HTTPException(status_code=404, detail=f"Product ID {item.product_id} not found")
        if item.selling_price is not None:
            prod.selling_price = item.selling_price
        if item.farmer_purchase_price is not None:
            prod.farmer_purchase_price = item.farmer_purchase_price
        if item.grade_a_price is not None:
            prod.grade_a_price = item.grade_a_price
        if item.grade_b_price is not None:
            prod.grade_b_price = item.grade_b_price
        if item.is_available is not None:
            prod.is_available = item.is_available
        updated += 1
    db.commit()
    return {"message": f"Updated pricing for {updated} products"}
