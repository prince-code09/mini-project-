from datetime import datetime, date
from sqlalchemy import (
    Column, Integer, String, Float, Boolean, Text, DateTime, Date, ForeignKey, Enum, UniqueConstraint, LargeBinary
)
from sqlalchemy.orm import relationship
from app.database import Base
import enum


class UserRole(str, enum.Enum):
    admin = "admin"
    customer = "customer"
    b2b_shop = "b2b_shop"
    delivery_partner = "delivery_partner"


class OrderStatus(str, enum.Enum):
    pending_payment = "Pending Payment"
    confirmed = "Confirmed"
    processing = "Processing"
    ready_for_pickup = "Ready for Pickup"
    picked_up = "Picked Up"
    out_for_delivery = "Out for Delivery"
    delivered = "Delivered"
    cancelled = "Cancelled"
    failed_delivery = "Failed Delivery"


class PaymentStatus(str, enum.Enum):
    pending = "Pending"
    succeeded = "Succeeded"
    failed = "Failed"
    refunded = "Refunded"


class ProcurementPaymentStatus(str, enum.Enum):
    pending = "Pending"
    paid = "Paid"
    partially_paid = "Partially Paid"


class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(120), nullable=False)
    email = Column(String(180), unique=True, index=True, nullable=False)
    login_id = Column(String(40), unique=True, index=True, nullable=True)
    password_hash = Column(String(255), nullable=False)
    role = Column(String(30), nullable=False, default="customer", index=True)
    assigned_warehouse_id = Column(Integer, ForeignKey("warehouses.id", ondelete="SET NULL"), nullable=True, index=True)
    phone = Column(String(25), nullable=True)
    is_active = Column(Boolean, default=True, nullable=False)
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow, nullable=False)

    assigned_warehouse = relationship("Warehouse")

    customer_profile = relationship("Customer", back_populates="user", uselist=False, cascade="all, delete-orphan")
    b2b_profile = relationship("B2BShop", back_populates="user", uselist=False, cascade="all, delete-orphan")
    delivery_profile = relationship("DeliveryPartner", back_populates="user", uselist=False, cascade="all, delete-orphan")
    addresses = relationship("Address", back_populates="user", cascade="all, delete-orphan")
    orders = relationship("Order", back_populates="user")


class Customer(Base):
    __tablename__ = "customers"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), unique=True, nullable=False)
    preferred_city = Column(String(100), default="Lucknow")
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)

    user = relationship("User", back_populates="customer_profile")


class B2BShop(Base):
    __tablename__ = "b2b_shops"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), unique=True, nullable=False)
    shop_name = Column(String(160), nullable=False)
    gst_number = Column(String(40), nullable=True)
    business_type = Column(String(80), default="Retail Kirana / Restaurant")
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)

    user = relationship("User", back_populates="b2b_profile")


class DeliveryPartner(Base):
    __tablename__ = "delivery_partners"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), unique=True, nullable=False)
    vehicle_type = Column(String(60), default="Two-Wheeler")
    vehicle_number = Column(String(40), nullable=True)
    service_area = Column(String(120), default="Lucknow Central")
    partner_network = Column(String(80), default="Farm to Home Fleet")
    is_available = Column(Boolean, default=True, nullable=False)
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)

    user = relationship("User", back_populates="delivery_profile")
    assignments = relationship("DeliveryAssignment", back_populates="partner")


class Address(Base):
    __tablename__ = "addresses"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    label = Column(String(50), default="Home")
    full_name = Column(String(120), nullable=False)
    phone = Column(String(25), nullable=False)
    address_line = Column(String(255), nullable=False)
    landmark = Column(String(150), nullable=True)
    city = Column(String(100), default="Lucknow", nullable=False)
    state = Column(String(100), default="Uttar Pradesh", nullable=False)
    pincode = Column(String(15), nullable=False)
    is_default = Column(Boolean, default=False, nullable=False)
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)

    user = relationship("User", back_populates="addresses")


class Category(Base):
    __tablename__ = "categories"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(100), unique=True, nullable=False)
    slug = Column(String(120), unique=True, index=True, nullable=False)
    description = Column(Text, nullable=True)
    image_url = Column(String(500), nullable=True)
    is_active = Column(Boolean, default=True, nullable=False)
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)

    products = relationship("Product", back_populates="category")


