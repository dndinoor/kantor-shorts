// Definisi entitas master data: SATU sumber untuk validasi backend, validasi frontend, dan form/tabel UI.
// Nama field = nama kolom database (snake_case), juga nama properti JSON pada API.

const CODE = {
  type: 'string', max: 30, uppercase: true, pattern: /^[A-Z0-9][A-Z0-9._-]*$/,
  patternMessage: 'Kode hanya boleh huruf besar, angka, titik, minus, underscore (contoh: PRD-UB110)',
};

export const UOMS = ['pcs', 'set', 'kg', 'liter', 'meter', 'unit'];
export const COMPONENT_TYPES = ['raw_material', 'purchased_part', 'manufactured_part', 'sub_assembly', 'assembly'];
export const SOURCING = ['make', 'buy', 'outsource'];
export const PROCESSES = ['cutting', 'bending', 'welding', 'grinding', 'painting', 'casting', 'cnc_machining',
  'drilling', 'honing', 'washing', 'engine_assembly', 'injection_molding', 'trimming', 'inspection',
  'tire_mounting', 'wheel_balancing', 'assembly', 'testing', 'material_handling', 'other'];
export const MACHINE_STATUS = ['available', 'running', 'breakdown', 'maintenance', 'retired'];

// Label tampilan (Bahasa Indonesia) untuk nilai enum.
export const ENUM_LABELS = {
  category: { underbone: 'Underbone', scooter: 'Scooter', sport: 'Sport' },
  status: { development: 'Pengembangan', active: 'Aktif', discontinued: 'Dihentikan' },
  component_type: {
    raw_material: 'Bahan baku', purchased_part: 'Part beli', manufactured_part: 'Part produksi',
    sub_assembly: 'Sub assembly', assembly: 'Assembly',
  },
  sourcing: { make: 'Make (produksi sendiri)', buy: 'Buy (beli)', outsource: 'Outsource (jasa luar)' },
  uom: { pcs: 'pcs', set: 'set', kg: 'kg', liter: 'liter', meter: 'meter', unit: 'unit' },
  process: {
    cutting: 'Cutting', bending: 'Bending', welding: 'Welding', grinding: 'Grinding', painting: 'Painting',
    casting: 'Casting', cnc_machining: 'CNC Machining', drilling: 'Drilling', honing: 'Honing', washing: 'Washing',
    engine_assembly: 'Engine Assembly', injection_molding: 'Injection Molding', trimming: 'Trimming',
    inspection: 'Inspection', tire_mounting: 'Tire Mounting', wheel_balancing: 'Wheel Balancing',
    assembly: 'Assembly', testing: 'Testing', material_handling: 'Material Handling', other: 'Lainnya',
  },
  machine_status: {
    available: 'Tersedia', running: 'Berjalan', breakdown: 'Breakdown', maintenance: 'Maintenance', retired: 'Pensiun',
  },
};
ENUM_LABELS.is_primary = { 1: 'Komponen utama', 0: 'Alternatif' };

