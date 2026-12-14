from datetime import datetime, date
from typing import Optional, List
from pydantic import BaseModel, EmailStr, Field, field_validator


# --- Auth & Users ---
class UserRegister(BaseModel):
    name: str = Field(..., min_length=2, max_length=120)
    email: EmailStr
    password: str = Field(..., min_length=6, max_length=100)
    phone: Optional[str] = Field(None, max_length=25)
    role: str = Field(default="customer")  # customer | b2b_shop | delivery_partner
    shop_name: Optional[str] = None
    gst_number: Optional[str] = None
    vehicle_type: Optional[str] = None
    vehicle_number: Optional[str] = None

    @field_validator("email")
    @classmethod
    def must_be_gmail(cls, v: str) -> str:
        if not v.lower().endswith("@gmail.com"):
            raise ValueError("Demo authentication requires an email ending with @gmail.com")
        return v.lower()

    @field_validator("role")
    @classmethod
    def disallow_admin_registration(cls, v: str) -> str:
        if v != "customer":
            raise ValueError("Public registration only allows normal customer accounts")
        return v


class UserLogin(BaseModel):
    email: str  # accepts @gmail.com email OR staff login_id (e.g. WH-LKO-001)
    password: str


class WarehouseManagerCreate(BaseModel):
    name: str = Field(..., min_length=2, max_length=120)
    login_id: str = Field(..., min_length=3, max_length=40)
    email: EmailStr
    password: str = Field(..., min_length=6, max_length=100)
    phone: Optional[str] = Field(None, max_length=25)
    assigned_warehouse_id: int


class UserOut(BaseModel):
    id: int
    name: str
    email: str
    login_id: Optional[str] = None
    role: str
    assigned_warehouse_id: Optional[int] = None
    assigned_warehouse_name: Optional[str] = None
    phone: Optional[str] = None
    is_active: bool
    created_at: datetime
    shop_name: Optional[str] = None
    gst_number: Optional[str] = None

    model_config = {"from_attributes": True}


