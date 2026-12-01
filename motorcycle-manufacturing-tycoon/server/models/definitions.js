// Konfigurasi model per entitas master. Daftar kolom tulis diambil dari shared/entities.js.
import { ENTITIES } from '../../shared/entities.js';
import { createEntityModel } from './entityModel.js';

const names = (key) => ENTITIES[key].fields.map((f) => f.name);

export const productModel = createEntityModel({
  table: 'products', fields: names('products'),
  searchColumns: ['t.code', 't.name'],
  filters: { category: 't.category', status: 't.status' },
  sorts: { code: 't.code', name: 't.name', category: 't.category', engine_cc: 't.engine_cc', selling_price: 't.selling_price', status: 't.status' },
  extraSelect: `, (SELECT COUNT(*) FROM product_boms b WHERE b.save_id = t.save_id AND b.parent_product_id = t.id) AS bom_lines`,
});

export const componentModel = createEntityModel({
  table: 'components', fields: names('components'),
  searchColumns: ['t.code', 't.name'],
  filters: { component_type: 't.component_type', sourcing: 't.sourcing' },
  sorts: { code: 't.code', name: 't.name', component_type: 't.component_type', sourcing: 't.sourcing', standard_cost: 't.standard_cost' },
  joins: 'JOIN game_saves gs ON gs.id = t.save_id',
  extraSelect: `,
    (SELECT r.revision_code FROM component_revisions r
       WHERE r.component_id = t.id AND r.effective_date <= gs.game_date
       ORDER BY r.effective_date DESC, r.id DESC LIMIT 1) AS current_revision,
    (SELECT COUNT(*) FROM product_boms b WHERE b.save_id = t.save_id AND b.parent_component_id = t.id) AS bom_lines,
    (SELECT COUNT(*) FROM product_boms b WHERE b.save_id = t.save_id AND b.child_component_id = t.id) AS used_in_lines`,
});

export const machineTypeModel = createEntityModel({
  table: 'machine_types', fields: names('machineTypes'),
  searchColumns: ['t.code', 't.name'],
  filters: { process: 't.process' },
  sorts: { code: 't.code', name: 't.name', process: 't.process', cycle_time_sec: 't.cycle_time_sec', purchase_price: 't.purchase_price' },
  extraSelect: `, (SELECT COUNT(*) FROM machines m WHERE m.save_id = t.save_id AND m.machine_type_id = t.id) AS machine_count`,
});

export const machineModel = createEntityModel({
  table: 'machines', fields: names('machines'),
  searchColumns: ['t.code', 't.name', 'mt.name'],
  filters: { status: 't.status', machine_type_id: 't.machine_type_id', process: 'mt.process' },
  sorts: { code: 't.code', name: 't.name', status: 't.status', condition_pct: 't.condition_pct', purchase_date: 't.purchase_date' },
  joins: 'JOIN machine_types mt ON mt.save_id = t.save_id AND mt.id = t.machine_type_id',
  extraSelect: ', mt.name AS machine_type_name, mt.process AS process',
});
