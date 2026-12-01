// Service CRUD generik: validasi (shared) -> cek referensi satu-save -> transaksi -> model.
import { ENTITIES } from '../../shared/entities.js';
import { validateEntity } from '../../shared/validate.js';
import { withTransaction } from '../config/db.js';
import { notFound, translateDbError, validationError } from '../errors.js';

export function parsePaging(query, sortable) {
  const limit = Math.min(Math.max(parseInt(query.limit, 10) || 50, 1), 200);
  const page = Math.max(parseInt(query.page, 10) || 1, 1);
  const sort = sortable.includes(query.sort) ? query.sort : 'code';
  const dir = query.dir === 'desc' ? 'desc' : 'asc';
  return { limit, page, offset: (page - 1) * limit, sort, dir };
}

/**
 * @param {import('mysql2/promise').Pool} pool
 * @param {string} entityKey  kunci pada ENTITIES
 * @param {object} model      hasil createEntityModel
 * @param {object} registry   { entityKey: model } untuk cek referensi FK
 * @param {object} [hooks]    { afterCreate(conn, saveId, id, values) }
 */
export function createEntityService(pool, entityKey, model, registry, hooks = {}) {
  const def = ENTITIES[entityKey];

  async function checkRefs(conn, saveId, values) {
    const errors = {};
    for (const f of def.fields) {
      if (f.type === 'fk' && f.ref && values[f.name] != null) {
        if (!(await registry[f.ref].exists(conn, saveId, values[f.name]))) {
          errors[f.name] = `${f.label} tidak ditemukan pada save game ini`;
        }
      }
    }
    if (Object.keys(errors).length) throw validationError(errors);
  }

  function validate(body) {
    const { values, errors } = validateEntity(def, body);
    if (Object.keys(errors).length) throw validationError(errors);
    return values;
  }

  return {
    async list(saveId, query) {
      const paging = parsePaging(query, def.sortable || ['code']);
      const filter = {};
      for (const f of def.filters || []) if (query[f.field] !== undefined) filter[f.field] = query[f.field];
      const q = typeof query.q === 'string' ? query.q.trim().slice(0, 100) : '';
      const { rows, total } = await model.list(pool, saveId, { q, filter, sort: paging.sort, dir: paging.dir, limit: paging.limit, offset: paging.offset });
      return { data: rows, meta: { total, page: paging.page, limit: paging.limit } };
    },

    async get(saveId, id) {
      const row = await model.get(pool, saveId, id);
      if (!row) throw notFound(def.label);
      return row;
    },

    async create(saveId, body) {
      const values = validate(body);
      try {
        const id = await withTransaction(pool, async (conn) => {
          await checkRefs(conn, saveId, values);
          const newId = await model.insert(conn, saveId, values);
          if (hooks.afterCreate) await hooks.afterCreate(conn, saveId, newId, values);
          return newId;
        });
        return await model.get(pool, saveId, id);
      } catch (err) { throw translateDbError(err); }
    },

    async update(saveId, id, body) {
      const values = validate(body);
      try {
        await withTransaction(pool, async (conn) => {
          if (!(await model.exists(conn, saveId, id))) throw notFound(def.label);
          await checkRefs(conn, saveId, values);
          await model.update(conn, saveId, id, values);
        });
        return await model.get(pool, saveId, id);
      } catch (err) { throw translateDbError(err); }
    },

    async remove(saveId, id) {
      try {
        const ok = await model.remove(pool, saveId, id);
        if (!ok) throw notFound(def.label);
      } catch (err) { throw translateDbError(err); }
    },
  };
}
