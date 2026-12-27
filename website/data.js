'use strict';
/* Data awal demo. Dibekukan; yang diubah pengunjung hanya salinannya di memori. */
const COLORS = [
  ['telur-asin', 'Telur Asin', '#93C7C0'], ['kunyit', 'Kunyit', '#E8A71C'], ['bata', 'Bata', '#B4492F'], ['jambu', 'Jambu Air', '#E79A94'],
  ['rosela', 'Rosela', '#86233D'], ['talas', 'Talas', '#78679A'], ['nila', 'Nila', '#27396D'], ['laut', 'Laut Flores', '#1E708C'],
  ['pandan', 'Pandan', '#1E5C43'], ['pisang', 'Daun Pisang', '#7FA04A'], ['aren', 'Gula Aren', '#7C4C2B'], ['beras', 'Beras', '#F1ECDF'],
  ['kabut', 'Kabut', '#CDD3D5'], ['arang', 'Arang', '#34383C']
].map(([id, name, hex], i) => ({ id, name, hex, code: 'W' + String(101 + i * 7) }));

const freeze = o => { Object.values(o).forEach(v => typeof v === 'object' && v && freeze(v)); return Object.freeze(o); };
const SEED = freeze({
  brand: { name: 'Selasar', kind: 'Cat', city: 'Sidoarjo', since: '1998', headline: 'Coba dulu warnanya, baru cat rumahnya.', notice: '' },
  products: [
    { id: 'serambi', name: 'Serambi', cat: 'Dinding dalam', kind: 'can', color: 'jambu', short: 'Cat tembok interior yang tidak berbau menyengat.', about: 'Untuk ruang tamu, kamar, dan lorong. Permukaannya halus dan tidak memantulkan cahaya, jadi bekas tambalan tidak mudah terlihat.', cover: 11, coats: 2, dry: '1 jam', next: '3 jam', finish: 'Matt', thin: 'Air bersih, 5 sampai 10%', sizes: [[1, 62000], [5, 268000], [20, 965000]], places: ['Ruang tamu', 'Kamar tidur', 'Lorong', 'Plafon'] },
    { id: 'dapur', name: 'Dapur', cat: 'Dinding dalam', kind: 'can', color: 'kunyit', short: 'Bisa dilap saat terkena minyak atau coretan.', about: 'Lapisan akhirnya rapat dan sedikit mengilap, sehingga noda minyak dan coretan krayon bisa dibersihkan dengan kain lembap.', cover: 10, coats: 2, dry: '1 jam', next: '4 jam', finish: 'Semi gloss', thin: 'Air bersih, maksimal 5%', sizes: [[1, 84000], [5, 372000]], places: ['Dapur', 'Ruang makan', 'Kamar anak'] },
    { id: 'kemarau', name: 'Kemarau', cat: 'Dinding luar', kind: 'pail', color: 'laut', short: 'Cat eksterior untuk dinding yang kena panas dan hujan.', about: 'Lentur mengikuti muai susut tembok, jadi retak rambut tidak mudah muncul. Ditambah anti jamur untuk sisi yang jarang kena matahari.', cover: 9, coats: 2, dry: '2 jam', next: '4 jam', finish: 'Satin', thin: 'Air bersih, 5 sampai 10%', sizes: [[5, 395000], [20, 1420000]], places: ['Fasad', 'Pagar tembok', 'Balkon'] },
    { id: 'kusen', name: 'Kusen', cat: 'Kayu dan besi', kind: 'can', color: 'pandan', short: 'Cat mengilap untuk kusen, pintu, dan pagar besi.', about: 'Satu kaleng untuk kayu dan besi. Mengalir rata sehingga bekas kuas hampir tidak terlihat.', cover: 12, coats: 2, dry: '4 jam', next: '12 jam', finish: 'Gloss', thin: 'Thinner, maksimal 10%', sizes: [[1, 96000], [5, 445000]], places: ['Kusen', 'Pintu', 'Pagar besi', 'Teralis'] },
    { id: 'rapat', name: 'Rapat', cat: 'Anti bocor', kind: 'pail', color: 'bata', short: 'Pelapis anti bocor untuk dak beton dan talang.', about: 'Membentuk lapisan karet tanpa sambungan. Tahan genangan ringan dan tetap lentur saat siang panas.', cover: 2.5, coats: 3, dry: '3 jam', next: '6 jam', finish: 'Matt', thin: 'Lapis pertama saja, air 20%', sizes: [[5, 310000], [20, 1120000]], places: ['Dak beton', 'Atap', 'Talang', 'Dinding luar'] },
    { id: 'pijak', name: 'Pijak', cat: 'Lantai', kind: 'pail', color: 'kabut', short: 'Cat lantai dua komponen untuk garasi dan gudang.', about: 'Mengeras kuat dan tahan ban kendaraan. Bisa ditambah butiran anti selip untuk jalur yang sering basah.', cover: 6, coats: 2, dry: '6 jam', next: '16 jam', finish: 'Gloss', thin: 'Thinner khusus, maksimal 5%', sizes: [[5, 690000], [20, 2540000]], places: ['Garasi', 'Gudang', 'Bengkel'] },
    { id: 'dasar', name: 'Dasar', cat: 'Dinding dalam', kind: 'can', color: 'beras', short: 'Cat dasar supaya warna rata dan daya sebar lebih baik.', about: 'Menahan sifat basa tembok baru yang bisa membuat cat belang. Pakai satu lapis sebelum cat warna.', cover: 10, coats: 1, dry: '1 jam', next: '3 jam', finish: 'Matt', thin: 'Air bersih, 10%', sizes: [[5, 215000], [20, 780000]], places: ['Tembok baru', 'Bekas tambalan', 'Tembok lembap'], plain: true },
    { id: 'semprot', name: 'Semprot', cat: 'Kayu dan besi', kind: 'spray', color: 'rosela', short: 'Cat semprot untuk benda kecil, cepat kering.', about: 'Untuk pot, rak, dan rangka sepeda. Nozelnya bisa diputar untuk semprotan lebar atau sempit.', cover: 5, coats: 2, dry: '15 menit', next: '30 menit', finish: 'Gloss', thin: 'Tidak perlu', sizes: [[0.4, 38000]], places: ['Rak', 'Pot', 'Sepeda', 'Perabot kecil'] }
  ].map(p => ({ ...p, show: true }))
});

