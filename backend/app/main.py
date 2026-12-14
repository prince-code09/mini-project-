import os
from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.middleware.gzip import GZipMiddleware
from fastapi.staticfiles import StaticFiles
from sqlalchemy import text
from app.config import settings
from app.database import Base, engine, SessionLocal
from app.seed import seed_database
from app.routers import (
    auth, users, categories, products, warehouses, inventory,
    farmers, procurement, discounts, orders, payments, delivery,
    pricing, mandi, analytics, cart,
)


def ensure_schema_columns():
    """Safely add new prototype refinement columns if upgrading an existing DB."""
    alters = [
        "ALTER TABLE orders ADD COLUMN delivery_option VARCHAR(40) NOT NULL DEFAULT 'Standard Delivery (Demo)'",
        "ALTER TABLE orders ADD COLUMN delivery_status VARCHAR(60) NOT NULL DEFAULT 'Not Operational (Prototype)'",
        "ALTER TABLE payments ADD COLUMN payment_method VARCHAR(50) NOT NULL DEFAULT 'UPI QR (Demo)'",
        "ALTER TABLE bulk_discount_rules ADD COLUMN coupon_code VARCHAR(40) NULL",
        "ALTER TABLE bulk_discount_rules ADD COLUMN discount_type VARCHAR(20) NOT NULL DEFAULT 'percent'",
        "ALTER TABLE bulk_discount_rules ADD COLUMN valid_until DATE NULL",
        "ALTER TABLE users ADD COLUMN login_id VARCHAR(40) NULL UNIQUE",
        "ALTER TABLE users ADD COLUMN assigned_warehouse_id INT NULL",
        "ALTER TABLE orders ADD COLUMN hidden_by_customer BOOLEAN NOT NULL DEFAULT FALSE",
    ]
    with engine.begin() as conn:
        for stmt in alters:
            try:
                conn.execute(text(stmt))
            except Exception:
                pass
        try:
            conn.execute(text("UPDATE bulk_discount_rules SET coupon_code = CONCAT('BULK', CAST(min_quantity_kg AS UNSIGNED)) WHERE coupon_code IS NULL"))
        except Exception:
            pass


