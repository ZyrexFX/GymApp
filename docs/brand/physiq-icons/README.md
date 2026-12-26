# Aset ikon GymApp, gaya minimalis

Versi garis tipis dari konsep GDD: satu warna utama per aset, penanda game seperlunya (divisi, sayap, permata kelangkaan, kilau). Pratinjau ada di `katalog-aset.png`.

## Isi

| Folder | Berkas | Keterangan |
| --- | --- | --- |
| `game/rank/` | `rank-<tier>-<1..3>.svg` (21), `rank-unranked.svg` | Perisai Iron 1 sampai Elite 3, dengan ikon khas tier dan penanda divisi (satu sampai tiga garis) |
| `game/rank/` | `rank-icon-<tier>.svg` (7) | Ikon tier saja tanpa perisai, untuk chip, notifikasi, dan daftar |
| `game/rank/` | `lift-<lift>.svg` (3) | Ikon squat, bench, deadlift; ditumpuk di bawah perisai di profil |
| `game/currency/` | `currency-protein.svg`, `-sm.svg`, `-mark.svg` | Koin Protein: penuh (64 px ke atas), kecil (16 sampai 40 px), heliks saja |
| `store/item/` | `item-<nama>.svg` (3), `supp-<nama>.svg` (3), `tile-<kelangkaan>.svg` (3) | Ikon power-up, ikon suplemen EXP Boost, dan ubin Common, Rare, Epic |
| `store/item/composed/` | `item-<nama>-<kelangkaan>.svg` (9) | Ubin dengan ikon di dalamnya, siap pakai |
| `profile/deco/` | `deco-<tema>-{frame,banner,sticker-1..3,effect}.svg` (18) | Tema besi, dapur, subuh |
| `profile/skill-frames/` | `frame-<nama>.svg` (4) | Ironclad, Marathoner, Macro Master, Unbroken |

Folder `game/`, `store/`, dan `profile/` mengikuti pemilik folder di PRD (Dev B).

## Ikon per tier dan per kelangkaan

| Tier | Ikon | | Kelangkaan EXP Boost | Ikon |
| --- | --- | --- | --- | --- |
| Iron | landasan | | Common (×1,25) | pre-workout (shaker) |
| Bronze | palu | | Rare (×1,5) | whey protein (tub) |
| Silver | bulan sabit | | Epic (×2) | creatine (toples) |
| Gold | matahari | | | |
| Platinum | bintang | | | |
| Diamond | permata | | | |
| Elite | mahkota | | | |

Divisi ditandai satu, dua, atau tiga garis di bawah ikon (seperti angka Romawi I, II, III). Platinum, Diamond, dan Elite punya sayap, dan Elite punya kilau di atas perisai. Streak Shield memakai perisai berisi api, Quest Reroll memakai dua panah melingkar.

## Cara pakai

- Warna utama memakai `currentColor`, dengan nilai bawaan mode gelap di atribut `color` pada elemen `<svg>`. Untuk mode terang, atur `color` dari komponen memakai nilai `terang` di `tokens.json`.
- Nama tier dan divisi tetap harus ditulis di dekat perisai (misalnya "Gold 2"); jangan hanya mengandalkan warna.
- Profil menampilkan tiga perisai (satu per lift). Susun perisai di atas dan `lift-<lift>.svg` di bawahnya, dengan nama lift sebagai teks.
- Hanya `<path>`, `<circle>`, `<rect>`, dan `<g>`. Tidak ada filter, gradien, font, atau gambar tertanam.
- Banner dan efek memuat warna tetap karena berupa ilustrasi, bukan ikon.

## Catatan

- Medali achievement belum digambar ulang dengan gaya ini; gambar lamanya masih ada di GDD.
- Rank dibagi menjadi tier dan divisi 1 sampai 3 (Iron 1 sampai Elite 3). Ambang 21 baris ada di PRD (diperbarui 12 Desember 2026), dan ikon di sini mengikutinya.
- Koin Protein berupa koin bulat berisi heliks protein; versi segi enam di konsep lama sudah tidak dipakai.
