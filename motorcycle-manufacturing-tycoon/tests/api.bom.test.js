// BOM multi-level: integritas (siklus, tumpang tindih, uom, alternatif) dan hasil roll-up lewat API.
import assert from 'node:assert/strict';
import { after, before, describe, test } from 'node:test';
import { startTestServer } from './helpers.js';

let t; let save; let S;
before(async () => { t = await startTestServer(); save = await t.newSave(); S = `/api/saves/${save.id}`; });
after(() => t.close());

const comp = async (code) => (await t.api('GET', `${S}/components?q=${code}&limit=200`)).body.data.find((c) => c.code === code);
const prod = async (code) => (await t.api('GET', `${S}/products?q=${code}`)).body.data[0];
const line = (o) => ({ quantity: '1', uom: 'pcs', effective_from: '2026-01-01', ...o });

describe('Roll-up & Make/Buy', () => {
  test('BOM produk awal: 9 komponen level-1, struktur multi-level, biaya material = jumlah baris', async () => {
    const p = await prod('MMT-UB110');
    const bom = (await t.api('GET', `${S}/bom/product/${p.id}`)).body.data;
    assert.equal(bom.tree.length, 9);
    const frame = bom.tree.find((n) => n.code === 'FRM-UB110');
    assert.equal(frame.cost_basis, 'rollup');
    assert.ok(frame.children.length >= 5);
    assert.ok(frame.children.some((c) => c.level === 2));
    const sum = bom.tree.reduce((a, n) => a + BigInt(n.line_cost.replace('.', '')), 0n);
    assert.equal(BigInt(bom.unit_material_cost.replace('.', '')), sum);
  });

  test('Engine awal berstatus Buy: sub-BOM mesin diabaikan; ubah ke Make -> biaya berubah dari BOM', async () => {
    const p = await prod('MMT-UB110');
    const before = (await t.api('GET', `${S}/bom/product/${p.id}`)).body.data;
    const engBefore = before.tree.find((n) => n.code === 'ENG-UB110');
    assert.equal(engBefore.sourcing, 'buy');
    assert.equal(engBefore.bom_ignored, true);
    assert.equal(engBefore.children.length, 0);
    assert.equal(engBefore.unit_cost, '3900000.00');

    const eng = await comp('ENG-UB110');
    const upd = await t.api('PUT', `${S}/components/${eng.id}`, { ...eng, sourcing: 'make' });
    assert.equal(upd.status, 200);
    const after = (await t.api('GET', `${S}/bom/product/${p.id}`)).body.data;
    const engAfter = after.tree.find((n) => n.code === 'ENG-UB110');
    assert.equal(engAfter.cost_basis, 'rollup');
    assert.ok(engAfter.children.length >= 7);
    assert.notEqual(after.unit_material_cost, before.unit_material_cost);
  });

  test('revisi/efektivitas: baris yang belum efektif tidak dihitung', async () => {
    const p = await prod('MMT-UB110');
    const base = (await t.api('GET', `${S}/bom/product/${p.id}`)).body.data.unit_material_cost;
    const spark = await comp('PP-SPARK-PLUG');
    const r = await t.api('POST', `${S}/bom-lines`, line({ parent_type: 'product', parent_id: p.id, child_component_id: spark.id, quantity: '4', effective_from: '2027-01-01', revision: 'B' }));
    assert.equal(r.status, 201);
    assert.equal((await t.api('GET', `${S}/bom/product/${p.id}`)).body.data.unit_material_cost, base);
    await t.api('DELETE', `${S}/bom-lines/${r.body.data.id}`);
  });
});