def ensure_three_categories_and_staff(db):
    from app.models import Category, Product, User, Warehouse
    from app.auth import hash_password

    # 1. Ensure 3 clean categories: Fresh Vegetables, Wheat & Grains, Pulses & Dals
    cat_veg = db.query(Category).filter(Category.slug == "fresh-vegetables").first()
    if cat_veg:
        cat_veg.description = "Seasonal farm vegetables harvested and graded at regional hubs."

    cat_grains = db.query(Category).filter(Category.slug == "wheat-and-grains").first()
    if not cat_grains:
        cat_grains = Category(
            name="Wheat & Grains",
            slug="wheat-and-grains",
            description="Cleaned whole wheat and rice grains.",
            image_url="/images/products/wheat.jpg",
            is_active=True,
        )
        db.add(cat_grains)
        db.flush()

    cat_pulses = db.query(Category).filter(Category.slug == "pulses-and-dals").first()
    if not cat_pulses:
        cat_pulses = Category(
            name="Pulses & Dals",
            slug="pulses-and-dals",
            description="Raw split and whole pulses.",
            image_url="/images/products/toor-dal.jpg",
            is_active=True,
        )
        db.add(cat_pulses)
        db.flush()

    for pname in ["Wheat", "Rice"]:
        p = db.query(Product).filter(Product.name == pname).first()
        if p:
            p.category_id = cat_grains.id

    for pname in ["Toor Dal", "Moong Dal", "Chana Dal", "Masoor Dal", "Urad Dal"]:
        p = db.query(Product).filter(Product.name == pname).first()
        if p:
            p.category_id = cat_pulses.id

    old_combined = db.query(Category).filter(Category.slug == "grains-and-pulses").first()
    if old_combined and not old_combined.products:
        db.delete(old_combined)

    # 2. Replace exaggerated marketing descriptions with short factual ones
    factual_desc = {
        "Tomato": "Fresh red tomatoes, sorted by grade.",
        "Potato": "Cleaned table potatoes.",
        "Onion": "Cured red onions.",
        "Carrot": "Fresh red-orange carrots.",
        "Cauliflower": "Fresh whole cauliflower heads.",
        "Cabbage": "Fresh green cabbage.",
        "Brinjal": "Fresh purple brinjals.",
        "Lady Finger": "Fresh green okra pods.",
        "Cucumber": "Fresh green cucumbers.",
        "Spinach": "Fresh green spinach bundles.",
        "Green Peas": "Fresh green peas.",
        "Capsicum": "Fresh green bell peppers.",
        "Green Chilli": "Fresh green chillies.",
        "Beetroot": "Fresh red beetroots.",
        "Radish": "Fresh white radish.",
        "Wheat": "Cleaned whole wheat grains.",
        "Rice": "Long-grain white rice.",
        "Toor Dal": "Split yellow pigeon peas (arhar dal).",
        "Moong Dal": "Whole/split green mung beans.",
        "Chana Dal": "Whole/split Bengal gram.",
        "Masoor Dal": "Red lentils (masoor).",
        "Urad Dal": "Whole black gram (urad).",
    }
    for pname, desc in factual_desc.items():
        p = db.query(Product).filter(Product.name == pname).first()
        if p:
            p.description = desc

    # 3. Seed Warehouse Manager accounts if missing
    wh1 = db.query(Warehouse).filter(Warehouse.code == "LKO-GOMTI").first()
    wh2 = db.query(Warehouse).filter(Warehouse.code == "LKO-ALAM").first()
    if wh1 and not db.query(User).filter(User.login_id == "WH-LKO-001").first():
        db.add(User(
            name="Raghavendra Tiwari (Gomti Nagar Manager)",
            email="wh.gomti@gmail.com",
            login_id="WH-LKO-001",
            password_hash=hash_password("Manager@123"),
            role="warehouse_manager",
            assigned_warehouse_id=wh1.id,
            phone="9855112233",
            is_active=True,
        ))
    if wh2 and not db.query(User).filter(User.login_id == "WH-ALAM-002").first():
        db.add(User(
            name="Ankit Mishra (Alambagh Manager)",
            email="wh.alambagh@gmail.com",
            login_id="WH-ALAM-002",
            password_hash=hash_password("Manager@123"),
            role="warehouse_manager",
            assigned_warehouse_id=wh2.id,
            phone="9855223344",
            is_active=True,
        ))
    # 4. Remove minimum order restriction & remove preloaded fake demo orders for customer@gmail.com
    from app.models import PlatformSetting, Order
    min_setting = db.query(PlatformSetting).filter(PlatformSetting.key == "min_order_amount").first()
    if min_setting:
        min_setting.value = "0"
    demo_orders = db.query(Order).filter(Order.order_number.like("FTH-%-DEMO%")).all()
    for do in demo_orders:
        db.delete(do)
    db.commit()


@asynccontextmanager
async def lifespan(app: FastAPI):
    Base.metadata.create_all(bind=engine)
    ensure_schema_columns()
    db = SessionLocal()
    try:
        seed_database(db)
        ensure_three_categories_and_staff(db)
    finally:
        db.close()
    yield


app = FastAPI(
    title="Farm to Home API",
    description="Full-Stack Agricultural Marketplace REST API (Customer & B2B Portal, Admin Portal, Procurement, Inventory, Simulated Payments & Mandi Intelligence)",
    version="1.1.0",
    lifespan=lifespan,
)

app.add_middleware(GZipMiddleware, minimum_size=500)
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

UPLOAD_DIR = os.path.join(os.path.dirname(os.path.dirname(__file__)), "uploads")
os.makedirs(UPLOAD_DIR, exist_ok=True)
app.mount("/uploads", StaticFiles(directory=UPLOAD_DIR), name="uploads")

for router in [
    auth.router,
    users.router,
    categories.router,
    products.router,
    warehouses.router,
    inventory.router,
    farmers.router,
    procurement.router,
    discounts.router,
    orders.router,
    payments.router,
    delivery.router,
    pricing.router,
    mandi.router,
    analytics.router,
    cart.router,
]:
    app.include_router(router)


@app.get("/api/health", tags=["Health"])
def health_check():
    return {"status": "ok", "service": "Farm to Home API"}
