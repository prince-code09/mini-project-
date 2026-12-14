from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session, joinedload
from app.database import get_db
from app.models import CartItem, Product, Inventory, User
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
        .options(joinedload(CartItem.product).joinedload(Product.inventory_items).joinedload(Inventory.warehouse))
        .filter(CartItem.user_id == user_id)
        .order_by(CartItem.id.asc())
        .all()
    )
    items = []
    for row in rows:
        p = row.product
        if not p:
            continue
        total_avail = sum(
            inv.available_stock for inv in p.inventory_items if inv.warehouse and inv.warehouse.is_active
        )
        items.append({
            "product_id": p.id,
            "name": p.name,
            "unit": p.unit or "kg",
            "selling_price": p.selling_price,
            "image_url": p.image_url,
            "total_available_stock": round(total_avail, 2),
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
    prod = db.query(Product).filter(Product.id == payload.product_id).first()
    if not prod:
        raise HTTPException(status_code=404, detail="Product not found")

    existing = (
        db.query(CartItem)
        .filter(CartItem.user_id == current_user.id, CartItem.product_id == payload.product_id)
        .first()
    )
    if existing:
        existing.quantity_kg = round(existing.quantity_kg + payload.quantity_kg, 2)
    else:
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
