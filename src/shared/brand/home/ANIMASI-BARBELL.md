# Animasi barbell level (Physiq)

Barbell di slide pertama hero Home menunjukkan level pengguna lewat jumlah pelat: level 1-9 satu pasang, 10-24 dua, 25-49 tiga, 50+ empat. Dokumen ini menjelaskan tiga cara menganimasikannya.

## Pilih jalur

| Kebutuhan | Pakai | Catatan |
|---|---|---|
| Gambar bergerak tanpa kode | `animated/hero-barbell-{1..4}.svg` lewat `<img>` | Kilau berkedip dan kilau cahaya menyapu bar. Menghormati `prefers-reduced-motion`. |
| App (web) dengan naik level | `hero-barbell-rig.svg` **di-inline** + `hero-barbell-live.js` | Kilau hidup, pelat baru dipasang saat level melewati ambang, percikan bintang, perakitan saat pertama tampil. |
| Gambar diam | `hero-barbell-{1..4}.svg` | Tidak berubah. Rig yang disetel ke tier N sama persis dengan file ini (diuji per piksel, selisih maksimum 5 sampai 6 dari 255 di tier 3 dan 4, 0 di tier 1 dan 2). |

## Yang bergerak terus (semua tier)

- **Kilau bintang berkelip.** Tiap kilau punya periode dan fase sendiri (2,3 sampai 3,5 detik), jadi tidak pernah serempak. Satu siklus: ukuran 0,5x naik ke 1,12x lalu turun, miring sedikit (-10 sampai +6 derajat), dan opacity 0,3 sampai 1. Kilau utama (paling dekat ke kanan atas) selalu ada; makin tinggi tier, makin banyak kilau: 1, 2, 3, 4.
- **Kilau cahaya menyapu bar** tiap 6,4 detik, dari kiri ke kanan dalam 1,2 detik. Saat melewati sebuah pelat atau kolar, `fill-opacity`-nya naik sebentar lalu turun. Puncak makin terang di tier tinggi (pelat 0,30 / 0,36 / 0,42 / 0,50). Warna kilau `#F4F4ED`.

## Naik level (`hero-barbell-live.js`)

```js
import { createBarbell } from './hero-barbell-live.js';
const bb = createBarbell(document.querySelector('svg.barbell'), { level: user.level, animate: 'assemble' });
bb.setLevel(newLevel);   // melewati 10, 25, atau 50: pelat baru dipasang. Tier sama: tidak ada apa-apa.
bb.celebrate();          // sapuan kuat + percikan tanpa ganti tier
bb.replay();             // ulangi animasi perakitan
```

Urutan naik satu tier (0 sampai 1,4 detik):

| Waktu | Yang terjadi |
|---|---|
| 0 md | Kolar bergeser keluar ke posisi tier baru (pegas, sedikit melampaui). |
| 100 md | Pelat baru tumbuh dari tengah (skala tinggi 0,55 ke 1) sambil meluncur 9 unit dari luar dan menjadi terlihat. |
| ~360 md | Pelat "duduk" (memantul sekitar 1 unit), bar bergetar turun-naik, sapuan cahaya kuat 0,75 detik dan pelat baru menyala paling terang, 6 percikan bintang memancar dari tepi atas pelat, kilau utama pindah dan membesar, kilau baru muncul satu per satu (selang 120 md). |
| ~1,4 detik | Semua tenang, kembali ke kilau dan sapuan idle. |

Naik beberapa tier sekaligus (mis. level 9 ke 50) dimainkan satu tier demi satu tier dengan selang 0,55 detik. Turun tier dimainkan terbalik (pelat memudar keluar). Saat pertama tampil (`animate: 'assemble'`), pelat dirakit dari dalam ke luar dengan selang 90 md, lalu kolar dan kilau.

## Kurangi gerak

Tidak ada kedip, sapuan, getar, atau percikan. Naik tier hanya berupa fade pelat (~150 md) tanpa meluncur. Sesuai aturan hero ganda di PRD: kurangi gerak memberi crossfade 150 md dan tidak ada pindah otomatis.

## Teknis

- Rig hanya memakai `path`, `rect`, dan `g`, tanpa gradasi, filter, mask, atau clip-path. Semua gerak ditulis sebagai atribut presentasi (`transform`, `opacity`, `fill-opacity`, `stroke-width`), jadi gampang dipindah ke react-native-svg.
- `BarbellMotion` (hitungan murni, tanpa DOM) mengisi `motion.P`: `lift`, `plates` (tx, sy, o, fo, sw per pelat), `collars`, `glint`, `sparks`, `bursts`.
- Id rig berawalan `bb-`: `bb-lift`, `bb-bar`, `bb-glint`, `bb-p{1..4}-{r,l}`, `bb-collar-{r,l}`, `bb-sp-{a..d}`, `bb-bt{1..6}`. Jika beberapa barbell di-inline pada satu halaman, cakup lewat `svg.querySelector` (sudah begitu) dan jangan pakai id global.
- `motion/build_barbell.py` membuat ulang rig dan keempat SVG animasi dari konstanta geometri, jadi mengubah ukuran pelat atau posisi kilau cukup di satu tempat. Demo mandiri dibuat `motion/build_demo.py` menjadi `hero-barbell-live-demo.html`.
- Uji: `node --test motion/tests/motion.test.mjs` (naik 1 ke 2, lompat 1 ke 4, turun, tanpa animasi, kurangi gerak, perakitan, tanpa NaN).

## Yang sudah dan belum diuji

Sudah: urutan frame naik tier 1 ke 2 dan 3 ke 4 (`motion/preview/barbell-naik-tier.png`), SVG animasi bergerak sebagai `<img>`, rig sama dengan keempat hero asli secara piksel, demo pada lebar 390 dan 1000 px tanpa galat konsol dan tanpa gulir samping.

Belum: penilaian mata manusia (saya hanya melihat frame diam), Safari, Firefox, perangkat asli, react-native-svg. Waktu dan angka di atas adalah titik awal untuk disetel.
