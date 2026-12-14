import asyncio
import time
from datetime import datetime, timezone
from typing import Optional, Dict, Any, List
import httpx
from sqlalchemy.orm import Session
from app.config import settings
from app.models import MandiPriceHistory, Product

# In-memory TTL cache & rate-limit state (Free plan: 100 req/day, 1 req/sec)
_CACHE: Dict[str, tuple[float, Any]] = {}
_LAST_REQUEST_TS: float = 0.0
_THROTTLE_LOCK = asyncio.Lock()
_DAILY_COUNT_DATE: str = ""
_DAILY_COUNT: int = 0

CACHE_TTL_PRICES = 900      # 15 minutes
CACHE_TTL_META = 3600       # 60 minutes for commodities/mandis


def get_mandi_config_status() -> dict:
    configured = bool(settings.MANDI_API_KEY and settings.MANDI_API_KEY.strip())
    return {
        "api_configured": configured,
        "provider": settings.MANDI_PROVIDER,
        "base_url": settings.MANDI_API_BASE_URL,
        "mode": "live" if configured else "sample_fallback",
        "free_plan_limits": {
            "requests_per_day": 100,
            "requests_per_second": 1,
            "history_days_max": 30,
            "daily_used_session": _DAILY_COUNT,
        },
        "note": (
            "Live MandiBhavAajKa API connected via backend Bearer authentication."
            if configured
            else "MANDI_API_KEY is not configured. Displaying clearly labelled sample benchmark data."
        ),
    }


def _cache_get(key: str, ttl: int) -> Optional[Any]:
    entry = _CACHE.get(key)
    if not entry:
        return None
    ts, val = entry
    if time.time() - ts <= ttl:
        return val
    _CACHE.pop(key, None)
    return None


def _cache_set(key: str, val: Any) -> None:
    _CACHE[key] = (time.time(), val)


async def _mandi_get(endpoint: str, params: dict, ttl: int = CACHE_TTL_PRICES) -> dict:
    global _LAST_REQUEST_TS, _DAILY_COUNT_DATE, _DAILY_COUNT

    if not settings.MANDI_API_KEY or not settings.MANDI_API_KEY.strip():
        return {"status": "unconfigured", "data": [], "meta": {}, "error": "MANDI_API_KEY not configured"}

    sorted_params = "&".join(f"{k}={v}" for k, v in sorted(params.items()) if v is not None and str(v) != "")
    cache_key = f"{endpoint}?{sorted_params}"
    cached = _cache_get(cache_key, ttl)
    if cached is not None:
        return {**cached, "cached": True}

    today_str = datetime.now(timezone.utc).strftime("%Y-%m-%d")
    if _DAILY_COUNT_DATE != today_str:
        _DAILY_COUNT_DATE = today_str
        _DAILY_COUNT = 0

    if _DAILY_COUNT >= 95:
        return {
            "status": "rate_limited",
            "data": [],
            "meta": {},
            "error": "Daily free-tier API request safety limit (95/100) reached. Try again tomorrow or use cached results.",
        }

    url = f"{settings.MANDI_API_BASE_URL.rstrip('/')}{endpoint}"
    headers = {
        "Authorization": f"Bearer {settings.MANDI_API_KEY.strip()}",
        "Accept": "application/json",
    }

    async with _THROTTLE_LOCK:
        elapsed = time.time() - _LAST_REQUEST_TS
        if elapsed < 1.1:
            await asyncio.sleep(1.1 - elapsed)
        try:
            async with httpx.AsyncClient(timeout=15.0) as client:
                resp = await client.get(url, params={k: v for k, v in params.items() if v is not None and str(v) != ""}, headers=headers)
            _LAST_REQUEST_TS = time.time()
            _DAILY_COUNT += 1

            if resp.status_code == 429:
                return {
                    "status": "rate_limited",
                    "data": [],
                    "meta": {},
                    "error": "MandiBhavAajKa API rate limit exceeded (429). Please wait a moment.",
                }
            if resp.status_code == 401 or resp.status_code == 403:
                return {
                    "status": "auth_error",
                    "data": [],
                    "meta": {},
                    "error": f"MandiBhavAajKa API authentication failed ({resp.status_code}). Check backend MANDI_API_KEY.",
                }
            resp.raise_for_status()
            payload = resp.json()
            result = {
                "status": "ok",
                "data": payload.get("data", []),
                "meta": payload.get("meta", {}),
                "cached": False,
                "retrieved_at": datetime.now(timezone.utc).isoformat(),
            }
            _cache_set(cache_key, result)
            return result
        except httpx.TimeoutException:
            return {"status": "timeout", "data": [], "meta": {}, "error": "MandiBhavAajKa API request timed out."}
        except Exception as exc:
            return {"status": "error", "data": [], "meta": {}, "error": f"Mandi API unavailable: {str(exc)}"}


