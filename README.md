# Farm To Home

An online agricultural marketplace connecting farmers and customers through direct produce procurement, organized category storefronts, multi-warehouse inventory management, and mandi price intelligence.

---

## Live Demo and Resources

- **Live Website:** [https://farm-to-home-ten.vercel.app](https://farm-to-home-ten.vercel.app)
- **Backend API:** [https://farm-to-home-api.onrender.com](https://farm-to-home-api.onrender.com)
- **API Documentation (Swagger UI):** [https://farm-to-home-api.onrender.com/docs](https://farm-to-home-api.onrender.com/docs)

---

## Android APK Download

- **[Download Farm To Home Android APK (v1.0.0)](https://github.com/prince-code09/mini-project-/releases/download/v1.0.0/Farm-To-Home.apk)** (`com.prince.farmtohome` — Debug APK, 5.89 MB)
- **GitHub Release:** [v1.0.0 — Farm To Home Android App](https://github.com/prince-code09/mini-project-/releases/tag/v1.0.0)

---

## Key Features

- **Organized Agricultural Catalog:** Dedicated sections for **Fresh Vegetables**, **Wheat & Grains**, and **Pulses & Dals** with product photography, per-kilogram pricing, and live stock availability.
- **Fuzzy Search, Filtering & Sorting:** Instant client-side fuzzy product search (`Fuse.js`) with typo tolerance, category filtering, price sorting, and detailed product pages.
- **Account-Isolated Shopping Cart & Responsive Cart UI:** Persistent, per-customer cart synchronized with the backend database, a right-side slide-in mini-cart drawer on desktop, and a compact floating bottom cart bar on mobile and tablet.
- **Quantity-Based Coupons:** Backend-validated coupon eligibility and discount calculations based on cart quantities.
- **Delivery & Warehouse Pickup:** Configurable delivery fees, free-delivery thresholds, saved delivery addresses, and warehouse pickup selection.
- **Multiple Payment Options:** Checkout support for UPI, Debit Card, Credit Card, and Net Banking payment workflows with admin payment verification.
- **Role-Based Access Control:** Protected routes and server-side JWT authorization separating customer and administrative portals.
- **Mandi Price Intelligence:** Integration with external mandi rate APIs (including quintal-to-kilogram conversion) for comparing market rates and managing selling prices.

---

## Web Application

The Farm To Home web application is hosted on **Vercel** and structured around two dedicated portals backed by the FastAPI REST API:

- **Customer Portal:** Category-organized browsing (`Fresh Vegetables`, `Wheat & Grains`, `Pulses & Dals`), marketplace search/filters, product details, persistent shopping cart, coupon selection, checkout, order history, and customer profile management.
- **Admin Portal:** Operational modules for farmer records, procurement and quality grading, product catalogs and categories, multi-warehouse stock and transfers, customer orders, coupons, delivery settings, payment verification, mandi price intelligence, pricing management, user management, and analytics reports.
- **Technologies:** React 19, Vite 6, Tailwind CSS 4, React Router 7, Lucide React, Recharts, and Fuse.js.

---

## Android Application — Built with Capacitor

The Farm To Home Android application packages the existing React + Vite frontend into a native Android app (`com.prince.farmtohome`) using **Capacitor**:

- **Shared Frontend:** Uses the exact same React frontend from `frontend/`, built into static production assets (`dist/`) and bundled directly inside the APK (not a remote URL wrapper).
- **Shared Backend & Database:** Communicates directly with the deployed FastAPI backend (`https://farm-to-home-api.onrender.com`) and shares the same **TiDB Cloud** MySQL-compatible database as the web application.
- **Independent Builds:** Website deployments (Vercel) and Android APK builds (Capacitor + Gradle) are completely independent.

---

## Technology Stack

- **Frontend (Web):** React 19, Vite 6, Tailwind CSS 4, React Router 7, Lucide React, Recharts, Fuse.js
- **Backend:** Python 3.12, FastAPI, Uvicorn, SQLAlchemy, PyMySQL, Pydantic, Python-JOSE (JWT), Passlib / Bcrypt, HTTPX
- **Database:** TiDB Cloud (MySQL 8.0-compatible) / MySQL 8.0 (local development)
- **Android:** Capacitor (`@capacitor/core`, `@capacitor/cli`, `@capacitor/android`), Gradle, Android SDK
- **Deployment:** Vercel (Frontend), Render (Backend API), TiDB Cloud (Database)

---

## System Architecture

```text
Web Application (Vercel) ─┐
                          ├── FastAPI Backend (Render) ── TiDB Cloud
Android Application ──────┘
```

---

## Actual Project Structure

```text
farm-to-home/
├── backend/
│   ├── app/
│   │   ├── routers/          # REST API endpoints (auth, products, cart, orders, payments, mandi, admin)
│   │   ├── services/         # Business logic (discounts, inventory routing, mandi rates, payments)
│   │   ├── auth.py           # JWT & password hashing utilities
│   │   ├── config.py         # Application settings loaded from environment variables
│   │   ├── database.py       # SQLAlchemy engine & MySQL/TiDB TLS session management
│   │   ├── main.py           # FastAPI entry point & CORS configuration
│   │   ├── models.py         # SQLAlchemy database models
│   │   ├── schemas.py        # Pydantic request/response schemas
│   │   └── seed.py           # Initial catalog and reference data seeding
│   ├── .env.example          # Backend environment variable template
│   ├── requirements.txt      # Python dependencies
│   └── set_admin_password.py # Local CLI utility to set/reset the admin password
├── frontend/
│   ├── android/              # Native Android project generated via Capacitor
│   ├── public/
│   │   ├── images/           # Product photography and static assets
│   │   ├── robots.txt        # Search engine crawler directives
│   │   └── sitemap.xml       # Public route sitemap
│   ├── src/
│   │   ├── api/              # Fetch API client wrapper with caching & deduplication
│   │   ├── components/       # Reusable UI components (Navbar, ProductCard, MiniCartDrawer, MobileBottomCartBar, Skeleton, ErrorBoundary, Modal, Footer)
│   │   ├── context/          # React contexts (Auth, Cart, Toast)
│   │   ├── hooks/            # Custom hooks (SEO metadata)
│   │   └── pages/            # Customer pages and Admin Portal modules (`pages/admin/`)
│   ├── .env.example          # Frontend environment variable template
│   ├── capacitor.config.json # Capacitor configuration (`com.prince.farmtohome`)
│   ├── package.json          # Frontend dependencies and scripts
│   ├── vercel.json           # SPA rewrite & caching configuration
│   └── vite.config.js        # Vite & local API proxy configuration
├── .gitignore
├── render.yaml               # Backend deployment specification
└── README.md
```

---

## Frontend Setup

### Prerequisites
- **Node.js** (v18 or higher) and **npm**

```bash
cd frontend
npm install
```

Copy `frontend/.env.example` to `frontend/.env` when pointing to a separate backend host (`VITE_API_BASE_URL`), or leave unset locally to use the Vite proxy (`/api` → `http://127.0.0.1:8001`).

```bash
# Start local development server
npm run dev

# Build production bundle
npm run build
```

---

## Backend Setup

### Prerequisites
- **Python** (v3.10 or higher)
- **MySQL 8.0** or **TiDB Cloud**

```bash
cd backend
python -m venv .venv
```

Activate the virtual environment:
- **Windows (PowerShell):** `.\.venv\Scripts\Activate.ps1`
- **macOS / Linux:** `source .venv/bin/activate`

Install dependencies and start the server:
```bash
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8001
```

Copy `backend/.env.example` to `backend/.env` and configure `DATABASE_URL`, `DB_SSL_CA` (if using a local CA `.pem` file), `SECRET_KEY`, `CORS_ALLOWED_ORIGINS`, and optional `MANDI_API_KEY`.

---

## Android Build Instructions

From the `frontend/` directory:

1. **Build the production frontend targeting the deployed backend:**
   - **Windows (PowerShell):**
     ```powershell
     $env:VITE_API_BASE_URL="https://farm-to-home-api.onrender.com"
     npm run build
     ```
   - **macOS / Linux:**
     ```bash
     VITE_API_BASE_URL="https://farm-to-home-api.onrender.com" npm run build
     ```

2. **Sync the bundled web assets into the Android project:**
   ```bash
   npx cap sync android
   ```

3. **Open in Android Studio (optional):**
   ```bash
   npx cap open android
   ```

4. **Build the installable Debug APK via Gradle:**
   - **Windows (PowerShell):**
     ```powershell
     cd android
     .\gradlew assembleDebug
     ```
   - **macOS / Linux:**
     ```bash
     cd android
     ./gradlew assembleDebug
     ```
   The generated APK is located at `frontend/android/app/build/outputs/apk/debug/app-debug.apk`.

---

## Future Scope

- Automated payment gateway webhook integration for real-time settlement.
- Signed release APK keystore configuration for Play Store distribution.
- Live logistics dispatch and GPS-based order tracking.
- Automated SMS, email, and push notifications for order updates.
- Pincode-based geospatial routing for nearest-warehouse fulfillment.
