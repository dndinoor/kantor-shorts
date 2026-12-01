// Ringkasan dashboard perusahaan: kas, tanggal, jumlah master, biaya material hasil roll-up BOM, dan peringatan data.
import { notFound } from '../errors.js';
import { explodeBom } from './bomExplosion.js';
import { formatDecimal, parseDecimal } from './decimal.js';
import { loadBomContext } from './bomService.js';

export function createDashboardService(pool) {
  return {
    async get(saveId) {
      const [[save]] = await pool.query(
        `SELECT gs.id, gs.name, gs.game_date, gs.day_number, c.name AS company_name, c.industrial_estate, c.cash_balance
         FROM game_saves gs LEFT JOIN companies c ON c.save_id = gs.id WHERE gs.id = ?`, [saveId]);
      if (!save) throw notFound('Save game');
      const count = async (sql) => (await pool.query(sql, [saveId]))[0];
      const [[totals]] = await pool.query(
        `SELECT (SELECT COUNT(*) FROM products WHERE save_id = ?) AS products,
                (SELECT COUNT(*) FROM components WHERE save_id = ?) AS components,
                (SELECT COUNT(*) FROM machine_types WHERE save_id = ?) AS machine_types,
                (SELECT COUNT(*) FROM machines WHERE save_id = ?) AS machines,
                (SELECT COUNT(*) FROM product_boms WHERE save_id = ?) AS bom_lines`, Array(5).fill(saveId));
      const bySourcing = await count('SELECT sourcing AS k, COUNT(*) AS n FROM components WHERE save_id = ? GROUP BY sourcing');
      const byStatus = await count('SELECT status AS k, COUNT(*) AS n FROM machines WHERE save_id = ? GROUP BY status');

      const ctx = await loadBomContext(pool, saveId);
      const lines = ctx.lines.map((l) => ({ ...l, is_primary: !!l.is_primary }));
      const [products] = await pool.query('SELECT * FROM products WHERE save_id = ? ORDER BY code', [saveId]);
      const productRows = products.map((p) => {
        const { unit_cost, line_count } = explodeBom({ lines, components: ctx.components, rootType: 'product', rootId: p.id, asOf: ctx.gameDate });
        const margin = parseDecimal(p.selling_price, 2) - parseDecimal(unit_cost, 2);
        return { id: p.id, code: p.code, name: p.name, category: p.category, status: p.status, selling_price: p.selling_price,
          manufacturing_cost: p.manufacturing_cost, bom_material_cost: unit_cost, price_minus_material: formatDecimal(margin, 2), bom_lines: line_count };
      });

      const alerts = [];
      for (const p of productRows) {
        if (p.bom_lines === 0) alerts.push({ level: 'warn', text: `Produk ${p.code} belum memiliki BOM aktif.` });
        else if (p.status === 'active' && parseDecimal(p.price_minus_material, 2) < 0n) alerts.push({ level: 'danger', text: `Harga jual ${p.code} lebih rendah dari biaya material BOM.` });
      }
      const [broken] = await pool.query(`SELECT code FROM machines WHERE save_id = ? AND status = 'breakdown'`, [saveId]);
      for (const m of broken) alerts.push({ level: 'danger', text: `Mesin ${m.code} sedang breakdown.` });
      const [idleTypes] = await pool.query(
        `SELECT code FROM machine_types t WHERE save_id = ? AND NOT EXISTS (SELECT 1 FROM machines m WHERE m.save_id = t.save_id AND m.machine_type_id = t.id)`, [saveId]);
      if (idleTypes.length) alerts.push({ level: 'info', text: `${idleTypes.length} tipe mesin belum dimiliki (tersedia untuk dibeli di tahap berikutnya).` });
      const [makeNoBom] = await pool.query(
        `SELECT code FROM components c WHERE save_id = ? AND sourcing = 'make' AND component_type IN ('assembly','sub_assembly')
         AND NOT EXISTS (SELECT 1 FROM product_boms b WHERE b.save_id = c.save_id AND b.parent_component_id = c.id)`, [saveId]);
      for (const c of makeNoBom) alerts.push({ level: 'warn', text: `Komponen ${c.code} berstatus Make tetapi belum punya BOM.` });

      return {
        save, totals,
        components_by_sourcing: Object.fromEntries(bySourcing.map((r) => [r.k, r.n])),
        machines_by_status: Object.fromEntries(byStatus.map((r) => [r.k, r.n])),
        products: productRows, alerts,
      };
    },
  };
}
