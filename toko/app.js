'use strict';
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const rp = n => 'Rp' + Math.round(n).toLocaleString('id-ID');
const num = n => Number(n).toLocaleString('id-ID', { maximumFractionDigits: 1 });
const MULAI = Date.now(), JAM = 36e5;
const tgl = (t, jam) => new Date(t).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' }) + (jam ? ', ' + new Date(t).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }) : '');

let S, ui;
function reset() {
  S = structuredClone(SEED);
  /* Pesanan contoh dilengkapi harga dan riwayatnya. */
  S.pesanan = S.pesanan.map(o => {
    const t = MULAI - o.umur * JAM, isi = o.isi.map(([id, w, n]) => ({ id, w, n, harga: brg(id).harga })), ongkir = tarif(o.kota, berat(isi))[o.kirim].biaya, alur = ['baru', 'kemas', 'kirim', 'selesai'], i = alur.indexOf(o.status);
    const riwayat = [['bayar', t], ...alur.slice(0, i + 1).map((s, k) => [s, t + [.4, Math.min(3, o.umur * .6), Math.min(20, o.umur * .8), Math.min(64, o.umur * .95)][k] * JAM])];
    return { ...o, waktu: t, isi, ongkir, potong: 0, kode: '', riwayat: o.bayar === 'cod' ? riwayat.slice(1) : riwayat };
  });
  ui = { kat: '', cari: '', warna: '', urut: 'laris', pilih: {}, foto: 0, n: 1, kota: 'Jakarta', keranjang: [], kode: '', galat: '', kirim: 'reguler', bayar: 'transfer', data: {}, saring: '', milik: [] };
}
const brg = id => S.barang.find(b => b.id === id);
const berat = isi => isi.reduce((n, i) => n + brg(i.id).berat * i.n, 0);
const jumlah = isi => isi.reduce((n, i) => n + (i.harga ?? brg(i.id).harga) * i.n, 0);
const sisa = b => Object.values(b.stok).reduce((a, n) => a + n, 0);
const warnaAwal = b => Object.keys(b.stok).find(w => b.stok[w] > 0) || Object.keys(b.stok)[0];
/* Berat dibulatkan ke atas per kg, dengan kelonggaran 300 gram seperti kebiasaan ekspedisi. */
function tarif(kota, gram) {
  const [, r, hari, k, cod] = KOTA.find(x => x[0] === kota), kg = Math.max(1, Math.ceil((gram - 300) / 1000));
  return { kg, cod: !!cod, reguler: { nama: 'Reguler', biaya: r * kg, hari: hari + ' hari' }, kilat: { nama: 'Kilat', biaya: k * kg, hari: '1-2 hari' } };
}
function cekKode(kode, isi, ongkir) {
  const v = S.voucher.find(x => x.kode === kode.trim().toUpperCase()), j = jumlah(isi);
  if (!v) return { galat: 'Kode ini tidak ditemukan. Periksa lagi hurufnya.' };
  if (!v.aktif) return { galat: `Voucher ${v.kode} sudah tidak berlaku.` };
  if (j < v.min) return { galat: `Voucher ${v.kode} berlaku mulai belanja ${rp(v.min)}. Kurang ${rp(v.min - j)} lagi.` };
  return { kode: v.kode, potong: v.jenis === 'persen' ? Math.round(j * v.nilai / 100) : v.jenis === 'ongkir' ? Math.min(ongkir, v.nilai) : Math.min(j, v.nilai) };
}
const isiVoucher = v => (v.jenis === 'persen' ? `Potongan ${v.nilai}%` : v.jenis === 'ongkir' ? `Potongan ongkir ${rp(v.nilai)}` : `Potongan ${rp(v.nilai)}`) + `, belanja mulai ${rp(v.min)}`;
function hitung() {
  const isi = ui.keranjang, t = tarif(ui.kota, berat(isi)), ongkir = t[ui.kirim].biaya, v = ui.kode ? cekKode(ui.kode, isi, ongkir) : {};
  return { isi, t, ongkir, sub: jumlah(isi), potong: v.potong || 0, kode: v.potong ? v.kode : '', galat: v.galat, total: jumlah(isi) + ongkir - (v.potong || 0) };
}

