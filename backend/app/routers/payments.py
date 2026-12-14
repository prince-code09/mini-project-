from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy.orm import Session, joinedload
from app.database import get_db
from app.models import Order, Payment, User
from app.schemas import PaymentSimulateRequest
from app.auth import get_current_user, require_roles
from app.services.payment_service import process_demo_payment
from app.services.inventory_service import reserve_stock_for_order

router = APIRouter(prefix="/api/payments", tags=["Payments"])


class PaymentVerifyRequest(BaseModel):
    action: str  # approve | reject
    reason: str | None = None


@router.post("/simulate")
@router.post("/submit")
def submit_payment(
    payload: PaymentSimulateRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    order = db.query(Order).filter(Order.id == payload.order_id).first()
    if not order:
        raise HTTPException(status_code=404, detail="Order not found")
    if current_user.role != "admin" and order.user_id != current_user.id:
        raise HTTPException(status_code=403, detail="Not authorized to pay for this order")

    # Customers submitting payment ("I Have Paid" / card / net banking) enter Pending verification.
    # Only Admin verification approves and confirms the order.
    effective_outcome = "pending" if current_user.role != "admin" else payload.outcome

    try:
        payment = process_demo_payment(
            db,
            order,
            outcome=effective_outcome,
            payment_method=payload.payment_method,
            failure_reason=payload.failure_reason,
        )
        db.commit()
        db.refresh(payment)
        db.refresh(order)
    except ValueError as e:
        db.rollback()
        raise HTTPException(status_code=400, detail=str(e))

    return {
        "payment": {
            "id": payment.id,
            "order_id": payment.order_id,
            "amount": payment.amount,
            "currency": payment.currency,
            "payment_method": payment.payment_method,
            "provider": payment.provider,
            "transaction_ref": payment.transaction_ref,
            "status": payment.status,
            "failure_reason": payment.failure_reason,
            "created_at": payment.created_at.isoformat(),
        },
        "order_status": order.status,
        "order_payment_status": order.payment_status,
        "message": "Payment Verification Pending. Admin will verify and confirm your order.",
    }


@router.post("/{payment_id}/verify")
def verify_payment_by_admin(
    payment_id: int,
    payload: PaymentVerifyRequest,
    db: Session = Depends(get_db),
    _: User = Depends(require_roles("admin")),
):
    payment = db.query(Payment).filter(Payment.id == payment_id).first()
    if not payment:
        raise HTTPException(status_code=404, detail="Payment record not found")

    order = db.query(Order).filter(Order.id == payment.order_id).first()
    if not order:
        raise HTTPException(status_code=404, detail="Order not found")

    if payload.action == "approve":
        if payment.status == "Succeeded":
            raise HTTPException(status_code=400, detail="Payment is already verified")
        items_payload = [{"product_id": i.product_id, "quantity_kg": i.quantity_kg} for i in order.items]
        try:
            reserve_stock_for_order(db, order.warehouse_id, items_payload)
        except ValueError as e:
            raise HTTPException(status_code=400, detail=str(e))
        payment.status = "Succeeded"
        payment.failure_reason = None
        order.payment_status = "Succeeded"
        order.status = "Confirmed"
    elif payload.action == "reject":
        payment.status = "Failed"
        payment.failure_reason = payload.reason or "Payment verification rejected by Admin"
        order.payment_status = "Failed"
    else:
        raise HTTPException(status_code=400, detail="Invalid verification action")

    db.commit()
    db.refresh(payment)
    db.refresh(order)
    return {
        "payment_id": payment.id,
        "status": payment.status,
        "order_status": order.status,
        "order_payment_status": order.payment_status,
    }


@router.get("")
def list_payments(
    db: Session = Depends(get_db),
    _: User = Depends(require_roles("admin")),
):
    payments = (
        db.query(Payment)
        .options(joinedload(Payment.order).joinedload(Order.user))
        .order_by(Payment.created_at.desc())
        .all()
    )
    return [
        {
            "id": p.id,
            "order_id": p.order_id,
            "order_number": p.order.order_number if p.order else "",
            "customer_name": p.order.user.name if (p.order and p.order.user) else "",
            "amount": p.amount,
            "currency": p.currency,
            "payment_method": p.payment_method,
            "provider": p.provider,
            "transaction_ref": p.transaction_ref,
            "status": p.status,
            "failure_reason": p.failure_reason,
            "created_at": p.created_at.isoformat(),
        }
        for p in payments
    ]
