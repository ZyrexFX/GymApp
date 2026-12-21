# Panduan animasi maskot Bel (Physiq)

Dokumen ini untuk agent atau developer yang akan menganimasikan Bel. Semua yang dijelaskan di sini dibangkitkan dari satu sumber data (`bel-rig.manifest.json`), jadi angka di manifest, CSS, dan pose statis selalu sama.

## 1. Pilih jalur yang cocok

| Kebutuhan | Pakai | Catatan |
|---|---|---|
| Langsung bergerak tanpa kode | `animated/bel-idle.svg`, `bel-cheer.svg`, `bel-wave.svg`, `bel-flex.svg`, `bel-sleep.svg`, `bel-coin.svg` | Dipasang lewat `<img src>`. Animasi berjalan sendiri dan menghormati `prefers-reduced-motion`. Tidak bisa diatur dari luar. |
| Web (React, Vue, HTML biasa) dengan kendali penuh | `physiq-bel-rig.svg` **di-inline** + `bel-rig.css` | Atur lewat tiga atribut di elemen `<svg>`: `data-pose`, `data-expr`, `data-anim`. Lihat `bel-rig-demo.html`. |
| Expo native (react-native-svg), Lottie, Rive, Skia | `bel-rig.manifest.json` + `physiq-bel-rig.svg` atau `layers/` | CSS tidak berlaku di sana. Manifest berisi pivot, sudut pose, dan keyframe tiap animasi. |
| Gambar diam | `poses/bel-*.svg` | Hanya memakai `svg`, `g`, `path`, `circle`, `rect`. Aman untuk react-native-svg tanpa penyesuaian. |

## 2. Tiga atribut di elemen svg

```html
<svg class="bel" data-pose="cheer" data-expr="happy" data-anim="jump blink twinkle"> ... </svg>
```

- `data-pose`: `idle`, `cheer`, `flex`, `sleep`, `coin`, `wave`. Mengatur lengan, kilau, koin, dan huruf Z. Kalau kosong, dianggap `idle`.
- `data-expr`: `idle`, `happy`, `determined`, `effort`, `sleepy`, `surprised`, `talk`, `cheeky`. Kalau kosong, ikut ekspresi bawaan pose.
- `data-anim`: daftar animasi dipisah spasi. Kecepatan seluruhnya diatur variabel CSS `--bel-speed` (1 = normal, 2 = dua kali lebih cepat).

Pose dan ekspresi berganti halus karena tiap bagian punya `transition` 350 ms dengan sedikit overshoot. Mau ganti tanpa transisi: `.bel [data-part]{transition:none}`.

## 3. Struktur rig

Kanvas 200×200. Semua pivot memakai koordinat kanvas ini. Rotasi dalam derajat, positif searah jarum jam (konvensi SVG). Anak ikut bergerak bersama induk, dan rotasi anak dihitung relatif terhadap induknya.

```
shadow
root                      loncat, melayang          pivot kaki (100,163)
  squash                  squash dan stretch        pivot kaki (100,163)
    leg-l, leg-r          ayun dari pinggul          > foot-l, foot-r (pergelangan)
    torso                 napas, miring              pivot dasar badan (100,151)
      body                badan + body-shade + body-shine + body-rim
      handle              gagang, goyang tipis       pivot (100,80)
      face                > cheeks, eyes (eye-l, eye-r), brows, mouth, sweat
      arm-l, arm-r        lengan atas, pivot bahu    > arm-*-fore (siku) + tangan
  coin                    koin Protein (tersembunyi kecuali pose coin)
fx-puff-l, fx-puff-r      debu mendarat (opacity 0)
fx-s1 ... fx-s7           kilau
fx-z1, fx-z2              huruf Z tidur
```

Setiap bagian punya `id="bel-<nama>"`, `data-part`, dan `data-pivot="x y"` bila boleh diputar atau diskalakan. Urutan di file = urutan gambar (belakang ke depan). Manifest mencatat `parent`, `z`, `pivot`, dan `rotate_limits_deg` (batas aman, bukan batas keras).

## 4. Ekspresi: tukar varian, jangan bentuk ulang

Mata, alis, dan mulut adalah slot dengan beberapa varian. Hanya satu varian yang tampil.

