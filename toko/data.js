'use strict';
/* Semua isi toko contoh. Nama, alamat, tarif, dan pesanan di sini karangan. */
const WARNA = { hijau: ['Hijau blirik', '#1E5A41'], biru: ['Biru blirik', '#173A82'], merah: ['Merah blirik', '#93201B'], putih: ['Putih lis biru', '#F1F0EA'] };
const KATEGORI = ['Minum', 'Makan', 'Masak', 'Simpan dan bawa'];
const STATUS = { bayar: 'Menunggu pembayaran', baru: 'Perlu diproses', kemas: 'Sedang dikemas', kirim: 'Dalam pengiriman', selesai: 'Selesai', batal: 'Dibatalkan' };
/* Tarif per kg dari Tegal: [kota, reguler, hari, kilat, bisa bayar di tempat] */
const KOTA = [['Tegal', 8000, '1-2', 14000, 1], ['Pekalongan', 9000, '1-2', 16000, 1], ['Semarang', 10000, '1-2', 18000, 1], ['Yogyakarta', 11000, '2-3', 20000, 1], ['Solo', 11000, '2-3', 20000, 1], ['Cirebon', 10000, '1-2', 18000, 1], ['Bandung', 12000, '2-3', 22000, 1], ['Jakarta', 12000, '2-3', 21000, 1], ['Tangerang', 13000, '2-3', 23000, 1], ['Surabaya', 14000, '2-3', 25000, 1], ['Malang', 15000, '2-4', 27000, 1], ['Denpasar', 22000, '3-5', 39000, 0], ['Medan', 34000, '4-6', 58000, 0], ['Palembang', 25000, '3-5', 44000, 0], ['Balikpapan', 38000, '4-7', 64000, 0], ['Makassar', 36000, '4-6', 62000, 0], ['Jayapura', 82000, '7-12', 134000, 0]];
const BAYAR = { transfer: ['Transfer bank', 'Nomor rekening virtual muncul setelah pesanan dibuat'], qris: ['QRIS', 'Pindai dari aplikasi bank atau dompet digital'], cod: ['Bayar di tempat', 'Tunai ke kurir saat paket sampai'] };
const beku = o => { Object.values(o).forEach(v => v && typeof v === 'object' && beku(v)); return Object.freeze(o); };
const SEED = beku({
  toko: { nama: 'Blirik', kota: 'Tegal', telepon: '0283 555 014', kalimat: 'Perabot enamel untuk dapur dan meja makan', warna: '#173A82', pengumuman: '' },
  barang: [
    { id: 'cangkir', nama: 'Cangkir enamel', kat: 'Minum', harga: 32000, berat: 140, ukuran: 'Diameter 8 cm, tinggi 8 cm', isi: '350 ml', stok: { hijau: 64, biru: 48, putih: 37, merah: 12 }, foto2: 'biru', terjual: 412, ket: 'Cangkir yang biasa ada di warung kopi. Bibirnya digulung sehingga tidak tajam, dan pegangannya cukup untuk dua jari.' },
    { id: 'teko', nama: 'Teko kopi tinggi', kat: 'Minum', harga: 145000, berat: 720, ukuran: 'Tinggi 18 cm, alas 13 cm', isi: '1,2 liter', stok: { hijau: 14, putih: 9, biru: 3 }, foto2: 'putih', terjual: 96, ket: 'Badannya melebar ke bawah supaya ampas kopi mengendap. Pegangan ikut panas bila teko lama di atas api, jadi siapkan lap.' },
    { id: 'cerek', nama: 'Cerek air', kat: 'Minum', harga: 178000, berat: 980, ukuran: 'Diameter 19 cm, tinggi 21 cm', isi: '2 liter', stok: { biru: 11, merah: 7, putih: 0 }, foto2: 'merah', terjual: 71, ket: 'Untuk merebus air di kompor gas atau induksi. Gagang kayunya tidak ikut panas.' },
    { id: 'piring', nama: 'Piring makan 24 cm', kat: 'Makan', harga: 38000, berat: 260, ukuran: 'Diameter 24 cm, tinggi 2,4 cm', isi: '', stok: { biru: 80, hijau: 72, putih: 95 }, foto2: 'hijau', terjual: 538, ket: 'Piring nasi ukuran biasa. Ringan, bisa ditumpuk rapat, dan tidak pecah kalau jatuh. Lapisannya bisa gompal bila terbentur keras.' },
    { id: 'mangkuk', nama: 'Mangkuk kuah', kat: 'Makan', harga: 35000, berat: 210, ukuran: 'Diameter 16 cm, tinggi 6 cm', isi: '600 ml', stok: { biru: 41, hijau: 33, putih: 28 }, foto2: 'biru', terjual: 267, ket: 'Cukup untuk seporsi soto atau bakso. Ada kaki kecil di bawah supaya tidak goyang di meja.' },
    { id: 'nampan', nama: 'Nampan bundar 36 cm', kat: 'Makan', harga: 89000, berat: 640, ukuran: 'Diameter 36 cm, tinggi 2 cm', isi: '', stok: { hijau: 18, putih: 15 }, foto2: 'hijau', terjual: 84, ket: 'Muat satu teko dan empat cangkir. Dipakai juga untuk tumpeng kecil dan jajan pasar.' },
    { id: 'panci', nama: 'Panci sup dengan tutup', kat: 'Masak', harga: 195000, berat: 1250, ukuran: 'Diameter 18 cm, tinggi 10 cm', isi: '2,4 liter', stok: { putih: 10, biru: 8, merah: 5 }, foto2: 'putih', terjual: 63, ket: 'Untuk sayur berkuah dan merebus mi. Tutupnya pas dengan bibir panci. Bisa langsung dibawa ke meja.' },
    { id: 'wajan', nama: 'Wajan datar bertangkai', kat: 'Masak', harga: 128000, berat: 870, ukuran: 'Diameter 23 cm, gagang 16 cm', isi: '', stok: { hijau: 13, biru: 4 }, foto2: 'biru', terjual: 58, ket: 'Untuk telur, tempe, dan menumis porsi kecil. Panaskan dengan api kecil sampai sedang.' },
    { id: 'baskom', nama: 'Baskom 34 cm', kat: 'Masak', harga: 76000, berat: 590, ukuran: 'Diameter 34 cm, tinggi 9 cm', isi: '4,5 liter', stok: { merah: 21, hijau: 17, putih: 24 }, foto2: 'putih', terjual: 143, ket: 'Mencuci beras, mengulen adonan, atau menampung sayur. Tidak menyerap bau bumbu.' },
    { id: 'rantang', nama: 'Rantang empat susun', kat: 'Simpan dan bawa', harga: 215000, berat: 1400, ukuran: 'Diameter 14 cm, tinggi 32 cm', isi: '4 x 700 ml', stok: { hijau: 9, biru: 12, merah: 6, putih: 2 }, foto2: 'hijau', terjual: 189, ket: 'Nasi, sayur, lauk, dan sambal dibawa terpisah. Rangkanya mengunci keempat susun dan tutupnya sekaligus.' },
    { id: 'toples', nama: 'Kaleng simpan', kat: 'Simpan dan bawa', harga: 98000, berat: 560, ukuran: 'Diameter 12 cm, tinggi 16 cm', isi: '1,4 liter', stok: { merah: 19, putih: 22, hijau: 8 }, foto2: 'putih', terjual: 112, ket: 'Untuk kopi, gula, atau kerupuk kecil. Tutupnya lepas dan tidak kedap udara, jadi simpan di tempat kering.' },
    { id: 'paket', nama: 'Paket teh sore', kat: 'Minum', harga: 279000, normal: 298000, berat: 1640, ukuran: 'Nampan 36 cm, teko 18 cm, 2 cangkir', isi: '', stok: { hijau: 6, biru: 5 }, foto2: 'biru', terjual: 47, ket: 'Satu teko, dua cangkir, dan satu nampan dalam warna yang sama. Dikirim dalam satu dus.' }
  ].map(b => ({ ...b, tampil: true })),
  voucher: [
    { kode: 'PERTAMA10', jenis: 'persen', nilai: 10, min: 100000, aktif: true, pakai: 38 },
    { kode: 'ONGKIR15', jenis: 'ongkir', nilai: 15000, min: 150000, aktif: true, pakai: 21 },
    { kode: 'LEBARAN', jenis: 'potongan', nilai: 25000, min: 300000, aktif: false, pakai: 112 }
  ],
  /* umur dalam jam sebelum halaman dibuka */
  pesanan: [
    { no: 'BL-2417', umur: 2, nama: 'Wulan Contoh', telp: '0812 0000 0117', kota: 'Bandung', alamat: 'Jl. Contoh Melati No. 12', isi: [['rantang', 'hijau', 1], ['cangkir', 'hijau', 2]], kirim: 'reguler', bayar: 'qris', status: 'baru' },
    { no: 'BL-2416', umur: 5, nama: 'Bagas Contoh', telp: '0812 0000 0116', kota: 'Jakarta', alamat: 'Jl. Contoh Raya No. 88', isi: [['piring', 'biru', 6], ['mangkuk', 'biru', 6]], kirim: 'reguler', bayar: 'transfer', status: 'baru' },
    { no: 'BL-2415', umur: 9, nama: 'Ratna Contoh', telp: '0812 0000 0115', kota: 'Medan', alamat: 'Jl. Contoh Pemuda No. 3', isi: [['cerek', 'merah', 1]], kirim: 'reguler', bayar: 'transfer', status: 'bayar' },
    { no: 'BL-2414', umur: 27, nama: 'Yusuf Contoh', telp: '0812 0000 0114', kota: 'Semarang', alamat: 'Jl. Contoh Kenanga No. 7', isi: [['paket', 'biru', 1]], kirim: 'kilat', bayar: 'qris', status: 'kemas' },
    { no: 'BL-2413', umur: 31, nama: 'Sinta Contoh', telp: '0812 0000 0113', kota: 'Surabaya', alamat: 'Jl. Contoh Anggrek No. 21', isi: [['panci', 'putih', 1], ['baskom', 'putih', 1]], kirim: 'reguler', bayar: 'cod', status: 'kirim', resi: 'CTH0031882' },
    { no: 'BL-2412', umur: 52, nama: 'Doni Contoh', telp: '0812 0000 0112', kota: 'Yogyakarta', alamat: 'Jl. Contoh Kaliurang No. 40', isi: [['cangkir', 'putih', 12], ['nampan', 'putih', 2]], kirim: 'reguler', bayar: 'transfer', status: 'kirim', resi: 'CTH0031764' },
    { no: 'BL-2411', umur: 78, nama: 'Maria Contoh', telp: '0812 0000 0111', kota: 'Denpasar', alamat: 'Jl. Contoh Sunset No. 5', isi: [['teko', 'putih', 1], ['toples', 'putih', 2]], kirim: 'kilat', bayar: 'qris', status: 'selesai', resi: 'CTH0031590' },
    { no: 'BL-2410', umur: 99, nama: 'Hendra Contoh', telp: '0812 0000 0110', kota: 'Malang', alamat: 'Jl. Contoh Ijen No. 16', isi: [['piring', 'putih', 10]], kirim: 'reguler', bayar: 'transfer', status: 'selesai', resi: 'CTH0031447' },
    { no: 'BL-2409', umur: 123, nama: 'Laras Contoh', telp: '0812 0000 0109', kota: 'Solo', alamat: 'Jl. Contoh Slamet No. 9', isi: [['wajan', 'hijau', 1], ['mangkuk', 'hijau', 4]], kirim: 'reguler', bayar: 'cod', status: 'selesai', resi: 'CTH0031302' },
    { no: 'BL-2408', umur: 147, nama: 'Fajar Contoh', telp: '0812 0000 0108', kota: 'Cirebon', alamat: 'Jl. Contoh Kartini No. 2', isi: [['rantang', 'merah', 2]], kirim: 'reguler', bayar: 'transfer', status: 'selesai', resi: 'CTH0031198' }
  ]
});
/* Titik barang di foto dapur, dalam persen: [barang, warna, kiri, atas] */
const TITIK = [['toples', 'merah', 7.3, 29.2], ['piring', 'putih', 32.8, 24.8], ['teko', 'putih', 53.1, 29.2], ['mangkuk', 'biru', 66.2, 27.1], ['rantang', 'hijau', 77.1, 23.9], ['cangkir', 'biru', 27.1, 52], ['cerek', 'biru', 12.3, 90.8], ['panci', 'putih', 39.1, 91.1], ['paket', 'hijau', 65, 90], ['baskom', 'merah', 89.6, 90.3]];
const BANTUAN = [
  ['Apakah bisa dipakai di kompor induksi?', 'Bisa. Badannya baja, jadi panci, wajan, teko, dan cerek jalan di kompor gas maupun induksi. Jangan masukkan ke microwave.'],
  ['Bagaimana mencucinya?', 'Pakai spons lembut dan sabun cuci piring. Kerak direndam air hangat dan soda kue semalam. Hindari sabut kawat karena lapisannya tergores.'],
  ['Lapisannya gompal, masih aman?', 'Kalau gompal di luar atau di bibir, masih bisa dipakai asal dikeringkan supaya tidak berkarat. Kalau gompal di bagian yang kena makanan, sebaiknya berhenti dipakai.'],
  ['Barang datang rusak, bagaimana?', 'Kirim foto barang dan dusnya paling lambat dua hari setelah sampai. Kami kirim pengganti tanpa ongkir. Titik hitam kecil dan pola blirik yang berbeda bukan cacat.'],
  ['Bisa beli banyak untuk warung atau acara?', 'Bisa mulai 24 buah per barang. Tulis kebutuhannya lewat WhatsApp, harganya kami hitung ulang.']
];
