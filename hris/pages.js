'use strict';
const GRIDS = {};                      // definisi tabel per halaman
/* Jadwal shift, reimburse, rekrutmen, dan pengumuman. */

/* ---------- jadwal shift ---------- */
const ROSTER = { P: ['Pagi', '07.00 sampai 15.00'], S: ['Siang', '15.00 sampai 23.00'], M: ['Malam', '23.00 sampai 07.00'], L: ['Libur', ''] };
const WEEKS = [['2026-11-16', 'Minggu ini'], ['2026-11-23', 'Minggu depan']];
const weekDays = from => Array.from({ length: 7 }, (_, i) => { const d = new Date(from + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + i); return d.toISOString().slice(0, 10); });
const shiftOf = (id, d) => (state.roster[id] || {})[d] || (new Date(d + 'T00:00:00Z').getUTCDay() % 6 ? 'P' : 'L');
const crew = () => state.employees.filter(e => e.shift === 'pagi');
function vRoster() {
  const days = weekDays(ui.week), pub = state.published.includes(ui.week), l = crew();
  return head('Jadwal shift', `${tgl(days[0], { day: 'numeric', month: 'long' })} sampai ${tgl(days[6], { day: 'numeric', month: 'long' })}. Klik kotak untuk mengganti shift.`, `<div class="seg" role="group" aria-label="Pilih minggu">${WEEKS.map(([k, t]) => `<button type="button" data-act="week" data-v="${k}" aria-pressed="${ui.week === k}">${t}</button>`).join('')}</div>`, 'Absensi') +
  `<div class="bar"><div class="legend">${Object.entries(ROSTER).map(([k, [n, h]]) => `<span><i class="sq s-${k}">${k}</i>${n}${h ? ' ' + h : ''}</span>`).join('')}</div><div class="acts"><button type="button" class="btn" data-act="rotate">Buat jadwal bergilir</button><button type="button" class="btn p" data-act="publish"${pub ? ' disabled' : ''}>${pub ? 'Sudah diterbitkan' : 'Terbitkan ke karyawan'}</button></div></div>
  <section class="card flush matrix-wrap" tabindex="0" role="region" aria-label="Tabel jadwal shift"><table class="matrix roster"><thead><tr><th>Karyawan</th>${days.map(d => `<th${d === TODAY ? ' class="today"' : ''}><span>${tgl(d, { weekday: 'long' })}</span>${tgl(d)}</th>`).join('')}</tr></thead><tbody>${l.map(e => `<tr><th scope="row">${esc(e.name)}<small>${esc(e.title)}</small></th>${days.map(d => { const s = shiftOf(e.id, d); return `<td><button type="button" class="c s-${s}" data-act="shift" data-id="${e.id}" data-d="${d}" aria-label="${esc(e.name)}, ${tgl(d)}: ${ROSTER[s][0]}">${ROSTER[s][0]}</button></td>`; }).join('')}</tr>`).join('')}</tbody>
  <tfoot><tr><th scope="row">Jumlah bertugas</th>${days.map(d => `<td>${['P', 'S', 'M'].map(k => `<span>${ROSTER[k][0]} ${l.filter(e => shiftOf(e.id, d) === k).length}</span>`).join('')}</td>`).join('')}</tr></tfoot></table></section>`;
}
function vMyRoster() {
  const e = emp(me);
  return head('Jadwal shift', e.shift === 'pagi' ? `${esc(e.title)}, bagian bergilir` : 'Jam kantor tetap', picker()) +
  (e.shift !== 'pagi' ? `<section class="card">${empty('Jam kerja Anda tetap', 'Senin sampai Jumat, 08.00 sampai 17.00. Pilih karyawan Produksi, Gudang, atau QC untuk melihat jadwal bergilir.')}</section>` :
  `<div class="two even">${WEEKS.map(([k, t]) => `<section class="card"><div class="card-h"><h2>${t}</h2></div>${state.published.includes(k) ? `<ul class="rows tight">${weekDays(k).map(d => { const s = shiftOf(me, d); return `<li><div><b>${tgl(d, { weekday: 'long', day: 'numeric', month: 'short' })}</b><span>${ROSTER[s][1] || 'Tidak bertugas'}</span></div><span class="tag s-${s}">${ROSTER[s][0]}</span></li>`; }).join('')}</ul>` : empty('Belum diterbitkan', 'Jadwal muncul setelah HRD menerbitkannya.')}</section>`).join('')}</div>`);
}

