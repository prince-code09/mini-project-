import uuid
from sqlalchemy.orm import Session
from app.models import Order, Payment
from app.services.inventory_service import reserve_stock_for_order, release_reserved_stock


ALLOWED_PAYMENT_METHODS = {
    "UPI QR (Demo)",
    "Debit Card (Demo)",
    "Credit Card (Demo)",
    "Net Banking (Demo)",
}


def process_demo_payment(
    db: Session,
    order: Order,
    outcome: str = "success",
    payment_method: str = "UPI QR (Demo)",
    failure_reason: str | None = None,
) -> Payment:
    """
    Completely simulated prototype payment processor.
    No real payment gateway, no external API keys, and never stores card/CVV details.
    Payable amount is always read from the backend-calculated order.total_amount.
    """
    if payment_method not in ALLOWED_PAYMENT_METHODS:
        payment_method = "UPI QR (Demo)"

    tx_ref = f"DEMO-{uuid.uuid4().hex[:10].upper()}"

    if order.payment_status == "Succeeded":
        raise ValueError("Order is already paid")

    if order.status == "Cancelled":
        raise ValueError("Cannot pay for a cancelled order")

    items_payload = [{"product_id": i.product_id, "quantity_kg": i.quantity_kg} for i in order.items]

    if outcome == "success":
        if order.warehouse_id is None:
            raise ValueError("No warehouse assigned to fulfill this order")
        reserve_stock_for_order(db, order.warehouse_id, items_payload)

        payment = Payment(
            order_id=order.id,
            amount=order.total_amount,
            currency="INR",
            payment_method=payment_method,
            provider="demo_simulator",
            transaction_ref=tx_ref,
            status="Succeeded",
        )
        order.payment_status = "Succeeded"
        order.status = "Confirmed"
        db.add(payment)
        return payment
    elif outcome == "pending":
        payment = Payment(
            order_id=order.id,
            amount=order.total_amount,
            currency="INR",
            payment_method=payment_method,
            provider="demo_simulator",
            transaction_ref=tx_ref,
            status="Pending",
            failure_reason="Awaiting demo confirmation",
        )
        order.payment_status = "Pending"
        db.add(payment)
        return payment
    else:
        reason = failure_reason or f"Simulated {payment_method} decline in prototype"
        payment = Payment(
            order_id=order.id,
            amount=order.total_amount,
            currency="INR",
            payment_method=payment_method,
            provider="demo_simulator",
            transaction_ref=tx_ref,
            status="Failed",
            failure_reason=reason,
        )
        order.payment_status = "Failed"
        if order.status == "Confirmed":
            release_reserved_stock(db, order.warehouse_id, items_payload)
            order.status = "Pending Payment"
        db.add(payment)
        return payment
