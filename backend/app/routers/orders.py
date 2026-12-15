import json
import uuid
from datetime import datetime
from typing import Optional
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session, selectinload, joinedload
from app.database import get_db
from app.models import Order, OrderItem, User, PlatformSetting
from app.schemas import CartQuoteRequest, OrderCreate, OrderStatusUpdate
from app.auth import get_current_user, require_roles
from app.config import settings
from app.services.discount_service import calculate_cart_quote
from app.services.inventory_service import (
    select_best_warehouse_for_order,
    release_reserved_stock,
    finalize_sold_stock,
)

router = APIRouter(prefix="/api/orders", tags=["Orders"])


def get_platform_number(db: Session, key: str, default: float) -> float:
    row = db.query(PlatformSetting).filter(PlatformSetting.key == key).first()
    if row:
        try:
            return float(row.value)
        except ValueError:
            pass
    return default


def serialize_order(order: Order) -> dict:
    try:
        addr = json.loads(order.delivery_address)
    except Exception:
        addr = {"raw": order.delivery_address}

    assignment = order.delivery_assignment
    return {
        "id": order.id,
        "order_number": order.order_number,
        "user_id": order.user_id,
        "customer_name": order.user.name if order.user else "",
        "customer_email": order.user.email if order.user else "",
        "customer_phone": order.user.phone if order.user else "",
        "shop_name": order.user.b2b_profile.shop_name if (order.user and order.user.b2b_profile) else None,
        "order_type": order.order_type,
        "warehouse_id": order.warehouse_id,
        "warehouse_name": order.warehouse.name if order.warehouse else None,
        "delivery_address": addr,
        "subtotal": order.subtotal,
        "discount_amount": order.discount_amount,
        "delivery_charge": order.delivery_charge,
        "delivery_option": order.delivery_option,
        "delivery_status": order.delivery_status,
        "total_amount": order.total_amount,
        "status": order.status,
        "payment_status": order.payment_status,
        "notes": order.notes,
        "created_at": order.created_at.isoformat(),
        "updated_at": order.updated_at.isoformat(),
        "items": [
            {
                "id": i.id,
                "product_id": i.product_id,
                "product_name": i.product_name,
                "quantity_kg": i.quantity_kg,
                "unit_price": i.unit_price,
                "discount_percent": i.discount_percent,
                "discount_amount": i.discount_amount,
                "line_total": i.line_total,
            }
            for i in order.items
        ],
        "payments": [
            {
                "id": p.id,
                "amount": p.amount,
                "payment_method": p.payment_method,
                "provider": p.provider,
                "transaction_ref": p.transaction_ref,
                "status": p.status,
                "failure_reason": p.failure_reason,
                "created_at": p.created_at.isoformat(),
            }
            for p in order.payments
        ],
        "delivery_assignment": (
            {
                "id": assignment.id,
                "delivery_partner_id": assignment.delivery_partner_id,
                "partner_name": assignment.partner.user.name if (assignment.partner and assignment.partner.user) else "",
                "partner_phone": assignment.partner.user.phone if (assignment.partner and assignment.partner.user) else "",
                "vehicle_type": assignment.partner.vehicle_type if assignment.partner else "",
                "partner_network": assignment.partner.partner_network if assignment.partner else "",
                "status": assignment.status,
                "assigned_at": assignment.assigned_at.isoformat(),
                "accepted_at": assignment.accepted_at.isoformat() if assignment.accepted_at else None,
                "picked_up_at": assignment.picked_up_at.isoformat() if assignment.picked_up_at else None,
                "out_for_delivery_at": assignment.out_for_delivery_at.isoformat() if assignment.out_for_delivery_at else None,
                "delivered_at": assignment.delivered_at.isoformat() if assignment.delivered_at else None,
                "failed_at": assignment.failed_at.isoformat() if assignment.failed_at else None,
                "failure_reason": assignment.failure_reason,
            }
            if assignment
            else None
        ),
    }


