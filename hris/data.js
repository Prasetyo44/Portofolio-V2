/* Data contoh. Semua nama, gaji, dan catatan di sini karangan.
   SEED dibekukan: aplikasi hanya bekerja pada salinannya di memori halaman. */
'use strict';

const TODAY = '2026-11-18';            // tanggal demo, Rabu
const CLOCK_START = 7 * 60 + 52;       // jam demo saat halaman dibuka: 07.52
const SHIFTS = {
  pagi:   { label: 'Pagi',   start: '07:00', end: '16:00' },
  kantor: { label: 'Kantor', start: '08:00', end: '17:00' }
};
const DIVISIONS = ['Produksi', 'Gudang', 'QC', 'HRD', 'Keuangan', 'IT', 'Penjualan'];
const PERIODS = [
  { id: '2026-11', label: 'November 2026', from: '2026-10-16', to: '2026-11-15', pay: '2026-11-25' },
  { id: '2026-12', label: 'Desember 2026', from: '2026-11-16', to: '2026-12-15', pay: '2026-12-23' }
];

function workdays(from, to) {
  const out = [], d = new Date(from + 'T00:00:00Z'), end = new Date(to + 'T00:00:00Z');
  for (; d <= end; d.setUTCDate(d.getUTCDate() + 1)) {
    if (d.getUTCDay() % 6) out.push(d.toISOString().slice(0, 10));
  }
  return out;
}

function deepFreeze(o) {
  Object.values(o).forEach(v => { if (v && typeof v === 'object') deepFreeze(v); });
  return Object.freeze(o);
}

