// Pool koneksi MySQL + helper transaksi.
import mysql from 'mysql2/promise';
import { getDbConfig } from './env.js';

export function createPool(config = getDbConfig()) {
  return mysql.createPool({
    ...config,
    waitForConnections: true,
    connectionLimit: 10,
    dateStrings: true,      // DATE/TIMESTAMP sebagai string 'YYYY-MM-DD' (tanpa masalah zona waktu)
    decimalNumbers: false,  // DECIMAL tetap string -> tidak pernah menjadi float
    charset: 'utf8mb4',
  });
}

/** Jalankan fn(conn) dalam satu transaksi; commit bila sukses, rollback bila error. */
export async function withTransaction(pool, fn) {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const result = await fn(conn);
    await conn.commit();
    return result;
  } catch (err) {
    try { await conn.rollback(); } catch { /* koneksi mungkin sudah putus */ }
    throw err;
  } finally {
    conn.release();
  }
}
