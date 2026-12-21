# Physiq: paket brand (logo, ikon, hero, maskot Bel)

Nama aplikasi kini **Physiq** (sebelumnya GymApp, sementara). Paket ini menggantikan `gymapp-brand`.

## Isi

```
logo/                  Tanda "Orbit" dan lockup Physiq (SVG), ikon aplikasi, folder expo/ berisi PNG
  physiq-mark.svg, physiq-mark-light.svg
  physiq-lockup-horizontal-{dark,light,mono}.svg, physiq-lockup-stacked-{dark,light}.svg
  physiq-app-icon.svg, physiq-app-icon-lime.svg
  expo/                icon.png, adaptive-icon.png, splash-icon.png, favicon.png, apple-touch-icon.png, logo-mark-512.png
  alt/physiq-mark-bel.svg    alternatif tanda berbentuk kettlebell
home/                  hero-barbell-1..4.svg (pelat bertambah di level 10, 25, 50)
mascot/                maskot Bel: rig berlapis untuk animasi
  physiq-bel-rig.svg   rig utama (ber-id, berpivot, semua varian)
  bel-rig.css          pose, ekspresi, dan 13 animasi (untuk SVG yang di-inline)
  bel-rig.manifest.json  sumber data: bagian, pivot, pose, ekspresi, keyframe
  bel-rig-demo.html    demo interaktif (buka di browser)
  ANIMASI.md           panduan untuk agent
  poses/               6 pose statis
  layers/              25 layer terpisah di kanvas 200x200
  animated/            6 SVG mandiri yang langsung bergerak (pakai lewat <img>)
brand-tokens.json
katalog-brand.png, mockup-homepage.png
```

## Yang berubah dari GymApp

- Wordmark kini **Physiq**: "Phys" warna teks, "iq" warna lime. Titik huruf i diganti kilau yang sama dengan kilau di tanda logo. Ini tambahan dari saya; kalau tidak suka, titiknya bisa dikembalikan ke titik biasa.
- Tanda "Orbit" dan ikon aplikasi tidak berubah (tidak memuat huruf).
- Maskot Bel tetap, tetapi dibangun ulang sebagai rig: bagian terpisah, lengan dua segmen (bahu dan siku), kaki dengan pergelangan, gagang yang bisa bergoyang, 5 mata, 6 mulut, 2 alis, keringat, bayangan badan, kilau, dan efek debu. Tambahan kedalaman: bayangan di lantai, bulan sabit bayangan di badan, kilap dan cahaya pantul.
- Pose statis `idle`, `cheer`, `flex`, `sleep`, `coin` kini diturunkan dari rig yang sama, ditambah `wave`. Kanvas berubah dari 160 ke 200 supaya ada ruang untuk lompat dan lambaian.

## Warna

Lime `#D8FB67` (terang: `#547300`), latar `#131618`, kartu level `#232B21`, kartu `#1F2326`, teks `#F4F4ED`, amber Streak `#ECC27D`. Kontras lime: minimal 12,45:1 di permukaan gelap, minimal 4,76:1 di permukaan terang. Koin Protein tetap hijau `#5FD068` (terang `#177A2F`), sengaja dibedakan dari lime brand.

## Catatan

- Nama maskot "Bel" masih sementara.
- Wordmark memakai outline Inter Display Bold (lisensi SIL OFL, boleh dipakai ulang). Semua gambar lain buatan sendiri dan orisinal.
- SVG logo, hero, pose, dan layer hanya memakai `svg`, `g`, `path`, `circle`, `rect`. Rig memakai atribut tambahan (`id`, `data-*`, `display`); SVG di `animated/` membawa `<style>` di dalamnya.
- Folder `gymapp-brand` lama tidak diubah.
- PRD dan GDD masih memakai nama GymApp. Belum saya ubah karena belum diminta.
