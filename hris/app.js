'use strict';
/* Demo HRIS. State hanya hidup di memori halaman ini: tidak ada server,
   localStorage, cookie, atau permintaan jaringan. Muat ulang = data awal. */

let state, changes, loadedAt, role = null, view = '', me = 'K015';
let ui = { q: '', div: '', period: '2026-11', req: 'menunggu', gps: null, week: WEEKS[1][0], day: TODAY, st: '', mode: 'hari', shut: [], t: {} };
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
  commit(`${first(e.name)} tercatat masuk pukul ${jam(t)}.`, () => { state.attendance[id][TODAY] = { s: 'H', in: t, out: '', src: 'manual' }; });
}

/* ---------- potongan tampilan ---------- */
const tag = c => c ? `<span class="tag t-${c}">${ST[c]}</span>` : '<span class="tag t-0">Belum absen</span>';
const reqTag = s => `<span class="tag r-${s}">${{ menunggu: 'Menunggu', disetujui: 'Disetujui', ditolak: 'Ditolak' }[s]}</span>`;
const reqWhat = r => r.type === 'Lembur' ? `Lembur ${r.hours} jam, ${tgl(r.from)}` : `${r.type} ${leaveDays(r)} hari, ${range(r)}`;
const head = (h, p, right = '', crumb = '') => `<header class="head"><div>${crumb ? `<div class="crumb">${crumb}${icon('next')}${h}</div>` : ''}<h1>${h}</h1>${p ? `<p>${p}</p>` : ''}</div>${right ? `<div class="head-r">${right}</div>` : ''}</header>`;
const empty = (t, p) => `<div class="empty"><b>${t}</b><p>${p}</p></div>`;

