# Daily Quest dan Streak

Desain backend yang disetujui: gunakan proyeksi akun EXP dan ledger Protein, bukan trigger yang bisa menggagalkan simpan Dev A. Tidak ada UI atau perubahan kontrak bersama. Quest protein menunggu sumber status target otomatis yang tepercaya; quest reaksi menunggu integrasi sosial.

`get_my_quest_streak()` dan `get_my_exp()` menjalankan `rebuild_exp(uuid)` yang sama di bawah advisory lock per akun. Proyeksi menerbitkan tiga quest untuk tanggal lokal saat ini. Quest hari sebelumnya hanya bisa diselesaikan bila sudah diterbitkan; membuka aplikasi tidak membuat quest retroaktif. Aktivitas bisa diselesaikan dengan 12 set dalam satu sesi atau total 20 menit cardio. Nutrisi selalu tiga waktu makan. Quest ringan dipilih secara deterministik per akun/tanggal: timbang badan atau total 10 menit cardio.

Hari aktif memakai minimal enam set satu sesi, total 20 menit cardio, atau log makanan lengkap (minimal tiga entri dan dua waktu makan). Tanggal aktivitas boleh sama atau satu hari sebelum tanggal pencatatan perangkat di zona waktu profil. Kedatangan sebelum waktu pencatatan ditolak; batas sinkron 72 jam dari pencatatan bersifat inklusif. Quest memakai jendela yang sama. Jumat masih bisa melanjutkan Senin, tetapi Sabtu tanpa log Jumat sudah kedaluwarsa. Milestone menghitung jumlah tanggal aktif dalam satu rentang, bukan panjang kalender.

Quest selesai dan 40 EXP-nya bukan proyeksi event mentah: keduanya berasal dari penyelesaian yang tercatat. EXP streak bisa turun setelah edit/hapus. Protein dicatat per tanggal/kategori quest atau per angka milestone. Hadiah baru hanya tercatat saat proyeksi melihat keadaan yang memenuhi syarat.

Urutan server dan perangkat dipakai sebagai fallback dan pemeriksaan konflik, bukan bukti urutan revisi. Konflik yang terdeteksi tidak mendanai hadiah permanen baru; sumber lain tetap bisa memenuhi syarat. Replay identik memakai kedatangan pertama untuk jendela sinkron. Save usang yang menang di kedua urutan masih tak terdeteksi; lihat usulan revisi server dan ID idempotensi di [exp-level.md](exp-level.md). Pergantian zona waktu profil dapat mengubah penilaian tanggal aktivitas lama; hadiah yang sudah tercatat tetap utuh.

## Regresi dan verifikasi

Reproduksi awal di `127.0.0.1:54322`: assertion 6 (`12 set menyelesaikan quest aktivitas`) mengharapkan 1 completion, mendapat 2 karena fixture juga memasukkan 20 menit cardio yang menuntaskan quest ringan. Tes kini mengisolasi set dan alternatif cardio di akun berbeda. Secara terpisah, proyeksi lama menambah tanggal aktif tanpa menghapus tanggal yang tidak lagi layak; migrasi baru menghitung ulang dari hasil pemilihan event efektif yang dipakai EXP. Migrasi EXP awal tidak berubah.

Jalankan `npm run db:test`. Sesudah reset disposable lokal, jalankan `powershell -ExecutionPolicy Bypass -File supabase/tests/b_quest_streak_concurrency.ps1` untuk mengamati transaksi kedua menunggu advisory lock dan memeriksa kredit quest serta milestone 7/30/100.