@router.post("/quote")
def preview_cart_quote(
    payload: CartQuoteRequest,
    db: Session = Depends(get_db),
    current_user: Optional[User] = Depends(get_current_user),
):
    min_order = get_platform_number(db, "min_order_amount", settings.MIN_ORDER_AMOUNT)
    del_charge = get_platform_number(db, "default_delivery_charge", settings.DEFAULT_DELIVERY_CHARGE)
    free_thresh = get_platform_number(db, "free_delivery_threshold", settings.FREE_DELIVERY_THRESHOLD)

    try:
        return calculate_cart_quote(
            db,
            [i.model_dump() for i in payload.items],
            user_role=current_user.role if current_user else "customer",
            delivery_charge_default=del_charge,
            free_delivery_threshold=free_thresh,
            min_order_amount=min_order,
            delivery_option=payload.delivery_option,
            coupon_code=payload.coupon_code,
        )
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))


@router.post("", status_code=201)
def create_order(
    payload: OrderCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    if current_user.role not in {"customer", "b2b_shop", "admin"}:
        raise HTTPException(status_code=403, detail="Only customers or B2B shops can place orders")

    min_order = get_platform_number(db, "min_order_amount", settings.MIN_ORDER_AMOUNT)
    del_charge = get_platform_number(db, "default_delivery_charge", settings.DEFAULT_DELIVERY_CHARGE)
    free_thresh = get_platform_number(db, "free_delivery_threshold", settings.FREE_DELIVERY_THRESHOLD)

    items_in = [i.model_dump() for i in payload.items]
    try:
        quote = calculate_cart_quote(
            db,
            items_in,
            user_role=current_user.role,
            delivery_charge_default=del_charge,
            free_delivery_threshold=free_thresh,
            min_order_amount=min_order,
            delivery_option=payload.delivery_option,
            coupon_code=payload.coupon_code,
        )
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))

    if not quote["meets_minimum"]:
        raise HTTPException(
            status_code=400,
            detail=f"Minimum customer order value is ₹{min_order:.0f} (after discounts). Current net subtotal is ₹{quote['net_subtotal']:.2f}.",
        )

    preferred_city = payload.delivery_address.get("city", "Lucknow")
    wh = select_best_warehouse_for_order(db, items_in, preferred_city=preferred_city)
    if not wh:
        raise HTTPException(
            status_code=400,
            detail="Insufficient stock across our warehouses to fulfill one or more items in your cart.",
        )

    order_type = "b2b" if current_user.role == "b2b_shop" else "b2c"
    order_number = f"FTH-{datetime.utcnow().strftime('%Y%m%d')}-{uuid.uuid4().hex[:6].upper()}"

    del_status = "Pickup Requested (Demo)" if payload.delivery_option == "Warehouse Pickup" else "Not Operational (Prototype)"
    order = Order(
        order_number=order_number,
        user_id=current_user.id,
        order_type=order_type,
        warehouse_id=wh.id,
        delivery_address=json.dumps(payload.delivery_address),
        subtotal=quote["subtotal"],
        discount_amount=quote["discount_amount"],
        delivery_charge=quote["delivery_charge"],
        delivery_option=payload.delivery_option,
        delivery_status=del_status,
        total_amount=quote["total_amount"],
        status="Pending Payment",
        payment_status="Pending",
        notes=payload.notes,
    )
    db.add(order)
    db.flush()

    for line in quote["items"]:
        db.add(
            OrderItem(
                order_id=order.id,
                product_id=line["product_id"],
                product_name=line["product_name"],
                quantity_kg=line["quantity_kg"],
                unit_price=line["unit_price"],
                discount_percent=line["discount_percent"],
                discount_amount=line["discount_amount"],
                line_total=line["line_total"],
            )
        )

    db.commit()
    db.refresh(order)
    return serialize_order(order)


