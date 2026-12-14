from typing import List, Optional
from sqlalchemy.orm import Session
from app.models import Inventory, Warehouse


def select_best_warehouse_for_order(
    db: Session,
    items: List[dict],
    preferred_city: Optional[str] = "Lucknow",
) -> Optional[Warehouse]:
    """
    Select the nearest active warehouse that can fulfill all requested items.
    Prioritizes warehouses matching the customer's city, then falls back to any
    active warehouse with sufficient available_stock.
    """
    warehouses = db.query(Warehouse).filter(Warehouse.is_active == True).all()
    if not warehouses:
        return None

    def city_priority(w: Warehouse):
        match = 0 if (preferred_city and w.city.lower() == preferred_city.lower()) else 1
        return (match, w.id)

    sorted_warehouses = sorted(warehouses, key=city_priority)

    for wh in sorted_warehouses:
        can_fulfill = True
        for item in items:
            inv = (
                db.query(Inventory)
                .filter(Inventory.warehouse_id == wh.id, Inventory.product_id == item["product_id"])
                .first()
            )
            if not inv or inv.available_stock < float(item["quantity_kg"]):
                can_fulfill = False
                break
        if can_fulfill:
            return wh

    return None


def reserve_stock_for_order(db: Session, warehouse_id: int, items: List[dict]) -> None:
    """
    Reserve stock atomically inside the active transaction when an order is confirmed.
    Prevents overselling by locking/checking available_stock.
    """
    for item in items:
        inv = (
            db.query(Inventory)
            .filter(Inventory.warehouse_id == warehouse_id, Inventory.product_id == item["product_id"])
            .with_for_update()
            .first()
        )
        qty = float(item["quantity_kg"])
        if not inv or inv.available_stock < qty:
            raise ValueError(f"Insufficient stock for product ID {item['product_id']} in warehouse {warehouse_id}")
        inv.available_stock = round(inv.available_stock - qty, 2)
        inv.stock_reserved = round(inv.stock_reserved + qty, 2)


def release_reserved_stock(db: Session, warehouse_id: Optional[int], items: List[dict]) -> None:
    """
    Release reserved stock back to available_stock when payment fails or an order is cancelled.
    """
    if not warehouse_id:
        return
    for item in items:
        inv = (
            db.query(Inventory)
            .filter(Inventory.warehouse_id == warehouse_id, Inventory.product_id == item["product_id"])
            .with_for_update()
            .first()
        )
        if not inv:
            continue
        qty = float(item["quantity_kg"])
        release_qty = min(qty, inv.stock_reserved)
        inv.stock_reserved = round(inv.stock_reserved - release_qty, 2)
        inv.available_stock = round(inv.available_stock + release_qty, 2)


def finalize_sold_stock(db: Session, warehouse_id: Optional[int], items: List[dict]) -> None:
    """
    Move stock from reserved to sold once an order is delivered.
    """
    if not warehouse_id:
        return
    for item in items:
        inv = (
            db.query(Inventory)
            .filter(Inventory.warehouse_id == warehouse_id, Inventory.product_id == item["product_id"])
            .with_for_update()
            .first()
        )
        if not inv:
            continue
        qty = float(item["quantity_kg"])
        move_qty = min(qty, inv.stock_reserved)
        inv.stock_reserved = round(inv.stock_reserved - move_qty, 2)
        inv.stock_sold = round(inv.stock_sold + qty, 2)
