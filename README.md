# Farm to Home — Full-Stack Agricultural Marketplace

A complete B.Tech college mini-project implementing a full-stack agricultural marketplace connecting local farmers (via phone-coordinated procurement) to B2C households and B2B kirana/restaurant shops, with warehouse inventory management, automatic bulk discounts, simulated payments, hyperlocal delivery tracking, and Mandi Price Intelligence.

---

## Tech Stack

- **Frontend:** React 19, Vite, Tailwind CSS v4, React Router, Lucide React, Recharts
- **Backend:** Python 3.12, FastAPI, SQLAlchemy, Pydantic, JWT (`python-jose`), `passlib` (`bcrypt`)
- **Database:** MySQL 8.0 (`pymysql`)

---

## Project Structure

```text
farm-to-home/
├── backend/
│   ├── app/
│   │   ├── main.py              # FastAPI app, CORS, router registration, DB init + seed
│   │   ├── config.py            # Environment settings
│   │   ├── database.py          # SQLAlchemy engine & session
│   │   ├── models.py            # Normalized MySQL tables
│   │   ├── schemas.py           # Pydantic request/response schemas
│   │   ├── auth.py              # JWT & role-based authorization
│   │   ├── seed.py              # Initial demo data & Lucknow sample prices
│   │   ├── routers/             # Modular REST API routers
│   │   └── services/            # Discount, inventory, payment, mandi services
│   ├── .env.example
│   └── requirements.txt
├── frontend/
│   ├── public/images/           # Local hero & product photography
│   ├── src/
│   │   ├── api/client.js        # Fetch wrapper with Bearer token
│   │   ├── context/             # AuthContext, CartContext, ToastContext
│   │   ├── components/          # Navbar, Footer, ProductCard, Modal
│   │   └── pages/               # Home, Shop, Cart/Checkout, Orders, Delivery, Admin
│   └── package.json
├── .gitignore
└── README.md
```

---

## Demo Credentials (Prototype Authentication)

> **Note:** This project uses **demo authentication** for college prototype evaluation. Any syntactically valid `@gmail.com` address can register as a Customer, B2B Shop, or Delivery Partner (public registration never grants Admin access).

| Role | Email | Password | Portal |
| :--- | :--- | :--- | :--- |
| **Admin** | `admin@gmail.com` | `Admin@123` | `/admin` |
| **Customer (B2C)** | `customer@gmail.com` | `Customer@123` | `/shop`, `/orders` |
| **B2B Shop** | `b2bshop@gmail.com` | `B2BShop@123` | `/shop`, `/orders` |

---

## Replacing the UPI QR Image

To display your own UPI QR image in the simulated payment modal:
1. Save your QR image as `upi-qr.png` inside:
   `farm-to-home/frontend/public/images/qr/upi-qr.png`
2. Until that file is added, the checkout modal displays a `"QR Image Will Be Added"` placeholder.
3. **Note:** In this college prototype, the QR image is display-only and does not automatically verify bank transactions.

---

## Setup & Running Locally

### 1. MySQL Database
Ensure MySQL 8.0 is running on `localhost:3306` and create the database:
```sql
CREATE DATABASE IF NOT EXISTS farm_to_home CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
```

### 2. Backend (FastAPI)
```bash
cd farm-to-home/backend
cp .env.example .env   # Update DATABASE_URL if your MySQL root has a password
python -m venv .venv
.venv\Scripts\activate # On Windows
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8001
```
- Swagger API Docs: `http://127.0.0.1:8001/docs`

### 3. Frontend (React + Vite)
```bash
cd farm-to-home/frontend
npm install
npm run dev
```
- App URL: `http://localhost:5173`

---

## Deployment Guide (GitHub + Persistent MySQL + Render + Vercel)

### 1. Upload to GitHub (Manual)
Verify `.env` and `.mysql_data/` are ignored by `.gitignore`, then initialize and push from `farm-to-home/`:
```bash
git init
git add .
git commit -m "Farm to Home full-stack marketplace"
git branch -M main
git remote add origin https://github.com/<your-username>/<your-repo>.git
git push -u origin main
```

### 2. Persistent Hosted MySQL Database
Create a managed MySQL 8.0 database (e.g., **Aiven for MySQL**, **Railway MySQL**, or **TiDB Cloud**) and copy its connection string in SQLAlchemy format:
```text
mysql+pymysql://<user>:<password>@<host>:<port>/farm_to_home
```

### 3. Backend Deployment on Render
1. In Render, click **New + → Web Service** (or use `render.yaml` Blueprint).
2. Connect your GitHub repository and set **Root Directory** to `backend`.
3. **Build Command:** `pip install -r requirements.txt`
4. **Start Command:** `uvicorn app.main:app --host 0.0.0.0 --port $PORT`
5. **Health Check Path:** `/api/health`
6. Set Environment Variables in Render:
   - `DATABASE_URL` = your persistent MySQL URL
   - `SECRET_KEY` = strong random secret
   - `CORS_ALLOWED_ORIGINS` = `https://<your-vercel-app>.vercel.app`
   - `MANDI_PROVIDER` = `mandibhavaajka`
   - `MANDI_API_KEY` = your MandiBhavAajKa API key
   - `MANDI_API_BASE_URL` = `https://mandibhavaajka.com/api/v1`

### 4. Frontend Deployment on Vercel
1. In Vercel, click **Add New → Project** and import the same GitHub repository.
2. Set **Root Directory** to `frontend` (`vercel.json` is already configured for SPA rewrites).
3. Add Environment Variable:
   - `VITE_API_BASE_URL` = `https://<your-render-service>.onrender.com`
4. Deploy and verify `https://<your-vercel-app>.vercel.app` connects to Render `/api/health`.

- **Unified B2C & B2B Marketplace:** 22 seeded products (15 vegetables + 7 grains & pulses) with category filtering, search, price sorting, and minimum ₹150 B2C order enforcement.
- **Automatic Bulk Discounts:** Backend-validated quantity tiers (default 20 kg → 5%, 30 kg → 8%, 50 kg → 12%), editable in Admin.
- **Farmer Procurement & Quality Grading:** Admin logs phone-coordinated procurements with Grade A, Grade B, and Rejected quantities, pickup charges, and farmer payment status.
- **Warehouse & Inventory Management:** Multi-hub stock tracking (`LKO-GOMTI`, `LKO-ALAM`), nearest-warehouse fulfillment, stock reservation on order confirmation, release on cancellation/failure, and inter-warehouse transfers.
- **Completely Simulated Payment System:** 4 demo methods (UPI QR Payment, Debit Card Demo, Credit Card Demo, Net Banking Demo) with no external payment gateway APIs or keys. Card numbers and CVVs are never stored.
- **Delivery Option (Prototype UI Only):** Checkout lets customers choose `Standard Delivery (Demo)` or `Warehouse Pickup`, and Admin configures delivery charges in Delivery Settings. Physical delivery dispatch and live GPS tracking are not operational.
- **SEO & Performance:** Per-route meta tags, Open Graph, `Product` & `Organization` JSON-LD, `robots.txt`, `sitemap.xml`, route-based `React.lazy()` code splitting, and compressed local product imagery.
- **Mandi Price Intelligence:** AGMARKNET (`data.gov.in`) integration interface with environment-variable API key support and clearly labelled sample fallback data.
- **Analysis & Reports:** Recharts visualizations (Daily Sales, B2B vs B2C, Top Products, Warehouse Stock, Procurement, Order Status) with automated DB-derived insights.
