const API_URL = (import.meta.env.VITE_API_URL || 'http://localhost:3000/api').replace(/\/$/, '');

export async function api(path, options = {}) {
  const token = localStorage.getItem('air_pasti_token');
  const headers = new Headers(options.headers || {});
  if (token) headers.set('Authorization', `Bearer ${token}`);
  if (options.body && !(options.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  const response = await fetch(`${API_URL}${path}`, { ...options, headers });
  const data = response.status === 204 ? {} : await response.json();
  if (!response.ok || data.success === false) {
    throw new Error(data.message || `Permintaan gagal (${response.status}).`);
  }
  return data;
}

export function apiUrl(path) {
  return `${API_URL.replace(/\/api$/, '')}${path}`;
}
