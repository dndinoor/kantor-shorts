// Titik masuk server: npm start
import { createPool } from './config/db.js';
import { port } from './config/env.js';
import { createApp } from './app.js';

const pool = createPool();
try {
  await pool.query('SELECT 1');
} catch (err) {
  console.error('Tidak dapat terhubung ke MySQL:', err.message);
  console.error('Periksa .env dan jalankan: npm run db:migrate');
  process.exit(1);
}
const app = createApp({ pool });
const server = app.listen(port, () => console.log(`MMT berjalan di http://localhost:${port}`));
for (const sig of ['SIGINT', 'SIGTERM']) {
  process.on(sig, () => server.close(async () => { await pool.end(); process.exit(0); }));
}