const ICON = {
  home: 'M3 11l9-7 9 7v9H3zM10 20v-6h4v6', table: 'M3 5h18v14H3zM3 10h18M9 5v14', pin: 'M12 21s7-6.4 7-11.5A7 7 0 0 0 5 9.5C5 14.6 12 21 12 21zM12 12a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z', cal: 'M4 6h16v14H4zM4 10h16M8 3v5M16 3v5',
  inbox: 'M4 13l3-8h10l3 8v6H4zM4 13h5l1 2h4l1-2h5', bill: 'M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6', people: 'M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM2.5 20c0-4 2.5-6 6.5-6s6.5 2 6.5 6M16 4.5a3.5 3.5 0 0 1 0 6.2M18 14.5c2.300.8 3.5 2.7 3.5 5.5',
  hire: 'M10 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM3 20c0-4 3-6 7-6 1.5 0 2.800.3 4 .8M18 14v6M15 17h6', news: 'M4 10v4h3l9 4V6l-9 4zM19 9.5v5M7 14l1.5 6', pay: 'M3 6h18v12H3zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM6 9v0M18 15v0', cam: 'M3 8h4l2-3h6l2 3h4v11H3zM12 17a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7z',
  next: 'M9 6l6 6-6 6', down: 'M6 9l6 6 6-6', side: 'M15 6l-6 6 6 6', check: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM8 12l3 3 5-6', ask: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.7.3-1 .8-1 1.7M12 16.5v.2', doc: 'M6 3h8l4 4v14H6zM14 3v4h4M9 13l2 2 4-4', coin: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM9 16V8h3.5a2.3 2.3 0 0 1 0 4.6H9M12 12.6l3 3.4', chart: 'M4 4v16h16M8 16v-4M12 16V8M16 16v-6', dl: 'M12 4v11M7 11l5 5 5-5M5 20h14', edit: 'M5 19h3L19 8l-3-3L5 16z', eye: 'M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12zM12 14.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z', plus: 'M12 5v14M5 12h14', swap: 'M7 8h12l-3-3M17 16H5l3 3',
  bell: 'M6 16V11a6 6 0 0 1 12 0v5l2 2H4zM10 21h4', menu: 'M4 7h16M4 12h16M4 17h16', search: 'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM16 16l4.5 4.5'
};
const icon = k => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="${ICON[k]}"/></svg>`;
const ROLES = {
  hrd: ['HRD', 'Ratna Kusumawati', 'Manajer HRD', 'Mengurus absensi, pengajuan, gaji, kontrak, dan rekrutmen.', 'people'],
  dir: ['Direksi', 'Hadi Wibowo', 'Direktur', 'Melihat ringkasan perusahaan, menyetujui kasbon, dan menandatangani kontrak.', 'chart'],
  emp: ['Karyawan', 'Bagas Nugroho', 'Staf IT', 'Absen dengan foto dan GPS, mengajukan cuti, dan melihat slip gaji.', 'cam']
};
/* kunci, label, ikon; string = judul kelompok */
const NAV = {
  hrd: [['hari', 'Beranda', 'home'], ['kabar', 'Pengumuman', 'news'], 'Pengajuan', ['perlu', 'Perlu persetujuan', 'inbox'], ['pengajuan', 'Semua pengajuan', 'doc'], ['klaim', 'Reimburse', 'bill'], 'Absensi', ['kehadiran', 'Rekap absensi', 'table'], ['gps', 'Absen foto GPS', 'pin'], ['jadwal', 'Jadwal shift', 'cal'], 'Payroll', ['gaji', 'Penggajian', 'pay'], ['kasbon', 'Kasbon', 'coin'], 'Karyawan', ['karyawan', 'Data karyawan', 'people'], ['kontrak', 'Kontrak kerja', 'edit'], ['rekrut', 'Rekrutmen', 'hire']],
  dir: [['direksi', 'Dasbor Direksi', 'chart'], ['kabar', 'Pengumuman', 'news'], 'Pengajuan', ['perlu', 'Perlu persetujuan', 'inbox'], 'Payroll', ['gaji', 'Penggajian', 'pay'], ['kasbon', 'Kasbon', 'coin'], 'Karyawan', ['karyawan', 'Data karyawan', 'people'], ['kontrak', 'Kontrak kerja', 'edit'], ['kehadiran', 'Rekap absensi', 'table']],
  emp: [['beranda', 'Beranda', 'home'], ['kabarku', 'Pengumuman', 'news'], 'Kerja harian', ['absen', 'Absen foto GPS', 'cam'], ['jadwalku', 'Jadwal shift', 'cal'], ['ajukan', 'Cuti dan lembur', 'inbox'], 'Gaji dan biaya', ['slip', 'Slip gaji', 'pay'], ['kasbonku', 'Kasbon', 'coin'], ['klaimku', 'Reimburse', 'bill']]
};
const TABS = { hrd: ['hari', 'perlu', 'kehadiran', 'gaji'], dir: ['direksi', 'perlu', 'gaji', 'kontrak'], emp: ['beranda', 'absen', 'ajukan', 'slip'] };
const SHORT = { perlu: 'Persetujuan', kehadiran: 'Absensi', gaji: 'Gaji', absen: 'Absen', ajukan: 'Pengajuan', slip: 'Slip gaji', direksi: 'Dasbor', kontrak: 'Kontrak' };
const VIEWS = { hari: vToday, direksi: vBoss, perlu: vTodo, karyawan: vEmployees, profil: vProfile, kehadiran: vRecap, gps: vGps, jadwal: vRoster, pengajuan: vRequests, klaim: vClaims, kasbon: vLoans, kontrak: vContracts, rekrut: vHiring, kabar: vNews, gaji: vPayroll, beranda: vHome, absen: vClock, jadwalku: vMyRoster, ajukan: vMyRequests, klaimku: vMyClaims, kasbonku: vMyLoans, slip: vMySlip, kabarku: vMyNews };
const myName = () => role === 'emp' ? emp(me).name : ROLES[role][1];
function counts() {
  if (role === 'emp') return {};
  const w = s => s === 'menunggu', loans = state.loans.filter(l => w(l.status)).length, con = state.contracts.filter(c => c.status === 'dir').length;
  if (role === 'dir') return { perlu: loans + con };
  const n = { gps: state.gps.filter(g => g.review === 'tinjau').length, pengajuan: state.requests.filter(r => w(r.status)).length, klaim: state.claims.filter(c => w(c.status)).length };
  return { gps: n.gps, perlu: n.gps + n.pengajuan + n.klaim };
}
/* Semua hal yang menunggu keputusan peran ini, dalam satu daftar. */
function todoList() {
  if (role === 'dir') return state.contracts.filter(c => c.status === 'dir').map(c => `<li>${av(emp(c.emp).name)}<div><b>${esc(emp(c.emp).name)}</b><span>Kontrak ${conRange(c)}</span></div><div class="acts"><button type="button" class="btn s p" data-act="con" data-id="${c.id}" aria-label="Tanda tangani kontrak ${esc(emp(c.emp).name)}">Tanda tangani</button></div></li>`)
    .concat(state.loans.filter(l => l.status === 'menunggu').map(l => `<li>${av(emp(l.emp).name)}<div><b>${esc(emp(l.emp).name)}</b><span>Kasbon ${rp(l.amount)}, ${l.n} cicilan</span><q>${esc(l.reason)}</q></div><div class="acts">${GRIDS.kasbon().acts(l)}</div></li>`));
  return state.gps.filter(g => g.review === 'tinjau').map(g => `<li><img class="face" src="${photoOf(g)}" alt=""><div><b>${esc(emp(g.emp).name)}</b><span>Absen foto ${jarak(meters(state.office, g))} dari kantor</span></div><div class="acts"><button type="button" class="btn s" data-act="gps-view" data-id="${g.id}" aria-label="Periksa absen ${esc(emp(g.emp).name)}">Periksa</button></div></li>`)
    .concat(state.requests.filter(r => r.status === 'menunggu').map(reqRow))
    .concat(state.claims.filter(c => c.status === 'menunggu').map(c => `<li>${av(emp(c.emp).name)}<div><b>${esc(emp(c.emp).name)}</b><span>Reimburse ${rp(c.amount)}</span><q>${esc(c.note)}</q></div><div class="acts">${claimActs(c)}</div></li>`));
}
function vTodo() {
  const l = todoList();
  return head('Perlu persetujuan', l.length ? `${l.length} hal menunggu keputusan Anda.` : '', '', 'Pengajuan') + `<section class="card">${l.length ? `<ul class="rows">${l.join('')}</ul>` : empty('Semua sudah diputuskan', 'Coba peran Karyawan untuk membuat pengajuan baru.')}</section>`;
}
const av = n => `<span class="av" aria-hidden="true">${esc(initials(n))}</span>`;
const stat = (kind, ic, label, value, note, to, extra = '') => `<button type="button" class="stat ${kind}" data-act="go" data-v="${to}"><span class="stat-l"><i>${icon(ic)}</i>${label}</span><b>${value}</b><small>${note}</small>${extra}</button>`;

/* ---------- tabel: cari, saring, urut, halaman ---------- */
const gridUi = k => ui.t[k] = ui.t[k] || { q: '', f: '', s: -1, d: 1, p: 1, n: 10 };
function gridBody(k) {
  const g = GRIDS[k](), u = gridUi(k), q = u.q.trim().toLowerCase();
  let l = g.rows.filter(r => (!q || g.text(r).toLowerCase().includes(q)) && (!u.f || g.filter[2](r, u.f)));
  if (u.s >= 0 && g.cols[u.s]) l = l.slice().sort((a, b) => { const x = g.cols[u.s][2](a), y = g.cols[u.s][2](b); return (typeof x === 'number' ? x - y : String(x).localeCompare(String(y), 'id')) * u.d; });
  if (!l.length) return empty('Tidak ada yang cocok', q || u.f ? 'Ubah kata pencarian atau saringannya.' : 'Belum ada data di sini.');
  const pages = Math.ceil(l.length / u.n); u.p = Math.min(u.p, pages);
  const from = (u.p - 1) * u.n, page = l.slice(from, from + u.n);
  return `<div class="tbl-w"><table class="tbl"><thead><tr>${g.cols.map((c, i) => `<th class="${c[3] || ''}"${u.s === i ? ` aria-sort="${u.d > 0 ? 'ascending' : 'descending'}"` : ''}><button type="button" data-act="sort" data-k="${k}" data-i="${i}">${c[0]}${icon('down')}</button></th>`).join('')}<th><span class="sr">Tindakan</span></th></tr></thead><tbody>${page.map(r => `<tr>${g.cols.map(c => `<td class="${c[3] || ''}">${c[1](r)}</td>`).join('')}<td><div class="acts end">${g.acts(r)}</div></td></tr>`).join('')}</tbody></table></div>
  <div class="pager"><span>${from + 1} sampai ${from + page.length} dari ${l.length}</span>${pages > 1 ? `<div class="acts"><button type="button" class="round" data-act="page" data-k="${k}" data-v="-1" aria-label="Halaman sebelumnya"${u.p === 1 ? ' disabled' : ''}>${icon('side')}</button><span>${u.p} / ${pages}</span><button type="button" class="round" data-act="page" data-k="${k}" data-v="1" aria-label="Halaman berikutnya"${u.p === pages ? ' disabled' : ''}>${icon('next')}</button></div>` : ''}</div>`;
}
function grid(k, title = '') {
  const g = GRIDS[k](), u = gridUi(k);
  return `<section class="card flush"><div class="tools">${title ? `<h2>${title}</h2>` : ''}${g.filter ? `<label><span class="sr">Saring</span><select data-grid-f="${k}">${opts([['', g.filter[0]], ...g.filter[1]], u.f)}</select></label>` : ''}<label class="find">${icon('search')}<span class="sr">Cari di tabel</span><input type="search" data-grid-q="${k}" placeholder="Cari" value="${esc(u.q)}"></label></div><div data-grid="${k}">${gridBody(k)}</div></section>`;
}
const regrid = k => { const b = document.querySelector(`[data-grid="${k}"]`); if (b) b.innerHTML = gridBody(k); };

/* ---------- halaman masuk ---------- */
function vLogin() {
  return `<section class="hero"><div class="brand">${LOGO}<b>HRIS</b><em>Demo</em></div><div><h1>Absensi, pengajuan, dan gaji dalam satu tempat.</h1><p>Coba langsung dengan data contoh PT Contoh Sejahtera. Semua boleh diubah, tidak ada yang disimpan.</p><dl><div><dt>Absensi</dt><dd>Foto wajah dengan titik koordinat GPS dan jarak ke kantor.</dd></div><div><dt>Pengajuan</dt><dd>Cuti, izin, lembur, dan reimburse, dari pengajuan sampai keputusan.</dd></div><div><dt>Gaji</dt><dd>Lembur, BPJS, PPh 21, dan kasbon masuk otomatis ke slip.</dd></div></dl></div><p class="hero-f">Dibuat oleh Prasetyo Utomo. <a href="https://prasetyo44.github.io/Portofolio-V2/">Lihat portofolio</a></p></section>
  <section class="enter"><div><h2>Masuk sebagai siapa?</h2><p>Tidak perlu akun atau kata sandi. Peran bisa diganti kapan saja.</p>${Object.entries(ROLES).map(([k, r]) => `<button type="button" class="pick" data-act="role" data-v="${k}"><i>${icon(r[4])}</i><span><b>${r[0]}</b><small>${r[3]}</small></span>${icon('next')}</button>`).join('')}</div></section>`;
}
const LOGO = '<svg viewBox="0 0 36 36" width="34" height="34" aria-hidden="true"><rect width="36" height="36" rx="10" fill="#F2C230"/><path d="M10 9v18M26 9v18M10 18h16" stroke="#24221F" stroke-width="5" stroke-linecap="round"/></svg>';

function render() {
  document.body.classList.toggle('out', !role);
  $('#login').innerHTML = role ? '' : vLogin();
  if (!role) return;
  if (role === 'emp' && !emp(me)) me = (state.employees[0] || {}).id;
  const n = counts(), total = n.perlu || 0, items = NAV[role].filter(Array.isArray), on = view === 'profil' ? 'karyawan' : view;
  const count = k => n[k] ? `<i>${n[k]}<span class="sr"> perlu diputuskan</span></i>` : '';
  const link = ([k, l, ic]) => `<button type="button" data-act="go" data-v="${k}" title="${l}"${on === k ? ' aria-current="page"' : ''}>${icon(ic)}<span>${l}</span>${count(k)}</button>`;
  $('#demoBar').innerHTML = `<p><b>Ini demo.</b> Silakan ubah apa saja. Tidak ada yang disimpan<span class="m0">, dan data awal kembali saat halaman dimuat ulang</span>.</p><button type="button" data-act="reset"${changes ? '' : ' disabled'}>Kembalikan data awal${changes ? ` (${changes})` : ''}</button>`;
  $('#role').innerHTML = Object.entries(ROLES).map(([k, r]) => `<button type="button" data-act="role" data-v="${k}" aria-pressed="${role === k}">${r[0]}</button>`).join('');
  let html = '', open = true;
  NAV[role].forEach(x => { if (Array.isArray(x)) { if (open || on === x[0]) html += link(x); } else { open = !ui.shut.includes(x); html += `<h2><button type="button" data-act="fold" data-v="${x}" aria-expanded="${open}">${x}${icon('down')}</button></h2>`; } });
  $('#nav').innerHTML = html;
  $('#tabs').innerHTML = TABS[role].map(k => { const x = items.find(i => i[0] === k); return link([k, SHORT[k] || x[1], x[2]]); }).join('') + `<button type="button" data-act="menu" aria-expanded="false">${icon('menu')}<span>Menu</span></button>`;
  $('#bell').hidden = role === 'emp'; $('#bell').innerHTML = icon('bell') + (total ? `<i>${total}</i>` : '') + `<span class="sr">${total} hal perlu diputuskan</span>`;
  $('#who').innerHTML = role === 'emp' && !emp(me) ? '' : `${esc(initials(myName()))}<span class="sr">Ganti peran</span>`;
  document.body.classList.remove('menu');
  const act = document.activeElement, lost = act && $('#main').contains(act);
  const wrap = '.matrix-wrap,.board', sx = $(wrap) ? $(wrap).scrollLeft : 0;
  $('#main').innerHTML = role === 'emp' && !emp(me) ? empty('Belum ada karyawan', 'Kembalikan data awal untuk mencoba tampilan karyawan.') : VIEWS[view]();
  if ($(wrap)) $(wrap).scrollLeft = sx;
  if ($('#plot')) drawPlot();
  sizeBars();
  if (lost) $('#main').focus({ preventScroll: true });
  $('#tip').classList.remove('on');
}
function go(v) { if (v !== view) ui.gps = null; view = v; render(); scrollTo(0, 0); if (!role) return; $('#main').focus({ preventScroll: true }); }

/* ---------- HRD: hari ini ---------- */
function vToday() {
  const list = state.employees.map(e => ({ e, a: att(e.id)[TODAY] }));
  const inn = list.filter(x => x.a && x.a.s === 'H'), late = inn.filter(x => isLate(x.e, x.a));
  const none = list.filter(x => !x.a), away = list.filter(x => x.a && x.a.s !== 'H'), work = todoList(), soon = expiring();
  const days = workdays('2026-11-02', '2026-11-17'), tr = days.map(d => state.employees.filter(e => (att(e.id)[d] || {}).s === 'H').length);
  const lo = Math.min(...tr) - 1, hi = Math.max(...tr, lo + 1), line = tr.map((v, i) => `${(i / (tr.length - 1) * 200).toFixed(1)} ${(34 - (v - lo) / (hi - lo) * 28).toFixed(1)}`).join('L');
  return head('Selamat ' + waktu() + ', Ratna', tgl(TODAY, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }) + '. Manajer HRD', `<button type="button" class="btn p" data-act="go" data-v="perlu">${icon('inbox')}Lihat persetujuan</button><button type="button" class="btn" data-act="add">${icon('plus')}Tambah karyawan</button><button type="button" class="btn" data-act="go" data-v="kabar">${icon('news')}Tulis pengumuman</button>`) +
  `<h2 class="sec">Karyawan hari ini</h2><div class="stats">${stat('dark', 'people', 'Hadir', `${inn.length}<sub>/${list.length}</sub>`, late.length ? `${late.length} terlambat` : 'Semua tepat waktu', 'kehadiran', `<svg class="spark" viewBox="0 0 200 38" preserveAspectRatio="none" aria-hidden="true"><path d="M${line}L200 38L0 38z" fill="#F2C230" fill-opacity=".14"/><path d="M${line}" fill="none" stroke="#F2C230" stroke-width="2" vector-effect="non-scaling-stroke"/></svg>`)}${stat('gold', 'ask', 'Belum absen', none.length, none.length ? none.map(x => first(x.e.name)).slice(0, 3).join(', ') + (none.length > 3 ? ` dan ${none.length - 3} lagi` : '') : 'Semua sudah tercatat', 'kehadiran')}${stat('', 'cal', 'Cuti, izin, sakit', away.length, 'Tidak masuk dengan keterangan', 'pengajuan')}${stat('', 'inbox', 'Perlu persetujuan', work.length, work.length ? 'Menunggu keputusan Anda' : 'Semua sudah diputuskan', 'perlu')}</div>
  <section class="night"><div class="night-h"><div><h2>Jam masuk pagi ini</h2><p>Sentuh satu lingkaran untuk melihat atau mengoreksi catatannya.</p></div><div class="legend"><span><i class="k-ok"></i>Tepat waktu</span><span><i class="k-late"></i>Terlambat</span></div><div class="clock"><span>Jam demo</span><b id="clock">${jam(hhmm(nowMin()))}</b></div></div><div id="plot"></div></section>
  <div class="two"><section class="card"><div class="card-h"><h2>Perlu persetujuan</h2>${work.length > 4 ? `<button type="button" class="link" data-act="go" data-v="perlu">Lihat semua (${work.length})</button>` : ''}</div>${work.length ? `<ul class="rows">${work.slice(0, 4).join('')}</ul>` : empty('Semua sudah diputuskan', 'Coba peran Karyawan untuk membuat pengajuan baru.')}</section>
  <div class="stack"><section class="card"><div class="card-h"><h2>Belum absen</h2></div>${none.length ? `<ul class="rows tight">${none.map(({ e }) => `<li>${av(e.name)}<div><b>${esc(e.name)}</b><span>${esc(e.div)}, masuk ${jam(SHIFTS[e.shift].start)}</span></div><button type="button" class="btn s" data-act="clockin" data-id="${e.id}" aria-label="Catat ${esc(e.name)} hadir">Catat hadir</button></li>`).join('')}</ul>` : empty('Semua sudah tercatat', 'Tidak ada yang perlu disusul.')}</section>
  ${soon.length ? `<section class="card"><div class="card-h"><h2>Kontrak segera berakhir</h2></div><ul class="rows tight">${soon.map(c => `<li>${av(emp(c.emp).name)}<div><b>${esc(emp(c.emp).name)}</b><span>${daysTo(c.to)} hari lagi</span></div><button type="button" class="btn s" data-act="con-new" data-id="${c.id}" aria-label="Perpanjang kontrak ${esc(emp(c.emp).name)}">Perpanjang</button></li>`).join('')}</ul></section>` : ''}</div></div>
  <section class="card after"><div class="card-h"><h2>Pengumuman terbaru</h2><button type="button" class="link" data-act="go" data-v="kabar">Kelola</button></div>${state.news.length ? newsRows(state.news.slice(0, 2)) : empty('Belum ada pengumuman', 'Tulis yang pertama dari menu Pengumuman.')}</section>`;
}
const waktu = () => { const h = nowMin() / 60; return h < 11 ? 'pagi' : h < 15 ? 'siang' : h < 18 ? 'sore' : 'malam'; };
function reqRow(r) {
  const e = emp(r.emp);
  return `<li>${av(e.name)}<div><b>${esc(e.name)}</b><span>${esc(reqWhat(r))}</span><q>${esc(r.reason)}</q></div><div class="acts">${r.status === 'menunggu' ? `<button type="button" class="btn s p" data-act="ok" data-id="${r.id}" aria-label="Setujui ${esc(r.type)} ${esc(e.name)}">Setujui</button><button type="button" class="btn s" data-act="no" data-id="${r.id}" aria-label="Tolak ${esc(r.type)} ${esc(e.name)}">Tolak</button>` : `${reqTag(r.status)}<button type="button" class="link" data-act="reopen" data-id="${r.id}">Ubah keputusan</button>`}</div></li>`;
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
GRIDS.karyawan = () => ({
  rows: state.employees, text: e => e.name + ' ' + e.title + ' ' + e.id + ' ' + e.div, filter: ['Semua divisi', DIVISIONS, (e, v) => e.div === v],
  cols: [['Nama', e => `<div class="cell-p">${av(e.name)}<div><b>${esc(e.name)}</b><small>${e.id}</small></div></div>`, e => e.name], ['Divisi', e => esc(e.div) + `<small>${esc(e.title)}</small>`, e => e.div, 'm0'], ['Status kerja', e => `<span class="tag">${e.type}</span>`, e => e.type, 'm0'], ['Cara absen', e => e.field ? 'GPS lapangan' : 'Mesin atau foto GPS', e => e.field ? 1 : 0, 'm1'], ['Sisa cuti', e => balance(e.id) + ' hari', e => balance(e.id), 'n m0'], ['Hari ini', e => tag(code(e, att(e.id)[TODAY])), e => code(e, att(e.id)[TODAY])]],
  acts: e => `<button type="button" class="link" data-act="profile" data-id="${e.id}" aria-label="Lihat ${esc(e.name)}">${icon('eye')}Lihat</button>${role === 'hrd' ? `<button type="button" class="link m0" data-act="edit" data-id="${e.id}" aria-label="Ubah ${esc(e.name)}">${icon('edit')}Ubah</button>` : ''}`
});
function vEmployees() {
  return head('Data karyawan', `${state.employees.length} orang aktif`, role === 'hrd' ? `<button type="button" class="btn p" data-act="add">${icon('plus')}Tambah karyawan</button>` : '', 'Karyawan') + grid('karyawan');
}
function vProfile() {
  const e = emp(ui.id); if (!e) { view = 'karyawan'; return vEmployees(); }
  const p = PERIODS[0], days = workdays(p.from, p.to), c = k => days.filter(d => code(e, att(e.id)[d]) === k).length;
  const y = Math.max(0, new Date(TODAY) - new Date(e.join)) / 31557600e3, con = state.contracts.filter(x => x.emp === e.id), g = state.gps.filter(x => x.emp === e.id), pay = payRows().find(r => r.id === e.id);
  const info = [['Divisi', e.div], ['Jabatan', e.title], ['Status kerja', e.type], ['Mulai kerja', tgl(e.join, { day: 'numeric', month: 'long', year: 'numeric' })], ['Masa kerja', y < 1 ? Math.floor(y * 12) + ' bulan' : Math.floor(y) + ' tahun'], ['Shift tetap', SHIFTS[e.shift].label + ', ' + jam(SHIFTS[e.shift].start)], ['Status pajak', e.ptkp], ['Upah sebulan', rp(e.base + e.allow)]];
  return `<header class="head prof"><div class="cell-p"><span class="av xl" aria-hidden="true">${esc(initials(e.name))}</span><div><div class="crumb"><button type="button" class="link" data-act="go" data-v="karyawan">Data karyawan</button>${icon('next')}${e.id}</div><h1>${esc(e.name)}</h1><p>${esc(e.title)}, ${esc(e.div)}</p></div></div><div class="head-r">${pay ? `<button type="button" class="btn" data-act="slip" data-id="${e.id}">${icon('pay')}Slip November</button>` : ''}${role === 'hrd' ? `<button type="button" class="btn p" data-act="edit" data-id="${e.id}">${icon('edit')}Ubah data</button>` : ''}</div></header>
  <div class="two"><section class="card"><div class="card-h"><h2>Data kerja</h2>${tag(code(e, att(e.id)[TODAY]))}</div><dl class="facts wide-f">${info.map(([k, v]) => `<div><dt>${k}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl></section>
  <section class="card"><div class="card-h"><div><h2>Kehadiran</h2><p>Periode gaji ${p.label}</p></div></div><div class="strip">${days.map(d => { const k = code(e, att(e.id)[d]); return `<span class="c-${k || 0}" data-tip="${tgl(d)}: ${k ? ST[k] : 'belum ada catatan'}">${k}</span>`; }).join('')}</div><p class="sum-l">${c('H') + c('T')} hadir, ${c('T')} terlambat, ${c('C') + c('I') + c('S')} cuti, izin, atau sakit, ${c('A')} alpa. Sisa cuti ${balance(e.id)} hari.</p></section></div>
  <div class="two"><section class="card"><div class="card-h"><h2>Pengajuan</h2></div>${(l => l.length ? `<ul class="rows tight">${l.map(r => `<li><div><b>${esc(reqWhat(r))}</b><q>${esc(r.reason)}</q></div>${reqTag(r.status)}</li>`).join('')}</ul>` : empty('Belum ada pengajuan', 'Cuti, izin, sakit, dan lembur muncul di sini.'))(state.requests.filter(r => r.emp === e.id))}</section>
  <section class="card"><div class="card-h"><h2>Dokumen dan bukti</h2></div>${con.length || g.length ? `<ul class="rows tight">${con.map(x => `<li><div><b>Kontrak ${x.id}</b><span>${conRange(x)}</span></div><button type="button" class="link" data-act="con" data-id="${x.id}">Lihat</button></li>`).join('')}${g.map(x => `<li><img class="face" src="${photoOf(x)}" alt=""><div><b>Absen ${x.dir} ${jam(x.t)}</b><span>${koord(x)}</span></div><button type="button" class="link" data-act="gps-view" data-id="${x.id}">Lihat</button></li>`).join('')}</ul>` : empty('Belum ada dokumen', 'Kontrak dan bukti absen foto muncul di sini.')}</section></div>`;
}

/* ---------- HRD: kehadiran ---------- */
const recDays = workdays('2026-10-16', TODAY);
const dayRows = () => state.employees.map(e => ({ e, a: att(e.id)[ui.day], c: code(e, att(e.id)[ui.day]) }));
GRIDS.rekap = () => ({
  rows: dayRows().filter(r => !ui.st || (r.c || '0') === ui.st), text: r => r.e.name + ' ' + r.e.id + ' ' + r.e.title, filter: ['Semua divisi', DIVISIONS, (r, v) => r.e.div === v],
  cols: [['Karyawan', r => `<div class="cell-p">${av(r.e.name)}<div><b>${esc(r.e.name)}</b><small>${esc(r.e.title)}</small></div></div>`, r => r.e.name], ['Masuk', r => r.a && r.a.in ? `${jam(r.a.in)}<small>${{ gps: 'Foto GPS', manual: 'Dicatat HRD' }[r.a.src] || 'Mesin'}</small>` : '-', r => (r.a && r.a.in) || '99'], ['Pulang', r => r.a && r.a.out ? jam(r.a.out) : '-', r => (r.a && r.a.out) || '99', 'm0'], ['Status', r => tag(r.c), r => r.c], ['Terlambat', r => r.c === 'T' ? mins(r.a.in) - mins(SHIFTS[r.e.shift].start) + ' menit' : '-', r => r.c === 'T' ? mins(r.a.in) - mins(SHIFTS[r.e.shift].start) : 0, 'n m0']],
  acts: r => { const g = state.gps.find(x => x.emp === r.e.id && x.d === ui.day && x.review !== 'tolak'); return (g ? `<button type="button" class="link" data-act="gps-view" data-id="${g.id}" aria-label="Lihat foto dan peta ${esc(r.e.name)}">${icon('pin')}Bukti</button>` : '') + (role === 'hrd' ? `<button type="button" class="link" data-act="cell" data-id="${r.e.id}" data-d="${ui.day}" aria-label="Koreksi ${esc(r.e.name)}">${icon('edit')}Koreksi</button>` : ''); }
});
function vRecap() {
  const seg = `<div class="seg" role="group" aria-label="Tampilan rekap"><button type="button" data-act="mode" data-v="hari" aria-pressed="${ui.mode === 'hari'}">Per tanggal</button><button type="button" data-act="mode" data-v="bulan" aria-pressed="${ui.mode === 'bulan'}">Satu periode</button></div>`;
  if (ui.mode === 'bulan') return vMatrix(seg);
  const i = recDays.indexOf(ui.day), rows = dayRows(), n = k => rows.filter(r => (r.c || '0') === k).length;
  return head('Rekap absensi', '', `<button type="button" class="btn" data-act="csv-day">${icon('dl')}Unduh CSV</button>`, 'Absensi') +
  `<section class="card datebar"><div class="acts">${seg}<button type="button" class="round" data-act="day" data-v="-1" aria-label="Hari kerja sebelumnya"${i <= 0 ? ' disabled' : ''}>${icon('side')}</button><label class="day"><span class="sr">Tanggal</span><select id="day">${opts(recDays.slice().reverse().map(d => [d, tgl(d, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })]), ui.day)}</select></label><button type="button" class="round" data-act="day" data-v="1" aria-label="Hari kerja berikutnya"${i >= recDays.length - 1 ? ' disabled' : ''}>${icon('next')}</button>${ui.day !== TODAY ? '<button type="button" class="link" data-act="day" data-v="0">Hari ini</button>' : ''}</div>
  <div class="chips">${[['', 'Semua', rows.length], ...Object.entries(ST).map(([k, l]) => [k, l, n(k)]), ['0', 'Belum absen', n('0')]].map(([k, l, c]) => `<button type="button" class="chip" data-act="chip" data-v="${k}" aria-pressed="${ui.st === k}">${l}<b>${c}</b></button>`).join('')}</div></section>` + grid('rekap');
}
function vMatrix(seg) {
  const p = PERIODS.find(x => x.id === ui.period), days = workdays(p.from, p.to < TODAY ? p.to : TODAY);
  const locked = state.closed[p.id];
  return head('Rekap absensi', `${tgl(p.from, { day: 'numeric', month: 'long' })} sampai ${tgl(p.to, { day: 'numeric', month: 'long' })}. ${locked ? 'Periode ini terkunci karena gajinya sudah ditutup.' : 'Klik satu kotak untuk mengubah catatannya.'}`, `${seg}<label><span class="sr">Periode</span><select id="period">${opts(PERIODS.map(x => [x.id, 'Periode ' + x.label]), ui.period)}</select></label><button type="button" class="btn" data-act="csv-att">Unduh CSV</button>`) +
  `<div class="legend pad">${Object.entries(ST).map(([k, v]) => `<span><i class="c-${k}">${k}</i>${v}</span>`).join('')}</div>
  <section class="card flush matrix-wrap" tabindex="0" role="region" aria-label="Tabel kehadiran"><table class="matrix"><thead><tr><th>Karyawan</th>${days.map(d => `<th${d === TODAY ? ' class="today"' : ''}><span>${tgl(d, { weekday: 'short' })}</span>${tgl(d, { day: 'numeric' })}</th>`).join('')}<th>Hadir</th><th>Telat</th></tr></thead><tbody>${state.employees.map(e => {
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
GRIDS.pengajuan = () => ({
  rows: state.requests.slice().reverse(), text: r => emp(r.emp).name + ' ' + r.type + ' ' + r.reason, filter: ['Semua status', [['menunggu', 'Menunggu'], ['disetujui', 'Disetujui'], ['ditolak', 'Ditolak']], (r, v) => r.status === v],
  cols: [['Karyawan', r => `<div class="cell-p">${av(emp(r.emp).name)}<div><b>${esc(emp(r.emp).name)}</b><small>${esc(emp(r.emp).title)}</small></div></div>`, r => emp(r.emp).name], ['Pengajuan', r => esc(reqWhat(r)) + `<small>${esc(r.reason)}</small>`, r => r.type, 'm0'], ['Tanggal', r => tgl(r.from), r => r.from, 'm0'], ['Status', r => reqTag(r.status), r => r.status]],
  acts: r => r.status === 'menunggu' ? `<button type="button" class="btn s p" data-act="ok" data-id="${r.id}" aria-label="Setujui ${esc(r.type)} ${esc(emp(r.emp).name)}">Setujui</button><button type="button" class="btn s" data-act="no" data-id="${r.id}" aria-label="Tolak ${esc(r.type)} ${esc(emp(r.emp).name)}">Tolak</button>` : `<button type="button" class="link" data-act="reopen" data-id="${r.id}" aria-label="Ubah keputusan ${esc(r.type)} ${esc(emp(r.emp).name)}">Ubah keputusan</button>`
});
function vRequests() { return head('Semua pengajuan', 'Cuti, izin, sakit, dan lembur. Persetujuan langsung mengubah kehadiran, sisa cuti, dan gaji.', '', 'Pengajuan') + grid('pengajuan'); }

/* ---------- HRD: penggajian ---------- */
function payRows() {
  const p = PERIODS[0];
  return state.closed[p.id] || state.employees.filter(e => e.join <= p.to).map(e => computePay(e, p, att(e.id), state.requests, state.loans));
}
const stat2 = (k, l, v, n) => `<div class="stat money ${k}"><span class="stat-l">${l}</span><b>${v}</b><small>${n}</small></div>`;
GRIDS.slip = () => ({
  rows: payRows(), text: r => r.name + ' ' + r.title, filter: ['Semua divisi', DIVISIONS, (r, v) => r.div === v],
  cols: [['Karyawan', r => `<b>${esc(r.name)}</b><small>${esc(r.title)}</small>`, r => r.name], ['Gaji dan tunjangan', r => rp(r.base + r.allow), r => r.base + r.allow, 'n m0'], ['Lembur', r => r.otPay ? rp(r.otPay) + `<small>${r.otHours} jam</small>` : '-', r => r.otPay, 'n m0'], ['BPJS dan PPh 21', r => rp(r.jht + r.jp + r.kes + r.tax), r => r.jht + r.jp + r.kes + r.tax, 'n m1'], ['Alpa dan kasbon', r => r.cut + r.kasbon ? rp(r.cut + r.kasbon) : '-', r => r.cut + r.kasbon, 'n m1'], ['Diterima', r => `<b>${rp(r.net)}</b>`, r => r.net, 'n']],
  acts: r => `<button type="button" class="link" data-act="slip" data-id="${r.id}" aria-label="Lihat slip ${esc(r.name)}">${icon('eye')}Slip</button>`
});
function vPayroll() {
  const p = PERIODS[0], rows = payRows(), closed = !!state.closed[p.id], sum = k => rows.reduce((n, r) => n + r[k], 0);
  const pend = role === 'dir' ? 0 : state.requests.filter(r => r.status === 'menunggu' && r.from <= p.to && r.to >= p.from).length;
  return head('Gaji ' + p.label, `Dihitung dari kehadiran ${tgl(p.from)} sampai ${tgl(p.to)}, dibayar ${tgl(p.pay)}. ${closed ? 'Sudah ditutup.' : 'Masih draf.'}`,
    `<button type="button" class="btn" data-act="csv-pay">Unduh CSV</button><button type="button" class="btn ${closed ? '' : 'p'}" data-act="${closed ? 'open-pay' : 'close-pay'}">${closed ? 'Buka lagi' : 'Tutup dan terbitkan slip'}</button>`, 'Payroll') +
  (pend && !closed ? `<p class="note">${pend} pengajuan di periode ini belum diputuskan dan bisa mengubah hitungan. <button type="button" class="link" data-act="pend">Putuskan sekarang</button></p>` : '') +
  `<div class="stats">${stat2('gold', 'Total transfer', rp(sum('net')), `${rows.length} karyawan`)}${stat2('', 'Total pendapatan', rp(sum('gross')), `Termasuk lembur ${rp(sum('otPay'))}`)}${stat2('', 'PPh 21', rp(sum('tax')), 'Tarif TER bulanan')}${stat2('', 'Potongan lain', rp(sum('deduct') - sum('tax')), `BPJS, alpa, dan kasbon ${rp(sum('kasbon'))}`)}</div>` + grid('slip', 'Slip gaji') + `
  <p class="fine">Contoh perhitungan: lembur 1/173 upah sebulan, iuran BPJS bagian karyawan, dan PPh 21 tarif TER. Aturan bisa disesuaikan dengan kebijakan perusahaan.</p>`;
}
function slipHTML(r, draft) {
  const p = PERIODS[0], ln = (l, v, note = '') => `<tr><td>${l}${note ? `<small>${note}</small>` : ''}</td><td class="n">${rp(v)}</td></tr>`;
  return `<div class="slip"><div class="slip-h"><div><b>PT Contoh Sejahtera</b><span>Slip gaji ${p.label}${draft ? ' (draf)' : ''}</span></div><div><b>${esc(r.name)}</b><span>${esc(r.title)}, ${r.id}, ${r.ptkp}</span></div></div>
  <table><tbody><tr class="sec"><th colspan="2">Pendapatan</th></tr>${ln('Gaji pokok', r.base)}${ln('Tunjangan tetap', r.allow)}${r.otPay ? ln('Lembur', r.otPay, r.otHours + ' jam') : ''}
  <tr class="sec"><th colspan="2">Potongan</th></tr>${r.cut ? ln('Tidak hadir tanpa keterangan', r.cut, r.alpa + ' hari') : ''}${r.kasbon ? ln('Cicilan kasbon', r.kasbon) : ''}${ln('BPJS JHT', r.jht, '2%')}${ln('BPJS Jaminan Pensiun', r.jp, '1%')}${ln('BPJS Kesehatan', r.kes, '1%')}${ln('PPh 21', r.tax, `TER ${String(r.rate).replace('.', ',')}% dari ${rp(r.taxable)}`)}</tbody>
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
  const e = emp(me), s = SHIFTS[e.shift], l = myNews().slice(0, 2), p = PERIODS[0], closed = state.closed[p.id];
  const here = workdays(p.from, TODAY).filter(d => (att(me)[d] || {}).s === 'H'), late = here.filter(d => isLate(e, att(me)[d])).length;
  const wait = state.requests.filter(r => r.emp === me && r.status === 'menunggu').length + state.claims.filter(c => c.emp === me && c.status === 'menunggu').length + state.loans.filter(x => x.emp === me && x.status === 'menunggu').length;
  return head('Selamat ' + waktu() + ', ' + esc(first(e.name)), `${esc(e.title)}, masuk pukul ${jam(s.start)} sampai ${jam(s.end)}`, picker()) + state.contracts.filter(c => c.emp === me && c.status === 'emp').map(c => `<div class="note sign"><span>Kontrak kerja Anda menunggu tanda tangan.</span><button type="button" class="btn s p" data-act="con" data-id="${c.id}">Tanda tangani</button></div>`).join('') + punch() +
  `<h2 class="sec">Ringkasan saya</h2><div class="stats">${stat('gold', 'cal', 'Sisa cuti', balance(me), 'Dari jatah 12 hari tahun ini', 'ajukan')}${stat('', 'table', 'Hadir', here.length, `Hari, sejak ${tgl(p.from)}${late ? `, ${late} terlambat` : ''}`, 'absen')}${stat('', 'inbox', 'Pengajuan diproses', wait, wait ? 'Menunggu keputusan' : 'Tidak ada yang menunggu', 'ajukan')}${stat('', 'pay', 'Slip November', closed ? 'Terbit' : 'Draf', closed ? 'Sudah bisa dibuka' : 'Terbit setelah HRD menutup gaji', 'slip')}</div>
  <div class="two even"><section class="card"><div class="card-h"><h2>Kehadiran terakhir</h2><button type="button" class="link" data-act="go" data-v="absen">Lihat semua</button></div>${riwayat(4)}</section>
  <section class="card"><div class="card-h"><h2>Pengumuman</h2></div>${l.length ? newsRows(l) : empty('Belum ada pengumuman', 'Kabar dari HRD muncul di sini.')}</section></div>`;
}
function vClock() {
  return head('Absen foto GPS', emp(me).field ? 'Anda bertugas di lapangan, jadi bisa absen dari mana saja.' : `Absen di dalam radius ${state.office.r} m dari kantor langsung diterima.`, picker()) + punch() + `<section class="card after"><div class="card-h"><h2>Riwayat kehadiran</h2></div>${riwayat(10)}</section>`;
}
function vMyRequests() {
  const l = state.requests.filter(r => r.emp === me).reverse();
  return head('Cuti dan lembur', `Sisa cuti ${balance(me)} hari`, picker()) +
  `<div class="two"><section class="card"><div class="card-h"><h2>Buat pengajuan</h2></div><form id="fReq" novalidate>
  <label>Jenis<select name="type" id="rType">${opts(['Cuti', 'Izin', 'Sakit', 'Lembur'])}</select></label>
  <div class="pair"><label><span id="fromL">Mulai</span><input type="date" name="from" value="2026-11-30" min="2026-10-16" max="2026-12-31" required></label><label id="toW">Sampai<input type="date" name="to" value="2026-11-30" min="2026-10-16" max="2026-12-31" required></label><label id="hrW" hidden>Lama (jam)<input type="number" name="hours" min="1" max="4" value="2"></label></div>
  <label>Alasan<input name="reason" maxlength="120" required placeholder="Contoh: acara keluarga"></label><p class="err" role="alert"></p><button class="btn p">Kirim pengajuan</button></form></section>
  <section class="card"><div class="card-h"><h2>Riwayat</h2></div>${l.length ? `<ul class="rows">${l.map(r => `<li><div><b>${esc(reqWhat(r))}</b><q>${esc(r.reason)}</q></div>${reqTag(r.status)}</li>`).join('')}</ul>` : empty('Belum ada pengajuan', 'Isi formulir ini, lalu pindah ke tampilan HRD untuk menyetujuinya.')}</section></div>`;
}
function vMySlip() {
  const c = state.closed[PERIODS[0].id], r = c && c.find(x => x.id === me);
  return head('Slip gaji', PERIODS[0].label, picker()) + (r ? `<section class="card">${slipHTML(r)}<button type="button" class="btn" data-act="print">Cetak atau simpan PDF</button></section>` :
    `<section class="card">${empty(c ? 'Tidak ada slip untuk periode ini' : 'Slip November belum terbit', c ? 'Karyawan ini belum bekerja di periode November.' : 'Slip muncul setelah HRD menutup periode gaji.')}${c ? '' : '<div class="center"><button type="button" class="btn" data-act="to-pay">Buka Penggajian sebagai HRD</button></div>'}</section>`);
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
  const e = id ? emp(id) : { name: '', div: 'Produksi', title: '', shift: 'pagi', base: 5300000, allow: 300000, ptkp: 'TK/0', type: 'Kontrak', join: TODAY, ...pre };
  openDlg(id ? 'Ubah karyawan' : 'Tambah karyawan', `<form id="fEmp" data-id="${id || ''}" data-cand="${(pre && pre.cand) || ''}" novalidate>
  <label>Nama lengkap<input name="name" maxlength="60" required value="${esc(e.name)}"></label>
  <div class="pair"><label>Jabatan<input name="title" maxlength="50" required value="${esc(e.title)}"></label><label>Divisi<select name="div">${opts(DIVISIONS, e.div)}</select></label></div>
  <div class="pair"><label>Shift<select name="shift">${opts(Object.entries(SHIFTS).map(([k, s]) => [k, `${s.label}, ${jam(s.start)} sampai ${jam(s.end)}`]), e.shift)}</select></label><label>Mulai kerja<input type="date" name="join" required max="2026-12-31" value="${e.join}"></label></div>
  <div class="pair"><label>Gaji pokok (Rp)<input type="number" name="base" min="0" max="1000000000" step="1" required value="${e.base}"></label><label>Tunjangan tetap (Rp)<input type="number" name="allow" min="0" max="1000000000" step="1" required value="${e.allow}"></label></div>
  <div class="pair"><label>Status kerja<select name="type">${opts(['Tetap', 'Kontrak'], e.type)}</select></label><label>Status pajak (PTKP)<select name="ptkp">${opts(Object.keys(PTKP), e.ptkp)}</select></label></div>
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

/* ---------- pencarian cepat ---------- */
function quickList(q) {
  q = q.trim().toLowerCase();
  const m = NAV[role].filter(x => Array.isArray(x) && (!q || x[1].toLowerCase().includes(q))).slice(0, q ? 5 : 6), p = role === 'emp' || !q ? [] : state.employees.filter(e => (e.name + ' ' + e.title + ' ' + e.id).toLowerCase().includes(q)).slice(0, 6);
  if (!m.length && !p.length) return empty('Tidak ditemukan', 'Coba nama karyawan, jabatan, atau nama menu.');
  return (p.length ? `<h3>Karyawan</h3>${p.map(e => `<button type="button" data-act="profile" data-id="${e.id}">${av(e.name)}<span><b>${esc(e.name)}</b><small>${esc(e.title)}</small></span></button>`).join('')}` : '') + (m.length ? `<h3>Menu</h3>${m.map(x => `<button type="button" data-act="jump" data-v="${x[0]}">${icon(x[2])}<span>${x[1]}</span></button>`).join('')}` : '');
}
function openQuick() {
  openDlg('Cari', `<input type="search" id="quick" autocomplete="off" aria-label="Cari" placeholder="${role === 'emp' ? 'Nama menu' : 'Nama karyawan atau menu'}"><div id="quickL" class="quick">${quickList('')}</div>`);
  $('#quick').focus();
}
document.addEventListener('keydown', ev => {
  if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === 'k' && role) { ev.preventDefault(); openQuick(); }
  if (dlg.open && $('#quick')) {
    const l = [...document.querySelectorAll('#quickL button')], i = l.indexOf(document.activeElement);
    if (ev.key === 'ArrowDown') { ev.preventDefault(); (l[i + 1] || l[0] || $('#quick')).focus(); }
    if (ev.key === 'ArrowUp') { ev.preventDefault(); (l[i - 1] || $('#quick')).focus(); }
    if (ev.key === 'Enter' && document.activeElement.id === 'quick' && l[0]) { ev.preventDefault(); l[0].click(); }
  }
});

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
  ...GPS_ACT, ...PAGE_ACT, ...BOSS_ACT,
  sort: b => { const u = gridUi(b.dataset.k), i = +b.dataset.i; u.d = u.s === i ? -u.d : 1; u.s = i; u.p = 1; regrid(b.dataset.k); const n = document.querySelector(`[data-act="sort"][data-k="${b.dataset.k}"][data-i="${i}"]`); if (n) n.focus({ preventScroll: true }); },
  page: b => { gridUi(b.dataset.k).p += +b.dataset.v; regrid(b.dataset.k); },
  fold: b => { const v = b.dataset.v; ui.shut = ui.shut.includes(v) ? ui.shut.filter(x => x !== v) : [...ui.shut, v]; render(); const n = document.querySelector(`[data-act="fold"][data-v="${v}"]`); if (n) n.focus(); },
  slim: () => { document.body.classList.toggle('slim'); if ($('#plot')) drawPlot(); },
  profile: b => { ui.id = b.dataset.id; if (dlg.open) dlg.close(); go('profil'); },
  mode: b => { ui.mode = b.dataset.v; render(); }, chip: b => { ui.st = b.dataset.v; render(); },
  day: b => { const n = +b.dataset.v; ui.day = n ? recDays[Math.max(0, Math.min(recDays.length - 1, recDays.indexOf(ui.day) + n))] : TODAY; render(); },
  quick: () => openQuick(), jump: b => { dlg.close(); go(b.dataset.v); },
  who: () => openDlg('Ganti peran', `<div class="picks">${Object.entries(ROLES).map(([k, r]) => `<button type="button" class="pick" data-act="role" data-v="${k}"${role === k ? ' aria-current="true"' : ''}><i>${icon(r[4])}</i><span><b>${r[0]}</b><small>${r[1]}, ${r[2]}</small></span></button>`).join('')}</div><div class="dlg-f"><button type="button" class="btn" data-act="logout">Kembali ke halaman masuk</button></div>`),
  logout: () => { dlg.close(); role = null; render(); scrollTo(0, 0); },
  'csv-day': () => csv(`absensi-${ui.day}.csv`, [['Nomor', 'Nama', 'Divisi', 'Masuk', 'Pulang', 'Status'], ...dayRows().map(r => [r.e.id, r.e.name, r.e.div, (r.a && r.a.in) || '', (r.a && r.a.out) || '', r.c ? ST[r.c] : 'Belum absen'])]),
  menu: () => { document.body.classList.toggle('menu'); $('#tabs [data-act=menu]').setAttribute('aria-expanded', document.body.classList.contains('menu')); },
  skip: () => { skip += mins(SHIFTS[emp(me).shift].end) + 4 - nowMin(); render(); toast('Jam demo dimajukan ke jam pulang.'); },
  bell: () => go('perlu'),
  undo, reset: () => reset(), go: b => go(b.dataset.v),
  role: b => { if (dlg.open) dlg.close(); role = b.dataset.v; go(NAV[role][0][0]); },
  ok: b => decide(b.dataset.id, true), no: b => decide(b.dataset.id, false), reopen: b => reopenRequest(b.dataset.id),
  clockin: b => clockIn(b.dataset.id), cell: b => dlgCell(b.dataset.id, b.dataset.d),
  add: () => dlgEmployee(), edit: b => dlgEmployee(b.dataset.id), close: () => dlg.close(),
  del: b => {
    const id = b.dataset.id, n = emp(id).name; dlg.close();
    commit(`${n} dihapus.`, () => {
      state.employees = state.employees.filter(e => e.id !== id);
      ['requests', 'gps', 'claims', 'loans', 'contracts'].forEach(k => { state[k] = state[k].filter(r => r.emp !== id); });
      delete state.attendance[id];
    });
  },
  pend: () => go('perlu'),
  slip: b => openDlg('Slip gaji', slipHTML(payRows().find(r => r.id === b.dataset.id), !state.closed[PERIODS[0].id]) + '<div class="dlg-f"><button type="button" class="btn" data-act="print">Cetak atau simpan PDF</button></div>', true),
  print: () => window.print(),
  'close-pay': () => { const rows = payRows(); commit('Gaji November ditutup. Slip sudah terbit untuk karyawan.', () => { state.closed[PERIODS[0].id] = rows; }); },
  'open-pay': () => commit('Gaji November dibuka lagi sebagai draf.', () => { delete state.closed[PERIODS[0].id]; }),
  'to-pay': () => { role = 'hrd'; go('gaji'); },
  'csv-pay': () => csv('gaji-november-2026.csv', [['Nomor', 'Nama', 'Divisi', 'Gaji pokok', 'Tunjangan', 'Lembur', 'Potongan alpa', 'JHT', 'JP', 'BPJS Kesehatan', 'PPh 21', 'Kasbon', 'Diterima'], ...payRows().map(r => [r.id, r.name, r.div, r.base, r.allow, r.otPay, r.cut, r.jht, r.jp, r.kes, r.tax, r.kasbon, r.net])]),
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
  const k = ev.target.dataset.gridQ;
  if (k) { const u = gridUi(k); u.q = ev.target.value; u.p = 1; regrid(k); }
  if (ev.target.id === 'quick') $('#quickL').innerHTML = quickList(ev.target.value);
});
document.addEventListener('change', ev => {
  const t = ev.target;
  if (t.dataset.gridF) { const u = gridUi(t.dataset.gridF); u.f = t.value; u.p = 1; regrid(t.dataset.gridF); }
  if (t.id === 'day') { ui.day = t.value; render(); }
  if (t.id === 'period') { ui.period = t.value; render(); }
  if (t.id === 'me') { me = t.value; render(); }
  if (t.id === 'cS') $('#cT').hidden = t.value !== 'H';
  if (t.id === 'rType') { const ot = t.value === 'Lembur'; $('#toW').hidden = ot; $('#hrW').hidden = !ot; $('#fromL').textContent = ot ? 'Tanggal' : 'Mulai'; }
});
document.addEventListener('submit', ev => {
  ev.preventDefault();
  const f = ev.target, v = Object.fromEntries(new FormData(f)), fail = m => { $('.err', f).textContent = m; };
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
    ui.t.karyawan = null; view = 'karyawan';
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

reset(true);
const ask = new URLSearchParams(location.search).get('peran');
if (ROLES[ask]) ACT.role({ dataset: { v: ask } }); else render();
