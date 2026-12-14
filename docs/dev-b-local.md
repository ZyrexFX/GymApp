# Dev B: pengecekan lokal

Gunakan worktree `D:/Project/GymApp/worktrees/feat-b-rank-engine` dengan branch `feat/b-v1-completion`. Ikuti setup [README](../README.md). Preview penyelesaian memakai stack seed terpisah di `http://127.0.0.1:55321`; stack lama di `54321` tidak di-reset. Set URL dan anon key lokal sebelum membangun.

- `dev-a@gymapp.local` (ID), `dev-b@gymapp.local` (EN), password `GymApp123!`. Hanya untuk seed lokal.
- **Game:** lihat quest harian dan streak, buka node berurutan, dan uji reset 500 Protein. Discipline node 3 mengganti quest ringan yang belum selesai; satu keberhasilan berbagi batas dengan Reroll Store.
- **Store:** beli EXP Boost saat muncul di rotasi, lalu aktifkan dari Koleksi. Satu boost per akun selama 24 jam. Atribusi sumber memakai waktu rekam valid pertama pada tanggal aktivitas yang sama; revisi terbaru juga harus lolos batas waktu sinkron. Quest memakai `completed_at` dari server. Streak memakai waktu atribusi aktivitas yang memenuhi syarat hari aktif, termasuk log yang mencapai total 20 menit cardio. Bonus rekor Strength tetap 20 EXP. Saldo memakai ledger yang sama dengan pembelian dekorasi.
- **Profil:** ganti avatar, pasang dekorasi yang dimiliki atau title yang diperoleh, dan pajang sampai enam achievement. Rank, streak dan level berasal dari data akun.
- Seed bersih tidak langsung memberi sembilan skill point atau saldo reset. Untuk menguji satu jalur penuh, jalankan fixture berikut **hanya** pada stack disposable. Jangan reset stack `gymapp` yang dipakai preview lama.

```powershell
@'
insert into public.exp_level_state(user_id,highest_level)
select id,30 from public.profiles where username in ('dev_a','dev_b')
on conflict (user_id) do update set highest_level=greatest(exp_level_state.highest_level,excluded.highest_level);
'@ | docker --context default exec -i supabase_db_gymapp_v1_disposable psql -U postgres -d postgres -v ON_ERROR_STOP=1
```

pgTAP mencakup batas Reroll, reset/replay, privasi profil dan avatar dengan fixture blokir, serta Triple Gold dan award idempoten. Skrip `supabase/tests/b_*_concurrency.ps1` memodifikasi seed. Gunakan salinan dengan nama kontainer yang menunjuk ke stack disposable. Skrip power-up sudah menunjuk ke stack disposable.

Streak Shield tidak dijual. Fixture mencakup tampilan sementara dan finalisasi satu gap. Ingest log saat ini tidak memakai lock reward; `activity_events.created_at` juga default ke waktu mulai transaksi, bukan saat commit. Rebuild tidak bisa tahu apakah log yang masih in-flight akan memenuhi tenggat. Sebelum penjualan, Dev A harus menyepakati receipt timestamp yang diambil setelah lock akun, dan mengurutkan commit ingest terhadap finalisasi gap. Batas sinkron adalah akhir hari rekam terakhir yang layak, lalu 72 jam. Shield harus terpasang sebelum hari pertama di luar toleransi dasar. Gap final disimpan sebagai rentang tanggal; tidak ada refund atau shield kedua pada gap yang tumpang tindih.

Quest target protein dan reaksi belum diaktifkan. Integrasi pertemanan/blokir dan revisi sumber otoritatif masih bergantung pada Dev A. Timestamp tidak bisa mendeteksi save usang yang menang di kedua urutan. Beranda tidak diubah karena berada di jalur Training/fondasi bersama; buka `/game`, `/store`, `/rank`, atau `/profile` langsung.

Blokir menolak pembuatan URL avatar baru. URL yang baru diterbitkan aplikasi berlaku lima menit; URL lama bisa tetap berlaku sampai waktu kedaluwarsa aslinya. Pencabutan langsung memerlukan kontrak media berbeda. Badge profil membaca ulang kandidat yang sudah diproses dalam jendela 180 hari tanpa menulis data akun lain. Event yang belum diproses masih dapat membuat badge tertinggal.