def _build_website_price_map(db: Session) -> dict:
    products = db.query(Product).all()
    return {p.name.lower(): p.selling_price for p in products}


def _normalize_live_record(item: dict, price_map: dict, retrieved_at: str) -> dict:
    comm = item.get("commodity") or {}
    market = item.get("market") or {}
    loc = item.get("location") or {}
    prices = item.get("prices") or {}
    prov = item.get("provenance") or {}

    min_q = float(prices.get("min") or 0)
    max_q = float(prices.get("max") or 0)
    modal_q = float(prices.get("modal") or 0)

    comm_name = comm.get("name") or ""
    website_kg = price_map.get(comm_name.lower())

    return {
        "id": item.get("id"),
        "commodity": comm_name,
        "hindi_name": comm.get("hindiName"),
        "state": loc.get("state") or "",
        "district": loc.get("district") or "",
        "city": loc.get("city") or None,
        "mandi_name": market.get("name") or "",
        "variety": item.get("variety"),
        "grade": item.get("grade"),
        "min_price_quintal": round(min_q, 2),
        "max_price_quintal": round(max_q, 2),
        "modal_price_quintal": round(modal_q, 2),
        "min_price_kg": round(min_q / 100.0, 2),
        "max_price_kg": round(max_q / 100.0, 2),
        "modal_price_kg": round(modal_q / 100.0, 2),
        "original_unit": prices.get("unit") or "Rs/Quintal",
        "website_selling_price_kg": website_kg,
        "website_selling_price_quintal": round(website_kg * 100.0, 2) if website_kg is not None else None,
        "price_date": item.get("marketDate") or "",
        "retrieved_at": retrieved_at,
        "source": prov.get("sourceName") or "MandiBhavAajKa / AGMARKNET",
        "freshness": prov.get("freshness") or "LATEST",
        "is_sample": False,
    }


def _sample_fallback_records(
    db: Session,
    commodity: Optional[str] = None,
    state: Optional[str] = None,
    district: Optional[str] = None,
    mandi_name: Optional[str] = None,
) -> List[dict]:
    q = db.query(MandiPriceHistory)
    if commodity:
        q = q.filter(MandiPriceHistory.commodity.ilike(f"%{commodity}%"))
    if state:
        q = q.filter(MandiPriceHistory.state.ilike(f"%{state}%"))
    if district:
        q = q.filter(MandiPriceHistory.district.ilike(f"%{district}%"))
    if mandi_name:
        q = q.filter(MandiPriceHistory.mandi_name.ilike(f"%{mandi_name}%"))

    rows = q.order_by(MandiPriceHistory.price_date.desc(), MandiPriceHistory.commodity.asc()).limit(50).all()
    price_map = _build_website_price_map(db)
    now_iso = datetime.now(timezone.utc).isoformat()

    records = []
    for r in rows:
        website_kg = price_map.get(r.commodity.lower())
        records.append({
            "id": r.id,
            "commodity": r.commodity,
            "hindi_name": None,
            "state": r.state,
            "district": r.district,
            "city": None,
            "mandi_name": r.mandi_name,
            "variety": "Sample",
            "grade": "FAQ",
            "min_price_quintal": round(r.min_price * 100.0, 2),
            "max_price_quintal": round(r.max_price * 100.0, 2),
            "modal_price_quintal": round(r.modal_price * 100.0, 2),
            "min_price_kg": round(r.min_price, 2),
            "max_price_kg": round(r.max_price, 2),
            "modal_price_kg": round(r.modal_price, 2),
            "original_unit": "Sample Benchmark",
            "website_selling_price_kg": website_kg,
            "website_selling_price_quintal": round(website_kg * 100.0, 2) if website_kg is not None else None,
            "price_date": r.price_date.isoformat(),
            "retrieved_at": now_iso,
            "source": "SAMPLE DATA (Fallback)",
            "freshness": "SAMPLE",
            "is_sample": True,
        })
    return records


