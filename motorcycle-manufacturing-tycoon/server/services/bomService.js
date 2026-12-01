// Service BOM: tampilan ledakan, CRUD baris BOM dengan validasi integritas.
import { ENTITIES } from '../../shared/entities.js';
import { validateEntity } from '../../shared/validate.js';
import { withTransaction } from '../config/db.js';
import { badRequest, notFound, translateDbError, validationError } from '../errors.js';
import { explodeBom, reaches } from './bomExplosion.js';

const def = ENTITIES.bomLines;

export async function loadBomContext(db, saveId) {
  const [[save]] = await db.query('SELECT id, game_date FROM game_saves WHERE id = ?', [saveId]);
  const [lines] = await db.query('SELECT * FROM product_boms WHERE save_id = ? ORDER BY id', [saveId]);
  const [comps] = await db.query(
    'SELECT id, code, name, component_type, sourcing, uom, standard_cost FROM components WHERE save_id = ?', [saveId]);
  return { gameDate: save.game_date, lines, components: new Map(comps.map((c) => [c.id, c])) };
}

const normLine = (l) => ({ ...l, is_primary: !!l.is_primary });

async function one(db, sql, params) {
  const [rows] = await db.query(sql, params);
  return rows[0] || null;
}

// is_primary boleh dikirim sebagai boolean/angka/string; validator memakai enum '1' | '0'.
const flagToString = (v) => (v === undefined || v === null || v === '' ? undefined : String(v === true ? 1 : v === false ? 0 : v));

async function getParent(db, saveId, type, id) {
  const table = type === 'product' ? 'products' : 'components';
  const [rows] = await db.query(`SELECT * FROM ${table} WHERE save_id = ? AND id = ?`, [saveId, id]);
  return rows[0] || null;
}

