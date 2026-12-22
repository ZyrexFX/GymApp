# Panduan animasi maskot Bel (Physiq)

Dokumen ini untuk agent atau developer yang akan menganimasikan Bel. Semua yang dijelaskan di sini dibangkitkan dari satu sumber data (`bel-rig.manifest.json`), jadi angka di manifest, CSS, dan pose statis selalu sama.

## 1. Pilih jalur yang cocok

| Kebutuhan | Pakai | Catatan |
|---|---|---|
| Langsung bergerak tanpa kode | `animated/bel-idle.svg`, `bel-cheer.svg`, `bel-wave.svg`, `bel-flex.svg`, `bel-sleep.svg`, `bel-coin.svg` | Dipasang lewat `<img src>`. Animasi berjalan sendiri dan menghormati `prefers-reduced-motion`. Tidak bisa diatur dari luar. |
| **Web dengan transisi yang menyatu (disarankan untuk app)** | `physiq-bel-rig.svg` **di-inline** + `bel-live.js` | Pose, ekspresi, dan aksi saling menyambung (tidak ada gerakan yang terpotong). Lihat bagian 10 dan `bel-live-demo.html`. |
| Satu klip "salam" yang tidak perlu JS | `animated/bel-greeting.svg` | Idle, lambai 3 kali, kembali ke idle, loop 10 detik. Dipanggang dari `bel-live.js` lewat `motion/bake_bel_greeting.mjs`. |
| Web dengan kendali atribut (cara lama) | `physiq-bel-rig.svg` **di-inline** + `bel-rig.css` | Atur lewat tiga atribut di elemen `<svg>`: `data-pose`, `data-expr`, `data-anim`. Lihat `bel-rig-demo.html`. Berganti pose memotong animasi (lihat bagian 2). |
| Expo native (react-native-svg), Lottie, Rive, Skia | `bel-rig.manifest.json` + `physiq-bel-rig.svg` atau `layers/` | CSS tidak berlaku di sana. Manifest berisi pivot, sudut pose, dan keyframe tiap animasi. |
| Gambar diam | `poses/bel-*.svg` | Hanya memakai `svg`, `g`, `path`, `circle`, `rect`. Aman untuk react-native-svg tanpa penyesuaian. |

## 2. Tiga atribut di elemen svg

```html
<svg class="bel" data-pose="cheer" data-expr="happy" data-anim="jump blink twinkle"> ... </svg>
```

- `data-pose`: `idle`, `cheer`, `flex`, `sleep`, `coin`, `wave`. Mengatur lengan, kilau, koin, dan huruf Z. Kalau kosong, dianggap `idle`.
- `data-expr`: `idle`, `happy`, `determined`, `effort`, `sleepy`, `surprised`, `talk`, `cheeky`. Kalau kosong, ikut ekspresi bawaan pose.
- `data-anim`: daftar animasi dipisah spasi. Kecepatan seluruhnya diatur variabel CSS `--bel-speed` (1 = normal, 2 = dua kali lebih cepat).

Pose berganti dengan `transition` 350 ms (sedikit overshoot) hanya bila animasinya tidak ikut berganti. **Keterbatasan cara ini:** keyframe memakai sudut mutlak pose dan wajah ditukar lewat `display`, jadi saat sebuah animasi dilepas (contoh: `wave` berhenti lalu `data-pose="idle"`), bagian yang tadinya beranimasi melompat ke nilai statisnya. Diukur di Chromium, tangan kanan berpindah 40 unit dari 200 (20% lebar kanvas) dalam satu frame saat wave → idle, dan wajah berganti dalam satu frame. Untuk app, pakai `bel-live.js` (bagian 10). Mau mematikan transisi: `.bel [data-part]{transition:none}`.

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

Aturan menggabungkan resep di `data-anim` (**hanya untuk jalur CSS**; `bel-live.js` menjumlahkan gerak per lapisan sehingga napas, lambai, dan lompat boleh jalan bersamaan):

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

## 9. Peta berkas gerak

