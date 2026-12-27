'use strict';
/* Absensi foto + GPS. Kamera dan lokasi memakai izin browser.
   Foto dan koordinat hanya diolah di halaman ini, tidak dikirim ke mana pun. */

function meters(a, b) {
  const R = 6371000, r = Math.PI / 180, dy = (b.lat - a.lat) * r, dx = (b.lng - a.lng) * r;
  const h = Math.sin(dy / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(dx / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}
const jarak = m => m < 1000 ? Math.round(m) + ' m' : (m / 1000).toLocaleString('id-ID', { maximumFractionDigits: m < 1e5 ? 1 : 0 }) + ' km';
const koord = g => g.lat.toFixed(6) + ', ' + g.lng.toFixed(6);
const inRadius = g => meters(state.office, g) <= state.office.r;
const mapsUrl = g => `https://www.google.com/maps?q=${g.lat.toFixed(6)},${g.lng.toFixed(6)}`;
const gpsState = g => g.review === 'tolak' ? ['ditolak', 'Ditolak'] : g.review === 'tinjau' ? ['menunggu', 'Perlu ditinjau'] : g.field ? ['info', 'Tugas lapangan'] : inRadius(g) ? ['disetujui', 'Di area kantor'] : ['disetujui', 'Diterima HRD'];
const gpsTag = g => { const [k, l] = gpsState(g); return `<span class="tag r-${k}">${l}</span>`; };

/* ---------- foto contoh: ilustrasi, bukan orang sungguhan ---------- */
function samplePhoto(e, g) {
  const n = +e.id.slice(1), pick = (l, k) => l[(n * k + (n >> 2)) % l.length];
  const skin = pick(['#E2B08A', '#C98F68', '#B87B54', '#D9A27A'], 3), hair = pick(['#1E1A18', '#2E2320', '#3A2A22'], 1), shirt = pick(['#35506B', '#7A2E2A', '#4B5B3E', '#5A4A6A', '#2F2C28'], 2), wall = pick(['#D9D2C3', '#C5CDCB', '#D6C6B4'], 1);
  const look = { K001: 'h', K004: 'h', K007: 'h', K011: 'l', K013: 'h', K014: 'l', K016: 'l', K018: 'h' }[e.id] || 's';
  const top = look === 'h'
    ? `<path d="M240 118c-82 0-112 62-112 134 0 78 6 128-26 196h276c-32-68-26-118-26-196 0-72-30-134-112-134z" fill="${shirt}"/><ellipse cx="240" cy="262" rx="72" ry="90" fill="${skin}"/>`
    : look === 'l'
      ? `<path d="M240 120c-86 0-108 66-106 142 2 66-10 120-22 160h256c-12-40-24-94-22-160 2-76-20-142-106-142z" fill="${hair}"/><path d="M206 330h68v70h-68z" fill="${skin}"/><ellipse cx="240" cy="258" rx="78" ry="96" fill="${skin}"/><path d="M162 240c4-66 40-92 84-92 40 0 70 30 72 86-46-6-84-24-104-52-10 26-28 46-52 58z" fill="${hair}"/>`
      : `<path d="M204 330h72v74h-72z" fill="${skin}"/><ellipse cx="240" cy="258" rx="80" ry="98" fill="${skin}"/><path d="M156 246c-8-82 34-118 88-118 58 0 90 38 80 118-8-34-20-50-34-58-40 10-82 8-108-2-12 10-20 28-26 60z" fill="${hair}"/>`;
  const x = s => esc(s);
  return 'data:image/svg+xml,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 480 600"><rect width="480" height="600" fill="${wall}"/><rect x="${20 + n * 13 % 220}" y="50" width="130" height="190" fill="#EEF3F2"/><path d="M${85 + n * 13 % 220} 50v190M${20 + n * 13 % 220} 145h130" stroke="${wall}" stroke-width="8"/><rect x="380" y="0" width="100" height="600" fill="#000" opacity=".07"/>
  <path d="M60 600c0-140 60-206 180-206s180 66 180 206z" fill="${shirt}"/>${top}${look === 'h' ? `<path d="M120 440c40 44 200 44 240 0l22 90H98z" fill="${shirt}"/><path d="M150 452c50 26 130 26 180 0" stroke="#000" stroke-opacity=".18" stroke-width="5" fill="none"/>` : '<path d="M204 396l36 44 36-44" fill="none" stroke="#fff" stroke-opacity=".5" stroke-width="8"/>'}
  <g fill="#1E1A18"><ellipse cx="211" cy="256" rx="7" ry="8"/><ellipse cx="269" cy="256" rx="7" ry="8"/></g><path d="M197 236q14-9 28 0M255 236q14-9 28 0" stroke="${hair}" stroke-width="6" fill="none" stroke-linecap="round"/><path d="M240 262v28q-2 6-9 5" stroke="#000" stroke-opacity=".22" stroke-width="5" fill="none" stroke-linecap="round"/><path d="M214 314q26 18 52 0" stroke="#7D3B30" stroke-width="6" fill="none" stroke-linecap="round"/>
  <rect y="486" width="480" height="114" fill="#1B1917" opacity=".82"/><g font-family="system-ui,sans-serif" fill="#fff"><text x="20" y="520" font-size="22" font-weight="600">${x(e.name)}</text><text x="20" y="550" font-size="19">${x(tgl(g.d, { day: 'numeric', month: 'long', year: 'numeric' }))}, ${jam(g.t)}</text><text x="20" y="580" font-size="19" fill="#F2C230">${koord(g)}</text><text x="460" y="520" font-size="16" text-anchor="end" opacity=".75">Foto contoh</text></g></svg>`);
}
const photoOf = g => g.photo || samplePhoto(emp(g.emp), g);

/* ---------- sketsa jarak ---------- */
function sketch(g) {
  const o = state.office, d = meters(o, g), W = 420, H = 230, cx = W / 2, cy = H / 2;
  const k = 88 / Math.max(d, o.r), dx = (g.lng - o.lng) * 111320 * Math.cos(o.lat * Math.PI / 180), dy = (g.lat - o.lat) * 111320;
  const len = Math.hypot(dx, dy) || 1, x = cx + dx / len * d * k, y = cy - dy / len * d * k, rr = Math.max(4, o.r * k);
  let step = 10 ** Math.floor(Math.log10(70 / k)); if (step * k < 24) step *= 2; if (step * k < 30) step *= 2.5;
  const s = step * k; let grid = '';
  for (let i = cx % s; i < W; i += s) grid += `M${i.toFixed(1)} 0V${H}`;
  for (let i = cy % s; i < H; i += s) grid += `M0 ${i.toFixed(1)}H${W}`;
  const left = x > cx, near = Math.abs(y - cy) < 26 && Math.abs(x - cx) < 90;
  return `<svg class="sketch" viewBox="0 0 ${W} ${H}" role="img" aria-label="Sketsa jarak: ${jarak(d)} dari kantor"><rect width="${W}" height="${H}" fill="#EFE9DB"/><path d="${grid}" stroke="#DDD4C1" fill="none"/>
  <circle cx="${cx}" cy="${cy}" r="${rr}" fill="#F2C230" fill-opacity=".28" stroke="#A67C00" stroke-dasharray="5 4"/><path d="M${cx} ${cy}L${x} ${y}" stroke="#24221F" stroke-width="1.5"/>
  <rect x="${cx - 6}" y="${cy - 6}" width="12" height="12" fill="#24221F"/><circle cx="${x}" cy="${y}" r="8" fill="#B3382F" stroke="#fff" stroke-width="2.5"/>
  <g font-size="13" fill="#24221F" stroke="#EFE9DB" stroke-width="4" paint-order="stroke"><text x="${cx + (left ? -12 : 12)}" y="${cy + (near ? 24 : 5)}" text-anchor="${left ? 'end' : 'start'}">Kantor</text><text x="${x + (left ? 14 : -14)}" y="${y + (near ? -10 : 5)}" text-anchor="${left ? 'start' : 'end'}" font-weight="600">${jarak(d)}</text></g>
  <path d="M14 ${H - 14}v-5m0 5h${s.toFixed(1)}m0 0v-5" stroke="#24221F" fill="none"/><text x="${22 + s}" y="${H - 11}" font-size="12" fill="#24221F">${jarak(step)}</text><text x="${W - 14}" y="22" font-size="12" text-anchor="end" fill="#24221F">Utara ↑</text></svg>`;
}
function gpsDetail(g, hr) {
  const e = emp(g.emp), d = meters(state.office, g);
  return `<figure class="shot"><img src="${photoOf(g)}" alt="Foto absen ${esc(e.name)}"></figure><div class="gps-info"><div class="gps-t"><div><b>${esc(e.name)}</b><span>Absen ${g.dir} ${jam(g.t)}, ${tgl(g.d)}</span></div>${gpsTag(g)}</div>${sketch(g)}
  <dl class="facts"><div><dt>Garis lintang</dt><dd>${g.lat.toFixed(6)}</dd></div><div><dt>Garis bujur</dt><dd>${g.lng.toFixed(6)}</dd></div><div><dt>Akurasi GPS</dt><dd>± ${jarak(g.acc)}</dd></div><div><dt>Jarak ke kantor</dt><dd>${jarak(d)}</dd></div></dl>
  <div class="acts">${hr && g.review === 'tinjau' ? `<button type="button" class="btn p" data-act="gps-ok" data-id="${g.id}">Terima absen</button><button type="button" class="btn" data-act="gps-no" data-id="${g.id}">Tolak</button>` : ''}<a class="btn" href="${mapsUrl(g)}" target="_blank" rel="noopener noreferrer">Buka di Google Maps</a></div></div>`;
}

/* ---------- halaman HRD ---------- */
function vGps() {
  const l = state.gps.slice().sort((a, b) => (b.review === 'tinjau') - (a.review === 'tinjau') || (b.d + b.t).localeCompare(a.d + a.t));
  if (!l.some(g => g.id === ui.gps)) ui.gps = l.length ? l[0].id : null;
  const g = l.find(x => x.id === ui.gps);
  return head('Absen foto dan GPS', `Kantor berada di ${koord(state.office)} dengan radius ${state.office.r} m.`, '<button type="button" class="btn" data-act="office">Atur titik kantor</button>', 'Absensi') +
  (g ? `<div class="gps"><ul class="gps-list">${l.map(x => `<li><button type="button" data-act="gps-pick" data-id="${x.id}" aria-pressed="${x.id === ui.gps}"><img src="${photoOf(x)}" alt=""><span><b>${esc(emp(x.emp).name)}</b><small>${x.dir === 'masuk' ? 'Masuk' : 'Pulang'} ${jam(x.t)}, ${jarak(meters(state.office, x))} dari kantor</small></span>${gpsTag(x)}</button></li>`).join('')}</ul><section class="card gps-d" id="gpsDetail" tabindex="-1">${gpsDetail(g, true)}</section></div>` : empty('Belum ada absen foto', 'Pindah ke tampilan Karyawan, lalu coba absen dengan kamera.'));
}
function officeDlg() {
  const o = state.office;
  openDlg('Titik kantor', `<form id="fOffice" novalidate><p class="sub">Absen di luar radius masuk ke HRD untuk ditinjau.</p><div class="pair"><label>Garis lintang<input name="lat" inputmode="decimal" value="${o.lat}"></label><label>Garis bujur<input name="lng" inputmode="decimal" value="${o.lng}"></label></div><label>Radius (meter)<input name="r" type="number" min="20" max="5000" value="${o.r}"></label><p class="err" role="alert"></p><div class="dlg-f"><button type="button" class="btn left" data-act="office-here">Pakai lokasi saya</button><button class="btn p">Simpan titik kantor</button></div></form>`);
}
/* Titik contoh ikut bergeser dengan kantornya; absen yang dibuat pengunjung tetap di tempat aslinya. */
function moveOffice(lat, lng) {
  const o = state.office;
  state.gps.forEach(g => { if (!g.photo) { g.lat += lat - o.lat; g.lng += lng - o.lng; } });
  o.lat = lat; o.lng = lng;
}
function submitOffice(v, fail) {
  const lat = parseFloat(String(v.lat).replace(',', '.')), lng = parseFloat(String(v.lng).replace(',', '.')), r = +v.r;
  if (!(Math.abs(lat) <= 85) || !(Math.abs(lng) <= 180)) return fail('Isi koordinat dengan angka, contoh -6.175392 dan 106.827153.');
  if (!(r >= 20 && r <= 5000)) return fail('Radius 20 sampai 5.000 meter.');
  dlg.close(); commit('Titik kantor disimpan.', () => { moveOffice(lat, lng); state.office.r = r; });
}

/* ---------- alur absen karyawan ---------- */
let cam = null;
const SAMPLE_POS = () => ({ lat: state.office.lat + 0.00031, lng: state.office.lng - 0.00042, acc: 12, sample: true });

function openCam(dir) {
  stopCam();
  cam = { dir, stream: null, pos: null, photo: null, live: false, err: '', locErr: '', run: Symbol() };
  openDlg('Absen ' + dir, '<div id="camBox"></div>', true); drawCam();
}
function stopCam() { if (cam && cam.stream) cam.stream.getTracks().forEach(t => t.stop()); if (cam) { cam.stream = null; cam.live = false; } }
function endCam() { stopCam(); cam = null; }

function locLine() {
  if (cam.pos) { const d = meters(state.office, cam.pos), ok = d <= state.office.r; return `<b>${koord(cam.pos)}</b><span>Akurasi ± ${jarak(cam.pos.acc)}, ${jarak(d)} dari kantor. ${cam.pos.sample ? 'Lokasi contoh.' : ok ? 'Di dalam radius kantor.' : 'Di luar radius kantor.'}</span>`; }
  if (cam.locErr) return `<b>Lokasi belum didapat</b><span>${cam.locErr}</span><button type="button" class="link" data-act="cam-loc">Coba lagi</button> <button type="button" class="link" data-act="cam-loc-sample">Pakai lokasi contoh</button>`;
  return '<b>Mencari titik GPS</b><span>Biasanya perlu beberapa detik.</span>';
}
function drawCam() {
  const box = $('#camBox'); if (!box || !cam) return;
  if (cam.photo) {
    const e = emp(me), out = !inRadius(cam.pos) && !e.field;
    box.innerHTML = `<div class="cam"><figure class="shot"><img src="${cam.photo}" alt="Foto absen Anda"></figure><div class="cam-s"><div class="loc">${locLine()}</div>${sketch(cam.pos)}${out ? `<p class="note">Anda ${jarak(meters(state.office, cam.pos))} dari kantor contoh, jadi absen ini akan ditinjau HRD. <button type="button" class="link" data-act="cam-office">Anggap lokasi ini sebagai kantor</button></p>` : ''}<div class="acts"><button type="button" class="btn p" data-act="cam-send">Kirim absen ${cam.dir}</button><button type="button" class="btn" data-act="cam-redo">Ulangi foto</button></div></div></div>`;
    return;
  }
  if (cam.live) {
    box.innerHTML = `<div class="cam"><figure class="shot live"><video id="vid" autoplay playsinline muted aria-label="Pratinjau kamera"></video></figure><div class="cam-s"><div class="loc" id="loc" aria-live="polite">${locLine()}</div><button type="button" class="btn big" id="snap" data-act="cam-snap"${cam.pos ? '' : ' disabled'}>Ambil foto</button><p class="fine">Foto diberi nama, waktu, dan titik koordinat secara otomatis.</p></div></div>`;
    const v = $('#vid'); v.srcObject = cam.stream; v.play().catch(() => {});
    return;
  }
  box.innerHTML = `<div class="cam-intro"><p>Absen ini memakai kamera depan dan titik GPS perangkat Anda. Foto dan lokasi hanya tampil di halaman ini, tidak dikirim atau disimpan.</p>${cam.err ? `<p class="note">${cam.err}</p>` : ''}${cam.err ? `<div class="loc" id="loc">${locLine()}</div>` : ''}<div class="acts"><button type="button" class="btn p" data-act="cam-start">${cam.err ? 'Coba kamera lagi' : 'Nyalakan kamera dan lokasi'}</button>${cam.err ? '<label class="btn filebtn">Pilih foto<input type="file" id="camFile" accept="image/*" capture="user"></label>' : ''}<button type="button" class="btn" data-act="cam-sample">Pakai foto dan lokasi contoh</button></div></div>`;
}
function refreshLoc() { if ($('#loc')) $('#loc').innerHTML = locLine(); if ($('#snap')) $('#snap').disabled = !cam.pos; }

function askLocation() {
  const run = cam.run; cam.locErr = ''; refreshLoc();
  if (!navigator.geolocation) { cam.locErr = 'Browser ini tidak mendukung lokasi.'; return refreshLoc(); }
  navigator.geolocation.getCurrentPosition(p => {
    if (!cam || cam.run !== run) return;
    cam.pos = { lat: p.coords.latitude, lng: p.coords.longitude, acc: p.coords.accuracy }; refreshLoc();
  }, er => {
    if (!cam || cam.run !== run) return;
    cam.locErr = er.code === 1 ? 'Izin lokasi ditolak. Izinkan lokasi di pengaturan browser, lalu coba lagi.' : 'Sinyal lokasi tidak ditemukan. Nyalakan GPS, lalu coba lagi.'; refreshLoc();
  }, { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 });
}
async function startCam() {
  const c = cam; c.err = '';
  if (!c.pos) askLocation();
  try {
    if (!navigator.mediaDevices) throw new Error('none');
    const s = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 960 } }, audio: false });
    if (cam !== c) return s.getTracks().forEach(t => t.stop());
    c.stream = s; c.live = true;
  } catch (er) {
    if (cam !== c) return;
    c.err = er.name === 'NotAllowedError' ? 'Izin kamera ditolak. Izinkan kamera di pengaturan browser, atau pakai pilihan lain di bawah.' : 'Kamera tidak ditemukan atau sedang dipakai aplikasi lain.';
  }
  drawCam();
}
function stamp(src, sw, sh, mirror) {
  const c = document.createElement('canvas'); c.width = 480; c.height = 600;
  const x = c.getContext('2d'), k = Math.max(480 / sw, 600 / sh), w = sw * k, h = sh * k, e = emp(me);
  x.save(); if (mirror) { x.translate(480, 0); x.scale(-1, 1); }
  x.drawImage(src, (480 - w) / 2, (600 - h) / 2, w, h); x.restore();
  x.fillStyle = 'rgba(27,25,23,.82)'; x.fillRect(0, 486, 480, 114);
  x.fillStyle = '#fff'; x.font = '600 22px Outfit, system-ui, sans-serif'; x.fillText(e.name, 20, 520, 440);
  x.font = '19px Outfit, system-ui, sans-serif'; x.fillText(`${tgl(TODAY, { day: 'numeric', month: 'long', year: 'numeric' })}, ${jam(hhmm(nowMin()))}`, 20, 550, 440);
  x.fillStyle = '#F2C230'; x.fillText(koord(cam.pos), 20, 580, 440);
  return c.toDataURL('image/jpeg', .82);
}
function sendCam() {
  const e = emp(me), c = cam, t = hhmm(nowMin()), pos = c.pos, bad = !inRadius(pos) && !e.field;
  if (closedPeriod(TODAY)) return;
  dlg.close();
  commit(bad ? `Absen ${c.dir} ${jam(t)} terkirim dan menunggu tinjauan HRD.` : `Absen ${c.dir} ${jam(t)} tercatat.`, () => {
    const a = state.attendance[me];
    if (c.dir === 'masuk') a[TODAY] = { s: 'H', in: t, out: '', src: 'gps' }; else if (a[TODAY]) a[TODAY].out = t;
    state.gps.push({ id: 'G' + (Math.max(0, ...state.gps.map(g => +g.id.slice(1))) + 1), emp: me, d: TODAY, t, dir: c.dir, lat: pos.lat, lng: pos.lng, acc: pos.acc, field: !!e.field, review: bad ? 'tinjau' : 'ok', photo: c.sample ? '' : c.photo });
  });
}
const GPS_ACT = {
  office: officeDlg,
  'office-here': b => {
    const f = b.form, er = $('.err', f); er.textContent = 'Mencari lokasi Anda.';
    if (!navigator.geolocation) return void (er.textContent = 'Browser ini tidak mendukung lokasi.');
    navigator.geolocation.getCurrentPosition(p => { f.lat.value = p.coords.latitude.toFixed(6); f.lng.value = p.coords.longitude.toFixed(6); er.textContent = ''; }, () => { er.textContent = 'Lokasi tidak didapat. Periksa izin lokasi di browser.'; }, { enableHighAccuracy: true, timeout: 15000 });
  },
  'gps-pick': b => { ui.gps = b.dataset.id; render(); if (innerWidth < 1000) $('#gpsDetail').scrollIntoView({ block: 'start' }); },
  'gps-view': b => { openDlg('Bukti absen', `<div class="cam">${gpsDetail(state.gps.find(g => g.id === b.dataset.id), role === 'hrd')}</div>`, true); },
  'gps-ok': b => { dlg.close(); commit('Absen diterima.', () => { state.gps.find(g => g.id === b.dataset.id).review = 'ok'; }); },
  'gps-no': b => {
    dlg.close();
    commit('Absen ditolak. Kehadirannya kembali kosong.', () => {
      const g = state.gps.find(x => x.id === b.dataset.id), a = state.attendance[g.emp]; g.review = 'tolak';
      if (a[g.d] && a[g.d].s === 'H') { if (g.dir === 'masuk') delete a[g.d]; else a[g.d].out = ''; }
    });
  },
  cam: b => openCam(b.dataset.v), 'cam-start': startCam, 'cam-loc': askLocation,
  'cam-loc-sample': () => { cam.pos = SAMPLE_POS(); refreshLoc(); },
  'cam-sample': () => { stopCam(); cam.pos = SAMPLE_POS(); cam.sample = true; cam.photo = samplePhoto(emp(me), { ...cam.pos, d: TODAY, t: hhmm(nowMin()) }); drawCam(); },
  'cam-snap': () => { const v = $('#vid'); if (!v.videoWidth) return toast('Kamera belum siap. Tunggu sebentar lalu coba lagi.'); cam.photo = stamp(v, v.videoWidth, v.videoHeight, true); cam.sample = false; stopCam(); drawCam(); },
  'cam-redo': () => { cam.photo = null; if (cam.sample) { cam.sample = false; cam.pos = null; } startCam(); },
  'cam-office': () => { const p = cam.pos; moveOffice(+p.lat.toFixed(6), +p.lng.toFixed(6)); changes++; drawCam(); },
  'cam-send': sendCam
};
document.addEventListener('change', ev => {
  if (ev.target.id !== 'camFile' || !ev.target.files[0]) return;
  if (!cam.pos) { ev.target.value = ''; cam.err = 'Tentukan lokasi dulu: coba lagi atau pakai lokasi contoh.'; return drawCam(); }
  const im = new Image(), c = cam, rd = new FileReader();
  im.onload = () => { if (cam !== c) return; c.photo = stamp(im, im.naturalWidth, im.naturalHeight, false); c.sample = false; drawCam(); };
  im.onerror = () => { c.err = 'File itu bukan foto yang bisa dibuka.'; drawCam(); };
  rd.onload = () => { im.src = rd.result; }; rd.readAsDataURL(ev.target.files[0]);
});
