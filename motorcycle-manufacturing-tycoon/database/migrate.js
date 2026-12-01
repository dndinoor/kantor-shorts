// Migration runner sederhana: menjalankan database/migrations/NNN_*.sql berurutan, sekali saja.
// Versi yang sudah dijalankan dicatat di tabel schema_migrations (beserta checksum).
// Catatan: DDL MySQL bersifat auto-commit, jadi satu file migration TIDAK atomik.
// Karena itu tiap file dijaga kecil dan bila gagal di tengah jalan, perbaiki manual lalu jalankan ulang.
import { createHash } from 'node:crypto';
import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import mysql from 'mysql2/promise';

const here = path.dirname(fileURLToPath(import.meta.url));
export const MIGRATIONS_DIR = path.join(here, 'migrations');

export async function migrate(dbConfig) {
  const conn = await mysql.createConnection({ ...dbConfig, multipleStatements: true });
  const applied = [];
  try {
    await conn.query(`CREATE TABLE IF NOT EXISTS schema_migrations (
      version VARCHAR(100) NOT NULL PRIMARY KEY,
      checksum CHAR(64) NOT NULL,
      applied_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
    ) ENGINE=InnoDB`);
    const [rows] = await conn.query('SELECT version, checksum FROM schema_migrations');
    const done = new Map(rows.map((r) => [r.version, r.checksum]));
    const files = (await readdir(MIGRATIONS_DIR)).filter((f) => /^\d+_.+\.sql$/.test(f)).sort();
    for (const file of files) {
      const sql = await readFile(path.join(MIGRATIONS_DIR, file), 'utf8');
      const checksum = createHash('sha256').update(sql).digest('hex');
      if (done.has(file)) {
        if (done.get(file) !== checksum) {
          throw new Error(`Migration ${file} sudah dijalankan tetapi isinya berubah. Buat migration baru, jangan edit yang lama.`);
        }
        continue;
      }
      await conn.query(sql);
      await conn.query('INSERT INTO schema_migrations (version, checksum) VALUES (?, ?)', [file, checksum]);
      applied.push(file);
    }
  } finally {
    await conn.end();
  }
  return applied;
}

export async function ensureDatabase(dbConfig) {
  const { database, ...rest } = dbConfig;
  const conn = await mysql.createConnection(rest);
  try {
    await conn.query(`CREATE DATABASE IF NOT EXISTS \`${database}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci`);
  } finally {
    await conn.end();
  }
}

// CLI: npm run db:migrate
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const { getDbConfig } = await import('../server/config/env.js');
  const dbConfig = getDbConfig();
  await ensureDatabase(dbConfig);
  const applied = await migrate(dbConfig);
  console.log(applied.length ? `Migration dijalankan: ${applied.join(', ')}` : 'Database sudah up-to-date.');
}
