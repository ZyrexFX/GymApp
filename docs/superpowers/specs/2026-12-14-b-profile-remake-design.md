# Profile Remake Dev B

## Intent

Halaman `/profile` dirombak supaya mengikuti komposisi Figma `EN 07 · Profile`, `Web EN 07 · Profile`, dan `Web ID 07 · Profil`. Halaman tetap view-first: identitas dan pencapaian jadi fokus, sementara pengaturan dekorasi dibuka lewat dialog. Semua data dan aksi yang sekarang ada tetap dipakai. Tidak ada data karangan, tombol palsu, atau perubahan backend.

Tidak ada frame mobile ID 07 di file Figma. Mobile memakai komposisi EN 07 dengan teks Indonesia.

## Goals

- Mobile 360 sampai 390 px dan desktop 1280 sampai 1440 px mengikuti komposisi frame masing-masing.
- Hero menampilkan avatar, nama, title, level, EXP, streak, dan tiga tile lift dari data nyata.
- Dekorasi frame, banner, title, dan showcase achievement bisa dipilih lewat dialog yang sudah ada.
- Nama item, jumlah item, status terpasang, dan kondisi kosong berasal dari `get_my_profile_items`, `get_profile_card`, dan `get_my_exp`.
- Ganti foto, pasang, lepas, loading, error, retry, dan feedback simpan tetap berfungsi.
- Postingan profil dan catatan privasi tetap tampil.
- Fokus dialog di web bisa masuk, berputar dengan Tab dan Shift+Tab, ditutup dengan Escape, dan kembali ke tombol pembuka.

## Non-Goals

- Tidak mengubah `/u/[id]`, halaman Milestones, Settings, Store, Rank, Skill Tree, AppShell, SQL, RPC, contracts, atau token global.
- Tidak menambah editor nama, username, bio, atau data profil baru. Satu-satunya simpan profil di layar ini adalah foto dan dekorasi.
- Tidak menambah aset ikon, ilustrasi atlet, atau item dekorasi baru.
- Tidak menampilkan chip Protein atau EXP di top bar. Top bar milik AppShell dan di luar scope.
- Tidak menyalin nama `Volt frame`, `Studio banner`, atau angka `2 owned` dari Figma.

## Approaches

1. **Picker dialog, dipilih.** Komposisi frame dibuat, lalu baris dekorasi dan sel showcase membuka dialog berisi item yang dimiliki. Dialog menjadi satu tempat untuk memilih dan melepas. Paling dekat dengan frame dan tetap mempertahankan semua jalur equip.
2. **Inline expander.** Komposisi sama, tetapi daftar item terbuka di bawah baris. Lebih sederhana, tetapi kartu dekorasi jadi panjang dan tidak lagi mengikuti bentuk kompak frame.
3. **Reskin saja.** Struktur kontrol lama dipertahankan, hanya gaya hero dan kartu yang diubah. Paling rendah risiko, tetapi tidak mengikuti komposisi frame.

Approach 1 dipilih karena satu-satunya yang memenuhi komposisi view-first tanpa kehilangan jalur equip yang ada.

## Layout

### Mobile

Urutan dari atas ke bawah:

1. Header: eyebrow `ATHLETE ID` / `IDENTITAS ATLET`, judul `Profile` / `Profil`, subjudul `Decorations change your look, not your Rank.` / `Dekorasi mengubah tampilanmu, bukan Rank-mu.`
2. Hero profile.
3. Kartu `Profile decorations` / `Dekorasi profil`.
4. Kartu `Showcase`.
5. Kartu bonus streak, berisi teks bonus dan dua shortcut `Skill tree` dan `Settings`.
6. Kartu ringkasan reward yang sekarang.
7. Kartu privasi dan tautan `View public card` / `Lihat kartu profil`.
8. `ProfilePosts`.

Shortcut hanya tampil jika rutenya ada. `Skill tree` menuju `/game`, `Settings` menuju `/settings`.

### Desktop

Header tetap di atas. Di bawahnya dua kolom:

- Kolom utama: hero, showcase, `ProfilePosts`.
- Kolom samping selebar 366 px: dekorasi, bonus streak, ringkasan reward, privasi.

Shortcut Skill tree dan Settings tidak dirender di desktop karena sidebar sudah punya keduanya. AppShell tidak diubah.

### Header

Memakai `PageHeader` yang ada. Tidak ada tombol aksi di header. Tautan profil publik dipindah ke kartu privasi supaya header tetap bersih seperti frame.

## Hero

