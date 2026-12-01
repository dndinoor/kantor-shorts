import { intParam, wrap } from './helpers.js';

export function saveController({ saves, dashboard }) {
  return {
    list: wrap(async (_req, res) => res.json({ data: await saves.list() })),
    create: wrap(async (req, res) => res.status(201).json({ data: await saves.create(req.body) })),
    get: wrap(async (req, res) => res.json({ data: await saves.get(req.saveId) })),
    rename: wrap(async (req, res) => res.json({ data: await saves.rename(req.saveId, req.body) })),
    duplicate: wrap(async (req, res) => res.status(201).json({ data: await saves.duplicate(req.saveId, req.body) })),
    remove: wrap(async (req, res) => { await saves.remove(req.saveId); res.status(204).end(); }),
    dashboard: wrap(async (req, res) => res.json({ data: await dashboard.get(req.saveId) })),
  };
}

export function bomController({ bom, revisions }) {
  return {
    get: wrap(async (req, res) => res.json({ data: await bom.getBom(req.saveId, req.params.parentType, intParam(req, 'parentId')) })),
    createLine: wrap(async (req, res) => res.status(201).json({ data: await bom.createLine(req.saveId, req.body) })),
    updateLine: wrap(async (req, res) => res.json({ data: await bom.updateLine(req.saveId, intParam(req, 'id'), req.body) })),
    removeLine: wrap(async (req, res) => { await bom.removeLine(req.saveId, intParam(req, 'id')); res.status(204).end(); }),
    listRevisions: wrap(async (req, res) => res.json({ data: await revisions.list(req.saveId, intParam(req, 'id')) })),
    createRevision: wrap(async (req, res) => res.status(201).json({ data: await revisions.create(req.saveId, intParam(req, 'id'), req.body) })),
    removeRevision: wrap(async (req, res) => { await revisions.remove(req.saveId, intParam(req, 'id'), intParam(req, 'revId')); res.status(204).end(); }),
  };
}
