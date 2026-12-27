'use strict';
/* Dasbor Direksi, kasbon, dan kontrak kerja. */

const juta = n => (n / 1e6).toLocaleString('id-ID', { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + ' jt';
const persen = n => n == null ? '-' : n.toLocaleString('id-ID', { maximumFractionDigits: 1 }) + '%';

/* ---------- dasbor direksi ---------- */
function attendanceBy(p) {
  const days = workdays(p.from, p.to), by = {};
  state.employees.forEach(e => days.forEach(d => {
    const a = att(e.id)[d]; if (!a) return;
    const r = by[e.div] = by[e.div] || { name: e.div, H: 0, T: 0, A: 0, m: 0 };
    if (a.s === 'H') r.H++; if (a.s === 'A') r.A++;
    if (isLate(e, a)) { r.T++; r.m += mins(a.in) - mins(SHIFTS[e.shift].start); }
  }));
  const l = Object.values(by).map(r => ({ ...r, rate: r.H ? (r.H - r.T) / r.H * 100 : null })).sort((a, b) => (a.rate ?? 101) - (b.rate ?? 101));
  const all = l.reduce((s, r) => ({ H: s.H + r.H, T: s.T + r.T, A: s.A + r.A, m: s.m + r.m }), { H: 0, T: 0, A: 0, m: 0 });
  return { l, all, rate: all.H ? (all.H - all.T) / all.H * 100 : null };
}
function vBoss() {
  const p = PERIODS[0], rows = payRows(), sum = k => rows.reduce((n, r) => n + r[k], 0), at = attendanceBy(p);
  const trend = [...state.payHistory, { m: 'Nov', v: sum('gross') }], max = Math.max(...trend.map(t => t.v), 1);
  const today = state.employees.map(e => att(e.id)[TODAY]), here = today.filter(a => a && a.s === 'H').length;
  const kontrak = state.employees.filter(e => e.type === 'Kontrak').length, soon = expiring();
  const bpjs = rows.reduce((n, r) => { const w = r.wage || 0; return n + w * (.037 + JKK + JKM) + Math.min(w, CAP_JP) * .02 + Math.min(w, CAP_KES) * KES_CO; }, 0);
  const top = rows.filter(r => r.otPay).sort((a, b) => b.otPay - a.otPay).slice(0, 5), work = todoList();
  return head('Dasbor Direksi', `Ringkasan perusahaan untuk periode gaji ${p.label}.`, '<button type="button" class="btn" data-act="go" data-v="gaji">' + icon('pay') + 'Buka penggajian</button>') +
  `<div class="stats">${stat('dark', 'people', 'Karyawan aktif', state.employees.length, `${state.employees.length - kontrak} tetap, ${kontrak} kontrak`, 'karyawan')}${stat('gold', 'pay', 'Biaya tenaga kerja', juta(sum('gross') - sum('cut') + bpjs), 'Gaji kotor dan BPJS perusahaan', 'gaji')}${stat('', 'check', 'Tepat waktu', persen(at.rate), `${at.all.T} kali terlambat, total ${at.all.m} menit`, 'kehadiran')}${stat('', 'table', 'Hadir hari ini', here, `Dari ${state.employees.length} karyawan`, 'kehadiran')}</div>
  <div class="two even"><section class="card"><div class="card-h"><div><h2>Gaji kotor 6 bulan terakhir</h2><p>Dalam juta rupiah, sebelum potongan.</p></div></div><div class="bars">${trend.map((t, i) => `<div class="bar-c${i === trend.length - 1 ? ' now-b' : ''}" tabindex="0" data-tip="${t.m} 2026: ${rp(t.v)}"><b>${juta(t.v).replace(' jt', '')}</b><span class="bar-f" data-h="${Math.round(t.v / max * 100)}"></span><small>${t.m}</small></div>`).join('')}</div></section>
  <section class="card"><div class="card-h"><div><h2>Tepat waktu per divisi</h2><p>Yang paling perlu perhatian ada di atas.</p></div></div><ul class="hbars">${at.l.map(r => `<li tabindex="0" data-tip="${esc(r.name)}: ${r.H} hari hadir, ${r.T} terlambat, ${r.A} alpa"><span>${esc(r.name)}</span><i><u data-w="${r.rate == null ? 0 : r.rate}"></u></i><b>${persen(r.rate)}</b></li>`).join('')}</ul></section></div>
  <div class="two"><div class="stack"><section class="card"><div class="card-h"><h2>Menunggu keputusan Anda</h2></div>${work.length ? `<ul class="rows">${work.join('')}</ul>` : empty('Semua sudah diputuskan', 'Kasbon dan kontrak baru akan muncul di sini.')}</section>
  <section class="card"><div class="card-h"><h2>Kontrak segera berakhir</h2></div>${soon.length ? `<ul class="rows tight">${soon.map(c => `<li><div><b>${esc(emp(c.emp).name)}</b><span>Sampai ${tgl(c.to, { day: 'numeric', month: 'long', year: 'numeric' })}</span></div><span class="tag r-menunggu">${daysTo(c.to)} hari lagi</span></li>`).join('')}</ul>` : empty('Tidak ada', 'Kontrak yang berakhir dalam 60 hari muncul di sini.')}</section></div>
  <section class="card"><div class="card-h"><h2>Lembur terbesar</h2></div>${top.length ? `<ul class="rows tight">${top.map(r => `<li><div><b>${esc(r.name)}</b><span>${esc(r.div)}, ${r.otHours} jam</span></div><b>${rp(r.otPay)}</b></li>`).join('')}</ul>` : empty('Belum ada lembur', 'Lembur yang disetujui dihitung di sini.')}</section></div>`;
}
/* CSP melarang atribut style, jadi ukuran batang diisi lewat skrip. */
function sizeBars() {
  document.querySelectorAll('[data-h]').forEach(b => { b.style.height = Math.max(3, b.dataset.h) + '%'; });
  document.querySelectorAll('[data-w]').forEach(b => { b.style.width = b.dataset.w + '%'; });
}

/* ---------- kasbon ---------- */
const LOAN_ST = { menunggu: ['menunggu', 'Menunggu Direksi'], jalan: ['info', 'Sedang dicicil'], lunas: ['disetujui', 'Lunas'], ditolak: ['ditolak', 'Ditolak'] };
const loanPaid = l => l.paid + (l.status === 'jalan' && (state.closed['2026-11'] || []).some(r => r.id === l.emp && r.kasbon) ? 1 : 0);
const loanTag = l => { const [k, t] = LOAN_ST[l.status === 'jalan' && loanPaid(l) >= l.n ? 'lunas' : l.status]; return `<span class="tag r-${k}">${t}</span>`; };
const loanOpen = id => state.loans.some(l => l.emp === id && (l.status === 'menunggu' || (l.status === 'jalan' && loanPaid(l) < l.n)));
GRIDS.kasbon = () => ({
  rows: state.loans, text: l => emp(l.emp).name + ' ' + l.id + ' ' + l.reason, filter: ['Semua status', Object.entries(LOAN_ST).map(([k, v]) => [k, v[1]]), (l, v) => l.status === v],
  cols: [['Nomor', l => `<b>${l.id}</b><small>${tgl(l.date)}</small>`, l => l.id, 'm0'], ['Karyawan', l => `<b>${esc(emp(l.emp).name)}</b><small>${esc(l.reason)}</small>`, l => emp(l.emp).name], ['Pinjaman', l => `${rp(l.amount)}<small>${l.n} kali ${rp(l.amount / l.n)}</small>`, l => l.amount, 'n'], ['Sisa', l => l.status === 'jalan' ? rp(l.amount * (1 - loanPaid(l) / l.n)) : '-', l => l.amount, 'n m0'], ['Status', loanTag, l => l.status]],
  acts: l => l.status === 'menunggu' && role === 'dir' ? `<button type="button" class="btn s p" data-act="loan" data-v="jalan" data-id="${l.id}" aria-label="Setujui kasbon ${esc(emp(l.emp).name)}">Setujui</button><button type="button" class="btn s" data-act="loan" data-v="ditolak" data-id="${l.id}" aria-label="Tolak kasbon ${esc(emp(l.emp).name)}">Tolak</button>` : ''
});
function vLoans() { return head('Kasbon', 'Disetujui Direksi, lalu cicilannya dipotong otomatis dari slip gaji sampai lunas.', '', 'Payroll') + grid('kasbon'); }
function vMyLoans() {
  const l = state.loans.filter(x => x.emp === me).reverse();
  return head('Kasbon', 'Cicilan dipotong otomatis dari slip gaji Anda.', picker()) + `<div class="two"><section class="card"><div class="card-h"><h2>Ajukan kasbon</h2></div><form id="fLoan" novalidate><div class="pair"><label>Jumlah (Rp)<input type="number" name="amount" min="100000" step="50000" placeholder="1000000"></label><label>Dicicil<select name="n">${opts([['1', '1 kali'], ['2', '2 kali'], ['3', '3 kali'], ['4', '4 kali'], ['5', '5 kali']], '2')}</select></label></div><label>Keperluan<input name="reason" maxlength="90" placeholder="Contoh: biaya sekolah anak"></label><p class="err" role="alert"></p><button class="btn p">Ajukan kasbon</button></form></section>
  <section class="card"><div class="card-h"><h2>Riwayat</h2></div>${l.length ? `<ul class="rows">${l.map(x => `<li><div><b>${rp(x.amount)}</b><span>${x.status === 'jalan' ? `Terbayar ${loanPaid(x)} dari ${x.n} cicilan` : `${x.n} kali ${rp(x.amount / x.n)}`}</span><q>${esc(x.reason)}</q></div>${loanTag(x)}</li>`).join('')}</ul>` : empty('Belum pernah kasbon', 'Setelah diajukan, pindah ke peran Direksi untuk menyetujuinya.')}</section></div>`;
}

/* ---------- kontrak kerja ---------- */
const CON_ST = { dir: ['menunggu', 'Menunggu Direksi'], emp: ['menunggu', 'Menunggu karyawan'], aktif: ['disetujui', 'Ditandatangani'] };
const daysTo = d => Math.round((new Date(d + 'T00:00:00Z') - new Date(TODAY + 'T00:00:00Z')) / 864e5);
const expiring = () => state.contracts.filter(c => c.status === 'aktif' && c.to && daysTo(c.to) >= 0 && daysTo(c.to) <= 60 && !state.contracts.some(x => x.emp === c.emp && x.from > c.from)).sort((a, b) => a.to.localeCompare(b.to));
const conTag = c => `<span class="tag r-${CON_ST[c.status][0]}">${CON_ST[c.status][1]}</span>`;
const conRange = c => `${tgl(c.from, { day: 'numeric', month: 'short', year: 'numeric' })} sampai ${c.to ? tgl(c.to, { day: 'numeric', month: 'short', year: 'numeric' }) : 'seterusnya'}`;
GRIDS.kontrak = () => ({
  rows: state.contracts, text: c => emp(c.emp).name + ' ' + c.id, filter: ['Semua status', Object.entries(CON_ST).map(([k, v]) => [k, v[1]]), (c, v) => c.status === v],
  cols: [['Nomor', c => `<b>${c.id}</b><small>${c.to ? 'Kontrak (PKWT)' : 'Tetap (PKWTT)'}</small>`, c => c.id, 'm0'], ['Karyawan', c => `<b>${esc(emp(c.emp).name)}</b><small>${esc(emp(c.emp).title)}</small>`, c => emp(c.emp).name], ['Masa berlaku', c => conRange(c) + (expiring().includes(c) ? `<small class="warn">Berakhir ${daysTo(c.to)} hari lagi</small>` : ''), c => c.to || '9', 'm0'], ['Status', conTag, c => c.status]],
  acts: c => (expiring().includes(c) && role === 'hrd' ? `<button type="button" class="link" data-act="con-new" data-id="${c.id}" aria-label="Perpanjang kontrak ${esc(emp(c.emp).name)}">Perpanjang</button>` : '') + `<button type="button" class="link" data-act="con" data-id="${c.id}" aria-label="Lihat kontrak ${esc(emp(c.emp).name)}">${c.status === 'dir' && role === 'dir' ? 'Tanda tangani' : 'Lihat'}</button>`
});
function vContracts() { return head('Kontrak kerja', 'HRD menyiapkan, Direksi menandatangani, lalu karyawan menandatangani dari akunnya.', '', 'Karyawan') + grid('kontrak'); }
function contractDlg(id) {
  const c = state.contracts.find(x => x.id === id), e = emp(c.emp), sign = (c.status === 'dir' && role === 'dir') || (c.status === 'emp' && role === 'emp' && me === c.emp);
  const box = (l, n, s) => `<div><span>${l}</span>${s ? `<img src="${s}" alt="Tanda tangan ${esc(n)}">` : '<em></em>'}<b>${esc(n)}</b></div>`;
  openDlg('Kontrak kerja', `<div class="paper"><h3>Perjanjian kerja ${c.to ? 'waktu tertentu' : 'waktu tidak tertentu'}</h3><p class="c-no">Nomor ${c.id}</p><p>PT Contoh Sejahtera dan <b>${esc(e.name)}</b> sepakat mengadakan hubungan kerja dengan ketentuan berikut.</p><dl class="facts"><div><dt>Jabatan</dt><dd>${esc(e.title)}</dd></div><div><dt>Divisi</dt><dd>${esc(e.div)}</dd></div><div><dt>Masa berlaku</dt><dd>${conRange(c)}</dd></div><div><dt>Upah sebulan</dt><dd>${rp(e.base + e.allow)}</dd></div></dl><div class="signs">${box('Direksi', 'Hadi Wibowo', c.sigDir)}${box('Karyawan', e.name, c.sigEmp)}</div><p class="fine">Dokumen contoh, tidak berlaku sebagai perjanjian.</p></div>
  ${sign ? `<div class="pad-w"><label id="padL">Tanda tangan di kotak ini</label><canvas id="pad" width="1040" height="230" aria-labelledby="padL"></canvas><p class="err" id="padErr" role="alert"></p><div class="dlg-f"><button type="button" class="btn left" data-act="pad-auto">Pakai nama saya</button><button type="button" class="btn" data-act="pad-clear">Hapus</button><button type="button" class="btn p" data-act="con-sign" data-id="${c.id}">Tanda tangani kontrak</button></div></div>` : ''}`, true);
  if (sign) initPad();
}
let padInk = false;
function initPad() {
  const c = $('#pad'), x = c.getContext('2d'); let on = false; padInk = false;
  x.lineWidth = 5; x.lineCap = x.lineJoin = 'round'; x.strokeStyle = '#1B2A4A'; x.fillStyle = '#1B2A4A';
  const at = ev => { const r = c.getBoundingClientRect(); return [(ev.clientX - r.left) * c.width / r.width, (ev.clientY - r.top) * c.height / r.height]; };
  c.addEventListener('pointerdown', ev => { on = true; try { c.setPointerCapture(ev.pointerId); } catch { /* penunjuk sudah lepas */ } x.beginPath(); x.moveTo(...at(ev)); });
  c.addEventListener('pointermove', ev => { if (on) { x.lineTo(...at(ev)); x.stroke(); padInk = true; $('#padErr').textContent = ''; } });
  ['pointerup', 'pointercancel'].forEach(t => c.addEventListener(t, () => { on = false; }));
}

const BOSS_ACT = {
  loan: b => { const l = state.loans.find(x => x.id === b.dataset.id), v = b.dataset.v; commit(`Kasbon ${first(emp(l.emp).name)} ${v === 'jalan' ? 'disetujui. Cicilan pertama masuk gaji November.' : 'ditolak.'}`, () => { state.loans.find(x => x.id === l.id).status = v; }); },
  con: b => contractDlg(b.dataset.id),
  'con-new': b => {
    const c = state.contracts.find(x => x.id === b.dataset.id), plus = (d, y, n) => { const t = new Date(d + 'T00:00:00Z'); t.setUTCFullYear(t.getUTCFullYear() + y); t.setUTCDate(t.getUTCDate() + n); return t.toISOString().slice(0, 10); };
    commit(`Perpanjangan ${first(emp(c.emp).name)} dikirim ke Direksi.`, () => { const no = Math.max(...state.contracts.map(k => +k.id.slice(-3))) + 1; state.contracts.unshift({ id: 'PK-2026-' + String(no).padStart(3, '0'), emp: c.emp, from: plus(c.to, 0, 1), to: plus(c.to, 1, 0), status: 'dir', sigDir: '', sigEmp: '' }); });
  },
  'pad-clear': () => { const c = $('#pad'); c.getContext('2d').clearRect(0, 0, c.width, c.height); padInk = false; },
  'pad-auto': () => { BOSS_ACT['pad-clear'](); const x = $('#pad').getContext('2d'); x.font = 'italic 110px "Segoe Script","Bradley Hand",cursive'; x.textAlign = 'center'; x.fillText(first(role === 'dir' ? 'Hadi Wibowo' : emp(me).name), 520, 150, 960); padInk = true; },
  'con-sign': b => {
    if (!padInk) return void ($('#padErr').textContent = 'Tanda tangan dulu di kotak, atau pilih "Pakai nama saya".');
    const sig = $('#pad').toDataURL('image/png'), id = b.dataset.id; dlg.close();
    commit(role === 'dir' ? 'Kontrak ditandatangani dan diteruskan ke karyawan.' : 'Kontrak sudah ditandatangani kedua pihak.', () => { const c = state.contracts.find(x => x.id === id); if (c.status === 'dir') { c.sigDir = sig; c.status = 'emp'; } else { c.sigEmp = sig; c.status = 'aktif'; } });
  }
};
PAGE_SUBMIT.fLoan = (v, fail) => {
  const a = Math.round(+v.amount), e = emp(me), n = +v.n, cap = (e.base + e.allow) * .3;
  if (!(a >= 100000)) return fail('Isi jumlah paling sedikit Rp100.000.');
  if (a / n > cap) return fail(`Cicilan paling besar 30% upah, yaitu ${rp(cap)} per bulan. Kurangi jumlahnya atau tambah cicilan.`);
  if (loanOpen(me)) return fail('Masih ada kasbon yang berjalan. Ajukan lagi setelah lunas.');
  if (!v.reason.trim()) return fail('Isi keperluannya.');
  commit('Kasbon terkirim. Pindah ke peran Direksi untuk memutuskannya.', () => state.loans.push({ id: 'KSB-' + String(Math.max(0, ...state.loans.map(l => +l.id.slice(4))) + 1).padStart(3, '0'), emp: me, date: TODAY, amount: a, n, paid: 0, reason: v.reason.trim(), status: 'menunggu' }));
};
