import json
from datetime import datetime, date, timedelta
from sqlalchemy.orm import Session
from app.models import (
    User, Customer, B2BShop, DeliveryPartner, Address,
    Category, Warehouse, Product, Inventory, Farmer, QualityGrade,
    ProcurementRecord, ProcurementItem, BulkDiscountRule,
    Order, OrderItem, Payment, DeliveryAssignment,
    MandiPriceHistory, PlatformSetting,
)
from app.auth import hash_password


def seed_database(db: Session) -> None:
    if db.query(User).first():
        return

    # 1. Platform Settings
    settings_data = [
        ("min_order_amount", "150", "Minimum B2C customer order value in INR"),
        ("default_delivery_charge", "30", "Standard hyperlocal delivery fee in INR"),
        ("free_delivery_threshold", "500", "B2C order value for free delivery in INR"),
    ]
    for k, v, desc in settings_data:
        db.add(PlatformSetting(key=k, value=v, description=desc))

    # 2. Quality Grades
    grades = [
        QualityGrade(code="GRADE_A", name="Grade A (Premium)", description="Fresh, uniform size, zero blemishes", price_multiplier=1.05),
        QualityGrade(code="GRADE_B", name="Grade B (Standard)", description="Good quality, minor size/shape variation", price_multiplier=0.85),
        QualityGrade(code="REJECTED", name="Rejected", description="Damaged or spoiled, not accepted into stock", price_multiplier=0.0),
    ]
    db.add_all(grades)

    # 3. Demo Users
    admin_user = User(
        name="Prince Mishra (Admin)",
        email="admin@gmail.com",
        password_hash=hash_password("Admin@123"),
        role="admin",
        phone="9876543210",
    )
    cust_user = User(
        name="Aarav Sharma",
        email="customer@gmail.com",
        password_hash=hash_password("Customer@123"),
        role="customer",
        phone="9811223344",
    )
    b2b_user = User(
        name="Ramesh Gupta",
        email="b2bshop@gmail.com",
        password_hash=hash_password("B2BShop@123"),
        role="b2b_shop",
        phone="9822334455",
    )
    del1_user = User(
        name="Vikram Verma",
        email="delivery1@gmail.com",
        password_hash=hash_password("Delivery@123"),
        role="delivery_partner",
        phone="9833445566",
    )
    del2_user = User(
        name="Suresh Yadav",
        email="delivery2@gmail.com",
        password_hash=hash_password("Delivery@123"),
        role="delivery_partner",
        phone="9844556677",
    )
    db.add_all([admin_user, cust_user, b2b_user, del1_user, del2_user])
    db.flush()

    db.add(Customer(user_id=cust_user.id, preferred_city="Lucknow"))
    db.add(B2BShop(user_id=b2b_user.id, shop_name="Gupta Kirana & Fresh Mart", gst_number="09AABCU9603R1ZM", business_type="Supermarket / Kirana"))
    dp1 = DeliveryPartner(user_id=del1_user.id, vehicle_type="Cargo Three-Wheeler", vehicle_number="UP32-FT-4012", service_area="Gomti Nagar & Indira Nagar", partner_network="Hyperlocal Fleet (Porter-style)")
    dp2 = DeliveryPartner(user_id=del2_user.id, vehicle_type="Two-Wheeler", vehicle_number="UP32-FT-8821", service_area="Alambagh & Hazratganj", partner_network="Express Fleet (Shadowfax-style)")
    db.add_all([dp1, dp2])
    db.flush()

    db.add_all([
        Address(user_id=cust_user.id, label="Home", full_name="Aarav Sharma", phone="9811223344", address_line="4/112 Vibhuti Khand, Gomti Nagar", landmark="Near Lohia Park", city="Lucknow", state="Uttar Pradesh", pincode="226010", is_default=True),
        Address(user_id=b2b_user.id, label="Shop", full_name="Ramesh Gupta", phone="9822334455", address_line="Shop 14, Tedhi Pulia Sabzi Market", landmark="Opposite Metro Pillar 42", city="Lucknow", state="Uttar Pradesh", pincode="226022", is_default=True),
    ])

    # 4. Categories
    cat_veg = Category(name="Fresh Vegetables", slug="fresh-vegetables", description="Farm-fresh seasonal vegetables harvested daily from Lucknow & Barabanki farms", image_url="/images/products/tomato.jpg")
    cat_grains = Category(name="Grains & Pulses", slug="grains-and-pulses", description="Unpolished, nutrient-rich grains and dals sourced directly from farmers", image_url="/images/products/toor-dal.jpg")
    db.add_all([cat_veg, cat_grains])
    db.flush()

    # 5. Warehouses
    wh1 = Warehouse(name="Gomti Nagar Central Hub", code="LKO-GOMTI", city="Lucknow", state="Uttar Pradesh", address="Plot 18, Transport Nagar, Gomti Nagar Extension", pincode="226010", latitude=26.8467, longitude=80.9462)
    wh2 = Warehouse(name="Alambagh South Hub", code="LKO-ALAM", city="Lucknow", state="Uttar Pradesh", address="Sector B, Kanpur Road, Alambagh", pincode="226005", latitude=26.8124, longitude=80.8965)
    db.add_all([wh1, wh2])
    db.flush()

    # 6. Products (15 Vegetables + 7 Grains & Pulses) - Plausible Lucknow demo market prices
    products_spec = [
        # Vegetables
        (cat_veg.id, "Tomato", "tomato", "Juicy red desi tomatoes harvested fresh from Barabanki farms.", "/images/products/tomato.jpg", 32.0, 26.0, 22.0, True, 240, 160),
        (cat_veg.id, "Potato", "potato", "Clean, thin-skinned farm potatoes ideal for daily cooking.", "/images/products/potato.jpg", 24.0, 19.0, 16.0, True, 450, 320),
        (cat_veg.id, "Onion", "onion", "Crisp, pungent red onions cured naturally for longer shelf life.", "/images/products/onion.jpg", 36.0, 30.0, 26.0, True, 380, 250),
        (cat_veg.id, "Carrot", "carrot", "Sweet, crunchy red-orange carrots rich in beta-carotene.", "/images/products/carrot.jpg", 42.0, 34.0, 28.0, False, 150, 90),
        (cat_veg.id, "Cauliflower", "cauliflower", "Tight, milky-white cauliflower heads free from chemical sprays.", "/images/products/cauliflower.jpg", 38.0, 30.0, 25.0, True, 140, 100),
        (cat_veg.id, "Cabbage", "cabbage", "Fresh green cabbage with crisp, tightly packed leaves.", "/images/products/cabbage.jpg", 26.0, 20.0, 16.0, False, 160, 110),
        (cat_veg.id, "Brinjal", "brinjal", "Glossy purple brinjals tender and great for bharta or curries.", "/images/products/brinjal.jpg", 34.0, 27.0, 22.0, False, 130, 85),
        (cat_veg.id, "Lady Finger", "lady-finger", "Tender green bhindi picked young for crisp stir-fries.", "/images/products/lady-finger.jpg", 46.0, 38.0, 32.0, True, 110, 75),
        (cat_veg.id, "Cucumber", "cucumber", "Cool, hydrating desi cucumbers for salads and raita.", "/images/products/cucumber.jpg", 30.0, 24.0, 19.0, False, 145, 95),
        (cat_veg.id, "Spinach", "spinach", "Iron-rich tender palak leaves washed and bundled fresh.", "/images/products/spinach.jpg", 28.0, 22.0, 18.0, False, 80, 50),
        (cat_veg.id, "Green Peas", "green-peas", "Sweet, plump green matar pods sourced at peak ripeness.", "/images/products/green-peas.jpg", 58.0, 48.0, 42.0, True, 95, 18),  # Low stock in wh2
        (cat_veg.id, "Capsicum", "capsicum", "Crisp green bell peppers with vibrant aroma.", "/images/products/capsicum.jpg", 54.0, 45.0, 38.0, False, 85, 60),
        (cat_veg.id, "Green Chilli", "green-chilli", "Spicy, aromatic green chillies handpicked daily.", "/images/products/green-chilli.jpg", 64.0, 52.0, 44.0, False, 45, 30),
        (cat_veg.id, "Beetroot", "beetroot", "Deep crimson beetroots packed with natural nitrates and sweetness.", "/images/products/beetroot.jpg", 40.0, 32.0, 26.0, False, 75, 45),
        (cat_veg.id, "Radish", "radish", "Crisp white mooli with fresh tender greens.", "/images/products/radish.jpg", 24.0, 18.0, 14.0, False, 90, 55),
        # Grains & Pulses
        (cat_grains.id, "Wheat", "wheat", "Whole Sharbati wheat grains cleaned and ready for milling.", "/images/products/wheat.jpg", 34.0, 28.0, 25.0, True, 600, 400),
        (cat_grains.id, "Rice", "rice", "Aged aromatic Basmati & Sona Masoori rice directly from mills.", "/images/products/rice.jpg", 62.0, 52.0, 46.0, True, 520, 350),
        (cat_grains.id, "Toor Dal", "toor-dal", "Unpolished arhar/toor dal with rich protein and natural taste.", "/images/products/toor-dal.jpg", 138.0, 122.0, 110.0, True, 220, 150),
        (cat_grains.id, "Moong Dal", "moong-dal", "Split yellow moong dal, light on digestion and quick to cook.", "/images/products/moong-dal.jpg", 118.0, 102.0, 92.0, False, 180, 120),
        (cat_grains.id, "Chana Dal", "chana-dal", "Nutty split Bengal gram ideal for dals and snacks.", "/images/products/chana-dal.jpg", 88.0, 76.0, 68.0, False, 210, 140),
        (cat_grains.id, "Masoor Dal", "masoor-dal", "Red lentils rich in protein and iron, cooks in minutes.", "/images/products/masoor-dal.jpg", 96.0, 84.0, 74.0, False, 175, 115),
        (cat_grains.id, "Urad Dal", "urad-dal", "Premium split black gram for dal makhani and batters.", "/images/products/urad-dal.jpg", 128.0, 112.0, 98.0, False, 140, 14),  # Low stock in wh2
    ]

    product_objs = []
    for cat_id, name, slug, desc, img, sell_p, mandi_p, farm_p, featured, s1, s2 in products_spec:
        p = Product(
            category_id=cat_id,
            name=name,
            slug=slug,
            description=desc,
            image_url=img,
            unit="kg",
            selling_price=sell_p,
            mandi_benchmark_price=mandi_p,
            farmer_purchase_price=farm_p,
            grade_a_price=round(farm_p * 1.05, 2),
            grade_b_price=round(farm_p * 0.85, 2),
            is_available=True,
            is_featured=featured,
        )
        db.add(p)
        db.flush()
        product_objs.append(p)

        db.add(Inventory(product_id=p.id, warehouse_id=wh1.id, stock_received=s1, available_stock=s1, stock_sold=round(s1 * 0.25, 1), low_stock_threshold=20.0))
        db.add(Inventory(product_id=p.id, warehouse_id=wh2.id, stock_received=s2, available_stock=s2, stock_sold=round(s2 * 0.2, 1), low_stock_threshold=20.0))

    # 7. Bulk Discount Rules
    db.add_all([
        BulkDiscountRule(name="20 kg+ Bulk Saver (5%)", min_quantity_kg=20.0, discount_percent=5.0, applicable_role="all", is_active=True),
        BulkDiscountRule(name="30 kg+ Wholesale Tier (8%)", min_quantity_kg=30.0, discount_percent=8.0, applicable_role="all", is_active=True),
        BulkDiscountRule(name="50 kg+ Super Bulk (12%)", min_quantity_kg=50.0, discount_percent=12.0, applicable_role="all", is_active=True),
    ])

    # 8. Farmers & Procurement Records
    f1 = Farmer(name="Ramkripal Maurya", phone="9415011223", village="Deva Sharif", district="Barabanki", primary_crops="Tomato, Potato, Onion")
    f2 = Farmer(name="Harikesh Singh", phone="9415022334", village="Malihabad", district="Lucknow", primary_crops="Cauliflower, Spinach, Peas")
    f3 = Farmer(name="Dinesh Lodhi", phone="9415033445", village="Mohanlalganj", district="Lucknow", primary_crops="Wheat, Rice, Toor Dal")
    f4 = Farmer(name="Mahesh Chauhan", phone="9415044556", village="Bakshi Ka Talab", district="Lucknow", primary_crops="Brinjal, Lady Finger, Capsicum")
    db.add_all([f1, f2, f3, f4])
    db.flush()

    tomato = product_objs[0]
    potato = product_objs[1]
    onion = product_objs[2]
    wheat = product_objs[15]
    rice = product_objs[16]
    toor = product_objs[17]

    # Sample procurement with Grade A, B, Rejected
    proc1 = ProcurementRecord(
        farmer_id=f1.id,
        warehouse_id=wh1.id,
        procurement_date=date.today() - timedelta(days=2),
        expected_delivery_date=date.today() - timedelta(days=2),
        transport_mode="Company Pickup",
        pickup_charge=250.0,
        total_payable=round(70 * 23.1 + 25 * 18.7 - 250.0, 2),
        payment_status="Paid",
        status="Received",
        notes="100 kg tomatoes graded at Gomti Nagar Hub",
        created_by_id=admin_user.id,
    )
    db.add(proc1)
    db.flush()
    db.add(ProcurementItem(
        procurement_id=proc1.id,
        product_id=tomato.id,
        quantity_offered=100,
        agreed_price=22.0,
        received_quantity=100,
        grade_a_qty=70,
        grade_a_rate=23.1,
        grade_b_qty=25,
        grade_b_rate=18.7,
        rejected_qty=5,
        payable_amount=round(70 * 23.1 + 25 * 18.7, 2),
        quality_notes="70 kg Grade A, 25 kg Grade B, 5 kg bruised rejected",
    ))

    proc2 = ProcurementRecord(
        farmer_id=f3.id,
        warehouse_id=wh1.id,
        procurement_date=date.today() - timedelta(days=1),
        expected_delivery_date=date.today() - timedelta(days=1),
        transport_mode="Farmer Self-Delivery",
        pickup_charge=0.0,
        total_payable=round(280 * 26.25 + 90 * 115.5, 2),
        payment_status="Partially Paid",
        status="Received",
        notes="Sharbati Wheat and Unpolished Toor Dal batch",
        created_by_id=admin_user.id,
    )
    db.add(proc2)
    db.flush()
    db.add_all([
        ProcurementItem(
            procurement_id=proc2.id, product_id=wheat.id, quantity_offered=300, agreed_price=25.0,
            received_quantity=300, grade_a_qty=280, grade_a_rate=26.25, grade_b_qty=15, grade_b_rate=21.25, rejected_qty=5,
            payable_amount=round(280 * 26.25 + 15 * 21.25, 2), quality_notes="Clean dry grain",
        ),
        ProcurementItem(
            procurement_id=proc2.id, product_id=toor.id, quantity_offered=100, agreed_price=110.0,
            received_quantity=100, grade_a_qty=90, grade_a_rate=115.5, grade_b_qty=10, grade_b_rate=93.5, rejected_qty=0,
            payable_amount=round(90 * 115.5 + 10 * 93.5, 2), quality_notes="Zero rejection",
        ),
    ])

    # 9. Demo Orders across the last 5 days for rich analytics
    cust_addr = json.dumps({"full_name": "Aarav Sharma", "phone": "9811223344", "address_line": "4/112 Vibhuti Khand, Gomti Nagar", "city": "Lucknow", "pincode": "226010"})
    b2b_addr = json.dumps({"full_name": "Ramesh Gupta", "phone": "9822334455", "address_line": "Shop 14, Tedhi Pulia Sabzi Market", "city": "Lucknow", "pincode": "226022"})

    demo_orders = [
        ("FTH-20261210-DEMO01", cust_user.id, "b2c", wh1.id, cust_addr, 340.0, 0.0, 30.0, 370.0, "Delivered", "Succeeded", 4, dp1.id, "Delivered", [(tomato, 5, 32.0, 0), (potato, 5, 24.0, 0), (onion, 2, 36.0, 0)]),
        ("FTH-20261211-DEMO02", b2b_user.id, "b2b", wh1.id, b2b_addr, 2880.0, 288.0, 0.0, 2592.0, "Delivered", "Succeeded", 3, dp1.id, "Delivered", [(potato, 50, 24.0, 12), (onion, 30, 36.0, 8), (tomato, 20, 32.0, 5)]),
        ("FTH-20261212-DEMO03", cust_user.id, "b2c", wh2.id, cust_addr, 646.0, 0.0, 0.0, 646.0, "Out for Delivery", "Succeeded", 2, dp2.id, "Out for Delivery", [(toor, 3, 138.0, 0), (wheat, 5, 34.0, 0), (tomato, 2, 32.0, 0)]),
        ("FTH-20261213-DEMO04", b2b_user.id, "b2b", wh1.id, b2b_addr, 3100.0, 155.0, 0.0, 2945.0, "Confirmed", "Succeeded", 1, None, None, [(rice, 50, 62.0, 5)]),
        ("FTH-20261214-DEMO05", cust_user.id, "b2c", wh1.id, cust_addr, 256.0, 0.0, 30.0, 286.0, "Ready for Pickup", "Succeeded", 0, dp1.id, "Assigned", [(tomato, 3, 32.0, 0), (toor, 1, 138.0, 0)]),
    ]

    for ord_no, uid, otype, wid, addr, sub, disc, dchg, tot, st, pst, days_ago, dpid, d_st, items_list in demo_orders:
        ts = datetime.utcnow() - timedelta(days=days_ago)
        o = Order(
            order_number=ord_no, user_id=uid, order_type=otype, warehouse_id=wid,
            delivery_address=addr, subtotal=sub, discount_amount=disc, delivery_charge=dchg,
            total_amount=tot, status=st, payment_status=pst, created_at=ts, updated_at=ts,
        )
        db.add(o)
        db.flush()
        for prod, qty, up, dpct in items_list:
            gross = round(qty * up, 2)
            damt = round(gross * dpct / 100.0, 2)
            db.add(OrderItem(
                order_id=o.id, product_id=prod.id, product_name=prod.name,
                quantity_kg=qty, unit_price=up, discount_percent=dpct,
                discount_amount=damt, line_total=round(gross - damt, 2),
            ))
        db.add(Payment(
            order_id=o.id, amount=tot, currency="INR", provider="demo_gateway",
            transaction_ref=f"DEMO-{ord_no}", status="Succeeded", created_at=ts,
        ))
        if dpid and d_st:
            db.add(DeliveryAssignment(
                order_id=o.id, delivery_partner_id=dpid, status=d_st,
                assigned_at=ts, delivered_at=ts if d_st == "Delivered" else None,
            ))

    # 10. Sample Mandi Price History (last 7 days, clearly marked as sample)
    mandi_commodities = [
        ("Tomato", "Uttar Pradesh", "Lucknow", "Dubagga Mandi", 22.0, 29.0, 26.0),
        ("Tomato", "Uttar Pradesh", "Barabanki", "Barabanki Mandi", 20.0, 27.0, 24.0),
        ("Potato", "Uttar Pradesh", "Lucknow", "Alambagh Mandi", 16.0, 22.0, 19.0),
        ("Onion", "Uttar Pradesh", "Lucknow", "Dubagga Mandi", 26.0, 34.0, 30.0),
        ("Wheat", "Uttar Pradesh", "Lucknow", "Naveen Galla Mandi", 25.0, 31.0, 28.0),
        ("Rice", "Uttar Pradesh", "Lucknow", "Naveen Galla Mandi", 46.0, 58.0, 52.0),
        ("Toor Dal", "Uttar Pradesh", "Kanpur", "Kanpur Galla Mandi", 112.0, 128.0, 122.0),
    ]
    for offset in range(6, -1, -1):
        d = date.today() - timedelta(days=offset)
        for comm, st, dist, mname, min_p, max_p, mod_p in mandi_commodities:
            # Slight daily variation for 7-day trend chart
            delta = ((offset % 3) - 1) * 1.0
            db.add(MandiPriceHistory(
                commodity=comm,
                state=st,
                district=dist,
                mandi_name=mname,
                min_price=round(min_p + delta, 2),
                max_price=round(max_p + delta, 2),
                modal_price=round(mod_p + delta, 2),
                price_date=d,
                is_sample=True,
                source="Sample Benchmark Data (AGMARKNET Placeholder)",
            ))

    db.commit()
