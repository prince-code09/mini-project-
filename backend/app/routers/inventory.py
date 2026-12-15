from typing import List
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session, joinedload
from app.database import get_db
from app.models import Inventory, Product, Warehouse, StockTransfer, User
from app.schemas import StockAdjustRequest, StockTransferCreate, StockTransferOut
from app.auth import require_roles

router = APIRouter(prefix="/api/inventory", tags=["Inventory"])


@router.get("")
def list_inventory(
    warehouse_id: int | None = None,
    low_stock_only: bool = False,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles("admin", "warehouse_manager")),
):
    q = (
        db.query(Inventory)
        .options(joinedload(Inventory.product), joinedload(Inventory.warehouse))
        .join(Product)
        .join(Warehouse)
    )
    if current_user.role == "warehouse_manager":
        if not current_user.assigned_warehouse_id:
            return []
        q = q.filter(Inventory.warehouse_id == current_user.assigned_warehouse_id)
    elif warehouse_id:
        q = q.filter(Inventory.warehouse_id == warehouse_id)
    rows = q.order_by(Product.name.asc(), Warehouse.id.asc()).all()

    result = []
    for inv in rows:
        is_low = inv.available_stock > 0 and inv.available_stock <= inv.low_stock_threshold
        is_out = inv.available_stock <= 0
        if low_stock_only and not (is_low or is_out):
            continue
        result.append({
            "id": inv.id,
            "product_id": inv.product_id,
            "product_name": inv.product.name,
            "unit": inv.product.unit,
            "warehouse_id": inv.warehouse_id,
            "warehouse_name": inv.warehouse.name,
            "warehouse_code": inv.warehouse.code,
            "stock_received": round(inv.stock_received, 2),
            "stock_sold": round(inv.stock_sold, 2),
            "stock_reserved": round(inv.stock_reserved, 2),
            "available_stock": round(inv.available_stock, 2),
            "low_stock_threshold": inv.low_stock_threshold,
            "status": "Out of Stock" if is_out else ("Low Stock" if is_low else "In Stock"),
            "updated_at": inv.updated_at.isoformat(),
        })
    return result


@router.post("/adjust")
def adjust_stock(
    payload: StockAdjustRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles("admin", "warehouse_manager")),
):
    if current_user.role == "warehouse_manager" and payload.warehouse_id != current_user.assigned_warehouse_id:
        raise HTTPException(status_code=403, detail="You can only modify stock for your assigned warehouse")
    inv = (
        db.query(Inventory)
        .filter(Inventory.product_id == payload.product_id, Inventory.warehouse_id == payload.warehouse_id)
        .first()
    )
    if not inv:
        if payload.adjustment < 0:
            raise HTTPException(status_code=400, detail="Cannot deduct stock from an uninitialized inventory record")
        inv = Inventory(
            product_id=payload.product_id,
            warehouse_id=payload.warehouse_id,
            stock_received=payload.adjustment,
            available_stock=payload.adjustment,
            low_stock_threshold=payload.low_stock_threshold or 20.0,
        )
        db.add(inv)
    else:
        new_avail = round(inv.available_stock + payload.adjustment, 2)
        if new_avail < 0:
            raise HTTPException(status_code=400, detail="Available stock cannot become negative")
        inv.available_stock = new_avail
        if payload.adjustment > 0:
            inv.stock_received = round(inv.stock_received + payload.adjustment, 2)
        if payload.low_stock_threshold is not None:
            inv.low_stock_threshold = payload.low_stock_threshold

    db.commit()
    db.refresh(inv)
    return {"message": "Stock adjusted", "available_stock": inv.available_stock}


@router.get("/transfers", response_model=List[StockTransferOut])
def list_transfers(
    db: Session = Depends(get_db),
    _: User = Depends(require_roles("admin")),
):
    rows = db.query(StockTransfer).order_by(StockTransfer.created_at.desc()).all()
    return [
        StockTransferOut(
            id=t.id,
            product_id=t.product_id,
            product_name=t.product.name,
            from_warehouse_id=t.from_warehouse_id,
            from_warehouse_name=t.from_warehouse.name,
            to_warehouse_id=t.to_warehouse_id,
            to_warehouse_name=t.to_warehouse.name,
            quantity=t.quantity,
            notes=t.notes,
            created_at=t.created_at,
        )
        for t in rows
    ]


@router.post("/transfers", status_code=201)
def transfer_stock(
    payload: StockTransferCreate,
    db: Session = Depends(get_db),
    admin: User = Depends(require_roles("admin", "warehouse_manager")),
):
    if admin.role == "warehouse_manager" and payload.from_warehouse_id != admin.assigned_warehouse_id:
        raise HTTPException(status_code=403, detail="You can only transfer stock out of your assigned warehouse")
    if payload.from_warehouse_id == payload.to_warehouse_id:
        raise HTTPException(status_code=400, detail="Source and destination warehouses must be different")

    src = (
        db.query(Inventory)
        .filter(Inventory.product_id == payload.product_id, Inventory.warehouse_id == payload.from_warehouse_id)
        .with_for_update()
        .first()
    )
    if not src or src.available_stock < payload.quantity:
        raise HTTPException(status_code=400, detail="Insufficient available stock in source warehouse")

    dst = (
        db.query(Inventory)
        .filter(Inventory.product_id == payload.product_id, Inventory.warehouse_id == payload.to_warehouse_id)
        .with_for_update()
        .first()
    )
    if not dst:
        dst = Inventory(product_id=payload.product_id, warehouse_id=payload.to_warehouse_id, available_stock=0.0, stock_received=0.0)
        db.add(dst)

    src.available_stock = round(src.available_stock - payload.quantity, 2)
    dst.available_stock = round(dst.available_stock + payload.quantity, 2)
    dst.stock_received = round(dst.stock_received + payload.quantity, 2)

    transfer = StockTransfer(
        product_id=payload.product_id,
        from_warehouse_id=payload.from_warehouse_id,
        to_warehouse_id=payload.to_warehouse_id,
        quantity=payload.quantity,
        notes=payload.notes,
        transferred_by_id=admin.id,
    )
    db.add(transfer)
    db.commit()
    return {"message": "Stock transferred successfully"}