class Warehouse(Base):
    __tablename__ = "warehouses"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(140), nullable=False)
    code = Column(String(30), unique=True, nullable=False)
    city = Column(String(100), nullable=False)
    state = Column(String(100), default="Uttar Pradesh")
    address = Column(String(255), nullable=False)
    pincode = Column(String(15), nullable=False)
    latitude = Column(Float, nullable=True)
    longitude = Column(Float, nullable=True)
    is_active = Column(Boolean, default=True, nullable=False)
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)

    inventory_items = relationship("Inventory", back_populates="warehouse")


class Product(Base):
    __tablename__ = "products"

    id = Column(Integer, primary_key=True, index=True)
    category_id = Column(Integer, ForeignKey("categories.id", ondelete="RESTRICT"), nullable=False, index=True)
    name = Column(String(140), unique=True, nullable=False, index=True)
    slug = Column(String(160), unique=True, index=True, nullable=False)
    description = Column(Text, nullable=True)
    image_url = Column(String(500), nullable=False)
    unit = Column(String(20), default="kg", nullable=False)
    selling_price = Column(Float, nullable=False)
    mandi_benchmark_price = Column(Float, default=0.0, nullable=False)
    farmer_purchase_price = Column(Float, default=0.0, nullable=False)
    grade_a_price = Column(Float, default=0.0, nullable=False)
    grade_b_price = Column(Float, default=0.0, nullable=False)
    is_available = Column(Boolean, default=True, nullable=False)
    is_featured = Column(Boolean, default=False, nullable=False)
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow, nullable=False)

    category = relationship("Category", back_populates="products")
    inventory_items = relationship("Inventory", back_populates="product", cascade="all, delete-orphan")


class Inventory(Base):
    __tablename__ = "inventory"
    __table_args__ = (UniqueConstraint("product_id", "warehouse_id", name="uq_product_warehouse"),)

    id = Column(Integer, primary_key=True, index=True)
    product_id = Column(Integer, ForeignKey("products.id", ondelete="CASCADE"), nullable=False, index=True)
    warehouse_id = Column(Integer, ForeignKey("warehouses.id", ondelete="CASCADE"), nullable=False, index=True)
    stock_received = Column(Float, default=0.0, nullable=False)
    stock_sold = Column(Float, default=0.0, nullable=False)
    stock_reserved = Column(Float, default=0.0, nullable=False)
    available_stock = Column(Float, default=0.0, nullable=False)
    low_stock_threshold = Column(Float, default=20.0, nullable=False)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow, nullable=False)

    product = relationship("Product", back_populates="inventory_items")
    warehouse = relationship("Warehouse", back_populates="inventory_items")


class StockTransfer(Base):
    __tablename__ = "stock_transfers"

    id = Column(Integer, primary_key=True, index=True)
    product_id = Column(Integer, ForeignKey("products.id", ondelete="CASCADE"), nullable=False)
    from_warehouse_id = Column(Integer, ForeignKey("warehouses.id", ondelete="CASCADE"), nullable=False)
    to_warehouse_id = Column(Integer, ForeignKey("warehouses.id", ondelete="CASCADE"), nullable=False)
    quantity = Column(Float, nullable=False)
    notes = Column(String(255), nullable=True)
    transferred_by_id = Column(Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)

    product = relationship("Product")
    from_warehouse = relationship("Warehouse", foreign_keys=[from_warehouse_id])
    to_warehouse = relationship("Warehouse", foreign_keys=[to_warehouse_id])


class Farmer(Base):
    __tablename__ = "farmers"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(120), nullable=False)
    phone = Column(String(25), nullable=False)
    village = Column(String(120), nullable=False)
    district = Column(String(100), default="Lucknow")
    state = Column(String(100), default="Uttar Pradesh")
    primary_crops = Column(String(255), nullable=True)
    notes = Column(Text, nullable=True)
    is_active = Column(Boolean, default=True, nullable=False)
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)

    procurements = relationship("ProcurementRecord", back_populates="farmer")


class QualityGrade(Base):
    __tablename__ = "quality_grades"

    id = Column(Integer, primary_key=True, index=True)
    code = Column(String(20), unique=True, nullable=False)
    name = Column(String(80), nullable=False)
    description = Column(String(255), nullable=True)
    price_multiplier = Column(Float, default=1.0, nullable=False)


