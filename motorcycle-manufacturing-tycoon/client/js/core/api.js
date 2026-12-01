// Klien REST. Semua error server dibungkus ApiError (status, message, details per field).
import { state } from './state.js';

export class ApiError extends Error {
  constructor(status, message, details, code) { super(message); this.status = status; this.details = details || {}; this.code = code; }
}

async function request(method, path, body) {
  let res;
  try {
    res = await fetch('/api' + path, {
      method,
      headers: body !== undefined ? { 'Content-Type': 'application/json' } : {},
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ApiError(0, 'Tidak dapat menghubungi server. Pastikan server berjalan.');
  }
  if (res.status === 204) return null;
  let json = null;
  try { json = await res.json(); } catch { /* bukan JSON */ }
  if (!res.ok) throw new ApiError(res.status, json?.error?.message || `Permintaan gagal (${res.status})`, json?.error?.details, json?.error?.code);
  return json;
}

export const api = {
  get: (p) => request('GET', p),
  post: (p, b) => request('POST', p, b ?? {}),
  put: (p, b) => request('PUT', p, b ?? {}),
  del: (p) => request('DELETE', p),
};

/** Prefix API untuk save game yang sedang aktif. */
export const savePath = (p = '') => {
  if (!state.saveId) throw new ApiError(0, 'Belum ada save game yang dipilih');
  return `/saves/${state.saveId}${p}`;
};
export const scoped = {
  get: (p) => api.get(savePath(p)),
  post: (p, b) => api.post(savePath(p), b),
  put: (p, b) => api.put(savePath(p), b),
  del: (p) => api.del(savePath(p)),
};
