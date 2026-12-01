// Tahap D: tambah produk/komponen/mesin, kode unik, relasi data, simpan & ambil data (MySQL sungguhan).
import assert from 'node:assert/strict';
import { after, before, describe, test } from 'node:test';
import { startTestServer } from './helpers.js';

let t; let save; let other; let S; let O;
before(async () => {
  t = await startTestServer();
  save = await t.newSave(); other = await t.newSave();
  S = `/api/saves/${save.id}`; O = `/api/saves/${other.id}`;
});
after(() => t.close());

const product = (o = {}) => ({ code: 'PRD-T1', name: 'Motor Uji', category: 'sport', engine_cc: 150, selling_price: '30000000.50', ...o });

describe('Produk', () => {
  test('tambah produk -> 201, kode uppercase, uang tetap string desimal presisi', async () => {
    const r = await t.api('POST', `${S}/products`, product({ code: 'prd-t1' }));
    assert.equal(r.status, 201);
    assert.equal(r.body.data.code, 'PRD-T1');
    assert.equal(r.body.data.selling_price, '30000000.50');
    assert.equal(r.body.data.status, 'development');
    assert.equal(r.body.data.save_id, save.id);
  });

  test('validasi backend: 422 dengan detail per field', async () => {
    const r = await t.api('POST', `${S}/products`, { code: 'x y', name: '', category: 'tank', engine_cc: 'abc', selling_price: '1.234' });
    assert.equal(r.status, 422);
    for (const f of ['code', 'name', 'category', 'engine_cc', 'selling_price']) assert.ok(r.body.error.details[f], f);
  });

  test('kode unik per save: duplikat 409; kode sama di save lain diizinkan', async () => {
    const dup = await t.api('POST', `${S}/products`, product({ code: 'Prd-T1' })); // beda huruf besar/kecil = sama
    assert.equal(dup.status, 409);
    assert.ok(dup.body.error.details.code);
    const ok = await t.api('POST', `${O}/products`, product());
    assert.equal(ok.status, 201);
  });

  test('ubah (PUT) tersimpan dan terbaca ulang; kode unik juga dicek saat ubah', async () => {
    const data = (await t.api('GET', `${S}/products?q=PRD-T1`)).body.data[0];
    const upd = await t.api('PUT', `${S}/products/${data.id}`, product({ name: 'Nama Baru', selling_price: '31000000' }));
    assert.equal(upd.status, 200);
    const again = await t.api('GET', `${S}/products/${data.id}`);
    assert.equal(again.body.data.name, 'Nama Baru');
    assert.equal(again.body.data.selling_price, '31000000.00');
    const clash = await t.api('PUT', `${S}/products/${data.id}`, product({ code: 'MMT-UB110' })); // kode produk awal
    assert.equal(clash.status, 409);
  });

  test('cari, filter, urut, dan paging; karakter wildcard LIKE tidak bocor', async () => {
    const byName = await t.api('GET', `${S}/products?q=lincah`);
    assert.equal(byName.body.data.length, 1);
    assert.equal(byName.body.data[0].code, 'MMT-UB110');
    assert.equal((await t.api('GET', `${S}/products?category=sport`)).body.data.every((p) => p.category === 'sport'), true);
    assert.equal((await t.api('GET', `${S}/products?q=%25`)).body.meta.total, 0);
    const page = await t.api('GET', `${S}/products?limit=2&page=2&sort=code&dir=desc`);
    assert.equal(page.body.data.length, 2);
    assert.equal(page.body.meta.total >= 4, true);
  });

  test('hapus produk menghapus BOM-nya (cascade), produk tak ada -> 404', async () => {
    const created = (await t.api('POST', `${S}/products`, product({ code: 'PRD-DEL' }))).body.data;
    const comp = (await t.api('GET', `${S}/components?q=PP-SPARK-PLUG`)).body.data[0];
    const line = await t.api('POST', `${S}/bom-lines`, { parent_type: 'product', parent_id: created.id, child_component_id: comp.id, quantity: '1', uom: 'pcs', effective_from: '2026-01-01' });
    assert.equal(line.status, 201);
    assert.equal((await t.api('DELETE', `${S}/products/${created.id}`)).status, 204);
    const [rows] = await t.pool.query('SELECT COUNT(*) n FROM product_boms WHERE parent_product_id = ?', [created.id]);
    assert.equal(rows[0].n, 0);
    assert.equal((await t.api('DELETE', `${S}/products/${created.id}`)).status, 404);
  });
});

