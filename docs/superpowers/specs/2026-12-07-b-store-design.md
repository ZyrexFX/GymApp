# Store Dev B

Store menukar Protein hasil aktivitas dengan item. Server memegang katalog, penawaran, dan inventory. UI ID/EN hanya mengirim ID slot dan menampilkan saldo serta hasil dari server.

## Saldo dan penawaran

- Gunakan `protein_ledger` sebagai satu-satunya sumber saldo. Pembelian mengambil advisory lock `gymapp.exp:<user_id>` yang juga dipakai `rebuild_exp()`. Dompet terpisah ditolak karena bisa menyimpang dari reward. Migrasi Rank, EXP, dan Quest/Streak tetap utuh.
- Simpan satu batch per akun dan tanggal lokal, termasuk jika kosong. Buat maksimal dua slot power-up dan empat slot dekorasi. Undi Common/Rare/Epic dengan bobot 70/25/5; bila tier kosong, bagi ulang bobot di antara tier yang masih punya stok. Pilih tanpa pengulangan SKU dan abaikan dekorasi yang sudah dimiliki pada batch baru. Buka ulang tidak mengundi kembali. Kedaluwarsa dihitung server dari tengah malam berikutnya di zona profil; pembelian juga mengecek tanggal lokal saat ini.
- RPC pembelian mengambil identitas dari `auth.uid()`. Validasi slot akun, tanggal/kedaluwarsa, status belum terjual, harga snapshot server, dan saldo ledger. Tulis satu debit dengan ID slot sebagai `reward_key` dan satu grant dalam transaksi yang sama. Replay tidak menulis apa pun; akun lain tidak bisa membedakan slot asing dari slot yang tidak ada.
- Stok awal disetujui: satu SKU untuk tiap kombinasi lima jenis dekorasi PRD dan tiga rarity, dengan harga 150/400/900. Store tidak menyentuh editor profil.

## Power-up

- **Quest Reroll**: ganti quest ringan hari ini yang belum selesai dengan varian lain yang belum pernah ditawarkan hari itu, timbang badan atau cardio 10 menit. Maksimal satu penggantian per akun per tanggal lokal. Jalankan rebuild sebelum menilai status quest agar reward yang sudah layak tidak terhapus. Satu charge hanya dikurangi jika penggantian berhasil; sisanya tetap tersimpan untuk hari berikutnya. Pemanggilan ulang tidak boleh mengurangi charge lagi. Harga Common/Rare/Epic 40/100/150 untuk 1/3/5 charge. Quest nutrisi belum punya alternatif tepercaya.
- **EXP Boost**: PRD menetapkan durasi 24 jam, satu boost aktif, dan pembulatan per transaksi. Proyeksi sekarang menyimpan agregat per hari, bukan atribusi bonus per sumber. Sebelum dijual, perlu menetapkan waktu penentu kelayakan untuk event offline dan bagaimana edit/hapus memproyeksikan ulang bonus serta reward level. Jangan kalikan agregat harian dengan status boost saat rebuild.
- **Streak Shield**: PRD menetapkan satu shield terpasang dan pemakaian otomatis setelah toleransi tiga hari. Proyeksi sekarang menghitung ulang run dari tanggal aktif dan mengizinkan kedatangan susulan hingga 72 jam. Sebelum dijual, perlu menetapkan kapan konsumsi menjadi permanen bila log susulan atau edit mengubah gap yang ditutup. Jangan mengurangi stok hanya karena Store dibuka.
- Efek yang belum terhubung tidak masuk stok aktif. Dua slot power-up tersedia hanya jika ada cukup SKU yang berfungsi.

## UI dan bukti

- Pakai Barlow dan warna GymApp. Saldo menjadi fokus, power-up dan dekorasi dipisahkan agar efek tidak tertukar dengan koleksi. Tampilkan loading, kosong, error, saldo kurang, dan status terjual dalam ID/EN.
- pgTAP: buka ulang, rollover, expiry, stok habis dan milik sendiri, akun lain, saldo pas/kurang, replay, debit bertahan setelah rebuild. Uji dua transaksi pada slot yang sama dan pada slot berbeda dengan saldo cukup untuk satu saja. Uji charge Reroll dan kasus tanpa penggantian bila aturan disetujui.
- Verifikasi dengan reset DB lokal, pgTAP penuh, uji konkurensi, regenerasi tipe, lint, typecheck, Vitest, build web, smoke desktop/mobile dengan pembelian nyata, dan diff. Commit lokal setelah review; tanpa integrasi remote.