class ProcurementRecord(Base):
    __tablename__ = "procurement_records"

    id = Column(Integer, primary_key=True, index=True)
    farmer_id = Column(Integer, ForeignKey("farmers.id", ondelete="RESTRICT"), nullable=False, index=True)
    warehouse_id = Column(Integer, ForeignKey("warehouses.id", ondelete="RESTRICT"), nullable=False, index=True)
    procurement_date = Column(Date, default=date.today, nullable=False)
    expected_delivery_date = Column(Date, nullable=True)
    transport_mode = Column(String(40), default="Farmer Self-Delivery")  # Farmer Self-Delivery | Company Pickup
    pickup_charge = Column(Float, default=0.0, nullable=False)
    total_payable = Column(Float, default=0.0, nullable=False)
    payment_status = Column(String(30), default="Pending", nullable=False)
    status = Column(String(30), default="Confirmed", nullable=False)  # Pending | Confirmed | Received
    notes = Column(Text, nullable=True)
    created_by_id = Column(Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)

    farmer = relationship("Farmer", back_populates="procurements")
    warehouse = relationship("Warehouse")
    items = relationship("ProcurementItem", back_populates="procurement", cascade="all, delete-orphan")


class ProcurementItem(Base):
    __tablename__ = "procurement_items"

    id = Column(Integer, primary_key=True, index=True)
    procurement_id = Column(Integer, ForeignKey("procurement_records.id", ondelete="CASCADE"), nullable=False, index=True)
    product_id = Column(Integer, ForeignKey("products.id", ondelete="RESTRICT"), nullable=False)
    quantity_offered = Column(Float, nullable=False)
    agreed_price = Column(Float, nullable=False)
    received_quantity = Column(Float, default=0.0, nullable=False)
    grade_a_qty = Column(Float, default=0.0, nullable=False)
    grade_a_rate = Column(Float, default=0.0, nullable=False)
    grade_b_qty = Column(Float, default=0.0, nullable=False)
    grade_b_rate = Column(Float, default=0.0, nullable=False)
    rejected_qty = Column(Float, default=0.0, nullable=False)
    payable_amount = Column(Float, default=0.0, nullable=False)
    quality_notes = Column(String(255), nullable=True)

    procurement = relationship("ProcurementRecord", back_populates="items")
    product = relationship("Product")


class BulkDiscountRule(Base):
    __tablename__ = "bulk_discount_rules"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(120), nullable=False)
    coupon_code = Column(String(40), unique=True, nullable=True, index=True)
    min_quantity_kg = Column(Float, nullable=False)
    discount_type = Column(String(20), default="percent", nullable=False)  # percent | fixed
    discount_percent = Column(Float, nullable=False)  # holds % or fixed INR value for compatibility
    product_id = Column(Integer, ForeignKey("products.id", ondelete="CASCADE"), nullable=True)
    applicable_role = Column(String(30), default="all", nullable=False)  # all | customer | b2b_shop
    valid_until = Column(Date, nullable=True)
    is_active = Column(Boolean, default=True, nullable=False)
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)

    product = relationship("Product")


class Order(Base):
    __tablename__ = "orders"

    id = Column(Integer, primary_key=True, index=True)
    order_number = Column(String(40), unique=True, index=True, nullable=False)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="RESTRICT"), nullable=False, index=True)
    order_type = Column(String(20), default="b2c", nullable=False, index=True)  # b2c | b2b
    warehouse_id = Column(Integer, ForeignKey("warehouses.id", ondelete="RESTRICT"), nullable=True)
    delivery_address = Column(Text, nullable=False)  # JSON string
    subtotal = Column(Float, nullable=False)
    discount_amount = Column(Float, default=0.0, nullable=False)
    delivery_charge = Column(Float, default=0.0, nullable=False)
    delivery_option = Column(String(40), default="Standard Delivery (Demo)", nullable=False)
    delivery_status = Column(String(60), default="Not Operational (Prototype)", nullable=False)
    total_amount = Column(Float, nullable=False)
    status = Column(String(40), default="Pending Payment", nullable=False, index=True)
    payment_status = Column(String(30), default="Pending", nullable=False)
    notes = Column(Text, nullable=True)
    hidden_by_customer = Column(Boolean, default=False, nullable=False)
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False, index=True)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow, nullable=False)

    user = relationship("User", back_populates="orders")
    warehouse = relationship("Warehouse")
    items = relationship("OrderItem", back_populates="order", cascade="all, delete-orphan")
    payments = relationship("Payment", back_populates="order", cascade="all, delete-orphan")
    delivery_assignment = relationship("DeliveryAssignment", back_populates="order", uselist=False, cascade="all, delete-orphan")


