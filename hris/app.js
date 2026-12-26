'use strict';
/* Demo HRIS. State hanya hidup di memori halaman ini: tidak ada server,
   localStorage, cookie, atau permintaan jaringan. Muat ulang = data awal. */

let state, changes, loadedAt, role = 'hrd', view = 'hari', me = 'K015';
let ui = { q: '', div: '', period: '2026-11', req: 'menunggu', pay: '2026-11' };
let undoState = null, toastTimer = 0;

const $ = (s, r = document) => r.querySelector(s);
const esc = v => String(v == null ? '' : v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const rp = n => (n < 0 ? '-' : '') + 'Rp' + Math.abs(Math.round(n)).toLocaleString('id-ID');
const mins = t => { const [h, m] = t.split(':'); return h * 60 + +m; };
const hhmm = m => String(Math.floor(m / 60) % 24).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
const jam = t => t ? t.replace(':', '.') : '';
const tgl = (d, o = { day: 'numeric', month: 'short' }) => new Date(d + 'T00:00:00Z').toLocaleDateString('id-ID', { timeZone: 'UTC', ...o });
const range = r => r.from === r.to ? tgl(r.from) : tgl(r.from) + ' sampai ' + tgl(r.to);
const nowMin = () => CLOCK_START + Math.floor((Date.now() - loadedAt) / 60000);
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
  changes = 0; undoState = null; loadedAt = Date.now();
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

const NAV = {
  hrd: [['hari', 'Hari ini'], ['karyawan', 'Karyawan'], ['kehadiran', 'Kehadiran'], ['pengajuan', 'Pengajuan'], ['gaji', 'Penggajian']],
  emp: [['beranda', 'Beranda'], ['ajukan', 'Pengajuan saya'], ['slip', 'Slip gaji']]
};
const VIEWS = { hari: vToday, karyawan: vEmployees, kehadiran: vMatrix, pengajuan: vRequests, gaji: vPayroll, beranda: vHome, ajukan: vMyRequests, slip: vMySlip };

function render() {
  if (role === 'emp' && !emp(me)) me = (state.employees[0] || {}).id;
  const pending = state.requests.filter(r => r.status === 'menunggu').length;
  $('#demoBar').innerHTML = `<p><b>Ini demo.</b> Silakan ubah apa saja. Tidak ada yang disimpan<span class="m0">, dan data awal kembali saat halaman dimuat ulang</span>.</p><button type="button" data-act="reset"${changes ? '' : ' disabled'}>Kembalikan data awal${changes ? ` (${changes} perubahan)` : ''}</button>`;
  $('#role').innerHTML = `<span id="roleL">Coba sebagai</span><div class="seg" role="group" aria-labelledby="roleL"><button type="button" data-act="role" data-v="hrd" aria-pressed="${role === 'hrd'}">HRD</button><button type="button" data-act="role" data-v="emp" aria-pressed="${role === 'emp'}">Karyawan</button></div>`;
  $('#nav').innerHTML = NAV[role].map(([k, l]) => `<button type="button" data-act="go" data-v="${k}"${view === k ? ' aria-current="page"' : ''}>${l}${k === 'pengajuan' && pending ? `<i>${pending}<span class="sr"> menunggu</span></i>` : ''}</button>`).join('');
  const lost = document.activeElement && $('#main').contains(document.activeElement);
  const sx = $('.matrix-wrap') ? $('.matrix-wrap').scrollLeft : 0;
  $('#main').innerHTML = role === 'emp' && !emp(me) ? empty('Belum ada karyawan', 'Kembalikan data awal untuk mencoba tampilan karyawan.') : VIEWS[view]();
  if ($('.matrix-wrap')) $('.matrix-wrap').scrollLeft = sx;
  const cur = $('#nav [aria-current]'), nav = $('#nav');
  if (cur) nav.scrollLeft = cur.offsetLeft - nav.offsetLeft - (nav.clientWidth - cur.offsetWidth) / 2;
  if ($('#plot')) drawPlot();
  if (lost) $('#main').focus({ preventScroll: true });
  $('#tip').classList.remove('on');
}
function go(v) { view = v; render(); scrollTo(0, 0); $('#main').focus({ preventScroll: true }); }

/* ---------- HRD: hari ini ---------- */
function vToday() {
  const list = state.employees.map(e => ({ e, a: att(e.id)[TODAY] }));
  const inn = list.filter(x => x.a && x.a.s === 'H'), late = inn.filter(x => isLate(x.e, x.a));
  const none = list.filter(x => !x.a), away = list.filter(x => x.a && x.a.s !== 'H');
  const pend = state.requests.filter(r => r.status === 'menunggu');
  return head(tgl(TODAY, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }),
    `${inn.length} dari ${list.length} orang sudah masuk, ${late.length} terlambat, ${away.length} tidak masuk dengan keterangan.`,
    `<div class="clock"><span>Jam demo</span><b id="clock">${jam(hhmm(nowMin()))}</b></div>`) +
  `<section class="panel arrivals"><div class="panel-h"><h2>Jam masuk pagi ini</h2><div class="legend"><span><i class="k-ok"></i>Tepat waktu</span><span><i class="k-late"></i>Terlambat</span></div></div><div id="plot"></div></section>
  <div class="two"><section class="panel"><div class="panel-h"><h2>Perlu keputusan</h2><button type="button" class="link" data-act="go" data-v="pengajuan">Semua pengajuan</button></div>${pend.length ? `<ul class="rows">${pend.map(reqRow).join('')}</ul>` : empty('Semua sudah diputuskan', 'Coba tampilan Karyawan untuk membuat pengajuan baru.')}</section>
  <section class="panel"><div class="panel-h"><h2>Belum absen</h2></div>${none.length ? `<ul class="rows">${none.map(({ e }) => `<li><div><b>${esc(e.name)}</b><span>${esc(e.div)}, masuk pukul ${jam(SHIFTS[e.shift].start)}</span></div><button type="button" class="btn s" data-act="clockin" data-id="${e.id}" aria-label="Catat ${esc(e.name)} hadir">Catat hadir</button></li>`).join('')}</ul>` : empty('Semua sudah tercatat', 'Tidak ada yang perlu disusul pagi ini.')}</section></div>`;
}
function reqRow(r) {
  const e = emp(r.emp);
  return `<li><div><b>${esc(e.name)}</b><span>${esc(reqWhat(r))}</span><q>${esc(r.reason)}</q></div><div class="acts">${r.status === 'menunggu' ? `<button type="button" class="btn s p" data-act="ok" data-id="${r.id}" aria-label="Setujui ${esc(r.type)} ${esc(e.name)}">Setujui</button><button type="button" class="btn s" data-act="no" data-id="${r.id}" aria-label="Tolak ${esc(r.type)} ${esc(e.name)}">Tolak</button>` : `${reqTag(r.status)}<button type="button" class="link" data-act="reopen" data-id="${r.id}">Ubah keputusan</button>`}</div></li>`;
}
function drawPlot() {
  const box = $('#plot'), W = box.clientWidth, small = W < 560, L = small ? 0 : 92, R = 14, D = small ? 22 : 30;
  const ins = state.employees.map(e => ({ e, a: att(e.id)[TODAY] })).filter(x => x.a && x.a.s === 'H' && x.a.in);
  const times = ins.map(x => mins(x.a.in)), t0 = Math.floor(Math.min(390, ...times) / 30) * 30, t1 = Math.ceil(Math.max(510, ...times, nowMin() + 10) / 30) * 30;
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
    add('start', { left: px(sx), top: px(top), height: px(h) });
    pts.forEach(p => {
      const l = isLate(p.e, p.a), b = add('dot' + (l ? ' late' : ''), { left: px(x(mins(p.a.in)) - D / 2), top: px(top + h - 5 - (p.r + 1) * (D + 3) + 3), width: px(D), height: px(D) }, small ? '' : esc(initials(p.e.name)), 'button');
      b.type = 'button'; b.dataset.act = 'cell'; b.dataset.id = p.e.id; b.dataset.d = TODAY;
      b.dataset.tip = `${p.e.name}, ${jam(p.a.in)}${l ? `, terlambat ${mins(p.a.in) - mins(s.start)} menit` : ''}`;
      b.setAttribute('aria-label', b.dataset.tip);
    });
    y = top + h + 6;
  });
  for (let t = t0; t <= t1; t += step) add('tick', { left: px(x(t)), top: px(y) }, jam(hhmm(t)));
  const now = add('now', { left: px(x(Math.min(nowMin(), t1))), top: px(18), height: px(y - 18) }, '<span>Sekarang</span>');
  now.setAttribute('aria-hidden', 'true');
  box.style.height = px(y + 24);
}

