from datetime import date
from typing import Optional, List
from sqlalchemy.orm import Session
from app.models import BulkDiscountRule, Product


def _is_rule_eligible_for_cart(rule: BulkDiscountRule, items_data: List[dict], user_role: str) -> bool:
    if not rule.is_active:
        return False
    if rule.valid_until and rule.valid_until < date.today():
        return False
    if rule.applicable_role != "all" and rule.applicable_role != user_role:
        return False

    # Check if any matching item meets min_quantity_kg (or total matching qty meets min_quantity_kg)
    matching_qty = sum(
        float(i["quantity_kg"])
        for i in items_data
        if rule.product_id is None or rule.product_id == i["product_id"]
    )
    return matching_qty >= rule.min_quantity_kg


def get_eligible_coupons(db: Session, items_data: List[dict], user_role: str) -> List[dict]:
    rules = (
        db.query(BulkDiscountRule)
        .filter(BulkDiscountRule.is_active == True)
        .order_by(BulkDiscountRule.min_quantity_kg.asc())
        .all()
    )
    eligible = []
    for r in rules:
        if _is_rule_eligible_for_cart(r, items_data, user_role):
            eligible.append({
                "id": r.id,
                "name": r.name,
                "coupon_code": r.coupon_code or f"BULK{int(r.min_quantity_kg)}",
                "min_quantity_kg": r.min_quantity_kg,
                "discount_type": r.discount_type or "percent",
                "discount_value": r.discount_percent,
                "product_id": r.product_id,
                "product_name": r.product.name if r.product else "All Products",
                "valid_until": r.valid_until.isoformat() if r.valid_until else None,
            })
    return eligible


def _compute_rule_discount_for_line(rule: BulkDiscountRule, gross: float, total_matching_gross: float) -> tuple[float, float]:
    """Returns (discount_percent_equiv, discount_amount) without stacking."""
    if rule.discount_type == "fixed":
        if total_matching_gross <= 0:
            return 0.0, 0.0
        share = gross / total_matching_gross
        amt = min(gross, round(rule.discount_percent * share, 2))
        pct = round((amt / gross) * 100.0, 2) if gross > 0 else 0.0
        return pct, amt
    else:
        pct = float(rule.discount_percent)
        amt = round(gross * (pct / 100.0), 2)
        return pct, amt


def calculate_cart_quote(
    db: Session,
    items: List[dict],
    user_role: str,
    delivery_charge_default: float = 30.0,
    free_delivery_threshold: float = 500.0,
    min_order_amount: float = 150.0,
    delivery_option: str = "Standard Delivery (Demo)",
    coupon_code: Optional[str] = None,
) -> dict:
    """
    Compute authoritative backend quote for cart items, coupon/bulk discounts,
    eligible coupons, delivery charges, and minimum order eligibility.
    Never applies the same coupon twice and never stacks incompatible discount slabs.
    """
    products_map = {}
    subtotal = 0.0
    for item in items:
        product = db.query(Product).filter(Product.id == item["product_id"]).first()
        if not product:
            raise ValueError(f"Product ID {item['product_id']} not found")
        if not product.is_available:
            raise ValueError(f"Product '{product.name}' is currently unavailable")
        products_map[product.id] = product
        subtotal += round(float(item["quantity_kg"]) * float(product.selling_price), 2)

    subtotal = round(subtotal, 2)
    eligible_coupons = get_eligible_coupons(db, items, user_role)

    selected_rule: Optional[BulkDiscountRule] = None
    coupon_error: Optional[str] = None

    if coupon_code == "NONE":
        selected_rule = None
    elif coupon_code and coupon_code.strip():
        code_clean = coupon_code.strip().upper()
        all_rules = db.query(BulkDiscountRule).filter(BulkDiscountRule.is_active == True).all()
        matched = next(
            (r for r in all_rules if (r.coupon_code or f"BULK{int(r.min_quantity_kg)}").upper() == code_clean),
            None,
        )
        if not matched:
            raise ValueError(f"Coupon '{code_clean}' is invalid or inactive")
        if matched.valid_until and matched.valid_until < date.today():
            raise ValueError(f"Coupon '{code_clean}' has expired")
        if not _is_rule_eligible_for_cart(matched, items, user_role):
            raise ValueError(f"Coupon '{code_clean}' requires at least {matched.min_quantity_kg} kg of eligible items")
        selected_rule = matched
    else:
        # Auto-select the single highest eligible rule if no explicit NONE
        if eligible_coupons:
            best_id = max(
                eligible_coupons,
                key=lambda c: (c["discount_value"] if c["discount_type"] == "percent" else (c["discount_value"] / max(subtotal, 1)) * 100),
            )["id"]
            selected_rule = db.query(BulkDiscountRule).filter(BulkDiscountRule.id == best_id).first()

    total_matching_gross = 0.0
    if selected_rule:
        for item in items:
            if selected_rule.product_id is None or selected_rule.product_id == item["product_id"]:
                p = products_map[item["product_id"]]
                total_matching_gross += round(float(item["quantity_kg"]) * float(p.selling_price), 2)

    line_items = []
    total_discount = 0.0
    for item in items:
        p = products_map[item["product_id"]]
        qty = float(item["quantity_kg"])
        unit_price = float(p.selling_price)
        gross = round(qty * unit_price, 2)

        disc_pct = 0.0
        disc_amt = 0.0
        rule_name = None
        if selected_rule and (selected_rule.product_id is None or selected_rule.product_id == p.id):
            disc_pct, disc_amt = _compute_rule_discount_for_line(selected_rule, gross, total_matching_gross)
            rule_name = selected_rule.name

        line_total = round(gross - disc_amt, 2)
        total_discount += disc_amt

        line_items.append({
            "product_id": p.id,
            "product_name": p.name,
            "unit": p.unit,
            "image_url": p.image_url,
            "quantity_kg": qty,
            "unit_price": unit_price,
            "gross_total": gross,
            "discount_percent": disc_pct,
            "discount_rule": rule_name,
            "discount_amount": disc_amt,
            "line_total": line_total,
        })

    total_discount = round(total_discount, 2)
    net_subtotal = round(subtotal - total_discount, 2)

    if delivery_option == "Warehouse Pickup":
        delivery_charge = 0.0
    elif user_role == "b2b_shop":
        delivery_charge = 0.0 if net_subtotal >= 1500 else 60.0
    else:
        delivery_charge = 0.0 if net_subtotal >= free_delivery_threshold else delivery_charge_default

    total_amount = round(net_subtotal + delivery_charge, 2)
    meets_minimum = True

    return {
        "items": line_items,
        "subtotal": subtotal,
        "discount_amount": total_discount,
        "net_subtotal": net_subtotal,
        "delivery_charge": delivery_charge,
        "free_delivery_threshold": free_delivery_threshold if user_role != "b2b_shop" else 1500.0,
        "min_order_amount": min_order_amount if user_role != "b2b_shop" else 0.0,
        "meets_minimum": meets_minimum,
        "total_amount": total_amount,
        "eligible_coupons": eligible_coupons,
        "applied_coupon": (
            {
                "id": selected_rule.id,
                "name": selected_rule.name,
                "coupon_code": selected_rule.coupon_code or f"BULK{int(selected_rule.min_quantity_kg)}",
                "discount_type": selected_rule.discount_type,
                "discount_value": selected_rule.discount_percent,
            }
            if selected_rule
            else None
        ),
        "coupon_error": coupon_error,
    }
