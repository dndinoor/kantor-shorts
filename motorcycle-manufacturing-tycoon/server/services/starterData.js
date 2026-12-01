// Data awal game baru (FIKTIF; angka hanya untuk keperluan gameplay, bukan data biaya perusahaan nyata).
// Perusahaan: "PT Bayu Karya Motor" -- merek & model fiktif. Semua kode part memakai awalan sendiri.
//
// Struktur BOM (multi-level):
//   Produk -> [Engine Assy, Frame Assy, Wheel Front, Wheel Rear, Wiring Harness, Fuel Tank, Body Set, Exhaust, Fasteners]
//   Engine/Frame/Wheel/Body -> sub komponen -> bahan baku.
// Pada awal permainan Engine, Body Set, dan Exhaust berstatus BUY (pabrik kecil). Pemain dapat mengubahnya menjadi MAKE;
// BOM di bawahnya sudah disiapkan sehingga biaya roll-up langsung berubah.
export const START_CASH = '25000000000.00';
export const START_DATE = '2026-01-01';
export const DEFAULT_ESTATE = 'Kawasan Industri Cikarang - Blok C (fiktif)';

const MODELS = [
  { suf: 'UB110', cc: 110, code: 'MMT-UB110', name: 'Bayu Lincah 110', cat: 'underbone', status: 'active', price: '17900000', mfg: '10500000', demand: 3000,
    eng: '3900000', piston: '240000', crank: '410000', clutch: '230000', gear: '520000', fi: '450000', wir: '185000',
    fork: '380000', shock: '210000', rimF: '260000', rimR: '280000', tireF: '165000', tireR: '195000', tank: '320000', body: '1250000', exh: '310000', sprocket: '85000', alu: '3.2', pipe: '6.8' },
  { suf: 'SC125', cc: 125, code: 'MMT-SC125', name: 'Bayu Sigra 125', cat: 'scooter', status: 'development', price: '22500000', mfg: '12800000', demand: 2500,
    eng: '4600000', piston: '280000', crank: '460000', clutch: '260000', gear: '610000', fi: '520000', wir: '215000',
    fork: '420000', shock: '260000', rimF: '290000', rimR: '310000', tireF: '190000', tireR: '215000', tank: '350000', body: '1850000', exh: '360000', sprocket: null, alu: '3.6', pipe: '5.2' },
  { suf: 'SP150', cc: 150, code: 'MMT-SP150', name: 'Bayu Rajawali 150', cat: 'sport', status: 'development', price: '31900000', mfg: '19400000', demand: 1500,
    eng: '6100000', piston: '360000', crank: '590000', clutch: '340000', gear: '780000', fi: '690000', wir: '260000',
    fork: '1150000', shock: '620000', rimF: '520000', rimR: '580000', tireF: '340000', tireR: '410000', tank: '480000', body: '2400000', exh: '540000', sprocket: '120000', alu: '4.1', pipe: '7.6' },
];

