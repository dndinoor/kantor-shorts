import { intParam, wrap } from './helpers.js';

/** Controller CRUD generik untuk entitas master berskala save game. */
export function entityController(service) {
  return {
    list: wrap(async (req, res) => res.json(await service.list(req.saveId, req.query))),
    get: wrap(async (req, res) => res.json({ data: await service.get(req.saveId, intParam(req, 'id')) })),
    create: wrap(async (req, res) => res.status(201).json({ data: await service.create(req.saveId, req.body) })),
    update: wrap(async (req, res) => res.json({ data: await service.update(req.saveId, intParam(req, 'id'), req.body) })),
    remove: wrap(async (req, res) => { await service.remove(req.saveId, intParam(req, 'id')); res.status(204).end(); }),
  };
}
