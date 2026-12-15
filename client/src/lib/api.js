export const API_BASE = (import.meta.env.VITE_API_URL || '').replace(/\/+$/, '');

export async function apiFetch(path, options = {}) {
  const token = localStorage.getItem('casino_token');
  const headers = {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(options.headers || {})
  };

  const url = path.startsWith('http') ? path : `${API_BASE}${path}`;
  const res = await fetch(url, {
    ...options,
    headers
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (
      typeof window !== 'undefined' &&
      (data.code === 'RECHARGE_REQUIRED' || String(data.error || '').toLowerCase().includes('recharge'))
    ) {
      window.dispatchEvent(
        new CustomEvent('recharge-required', {
          detail: { message: data.error || 'Please recharge first to play this game.' }
        })
      );
    }
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data;
}
