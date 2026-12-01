// Konfigurasi dari environment variable (.env). Tidak ada kredensial di source code.
import 'dotenv/config';

function required(name) {
  const v = process.env[name];
  if (v === undefined || v === '') {
    throw new Error(`Environment variable ${name} wajib diisi (lihat .env.example).`);
  }
  return v;
}

export const port = Number(process.env.PORT || 3000);

/** @param {{test?: boolean}} opts */
export function getDbConfig({ test = false } = {}) {
  return {
    host: process.env.DB_HOST || '127.0.0.1',
    port: Number(process.env.DB_PORT || 3306),
    user: required('DB_USER'),
    password: process.env.DB_PASSWORD ?? '',
    database: test ? (process.env.DB_NAME_TEST || 'mmt_test') : required('DB_NAME'),
  };
}
