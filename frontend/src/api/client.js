const rawBase = import.meta.env.VITE_API_BASE_URL?.trim();
const API_ORIGIN = rawBase ? rawBase.replace(/\/+$/, '') : '';
const API_BASE = API_ORIGIN ? `${API_ORIGIN}/api` : '/api';

export function resolveImageUrl(url) {
  if (!url) return '';
  if (
    url.startsWith('http://') ||
    url.startsWith('https://') ||
    url.startsWith('blob:') ||
    url.startsWith('data:')
  ) {
    return url;
  }
  if (API_ORIGIN && (url.startsWith('/api/') || url.startsWith('/uploads/'))) {
    return `${API_ORIGIN}${url}`;
  }
  return url;
}

const _cache = new Map();
const _inflight = new Map();

export function clearApiCache(prefix = '') {
  if (!prefix) {
    _cache.clear();
    return;
  }
  for (const key of _cache.keys()) {
    if (key.startsWith(prefix)) {
      _cache.delete(key);
    }
  }
}

export function getToken() {
  return localStorage.getItem('fth_token');
}

export function setToken(token) {
  if (token) {
    localStorage.setItem('fth_token', token);
  } else {
    localStorage.removeItem('fth_token');
  }
}

export async function apiRequest(path, options = {}) {
  const token = getToken();
  const headers = { ...(options.headers || {}) };

  if (!(options.body instanceof FormData) && !headers['Content-Type']) {
    headers['Content-Type'] = 'application/json';
  }
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), options.timeoutMs || 25000);

  try {
    const res = await fetch(`${API_BASE}${path}`, {
      ...options,
      headers,
      signal: options.signal || controller.signal,
    });

    if (res.status === 204) {
      return null;
    }

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      const msg =
        typeof data.detail === 'string'
          ? data.detail
          : Array.isArray(data.detail)
          ? data.detail.map((d) => d.msg).join(', ')
          : 'Request failed';
      const err = new Error(msg);
      err.status = res.status;
      throw err;
    }
    return data;
  } finally {
    clearTimeout(timeoutId);
  }
}

function invalidateCatalogIfNeeded(path) {
  if (path.startsWith('/products') || path.startsWith('/categories') || path.startsWith('/discounts')) {
    clearApiCache('/products');
    clearApiCache('/categories');
    clearApiCache('/discounts');
  }
}

export const api = {
  get: (path) => apiRequest(path, { method: 'GET' }),
  getCached: (path, ttlMs = 60000) => {
    const now = Date.now();
    const cached = _cache.get(path);
    if (cached && now - cached.ts < ttlMs) {
      return Promise.resolve(cached.data);
    }
    if (_inflight.has(path)) {
      return _inflight.get(path);
    }
    const req = apiRequest(path, { method: 'GET' })
      .then((data) => {
        _cache.set(path, { data, ts: Date.now() });
        return data;
      })
      .finally(() => {
        _inflight.delete(path);
      });
    _inflight.set(path, req);
    return req;
  },
  post: (path, body) => {
    invalidateCatalogIfNeeded(path);
    return apiRequest(path, {
      method: 'POST',
      body: body instanceof FormData ? body : JSON.stringify(body),
    });
  },
  put: (path, body) => {
    invalidateCatalogIfNeeded(path);
    return apiRequest(path, {
      method: 'PUT',
      body: JSON.stringify(body),
    });
  },
  delete: (path) => {
    invalidateCatalogIfNeeded(path);
    return apiRequest(path, { method: 'DELETE' });
  },
};