const MACHINE_TYPES = [
  // code, name, process, price, cycle(s), operators, kW, availability, defect, pm days, life
  ['MT-CUT-01', 'Pipe Cutting Saw', 'cutting', '185000000', '18', 1, '7.5', '94', '0.8', 60, 12],
  ['MT-BEND-01', 'CNC Tube Bender', 'bending', '640000000', '35', 1, '11', '92', '1.2', 60, 12],
  ['MT-WELD-01', 'MIG Welding Jig Station', 'welding', '320000000', '420', 2, '14', '90', '2.5', 45, 10],
  ['MT-GRND-01', 'Grinding Station', 'grinding', '95000000', '120', 1, '3', '95', '0.8', 60, 10],
  ['MT-PAINT-01', 'Powder Coating Booth + Oven', 'painting', '1450000000', '300', 3, '45', '88', '3.0', 30, 12],
  ['MT-CAST-01', 'Aluminium Die Casting 400T', 'casting', '3800000000', '75', 2, '60', '86', '3.5', 30, 15],
  ['MT-CNC-01', 'CNC Machining Center', 'cnc_machining', '2900000000', '210', 1, '25', '91', '1.0', 45, 15],
  ['MT-DRILL-01', 'Multi Spindle Drilling Machine', 'drilling', '480000000', '90', 1, '9', '93', '0.9', 60, 12],
  ['MT-HONE-01', 'Cylinder Honing Machine', 'honing', '1250000000', '150', 1, '12', '92', '0.7', 45, 15],
  ['MT-WASH-01', 'Parts Washing Machine', 'washing', '350000000', '120', 1, '18', '94', '0.3', 60, 10],
  ['MT-ENGASM-01', 'Engine Assembly Station', 'engine_assembly', '780000000', '480', 3, '6', '92', '1.5', 45, 12],
  ['MT-INJ-01', 'Injection Molding 350T', 'injection_molding', '2600000000', '55', 1, '55', '90', '2.0', 30, 15],
  ['MT-TRIM-01', 'Trimming Bench', 'trimming', '60000000', '40', 1, '1.5', '97', '0.5', 90, 8],
  ['MT-PAINT-02', 'Plastic Parts Paint Booth', 'painting', '1100000000', '240', 2, '30', '88', '3.0', 30, 12],
  ['MT-INSP-01', 'Inspection Table', 'inspection', '45000000', '60', 1, '0.5', '98', '0.1', 120, 8],
  ['MT-TIRE-01', 'Tire Mounting Machine', 'tire_mounting', '210000000', '75', 1, '2.2', '95', '0.6', 60, 10],
  ['MT-BAL-01', 'Wheel Balancer', 'wheel_balancing', '160000000', '55', 1, '1.1', '96', '0.4', 90, 10],
  ['MT-ASM-01', 'Final Assembly Station', 'assembly', '140000000', '240', 2, '2', '95', '1.2', 90, 10],
  ['MT-TEST-01', 'Final Test Bench (Dyno + Lamp + Brake)', 'testing', '950000000', '300', 2, '22', '93', '0.5', 45, 12],
  ['MT-FORK-01', 'Forklift 2.5T', 'material_handling', '420000000', '120', 1, '0', '95', '0.1', 90, 10],
];

// Mesin yang sudah dimiliki di awal: [kode, nama, kodeTipe, lokasi, jumlah]
const START_MACHINES = [
  ['CUT', 'Pipe Cutting Saw', 'MT-CUT-01', 'Frame Shop', 1],
  ['BEND', 'CNC Tube Bender', 'MT-BEND-01', 'Frame Shop', 1],
  ['WELD', 'MIG Welding Station', 'MT-WELD-01', 'Frame Shop', 2],
  ['GRND', 'Grinding Station', 'MT-GRND-01', 'Frame Shop', 1],
  ['PAINT', 'Powder Coating Booth', 'MT-PAINT-01', 'Paint Shop', 1],
  ['TIRE', 'Tire Mounting Machine', 'MT-TIRE-01', 'Wheel Shop', 1],
  ['BAL', 'Wheel Balancer', 'MT-BAL-01', 'Wheel Shop', 1],
  ['ASM', 'Final Assembly Station', 'MT-ASM-01', 'Line 1', 6],
  ['INSP', 'Inspection Table', 'MT-INSP-01', 'Line 1', 1],
  ['TEST', 'Final Test Bench', 'MT-TEST-01', 'Line 1', 1],
  ['FORK', 'Forklift', 'MT-FORK-01', 'Gudang', 1],
];

