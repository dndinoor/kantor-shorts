import { notFound } from '../errors.js';
import { wrap, intParam } from '../controllers/helpers.js';

/** Memastikan :saveId ada, lalu menaruhnya di req.saveId. Semua query master data memakai nilai ini. */
export const loadSave = (pool) => wrap(async (req, _res, next) => {
  const id = intParam(req, 'saveId');
  const [rows] = await pool.query('SELECT id FROM game_saves WHERE id = ?', [id]);
  if (!rows.length) throw notFound('Save game');
  req.saveId = id;
  next();
});
