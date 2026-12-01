import { Router } from 'express';
import { bomController, saveController } from '../controllers/saveController.js';
import { entityController } from '../controllers/entityController.js';
import { loadSave } from '../middleware/loadSave.js';

/** @param {object} d  { pool, services: {saves, dashboard, bom, revisions, entities:{...}} } */
export function createRouter({ pool, services }) {
  const r = Router();
  const sc = saveController(services);
  const bc = bomController(services);

  r.get('/health', (_req, res) => res.json({ status: 'ok' }));

  r.get('/saves', sc.list);
  r.post('/saves', sc.create);

  const scoped = Router({ mergeParams: true });
  scoped.get('/', sc.get);
  scoped.put('/', sc.rename);
  scoped.delete('/', sc.remove);
  scoped.post('/duplicate', sc.duplicate);
  scoped.get('/dashboard', sc.dashboard);

  for (const [path, svc] of Object.entries(services.entities)) {
    const c = entityController(svc);
    scoped.get(`/${path}`, c.list);
    scoped.post(`/${path}`, c.create);
    scoped.get(`/${path}/:id`, c.get);
    scoped.put(`/${path}/:id`, c.update);
    scoped.delete(`/${path}/:id`, c.remove);
  }

  scoped.get('/components/:id/revisions', bc.listRevisions);
  scoped.post('/components/:id/revisions', bc.createRevision);
  scoped.delete('/components/:id/revisions/:revId', bc.removeRevision);

  scoped.get('/bom/:parentType/:parentId', bc.get);
  scoped.post('/bom-lines', bc.createLine);
  scoped.put('/bom-lines/:id', bc.updateLine);
  scoped.delete('/bom-lines/:id', bc.removeLine);

  r.use('/saves/:saveId', loadSave(pool), scoped);
  return r;
}
