// Save game: buat game baru (dengan data awal), daftar, ganti nama, duplikat ("Simpan Sebagai"), hapus.
// Semua data permainan hidup di MySQL; setiap perubahan langsung tersimpan (autosave per transaksi).
import { ENTITIES } from '../../shared/entities.js';
import { validateEntity } from '../../shared/validate.js';
import { withTransaction } from '../config/db.js';
import { notFound, translateDbError, validationError } from '../errors.js';
import { DEFAULT_ESTATE, seedStarterData, START_CASH, START_DATE } from './starterData.js';

const SAVE_SELECT = `SELECT gs.id, gs.name, gs.game_date, gs.day_number, gs.created_at, gs.updated_at,
  c.name AS company_name, c.cash_balance
  FROM game_saves gs LEFT JOIN companies c ON c.save_id = gs.id`;

function validate(def, body) {
  const { values, errors } = validateEntity(def, body);
  if (Object.keys(errors).length) throw validationError(errors);
  return values;
}

// Urutan penyalinan: induk dulu, lalu tabel yang punya FK. fk: kolom -> tabel sumber pemetaan id.
const COPY_PLAN = [
  { table: 'companies', fk: {} },
  { table: 'machine_types', fk: {} },
  { table: 'machines', fk: { machine_type_id: 'machine_types' } },
  { table: 'components', fk: {} },
  { table: 'component_revisions', fk: { component_id: 'components' } },
  { table: 'products', fk: {} },
  { table: 'product_boms', fk: { parent_product_id: 'products', parent_component_id: 'components', child_component_id: 'components' } },
];

export function createSaveService(pool) {
  async function get(db, id) {
    const [rows] = await db.query(`${SAVE_SELECT} WHERE gs.id = ?`, [id]);
    if (!rows[0]) throw notFound('Save game');
    return rows[0];
  }

  return {
    async list() {
      const [rows] = await pool.query(`${SAVE_SELECT} ORDER BY gs.updated_at DESC, gs.id DESC`);
      return rows;
    },

    get: (id) => get(pool, id),

    async create(body) {
      const v = validate(ENTITIES.saves, body);
      try {
        const id = await withTransaction(pool, async (conn) => {
          const [res] = await conn.query('INSERT INTO game_saves (name, game_date, day_number) VALUES (?, ?, 1)', [v.name, START_DATE]);
          const saveId = res.insertId;
          await conn.query('INSERT INTO companies (save_id, name, industrial_estate, cash_balance) VALUES (?, ?, ?, ?)',
            [saveId, v.company_name, v.industrial_estate || DEFAULT_ESTATE, START_CASH]);
          await seedStarterData(conn, saveId, START_DATE);
          return saveId;
        });
        return await get(pool, id);
      } catch (err) { throw translateDbError(err); }
    },

    async rename(id, body) {
      const v = validate(ENTITIES.saveRename, body);
      try {
        const [res] = await pool.query('UPDATE game_saves SET name = ? WHERE id = ?', [v.name, id]);
        if (!res.affectedRows) throw notFound('Save game');
      } catch (err) { throw translateDbError(err); }
      return get(pool, id);
    },

    /** "Simpan Sebagai": salin seluruh data satu save ke save baru dengan id baru dan relasi yang dipetakan ulang. */
    async duplicate(id, body) {
      const v = validate(ENTITIES.saveRename, body);
      try {
        const newId = await withTransaction(pool, async (conn) => {
          const [[src]] = await conn.query('SELECT * FROM game_saves WHERE id = ? FOR UPDATE', [id]);
          if (!src) throw notFound('Save game');
          const [res] = await conn.query('INSERT INTO game_saves (name, game_date, day_number) VALUES (?, ?, ?)', [v.name, src.game_date, src.day_number]);
          const target = res.insertId;
          const maps = {};
          for (const { table, fk } of COPY_PLAN) {
            maps[table] = new Map();
            const [rows] = await conn.query(`SELECT * FROM ${table} WHERE save_id = ? ORDER BY id`, [id]);
            for (const row of rows) {
              const { id: oldId, created_at, updated_at, ...rest } = row;
              rest.save_id = target;
              for (const [col, src2] of Object.entries(fk)) if (rest[col] != null) rest[col] = maps[src2].get(rest[col]);
              const [ins] = await conn.query(`INSERT INTO ${table} SET ?`, [rest]);
              maps[table].set(oldId, ins.insertId);
            }
          }
          return target;
        });
        return await get(pool, newId);
      } catch (err) { throw translateDbError(err); }
    },

    async remove(id) {
      // Hapus eksplisit berurutan (anak -> induk) dalam satu transaksi. Mengandalkan cascade dari game_saves saja
      // TIDAK aman: urutan cascade InnoDB tidak terjamin dan FK RESTRICT (fk_bom_child, fk_machines_type) bisa menolaknya.
      await withTransaction(pool, async (conn) => {
        const [[row]] = await conn.query('SELECT id FROM game_saves WHERE id = ? FOR UPDATE', [id]);
        if (!row) throw notFound('Save game');
        for (const table of ['product_boms', 'component_revisions', 'machines', 'products', 'components', 'machine_types', 'companies']) {
          await conn.query(`DELETE FROM ${table} WHERE save_id = ?`, [id]);
        }
        await conn.query('DELETE FROM game_saves WHERE id = ?', [id]);
      });
    },
  };
}
