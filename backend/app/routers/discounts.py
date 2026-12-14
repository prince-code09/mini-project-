from typing import List
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from app.database import get_db
from app.models import BulkDiscountRule, User
from app.schemas import BulkDiscountRuleCreate, BulkDiscountRuleUpdate, BulkDiscountRuleOut
from app.auth import require_roles

router = APIRouter(prefix="/api/discounts", tags=["Bulk Discounts"])


@router.get("", response_model=List[BulkDiscountRuleOut])
def list_discount_rules(active_only: bool = False, db: Session = Depends(get_db)):
    q = db.query(BulkDiscountRule)
    if active_only:
        q = q.filter(BulkDiscountRule.is_active == True)
    rules = q.order_by(BulkDiscountRule.min_quantity_kg.asc()).all()
    return [
        BulkDiscountRuleOut(
            id=r.id,
            name=r.name,
            coupon_code=r.coupon_code or f"BULK{int(r.min_quantity_kg)}",
            min_quantity_kg=r.min_quantity_kg,
            discount_type=r.discount_type or "percent",
            discount_percent=r.discount_percent,
            product_id=r.product_id,
            product_name=r.product.name if r.product else "All Products",
            applicable_role=r.applicable_role,
            valid_until=r.valid_until,
            is_active=r.is_active,
            created_at=r.created_at,
        )
        for r in rules
    ]


@router.post("", response_model=BulkDiscountRuleOut, status_code=201)
def create_discount_rule(
    payload: BulkDiscountRuleCreate,
    db: Session = Depends(get_db),
    _: User = Depends(require_roles("admin")),
):
    data = payload.model_dump()
    if data.get("coupon_code"):
        data["coupon_code"] = data["coupon_code"].strip().upper()
    rule = BulkDiscountRule(**data)
    db.add(rule)
    db.commit()
    db.refresh(rule)
    return BulkDiscountRuleOut(
        id=rule.id,
        name=rule.name,
        coupon_code=rule.coupon_code,
        min_quantity_kg=rule.min_quantity_kg,
        discount_type=rule.discount_type,
        discount_percent=rule.discount_percent,
        product_id=rule.product_id,
        product_name=rule.product.name if rule.product else "All Products",
        applicable_role=rule.applicable_role,
        valid_until=rule.valid_until,
        is_active=rule.is_active,
        created_at=rule.created_at,
    )


@router.put("/{rule_id}", response_model=BulkDiscountRuleOut)
def update_discount_rule(
    rule_id: int,
    payload: BulkDiscountRuleUpdate,
    db: Session = Depends(get_db),
    _: User = Depends(require_roles("admin")),
):
    rule = db.query(BulkDiscountRule).filter(BulkDiscountRule.id == rule_id).first()
    if not rule:
        raise HTTPException(status_code=404, detail="Discount rule not found")
    for k, v in payload.model_dump(exclude_unset=True).items():
        if k == "coupon_code" and v:
            v = v.strip().upper()
        setattr(rule, k, v)
    db.commit()
    db.refresh(rule)
    return BulkDiscountRuleOut(
        id=rule.id,
        name=rule.name,
        coupon_code=rule.coupon_code,
        min_quantity_kg=rule.min_quantity_kg,
        discount_type=rule.discount_type,
        discount_percent=rule.discount_percent,
        product_id=rule.product_id,
        product_name=rule.product.name if rule.product else "All Products",
        applicable_role=rule.applicable_role,
        valid_until=rule.valid_until,
        is_active=rule.is_active,
        created_at=rule.created_at,
    )


@router.delete("/{rule_id}", status_code=204)
def delete_discount_rule(
    rule_id: int,
    db: Session = Depends(get_db),
    _: User = Depends(require_roles("admin")),
):
    rule = db.query(BulkDiscountRule).filter(BulkDiscountRule.id == rule_id).first()
    if not rule:
        raise HTTPException(status_code=404, detail="Discount rule not found")
    db.delete(rule)
    db.commit()