/** Bangun katalog komponen + BOM dalam bentuk data murni (tanpa id). */
export function buildCatalog() {
  const comps = new Map();
  const boms = []; // { parent: ['product'|'component', code], child, qty, scrap }
  const add = (code, name, type, sourcing, uom, cost, lead = 7, safety = '0') =>
    comps.set(code, { code, name, component_type: type, sourcing, uom, standard_cost: String(cost), lead_time_days: lead, safety_stock: safety });
  const line = (pType, pCode, child, qty, scrap = '0') => boms.push({ pType, pCode, child, qty, scrap });

  // Bahan baku & part bersama
  add('RM-STEEL-PIPE', 'Pipa baja rangka (STKM)', 'raw_material', 'buy', 'kg', '14500', 10, '800');
  add('RM-STEEL-SHEET', 'Plat baja 1.2 mm', 'raw_material', 'buy', 'kg', '12800', 10, '600');
  add('RM-ALU-INGOT', 'Ingot aluminium ADC12', 'raw_material', 'buy', 'kg', '38000', 21, '500');
  add('RM-WELD-WIRE', 'Kawat las MIG', 'raw_material', 'buy', 'kg', '28000', 7, '60');
  add('RM-PAINT-FRAME', 'Cat powder rangka', 'raw_material', 'buy', 'liter', '85000', 14, '40');
  add('RM-PAINT-BODY', 'Cat bodi', 'raw_material', 'buy', 'liter', '95000', 14, '40');
  add('RM-PP-RESIN', 'Resin polypropylene', 'raw_material', 'buy', 'kg', '24000', 14, '500');
  add('RM-ENGINE-OIL', 'Oli mesin', 'raw_material', 'buy', 'liter', '42000', 7, '100');
  add('PP-SPARK-PLUG', 'Busi', 'purchased_part', 'buy', 'pcs', '28000', 10, '200');
  add('PP-BEARING-6202', 'Bearing 6202', 'purchased_part', 'buy', 'pcs', '18000', 10, '400');
  add('PP-BALANCE-WEIGHT', 'Balance weight set', 'purchased_part', 'buy', 'set', '12000', 7, '300');
  add('PP-FASTENER-SET', 'Fasteners set (baut/mur/ring)', 'purchased_part', 'buy', 'set', '65000', 7, '300');

  for (const m of MODELS) {
    const s = m.suf;
    // ---- Engine
    add(`ENG-${s}`, `Engine Assembly ${m.cc} cc`, 'assembly', 'buy', 'unit', m.eng, 30, '20');
    add(`ENG-BLOCK-${s}`, `Crankcase & blok silinder ${m.cc} cc`, 'manufactured_part', 'make', 'pcs', '0', 5);
    add(`ENG-HEAD-${s}`, `Cylinder head ${m.cc} cc`, 'manufactured_part', 'make', 'pcs', '0', 5);
    add(`PP-PISTON-${s}`, `Piston kit ${m.cc} cc`, 'purchased_part', 'buy', 'set', m.piston, 14, '50');
    add(`PP-CRANK-${s}`, `Crankshaft ${m.cc} cc`, 'purchased_part', 'buy', 'pcs', m.crank, 14, '50');
    add(`PP-CLUTCH-${s}`, `Clutch set ${m.cc} cc`, 'purchased_part', 'buy', 'set', m.clutch, 14, '50');
    add(`PP-GEAR-${s}`, `Transmission gear set ${m.cc} cc`, 'purchased_part', 'buy', 'set', m.gear, 14, '50');
    add(`PP-FI-${s}`, `Unit injeksi bahan bakar ${m.cc} cc`, 'purchased_part', 'buy', 'unit', m.fi, 14, '50');
    line('component', `ENG-${s}`, `ENG-BLOCK-${s}`, '1');
    line('component', `ENG-${s}`, `ENG-HEAD-${s}`, '1');
    for (const p of ['PP-PISTON', 'PP-CRANK', 'PP-CLUTCH', 'PP-GEAR', 'PP-FI']) line('component', `ENG-${s}`, `${p}-${s}`, '1');
    line('component', `ENG-${s}`, 'PP-SPARK-PLUG', '1');
    line('component', `ENG-${s}`, 'RM-ENGINE-OIL', '0.9', '3');
    line('component', `ENG-BLOCK-${s}`, 'RM-ALU-INGOT', m.alu, '4');
    line('component', `ENG-HEAD-${s}`, 'RM-ALU-INGOT', (Number(m.alu) / 2).toFixed(1), '4');

    // ---- Frame (make) + suspensi
    add(`FRM-${s}`, `Frame Assembly ${m.name}`, 'assembly', 'make', 'unit', '0', 3);
    add(`FRM-MAIN-${s}`, `Rangka utama (las) ${m.name}`, 'sub_assembly', 'make', 'pcs', '0', 3);
    add(`FRM-SWING-${s}`, `Swing arm ${m.name}`, 'sub_assembly', 'make', 'pcs', '0', 3);
    add(`FRM-BRKT-${s}`, `Bracket set ${m.name}`, 'manufactured_part', 'make', 'set', '0', 3);
    add(`PP-FORK-${s}`, `Front fork ${m.name}`, 'purchased_part', 'buy', 'set', m.fork, 14, '30');
    add(`PP-SHOCK-${s}`, `Rear shock absorber ${m.name}`, 'purchased_part', 'buy', 'set', m.shock, 14, '30');
    line('component', `FRM-${s}`, `FRM-MAIN-${s}`, '1');
    line('component', `FRM-${s}`, `FRM-SWING-${s}`, '1');
    line('component', `FRM-${s}`, `FRM-BRKT-${s}`, '1');
    line('component', `FRM-${s}`, `PP-FORK-${s}`, '1');
    line('component', `FRM-${s}`, `PP-SHOCK-${s}`, '1');
    line('component', `FRM-${s}`, 'RM-PAINT-FRAME', '0.35', '5');
    line('component', `FRM-MAIN-${s}`, 'RM-STEEL-PIPE', m.pipe, '3');
    line('component', `FRM-MAIN-${s}`, 'RM-WELD-WIRE', '0.15', '8');
    line('component', `FRM-SWING-${s}`, 'RM-STEEL-PIPE', '2.1', '3');
    line('component', `FRM-SWING-${s}`, 'RM-STEEL-SHEET', '0.8', '5');
    line('component', `FRM-BRKT-${s}`, 'RM-STEEL-SHEET', '1.4', '6');

    // ---- Roda depan & belakang (make dari rim + ban beli)
    for (const [pos, label, rim, tire] of [['F', 'depan', m.rimF, m.tireF], ['R', 'belakang', m.rimR, m.tireR]]) {
      add(`WHL-${pos}-${s}`, `Wheel Assembly ${label} ${m.name}`, 'assembly', 'make', 'unit', '0', 2);
      add(`PP-RIM-${pos}-${s}`, `Velg ${label} ${m.name}`, 'purchased_part', 'buy', 'pcs', rim, 14, '40');
      add(`PP-TIRE-${pos}-${s}`, `Ban ${label} ${m.name}`, 'purchased_part', 'buy', 'pcs', tire, 14, '40');
      line('component', `WHL-${pos}-${s}`, `PP-RIM-${pos}-${s}`, '1');
      line('component', `WHL-${pos}-${s}`, `PP-TIRE-${pos}-${s}`, '1', '0.5');
      line('component', `WHL-${pos}-${s}`, 'PP-BEARING-6202', '2');
      line('component', `WHL-${pos}-${s}`, 'PP-BALANCE-WEIGHT', '1');
    }
    if (m.sprocket) {
      add(`PP-SPROCKET-${s}`, `Sprocket belakang ${m.name}`, 'purchased_part', 'buy', 'pcs', m.sprocket, 14, '40');
      line('component', `WHL-R-${s}`, `PP-SPROCKET-${s}`, '1');
    }

    // ---- Komponen level-1 lain
    add(`WIR-${s}`, `Wiring harness ${m.name}`, 'purchased_part', 'buy', 'pcs', m.wir, 14, '40');
    add(`TANK-${s}`, `Fuel tank ${m.name}`, 'purchased_part', 'buy', 'pcs', m.tank, 14, '40');
    add(`BODY-${s}`, `Body set ${m.name}`, 'assembly', 'buy', 'set', m.body, 21, '30');
    add(`BODY-PANEL-${s}`, `Panel plastik ${m.name}`, 'manufactured_part', 'make', 'set', '0', 5);
    line('component', `BODY-${s}`, `BODY-PANEL-${s}`, '1');
    line('component', `BODY-${s}`, 'RM-PAINT-BODY', '0.4', '5');
    line('component', `BODY-PANEL-${s}`, 'RM-PP-RESIN', '3.8', '4');
    add(`EXH-${s}`, `Exhaust assembly ${m.name}`, 'assembly', 'buy', 'unit', m.exh, 21, '30');
    add(`EXH-PIPE-${s}`, `Pipa knalpot ${m.name}`, 'manufactured_part', 'make', 'pcs', '0', 5);
    line('component', `EXH-${s}`, `EXH-PIPE-${s}`, '1');
    line('component', `EXH-PIPE-${s}`, 'RM-STEEL-PIPE', '1.8', '4');

    // ---- BOM level produk (sembilan komponen utama)
    for (const c of [`ENG-${s}`, `FRM-${s}`, `WHL-F-${s}`, `WHL-R-${s}`, `WIR-${s}`, `TANK-${s}`, `BODY-${s}`, `EXH-${s}`, 'PP-FASTENER-SET']) {
      line('product', m.code, c, '1');
    }
  }

  // Komponen 'make' memakai roll-up BOM bila BOM aktif; standard_cost di bawah hanya biaya acuan
  // bila pemain mematikan BOM-nya (kolom standard_cost tidak boleh kosong).
  const fallback = { manufactured_part: '150000', sub_assembly: '350000', assembly: '1500000' };
  for (const c of comps.values()) if (c.sourcing === 'make' && c.standard_cost === '0') c.standard_cost = fallback[c.component_type];
  return { comps, boms };
}

