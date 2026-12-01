// Ledakan BOM multi-level (fungsi murni, tanpa database) + roll-up biaya material.
//
// Aturan:
//  * Hanya baris AKTIF pada tanggal `asOf` (effective_from <= asOf <= effective_to/NULL) yang dipakai.
//  * Baris is_primary=0 adalah ALTERNATIF: ditampilkan di bawah komponen utama sewaktu grup alternatif yang sama,
//    tetapi tidak ikut biaya/kebutuhan material.
//  * Scrap allowance menaikkan kebutuhan: qty_efektif = qty * (1 + scrap%). Berlaku bertingkat (kumulatif).
//  * Komponen dengan sourcing != 'make' diperlakukan sebagai pembelian: biaya = standard_cost dan
//    BOM-nya TIDAK diledakkan (mengganti Make -> Buy otomatis memotong sub-pohon).
//  * Komponen 'make' yang punya BOM aktif: biaya = roll-up anak-anaknya; tanpa BOM: standard_cost.
//  * Semua hitungan memakai BigInt (qty 4 digit, uang 2 digit) dengan pembulatan half-up.
import { applyScrap, formatDecimal, lineCost, parseDecimal, roundDiv } from './decimal.js';

const MAX_DEPTH = 12;

export const isActive = (line, asOf) =>
  line.effective_from <= asOf && (!line.effective_to || line.effective_to >= asOf);

export function parentKey(type, id) { return `${type}:${id}`; }
const lineParentKey = (l) => (l.parent_product_id ? parentKey('product', l.parent_product_id) : parentKey('component', l.parent_component_id));

/**
 * @param {{lines:object[], components:Map<number,object>, rootType:'product'|'component', rootId:number, asOf:string}} p
 * @returns {{tree:object[], unit_cost:string, line_count:number}}
 */
export function explodeBom({ lines, components, rootType, rootId, asOf }) {
  const byParent = new Map();
  for (const l of lines) {
    if (!isActive(l, asOf)) continue;
    const k = lineParentKey(l);
    if (!byParent.has(k)) byParent.set(k, []);
    byParent.get(k).push(l);
  }
  const allByParent = new Set(lines.map(lineParentKey)); // termasuk yang tidak aktif (untuk info)

  function build(key, cumQty4, path, level) {
    if (level > MAX_DEPTH) throw new Error('BOM terlalu dalam (kemungkinan siklus)');
    const own = byParent.get(key) || [];
    const primaries = own.filter((l) => l.is_primary);
    const alts = own.filter((l) => !l.is_primary);
    const children = [];
    let total2 = 0n;
    for (const line of primaries) {
      const comp = components.get(line.child_component_id);
      if (!comp) continue;
      if (path.has(comp.id)) throw new Error(`Siklus BOM terdeteksi pada komponen ${comp.code}`);
      const qty4 = parseDecimal(line.quantity, 4);
      const scrap2 = parseDecimal(line.scrap_allowance_pct, 2);
      const effQty4 = applyScrap(qty4, scrap2);               // per 1 unit induk
      const cumChild4 = roundDiv(cumQty4 * effQty4, 10000n);  // per 1 unit produk akhir
      const ck = parentKey('component', comp.id);
      const explodable = comp.sourcing === 'make';
      let sub = { children: [], total2: 0n };
      if (explodable) {
        path.add(comp.id);
        sub = build(ck, cumChild4, path, level + 1);
        path.delete(comp.id);
      }
      const rolled = explodable && sub.children.length > 0;
      const unit2 = rolled ? sub.total2 : parseDecimal(comp.standard_cost, 2);
      const cost2 = lineCost(effQty4, unit2);
      total2 += cost2;
      children.push({
        line_id: line.id, level, component_id: comp.id, code: comp.code, name: comp.name,
        component_type: comp.component_type, sourcing: comp.sourcing,
        uom: line.uom, quantity: line.quantity, scrap_allowance_pct: line.scrap_allowance_pct,
        revision: line.revision, effective_from: line.effective_from, effective_to: line.effective_to,
        alternative_group: line.alternative_group,
        qty_per_parent: formatDecimal(effQty4, 4),
        qty_per_unit: formatDecimal(cumChild4, 4),
        unit_cost: formatDecimal(unit2, 2),
        line_cost: formatDecimal(cost2, 2),
        cost_basis: rolled ? 'rollup' : 'standard',
        bom_ignored: !explodable && allByParent.has(ck), // punya BOM tetapi di-Buy/Outsource
        alternatives: alts.filter((a) => a.alternative_group && a.alternative_group === line.alternative_group)
          .map((a) => ({ line_id: a.id, ...altInfo(a, components) })),
        children: sub.children,
      });
    }
    return { children, total2 };
  }

  const root = build(parentKey(rootType, rootId), 10000n, new Set(rootType === 'component' ? [rootId] : []), 1);
  return { tree: root.children, unit_cost: formatDecimal(root.total2, 2), line_count: lines.filter((l) => lineParentKey(l) === parentKey(rootType, rootId)).length };
}

function altInfo(line, components) {
  const c = components.get(line.child_component_id);
  return { component_id: c?.id, code: c?.code, name: c?.name, quantity: line.quantity, uom: line.uom, unit_cost: c?.standard_cost };
}

/** Cari apakah `targetId` dapat dicapai dari `startId` lewat anak-anak BOM (semua tanggal). Untuk deteksi siklus. */
export function reaches(lines, startId, targetId) {
  const children = new Map();
  for (const l of lines) {
    if (!l.parent_component_id) continue;
    if (!children.has(l.parent_component_id)) children.set(l.parent_component_id, []);
    children.get(l.parent_component_id).push(l.child_component_id);
  }
  const seen = new Set();
  const stack = [startId];
  while (stack.length) {
    const cur = stack.pop();
    if (cur === targetId) return true;
    if (seen.has(cur)) continue;
    seen.add(cur);
    for (const c of children.get(cur) || []) stack.push(c);
  }
  return false;
}
