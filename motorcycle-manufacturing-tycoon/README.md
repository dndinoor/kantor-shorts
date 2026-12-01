# Motorcycle Manufacturing Tycoon (MMT)

Simulasi manajemen pabrik perakitan sepeda motor (turn-based, Indonesia, Rupiah) yang mengikuti alur manufaktur
sungguhan: BOM multi-level → MRP → production order → assembly line → QC → distribusi → keuangan.
Seluruh nama perusahaan, merek, dan angka adalah **fiktif** dan hanya untuk gameplay.

**Status: v0.2** — fondasi master data, BOM multi-level, save game multi-slot, REST API, MySQL, dan 45 pengujian otomatis.
Simulasi harian (Advance Day), pengadaan, gudang, dan produksi dibangun pada tahap berikutnya (lihat Roadmap).

## Instalasi

Prasyarat: **Node.js ≥ 20** dan **MySQL 8**.

```bash
cd motorcycle-manufacturing-tycoon
npm install
cp .env.example .env        # lalu isi DB_USER / DB_PASSWORD (JANGAN commit .env)
```

Siapkan user MySQL (contoh untuk development lokal; sesuaikan password):

```sql
CREATE USER 'mmt'@'localhost' IDENTIFIED WITH mysql_native_password BY 'ganti-password-ini';
GRANT ALL ON `mmt%`.* TO 'mmt'@'localhost';   -- mencakup database `mmt` dan `mmt_test`
GRANT CREATE ON *.* TO 'mmt'@'localhost';
```
> `mysql_native_password` dipakai agar koneksi TCP lokal tanpa TLS tidak terkena error
> `PUBLIC_KEY_RETRIEVAL_NOT_ALLOWED` pada driver. Untuk produksi gunakan TLS.

## Menjalankan

```bash
npm run db:migrate     # membuat database `mmt` (bila belum ada) + menerapkan migration
npm start              # http://localhost:3000   (npm run dev = auto-reload)
npm run db:seed        # opsional: buat save demo dari CLI
```
Buka http://localhost:3000, klik **Game baru**. Data awal (3 produk, 92 komponen, 134 baris BOM, 20 tipe mesin, 17 mesin)
dibuat otomatis dalam satu transaksi.

## Menguji

```bash
npm test
```
Test integrasi memakai database terpisah (`DB_NAME_TEST`, default `mmt_test`) yang **dihapus dan dibuat ulang** pada tiap file
test — jangan arahkan ke database yang berisi data penting. Isi pengujian:

| File | Cakupan |
|---|---|
| `tests/unit.validate.test.js` | validator bersama: wajib, enum, rentang, desimal (tolak noise float), tanggal kalender, aturan lintas-field |
| `tests/unit.bom.test.js` | aritmetika BigInt (half-up), ledakan BOM, scrap bertingkat, roll-up, Make→Buy, tanggal efektif, alternatif, siklus |
| `tests/api.master.test.js` | tambah produk/komponen/mesin, **kode unik**, relasi (FK, cascade, RESTRICT), simpan & baca ulang, cari/filter/paging, isolasi antar-save, error handling |
| `tests/api.saves.test.js` | game baru, persistensi lintas restart, rename, duplikat, hapus (cascade bersih), atomicity |
| `tests/api.bom.test.js` | integritas BOM: siklus, satuan, tumpang tindih tanggal, alternatif, lintas-save (aplikasi **dan** constraint DB), CHECK database |

## Fitur yang sudah berfungsi (v0.2)

- **Save game**: game baru, pilih/muat, simpan sebagai (duplikat), ganti nama, hapus; semua data terisolasi per save.
- **Dashboard**: kas, tanggal game, jumlah master data, biaya material per produk (roll-up BOM), peringatan data.
- **Master produk** (CRUD, cari, filter, urut, paging) — kode, kategori, cc, harga, biaya standar, spesifikasi kualitas, permintaan pasar.
- **Master komponen** (CRUD) dengan Make/Buy/Outsource, satuan, lead time, safety stock, dan **revisi** (termasuk revisi terjadwal).
- **BOM multi-level**: qty per unit, UoM, scrap allowance, revisi, tanggal efektif, komponen alternatif, deteksi siklus, penelusuran ke sub-BOM, roll-up biaya.
- **Master mesin** dan **katalog tipe mesin** (CRUD) dengan cycle time, operator, availability, defect rate, interval PM.
- Validasi ganda (browser + server, aturan yang sama), error per field, kode unik per save, transaksi database.

