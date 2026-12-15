from typing import List
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session, joinedload
from app.database import get_db
from app.models import User, Address, Warehouse
from app.schemas import UserOut, UserUpdate, AddressCreate, AddressOut, WarehouseManagerCreate
from app.auth import get_current_user, require_roles, hash_password
from app.routers.auth import build_user_out

router = APIRouter(prefix="/api/users", tags=["Users & Addresses"])


@router.post("/warehouse-managers", response_model=UserOut, status_code=201)
def create_warehouse_manager(
    payload: WarehouseManagerCreate,
    db: Session = Depends(get_db),
    _: User = Depends(require_roles("admin")),
):
    wh = db.query(Warehouse).filter(Warehouse.id == payload.assigned_warehouse_id).first()
    if not wh:
        raise HTTPException(status_code=404, detail="Assigned warehouse not found")
    login_id = payload.login_id.strip().upper()
    if db.query(User).filter((User.email == payload.email.lower()) | (User.login_id == login_id)).first():
        raise HTTPException(status_code=400, detail="Email or Login ID already exists")

    user = User(
        name=payload.name.strip(),
        email=payload.email.lower(),
        login_id=login_id,
        password_hash=hash_password(payload.password),
        role="warehouse_manager",
        assigned_warehouse_id=wh.id,
        phone=payload.phone,
        is_active=True,
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    return build_user_out(user)


@router.get("", response_model=List[UserOut])
def list_users(
    role: str | None = None,
    db: Session = Depends(get_db),
    _: User = Depends(require_roles("admin")),
):
    q = db.query(User).options(joinedload(User.assigned_warehouse))
    if role:
        q = q.filter(User.role == role)
    users = q.order_by(User.created_at.desc()).all()
    return [build_user_out(u) for u in users]


@router.patch("/me", response_model=UserOut)
def update_my_profile(
    payload: UserUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    if payload.name is not None:
        current_user.name = payload.name.strip()
    if payload.phone is not None:
        current_user.phone = payload.phone.strip()
    if current_user.b2b_profile:
        if payload.shop_name is not None:
            current_user.b2b_profile.shop_name = payload.shop_name.strip()
        if payload.gst_number is not None:
            current_user.b2b_profile.gst_number = payload.gst_number.strip()
    db.commit()
    db.refresh(current_user)
    return build_user_out(current_user)


@router.patch("/{user_id}/status", response_model=UserOut)
def toggle_user_status(
    user_id: int,
    payload: UserUpdate,
    db: Session = Depends(get_db),
    admin: User = Depends(require_roles("admin")),
):
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    if user.id == admin.id and payload.is_active is False:
        raise HTTPException(status_code=400, detail="Cannot deactivate your own admin account")
    if payload.is_active is not None:
        user.is_active = payload.is_active
    db.commit()
    db.refresh(user)
    return build_user_out(user)


@router.get("/addresses", response_model=List[AddressOut])
def list_my_addresses(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return (
        db.query(Address)
        .filter(Address.user_id == current_user.id)
        .order_by(Address.is_default.desc(), Address.created_at.desc())
        .all()
    )


@router.post("/addresses", response_model=AddressOut, status_code=201)
def create_address(
    payload: AddressCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    if payload.is_default:
        db.query(Address).filter(Address.user_id == current_user.id).update({"is_default": False})
    addr = Address(user_id=current_user.id, **payload.model_dump())
    db.add(addr)
    db.commit()
    db.refresh(addr)
    return addr


@router.delete("/addresses/{address_id}", status_code=204)
def delete_address(
    address_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    addr = db.query(Address).filter(Address.id == address_id, Address.user_id == current_user.id).first()
    if not addr:
        raise HTTPException(status_code=404, detail="Address not found")
    db.delete(addr)
    db.commit()
