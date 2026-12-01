# Tahap A — Analisis & Desain (MMT v0.1–v0.2)

## 1. Evaluasi spesifikasi

Spesifikasi sangat luas (±17 modul, 12 tahap produksi, MRP, FIFO per lot, OEE, akuntansi). Risiko terbesar bukan
kekurangan fitur, melainkan **fondasi data yang salah**, karena semua modul berikutnya bergantung pada master data,
BOM, dan isolasi antar-save. Karena itu v0.1–v0.2 hanya mengerjakan fondasi tersebut sampai benar-benar teruji.

Prinsip yang dikunci sejak awal:

| Prinsip | Implementasi |
|---|---|
| Tidak ada campur data antar-save | Semua tabel membawa `save_id`; relasi memakai **FK komposit `(save_id, id)`** sehingga database sendiri menolak referensi lintas-save |
| Uang/kuantitas tanpa float | `DECIMAL` di MySQL, string di JSON, `BigInt` di perhitungan (`server/services/decimal.js`) |
| Validasi frontend = backend | `shared/validate.js` + `shared/entities.js` dipakai kedua sisi |
| Integritas lewat transaksi | `withTransaction()` untuk semua penulisan multi-langkah |
| Tidak ada angka dummy sebagai pengganti logika | Biaya material dihitung dari BOM (roll-up), bukan diketik |

## 2. Dependensi antar-sistem (urutan wajib)

```
Master data (produk, komponen, mesin) ──► BOM multi-level ──► MRP (v0.5)
        │                                      │
        │                                      └─► Production Order (v0.5) ──► Workstation/Line (v0.6)
        ├─► Supplier & harga (v0.3) ──► PO ──► Receiving ──► Inventory lot FIFO (v0.4) ──► alokasi MRP
        ├─► Pekerja & shift (v0.7) ──► kapasitas line
        └─► QC/traceability (v0.8) membutuhkan lot (v0.4) + production order (v0.5)
Maintenance & Finance (v0.9) membutuhkan semua transaksi di atas; Turn Manager (v0.5+) menyatukan urutan simulasi.
```

Konsekuensi: BOM harus mendukung revisi, tanggal efektif, scrap, alternatif, dan Make/Buy **sejak v0.1**, karena MRP,
costing, dan traceability membacanya langsung.

## 3. Desain database tahap awal

Tabel yang sudah ada (migration `001_master_data.sql`): `game_saves`, `companies`, `products`, `components`,
`component_revisions`, `product_boms`, `machine_types`, `machines`.

- `product_boms`: induk adalah **produk atau komponen** (`parent_product_id` XOR `parent_component_id`, dijaga `CHECK`).
  Itu yang membuat BOM multi-level (Engine Assembly punya BOM sendiri).
- Revisi komponen disimpan sebagai riwayat; "revisi aktif" dihitung dari tanggal game, tidak didenormalisasi.
- Tabel lain dari daftar spesifikasi (`suppliers`, `inventory_lots`, `production_orders`, dst.) ditambahkan oleh
  migration tahap masing-masing, mengikuti pola yang sama (`save_id` + FK komposit).

## 4. API (REST, JSON, snake_case)

Dasar: `/api`. Semua master data berada di bawah `/api/saves/:saveId/…`.

| Method & path | Fungsi |
|---|---|
| `GET /health` | cek server |
| `GET /saves`, `POST /saves` | daftar / game baru (seed data awal dalam 1 transaksi) |
| `GET/PUT/DELETE /saves/:id` | baca / ganti nama / hapus (berurutan dalam transaksi) |
| `POST /saves/:id/duplicate` | "Simpan sebagai" (salin penuh, id dipetakan ulang) |
| `GET /saves/:id/dashboard` | ringkasan, roll-up biaya material, peringatan |
| `GET/POST /saves/:id/{products,components,machine-types,machines}` | daftar (`q`, filter, `sort`, `dir`, `page`, `limit`) / tambah |
| `GET/PUT/DELETE /saves/:id/{…}/:itemId` | baca / ubah / hapus |
| `GET/POST /saves/:id/components/:cid/revisions`, `DELETE …/:revId` | revisi komponen |
| `GET /saves/:id/bom/:product\|component/:pid` | pohon BOM terledak + roll-up + baris langsung |
| `POST /saves/:id/bom-lines`, `PUT/DELETE …/:lineId` | kelola baris BOM |

Kode status: `201` dibuat, `204` dihapus, `400` request rusak, `404` tidak ada, `409` konflik (kode duplikat / masih dipakai),
`422` validasi gagal (dengan `error.details` per field).

## 5. Struktur modul

```
shared/       validate.js, entities.js        (dipakai browser & server)
server/
  config/     env.js, db.js
  models/     entityModel.js (SQL generik per save), definitions.js
  services/   entityService, bomService, bomExplosion (murni), decimal, saveService, dashboardService, revisionService, starterData
  controllers/ routes/ middleware/
database/     migrations/, migrate.js, schema.sql (generated), seed.js
client/js/    core/ (api,state,dom,format) · ui/ (form,modal,toast,icons) · components/ (halaman) · scenes/ · systems/
tests/        unit (validator, BOM, decimal) + integrasi (API + MySQL)
```
Engine yang diminta spesifikasi (Turn, Production, Inventory, MRP, Finance, Quality, Maintenance, Event) akan hadir sebagai
service di `server/services/` pada tahap masing-masing; belum dibuat karena belum ada data yang dikelolanya.

## 6. Asumsi yang diambil (keputusan teknis terbuka)

1. **Express 4 + mysql2 (query biasa)**, tanpa ORM; SQL eksplisit mudah ditinjau.
2. **Migration berbasis file SQL** dengan checksum; migration yang sudah dijalankan tidak boleh diedit.
3. **Master data per save** (termasuk katalog tipe mesin) agar save bisa dimodifikasi bebas dan tidak saling memengaruhi.
4. **Autosave**: setiap perubahan langsung tersimpan di MySQL; "Simpan sebagai" = duplikasi save.
5. **Satuan BOM harus sama dengan satuan komponen** (belum ada konversi satuan).
6. **Make→Buy memotong sub-BOM**; biaya Buy = `standard_cost`, biaya Make = roll-up BOM.
7. **Tanggal game awal 1 Januari 2026**; kas awal Rp 25 miliar (fiktif). Semua nama perusahaan, merek, dan angka bersifat fiktif.
8. **Frontend tanpa build step** (ES Modules langsung). Phaser dimuat pada v1.0 saat ada visual isometric yang interaktif.
9. Pencatatan mesin baru di v0.2 **belum memotong kas** (menunggu Finance/Purchasing).
