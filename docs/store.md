# Store

Penawaran disimpan per akun dan tanggal lokal. Pembelian memakai harga penawaran dan saldo `protein_ledger`, di bawah advisory lock `gymapp.exp:<user_id>`. `get_my_store()` juga menjalankan rebuild agar reward yang sudah layak masuk saldo. Replay tidak menagih ulang.

Katalog awal berisi 15 dekorasi dan tiga varian Quest Reroll (40/100/150 Protein untuk 1/3/5 charge). Penawaran tidak memuat dekorasi yang sudah dimiliki. Dekorasi tersimpan di koleksi; editor profil di luar lingkup Store.

Reroll hanya mengganti quest ringan hari ini yang belum selesai. Rebuild mengecek kelayakan quest sebelum mengganti dan memproses alternatif sesudah mengganti. Satu baris per akun/tanggal mencatat konsumsi, sehingga retry atau item kedua tidak memakai charge tambahan. Charge yang tersisa tidak kedaluwarsa saat penawaran harian berganti.

Jika transaksi menunggu lock hingga tanggal lokal berubah, Store menolak snapshot dari tanggal rebuild yang lama. Klien mencoba lagi sekali di transaksi baru. Store aktif juga memuat ulang saat tenggat penawaran atau pergantian hari, dan saat aplikasi kembali ke foreground.

Tidak dijual: **EXP Boost**, sampai waktu atribusi log offline dan kebijakan edit/hapus untuk bonus per transaksi diputuskan; **Streak Shield**, sampai waktu konsumsi permanen dan dampak log susulan yang mengubah jeda diputuskan. Tidak ada bonus atau diskon Skill Tree.

Setelah `npm run db:reset -- --local`, jalankan `npm run db:test` dan `powershell -ExecutionPolicy Bypass -File supabase/tests/b_store_concurrency.ps1`. Skrip konkurensi hanya untuk DB disposable dan memakai akun seed; reset lagi bila perlu mengembalikan akun seed ke kondisi awal.
