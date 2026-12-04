export const API_URL = (import.meta.env.VITE_API_URL || 'http://127.0.0.1:3000/api').replace(/\/$/, '');

export async function checkApiHealth(timeoutMs = 3000) {
  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(`${API_URL}/health`, { signal: controller.signal, cache: 'no-store' });
    let data;
    try { data = await response.json(); }
    catch { data = null; }
    if (!response.ok || data?.success !== true) {
      return {
        online: false,
        database: data?.database || 'unknown',
        message: data?.message || `Backend tidak tersedia (HTTP ${response.status}).`
      };
    }
    return { online: true, database: data.database, message: data.message };
  } catch (error) {
    return {
      online: false,
      database: 'unknown',
      message: error.name === 'AbortError'
        ? 'Koneksi ke server API melebihi batas waktu.'
        : 'Server API belum dapat dijangkau. Jalankan start-air-pasti.bat.'
    };
  } finally {
    window.clearTimeout(timeout);
  }
}

export async function api(path, options = {}) {
  const token = localStorage.getItem('air_pasti_token');
  const headers = new Headers(options.headers || {});
  if (token) headers.set('Authorization', `Bearer ${token}`);
  if (options.body && !(options.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  let response;
  try {
    response = await fetch(`${API_URL}${path}`, { ...options, headers });
  } catch (error) {
    if (error instanceof TypeError) {
      throw new Error('Server API AIR PASTI belum aktif. Jalankan start-air-pasti.bat, lalu muat ulang halaman.');
    }
    throw error;
  }
  if (response.status === 401 && token) {
    localStorage.removeItem('air_pasti_token');
    window.dispatchEvent(new Event('air-pasti:session-expired'));
  }
  const data = response.status === 204 ? {} : await response.json();
  if (!response.ok || data.success === false) {
    throw new Error(data.message || `Permintaan gagal (${response.status}).`);
  }
  return data;
}

export function apiUrl(path) {
  return `${API_URL.replace(/\/api$/, '')}${path}`;
}
