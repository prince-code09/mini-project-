import os
import re
import uuid
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, Response
from sqlalchemy.orm import Session, joinedload, selectinload
from app.database import get_db
from app.models import Product, Category, Inventory, Warehouse, User, UploadedImage
from app.schemas import ProductCreate, ProductUpdate, ProductOut, WarehouseStockInfo
from app.auth import require_roles, get_current_user

router = APIRouter(prefix="/api/products", tags=["Products"])

UPLOAD_DIR = os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(__file__))), "uploads")
os.makedirs(UPLOAD_DIR, exist_ok=True)


def slugify(text: str) -> str:
    return re.sub(r"[^a-z0-9]+", "-", text.lower()).strip("-")


def serialize_product(p: Product) -> ProductOut:
    stocks: List[WarehouseStockInfo] = []
    total_avail = 0.0
    primary_wh_id = None
    primary_wh_name = None
    max_stock = -1.0

    for inv in p.inventory_items:
        if inv.warehouse and inv.warehouse.is_active:
            total_avail += inv.available_stock
            if inv.available_stock > max_stock:
                max_stock = inv.available_stock
                primary_wh_id = inv.warehouse.id
                primary_wh_name = inv.warehouse.name
            stocks.append(
                WarehouseStockInfo(
                    warehouse_id=inv.warehouse.id,
                    warehouse_name=inv.warehouse.name,
                    warehouse_code=inv.warehouse.code,
                    city=inv.warehouse.city,
                    available_stock=round(inv.available_stock, 2),
                    stock_reserved=round(inv.stock_reserved, 2),
                    stock_sold=round(inv.stock_sold, 2),
                    stock_received=round(inv.stock_received, 2),
                    low_stock_threshold=inv.low_stock_threshold,
                )
            )

    return ProductOut(
        id=p.id,
        category_id=p.category_id,
        category_name=p.category.name if p.category else None,
        name=p.name,
        slug=p.slug,
        description=p.description,
        image_url=p.image_url,
        unit=p.unit,
        selling_price=p.selling_price,
        mandi_benchmark_price=p.mandi_benchmark_price,
        farmer_purchase_price=p.farmer_purchase_price,
        grade_a_price=p.grade_a_price,
        grade_b_price=p.grade_b_price,
        is_available=p.is_available,
        is_featured=p.is_featured,
        total_available_stock=round(total_avail, 2),
        primary_warehouse_id=primary_wh_id,
        primary_warehouse_name=primary_wh_name,
        warehouse_stocks=stocks,
        created_at=p.created_at,
    )


@router.get("", response_model=List[ProductOut])
def list_products(
    category_id: Optional[int] = None,
    category_slug: Optional[str] = None,
    search: Optional[str] = None,
    featured: Optional[bool] = None,
    available_only: bool = False,
    sort_by: Optional[str] = None,  # price_asc | price_desc | name | featured
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user),
):
    q = db.query(Product).options(
        selectinload(Product.category),
        selectinload(Product.inventory_items).selectinload(Inventory.warehouse),
    ).join(Category)
    if category_id:
        q = q.filter(Product.category_id == category_id)
    if category_slug:
        q = q.filter(Category.slug == category_slug)
    if search:
        q = q.filter(Product.name.ilike(f"%{search.strip()}%"))
    if featured is not None:
        q = q.filter(Product.is_featured == featured)
    if available_only:
        q = q.filter(Product.is_available == True)

    if sort_by == "price_asc":
        q = q.order_by(Product.selling_price.asc())
    elif sort_by == "price_desc":
        q = q.order_by(Product.selling_price.desc())
    elif sort_by == "name":
        q = q.order_by(Product.name.asc())
    else:
        q = q.order_by(Product.is_featured.desc(), Product.id.asc())

    products = q.all()
    return [serialize_product(p) for p in products]


@router.get("/images/{filename}")
def get_uploaded_product_image(filename: str, db: Session = Depends(get_db)):
    img = db.query(UploadedImage).filter(UploadedImage.filename == filename).first()
    if img:
        return Response(
            content=img.data,
            media_type=img.content_type,
            headers={"Cache-Control": "public, max-age=31536000, immutable"},
        )
    filepath = os.path.join(UPLOAD_DIR, os.path.basename(filename))
    if os.path.isfile(filepath):
        ext = os.path.splitext(filepath)[1].lower()
        mime = {".png": "image/png", ".webp": "image/webp"}.get(ext, "image/jpeg")
        with open(filepath, "rb") as f:
            return Response(content=f.read(), media_type=mime)
    raise HTTPException(status_code=404, detail="Image not found")


