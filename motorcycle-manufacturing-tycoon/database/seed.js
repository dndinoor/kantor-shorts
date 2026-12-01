// Membuat save game demo lewat service yang sama dengan tombol "Game baru" (data awal tidak diduplikasi di SQL).
import { createPool } from '../server/config/db.js';
import { createSaveService } from '../server/services/saveService.js';

const pool = createPool();
try {
  const saves = createSaveService(pool);
  const name = process.argv[2] || 'Demo PT Bayu Karya Motor';
  const save = await saves.create({ name, company_name: 'PT Bayu Karya Motor' });
  console.log(`Save demo dibuat: #${save.id} "${save.name}" (kas ${save.cash_balance})`);
} catch (err) {
  console.error('Seed gagal:', err.message);
  process.exitCode = 1;
} finally {
  await pool.end();
}
