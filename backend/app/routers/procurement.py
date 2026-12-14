from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from app.database import get_db
from app.models import ProcurementRecord, ProcurementItem, Farmer, Warehouse, Product, Inventory, User
from app.schemas import ProcurementCreate, ProcurementStatusUpdate
from app.auth import require_roles

router = APIRouter(prefix="/api/procurements", tags=["Farmer Procurement"])


@router.get("")
def list_procurements(
    payment_status: str | None = None,
    warehouse_id: int | None = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles("admin", "warehouse_manager")),
):
    q = db.query(ProcurementRecord)
    if current_user.role == "warehouse_manager":
        q = q.filter(ProcurementRecord.warehouse_id == current_user.assigned_warehouse_id)
    elif warehouse_id:
        q = q.filter(ProcurementRecord.warehouse_id == warehouse_id)
    if payment_status:
        q = q.filter(ProcurementRecord.payment_status == payment_status)
    records = q.order_by(ProcurementRecord.procurement_date.desc(), ProcurementRecord.id.desc()).all()

    result = []
    for rec in records:
        result.append({
            "id": rec.id,
            "farmer_id": rec.farmer_id,
            "farmer_name": rec.farmer.name if rec.farmer else "",
            "farmer_phone": rec.farmer.phone if rec.farmer else "",
            "farmer_village": rec.farmer.village if rec.farmer else "",
            "warehouse_id": rec.warehouse_id,
            "warehouse_name": rec.warehouse.name if rec.warehouse else "",
            "procurement_date": rec.procurement_date.isoformat(),
            "expected_delivery_date": rec.expected_delivery_date.isoformat() if rec.expected_delivery_date else None,
            "transport_mode": rec.transport_mode,
            "pickup_charge": rec.pickup_charge,
            "total_payable": rec.total_payable,
            "payment_status": rec.payment_status,
            "status": rec.status,
            "notes": rec.notes,
            "items": [
                {
                    "id": item.id,
                    "product_id": item.product_id,
                    "product_name": item.product.name if item.product else "",
                    "quantity_offered": item.quantity_offered,
                    "agreed_price": item.agreed_price,
                    "received_quantity": item.received_quantity,
                    "grade_a_qty": item.grade_a_qty,
                    "grade_a_rate": item.grade_a_rate,
                    "grade_b_qty": item.grade_b_qty,
                    "grade_b_rate": item.grade_b_rate,
                    "rejected_qty": item.rejected_qty,
                    "payable_amount": item.payable_amount,
                    "quality_notes": item.quality_notes,
                }
                for item in rec.items
            ],
        })
    return result


@router.post("", status_code=201)
def create_procurement(
    payload: ProcurementCreate,
    db: Session = Depends(get_db),
    admin: User = Depends(require_roles("admin", "warehouse_manager")),
):
    if admin.role == "warehouse_manager" and payload.warehouse_id != admin.assigned_warehouse_id:
        raise HTTPException(status_code=403, detail="You can only record procurement for your assigned warehouse")
    farmer = db.query(Farmer).filter(Farmer.id == payload.farmer_id).first()
    if not farmer:
        raise HTTPException(status_code=404, detail="Farmer not found")
    wh = db.query(Warehouse).filter(Warehouse.id == payload.warehouse_id).first()
    if not wh:
        raise HTTPException(status_code=404, detail="Warehouse not found")

    rec = ProcurementRecord(
        farmer_id=payload.farmer_id,
        warehouse_id=payload.warehouse_id,
        procurement_date=payload.procurement_date,
        expected_delivery_date=payload.expected_delivery_date,
        transport_mode=payload.transport_mode,
        pickup_charge=payload.pickup_charge,
        payment_status=payload.payment_status,
        status=payload.status,
        notes=payload.notes,
        created_by_id=admin.id,
    )
    db.add(rec)
    db.flush()

    total_payable = 0.0
    for item_in in payload.items:
        prod = db.query(Product).filter(Product.id == item_in.product_id).first()
        if not prod:
            raise HTTPException(status_code=404, detail=f"Product ID {item_in.product_id} not found")

        grade_a_rate = item_in.grade_a_rate or item_in.agreed_price
        grade_b_rate = item_in.grade_b_rate or round(item_in.agreed_price * 0.8, 2)
        accepted_qty = round(item_in.grade_a_qty + item_in.grade_b_qty, 2)
        received_qty = item_in.received_quantity or round(accepted_qty + item_in.rejected_qty, 2)

        payable = round((item_in.grade_a_qty * grade_a_rate) + (item_in.grade_b_qty * grade_b_rate), 2)
        total_payable += payable

        p_item = ProcurementItem(
            procurement_id=rec.id,
            product_id=prod.id,
            quantity_offered=item_in.quantity_offered,
            agreed_price=item_in.agreed_price,
            received_quantity=received_qty,
            grade_a_qty=item_in.grade_a_qty,
            grade_a_rate=grade_a_rate,
            grade_b_qty=item_in.grade_b_qty,
            grade_b_rate=grade_b_rate,
            rejected_qty=item_in.rejected_qty,
            payable_amount=payable,
            quality_notes=item_in.quality_notes,
        )
        db.add(p_item)

        if payload.status == "Received" and accepted_qty > 0:
            inv = (
                db.query(Inventory)
                .filter(Inventory.product_id == prod.id, Inventory.warehouse_id == wh.id)
                .first()
            )
            if not inv:
                inv = Inventory(
                    product_id=prod.id,
                    warehouse_id=wh.id,
                    stock_received=accepted_qty,
                    available_stock=accepted_qty,
                )
                db.add(inv)
            else:
                inv.stock_received = round(inv.stock_received + accepted_qty, 2)
                inv.available_stock = round(inv.available_stock + accepted_qty, 2)

    if payload.transport_mode == "Company Pickup":
        total_payable = max(0.0, round(total_payable - payload.pickup_charge, 2))

    rec.total_payable = round(total_payable, 2)
    db.commit()
    return {"message": "Procurement record saved", "id": rec.id, "total_payable": rec.total_payable}


@router.patch("/{procurement_id}")
def update_procurement_status(
    procurement_id: int,
    payload: ProcurementStatusUpdate,
    db: Session = Depends(get_db),
    _: User = Depends(require_roles("admin")),
):
    rec = db.query(ProcurementRecord).filter(ProcurementRecord.id == procurement_id).first()
    if not rec:
        raise HTTPException(status_code=404, detail="Procurement record not found")
    if payload.payment_status:
        rec.payment_status = payload.payment_status
    if payload.status:
        rec.status = payload.status
    if payload.notes is not None:
        rec.notes = payload.notes
    db.commit()
    return {"message": "Procurement updated"}