/* ---------- reimburse ---------- */
const CLAIM_CAT = ['Transportasi', 'Makan dinas', 'Perlengkapan', 'Kesehatan'];
const CLAIM_ST = { menunggu: ['menunggu', 'Menunggu'], disetujui: ['info', 'Siap dibayar'], dibayar: ['disetujui', 'Dibayar'], ditolak: ['ditolak', 'Ditolak'] };
const claimTag = s => `<span class="tag r-${CLAIM_ST[s][0]}">${CLAIM_ST[s][1]}</span>`;
function claimActs(c) {
  const n = esc(emp(c.emp).name);
  if (c.status === 'menunggu') return `<button type="button" class="btn s p" data-act="claim" data-v="disetujui" data-id="${c.id}" aria-label="Setujui reimburse ${n}">Setujui</button><button type="button" class="btn s" data-act="claim" data-v="ditolak" data-id="${c.id}" aria-label="Tolak reimburse ${n}">Tolak</button>`;
  return claimTag(c.status) + (c.status === 'disetujui' ? `<button type="button" class="btn s" data-act="claim" data-v="dibayar" data-id="${c.id}" aria-label="Tandai reimburse ${n} dibayar">Tandai dibayar</button>` : '');
}
GRIDS.klaim = () => ({
  rows: state.claims, text: c => emp(c.emp).name + ' ' + c.cat + ' ' + c.note, filter: ['Semua status', Object.entries(CLAIM_ST).map(([k, v]) => [k, v[1]]), (c, v) => c.status === v],
  cols: [['Karyawan', c => `<div class="cell-p">${av(emp(c.emp).name)}<div><b>${esc(emp(c.emp).name)}</b><small>${esc(c.cat)}</small></div></div>`, c => emp(c.emp).name], ['Keperluan', c => esc(c.note), c => c.note, 'm0'], ['Tanggal', c => tgl(c.date), c => c.date, 'm0'], ['Jumlah', c => rp(c.amount), c => c.amount, 'n']],
  acts: claimActs
});
function vClaims() {
  const sum = s => state.claims.filter(c => c.status === s).reduce((n, c) => n + c.amount, 0);
  return head('Reimburse', `${rp(sum('menunggu'))} menunggu persetujuan, ${rp(sum('disetujui'))} siap dibayar.`, '', 'Pengajuan') + grid('klaim');
}
function vMyClaims() {
  const l = state.claims.filter(c => c.emp === me).reverse();
  return head('Reimburse', 'Penggantian biaya yang Anda bayar dulu untuk keperluan kantor.', picker()) +
  `<div class="two"><section class="card"><div class="card-h"><h2>Ajukan penggantian</h2></div><form id="fClaim" novalidate><div class="pair"><label>Jenis biaya<select name="cat">${opts(CLAIM_CAT)}</select></label><label>Tanggal<input type="date" name="date" value="${TODAY}" min="2026-10-01" max="${TODAY}"></label></div><label>Jumlah (Rp)<input type="number" name="amount" min="1000" max="50000000" step="1" placeholder="85000"></label><label>Keperluan<input name="note" maxlength="120" placeholder="Contoh: tol dan parkir ke pelanggan"></label><p class="err" role="alert"></p><button class="btn p">Ajukan penggantian</button></form></section>
  <section class="card"><div class="card-h"><h2>Riwayat</h2></div>${l.length ? `<ul class="rows">${l.map(c => `<li><div><b>${rp(c.amount)}</b><span>${esc(c.cat)}, ${tgl(c.date)}</span><q>${esc(c.note)}</q></div>${claimTag(c.status)}</li>`).join('')}</ul>` : empty('Belum ada pengajuan', 'Isi formulir ini untuk mencobanya.')}</section></div>`;
}