/* ---------- HRD: karyawan ---------- */
function vEmployees() {
  return head('Karyawan', `${state.employees.length} orang aktif`, '<button type="button" class="btn p" data-act="add">Tambah karyawan</button>') +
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
  return head('Kehadiran', `${tgl(p.from, { day: 'numeric', month: 'long' })} sampai ${tgl(p.to, { day: 'numeric', month: 'long' })}. ${locked ? 'Periode ini terkunci karena gajinya sudah ditutup.' : 'Klik satu kotak untuk mengubah catatannya.'}`, `<label><span class="sr">Periode</span><select id="period">${opts(PERIODS.map(x => [x.id, 'Periode ' + x.label]), ui.period)}</select></label><button type="button" class="btn" data-act="csv-att">Unduh CSV</button>`) +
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
  return head('Pengajuan', 'Persetujuan langsung mengubah kehadiran, sisa cuti, dan gaji.', `<div class="seg" role="group" aria-label="Saring status">${[['menunggu', 'Menunggu'], ['disetujui', 'Disetujui'], ['ditolak', 'Ditolak'], ['semua', 'Semua']].map(([k, t]) => `<button type="button" data-act="req" data-v="${k}" aria-pressed="${ui.req === k}">${t}</button>`).join('')}</div>`) +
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
function vHome() {
  const e = emp(me), a = att(me)[TODAY], s = SHIFTS[e.shift], c = code(e, a);
  const hist = workdays('2026-11-02', '2026-11-17').reverse().filter(d => att(me)[d]).slice(0, 7);
  return head('Selamat pagi, ' + esc(first(e.name)), `${esc(e.title)}, shift ${s.label.toLowerCase()} pukul ${jam(s.start)} sampai ${jam(s.end)}`, picker()) +
  `<section class="punch"><div><span>${tgl(TODAY, { weekday: 'long', day: 'numeric', month: 'long' })}</span><b id="clock">${jam(hhmm(nowMin()))}</b></div>${!a ? `<button type="button" class="btn big" data-act="clockin" data-id="${me}">Absen masuk</button>` : `<div class="punched">${tag(c)}<p>${a.s === 'H' ? `Masuk pukul ${jam(a.in)}. Absen pulang dibuka pukul ${jam(s.end)}.` : 'Hari ini tidak perlu absen.'}</p></div>`}</section>
  <div class="two"><section class="panel"><div class="panel-h"><h2>Sisa cuti</h2></div><p class="bigline"><b>${balance(me)} hari</b> dari 12 hari tahun ini</p><button type="button" class="btn" data-act="go" data-v="ajukan">Ajukan cuti, izin, atau lembur</button></section>
  <section class="panel"><div class="panel-h"><h2>Kehadiran terakhir</h2></div>${hist.length ? `<ul class="rows tight">${hist.map(d => { const x = att(me)[d]; return `<li><div><b>${tgl(d, { weekday: 'long', day: 'numeric', month: 'short' })}</b><span>${x.in ? jam(x.in) + (x.out ? ' sampai ' + jam(x.out) : '') : 'Tidak masuk'}</span></div>${tag(code(e, x))}</li>`; }).join('')}</ul>` : empty('Belum ada riwayat', 'Catatan muncul setelah hari kerja pertama.')}</section></div>`;
}
function vMyRequests() {
  const l = state.requests.filter(r => r.emp === me).reverse();
  return head('Pengajuan saya', `Sisa cuti ${balance(me)} hari`, picker()) +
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
function openDlg(title, body, wide) {
  dlg.className = wide ? 'wide' : '';
  dlg.innerHTML = `<div class="dlg-h"><h2 id="dlgT">${esc(title)}</h2><button type="button" class="x" data-act="close" aria-label="Tutup">&times;</button></div>${body}`;
  if (!dlg.open) dlg.showModal();
}
function dlgEmployee(id) {
  const e = id ? emp(id) : { name: '', div: 'Produksi', title: '', shift: 'pagi', base: 5300000, allow: 300000, ptkp: 'TK/0', join: TODAY };
  openDlg(id ? 'Ubah karyawan' : 'Tambah karyawan', `<form id="fEmp" data-id="${id || ''}" novalidate>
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
  openDlg(e.name, `<p class="sub">${tgl(d, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}, shift mulai ${jam(SHIFTS[e.shift].start)}</p><form id="fCell" data-id="${id}" data-d="${d}" novalidate>
  <label>Status<select name="s" id="cS">${opts([['H', 'Hadir'], ['C', 'Cuti'], ['S', 'Sakit'], ['I', 'Izin'], ['A', 'Alpa (tanpa keterangan)']], a.s)}</select></label>
  <div class="pair" id="cT"${a.s === 'H' ? '' : ' hidden'}><label>Jam masuk<input type="time" name="in" value="${a.in}"></label><label>Jam pulang<input type="time" name="out" value="${a.out}"></label></div>
  <p class="err" role="alert"></p><div class="dlg-f"><button class="btn p">Simpan catatan</button></div></form>`);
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
      state.requests = state.requests.filter(r => r.emp !== id);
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
  if (f.id === 'fEmp') {
    v.name = v.name.trim(); v.title = v.title.trim();
    if (!v.name || !v.title) return fail('Isi nama dan jabatan.');
    if (!v.join || v.join > '2026-12-31') return fail('Isi tanggal mulai kerja, paling akhir 31 Desember 2026.');
    if (![v.base, v.allow].every(n => n !== '' && +n >= 0 && +n <= 1e9)) return fail('Gaji dan tunjangan harus berupa angka 0 sampai 1 miliar.');
    v.base = Math.round(v.base); v.allow = Math.round(v.allow);
    const id = f.dataset.id; dlg.close();
    if (id) return commit(`Data ${v.name} diperbarui.`, () => Object.assign(emp(id), v));
    ui.q = ''; ui.div = '';
    commit(`${v.name} ditambahkan.`, () => {
      const nid = 'K' + String(Math.max(0, ...state.employees.map(e => +e.id.slice(1))) + 1).padStart(3, '0');
      state.employees.unshift({ id: nid, used: 0, ...v }); state.attendance[nid] = {};
    });
  }
  if (f.id === 'fCell') {
    if (v.s === 'H' && !v.in) return fail('Isi jam masuk.');
    if (v.s === 'H' && v.out && v.out <= v.in) return fail('Jam pulang harus setelah jam masuk.');
    const { id, d } = f.dataset; dlg.close();
    commit(`Kehadiran ${first(emp(id).name)} pada ${tgl(d)} disimpan.`, () => { state.attendance[id][d] = v.s === 'H' ? { s: 'H', in: v.in, out: v.out } : { s: v.s, in: '', out: '' }; });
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
