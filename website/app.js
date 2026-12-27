'use strict';
/* Website demo tanpa server. Semua perubahan hanya ada di memori tab ini. */
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const rp = n => 'Rp' + Math.round(n).toLocaleString('id-ID');
const num = n => (+n).toLocaleString('id-ID', { maximumFractionDigits: 1 });
const color = id => COLORS.find(c => c.id === id) || COLORS[0];
const still = matchMedia('(prefers-reduced-motion: reduce)');

let state, list, ui;
function reset() {
  state = structuredClone(SEED); list = [];
  ui = { cat: '', hue: null, size: 0, room: 'tamu', surf: 'wall', set: { wall: 'kuning', side: 'pandan', trim: 'surau' }, calc: { w: 12, h: 3, doors: 1, wins: 2, coats: 2, prod: 'serambi' }, tab: 'merek' };
}
const prod = id => state.products.find(p => p.id === id);
const shown = () => state.products.filter(p => p.show);
const brand = () => state.brand.name.trim() || 'Nama usaha';

/* ---------- warna ---------- */
const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const lum = h => rgb(h).map(v => { v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }).reduce((s, v, i) => s + v * [.2126, .7152, .0722][i], 0);
const DARK = '#1D2125';
function ink(h) { const l = lum(h); return 1.05 / (l + .05) >= (l + .05) / (lum(DARK) + .05) ? '#FFFFFF' : DARK; }
const DARKEN = h => '#' + rgb(h).map(v => Math.round(v * .8).toString(16).padStart(2, '0')).join('');
function setBrand() {
  const r = document.documentElement.style, h = state.brand.color;
  r.setProperty('--b', h); r.setProperty('--on', ink(h)); r.setProperty('--b2', DARKEN(h));
}
function dress(root = document) { $$('[data-bg]', root).forEach(e => { e.style.backgroundColor = e.dataset.bg; }); $$('[data-c]', root).forEach(e => { e.style.setProperty('--c', e.dataset.c); }); }

/* ---------- foto yang bisa dicat ----------
   Foto dasarnya berdinding putih. Tiap bidang punya masker, lalu warnanya dikalikan di atas foto
   sehingga bayangan dan cahaya aslinya tetap ada. */
const photo = () => `<div class="foto ${ui.room}" id="foto"><img src="foto/${ui.room}.webp" width="1920" height="1080" alt="${ROOMS[ui.room].alt}">${Object.keys(ui.set).map(k => `<i class="lapis ${k}" data-part="${k}" data-bg="${color(ui.set[k]).hex}"></i>`).join('')}</div>`;
const surfs = () => `<div class="surfs" role="group" aria-label="Bidang yang dicat">${Object.entries(ROOMS[ui.room].parts).map(([k, n]) => `<button type="button" data-act="surf" data-v="${k}" aria-pressed="${ui.surf === k}"><i data-bg="${color(ui.set[k]).hex}"></i><span>${n}<b>${color(ui.set[k]).name} <span>${color(ui.set[k]).code}</span></b></span></button>`).join('')}</div>`;
const rooms = () => `<div class="rooms" role="group" aria-label="Foto">${Object.entries(ROOMS).map(([k, r]) => `<button type="button" data-act="room" data-v="${k}" aria-pressed="${ui.room === k}">${r.name}</button>`).join('')}</div>`;
const chart = (act, on, cls = '') => `<div class="chart ${cls}">${COLORS.map(c => `<button type="button" data-act="${act}" data-v="${c.id}" data-bg="${c.hex}" class="${ink(c.hex) === DARK ? 'd' : ''}" aria-pressed="${on === c.id}" aria-label="${c.name} ${c.code}" title="${c.name} ${c.code}"><span>${c.name}<small>${c.code}</small></span></button>`).join('')}</div>`;
const sets = () => `<p class="sets">Contoh paduan: ${SETS.map((s, i) => `<button type="button" data-act="preset" data-v="${i}">${s[0]}</button>`).join('')}</p>`;
/* Cat ulang tanpa menggambar ulang halaman, supaya warnanya berganti halus. */
function repaint() {
  $$('#foto .lapis').forEach(e => { e.style.backgroundColor = color(ui.set[e.dataset.part]).hex; });
  $$('.surfs button').forEach(b => { const c = color(ui.set[b.dataset.v]); $('i', b).style.backgroundColor = c.hex; $('b', b).innerHTML = `${c.name} <span>${c.code}</span>`; b.setAttribute('aria-pressed', b.dataset.v === ui.surf); });
  $$('[data-act=dip]').forEach(b => b.setAttribute('aria-pressed', b.dataset.v === ui.set[ui.surf]));
}
/* Bidang mana yang diklik dibaca dari masker berukuran kecil. */
const hits = {};
Object.keys(ROOMS).forEach(k => { const im = new Image(); im.onload = () => { const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(im, 0, 0); hits[k] = x; }; im.src = `foto/${k}-klik.png`; });
function partAt(ev) {
  const x = hits[ui.room], im = $('#foto img'); if (!x) return '';
  const r = im.getBoundingClientRect(), k = Math.max(r.width / 1920, r.height / 1080), px = (ev.clientX - r.left - (r.width - 1920 * k) * .66) / k, py = (ev.clientY - r.top - (r.height - 1080 * k) * .8) / k;
  const d = x.getImageData(px / 1920 * x.canvas.width, py / 1080 * x.canvas.height, 1, 1).data, m = Math.max(d[0], d[1], d[2]);
  return m < 90 ? '' : ['wall', 'side', 'trim'][[d[0], d[1], d[2]].indexOf(m)];
}
const pack = (p, hex, l = p.sizes[0][0]) => { const k = p.kind === 'tin' && l > 5 ? 'pail' : p.kind; return `<span class="kaleng ${k}" data-c="${hex}"><img src="foto/${k}.webp" width="720" height="840" alt="" loading="lazy"><i></i><span class="etiket"><small>${esc(brand())}</small><b>${esc(p.name)}</b><em>${num(l)} L</em></span></span>`; };