export function createBomService(pool) {
  async function getBom(saveId, type, id) {
    if (!['product', 'component'].includes(type)) throw badRequest('Tipe induk BOM harus product atau component');
    const parent = await getParent(pool, saveId, type, id);
    if (!parent) throw notFound(type === 'product' ? 'Produk' : 'Komponen');
    const ctx = await loadBomContext(pool, saveId);
    const lines = ctx.lines.map(normLine);
    const { tree, unit_cost } = explodeBom({ lines, components: ctx.components, rootType: type, rootId: id, asOf: ctx.gameDate });
    const key = type === 'product' ? 'parent_product_id' : 'parent_component_id';
    const direct = lines.filter((l) => l[key] === id).map((l) => {
      const c = ctx.components.get(l.child_component_id);
      return { ...l, child_code: c?.code, child_name: c?.name, child_sourcing: c?.sourcing };
    });
    return { parent: { type, id, code: parent.code, name: parent.name }, as_of: ctx.gameDate, unit_material_cost: unit_cost, tree, lines: direct };
  }

  /** Validasi seluruh aturan integritas BOM di dalam transaksi (save di-lock agar serial). */
  async function validateLine(conn, saveId, values, selfId) {
    const errors = {};
    const parent = await getParent(conn, saveId, values.parent_type, values.parent_id);
    if (!parent) throw validationError({ parent_id: 'Induk BOM tidak ditemukan pada save game ini' });
    const child = await one(conn, 'SELECT * FROM components WHERE save_id = ? AND id = ?', [saveId, values.child_component_id]);
    if (!child) throw validationError({ child_component_id: 'Komponen anak tidak ditemukan pada save game ini' });
    if (values.parent_type === 'component' && parent.component_type === 'raw_material') {
      errors.parent_id = 'Bahan baku tidak dapat memiliki BOM';
    }
    if (values.uom !== child.uom) errors.uom = `Satuan harus sama dengan satuan komponen (${child.uom}); belum ada konversi satuan`;

    const [all] = await conn.query('SELECT * FROM product_boms WHERE save_id = ?', [saveId]);
    const others = all.filter((l) => l.id !== selfId);
    if (values.parent_type === 'component') {
      if (child.id === parent.id || reaches(others, child.id, parent.id)) {
        errors.child_component_id = `Siklus BOM: ${child.code} sudah (tidak langsung) memakai ${parent.code}`;
      }
    }
    const pk = values.parent_type === 'product' ? 'parent_product_id' : 'parent_component_id';
    const siblings = others.filter((l) => l[pk] === parent.id);
    const overlaps = (a, b) => (!b.effective_to || a.effective_from <= b.effective_to) && (!a.effective_to || b.effective_from <= a.effective_to);
    const range = { effective_from: values.effective_from, effective_to: values.effective_to };
    if (siblings.some((l) => l.child_component_id === child.id && overlaps(range, l))) {
      errors.child_component_id ||= `${child.code} sudah ada di BOM ini pada rentang tanggal yang tumpang tindih`;
    }
    if (values.alternative_group) {
      const sameGroup = siblings.filter((l) => l.alternative_group === values.alternative_group);
      if (values.is_primary === '1' && sameGroup.some((l) => l.is_primary && overlaps(range, l))) {
        errors.alternative_group = 'Grup alternatif ini sudah punya komponen utama pada rentang tanggal tsb';
      }
      if (values.is_primary === '0' && !sameGroup.some((l) => l.is_primary)) {
        errors.alternative_group = 'Buat komponen utama untuk grup alternatif ini terlebih dahulu';
      }
    }
    if (Object.keys(errors).length) throw validationError(errors);
    return { parent, child };
  }

  const toRow = (saveId, v, parentCol) => ({
    save_id: saveId, parent_product_id: null, parent_component_id: null, [parentCol]: v.parent_id,
    child_component_id: v.child_component_id, quantity: v.quantity, uom: v.uom,
    scrap_allowance_pct: v.scrap_allowance_pct, revision: v.revision, effective_from: v.effective_from,
    effective_to: v.effective_to, alternative_group: v.alternative_group, is_primary: v.is_primary === '1' ? 1 : 0,
  });

  async function save(saveId, body, existing) {
    const input = { ...body, is_primary: flagToString(body.is_primary) };
    if (existing) { // induk tidak boleh dipindah lewat update
      input.parent_type = existing.parent_product_id ? 'product' : 'component';
      input.parent_id = existing.parent_product_id || existing.parent_component_id;
    }
    const { values, errors } = validateEntity(def, input);
    if (Object.keys(errors).length) throw validationError(errors);
    try {
      return await withTransaction(pool, async (conn) => {
        await conn.query('SELECT id FROM game_saves WHERE id = ? FOR UPDATE', [saveId]); // serialisasi edit BOM
        await validateLine(conn, saveId, values, existing?.id);
        const row = toRow(saveId, values, values.parent_type === 'product' ? 'parent_product_id' : 'parent_component_id');
        let id = existing?.id;
        if (existing) {
          const { save_id, ...set } = row;
          await conn.query('UPDATE product_boms SET ? WHERE save_id = ? AND id = ?', [set, saveId, id]);
        } else {
          const [res] = await conn.query('INSERT INTO product_boms SET ?', [row]);
          id = res.insertId;
        }
        return normLine(await one(conn, 'SELECT * FROM product_boms WHERE id = ?', [id]));
      });
    } catch (err) { throw translateDbError(err); }
  }

  return {
    getBom,
    createLine: (saveId, body) => save(saveId, body, null),
    async updateLine(saveId, id, body) {
      const existing = await one(pool, 'SELECT * FROM product_boms WHERE save_id = ? AND id = ?', [saveId, id]);
      if (!existing) throw notFound('Baris BOM');
      return save(saveId, body, existing);
    },
    async removeLine(saveId, id) {
      const [res] = await pool.query('DELETE FROM product_boms WHERE save_id = ? AND id = ?', [saveId, id]);
      if (!res.affectedRows) throw notFound('Baris BOM');
    },
  };
}