| Slot | Varian |
|---|---|
| `eye` (eye-l dan eye-r) | `open`, `happy`, `sleep`, `closed`, `wide` |
| `brow` | `determined`, `raised` (kosong = tanpa alis) |
| `mouth` | `smile`, `open`, `flat`, `o`, `smirk`, `grit` |
| `sweat` | tampil atau tidak |

Varian dipilih dengan atribut `display` (`none` atau `inline`). Jangan menganimasikan `display`. Untuk kedip dan mulut bicara, animasi menskalakan varian `eye-*-open` dan `mouth-open`, jadi pastikan varian itu yang sedang tampil.

Preset ekspresi (`expressions` di manifest): `idle`, `happy`, `determined`, `effort`, `sleepy`, `surprised`, `talk`, `cheeky`.

## 5. Resep animasi

Semua animasi hanya memakai `transform` (translate, rotate, scale) dan `opacity`. Keyframe lengkap ada di manifest.

| Resep | Durasi | Pose | Menggerakkan | Keterangan |
|---|---|---|---|---|
| `breathe` | 3200 ms | bebas | `torso` | Napas pelan: badan mengembang tipis dari dasar. |
| `blink` | 4200 ms | bebas | `eye-l-open`, `eye-r-open` | Kedip tiap ~4 detik (sekitar 160 ms). Hanya mata varian open. |
| `handle-wobble` | 2600 ms | bebas | `handle` | Gagang bergoyang tipis, tertinggal dari badan. |
| `arm-sway` | 3600 ms | `idle` | `arm-l`, `arm-r`, `arm-l-fore`, `arm-r-fore` | Lengan ayun kecil saat diam (hanya untuk pose idle/lengan istirahat). |
| `look-around` | 6000 ms | bebas | `eyes` | Mata melirik kiri-kanan. |
| `twinkle` | 1800 ms | bebas | `fx-s1`, `fx-s2`, `fx-s3`, `fx-s4` (+3) | Kilau berkedip bergantian (s1-s7, delay bertahap). |
| `talk` | 300 ms | bebas | `mouth-open` | Mulut membuka-menutup. Pakai ekspresi talk (mulut varian open). |
| `sweat-drip` | 1400 ms | bebas | `sweat` | Keringat menetes. Tampil bersama ekspresi effort. |
| `jump` | 1100 ms | `cheer` | `root`, `squash`, `arm-l`, `arm-r` (+7) | Lompat girang: jongkok, melontar, mendarat (squash and stretch), debu kecil. Untuk pose cheer. |
| `wave` | 800 ms | `wave` | `arm-r-fore`, `torso` | Melambai: lengan bawah kanan berayun, badan miring tipis. Untuk pose wave. |
| `flex-pump` | 1200 ms | `flex` | `arm-r`, `arm-r-fore`, `torso` | Pamer otot: lengan kanan memompa, badan menggembung tipis. Pasangkan dengan ekspresi effort. |
| `sleep` | 4200 ms | `sleep` | `torso`, `fx-z1`, `fx-z2` | Tidur: napas dalam yang lambat, huruf Z melayang naik bergantian. |
| `coin-toss` | 1800 ms | `coin` | `arm-r-fore`, `coin` | Melempar koin Protein: sentakan tangan, koin naik sambil berputar (scaleX), jatuh, pantul kecil. |

Aturan menggabungkan resep di `data-anim`:

- Dua resep tidak boleh menggerakkan bagian yang sama. Contoh yang bertabrakan: `breathe` dan `sleep` (sama-sama `torso`), `breathe` dan `wave`, `jump` dan `arm-sway` (lengan).
- Resep yang punya kolom pose hanya benar pada pose itu, karena keyframe memakai sudut mutlak pose tersebut.
- Aman digabung dengan hampir semuanya: `blink`, `handle-wobble`, `twinkle`, `look-around`.

## 6. Membuat pose sendiri

Lengan terdiri dari dua segmen (atas 14 unit, bawah 15 unit). Tentukan arah absolut tiap segmen (0 = kanan, 90 = bawah, 270 = atas), lalu:

```
a_upper = arah_atas_abs  - istirahat_atas_abs
a_fore  = (arah_bawah_abs - istirahat_bawah_abs) - a_upper
```

