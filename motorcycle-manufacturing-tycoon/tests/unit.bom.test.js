import assert from 'node:assert/strict';
import { test } from 'node:test';
import { explodeBom, reaches } from '../server/services/bomExplosion.js';
import { applyScrap, lineCost } from '../server/services/decimal.js';

test('pembulatan half-up pada scrap dan biaya (BigInt)', () => {
  assert.equal(applyScrap(20000n, 1000n), 22000n);      // 2.0000 + 10% = 2.2000
  assert.equal(lineCost(3333n, 300n), 100n);            // 0.3333 x Rp3.00 = 0.9999 -> Rp1.00
  assert.equal(lineCost(3640n, 1025n), 373n);           // 0.3640 x Rp10.25 = 3.731 -> Rp3.73
});

const comp = (id, code, o = {}) => ({ id, code, name: code, component_type: 'raw_material', sourcing: 'buy', uom: 'pcs', standard_cost: '0.00', ...o });
const line = (id, parent, child, qty, o = {}) => ({
  id, parent_product_id: parent[0] === 'p' ? parent[1] : null, parent_component_id: parent[0] === 'c' ? parent[1] : null,
  child_component_id: child, quantity: qty, uom: 'pcs', scrap_allowance_pct: '0.00', revision: 'A',
  effective_from: '2026-01-01', effective_to: null, alternative_group: null, is_primary: true, ...o,
});
const map = (...cs) => new Map(cs.map((c) => [c.id, c]));

// P -> C1 (2 pcs, scrap 10%, Rp1000) ; P -> C2 (assembly make) -> R (3.5 kg, scrap 4%, Rp10.25)
const components = map(
  comp(1, 'C1', { standard_cost: '1000.00' }),
  comp(2, 'C2', { component_type: 'assembly', sourcing: 'make', standard_cost: '999.00' }),
  comp(3, 'R', { component_type: 'raw_material', uom: 'kg', standard_cost: '10.25' }),
);
const lines = [
  line(1, ['p', 1], 1, '2.0000', { scrap_allowance_pct: '10.00' }),
  line(2, ['p', 1], 2, '1.0000'),
  line(3, ['c', 2], 3, '3.5000', { scrap_allowance_pct: '4.00', uom: 'kg' }),
];

test('ledakan BOM multi-level: qty kumulatif, scrap bertingkat, roll-up biaya', () => {
  const r = explodeBom({ lines, components, rootType: 'product', rootId: 1, asOf: '2026-03-01' });
  assert.equal(r.tree.length, 2);
  const [c1, c2] = r.tree;
  assert.equal(c1.qty_per_parent, '2.2000');
  assert.equal(c1.line_cost, '2200.00');
  assert.equal(c2.cost_basis, 'rollup');               // bukan standard_cost 999.00
  assert.equal(c2.children[0].qty_per_unit, '3.6400'); // 3.5 x 1.04
  assert.equal(c2.children[0].line_cost, '37.31');     // 3.64 x 10.25 = 37.31
  assert.equal(c2.unit_cost, '37.31');
  assert.equal(r.unit_cost, '2237.31');
});

test('Make -> Buy memotong sub-pohon dan memakai standard_cost', () => {
  const buy = new Map(components); buy.set(2, { ...components.get(2), sourcing: 'buy' });
  const r = explodeBom({ lines, components: buy, rootType: 'product', rootId: 1, asOf: '2026-03-01' });
  assert.equal(r.tree[1].children.length, 0);
  assert.equal(r.tree[1].bom_ignored, true);
  assert.equal(r.unit_cost, '3199.00');                // 2200.00 + 999.00
});

test('hanya baris yang efektif pada tanggal asOf dipakai', () => {
  const dated = [...lines, line(4, ['p', 1], 1, '9.0000', { effective_from: '2026-06-01', revision: 'B' })];
  const before = explodeBom({ lines: dated.map((l) => (l.id === 1 ? { ...l, effective_to: '2026-05-31' } : l)), components, rootType: 'product', rootId: 1, asOf: '2026-03-01' });
  const after = explodeBom({ lines: dated.map((l) => (l.id === 1 ? { ...l, effective_to: '2026-05-31' } : l)), components, rootType: 'product', rootId: 1, asOf: '2026-06-15' });
  assert.equal(before.tree[0].revision, 'A');
  assert.equal(after.tree.find((n) => n.revision === 'B').quantity, '9.0000');
  assert.equal(after.tree.filter((n) => n.code === 'C1').length, 1);
});

test('alternatif tampil di bawah komponen utama tetapi tidak ikut biaya', () => {
  const withAlt = [...lines.slice(0, 1).map((l) => ({ ...l, alternative_group: 'G1' })), ...lines.slice(1),
    line(9, ['p', 1], 3, '2.0000', { is_primary: false, alternative_group: 'G1', uom: 'kg' })];
  const r = explodeBom({ lines: withAlt, components, rootType: 'product', rootId: 1, asOf: '2026-03-01' });
  assert.equal(r.tree[0].alternatives.length, 1);
  assert.equal(r.tree[0].alternatives[0].code, 'R');
  assert.equal(r.unit_cost, '2237.31');
});

test('siklus BOM terdeteksi saat ledakan dan oleh reaches()', () => {
  const cyc = [line(1, ['p', 1], 2, '1.0000'), line(2, ['c', 2], 4, '1.0000'), line(3, ['c', 4], 2, '1.0000')];
  const comps = map(comp(2, 'A', { sourcing: 'make' }), comp(4, 'B', { sourcing: 'make' }));
  assert.throws(() => explodeBom({ lines: cyc, components: comps, rootType: 'product', rootId: 1, asOf: '2026-03-01' }), /Siklus/);
  assert.equal(reaches(lines, 2, 3), true);
  assert.equal(reaches(lines, 3, 2), false);
});
