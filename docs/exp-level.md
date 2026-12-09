# EXP, level, dan Protein

`save_workout_session` dan `delete_workout_session` menulis `activity_events`. Rank mengonsumsi event workout lewat `rank_process_user` dan `rank_event_log`. EXP memakai sumber yang sama, tetapi `get_my_exp()` menghitung ulang `exp_ledger` tanpa membaca tabel privat Dev A atau memakai `processed_at`. RPC mengecek `auth.uid()`; RLS membatasi baca ledger ke pemilik. Belum ada perubahan UI.

EXP disimpan per akun dan tanggal lokal. Batas tahap ini: workout 150, cardio 90, makanan 30. Protein workout (15) dan makanan (10) masing-masing hanya sekali per tanggal; tiap level baru memberi 50 Protein. Level saat ini bisa turun. `highest_level` menyimpan level tertinggi yang layak hadiah, bukan puncak sementara; `skill_points_earned` adalah satu per tiga level pada puncak itu. Recompute tidak menghapus kredit atau menurunkan puncak. Quest, streak, pengeluaran, dan bonus skill di luar tahap ini.

## Urutan dan risiko hadiah permanen

- Satu versi dihitung per akun, keluarga event, dan ID sumber. EXP sementara memakai urutan server sebagai fallback, bukan sebagai bukti urutan revisi. Sumber tidak hidup kembali jika save terakhir masih bertanggal perangkat sama atau lebih lama dari delete. Payload yang kembali ke nilai lama tetap dapat mengubah EXP sementara.
- **Ya, konflik urutan yang terdeteksi memblokir hadiah permanen baru dari sumber itu.** Versi harus sama pada urutan perangkat dan server. Kembali ke payload lama dengan waktu perangkat yang sama setelah edit lain juga ditahan: kontrak belum bisa membedakan revert sah dari replay. Data yang ditahan tetap bisa muncul dalam EXP sementara. Hadiah yang sudah diberikan tidak ditarik; sumber lain tidak ikut diblokir.
- Dua urutan yang sepakat belum membuktikan revisi bisnis yang benar. `created_at` bawaan Postgres merekam awal transaksi, bukan urutan commit. Contoh: save usang tiba belakangan dengan jam perangkat lebih cepat sehingga menang di kedua urutan. Ini memblokir jaminan pemberian hadiah permanen yang benar di produksi, walau implementasi lokal menahan konflik yang bisa dideteksi.
- Usulan kontrak terpisah untuk Dev A: revisi monoton dari server per `(user_id, jenis, source_id)`, dipertahankan saat hapus; setiap mutasi mengirim revisi dasar dan ID idempotensi. Server menolak pengeditan dari revisi usang dan menyertakan revisi efektif di event. Tidak ada perubahan kontrak pada branch ini.

Reward dicatat saat rebuild melihat snapshot yang layak, bukan saat RPC Dev A menyimpan. Save yang sudah ditimpa sebelum pernah diproyeksikan tidak memberi kredit historis. Rebuild yang beririsan dengan commit Dev A dapat melihat data baru pada pemanggilan berikutnya. Batas sinkron tiga hari pada PRD tidak diterapkan di sini karena berada di bagian streak.

## Verifikasi lokal

`npm run db:test` menguji proyeksi, batas, replay, edit/hapus, hadiah, dan izin. Sesudah reset lokal, jalankan `powershell -ExecutionPolicy Bypass -File supabase/tests/b_exp_concurrency.ps1` untuk dua transaksi yang tumpang tindih; skrip memakai akun seed dan database disposable lokal.