Sudut istirahat: lengan kiri atas 148, bawah 102. Lengan kanan atas 32, bawah 78 (cermin: 180 dikurangi sudut kiri). Hasilnya dipasang sebagai `rotate(a_upper)` pada `bel-arm-{l|r}` (pivot bahu) dan `rotate(a_fore)` pada `bel-arm-{l|r}-fore` (pivot siku).

Contoh: lengan kanan lurus ke atas (atas 270, bawah 270) memberi `a_upper = -122` dan `a_fore = -46`.

```js
const norm = a => ((a + 180) % 360 + 360) % 360 - 180;
const REST = { l: [148, 102], r: [32, 78] };
function armRot(side, upperAbs, foreAbs) {
  const [ru, rf] = REST[side];
  const upper = norm(upperAbs - ru);
  return { upper, fore: norm(foreAbs - rf - upper) };
}
// posisi tangan (untuk menaruh koin atau efek): E = S + L1*(cos u, sin u); H = E + L2*(cos f, sin f)
```

Posisi tangan tiap pose sudah dihitung di `poses.<nama>.arm_l/arm_r.hand`.

## 7. Menambah animasi baru

1. Tentukan bagian dari pohon rig dan pivotnya (ambil dari manifest, jangan menebak).
2. Tulis keyframe `{offset, t:[x,y], r:deg, s:[sx,sy], o:opacity}`. Samakan jenis properti di semua keyframe satu bagian, supaya interpolasi mulus.
3. Squash dan stretch: skala pada `squash` dengan pivot kaki, jaga luas kira-kira tetap (lebar naik, tinggi turun).
4. Gerak tindak lanjut (gagang, lengan bawah) diberi `delay` 100 sampai 200 ms agar terasa punya bobot.
5. Uji dengan Web Animations: `document.getAnimations().forEach(a => { a.pause(); a.currentTime = delay + t * duration })` lalu ambil tangkapan layar tiap `t`. Cara inilah yang dipakai untuk menguji 13 resep bawaan.

## 8. Catatan teknis

- **CSS hanya bekerja pada SVG yang di-inline** (atau SVG mandiri di folder `animated/`, yang membawa CSS di dalamnya). `<img src="physiq-bel-rig.svg">` tampil diam.
- CSS memakai `transform-box: view-box` dan `transform-origin` dalam piksel kanvas. Kalau kamu mengubah `viewBox`, pivot tetap benar karena dihitung di ruang `viewBox`.
- **ID ganda**: semua id berawalan `bel-`. Jika beberapa Bel di-inline pada satu halaman, beri prefix berbeda (cari-ganti `bel-` pada SVG dan CSS) atau cakup CSS per wadah.
- Warna mengikuti `currentColor`. Mode gelap `#D8FB67`, mode terang `#547300`. Koin Protein memakai `#5FD068` (terang `#177A2F`) dan tidak ikut `currentColor`. Bayangan badan memakai hitam 16% sehingga cocok di dua mode.
- Animasi dimatikan otomatis saat pengguna memilih `prefers-reduced-motion: reduce`.
- Atribut `data-*` hanya bantu CSS dan manifest. Di JSX react-native-svg sebaiknya dibuang.

### react-native-svg (Expo native)

Belum diuji. Rencana yang masuk akal, berdasarkan manifest:

1. Muat `physiq-bel-rig.svg` dengan salah satu cara: ubah ke komponen `Svg` + `G` + `Path`, atau pakai `layers/` sebagai bagian terpisah.
2. Bungkus tiap bagian beranimasi dalam `<G>` dan beri `originX`, `originY`, `rotation`, `scale`, `translateX/Y` dari nilai di manifest.
3. Gerakkan nilai itu dengan Reanimated sesuai `animations.<nama>.tracks.<bagian>.keyframes` (offset, durasi, delay, arah, easing ada di manifest).
4. Pilih varian ekspresi dengan merender hanya varian yang aktif, bukan `display`.

Saya sengaja tidak menyertakan komponen TSX karena belum bisa diuji di sini. Jalur web sudah diuji.

## 9. Yang sudah dan belum diuji

Sudah: seluruh 13 resep diuji frame demi frame di Chromium (tangkapan tiap fraksi durasi), semua file di `animated/` bergerak saat dipakai lewat `<img>`, `bel-rig-demo.html` berjalan tanpa galat konsol, semua SVG valid sebagai XML.

Belum: Safari, Firefox, react-native-svg, Lottie, dan Rive.