@router.get("/my")
def list_my_orders(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    orders = (
        db.query(Order)
        .options(
            joinedload(Order.user).joinedload(User.b2b_profile),
            joinedload(Order.warehouse),
            joinedload(Order.delivery_assignment),
            selectinload(Order.items),
            selectinload(Order.payments),
        )
        .filter(Order.user_id == current_user.id, Order.hidden_by_customer == False)
        .order_by(Order.created_at.desc())
        .all()
    )
    return [serialize_order(o) for o in orders]


@router.delete("/{order_id}/history", status_code=204)
def remove_order_from_customer_history(
    order_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    order = db.query(Order).filter(Order.id == order_id).first()
    if not order:
        raise HTTPException(status_code=404, detail="Order not found")
    if order.user_id != current_user.id:
        raise HTTPException(status_code=403, detail="Not authorized to modify this order")
    if order.status not in {"Cancelled", "Delivered"}:
        raise HTTPException(
            status_code=400,
            detail="Only Cancelled or Delivered orders can be removed from your order history",
        )
    order.hidden_by_customer = True
    db.commit()


@router.get("")
def list_all_orders(
    order_type: Optional[str] = None,
    status: Optional[str] = None,
    search: Optional[str] = None,
    warehouse_id: Optional[int] = None,
    date_from: Optional[str] = None,
    date_to: Optional[str] = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles("admin", "warehouse_manager")),
):
    q = (
        db.query(Order)
        .options(
            joinedload(Order.user).joinedload(User.b2b_profile),
            joinedload(Order.warehouse),
            joinedload(Order.delivery_assignment),
            selectinload(Order.items),
            selectinload(Order.payments),
        )
        .join(User)
    )
    if current_user.role == "warehouse_manager":
        q = q.filter(Order.warehouse_id == current_user.assigned_warehouse_id)
    elif warehouse_id:
        q = q.filter(Order.warehouse_id == warehouse_id)
    if order_type:
        q = q.filter(Order.order_type == order_type)
    if status:
        q = q.filter(Order.status == status)
    if search:
        s = f"%{search.strip()}%"
        q = q.filter((Order.order_number.ilike(s)) | (User.name.ilike(s)) | (User.email.ilike(s)))
    if date_from:
        q = q.filter(Order.created_at >= datetime.fromisoformat(date_from))
    if date_to:
        q = q.filter(Order.created_at <= datetime.fromisoformat(date_to + "T23:59:59"))

    orders = q.order_by(Order.created_at.desc()).all()
    return [serialize_order(o) for o in orders]


@router.get("/{order_id}")
def get_order_detail(
    order_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    order = db.query(Order).filter(Order.id == order_id).first()
    if not order:
        raise HTTPException(status_code=404, detail="Order not found")
    if current_user.role != "admin" and order.user_id != current_user.id:
        # Also allow assigned delivery partner
        if not (
            current_user.role == "delivery_partner"
            and order.delivery_assignment
            and current_user.delivery_profile
            and order.delivery_assignment.delivery_partner_id == current_user.delivery_profile.id
        ):
            raise HTTPException(status_code=403, detail="Not authorized to view this order")
    return serialize_order(order)


@router.post("/{order_id}/cancel")
def cancel_order(
    order_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    order = db.query(Order).filter(Order.id == order_id).first()
    if not order:
        raise HTTPException(status_code=404, detail="Order not found")
    if current_user.role != "admin" and order.user_id != current_user.id:
        raise HTTPException(status_code=403, detail="Not authorized to cancel this order")
    if order.status in {"Delivered", "Cancelled"}:
        raise HTTPException(status_code=400, detail=f"Order is already {order.status}")

    # Release reserved stock if payment had succeeded (stock was reserved)
    if order.payment_status == "Succeeded":
        items_payload = [{"product_id": i.product_id, "quantity_kg": i.quantity_kg} for i in order.items]
        release_reserved_stock(db, order.warehouse_id, items_payload)
        order.payment_status = "Refunded"

    order.status = "Cancelled"
    db.commit()
    db.refresh(order)
    return serialize_order(order)


@router.patch("/{order_id}/status")
def admin_update_order_status(
    order_id: int,
    payload: OrderStatusUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles("admin", "warehouse_manager")),
):
    order = db.query(Order).filter(Order.id == order_id).first()
    if not order:
        raise HTTPException(status_code=404, detail="Order not found")
    if current_user.role == "warehouse_manager" and order.warehouse_id != current_user.assigned_warehouse_id:
        raise HTTPException(status_code=403, detail="Not authorized to update orders for another warehouse")

    prev_status = order.status
    new_status = payload.status or prev_status
    items_payload = [{"product_id": i.product_id, "quantity_kg": i.quantity_kg} for i in order.items]

    if new_status == "Cancelled" and prev_status != "Cancelled":
        if order.payment_status == "Succeeded":
            release_reserved_stock(db, order.warehouse_id, items_payload)
            order.payment_status = "Refunded"
    elif new_status == "Delivered" and prev_status != "Delivered":
        finalize_sold_stock(db, order.warehouse_id, items_payload)

    order.status = new_status
    if payload.delivery_status is not None:
        order.delivery_status = payload.delivery_status
    if payload.notes is not None:
        order.notes = payload.notes
    db.commit()
    db.refresh(order)
    return serialize_order(order)
