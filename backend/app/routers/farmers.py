from typing import List
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from app.database import get_db
from app.models import Farmer, User
from app.schemas import FarmerCreate, FarmerOut
from app.auth import require_roles

router = APIRouter(prefix="/api/farmers", tags=["Farmers"])


@router.get("", response_model=List[FarmerOut])
def list_farmers(
    search: str | None = None,
    db: Session = Depends(get_db),
    _: User = Depends(require_roles("admin")),
):
    q = db.query(Farmer)
    if search:
        q = q.filter((Farmer.name.ilike(f"%{search}%")) | (Farmer.village.ilike(f"%{search}%")))
    return q.order_by(Farmer.created_at.desc()).all()


@router.post("", response_model=FarmerOut, status_code=201)
def create_farmer(
    payload: FarmerCreate,
    db: Session = Depends(get_db),
    _: User = Depends(require_roles("admin")),
):
    farmer = Farmer(**payload.model_dump())
    db.add(farmer)
    db.commit()
    db.refresh(farmer)
    return farmer


@router.put("/{farmer_id}", response_model=FarmerOut)
def update_farmer(
    farmer_id: int,
    payload: FarmerCreate,
    db: Session = Depends(get_db),
    _: User = Depends(require_roles("admin")),
):
    farmer = db.query(Farmer).filter(Farmer.id == farmer_id).first()
    if not farmer:
        raise HTTPException(status_code=404, detail="Farmer not found")
    for k, v in payload.model_dump().items():
        setattr(farmer, k, v)
    db.commit()
    db.refresh(farmer)
    return farmer
