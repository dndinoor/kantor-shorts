// Revisi komponen (component_revisions). Revisi 'A' dibuat otomatis saat komponen dibuat.
import { ENTITIES } from '../../shared/entities.js';
import { validateEntity } from '../../shared/validate.js';
import { conflict, notFound, translateDbError, validationError } from '../errors.js';

export async function createInitialRevision(conn, saveId, componentId) {
  const [[save]] = await conn.query('SELECT game_date FROM game_saves WHERE id = ?', [saveId]);
  await conn.query(
    `INSERT INTO component_revisions (save_id, component_id, revision_code, effective_date, change_note) VALUES (?, ?, 'A', ?, 'Revisi awal')`,
    [saveId, componentId, save.game_date]);
}

export function createRevisionService(pool) {
  async function assertComponent(saveId, componentId) {
    const [rows] = await pool.query('SELECT 1 FROM components WHERE save_id = ? AND id = ?', [saveId, componentId]);
    if (!rows.length) throw notFound('Komponen');
  }
  return {
    async list(saveId, componentId) {
      await assertComponent(saveId, componentId);
      const [rows] = await pool.query(
        `SELECT r.*, (r.effective_date <= gs.game_date) AS is_effective FROM component_revisions r
         JOIN game_saves gs ON gs.id = r.save_id
         WHERE r.save_id = ? AND r.component_id = ? ORDER BY r.effective_date DESC, r.id DESC`, [saveId, componentId]);
      return rows.map((r) => ({ ...r, is_effective: !!r.is_effective }));
    },
    async create(saveId, componentId, body) {
      await assertComponent(saveId, componentId);
      const { values, errors } = validateEntity(ENTITIES.revisions, body);
      if (Object.keys(errors).length) throw validationError(errors);
      try {
        const [res] = await pool.query(
          'INSERT INTO component_revisions (save_id, component_id, revision_code, effective_date, change_note) VALUES (?, ?, ?, ?, ?)',
          [saveId, componentId, values.revision_code, values.effective_date, values.change_note]);
        const [[row]] = await pool.query('SELECT * FROM component_revisions WHERE id = ?', [res.insertId]);
        return row;
      } catch (err) { throw translateDbError(err); }
    },
    async remove(saveId, componentId, revId) {
      await assertComponent(saveId, componentId);
      const [[{ n }]] = await pool.query('SELECT COUNT(*) AS n FROM component_revisions WHERE save_id = ? AND component_id = ?', [saveId, componentId]);
      if (n <= 1) throw conflict('Komponen harus memiliki minimal satu revisi');
      const [res] = await pool.query('DELETE FROM component_revisions WHERE save_id = ? AND component_id = ? AND id = ?', [saveId, componentId, revId]);
      if (!res.affectedRows) throw notFound('Revisi');
    },
  };
}
