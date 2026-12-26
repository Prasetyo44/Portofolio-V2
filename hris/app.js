'use strict';
/* Demo HRIS. State hanya hidup di memori halaman ini: tidak ada server,
   localStorage, cookie, atau permintaan jaringan. Muat ulang = data awal. */

let state, changes, loadedAt, role = 'hrd', view = 'hari', me = 'K015';
let ui = { q: '', div: '', period: '2026-11', req: 'menunggu', gps: null, week: WEEKS[1][0] };
let skip = 0;                          // menit yang dimajukan lewat tombol jam demo
let undoState = null, toastTimer = 0;

const $ = (s, r = document) => r.querySelector(s);
const esc = v => String(v == null ? '' : v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const rp = n => (n < 0 ? '-' : '') + 'Rp' + Math.abs(Math.round(n)).toLocaleString('id-ID');
const mins = t => { const [h, m] = t.split(':'); return h * 60 + +m; };
const hhmm = m => String(Math.floor(m / 60) % 24).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
const jam = t => t ? t.replace(':', '.') : '';
const tgl = (d, o = { day: 'numeric', month: 'short' }) => new Date(d + 'T00:00:00Z').toLocaleDateString('id-ID', { timeZone: 'UTC', ...o });
const range = r => r.from === r.to ? tgl(r.from) : tgl(r.from) + ' sampai ' + tgl(r.to);
const nowMin = () => CLOCK_START + skip + Math.floor((Date.now() - loadedAt) / 60000);
const emp = id => state.employees.find(e => e.id === id);
const first = n => n.split(' ')[0];
const initials = n => n.split(' ').filter(Boolean).slice(0, 2).map(w => w[0]).join('').toUpperCase();
const opts = (list, sel) => list.map(o => { const [v, l] = Array.isArray(o) ? o : [o, o]; return `<option value="${esc(v)}"${v === sel ? ' selected' : ''}>${esc(l)}</option>`; }).join('');

const ST = { H: 'Hadir', T: 'Terlambat', C: 'Cuti', S: 'Sakit', I: 'Izin', A: 'Alpa' };
const LEAVE = { Cuti: 'C', Sakit: 'S', Izin: 'I' };
const isLate = (e, a) => a && a.s === 'H' && a.in && mins(a.in) > mins(SHIFTS[e.shift].start);
const code = (e, a) => !a ? '' : isLate(e, a) ? 'T' : a.s;
const att = id => state.attendance[id] || {};
const leaveDays = r => workdays(r.from, r.to).length;
const balance = id => 12 - emp(id).used - state.requests.filter(r => r.emp === id && r.type === 'Cuti' && r.status === 'disetujui').reduce((n, r) => n + leaveDays(r), 0);

/* ---------- perubahan data ---------- */
function reset(silent) {
  state = structuredClone(SEED);
  changes = 0; undoState = null; loadedAt = Date.now(); skip = 0;
  if (!silent) { render(); toast('Data awal sudah kembali.'); }
}
function commit(msg, fn) {
  const before = structuredClone(state);
  fn(); changes++; undoState = before;
  render(); toast(msg, true);
}
function undo() {
  if (!undoState) return;
  state = undoState; undoState = null; changes = Math.max(0, changes - 1);
  render(); toast('Perubahan dibatalkan.');
}
function toast(msg, canUndo) {
  const t = $('#toast');
  t.innerHTML = `<span>${esc(msg)}</span>${canUndo ? '<button type="button" data-act="undo">Urungkan</button>' : ''}`;
  t.classList.add('on'); clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('on'), 7000);
}
const closedPeriod = d => PERIODS.find(p => state.closed[p.id] && d >= p.from && d <= p.to);
const requestLocked = r => (r.type === 'Lembur' ? [r.from] : workdays(r.from, r.to)).map(closedPeriod).find(Boolean);

function decide(id, ok) {
  const r = state.requests.find(x => x.id === id), e = emp(r.emp);
  const locked = ok && requestLocked(r);
  if (locked) return toast(`Gaji ${locked.label} sudah ditutup. Buka lagi periodenya untuk menyetujui pengajuan ini.`);
  if (ok && r.type === 'Cuti' && leaveDays(r) > balance(r.emp)) return toast(`Sisa cuti ${first(e.name)} tinggal ${balance(r.emp)} hari, kurang untuk pengajuan ini.`);
  commit(`${r.type} ${first(e.name)} ${ok ? 'disetujui' : 'ditolak'}.`, () => {
    r.status = ok ? 'disetujui' : 'ditolak';
    if (ok && LEAVE[r.type]) {
      r.prev = {};
      workdays(r.from, r.to).forEach(d => { r.prev[d] = state.attendance[r.emp][d] || null; state.attendance[r.emp][d] = { s: LEAVE[r.type], in: '', out: '' }; });
    }
  });
}
function reopenRequest(id) {
  const r = state.requests.find(x => x.id === id);
  const locked = r.status === 'disetujui' && requestLocked(r);
  if (locked) return toast(`Gaji ${locked.label} sudah ditutup. Buka lagi periodenya dulu.`);
  commit('Pengajuan kembali menunggu keputusan.', () => {
    if (r.prev) Object.entries(r.prev).forEach(([d, a]) => { if (a) state.attendance[r.emp][d] = a; else delete state.attendance[r.emp][d]; });
    r.prev = null; r.status = 'menunggu';
  });
}
function clockIn(id) {
  const t = hhmm(nowMin()), e = emp(id);
  commit(`${first(e.name)} tercatat masuk pukul ${jam(t)}.`, () => { state.attendance[id][TODAY] = { s: 'H', in: t, out: '' }; });
}

/* ---------- potongan tampilan ---------- */
const tag = c => c ? `<span class="tag t-${c}">${ST[c]}</span>` : '<span class="tag t-0">Belum absen</span>';
const reqTag = s => `<span class="tag r-${s}">${{ menunggu: 'Menunggu', disetujui: 'Disetujui', ditolak: 'Ditolak' }[s]}</span>`;
const reqWhat = r => r.type === 'Lembur' ? `Lembur ${r.hours} jam, ${tgl(r.from)}` : `${r.type} ${leaveDays(r)} hari, ${range(r)}`;
const head = (h, p, right = '') => `<header class="head"><div><h1>${h}</h1>${p ? `<p>${p}</p>` : ''}</div>${right ? `<div class="head-r">${right}</div>` : ''}</header>`;
const empty = (t, p) => `<div class="empty"><b>${t}</b><p>${p}</p></div>`;