const SEED = deepFreeze((() => {
  // nama, divisi, jabatan, shift, gaji pokok, tunjangan, PTKP, mulai kerja, cuti terpakai, jam masuk hari ini
  const rows = [
    ['Ratna Kusumawati', 'HRD', 'Manajer HRD', 'kantor', 9200000, 1100000, 'K/2', '2018-03-05', 5, '07:38'],
    ['Agus Hermawan', 'Produksi', 'Kepala Produksi', 'pagi', 8600000, 1200000, 'K/3', '2017-07-10', 4, '06:41'],
    ['Slamet Riyanto', 'Produksi', 'Operator Mixing', 'pagi', 5300000, 350000, 'K/1', '2019-02-18', 6, '06:52'],
    ['Yuni Astuti', 'Produksi', 'Operator Filling', 'pagi', 5300000, 300000, 'TK/0', '2022-05-09', 3, '06:55'],
    ['Dedi Kurniawan', 'Produksi', 'Operator Mixing', 'pagi', 5300000, 300000, 'K/0', '2021-11-01', 8, '07:09'],
    ['Wahyu Setiawan', 'Produksi', 'Operator Packing', 'pagi', 5210000, 250000, 'TK/0', '2024-01-15', 2, '06:58'],
    ['Lina Marlina', 'Produksi', 'Operator Packing', 'pagi', 5210000, 250000, 'TK/1', '2023-08-07', 7, null],
    ['Eko Prasetya', 'Gudang', 'Kepala Gudang', 'pagi', 6800000, 700000, 'K/2', '2018-09-24', 4, '06:46'],
    ['Rudi Hartono', 'Gudang', 'Staf Gudang', 'pagi', 5210000, 300000, 'K/1', '2022-02-14', 5, '07:14'],
    ['Imam Fauzi', 'Gudang', 'Operator Forklift', 'pagi', 5400000, 400000, 'TK/0', '2020-10-05', 9, '06:49'],
    ['Nadia Safitri', 'QC', 'Analis Lab', 'pagi', 6100000, 450000, 'TK/0', '2021-04-12', 3, '06:44'],
    ['Hendra Gunawan', 'QC', 'Inspektur QC', 'pagi', 5700000, 400000, 'K/1', '2019-12-02', 6, null],
    ['Mega Puspita', 'Keuangan', 'Supervisor Keuangan', 'kantor', 8100000, 900000, 'K/1', '2019-06-17', 4, '07:44'],
    ['Tania Wijaya', 'Keuangan', 'Staf Akuntansi', 'kantor', 6200000, 450000, 'TK/0', '2023-03-20', 2, '07:49'],
    ['Bagas Nugroho', 'IT', 'Staf IT', 'kantor', 6900000, 600000, 'TK/0', '2022-08-01', 5, null],
    ['Sarah Amelia', 'Penjualan', 'Supervisor Penjualan', 'kantor', 7800000, 1000000, 'TK/0', '2020-01-13', 7, '07:33'],
    ['Fikri Ramadhan', 'Penjualan', 'Staf Penjualan', 'kantor', 5800000, 500000, 'TK/0', '2024-06-03', 1, null],
    ['Intan Permata', 'HRD', 'Staf HRD', 'kantor', 5900000, 450000, 'TK/0', '2023-10-16', 4, '07:46']
  ];
  let s = 20261118;                     // acak yang selalu sama di setiap kunjungan
  const rnd = () => ((s = (s * 48271) % 2147483647) / 2147483647);
  const hm = m => String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
  const past = workdays('2026-10-16', '2026-11-17');
  const employees = [], attendance = {};
  rows.forEach((r, i) => {
    const id = 'K' + String(i + 1).padStart(3, '0');
    employees.push({ id, name: r[0], div: r[1], title: r[2], shift: r[3], base: r[4], allow: r[5], ptkp: r[6], join: r[7], used: r[8] });
    const a = attendance[id] = {};
    const st = r[3] === 'pagi' ? 420 : 480;
    past.forEach(d => {
      const late = rnd() < 0.055;
      a[d] = { s: 'H', in: hm(st + (late ? 4 + Math.floor(rnd() * 22) : -3 - Math.floor(rnd() * 24))), out: hm(st + 540 + Math.floor(rnd() * 18)) };
    });
    if (r[9]) a[TODAY] = { s: 'H', in: r[9], out: '' };
  });
  const off = (id, s, ...days) => days.forEach(d => { attendance[id][d] = { s, in: '', out: '' }; });
  off('K005', 'C', '2026-10-22', '2026-10-23');
  off('K010', 'C', '2026-11-02', '2026-11-03', '2026-11-04');
  off('K016', 'C', '2026-10-30');
  off('K003', 'S', '2026-10-28');
  off('K014', 'S', '2026-11-09', '2026-11-10');
  off('K008', 'I', '2026-11-06');
  off('K007', 'A', '2026-11-05');
  off('K009', 'A', '2026-10-27');
  off('K012', 'C', '2026-11-17', '2026-11-18');

  const R = (id, emp, type, from, to, hours, reason, status) => ({ id, emp, type, from, to, hours, reason, status, prev: null });
  const requests = [
    R('P01', 'K007', 'Sakit', '2026-11-05', '2026-11-05', 0, 'Demam, surat dokter menyusul', 'menunggu'),
    R('P02', 'K003', 'Lembur', '2026-11-12', '2026-11-12', 3, 'Mengejar pesanan akhir pekan', 'menunggu'),
    R('P03', 'K004', 'Cuti', '2026-11-23', '2026-11-25', 0, 'Acara keluarga di Solo', 'menunggu'),
    R('P04', 'K017', 'Izin', '2026-11-18', '2026-11-18', 0, 'Mengurus perpanjangan SIM', 'menunggu'),
    R('P05', 'K002', 'Lembur', '2026-10-29', '2026-10-29', 2, 'Perawatan mesin mixing', 'disetujui'),
    R('P06', 'K010', 'Lembur', '2026-10-29', '2026-10-29', 3, 'Bongkar muat kontainer', 'disetujui'),
    R('P07', 'K006', 'Lembur', '2026-11-11', '2026-11-11', 4, 'Pengemasan pesanan khusus', 'disetujui'),
    R('P08', 'K015', 'Lembur', '2026-11-13', '2026-11-13', 2, 'Pemindahan server', 'disetujui'),
    R('P09', 'K016', 'Cuti', '2026-12-14', '2026-12-18', 0, 'Liburan akhir tahun', 'ditolak')
  ];
  // Absen foto + GPS pagi ini. Titik kantor contoh: area Monas, Jakarta.
  const office = { lat: -6.175392, lng: 106.827153, r: 150 };
  const G = (id, emp, north, east, acc, review, field) => {
    const a = attendance[emp][TODAY]; a.src = 'gps';
    return { id, emp, d: TODAY, t: a.in, dir: 'masuk', lat: office.lat + north / 111320, lng: office.lng + east / 110675, acc, field: !!field, review, photo: '' };
  };
  employees.forEach(e => { e.field = e.div === 'Penjualan'; });
  const gps = [
    G('G1', 'K001', 38, -52, 9, 'ok'), G('G2', 'K009', 610, 340, 24, 'tinjau'), G('G3', 'K011', -61, 27, 14, 'ok'),
    G('G4', 'K016', -5120, 1460, 18, 'ok', true), G('G5', 'K014', 12, 44, 11, 'ok'), G('G6', 'K018', -24, -83, 16, 'ok')
  ];
  const claims = [
    { id: 'R1', emp: 'K016', date: '2026-11-16', cat: 'Transportasi', amount: 187500, note: 'Tol dan parkir kunjungan pelanggan', status: 'menunggu' },
    { id: 'R2', emp: 'K015', date: '2026-11-12', cat: 'Perlengkapan', amount: 342000, note: 'Kabel LAN dan konektor ruang server', status: 'menunggu' },
    { id: 'R3', emp: 'K008', date: '2026-11-10', cat: 'Transportasi', amount: 95000, note: 'Solar forklift cadangan', status: 'disetujui' },
    { id: 'R4', emp: 'K017', date: '2026-11-04', cat: 'Makan dinas', amount: 214000, note: 'Makan siang bersama calon pelanggan', status: 'dibayar' }
  ];
  const candidates = [
    ['Yoga Permana', 'Operator Packing', 'Lulusan SMK, 1 tahun di pabrik makanan', 0], ['Siska Handayani', 'Staf Akuntansi', 'D3 Akuntansi, 2 tahun', 0], ['Reza Alamsyah', 'Operator Forklift', 'Punya SIO aktif', 0],
    ['Dinda Oktaviani', 'Analis Lab', 'S1 Kimia, lulusan baru', 1], ['Arif Budiman', 'Staf Gudang', '4 tahun di gudang logistik', 1],
    ['Putri Maharani', 'Staf Akuntansi', 'Wawancara Kamis 10.00', 2], ['Galih Saputro', 'Staf Penjualan', 'Menunggu jawaban penawaran', 3], ['Nabila Zahra', 'Analis Lab', 'Mulai 1 Desember', 4]
  ].map((c, i) => ({ id: 'C' + (i + 1), name: c[0], title: c[1], note: c[2], stage: c[3] }));
  const news = [
    { id: 'N2', title: 'Cuti bersama akhir tahun', body: 'Kantor libur 24 dan 25 Desember. Pengajuan cuti tambahan ditutup 11 Desember.', to: 'Semua', date: '2026-11-17' },
    { id: 'N1', title: 'Pemeriksaan APD', body: 'Sepatu dan helm diperiksa Jumat pagi sebelum mulai shift. Bawa yang rusak untuk ditukar.', to: 'Produksi', date: '2026-11-16' }
  ];
  const temp = { K004: 1, K006: 1, K007: 1, K012: 1, K014: 1, K015: 1, K017: 1 };
  employees.forEach(e => { e.type = temp[e.id] ? 'Kontrak' : 'Tetap'; });
  const contracts = [
    ['PK-2026-018', 'K017', '2026-12-03', '2027-12-02', 'dir'], ['PK-2026-017', 'K015', '2026-12-01', '', 'emp'], ['PK-2026-016', 'K004', '2026-05-09', '2027-05-08', 'aktif'],
    ['PK-2026-012', 'K006', '2026-01-15', '2027-01-14', 'aktif'], ['PK-2026-009', 'K014', '2026-03-20', '2027-03-19', 'aktif'], ['PK-2025-031', 'K012', '2025-12-02', '2026-12-01', 'aktif'], ['PK-2025-027', 'K007', '2026-02-07', '2027-02-06', 'aktif'], ['PK-2018-003', 'K001', '2018-03-05', '', 'aktif']
  ].map(c => ({ id: c[0], emp: c[1], from: c[2], to: c[3], status: c[4], sigDir: '', sigEmp: '' }));
  const loans = [
    { id: 'KSB-003', emp: 'K010', date: '2026-11-16', amount: 2000000, n: 4, paid: 0, reason: 'Servis motor untuk berangkat kerja', status: 'menunggu' },
    { id: 'KSB-002', emp: 'K003', date: '2026-10-19', amount: 1500000, n: 3, paid: 1, reason: 'Daftar ulang sekolah anak', status: 'jalan' }
  ];
  const payHistory = [{ m: 'Jun', v: 118400000 }, { m: 'Jul', v: 119950000 }, { m: 'Agu', v: 121300000 }, { m: 'Sep', v: 120100000 }, { m: 'Okt', v: 124750000 }];
  return { contracts, loans, payHistory, employees, attendance, requests, closed: {}, office, gps, claims, candidates, news, roster: {}, published: ['2026-11-16'] };
})());
