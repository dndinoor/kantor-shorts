// Menghasilkan database/schema.sql (snapshot skema penuh, untuk dibaca/ditinjau) dari seluruh migration.
// Sumber kebenaran tetap database/migrations/*.sql; schema.sql tidak diedit manual.
import { readdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const dir = path.join(here, 'migrations');
const files = (await readdir(dir)).filter((f) => /^\d+_.+\.sql$/.test(f)).sort();
let out = '-- GENERATED oleh `npm run db:schema` dari database/migrations/. Jangan diedit manual.\n-- Untuk membuat database gunakan `npm run db:migrate`.\n\n';
for (const f of files) out += `-- ===== ${f} =====\n${await readFile(path.join(dir, f), 'utf8')}\n`;
await writeFile(path.join(here, 'schema.sql'), out);
console.log(`schema.sql dibuat dari ${files.length} migration.`);
