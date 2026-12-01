// Perakitan aplikasi Express. createApp({pool}) dipakai oleh server asli maupun pengujian.
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { componentModel, machineModel, machineTypeModel, productModel } from './models/definitions.js';
import { apiNotFound, errorHandler } from './middleware/errorHandler.js';
import { createRouter } from './routes/index.js';
import { createBomService } from './services/bomService.js';
import { createDashboardService } from './services/dashboardService.js';
import { createEntityService } from './services/entityService.js';
import { createRevisionService, createInitialRevision } from './services/revisionService.js';
import { createSaveService } from './services/saveService.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

export function createApp({ pool }) {
  const registry = { products: productModel, components: componentModel, machineTypes: machineTypeModel, machines: machineModel };
  const services = {
    saves: createSaveService(pool),
    dashboard: createDashboardService(pool),
    bom: createBomService(pool),
    revisions: createRevisionService(pool),
    entities: {
      products: createEntityService(pool, 'products', productModel, registry),
      components: createEntityService(pool, 'components', componentModel, registry, {
        afterCreate: (conn, saveId, id) => createInitialRevision(conn, saveId, id),
      }),
      'machine-types': createEntityService(pool, 'machineTypes', machineTypeModel, registry),
      machines: createEntityService(pool, 'machines', machineModel, registry),
    },
  };

  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '100kb' }));
  app.use('/api', createRouter({ pool, services }), apiNotFound);
  app.use('/shared', express.static(path.join(root, 'shared')));
  app.use(express.static(path.join(root, 'client')));
  app.use(errorHandler);
  return app;
}
