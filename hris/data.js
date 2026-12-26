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
  return { employees, attendance, requests, closed: {} };
})());