- `Card tone="accent"` dengan border dashed lime tipis. Tidak memakai ilustrasi atlet karena tidak boleh menambah aset.
- Background dekorasi yang terpasang memberi tint permukaan hero. Tanpa background, hero memakai `accent`. Tint dibuat halus supaya border dan teks tetap terbaca.
- Banner terpasang tampil sebagai strip tipis di bagian atas kartu, memakai warna rarity yang sudah dipakai `ProfileCard`.
- Avatar 64 px dengan cincin warna frame jika ada. Tombol edit foto 44 px hit area di pojok avatar memakai ikon `image-plus` dan label aksesibel `Change profile photo` / `Ganti foto profil`.
- Nama dari `display_name`, fallback `@username`. Username ditampilkan kecil di bawah nama. Jika `name_color` terpasang, warna nama memakai warna rarity yang sama dengan `ProfileCard`.
- Title terpasang ditampilkan sebagai badge kecil di dekat nama. Jika kosong, badge tidak dirender.
- Sticker terpasang tampil sebagai maksimal tiga chip kecil di dekat bagian bawah hero. Setiap chip punya label aksesibel yang menyebut nomor slot dan rarity. Efek ini dipertahankan karena dekorasi harus terlihat mengubah tampilan.
- Baris level dan EXP: `Level 12 · 772 / 900 EXP`. Angka memakai `formatNumber`. Jika EXP belum termuat, tampil `Level 12` saja.
- Streak di kanan atas: ikon flame dan `8 days` / `8 hari`. Jika `streak` null, tampil `Private` / `Privat`.
- Tiga tile lift: `Squat`, `Bench`, `Deadlift`. Tier memakai warna yang sudah ada di `ProfileCard`. Tier null tampil `Private` / `Privat`.
- Tidak ada progress bar di hero. Progress bar tetap ada di kartu ringkasan reward.

## Dekorasi

Kartu berisi:

- Header `Profile decorations` / `Dekorasi profil` dan badge jumlah item dekorasi yang dimiliki.
- Baris `Frame`, `Banner`, `Title`. Setiap baris menampilkan ikon, nama item terpasang atau `Not equipped` / `Belum dipasang`, dan status `Equipped` / `Terpasang` atau `Equip` / `Pasang`. Seluruh baris bisa ditekan dan membuka picker slot tersebut.
- Baris `All decorations` / `Semua dekorasi` membuka hub berisi `Name color`, `Background`, `Sticker 1`, `Sticker 2`, dan `Sticker 3`, ditambah tiga slot di atas.

Nama item diturunkan dari data, bukan dari Figma:

- Achievement memakai `achievementName`.
- Title skill memakai nama yang sudah dipakai server: `Ironclad`, `Marathoner`, `Macro Master`, `Unbroken`.
- Frame skill memakai nama skill yang sama dengan akhiran frame. Contoh EN `Ironclad frame`, ID `Frame Ironclad`. Tanpa pemetaan ini item akan tampil sebagai `skill_strength`.
- Title achievement memakai nilai item apa adanya.
- Dekorasi toko memakai rarity dari sufiks `_common`, `_rare`, `_epic` dan jenis dari kind. Contoh EN `Rare frame`, ID `Frame langka`.
- Item yang tidak cocok pola ditampilkan apa adanya.

Jumlah owned menghitung item unik dengan kind selain `achievement`. Achievement tidak dihitung sebagai dekorasi.

Kondisi kosong:

- Belum punya dekorasi: teks `No decorations yet` dan tombol nyata `Open Store` ke `/store`.
- Slot toko yang kosong (frame, banner, name color, background, sticker): baris tetap tampil, picker menampilkan `You do not own any {kind} yet` dan tombol `Open Store`.
- Slot title yang kosong tidak menampilkan tombol Store karena katalog Store tidak menjual title. Title hanya berasal dari skill dan achievement.
- Slot achievement yang kosong tidak menampilkan tombol Store. Picker menampilkan katalog achievement dengan status earned.
- Item gagal dimuat: `InlineNotice` danger dan tombol `Try again` yang memanggil ulang koleksi.

## Showcase

- Grid 3 kolom, 2 baris, 6 slot sesuai aturan `achievement_1` sampai `achievement_6`.
- Header menampilkan jumlah terpasang nyata, misalnya `3 / 6`.
- Sel terisi menampilkan ikon trophy dan nama achievement. Sel kosong menampilkan ikon plus dan `Add achievement` / `Tambah pencapaian`.
- Menekan sel membuka picker achievement untuk slot itu.
- Picker menampilkan seluruh `achievementKeys`, termasuk yang belum diraih, supaya daftar earned dan not earned yang sekarang tidak hilang.
- Achievement yang belum diraih disabled dengan label `Not earned` / `Belum diraih`.
- Achievement yang sudah dipakai di slot lain disabled dengan label `In slot N` / `Di slot N`.
- Achievement yang sedang dipakai di slot ini bisa dilepas.
- Jika belum ada achievement yang diraih, grid tetap tampil kosong dengan catatan `Earn achievements to fill your showcase` / `Dapatkan pencapaian untuk mengisi showcase`.