| Berkas | Isi |
|---|---|
| `mascot/bel-live.js` | `BelMotion` (hitungan murni, tanpa DOM) dan `createBel(svg)` (penulis style ke SVG rig). Bagian 10. |
| `motion/physiq-motion.js` | Pegas teredam, penghalus, keyframe kecil, pengacak deterministik, ticker. Dipakai juga barbell. |
| `mascot/bel-live-demo.html` | Cara lama (kiri) dan baru (kanan) berdampingan, satu berkas mandiri. |
| `mascot/animated/bel-greeting.svg` | Klip salam mandiri (CSS saja). |
| `motion/bake_bel_greeting.mjs` | Membuat ulang klip itu dari `bel-live.js`. Ubah koreografinya di skrip ini. |
| `motion/tests/motion.test.mjs` | 12 uji otomatis: `node --test motion/tests/motion.test.mjs`. |
| `motion/preview/` | Gambar urutan frame yang dipakai untuk memeriksa transisi. |

## 10. Transisi yang menyatu: `bel-live.js`

Prinsipnya: tidak ada nilai yang "diganti". Setiap sendi punya pegas yang mengejar target, dan setiap hal yang muncul atau hilang punya bobot yang naik atau turun halus.

```js
import { createBel } from './bel-live.js';
const bel = createBel(document.querySelector('svg.bel'));   // SVG rig yang di-inline

bel.set('wave');                       // pose + ekspresi + aksi bawaan pose itu
bel.greet();                           // wave 3 kali lalu kembali ke idle (mengembalikan Promise)
bel.set('cheer', { expr: 'surprised' });
bel.say(1500);                         // mulut bergerak 1,5 detik lalu ekspresi kembali
bel.setExpression('effort');           // crossfade ~130 ms; bentuk mata diganti di dasar sebuah kedipan
bel.play('wave', { cycles: 2, then: 'idle' });   // satu aksi, N siklus, lalu pindah pose
bel.setSpeed(0.25);                    // gerak lambat untuk memeriksa transisi
bel.setReducedMotion(true);            // atau 'auto' (bawaan): mengikuti prefers-reduced-motion
```

`createBel` mengambil alih `data-pose`, `data-anim`, dan `data-expr` (atribut itu dilepas supaya aturan CSS lama tidak ikut bermain) dan menulis `style.transform`, `opacity`, dan `display` sendiri. Loop berhenti sendiri saat tab disembunyikan atau SVG keluar layar.

### Lima lapisan

1. **Pose = target pegas.** Lengan atas mengejar sudutnya (omega 15, sedikit memantul), lengan bawah menyusul lebih lambat (omega 12, overshoot ~10%) dan diseret berlawanan arah kecepatan lengan atas. Target dihaluskan dulu agar awal gerak tidak tersentak. Saat lengan turun ke posisi santai, pegasnya lebih rileks (omega 11 dan 9,5). Badan condong menyeimbangkan lengan yang terangkat, dan tiap pose baru memberi "napas siap" kecil.
2. **Lapisan hidup selalu menyala** di atas pose apa pun: napas, goyang gagang (pegas dengan zeta rendah, jadi berayun sisa), kedip acak (kadang dua kali), melirik, goyang lengan. Karena bersifat tambahan, tidak ada lagi tabrakan seperti `breathe` dan `wave`.
3. **Aksi punya amplop.** `wave`, `jump`, `flexPump`, `coinToss`, `talk` naik dan turun lewat pegas kritis, sementara fasenya terus berjalan. Aksi yang dihentikan memudar, tidak berhenti di tengah ayunan. Lambai memuai dari nol saat lengan masih naik, dan mereda saat lengan turun.
4. **Ekspresi di-crossfade**, tidak ditukar. Bobot tiap varian mengejar 0 atau 1 lewat pegas kritis. Pergantian bentuk mata diselipkan di dasar sebuah kedipan (60 md). Wajah baru mulai berubah 120 md sesudah pose (`exprDelay`), jadi tubuh memimpin dan wajah menyusul.
5. **Efek tumbuh dan memudar.** Kilau, koin, dan Z muncul dengan membesar (sedikit memantul) dan hilang dengan memudar. Tiap kilau punya periode dan fase sendiri.

### Nilai yang boleh disetel

| Nilai | Di mana | Bawaan |
|---|---|---|
| Kecepatan lengan atas naik / turun | `om(..., 15, 11)` di `update()` | 15 / 11 rad/d |
| Kecepatan lengan bawah naik / turun | `om(..., 12, 9.5)` | 12 / 9,5 rad/d |
| Redaman lengan (zeta) | `zf(0.72)`, `zf(0.55)` | 0,72 / 0,55 (di bawah 1 = memantul) |
| Periode dan kecepatan amplop aksi | `ACTIONS` | wave 1,2 d, attack 6,5, release 7 |
| Jeda ekspresi setelah pose | `set(name, { exprDelay })` | 0,12 d |
| Kecepatan crossfade ekspresi | pegas 26 rad/d | ~130 md |

