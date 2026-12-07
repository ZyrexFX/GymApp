# Dev B: pengecekan lokal

Gunakan worktree `D:/Project/GymApp/worktrees/feat-b-rank-engine` dengan branch `feat/b-achievements`. Ikuti setup [README](../README.md), gunakan API `http://127.0.0.1:54321` dan anon key lokal. Jalankan `npm run web` untuk Expo atau `npm run build:web` untuk ekspor `dist/`. Set konfigurasi Supabase sebelum membangun, bukan setelahnya.

- `dev-a@gymapp.local` (ID), `dev-b@gymapp.local` (EN), password `GymApp123!`. Hanya untuk seed lokal.
- **Game:** lihat quest harian dan streak, buka node berurutan, dan uji reset 500 Protein. Discipline node 3 mengganti quest ringan yang belum selesai; satu keberhasilan berbagi batas dengan Reroll Store.
- **Profil:** ganti avatar, pasang dekorasi yang dimiliki atau title yang diperoleh, dan pajang sampai enam achievement. Rank, streak dan level berasal dari data akun.
- Seed bersih tidak langsung memberi sembilan skill point atau saldo reset. Untuk menguji satu jalur penuh segera, jalankan fixture berikut **hanya** pada DB Docker lokal disposable setelah `npm run db:reset`, lalu muat ulang Game. Reset DB lagi setelah uji untuk mengembalikan seed.

```powershell
@'
insert into public.exp_level_state(user_id,highest_level)
select id,30 from public.profiles where username in ('dev_a','dev_b')
on conflict (user_id) do update set highest_level=greatest(exp_level_state.highest_level,excluded.highest_level);
'@ | docker --context default exec -i supabase_db_gymapp psql -U postgres -d postgres -v ON_ERROR_STOP=1
```

`npm run db:test` mencakup batas Reroll, reset/replay, privasi profil dan avatar dengan fixture blokir, serta Triple Gold dan award idempoten. `supabase/tests/b_*_concurrency.ps1` memodifikasi data seed: gunakan DB disposable saja, lalu reset lagi.

Quest target protein dan reaksi belum diaktifkan. Integrasi pertemanan/blokir tetap memakai kontrak Dev A. EXP Boost dan Streak Shield tidak dijual sampai aturan atribusi offline/edit dan konsumsi karena gap yang berubah sudah ditetapkan.

Blokir menolak pembuatan URL avatar bertanda tangan baru. URL yang sudah diterbitkan tetap berlaku sampai kedaluwarsa (maksimal satu jam); pencabutan langsung memerlukan kontrak akses media berbeda. Badge profil membaca proyeksi rank terakhir dan bisa tertinggal sampai rank diproses ulang, termasuk ketika rekor aktif melewati jendela 180 hari.