export const ENTITIES = {
  saves: {
    key: 'saves', label: 'Save game', path: 'saves',
    fields: [
      { name: 'name', label: 'Nama save game', type: 'string', required: true, max: 100 },
      { name: 'company_name', label: 'Nama perusahaan', type: 'string', required: true, max: 120, default: 'PT Bayu Karya Motor' },
      { name: 'industrial_estate', label: 'Kawasan industri', type: 'string', max: 120, default: 'Kawasan Industri Cikarang - Blok C (fiktif)' },
    ],
  },
  saveRename: {
    key: 'saveRename', label: 'Save game', path: 'saves',
    fields: [{ name: 'name', label: 'Nama save game', type: 'string', required: true, max: 100 }],
  },

  products: {
    key: 'products', label: 'Produk', plural: 'Master Produk', path: 'products',
    searchHint: 'Cari kode / nama produk…',
    filters: [{ field: 'category', enum: 'category' }, { field: 'status', enum: 'status' }],
    fields: [
      { name: 'code', label: 'Kode produk', required: true, ...CODE },
      { name: 'name', label: 'Nama produk', type: 'string', required: true, max: 120 },
      { name: 'category', label: 'Kategori', type: 'enum', required: true, values: ['underbone', 'scooter', 'sport'], enum: 'category' },
      { name: 'engine_cc', label: 'Kapasitas mesin (cc)', type: 'int', required: true, min: 50, max: 1000 },
      { name: 'manufacturing_cost', label: 'Biaya produksi standar (Rp)', type: 'decimal', scale: 2, min: 0, default: '0.00', money: true },
      { name: 'selling_price', label: 'Harga jual (Rp)', type: 'decimal', scale: 2, min: 0, default: '0.00', money: true },
      { name: 'max_defect_rate_pct', label: 'Batas defect maks (%)', type: 'decimal', scale: 2, min: 0, max: 100, default: '2.00' },
      { name: 'market_demand_monthly', label: 'Permintaan pasar / bulan (unit)', type: 'int', min: 0, max: 10000000, default: 0 },
      { name: 'status', label: 'Status', type: 'enum', values: ['development', 'active', 'discontinued'], default: 'development', enum: 'status' },
      { name: 'quality_spec', label: 'Spesifikasi kualitas', type: 'text', max: 2000, wide: true },
    ],
    columns: [
      { field: 'code', label: 'Kode' }, { field: 'name', label: 'Nama' },
      { field: 'category', label: 'Kategori', enum: 'category' }, { field: 'engine_cc', label: 'cc', align: 'right' },
      { field: 'selling_price', label: 'Harga jual', money: true }, { field: 'manufacturing_cost', label: 'Biaya std', money: true },
      { field: 'status', label: 'Status', enum: 'status', badge: true },
    ],
    sortable: ['code', 'name', 'category', 'engine_cc', 'selling_price', 'status'],
  },

  components: {
    key: 'components', label: 'Komponen', plural: 'Master Komponen', path: 'components',
    searchHint: 'Cari kode / nama komponen…',
    filters: [{ field: 'component_type', enum: 'component_type' }, { field: 'sourcing', enum: 'sourcing' }],
    fields: [
      { name: 'code', label: 'Part number', required: true, ...CODE },
      { name: 'name', label: 'Nama komponen', type: 'string', required: true, max: 120 },
      { name: 'component_type', label: 'Tipe', type: 'enum', required: true, values: ['raw_material', 'purchased_part', 'manufactured_part', 'sub_assembly', 'assembly'], enum: 'component_type' },
      { name: 'sourcing', label: 'Make / Buy / Outsource', type: 'enum', values: ['make', 'buy', 'outsource'], default: 'buy', enum: 'sourcing' },
      { name: 'uom', label: 'Satuan (UoM)', type: 'enum', values: UOMS, default: 'pcs', enum: 'uom' },
      { name: 'standard_cost', label: 'Biaya standar / satuan (Rp)', type: 'decimal', scale: 2, min: 0, default: '0.00', money: true },
      { name: 'lead_time_days', label: 'Lead time (hari)', type: 'int', min: 0, max: 365, default: 0 },
      { name: 'safety_stock', label: 'Safety stock', type: 'decimal', scale: 3, min: 0, default: '0.000' },
    ],
    columns: [
      { field: 'code', label: 'Part number' }, { field: 'name', label: 'Nama' },
      { field: 'component_type', label: 'Tipe', enum: 'component_type' }, { field: 'sourcing', label: 'Sourcing', enum: 'sourcing', badge: true },
      { field: 'uom', label: 'UoM' }, { field: 'standard_cost', label: 'Biaya std', money: true },
      { field: 'current_revision', label: 'Rev' },
    ],
    sortable: ['code', 'name', 'component_type', 'sourcing', 'standard_cost'],
  },

  machineTypes: {
    key: 'machineTypes', label: 'Tipe Mesin', plural: 'Katalog Tipe Mesin', path: 'machine-types',
    searchHint: 'Cari kode / nama tipe mesin…',
    filters: [{ field: 'process', enum: 'process' }],
    fields: [
      { name: 'code', label: 'Kode tipe', required: true, ...CODE },
      { name: 'name', label: 'Nama tipe', type: 'string', required: true, max: 120 },
      { name: 'process', label: 'Proses', type: 'enum', required: true, values: PROCESSES, enum: 'process' },
      { name: 'purchase_price', label: 'Harga beli (Rp)', type: 'decimal', scale: 2, min: 0, default: '0.00', money: true },
      { name: 'cycle_time_sec', label: 'Cycle time (detik/unit)', type: 'decimal', scale: 2, required: true, minExclusive: 0, max: 86400 },
      { name: 'operators_required', label: 'Operator dibutuhkan', type: 'int', min: 0, max: 50, default: 1 },
      { name: 'power_kw', label: 'Daya (kW)', type: 'decimal', scale: 2, min: 0, max: 100000, default: '0.00' },
      { name: 'base_availability_pct', label: 'Availability dasar (%)', type: 'decimal', scale: 2, min: 0, max: 100, default: '90.00' },
      { name: 'defect_rate_pct', label: 'Defect rate dasar (%)', type: 'decimal', scale: 2, min: 0, max: 100, default: '1.00' },
      { name: 'maintenance_interval_days', label: 'Interval PM (hari)', type: 'int', min: 1, max: 3650, default: 90 },
      { name: 'useful_life_years', label: 'Umur ekonomis (tahun)', type: 'int', min: 1, max: 50, default: 10 },
    ],
    columns: [
      { field: 'code', label: 'Kode' }, { field: 'name', label: 'Nama' }, { field: 'process', label: 'Proses', enum: 'process' },
      { field: 'cycle_time_sec', label: 'Cycle (dtk)', align: 'right' }, { field: 'operators_required', label: 'Operator', align: 'right' },
      { field: 'base_availability_pct', label: 'Avail %', align: 'right' }, { field: 'purchase_price', label: 'Harga', money: true },
    ],
    sortable: ['code', 'name', 'process', 'cycle_time_sec', 'purchase_price'],
  },

  machines: {
    key: 'machines', label: 'Mesin', plural: 'Master Mesin', path: 'machines',
    searchHint: 'Cari kode / nama mesin…',
    filters: [{ field: 'status', enum: 'machine_status' }, { field: 'machine_type_id', ref: 'machineTypes', label: 'Tipe mesin' }],
    fields: [
      { name: 'code', label: 'Kode mesin', required: true, ...CODE },
      { name: 'name', label: 'Nama mesin', type: 'string', required: true, max: 120 },
      { name: 'machine_type_id', label: 'Tipe mesin', type: 'fk', required: true, ref: 'machineTypes' },
      { name: 'status', label: 'Status', type: 'enum', values: MACHINE_STATUS, default: 'available', enum: 'machine_status' },
      { name: 'condition_pct', label: 'Kondisi (%)', type: 'decimal', scale: 2, min: 0, max: 100, default: '100.00' },
      { name: 'purchase_date', label: 'Tanggal beli', type: 'date', required: true },
      { name: 'purchase_cost', label: 'Harga perolehan (Rp)', type: 'decimal', scale: 2, min: 0, default: '0.00', money: true },
      { name: 'operating_hours', label: 'Jam operasi', type: 'decimal', scale: 1, min: 0, default: '0.0' },
      { name: 'last_maintenance_date', label: 'Maintenance terakhir', type: 'date' },
      { name: 'location', label: 'Lokasi / line', type: 'string', max: 80 },
    ],
    columns: [
      { field: 'code', label: 'Kode' }, { field: 'name', label: 'Nama' }, { field: 'machine_type_name', label: 'Tipe' },
      { field: 'process', label: 'Proses', enum: 'process' }, { field: 'status', label: 'Status', enum: 'machine_status', badge: true },
      { field: 'condition_pct', label: 'Kondisi %', align: 'right' }, { field: 'location', label: 'Lokasi' },
    ],
    sortable: ['code', 'name', 'status', 'condition_pct', 'purchase_date'],
  },

  // Bukan master berdiri sendiri: dikelola lewat panel di komponen.
  revisions: {
    key: 'revisions', label: 'Revisi komponen', path: 'revisions',
    fields: [
      { name: 'revision_code', label: 'Kode revisi', type: 'string', required: true, max: 10, uppercase: true, pattern: /^[A-Z0-9][A-Z0-9._-]*$/, patternMessage: 'Kode revisi: huruf besar/angka (contoh: B)' },
      { name: 'effective_date', label: 'Tanggal efektif', type: 'date', required: true },
      { name: 'change_note', label: 'Catatan perubahan', type: 'string', max: 255 },
    ],
  },

  bomLines: {
    key: 'bomLines', label: 'Baris BOM', path: 'bom-lines',
    fields: [
      { name: 'parent_type', label: 'Tipe induk', type: 'enum', required: true, values: ['product', 'component'] },
      { name: 'parent_id', label: 'Induk', type: 'fk', required: true },
      { name: 'child_component_id', label: 'Komponen anak', type: 'fk', required: true, ref: 'components' },
      { name: 'quantity', label: 'Qty per unit', type: 'decimal', scale: 4, required: true, minExclusive: 0, max: 99999999 },
      { name: 'uom', label: 'Satuan', type: 'enum', required: true, values: UOMS, enum: 'uom' },
      { name: 'scrap_allowance_pct', label: 'Scrap allowance (%)', type: 'decimal', scale: 2, min: 0, max: 100, default: '0.00' },
      { name: 'revision', label: 'Revisi BOM', type: 'string', max: 10, uppercase: true, default: 'A', pattern: /^[A-Z0-9][A-Z0-9._-]*$/, patternMessage: 'Revisi: huruf besar/angka' },
      { name: 'effective_from', label: 'Efektif dari', type: 'date', required: true },
      { name: 'effective_to', label: 'Efektif sampai', type: 'date' },
      { name: 'alternative_group', label: 'Grup alternatif', type: 'string', max: 20 },
      { name: 'is_primary', label: 'Peran', type: 'enum', values: ['1', '0'], default: '1', enum: 'is_primary' },
    ],
    crossCheck(v) {
      if (v.effective_to && v.effective_to < v.effective_from) {
        return { effective_to: 'Tanggal berakhir tidak boleh sebelum tanggal mulai' };
      }
      if (v.is_primary === '0' && !v.alternative_group) {
        return { alternative_group: 'Komponen alternatif wajib punya grup alternatif' };
      }
      return {};
    },
  },
};
