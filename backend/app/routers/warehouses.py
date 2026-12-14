from typing import List
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from app.database import get_db
from app.models import Warehouse, User
from app.schemas import WarehouseCreate, WarehouseOut
from app.auth import require_roles

router = APIRouter(prefix="/api/warehouses", tags=["Warehouses"])


@router.get("", response_model=List[WarehouseOut])
def list_warehouses(db: Session = Depends(get_db)):
    return db.query(Warehouse).order_by(Warehouse.id.asc()).all()


@router.post("", response_model=WarehouseOut, status_code=201)
def create_warehouse(
    payload: WarehouseCreate,
    db: Session = Depends(get_db),
    _: User = Depends(require_roles("admin")),
):
    if db.query(Warehouse).filter(Warehouse.code == payload.code.upper()).first():
        raise HTTPException(status_code=400, detail="Warehouse code already exists")
    wh = Warehouse(**{**payload.model_dump(), "code": payload.code.upper()})
    db.add(wh)
    db.commit()
    db.refresh(wh)
    return wh