## Keterbatasan saat ini

- Belum ada turn/Advance Day, supplier, PO, gudang/FIFO, MRP, production order, line, HR, QC, maintenance, finance (v0.3–v0.9).
- Menambah mesin **belum memotong kas**; biaya produksi standar produk adalah input (belum dihitung dari tenaga kerja/overhead).
- BOM belum mengenal konversi satuan (satuan baris harus sama dengan satuan komponen).
- Biaya standar komponen *Make* hanya acuan; saat BOM aktif, nilai roll-up yang dipakai.
- Belum ada autentikasi (aplikasi lokal satu pemain). Visual isometric/Phaser dijadwalkan v1.0; halaman Factory dll. tampil terkunci di navigasi.
- Pengujian UI otomatis (Playwright) dijalankan manual saat pengembangan dan belum menjadi bagian `npm test`.

## Roadmap

v0.3 Supplier & Purchasing · v0.4 Warehouse & FIFO lot · v0.5 MRP, Production Order, **Turn Manager** · v0.6 Manufacturing & Assembly Line (bottleneck/OEE) ·
v0.7 HR/Shift · v0.8 QC, defect, traceability · v0.9 Maintenance & Finance · v1.0 Isometric Factory (Phaser) & integrasi.
Rincian analisis, API, dan asumsi: [`docs/ANALISIS.md`](docs/ANALISIS.md).

## Struktur & dokumentasi modul

| Lokasi | Peran |
|---|---|
| `shared/validate.js` | Validator murni (dipakai browser & server). Desimal diproses sebagai string/BigInt. |
| `shared/entities.js` | Definisi field/label/kolom entitas — sumber tunggal untuk form, tabel, dan validasi. |
| `server/config/` | `env.js` (konfigurasi dari environment), `db.js` (pool + `withTransaction`). |
| `server/models/` | `entityModel.js` SQL generik yang selalu membatasi `save_id`; `definitions.js` konfigurasi per tabel. |
| `server/services/entityService.js` | Alur CRUD: validasi → cek referensi satu-save → transaksi → model; terjemah error MySQL. |
| `server/services/bomExplosion.js` | Ledakan BOM & roll-up biaya (fungsi murni, tanpa DB) + deteksi siklus. |
| `server/services/bomService.js` | CRUD baris BOM dengan aturan integritas; save di-lock saat edit BOM. |
| `server/services/saveService.js` | Game baru, duplikat, hapus berurutan. `starterData.js` = data awal fiktif. |
| `server/services/decimal.js` | Aritmetika desimal BigInt (half-up). |
| `server/controllers`, `routes`, `middleware` | Lapisan HTTP, `loadSave` (memvalidasi `:saveId`), error handler JSON. |
| `database/` | `migrations/*.sql` (+checksum), `migrate.js`, `schema.sql` (generated: `npm run db:schema`), `seed.js`. |
| `client/` | SPA ES Modules tanpa build: `core/` (api, state, dom aman-XSS), `ui/` (form/modal/toast/ikon), `components/` (halaman), `scenes/` & `systems/` (disiapkan untuk v1.0 / v0.5+). |

## Konvensi penting untuk pengembangan berikutnya

1. Tabel data permainan baru **wajib** punya `save_id`, FK komposit `(save_id, id)`, dan ditambahkan ke urutan hapus di `saveService.remove` serta `COPY_PLAN`.
2. Jangan edit migration yang sudah berjalan; buat `NNN_nama.sql` baru lalu `npm run db:schema`.
3. Uang = `DECIMAL(18,2)`; jangan pernah `Number`/float. Gunakan `server/services/decimal.js`.
4. Tambah aturan validasi di `shared/entities.js` agar frontend & backend otomatis sama.
5. Setiap fitur baru harus lulus `npm test` (fitur lama tetap berjalan).
