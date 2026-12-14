from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy import func
from sqlalchemy.orm import Session, joinedload
from app.database import get_db
from app.models import CartItem, Product, Inventory, Warehouse, User
from app.auth import get_current_user

router = APIRouter(prefix="/api/cart", tags=["Customer Cart"])


class CartItemPayload(BaseModel):
    product_id: int
    quantity_kg: float = Field(..., gt=0)


class CartQuantityUpdate(BaseModel):
    quantity_kg: float = Field(..., ge=0)


def _serialize_cart(db: Session, user_id: int) -> list[dict]:
    rows = (
        db.query(CartItem)
        .options(joinedload(CartItem.product))
        .filter(CartItem.user_id == user_id)
        .order_by(CartItem.id.asc())
        .all()
    )
    if not rows:
        return []

    prod_ids = [r.product_id for r in rows if r.product]
    stock_rows = (
        db.query(Inventory.product_id, func.coalesce(func.sum(Inventory.available_stock), 0.0))
        .join(Warehouse, Warehouse.id == Inventory.warehouse_id)
        .filter(Inventory.product_id.in_(prod_ids), Warehouse.is_active == True)
        .group_by(Inventory.product_id)
        .all()
    )
    stock_map = {pid: float(total) for pid, total in stock_rows}

    items = []
    for row in rows:
        p = row.product
        if not p:
            continue
        items.append({
            "product_id": p.id,
            "name": p.name,
            "unit": p.unit or "kg",
            "selling_price": p.selling_price,
            "image_url": p.image_url,
            "total_available_stock": round(stock_map.get(p.id, 0.0), 2),
            "quantity_kg": round(row.quantity_kg, 2),
        })
    return items


@router.get("")
def get_my_cart(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return _serialize_cart(db, current_user.id)


@router.post("/items")
def add_to_cart(
    payload: CartItemPayload,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    existing = (
        db.query(CartItem)
        .filter(CartItem.user_id == current_user.id, CartItem.product_id == payload.product_id)
        .first()
    )
    if existing:
        existing.quantity_kg = round(existing.quantity_kg + payload.quantity_kg, 2)
    else:
        prod_exists = db.query(Product.id).filter(Product.id == payload.product_id).first()
        if not prod_exists:
            raise HTTPException(status_code=404, detail="Product not found")
        db.add(CartItem(user_id=current_user.id, product_id=payload.product_id, quantity_kg=round(payload.quantity_kg, 2)))
    db.commit()
    return _serialize_cart(db, current_user.id)


@router.put("/items/{product_id}")
def update_cart_item(
    product_id: int,
    payload: CartQuantityUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    existing = (
        db.query(CartItem)
        .filter(CartItem.user_id == current_user.id, CartItem.product_id == product_id)
        .first()
    )
    if not existing:
        if payload.quantity_kg <= 0:
            return _serialize_cart(db, current_user.id)
        db.add(CartItem(user_id=current_user.id, product_id=product_id, quantity_kg=round(payload.quantity_kg, 2)))
    else:
        if payload.quantity_kg <= 0:
            db.delete(existing)
        else:
            existing.quantity_kg = round(payload.quantity_kg, 2)
    db.commit()
    return _serialize_cart(db, current_user.id)


@router.delete("/items/{product_id}")
def remove_cart_item(
    product_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    existing = (
        db.query(CartItem)
        .filter(CartItem.user_id == current_user.id, CartItem.product_id == product_id)
        .first()
    )
    if existing:
        db.delete(existing)
        db.commit()
    return _serialize_cart(db, current_user.id)


@router.delete("")
def clear_my_cart(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    db.query(CartItem).filter(CartItem.user_id == current_user.id).delete()
    db.commit()
    return []