/* ---------- rekrutmen ---------- */
const STAGES = ['Lamaran', 'Screening', 'Wawancara', 'Penawaran', 'Diterima'];
function vHiring() {
  const act = state.candidates.filter(c => c.stage < 5);
  return head('Rekrutmen', `${act.length} pelamar aktif. Seret kartu atau pakai tombolnya untuk memindahkan tahap.`, '<button type="button" class="btn p" data-act="cand-add">Tambah pelamar</button>', 'Karyawan') +
  `<div class="board" tabindex="0" role="region" aria-label="Papan rekrutmen">${STAGES.map((s, i) => { const l = act.filter(c => c.stage === i); return `<section class="col" data-stage="${i}" aria-label="${s}"><h2>${s}<span>${l.length}</span></h2>${l.map(c => `<article class="cand" draggable="true" data-id="${c.id}"><b>${esc(c.name)}</b><span>${esc(c.title)}</span><small>${esc(c.note)}</small><div class="acts">${i < 4 ? `<button type="button" class="link" data-act="cand" data-v="${i + 1}" data-id="${c.id}" aria-label="Pindahkan ${esc(c.name)} ke ${STAGES[i + 1]}">Ke ${STAGES[i + 1].toLowerCase()}</button><button type="button" class="link mute" data-act="cand" data-v="5" data-id="${c.id}" aria-label="Tolak ${esc(c.name)}">Tolak</button>` : `<button type="button" class="link" data-act="cand-hire" data-id="${c.id}">Jadikan karyawan</button>`}</div></article>`).join('') || '<p class="none">Kosong</p>'}</section>`; }).join('')}</div>`;
}
function moveCand(id, to) {
  const c = state.candidates.find(x => x.id === id); if (!c || c.stage === to) return;
  commit(to === 5 ? `${c.name} tidak dilanjutkan.` : `${c.name} pindah ke ${STAGES[to].toLowerCase()}.`, () => { state.candidates.find(x => x.id === id).stage = to; });
}
document.addEventListener('dragstart', ev => { const c = ev.target.closest && ev.target.closest('.cand'); if (c) { ev.dataTransfer.setData('text/plain', c.dataset.id); ev.dataTransfer.effectAllowed = 'move'; } });
document.addEventListener('dragover', ev => { const c = ev.target.closest && ev.target.closest('.col'); document.querySelectorAll('.col.over').forEach(x => x !== c && x.classList.remove('over')); if (c) { ev.preventDefault(); c.classList.add('over'); } });
document.addEventListener('drop', ev => { const c = ev.target.closest && ev.target.closest('.col'); if (c) { ev.preventDefault(); c.classList.remove('over'); moveCand(ev.dataTransfer.getData('text/plain'), +c.dataset.stage); } });

/* ---------- pengumuman ---------- */
const newsRows = (l, hr) => `<ul class="rows news">${l.map(n => `<li><div><b>${esc(n.title)}</b><span>${tgl(n.date, { day: 'numeric', month: 'long' })}, untuk ${esc(n.to === 'Semua' ? 'semua karyawan' : 'divisi ' + n.to)}</span><p>${esc(n.body)}</p></div>${hr ? `<button type="button" class="link mute" data-act="news-del" data-id="${n.id}" aria-label="Hapus ${esc(n.title)}">Hapus</button>` : ''}</li>`).join('')}</ul>`;
const myNews = () => state.news.filter(n => n.to === 'Semua' || n.to === emp(me).div);
function vNews() {
  return head('Pengumuman', 'Langsung muncul di beranda karyawan yang dituju.') +
  `<div class="two"><section class="card"><div class="card-h"><h2>Sudah terbit</h2></div>${state.news.length ? newsRows(state.news, true) : empty('Belum ada pengumuman', 'Tulis yang pertama lewat formulir.')}</section><section class="card"><div class="card-h"><h2>Tulis pengumuman</h2></div><form id="fNews" novalidate><label>Judul<input name="title" maxlength="80"></label><label>Isi<textarea name="body" rows="4" maxlength="400"></textarea></label><label>Untuk<select name="to">${opts([['Semua', 'Semua karyawan'], ...DIVISIONS])}</select></label><p class="err" role="alert"></p><button class="btn p">Terbitkan pengumuman</button></form></section></div>`;
}
function vMyNews() {
  const l = myNews();
  return head('Pengumuman', '', picker()) + `<section class="card">${l.length ? newsRows(l) : empty('Belum ada pengumuman', 'Kabar dari HRD muncul di sini.')}</section>`;
}

