# Farm To Home

An online agricultural marketplace connecting farmers and customers through direct produce procurement, organized category storefronts, multi-warehouse inventory management, and mandi price intelligence.

## Live Website

- **[Visit Farm To Home](https://farm-to-home-ten.vercel.app/)**

---

## About the Project

**Farm To Home** is a full-stack agricultural marketplace platform built to streamline the supply chain between farmers and household customers. Farm produce is procured directly from farmers, graded for quality, stored across regional warehouses, and made available to customers through an intuitive web storefront.

---

## Project Overview

The platform is structured around two dedicated portals backed by a unified REST API and MySQL database:

- **Customer Portal:** Provides category-organized browsing for fresh vegetables, wheat and grains, and pulses and dals, along with account-isolated shopping carts, quantity-based coupon discounts, checkout, payment submission, and order lifecycle tracking.
- **Admin Portal:** Equips administrators with operational tools to manage farmer records, procurement and quality grading, product catalogs, warehouses, stock transfers, customer orders, coupons, payment verification, mandi price intelligence, pricing, users, and analytics reports.

---

## Key Features

- **Organized Agricultural Catalog:** Dedicated sections for **Fresh Vegetables**, **Wheat & Grains**, and **Pulses & Dals** with real product photography, per-kilogram pricing, and live stock availability.
- **Search, Filtering & Sorting:** Real-time product search, category filtering, price sorting, and individual product detail pages.
- **Account-Isolated Shopping Cart & Slide-In Mini-Cart:** Persistent, per-customer cart synchronized with the backend database, including a responsive slide-in mini-cart drawer.
- **Automatic & Selectable Quantity Coupons:** Backend-validated coupon eligibility and discount calculations based on cart quantities.
- **Delivery & Warehouse Pickup:** Configurable delivery fees, free-delivery thresholds, saved delivery addresses, and warehouse pickup selection.
- **Multiple Payment Options:** Checkout support for UPI QR, Debit Card, Credit Card, and Net Banking payment flows with admin payment verification.
- **Role-Based Access Control:** Protected routes and server-side JWT authorization separating customer and administrative portals.
- **Mandi Price Intelligence:** Integration with external mandi rate APIs (including quintal-to-kilogram conversion) for comparing market rates and managing selling prices.

---

## Customer Portal

- **Home & Marketplace (`/`, `/shop`):** Category-wise product showcase, search bar, category filters, and price sorting.
- **Product Details (`/product/:id`):** Detailed view with stock status, pricing, and quantity selection.
- **Slide-In Mini-Cart & Full Cart (`/cart`):** Instant quantity updates, item removal, eligible coupon selection, delivery option selection, and checkout.
- **Order History (`/orders`):** Real-time order and payment status tracking, eligible order cancellation, and customer-side history management.
- **Customer Profile (`/profile`):** Account details and saved delivery addresses.

---

## Admin Portal

- **Dashboard (`/admin/dashboard`):** Consolidated overview of sales, orders, inventory health, and warehouse metrics.
- **Farmers & Procurement:** Farmer directory, procurement logging, quality grading (Grade A, Grade B, Rejected), and payable tracking.
- **Catalog & Categories:** Create, edit, and manage products, images, availability, and categories.
- **Warehouses & Inventory:** Multi-warehouse stock tracking, stock adjustments, low-stock indicators, and inter-warehouse stock transfers.
- **Orders & Payments:** Order status management and manual verification of submitted customer payments.
- **Coupons & Delivery Settings:** Configure quantity-based coupons, delivery charges, and free-delivery thresholds.
- **Mandi Price Intelligence & Pricing Management:** Fetch mandi prices, compare with catalog prices, and update selling prices.
- **Analysis & Reports / User Management:** Sales, procurement, and inventory analytics charts along with role-based staff management.

---

## Technology Stack

### Frontend
- **React 19**
- **Vite 6**
- **Tailwind CSS 4**
- **React Router 7**
- **Lucide React** (icons)
- **Recharts** (analytics charts)

### Backend
- **Python**
- **FastAPI** & **Uvicorn**
- **SQLAlchemy** (ORM) & **PyMySQL**
- **Pydantic** & **Pydantic Settings**
- **Python-JOSE** (JWT) & **Passlib / Bcrypt** (password hashing)
- **HTTPX** (external API client)

### Database
- **MySQL 8.0**

---

## Project Folder Structure

```text
farm-to-home/
├── backend/
│   ├── app/
│   │   ├── routers/          # REST API endpoints (auth, products, cart, orders, payments, mandi, admin)
│   │   ├── services/         # Business logic (discounts, inventory routing, mandi rates, payments)
│   │   ├── auth.py           # JWT & password hashing utilities
│   │   ├── config.py         # Application settings loaded from environment variables
│   │   ├── database.py       # SQLAlchemy engine & MySQL session management
│   │   ├── main.py           # FastAPI entry point & CORS configuration
│   │   ├── models.py         # SQLAlchemy database models
│   │   ├── schemas.py        # Pydantic request/response schemas
│   │   └── seed.py           # Initial catalog and reference data seeding
│   ├── .env.example          # Backend environment variable template
│   └── requirements.txt      # Python dependencies
├── frontend/
│   ├── public/
│   │   ├── images/           # Product photography and static assets
│   │   ├── robots.txt        # Search engine crawler directives
│   │   └── sitemap.xml       # Public route sitemap
│   ├── src/
│   │   ├── api/              # Fetch API client wrapper
│   │   ├── components/       # Reusable UI components (Navbar, ProductCard, MiniCartDrawer, Modal, Footer)
│   │   ├── context/          # React contexts (Auth, Cart, Toast)
│   │   ├── hooks/            # Custom hooks (SEO metadata)
│   │   └── pages/            # Customer pages and Admin Portal modules (`pages/admin/`)
│   ├── .env.example          # Frontend environment variable template
│   ├── package.json          # Frontend dependencies and scripts
│   ├── vercel.json           # SPA rewrite configuration
│   └── vite.config.js        # Vite & local API proxy configuration
├── .gitignore
├── render.yaml               # Backend deployment specification
└── README.md
```

---

## Installation and Setup Instructions

### Prerequisites
- **Node.js** (v18 or higher) and **npm**
- **Python** (v3.10 or higher)
- **MySQL Server** (v8.0 or higher)

### 1. Create the MySQL Database
```sql
CREATE DATABASE farm_to_home;
```

### 2. Backend Installation
```bash
cd backend
python -m venv .venv
```

Activate the virtual environment:
- **Windows (PowerShell):**
  ```powershell
  .\.venv\Scripts\Activate.ps1
  ```
- **macOS / Linux:**
  ```bash
  source .venv/bin/activate
  ```

Install Python dependencies:
```bash
pip install -r requirements.txt
```

### 3. Frontend Installation
```bash
cd frontend
npm install
```

---

## Environment Variables Setup

Configure environment variables using the provided `.env.example` files. Do not commit `.env` files or secrets to version control.

### Backend (`backend/.env`)
Copy `backend/.env.example` to `backend/.env` and set the values for your environment:

| Variable | Description |
| --- | --- |
| `DATABASE_URL` | MySQL SQLAlchemy connection string (e.g., `mysql+pymysql://<user>:<host_port>/farm_to_home`) |
| `SECRET_KEY` | Cryptographic secret key used to sign JWT access tokens |
| `ACCESS_TOKEN_EXPIRE_MINUTES` | JWT expiration time in minutes |
| `CORS_ALLOWED_ORIGINS` | Comma-separated list of allowed production frontend origins |
| `FRONTEND_ORIGINS` | Comma-separated list of local frontend origins |
| `MANDI_PROVIDER` | Mandi price data provider identifier |
| `MANDI_API_KEY` | API key for external mandi price intelligence (optional) |
| `MANDI_API_BASE_URL` | Base URL for the mandi price API |

### Frontend (`frontend/.env`)
Copy `frontend/.env.example` to `frontend/.env` when connecting to a separate hosted backend:

| Variable | Description |
| --- | --- |
| `VITE_API_BASE_URL` | Deployed backend base URL without a trailing slash (omit in local development to use the Vite proxy) |

---

## Running Frontend and Backend Locally

### 1. Start the Backend Server
From the `backend/` directory (with the virtual environment activated):
```bash
uvicorn app.main:app --reload --port 8001
```
- Backend API: `http://127.0.0.1:8001`
- Swagger API Documentation: `http://127.0.0.1:8001/docs`

### 2. Start the Frontend Development Server
From the `frontend/` directory:
```bash
npm run dev
```
- Frontend Application: `http://localhost:5173` (configured in `vite.config.js` to proxy `/api` and `/uploads` requests to `http://127.0.0.1:8001`)

### 3. Production Frontend Build
```bash
cd frontend
npm run build
```

---

## Future Scope

- Automated payment gateway webhook integration for real-time settlement.
- Live logistics dispatch and GPS-based order tracking.
- Automated SMS and email notifications for order and procurement updates.
- Pincode-based geospatial routing for nearest-warehouse fulfillment.
- Historical crop price forecasting and seasonal demand analytics.