class TokenOut(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserOut


class UserUpdate(BaseModel):
    name: Optional[str] = Field(None, min_length=2, max_length=120)
    phone: Optional[str] = Field(None, max_length=25)
    is_active: Optional[bool] = None
    shop_name: Optional[str] = None
    gst_number: Optional[str] = None


# --- Addresses ---
class AddressCreate(BaseModel):
    label: str = Field(default="Home", max_length=50)
    full_name: str = Field(..., min_length=2, max_length=120)
    phone: str = Field(..., min_length=8, max_length=25)
    address_line: str = Field(..., min_length=5, max_length=255)
    landmark: Optional[str] = Field(None, max_length=150)
    city: str = Field(default="Lucknow", max_length=100)
    state: str = Field(default="Uttar Pradesh", max_length=100)
    pincode: str = Field(..., min_length=5, max_length=15)
    is_default: bool = False


class AddressOut(AddressCreate):
    id: int
    user_id: int
    created_at: datetime

    model_config = {"from_attributes": True}


# --- Categories ---
class CategoryCreate(BaseModel):
    name: str = Field(..., min_length=2, max_length=100)
    description: Optional[str] = None
    image_url: Optional[str] = None
    is_active: bool = True


class CategoryUpdate(BaseModel):
    name: Optional[str] = None
    description: Optional[str] = None
    image_url: Optional[str] = None
    is_active: Optional[bool] = None


class CategoryOut(BaseModel):
    id: int
    name: str
    slug: str
    description: Optional[str] = None
    image_url: Optional[str] = None
    is_active: bool
    created_at: datetime

    model_config = {"from_attributes": True}


# --- Warehouses ---
class WarehouseCreate(BaseModel):
    name: str = Field(..., min_length=2, max_length=140)
    code: str = Field(..., min_length=2, max_length=30)
    city: str = Field(..., max_length=100)
    state: str = Field(default="Uttar Pradesh", max_length=100)
    address: str = Field(..., max_length=255)
    pincode: str = Field(..., max_length=15)
    latitude: Optional[float] = None
    longitude: Optional[float] = None
    is_active: bool = True


class WarehouseOut(WarehouseCreate):
    id: int
    created_at: datetime

    model_config = {"from_attributes": True}


# --- Products ---
class ProductCreate(BaseModel):
    category_id: int
    name: str = Field(..., min_length=2, max_length=140)
    description: Optional[str] = None
    image_url: str = Field(..., min_length=1, max_length=500)
    unit: str = Field(default="kg", max_length=20)
    selling_price: float = Field(..., gt=0)
    mandi_benchmark_price: float = Field(default=0.0, ge=0)
    farmer_purchase_price: float = Field(default=0.0, ge=0)
    grade_a_price: float = Field(default=0.0, ge=0)
    grade_b_price: float = Field(default=0.0, ge=0)
    is_available: bool = True
    is_featured: bool = False
    initial_stock: float = Field(default=0.0, ge=0)
    warehouse_id: Optional[int] = None


class ProductUpdate(BaseModel):
    category_id: Optional[int] = None
    name: Optional[str] = None
    description: Optional[str] = None
    image_url: Optional[str] = None
    unit: Optional[str] = None
    selling_price: Optional[float] = Field(None, gt=0)
    mandi_benchmark_price: Optional[float] = Field(None, ge=0)
    farmer_purchase_price: Optional[float] = Field(None, ge=0)
    grade_a_price: Optional[float] = Field(None, ge=0)
    grade_b_price: Optional[float] = Field(None, ge=0)
    is_available: Optional[bool] = None
    is_featured: Optional[bool] = None


class WarehouseStockInfo(BaseModel):
    warehouse_id: int
    warehouse_name: str
    warehouse_code: str
    city: str
    available_stock: float
    stock_reserved: float
    stock_sold: float
    stock_received: float
    low_stock_threshold: float


class ProductOut(BaseModel):
    id: int
    category_id: int
    category_name: Optional[str] = None
    name: str
    slug: str
    description: Optional[str] = None
    image_url: str
    unit: str
    selling_price: float
    mandi_benchmark_price: float
    farmer_purchase_price: float
    grade_a_price: float
    grade_b_price: float
    is_available: bool
    is_featured: bool
    total_available_stock: float = 0.0
    primary_warehouse_id: Optional[int] = None
    primary_warehouse_name: Optional[str] = None
    warehouse_stocks: List[WarehouseStockInfo] = []
    created_at: datetime

    model_config = {"from_attributes": True}


# --- Inventory & Transfers ---
class StockAdjustRequest(BaseModel):
    product_id: int
    warehouse_id: int
    adjustment: float  # positive or negative
    low_stock_threshold: Optional[float] = Field(None, ge=0)
    notes: Optional[str] = None


class StockTransferCreate(BaseModel):
    product_id: int
    from_warehouse_id: int
    to_warehouse_id: int
    quantity: float = Field(..., gt=0)
    notes: Optional[str] = None


class StockTransferOut(BaseModel):
    id: int
    product_id: int
    product_name: str
    from_warehouse_id: int
    from_warehouse_name: str
    to_warehouse_id: int
    to_warehouse_name: str
    quantity: float
    notes: Optional[str] = None
    created_at: datetime


# --- Farmers & Procurement ---
class FarmerCreate(BaseModel):
    name: str = Field(..., min_length=2, max_length=120)
    phone: str = Field(..., min_length=8, max_length=25)
    village: str = Field(..., min_length=2, max_length=120)
    district: str = Field(default="Lucknow", max_length=100)
    state: str = Field(default="Uttar Pradesh", max_length=100)
    primary_crops: Optional[str] = None
    notes: Optional[str] = None
    is_active: bool = True


class FarmerOut(FarmerCreate):
    id: int
    created_at: datetime

    model_config = {"from_attributes": True}


class ProcurementItemCreate(BaseModel):
    product_id: int
    quantity_offered: float = Field(..., gt=0)
    agreed_price: float = Field(..., gt=0)
    received_quantity: float = Field(default=0.0, ge=0)
    grade_a_qty: float = Field(default=0.0, ge=0)
    grade_a_rate: float = Field(default=0.0, ge=0)
    grade_b_qty: float = Field(default=0.0, ge=0)
    grade_b_rate: float = Field(default=0.0, ge=0)
    rejected_qty: float = Field(default=0.0, ge=0)
    quality_notes: Optional[str] = None


class ProcurementCreate(BaseModel):
    farmer_id: int
    warehouse_id: int
    procurement_date: date = Field(default_factory=date.today)
    expected_delivery_date: Optional[date] = None
    transport_mode: str = Field(default="Farmer Self-Delivery")
    pickup_charge: float = Field(default=0.0, ge=0)
    payment_status: str = Field(default="Pending")
    status: str = Field(default="Received")
    notes: Optional[str] = None
    items: List[ProcurementItemCreate] = Field(..., min_length=1)


class ProcurementStatusUpdate(BaseModel):
    payment_status: Optional[str] = None
    status: Optional[str] = None
    notes: Optional[str] = None


# --- Bulk Discounts & Coupons ---
class BulkDiscountRuleCreate(BaseModel):
    name: str = Field(..., min_length=2, max_length=120)
    coupon_code: Optional[str] = Field(None, max_length=40)
    min_quantity_kg: float = Field(..., gt=0)
    discount_type: str = Field(default="percent")  # percent | fixed
    discount_percent: float = Field(..., gt=0)
    product_id: Optional[int] = None
    applicable_role: str = Field(default="all")
    valid_until: Optional[date] = None
    is_active: bool = True


class BulkDiscountRuleUpdate(BaseModel):
    name: Optional[str] = None
    coupon_code: Optional[str] = None
    min_quantity_kg: Optional[float] = Field(None, gt=0)
    discount_type: Optional[str] = None
    discount_percent: Optional[float] = Field(None, gt=0)
    product_id: Optional[int] = None
    applicable_role: Optional[str] = None
    valid_until: Optional[date] = None
    is_active: Optional[bool] = None


class BulkDiscountRuleOut(BulkDiscountRuleCreate):
    id: int
    product_name: Optional[str] = None
    created_at: datetime

    model_config = {"from_attributes": True}


# --- Orders & Cart Preview ---
class CartItemInput(BaseModel):
    product_id: int
    quantity_kg: float = Field(..., gt=0)


class CartQuoteRequest(BaseModel):
    items: List[CartItemInput] = Field(..., min_length=1)
    city: Optional[str] = "Lucknow"
    delivery_option: str = "Standard Delivery (Demo)"
    coupon_code: Optional[str] = None


class OrderCreate(BaseModel):
    items: List[CartItemInput] = Field(..., min_length=1)
    delivery_address: dict
    delivery_option: str = "Standard Delivery (Demo)"
    coupon_code: Optional[str] = None
    notes: Optional[str] = None


class OrderStatusUpdate(BaseModel):
    status: Optional[str] = None
    delivery_status: Optional[str] = None
    notes: Optional[str] = None


# --- Payments ---
class PaymentSimulateRequest(BaseModel):
    order_id: int
    outcome: str = Field(default="success")  # success | failure | pending
    payment_method: str = Field(default="UPI QR (Demo)")  # UPI QR (Demo) | Debit Card (Demo) | Credit Card (Demo) | Net Banking (Demo)
    failure_reason: Optional[str] = None


# --- Delivery ---
class DeliveryAssignRequest(BaseModel):
    order_id: int
    delivery_partner_id: int
    notes: Optional[str] = None


class DeliveryStatusUpdate(BaseModel):
    status: str  # Accepted | Picked Up | Out for Delivery | Delivered | Failed Delivery
    failure_reason: Optional[str] = None
    notes: Optional[str] = None


# --- Pricing & Settings ---
class PricingUpdateItem(BaseModel):
    product_id: int
    selling_price: Optional[float] = Field(None, gt=0)
    farmer_purchase_price: Optional[float] = Field(None, ge=0)
    grade_a_price: Optional[float] = Field(None, ge=0)
    grade_b_price: Optional[float] = Field(None, ge=0)
    is_available: Optional[bool] = None


class PlatformSettingUpdate(BaseModel):
    key: str
    value: str
    description: Optional[str] = None
