'use strict';
/* Website demo tanpa server. Semua perubahan hanya ada di memori tab ini. */
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const rp = n => 'Rp' + Math.round(n).toLocaleString('id-ID');
const num = n => (+n).toLocaleString('id-ID', { maximumFractionDigits: 1 });
const color = id => COLORS.find(c => c.id === id) || COLORS[0];
const still = matchMedia('(prefers-reduced-motion: reduce)');

let state, wall, list, ui;
function reset() {
  state = structuredClone(SEED); list = [];
  wall = { ...COLORS[0] };
  ui = { part: 'fasad', cat: '', hue: null, size: 0, scene: 'tamu', surf: 'wall', set: { wall: 'telur-asin', side: 'beras', trim: 'beras' }, calc: { w: 12, h: 3, doors: 1, wins: 2, coats: 2, prod: 'serambi' }, tab: 'merek' };
}
const prod = id => state.products.find(p => p.id === id);
const shown = () => state.products.filter(p => p.show);
const brand = () => state.brand.name.trim() || 'Nama usaha';

/* ---------- warna ---------- */
const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const lum = h => rgb(h).map(v => { v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }).reduce((s, v, i) => s + v * [.2126, .7152, .0722][i], 0);
const DARK = '#1D2125';
function ink(h) { const l = lum(h); return 1.05 / (l + .05) >= (l + .05) / (lum(DARK) + .05) ? '#FFFFFF' : DARK; }
function setWall(c) {
  wall = c;
  const r = document.documentElement.style;
  r.setProperty('--w', c.hex); r.setProperty('--on', ink(c.hex));
  $('meta[name=theme-color]').content = c.hex;
}
/* Rol cat: lima sapuan tegak menutup dinding lama, baru warna situs berganti. */
let rolling;
function paintWall(c) {
  if (c.hex === wall.hex) return;
  if (rolling) rolling();
  const h = $('.hero'), done = () => { setWall(c); mark(); };
  if (!h || still.matches || !h.animate) return done();
  const coat = document.createElement('div'); coat.className = 'coat';
  const strips = Array.from({ length: 5 }, () => { const s = document.createElement('i'); s.style.backgroundColor = c.hex; coat.append(s); return s; });
  $('.wall', h).append(coat);
  let over = false;
  const end = () => { if (over) return; over = true; rolling = null; done(); coat.remove(); };
  rolling = end;
  const an = strips.map((s, i) => s.animate([{ clipPath: i % 2 ? 'inset(0 0 100% 0)' : 'inset(100% 0 0 0)' }, { clipPath: 'inset(0 0 0 0)' }], { duration: 420, delay: i * 95, easing: 'cubic-bezier(.45,.05,.3,1)', fill: 'both' }));
  setTimeout(() => { if (!over) { document.documentElement.style.setProperty('--on', ink(c.hex)); } }, 330);
  an[4].finished.then(end, end);
}
function mark() {
  $$('[data-act=wall]').forEach(b => b.setAttribute('aria-pressed', b.dataset.v === wall.id));
  const n = $('#wallName'); if (n) n.innerHTML = `<b>${esc(wall.name)}</b> ${esc(wall.code)}`;
}
function dress(root = document) {
  $$('[data-bg]', root).forEach(e => { e.style.backgroundColor = e.dataset.bg; });
  $$('[data-set]', root).forEach(e => { const s = JSON.parse(e.dataset.set); Object.keys(s).forEach(k => e.style.setProperty('--' + k, color(s[k]).hex)); });
}
const chips = (act, on) => COLORS.map(c => `<button type="button" class="chip" data-act="${act}" data-v="${c.id}" aria-pressed="${on === c.id}" aria-label="${c.name}, ${c.code}"><i data-bg="${c.hex}"></i><span>${c.name}</span></button>`).join('');