describe('Komponen', () => {
  const comp = (o = {}) => ({ code: 'CMP-T1', name: 'Komponen Uji', component_type: 'purchased_part', sourcing: 'buy', uom: 'pcs', standard_cost: '12500.75', safety_stock: '10.5', ...o });

  test('tambah komponen otomatis mendapat revisi A efektif pada tanggal game', async () => {
    const r = await t.api('POST', `${S}/components`, comp());
    assert.equal(r.status, 201);
    assert.equal(r.body.data.current_revision, 'A');
    assert.equal(r.body.data.standard_cost, '12500.75');
    assert.equal(r.body.data.safety_stock, '10.500');
    const revs = await t.api('GET', `${S}/components/${r.body.data.id}/revisions`);
    assert.equal(revs.body.data.length, 1);
    assert.equal(revs.body.data[0].effective_date, save.game_date);
  });

  test('kode unik komponen + validasi enum', async () => {
    assert.equal((await t.api('POST', `${S}/components`, comp())).status, 409);
    assert.equal((await t.api('POST', `${S}/components`, comp({ code: 'CMP-T2', sourcing: 'steal' }))).status, 422);
  });

  test('revisi terjadwal di masa depan belum menjadi revisi aktif; kode revisi unik', async () => {
    const c = (await t.api('GET', `${S}/components?q=CMP-T1`)).body.data[0];
    const future = await t.api('POST', `${S}/components/${c.id}/revisions`, { revision_code: 'b', effective_date: '2027-01-01', change_note: 'Ganti material' });
    assert.equal(future.status, 201);
    assert.equal(future.body.data.revision_code, 'B');
    assert.equal((await t.api('GET', `${S}/components/${c.id}`)).body.data.current_revision, 'A');
    assert.equal((await t.api('POST', `${S}/components/${c.id}/revisions`, { revision_code: 'B', effective_date: '2027-02-01' })).status, 409);
  });

  test('komponen yang dipakai di BOM tidak bisa dihapus (409), yang bebas bisa', async () => {
    const used = (await t.api('GET', `${S}/components?q=PP-SPARK-PLUG`)).body.data[0];
    assert.ok(used.used_in_lines > 0);
    const r = await t.api('DELETE', `${S}/components/${used.id}`);
    assert.equal(r.status, 409);
    assert.match(r.body.error.message, /BOM/);
    const free = (await t.api('GET', `${S}/components?q=CMP-T1`)).body.data[0];
    assert.equal((await t.api('DELETE', `${S}/components/${free.id}`)).status, 204);
  });
});

describe('Mesin & Tipe Mesin', () => {
  const type = (o = {}) => ({ code: 'MT-T1', name: 'Mesin Uji', process: 'welding', cycle_time_sec: '45.5', purchase_price: '250000000', ...o });
  const machine = (typeId, o = {}) => ({ code: 'MC-T1', name: 'Mesin A', machine_type_id: typeId, purchase_date: '2026-01-05', ...o });

  test('tambah tipe mesin + mesin; mesin membawa nama tipe & proses', async () => {
    const mt = await t.api('POST', `${S}/machine-types`, type());
    assert.equal(mt.status, 201);
    assert.equal(mt.body.data.cycle_time_sec, '45.50');
    const m = await t.api('POST', `${S}/machines`, machine(mt.body.data.id));
    assert.equal(m.status, 201);
    assert.equal(m.body.data.machine_type_name, 'Mesin Uji');
    assert.equal(m.body.data.process, 'welding');
    assert.equal(m.body.data.condition_pct, '100.00');
  });

  test('validasi: cycle time harus > 0, kondisi 0-100, tanggal valid', async () => {
    assert.equal((await t.api('POST', `${S}/machine-types`, type({ code: 'MT-T2', cycle_time_sec: '0' }))).status, 422);
    const mt = (await t.api('GET', `${S}/machine-types?q=MT-T1`)).body.data[0];
    const r = await t.api('POST', `${S}/machines`, machine(mt.id, { code: 'MC-T2', condition_pct: '101', purchase_date: '2026-02-30' }));
    assert.equal(r.status, 422);
    assert.ok(r.body.error.details.condition_pct && r.body.error.details.purchase_date);
  });

  test('kode unik mesin; tipe mesin dari save lain ditolak (aplikasi 422 dan DB menolak langsung)', async () => {
    const mt = (await t.api('GET', `${S}/machine-types?q=MT-T1`)).body.data[0];
    assert.equal((await t.api('POST', `${S}/machines`, machine(mt.id))).status, 409);
    const foreign = await t.api('POST', `${O}/machines`, machine(mt.id, { code: 'MC-X' }));
    assert.equal(foreign.status, 422);
    assert.ok(foreign.body.error.details.machine_type_id);
    // lewati aplikasi: FK komposit database harus tetap menolak
    await assert.rejects(
      t.pool.query(`INSERT INTO machines (save_id, code, name, machine_type_id, purchase_date) VALUES (?, 'MC-RAW', 'x', ?, '2026-01-01')`, [other.id, mt.id]),
      (e) => e.code === 'ER_NO_REFERENCED_ROW_2');
  });

  test('tipe mesin yang masih punya mesin tidak bisa dihapus (409)', async () => {
    const mt = (await t.api('GET', `${S}/machine-types?q=MT-T1`)).body.data[0];
    assert.equal(mt.machine_count, 1);
    assert.equal((await t.api('DELETE', `${S}/machine-types/${mt.id}`)).status, 409);
  });

  test('filter mesin berdasarkan status dan tipe', async () => {
    const r = await t.api('GET', `${S}/machines?status=available`);
    assert.ok(r.body.data.length >= 12);
    const none = await t.api('GET', `${S}/machines?status=breakdown`);
    assert.equal(none.body.meta.total, 0);
  });
});

describe('Penanganan error API', () => {
  test('JSON rusak -> 400, save tak ada -> 404, id tak valid -> 400, endpoint tak dikenal -> 404', async () => {
    const bad = await fetch(`${t.base}/api/saves/${save.id}/products`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{oops' });
    assert.equal(bad.status, 400);
    assert.equal((await t.api('GET', '/api/saves/999999/products')).status, 404);
    assert.equal((await t.api('GET', `${S}/products/abc`)).status, 400);
    assert.equal((await t.api('GET', '/api/tidak-ada')).status, 404);
  });

  test('data produk save lain tidak bisa dibaca lewat id (isolasi antar-save)', async () => {
    const mine = (await t.api('GET', `${S}/products?q=MMT-UB110`)).body.data[0];
    assert.equal((await t.api('GET', `${O}/products/${mine.id}`)).status, 404);
    assert.equal((await t.api('PUT', `${O}/products/${mine.id}`, product({ code: 'HACK' }))).status, 404);
    assert.equal((await t.api('DELETE', `${O}/products/${mine.id}`)).status, 404);
  });
});