describe('Integritas BOM', () => {
  test('siklus langsung dan tidak langsung ditolak', async () => {
    const a = await comp('FRM-MAIN-UB110'); const b = await comp('FRM-UB110');
    const self = await t.api('POST', `${S}/bom-lines`, line({ parent_type: 'component', parent_id: a.id, child_component_id: a.id }));
    assert.equal(self.status, 422);
    // FRM-UB110 -> FRM-MAIN-UB110 sudah ada; menjadikan FRM-UB110 anak dari FRM-MAIN akan membentuk siklus
    const cyc = await t.api('POST', `${S}/bom-lines`, line({ parent_type: 'component', parent_id: a.id, child_component_id: b.id }));
    assert.equal(cyc.status, 422);
    assert.match(cyc.body.error.details.child_component_id, /Siklus/);
  });

  test('satuan harus sama dengan satuan komponen; bahan baku tidak boleh punya BOM', async () => {
    const raw = await comp('RM-STEEL-PIPE'); const spark = await comp('PP-SPARK-PLUG'); const p = await prod('MMT-UB110');
    const uom = await t.api('POST', `${S}/bom-lines`, line({ parent_type: 'product', parent_id: p.id, child_component_id: raw.id, uom: 'pcs' }));
    assert.equal(uom.status, 422); assert.ok(uom.body.error.details.uom);
    const rawParent = await t.api('POST', `${S}/bom-lines`, line({ parent_type: 'component', parent_id: raw.id, child_component_id: spark.id }));
    assert.equal(rawParent.status, 422); assert.ok(rawParent.body.error.details.parent_id);
  });

  test('komponen sama pada rentang tanggal yang tumpang tindih ditolak; rentang berurutan diizinkan', async () => {
    const p = await prod('MMT-UB110'); const fast = await comp('PP-FASTENER-SET');   // sudah ada di BOM sejak 2026-01-01 tanpa akhir
    const dup = await t.api('POST', `${S}/bom-lines`, line({ parent_type: 'product', parent_id: p.id, child_component_id: fast.id, uom: 'set' }));
    assert.equal(dup.status, 422);
    const existing = (await t.api('GET', `${S}/bom/product/${p.id}`)).body.data.lines.find((l) => l.child_code === 'PP-FASTENER-SET');
    assert.equal((await t.api('PUT', `${S}/bom-lines/${existing.id}`, { ...existing, is_primary: true, effective_to: '2026-06-30' })).status, 200);
    const next = await t.api('POST', `${S}/bom-lines`, line({ parent_type: 'product', parent_id: p.id, child_component_id: fast.id, uom: 'set', quantity: '2', revision: 'B', effective_from: '2026-07-01' }));
    assert.equal(next.status, 201);
  });

  test('alternatif: butuh grup + komponen utama lebih dulu; tidak ikut biaya', async () => {
    const p = await prod('MMT-SC125'); const wire = await comp('WIR-SC125'); const altPart = await comp('WIR-UB110');
    const base = (await t.api('GET', `${S}/bom/product/${p.id}`)).body.data.unit_material_cost;
    const orphan = await t.api('POST', `${S}/bom-lines`, line({ parent_type: 'product', parent_id: p.id, child_component_id: altPart.id, is_primary: false, alternative_group: 'WIR' }));
    assert.equal(orphan.status, 422);
    const primary = (await t.api('GET', `${S}/bom/product/${p.id}`)).body.data.lines.find((l) => l.child_code === 'WIR-SC125');
    await t.api('PUT', `${S}/bom-lines/${primary.id}`, { ...primary, is_primary: true, alternative_group: 'WIR' });
    const alt = await t.api('POST', `${S}/bom-lines`, line({ parent_type: 'product', parent_id: p.id, child_component_id: altPart.id, is_primary: false, alternative_group: 'WIR' }));
    assert.equal(alt.status, 201);
    const bom = (await t.api('GET', `${S}/bom/product/${p.id}`)).body.data;
    assert.equal(bom.unit_material_cost, base);
    assert.equal(bom.tree.find((n) => n.code === 'WIR-SC125').alternatives[0].code, 'WIR-UB110');
    assert.ok(wire);
  });

  test('komponen dari save lain tidak dapat dipakai di BOM (isolasi antar-save)', async () => {
    const other = await t.newSave();
    const foreign = (await t.api('GET', `/api/saves/${other.id}/components?q=PP-SPARK-PLUG`)).body.data[0];
    const p = await prod('MMT-UB110');
    const r = await t.api('POST', `${S}/bom-lines`, line({ parent_type: 'product', parent_id: p.id, child_component_id: foreign.id }));
    assert.equal(r.status, 422);
    await assert.rejects(
      t.pool.query(`INSERT INTO product_boms (save_id, parent_product_id, child_component_id, quantity, uom, effective_from) VALUES (?, ?, ?, 1, 'pcs', '2026-01-01')`, [save.id, p.id, foreign.id]),
      (e) => e.code === 'ER_NO_REFERENCED_ROW_2');
  });

  test('CHECK database: baris BOM tidak boleh punya dua induk sekaligus', async () => {
    const p = await prod('MMT-UB110'); const c = await comp('FRM-UB110'); const spark = await comp('PP-SPARK-PLUG');
    await assert.rejects(
      t.pool.query(`INSERT INTO product_boms (save_id, parent_product_id, parent_component_id, child_component_id, quantity, uom, effective_from) VALUES (?, ?, ?, ?, 1, 'pcs', '2026-01-01')`, [save.id, p.id, c.id, spark.id]),
      (e) => e.code === 'ER_CHECK_CONSTRAINT_VIOLATED');
  });
});
