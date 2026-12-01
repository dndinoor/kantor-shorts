import { badRequest } from '../errors.js';

/** Bungkus handler async agar error masuk ke error middleware (Express 4). */
export const wrap = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

export function intParam(req, name) {
  const n = Number(req.params[name]);
  if (!Number.isSafeInteger(n) || n <= 0) throw badRequest(`Parameter ${name} tidak valid`);
  return n;
}