@router.get("/{product_id}", response_model=ProductOut)
def get_product(
    product_id: int,
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user),
):
    p = db.query(Product).filter(Product.id == product_id).first()
    if not p:
        raise HTTPException(status_code=404, detail="Product not found")
    return serialize_product(p)


@router.post("/upload-image")
async def upload_product_image(
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    _: User = Depends(require_roles("admin")),
):
    ext = os.path.splitext(file.filename or "")[1].lower()
    if ext not in {".jpg", ".jpeg", ".png", ".webp"}:
        raise HTTPException(status_code=400, detail="Only .jpg, .jpeg, .png, .webp images are allowed")
    content = await file.read()
    if not content:
        raise HTTPException(status_code=400, detail="Uploaded image is empty")
    if len(content) > 5 * 1024 * 1024:
        raise HTTPException(status_code=400, detail="Image size must be 5 MB or less")

    mime_map = {
        ".jpg": "image/jpeg",
        ".jpeg": "image/jpeg",
        ".png": "image/png",
        ".webp": "image/webp",
    }
    filename = f"prod_{uuid.uuid4().hex[:10]}{ext}"
    db.add(
        UploadedImage(
            filename=filename,
            content_type=file.content_type or mime_map.get(ext, "image/jpeg"),
            data=content,
        )
    )
    db.commit()
    return {"image_url": f"/api/products/images/{filename}"}


@router.post("", response_model=ProductOut, status_code=201)
def create_product(
    payload: ProductCreate,
    db: Session = Depends(get_db),
    _: User = Depends(require_roles("admin")),
):
    cat = db.query(Category).filter(Category.id == payload.category_id).first()
    if not cat:
        raise HTTPException(status_code=404, detail="Category not found")

    slug = slugify(payload.name)
    if db.query(Product).filter((Product.name == payload.name.strip()) | (Product.slug == slug)).first():
        raise HTTPException(status_code=400, detail="A product with this name already exists")

    prod = Product(
        category_id=payload.category_id,
        name=payload.name.strip(),
        slug=slug,
        description=payload.description,
        image_url=payload.image_url,
        unit=payload.unit,
        selling_price=payload.selling_price,
        mandi_benchmark_price=payload.mandi_benchmark_price,
        farmer_purchase_price=payload.farmer_purchase_price,
        grade_a_price=payload.grade_a_price or round(payload.farmer_purchase_price * 1.05, 2),
        grade_b_price=payload.grade_b_price or round(payload.farmer_purchase_price * 0.85, 2),
        is_available=payload.is_available,
        is_featured=payload.is_featured,
    )
    db.add(prod)
    db.flush()

    wh_id = payload.warehouse_id
    if not wh_id:
        first_wh = db.query(Warehouse).filter(Warehouse.is_active == True).first()
        wh_id = first_wh.id if first_wh else None

    if wh_id:
        db.add(
            Inventory(
                product_id=prod.id,
                warehouse_id=wh_id,
                stock_received=payload.initial_stock,
                available_stock=payload.initial_stock,
                stock_sold=0.0,
                stock_reserved=0.0,
            )
        )

    db.commit()
    db.refresh(prod)
    return serialize_product(prod)


@router.put("/{product_id}", response_model=ProductOut)
def update_product(
    product_id: int,
    payload: ProductUpdate,
    db: Session = Depends(get_db),
    _: User = Depends(require_roles("admin")),
):
    prod = db.query(Product).filter(Product.id == product_id).first()
    if not prod:
        raise HTTPException(status_code=404, detail="Product not found")

    data = payload.model_dump(exclude_unset=True)
    if "name" in data and data["name"]:
        new_slug = slugify(data["name"])
        conflict = db.query(Product).filter(Product.id != product_id, (Product.name == data["name"]) | (Product.slug == new_slug)).first()
        if conflict:
            raise HTTPException(status_code=400, detail="Another product already uses this name")
        prod.slug = new_slug
    for k, v in data.items():
        setattr(prod, k, v)

    db.commit()
    db.refresh(prod)
    return serialize_product(prod)


@router.delete("/{product_id}", status_code=204)
def delete_product(
    product_id: int,
    db: Session = Depends(get_db),
    _: User = Depends(require_roles("admin")),
):
    prod = db.query(Product).filter(Product.id == product_id).first()
    if not prod:
        raise HTTPException(status_code=404, detail="Product not found")
    db.delete(prod)
    db.commit()