/* ---------- potongan tampilan ---------- */
const foto = (id, w, n = 1) => `foto/${id}-${w}-${n}.webp`;
const img = (id, w, n = 1, alt = '', muat = 'lazy') => `<img src="${foto(id, w, n)}" width="720" height="720" alt="${esc(alt)}" loading="${muat}">`;
const link = (h, t, c = '') => `<a href="#/${h}"${c ? ` class="${c}"` : ''}>${t}</a>`;
const opsi = (l, on) => l.map(([v, t]) => `<option value="${esc(v)}"${v === on ? ' selected' : ''}>${esc(t)}</option>`).join('');
const lencana = s => `<span class="st ${s}">${STATUS[s]}</span>`;
const lum = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255).map(v => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4).reduce((a, v, i) => a + v * [.2126, .7152, .0722][i], 0);
function cat() {
  const r = document.documentElement.style, h = S.toko.warna, terang = lum(h) > .4;
  r.setProperty('--b', h); r.setProperty('--on', lum(h) > .18 ? '#16181D' : '#fff'); r.setProperty('--bt', terang ? '#16181D' : h);
}
const penjual = () => rute()[0] === 'penjual';
const rute = () => decodeURIComponent(location.hash.replace(/^#\/?/, '')).split('/');
function rangka() {
  const [a, b] = rute(), n = ui.keranjang.reduce((x, i) => x + i.n, 0), jual = penjual(), baru = S.pesanan.filter(o => o.status === 'baru').length;
  document.title = `${S.toko.nama || 'Toko'} | Demo toko online`;
  document.body.classList.toggle('jual', jual);
  $('#sisi').innerHTML = `<a href="#/"${jual ? '' : ' aria-current="true"'}>Sisi pembeli</a><a href="#/penjual"${jual ? ' aria-current="true"' : ''}>Sisi penjual${baru ? ` (${baru})` : ''}</a>`;
  const p = $('#notice'); p.hidden = !S.toko.pengumuman || jual; p.textContent = S.toko.pengumuman;
  const logo = `<a class="logo" href="#/${jual ? 'penjual' : ''}"><span>${esc(S.toko.nama) || 'Nama toko'}</span></a>`;
  $('#top').innerHTML = jual
    ? `<div class="in bar">${logo}<nav class="menu" aria-label="Menu penjual">${[['', 'Pesanan'], ['barang', 'Barang'], ['voucher', 'Voucher'], ['laporan', 'Laporan'], ['toko', 'Tampilan toko']].map(([k, t]) => `<a href="#/penjual${k ? '/' + k : ''}"${(b || '') === k || (!k && /^BL-/.test(b || '')) ? ' aria-current="page"' : ''}>${t}</a>`).join('')}</nav></div>`
    : `<div class="in bar">${logo}<form class="cari" id="fCari" role="search"><label class="sr" for="cari">Cari barang</label><input id="cari" type="search" placeholder="Cari cangkir, rantang, panci" value="${esc(ui.cari)}" autocomplete="off"></form><nav class="menu" aria-label="Menu"><a href="#/lacak"${a === 'lacak' ? ' aria-current="page"' : ''}>Lacak pesanan</a><a href="#/bantuan"${a === 'bantuan' ? ' aria-current="page"' : ''}>Bantuan</a><a class="ker" href="#/keranjang"${a === 'keranjang' ? ' aria-current="page"' : ''}>Keranjang <b>${n}</b></a></nav></div>`;
  $('#foot').innerHTML = `<div class="in kaki">${jual ? '' : `<div><b>${esc(S.toko.nama)}</b><p>Jl. Contoh Pasar Pagi No. 14, ${esc(S.toko.kota)}<br>${esc(S.toko.telepon)}<br>Senin sampai Sabtu, 08.00 sampai 16.00</p></div><div>${link('bantuan', 'Perawatan dan retur')}${link('lacak', 'Lacak pesanan')}${link('keranjang', 'Keranjang')}</div>`}<div class="buat"><p>Toko contoh buatan Prasetyo Utomo. Nama, harga, dan pesanan karangan. Gambar barang dibuat dengan Blender.</p><p><a href="https://wa.me/6285719004019?text=Halo%20Prasetyo%2C%20saya%20sudah%20mencoba%20demo%20toko%20online." target="_blank" rel="noopener">Pesan toko online seperti ini</a><a href="https://prasetyo44.github.io/Portofolio-V2/">Portofolio Prasetyo</a><button type="button" class="tl" data-act="ulang">Kembalikan demo seperti awal</button></p></div></div>`;
}

/* ---------- pembeli: katalog ---------- */
function saring() {
  const q = ui.cari.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const l = S.barang.filter(b => b.tampil && (!ui.kat || b.kat === ui.kat) && (!ui.warna || ui.warna in b.stok) && q.every(k => [b.nama, b.kat, b.ket, ...Object.keys(b.stok)].join(' ').toLowerCase().includes(k)));
  return l.sort({ laris: (a, b) => b.terjual - a.terjual, murah: (a, b) => a.harga - b.harga, mahal: (a, b) => b.harga - a.harga }[ui.urut]);
}
function kartu(b) {
  const w = ui.warna && ui.warna in b.stok ? ui.warna : ui.pilih[b.id] || Object.keys(b.stok)[0], habis = !b.stok[w];
  return `<li><a class="gb" href="#/barang/${b.id}/${w}" tabindex="-1" aria-hidden="true">${img(b.id, w)}</a><div class="tt">${titikWarna(b, w, 'intip')}</div><a class="nm" href="#/barang/${b.id}/${w}">${esc(b.nama)}</a><p class="hg">${rp(b.harga)}${b.normal > b.harga ? ` <s>${rp(b.normal)}</s>` : ''}</p><p class="kt">${habis ? `${WARNA[w][0]} habis` : b.stok[w] < 5 ? `Tinggal ${b.stok[w]}` : `Terjual ${num(b.terjual)}`}</p></li>`;
}
const titikWarna = (b, on, act) => Object.keys(b.stok).map(w => `<button type="button" class="tw ${w}" data-act="${act}" data-id="${b.id}" data-v="${w}" aria-pressed="${w === on}" aria-label="${WARNA[w][0]}${b.stok[w] ? '' : ', habis'}" title="${WARNA[w][0]}"></button>`).join('');
const daftar = () => { const l = saring(); return `<p class="hit" role="status">${l.length} barang${ui.cari ? ` untuk "${esc(ui.cari)}"` : ''}</p>` + (l.length ? `<ul class="rak">${l.map(kartu).join('')}</ul>` : `<div class="kosong"><p>Tidak ada barang yang cocok.</p><button type="button" class="btn garis" data-act="bersih">Tampilkan semua barang</button></div>`); };
function vDepan() {
  const t = TITIK.filter(([id]) => brg(id).tampil);
  return `<section class="dapur" aria-label="Foto dapur"><div class="df"><img src="foto/dapur.webp" width="1920" height="860" alt="Rak dapur kayu berisi piring, teko, rantang, dan cangkir enamel">${t.map(([id, w, x, y]) => `<a class="tk" href="#/barang/${id}/${w}" data-x="${x}" data-y="${y}"><span>${esc(brg(id).nama)}<b>${rp(brg(id).harga)}</b></span></a>`).join('')}</div></section>
  <section class="in buka"><h1>${esc(S.toko.kalimat) || 'Tulis kalimat pembuka toko Anda'}</h1><p>Dikirim dari ${esc(S.toko.kota)} setiap hari kerja. Pesanan sebelum pukul 14.00 berangkat hari itu juga. Klik barang di foto untuk membukanya.</p></section>
  <section class="in" id="katalog"><div class="alat"><div class="kat" role="group" aria-label="Kategori">${['', ...KATEGORI].map(k => `<button type="button" data-act="kat" data-v="${k}" aria-pressed="${ui.kat === k}">${k || 'Semua'}</button>`).join('')}</div><div class="pil"><label><span class="sr">Warna</span><select id="fWarna">${opsi([['', 'Semua warna'], ...Object.entries(WARNA).map(([k, v]) => [k, v[0]])], ui.warna)}</select></label><label><span class="sr">Urutkan</span><select id="fUrut">${opsi([['laris', 'Paling laris'], ['murah', 'Harga terendah'], ['mahal', 'Harga tertinggi']], ui.urut)}</select></label></div></div><div id="daftar">${daftar()}</div></section>
  <section class="in dua info"><div><h2>Ongkir ke kota Anda</h2>${ongkirBox([{ id: 'cangkir', n: 4 }], 'Contoh untuk empat cangkir')}</div><div><h2>Yang sering ditanyakan</h2>${tanya(BANTUAN.slice(0, 3))}${link('bantuan', 'Semua pertanyaan')}</div></section>`;
}
const tanya = l => l.map(([q, a]) => `<details><summary>${q}</summary><p>${a}</p></details>`).join('');
const ongkirBox = (isi, ket) => `<div class="ok"><label>Kota tujuan<select id="fKota">${opsi(KOTA.map(k => [k[0], k[0]]), ui.kota)}</select></label><div id="okHasil" data-isi="${esc(JSON.stringify(isi))}" data-ket="${esc(ket)}">${okHasil(isi, ket)}</div></div>`;
const okHasil = (isi, ket) => { const t = tarif(ui.kota, berat(isi)); return `<table class="tb"><tbody>${[t.reguler, t.kilat].map(x => `<tr><td>${x.nama}</td><td>${x.hari}</td><td class="r">${rp(x.biaya)}</td></tr>`).join('')}</tbody></table><p class="kt">${ket}, dihitung ${t.kg} kg. ${t.cod ? 'Bisa bayar di tempat.' : 'Belum bisa bayar di tempat.'}</p>`; };

/* ---------- pembeli: halaman barang ---------- */
function vBarang(id, w) {
  const b = brg(id); if (!b || !b.tampil) return vHilang();
  if (!(w in b.stok)) w = warnaAwal(b);
  const st = b.stok[w], punya = ui.keranjang.find(i => i.id === id && i.w === w)?.n || 0, bisa = st - punya; ui.n = Math.max(1, Math.min(ui.n, bisa || 1));
  const f = [[w, 1, `${b.nama}, ${WARNA[w][0]}`], [b.foto2, 2, `${b.nama} di atas taplak`]], k = f[ui.foto];
  const lain = S.barang.filter(x => x.tampil && x.id !== id && w in x.stok).sort((x, y) => (y.kat === b.kat) - (x.kat === b.kat) || y.terjual - x.terjual).slice(0, 4);
  return `<nav class="in jejak" aria-label="Letak halaman">${link('', 'Semua barang')}<button type="button" class="tl" data-act="ke-kat" data-v="${b.kat}">${b.kat}</button></nav>
  <section class="in pd"><div class="gal"><div class="besar">${img(id, k[0], k[1], k[2], 'eager')}</div><div class="kecil">${f.map((x, i) => `<button type="button" data-act="foto" data-v="${i}" aria-pressed="${ui.foto === i}" aria-label="Foto ${i + 1}">${img(id, x[0], x[1])}</button>`).join('')}</div></div>
  <div class="ur"><h1>${esc(b.nama)}</h1><p class="hg">${rp(b.harga)}${b.normal > b.harga ? ` <s>${rp(b.normal)}</s>` : ''}</p>
  <p class="lb">Warna: <b>${WARNA[w][0]}</b></p><div class="wr">${Object.keys(b.stok).map(x => `<a href="#/barang/${id}/${x}" class="${b.stok[x] ? '' : 'habis'}"${x === w ? ' aria-current="true"' : ''}>${img(id, x, 1, '', 'eager')}<span>${WARNA[x][0]}${b.stok[x] ? '' : ' (habis)'}</span></a>`).join('')}</div>
  ${bisa > 0 ? `<div class="beli"><div class="qty"><button type="button" data-act="n" data-v="-1" aria-label="Kurangi jumlah"${ui.n < 2 ? ' disabled' : ''}>−</button><output>${ui.n}</output><button type="button" data-act="n" data-v="1" aria-label="Tambah jumlah"${ui.n >= bisa ? ' disabled' : ''}>+</button></div><button type="button" class="btn" data-act="masuk" data-id="${id}" data-v="${w}">Masukkan keranjang</button><button type="button" class="btn garis" data-act="langsung" data-id="${id}" data-v="${w}">Beli sekarang</button></div><p class="kt">Stok ${st}${punya ? `, ${punya} sudah di keranjang Anda` : ''}. Terjual ${num(b.terjual)}.</p>` : `<p class="abis">${punya ? `Semua stok (${punya}) sudah ada di keranjang Anda.` : `${WARNA[w][0]} sedang habis. Pilih warna lain.`}</p>`}
  <p class="ket">${esc(b.ket)}</p>
  <table class="tb sp"><tbody>${[['Ukuran', b.ukuran], ['Isi', b.isi], ['Berat', num(b.berat) + ' gram'], ['Bahan', 'Baja berlapis enamel'], ['Kompor', ['teko', 'cerek', 'panci', 'wajan'].includes(id) ? 'Gas dan induksi' : '']].filter(x => x[1]).map(([x, y]) => `<tr><th>${x}</th><td>${y}</td></tr>`).join('')}</tbody></table>
  ${ongkirBox([{ id, n: 1 }], 'Untuk satu buah')}</div></section>
  ${lain.length ? `<section class="in"><h2>Barang lain warna ${WARNA[w][0].toLowerCase()}</h2><ul class="rak">${lain.map(x => { const s = ui.warna; ui.warna = w; const h = kartu(x); ui.warna = s; return h; }).join('')}</ul></section>` : ''}`;
}

/* ---------- pembeli: keranjang dan pembayaran ---------- */
const barisIsi = (i, tombol) => { const b = brg(i.id); return `<li><a href="#/barang/${i.id}/${i.w}" tabindex="-1" aria-hidden="true">${img(i.id, i.w)}</a><div><a href="#/barang/${i.id}/${i.w}">${esc(b.nama)}</a><span>${WARNA[i.w][0]}</span>${tombol ? `<div class="qty"><button type="button" data-act="ubah" data-id="${i.id}" data-w="${i.w}" data-v="-1" aria-label="Kurangi ${esc(b.nama)} ${WARNA[i.w][0]}">−</button><output>${i.n}</output><button type="button" data-act="ubah" data-id="${i.id}" data-w="${i.w}" data-v="1" aria-label="Tambah ${esc(b.nama)} ${WARNA[i.w][0]}"${i.n >= b.stok[i.w] ? ' disabled' : ''}>+</button></div>` : `<span>${i.n} x ${rp(i.harga ?? b.harga)}</span>`}</div><p class="r">${rp((i.harga ?? b.harga) * i.n)}${tombol ? `<button type="button" class="tl" data-act="hapus" data-id="${i.id}" data-w="${i.w}" aria-label="Hapus ${esc(b.nama)} ${WARNA[i.w][0]}">Hapus</button>` : ''}</p></li>`; };
const rincian = (h, akhir = 'Total') => `<dl class="rc"><div><dt>Harga barang</dt><dd>${rp(h.sub)}</dd></div><div><dt>Ongkir</dt><dd>${rp(h.ongkir)}</dd></div>${h.potong ? `<div class="ptg"><dt>Voucher ${esc(h.kode)}</dt><dd>-${rp(h.potong)}</dd></div>` : ''}<div class="tot"><dt>${akhir}</dt><dd>${rp(h.total)}</dd></div></dl>`;
function kotakKode(h) {
  const ada = S.voucher.filter(v => v.aktif);
  return h.kode ? `<p class="vc">Voucher <b>${h.kode}</b> dipakai. <button type="button" class="tl" data-act="lepas">Lepas</button></p>` : `<form id="fKode" class="kode" novalidate><label for="kode">Kode voucher</label><div><input id="kode" name="kode" value="${esc(ui.kode)}" autocomplete="off" autocapitalize="characters"><button class="btn garis">Pakai</button></div><p class="err" role="alert">${esc(h.galat || ui.galat || '')}</p></form>${ada.length ? `<ul class="vl">${ada.map(v => `<li><button type="button" class="tl" data-act="kode" data-v="${esc(v.kode)}">${esc(v.kode)}</button> ${isiVoucher(v)}</li>`).join('')}</ul>` : ''}`;
}
function vKeranjang() {
  if (!ui.keranjang.length) return `<section class="in sempit"><h1>Keranjang</h1><div class="kosong"><p>Belum ada barang di keranjang.</p>${link('', 'Lihat barang', 'btn')}</div></section>`;
  const h = hitung();
  return `<section class="in"><h1>Keranjang</h1><div class="krj"><ul class="isi">${h.isi.map(i => barisIsi(i, true)).join('')}</ul><div class="samping"><label>Kirim ke<select id="fKota" data-ulang="1">${opsi(KOTA.map(k => [k[0], k[0]]), ui.kota)}</select></label>${kotakKode(h)}${rincian(h)}${link('bayar', 'Lanjut ke pembayaran', 'btn penuh')}<p class="kt">Berat ${num(berat(h.isi) / 1000)} kg, dihitung ${h.t.kg} kg. Ongkir memakai kiriman ${h.t[ui.kirim].nama.toLowerCase()}.</p></div></div></section>`;
}
function vBayar() {
  if (!ui.keranjang.length) return vKeranjang();
  const h = hitung(), d = ui.data; if (ui.bayar === 'cod' && !h.t.cod) ui.bayar = 'transfer';
  const radio = (nm, v, on, a, b, c = '', mati) => `<label class="rd${mati ? ' mati' : ''}"><input type="radio" name="${nm}" value="${v}"${on ? ' checked' : ''}${mati ? ' disabled' : ''}><span><b>${a}</b>${b}</span>${c ? `<em>${c}</em>` : ''}</label>`;
  return `<section class="in"><h1>Pembayaran</h1><form id="fBayar" class="krj" novalidate><div class="isian">
  <fieldset><legend>Alamat kirim</legend><p class="catat">Ini demo, jadi jangan isi data asli. <button type="button" class="tl" data-act="contoh">Isi dengan data contoh</button></p>
  <div class="kolom"><label>Nama penerima<input name="nama" value="${esc(d.nama)}" autocomplete="off"></label><label>Nomor WhatsApp<input name="telp" value="${esc(d.telp)}" inputmode="tel" autocomplete="off"></label><label class="lebar">Alamat lengkap<textarea name="alamat" rows="2" autocomplete="off">${esc(d.alamat)}</textarea></label><label>Kota<select id="fKota" data-ulang="1">${opsi(KOTA.map(k => [k[0], k[0]]), ui.kota)}</select></label><label>Catatan untuk penjual<input name="catatan" value="${esc(d.catatan)}" autocomplete="off"></label></div></fieldset>
  <fieldset><legend>Pengiriman</legend>${['reguler', 'kilat'].map(k => radio('kirim', k, ui.kirim === k, h.t[k].nama, h.t[k].hari, rp(h.t[k].biaya))).join('')}</fieldset>
  <fieldset><legend>Cara bayar</legend>${Object.entries(BAYAR).map(([k, [a, b]]) => radio('bayar', k, ui.bayar === k, a, k === 'cod' && !h.t.cod ? `Belum tersedia untuk ${ui.kota}` : b, '', k === 'cod' && !h.t.cod)).join('')}</fieldset></div>
  <div class="samping"><h2>Pesanan Anda</h2><ul class="isi rapat">${h.isi.map(i => barisIsi(i)).join('')}</ul>${rincian(h)}<p class="err" id="errBayar" role="alert"></p><button class="btn penuh">Buat pesanan</button></div></form></section>`;
}
function buatPesanan() {
  const h = hitung(), no = 'BL-' + (Math.max(...S.pesanan.map(o => +o.no.slice(3))) + 1), t = Date.now(), cod = ui.bayar === 'cod';
  S.pesanan.unshift({ no, nama: ui.data.nama.trim(), telp: ui.data.telp.trim(), alamat: ui.data.alamat.trim(), catatan: (ui.data.catatan || '').trim(), kota: ui.kota, isi: h.isi.map(i => ({ ...i, harga: brg(i.id).harga })), kirim: ui.kirim, bayar: ui.bayar, ongkir: h.ongkir, potong: h.potong, kode: h.kode, status: cod ? 'baru' : 'bayar', waktu: t, riwayat: [[cod ? 'baru' : 'bayar', t]] });
  h.isi.forEach(i => { brg(i.id).stok[i.w] -= i.n; });
  const v = S.voucher.find(x => x.kode === h.kode); if (v) v.pakai++;
  ui.keranjang = []; ui.kode = ''; ui.milik.unshift(no); location.hash = '#/pesanan/' + no;
}
const totalPesanan = o => ({ sub: jumlah(o.isi), ongkir: o.ongkir, potong: o.potong, kode: o.kode, total: jumlah(o.isi) + o.ongkir - o.potong });
const KATA = { bayar: 'Pesanan dibuat', baru: 'Pesanan diterima penjual', kemas: 'Barang dikemas', kirim: 'Paket diserahkan ke kurir', selesai: 'Paket sampai', batal: 'Pesanan dibatalkan' };
const riwayat = o => `<ol class="rw">${[...o.riwayat].reverse().map(([s, t]) => `<li><b>${KATA[s]}${s === 'kirim' && o.resi ? `, resi ${esc(o.resi)}` : ''}</b><span>${tgl(t, 1)}</span></li>`).join('')}</ol>`;
const alamat = o => `<p>${esc(o.nama)}<br>${esc(o.telp)}<br>${esc(o.alamat)}, ${esc(o.kota)}${o.catatan ? `<br>Catatan: ${esc(o.catatan)}` : ''}</p>`;
function vPesanan(no) {
  const o = S.pesanan.find(x => x.no === no); if (!o) return vHilang();
  const h = totalPesanan(o), tunggu = o.status === 'bayar';
  return `<section class="in"><h1>${tunggu ? `Bayar ${rp(h.total)}` : `Pesanan ${o.no}`}</h1><p class="sub">${lencana(o.status)} ${tunggu ? `Nomor pesanan ${o.no}, bayar sebelum ${tgl(o.waktu + 24 * JAM, 1)}` : `Dibuat ${tgl(o.waktu, 1)}`}</p>
  <div class="krj"><div>${tunggu ? `<div class="byr">${o.bayar === 'qris' ? '<div class="qr" role="img" aria-label="Tempat kode QR">Kode QR tampil di sini</div><p>Pada toko sungguhan, kode QRIS dari penyedia pembayaran muncul di kotak ini dan statusnya berubah sendiri setelah dibayar.</p>' : '<p class="rek">0000 0000 0000 0000<span>Nomor rekening virtual contoh, tidak bisa dibayar</span></p>'}<button type="button" class="btn" data-act="lunas" data-v="${o.no}">Anggap sudah dibayar</button></div>` : ''}
  ${['baru', 'kemas'].includes(o.status) && ui.milik.includes(no) ? `<p class="arah">Pesanan ini sudah masuk ke penjual. Buka ${link('penjual/' + o.no, 'sisi penjual')} untuk mengemas dan mengirimnya, lalu lihat statusnya berubah di sini.</p>` : ''}
  <h2>Perjalanan pesanan</h2>${riwayat(o)}<h2>Dikirim ke</h2>${alamat(o)}</div><div class="samping"><ul class="isi rapat">${o.isi.map(i => barisIsi(i)).join('')}</ul>${rincian(h)}<p class="kt">${BAYAR[o.bayar][0]}, kiriman ${o.kirim}.</p></div></div></section>`;
}
const vLacak = () => `<section class="in sempit"><h1>Lacak pesanan</h1><form id="fLacak" class="kode" novalidate><label for="no">Nomor pesanan</label><div><input id="no" name="no" placeholder="BL-2413" autocomplete="off"><button class="btn">Lacak</button></div><p class="err" role="alert"></p></form>${ui.milik.length ? `<h2>Pesanan Anda</h2><ul class="mil">${ui.milik.map(n => { const o = S.pesanan.find(x => x.no === n); return `<li>${link('pesanan/' + n, n)} ${lencana(o.status)}<span>${rp(totalPesanan(o).total)}</span></li>`; }).join('')}</ul>` : `<p class="kt">Belum punya pesanan? Coba nomor contoh ${link('pesanan/BL-2413', 'BL-2413')} yang sedang dikirim.</p>`}</section>`;
const vBantuan = () => `<section class="in sempit"><h1>Perawatan dan retur</h1>${tanya(BANTUAN)}<p class="kt">Pertanyaan lain dijawab di ${esc(S.toko.telepon)} pada jam buka.</p></section>`;
const vHilang = () => `<section class="in sempit"><h1>Halaman ini tidak ada</h1><p>Barangnya mungkin sedang disembunyikan penjual, atau alamatnya salah.</p><p>${link('', 'Lihat semua barang', 'btn')}</p></section>`;

/* ---------- penjual ---------- */
const LANJUT = { bayar: ['Tandai lunas', 'baru'], baru: ['Mulai kemas', 'kemas'], kemas: ['Serahkan ke kurir', 'kirim'], kirim: ['Tandai sampai', 'selesai'] };
const tombolLanjut = (o, c = '') => LANJUT[o.status] ? `<button type="button" class="btn ${c}" data-act="maju" data-v="${o.no}">${LANJUT[o.status][0]}</button>` : '';
function maju(o, s) {
  o.status = s; o.riwayat.push([s, Date.now()]);
  if (s === 'kirim') o.resi = 'CTH00' + (32000 + +o.no.slice(3) % 1000);
  if (s === 'batal') o.isi.forEach(i => { brg(i.id).stok[i.w] += i.n; });
}
function pPesanan() {
  const l = S.pesanan.filter(o => !ui.saring || o.status === ui.saring), n = s => S.pesanan.filter(o => o.status === s).length;
  return `<section class="in"><h1>Pesanan</h1><div class="kat" role="group" aria-label="Saring status"><button type="button" data-act="saring" data-v="" aria-pressed="${!ui.saring}">Semua ${S.pesanan.length}</button>${Object.keys(STATUS).filter(s => n(s) || ui.saring === s).map(s => `<button type="button" data-act="saring" data-v="${s}" aria-pressed="${ui.saring === s}">${STATUS[s]} ${n(s)}</button>`).join('')}</div>
  ${l.length ? `<table class="tb ps"><thead><tr><th>Pesanan</th><th>Pembeli</th><th>Barang</th><th class="r">Total</th><th>Status</th><th><span class="sr">Tindakan</span></th></tr></thead><tbody>${l.map(o => `<tr><td><a href="#/penjual/${o.no}">${o.no}</a><span>${tgl(o.waktu, 1)}</span></td><td>${esc(o.nama)}<span>${esc(o.kota)}</span></td><td>${o.isi.map(i => `${i.n} ${esc(brg(i.id).nama)}, ${i.w}`).join('<br>')}</td><td class="r">${rp(totalPesanan(o).total)}<span>${BAYAR[o.bayar][0]}</span></td><td>${lencana(o.status)}</td><td class="r">${tombolLanjut(o, 'kc garis')}</td></tr>`).join('')}</tbody></table>` : '<p class="kosong">Tidak ada pesanan dengan status ini.</p>'}</section>`;
}
function pRinci(no) {
  const o = S.pesanan.find(x => x.no === no); if (!o) return vHilang();
  return `<nav class="in jejak">${link('penjual', 'Semua pesanan')}</nav><section class="in"><h1>Pesanan ${o.no}</h1><p class="sub">${lencana(o.status)} Dibuat ${tgl(o.waktu, 1)}</p><div class="krj"><div><div class="aksi">${tombolLanjut(o)}${['bayar', 'baru', 'kemas'].includes(o.status) ? `<button type="button" class="btn garis" data-act="batal" data-v="${o.no}">Batalkan pesanan</button>` : ''}${link('pesanan/' + o.no, 'Lihat dari sisi pembeli')}</div>
  <div class="label"><p class="lh"><b>${esc(S.toko.nama)}</b><span>${o.kirim === 'kilat' ? 'KILAT' : 'REGULER'}${o.bayar === 'cod' ? ', COD ' + rp(totalPesanan(o).total) : ''}</span></p><p class="resi">${o.resi || 'Resi terbit saat diserahkan ke kurir'}</p><div><p><span>Penerima</span><br>${esc(o.nama)}<br>${esc(o.telp)}<br>${esc(o.alamat)}<br><b>${esc(o.kota)}</b></p><p><span>Pengirim</span><br>${esc(S.toko.nama)}<br>${esc(S.toko.telepon)}<br>${esc(S.toko.kota)}</p></div><p class="lk">${num(berat(o.isi) / 1000)} kg. ${o.isi.map(i => `${i.n} ${esc(brg(i.id).nama)} ${i.w}`).join(', ')}${o.catatan ? `. Catatan: ${esc(o.catatan)}` : ''}</p></div><button type="button" class="tl cetak" data-act="cetak">Cetak label kirim</button><h2>Riwayat</h2>${riwayat(o)}</div><div class="samping"><ul class="isi rapat">${o.isi.map(i => barisIsi(i)).join('')}</ul>${rincian(totalPesanan(o))}</div></div></section>`;
}
const pBarang = () => `<section class="in"><h1>Barang</h1><p class="sub">Ubah harga atau stok, lalu buka sisi pembeli. Perubahannya langsung terlihat.</p><table class="tb br"><thead><tr><th colspan="2">Barang</th><th>Harga</th><th>Stok per warna</th><th>Tampil</th></tr></thead><tbody>${S.barang.map(b => `<tr><td class="kc">${img(b.id, Object.keys(b.stok)[0])}</td><td><a href="#/barang/${b.id}">${esc(b.nama)}</a><span>${b.kat}</span></td><td><label class="sr" for="h-${b.id}">Harga ${esc(b.nama)}</label><input id="h-${b.id}" data-harga="${b.id}" type="number" min="0" step="1000" value="${b.harga}" inputmode="numeric"></td><td><div class="stk">${Object.keys(b.stok).map(w => `<label><i class="tw ${w}"></i><span class="sr">Stok ${esc(b.nama)} ${WARNA[w][0]}</span><input data-stok="${b.id}" data-w="${w}" type="number" min="0" value="${b.stok[w]}" inputmode="numeric" class="${b.stok[w] < 5 ? 'tipis' : ''}"></label>`).join('')}</div></td><td><input type="checkbox" data-tampil="${b.id}"${b.tampil ? ' checked' : ''} aria-label="Tampilkan ${esc(b.nama)}"></td></tr>`).join('')}</tbody></table></section>`;
const pVoucher = () => `<section class="in"><h1>Voucher</h1><div class="krj"><table class="tb"><thead><tr><th>Kode</th><th>Isi</th><th class="r">Dipakai</th><th>Aktif</th></tr></thead><tbody>${S.voucher.map((v, i) => `<tr><td><b>${esc(v.kode)}</b></td><td>${isiVoucher(v)}</td><td class="r">${v.pakai} kali</td><td><input type="checkbox" data-vaktif="${i}"${v.aktif ? ' checked' : ''} aria-label="Aktifkan ${esc(v.kode)}"></td></tr>`).join('')}</tbody></table><form id="fVoucher" class="samping" novalidate><h2>Voucher baru</h2><label>Kode<input name="kode" autocomplete="off" maxlength="16"></label><label>Jenis<select name="jenis">${opsi([['persen', 'Potongan persen'], ['potongan', 'Potongan rupiah'], ['ongkir', 'Potongan ongkir']], 'persen')}</select></label><label>Nilai<input name="nilai" type="number" min="1" inputmode="numeric"></label><label>Belanja minimal (Rp)<input name="min" type="number" min="0" step="1000" value="0" inputmode="numeric"></label><p class="err" role="alert"></p><button class="btn penuh">Tambah voucher</button></form></div></section>`;
function pLaporan() {
  const sah = S.pesanan.filter(o => !['bayar', 'batal'].includes(o.status)), hari = [...Array(7)].map((_, i) => { const d = new Date(MULAI); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - 6 + i); const e = new Date(d); e.setDate(e.getDate() + 1); return { d, n: sah.filter(o => o.waktu >= d && o.waktu < e).reduce((a, o) => a + jumlah(o.isi) - (o.potong || 0), 0) }; });
  const m = Math.max(1, ...hari.map(h => h.n)), jual = {}; sah.forEach(o => o.isi.forEach(i => { jual[i.id] = (jual[i.id] || 0) + i.n; }));
  const tipis = S.barang.flatMap(b => Object.entries(b.stok).filter(([, n]) => n < 5).map(([w, n]) => [b, w, n])).sort((a, b) => a[2] - b[2]);
  const total = hari.reduce((a, h) => a + h.n, 0);
  return `<section class="in"><h1>Laporan</h1><p class="sub">Penjualan 7 hari terakhir ${rp(total)}, di luar ongkir dan pesanan yang belum dibayar.</p>
  <table class="tb gr"><caption class="sr">Penjualan per hari</caption><tbody>${hari.map(h => `<tr><th scope="row">${h.d.toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'short' })}</th><td><i data-lebar="${(h.n / m * 100).toFixed(1)}"></i></td><td class="r">${rp(h.n)}</td></tr>`).join('')}</tbody></table>
  <div class="dua"><div><h2>Paling banyak terjual minggu ini</h2><table class="tb"><tbody>${Object.entries(jual).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([id, n]) => `<tr><td>${esc(brg(id).nama)}</td><td class="r">${n} buah</td></tr>`).join('')}</tbody></table></div><div><h2>Stok perlu ditambah</h2>${tipis.length ? `<table class="tb"><tbody>${tipis.map(([b, w, n]) => `<tr><td>${esc(b.nama)}, ${WARNA[w][0].toLowerCase()}</td><td class="r">${n ? 'Sisa ' + n : 'Habis'}</td></tr>`).join('')}</tbody></table>` : '<p>Semua stok masih cukup.</p>'}</div></div></section>`;
}
const pToko = () => `<section class="in"><h1>Tampilan toko</h1><p class="sub">Coba pasang nama usaha Anda, lalu buka ${link('', 'sisi pembeli')}.</p><div class="kolom sempitk">${[['nama', 'Nama toko', 18], ['kota', 'Kota pengirim', 30], ['kalimat', 'Kalimat pembuka', 80], ['telepon', 'Nomor telepon', 20], ['pengumuman', 'Pengumuman di atas halaman', 120]].map(([k, t, m]) => `<label>${t}<input data-toko="${k}" value="${esc(S.toko[k])}" maxlength="${m}" autocomplete="off"></label>`).join('')}<label>Warna toko<input type="color" data-toko="warna" value="${S.toko.warna}"></label></div></section>`;
const vJual = b => !b ? pPesanan() : /^BL-/.test(b) ? pRinci(b) : ({ barang: pBarang, voucher: pVoucher, laporan: pLaporan, toko: pToko }[b] || vHilang)();

