// Helper pengujian: database MySQL khusus test (DB_NAME_TEST) dibuat ulang bersih, server HTTP in-process.
import mysql from 'mysql2/promise';
import { createApp } from '../server/app.js';
import { createPool } from '../server/config/db.js';
import { getDbConfig } from '../server/config/env.js';
import { ensureDatabase, migrate } from '../database/migrate.js';

export async function resetDatabase() {
  const cfg = getDbConfig({ test: true });
  const { database, ...rest } = cfg;
  const admin = await mysql.createConnection(rest);
  await admin.query(`DROP DATABASE IF EXISTS \`${database}\``);
  await admin.end();
  await ensureDatabase(cfg);
  await migrate(cfg);
  return cfg;
}

let counter = 0;
export const uniqueName = (prefix = 'Save') => `${prefix} ${process.pid}-${Date.now()}-${++counter}`;

export async function startTestServer() {
  const cfg = await resetDatabase();
  const pool = createPool(cfg);
  const app = createApp({ pool });
  const server = await new Promise((resolve) => { const s = app.listen(0, '127.0.0.1', () => resolve(s)); });
  const base = `http://127.0.0.1:${server.address().port}`;

  async function api(method, path, body) {
    const res = await fetch(base + path, {
      method,
      headers: body !== undefined ? { 'Content-Type': 'application/json' } : {},
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
    const text = await res.text();
    return { status: res.status, body: text ? JSON.parse(text) : null };
  }

  async function newSave(name = uniqueName()) {
    const r = await api('POST', '/api/saves', { name, company_name: 'PT Uji Coba Motor' });
    if (r.status !== 201) throw new Error('Gagal membuat save: ' + JSON.stringify(r.body));
    return r.body.data;
  }

  async function close() {
    await new Promise((r) => server.close(r));
    await pool.end();
  }
  return { api, pool, base, newSave, close };
}