const insertMany = async (conn, table, cols, rows) => {
  if (!rows.length) return;
  await conn.query(`INSERT INTO ${table} (${cols.map((c) => `\`${c}\``).join(',')}) VALUES ?`, [rows]);
};
const idMap = async (conn, table, saveId) => {
  const [rows] = await conn.query(`SELECT id, code FROM ${table} WHERE save_id = ?`, [saveId]);
  return new Map(rows.map((r) => [r.code, r.id]));
};

/** Isi data awal ke sebuah save (dipanggil di dalam transaksi pembuatan game baru). */
export async function seedStarterData(conn, saveId, startDate = START_DATE) {
  await insertMany(conn, 'machine_types',
    ['save_id', 'code', 'name', 'process', 'purchase_price', 'cycle_time_sec', 'operators_required', 'power_kw', 'base_availability_pct', 'defect_rate_pct', 'maintenance_interval_days', 'useful_life_years'],
    MACHINE_TYPES.map((t) => [saveId, t[0], t[1], t[2], `${t[3]}.00`, `${t[4]}.00`, t[5], t[6], t[7], t[8], t[9], t[10]]));
  const types = await idMap(conn, 'machine_types', saveId);
  const price = new Map(MACHINE_TYPES.map((t) => [t[0], t[3]]));
  const machineRows = [];
  for (const [prefix, name, typeCode, location, count] of START_MACHINES) {
    for (let i = 1; i <= count; i++) {
      const suffix = String(i).padStart(2, '0');
      machineRows.push([saveId, `MC-${prefix}-${suffix}`, count > 1 ? `${name} #${i}` : name, types.get(typeCode), 'available', '100.00', startDate, `${price.get(typeCode)}.00`, '0.0', location]);
    }
  }
  await insertMany(conn, 'machines', ['save_id', 'code', 'name', 'machine_type_id', 'status', 'condition_pct', 'purchase_date', 'purchase_cost', 'operating_hours', 'location'], machineRows);

  const { comps, boms } = buildCatalog();
  await insertMany(conn, 'components',
    ['save_id', 'code', 'name', 'component_type', 'sourcing', 'uom', 'standard_cost', 'lead_time_days', 'safety_stock'],
    [...comps.values()].map((c) => [saveId, c.code, c.name, c.component_type, c.sourcing, c.uom, c.standard_cost, c.lead_time_days, c.safety_stock]));
  const compIds = await idMap(conn, 'components', saveId);
  await insertMany(conn, 'component_revisions', ['save_id', 'component_id', 'revision_code', 'effective_date', 'change_note'],
    [...compIds.values()].map((id) => [saveId, id, 'A', startDate, 'Revisi awal']));
  // Contoh revisi terjadwal (belum efektif): rangka underbone mendapat revisi B 90 hari lagi.
  const d = new Date(`${startDate}T00:00:00Z`); d.setUTCDate(d.getUTCDate() + 90);
  await insertMany(conn, 'component_revisions', ['save_id', 'component_id', 'revision_code', 'effective_date', 'change_note'],
    [[saveId, compIds.get('FRM-UB110'), 'B', d.toISOString().slice(0, 10), 'Penguatan bracket mesin (terjadwal)']]);

  await insertMany(conn, 'products',
    ['save_id', 'code', 'name', 'category', 'engine_cc', 'manufacturing_cost', 'selling_price', 'max_defect_rate_pct', 'quality_spec', 'market_demand_monthly', 'status'],
    MODELS.map((m) => [saveId, m.code, m.name, m.cat, m.cc, `${m.mfg}.00`, `${m.price}.00`, '2.00',
      'Uji emisi, uji rem, uji lampu, dan uji jalan 5 km lulus; cat tanpa cacat > 2 mm.', m.demand, m.status]));
  const prodIds = await idMap(conn, 'products', saveId);

  await insertMany(conn, 'product_boms',
    ['save_id', 'parent_product_id', 'parent_component_id', 'child_component_id', 'quantity', 'uom', 'scrap_allowance_pct', 'revision', 'effective_from', 'is_primary'],
    boms.map((b) => [saveId,
      b.pType === 'product' ? prodIds.get(b.pCode) : null,
      b.pType === 'component' ? compIds.get(b.pCode) : null,
      compIds.get(b.child), b.qty, comps.get(b.child).uom, b.scrap, 'A', startDate, 1]));
}
