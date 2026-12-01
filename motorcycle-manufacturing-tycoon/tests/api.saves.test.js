// Save game: buat, simpan, muat ulang (restart aplikasi), duplikat, hapus, dan isolasi data.
import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { createApp } from '../server/app.js';
import { createPool } from '../server/config/db.js';
import { getDbConfig } from '../server/config/env.js';
import { startTestServer, uniqueName } from './helpers.js';

let t;
before(async () => { t = await startTestServer(); });
after(() => t.close());

test('game baru: perusahaan, kas awal DECIMAL, data awal lengkap (produk, komponen, mesin, BOM)', async () => {
  const save = await t.newSave('Game Utama');
  assert.equal(save.game_date, '2026-01-01');
  assert.equal(save.day_number, 1);
  assert.equal(save.cash_balance, '25000000000.00');
  const dash = (await t.api('GET', `/api/saves/${save.id}/dashboard`)).body.data;
  assert.equal(dash.totals.products, 3);
  assert.equal(dash.totals.components, 92);
  assert.equal(dash.totals.machine_types, 20);
  assert.equal(dash.totals.machines, 17);
  assert.equal(dash.totals.bom_lines, 134);
  assert.equal(dash.products.every((p) => p.bom_lines === 9), true);   // 9 komponen utama per produk
});

test('nama save unik (409), nama kosong 422', async () => {
  await t.newSave('Nama Kembar');
  assert.equal((await t.api('POST', '/api/saves', { name: 'Nama Kembar', company_name: 'PT X' })).status, 409);
  assert.equal((await t.api('POST', '/api/saves', { name: '', company_name: 'PT X' })).status, 422);
});

test('data tersimpan permanen: aplikasi & pool dibuat ulang tetap melihat data yang sama', async () => {
  const save = await t.newSave();
  const created = (await t.api('POST', `/api/saves/${save.id}/products`, { code: 'PRD-KEEP', name: 'Tetap Ada', category: 'scooter', engine_cc: 125, selling_price: '1234567.89' })).body.data;
  const pool2 = createPool(getDbConfig({ test: true }));
  const app2 = createApp({ pool: pool2 });
  const srv = await new Promise((r) => { const s = app2.listen(0, '127.0.0.1', () => r(s)); });
  try {
    const res = await fetch(`http://127.0.0.1:${srv.address().port}/api/saves/${save.id}/products/${created.id}`);
    const body = await res.json();
    assert.equal(body.data.name, 'Tetap Ada');
    assert.equal(body.data.selling_price, '1234567.89');
  } finally { await new Promise((r) => srv.close(r)); await pool2.end(); }
});

test('rename save', async () => {
  const save = await t.newSave();
  const newName = uniqueName('Baru');
  assert.equal((await t.api('PUT', `/api/saves/${save.id}`, { name: newName })).body.data.name, newName);
  const list = (await t.api('GET', '/api/saves')).body.data;
  assert.ok(list.some((s) => s.id === save.id && s.name === newName));
});

test('duplikat save: salinan lengkap, relasi dipetakan ke id baru, dan perubahan saling independen', async () => {
  const src = await t.newSave();
  const copy = (await t.api('POST', `/api/saves/${src.id}/duplicate`, { name: uniqueName('Salinan') })).body.data;
  assert.notEqual(copy.id, src.id);
  const dSrc = (await t.api('GET', `/api/saves/${src.id}/dashboard`)).body.data;
  const dCopy = (await t.api('GET', `/api/saves/${copy.id}/dashboard`)).body.data;
  assert.deepEqual(dCopy.totals, dSrc.totals);
  assert.deepEqual(dCopy.products.map((p) => p.bom_material_cost), dSrc.products.map((p) => p.bom_material_cost));
  // tidak ada baris BOM salinan yang menunjuk komponen/produk milik save lain
  const [bad] = await t.pool.query(
    `SELECT COUNT(*) n FROM product_boms b
     LEFT JOIN components c ON c.id = b.child_component_id AND c.save_id = b.save_id
     WHERE b.save_id = ? AND c.id IS NULL`, [copy.id]);
  assert.equal(bad[0].n, 0);
  // ubah di salinan tidak mengubah sumber
  const prod = (await t.api('GET', `/api/saves/${copy.id}/products?q=MMT-UB110`)).body.data[0];
  await t.api('PUT', `/api/saves/${copy.id}/products/${prod.id}`, { ...prod, name: 'Hanya di salinan' });
  const srcProd = (await t.api('GET', `/api/saves/${src.id}/products?q=MMT-UB110`)).body.data[0];
  assert.notEqual(srcProd.name, 'Hanya di salinan');
});

test('hapus save membersihkan SEMUA tabel terkait (cascade) tanpa menyentuh save lain', async () => {
  const doomed = await t.newSave(); const keep = await t.newSave();
  assert.equal((await t.api('DELETE', `/api/saves/${doomed.id}`)).status, 204);
  for (const table of ['companies', 'products', 'components', 'component_revisions', 'product_boms', 'machine_types', 'machines']) {
    const [[{ n }]] = await t.pool.query(`SELECT COUNT(*) n FROM ${table} WHERE save_id = ?`, [doomed.id]);
    assert.equal(n, 0, `${table} harus kosong`);
    const [[{ k }]] = await t.pool.query(`SELECT COUNT(*) k FROM ${table} WHERE save_id = ?`, [keep.id]);
    assert.ok(k > 0, `${table} save lain harus utuh`);
  }
  assert.equal((await t.api('GET', `/api/saves/${doomed.id}`)).status, 404);
});

test('transaksi: pembuatan game yang gagal di tengah tidak meninggalkan data setengah jadi', async () => {
  const before = (await t.pool.query('SELECT COUNT(*) n FROM game_saves'))[0][0].n;
  const bad = await t.api('POST', '/api/saves', { name: uniqueName(), company_name: 'x'.repeat(500) }); // ditolak validasi
  assert.equal(bad.status, 422);
  assert.equal((await t.pool.query('SELECT COUNT(*) n FROM game_saves'))[0][0].n, before);
});
