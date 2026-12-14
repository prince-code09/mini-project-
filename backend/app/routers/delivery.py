from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from pydantic import BaseModel
from app.database import get_db
from app.models import Order, PlatformSetting, User
from app.auth import require_roles

router = APIRouter(prefix="/api/delivery", tags=["Delivery Settings"])


class DeliverySettingsUpdate(BaseModel):
    default_delivery_charge: float
    free_delivery_threshold: float
    delivery_enabled: bool = True
    estimated_delivery_note: str = "Indicative 24-48 hrs (Prototype — physical delivery not operational)"


class OrderDeliveryStatusUpdate(BaseModel):
    delivery_status: str


@router.get("/settings")
def get_delivery_settings(db: Session = Depends(get_db)):
    keys = ["default_delivery_charge", "free_delivery_threshold", "delivery_enabled", "estimated_delivery_note"]
    rows = db.query(PlatformSetting).filter(PlatformSetting.key.in_(keys)).all()
    data = {r.key: r.value for r in rows}
    return {
        "default_delivery_charge": float(data.get("default_delivery_charge", "30")),
        "free_delivery_threshold": float(data.get("free_delivery_threshold", "500")),
        "delivery_enabled": data.get("delivery_enabled", "true").lower() == "true",
        "estimated_delivery_note": data.get(
            "estimated_delivery_note",
            "Indicative 24-48 hrs (Prototype — physical delivery not operational)",
        ),
        "operational": False,
    }


@router.put("/settings")
def update_delivery_settings(
    payload: DeliverySettingsUpdate,
    db: Session = Depends(get_db),
    _: User = Depends(require_roles("admin")),
):
    updates = {
        "default_delivery_charge": str(payload.default_delivery_charge),
        "free_delivery_threshold": str(payload.free_delivery_threshold),
        "delivery_enabled": "true" if payload.delivery_enabled else "false",
        "estimated_delivery_note": payload.estimated_delivery_note,
    }
    for k, v in updates.items():
        row = db.query(PlatformSetting).filter(PlatformSetting.key == k).first()
        if row:
            row.value = v
        else:
            db.add(PlatformSetting(key=k, value=v, description="Delivery setting"))
    db.commit()
    return {"message": "Delivery settings updated", **updates}


@router.patch("/orders/{order_id}/status")
def update_order_delivery_status(
    order_id: int,
    payload: OrderDeliveryStatusUpdate,
    db: Session = Depends(get_db),
    _: User = Depends(require_roles("admin")),
):
    order = db.query(Order).filter(Order.id == order_id).first()
    if not order:
        raise HTTPException(status_code=404, detail="Order not found")
    order.delivery_status = payload.delivery_status
    db.commit()
    return {"order_id": order.id, "delivery_status": order.delivery_status}