const PAGE_ACT = {
  week: b => { ui.week = b.dataset.v; render(); },
  shift: b => {
    const { id, d } = b.dataset, k = Object.keys(ROSTER), s = k[(k.indexOf(shiftOf(id, d)) + 1) % 4];
    commit(`${first(emp(id).name)}, ${tgl(d)}: ${ROSTER[s][0].toLowerCase()}.`, () => { (state.roster[id] = state.roster[id] || {})[d] = s; });
    const n = document.querySelector(`.roster [data-id="${id}"][data-d="${d}"]`); if (n) n.focus({ preventScroll: true });
  },
  rotate: () => commit('Jadwal bergilir dibuat: tiga regu, satu shift per regu.', () => crew().forEach((e, i) => weekDays(ui.week).forEach((d, j) => { (state.roster[e.id] = state.roster[e.id] || {})[d] = j > 4 ? 'L' : 'PSM'[(i + (ui.week === WEEKS[1][0] ? 1 : 0)) % 3]; }))),
  publish: () => commit('Jadwal terbit untuk karyawan.', () => { state.published.push(ui.week); }),
  claim: b => { const c = state.claims.find(x => x.id === b.dataset.id), v = b.dataset.v; commit(`Reimburse ${first(emp(c.emp).name)} ${{ disetujui: 'disetujui', ditolak: 'ditolak', dibayar: 'ditandai dibayar' }[v]}.`, () => { state.claims.find(x => x.id === c.id).status = v; }); },
  cand: b => moveCand(b.dataset.id, +b.dataset.v),
  'cand-add': () => openDlg('Tambah pelamar', '<form id="fCand" novalidate><label>Nama lengkap<input name="name" maxlength="60"></label><label>Posisi yang dilamar<input name="title" maxlength="50"></label><label>Catatan<input name="note" maxlength="90" placeholder="Contoh: 3 tahun di bagian gudang"></label><p class="err" role="alert"></p><div class="dlg-f"><button class="btn p">Tambah pelamar</button></div></form>'),
  'cand-hire': b => { const c = state.candidates.find(x => x.id === b.dataset.id); dlgEmployee(null, { name: c.name, title: c.title, cand: c.id }); },
  'news-del': b => commit('Pengumuman dihapus.', () => { state.news = state.news.filter(n => n.id !== b.dataset.id); })
};
const nextId = (l, p) => p + (Math.max(0, ...l.map(x => +x.id.slice(1))) + 1);
const PAGE_SUBMIT = {
  fOffice: submitOffice,
  fClaim: (v, fail) => {
    const n = Math.round(+v.amount);
    if (!(n >= 1000 && n <= 5e7)) return fail('Isi jumlah Rp1.000 sampai Rp50.000.000.');
    if (!v.date || v.date > TODAY || v.date < '2026-10-01') return fail('Isi tanggal 1 Oktober sampai 18 November 2026.');
    if (!v.note.trim()) return fail('Isi keperluannya.');
    commit('Pengajuan terkirim ke HRD.', () => state.claims.push({ id: nextId(state.claims, 'R'), emp: me, date: v.date, cat: v.cat, amount: n, note: v.note.trim(), status: 'menunggu' }));
  },
  fCand: (v, fail) => {
    if (!v.name.trim() || !v.title.trim()) return fail('Isi nama dan posisi yang dilamar.');
    dlg.close(); commit(`${v.name.trim()} masuk ke tahap lamaran.`, () => state.candidates.push({ id: nextId(state.candidates, 'C'), name: v.name.trim(), title: v.title.trim(), note: v.note.trim(), stage: 0 }));
  },
  fNews: (v, fail) => {
    if (!v.title.trim() || !v.body.trim()) return fail('Isi judul dan isi pengumuman.');
    commit('Pengumuman terbit.', () => state.news.unshift({ id: nextId(state.news, 'N'), title: v.title.trim(), body: v.body.trim(), to: v.to, date: TODAY }));
  }
};
