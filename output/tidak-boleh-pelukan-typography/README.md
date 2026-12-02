# Typography "Tidak Boleh Pelukan" (gaya code editor)

- **Format:** 1080x1920 (9:16), **120 fps**, H.264 + AAC, ±54 detik
- **Audio:** chorus lagu *Dakishimecha Ikenai / Tidak Boleh Pelukan* (JKT48), detik 80.6–135.0 dari file MV
- **Gaya:** lirik diketik sebagai kode Rust di editor gelap, kamera 3D miring mengikuti kursor,
  syntax highlight neon + glow, refleksi baris aktif, depth-of-field, autocomplete, error/warning lint,
  penutup terminal `cargo run`.

## Sinkronisasi
Waktu tiap kata diambil dari transkripsi Whisper (word timestamps) pada audio.
Bagian "Kenangan itu merupakan teman ..." **tidak ada** di file audio MV ini
(MV langsung masuk chorus), jadi video memakai 8 baris chorus.

| Lirik | Mulai (detik lagu) |
|---|---|
| Kita tak boleh sampai berpelukan | 84.04 |
| Nanti tak bisa ucapkan selamat tinggal | 90.20 |
| Kupaksakan diri 'tuk mulai bercanda | 95.78 |
| Dan menjadi t'rasa sangat sedih | 102.22 |
| Kita tak boleh sampai berpelukan | 107.36 |
| Aku tak ingin membuat kamu menangis | 113.28 |
| Aku pura-pura mengikat tali s'patu | 119.60 |
| Dan menahan rasa sayang ini | 125.46 |

## Render ulang
```
cd src
node render.js preview <folder> <frame...>        # cek still
node render.js video seg.mp4 <frameAwal> <frameAkhir>
```
Lalu gabungkan segmen dan tempel audio (`-ss 80.6 -t 54.4`) dengan ffmpeg.

## ⚠️ Lisensi
Lagu milik JKT48 / pemegang hak cipta. Sesuai aturan kantor #4, video ini **belum aman
diunggah** tanpa lisensi; di YouTube kemungkinan besar terkena klaim Content ID
(monetisasi ke pemegang hak, atau diblokir). Tidak ada yang diunggah.
