from collections import defaultdict
from datetime import datetime, timedelta
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session, selectinload
from app.database import get_db
from app.models import Order, Product, Inventory, ProcurementRecord, ProcurementItem, Warehouse, User
from app.auth import require_roles

router = APIRouter(prefix="/api/analytics", tags=["Analytics & Reports"])


@router.get("/dashboard")
def get_dashboard_overview(
    warehouse_id: int | None = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles("admin", "warehouse_manager")),
):
    scoped_wh_id = current_user.assigned_warehouse_id if current_user.role == "warehouse_manager" else warehouse_id

    oq = db.query(Order)
    iq = db.query(Inventory)
    pq = db.query(ProcurementItem).join(ProcurementRecord)

    if scoped_wh_id:
        oq = oq.filter(Order.warehouse_id == scoped_wh_id)
        iq = iq.filter(Inventory.warehouse_id == scoped_wh_id)
        pq = pq.filter(ProcurementRecord.warehouse_id == scoped_wh_id)

    orders = oq.all()
    valid_orders = [o for o in orders if o.status != "Cancelled"]
    total_sales = round(sum(o.total_amount for o in valid_orders if o.payment_status == "Succeeded"), 2)
    total_orders = len(orders)
    pending_orders = len([o for o in orders if o.status in {"Pending Payment", "Confirmed", "Processing"}])

    total_products = db.query(Product).count()
    inventories = iq.all()
    available_stock = round(sum(i.available_stock for i in inventories), 2)
    low_stock_count = len([i for i in inventories if i.available_stock <= i.low_stock_threshold])

    procurements = pq.all()
    procurement_qty = round(sum(p.received_quantity or p.quantity_offered for p in procurements), 2)

    return {
        "warehouse_id": scoped_wh_id,
        "total_sales": total_sales,
        "total_orders": total_orders,
        "total_products": total_products,
        "available_stock": available_stock,
        "low_stock_count": low_stock_count,
        "pending_orders": pending_orders,
        "procurement_quantity": procurement_qty,
    }


@router.get("/reports")
def get_full_reports(
    warehouse_id: int | None = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles("admin", "warehouse_manager")),
):
    scoped_wh_id = current_user.assigned_warehouse_id if current_user.role == "warehouse_manager" else warehouse_id
    oq = db.query(Order).options(selectinload(Order.items))
    if scoped_wh_id:
        oq = oq.filter(Order.warehouse_id == scoped_wh_id)
    orders = oq.all()
    paid_orders = [o for o in orders if o.payment_status == "Succeeded" and o.status != "Cancelled"]

    # Daily sales (last 7 days)
    today = datetime.utcnow().date()
    daily_map = {(today - timedelta(days=i)).isoformat(): 0.0 for i in range(6, -1, -1)}
    for o in paid_orders:
        d = o.created_at.date().isoformat()
        if d in daily_map:
            daily_map[d] = round(daily_map[d] + o.total_amount, 2)
    daily_sales = [{"date": k, "sales": v} for k, v in daily_map.items()]

    # Weekly & Monthly summary
    weekly_map = defaultdict(float)
    monthly_map = defaultdict(float)
    for o in paid_orders:
        wk = o.created_at.strftime("%Y-W%W")
        mo = o.created_at.strftime("%Y-%m")
        weekly_map[wk] = round(weekly_map[wk] + o.total_amount, 2)
        monthly_map[mo] = round(monthly_map[mo] + o.total_amount, 2)

    weekly_sales = [{"week": k, "sales": v} for k, v in sorted(weekly_map.items())]
    monthly_sales = [{"month": k, "sales": v} for k, v in sorted(monthly_map.items())]

    # Product-wise sales
    prod_sales = defaultdict(lambda: {"name": "", "quantity_kg": 0.0, "revenue": 0.0})
    for o in paid_orders:
        for item in o.items:
            prod_sales[item.product_id]["name"] = item.product_name
            prod_sales[item.product_id]["quantity_kg"] = round(prod_sales[item.product_id]["quantity_kg"] + item.quantity_kg, 2)
            prod_sales[item.product_id]["revenue"] = round(prod_sales[item.product_id]["revenue"] + item.line_total, 2)
    product_wise_sales = sorted(prod_sales.values(), key=lambda x: x["revenue"], reverse=True)[:10]

    # B2B vs B2C
    b2c_rev = round(sum(o.total_amount for o in paid_orders if o.order_type == "b2c"), 2)
    b2b_rev = round(sum(o.total_amount for o in paid_orders if o.order_type == "b2b"), 2)
    b2b_vs_b2c = [
        {"segment": "B2C Customers", "revenue": b2c_rev, "orders": len([o for o in paid_orders if o.order_type == "b2c"])},
        {"segment": "B2B Shops", "revenue": b2b_rev, "orders": len([o for o in paid_orders if o.order_type == "b2b"])},
    ]

    # Warehouse-wise stock
    warehouses = db.query(Warehouse).all()
    warehouse_stock = []
    for wh in warehouses:
        avail = round(sum(i.available_stock for i in wh.inventory_items), 2)
        reserved = round(sum(i.stock_reserved for i in wh.inventory_items), 2)
        warehouse_stock.append({"warehouse": wh.name, "available_kg": avail, "reserved_kg": reserved})

    # Procurement quantity by product
    proc_map = defaultdict(float)
    for item in db.query(ProcurementItem).all():
        name = item.product.name if item.product else f"Product #{item.product_id}"
        proc_map[name] = round(proc_map[name] + (item.received_quantity or item.quantity_offered), 2)
    procurement_chart = [{"product": k, "quantity_kg": v} for k, v in sorted(proc_map.items(), key=lambda x: x[1], reverse=True)[:8]]

    # Order status distribution
    status_counts = defaultdict(int)
    for o in orders:
        status_counts[o.status] += 1
    order_status_dist = [{"status": k, "count": v} for k, v in status_counts.items()]

    # Business insights derived from DB records
    low_stock_items = [
        f"{inv.product.name} ({inv.available_stock} kg at {inv.warehouse.code})"
        for inv in db.query(Inventory).all()
        if inv.available_stock <= inv.low_stock_threshold
    ]
    top_product = product_wise_sales[0] if product_wise_sales else None
    week_ago = datetime.utcnow() - timedelta(days=7)
    orders_this_week = len([o for o in orders if o.created_at >= week_ago])
    total_revenue = round(b2c_rev + b2b_rev, 2)
    b2b_share = round((b2b_rev / total_revenue * 100), 1) if total_revenue > 0 else 0.0

    insights = [
        f"Total verified revenue recorded is ₹{total_revenue:,.2f} across {len(paid_orders)} paid orders.",
        f"{orders_this_week} orders were received in the last 7 days.",
        (
            f"Top selling product is {top_product['name']} with {top_product['quantity_kg']} kg sold (₹{top_product['revenue']:,.2f})."
            if top_product
            else "No paid product sales recorded yet."
        ),
        (
            f"Low-stock alerts ({len(low_stock_items)}): " + ", ".join(low_stock_items[:4])
            if low_stock_items
            else "All warehouse inventory levels are currently above low-stock thresholds."
        ),
    ]

    return {
        "daily_sales": daily_sales,
        "weekly_sales": weekly_sales,
        "monthly_sales": monthly_sales,
        "product_wise_sales": product_wise_sales,
        "b2b_vs_b2c": b2b_vs_b2c,
        "warehouse_stock": warehouse_stock,
        "procurement_chart": procurement_chart,
        "order_status_distribution": order_status_dist,
        "insights": insights,
    }
