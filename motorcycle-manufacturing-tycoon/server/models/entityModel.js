// Model generik untuk tabel master yang dibatasi per save game (kolom save_id).
// Semua query selalu menyertakan save_id => data antar-save tidak pernah tercampur.
const escapeLike = (s) => s.replace(/[\\%_]/g, (m) => '\\' + m);

/**
 * @param {object} cfg
 * @param {string} cfg.table
 * @param {string[]} cfg.fields      kolom yang boleh ditulis
 * @param {string[]} cfg.searchColumns   kolom (sudah diberi alias t.) untuk pencarian LIKE
 * @param {Record<string,string>} cfg.filters   nama query param -> kolom SQL
 * @param {Record<string,string>} cfg.sorts     kunci sort -> ekspresi SQL (whitelist)
 * @param {string} [cfg.extraSelect]  ekspresi tambahan, diawali koma
 * @param {string} [cfg.joins]
 */
export function createEntityModel(cfg) {
  const { table, fields, searchColumns, filters = {}, sorts, extraSelect = '', joins = '' } = cfg;
  const defaultSort = sorts.code || Object.values(sorts)[0];

  function buildWhere(saveId, { q, filter = {} }) {
    const where = ['t.save_id = ?'];
    const params = [saveId];
    if (q) {
      where.push('(' + searchColumns.map((c) => `${c} LIKE ?`).join(' OR ') + ')');
      for (let i = 0; i < searchColumns.length; i++) params.push(`%${escapeLike(q)}%`);
    }
    for (const [param, col] of Object.entries(filters)) {
      if (filter[param] !== undefined && filter[param] !== '') {
        where.push(`${col} = ?`);
        params.push(filter[param]);
      }
    }
    return { sql: where.join(' AND '), params };
  }

  return {
    table,
    fields,
    async list(db, saveId, { q, filter, sort, dir, limit, offset }) {
      const { sql, params } = buildWhere(saveId, { q, filter });
      const order = `${sorts[sort] || defaultSort} ${dir === 'desc' ? 'DESC' : 'ASC'}, t.id ASC`;
      const [rows] = await db.query(
        `SELECT t.*${extraSelect} FROM ${table} t ${joins} WHERE ${sql} ORDER BY ${order} LIMIT ? OFFSET ?`,
        [...params, limit, offset],
      );
      const [[{ total }]] = await db.query(`SELECT COUNT(*) AS total FROM ${table} t WHERE ${sql}`, params);
      return { rows, total };
    },
    async get(db, saveId, id) {
      const [rows] = await db.query(
        `SELECT t.*${extraSelect} FROM ${table} t ${joins} WHERE t.save_id = ? AND t.id = ?`, [saveId, id]);
      return rows[0] || null;
    },
    async exists(db, saveId, id) {
      const [rows] = await db.query(`SELECT 1 FROM ${table} WHERE save_id = ? AND id = ?`, [saveId, id]);
      return rows.length > 0;
    },
    async insert(db, saveId, values) {
      const cols = fields.filter((f) => f in values);
      const [res] = await db.query(
        `INSERT INTO ${table} (save_id, ${cols.map((c) => `\`${c}\``).join(', ')}) VALUES (?, ${cols.map(() => '?').join(', ')})`,
        [saveId, ...cols.map((c) => values[c])]);
      return res.insertId;
    },
    async update(db, saveId, id, values) {
      const cols = fields.filter((f) => f in values);
      const [res] = await db.query(
        `UPDATE ${table} SET ${cols.map((c) => `\`${c}\` = ?`).join(', ')} WHERE save_id = ? AND id = ?`,
        [...cols.map((c) => values[c]), saveId, id]);
      return res.affectedRows > 0;
    },
    async remove(db, saveId, id) {
      const [res] = await db.query(`DELETE FROM ${table} WHERE save_id = ? AND id = ?`, [saveId, id]);
      return res.affectedRows > 0;
    },
  };
}