/* ---------- bagian bersama ---------- */
const NAV = [['produk', 'Produk'], ['warna', 'Kartu warna'], ['hitung', 'Hitung cat'], ['distributor', 'Distributor'], ['artikel', 'Artikel'], ['tentang', 'Pabrik'], ['kontak', 'Kontak']];
const link = (to, t, cls = '') => `<a href="#/${to}"${cls ? ` class="${cls}"` : ''}>${t}</a>`;
const route = () => decodeURIComponent(location.hash.replace(/^#\/?/, '')).split('/');
const logo = () => `<a class="logo" href="#/" aria-label="${esc(brand())}, ke beranda">${esc(brand())}</a>`;
const count = () => list.reduce((n, i) => n + i.qty, 0);
function chrome() {
  const at = route()[0], n = count();
  $('#top').innerHTML = `${logo()}<nav id="nav" aria-label="Menu utama">${NAV.map(([k, t]) => `<a href="#/${k}"${at === k ? ' aria-current="page"' : ''}>${t}</a>`).join('')}</nav><button type="button" class="bag" data-act="list">Daftar belanja${n ? ` <i>${n}</i>` : ''}</button><button type="button" class="burger" data-act="menu" aria-expanded="false" aria-controls="nav"><span class="sr">Menu</span><i></i></button>`;
  const no = $('#notice'); no.hidden = !state.brand.notice.trim(); no.textContent = state.brand.notice;
  $('#foot').innerHTML = `<div class="in foot-in"><div>${logo()}<p>${esc(state.brand.kind)} buatan ${esc(state.brand.city)} sejak ${esc(state.brand.since)}<br>${BRANCHES[0][2]}, ${esc(state.brand.city)}<br>${BRANCHES[0][3]}</p></div><div>${NAV.slice(0, 4).map(([k, t]) => link(k, t)).join('')}</div><div>${NAV.slice(4).map(([k, t]) => link(k, t)).join('')}<button type="button" class="link" data-act="ask">WhatsApp</button></div><div class="maker"><p>Website contoh buatan Prasetyo Utomo. Perusahaan, alamat, dan harga di sini karangan. Gambar ruangan dibuat dengan Blender.</p><p><a href="https://wa.me/6285719004019?text=Halo%20Prasetyo%2C%20saya%20sudah%20mencoba%20demo%20website%20perusahaan." target="_blank" rel="noopener">Pesan website seperti ini</a><br><a href="https://prasetyo44.github.io/Portofolio-V2/">Portofolio Prasetyo</a><br><a href="foto/KREDIT.txt">Kredit model 3D</a></p></div></div>`;
}
const banner = (h, p = '', back = '') => `<header class="banner in">${back}<h1>${h}</h1>${p ? `<p>${p}</p>` : ''}</header>`;
const priceList = l => `<div class="pl"><table><thead><tr><th colspan="2">Produk</th><th class="m0">Untuk</th><th class="m0">Daya sebar</th><th>Kemasan dan harga</th></tr></thead><tbody>${l.map(p => `<tr><td class="pic"><a href="#/produk/${p.id}" tabindex="-1" aria-hidden="true">${pack(p, color(p.color).hex)}</a></td><td><a href="#/produk/${p.id}">${esc(p.name)}</a><span>${esc(p.short)}</span></td><td class="m0">${p.places.slice(0, 3).join(', ')}</td><td class="m0">${num(p.cover)} m²/liter</td><td class="pr">${p.sizes.map(([s, r]) => `<div><span>${num(s)} L</span>${rp(r)}</div>`).join('')}</td></tr>`).join('')}</tbody></table></div>`;
const articles = (l = ARTICLES) => `<ul class="arts">${l.map(a => `<li><small>${a.date}</small><a href="#/artikel/${a.id}">${a.title}</a><p>${a.lead}</p></li>`).join('')}</ul>`;

/* ---------- beranda ---------- */
function vHome() {
  return `<div class="mulai"><section class="open">${photo()}${rooms()}</section>
  <section class="paint in"><div class="paint-h"><h1>${esc(state.brand.headline) || 'Tulis kalimat utama Anda di sini'}</h1><p>Pilih bidangnya, lalu pilih warnanya. Fotonya langsung berubah.</p></div>${surfs()}${chart('dip', ui.set[ui.surf], 'strip')}${sets()}</section></div>
  <section class="sec in"><div class="lead"><h2>Daftar harga</h2><p>Harga eceran per November 2026, belum termasuk ongkos kirim.</p></div>${priceList(shown())}</section>
  <section class="sec in"><div class="lead"><h2>Hitung kebutuhan cat</h2><p>Isi ukuran dinding. Kemasan dipilihkan yang paling murah.</p></div>${calc()}</section>
  <section class="rak"><img src="foto/rak.webp" width="1920" height="720" alt="Kaleng cat berbagai warna di rak kayu" loading="lazy"><div class="in"><h2>Untuk toko bangunan</h2><p>Harga pabrik mulai 20 kaleng, dikirim dari gudang ${BRANCHES.filter(b => b[1].includes('Gudang')).map(b => b[0]).join(' atau ')}. Kartu warna dan rak pajang kami pinjamkan.</p>${link('distributor', 'Syarat jadi distributor', 'btn')}</div></section>
  <section class="sec in duo"><div><h2>Petunjuk mengecat</h2>${articles()}</div><div><h2>Cabang</h2><ul class="branches">${branches('')}</ul></div></section>`;
}

/* ---------- hitung cat ---------- */
/* Dak dan lantai diukur panjang x lebar, tanpa pintu dan jendela. */
const flat = () => ['Anti bocor', 'Lantai'].includes(prod(ui.calc.prod).cat);
const dims = () => flat() ? { ...ui.calc, doors: 0, wins: 0 } : ui.calc;
function solve() {
  const c = dims(), p = prod(c.prod), gross = c.w * c.h, area = Math.max(0, gross - c.doors * 1.6 - c.wins * 1.2);
  const need = Math.ceil(+(area * c.coats / p.cover * 11).toFixed(4)) / 10, s = p.sizes.slice().reverse();
  let best = null;
  const walk = (i, left, buy, cost) => {
    if (best && cost >= best.cost) return;
    if (left <= 0) { best = { buy, cost }; return; }
    if (i === s.length) return;
    const max = Math.ceil(left / s[i][0]);
    for (let n = i === s.length - 1 ? max : 0; n <= max; n++) walk(i + 1, +(left - n * s[i][0]).toFixed(2), n ? [...buy, [s[i][0], n, s[i][1]]] : buy, cost + n * s[i][1]);
  };
  if (need > 0) walk(0, need, [], 0);
  return { p, area, need, buy: best ? best.buy : [], cost: best ? best.cost : 0 };
}
const F = [['w', 'Panjang dinding (m)', 1, 200, .5], ['h', 'Tinggi dinding (m)', 1, 50, .1], ['doors', 'Pintu', 0, 20, 1], ['wins', 'Jendela', 0, 30, 1], ['coats', 'Jumlah lapis', 1, 4, 1]];
function calc() {
  const fl = flat(), name = { w: 'Panjang (m)', h: 'Lebar (m)' };
  return `<div class="calc"><form id="fCalc" novalidate><label class="wide">Produk<select name="prod">${shown().filter(p => p.kind !== 'spray').map(p => `<option value="${p.id}"${ui.calc.prod === p.id ? ' selected' : ''}>${esc(p.name)}, ${p.cat.toLowerCase()}</option>`).join('')}</select></label>${F.filter(f => !fl || !['doors', 'wins'].includes(f[0])).map(([k, l, a, b, s]) => `<label>${fl && name[k] || l}<input type="number" inputmode="decimal" name="${k}" min="${a}" max="${b}" step="${s}" value="${ui.calc[k]}"></label>`).join('')}</form><div id="calcOut" aria-live="polite">${calcOut()}</div></div>`;
}
/* Hasilnya ditulis seperti nota toko. */
const nota = (rows, sum, foot = '') => `<div class="nota"><div class="nota-h"><b>${esc(brand())}</b><span>${esc(state.brand.city)}</span></div><table><thead><tr><th>Banyaknya</th><th>Nama barang</th><th class="m0">Harga</th><th>Jumlah</th></tr></thead><tbody>${rows.join('')}${'<tr class="blank"><td></td><td></td><td class="m0"></td><td></td></tr>'.repeat(Math.max(0, 4 - rows.length))}</tbody><tfoot><tr><td colspan="2">${foot}</td><th class="m0">Jumlah</th><td>${rp(sum)}</td></tr></tfoot></table></div>`;
function calcOut() {
  const r = solve();
  if (!r.need) return '<p class="none">Tidak ada bidang yang tersisa untuk dicat. Kurangi jumlah pintu atau jendela.</p>';
  return `${nota(r.buy.map(([l, n, pr]) => `<tr><td>${n}</td><td>${esc(r.p.name)} ${num(l)} liter<small>${r.p.plain ? 'Putih dasar' : color(ui.set.wall).name}</small></td><td class="m0">${rp(pr)}</td><td>${rp(n * pr)}</td></tr>`), r.cost, `Luas ${num(r.area)} m², perlu ${num(r.need)} liter`)}<div class="acts"><button type="button" class="btn" data-act="calc-add">Masukkan ke daftar belanja</button><span class="fine">Sudah ditambah cadangan 10%.</span></div>`;
}
function vCalc() { return banner('Hitung kebutuhan cat', 'Kemasan dipilihkan yang paling murah.') + `<section class="in">${calc()}</section><section class="sec in text"><h2>Rumusnya</h2><p>Luas dinding dikurangi pintu (1,6 m²) dan jendela (1,2 m²), dikali jumlah lapis, dibagi daya sebar, lalu ditambah 10%. Tembok bertekstur atau berpori memakai cat lebih banyak dari hitungan ini.</p></section>`; }

/* ---------- produk ---------- */
function vProducts() {
  const cats = [...new Set(shown().map(p => p.cat))]; if (!cats.includes(ui.cat)) ui.cat = '';
  return banner('Produk dan harga', 'Harga eceran per November 2026, belum termasuk ongkos kirim.') + `<section class="in"><div class="tabs" role="group" aria-label="Saring produk">${['', ...cats].map(c => `<button type="button" data-act="cat" data-v="${c}" aria-pressed="${ui.cat === c}">${c || 'Semua'}</button>`).join('')}</div>${priceList(shown().filter(p => !ui.cat || p.cat === ui.cat))}</section>`;
}
function vProduct(id) {
  const p = prod(id); if (!p || !p.show) return vMissing();
  const hue = p.plain ? 'kapur' : ui.hue || p.color, i = Math.min(ui.size, p.sizes.length - 1), [l, price] = p.sizes[i];
  const spec = [['Dipakai untuk', p.places.join(', ')], ['Daya sebar', `${num(p.cover)} m² per liter, per lapis`], ['Jumlah lapis', p.coats], ['Kering sentuh', p.dry], ['Jeda antar lapis', p.next], ['Tampilan', p.finish], ['Pengencer', p.thin]];
  return `<section class="pd in"><div class="pd-l">${pack(p, color(hue).hex, l)}</div><div class="pd-r">${link('produk', 'Semua produk', 'back')}<h1>${esc(p.name)}</h1><p class="big">${esc(p.short)}</p><p>${esc(p.about)}</p>
  <div class="sizes" role="group" aria-label="Kemasan">${p.sizes.map(([s, pr], k) => `<button type="button" data-act="size" data-v="${k}" aria-pressed="${k === i}">${num(s)} liter<b>${rp(pr)}</b></button>`).join('')}</div>
  ${p.plain ? '' : `<p class="pick-c">Warna <b>${color(hue).name} ${color(hue).code}</b></p>${chart('hue', hue, 'mini')}`}
  <div class="acts"><button type="button" class="btn" data-act="add" data-v="${p.id}">Tambah ke daftar belanja</button>${p.kind === 'spray' ? '' : `<button type="button" class="btn line" data-act="calc-for" data-v="${p.id}">Hitung kebutuhan</button>`}</div>
  <table class="spec"><tbody>${spec.map(([a, b]) => `<tr><th>${a}</th><td>${b}</td></tr>`).join('')}</tbody></table></div></section>`;
}

/* ---------- kartu warna ---------- */
const vChart = () => banner('Kartu warna', `${COLORS.length} warna standar. Warna di layar bisa sedikit berbeda dari cat aslinya.`) + `<section class="in studio"><div class="stick">${photo()}${rooms()}${surfs()}${sets()}<div class="acts"><button type="button" class="btn" data-act="set-add">Masukkan tiga warna ke daftar belanja</button></div></div>${chart('dip', ui.set[ui.surf], 'full')}</section>`;

/* ---------- halaman lain ---------- */
function vAbout() {
  const steps = [['Timbang', 'Pigmen dan resin ditimbang menurut resep yang tersimpan di komputer.'], ['Giling', 'Pigmen digiling sampai kehalusan 25 mikron supaya tidak mengendap.'], ['Cocokkan', 'Contoh tiap adukan dicat di kartu, lalu dibandingkan dengan kartu acuan.'], ['Isi', 'Adukan yang cocok masuk kaleng. Nomor adukan dicetak di tutupnya.']];
  return `<div class="rak top-img"><img src="foto/rak.webp" width="1920" height="720" alt="Kaleng cat berbagai warna di rak kayu"></div>` + banner(`Pabrik di ${esc(state.brand.city)}`) + `<section class="in duo"><div class="text"><p class="big">${esc(brand())} mulai pada ${esc(state.brand.since)} sebagai toko bangunan yang mencampur warna pesanan tetangga.</p><p>Sekarang pabriknya mengaduk 28 warna standar dan warna pesanan mulai 20 liter. Laboratorium warna, pengisian, dan gudang ada di satu lokasi.</p><p>Kunjungan dibuka untuk toko, kontraktor, dan sekolah kejuruan setiap Kamis. ${link('kontak', 'Hubungi kami')} untuk mengatur jadwal.</p></div><table class="spec"><tbody>${steps.map(([x, y]) => `<tr><th>${x}</th><td>${y}</td></tr>`).join('')}</tbody></table></section>`;
}
const needs = ['Harga proyek', 'Minta contoh warna', 'Kunjungan pabrik', 'Keluhan produk'];
const form = (id, extra, btn) => `<form id="${id}" class="form" novalidate><label>Nama<input name="nama" autocomplete="name"></label><label>Nomor WhatsApp<input name="telepon" type="tel" autocomplete="tel" inputmode="tel" placeholder="0812 3456 7890"></label>${extra}<p class="err" role="alert"></p><button class="btn">${btn}</button></form>`;
function vDistributor() {
  const row = [['Pesanan pertama', '20 kaleng, boleh campur warna'], ['Harga', 'Harga pabrik, potongan bertingkat mulai 50 kaleng'], ['Pengiriman', '2 sampai 5 hari kerja dari gudang terdekat'], ['Dipinjamkan', 'Kartu warna, rak pajang, papan nama'], ['Pelatihan', 'Satu hari di pabrik untuk pegawai toko'], ['Syarat', 'Punya toko atau gudang, menyimpan minimal delapan warna']];
  return banner('Jadi distributor', 'Untuk toko bangunan, toko cat, dan kontraktor.') + `<section class="in duo"><table class="spec"><tbody>${row.map(([x, y]) => `<tr><th>${x}</th><td>${y}</td></tr>`).join('')}</tbody></table><div>${form('fDist', `<label>Nama toko<input name="toko" autocomplete="organization"></label><label>Kota<input name="kota" autocomplete="address-level2"></label>`, 'Buat pesan pendaftaran')}</div></section>`;
}
function open() {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Jakarta', weekday: 'short', hour: '2-digit', hourCycle: 'h23' }).formatToParts(new Date()).map(x => [x.type, x.value]));
  return p.weekday !== 'Sun' && +p.hour >= 8 && +p.hour < 17;
}
function vContact() {
  return banner('Cabang dan kontak', `Buka Senin sampai Sabtu, 08.00 sampai 17.00 WIB. ${open() ? 'Sekarang buka.' : 'Sekarang tutup, pesan dibalas saat buka.'}`) + `<section class="in duo"><div><label class="findb">Cari kota<input type="search" id="city" placeholder="Contoh: Semarang"></label><ul class="branches" id="branches">${branches('')}</ul></div><div>${form('fAsk', `<label>Keperluan<select name="perlu">${needs.map(n => `<option>${n}</option>`).join('')}</select></label><label>Pesan<textarea name="pesan" rows="4"></textarea></label>`, 'Buat pesan')}</div></section>`;
}
function branches(q) {
  const l = BRANCHES.filter(b => b.join(' ').toLowerCase().includes(q.trim().toLowerCase()));
  return l.length ? l.map(b => `<li><b>${b[0]}</b><span>${b[1]}<br>${b[2]}</span><span>${b[3]}</span></li>`).join('') : '<li class="none">Belum ada cabang di kota itu. Kami tetap bisa mengirim dari gudang terdekat.</li>';
}
const vArticles = () => banner('Petunjuk mengecat') + `<section class="in text">${articles()}</section>`;
function vArticle(id) {
  const a = ARTICLES.find(x => x.id === id); if (!a) return vMissing();
  const p = prod(a.product);
  return `<article class="read in text">${link('artikel', 'Petunjuk mengecat', 'back')}<h1>${a.title}</h1><p class="date">${a.date}</p><p class="big">${a.lead}</p>${a.body.map(([h, t]) => `<h2>${h}</h2><p>${t}</p>`).join('')}${p.show ? `<p class="use">Produk terkait: ${link('produk/' + p.id, esc(p.name))}, ${esc(p.short).toLowerCase()}.</p>` : ''}</article><section class="sec in text"><h2>Petunjuk lain</h2>${articles(ARTICLES.filter(x => x.id !== id))}</section>`;
}
const vMissing = () => banner('Halaman ini tidak ada', 'Mungkin tautannya salah, atau produknya sedang disembunyikan.') + `<section class="in acts">${link('', 'Ke beranda', 'btn')}${link('produk', 'Lihat produk', 'btn line')}</section>`;

const VIEWS = { '': vHome, produk: id => id ? vProduct(id) : vProducts(), warna: vChart, hitung: vCalc, tentang: vAbout, distributor: vDistributor, kontak: vContact, artikel: id => id ? vArticle(id) : vArticles() };
const TITLES = { '': 'Beranda', ...Object.fromEntries(NAV) };
let last = null;
function render() {
  const [a, b] = route(), v = Object.hasOwn(VIEWS, a) ? VIEWS[a] : vMissing, key = a + '/' + (b || '');
  document.body.dataset.page = a || 'home'; document.body.classList.remove('nav');
  if (last !== null && last !== key) { ui.hue = null; ui.size = 0; }
  const act = document.activeElement, again = last === key && act && $('#main').contains(act) && act.dataset.act ? `[data-act="${act.dataset.act}"]${act.dataset.v !== undefined ? `[data-v="${act.dataset.v}"]` : ''}` : '';
  chrome(); $('#main').innerHTML = v(b); dress();
  const n = a === 'produk' && b && prod(b) ? prod(b).name : TITLES[a] || 'Tidak ditemukan';
  document.title = `${n} | ${brand()}, demo website`;
  if (last !== null && last !== key) { scrollTo(0, 0); $('#main').focus({ preventScroll: true }); }
  else if (again) { const e = $('#main ' + again); if (e) e.focus({ preventScroll: true }); }
  last = key;
}

/* ---------- daftar belanja dan pesan ---------- */
const dlg = $('#dlg');
function openDlg(title, body) {
  dlg.innerHTML = `<div class="dlg-h"><h2 id="dlgT">${title}</h2><button type="button" class="x" data-act="close" aria-label="Tutup">×</button></div>${body}`;
  dress(dlg); if (!dlg.open) dlg.showModal();
}
let tt;
function toast(m, btn = '') { const t = $('#toast'); t.innerHTML = `<span>${esc(m)}</span>${btn}`; t.classList.add('on'); clearTimeout(tt); tt = setTimeout(() => t.classList.remove('on'), 4500); }
function put(id, l, hue, qty = 1) { const f = list.find(i => i.id === id && i.l === l && i.hue === hue); if (f) f.qty += qty; else list.push({ id, l, hue, qty }); }
const price = i => (prod(i.id).sizes.find(s => s[0] === i.l) || [0, 0])[1];
const hueName = i => prod(i.id).plain ? 'Putih dasar' : color(i.hue).name;
const total = () => list.reduce((n, i) => n + price(i) * i.qty, 0);
function showList() {
  openDlg('Daftar belanja', list.length ? nota(list.map((i, k) => `<tr><td><div class="qty"><button type="button" data-act="qty" data-v="${k}" data-n="-1" aria-label="Kurangi ${esc(prod(i.id).name)}">−</button>${i.qty}<button type="button" data-act="qty" data-v="${k}" data-n="1" aria-label="Tambah ${esc(prod(i.id).name)}">+</button></div></td><td>${esc(prod(i.id).name)} ${num(i.l)} liter<small>${hueName(i)}</small></td><td class="m0">${rp(price(i))}</td><td>${rp(price(i) * i.qty)}</td></tr>`), total()) + '<div class="acts"><button type="button" class="btn" data-act="order">Buat pesan WhatsApp</button></div>' : `<p>Belum ada isinya.</p><div class="acts">${link('produk', 'Lihat produk', 'btn')}${link('hitung', 'Hitung cat', 'btn line')}</div>`);
}
/* Di demo pesan hanya diperlihatkan, tidak dikirim. */
function message(lines, note = 'Di website yang sudah jadi, tombol ini membuka WhatsApp ke nomor sales Anda dengan pesan yang sudah terisi. Di demo tidak ada yang dikirim.') {
  openDlg('Pesan siap dikirim', `<div class="wa"><p>${lines.map(esc).join('<br>')}</p></div><p class="fine">${note}</p><button type="button" class="btn" data-act="close">Mengerti</button>`);
}

/* ---------- panel ubah isi ---------- */
function panel(show = true) {
  const p = $('#panel'), b = state.brand; p.hidden = !show; document.body.classList.toggle('edit', show);
  if (!show) return;
  const f = (k, l, max) => `<label>${l}<input data-brand="${k}" maxlength="${max}" value="${esc(b[k])}"></label>`;
  p.innerHTML = `<div class="dlg-h"><h2 id="panelT">Ubah website ini</h2><button type="button" class="x" data-act="panel-x" aria-label="Tutup panel">×</button></div><p class="fine">Hasilnya langsung terlihat. Tidak ada yang disimpan.</p><div class="tabs" role="group" aria-label="Yang diubah"><button type="button" data-act="ptab" data-v="merek" aria-pressed="${ui.tab === 'merek'}">Merek</button><button type="button" data-act="ptab" data-v="produk" aria-pressed="${ui.tab === 'produk'}">Produk</button></div>` + (ui.tab === 'merek'
    ? `<div class="fields">${f('name', 'Nama usaha', 24)}${f('headline', 'Kalimat utama', 60)}${f('kind', 'Jenis produk', 24)}<div class="pair">${f('city', 'Kota', 24)}${f('since', 'Berdiri', 4)}</div><label>Warna merek<input type="color" id="hexc" value="${b.color}"></label>${f('notice', 'Pengumuman di atas halaman', 90)}</div>`
    : `<ul class="padm">${state.products.map(x => `<li><label class="chk"><input type="checkbox" data-show="${x.id}"${x.show ? ' checked' : ''}><span class="sr">Tampilkan ${esc(x.name)}</span></label><label>Nama<input data-pname="${x.id}" maxlength="16" value="${esc(x.name)}"></label><label>Harga ${num(x.sizes[0][0])} L<input type="number" min="0" step="1000" data-pprice="${x.id}" value="${x.sizes[0][1]}"></label></li>`).join('')}</ul>`) + '<button type="button" class="btn line" data-act="reset">Kembalikan seperti awal</button>';
}

/* ---------- kejadian ---------- */
const lineup = () => list.map(i => `${i.qty} x ${prod(i.id).name} ${num(i.l)} L, ${hueName(i)}`);
const seeList = '<button type="button" data-act="list">Lihat daftar</button>';
const ACT = {
  skip: () => $('#main').focus(),
  surf: b => { ui.surf = b.dataset.v; repaint(); }, dip: b => { ui.set = { ...ui.set, [ui.surf]: b.dataset.v }; repaint(); if ($('#calcOut')) $('#calcOut').innerHTML = calcOut(); },
  room: b => { ui.room = b.dataset.v; render(); }, preset: b => { const [, w, s, t] = SETS[b.dataset.v]; ui.set = { wall: w, side: s, trim: t }; repaint(); },
  cat: b => { ui.cat = b.dataset.v; render(); }, hue: b => { ui.hue = b.dataset.v; render(); }, size: b => { ui.size = +b.dataset.v; render(); },
  'calc-for': b => { ui.calc.prod = b.dataset.v; ui.calc.coats = prod(b.dataset.v).coats; location.hash = '#/hitung'; },
  'calc-add': () => { const r = solve(), hue = r.p.plain ? 'kapur' : ui.set.wall; r.buy.forEach(([l, n]) => put(r.p.id, l, hue, n)); chrome(); toast('Masuk ke daftar belanja.', seeList); },
  add: b => { const p = prod(b.dataset.v); put(p.id, p.sizes[Math.min(ui.size, p.sizes.length - 1)][0], p.plain ? 'kapur' : ui.hue || p.color); chrome(); toast(`${p.name} masuk ke daftar belanja.`, seeList); },
  'set-add': () => { const out = ui.room === 'teras', s = out ? 'kemarau' : 'serambi'; [['wall', s], ['side', s], ['trim', 'kusen']].forEach(([k, id]) => put(id, prod(id).sizes[0][0], ui.set[k])); chrome(); toast('Tiga warna masuk ke daftar belanja.', seeList); },
  list: () => showList(),
  qty: b => { const i = list[+b.dataset.v]; i.qty += +b.dataset.n; if (i.qty < 1) list.splice(+b.dataset.v, 1); chrome(); showList(); },
  order: () => message([`Halo ${brand()}, saya mau pesan:`, ...lineup(), `Perkiraan total ${rp(total())}.`, 'Apakah stoknya tersedia?']),
  ask: () => message([`Halo ${brand()}, saya mau bertanya soal cat untuk rumah saya.`]),
  menu: b => { const on = document.body.classList.toggle('nav'); b.setAttribute('aria-expanded', on); },
  close: () => dlg.close(),
  panel: () => { panel(); $('#panel input').focus(); }, 'panel-x': () => { panel(false); $('[data-act=panel]').focus(); }, ptab: b => { ui.tab = b.dataset.v; panel(); $(`#panel [data-v=${ui.tab}]`).focus(); },
  reset: () => { reset(); setBrand(); render(); panel(); toast('Website kembali seperti awal.'); }
};
document.addEventListener('click', ev => {
  if (ev.target.closest('#foto')) { const k = partAt(ev); if (k) { ACT.surf({ dataset: { v: k } }); } return; }
  const b = ev.target.closest('[data-act]'); if (b) { if (b.dataset.act === 'skip') ev.preventDefault(); return ACT[b.dataset.act](b); }
  if (ev.target === dlg || ev.target.closest('#dlg a')) dlg.close();
  if (ev.target.closest('#nav a')) document.body.classList.remove('nav');
});
document.addEventListener('keydown', ev => { if (ev.key === 'Escape' && !dlg.open) { if (document.body.classList.contains('nav')) document.body.classList.remove('nav'); else if (!$('#panel').hidden) ACT['panel-x'](); } });
document.addEventListener('input', ev => {
  const t = ev.target, d = t.dataset;
  if (t.form && t.form.id === 'fCalc') {
    if (t.name === 'prod') { ui.calc.prod = t.value; ui.calc.coats = prod(t.value).coats; const box = t.closest('.calc'); box.outerHTML = calc(); $('#fCalc [name=prod]').focus(); return; }
    else { const f = F.find(x => x[0] === t.name), v = parseFloat(t.value); if (!(v >= f[2])) return; ui.calc[t.name] = Math.min(f[3], f[4] === 1 ? Math.round(v) : v); }
    $('#calcOut').innerHTML = calcOut();
  }
  if (t.id === 'city') $('#branches').innerHTML = branches(t.value);
  if (d.brand) { state.brand[d.brand] = t.value; render(); }
  if (t.id === 'hexc') { state.brand.color = t.value; setBrand(); }
  if (d.pname) { prod(d.pname).name = t.value || 'Tanpa nama'; render(); }
  if (d.pprice && +t.value >= 0) { prod(d.pprice).sizes[0][1] = Math.min(1e9, +t.value); render(); }
  if (d.show) {
    if (!t.checked && shown().filter(p => p.kind !== 'spray').length === 1 && prod(d.show).kind !== 'spray') { t.checked = true; return toast('Sisakan minimal satu produk cat.'); }
    prod(d.show).show = t.checked; if (!prod(ui.calc.prod).show) ui.calc.prod = shown().find(p => p.kind !== 'spray').id; render();
  }
});
document.addEventListener('focusout', ev => { const f = ev.target.form; if (f && f.id === 'fCalc' && ev.target.name !== 'prod') ev.target.value = ui.calc[ev.target.name]; });
document.addEventListener('submit', ev => {
  ev.preventDefault(); const f = ev.target; if (f.id === 'fCalc') return;
  const v = Object.fromEntries([...new FormData(f)].map(([k, x]) => [k, x.trim()])), names = { nama: 'nama', telepon: 'nomor WhatsApp', toko: 'nama toko', kota: 'kota', pesan: 'pesan' };
  const miss = Object.keys(v).find(k => !v[k]), bad = miss || (/^(\+?62|0)8[\d\s-]{7,14}$/.test(v.telepon) ? '' : 'telepon');
  if (bad) { $('.err', f).textContent = miss ? `Isi ${names[miss]} dulu.` : 'Nomor WhatsApp diawali 08 atau 62, contohnya 0812 3456 7890.'; return f[bad].focus(); }
  $('.err', f).textContent = '';
  message(f.id === 'fDist' ? [`Halo ${brand()}, saya mau jadi distributor.`, `Nama: ${v.nama}`, `Toko: ${v.toko}, ${v.kota}`, `WhatsApp: ${v.telepon}`] : [`Halo ${brand()}, saya ${v.nama}.`, `Keperluan: ${v.perlu}`, v.pesan, `WhatsApp: ${v.telepon}`]);
});
addEventListener('hashchange', () => { if (location.hash === '#main') return; if (dlg.open) dlg.close(); render(); });

reset(); setBrand(); render();