const ICON = {
  home: 'M3 11l9-7 9 7v9H3zM10 20v-6h4v6', table: 'M3 5h18v14H3zM3 10h18M9 5v14', pin: 'M12 21s7-6.4 7-11.5A7 7 0 0 0 5 9.500C5 14.600 12 21 12 21zM12 12a2.500 2.500 0 1 0 0-5 2.500 2.500 0 0 0 0 5z', cal: 'M4 6h16v14H4zM4 10h16M8 3v5M16 3v5',
  inbox: 'M4 13l3-8h10l3 8v6H4zM4 13h5l1 2h4l1-2h5', bill: 'M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6', people: 'M9 11a3.500 3.500 0 1 0 0-7 3.500 3.500 0 0 0 0 7zM2.500 20c0-4 2.500-6 6.500-6s6.500 2 6.500 6M16 4.500a3.500 3.500 0 0 1 0 6.200M18 14.500c2.300.8 3.500 2.700 3.500 5.500',
  hire: 'M10 11a3.500 3.500 0 1 0 0-7 3.500 3.500 0 0 0 0 7zM3 20c0-4 3-6 7-6 1.500 0 2.800.3 4 .8M18 14v6M15 17h6', news: 'M4 10v4h3l9 4V6l-9 4zM19 9.500v5M7 14l1.500 6', pay: 'M3 6h18v12H3zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM6 9v0M18 15v0', cam: 'M3 8h4l2-3h6l2 3h4v11H3zM12 17a3.500 3.500 0 1 0 0-7 3.500 3.500 0 0 0 0 7z',
  bell: 'M6 16V11a6 6 0 0 1 12 0v5l2 2H4zM10 21h4', menu: 'M4 7h16M4 12h16M4 17h16', search: 'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM16 16l4.500 4.500'
};
const icon = k => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="${ICON[k]}"/></svg>`;
/* kunci, label, ikon; string = judul kelompok */
const NAV = {
  hrd: [['hari', 'Beranda', 'home'], 'Absensi', ['kehadiran', 'Rekap absensi', 'table'], ['gps', 'Absen foto GPS', 'pin'], ['jadwal', 'Jadwal shift', 'cal'], 'Pengajuan', ['pengajuan', 'Cuti dan lembur', 'inbox'], ['klaim', 'Reimburse', 'bill'], 'Karyawan', ['karyawan', 'Data karyawan', 'people'], ['rekrut', 'Rekrutmen', 'hire'], ['kabar', 'Pengumuman', 'news'], 'Payroll', ['gaji', 'Penggajian', 'pay']],
  emp: [['beranda', 'Beranda', 'home'], 'Kerja harian', ['absen', 'Absen foto GPS', 'cam'], ['jadwalku', 'Jadwal shift', 'cal'], ['ajukan', 'Cuti dan lembur', 'inbox'], 'Gaji dan biaya', ['slip', 'Slip gaji', 'pay'], ['klaimku', 'Reimburse', 'bill'], 'Kantor', ['kabarku', 'Pengumuman', 'news']]
};
const TABS = { hrd: ['hari', 'gps', 'pengajuan', 'gaji'], emp: ['beranda', 'absen', 'ajukan', 'slip'] };
const SHORT = { gps: 'Absen GPS', pengajuan: 'Pengajuan', gaji: 'Gaji', absen: 'Absen', ajukan: 'Pengajuan', slip: 'Slip gaji' };
const VIEWS = { hari: vToday, karyawan: vEmployees, kehadiran: vMatrix, gps: vGps, jadwal: vRoster, pengajuan: vRequests, klaim: vClaims, rekrut: vHiring, kabar: vNews, gaji: vPayroll, beranda: vHome, absen: vClock, jadwalku: vMyRoster, ajukan: vMyRequests, klaimku: vMyClaims, slip: vMySlip, kabarku: vMyNews };
const todo = () => ({ pengajuan: state.requests.filter(r => r.status === 'menunggu').length, klaim: state.claims.filter(c => c.status === 'menunggu').length, gps: state.gps.filter(g => g.review === 'tinjau').length });

function render() {
  if (role === 'emp' && !emp(me)) me = (state.employees[0] || {}).id;
  const n = role === 'hrd' ? todo() : {}, total = Object.values(n).reduce((a, b) => a + b, 0), items = NAV[role].filter(Array.isArray);
  const count = k => n[k] ? `<i>${n[k]}<span class="sr"> perlu diputuskan</span></i>` : '';
  const link = ([k, l, ic]) => `<button type="button" data-act="go" data-v="${k}"${view === k ? ' aria-current="page"' : ''}>${icon(ic)}<span>${l}</span>${count(k)}</button>`;
  $('#demoBar').innerHTML = `<p><b>Ini demo.</b> Silakan ubah apa saja. Tidak ada yang disimpan<span class="m0">, dan data awal kembali saat halaman dimuat ulang</span>.</p><button type="button" data-act="reset"${changes ? '' : ' disabled'}>Kembalikan data awal${changes ? ` (${changes})` : ''}</button>`;
  $('#role').innerHTML = `<button type="button" data-act="role" data-v="hrd" aria-pressed="${role === 'hrd'}">HRD</button><button type="button" data-act="role" data-v="emp" aria-pressed="${role === 'emp'}">Karyawan</button>`;
  $('#nav').innerHTML = NAV[role].map(x => Array.isArray(x) ? link(x) : `<h2>${x}</h2>`).join('');
  $('#tabs').innerHTML = TABS[role].map(k => { const x = items.find(i => i[0] === k); return link([k, SHORT[k] || x[1], x[2]]); }).join('') + `<button type="button" data-act="menu" aria-expanded="false">${icon('menu')}<span>Menu</span></button>`;
  $('#bell').hidden = role !== 'hrd'; $('#bell').innerHTML = icon('bell') + (total ? `<i>${total}</i>` : '') + `<span class="sr">${total} hal perlu diputuskan</span>`;
  $('#find').hidden = role !== 'hrd';
  document.body.classList.remove('menu');
  const lost = document.activeElement && $('#main').contains(document.activeElement);
  const wrap = '.matrix-wrap,.board', sx = $(wrap) ? $(wrap).scrollLeft : 0;
  $('#main').innerHTML = role === 'emp' && !emp(me) ? empty('Belum ada karyawan', 'Kembalikan data awal untuk mencoba tampilan karyawan.') : VIEWS[view]();
  if ($(wrap)) $(wrap).scrollLeft = sx;
  if ($('#plot')) drawPlot();
  if (lost) $('#main').focus({ preventScroll: true });
  $('#tip').classList.remove('on');
}
function go(v) { if (v !== view) ui.gps = null; view = v; render(); scrollTo(0, 0); $('#main').focus({ preventScroll: true }); }

/* ---------- HRD: hari ini ---------- */
function vToday() {
  const list = state.employees.map(e => ({ e, a: att(e.id)[TODAY] }));
  const inn = list.filter(x => x.a && x.a.s === 'H'), late = inn.filter(x => isLate(x.e, x.a));
  const none = list.filter(x => !x.a), away = list.filter(x => x.a && x.a.s !== 'H');
  const work = state.gps.filter(g => g.review === 'tinjau').map(g => `<li><img class="face" src="${photoOf(g)}" alt=""><div><b>${esc(emp(g.emp).name)}</b><span>Absen ${jarak(meters(state.office, g))} dari kantor</span></div><div class="acts"><button type="button" class="btn s" data-act="gps-view" data-id="${g.id}" aria-label="Periksa absen ${esc(emp(g.emp).name)}">Periksa</button></div></li>`)
    .concat(state.requests.filter(r => r.status === 'menunggu').map(reqRow))
    .concat(state.claims.filter(c => c.status === 'menunggu').map(c => `<li><div><b>${esc(emp(c.emp).name)}</b><span>Reimburse ${rp(c.amount)}</span><q>${esc(c.note)}</q></div><div class="acts">${claimActs(c)}</div></li>`));
  return head('Selamat ' + waktu() + ', Ratna', tgl(TODAY, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }), clockBox()) +
  `<section class="night"><div class="night-h"><p><b>${inn.length}</b> dari ${list.length} orang sudah masuk. ${late.length} terlambat, ${away.length} tidak masuk dengan keterangan.</p><div class="legend"><span><i class="k-ok"></i>Tepat waktu</span><span><i class="k-late"></i>Terlambat</span></div></div><div id="plot"></div></section>
  <div class="two"><section class="panel"><div class="panel-h"><h2>Perlu keputusan Anda</h2></div>${work.length ? `<ul class="rows">${work.join('')}</ul>` : empty('Semua sudah diputuskan', 'Coba tampilan Karyawan untuk membuat pengajuan baru.')}</section>
  <div class="stack"><section class="panel"><div class="panel-h"><h2>Belum absen</h2></div>${none.length ? `<ul class="rows">${none.map(({ e }) => `<li><div><b>${esc(e.name)}</b><span>${esc(e.div)}, masuk pukul ${jam(SHIFTS[e.shift].start)}</span></div><button type="button" class="btn s" data-act="clockin" data-id="${e.id}" aria-label="Catat ${esc(e.name)} hadir">Catat hadir</button></li>`).join('')}</ul>` : empty('Semua sudah tercatat', 'Tidak ada yang perlu disusul.')}</section>
  <section class="gold"><h2>Gaji November</h2><p>${state.closed['2026-11'] ? 'Sudah ditutup. Slip bisa dilihat karyawan.' : 'Masih draf, dibayar 25 November.'}</p><button type="button" class="btn dark" data-act="go" data-v="gaji">Buka penggajian</button></section></div></div>`;
}
const waktu = () => { const h = nowMin() / 60; return h < 11 ? 'pagi' : h < 15 ? 'siang' : h < 18 ? 'sore' : 'malam'; };
const clockBox = () => `<div class="clock"><span>Jam demo</span><b id="clock">${jam(hhmm(nowMin()))}</b></div>`;
function reqRow(r) {
  const e = emp(r.emp);
  return `<li><div><b>${esc(e.name)}</b><span>${esc(reqWhat(r))}</span><q>${esc(r.reason)}</q></div><div class="acts">${r.status === 'menunggu' ? `<button type="button" class="btn s p" data-act="ok" data-id="${r.id}" aria-label="Setujui ${esc(r.type)} ${esc(e.name)}">Setujui</button><button type="button" class="btn s" data-act="no" data-id="${r.id}" aria-label="Tolak ${esc(r.type)} ${esc(e.name)}">Tolak</button>` : `${reqTag(r.status)}<button type="button" class="link" data-act="reopen" data-id="${r.id}">Ubah keputusan</button>`}</div></li>`;
}
function drawPlot() {
  const box = $('#plot'), W = box.clientWidth, small = W < 560, L = small ? 0 : 92, R = 14, D = small ? 22 : 30;
  const ins = state.employees.map(e => ({ e, a: att(e.id)[TODAY] })).filter(x => x.a && x.a.s === 'H' && x.a.in);
  const times = ins.map(x => mins(x.a.in)), t0 = Math.floor(Math.min(390, ...times) / 30) * 30, t1 = Math.ceil(Math.max(510, ...times) / 30) * 30;
  const x = t => L + D / 2 + (t - t0) / (t1 - t0) * (W - L - R - D);
  const px = n => n + 'px';
  box.innerHTML = '';
  const add = (cls, css, html = '', el = 'div') => { const n = document.createElement(el); n.className = cls; Object.assign(n.style, css); n.innerHTML = html; box.append(n); return n; };
  let y = 8;
  const step = (t1 - t0) > 240 ? 120 : small ? 60 : 30;
  Object.entries(SHIFTS).forEach(([k, s]) => {
    const pts = ins.filter(p => p.e.shift === k).sort((a, b) => mins(a.a.in) - mins(b.a.in)), ends = [];
    pts.forEach(p => { const px0 = x(mins(p.a.in)); let r = ends.findIndex(v => px0 - v >= D + 2); if (r < 0) r = ends.length; ends[r] = px0; p.r = r; });
    const n = Math.max(ends.length, 2), top = y + 24, h = n * (D + 3) + 8;
    add('lane-n', { left: 0, top: px(small ? y : top) }, `<b>${s.label}</b>${small ? ' ' : '<br>'}<span>masuk ${jam(s.start)}</span>`);
    add('lane', { left: px(L), right: 0, top: px(top), height: px(h) });
    const sx = x(mins(s.start));
    if (mins(s.start) <= t1) add('start', { left: px(sx), top: px(top), height: px(h) });
    pts.forEach(p => {
      const l = isLate(p.e, p.a), b = add('dot' + (l ? ' late' : ''), { left: px(x(mins(p.a.in)) - D / 2), top: px(top + h - 5 - (p.r + 1) * (D + 3) + 3), width: px(D), height: px(D) }, small ? '' : esc(initials(p.e.name)), 'button');
      b.type = 'button'; b.dataset.act = 'cell'; b.dataset.id = p.e.id; b.dataset.d = TODAY;
      b.dataset.tip = `${p.e.name}, ${jam(p.a.in)}${l ? `, terlambat ${mins(p.a.in) - mins(s.start)} menit` : ''}`;
      b.setAttribute('aria-label', b.dataset.tip);
    });
    y = top + h + 6;
  });
  for (let t = t0; t <= t1; t += step) add('tick', { left: px(x(t)), top: px(y) }, jam(hhmm(t)));
  if (nowMin() > t1) { box.style.height = px(y + 24); return; }
  const now = add('now', { left: px(x(nowMin())), top: px(18), height: px(y - 18) }, '<span>Sekarang</span>');
  now.setAttribute('aria-hidden', 'true');
  box.style.height = px(y + 24);
}

/* ---------- HRD: karyawan ---------- */
function vEmployees() {
  return head('Data karyawan', `${state.employees.length} orang aktif`, '<button type="button" class="btn p" data-act="add">Tambah karyawan</button>') +
  `<div class="filters"><label class="grow"><span class="sr">Cari karyawan</span><input type="search" id="q" placeholder="Cari nama, jabatan, atau nomor" value="${esc(ui.q)}"></label><label><span class="sr">Divisi</span><select id="div">${opts([['', 'Semua divisi'], ...DIVISIONS], ui.div)}</select></label></div><section class="panel flush" id="empList">${empTable()}</section>`;
}
function empTable() {
  const q = ui.q.trim().toLowerCase();
  const l = state.employees.filter(e => (!ui.div || e.div === ui.div) && (!q || (e.name + ' ' + e.title + ' ' + e.id).toLowerCase().includes(q)));
  if (!l.length) return empty('Tidak ada yang cocok', 'Ubah kata pencarian atau pilih semua divisi.');
  return `<table class="tbl"><thead><tr><th>Nama</th><th class="m0">Divisi</th><th class="m0">Shift</th><th class="m0">Mulai kerja</th><th class="n m0">Sisa cuti</th><th>Hari ini</th><th><span class="sr">Tindakan</span></th></tr></thead><tbody>${l.map(e => `<tr><td><b>${esc(e.name)}</b><small>${esc(e.title)}, ${e.id}</small></td><td class="m0">${esc(e.div)}</td><td class="m0">${SHIFTS[e.shift].label}</td><td class="m0">${tgl(e.join, { day: 'numeric', month: 'short', year: 'numeric' })}</td><td class="n m0">${balance(e.id)} hari</td><td>${tag(code(e, att(e.id)[TODAY]))}</td><td class="n"><button type="button" class="link" data-act="edit" data-id="${e.id}" aria-label="Ubah ${esc(e.name)}">Ubah</button></td></tr>`).join('')}</tbody></table>`;
}

/* ---------- HRD: kehadiran ---------- */
function vMatrix() {
  const p = PERIODS.find(x => x.id === ui.period), days = workdays(p.from, p.to < TODAY ? p.to : TODAY);
  const locked = state.closed[p.id];
  return head('Rekap absensi', `${tgl(p.from, { day: 'numeric', month: 'long' })} sampai ${tgl(p.to, { day: 'numeric', month: 'long' })}. ${locked ? 'Periode ini terkunci karena gajinya sudah ditutup.' : 'Klik satu kotak untuk mengubah catatannya.'}`, `<label><span class="sr">Periode</span><select id="period">${opts(PERIODS.map(x => [x.id, 'Periode ' + x.label]), ui.period)}</select></label><button type="button" class="btn" data-act="csv-att">Unduh CSV</button>`) +
  `<div class="legend pad">${Object.entries(ST).map(([k, v]) => `<span><i class="c-${k}">${k}</i>${v}</span>`).join('')}</div>
  <section class="panel flush matrix-wrap" tabindex="0" role="region" aria-label="Tabel kehadiran"><table class="matrix"><thead><tr><th>Karyawan</th>${days.map(d => `<th${d === TODAY ? ' class="today"' : ''}><span>${tgl(d, { weekday: 'short' })}</span>${tgl(d, { day: 'numeric' })}</th>`).join('')}<th>Hadir</th><th>Telat</th></tr></thead><tbody>${state.employees.map(e => {
    let h = 0, t = 0;
    const cells = days.map(d => {
      const a = att(e.id)[d], c = code(e, a); if (a && a.s === 'H') h++; if (c === 'T') t++;
      const info = `${e.name}, ${tgl(d)}: ${c ? ST[c] : 'belum ada catatan'}${a && a.in ? ' ' + jam(a.in) + (a.out ? ' sampai ' + jam(a.out) : '') : ''}`;
      return `<td><button type="button" class="c c-${c || 0}" data-act="cell" data-id="${e.id}" data-d="${d}" data-tip="${esc(info)}" aria-label="${esc(info)}">${c}</button></td>`;
    }).join('');
    return `<tr><th scope="row">${esc(e.name)}</th>${cells}<td class="sum">${h}</td><td class="sum">${t}</td></tr>`;
  }).join('')}</tbody></table></section>`;
}

/* ---------- HRD: pengajuan ---------- */
function vRequests() {
  const l = state.requests.filter(r => ui.req === 'semua' || r.status === ui.req);
  return head('Cuti dan lembur', 'Persetujuan langsung mengubah kehadiran, sisa cuti, dan gaji.', `<div class="seg" role="group" aria-label="Saring status">${[['menunggu', 'Menunggu'], ['disetujui', 'Disetujui'], ['ditolak', 'Ditolak'], ['semua', 'Semua']].map(([k, t]) => `<button type="button" data-act="req" data-v="${k}" aria-pressed="${ui.req === k}">${t}</button>`).join('')}</div>`) +
  `<section class="panel">${l.length ? `<ul class="rows">${l.map(reqRow).join('')}</ul>` : empty('Tidak ada pengajuan di sini', 'Pilih status lain, atau buat pengajuan dari tampilan Karyawan.')}</section>`;
}

/* ---------- HRD: penggajian ---------- */
function payRows() {
  const p = PERIODS[0];
  return state.closed[p.id] || state.employees.filter(e => e.join <= p.to).map(e => computePay(e, p, att(e.id), state.requests));
}
function vPayroll() {
  const p = PERIODS[0], rows = payRows(), closed = !!state.closed[p.id], sum = k => rows.reduce((n, r) => n + r[k], 0);
  const pend = state.requests.filter(r => r.status === 'menunggu' && r.from <= p.to && r.to >= p.from).length;
  return head('Gaji ' + p.label, `Dihitung dari kehadiran ${tgl(p.from)} sampai ${tgl(p.to)}, dibayar ${tgl(p.pay)}. ${closed ? 'Sudah ditutup.' : 'Masih draf.'}`,
    `<button type="button" class="btn" data-act="csv-pay">Unduh CSV</button><button type="button" class="btn ${closed ? '' : 'p'}" data-act="${closed ? 'open-pay' : 'close-pay'}">${closed ? 'Buka lagi' : 'Tutup dan terbitkan slip'}</button>`) +
  (pend && !closed ? `<p class="note">${pend} pengajuan di periode ini belum diputuskan dan bisa mengubah hitungan. <button type="button" class="link" data-act="pend">Putuskan sekarang</button></p>` : '') +
  `<dl class="totals"><div><dt>Total dibayar ke karyawan</dt><dd>${rp(sum('net'))}</dd></div><div><dt>Lembur</dt><dd>${rp(sum('otPay'))}</dd></div><div><dt>Potongan alpa</dt><dd>${rp(sum('cut'))}</dd></div><div><dt>PPh 21</dt><dd>${rp(sum('tax'))}</dd></div></dl>
  <section class="panel flush"><table class="tbl"><thead><tr><th>Nama</th><th class="n m0">Gaji dan tunjangan</th><th class="n m0">Lembur</th><th class="n m0">Potongan</th><th class="n">Diterima</th><th><span class="sr">Slip</span></th></tr></thead><tbody>${rows.map(r => `<tr><td><b>${esc(r.name)}</b><small>${esc(r.title)}</small></td><td class="n m0">${rp(r.base + r.allow)}</td><td class="n m0">${r.otPay ? rp(r.otPay) : '-'}</td><td class="n m0">${rp(r.deduct)}</td><td class="n"><b>${rp(r.net)}</b></td><td class="n"><button type="button" class="link" data-act="slip" data-id="${r.id}" aria-label="Lihat slip ${esc(r.name)}">Slip</button></td></tr>`).join('')}</tbody></table></section>
  <p class="fine">Contoh perhitungan: lembur 1/173 upah sebulan, iuran BPJS bagian karyawan, dan PPh 21 tarif TER. Aturan bisa disesuaikan dengan kebijakan perusahaan.</p>`;
}
function slipHTML(r, draft) {
  const p = PERIODS[0], ln = (l, v, note = '') => `<tr><td>${l}${note ? `<small>${note}</small>` : ''}</td><td class="n">${rp(v)}</td></tr>`;
  return `<div class="slip"><div class="slip-h"><div><b>PT Contoh Sejahtera</b><span>Slip gaji ${p.label}${draft ? ' (draf)' : ''}</span></div><div><b>${esc(r.name)}</b><span>${esc(r.title)}, ${r.id}, ${r.ptkp}</span></div></div>
  <table><tbody><tr class="sec"><th colspan="2">Pendapatan</th></tr>${ln('Gaji pokok', r.base)}${ln('Tunjangan tetap', r.allow)}${r.otPay ? ln('Lembur', r.otPay, r.otHours + ' jam') : ''}
  <tr class="sec"><th colspan="2">Potongan</th></tr>${r.cut ? ln('Tidak hadir tanpa keterangan', r.cut, r.alpa + ' hari') : ''}${ln('BPJS JHT', r.jht, '2%')}${ln('BPJS Jaminan Pensiun', r.jp, '1%')}${ln('BPJS Kesehatan', r.kes, '1%')}${ln('PPh 21', r.tax, `TER ${String(r.rate).replace('.', ',')}% dari ${rp(r.taxable)}`)}</tbody>
  <tfoot><tr><th>Diterima</th><td class="n">${rp(r.net)}</td></tr></tfoot></table><p>Data contoh, bukan slip gaji sungguhan.</p></div>`;
}

/* ---------- tampilan karyawan ---------- */
const picker = () => `<label class="who">Masuk sebagai <select id="me">${opts(state.employees.map(e => [e.id, e.name]), me)}</select></label>`;
function punch() {
  const e = emp(me), a = att(me)[TODAY], s = SHIFTS[e.shift], g = state.gps.filter(x => x.emp === me && x.d === TODAY), last = g[g.length - 1];
  const early = nowMin() < mins(s.end), working = a && a.s === 'H';
  return `<section class="night punch"><div class="punch-t"><div><span>Masuk</span><b>${a && a.in ? jam(a.in) : '--.--'}</b></div><div><span>Pulang</span><b>${a && a.out ? jam(a.out) : '--.--'}</b></div><div class="now-t"><span>Jam demo</span><b id="clock">${jam(hhmm(nowMin()))}</b></div></div>
  <div class="punch-a">${!a ? `<button type="button" class="btn big" data-act="cam" data-v="masuk">${icon('cam')}Absen masuk dengan foto</button>` : !working ? `<p>Hari ini ${ST[a.s].toLowerCase()}, tidak perlu absen.</p>` : a.out ? '<p>Absen hari ini sudah lengkap.</p>' : `<button type="button" class="btn big" data-act="cam" data-v="pulang"${early ? ' disabled' : ''}>${icon('cam')}Absen pulang dengan foto</button>${early ? `<p>Dibuka pukul ${jam(s.end)}. <button type="button" class="link" data-act="skip">Majukan jam demo</button></p>` : ''}`}${last ? `<button type="button" class="proof" data-act="gps-view" data-id="${last.id}"><img src="${photoOf(last)}" alt=""><span>Bukti absen ${last.dir}<small>${koord(last)}</small></span>${gpsTag(last)}</button>` : ''}</div></section>`;
}
function riwayat(n) {
  const hist = [TODAY, ...workdays('2026-10-16', '2026-11-17').reverse()].filter(d => att(me)[d]).slice(0, n);
  return hist.length ? `<ul class="rows tight">${hist.map(d => { const x = att(me)[d]; return `<li><div><b>${tgl(d, { weekday: 'long', day: 'numeric', month: 'short' })}</b><span>${x.in ? jam(x.in) + (x.out ? ' sampai ' + jam(x.out) : '') + (x.src === 'gps' ? ', foto GPS' : '') : 'Tidak masuk'}</span></div>${tag(code(emp(me), x))}</li>`; }).join('')}</ul>` : empty('Belum ada riwayat', 'Catatan muncul setelah absen pertama.');
}
function vHome() {
  const e = emp(me), s = SHIFTS[e.shift], l = myNews().slice(0, 2);
  return head('Selamat ' + waktu() + ', ' + esc(first(e.name)), `${esc(e.title)}, masuk pukul ${jam(s.start)} sampai ${jam(s.end)}`, picker()) + punch() +
  `<div class="two"><section class="panel"><div class="panel-h"><h2>Pengumuman</h2></div>${l.length ? newsRows(l) : empty('Belum ada pengumuman', 'Kabar dari HRD muncul di sini.')}</section>
  <div class="stack"><section class="gold"><h2>Sisa cuti ${balance(me)} hari</h2><p>Dari jatah 12 hari tahun ini.</p><button type="button" class="btn dark" data-act="go" data-v="ajukan">Ajukan cuti atau lembur</button></section><section class="panel"><div class="panel-h"><h2>Kehadiran terakhir</h2><button type="button" class="link" data-act="go" data-v="absen">Lihat semua</button></div>${riwayat(4)}</section></div></div>`;
}
function vClock() {
  return head('Absen foto GPS', emp(me).field ? 'Anda bertugas di lapangan, jadi bisa absen dari mana saja.' : `Absen di dalam radius ${state.office.r} m dari kantor langsung diterima.`, picker()) + punch() + `<section class="panel after"><div class="panel-h"><h2>Riwayat kehadiran</h2></div>${riwayat(10)}</section>`;
}
function vMyRequests() {
  const l = state.requests.filter(r => r.emp === me).reverse();
  return head('Cuti dan lembur', `Sisa cuti ${balance(me)} hari`, picker()) +
  `<div class="two"><section class="panel"><div class="panel-h"><h2>Buat pengajuan</h2></div><form id="fReq" novalidate>
  <label>Jenis<select name="type" id="rType">${opts(['Cuti', 'Izin', 'Sakit', 'Lembur'])}</select></label>
  <div class="pair"><label><span id="fromL">Mulai</span><input type="date" name="from" value="2026-11-30" min="2026-10-16" max="2026-12-31" required></label><label id="toW">Sampai<input type="date" name="to" value="2026-11-30" min="2026-10-16" max="2026-12-31" required></label><label id="hrW" hidden>Lama (jam)<input type="number" name="hours" min="1" max="4" value="2"></label></div>
  <label>Alasan<input name="reason" maxlength="120" required placeholder="Contoh: acara keluarga"></label><p class="err" role="alert"></p><button class="btn p">Kirim pengajuan</button></form></section>
  <section class="panel"><div class="panel-h"><h2>Riwayat</h2></div>${l.length ? `<ul class="rows">${l.map(r => `<li><div><b>${esc(reqWhat(r))}</b><q>${esc(r.reason)}</q></div>${reqTag(r.status)}</li>`).join('')}</ul>` : empty('Belum ada pengajuan', 'Isi formulir ini, lalu pindah ke tampilan HRD untuk menyetujuinya.')}</section></div>`;
}
function vMySlip() {
  const c = state.closed[PERIODS[0].id], r = c && c.find(x => x.id === me);
  return head('Slip gaji', PERIODS[0].label, picker()) + (r ? `<section class="panel">${slipHTML(r)}<button type="button" class="btn" data-act="print">Cetak atau simpan PDF</button></section>` :
    `<section class="panel">${empty(c ? 'Tidak ada slip untuk periode ini' : 'Slip November belum terbit', c ? 'Karyawan ini belum bekerja di periode November.' : 'Slip muncul setelah HRD menutup periode gaji.')}${c ? '' : '<div class="center"><button type="button" class="btn" data-act="to-pay">Buka Penggajian sebagai HRD</button></div>'}</section>`);
}

/* ---------- dialog ---------- */
const dlg = $('#dlg');
dlg.addEventListener('close', () => endCam());
function openDlg(title, body, wide) {
  dlg.className = wide ? 'wide' : '';
  dlg.innerHTML = `<div class="dlg-h"><h2 id="dlgT">${esc(title)}</h2><button type="button" class="x" data-act="close" aria-label="Tutup">&times;</button></div>${body}`;
  if (!dlg.open) dlg.showModal();
}
function dlgEmployee(id, pre) {
  const e = id ? emp(id) : { name: '', div: 'Produksi', title: '', shift: 'pagi', base: 5300000, allow: 300000, ptkp: 'TK/0', join: TODAY, ...pre };
  openDlg(id ? 'Ubah karyawan' : 'Tambah karyawan', `<form id="fEmp" data-id="${id || ''}" data-cand="${(pre && pre.cand) || ''}" novalidate>
  <label>Nama lengkap<input name="name" maxlength="60" required value="${esc(e.name)}"></label>
  <div class="pair"><label>Jabatan<input name="title" maxlength="50" required value="${esc(e.title)}"></label><label>Divisi<select name="div">${opts(DIVISIONS, e.div)}</select></label></div>
  <div class="pair"><label>Shift<select name="shift">${opts(Object.entries(SHIFTS).map(([k, s]) => [k, `${s.label}, ${jam(s.start)} sampai ${jam(s.end)}`]), e.shift)}</select></label><label>Mulai kerja<input type="date" name="join" required max="2026-12-31" value="${e.join}"></label></div>
  <div class="pair"><label>Gaji pokok (Rp)<input type="number" name="base" min="0" max="1000000000" step="1" required value="${e.base}"></label><label>Tunjangan tetap (Rp)<input type="number" name="allow" min="0" max="1000000000" step="1" required value="${e.allow}"></label></div>
  <label>Status pajak (PTKP)<select name="ptkp">${opts(Object.keys(PTKP), e.ptkp)}</select></label>
  <p class="err" role="alert"></p><div class="dlg-f">${id ? `<button type="button" class="btn danger" data-act="del" data-id="${id}">Hapus karyawan</button>` : ''}<button class="btn p">${id ? 'Simpan perubahan' : 'Tambah karyawan'}</button></div></form>`);
}
function dlgCell(id, d) {
  const lock = closedPeriod(d);
  if (lock) return toast(`Gaji ${lock.label} sudah ditutup. Buka lagi periodenya untuk mengubah kehadiran.`);
  const e = emp(id), a = att(id)[d] || { s: 'H', in: SHIFTS[e.shift].start, out: d < TODAY ? SHIFTS[e.shift].end : '' };
  const g = state.gps.find(x => x.emp === id && x.d === d);
  openDlg(e.name, `<p class="sub">${tgl(d, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}, shift mulai ${jam(SHIFTS[e.shift].start)}</p><form id="fCell" data-id="${id}" data-d="${d}" novalidate>
  <label>Status<select name="s" id="cS">${opts([['H', 'Hadir'], ['C', 'Cuti'], ['S', 'Sakit'], ['I', 'Izin'], ['A', 'Alpa (tanpa keterangan)']], a.s)}</select></label>
  <div class="pair" id="cT"${a.s === 'H' ? '' : ' hidden'}><label>Jam masuk<input type="time" name="in" value="${a.in}"></label><label>Jam pulang<input type="time" name="out" value="${a.out}"></label></div>
  <p class="err" role="alert"></p><div class="dlg-f">${g ? `<button type="button" class="btn left" data-act="gps-view" data-id="${g.id}">Lihat foto dan lokasi</button>` : ''}<button class="btn p">Simpan catatan</button></div></form>`);
}

/* ---------- unduhan ---------- */
function csv(name, rows) {
  const cell = v => { v = String(v); if (/^[=+\-@\t\r]/.test(v) && isNaN(v)) v = "'" + v; return '"' + v.replace(/"/g, '""') + '"'; };
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob(['\ufeff' + rows.map(r => r.map(cell).join(';')).join('\r\n')], { type: 'text/csv' }));
  a.download = name; document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  toast('CSV diunduh. Bisa dibuka di Excel.');
}

/* ---------- interaksi ---------- */
const ACT = {
  ...GPS_ACT, ...PAGE_ACT,
  menu: () => { document.body.classList.toggle('menu'); $('#tabs [data-act=menu]').setAttribute('aria-expanded', document.body.classList.contains('menu')); },
  skip: () => { skip += mins(SHIFTS[emp(me).shift].end) + 4 - nowMin(); render(); toast('Jam demo dimajukan ke jam pulang.'); },
  bell: () => go('hari'),
  undo, reset: () => reset(), go: b => go(b.dataset.v),
  role: b => { role = b.dataset.v; go(NAV[role][0][0]); },
  req: b => { ui.req = b.dataset.v; render(); },
  ok: b => decide(b.dataset.id, true), no: b => decide(b.dataset.id, false), reopen: b => reopenRequest(b.dataset.id),
  clockin: b => clockIn(b.dataset.id), cell: b => dlgCell(b.dataset.id, b.dataset.d),
  add: () => dlgEmployee(), edit: b => dlgEmployee(b.dataset.id), close: () => dlg.close(),
  del: b => {
    const id = b.dataset.id, n = emp(id).name; dlg.close();
    commit(`${n} dihapus.`, () => {
      state.employees = state.employees.filter(e => e.id !== id);
      ['requests', 'gps', 'claims'].forEach(k => { state[k] = state[k].filter(r => r.emp !== id); });
      delete state.attendance[id];
    });
  },
  pend: () => { ui.req = 'menunggu'; go('pengajuan'); },
  slip: b => openDlg('Slip gaji', slipHTML(payRows().find(r => r.id === b.dataset.id), !state.closed[PERIODS[0].id]) + '<div class="dlg-f"><button type="button" class="btn" data-act="print">Cetak atau simpan PDF</button></div>', true),
  print: () => window.print(),
  'close-pay': () => { const rows = payRows(); commit('Gaji November ditutup. Slip sudah terbit untuk karyawan.', () => { state.closed[PERIODS[0].id] = rows; }); },
  'open-pay': () => commit('Gaji November dibuka lagi sebagai draf.', () => { delete state.closed[PERIODS[0].id]; }),
  'to-pay': () => { role = 'hrd'; go('gaji'); },
  'csv-pay': () => csv('gaji-november-2026.csv', [['Nomor', 'Nama', 'Divisi', 'Gaji pokok', 'Tunjangan', 'Lembur', 'Potongan alpa', 'JHT', 'JP', 'BPJS Kesehatan', 'PPh 21', 'Diterima'], ...payRows().map(r => [r.id, r.name, r.div, r.base, r.allow, r.otPay, r.cut, r.jht, r.jp, r.kes, r.tax, r.net])]),
  'csv-att': () => {
    const p = PERIODS.find(x => x.id === ui.period), days = workdays(p.from, p.to < TODAY ? p.to : TODAY);
    csv(`kehadiran-${p.id}.csv`, [['Nomor', 'Nama', ...days], ...state.employees.map(e => [e.id, e.name, ...days.map(d => { const a = att(e.id)[d], c = code(e, a); return c ? ST[c] + (a.in ? ' ' + a.in : '') : ''; })])]);
  }
};
document.addEventListener('click', ev => {
  const b = ev.target.closest('[data-act]');
  if (b) ACT[b.dataset.act](b);
  else if (ev.target.id === 'shade') document.body.classList.remove('menu');
  else if (ev.target === dlg) dlg.close();
});
document.addEventListener('input', ev => {
  if (ev.target.id === 'q') { ui.q = ev.target.value; $('#empList').innerHTML = empTable(); }
});
document.addEventListener('change', ev => {
  const t = ev.target;
  if (t.id === 'div') { ui.div = t.value; $('#empList').innerHTML = empTable(); }
  if (t.id === 'period') { ui.period = t.value; render(); }
  if (t.id === 'me') { me = t.value; render(); }
  if (t.id === 'cS') $('#cT').hidden = t.value !== 'H';
  if (t.id === 'rType') { const ot = t.value === 'Lembur'; $('#toW').hidden = ot; $('#hrW').hidden = !ot; $('#fromL').textContent = ot ? 'Tanggal' : 'Mulai'; }
});
document.addEventListener('submit', ev => {
  ev.preventDefault();
  const f = ev.target, v = Object.fromEntries(new FormData(f)), fail = m => { $('.err', f).textContent = m; };
  if (f.id === 'find') { ui.q = v.q.trim(); ui.div = ''; return go('karyawan'); }
  if (PAGE_SUBMIT[f.id]) return PAGE_SUBMIT[f.id](v, fail);
  if (f.id === 'fEmp') {
    v.name = v.name.trim(); v.title = v.title.trim();
    if (!v.name || !v.title) return fail('Isi nama dan jabatan.');
    if (!v.join || v.join > '2026-12-31') return fail('Isi tanggal mulai kerja, paling akhir 31 Desember 2026.');
    if (![v.base, v.allow].every(n => n !== '' && +n >= 0 && +n <= 1e9)) return fail('Gaji dan tunjangan harus berupa angka 0 sampai 1 miliar.');
    v.base = Math.round(v.base); v.allow = Math.round(v.allow);
    v.field = v.div === 'Penjualan';
    const id = f.dataset.id, cand = f.dataset.cand; dlg.close();
    if (id) return commit(`Data ${v.name} diperbarui.`, () => Object.assign(emp(id), v));
    ui.q = ''; ui.div = '';
    commit(`${v.name} ditambahkan.`, () => {
      const nid = 'K' + String(Math.max(0, ...state.employees.map(e => +e.id.slice(1))) + 1).padStart(3, '0');
      state.employees.unshift({ id: nid, used: 0, ...v }); state.attendance[nid] = {};
      if (cand) state.candidates = state.candidates.filter(c => c.id !== cand);
    });
  }
  if (f.id === 'fCell') {
    if (v.s === 'H' && !v.in) return fail('Isi jam masuk.');
    if (v.s === 'H' && v.out && v.out <= v.in) return fail('Jam pulang harus setelah jam masuk.');
    const { id, d } = f.dataset; dlg.close();
    commit(`Kehadiran ${first(emp(id).name)} pada ${tgl(d)} disimpan.`, () => { state.attendance[id][d] = v.s === 'H' ? { ...(state.attendance[id][d] || {}), s: 'H', in: v.in, out: v.out } : { s: v.s, in: '', out: '' }; });
  }
  if (f.id === 'fReq') {
    const ot = v.type === 'Lembur'; if (ot) v.to = v.from;
    if (!v.from || !v.to) return fail('Isi tanggalnya.');
    if (v.from < '2026-10-16' || v.to > '2026-12-31') return fail('Demo ini menerima tanggal 16 Oktober sampai 31 Desember 2026.');
    if (v.to < v.from) return fail('Tanggal sampai harus sama dengan atau setelah tanggal mulai.');
    const n = workdays(v.from, v.to).length;
    if (!n) return fail('Tanggal itu akhir pekan. Pilih hari kerja.');
    if (ot && !(+v.hours >= 1 && +v.hours <= 4)) return fail('Lembur 1 sampai 4 jam per hari.');
    if (v.type === 'Cuti' && n > balance(me)) return fail(`Sisa cuti ${balance(me)} hari, pengajuan ini ${n} hari.`);
    if (state.requests.some(r => r.emp === me && r.status !== 'ditolak' && (r.type === 'Lembur') === ot && r.from <= v.to && r.to >= v.from)) return fail('Sudah ada pengajuan lain di tanggal itu.');
    if (!v.reason.trim()) return fail('Isi alasannya.');
    commit('Pengajuan terkirim. Pindah ke HRD untuk memutuskannya.', () => {
      const id = 'P' + String(Math.max(0, ...state.requests.map(r => +r.id.slice(1))) + 1).padStart(2, '0');
      state.requests.push({ id, emp: me, type: v.type, from: v.from, to: v.to, hours: ot ? +v.hours : 0, reason: v.reason.trim(), status: 'menunggu', prev: null });
    });
  }
});
function tip(ev) {
  const t = $('#tip'), b = ev.target.closest && ev.target.closest('[data-tip]');
  if (!b) return t.classList.remove('on');
  t.textContent = b.dataset.tip; t.classList.add('on');
  const r = b.getBoundingClientRect();
  t.style.left = Math.max(8, Math.min(innerWidth - t.offsetWidth - 8, r.left + r.width / 2 - t.offsetWidth / 2)) + 'px';
  t.style.top = (r.top > 60 ? r.top - t.offsetHeight - 8 : r.bottom + 8) + 'px';
}
document.addEventListener('mouseover', tip);
document.addEventListener('focusin', tip);
addEventListener('scroll', () => $('#tip').classList.remove('on'), true);
let rz; addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => $('#plot') && drawPlot(), 80); });
let lastMin = -1;
setInterval(() => { const m = nowMin(); if (m === lastMin) return; lastMin = m; if ($('#clock')) $('#clock').textContent = jam(hhmm(m)); if ($('#plot') && !$('#plot').contains(document.activeElement)) drawPlot(); }, 1000);

reset(true); render();