## Bonus Streak

Kartu ini adalah informasi kebijakan, bukan data pengguna. Isinya:

- Judul `STREAK PROTEIN BONUSES` / `BONUS PROTEIN DARI STREAK`.
- Baris `7 days +50 · 30 days +200 · 100 days +500` / `7 hari +50 · 30 hari +200 · 100 hari +500`.

Nilai 7/30/100 dan 50/200/500 adalah aturan nyata di `supabase/migrations/20261207090200_b_quest_streak.sql`. Tidak ada RPC yang mengembalikan tabel bonus ini, jadi UI memakai konstanta lokal yang diberi komentar sumber migrasi. Ini bukan angka karangan dari Figma dan bukan data pengguna. Jika aturan server berubah, konstanta dan test harus ikut berubah.

Di mobile, kartu ini juga memuat dua shortcut nyata. Di desktop, shortcut tidak dirender.

## Dialog

Memakai `Dialog` yang sudah ada. Satu state dialog dengan tiga tampilan:

1. Hub semua dekorasi.
2. Daftar item untuk satu slot.
3. Daftar achievement untuk satu slot showcase.

Isi dialog memakai `ScrollView` dengan tinggi maksimum supaya tidak melebihi viewport. Setiap baris adalah `Pressable` dengan focus ring dan label aksesibel yang menyebut slot, item, dan aksi.

Item picker:

- Menampilkan item yang dimiliki untuk kind slot tersebut.
- Item terpasang diberi status `Equipped` dan tidak bisa dipilih ulang.
- Ada tombol `Remove` / `Lepas` jika slot sedang terisi.
- Memilih item memanggil `set_my_profile_slot` dengan slot dan item. Melepas memanggil RPC yang sama dengan item kosong.
- Selama menyimpan, semua baris disabled dan teks `Saving…` / `Menyimpan…` tampil dengan live region.
- Jika gagal, dialog tetap terbuka dan menampilkan `Could not save that change. Try again.` / `Perubahan gagal disimpan. Coba lagi.`

Achievement picker:

- Menampilkan seluruh katalog achievement dengan status earned.
- Memilih achievement memanggil `set_my_profile_slot` untuk slot `achievement_N`.
- Aturan satu achievement hanya boleh di satu slot dipertahankan, divalidasi juga oleh server.

Setelah berhasil, dialog ditutup, kartu di-refresh lewat `refresh()`, dan `InlineNotice` success tampil di halaman: `Profile updated.` / `Profil diperbarui.`

### Fokus web

Tidak ada perubahan kontrak `Dialog`. Perilaku fokus diimplementasikan lokal di feature profile:

- Saat dialog dibuka, simpan `document.activeElement`, lalu fokuskan elemen pertama di dalam kartu dialog.
- `Tab` dan `Shift+Tab` berputar di antara elemen fokusable di dalam dialog. Tombol close milik `Dialog` ikut masuk karena pencarian dilakukan dari elemen anak ke ancestor `aria-modal`.
- `Escape` menutup dialog.
- Saat dialog ditutup, fokus kembali ke elemen pembuka yang disimpan.
- Saat berpindah dari hub ke daftar item, fokus pindah ke elemen pertama daftar baru.
- Jika ancestor `aria-modal` tidak ditemukan, fallback ke wrapper konten dialog dan fokus tetap tidak keluar dari wrapper.

## Data dan Aksi

Sumber data tetap:

- `get_profile_card` lewat `usePublicProfileCard` untuk identitas, level, title, frame, tier, streak, dan cosmetics.
- `get_my_exp` untuk total EXP, level, protein, dan streak. Rumus `exp_into_level` dan `exp_for_next_level` tidak berubah.
- `get_my_achievements` tetap dipanggil sebagai bagian dari pemuatan koleksi, sama seperti sekarang.
- `get_my_profile_items` untuk item dekorasi dan achievement yang dimiliki.
- `set_my_profile_slot` untuk pasang dan lepas.
- `updateProfile({ avatar_url })` setelah `uploadAvatar` untuk ganti foto.
- `refresh()` setelah aksi berhasil.

Status yang dipisah:

- `cardLoading`, `cardError`, `card`.
- `itemsLoading`, `itemsError`, `items`.
- `rewards`.
- `actionBusy`, `actionError`, `notice`.
- `dialog`.