class OrderItem(Base):
    __tablename__ = "order_items"

    id = Column(Integer, primary_key=True, index=True)
    order_id = Column(Integer, ForeignKey("orders.id", ondelete="CASCADE"), nullable=False, index=True)
    product_id = Column(Integer, ForeignKey("products.id", ondelete="RESTRICT"), nullable=False)
    product_name = Column(String(140), nullable=False)
    quantity_kg = Column(Float, nullable=False)
    unit_price = Column(Float, nullable=False)
    discount_percent = Column(Float, default=0.0, nullable=False)
    discount_amount = Column(Float, default=0.0, nullable=False)
    line_total = Column(Float, nullable=False)

    order = relationship("Order", back_populates="items")
    product = relationship("Product")


class Payment(Base):
    __tablename__ = "payments"

    id = Column(Integer, primary_key=True, index=True)
    order_id = Column(Integer, ForeignKey("orders.id", ondelete="CASCADE"), nullable=False, index=True)
    amount = Column(Float, nullable=False)
    currency = Column(String(10), default="INR", nullable=False)
    payment_method = Column(String(50), default="UPI QR (Demo)", nullable=False)
    provider = Column(String(40), default="demo_simulator", nullable=False)
    transaction_ref = Column(String(100), unique=True, nullable=False)
    status = Column(String(30), default="Pending", nullable=False)
    failure_reason = Column(String(255), nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)

    order = relationship("Order", back_populates="payments")


class DeliveryAssignment(Base):
    __tablename__ = "delivery_assignments"

    id = Column(Integer, primary_key=True, index=True)
    order_id = Column(Integer, ForeignKey("orders.id", ondelete="CASCADE"), unique=True, nullable=False)
    delivery_partner_id = Column(Integer, ForeignKey("delivery_partners.id", ondelete="RESTRICT"), nullable=False, index=True)
    status = Column(String(40), default="Assigned", nullable=False)
    assigned_at = Column(DateTime, default=datetime.utcnow, nullable=False)
    accepted_at = Column(DateTime, nullable=True)
    picked_up_at = Column(DateTime, nullable=True)
    out_for_delivery_at = Column(DateTime, nullable=True)
    delivered_at = Column(DateTime, nullable=True)
    failed_at = Column(DateTime, nullable=True)
    failure_reason = Column(String(255), nullable=True)
    notes = Column(String(255), nullable=True)

    order = relationship("Order", back_populates="delivery_assignment")
    partner = relationship("DeliveryPartner", back_populates="assignments")


class MandiPriceHistory(Base):
    __tablename__ = "mandi_price_history"

    id = Column(Integer, primary_key=True, index=True)
    commodity = Column(String(120), nullable=False, index=True)
    state = Column(String(100), default="Uttar Pradesh", nullable=False)
    district = Column(String(100), default="Lucknow", nullable=False)
    mandi_name = Column(String(140), nullable=False)
    min_price = Column(Float, nullable=False)  # per kg
    max_price = Column(Float, nullable=False)  # per kg
    modal_price = Column(Float, nullable=False)  # per kg
    price_date = Column(Date, nullable=False, index=True)
    is_sample = Column(Boolean, default=True, nullable=False)
    source = Column(String(80), default="Sample Benchmark Data", nullable=False)
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)


class PlatformSetting(Base):
    __tablename__ = "platform_settings"

    id = Column(Integer, primary_key=True, index=True)
    key = Column(String(80), unique=True, nullable=False, index=True)
    value = Column(String(255), nullable=False)
    description = Column(String(255), nullable=True)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow, nullable=False)


class CartItem(Base):
    __tablename__ = "cart_items"
    __table_args__ = (UniqueConstraint("user_id", "product_id", name="uq_user_cart_product"),)

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    product_id = Column(Integer, ForeignKey("products.id", ondelete="CASCADE"), nullable=False)
    quantity_kg = Column(Float, default=1.0, nullable=False)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow, nullable=False)

    product = relationship("Product")


class UploadedImage(Base):
    __tablename__ = "uploaded_images"

    id = Column(Integer, primary_key=True, index=True)
    filename = Column(String(120), unique=True, nullable=False, index=True)
    content_type = Column(String(80), nullable=False)
    data = Column(LargeBinary(length=16 * 1024 * 1024), nullable=False)
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)