/* Bagian rumah di gambar potongan: kunci, nama, produk, saran. */
const PARTS = [
  ['dak', 'Dak atap', 'rapat', 'Bersihkan lumut dan tambal retak lebih dulu, lalu lapis tiga kali.'],
  ['fasad', 'Dinding luar', 'kemarau', 'Pilih hari yang kering. Tembok basah membuat cat menggelembung.'],
  ['kamar', 'Dinding kamar', 'serambi', 'Buka jendela selama mengecat dan tidur di kamar lain satu malam.'],
  ['dapur', 'Dinding dapur', 'dapur', 'Cuci bekas minyak dengan sabun sebelum mulai mengecat.'],
  ['kusen', 'Kusen dan pintu', 'kusen', 'Amplas halus dulu supaya cat baru menempel.'],
  ['garasi', 'Lantai garasi', 'pijak', 'Lantai beton baru perlu didiamkan 28 hari sebelum dilapis.']
];

const COMBOS = [
  { id: 'c1', scene: 'tamu', name: 'Sore di ruang tamu', set: { wall: 'bata', side: 'jambu', trim: 'beras' } },
  { id: 'c2', scene: 'kamar', name: 'Kamar yang tenang', set: { wall: 'nila', side: 'kabut', trim: 'beras' } },
  { id: 'c3', scene: 'teras', name: 'Teras tropis', set: { wall: 'telur-asin', side: 'beras', trim: 'pandan' } }
];

const BRANCHES = [
  ['Sidoarjo', 'Pabrik dan kantor pusat', 'Jl. Contoh Industri No. 8', '031 555 0101'], ['Surabaya', 'Toko', 'Jl. Contoh Raya No. 21', '031 555 0144'], ['Semarang', 'Gudang dan toko', 'Jl. Contoh Pemuda No. 5', '024 555 0112'],
  ['Tangerang', 'Gudang dan toko', 'Jl. Contoh Serang No. 40', '021 555 0137'], ['Denpasar', 'Toko', 'Jl. Contoh Teuku No. 17', '0361 555 012'], ['Makassar', 'Toko', 'Jl. Contoh Pantai No. 3', '0411 555 019']
];

const ARTICLES = [
  { id: 'tembok-lembap', title: 'Cat mengelupas lagi? Periksa temboknya dulu', date: '12 November 2026', color: 'laut', lead: 'Cat baru di atas tembok lembap hampir pasti mengelupas dalam hitungan bulan.', body: [['Cari sumber airnya', 'Tempelkan plastik bening ukuran 30 x 30 cm di tembok dengan lakban, lalu tunggu satu hari. Embun di sisi dalam plastik berarti air datang dari dalam tembok. Embun di sisi luar berarti udara ruangannya yang lembap.'], ['Perbaiki, lalu keringkan', 'Tambal rembesan dari luar lebih dulu. Setelah itu beri waktu tembok untuk kering, biasanya dua sampai empat minggu untuk tembok bata yang diplester.'], ['Kerok sampai lapisan yang kuat', 'Cat lama yang sudah menggelembung harus dikerok habis. Amplas tepinya, bersihkan debunya, lalu beri satu lapis cat dasar sebelum cat warna.']], product: 'dasar' },
  { id: 'ruang-kecil', title: 'Warna gelap boleh dipakai di ruang kecil', date: '3 November 2026', color: 'nila', lead: 'Ruang kecil tidak harus putih. Yang penting adalah di mana warna gelap itu diletakkan.', body: [['Pilih satu dinding', 'Beri warna gelap pada dinding yang paling jauh dari pintu. Mata menangkapnya sebagai bagian yang lebih dalam, sehingga ruangan terasa lebih panjang.'], ['Samakan lis dan plafon', 'Plafon dan lis berwarna terang yang sama membuat batas atas ruangan tidak terlalu terasa.'], ['Uji di jam yang berbeda', 'Cat selembar karton ukuran A3 dan tempel di dinding. Lihat pagi, siang, dan malam dengan lampu menyala sebelum membeli satu kaleng penuh.']], product: 'serambi' },
  { id: 'hitung-cat', title: 'Kenapa cat selalu kurang satu kaleng', date: '20 Oktober 2026', color: 'kunyit', lead: 'Angka di kemasan adalah daya sebar satu lapis di tembok rata. Rumah sungguhan jarang serata itu.', body: [['Hitung luas bersih', 'Kalikan lebar dan tinggi dinding, lalu kurangi pintu dan jendela. Satu pintu sekitar 1,6 meter persegi, satu jendela sekitar 1,2 meter persegi.'], ['Kalikan jumlah lapis', 'Hampir semua warna perlu dua lapis. Mengganti warna gelap ke terang sering perlu tiga.'], ['Tambah cadangan 10%', 'Tembok bertekstur menyerap lebih banyak. Sisa cat juga berguna untuk menambal goresan.']], product: 'serambi' }
];