/* ---------- bagian bersama ---------- */
const NAV = [['produk', 'Produk'], ['studio', 'Studio warna'], ['hitung', 'Hitung cat'], ['distributor', 'Jadi distributor'], ['artikel', 'Artikel'], ['tentang', 'Tentang kami'], ['kontak', 'Kontak']];
const link = (to, t, cls = '') => `<a href="#/${to}"${cls ? ` class="${cls}"` : ''}>${t}</a>`;
const route = () => decodeURIComponent(location.hash.replace(/^#\/?/, '')).split('/');
const logo = () => `<a class="logo" href="#/" aria-label="${esc(brand())}, ke beranda"><i></i><b>${esc(brand())}</b></a>`;
const count = () => list.reduce((n, i) => n + i.qty, 0);
function chrome() {
  const at = route()[0], n = count();
  $('#top').innerHTML = `${logo()}<nav id="nav" aria-label="Menu utama">${NAV.map(([k, t]) => `<a href="#/${k}"${at === k ? ' aria-current="page"' : ''}>${t}</a>`).join('')}</nav><button type="button" class="bag" data-act="list">Daftar belanja${n ? ` <i>${n}</i>` : ''}</button><button type="button" class="burger" data-act="menu" aria-expanded="false" aria-controls="nav"><span class="sr">Menu</span><i></i></button>`;
  const no = $('#notice'); no.hidden = !state.brand.notice.trim(); no.textContent = state.brand.notice;
  $('#foot').innerHTML = `<div class="foot-in"><div>${logo()}<p>${esc(state.brand.kind)} buatan ${esc(state.brand.city)} sejak ${esc(state.brand.since)}.</p><button type="button" class="btn line" data-act="ask">Tanya lewat WhatsApp</button></div><div><h2>Produk</h2>${shown().slice(0, 6).map(p => link('produk/' + p.id, esc(p.name))).join('')}</div><div><h2>Bantuan</h2>${link('hitung', 'Hitung cat')}${link('studio', 'Studio warna')}${link('artikel', 'Artikel')}${link('kontak', 'Cabang dan kontak')}</div><div><h2>Kerja sama</h2>${link('distributor', 'Jadi distributor')}${link('tentang', 'Tentang kami')}</div></div>
  <div class="maker"><p>Website contoh buatan Prasetyo Utomo. Perusahaan, alamat, dan harga di sini karangan.</p><p><a href="https://prasetyo44.github.io/Portofolio-V2/">Lihat portofolio</a><a href="https://wa.me/6285719004019?text=Halo%20Prasetyo%2C%20saya%20sudah%20mencoba%20demo%20website%20perusahaan." target="_blank" rel="noopener">Pesan website seperti ini</a></p></div>`;
}
const banner = (h, p = '', back = '') => `<header class="banner"><div class="in">${back}<h1>${h}</h1>${p ? `<p>${p}</p>` : ''}</div></header>`;
const from = p => rp(p.sizes[0][1]);
const shelf = l => `<ul class="shelf">${l.map(p => `<li><a href="#/produk/${p.id}">${pack(p, color(p.color).hex, brand())}<b>${esc(p.name)}</b><span>${esc(p.short)}</span><small>Mulai ${from(p)}</small></a></li>`).join('')}</ul>`;

/* ---------- beranda ---------- */
function vHome() {
  return `<section class="hero"><div class="wall"></div><div class="hero-t"><h1>${esc(state.brand.headline) || 'Tulis kalimat utama Anda di sini.'}</h1><p>Pilih satu warna di bawah. Dinding ini langsung dicat ulang.</p><div class="acts">${link('hitung', 'Hitung kebutuhan cat', 'btn solid')}${link('produk', 'Lihat produk', 'btn line')}</div></div>${heroRoom()}<div class="floor"></div></section>
  <section class="fan" aria-label="Pilihan warna"><p id="wallName" aria-live="polite"></p><div class="chips">${chips('wall', wall.id)}</div></section>
  <section class="sec in"><div class="lead"><h2>Bagian mana yang mau dicat?</h2><p>Sentuh gambarnya. Tiap bagian rumah butuh cat yang berbeda.</p></div><div class="finder">${houseCut()}<div><div class="parts" role="group" aria-label="Bagian rumah">${PARTS.map(p => `<button type="button" data-act="part" data-v="${p[0]}" aria-pressed="${ui.part === p[0]}">${p[1]}</button>`).join('')}</div><div id="advice" aria-live="polite">${advice()}</div></div></div></section>
  <section class="sec in"><div class="lead"><h2>Rak produk</h2>${link('produk', 'Semua produk', 'more')}</div>${shelf(shown().slice(0, 4))}</section>
  <section class="calc-band"><div class="in"><div class="lead"><h2>Berapa kaleng yang perlu dibeli?</h2><p>Isi ukuran dinding, hasilnya langsung muncul.</p></div>${calc()}</div></section>
  <section class="sec in"><div class="lead"><h2>Paduan siap pakai</h2><p>Buka di studio, lalu ganti sesuka Anda.</p></div><div class="combos">${COMBOS.map(c => `<button type="button" data-act="combo" data-v="${c.id}"><span data-set='${JSON.stringify(c.set)}'>${scene(c.scene)}</span><b>${c.name}</b><small>${Object.values(c.set).map(k => color(k).name).join(', ')}</small></button>`).join('')}</div></section>
  <section class="sec in split"><div><h2>Dibuat di ${esc(state.brand.city)}, dikirim dari enam kota</h2><p>Pabrik, laboratorium warna, dan gudang dikelola sendiri. Itu sebabnya warna di kaleng kedua sama dengan kaleng pertama.</p>${link('tentang', 'Cara kami membuat cat', 'more')}</div><ul class="facts"><li><b>${esc(state.brand.since)}</b>Tahun berdiri</li><li><b>${COLORS.length}</b>Warna siap kirim</li><li><b>${BRANCHES.length}</b>Kota pengiriman</li></ul></section>
  <section class="sec in"><div class="lead"><h2>Sebelum mulai mengecat</h2>${link('artikel', 'Semua artikel', 'more')}</div>${articles()}</section>`;
}
function advice() {
  const [, n, id, tip] = PARTS.find(p => p[0] === ui.part), p = prod(id);
  return `<div class="advice">${pack(p, color(p.color).hex, brand())}<div><p>Untuk ${n.toLowerCase()}, pakai</p><h3>${esc(p.name)}</h3><p>${tip}</p><div class="acts">${p.show ? link('produk/' + p.id, 'Lihat ' + esc(p.name), 'btn solid') : ''}<button type="button" class="btn line" data-act="calc-for" data-v="${p.id}">Hitung kebutuhannya</button></div></div></div>`;
}
const articles = (l = ARTICLES) => `<ul class="arts">${l.map(a => `<li><a href="#/artikel/${a.id}"><i data-bg="${color(a.color).hex}"></i><div><h3>${a.title}</h3><p>${a.lead}</p></div><small>${a.date}</small></a></li>`).join('')}</ul>`;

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
function elevation() {
  const c = dims(), k = Math.min(520 / c.w, 170 / c.h), W = c.w * k, H = c.h * k, x0 = (560 - W) / 2, y0 = 190 - H, n = c.doors + c.wins, gap = n ? W / n : 0;
  const dw = Math.min(.8 * k, gap * .8), dh = Math.min(2 * k, H * .85), ww = Math.min(1.2 * k, gap * .8), wh = Math.min(k, H * .5);
  let o = '';
  for (let i = 0; i < n; i++) { const cx = x0 + gap * (i + .5), door = c.wins ? i % Math.ceil(n / Math.max(1, c.doors)) === 0 && i / Math.ceil(n / Math.max(1, c.doors)) < c.doors : true; o += door ? `<path d="M${cx - dw / 2} ${190 - dh}h${dw}v${dh}h${-dw}z" fill="#7C4C2B"/>` : `<path d="M${cx - ww / 2} ${190 - H * .82}h${ww}v${wh}h${-ww}z" fill="#CFE6EE" stroke="#fff" stroke-width="3"/>`; }
  return `<svg viewBox="0 0 560 222" class="elev" role="img" aria-label="${flat() ? 'Bidang' : 'Dinding'} ${num(c.w)} kali ${num(c.h)} meter"><path d="M0 190h560v4H0z" fill="#1D2125"/><path d="M${x0} ${y0}h${W}v${H}h${-W}z" fill="var(--w)" stroke="#1D2125" stroke-width="1.5"/>${o}<text x="280" y="215" text-anchor="middle" font-size="15" fill="#1D2125">${num(c.w)} m x ${num(c.h)} m</text></svg>`;
}
function calcOut() {
  const r = solve();
  if (!r.need) return `${elevation()}<p class="none">Tidak ada bidang yang tersisa untuk dicat. Kurangi jumlah pintu atau jendela.</p>`;
  return `${elevation()}<div class="res"><div class="cans">${r.buy.map(([l, n]) => `<figure>${pack(l > 5 ? { ...r.p, kind: 'pail' } : r.p, wallFor(r.p), brand())}<figcaption><b>${n}</b> x ${num(l)} L</figcaption></figure>`).join('')}</div><dl><div><dt>Luas dicat</dt><dd>${num(r.area)} m²</dd></div><div><dt>Kebutuhan</dt><dd>${num(r.need)} liter</dd></div><div><dt>Perkiraan harga</dt><dd>${rp(r.cost)}</dd></div></dl><button type="button" class="btn solid" data-act="calc-add">Masukkan ke daftar belanja</button><p class="fine">Sudah termasuk cadangan 10%.</p></div>`;
}
const wallFor = p => p.plain ? color('beras').hex : wall.hex;
function vCalc() { return banner('Hitung kebutuhan cat', 'Dipilihkan kombinasi kemasan yang paling murah.') + `<section class="sec in">${calc()}</section><section class="sec in split"><div><h2>Cara menghitungnya</h2><p>Luas dinding dikurangi pintu (1,6 m²) dan jendela (1,2 m²), dikali jumlah lapis, dibagi daya sebar produk, lalu ditambah 10%.</p></div><div><p>Tembok bertekstur atau berpori bisa memakai cat lebih banyak. Kalau ragu, kirim foto dinding ke tim kami.</p><button type="button" class="btn line" data-act="ask">Tanya lewat WhatsApp</button></div></section>`; }

/* ---------- produk ---------- */
function vProducts() {
  const cats = [...new Set(shown().map(p => p.cat))]; if (!cats.includes(ui.cat)) ui.cat = '';
  return banner('Produk', 'Harga contoh untuk warna standar.') + `<section class="sec in"><div class="tabs" role="group" aria-label="Saring produk">${['', ...cats].map(c => `<button type="button" data-act="cat" data-v="${c}" aria-pressed="${ui.cat === c}">${c || 'Semua'}</button>`).join('')}</div>${shelf(shown().filter(p => !ui.cat || p.cat === ui.cat))}</section>`;
}
function vProduct(id) {
  const p = prod(id); if (!p || !p.show) return vMissing();
  const hue = p.plain ? 'beras' : ui.hue || p.color, i = Math.min(ui.size, p.sizes.length - 1), [l, price] = p.sizes[i];
  const spec = [['Daya sebar', `${num(p.cover)} m² per liter per lapis`], ['Jumlah lapis', p.coats], ['Kering sentuh', p.dry], ['Jeda antar lapis', p.next], ['Tampilan akhir', p.finish], ['Pengencer', p.thin]];
  return `<section class="pd"><div class="pd-l" data-set='{"c":"${hue}"}'>${pack(l > 5 ? { ...p, kind: 'pail' } : p, color(hue).hex, brand())}</div><div class="pd-r">${link('produk', 'Produk', 'back')}<h1>${esc(p.name)}</h1><p class="big">${esc(p.short)}</p><p>${esc(p.about)}</p>
  ${p.plain ? '' : `<h2>Warna: ${color(hue).name}</h2><div class="chips small">${chips('hue', hue)}</div>`}
  <h2>Kemasan</h2><div class="sizes" role="group" aria-label="Kemasan">${p.sizes.map(([s, pr], k) => `<button type="button" data-act="size" data-v="${k}" aria-pressed="${k === i}"><b>${num(s)} liter</b>${rp(pr)}</button>`).join('')}</div>
  <div class="acts"><button type="button" class="btn solid" data-act="add" data-v="${p.id}">Tambah ke daftar, ${rp(price)}</button>${p.kind === 'spray' ? '' : `<button type="button" class="btn line" data-act="calc-for" data-v="${p.id}">Hitung kebutuhan</button>`}</div></div></section>
  <section class="sec in split"><div><h2>Data teknis</h2><dl class="spec">${spec.map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join('')}</dl></div><div><h2>Dipakai untuk</h2><p class="big">${p.places.join(', ')}.</p></div></section>
  <section class="sec in"><div class="lead"><h2>Produk lain</h2>${link('produk', 'Semua produk', 'more')}</div>${shelf(shown().filter(x => x.id !== p.id).slice(0, 4))}</section>`;
}

/* ---------- studio ---------- */
function vStudio() {
  const s = SCENES[ui.scene];
  return banner('Studio warna', 'Sentuh satu bidang di gambar, lalu pilih warnanya.') + `<section class="sec in studio"><div><div class="tabs" role="group" aria-label="Ruangan">${Object.entries(SCENES).map(([k, v]) => `<button type="button" data-act="scene" data-v="${k}" aria-pressed="${ui.scene === k}">${v.name}</button>`).join('')}</div><div id="stage" data-set='${JSON.stringify(ui.set)}'>${scene(ui.scene, 'Contoh ' + s.name.toLowerCase())}</div></div>
  <div class="tools"><div class="surfs" role="group" aria-label="Bidang yang dicat">${s.parts.map(([k, n]) => `<button type="button" data-act="surf" data-v="${k}" aria-pressed="${ui.surf === k}"><i data-bg="${color(ui.set[k]).hex}"></i><span>${n}<small>${color(ui.set[k]).name} ${color(ui.set[k]).code}</small></span></button>`).join('')}</div><h2>Warna untuk ${s.parts.find(p => p[0] === ui.surf)[1].toLowerCase()}</h2><div class="chips small">${chips('dip', ui.set[ui.surf])}</div><div class="acts"><button type="button" class="btn solid" data-act="set-add">Masukkan ke daftar</button><button type="button" class="btn line" data-act="mix">Acak paduan</button></div></div></section>`;
}
/* Paduan acak yang tetap enak: satu warna kuat, satu tenang, satu terang. */
function mix() {
  const pick = l => l[Math.floor(Math.random() * l.length)];
  const strong = ['bata', 'rosela', 'nila', 'laut', 'pandan', 'kunyit', 'talas', 'aren', 'telur-asin', 'jambu'].filter(k => k !== ui.set.wall);
  ui.set = { wall: pick(strong), side: pick(['beras', 'kabut', 'telur-asin', 'jambu']), trim: ui.scene === 'teras' ? pick(['arang', 'pandan', 'beras', 'aren']) : 'beras' };
}

/* ---------- halaman lain ---------- */
function vAbout() {
  const steps = [['Menakar', 'Pigmen dan resin ditimbang menurut resep yang tersimpan, bukan perkiraan operator.'], ['Menggiling', 'Pigmen digiling sampai halus supaya warna tidak mengendap di dasar kaleng.'], ['Mencocokkan', 'Contoh dari tiap adukan dicat di kartu dan dibandingkan dengan kartu acuan.'], ['Mengisi', 'Hanya adukan yang cocok yang masuk kaleng. Nomor adukannya dicetak di tutup.']];
  return banner('Kami membuat cat untuk rumah yang dihuni', `${esc(brand())} berdiri di ${esc(state.brand.city)} pada ${esc(state.brand.since)}.`) + `<section class="sec in split"><p class="big">Awalnya sebuah toko bangunan kecil yang mencampur warna pesanan tetangga. Sekarang adukannya jauh lebih besar, tetapi pertanyaannya sama: ruangan ini dipakai untuk apa?</p><div><p>Jawabannya menentukan produk. Dinding dapur perlu bisa dilap, dak perlu lentur, dan kamar anak tidak boleh berbau menyengat. Karena itu nama produk kami diambil dari bagian rumahnya, bukan dari istilah pabrik.</p></div></section>
  <section class="sec in"><h2>Dari resep sampai kaleng</h2><ol class="steps">${steps.map(([a, b], i) => `<li><i data-bg="${color(['kabut', 'telur-asin', 'laut', 'nila'][i]).hex}"></i><h3>${a}</h3><p>${b}</p></li>`).join('')}</ol></section>
  <section class="sec in split"><div><h2>Mau melihat pabriknya?</h2><p>Kunjungan dibuka untuk toko, kontraktor, dan sekolah kejuruan setiap Kamis.</p></div><div class="acts">${link('kontak', 'Hubungi kami', 'btn solid')}${link('distributor', 'Jadi distributor', 'btn line')}</div></section>`;
}
const needs = ['Harga proyek', 'Minta contoh warna', 'Kunjungan pabrik', 'Keluhan produk'];
const form = (id, extra, btn) => `<form id="${id}" class="form" novalidate><label>Nama<input name="nama" autocomplete="name"></label><label>Nomor WhatsApp<input name="telepon" type="tel" autocomplete="tel" inputmode="tel" placeholder="0812 3456 7890"></label>${extra}<p class="err" role="alert"></p><button class="btn solid">${btn}</button></form>`;
function vDistributor() {
  return banner('Jual cat kami di kota Anda', 'Untuk toko bangunan, toko cat, dan kontraktor.') + `<section class="sec in split"><div><h2>Yang Anda dapat</h2><dl class="spec"><div><dt>Harga</dt><dd>Harga pabrik dengan potongan bertingkat</dd></div><div><dt>Stok</dt><dd>Kirim dari gudang terdekat, mulai 20 kaleng</dd></div><div><dt>Toko</dt><dd>Kartu warna, rak pajang, dan papan nama</dd></div><div><dt>Pelatihan</dt><dd>Satu hari di pabrik untuk pegawai toko</dd></div></dl><h2>Yang kami minta</h2><p>Punya toko atau gudang sendiri, dan bersedia menyimpan minimal delapan warna.</p></div><div><h2>Daftar</h2>${form('fDist', `<label>Nama toko<input name="toko" autocomplete="organization"></label><label>Kota<input name="kota" autocomplete="address-level2"></label>`, 'Buat pesan pendaftaran')}</div></section>`;
}
function open() {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Jakarta', weekday: 'short', hour: '2-digit', hourCycle: 'h23' }).formatToParts(new Date()).map(x => [x.type, x.value]));
  return p.weekday !== 'Sun' && +p.hour >= 8 && +p.hour < 17;
}
function vContact() {
  return banner('Cabang dan kontak', `Buka Senin sampai Sabtu, 08.00 sampai 17.00 WIB. ${open() ? 'Sekarang buka.' : 'Sekarang tutup, pesan dibalas saat buka.'}`) + `<section class="sec in split"><div><label class="findb">Cari kota<input type="search" id="city" placeholder="Contoh: Semarang"></label><ul class="branches" id="branches">${branches('')}</ul></div><div><h2>Kirim pertanyaan</h2>${form('fAsk', `<label>Keperluan<select name="perlu">${needs.map(n => `<option>${n}</option>`).join('')}</select></label><label>Pesan<textarea name="pesan" rows="4"></textarea></label>`, 'Buat pesan')}</div></section>`;
}
function branches(q) {
  const l = BRANCHES.filter(b => b.join(' ').toLowerCase().includes(q.trim().toLowerCase()));
  return l.length ? l.map(b => `<li><h3>${b[0]}</h3><p>${b[1]}<br>${b[2]}</p><span>${b[3]}</span></li>`).join('') : '<li class="none">Belum ada cabang di kota itu. Kami tetap bisa mengirim dari gudang terdekat.</li>';
}
const vArticles = () => banner('Artikel') + `<section class="sec in">${articles()}</section>`;
function vArticle(id) {
  const a = ARTICLES.find(x => x.id === id); if (!a) return vMissing();
  const p = prod(a.product);
  return `<article class="read"><header data-bg="${color(a.color).hex}" class="${ink(color(a.color).hex) === DARK ? 'd' : ''}"><div class="in">${link('artikel', 'Artikel', 'back')}<h1>${a.title}</h1><p>${a.date}</p></div></header><div class="text"><p class="big">${a.lead}</p>${a.body.map(([h, t]) => `<h2>${h}</h2><p>${t}</p>`).join('')}${p.show ? `<a class="pick" href="#/produk/${p.id}">${pack(p, color(p.color).hex, brand())}<span>Produk yang dipakai di artikel ini<b>${esc(p.name)}</b></span></a>` : ''}</div></article><section class="sec in"><h2>Baca juga</h2>${articles(ARTICLES.filter(x => x.id !== id))}</section>`;
}
const vMissing = () => banner('Halaman ini tidak ada', 'Mungkin tautannya salah, atau produknya sedang disembunyikan.') + `<section class="sec in acts">${link('', 'Ke beranda', 'btn solid')}${link('produk', 'Lihat produk', 'btn line')}</section>`;

const VIEWS = { '': vHome, produk: id => id ? vProduct(id) : vProducts(), studio: vStudio, hitung: vCalc, tentang: vAbout, distributor: vDistributor, kontak: vContact, artikel: id => id ? vArticle(id) : vArticles() };
const TITLES = { '': 'Beranda', ...Object.fromEntries(NAV) };
let last = null;
function render() {
  if (rolling) rolling();
  const [a, b] = route(), v = Object.hasOwn(VIEWS, a) ? VIEWS[a] : vMissing, key = a + '/' + (b || '');
  document.body.dataset.page = a || 'home'; document.body.classList.remove('nav');
  if (last !== null && last !== key) { ui.hue = null; ui.size = 0; }
  const act = document.activeElement, again = last === key && act && $('#main').contains(act) && act.dataset.act ? `[data-act="${act.dataset.act}"]${act.dataset.v !== undefined ? `[data-v="${act.dataset.v}"]` : ''}` : '';
  chrome(); $('#main').innerHTML = v(b); dress(); mark(); lightPart();
  const n = a === 'produk' && b && prod(b) ? prod(b).name : TITLES[a] || 'Tidak ditemukan';
  document.title = `${n} | ${brand()}, demo website`;
  if (last !== null && last !== key) { scrollTo(0, 0); $('#main').focus({ preventScroll: true }); }
  else if (again) { const e = $('#main ' + again); if (e) e.focus({ preventScroll: true }); }
  last = key;
}
function lightPart() { $$('.cut').forEach(c => c.classList.toggle('on', c.dataset.v === ui.part)); }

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
const hueName = i => prod(i.id).plain ? 'Putih dasar' : i.hue === 'x' ? 'Warna pilihan' : color(i.hue).name;
const total = () => list.reduce((n, i) => n + price(i) * i.qty, 0);
function showList() {
  openDlg('Daftar belanja', list.length ? `<ul class="bagl">${list.map((i, k) => `<li><i data-bg="${prod(i.id).plain ? color('beras').hex : i.hue === 'x' ? wall.hex : color(i.hue).hex}"></i><div><b>${esc(prod(i.id).name)} ${num(i.l)} liter</b><span>${hueName(i)}, ${rp(price(i))}</span></div><div class="qty"><button type="button" data-act="qty" data-v="${k}" data-n="-1" aria-label="Kurangi ${esc(prod(i.id).name)}">−</button><b>${i.qty}</b><button type="button" data-act="qty" data-v="${k}" data-n="1" aria-label="Tambah ${esc(prod(i.id).name)}">+</button></div></li>`).join('')}</ul><p class="sum"><span>Perkiraan total</span><b>${rp(total())}</b></p><button type="button" class="btn solid" data-act="order">Buat pesan WhatsApp</button>` : `<p>Belum ada isinya. Tambahkan produk, atau hitung dulu kebutuhan catnya.</p><div class="acts">${link('produk', 'Lihat produk', 'btn solid')}${link('hitung', 'Hitung cat', 'btn line')}</div>`);
}
/* Di demo pesan hanya diperlihatkan, tidak dikirim. */
function message(lines, note = 'Di website yang sudah jadi, tombol ini membuka WhatsApp ke nomor sales Anda dengan pesan yang sudah terisi. Di demo tidak ada yang dikirim.') {
  openDlg('Pesan siap dikirim', `<div class="wa"><p>${lines.map(esc).join('<br>')}</p></div><p class="fine">${note}</p><button type="button" class="btn solid" data-act="close">Mengerti</button>`);
}

/* ---------- panel ubah isi ---------- */
function panel(show = true) {
  const p = $('#panel'), b = state.brand; p.hidden = !show; document.body.classList.toggle('edit', show);
  if (!show) return;
  const f = (k, l, max) => `<label>${l}<input data-brand="${k}" maxlength="${max}" value="${esc(b[k])}"></label>`;
  p.innerHTML = `<div class="dlg-h"><h2 id="panelT">Ubah website ini</h2><button type="button" class="x" data-act="panel-x" aria-label="Tutup panel">×</button></div><p class="fine">Hasilnya langsung terlihat. Tidak ada yang disimpan.</p><div class="tabs" role="group" aria-label="Yang diubah"><button type="button" data-act="ptab" data-v="merek" aria-pressed="${ui.tab === 'merek'}">Merek</button><button type="button" data-act="ptab" data-v="produk" aria-pressed="${ui.tab === 'produk'}">Produk</button></div>` + (ui.tab === 'merek'
    ? `<div class="fields">${f('name', 'Nama usaha', 24)}${f('headline', 'Kalimat utama', 60)}${f('kind', 'Jenis produk', 24)}<div class="pair">${f('city', 'Kota', 24)}${f('since', 'Berdiri', 4)}</div><label>Warna merek<input type="color" id="hexc" value="${wall.hex}"></label>${f('notice', 'Pengumuman di atas halaman', 90)}</div>`
    : `<ul class="padm">${state.products.map(x => `<li><label class="chk"><input type="checkbox" data-show="${x.id}"${x.show ? ' checked' : ''}><span class="sr">Tampilkan ${esc(x.name)}</span></label><label>Nama<input data-pname="${x.id}" maxlength="16" value="${esc(x.name)}"></label><label>Harga ${num(x.sizes[0][0])} L<input type="number" min="0" step="1000" data-pprice="${x.id}" value="${x.sizes[0][1]}"></label></li>`).join('')}</ul>`) + '<button type="button" class="btn line" data-act="reset">Kembalikan seperti awal</button>';
}

/* ---------- kejadian ---------- */
const lineup = () => list.map(i => `${i.qty} x ${prod(i.id).name} ${num(i.l)} L, ${hueName(i)}`);
const seeList = '<button type="button" data-act="list">Lihat daftar</button>';
const ACT = {
  skip: () => $('#main').focus(),
  wall: b => paintWall(color(b.dataset.v)),
  part: b => { ui.part = b.dataset.v; $('#advice').innerHTML = advice(); $$('.parts button').forEach(x => x.setAttribute('aria-pressed', x.dataset.v === ui.part)); lightPart(); },
  cat: b => { ui.cat = b.dataset.v; render(); }, hue: b => { ui.hue = b.dataset.v; render(); }, size: b => { ui.size = +b.dataset.v; render(); },
  scene: b => { ui.scene = b.dataset.v; render(); }, surf: b => { ui.surf = b.dataset.v; render(); },
  dip: b => { ui.set = { ...ui.set, [ui.surf]: b.dataset.v }; render(); }, mix: () => { mix(); render(); },
  combo: b => { const c = COMBOS.find(x => x.id === b.dataset.v); ui.scene = c.scene; ui.set = { ...c.set }; ui.surf = 'wall'; location.hash = '#/studio'; },
  'calc-for': b => { ui.calc.prod = b.dataset.v; ui.calc.coats = prod(b.dataset.v).coats; location.hash = '#/hitung'; },
  'calc-add': () => { const r = solve(), hue = COLORS.some(c => c.id === wall.id) ? wall.id : 'x'; r.buy.forEach(([l, n]) => put(r.p.id, l, hue, n)); chrome(); toast('Masuk ke daftar belanja.', seeList); },
  add: b => { const p = prod(b.dataset.v); put(p.id, p.sizes[Math.min(ui.size, p.sizes.length - 1)][0], p.plain ? 'beras' : ui.hue || p.color); chrome(); toast(`${p.name} masuk ke daftar belanja.`, seeList); },
  'set-add': () => { const out = ui.scene === 'teras', s = out ? 'kemarau' : 'serambi'; [['wall', s], ['side', s], ['trim', out ? 'kusen' : s]].forEach(([k, id]) => put(id, prod(id).sizes[0][0], ui.set[k])); chrome(); toast('Tiga warna masuk ke daftar belanja.', seeList); },
  list: () => showList(),
  qty: b => { const i = list[+b.dataset.v]; i.qty += +b.dataset.n; if (i.qty < 1) list.splice(+b.dataset.v, 1); chrome(); showList(); },
  order: () => message([`Halo ${brand()}, saya mau pesan:`, ...lineup(), `Perkiraan total ${rp(total())}.`, 'Apakah stoknya tersedia?']),
  ask: () => message([`Halo ${brand()}, saya mau bertanya soal cat untuk rumah saya.`]),
  menu: b => { const on = document.body.classList.toggle('nav'); b.setAttribute('aria-expanded', on); },
  close: () => dlg.close(),
  panel: () => { panel(); $('#panel input').focus(); }, 'panel-x': () => { panel(false); $('[data-act=panel]').focus(); }, ptab: b => { ui.tab = b.dataset.v; panel(); $(`#panel [data-v=${ui.tab}]`).focus(); },
  reset: () => { reset(); setWall(wall); render(); panel(); toast('Website kembali seperti awal.'); }
};
document.addEventListener('click', ev => {
  const s = ev.target.closest('#stage [data-part]'); if (s) return ACT.surf({ dataset: { v: s.dataset.part } });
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
  if (t.id === 'hexc') { setWall({ id: 'x', name: 'Warna merek Anda', code: t.value.toUpperCase(), hex: t.value }); render(); }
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

reset(); setWall(wall); render();