Kegagalan foto memakai pesan lama tentang JPG, PNG, WebP maksimal 5 MB dan tampil di halaman. Kegagalan equip tampil di dalam dialog. Keduanya memakai `InlineNotice` danger.

## i18n

Semua teks baru masuk ke `src/features/profile/i18n/en.json` dan `id.json`, dengan kunci yang sama di kedua locale. Teks hardcoded `id ? ... : ...` di halaman lama dipindah ke file i18n. Nama achievement tetap di `achievements.ts`.

## Aksesibilitas

- Semua baris, sel showcase, dan tombol foto punya label aksesibel yang menyebut konteks dan aksi.
- Target sentuh minimal 44 px.
- Focus ring memakai `focusRing` yang ada.
- `InlineNotice` success dan loading memakai live region.
- Teks muted di atas permukaan lime tetap memakai pasangan token yang ada dan dicek kontrasnya saat verifikasi.
- Dialog memakai `accessibilityViewIsModal` dari `Dialog`.

## Deviasi dari Figma

- Tidak ada ilustrasi atlet di hero mobile karena tidak boleh menambah aset. Hero memakai bidang lime dan border dashed.
- Tidak ada chip Protein dan EXP di top bar karena AppShell di luar scope.
- Tidak ada tombol Skill tree dan Settings di desktop karena sidebar sudah punya.
- Kartu ringkasan reward, catatan privasi, tautan profil publik, dan postingan tetap ada meskipun tidak muncul di frame.
- Tombol ganti foto berupa overlay kecil di avatar, bukan tombol teks besar.
- Title ditampilkan sebagai badge di hero dan baris di kartu dekorasi meskipun frame tidak menampilkannya.
- Grid showcase memakai jumlah terpasang nyata, bukan `6 / 6` dari Figma.
- Nama dan jumlah item berasal dari inventory, bukan `Volt`, `Studio`, atau `2 owned`.

## File yang Disentuh

- `app/(app)/profile.tsx`
- `src/features/profile/components/ProfileHero.tsx`
- `src/features/profile/components/ProfileDecorationsCard.tsx`
- `src/features/profile/components/ProfileShowcase.tsx`
- `src/features/profile/components/StreakBonusCard.tsx`
- `src/features/profile/components/ProfileShortcuts.tsx`
- `src/features/profile/components/ProfilePickerDialog.tsx`
- `src/features/profile/components/ProfilePrivacyCard.tsx`
- `src/features/profile/hooks/useProfileCollection.ts`
- `src/features/profile/hooks/useDialogFocus.ts`
- `src/features/profile/lib/profileItems.ts`
- `src/features/profile/lib/profileItems.test.ts`
- `src/features/profile/i18n/en.json`
- `src/features/profile/i18n/id.json`

`ProfileCard.tsx` dan `RewardSummary.tsx` tetap dipakai. `ProfileCard` tidak diubah karena dipakai `/u/[id]`.

## Verifikasi

- Unit test yang di-commit untuk label item, hitungan owned, aturan achievement unik, dan kondisi kosong.
- `npm run typecheck`, `npm run lint`, `npm test`, dan `npm run build:web`.
- Bukti interaksi memakai server fixture Supabase di luar repo dan Playwright dari environment sementara. Tidak ada dependency atau konfigurasi Playwright baru yang di-commit ke repo.
- Auth fixture disiapkan lewat localStorage session Supabase supaya `AuthGate` tidak mengarahkan `/profile` ke `/welcome`.
- Skenario fixture:
  - render ID mobile 390 px dan desktop 1440 px,
  - buka dialog frame, pilih item, pastikan item terpasang,
  - lepas item, pastikan kosong,
  - kondisi inventory kosong,
  - kondisi title kosong tanpa tombol Store,
  - kegagalan `set_my_profile_slot` dan pesan error,
  - Tab, Shift+Tab, Escape, dan fokus kembali ke pembuka.
- Screenshot akhir ID di 390 px dan 1440 px.
- Real Supabase tidak tersedia jika Docker dan `.env.local` tetap tidak ada. Semua bukti interaksi akan diberi label fixture. Jika kredensial asli muncul, jalankan ulang alur equip dan foto di sana.

## Yang Diserahkan ke Builder

- Susunan internal komponen dan nama props.
- Apakah picker memakai satu komponen generik atau dua komponen tipis.
- Detail skeleton loading dan spasi akhir.
- Pemilihan ikon yang tersedia untuk frame, banner, title, dan achievement.
- Cara mengatur ulang fokus antar tampilan dialog tanpa mengubah `Dialog`.
