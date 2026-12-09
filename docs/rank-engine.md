# Mesin Rank Kekuatan

Dokumen ini menjelaskan cara kerja rank di branch `feat/b-rank-engine`: sumber event, urutan pemrosesan, aturan tier, konfirmasi lonjakan, dan batas yang diketahui.

## Sumber dan kepemilikan data

- Rank hanya memakai `workout.saved` dan `workout.deleted` dari `public.activity_events` milik Dev A.
- Tabel rank: `rank_thresholds`, `lift_records`, `rank_sources`, `rank_event_log`, dan `rank_summary`.
- Klien tidak pernah menulis tabel rank. Semua penulisan lewat fungsi `SECURITY DEFINER`; tiap pengguna hanya bisa membaca barisnya sendiri lewat RLS.
- `save_workout_session` tidak memanggil processor rank. Event ditulis dulu, lalu rank diproses terpisah oleh `get_my_rank()` atau pekerja layanan. Bug rank tidak menggagalkan penyimpanan latihan.

## Urutan event dan replay

Satu `source_id` mewakili satu sesi. Event efektif dipilih dengan urutan:

1. `recorded_at` terbaru.
2. Saat `recorded_at` seri, `workout.deleted` menang.
3. Lalu `created_at` terbaru.
4. Lalu `id` event terbesar.

`rank_sources` menyimpan tombstone per `(user_id, source_id)`. Karena itu, replay event `workout.saved` lama setelah `workout.deleted` hanya ditandai selesai dan tidak menghidupkan record. Simpan baru dengan `recorded_at` yang lebih baru tetap menghidupkan sesi kembali.

`recorded_at` berasal dari klien. Jika jam perangkat berbeda, hapus yang sah bisa membawa stempel waktu lebih lama dari simpan sebelumnya dan kalah dalam urutan. Kontrak belum bisa membedakannya dari replay offline. Usulan untuk branch kontrak terpisah: revisi per sesi yang diberikan server, dengan revisi dasar dari klien untuk menolak edit usang.

`rank_event_log` adalah penanda konsumsi khusus rank. `activity_events.processed_at` global tidak dipakai sebagai penanda. Event `processed` tidak diambil lagi; event `failed` disimpan beserta error dan dicoba ulang pada panggilan berikutnya. Processor menangkap error per event, jadi satu payload rusak tidak menghentikan batch.

## Perhitungan

- Epley: 1 repetisi memakai beban, 2-10 repetisi memakai `w * (1 + r / 30)`, 11 repetisi atau lebih diabaikan.
- `ratio = round(e1RM / bodyweight_kg, 3)`.
- Bodyweight diambil dari event. Bila `bodyweight_kg` null, event tetap selesai diproses tetapi tidak menulis record.
- Tier tertinggi yang ambangnya sudah tercapai menang. Di bawah Bronze menjadi Iron; tanpa data menjadi Unranked.
- Ambang hanya berasal dari PRD, 36 baris untuk pria dan wanita.
- Rank aktif memakai rasio terbaik dalam jendela 180 hari berdasarkan `local_date` latihan, bukan waktu edit. Hari ini mengikuti zona waktu profil (UTC bila tidak valid). Kontrak tidak membawa jam latihan terpisah; sesi di hari yang sama diurutkan berdasarkan waktu simpan pertama di server. Rekor sepanjang waktu memakai e1RM terbaik dan ditampilkan terpisah.
- Selisih kg ke tier berikutnya dihitung dari `target_ratio * bodyweight - e1RM` record aktif.

## Lonjakan di atas 20%

Record dipindai kronologis per lift. Record pertama selalu diterima. Record berikutnya diterima bila e1RM-nya tidak lebih dari 20% di atas rekor terbaik yang sudah diterima. Lonjakan di atas 20% disimpan sebagai `pending_record_id` dan tidak masuk rank aktif maupun rekor sepanjang waktu sampai pemilik memanggil `confirm_rank_record`.

Hanya pemilik record yang bisa mengonfirmasi. Akun lain mendapat error `record_not_found`. Setelah konfirmasi, rank dihitung ulang dan record berikutnya yang tertahan bisa ikut dievaluasi.

Edit yang tidak mengubah beban, repetisi, berat badan, atau tanggal latihan mempertahankan konfirmasi. Perubahan data tersebut mendapat ID baru agar konfirmasi lama tidak bisa menyetujui data yang berbeda.

## Kebijakan gender

- `male` dan `female` memakai ambang PRD masing-masing.
- `other` mengembalikan `policy = unsupported_gender`.
- `null` mengembalikan `policy = missing_gender`.

Pada kedua kasus terakhir, tier tetap Unranked. Rasio dan e1RM tetap ditampilkan, tetapi tidak ada fallback diam-diam ke ambang pria atau wanita dan `next_tier` kosong.

## Backfill dan operasi lokal

Branch ini tidak menyentuh database produksi. Untuk memproses ulang di database lokal:

```sql
select public.process_rank_events(500);
```

Fungsi itu hanya untuk `service_role`/pekerja terjadwal. Pengguna biasa memakai `get_my_rank()` yang memproses event miliknya sendiri lalu mengembalikan snapshot JSON. Pekerjaan terjadwal di produksi nanti bisa memanggil `process_rank_events` lewat service role tanpa memberi akses ke klien.

## Batas yang diketahui

- Hanya tiga lift: squat, bench press, deadlift.
- Hanya repetisi 1-10 yang dihitung; set dengan repetisi lebih tinggi diabaikan. Set identik dalam satu sesi digabung. Set di bawah ambang lonjakan tetap bisa dihitung meskipun set yang lebih berat ditahan.
- Rasio memakai berat badan yang tercatat pada event, bukan berat badan saat layar rank dibuka.
- Ambang `other` menunggu keputusan produk; belum ada angka resmi.
- `rank_summary` menyimpan satu kandidat pending per lift. Kandidat lain dievaluasi setelah kandidat pertama dikonfirmasi.
- Kartu profil publik dan leaderboard belum memakai data rank ini; pekerjaan itu ada di branch profil.

## Ringkasan PR lokal — target `develop`

### What changed

Mesin rank privat di Postgres memproses revisi dan penghapusan sesi dari event Dev A. `/rank` menampilkan rank aktif, rekor sepanjang waktu, selisih ke tier berikutnya, dan konfirmasi lonjakan dalam bahasa Indonesia dan Inggris.

### Phase / PRD area

Dev B — latihan dan rank kekuatan. Ambang pria/wanita masih usulan PRD; gender kosong atau `other` tetap Unranked.

### Checklist

- [x] `npm run lint`, `npm run typecheck`, `npm test` (73 tes), dan `npm run build:web`.
- [x] Migrasi baru diuji dengan `npm run db:reset` dan `npm run db:test` (202 tes).
- [x] Teks UI tersedia di `id.json` dan `en.json`.
- [x] Smoke web di 375 px dan desktop, termasuk fokus keyboard, loading, pesan error, dan coba ulang.
- [x] Tidak menambahkan `.env.local` atau kredensial ke branch.

### Screenshots / notes

Bukti smoke disimpan di direktori temporer lokal, bukan di Git. Batas urutan event dan usulan revisi server dijelaskan di atas.