/* ---------- jalannya aplikasi ---------- */
const HAL = { '': vDepan, barang: vBarang, keranjang: vKeranjang, bayar: vBayar, pesanan: vPesanan, lacak: vLacak, bantuan: vBantuan, penjual: vJual };
function pasang(r = document) {
  $$('.tk', r).forEach(e => { e.style.left = e.dataset.x + '%'; e.style.top = e.dataset.y + '%'; });
  $$('[data-lebar]', r).forEach(e => { e.style.width = e.dataset.lebar + '%'; });
}
function gambar() {
  const [a, b, c] = rute(), v = HAL[a] || vHilang, f = document.activeElement, kunci = f?.dataset?.act ? `[data-act="${f.dataset.act}"]${['id', 'w', 'v'].map(k => f.dataset[k] != null ? `[data-${k}="${CSS.escape(f.dataset[k])}"]` : '').join('')}` : f?.id && f.id !== 'main' ? '#' + CSS.escape(f.id) : '';
  rangka(); $('#main').innerHTML = v(b, c); pasang();
  if (kunci) { const e = $(kunci); if (e) e.focus({ preventScroll: true }); }
}
let tim; function kabar(t, h = '') { const e = $('#toast'); e.innerHTML = `<span>${esc(t)}</span>${h}`; e.classList.add('on'); clearTimeout(tim); tim = setTimeout(() => e.classList.remove('on'), 4200); }
const ganti = () => { const d = $('#daftar'); if (d) { d.innerHTML = daftar(); } };
function masuk(id, w, n) { const i = ui.keranjang.find(x => x.id === id && x.w === w), maks = brg(id).stok[w]; if (i) i.n = Math.min(maks, i.n + n); else ui.keranjang.push({ id, w, n: Math.min(maks, n) }); ui.n = 1; }
const pesan = no => S.pesanan.find(o => o.no === no);
const AKSI = {
  skip: () => $('#main').focus(),
  kat: b => { ui.kat = b.dataset.v; $$('[data-act=kat]').forEach(x => x.setAttribute('aria-pressed', x === b)); ganti(); },
  'ke-kat': b => { ui.kat = b.dataset.v; ui.cari = ''; ui.warna = ''; ui.keKatalog = true; location.hash = '#/'; },
  bersih: () => { ui.kat = ui.cari = ui.warna = ''; gambar(); },
  intip: b => { ui.pilih[b.dataset.id] = b.dataset.v; const li = b.closest('li'), s = ui.warna; ui.warna = ''; li.outerHTML = kartu(brg(b.dataset.id)); ui.warna = s; const e = $(`[data-act=intip][data-id="${b.dataset.id}"][data-v="${b.dataset.v}"]`); if (e) e.focus({ preventScroll: true }); },
  foto: b => { ui.foto = +b.dataset.v; gambar(); },
  n: b => { ui.n += +b.dataset.v; gambar(); },
  masuk: b => { masuk(b.dataset.id, b.dataset.v, ui.n); gambar(); kabar('Masuk ke keranjang.', link('keranjang', 'Buka keranjang')); },
  langsung: b => { masuk(b.dataset.id, b.dataset.v, ui.n); location.hash = '#/bayar'; },
  ubah: b => { const i = ui.keranjang.find(x => x.id === b.dataset.id && x.w === b.dataset.w); i.n += +b.dataset.v; if (i.n < 1) ui.keranjang.splice(ui.keranjang.indexOf(i), 1); gambar(); },
  hapus: b => { const k = ui.keranjang.findIndex(x => x.id === b.dataset.id && x.w === b.dataset.w), [i] = ui.keranjang.splice(k, 1); gambar(); ui.balik = [k, i]; kabar('Barang dihapus dari keranjang.', '<button type="button" data-act="balik">Kembalikan</button>'); },
  balik: () => { if (ui.balik) { ui.keranjang.splice(ui.balik[0], 0, ui.balik[1]); ui.balik = null; gambar(); $('#toast').classList.remove('on'); } },
  kode: b => pakaiKode(b.dataset.v), lepas: () => { ui.kode = ''; gambar(); },
  contoh: () => { ui.data = { nama: 'Pembeli Contoh', telp: '0812 0000 0000', alamat: 'Jl. Contoh Mawar No. 10, RT 02 RW 05', catatan: 'Tolong dibungkus koran dobel' }; gambar(); },
  lunas: b => { const o = pesan(b.dataset.v); maju(o, 'baru'); gambar(); scrollTo(0, 0); kabar('Pembayaran contoh diterima.'); },
  saring: b => { ui.saring = b.dataset.v; gambar(); },
  maju: b => { const o = pesan(b.dataset.v); maju(o, LANJUT[o.status][1]); gambar(); kabar(`${o.no}: ${STATUS[o.status].toLowerCase()}.`); },
  batal: b => { const o = pesan(b.dataset.v); maju(o, 'batal'); gambar(); kabar(`${o.no} dibatalkan, stoknya dikembalikan.`); },
  cetak: () => print(),
  ulang: () => { reset(); cat(); if (rute()[0] === '') gambar(); else location.hash = '#/'; scrollTo(0, 0); kabar('Demo kembali seperti awal.'); }
};
function pakaiKode(k) { const h = hitung(), v = cekKode(k, h.isi, h.ongkir); ui.kode = v.galat ? '' : v.kode; ui.galat = v.galat || ''; gambar(); if (v.galat) $('#kode').value = k; ui.galat = ''; }