Aturan praktis: omega lebih kecil = lebih lambat dan lembut; zeta lebih kecil = lebih memantul. Pemetaan ke pegas fisika: `stiffness = omega^2`, `damping = 2 * zeta * omega`, `mass = 1`.

### Hasil ukur (Chromium, langkah 1/60 d, wave → idle, tangan kanan)

| | Cara CSS lama | `bel-live.js` |
|---|---|---|
| Perpindahan tangan terbesar dalam satu frame | 40,3 unit (20% lebar kanvas) | 3,8 unit |
| Perpindahan di frame pergantian | 40,3 unit | 1,7 unit |
| Tangan tiba di posisi istirahat | 0 d (sekejap) | 0,35 d |
| Wajah berganti | 1 frame (`display`) | ±8 frame (crossfade + kedip) |

Gambar urutannya di `motion/preview/bel-wave-ke-idle-lama-vs-baru.png`. Ke-30 pasangan pose (6 x 5) berganti dengan lompatan tangan maksimum 4,2 unit per frame. Mode kurangi gerak maksimum 11,2 unit per frame (peralihan ~150 md, tanpa memantul).

### Kurangi gerak

`prefers-reduced-motion` atau `setReducedMotion(true)`: tidak ada napas, kedip, goyang, kilau berkedip, loop aksi, atau pantulan. Pose berganti cepat (~150 md) tanpa overshoot, ekspresi tetap crossfade. Bel diam sepenuhnya saat sudah menetap (diuji di keenam pose).

### Memindahkan ke react-native-svg

`BelMotion` tidak menyentuh DOM. `update(dt)` mengisi `motion.P`: untuk tiap bagian `{x, y, r, sx, sy, o}` (translate px, derajat, skala, opacity), ditambah `motion.vw` (bobot varian wajah). Ke Reanimated: panggil `update(dt)` di `useFrameCallback` dan salin angkanya ke shared value, atau tulis ulang pegasnya dengan `withSpring` memakai pemetaan di atas. Belum diuji di native.

### Klip salam mandiri

`animated/bel-greeting.svg` (±62 KB) dipanggang dari simulasi yang sama: ±1,5 detik pertama diam, lengan naik dan melampaui sedikit, 3 lambai yang mereda, lengan turun dengan lengan bawah menyusul, wajah kembali ke idle, lalu idle. Ujung siklus dicampur ke awalnya agar loop tidak terlihat patah. Berbeda dengan `bel-wave.svg`, satu berkas ini sudah berisi peralihan wave ke idle. Dua berkas SVG terpisah tetap **tidak bisa** saling bertransisi karena `<img>` tidak bisa dikendalikan; untuk itu pakai `bel-live.js`.

## 11. Yang sudah dan belum diuji

Sudah:

- Seluruh 13 resep CSS diuji frame demi frame di Chromium, semua file di `animated/` bergerak saat dipakai lewat `<img>`, `bel-rig-demo.html` berjalan tanpa galat konsol, semua SVG valid sebagai XML.
- `bel-live.js`: ke-30 pasangan pose tanpa lompatan (hitungan sudut dan pengukuran DOM di Chromium), crossfade ekspresi, `greet()` kembali ke idle, mode kurangi gerak diam penuh, 80 perintah acak tanpa NaN, demo `bel-live-demo.html` pada lebar 390 dan 1100 px tanpa galat konsol dan tanpa gulir samping.
- `animated/bel-greeting.svg`: bergerak lewat `<img>`, diam saat `prefers-reduced-motion`, sambungan loop dicek per piksel (selisih kecil hanya di tepi, setara 10 md gerak).

Belum:

- Penilaian mata manusia: saya tidak bisa melihat gerak sungguhan, hanya frame diam dan angka. Angka di tabel penyetelan adalah titik awal; geser kecepatan ke 0,1x di demo untuk menilai rasanya, lalu setel.
- Safari, Firefox, perangkat asli, react-native-svg, Lottie, dan Rive.