async def get_live_or_sample_prices(
    db: Session,
    commodity: Optional[str] = None,
    state: Optional[str] = None,
    district: Optional[str] = None,
    mandi: Optional[str] = None,
    limit: int = 25,
    use_sample_fallback: bool = False,
) -> dict:
    config = get_mandi_config_status()
    if config["mode"] != "live":
        recs = _sample_fallback_records(db, commodity, state, district, mandi)
        return {
            "config": config,
            "status": "sample_fallback",
            "is_live": False,
            "is_sample": True,
            "error": None,
            "count": len(recs),
            "records": recs,
        }

    params = {"limit": limit}
    if commodity:
        params["commodity"] = commodity
    if state:
        params["state"] = state
    if district:
        params["district"] = district
    if mandi:
        params["mandi"] = mandi

    res = await _mandi_get("/prices/latest", params, ttl=CACHE_TTL_PRICES)
    if res["status"] == "ok":
        price_map = _build_website_price_map(db)
        retrieved_at = res.get("retrieved_at") or res.get("meta", {}).get("retrievedAt") or datetime.now(timezone.utc).isoformat()
        records = [_normalize_live_record(item, price_map, retrieved_at) for item in res["data"]]
        return {
            "config": get_mandi_config_status(),
            "status": "ok",
            "is_live": True,
            "is_sample": False,
            "cached": res.get("cached", False),
            "retrieved_at": retrieved_at,
            "meta": res.get("meta", {}),
            "error": None,
            "count": len(records),
            "records": records,
        }

    # On API error: never falsely label sample data as live
    fallback_recs = _sample_fallback_records(db, commodity, state, district, mandi) if use_sample_fallback else []
    return {
        "config": get_mandi_config_status(),
        "status": res["status"],
        "is_live": False,
        "is_sample": bool(fallback_recs),
        "error": res.get("error"),
        "count": len(fallback_recs),
        "records": fallback_recs,
    }


async def get_live_commodities() -> dict:
    res = await _mandi_get("/commodities", {"limit": 100}, ttl=CACHE_TTL_META)
    if res["status"] == "ok":
        return {"status": "ok", "commodities": res["data"], "cached": res.get("cached", False)}
    return {"status": res["status"], "commodities": [], "error": res.get("error")}


async def get_live_mandis(state: Optional[str] = None, district: Optional[str] = None) -> dict:
    params = {"limit": 100}
    if state:
        params["state"] = state
    if district:
        params["district"] = district
    res = await _mandi_get("/mandis", params, ttl=CACHE_TTL_META)
    if res["status"] == "ok":
        return {"status": "ok", "mandis": res["data"], "cached": res.get("cached", False)}
    return {"status": res["status"], "mandis": [], "error": res.get("error")}


async def get_live_price_history(
    db: Session,
    commodity: str = "Tomato",
    state: Optional[str] = None,
    district: Optional[str] = None,
    days: int = 30,
) -> dict:
    days = min(max(1, days), 30)  # Free tier max 30 days
    params = {"commodity": commodity, "days": days, "limit": 50}
    if state:
        params["state"] = state
    if district:
        params["district"] = district

    res = await _mandi_get("/prices/history", params, ttl=CACHE_TTL_PRICES)
    if res["status"] == "ok":
        price_map = _build_website_price_map(db)
        retrieved_at = res.get("retrieved_at") or datetime.now(timezone.utc).isoformat()
        points = [_normalize_live_record(item, price_map, retrieved_at) for item in res["data"]]
        return {
            "status": "ok",
            "commodity": commodity,
            "days": days,
            "is_live": True,
            "meta": res.get("meta", {}),
            "points": points,
        }
    return {
        "status": res["status"],
        "commodity": commodity,
        "days": days,
        "is_live": False,
        "error": res.get("error"),
        "points": [],
    }