document.addEventListener('click', e => { const b = e.target.closest('[data-act]'); if (b && !b.disabled) AKSI[b.dataset.act](b); });
document.addEventListener('input', e => {
  const t = e.target, d = t.dataset;
  if (t.id === 'cari') { ui.cari = t.value; if (rute()[0] === '') { ganti(); } }
  else if (d.toko) { S.toko[d.toko] = t.value; cat(); rangka(); }
  else if (t.closest('#fBayar') && ['nama', 'telp', 'alamat', 'catatan'].includes(t.name)) { ui.data[t.name] = t.value; }
  else if (d.harga) { brg(d.harga).harga = Math.max(0, Math.round(+t.value || 0)); }
  else if (d.stok) { const n = Math.max(0, Math.floor(+t.value || 0)); brg(d.stok).stok[d.w] = n; t.classList.toggle('tipis', n < 5); ui.keranjang = ui.keranjang.map(i => i.id === d.stok && i.w === d.w ? { ...i, n: Math.min(i.n, n) } : i).filter(i => i.n > 0); }
});
document.addEventListener('change', e => {
  const t = e.target, d = t.dataset;
  if (t.id === 'fWarna') { ui.warna = t.value; ganti(); } else if (t.id === 'fUrut') { ui.urut = t.value; ganti(); }
  else if (t.id === 'fKota') { ui.kota = t.value; const o = $('#okHasil'); if (d.ulang) gambar(); else if (o) o.innerHTML = okHasil(JSON.parse(o.dataset.isi), o.dataset.ket); }
  else if (t.name === 'kirim' || t.name === 'bayar') { ui[t.name] = t.value; gambar(); const r = $(`[name=${t.name}][value=${t.value}]`); if (r) r.focus({ preventScroll: true }); }
  else if (d.tampil) { brg(d.tampil).tampil = t.checked; if (!t.checked) ui.keranjang = ui.keranjang.filter(i => i.id !== d.tampil); kabar(t.checked ? 'Barang ditampilkan lagi di toko.' : 'Barang disembunyikan dari toko.'); }
  else if (d.vaktif) { S.voucher[+d.vaktif].aktif = t.checked; }
});
document.addEventListener('submit', e => {
  e.preventDefault(); const f = e.target, x = Object.fromEntries(new FormData(f)), err = t => { const p = $('.err', f); p.textContent = t; };
  if (f.id === 'fCari') { if (rute()[0] !== '') { ui.keKatalog = true; location.hash = '#/'; } else $('#katalog').scrollIntoView(); }
  else if (f.id === 'fKode') { if (!x.kode.trim()) return err('Tulis kodenya dulu.'); pakaiKode(x.kode); }
  else if (f.id === 'fLacak') { const n = x.no.trim().toUpperCase().replace(/^(BL)?-?/, 'BL-'); if (pesan(n)) location.hash = '#/pesanan/' + n; else err('Nomor ini tidak ditemukan. Contoh penulisan: BL-2413.'); }
  else if (f.id === 'fBayar') {
    const salah = !x.nama.trim() ? ['nama', 'Isi nama penerima.'] : !/^(\+?62|0)8\d{7,11}$/.test(x.telp.replace(/[\s-]/g, '')) ? ['telp', 'Nomor WhatsApp diawali 08 atau 62, 10 sampai 13 angka.'] : x.alamat.trim().length < 10 ? ['alamat', 'Isi alamat lengkap dengan nama jalan dan nomor.'] : null;
    $$('[aria-invalid]', f).forEach(i => i.removeAttribute('aria-invalid'));
    if (salah) { $('#errBayar').textContent = salah[1]; const i = $(`[name=${salah[0]}]`, f); i.setAttribute('aria-invalid', 'true'); i.focus(); return; }
    buatPesanan();
  } else if (f.id === 'fVoucher') {
    const kode = x.kode.trim().toUpperCase(), nilai = +x.nilai;
    if (!/^[A-Z0-9]{3,16}$/.test(kode)) return err('Kode berisi 3 sampai 16 huruf atau angka, tanpa spasi.');
    if (S.voucher.some(v => v.kode === kode)) return err('Kode ini sudah ada.');
    if (!(nilai > 0) || (x.jenis === 'persen' && nilai > 90)) return err(x.jenis === 'persen' ? 'Persen diisi 1 sampai 90.' : 'Nilai potongan harus lebih dari 0.');
    S.voucher.unshift({ kode, jenis: x.jenis, nilai, min: Math.max(0, +x.min || 0), aktif: true, pakai: 0 }); gambar(); kabar(`Voucher ${kode} sudah bisa dipakai pembeli.`);
  }
});
let dulu = '';
addEventListener('hashchange', () => {
  const [a, b] = rute(), sama = a === 'barang' && dulu === a + b; if (!sama) { ui.foto = 0; ui.n = 1; } else { ui.foto = 0; } dulu = a + b;
  gambar(); if (sama) { $('.wr [aria-current]')?.focus({ preventScroll: true }); return; }
  scrollTo(0, 0); if (ui.keKatalog) { ui.keKatalog = false; $('#katalog').scrollIntoView(); } $('#main').focus({ preventScroll: true });
});
reset(); cat(); dulu = rute().slice(0, 2).join(''); gambar();
