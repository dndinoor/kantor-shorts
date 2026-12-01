import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ENTITIES } from '../shared/entities.js';
import { formatDecimal, isValidDate, parseDecimal, validateEntity } from '../shared/validate.js';

const okProduct = { code: 'prd-1', name: 'Motor Uji', category: 'scooter', engine_cc: 125 };

test('produk valid: kode di-uppercase, default terisi, desimal berskala tetap', () => {
  const { values, errors } = validateEntity(ENTITIES.products, { ...okProduct, selling_price: 17900000.1 });
  assert.deepEqual(errors, {});
  assert.equal(values.code, 'PRD-1');
  assert.equal(values.selling_price, '17900000.10');
  assert.equal(values.manufacturing_cost, '0.00');
  assert.equal(values.status, 'development');
});

test('field wajib, enum, dan rentang divalidasi', () => {
  const { errors } = validateEntity(ENTITIES.products, { code: '', name: '', category: 'tank', engine_cc: 5, selling_price: '-1' });
  for (const f of ['code', 'name', 'category', 'engine_cc', 'selling_price']) assert.ok(errors[f], `harus ada error untuk ${f}`);
});

test('format kode ditolak bila mengandung spasi/simbol', () => {
  assert.ok(validateEntity(ENTITIES.products, { ...okProduct, code: 'A B' }).errors.code);
  assert.ok(validateEntity(ENTITIES.products, { ...okProduct, code: 'A;DROP' }).errors.code);
});

test('desimal: tolak presisi berlebih dan noise floating point, terima string/angka valid', () => {
  assert.equal(parseDecimal('10.123', 2), null);
  assert.equal(parseDecimal(0.1 + 0.2, 2), null);          // 0.30000000000000004
  assert.equal(parseDecimal('10.120', 2), 1012n);          // nol di belakang boleh
  assert.equal(parseDecimal(1e-7, 2), null);
  assert.equal(parseDecimal('abc', 2), null);
  assert.equal(formatDecimal(-1205n, 2), '-12.05');
  assert.equal(formatDecimal(5n, 4), '0.0005');
});

test('tanggal kalender divalidasi (bukan hanya format)', () => {
  assert.equal(isValidDate('2026-02-28'), true);
  assert.equal(isValidDate('2026-02-30'), false);
  assert.equal(isValidDate('26-1-1'), false);
});

test('aturan lintas-field BOM: tanggal akhir >= tanggal mulai, alternatif wajib punya grup', () => {
  const base = { parent_type: 'product', parent_id: 1, child_component_id: 2, quantity: '1', uom: 'pcs', effective_from: '2026-02-01' };
  assert.ok(validateEntity(ENTITIES.bomLines, { ...base, effective_to: '2026-01-01' }).errors.effective_to);
  assert.ok(validateEntity(ENTITIES.bomLines, { ...base, is_primary: '0' }).errors.alternative_group);
  assert.deepEqual(validateEntity(ENTITIES.bomLines, base).errors, {});
});
