// Panel Owner IndVoice (web) — realtime ke Firestore yang sama dengan aplikasi.
// Semua hak akses tetap dijaga firestore.rules: hanya akun Owner yang bisa membaca/mengubah data di sini.
import { initializeApp } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js';
import {
  getAuth, GoogleAuthProvider, signInWithPopup, signInWithEmailAndPassword, onAuthStateChanged, signOut, connectAuthEmulator,
} from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js';
import {
  getFirestore, connectFirestoreEmulator, collection, collectionGroup, doc, getDoc, getDocs, setDoc, addDoc, updateDoc, deleteDoc,
  onSnapshot, query, where, orderBy, limit, Timestamp, serverTimestamp, increment, deleteField, writeBatch, runTransaction,
  getCountFromServer,
} from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js';

const app = initializeApp({
  apiKey: 'AIzaSyCwF4KVHtDPj4-I2L3jo4BQWVbQu8YwR_M',
  authDomain: 'indvoice-701c4.firebaseapp.com',
  projectId: 'indvoice-701c4',
  storageBucket: 'indvoice-701c4.firebasestorage.app',
  messagingSenderId: '344410523458',
});
const auth = getAuth(app);
const db = getFirestore(app);
// Uji lokal dengan Firebase Emulator: buka ...?emu=1 dari localhost
const EMU = /^(localhost|127\.0\.0\.1)$/.test(location.hostname) && new URLSearchParams(location.search).has('emu');
if (EMU) {
  connectFirestoreEmulator(db, '127.0.0.1', 8085);
  connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
}

// ================= Katalog (sama dengan lib/config.dart) =================
const GIFTS = {"mawar":["Mawar",1],"hati":["Hati",1],"eskrim":["Es Krim",1],"permen":["Permen",3],"lolipop":["Lolipop",5],"cokelat":["Cokelat",5],"donat":["Donat",9],"balon":["Balon",9],"kopi":["Kopi Latte",10],"kado":["Kado",19],"parfum":["Parfum",29],"matahari":["Bunga Matahari",29],"mic":["Mic Emas",39],"bintang":["Bintang",99],"kue":["Kue Ultah",150],"kacamata":["Kacamata Keren",199],"headphone":["Headphone",299],"mahkota":["Mahkota",399],"piala":["Piala",499],"cincin":["Cincin",599],"kembangapi":["Kembang Api",799],"roket":["Roket",1000],"berlian":["Berlian",2000],"mobil":["Mobil Sport",5000],"kapal":["Kapal Pesiar",8000],"planet":["Planet",10000],"istana":["Istana",15000],"semesta":["Semesta",30000],"lumba":["Lumba-lumba",40000],"singa":["Singa",50000],"wedding":["Wedding",100000],"absen":["Absen Fans",1],"fans":["Gabung Fans",10],"fansjoin":["Gabung Fans",1],"fansabsen":["Absen Fans",1]};
const FRAMES = {"api_zamrud":["Api Zamrud","legendaris"],"laurel_emas":["Laurel Emas","legendaris"],"perisai_amethyst":["Perisai Amethyst","legendaris"],"ratu_ungu":["Ratu Ungu","legendaris"],"sayap_lavender":["Sayap Lavender","legendaris"],"sayap_merah":["Sayap Merah","megah"],"hati_pink":["Hati Pink","megah"],"mahkota_jingga":["Mahkota Jingga","megah"],"kristal_es":["Kristal Es","megah"],"hati_emas":["Hati Emas","megah"],"neon_bintang":["Neon Bintang","elegan"],"ungu_permata":["Ungu Permata","elegan"],"mawar":["Mawar","dasar"],"senja":["Senja","dasar"],"lavender":["Lavender","dasar"],"perak":["Perak","dasar"],"delima":["Delima","dasar"],"tosca":["Tosca","dasar"]};
const AWARD_SHAPES = ['neon_bintang','ungu_permata','sayap_merah','hati_pink','mahkota_jingga','kristal_es','hati_emas','api_zamrud','laurel_emas','perisai_amethyst','ratu_ungu','sayap_lavender'];
const BADGES = {mahkota:['Mahkota','👑'],piala:['Piala','🏆'],berlian:['Berlian','💎'],bintang:['Bintang','⭐'],sayap:['Sayap','🪽'],api:['Api','🔥'],perisai:['Perisai','🛡️'],petir:['Petir','⚡']};
const FX = {"kembang_api":"Kembang Api","sayap_malaikat":"Sayap Malaikat","meteor":"Meteor","mahkota_raja":"Mahkota Raja","pelangi":"Pelangi","petir":"Petir","hati_cinta":"Hati Cinta"};
const BUBBLES = {"biru":"Biru VIP","sakura":"Sakura","galaksi":"Galaksi","api":"Api"};
const MARK_COLORS = {merah:'#FF5C5C',oranye:'#FF6B3D',kuning:'#F2C14E',hijau:'#34C77B',biru:'#5AA9FF',ungu:'#8B7CF6'};
const RP_PER_POIN_USER = 60;   // bagian pengguna (yang tampil di aplikasi)
const RP_PER_POIN_NOMINAL = 150; // nilai nominal poin (hanya untuk Owner)

// ================= Utilitas =================
const $ = id => document.getElementById(id);
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const ms = v => (v && typeof v.toMillis === 'function') ? v.toMillis() : (typeof v === 'number' ? v : 0);
const num = n => (Number(n) || 0).toLocaleString('id-ID');
const rp = n => 'Rp' + num(n);
const WIB = 7 * 3600e3;
const wibDate = t => new Date(t + WIB); // pakai getUTC* untuk membaca jam WIB
const pad = n => String(n).padStart(2, '0');
const dayKey = t => { const d = wibDate(t); return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`; };
const fmtDT = t => { if (!t) return '-'; const d = wibDate(t); return `${pad(d.getUTCDate())}/${pad(d.getUTCMonth() + 1)}/${d.getUTCFullYear()} ${pad(d.getUTCHours())}.${pad(d.getUTCMinutes())}`; };
const fmtD = t => { if (!t) return '-'; const d = wibDate(t); return `${pad(d.getUTCDate())}/${pad(d.getUTCMonth() + 1)}/${d.getUTCFullYear()}`; };
const BL = ['Jan','Feb','Mar','Apr','Mei','Jun','Jul','Agu','Sep','Okt','Nov','Des'];
const BULAN = ['Januari','Februari','Maret','April','Mei','Juni','Juli','Agustus','September','Oktober','November','Desember'];
// awal hari / bulan WIB dalam milidetik UTC
const startOfDayWIB = t => { const d = wibDate(t); return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()) - WIB; };
const monthStartWIB = (y, m) => Date.UTC(y, m, 1) - WIB; // m: 0..11 (boleh 12 → Januari tahun berikutnya)
const ago = t => { if (!t) return '-'; const s = (Date.now() - t) / 1000; if (s < 60) return 'baru saja'; if (s < 3600) return Math.floor(s / 60) + ' mnt lalu'; if (s < 86400) return Math.floor(s / 3600) + ' jam lalu'; return Math.floor(s / 86400) + ' hari lalu'; };
const dur = m => { const h = Math.floor(m / 60); return h ? `${h} j ${m % 60} m` : `${m} m`; };
const roleOf = u => String(u?.role || '').toLowerCase();
const isOwnerRole = r => r === 'owner' || r === 'pemilik';
const isStaffU = u => isOwnerRole(roleOf(u)) || roleOf(u) === 'admin';
const vipOn = u => ms(u?.vipUntil) > Date.now();
const poinLeft = u => (Number(u?.poinEarned ?? u?.giftCoins ?? 0) || 0) - (Number(u?.withdrawnPoin) || 0);
const levelOf = u => Math.floor(Math.sqrt((Number(u?.spent) || 0) / 100));
function photoSrc(p) {
  if (!p || typeof p !== 'string') return '';
  if (p.startsWith('data:image/') || p.startsWith('https://')) return p;
  if (/^[A-Za-z0-9+/=\s]+$/.test(p.slice(0, 200))) return 'data:image/jpeg;base64,' + p;
  return '';
}
const avatar = (u, lg) => { const s = photoSrc(u?.photo); return s ? `<img class="av${lg ? ' lg' : ''}" alt="" src="${esc(s)}">` : `<div class="av${lg ? ' lg' : ''}">${esc((u?.name || u?.username || '?').trim().charAt(0).toUpperCase())}</div>`; };
// kata kunci pencarian (sama dengan UserSearch.keysFor di aplikasi)
function searchKeys(name, username) {
  const out = new Set();
  const add = w => { const t = w.toLowerCase().replace(/[^\p{L}\p{N}_.]/gu, ''); for (let i = 1; i <= t.length && i <= 20; i++) out.add(t.slice(0, i)); };
  name.split(/\s+/).forEach(add); add(name.replace(/\s+/g, '')); add(username || '');
  return [...out].slice(0, 120);
}
function weekKeyOf(t) { const d = wibDate(t); d.setUTCDate(d.getUTCDate() - (d.getUTCDay() + 6) % 7); return 'w' + d.getUTCFullYear() + pad(d.getUTCMonth() + 1) + pad(d.getUTCDate()); }
function monthKeyOf(t) { const d = wibDate(t); return 'm' + d.getUTCFullYear() + pad(d.getUTCMonth() + 1); }
const prevMonthKey = () => { const d = wibDate(Date.now()); return monthKeyOf(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() - 1, 15) - WIB); };
function errText(e) {
  const c = (e && e.code) || '';
  if (c.includes('permission-denied')) return 'Ditolak aturan database. Pasang firestore.rules terbaru (versi Panel Owner web) lalu coba lagi.';
  if (c.includes('unauthorized-domain')) return 'Alamat situs ini belum didaftarkan di Firebase Console → Authentication → Settings → Authorized domains.';
  if (c.includes('popup')) return 'Jendela login tertutup atau diblokir browser. Coba lagi.';
  if (c.includes('invalid-credential') || c.includes('wrong-password') || c.includes('user-not-found')) return 'Email atau kata sandi salah.';
  if (c.includes('failed-precondition') && /index/i.test(e.message || '')) {
    const m = (e.message || '').match(/https:\/\/\S+/);
    return 'Database butuh indeks untuk laporan ini. ' + (m ? `Buka tautan ini sekali untuk membuatnya, tunggu beberapa menit, lalu muat ulang: <a href="${esc(m[0])}" target="_blank" rel="noopener">buat indeks</a>` : 'Buat indeks dari Firebase Console.');
  }
  return esc((e && e.message) || String(e));
}
function toast(t, bad) {
  const el = document.createElement('div'); if (bad) el.className = 'err'; el.innerHTML = t; $('toast').append(el);
  setTimeout(() => el.remove(), bad ? 6000 : 3000);
}
const busyHTML = '<div class="empty">Memuat…</div>';

// ================= State =================
let me = null, meUser = null;
const unsubView = [];   // langganan realtime halaman aktif
const unsubGlobal = [];  // langganan realtime yang selalu jalan (lencana menu)
let bans = {};           // uid → data blokir
let notes = {};          // uid → tanda Owner
const userCache = new Map(); // uid → data user
let counts = { topup: 0, wd: 0, reports: 0, live: 0 };
let current = 'dash';
const watchView = (ref, ok, bad) => { const u = onSnapshot(ref, ok, e => { (bad || (er => toast(errText(er), true)))(e); setLive(false); }); unsubView.push(u); return u; };
const clearView = () => { while (unsubView.length) { try { unsubView.pop()(); } catch (_) {} } };
function setLive(on) { $('liveDot').classList.toggle('off', !on); $('liveDot').lastChild.textContent = on ? 'Realtime' : 'Terputus'; }
async function userOf(uid) {
  if (!uid) return null;
  if (userCache.has(uid)) return userCache.get(uid);
  try { const s = await getDoc(doc(db, 'users', uid)); const v = s.exists() ? { id: s.id, ...s.data() } : null; userCache.set(uid, v); return v; } catch (_) { return null; }
}
const banOf = uid => { const b = bans[uid]; if (!b) return null; return (!b.until || ms(b.until) > Date.now()) ? b : null; };
function tags(u) {
  const r = roleOf(u), t = [];
  if (isOwnerRole(r)) t.push('<span class="tag t-owner">OWNER</span>'); else if (r === 'admin') t.push('<span class="tag t-admin">ADMIN</span>');
  if (vipOn(u)) t.push('<span class="tag t-vip">VIP</span>');
  if (banOf(u.id)) t.push('<span class="tag t-ban">DIBLOKIR</span>');
  if (ms(u.createdAt) > Date.now() - 86400e3) t.push('<span class="tag t-new">BARU</span>');
  const n = notes[u.id]; if (n?.color) t.push(`<span class="mark" title="${esc(n.label || 'Ditandai')}" style="background:${MARK_COLORS[n.color] || n.color}"></span>`);
  return t.join('');
}
const userCell = (u, extra = '') => `<div class="u">${avatar(u)}<div><div class="nm">${esc(u.name || '(tanpa nama)')}${tags(u)}</div><div class="sub">@${esc(u.username || '-')} · ID ${esc(u.idNo || '-')}${extra}</div></div></div>`;

// Catatan tindakan Owner (koleksi ownerLog)
async function log(action, target = '', detail = '') {
  try { await addDoc(collection(db, 'ownerLog'), { by: me.uid, byName: meUser?.name || '', action, target, detail: String(detail).slice(0, 500), at: serverTimestamp() }); } catch (_) {}
}
// Notifikasi ke akun (sama dengan Db.notify di aplikasi)
async function notify(uid, type, text) {
  if (!uid || uid === me.uid) return;
  try { await addDoc(collection(db, 'users', uid, 'notifs'), { type, fromUid: me.uid, fromName: 'IndVoice Live Official', fromPhoto: '', text, roomId: '', read: false, at: serverTimestamp() }); } catch (_) {}
}

// ================= Dialog =================
function closeDlg() { $('dlg').classList.remove('open'); $('dlgBox').className = 'box'; }
$('dlg').addEventListener('click', e => { if (e.target === $('dlg')) closeDlg(); });
document.addEventListener('keydown', e => { if (e.key === 'Escape') { if ($('dlg').classList.contains('open')) closeDlg(); else closeUser(); } });
/** Dialog umum. onOk mengembalikan false/string galat untuk tetap terbuka. */
function dialog(html, onOk, { ok = 'Simpan', danger = false, wide = false, cancel = 'Batal' } = {}) {
  $('dlgBox').className = 'box' + (wide ? ' wide' : '');
  $('dlgBox').innerHTML = html + `<div class="err-box hide" id="dlgErr" style="margin-top:10px"></div><div class="acts">${cancel ? `<button class="btn ghost" id="dlgNo">${cancel}</button>` : ''}${onOk ? `<button class="btn ${danger ? 'dng' : 'pri'}" id="dlgOk">${ok}</button>` : ''}</div>`;
  $('dlg').classList.add('open');
  if ($('dlgNo')) $('dlgNo').onclick = closeDlg;
  const first = $('dlgBox').querySelector('input,textarea,select'); if (first) setTimeout(() => first.focus(), 30);
  if (onOk) $('dlgOk').onclick = async () => {
    const b = $('dlgOk'); b.disabled = true; $('dlgErr').classList.add('hide');
    try { const r = await onOk(); if (r === false) { b.disabled = false; return; } if (typeof r === 'string') { $('dlgErr').innerHTML = esc(r); $('dlgErr').classList.remove('hide'); b.disabled = false; return; } closeDlg(); }
    catch (e) { $('dlgErr').innerHTML = errText(e); $('dlgErr').classList.remove('hide'); b.disabled = false; }
  };
}
const confirmDlg = (title, body, fn, ok = 'Ya, lanjutkan') => dialog(`<h3>${title}</h3><p class="muted">${body}</p>`, fn, { ok, danger: true });

// Pilih akun (cari nama / @username / nomor ID)
async function findUsers(q, n = 20) {
  const t = q.trim().replace(/^@/, ''); if (!t) return [];
  const low = t.toLowerCase(), first = low.split(/\s+/)[0];
  const qs = [query(collection(db, 'users'), where('kw', 'array-contains', first), limit(n)),
    query(collection(db, 'users'), where('username', '>=', low), where('username', '<=', low + ''), limit(n))];
  if (/^\d+$/.test(t)) qs.push(query(collection(db, 'users'), where('idNo', '==', t), limit(5)));
  const res = await Promise.all(qs.map(x => getDocs(x).catch(() => null)));
  const out = new Map();
  if (t.length >= 20) { try { const s = await getDoc(doc(db, 'users', t)); if (s.exists()) out.set(s.id, { id: s.id, ...s.data() }); } catch (_) {} }
  res.forEach(r => r?.docs.forEach(d => out.set(d.id, { id: d.id, ...d.data() })));
  const list = [...out.values()].filter(u => (u.name || '').toLowerCase().includes(first) || (u.username || '').startsWith(low) || u.idNo === t || u.id === t);
  list.forEach(u => userCache.set(u.id, u));
  return list.slice(0, n);
}
function pickUser(title, onPick) {
  dialog(`<h3>${title}</h3><input id="pkQ" placeholder="Cari nama, @username, nomor ID, atau UID" autocomplete="off"><div id="pkL" style="margin-top:10px;max-height:50vh;overflow:auto"></div>`, null, { cancel: 'Tutup' });
  let h;
  $('pkQ').oninput = () => { clearTimeout(h); h = setTimeout(async () => {
    const list = await findUsers($('pkQ').value);
    $('pkL').innerHTML = list.length ? `<table class="tbl">${list.map(u => `<tr class="click" data-u="${esc(u.id)}"><td>${userCell(u)}</td></tr>`).join('')}</table>` : `<div class="empty">${$('pkQ').value.trim() ? 'Tidak ditemukan' : ''}</div>`;
  }, 300); };
  $('pkL').onclick = e => { const r = e.target.closest('[data-u]'); if (!r) return; closeDlg(); onPick(userCache.get(r.dataset.u)); };
}

// ================= Navigasi =================
const VIEWS = [
  ['sec', 'Utama'],
  ['dash', 'Ringkasan', '📊'], ['finance', 'Laporan & Excel', '🧾'],
  ['sec', 'Pengguna'],
  ['users', 'Pengguna', '👥'], ['vip', 'VIP', '💎'], ['top', 'Top & Penghargaan', '🏆'], ['admins', 'Tim Admin', '🛡️'], ['bans', 'Diblokir', '⛔'],
  ['sec', 'Aktivitas'],
  ['live', 'Siaran live', '🎙️'], ['rooms', 'Riwayat siaran', '🗂️'], ['reports', 'Laporan user', '🚩'], ['status', 'Status', '📝'], ['vipgifts', 'Hadiah VIP', '🎁'], ['gifts', 'Arus hadiah', '💝'],
  ['sec', 'Keuangan'],
  ['topup', 'Top up', '🪙'], ['wd', 'Penarikan', '🏦'],
  ['sec', 'Kendali'],
  ['broadcast', 'Pengumuman', '📣'], ['config', 'Pengaturan aplikasi', '⚙️'], ['log', 'Riwayat tindakan', '📜'],
];
const COUNT_OF = { topup: 'topup', wd: 'wd', reports: 'reports', live: 'live' };
function renderNav() {
  $('nav').innerHTML = VIEWS.map(v => v[0] === 'sec' ? `<div class="sec">${v[1]}</div>`
    : `<a data-v="${v[0]}" class="${v[0] === current ? 'on' : ''}"><span class="ic">${v[2]}</span>${v[1]}${COUNT_OF[v[0]] && counts[COUNT_OF[v[0]]] ? `<span class="cnt">${counts[COUNT_OF[v[0]]]}</span>` : ''}</a>`).join('');
}
$('nav').onclick = e => { const a = e.target.closest('[data-v]'); if (!a) return; go(a.dataset.v); $('side').classList.remove('open'); };
$('menuBtn').onclick = () => $('side').classList.toggle('open');
function go(v) {
  current = v; clearView(); renderNav();
  const t = VIEWS.find(x => x[0] === v); $('title').textContent = t ? t[1] : '';
  history.replaceState(null, '', '#' + v);
  $('view').innerHTML = busyHTML;
  (RENDER[v] || RENDER.dash)();
  window.scrollTo(0, 0);
}
document.addEventListener('click', e => { const k = e.target.closest('[data-go]'); if (k) go(k.dataset.go); const u = e.target.closest('[data-open-user]'); if (u) { e.preventDefault(); openUser(u.dataset.openUser); } });

// ================= Login =================
$('gBtn').onclick = async () => { $('loginErr').classList.add('hide'); try { await signInWithPopup(auth, new GoogleAuthProvider()); } catch (e) { $('loginErr').innerHTML = errText(e); $('loginErr').classList.remove('hide'); } };
$('eForm').onsubmit = async ev => { ev.preventDefault(); $('loginErr').classList.add('hide'); try { await signInWithEmailAndPassword(auth, $('eMail').value.trim(), $('ePass').value); } catch (e) { $('loginErr').innerHTML = errText(e); $('loginErr').classList.remove('hide'); } };
$('logout').onclick = () => signOut(auth);

onAuthStateChanged(auth, async user => {
  me = user; meUser = null; clearView(); while (unsubGlobal.length) unsubGlobal.pop()();
  if (!user) { $('loginView').classList.remove('hide'); $('appView').classList.add('hide'); return; }
  let role = '';
  try { const s = await getDoc(doc(db, 'users', user.uid)); if (s.exists()) { meUser = { id: s.id, ...s.data() }; role = roleOf(meUser); } } catch (e) { $('loginErr').innerHTML = errText(e); $('loginErr').classList.remove('hide'); }
  if (!isOwnerRole(role)) {
    $('loginErr').innerHTML = 'Panel ini khusus akun <b>Owner</b> IndVoice. Akun ' + esc(user.email || user.uid) + ' bukan Owner.';
    $('loginErr').classList.remove('hide'); await signOut(auth); return;
  }
  $('loginView').classList.add('hide'); $('appView').classList.remove('hide');
  $('meName').textContent = (meUser.name || user.email || '') + ' · Owner';
  startGlobal();
  go((location.hash || '#dash').slice(1));
});

// Langganan realtime yang selalu aktif: lencana menu, daftar blokir, tanda akun
function startGlobal() {
  const g = (ref, fn) => unsubGlobal.push(onSnapshot(ref, s => { setLive(true); fn(s); }, () => setLive(false)));
  g(query(collection(db, 'topupOrders'), where('status', '==', 'pending')), s => { counts.topup = s.size; renderNav(); });
  g(query(collection(db, 'withdrawals'), where('status', '==', 'pending')), s => { counts.wd = s.size; renderNav(); });
  g(query(collection(db, 'reports'), where('state', '==', '')), s => { counts.reports = s.size; renderNav(); });
  g(query(collection(db, 'rooms'), where('live', '==', true)), s => { counts.live = s.docs.filter(d => reallyLive(d.data())).length; renderNav(); });
  g(collection(db, 'bans'), s => { bans = {}; s.forEach(d => bans[d.id] = d.data()); });
  g(collection(db, 'ownerNotes'), s => { notes = {}; s.forEach(d => notes[d.id] = d.data()); });
}
const reallyLive = r => { if (!r.live) return false; const hb = ms(r.heartbeat) || ms(r.startedAt); return !hb || Date.now() - hb < 90e3; };

const RENDER = {};

// ================= Ringkasan =================
RENDER.dash = () => {
  const st = { users: null, today: null, vip: null, rooms: [], topups: [], wds: [], newUsers: [] };
  const now = Date.now(), d0 = startOfDayWIB(now), dm = wibDate(now), m0 = monthStartWIB(dm.getUTCFullYear(), dm.getUTCMonth());
  const from = Math.min(m0, d0 - 13 * 86400e3);
  $('view').innerHTML = `<div class="kpis" id="kp"></div>
    <div class="grid2" style="grid-template-columns:repeat(auto-fit,minmax(320px,1fr))">
      <div class="card"><div class="row"><h3 class="grow">Pemasukan top up 14 hari</h3><span class="muted small">WIB</span></div><div id="chart"></div></div>
      <div class="card"><h3>Akun baru</h3><ul class="feed" id="fdU"></ul></div>
      <div class="card"><h3>Top up terakhir</h3><ul class="feed" id="fdT"></ul></div>
      <div class="card"><h3>Siaran paling ramai</h3><ul class="feed" id="fdR"></ul></div>
    </div>`;
  const draw = () => {
    const live = st.rooms.filter(reallyLive), lis = live.reduce((a, r) => a + (r.listeners || 0), 0);
    const tToday = st.topups.filter(t => ms(t.at) >= d0), tMonth = st.topups.filter(t => ms(t.at) >= m0);
    const wMonth = st.wds.filter(w => w.status === 'paid');
    const sum = (l, f) => l.reduce((a, x) => a + (Number(x[f]) || 0), 0);
    const activeBans = Object.keys(bans).filter(banOf).length;
    const k = (v, l, cls = '', go = '') => `<div class="kpi ${cls}" ${go ? `data-go="${go}"` : ''}><b>${v}</b><span>${l}</span></div>`;
    $('kp').innerHTML = [
      k(st.users == null ? '…' : num(st.users), 'Total akun', '', 'users'),
      k(st.today == null ? '…' : num(st.today), 'Akun baru hari ini', '', 'users'),
      k(num(live.length), `Siaran live · ${num(lis)} pendengar`, 'gold', 'live'),
      k(num(counts.topup), 'Top up menunggu', counts.topup ? 'warn' : '', 'topup'),
      k(num(counts.wd), 'Penarikan menunggu', counts.wd ? 'warn' : '', 'wd'),
      k(num(counts.reports), 'Laporan belum ditangani', counts.reports ? 'warn' : '', 'reports'),
      k(st.vip == null ? '…' : num(st.vip), 'VIP aktif', '', 'vip'),
      k(num(activeBans), 'Akun diblokir', '', 'bans'),
      k(rp(sum(tToday, 'price')), `Top up hari ini · ${num(sum(tToday, 'coins'))} koin`, 'gold', 'finance'),
      k(rp(sum(tMonth, 'price')), `Top up bulan ini · ${tMonth.filter(t => t.price > 0).length} transaksi`, 'gold', 'finance'),
      k(rp(sum(wMonth, 'rp')), `Penarikan dibayar bulan ini · ${wMonth.length}×`, '', 'wd'),
      k(rp(sum(tMonth, 'price') - sum(wMonth, 'rp')), 'Kas bersih bulan ini', sum(tMonth, 'price') - sum(wMonth, 'rp') < 0 ? 'warn' : 'gold', 'finance'),
    ].join('');
    // grafik 14 hari
    const days = [...Array(14)].map((_, i) => d0 - (13 - i) * 86400e3);
    const vals = days.map(s => sum(st.topups.filter(t => ms(t.at) >= s && ms(t.at) < s + 86400e3), 'price'));
    const max = Math.max(1, ...vals);
    $('chart').innerHTML = `<div class="bar">${vals.map((v, i) => `<div style="height:${Math.max(1, v / max * 100)}%" data-t="${fmtD(days[i])}: ${rp(v)}"></div>`).join('')}</div>
      <div class="barx">${days.map(s => `<span>${wibDate(s).getUTCDate()}</span>`).join('')}</div>`;
    $('fdU').innerHTML = st.newUsers.map(u => `<li>${avatar(u)}<div class="grow"><a href="#" data-open-user="${esc(u.id)}">${esc(u.name || '(tanpa nama)')}</a><div class="sub">@${esc(u.username || '-')}</div></div><span class="muted small">${ago(ms(u.createdAt))}</span></li>`).join('') || '<li class="muted">Belum ada</li>';
    $('fdT').innerHTML = [...st.topups].sort((a, b) => ms(b.at) - ms(a.at)).slice(0, 8).map(t => `<li><div class="grow"><a href="#" data-open-user="${esc(t.uid)}">${esc(t.name || t.uid)}</a><div class="sub">${num(t.coins)} koin · ${esc(t.code || '')}</div></div><b>${t.price ? rp(t.price) : '<span class="muted">manual</span>'}</b><span class="muted small">${ago(ms(t.at))}</span></li>`).join('') || '<li class="muted">Belum ada</li>';
    $('fdR').innerHTML = live.sort((a, b) => (b.listeners || 0) - (a.listeners || 0)).slice(0, 8).map(r => `<li><div class="grow"><b>${esc(r.title || '(tanpa judul)')}</b><div class="sub">${esc(r.hostName || '')}</div></div><span>${num(r.listeners)} 🎧</span><span class="gold">${num(r.giftCoins)} 🪙</span></li>`).join('') || '<li class="muted">Tidak ada siaran live</li>';
  };
  const counter = async () => {
    try {
      const [a, b, c] = await Promise.all([
        getCountFromServer(collection(db, 'users')),
        getCountFromServer(query(collection(db, 'users'), where('createdAt', '>=', Timestamp.fromMillis(d0)))),
        getCountFromServer(query(collection(db, 'users'), where('vipUntil', '>', Timestamp.now()))),
      ]);
      st.users = a.data().count; st.today = b.data().count; st.vip = c.data().count; draw();
    } catch (e) { toast(errText(e), true); }
  };
  counter(); const iv = setInterval(() => { counter(); draw(); }, 60e3); unsubView.push(() => clearInterval(iv));
  watchView(query(collection(db, 'rooms'), where('live', '==', true)), s => { setLive(true); st.rooms = s.docs.map(d => ({ id: d.id, ...d.data() })); draw(); });
  watchView(query(collection(db, 'topups'), where('at', '>=', Timestamp.fromMillis(from))), s => { st.topups = s.docs.map(d => ({ id: d.id, ...d.data() })); draw(); });
  watchView(query(collection(db, 'withdrawals'), where('doneAt', '>=', Timestamp.fromMillis(m0))), s => { st.wds = s.docs.map(d => d.data()); draw(); });
  watchView(query(collection(db, 'users'), orderBy('createdAt', 'desc'), limit(8)), s => { st.newUsers = s.docs.map(d => ({ id: d.id, ...d.data() })); draw(); });
  draw();
};

// ================= Pengguna =================
let usersLimit = 300, usersFilter = 'all', usersQ = '', usersSort = 'new';
RENDER.users = () => {
  let list = [], extra = [];
  $('view').innerHTML = `<div class="card">
    <div class="row" style="margin-bottom:10px"><input id="uq" class="grow" style="flex:1 1 260px" placeholder="Cari nama, @username, nomor ID, atau UID (cari juga di seluruh database)" value="${esc(usersQ)}" autocomplete="off">
      <select id="us" style="width:auto"><option value="new">Terbaru</option><option value="coins">Koin terbanyak</option><option value="poin">Poin terbanyak</option><option value="spent">Level tertinggi</option><option value="followers">Pengikut terbanyak</option><option value="name">Nama A–Z</option></select>
      <select id="ul" style="width:auto">${[100, 300, 1000, 3000].map(n => `<option value="${n}" ${n === usersLimit ? 'selected' : ''}>${num(n)} akun terbaru</option>`).join('')}</select>
      <button class="btn" id="uxl">⬇ Excel</button></div>
    <div class="chips" id="uf"></div></div>
    <div class="card" style="padding:0"><div class="scroll" style="max-height:75vh"><table class="tbl"><thead><tr><th>Akun</th><th class="num">Koin</th><th class="num">Poin sisa</th><th class="num">Lv</th><th class="num">Pengikut</th><th>Bergabung</th></tr></thead><tbody id="ub"></tbody></table></div></div>
    <p class="muted small" id="uinfo"></p>`;
  $('us').value = usersSort;
  const FILTERS = [['all', 'Semua'], ['vip', 'VIP'], ['admin', 'Admin'], ['ban', 'Diblokir'], ['mark', 'Ditandai'], ['coins', 'Punya koin'], ['poin', 'Punya poin'], ['new', 'Baru 7 hari'], ['award', 'Punya penghargaan']];
  const pass = u => {
    switch (usersFilter) {
      case 'vip': return vipOn(u); case 'admin': return isStaffU(u); case 'ban': return !!banOf(u.id); case 'mark': return !!notes[u.id]?.color || !!notes[u.id]?.note;
      case 'coins': return (u.coins || 0) > 0; case 'poin': return poinLeft(u) > 0; case 'new': return ms(u.createdAt) > Date.now() - 7 * 86400e3;
      case 'award': return ms(u.awardFrameUntil) > Date.now() || Object.values(u.badges || {}).some(v => ms(v) > Date.now());
      default: return true;
    }
  };
  const visible = () => {
    const q = usersQ.trim().toLowerCase().replace(/^@/, '');
    const all = new Map(); [...extra, ...list].forEach(u => all.set(u.id, userCache.get(u.id) || u));
    let l = [...all.values()].filter(pass).filter(u => !q || (u.name || '').toLowerCase().includes(q) || (u.username || '').includes(q) || String(u.idNo || '') === q || u.id === usersQ.trim());
    const by = { new: u => -ms(u.createdAt), coins: u => -(u.coins || 0), poin: u => -poinLeft(u), spent: u => -(u.spent || 0), followers: u => -(u.followers || 0) }[usersSort];
    l.sort(by ? (a, b) => by(a) - by(b) : (a, b) => (a.name || '').localeCompare(b.name || ''));
    return l;
  };
  const draw = () => {
    $('uf').innerHTML = FILTERS.map(([k, l]) => `<button class="chip ${usersFilter === k ? 'on' : ''}" data-f="${k}">${l}</button>`).join('');
    const l = visible();
    $('ub').innerHTML = l.slice(0, 500).map(u => `<tr class="click" data-u="${esc(u.id)}"><td>${userCell(u)}</td><td class="num">${num(u.coins)}</td><td class="num">${num(poinLeft(u))}</td><td class="num">${levelOf(u)}</td><td class="num">${num(u.followers)}</td><td class="nowrap muted">${fmtD(ms(u.createdAt))}</td></tr>`).join('') || '<tr><td colspan="6" class="empty">Tidak ada akun yang cocok</td></tr>';
    $('uinfo').textContent = `${num(l.length)} akun tampil dari ${num(list.length)} akun terbaru yang dipantau realtime${l.length > 500 ? ' (500 pertama ditampilkan, persempit dengan pencarian)' : ''}.`;
  };
  $('uf').onclick = e => { const c = e.target.closest('[data-f]'); if (c) { usersFilter = c.dataset.f; draw(); } };
  $('us').onchange = () => { usersSort = $('us').value; draw(); };
  $('ul').onchange = () => { usersLimit = +$('ul').value; go('users'); };
  let h; $('uq').oninput = () => { usersQ = $('uq').value; draw(); clearTimeout(h); h = setTimeout(async () => { extra = usersQ.trim() ? await findUsers(usersQ, 30) : []; draw(); }, 350); };
  $('ub').onclick = e => { const r = e.target.closest('[data-u]'); if (r) openUser(r.dataset.u); };
  $('uxl').onclick = () => exportXlsx(`IndVoice-pengguna-${dayKey(Date.now())}.xlsx`, [['Pengguna', visible().map(u => ({
    UID: u.id, Nama: u.name || '', Username: u.username || '', 'Nomor ID': u.idNo || '', Peran: roleOf(u) || 'user', VIP: vipOn(u) ? 'Ya' : '', 'VIP sampai': ms(u.vipUntil) ? fmtDT(ms(u.vipUntil)) : '',
    Koin: u.coins || 0, 'Poin didapat': u.poinEarned ?? u.giftCoins ?? 0, 'Poin dicairkan': u.withdrawnPoin || 0, 'Poin sisa': poinLeft(u), 'Koin angpao': u.angpaoCoins || 0,
    'Koin dikeluarkan': u.spent || 0, Level: levelOf(u), Pengikut: u.followers || 0, Mengikuti: u.following || 0, Fans: u.fansCount || 0,
    Diblokir: banOf(u.id) ? 'Ya' : '', Tanda: notes[u.id]?.label || '', Catatan: notes[u.id]?.note || '', Bergabung: fmtDT(ms(u.createdAt)),
  }))]]);
  watchView(query(collection(db, 'users'), orderBy('createdAt', 'desc'), limit(usersLimit)), s => {
    setLive(true); list = s.docs.map(d => ({ id: d.id, ...d.data() })); list.forEach(u => userCache.set(u.id, u)); draw();
  });
  draw();
};

// ================= Detail akun (panel samping, realtime) =================
let drawerUnsub = [], drawerTab = 'info', drawerUid = '';
const clearDirty = () => $('drawer').querySelectorAll('[data-dirty]').forEach(el => delete el.dataset.dirty);
function closeUser() { $('drawer').classList.remove('open'); $('shade').classList.remove('open'); drawerUnsub.forEach(f => f()); drawerUnsub = []; drawerUid = ''; }
$('shade').onclick = closeUser;
function openUser(uid) {
  if (!uid) return;
  closeUser(); drawerUid = uid;
  $('drawer').innerHTML = busyHTML; $('drawer').classList.add('open'); $('shade').classList.add('open');
  let u = null, n = notes[uid] || {};
  const draw = () => { if (drawerUid === uid) renderUser(u, n); };
  drawerUnsub.push(onSnapshot(doc(db, 'users', uid), s => { u = s.exists() ? { id: s.id, ...s.data() } : null; if (u) userCache.set(uid, u); draw(); }, e => { $('drawer').innerHTML = `<div class="db"><div class="err-box">${errText(e)}</div></div>`; }));
  drawerUnsub.push(onSnapshot(doc(db, 'ownerNotes', uid), s => { n = s.data() || {}; draw(); }, () => {}));
  drawerUnsub.push(onSnapshot(doc(db, 'bans', uid), () => draw(), () => {}));
}
const UTABS = [['info', 'Profil'], ['money', 'Saldo'], ['access', 'Akses & aset'], ['mark', 'Tanda'], ['mod', 'Moderasi'], ['hist', 'Riwayat']];
// Isian yang sedang diketik tidak hilang saat data akun berubah realtime
$('drawer').addEventListener('input', e => { if (e.target.id) e.target.dataset.dirty = '1'; });
function renderUser(u, n) {
  const kept = {}; $('drawer').querySelectorAll('[data-dirty]').forEach(el => kept[el.id] = el.type === 'checkbox' ? el.checked : el.value);
  const focus = document.activeElement?.closest?.('#drawer') ? document.activeElement.id : '';
  renderUser0(u, n);
  Object.entries(kept).forEach(([id, v]) => { const el = $(id); if (!el) return; if (el.type === 'checkbox') el.checked = v; else el.value = v; el.dataset.dirty = '1'; });
  if (focus && $(focus)) $(focus).focus();
}
function renderUser0(u, n) {
  if (!u) { $('drawer').innerHTML = `<div class="dh"><div class="row"><b class="grow">Akun tidak ditemukan</b><button class="btn sm" id="dX">✕</button></div></div><div class="db muted">Profil akun ini sudah dihapus.</div>`; $('dX').onclick = closeUser; return; }
  const own = isOwnerRole(roleOf(u)), self = u.id === me.uid, b = banOf(u.id);
  $('drawer').innerHTML = `<div class="dh">
      <div class="row">${avatar(u, true)}<div class="grow"><div class="hd" style="font-size:19px;font-weight:700">${esc(u.name || '(tanpa nama)')}${tags(u)}</div>
        <div class="sub">@${esc(u.username || '-')} · ID ${esc(u.idNo || '-')} · Lv ${levelOf(u)}</div><div class="sub mono">${esc(u.id)}</div></div>
        <button class="btn sm" id="dX" aria-label="Tutup">✕</button></div>
      ${n.color || n.label || n.note ? `<div class="note" style="margin-top:10px">${n.color ? `<span class="mark" style="margin:0 6px 0 0;background:${MARK_COLORS[n.color] || n.color}"></span>` : ''}<b>${esc(n.label || 'Ditandai')}</b>${n.note ? ' · ' + esc(n.note) : ''}</div>` : ''}
      ${b ? `<div class="err-box" style="margin-top:10px">Diblokir ${b.until ? 'sampai ' + fmtDT(ms(b.until)) : 'permanen'}${b.reason ? ' · ' + esc(b.reason) : ''}</div>` : ''}
      <div class="tabs">${UTABS.map(([k, l]) => `<button data-t="${k}" class="${drawerTab === k ? 'on' : ''}">${l}</button>`).join('')}</div></div>
    <div class="db" id="dB"></div>`;
  $('dX').onclick = closeUser;
  $('drawer').querySelector('.tabs').onclick = e => { const t = e.target.closest('[data-t]'); if (t) { drawerTab = t.dataset.t; clearDirty(); renderUser(u, n); } };
  const B = $('dB');
  const locked = own && !self ? '<div class="note">Akun Owner tidak bisa diubah dari panel ini.</div>' : '';
  if (drawerTab === 'info') {
    B.innerHTML = `<dl class="kv">
      <dt>Nama</dt><dd>${esc(u.name || '')}</dd><dt>Username</dt><dd>@${esc(u.username || '')}</dd><dt>Nomor ID</dt><dd>${esc(u.idNo || '-')}</dd>
      <dt>Bio</dt><dd>${esc(u.bio || '-')}</dd><dt>Peran</dt><dd>${esc(roleOf(u) || 'user')}</dd>
      <dt>Bergabung</dt><dd>${fmtDT(ms(u.createdAt))}</dd><dt>Pengikut</dt><dd>${num(u.followers)} · mengikuti ${num(u.following)} · Fans ${num(u.fansCount)}${u.fansName ? ' (' + esc(u.fansName) + ')' : ''}</dd>
      <dt>VIP</dt><dd>${vipOn(u) ? 'Aktif sampai ' + fmtDT(ms(u.vipUntil)) : (ms(u.vipUntil) ? 'Berakhir ' + fmtDT(ms(u.vipUntil)) : 'Tidak')}</dd>
      <dt>Bingkai Shop</dt><dd>${u.shopFrame && ms(u.shopFrameUntil) > Date.now() ? esc(FRAMES[u.shopFrame]?.[0] || u.shopFrame) + ' s.d. ' + fmtD(ms(u.shopFrameUntil)) : '-'}</dd>
      <dt>Penghargaan Top</dt><dd>${ms(u.awardFrameUntil) > Date.now() ? esc(u.awardFrame) + ' s.d. ' + fmtD(ms(u.awardFrameUntil)) : '-'} ${Object.entries(u.badges || {}).filter(([, v]) => ms(v) > Date.now()).map(([k]) => BADGES[k]?.[1] || k).join(' ')}</dd>
      <dt>Peringkat minggu ini</dt><dd>Sultan ${num(u.ws?.[weekKeyOf(Date.now())])} · Host ${num(u.wr?.[weekKeyOf(Date.now())])}</dd>
      <dt>Peringkat bulan ini</dt><dd>Sultan ${num(u.ms?.[monthKeyOf(Date.now())])} · Host ${num(u.mr?.[monthKeyOf(Date.now())])}</dd>
      </dl>
      ${locked || `<h3 style="margin-top:18px">Ubah profil</h3>
      <label class="f"><span>Nama tampilan</span><input id="eN" maxlength="30" value="${esc(u.name || '')}"></label>
      <label class="f"><span>Bio</span><textarea id="eB" maxlength="300">${esc(u.bio || '')}</textarea></label>
      <div class="row"><button class="btn pri" id="eSave">Simpan profil</button><button class="btn dng" id="ePh">Hapus foto profil</button><button class="btn dng" id="eCv">Hapus foto sampul</button></div>
      <h3 style="margin-top:18px">Kirim notifikasi ke akun ini</h3>
      <textarea id="eMsg" maxlength="300" placeholder="Pesan dari IndVoice…"></textarea><div class="row" style="margin-top:8px"><button class="btn" id="eSend">Kirim notifikasi</button></div>`}`;
    if (!locked) {
      $('eSave').onclick = async () => {
        const name = $('eN').value.trim(), bio = $('eB').value.trim();
        if (!name) return toast('Nama tidak boleh kosong', true);
        try { await updateDoc(doc(db, 'users', u.id), { name, bio, kw: searchKeys(name, u.username || '') }); clearDirty(); log('Ubah profil', u.id, `${u.name} → ${name}`); toast('Profil disimpan'); } catch (e) { toast(errText(e), true); }
      };
      $('ePh').onclick = () => confirmDlg('Hapus foto profil?', 'Foto profil akun ini diganti inisial nama.', async () => { await updateDoc(doc(db, 'users', u.id), { photo: '' }); log('Hapus foto profil', u.id); toast('Foto dihapus'); });
      $('eCv').onclick = () => confirmDlg('Hapus foto sampul?', 'Foto sampul profil akun ini dihapus.', async () => { await updateDoc(doc(db, 'users', u.id), { cover: '' }); log('Hapus foto sampul', u.id); toast('Sampul dihapus'); });
      $('eSend').onclick = async () => { const t = $('eMsg').value.trim(); if (!t) return; await notify(u.id, 'announce', t); log('Kirim notifikasi', u.id, t); $('eMsg').value = ''; toast('Notifikasi terkirim'); };
    }
  } else if (drawerTab === 'money') {
    const earned = Number(u.poinEarned ?? u.giftCoins ?? 0) || 0;
    B.innerHTML = `<div class="kpis"><div class="kpi gold"><b>${num(u.coins)}</b><span>Koin</span></div><div class="kpi"><b>${num(poinLeft(u))}</b><span>Poin sisa · ${rp(poinLeft(u) * RP_PER_POIN_USER)}</span></div>
      <div class="kpi"><b>${num(earned)}</b><span>Poin didapat</span></div><div class="kpi"><b>${num(u.withdrawnPoin)}</b><span>Poin dicairkan</span></div>
      <div class="kpi"><b>${num(u.angpaoCoins)}</b><span>Koin angpao</span></div><div class="kpi"><b>${num(u.spent)}</b><span>Koin dikeluarkan (Lv ${levelOf(u)})</span></div></div>
      ${locked || `<div class="card"><h3>Tambah koin (top up manual)</h3><p class="muted small">Tercatat di riwayat top up dan laporan. Isi harga bila dibayar, 0 bila bonus.</p>
        <div class="grid2"><label class="f"><span>Koin</span><input id="mC" type="number" min="1"></label><label class="f"><span>Dibayar (Rp)</span><input id="mP" type="number" min="0" value="0"></label></div>
        <label class="f"><span>Catatan</span><input id="mN" placeholder="mis. bonus event / transfer langsung"></label><button class="btn pri" id="mAdd">Tambah koin</button></div>
      <div class="card"><h3>Atur saldo langsung</h3><p class="muted small">Untuk koreksi. Tidak tercatat sebagai top up.</p>
        <div class="grid2"><label class="f"><span>Koin</span><input id="sC" type="number" min="0" value="${u.coins || 0}"></label>
        <label class="f"><span>Poin didapat (min ${num(u.withdrawnPoin || 0)})</span><input id="sP" type="number" min="${u.withdrawnPoin || 0}" value="${earned}"></label>
        <label class="f"><span>Koin angpao</span><input id="sA" type="number" min="0" value="${u.angpaoCoins || 0}"></label></div>
        <button class="btn" id="sSave">Simpan saldo</button></div>`}`;
    if (!locked) {
      $('mAdd').onclick = async () => {
        const c = parseInt($('mC').value, 10), p = Math.max(0, parseInt($('mP').value, 10) || 0), note = $('mN').value.trim();
        if (!(c > 0)) return toast('Isi jumlah koin', true);
        try {
          const bt = writeBatch(db);
          bt.update(doc(db, 'users', u.id), { coins: increment(c) });
          bt.set(doc(collection(db, 'topups')), { uid: u.id, name: u.name || '', coins: c, price: p, code: note || 'Panel Owner web', by: me.uid, at: serverTimestamp() });
          await bt.commit(); notify(u.id, 'topup', `Top up ${num(c)} koin berhasil.`); log('Tambah koin', u.id, `${c} koin, Rp${p} ${note}`); toast(`${num(c)} koin ditambahkan`);
        } catch (e) { toast(errText(e), true); }
      };
      $('sSave').onclick = async () => {
        const c = parseInt($('sC').value, 10), p = parseInt($('sP').value, 10), a = parseInt($('sA').value, 10);
        if ([c, p, a].some(x => !(x >= 0))) return toast('Angka tidak boleh kosong / minus', true);
        if (p < (u.withdrawnPoin || 0)) return toast('Poin didapat tidak boleh lebih kecil dari poin yang sudah dicairkan', true);
        try {
          if (c !== (u.coins || 0)) await updateDoc(doc(db, 'users', u.id), { coins: c });
          const upd = {}; if (p !== earned) upd.poinEarned = p; if (a !== (u.angpaoCoins || 0)) upd.angpaoCoins = a;
          if (Object.keys(upd).length) await updateDoc(doc(db, 'users', u.id), upd);
          clearDirty(); log('Atur saldo', u.id, `koin ${u.coins || 0}→${c}, poin ${earned}→${p}, angpao ${u.angpaoCoins || 0}→${a}`); toast('Saldo disimpan');
        } catch (e) { toast(errText(e), true); }
      };
    }
  } else if (drawerTab === 'access') {
    const adm = roleOf(u) === 'admin';
    B.innerHTML = locked || `
      <div class="card"><h3>Peran</h3><p class="muted small">${adm ? 'Akun ini Admin: bisa memoderasi user biasa dari aplikasi.' : 'Akun biasa.'}</p>
        <button class="btn ${adm ? 'dng' : 'pri'}" id="aAdm">${adm ? 'Cabut Admin' : 'Jadikan Admin'}</button></div>
      <div class="card"><h3>VIP</h3><p class="muted small">${vipOn(u) ? 'Aktif sampai ' + fmtDT(ms(u.vipUntil)) : 'Tidak aktif'}</p>
        <div class="row">${[7, 30, 90, 365].map(d => `<button class="btn" data-vip="${d}">+${d} hari</button>`).join('')}${vipOn(u) ? '<button class="btn dng" id="aVipX">Cabut VIP</button>' : ''}</div></div>
      <div class="card"><h3>Nomor ID</h3><p class="muted small">Sekarang: <b>${esc(u.idNo || '-')}</b>. Nomor baru harus belum dipakai akun lain (1–9 digit, tidak diawali 0).</p>
        <div class="row"><input id="aId" inputmode="numeric" placeholder="mis. 88888" style="max-width:200px"><button class="btn" id="aIdS">Beri nomor ID</button></div></div>
      <div class="card"><h3>Bingkai Shop</h3><div class="row"><select id="aFr" style="max-width:260px"><option value="">— Tanpa bingkai —</option>${Object.entries(FRAMES).map(([k, [nm, t]]) => `<option value="${k}" ${u.shopFrame === k ? 'selected' : ''}>${nm} (${t})</option>`).join('')}</select>
        <select id="aFrD" style="max-width:140px">${[7, 30, 90, 365].map(d => `<option value="${d}">${d} hari</option>`).join('')}</select><button class="btn" id="aFrS">Pasang</button></div></div>
      <div class="card"><h3>Efek masuk & bubble chat</h3><p class="muted small">Efek masuk dan bubble hanya tampil untuk akun VIP aktif.</p><div class="row">
        <select id="aFx" style="max-width:220px"><option value="">— Tanpa efek masuk —</option>${Object.entries(FX).map(([k, v]) => `<option value="${k}" ${u.entryFx === k ? 'selected' : ''}>${v}</option>`).join('')}</select>
        <select id="aBb" style="max-width:200px"><option value="">— Bubble bawaan —</option>${Object.entries(BUBBLES).map(([k, v]) => `<option value="${k}" ${u.bubble === k ? 'selected' : ''}>${v}</option>`).join('')}</select>
        <button class="btn" id="aFxS">Simpan</button></div></div>
      <div class="card"><h3>Penghargaan Top</h3><p class="muted small">${ms(u.awardFrameUntil) > Date.now() ? 'Bingkai ' + esc(u.awardFrame) + ' sampai ' + fmtD(ms(u.awardFrameUntil)) : 'Belum punya bingkai penghargaan.'}</p>
        <div class="row"><button class="btn pri" id="aAw">Beri penghargaan…</button><button class="btn dng" id="aAwX">Cabut penghargaan</button><button class="btn dng" id="aRank">Keluarkan dari peringkat Top</button></div></div>`;
    if (locked) return;
    $('aAdm').onclick = () => confirmDlg(adm ? 'Cabut Admin?' : 'Jadikan Admin?', adm ? `${esc(u.name)} tidak lagi bisa memoderasi.` : `${esc(u.name)} bisa memoderasi user biasa (tidak bisa menindak Owner).`, async () => {
      await updateDoc(doc(db, 'users', u.id), { role: adm ? deleteField() : 'admin' });
      if (!adm) notify(u.id, 'admin', 'Kamu diangkat menjadi Admin IndVoice oleh Owner'); log(adm ? 'Cabut Admin' : 'Angkat Admin', u.id); toast('Peran diperbarui');
    }, adm ? 'Cabut Admin' : 'Jadikan Admin');
    B.querySelectorAll('[data-vip]').forEach(btn => btn.onclick = () => grantVip(u, +btn.dataset.vip));
    if ($('aVipX')) $('aVipX').onclick = () => confirmDlg('Cabut VIP?', 'Masa VIP akun ini langsung berakhir.', async () => { await updateDoc(doc(db, 'users', u.id), { vipUntil: Timestamp.now() }); log('Cabut VIP', u.id); toast('VIP dicabut'); });
    $('aIdS').onclick = () => giveId(u, $('aId').value.trim());
    $('aFrS').onclick = async () => {
      const f = $('aFr').value, d = +$('aFrD').value;
      try { await updateDoc(doc(db, 'users', u.id), f ? { shopFrame: f, shopFrameUntil: Timestamp.fromMillis(Date.now() + d * 86400e3) } : { shopFrame: '', shopFrameUntil: Timestamp.now() });
        if (f) notify(u.id, 'vip', `Kamu mendapat bingkai ${FRAMES[f][0]} ${d} hari dari Owner IndVoice.`); log(f ? 'Pasang bingkai Shop' : 'Lepas bingkai Shop', u.id, f ? `${f} ${d} hari` : ''); toast('Bingkai diperbarui'); } catch (e) { toast(errText(e), true); }
    };
    $('aFxS').onclick = async () => { try { await updateDoc(doc(db, 'users', u.id), { entryFx: $('aFx').value, bubble: $('aBb').value }); log('Atur efek & bubble', u.id, `${$('aFx').value} / ${$('aBb').value}`); toast('Disimpan'); } catch (e) { toast(errText(e), true); } };
    $('aAw').onclick = () => awardDialog(u, false, false);
    $('aAwX').onclick = () => confirmDlg('Cabut penghargaan?', 'Bingkai & semua lencana penghargaan Top akun ini dihapus.', async () => { await updateDoc(doc(db, 'users', u.id), { awardFrame: '', awardFrameUntil: deleteField(), badges: {} }); log('Cabut penghargaan', u.id); toast('Penghargaan dicabut'); });
    $('aRank').onclick = () => confirmDlg('Keluarkan dari peringkat Top?', 'Angka peringkat mingguan & bulanan (Sultan dan Host) akun ini dikosongkan.', async () => { await updateDoc(doc(db, 'users', u.id), { ws: {}, wr: {}, ms: {}, mr: {} }); log('Reset peringkat', u.id); toast('Peringkat dikosongkan'); });
  } else if (drawerTab === 'mark') {
    B.innerHTML = `<p class="muted small">Tanda & catatan ini hanya terlihat oleh Owner, tidak pernah terlihat oleh pengguna.</p>
      <label class="f"><span>Warna tanda</span><div class="chips" id="mkC"><button class="chip ${!n.color ? 'on' : ''}" data-c="">Tanpa</button>${Object.entries(MARK_COLORS).map(([k, c]) => `<button class="chip ${n.color === k ? 'on' : ''}" data-c="${k}"><span class="mark" style="margin:0 6px 0 0;background:${c}"></span>${k}</button>`).join('')}</div></label>
      <label class="f"><span>Label</span><input id="mkL" maxlength="40" value="${esc(n.label || '')}" placeholder="mis. Host potensial / Diawasi / Pembeli setia"></label>
      <label class="f"><span>Catatan</span><textarea id="mkN" maxlength="1000">${esc(n.note || '')}</textarea></label>
      <div class="row"><button class="btn pri" id="mkS">Simpan tanda</button>${n.color || n.label || n.note ? '<button class="btn dng" id="mkX">Hapus tanda</button>' : ''}</div>
      ${n.at ? `<p class="muted small">Terakhir diubah ${fmtDT(ms(n.at))}</p>` : ''}`;
    let col = n.color || '';
    $('mkC').onclick = e => { const c = e.target.closest('[data-c]'); if (!c) return; col = c.dataset.c; $('mkC').querySelectorAll('.chip').forEach(x => x.classList.toggle('on', x === c)); };
    $('mkS').onclick = async () => { try { await setDoc(doc(db, 'ownerNotes', u.id), { color: col, label: $('mkL').value.trim(), note: $('mkN').value.trim(), name: u.name || '', at: serverTimestamp() }); log('Tandai akun', u.id, $('mkL').value.trim()); toast('Tanda disimpan'); } catch (e) { toast(errText(e), true); } };
    if ($('mkX')) $('mkX').onclick = async () => { await deleteDoc(doc(db, 'ownerNotes', u.id)); log('Hapus tanda', u.id); toast('Tanda dihapus'); };
  } else if (drawerTab === 'mod') {
    B.innerHTML = locked || `<div class="card"><h3>Blokir akun</h3>${b ? `<p>Diblokir ${b.until ? 'sampai ' + fmtDT(ms(b.until)) : 'permanen'} oleh ${esc(b.byName || '-')}.<br><span class="muted">Alasan: ${esc(b.reason || '-')}</span></p><button class="btn ok" id="bUn">Buka blokir</button>`
        : `<p class="muted small">Akun yang diblokir tidak bisa memakai aplikasi sampai masa blokir habis. Siarannya yang sedang live langsung dihentikan.</p>
        <div class="grid2"><label class="f"><span>Lama</span><select id="bD">${[[1, '1 hari'], [3, '3 hari'], [7, '7 hari'], [30, '30 hari'], [0, 'Permanen']].map(([d, l]) => `<option value="${d}">${l}</option>`).join('')}</select></label>
        <label class="f"><span>Alasan</span><input id="bR" maxlength="200"></label></div><button class="btn dng" id="bGo">Blokir akun</button>`}</div>
      <div class="card"><h3>Siaran</h3><button class="btn" id="mEnd">Hentikan semua siaran live akun ini</button></div>
      <div class="card"><h3>Hapus profil</h3><p class="muted small">Profil & username dihapus permanen. Akun login tetap ada, pemiliknya harus membuat profil baru. Tidak bisa dibatalkan.</p><button class="btn dng" id="mDel">Hapus profil…</button></div>`;
    if (locked) return;
    if ($('bUn')) $('bUn').onclick = async () => { await deleteDoc(doc(db, 'bans', u.id)); log('Buka blokir', u.id); toast('Blokir dibuka'); };
    if ($('bGo')) $('bGo').onclick = () => banUser(u, +$('bD').value, $('bR').value.trim());
    $('mEnd').onclick = async () => { const n2 = await endRoomsOf(u.id); log('Hentikan siaran', u.id); toast(n2 ? `${n2} siaran dihentikan` : 'Tidak ada siaran live'); };
    $('mDel').onclick = () => dialog(`<h3>Hapus profil ${esc(u.name)}?</h3><p class="muted">Ketik <b>HAPUS</b> untuk memastikan.</p><input id="dCf">`, async () => {
      if ($('dCf').value.trim() !== 'HAPUS') return 'Ketik HAPUS untuk melanjutkan';
      if (u.username) await deleteDoc(doc(db, 'usernames', u.username)).catch(() => {});
      await deleteDoc(doc(db, 'users', u.id)); log('Hapus profil', u.id, `${u.name} @${u.username}`); toast('Profil dihapus'); closeUser();
    }, { ok: 'Hapus permanen', danger: true });
  } else if (drawerTab === 'hist') {
    B.innerHTML = `<div class="seg" id="hS">${[['gin', 'Hadiah diterima'], ['tu', 'Top up'], ['wd', 'Penarikan'], ['rm', 'Siaran']].map(([k, l], i) => `<button data-h="${k}" class="${i ? '' : 'on'}">${l}</button>`).join('')}</div><div id="hB" style="margin-top:12px">${busyHTML}</div>`;
    const loadH = async k => {
      const el = $('hB'); el.innerHTML = busyHTML;
      try {
        if (k === 'gin') {
          const s = await getDocs(query(collection(db, 'users', u.id, 'giftsIn'), orderBy('at', 'desc'), limit(100)));
          const rows = s.docs.map(d => d.data());
          el.innerHTML = rows.length ? `<p class="muted small">${rows.length} hadiah terakhir · total ${num(rows.reduce((a, g) => a + (g.total || 0), 0))} koin</p><table class="tbl"><tr><th>Waktu</th><th>Dari</th><th>Hadiah</th><th class="num">Koin</th></tr>${rows.map(g => `<tr><td class="nowrap muted">${fmtDT(ms(g.at))}</td><td><a href="#" data-open-user="${esc(g.fromUid)}">${esc(g.fromName || g.fromUid)}</a></td><td>${esc(giftName(g.giftId))} ×${g.qty || 1}</td><td class="num">${num(g.total)}</td></tr>`).join('')}</table>` : '<div class="empty">Belum ada hadiah</div>';
        } else if (k === 'tu') {
          const [a, o] = await Promise.all([getDocs(query(collection(db, 'topups'), where('uid', '==', u.id))), getDocs(query(collection(db, 'topupOrders'), where('uid', '==', u.id)))]);
          const rows = o.docs.map(d => ({ ...d.data(), src: 'Pesanan' })).concat(a.docs.filter(d => !o.docs.some(x => x.id === d.id)).map(d => ({ ...d.data(), status: 'paid', src: 'Manual' }))).sort((x, y) => ms(y.at) - ms(x.at));
          el.innerHTML = rows.length ? `<table class="tbl"><tr><th>Waktu</th><th>Kode</th><th>Status</th><th class="num">Koin</th><th class="num">Rp</th></tr>${rows.map(t => `<tr><td class="nowrap muted">${fmtDT(ms(t.at))}</td><td>${esc(t.code || t.src)}</td><td>${statusTag(t.status)}</td><td class="num">${num(t.coins)}</td><td class="num">${num(t.price)}</td></tr>`).join('')}</table>` : '<div class="empty">Belum ada top up</div>';
        } else if (k === 'wd') {
          const s = await getDocs(query(collection(db, 'withdrawals'), where('uid', '==', u.id)));
          const rows = s.docs.map(d => d.data()).sort((x, y) => ms(y.at) - ms(x.at));
          el.innerHTML = rows.length ? `<table class="tbl"><tr><th>Waktu</th><th>Ke</th><th>Status</th><th class="num">Poin</th><th class="num">Rp</th></tr>${rows.map(w => `<tr><td class="nowrap muted">${fmtDT(ms(w.at))}</td><td>${esc(w.method || '')} ${esc(w.account || '')}</td><td>${statusTag(w.status)}</td><td class="num">${num(w.poin)}</td><td class="num">${num(w.rp ?? w.poin * RP_PER_POIN_USER)}</td></tr>`).join('')}</table>` : '<div class="empty">Belum ada penarikan</div>';
        } else {
          const s = await getDocs(query(collection(db, 'rooms'), where('hostUid', '==', u.id), limit(200)));
          const rows = s.docs.map(d => ({ id: d.id, ...d.data() })).sort((x, y) => ms(y.startedAt) - ms(x.startedAt)).slice(0, 60);
          el.innerHTML = rows.length ? `<table class="tbl"><tr><th>Mulai</th><th>Judul</th><th class="num">Durasi</th><th class="num">Koin hadiah</th></tr>${rows.map(r => `<tr><td class="nowrap muted">${fmtDT(ms(r.startedAt))}</td><td>${esc(r.title || '')} ${reallyLive(r) ? '<span class="tag t-paid">LIVE</span>' : ''}</td><td class="num">${roomDur(r)}</td><td class="num">${num(r.giftCoins)}</td></tr>`).join('')}</table>` : '<div class="empty">Belum pernah siaran</div>';
        }
      } catch (e) { el.innerHTML = `<div class="err-box">${errText(e)}</div>`; }
    };
    $('hS').onclick = e => { const t = e.target.closest('[data-h]'); if (!t) return; $('hS').querySelectorAll('button').forEach(x => x.classList.toggle('on', x === t)); loadH(t.dataset.h); };
    loadH('gin');
  }
}
const giftName = id => String(id || '').startsWith('vip:') ? 'Hadiah VIP' : (GIFTS[id]?.[0] || id);
const statusTag = s => s === 'paid' ? '<span class="tag t-paid">DIBAYAR</span>' : s === 'rejected' ? '<span class="tag t-rej">DITOLAK</span>' : '<span class="tag t-pend">MENUNGGU</span>';
const roomDur = r => { const a = ms(r.startedAt), b = ms(r.endedAt) || (reallyLive(r) ? Date.now() : ms(r.heartbeat)); return a && b > a ? dur(Math.round((b - a) / 60e3)) : '-'; };

async function grantVip(u, days) {
  try {
    const base = Math.max(Date.now(), ms(u.vipUntil));
    await updateDoc(doc(db, 'users', u.id), { vipUntil: Timestamp.fromMillis(base + days * 86400e3) });
    notify(u.id, 'vip', `Kamu mendapat VIP ${days} hari dari Owner IndVoice.`); log('Beri VIP', u.id, `${days} hari`); toast(`VIP +${days} hari`);
  } catch (e) { toast(errText(e), true); }
}
async function giveId(u, no) {
  if (!/^[1-9]\d{0,8}$/.test(no)) return toast('Nomor ID 1–9 digit, tidak diawali 0', true);
  try {
    await runTransaction(db, async tx => {
      const ref = doc(db, 'ids', no), cur = await tx.get(ref);
      if (cur.exists() && cur.data().uid !== u.id) throw new Error(`Nomor ${no} sudah dipakai akun lain`);
      if (!cur.exists()) tx.set(ref, { uid: u.id, at: serverTimestamp(), by: me.uid, price: 0 });
      tx.update(doc(db, 'users', u.id), { idNo: no });
    });
    notify(u.id, 'vip', `Kamu mendapat nomor ID ${no} dari Owner IndVoice.`); log('Beri nomor ID', u.id, `${u.idNo || '-'} → ${no}`); toast(`Nomor ID ${no} dipasang`);
  } catch (e) { toast(e.code ? errText(e) : esc(e.message), true); }
}
async function endRoomsOf(uid) {
  const s = await getDocs(query(collection(db, 'rooms'), where('hostUid', '==', uid), where('live', '==', true)));
  for (const d of s.docs) await endRoom(d.id).catch(() => {});
  return s.size;
}
const endRoom = id => updateDoc(doc(db, 'rooms', id), { live: false, listeners: 0, endedAt: serverTimestamp(), endedBy: me.uid });
async function banUser(u, days, reason) {
  try {
    await setDoc(doc(db, 'bans', u.id), { name: u.name || '', username: u.username || '', reason, until: days ? Timestamp.fromMillis(Date.now() + days * 86400e3) : null, by: me.uid, byName: meUser.name || '', at: serverTimestamp() });
    await endRoomsOf(u.id).catch(() => {});
    log('Blokir akun', u.id, `${days ? days + ' hari' : 'permanen'} · ${reason}`); toast('Akun diblokir');
  } catch (e) { toast(errText(e), true); }
}

// ================= Penghargaan Top =================
function awardDialog(u, sultan, monthly) {
  let kind = sultan ? 'sultan' : 'host', mon = monthly, shape = AWARD_SHAPES[0];
  const sel = new Set();
  const html = () => `<h3>Penghargaan Top untuk ${esc(u.name)}</h3>
    <div class="row" style="margin-bottom:10px"><div class="seg" id="awK"><button data-k="host" class="${kind === 'host' ? 'on' : ''}">Top Host</button><button data-k="sultan" class="${kind === 'sultan' ? 'on' : ''}">Top Sultan</button></div>
    <div class="seg" id="awM"><button data-m="0" class="${mon ? '' : 'on'}">Mingguan · 7 hari</button><button data-m="1" class="${mon ? 'on' : ''}">Bulanan · 30 hari</button></div></div>
    <h3>Bingkai (bertulisan ${kind === 'host' ? 'TOP HOST' : 'TOP SULTAN'})</h3>
    <div class="picks" id="awS"><div class="pick ${shape === '' ? 'on' : ''}" data-s="">Tanpa bingkai</div>${AWARD_SHAPES.map(s => `<div class="pick ${shape === s ? 'on' : ''}" data-s="${s}">${FRAMES[s][0]}</div>`).join('')}</div>
    <h3 style="margin-top:12px">Lencana</h3>
    <div class="picks" id="awB">${Object.entries(BADGES).map(([k, [nm, e]]) => `<div class="pick ${sel.has(k) ? 'on' : ''}" data-b="${k}"><div style="font-size:22px">${e}</div>${nm}</div>`).join('')}</div>`;
  const wire = () => {
    $('awK').onclick = e => { const b = e.target.closest('[data-k]'); if (b) { kind = b.dataset.k; refresh(); } };
    $('awM').onclick = e => { const b = e.target.closest('[data-m]'); if (b) { mon = b.dataset.m === '1'; refresh(); } };
    $('awS').onclick = e => { const b = e.target.closest('[data-s]'); if (b) { shape = b.dataset.s; refresh(); } };
    $('awB').onclick = e => { const b = e.target.closest('[data-b]'); if (b) { sel.has(b.dataset.b) ? sel.delete(b.dataset.b) : sel.add(b.dataset.b); refresh(); } };
  };
  const refresh = () => { const box = $('dlgBox'); const acts = box.querySelector('.acts'), err = $('dlgErr'); box.innerHTML = html(); box.append(err, acts); wire(); };
  dialog(html(), async () => {
    if (!shape && !sel.size) return 'Pilih bingkai atau lencana';
    const until = Timestamp.fromMillis(Date.now() + (mon ? 30 : 7) * 86400e3);
    const badges = {}; Object.entries(u.badges || {}).forEach(([k, v]) => { if (ms(v) > Date.now()) badges[k] = v; }); sel.forEach(k => badges[k] = until);
    await updateDoc(doc(db, 'users', u.id), { ...(shape ? { awardFrame: `${kind}:${shape}`, awardFrameUntil: until } : {}), badges });
    const what = [shape ? 'bingkai' : '', sel.size ? 'lencana' : ''].filter(Boolean).join(' & ');
    notify(u.id, 'award', `Selamat! Kamu mendapat ${what} ${kind === 'host' ? 'Top Host' : 'Top Sultan'} ${mon ? 'bulanan' : 'mingguan'} dari Owner IndVoice, berlaku ${mon ? 30 : 7} hari.`);
    log('Beri penghargaan', u.id, `${kind} ${mon ? 'bulanan' : 'mingguan'} ${shape} ${[...sel].join(',')}`); toast('Penghargaan diberikan');
  }, { ok: 'Berikan penghargaan', wide: true });
  wire();
}

RENDER.top = () => {
  let sultan = false, monthly = false, prev = true;
  $('view').innerHTML = `<div class="card no-print"><div class="row"><div class="seg" id="tK"><button data-v="0" class="on">Top Host</button><button data-v="1">Top Sultan</button></div>
    <div class="seg" id="tM"><button data-v="0" class="on">Mingguan</button><button data-v="1">Bulanan</button></div>
    <div class="seg" id="tP"><button data-v="1" class="on">Periode lalu</button><button data-v="0">Berjalan</button></div>
    <span class="grow"></span><button class="btn" id="tX">⬇ Excel</button></div><p class="muted small" id="tLbl" style="margin:8px 0 0"></p></div>
    <div class="card" style="padding:0"><div class="scroll"><table class="tbl"><thead><tr><th>#</th><th>Akun</th><th class="num">Koin</th><th>Penghargaan aktif</th><th></th></tr></thead><tbody id="tB"></tbody></table></div></div>`;
  let rows = [];
  const keyNow = () => {
    if (monthly) return prev ? prevMonthKey() : monthKeyOf(Date.now());
    return weekKeyOf(prev ? Date.now() - 7 * 86400e3 : Date.now());
  };
  const label = k => k.startsWith('m') ? `${BULAN[+k.slice(5) - 1]} ${k.slice(1, 5)}` : (() => { const y = +k.slice(1, 5), m = +k.slice(5, 7) - 1, d = +k.slice(7); const a = Date.UTC(y, m, d), b = a + 6 * 86400e3; return `${d} ${BL[m]} – ${new Date(b).getUTCDate()} ${BL[new Date(b).getUTCMonth()]} ${new Date(b).getUTCFullYear()}`; })();
  const sub = () => {
    clearView(); const k = keyNow(), f = (monthly ? (sultan ? 'ms' : 'mr') : (sultan ? 'ws' : 'wr'));
    $('tLbl').textContent = `${sultan ? 'Top Sultan' : 'Top Host'} ${monthly ? 'bulanan' : 'mingguan'} · ${label(k)} · Owner & Admin tidak masuk peringkat`;
    $('tB').innerHTML = `<tr><td colspan="5">${busyHTML}</td></tr>`;
    watchView(query(collection(db, 'users'), orderBy(`${f}.${k}`, 'desc'), limit(100)), s => {
      setLive(true);
      rows = s.docs.map(d => ({ u: { id: d.id, ...d.data() }, v: (d.data()[f] || {})[k] || 0 })).filter(e => e.v > 0 && !isStaffU(e.u));
      $('tB').innerHTML = rows.map((e, i) => { const u = e.u; userCache.set(u.id, u);
        const aw = ms(u.awardFrameUntil) > Date.now() ? `${esc(u.awardFrame)} s.d. ${fmtD(ms(u.awardFrameUntil))}` : '';
        const bd = Object.entries(u.badges || {}).filter(([, v]) => ms(v) > Date.now()).map(([b]) => BADGES[b]?.[1] || b).join(' ');
        return `<tr><td class="${i < 3 ? 'gold' : 'muted'}"><b>${i + 1}</b></td><td><a href="#" data-open-user="${esc(u.id)}" style="color:inherit;text-decoration:none">${userCell(u)}</a></td><td class="num">${num(e.v)}</td><td class="small">${aw} ${bd}</td><td class="right"><button class="btn sm pri" data-aw="${esc(u.id)}">Beri penghargaan</button></td></tr>`; }).join('') || '<tr><td colspan="5" class="empty">Belum ada peringkat di periode ini</td></tr>';
    });
  };
  const seg = (id, set) => $(id).onclick = e => { const b = e.target.closest('[data-v]'); if (!b) return; $(id).querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b)); set(b.dataset.v === '1'); sub(); };
  seg('tK', v => sultan = v); seg('tM', v => monthly = v); seg('tP', v => prev = v);
  $('tB').onclick = e => { const b = e.target.closest('[data-aw]'); if (b) awardDialog(userCache.get(b.dataset.aw), sultan, monthly); };
  $('tX').onclick = () => exportXlsx(`IndVoice-${sultan ? 'top-sultan' : 'top-host'}-${keyNow()}.xlsx`, [[sultan ? 'Top Sultan' : 'Top Host', rows.map((e, i) => ({ Peringkat: i + 1, Nama: e.u.name || '', Username: e.u.username || '', 'Nomor ID': e.u.idNo || '', Koin: e.v, UID: e.u.id }))]]);
  sub();
};

// ================= VIP, Admin, Blokir =================
RENDER.vip = () => {
  $('view').innerHTML = `<div class="card row"><button class="btn pri" id="vAdd">+ Beri VIP ke akun…</button><span class="muted small grow">Daftar akun VIP aktif (realtime). VIP gratis dari Owner ditambahkan ke masa yang masih berjalan.</span></div>
    <div class="card" style="padding:0"><div class="scroll"><table class="tbl"><thead><tr><th>Akun</th><th>Berakhir</th><th class="num">Sisa</th><th></th></tr></thead><tbody id="vB"></tbody></table></div></div>`;
  $('vAdd').onclick = () => pickUser('Beri VIP ke akun', u => dialog(`<h3>Beri VIP ke ${esc(u.name)}</h3><label class="f"><span>Lama (hari)</span><input id="vD" type="number" min="1" value="30"></label>`, async () => { const d = parseInt($('vD').value, 10); if (!(d > 0)) return 'Isi jumlah hari'; await grantVip(u, d); }));
  watchView(query(collection(db, 'users'), where('vipUntil', '>', Timestamp.now())), s => {
    setLive(true); const l = s.docs.map(d => ({ id: d.id, ...d.data() })).sort((a, b) => ms(a.vipUntil) - ms(b.vipUntil));
    $('vB').innerHTML = l.map(u => `<tr><td>${userCell(u)}</td><td class="nowrap">${fmtDT(ms(u.vipUntil))}</td><td class="num">${Math.ceil((ms(u.vipUntil) - Date.now()) / 86400e3)} hari</td><td class="right nowrap"><button class="btn sm" data-open-user="${esc(u.id)}">Detail</button> <button class="btn sm" data-x30="${esc(u.id)}">+30 hari</button></td></tr>`).join('') || '<tr><td colspan="4" class="empty">Belum ada VIP aktif</td></tr>';
    l.forEach(u => userCache.set(u.id, u));
  });
  $('vB').onclick = e => { const b = e.target.closest('[data-x30]'); if (b) grantVip(userCache.get(b.dataset.x30), 30); };
};
RENDER.admins = () => {
  $('view').innerHTML = `<div class="card row"><button class="btn pri" id="adAdd">+ Angkat Admin…</button><span class="muted small grow">Admin bisa memoderasi user biasa dari aplikasi, tapi tidak bisa menindak Owner dan tidak bisa membuka panel ini.</span></div>
    <div class="card" style="padding:0"><table class="tbl"><thead><tr><th>Admin</th><th>Bergabung</th><th></th></tr></thead><tbody id="adB"></tbody></table></div>`;
  $('adAdd').onclick = () => pickUser('Angkat Admin', u => {
    if (isOwnerRole(roleOf(u))) return toast('Akun Owner tidak bisa dijadikan Admin', true);
    if (roleOf(u) === 'admin') return toast('Akun ini sudah Admin', true);
    confirmDlg(`Jadikan ${esc(u.name)} Admin?`, 'Admin bisa memoderasi user biasa.', async () => { await updateDoc(doc(db, 'users', u.id), { role: 'admin' }); notify(u.id, 'admin', 'Kamu diangkat menjadi Admin IndVoice oleh Owner'); log('Angkat Admin', u.id); toast('Admin ditambahkan'); }, 'Jadikan Admin');
  });
  watchView(query(collection(db, 'users'), where('role', '==', 'admin')), s => {
    setLive(true);
    $('adB').innerHTML = s.docs.map(d => { const u = { id: d.id, ...d.data() }; userCache.set(u.id, u); return `<tr><td>${userCell(u)}</td><td class="muted">${fmtD(ms(u.createdAt))}</td><td class="right nowrap"><button class="btn sm" data-open-user="${esc(u.id)}">Detail</button> <button class="btn sm dng" data-rm="${esc(u.id)}">Cabut</button></td></tr>`; }).join('') || '<tr><td colspan="3" class="empty">Belum ada Admin</td></tr>';
  });
  $('adB').onclick = e => { const b = e.target.closest('[data-rm]'); if (!b) return; const u = userCache.get(b.dataset.rm);
    confirmDlg(`Cabut Admin ${esc(u.name)}?`, 'Akun ini kembali menjadi user biasa.', async () => { await updateDoc(doc(db, 'users', u.id), { role: deleteField() }); log('Cabut Admin', u.id); toast('Admin dicabut'); }, 'Cabut'); };
};
RENDER.bans = () => {
  $('view').innerHTML = `<div class="card row"><button class="btn dng" id="bnAdd">+ Blokir akun…</button><span class="muted small grow">Blokir berlaku untuk seluruh aplikasi. Blokir yang sudah habis ditandai kedaluwarsa.</span></div>
    <div class="card" style="padding:0"><div class="scroll"><table class="tbl"><thead><tr><th>Akun</th><th>Alasan</th><th>Oleh</th><th>Sampai</th><th></th></tr></thead><tbody id="bnB"></tbody></table></div></div>`;
  $('bnAdd').onclick = () => pickUser('Blokir akun', u => {
    if (isOwnerRole(roleOf(u))) return toast('Akun Owner tidak bisa diblokir', true);
    dialog(`<h3>Blokir ${esc(u.name)}</h3><div class="grid2"><label class="f"><span>Lama</span><select id="bD2">${[[1, '1 hari'], [3, '3 hari'], [7, '7 hari'], [30, '30 hari'], [0, 'Permanen']].map(([d, l]) => `<option value="${d}">${l}</option>`).join('')}</select></label><label class="f"><span>Alasan</span><input id="bR2"></label></div>`,
      () => banUser(u, +$('bD2').value, $('bR2').value.trim()), { ok: 'Blokir', danger: true });
  });
  watchView(collection(db, 'bans'), s => {
    setLive(true); const l = s.docs.map(d => ({ id: d.id, ...d.data() })).sort((a, b) => ms(b.at) - ms(a.at));
    $('bnB').innerHTML = l.map(b => { const on = !b.until || ms(b.until) > Date.now();
      return `<tr><td><a href="#" data-open-user="${esc(b.id)}">${esc(b.name || b.id)}</a><div class="sub">@${esc(b.username || '-')}</div></td><td>${esc(b.reason || '-')}</td><td class="muted">${esc(b.byName || '-')}<div class="sub">${fmtDT(ms(b.at))}</div></td><td class="nowrap">${b.until ? fmtDT(ms(b.until)) : 'Permanen'} ${on ? '' : '<span class="tag t-rej">KEDALUWARSA</span>'}</td><td class="right"><button class="btn sm ok" data-un="${esc(b.id)}">Buka blokir</button></td></tr>`; }).join('') || '<tr><td colspan="5" class="empty">Tidak ada akun diblokir</td></tr>';
  });
  $('bnB').onclick = async e => { const b = e.target.closest('[data-un]'); if (!b) return; try { await deleteDoc(doc(db, 'bans', b.dataset.un)); log('Buka blokir', b.dataset.un); toast('Blokir dibuka'); } catch (er) { toast(errText(er), true); } };
};

// ================= Siaran =================
RENDER.live = () => {
  $('view').innerHTML = `<div class="card row no-print"><button class="btn pri" id="lAll">📣 Umumkan ke semua siaran live</button><span class="muted small grow">Daftar siaran diperbarui realtime. Pendengar & koin hadiah langsung berubah.</span></div><div class="rooms" id="lR">${busyHTML}</div>`;
  $('lAll').onclick = () => announceAll();
  let rooms = [];
  const draw = () => {
    const l = rooms.filter(reallyLive).sort((a, b) => (b.listeners || 0) - (a.listeners || 0));
    $('lR').innerHTML = l.map(r => `<div class="room"><div class="row"><div class="grow"><h4>${esc(r.title || '(tanpa judul)')} ${r.featured ? '<span class="tag t-owner">SOROTAN</span>' : ''}${r.frozen ? '<span class="tag t-vip">BEKU</span>' : ''}${r.priv ? '<span class="tag t-mgr">PRIVAT</span>' : ''}</h4>
      <div class="sub"><a href="#" data-open-user="${esc(r.hostUid)}">${esc(r.hostName || '')}</a> · ${esc(r.category || '')} · mulai ${fmtDT(ms(r.startedAt))}</div></div></div>
      <div class="stats3"><span>🎧 ${num(r.listeners)}</span><span>❤️ ${num(r.likes)}</span><span class="gold">🪙 ${num(r.giftCoins)}</span><span>⏱ ${roomDur(r)}</span>${r.cohostName ? `<span>🎙 ${esc(r.cohostName)}</span>` : ''}</div>
      <div class="row"><button class="btn sm" data-chat="${esc(r.id)}">Lihat chat</button><button class="btn sm" data-feat="${esc(r.id)}">${r.featured ? 'Lepas sorotan' : 'Sorot'}</button>
      <button class="btn sm dng" data-end="${esc(r.id)}">Hentikan</button><button class="btn sm dng" data-del="${esc(r.id)}">Hapus</button></div></div>`).join('') || '<div class="empty card">Tidak ada siaran live saat ini</div>';
  };
  watchView(query(collection(db, 'rooms'), where('live', '==', true)), s => { setLive(true); rooms = s.docs.map(d => ({ id: d.id, ...d.data() })); draw(); });
  const iv = setInterval(draw, 30e3); unsubView.push(() => clearInterval(iv));
  $('lR').onclick = e => roomAction(e, rooms);
};
function roomAction(e, rooms) {
  const b = e.target.closest('[data-chat],[data-feat],[data-end],[data-del]'); if (!b) return;
  const id = b.dataset.chat || b.dataset.feat || b.dataset.end || b.dataset.del, r = rooms.find(x => x.id === id) || { id };
  if (b.dataset.chat) return roomChat(r);
  if (b.dataset.feat) return updateDoc(doc(db, 'rooms', id), { featured: !r.featured }).then(() => { log(r.featured ? 'Lepas sorotan' : 'Sorot siaran', id, r.title); toast('Sorotan diperbarui'); }, er => toast(errText(er), true));
  if (b.dataset.end) return confirmDlg('Hentikan siaran?', `“${esc(r.title || '')}” oleh ${esc(r.hostName || '')} langsung berakhir untuk semua pendengar.`, async () => { await endRoom(id); log('Hentikan siaran', id, r.title); toast('Siaran dihentikan'); }, 'Hentikan');
  if (b.dataset.del) return confirmDlg('Hapus room permanen?', 'Room dihapus dari database (takedown). Riwayat koin hadiahnya ikut hilang dari laporan siaran.', async () => { if (r.live) await endRoom(id).catch(() => {}); await deleteDoc(doc(db, 'rooms', id)); log('Hapus room', id, r.title); toast('Room dihapus'); }, 'Hapus');
}
function roomChat(r) {
  dialog(`<div class="row"><h3 class="grow">Chat · ${esc(r.title || '')}</h3><span class="live small" style="color:var(--green)">● realtime</span></div><div class="chat" id="chB">${busyHTML}</div>
    <div class="row" style="margin-top:10px"><input id="chT" class="grow" maxlength="200" placeholder="Pengumuman emas dari Owner ke room ini…"><button class="btn pri" id="chS">Umumkan</button></div>`, null, { cancel: 'Tutup', wide: true });
  const un = onSnapshot(query(collection(db, 'rooms', r.id, 'messages'), orderBy('at', 'desc'), limit(80)), s => {
    const el = $('chB'); if (!el) return un();
    const atBottom = el.scrollTop + el.clientHeight >= el.scrollHeight - 30;
    el.innerHTML = s.docs.slice().reverse().map(d => { const m = d.data(), t = m.type || 'chat';
      const cls = t === 'announce' ? 'ann' : (['join', 'mod', 'sys', 'like', 'follow'].includes(t) ? 'sys' : '');
      const body = t === 'gift' ? `🎁 mengirim ${esc(giftName(m.giftId))} ×${m.qty || 1}` : t === 'join' ? 'masuk room' : esc(m.text || '');
      return `<div class="msg ${cls}"><div class="t"><b>${esc(m.name || '')}</b>${m.role === 'owner' ? '<span class="tag t-owner">OWNER</span>' : m.role === 'admin' ? '<span class="tag t-admin">ADMIN</span>' : ''} ${body}
        <span class="muted small">${fmtDT(ms(m.at)).slice(11)}</span> <a href="#" class="small red" data-dm="${esc(d.id)}">hapus</a></div></div>`; }).join('') || '<div class="muted">Belum ada pesan</div>';
    if (atBottom) el.scrollTop = el.scrollHeight;
  }, er => { if ($('chB')) $('chB').innerHTML = `<div class="err-box">${errText(er)}</div>`; });
  const obs = new MutationObserver(() => { if (!$('dlg').classList.contains('open')) { un(); obs.disconnect(); } }); obs.observe($('dlg'), { attributes: true });
  $('chB').onclick = async e => { const a = e.target.closest('[data-dm]'); if (!a) return; e.preventDefault(); try { await deleteDoc(doc(db, 'rooms', r.id, 'messages', a.dataset.dm)); log('Hapus komentar', r.id); } catch (er) { toast(errText(er), true); } };
  $('chS').onclick = async () => { const t = $('chT').value.trim(); if (!t) return; try { await announceRoom(r.id, t); $('chT').value = ''; log('Pengumuman room', r.id, t); } catch (er) { toast(errText(er), true); } };
}
const announceRoom = (roomId, text) => addDoc(collection(db, 'rooms', roomId, 'messages'), { uid: me.uid, name: meUser.name || '', text: text.slice(0, 200), type: 'announce', role: 'owner', vip: vipOn(meUser), frame: '', at: serverTimestamp() });
function announceAll() {
  dialog(`<h3>Umumkan ke semua siaran live</h3><p class="muted small">Tampil sebagai pengumuman emas di chat setiap room yang sedang live.</p><textarea id="aaT" maxlength="200"></textarea>`, async () => {
    const t = $('aaT').value.trim(); if (!t) return 'Tulis pengumumannya';
    const s = await getDocs(query(collection(db, 'rooms'), where('live', '==', true)));
    const live = s.docs.filter(d => reallyLive(d.data())); for (const d of live) await announceRoom(d.id, t).catch(() => {});
    log('Pengumuman semua room', '', t); toast(`Terkirim ke ${live.length} room`);
  }, { ok: 'Kirim' });
}
RENDER.rooms = () => {
  $('view').innerHTML = `<div class="card row no-print"><label class="row"><span class="muted small">Dari</span><input type="date" id="rF" style="width:auto"></label><label class="row"><span class="muted small">sampai</span><input type="date" id="rT" style="width:auto"></label><button class="btn" id="rGo">Tampilkan</button><span class="grow"></span><button class="btn" id="rX">⬇ Excel</button></div>
    <div class="card" style="padding:0"><div class="scroll"><table class="tbl"><thead><tr><th>Mulai</th><th>Siaran</th><th>Host</th><th class="num">Durasi</th><th class="num">Suka</th><th class="num">Koin hadiah</th><th>Status</th><th></th></tr></thead><tbody id="rB"></tbody></table></div></div>`;
  const today = dayKey(Date.now()); $('rF').value = dayKey(Date.now() - 6 * 86400e3); $('rT').value = today;
  let rows = [];
  const load = () => {
    clearView();
    const a = Date.parse($('rF').value + 'T00:00:00+07:00'), b = Date.parse($('rT').value + 'T00:00:00+07:00') + 86400e3;
    watchView(query(collection(db, 'rooms'), where('startedAt', '>=', Timestamp.fromMillis(a)), where('startedAt', '<', Timestamp.fromMillis(b)), orderBy('startedAt', 'desc'), limit(500)), s => {
      setLive(true); rows = s.docs.map(d => ({ id: d.id, ...d.data() }));
      $('rB').innerHTML = rows.map(r => `<tr><td class="nowrap muted">${fmtDT(ms(r.startedAt))}</td><td>${esc(r.title || '')}<div class="sub">${esc(r.category || '')}</div></td><td><a href="#" data-open-user="${esc(r.hostUid)}">${esc(r.hostName || '')}</a></td><td class="num">${roomDur(r)}</td><td class="num">${num(r.likes)}</td><td class="num gold">${num(r.giftCoins)}</td><td>${reallyLive(r) ? '<span class="tag t-paid">LIVE</span>' : '<span class="muted small">selesai</span>'}</td><td class="right nowrap"><button class="btn sm" data-chat="${esc(r.id)}">Chat</button> <button class="btn sm dng" data-del="${esc(r.id)}">Hapus</button></td></tr>`).join('') || '<tr><td colspan="8" class="empty">Tidak ada siaran di rentang ini</td></tr>';
    });
  };
  $('rGo').onclick = load; $('rB').onclick = e => roomAction(e, rows);
  $('rX').onclick = () => exportXlsx(`IndVoice-siaran-${$('rF').value}_${$('rT').value}.xlsx`, [['Siaran', rows.map(r => ({ Mulai: fmtDT(ms(r.startedAt)), Judul: r.title || '', Kategori: r.category || '', Host: r.hostName || '', 'UID host': r.hostUid, 'Durasi (menit)': (() => { const a = ms(r.startedAt), b = ms(r.endedAt) || ms(r.heartbeat); return a && b > a ? Math.round((b - a) / 60e3) : ''; })(), Suka: r.likes || 0, 'Koin hadiah': r.giftCoins || 0, Status: reallyLive(r) ? 'Live' : 'Selesai' }))]]);
  load();
};

// ================= Laporan user, Status, Hadiah VIP =================
RENDER.reports = () => {
  let st = 'open';
  $('view').innerHTML = `<div class="card"><div class="chips" id="rpF"><button class="chip on" data-s="open">Belum ditangani</button><button class="chip" data-s="done">Selesai</button><button class="chip" data-s="rejected">Ditolak</button><button class="chip" data-s="all">Semua</button></div></div><div id="rpL">${busyHTML}</div>`;
  let rows = [];
  const draw = () => {
    const l = rows.filter(r => st === 'all' || (st === 'open' ? !r.state : r.state === st));
    $('rpL').innerHTML = l.map(r => `<div class="card"><div class="row"><b class="grow">${r.kind === 'status' ? 'Status dilaporkan' : 'Akun dilaporkan'} ${r.state ? statusTag(r.state === 'done' ? 'paid' : 'rejected').replace('DIBAYAR', 'SELESAI') : '<span class="tag t-pend">BARU</span>'}</b><span class="muted small">${fmtDT(ms(r.at))}</span></div>
      <p style="margin:6px 0">${esc(r.reason || '(tanpa alasan)')}</p>
      <div class="sub">Pelapor: <a href="#" data-open-user="${esc(r.by)}">${esc(userCache.get(r.by)?.name || r.by)}</a> · Terlapor: <a href="#" data-open-user="${esc(r.targetUid)}">${esc(userCache.get(r.targetUid)?.name || r.targetUid)}</a></div>
      ${r.statusText ? `<div class="note" style="margin-top:8px">${esc(r.statusText)}</div>` : ''}
      <div class="row" style="margin-top:10px">${!r.state ? `<button class="btn sm ok" data-rs="done" data-id="${r.id}">Tandai selesai</button><button class="btn sm" data-rs="rejected" data-id="${r.id}">Tolak laporan</button>` : `<button class="btn sm" data-rs="" data-id="${r.id}">Buka lagi</button>`}
      ${r.kind === 'status' ? `<button class="btn sm dng" data-delst="${esc(r.targetId)}" data-id="${r.id}">Hapus status</button>` : ''}<button class="btn sm dng" data-ban="${esc(r.targetUid)}">Blokir terlapor…</button></div></div>`).join('') || '<div class="empty card">Tidak ada laporan</div>';
  };
  watchView(query(collection(db, 'reports'), orderBy('at', 'desc'), limit(200)), async s => {
    setLive(true); rows = s.docs.map(d => ({ id: d.id, ...d.data() })); draw();
    const need = [...new Set(rows.flatMap(r => [r.by, r.targetUid]))].filter(x => x && !userCache.has(x));
    await Promise.all(need.slice(0, 60).map(userOf)); draw();
  });
  $('rpF').onclick = e => { const c = e.target.closest('[data-s]'); if (!c) return; st = c.dataset.s; $('rpF').querySelectorAll('.chip').forEach(x => x.classList.toggle('on', x === c)); draw(); };
  $('rpL').onclick = async e => {
    const b = e.target.closest('[data-rs],[data-delst],[data-ban]'); if (!b) return;
    try {
      if (b.dataset.ban !== undefined) { const u = await userOf(b.dataset.ban); if (!u) return toast('Akun tidak ditemukan', true); if (isOwnerRole(roleOf(u))) return toast('Akun Owner tidak bisa diblokir', true);
        return dialog(`<h3>Blokir ${esc(u.name)}</h3><div class="grid2"><label class="f"><span>Lama</span><select id="bD3">${[[1, '1 hari'], [3, '3 hari'], [7, '7 hari'], [30, '30 hari'], [0, 'Permanen']].map(([d, l]) => `<option value="${d}">${l}</option>`).join('')}</select></label><label class="f"><span>Alasan</span><input id="bR3" value="Dilaporkan pengguna"></label></div>`, () => banUser(u, +$('bD3').value, $('bR3').value.trim()), { ok: 'Blokir', danger: true }); }
      if (b.dataset.delst) { await deleteDoc(doc(db, 'statuses', b.dataset.delst)); await updateDoc(doc(db, 'reports', b.dataset.id), { state: 'done', handledBy: me.uid, handledAt: serverTimestamp() }); log('Hapus status (laporan)', b.dataset.delst); return toast('Status dihapus'); }
      await updateDoc(doc(db, 'reports', b.dataset.id), { state: b.dataset.rs, handledBy: me.uid, handledAt: serverTimestamp() }); log('Tangani laporan', b.dataset.id, b.dataset.rs || 'dibuka lagi');
    } catch (er) { toast(errText(er), true); }
  };
};
RENDER.status = () => {
  $('view').innerHTML = `<div class="card muted small">100 status terbaru (realtime). Hapus status yang melanggar aturan.</div><div class="card" style="padding:0"><table class="tbl"><thead><tr><th>Waktu</th><th>Pembuat</th><th>Isi</th><th class="num">Reaksi</th><th class="num">Komentar</th><th></th></tr></thead><tbody id="stB"></tbody></table></div>`;
  watchView(query(collection(db, 'statuses'), orderBy('at', 'desc'), limit(100)), async s => {
    setLive(true); const l = s.docs.map(d => ({ id: d.id, ...d.data() }));
    await Promise.all([...new Set(l.map(x => x.uid))].filter(x => !userCache.has(x)).slice(0, 60).map(userOf));
    $('stB').innerHTML = l.map(x => `<tr><td class="nowrap muted">${fmtDT(ms(x.at))}</td><td><a href="#" data-open-user="${esc(x.uid)}">${esc(userCache.get(x.uid)?.name || x.name || x.uid)}</a></td><td style="max-width:420px">${esc(x.text || '')}</td><td class="num">${num(Object.keys(x.react || {}).length)}</td><td class="num">${num(x.comments)}</td><td class="right"><button class="btn sm dng" data-ds="${esc(x.id)}">Hapus</button></td></tr>`).join('') || '<tr><td colspan="6" class="empty">Belum ada status</td></tr>';
  });
  $('stB').onclick = e => { const b = e.target.closest('[data-ds]'); if (b) confirmDlg('Hapus status ini?', 'Status hilang dari tab Status semua pengguna.', async () => { await deleteDoc(doc(db, 'statuses', b.dataset.ds)); log('Hapus status', b.dataset.ds); toast('Status dihapus'); }, 'Hapus'); };
};
RENDER.vipgifts = () => {
  $('view').innerHTML = `<div class="card muted small">Hadiah buatan user VIP (foto, nama, harga sendiri).</div><div class="rooms" id="vgL">${busyHTML}</div>`;
  watchView(collection(db, 'vipGifts'), async s => {
    setLive(true); const l = s.docs.map(d => ({ id: d.id, ...d.data() }));
    await Promise.all([...new Set(l.map(x => x.uid))].filter(x => !userCache.has(x)).slice(0, 60).map(userOf));
    $('vgL').innerHTML = l.map(g => { const src = photoSrc(g.img); return `<div class="room"><div class="row">${src ? `<img src="${esc(src)}" alt="" style="width:56px;height:56px;border-radius:12px;object-fit:cover">` : ''}<div class="grow"><h4>${esc(g.name || '')}</h4><div class="sub">${num(g.price)} koin · oleh <a href="#" data-open-user="${esc(g.uid)}">${esc(userCache.get(g.uid)?.name || g.uid)}</a></div></div><button class="btn sm dng" data-dg="${esc(g.id)}">Hapus</button></div></div>`; }).join('') || '<div class="empty card">Belum ada hadiah buatan user</div>';
  });
  $('vgL').onclick = e => { const b = e.target.closest('[data-dg]'); if (b) confirmDlg('Hapus hadiah ini?', 'Hadiah hilang dari daftar hadiah pembuatnya.', async () => { await deleteDoc(doc(db, 'vipGifts', b.dataset.dg)); log('Hapus hadiah VIP', b.dataset.dg); toast('Hadiah dihapus'); }, 'Hapus'); };
};
RENDER.gifts = () => {
  $('view').innerHTML = `<div class="card muted small">Arus hadiah di seluruh aplikasi secara realtime (150 hadiah terbaru, semua room).</div><div class="card" style="padding:0"><div class="scroll"><table class="tbl"><thead><tr><th>Waktu</th><th>Pengirim</th><th>Penerima</th><th>Hadiah</th><th class="num">Koin</th></tr></thead><tbody id="gfB"></tbody></table></div></div>`;
  watchView(query(collectionGroup(db, 'giftsIn'), orderBy('at', 'desc'), limit(150)), async s => {
    setLive(true); const l = s.docs.map(d => ({ to: d.ref.parent.parent.id, ...d.data() }));
    await Promise.all([...new Set(l.map(x => x.to))].filter(x => !userCache.has(x)).slice(0, 80).map(userOf));
    $('gfB').innerHTML = l.map(g => `<tr><td class="nowrap muted">${fmtDT(ms(g.at))}</td><td><a href="#" data-open-user="${esc(g.fromUid)}">${esc(g.fromName || g.fromUid)}</a></td><td><a href="#" data-open-user="${esc(g.to)}">${esc(userCache.get(g.to)?.name || g.to)}</a></td><td>${esc(giftName(g.giftId))} ×${g.qty || 1}</td><td class="num gold">${num(g.total)}</td></tr>`).join('') || '<tr><td colspan="5" class="empty">Belum ada hadiah</td></tr>';
  }, e => { $('gfB').innerHTML = `<tr><td colspan="5"><div class="err-box">${errText(e)}</div></td></tr>`; });
};

// ================= Top up =================
RENDER.topup = () => {
  $('view').innerHTML = `<div class="card row no-print"><button class="btn pri" id="tuAdd">+ Tambah koin ke akun…</button><span class="muted small grow">Pesanan top up masuk realtime. "Sudah dibayar" menambah koin pembeli dan mencatat pemasukan.</span></div>
    <div class="card"><h3>Menunggu pembayaran <span class="muted" id="tuN"></span></h3><div class="scroll"><table class="tbl"><thead><tr><th>Dipesan</th><th>Pembeli</th><th>Kode</th><th class="num">Koin</th><th class="num">Harga</th><th></th></tr></thead><tbody id="tuP"></tbody></table></div></div>
    <div class="card"><div class="row"><h3 class="grow">Riwayat koin masuk (100 terbaru)</h3><button class="btn sm" id="tuX">⬇ Excel</button></div><div class="scroll"><table class="tbl"><thead><tr><th>Waktu</th><th>Akun</th><th>Kode / catatan</th><th class="num">Koin</th><th class="num">Rp</th></tr></thead><tbody id="tuH"></tbody></table></div></div>`;
  let pend = [], hist = [];
  $('tuAdd').onclick = () => pickUser('Tambah koin ke akun', u => { drawerTab = 'money'; openUser(u.id); });
  watchView(query(collection(db, 'topupOrders'), where('status', '==', 'pending')), s => {
    setLive(true); pend = s.docs.map(d => ({ id: d.id, ...d.data() })).sort((a, b) => ms(b.at) - ms(a.at));
    $('tuN').textContent = `(${pend.length})`;
    $('tuP').innerHTML = pend.map(o => `<tr><td class="nowrap muted">${fmtDT(ms(o.at))}<div class="sub">${ago(ms(o.at))}</div></td><td><a href="#" data-open-user="${esc(o.uid)}">${esc(o.name || o.uid)}</a><div class="sub">@${esc(o.username || '-')}${o.idNo ? ' · ID ' + esc(o.idNo) : ''}</div></td><td class="mono">${esc(o.code || '')}</td><td class="num">${num(o.coins)}</td><td class="num gold">${rp(o.price)}</td>
      <td class="right nowrap"><button class="btn sm ok" data-ok="${o.id}">Sudah dibayar</button> <button class="btn sm dng" data-no="${o.id}">Batalkan</button></td></tr>`).join('') || '<tr><td colspan="6" class="empty">Tidak ada pesanan menunggu</td></tr>';
  });
  watchView(query(collection(db, 'topups'), orderBy('at', 'desc'), limit(100)), s => {
    hist = s.docs.map(d => ({ id: d.id, ...d.data() }));
    $('tuH').innerHTML = hist.map(t => `<tr><td class="nowrap muted">${fmtDT(ms(t.at))}</td><td><a href="#" data-open-user="${esc(t.uid)}">${esc(t.name || t.uid)}</a></td><td>${esc(t.code || '')}</td><td class="num">${num(t.coins)}</td><td class="num">${t.price ? num(t.price) : '<span class="muted">manual</span>'}</td></tr>`).join('') || '<tr><td colspan="5" class="empty">Belum ada</td></tr>';
  });
  $('tuP').onclick = e => {
    const ok = e.target.closest('[data-ok]'), no = e.target.closest('[data-no]'); const o = pend.find(x => x.id === (ok || no)?.dataset[ok ? 'ok' : 'no']); if (!o) return;
    if (ok) confirmDlg(`Konfirmasi pembayaran ${esc(o.code)}?`, `${num(o.coins)} koin masuk ke akun ${esc(o.name)}. Pastikan transfer ${rp(o.price)} sudah diterima.`, async () => {
      await runTransaction(db, async tx => {
        const ref = doc(db, 'topupOrders', o.id), cur = await tx.get(ref);
        if ((cur.data()?.status || '') !== 'pending') throw new Error('Pesanan ini sudah diproses.');
        tx.update(doc(db, 'users', o.uid), { coins: increment(o.coins) });
        tx.update(ref, { status: 'paid', doneAt: serverTimestamp(), by: me.uid });
        tx.set(doc(db, 'topups', o.id), { uid: o.uid, name: o.name || '', coins: o.coins, price: o.price, code: o.code || '', by: me.uid, at: serverTimestamp() });
      });
      notify(o.uid, 'topup', `Top up ${num(o.coins)} koin berhasil. Kode ${o.code}.`); log('Top up dibayar', o.uid, `${o.code} ${o.coins} koin ${rp(o.price)}`); toast('Koin ditambahkan');
    }, 'Sudah dibayar');
    else dialog(`<h3>Batalkan pesanan ${esc(o.code)}?</h3><label class="f"><span>Alasan (opsional)</span><input id="tuR"></label>`, async () => {
      await updateDoc(doc(db, 'topupOrders', o.id), { status: 'rejected', note: $('tuR').value.trim(), doneAt: serverTimestamp() });
      notify(o.uid, 'topup', `Pesanan top up ${o.code} dibatalkan.`); log('Top up dibatalkan', o.uid, o.code); toast('Pesanan dibatalkan');
    }, { ok: 'Batalkan pesanan', danger: true });
  };
  $('tuX').onclick = () => exportXlsx(`IndVoice-topup-terbaru-${dayKey(Date.now())}.xlsx`, [['Top up', hist.map(t => ({ Waktu: fmtDT(ms(t.at)), Nama: t.name || '', UID: t.uid, Kode: t.code || '', Koin: t.coins || 0, 'Dibayar (Rp)': t.price || 0 }))]]);
};

// ================= Penarikan =================
RENDER.wd = () => {
  $('view').innerHTML = `<div class="note no-print" style="margin-bottom:14px">Pengguna melihat 1 poin = ${rp(RP_PER_POIN_USER)} (bagian mereka). Nilai nominal poin ${rp(RP_PER_POIN_NOMINAL)}; selisihnya bagian aplikasi. Rincian ini hanya terlihat di panel Owner.</div>
    <div class="card"><h3>Menunggu diproses <span class="muted" id="wdN"></span></h3><div class="scroll"><table class="tbl"><thead><tr><th>Diminta</th><th>Akun</th><th>GoPay</th><th class="num">Poin</th><th class="num">Dibayar ke user</th><th class="num">Saldo poin</th><th></th></tr></thead><tbody id="wdP"></tbody></table></div></div>
    <div class="card"><div class="row"><h3 class="grow">Riwayat (100 terbaru)</h3><button class="btn sm" id="wdX">⬇ Excel</button></div><div class="scroll"><table class="tbl"><thead><tr><th>Diminta</th><th>Akun</th><th>GoPay</th><th>Status</th><th class="num">Poin</th><th class="num">Rp ke user</th><th class="num">Bagian aplikasi</th><th>Diproses</th></tr></thead><tbody id="wdH"></tbody></table></div></div>`;
  let pend = [], hist = [];
  watchView(query(collection(db, 'withdrawals'), where('status', '==', 'pending')), async s => {
    setLive(true); pend = s.docs.map(d => ({ id: d.id, ...d.data() })).sort((a, b) => ms(a.at) - ms(b.at));
    $('wdN').textContent = `(${pend.length})`;
    await Promise.all(pend.map(w => userOf(w.uid)));
    $('wdP').innerHTML = pend.map(w => { const u = userCache.get(w.uid), bal = u ? poinLeft(u) : null;
      return `<tr><td class="nowrap muted">${fmtDT(ms(w.at))}</td><td><a href="#" data-open-user="${esc(w.uid)}">${esc(w.name || w.uid)}</a><div class="sub">@${esc(w.username || '-')}</div></td><td><span class="mono">${esc(w.account || '')}</span><div class="sub">a.n. ${esc(w.holder || '-')}</div></td>
      <td class="num">${num(w.poin)}</td><td class="num gold">${rp(w.rp ?? w.poin * RP_PER_POIN_USER)}</td><td class="num ${bal != null && bal < w.poin ? 'red' : ''}">${bal == null ? '-' : num(bal)}</td>
      <td class="right nowrap"><button class="btn sm ok" data-ok="${w.id}">Sudah ditransfer</button> <button class="btn sm dng" data-no="${w.id}">Tolak</button></td></tr>`; }).join('') || '<tr><td colspan="7" class="empty">Tidak ada permintaan menunggu</td></tr>';
  });
  watchView(query(collection(db, 'withdrawals'), orderBy('at', 'desc'), limit(100)), s => {
    hist = s.docs.map(d => ({ id: d.id, ...d.data() }));
    $('wdH').innerHTML = hist.map(w => { const r = w.rp ?? w.poin * RP_PER_POIN_USER; return `<tr><td class="nowrap muted">${fmtDT(ms(w.at))}</td><td><a href="#" data-open-user="${esc(w.uid)}">${esc(w.name || w.uid)}</a></td><td class="mono">${esc(w.account || '')}</td><td>${statusTag(w.status)}${w.note ? `<div class="sub">${esc(w.note)}</div>` : ''}</td><td class="num">${num(w.poin)}</td><td class="num">${num(r)}</td><td class="num muted">${w.status === 'paid' ? num(w.poin * RP_PER_POIN_NOMINAL - r) : '-'}</td><td class="nowrap muted">${fmtDT(ms(w.doneAt))}</td></tr>`; }).join('') || '<tr><td colspan="8" class="empty">Belum ada</td></tr>';
  });
  $('wdP').onclick = e => {
    const ok = e.target.closest('[data-ok]'), no = e.target.closest('[data-no]'); const w = pend.find(x => x.id === (ok || no)?.dataset[ok ? 'ok' : 'no']); if (!w) return;
    const r = w.rp ?? w.poin * RP_PER_POIN_USER;
    if (ok) confirmDlg('Tandai sudah ditransfer?', `Pastikan ${rp(r)} sudah dikirim ke GoPay ${esc(w.account)} a.n. ${esc(w.holder || '-')}. Poin ${num(w.poin)} dicatat sebagai sudah dicairkan.`, async () => {
      await runTransaction(db, async tx => {
        const ref = doc(db, 'withdrawals', w.id), req = await tx.get(ref);
        if ((req.data()?.status || '') !== 'pending') throw new Error('Permintaan ini sudah diproses.');
        const u = await tx.get(doc(db, 'users', w.uid)), m = u.data() || {};
        const earned = Number(m.poinEarned ?? m.giftCoins ?? 0), done = Number(m.withdrawnPoin || 0);
        if (w.poin > earned - done) throw new Error('Poin pengguna tidak cukup untuk penarikan ini. Tolak permintaannya.');
        tx.update(ref, { status: 'paid', doneAt: serverTimestamp() });
        tx.update(doc(db, 'users', w.uid), { withdrawnPoin: increment(w.poin) });
      });
      notify(w.uid, 'withdraw', `Penarikan ${rp(r)} sudah dikirim ke ${w.method || 'GoPay'} ${w.account}.`); log('Penarikan dibayar', w.uid, `${w.poin} poin ${rp(r)}`); toast('Penarikan ditandai dibayar');
    }, 'Sudah ditransfer');
    else dialog(`<h3>Tolak penarikan ${num(w.poin)} poin?</h3><p class="muted small">Poin tetap di saldo pengguna.</p><label class="f"><span>Alasan</span><input id="wdR"></label>`, async () => {
      await updateDoc(doc(db, 'withdrawals', w.id), { status: 'rejected', note: $('wdR').value.trim(), doneAt: serverTimestamp() });
      notify(w.uid, 'withdraw', `Penarikan ${num(w.poin)} poin ditolak. Poin dikembalikan ke saldomu.`); log('Penarikan ditolak', w.uid, `${w.poin} poin`); toast('Penarikan ditolak');
    }, { ok: 'Tolak', danger: true });
  };
  $('wdX').onclick = () => exportXlsx(`IndVoice-penarikan-terbaru-${dayKey(Date.now())}.xlsx`, [['Penarikan', hist.map(w => { const r = w.rp ?? w.poin * RP_PER_POIN_USER; return { Diminta: fmtDT(ms(w.at)), Nama: w.name || '', UID: w.uid, GoPay: w.account || '', 'Atas nama': w.holder || '', Status: w.status, Poin: w.poin || 0, 'Rp ke user': r, 'Nilai nominal (Rp)': (w.poin || 0) * RP_PER_POIN_NOMINAL, 'Bagian aplikasi (Rp)': (w.poin || 0) * RP_PER_POIN_NOMINAL - r, Diproses: fmtDT(ms(w.doneAt)), Catatan: w.note || '' }; })]]);
};

// ================= Pengumuman =================
RENDER.broadcast = () => {
  $('view').innerHTML = `<div class="grid2" style="grid-template-columns:repeat(auto-fit,minmax(320px,1fr))">
    <div class="card"><h3>Notifikasi ke semua pengguna</h3><p class="muted small">Masuk ke menu Notifikasi setiap akun (maks. 5.000 akun terbaru).</p><textarea id="bcN" maxlength="300"></textarea><button class="btn pri" id="bcNS" style="margin-top:8px">Kirim ke semua</button><p class="muted small" id="bcNP"></p></div>
    <div class="card"><h3>Pengumuman emas di semua siaran live</h3><p class="muted small">Muncul di komentar setiap room yang sedang live.</p><textarea id="bcR" maxlength="200"></textarea><button class="btn pri" id="bcRS" style="margin-top:8px">Umumkan</button></div>
    <div class="card"><h3>Notifikasi ke kelompok</h3><p class="muted small">Kirim ke VIP aktif atau ke semua Admin saja.</p><select id="bcG"><option value="vip">VIP aktif</option><option value="admin">Admin</option></select><textarea id="bcGT" maxlength="300" style="margin-top:8px"></textarea><button class="btn" id="bcGS" style="margin-top:8px">Kirim</button></div>
  </div>`;
  const sendTo = async (docs, text, prog) => {
    let n = 0, bt = writeBatch(db), k = 0;
    for (const d of docs) {
      if (d.id === me.uid) continue;
      bt.set(doc(collection(db, 'users', d.id, 'notifs')), { type: 'announce', fromUid: me.uid, fromName: 'IndVoice Live Official', fromPhoto: '', text, roomId: '', read: false, at: serverTimestamp() });
      n++; if (++k === 450) { await bt.commit(); bt = writeBatch(db); k = 0; if (prog) prog(n); }
    }
    if (k) await bt.commit(); return n;
  };
  $('bcNS').onclick = () => { const t = $('bcN').value.trim(); if (!t) return toast('Tulis pesannya', true);
    confirmDlg('Kirim ke semua pengguna?', `“${esc(t)}”`, async () => { const s = await getDocs(query(collection(db, 'users'), limit(5000))); const n = await sendTo(s.docs, t, x => $('bcNP').textContent = `Terkirim ${num(x)}…`); $('bcNP').textContent = `Terkirim ke ${num(n)} akun.`; $('bcN').value = ''; log('Notifikasi semua', '', t); toast(`Terkirim ke ${num(n)} akun`); }, 'Kirim'); };
  $('bcRS').onclick = async () => { const t = $('bcR').value.trim(); if (!t) return toast('Tulis pengumumannya', true);
    const s = await getDocs(query(collection(db, 'rooms'), where('live', '==', true))); const live = s.docs.filter(d => reallyLive(d.data()));
    for (const d of live) await announceRoom(d.id, t).catch(() => {}); $('bcR').value = ''; log('Pengumuman semua room', '', t); toast(`Terkirim ke ${live.length} room`); };
  $('bcGS').onclick = async () => { const t = $('bcGT').value.trim(); if (!t) return toast('Tulis pesannya', true);
    try { const q = $('bcG').value === 'vip' ? query(collection(db, 'users'), where('vipUntil', '>', Timestamp.now())) : query(collection(db, 'users'), where('role', '==', 'admin'));
      const s = await getDocs(q); const n = await sendTo(s.docs, t); $('bcGT').value = ''; log('Notifikasi kelompok', $('bcG').value, t); toast(`Terkirim ke ${num(n)} akun`); } catch (e) { toast(errText(e), true); } };
};

// ================= Pengaturan aplikasi (app/config) =================
const DEFAULT_PACKS = [[15,0,2500],[30,0,5000],[60,0,10000],[100,0,15000],[200,5,30000],[300,20,45000],[500,40,75000],[600,50,89000],[1000,100,149000],[1500,150,219000],[2000,220,289000],[3000,400,429000],[5000,750,699000],[10000,1700,1399000],[20000,4000,2749000]].map(([c, b, p]) => ({ c, b, p }));
RENDER.config = () => {
  let cfg = null, dirty = false;
  const argbHex = v => '#' + ((Number(v) || 0xFFFF6B3D) & 0xFFFFFF).toString(16).padStart(6, '0');
  const hexArgb = h => (0xFF000000 + parseInt(h.slice(1), 16));
  const form = c => {
    const packs = (c.packs && c.packs.length ? c.packs : DEFAULT_PACKS);
    const ann = c.ann || [];
    return `<div id="cfgW"><div class="note" style="margin-bottom:14px">Perubahan langsung berlaku di semua aplikasi yang sedang dibuka begitu disimpan. <span id="cfDirty" class="red hide"><b>· Ada perubahan yang belum disimpan</b></span></div>
    <div class="grid2" style="grid-template-columns:repeat(auto-fit,minmax(340px,1fr))">
    <div class="card"><h3>Pemeliharaan & pembaruan</h3>
      <label class="row"><input type="checkbox" id="cMt" ${c.maintenance ? 'checked' : ''}> <span>Mode pemeliharaan (aplikasi ditutup untuk user biasa)</span></label>
      <label class="f" style="margin-top:8px"><span>Pesan pemeliharaan</span><input id="cMtM" value="${esc(c.maintenanceMsg || '')}"></label>
      <div class="grid2"><label class="f"><span>Build minimum (paksa update)</span><input id="cMb" type="number" min="0" value="${c.minBuild || 0}"></label><label class="f"><span>Versi terbaru</span><input id="cUv" value="${esc(c.updateVersion || '')}" placeholder="mis. 1.1.2"></label></div>
      <label class="f"><span>Pesan pembaruan</span><input id="cUm" value="${esc(c.updateMsg || '')}"></label><label class="f"><span>Tautan unduh</span><input id="cUu" value="${esc(c.updateUrl || '')}"></label></div>
    <div class="card"><h3>Siaran</h3>
      <label class="row"><input type="checkbox" id="cLh" ${c.liveHoursOn !== false ? 'checked' : ''}> <span>Batasi jam live (WIB)</span></label>
      <div class="grid2" style="margin-top:8px"><label class="f"><span>Jam mulai</span><input id="cLs" type="number" min="0" max="23" value="${c.liveStartHour ?? 5}"></label><label class="f"><span>Jam selesai</span><input id="cLe" type="number" min="1" max="24" value="${c.liveEndHour ?? 24}"></label>
      <label class="f"><span>Maks. lama live user (menit, 0 = bebas)</span><input id="cMl" type="number" min="0" value="${c.maxLiveMin ?? 120}"></label><label class="f"><span>Maks. lama live VIP (menit)</span><input id="cMv" type="number" min="0" value="${c.maxLiveVipMin ?? 240}"></label>
      <label class="f"><span>Tutup otomatis bila sepi (menit)</span><input id="cIc" type="number" min="0" value="${c.idleCloseMin ?? 15}"></label><label class="f"><span>Keluar otomatis di latar (menit)</span><input id="cPm" type="number" min="0" value="${c.passiveMin ?? 10}"></label></div></div>
    <div class="card"><h3>Top up & akun baru</h3>
      <div class="grid2"><label class="f"><span>Nomor WhatsApp top up</span><input id="cWa" value="${esc(c.waNumber || '')}" placeholder="62…"></label><label class="f"><span>Bonus koin akun baru</span><input id="cWc" type="number" min="0" value="${c.welcomeCoins || 0}"></label></div>
      <label class="row"><input type="checkbox" id="cTt" ${c.testTopUp ? 'checked' : ''}> <span>Mode uji top up</span></label>
      <h3 style="margin-top:12px">Paket top up <span class="muted small">(maks. 20)</span></h3>
      <table class="tbl"><thead><tr><th>Koin</th><th>Bonus</th><th>Harga (Rp)</th><th class="num">Rp/koin</th><th></th></tr></thead><tbody id="cPk">${packs.map(p => packRow(p)).join('')}</tbody></table>
      <div class="row" style="margin-top:8px"><button class="btn sm" id="cPkA">+ Paket</button><button class="btn sm ghost" id="cPkD">Kembalikan bawaan</button></div></div>
    <div class="card"><h3>Kata terlarang</h3><p class="muted small">Satu kata per baris. Komentar & nama yang memuatnya disensor.</p><textarea id="cWd" style="min-height:160px">${esc((c.words || []).join('\n'))}</textarea></div>
    <div class="card" style="grid-column:1/-1"><h3>Banner pengumuman Beranda</h3><div id="cAn">${ann.map(a => annRow(a)).join('')}</div><button class="btn sm" id="cAnA">+ Banner</button></div>
    </div>
    <div class="row" style="position:sticky;bottom:0;background:var(--bg);padding:12px 0;border-top:1px solid var(--line2)"><span class="grow muted small">Terakhir dibaca realtime dari database</span><button class="btn pri" id="cSave">Simpan semua pengaturan</button></div></div>`;
  };
  const packRow = p => `<tr data-pk><td><input type="number" min="1" value="${p.c}" data-c></td><td><input type="number" min="0" value="${p.b || 0}" data-b></td><td><input type="number" min="0" value="${p.p}" data-p></td><td class="num muted">${p.c ? (p.p / (p.c + (p.b || 0))).toFixed(0) : '-'}</td><td><button class="btn sm dng" data-rm>✕</button></td></tr>`;
  const annRow = a => `<div class="row" data-an style="margin-bottom:8px"><input data-tag value="${esc(a.tag || '')}" placeholder="Label" style="max-width:120px"><input data-title value="${esc(a.title || '')}" placeholder="Judul" style="flex:1 1 200px"><input data-sub value="${esc(a.sub || '')}" placeholder="Keterangan" style="flex:2 1 260px"><input type="color" data-col value="${argbHex(a.color)}"><button class="btn sm dng" data-rm>✕</button></div>`;
  const draw = () => {
    $('view').innerHTML = form(cfg || {});
    const mark = () => { dirty = true; $('cfDirty').classList.remove('hide'); };
    $('cfgW').addEventListener('input', mark);
    $('cPkA').onclick = () => { if ($('cPk').children.length >= 20) return toast('Maksimal 20 paket', true); $('cPk').insertAdjacentHTML('beforeend', packRow({ c: 100, b: 0, p: 15000 })); mark(); };
    $('cPkD').onclick = () => { $('cPk').innerHTML = DEFAULT_PACKS.map(packRow).join(''); mark(); };
    $('cAnA').onclick = () => { $('cAn').insertAdjacentHTML('beforeend', annRow({ color: 0xFFFF6B3D })); mark(); };
    $('cfgW').onclick = e => { const x = e.target.closest('[data-rm]'); if (x) { x.closest('[data-pk],[data-an]').remove(); mark(); } };
    $('cSave').onclick = save;
  };
  const save = async () => {
    const iv = id => parseInt($(id).value, 10) || 0;
    const packs = [...$('cPk').querySelectorAll('[data-pk]')].map(r => ({ c: +r.querySelector('[data-c]').value, b: +r.querySelector('[data-b]').value || 0, p: +r.querySelector('[data-p]').value })).filter(p => p.c > 0 && p.p >= 0);
    const ann = [...$('cAn').querySelectorAll('[data-an]')].map(r => ({ tag: r.querySelector('[data-tag]').value.trim(), title: r.querySelector('[data-title]').value.trim(), sub: r.querySelector('[data-sub]').value.trim(), color: hexArgb(r.querySelector('[data-col]').value) })).filter(a => a.title);
    const s = iv('cLs'), e = iv('cLe');
    if ($('cLh').checked && !(s >= 0 && e <= 24 && e > s)) return toast('Jam live tidak valid. Jam selesai harus setelah jam mulai.', true);
    const data = {
      maintenance: $('cMt').checked, maintenanceMsg: $('cMtM').value.trim(), minBuild: iv('cMb'), updateVersion: $('cUv').value.trim(), updateMsg: $('cUm').value.trim(), updateUrl: $('cUu').value.trim(),
      liveHoursOn: $('cLh').checked, liveStartHour: s, liveEndHour: e, maxLiveMin: iv('cMl'), maxLiveVipMin: iv('cMv'), idleCloseMin: iv('cIc'), passiveMin: iv('cPm'),
      waNumber: $('cWa').value.replace(/\D/g, ''), welcomeCoins: iv('cWc'), testTopUp: $('cTt').checked, packs: packs.slice(0, 20),
      words: $('cWd').value.split('\n').map(w => w.trim()).filter(Boolean), ann,
    };
    try { dirty = false; $('cfDirty').classList.add('hide'); await setDoc(doc(db, 'app', 'config'), data, { merge: true }); log('Ubah pengaturan aplikasi', '', Object.keys(data).join(', ')); toast('Pengaturan disimpan'); } catch (er) { toast(errText(er), true); }
  };
  watchView(doc(db, 'app', 'config'), s => {
    setLive(true); cfg = s.data() || {};
    if (s.metadata.hasPendingWrites) return; // perubahan dari panel ini sendiri
    if (!dirty) draw(); else toast('Pengaturan diubah dari perangkat lain. Simpan untuk menimpa, atau muat ulang halaman.', true);
  });
};

// ================= Riwayat tindakan =================
RENDER.log = () => {
  $('view').innerHTML = `<div class="card row"><span class="muted small grow">Semua tindakan dari panel web ini tercatat dan tidak bisa diubah. 300 terbaru.</span><button class="btn sm" id="lgX">⬇ Excel</button></div><div class="card" style="padding:0"><div class="scroll"><table class="tbl"><thead><tr><th>Waktu</th><th>Tindakan</th><th>Target</th><th>Rincian</th></tr></thead><tbody id="lgB"></tbody></table></div></div>`;
  let l = [];
  watchView(query(collection(db, 'ownerLog'), orderBy('at', 'desc'), limit(300)), async s => {
    setLive(true); l = s.docs.map(d => d.data());
    await Promise.all([...new Set(l.map(x => x.target))].filter(x => x && x.length > 20 && !userCache.has(x)).slice(0, 60).map(userOf));
    $('lgB').innerHTML = l.map(x => `<tr><td class="nowrap muted">${fmtDT(ms(x.at))}</td><td>${esc(x.action)}</td><td>${userCache.get(x.target) ? `<a href="#" data-open-user="${esc(x.target)}">${esc(userCache.get(x.target).name)}</a>` : `<span class="mono">${esc(x.target || '')}</span>`}</td><td class="small">${esc(x.detail || '')}</td></tr>`).join('') || '<tr><td colspan="4" class="empty">Belum ada tindakan</td></tr>';
  });
  $('lgX').onclick = () => exportXlsx(`IndVoice-riwayat-tindakan-${dayKey(Date.now())}.xlsx`, [['Riwayat', l.map(x => ({ Waktu: fmtDT(ms(x.at)), Oleh: x.byName || '', Tindakan: x.action, Target: userCache.get(x.target)?.name || x.target || '', Rincian: x.detail || '' }))]]);
};

// ================= Laporan keuangan & aktivitas (harian / bulanan) =================
RENDER.finance = () => {
  const nowD = wibDate(Date.now());
  let mode = 'day', year = nowD.getUTCFullYear(), month = nowD.getUTCMonth(), data = null;
  const years = []; for (let y = nowD.getUTCFullYear(); y >= 2025; y--) years.push(y);
  $('view').innerHTML = `<div class="card no-print"><div class="row">
      <div class="seg" id="fM"><button data-m="day" class="on">Harian</button><button data-m="month">Bulanan</button></div>
      <select id="fMo" style="width:auto">${BULAN.map((b, i) => `<option value="${i}" ${i === month ? 'selected' : ''}>${b}</option>`).join('')}</select>
      <select id="fY" style="width:auto">${years.map(y => `<option ${y === year ? 'selected' : ''}>${y}</option>`).join('')}</select>
      <button class="btn pri" id="fGo">Tampilkan</button><span class="grow"></span>
      <button class="btn" id="fXl">⬇ Unduh Excel</button><button class="btn" id="fPr">🖨 Cetak</button></div>
      <p class="muted small" style="margin:8px 0 0">Semua waktu WIB. Laporan dihitung langsung dari database saat ditampilkan, dan diperbarui otomatis bila ada transaksi baru di periode ini.</p></div>
    <div id="fOut">${busyHTML}</div>`;
  $('fM').onclick = e => { const b = e.target.closest('[data-m]'); if (!b) return; mode = b.dataset.m; $('fM').querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b)); $('fMo').classList.toggle('hide', mode !== 'day'); load(); };
  $('fGo').onclick = () => { month = +$('fMo').value; year = +$('fY').value; load(); };
  $('fPr').onclick = () => window.print();
  $('fXl').onclick = () => data && exportFinance(data);
  const load = () => {
    clearView();
    const a = mode === 'day' ? monthStartWIB(year, month) : monthStartWIB(year, 0);
    const b = mode === 'day' ? monthStartWIB(year, month + 1) : monthStartWIB(year + 1, 0);
    const label = mode === 'day' ? `${BULAN[month]} ${year}` : `Tahun ${year}`;
    const st = { topups: null, wds: null, gifts: null, users: null, rooms: null, giftErr: null };
    const range = f => [where(f, '>=', Timestamp.fromMillis(a)), where(f, '<', Timestamp.fromMillis(b))];
    const upd = () => { if (Object.entries(st).some(([k, v]) => v === null && k !== 'giftErr')) return; data = buildFinance(st, mode, a, b, label); renderFinance(data); };
    const w = (key, q) => watchView(q, s => { setLive(true); st[key] = s.docs.map(d => ({ _to: d.ref.parent.parent?.id, id: d.id, ...d.data() })); upd(); },
      e => { if (key === 'gifts') { st.giftErr = e; st.gifts = []; upd(); } else { $('fOut').innerHTML = `<div class="err-box">${errText(e)}</div>`; } });
    w('topups', query(collection(db, 'topups'), ...range('at')));
    w('wds', query(collection(db, 'withdrawals'), ...range('doneAt')));
    w('gifts', query(collectionGroup(db, 'giftsIn'), ...range('at')));
    w('users', query(collection(db, 'users'), ...range('createdAt')));
    w('rooms', query(collection(db, 'rooms'), ...range('startedAt')));
    $('fOut').innerHTML = busyHTML;
  };
  load();
};
function buildFinance(st, mode, a, b, label) {
  const buckets = [];
  if (mode === 'day') for (let t = a; t < b; t += 86400e3) buckets.push({ key: dayKey(t), label: fmtD(t), s: t, e: t + 86400e3 });
  else for (let m = 0; m < 12; m++) { const y = wibDate(a).getUTCFullYear(); buckets.push({ key: `${y}-${pad(m + 1)}`, label: `${BULAN[m]} ${y}`, s: monthStartWIB(y, m), e: monthStartWIB(y, m + 1) }); }
  const pick = (l, f, k) => l.filter(x => { const t = ms(x[f]); return t >= k.s && t < k.e; });
  const paidW = st.wds.filter(x => x.status === 'paid');
  const rows = buckets.map(k => {
    const tu = pick(st.topups, 'at', k), sold = tu.filter(t => (t.price || 0) > 0), man = tu.filter(t => !(t.price > 0));
    const wd = pick(paidW, 'doneAt', k), gf = pick(st.gifts, 'at', k), us = pick(st.users, 'createdAt', k), rm = pick(st.rooms, 'startedAt', k);
    const sum = (l, f) => l.reduce((x, y) => x + (Number(y[f]) || 0), 0);
    const rpUser = wd.reduce((x, w) => x + (w.rp ?? (w.poin || 0) * RP_PER_POIN_USER), 0), poin = sum(wd, 'poin');
    const mins = rm.reduce((x, r) => { const s = ms(r.startedAt), e = ms(r.endedAt) || ms(r.heartbeat); return x + (s && e > s ? Math.round((e - s) / 60e3) : 0); }, 0);
    return { Periode: k.label, 'Akun baru': us.length, Siaran: rm.length, 'Menit siaran': mins, 'Top up (transaksi)': sold.length, 'Koin terjual': sum(sold, 'coins'), 'Pemasukan (Rp)': sum(sold, 'price'),
      'Koin bonus/manual': sum(man, 'coins'), 'Hadiah (kali)': gf.length, 'Koin hadiah': sum(gf, 'total'), 'Penarikan dibayar': wd.length, 'Poin dicairkan': poin,
      'Dibayar ke user (Rp)': rpUser, 'Bagian aplikasi atas poin (Rp)': poin * RP_PER_POIN_NOMINAL - rpUser, 'Kas bersih (Rp)': sum(sold, 'price') - rpUser };
  });
  const total = {}; Object.keys(rows[0] || {}).forEach(k => total[k] = k === 'Periode' ? 'TOTAL' : rows.reduce((x, r) => x + r[k], 0));
  // peringkat periode
  const agg = (l, keyF, valF) => { const m = new Map(); l.forEach(x => { const k = keyF(x); if (!k) return; m.set(k, (m.get(k) || 0) + valF(x)); }); return [...m.entries()].sort((x, y) => y[1] - x[1]); };
  const topHost = agg(st.gifts, g => g._to, g => g.total || 0).slice(0, 20);
  const topSender = agg(st.gifts, g => g.fromUid, g => g.total || 0).slice(0, 20);
  const topGift = agg(st.gifts, g => g.giftId, g => g.qty || 1).slice(0, 15);
  const topBuyer = agg(st.topups.filter(t => t.price > 0), t => t.uid, t => t.price || 0).slice(0, 20);
  const names = {}; st.gifts.forEach(g => names[g.fromUid] = g.fromName); st.topups.forEach(t => names[t.uid] = t.name); st.users.forEach(u => names[u.id] = u.name);
  return { mode, label, a, b, rows, total, topHost, topSender, topGift, topBuyer, names, st };
}
async function renderFinance(d) {
  const T = d.total, nm = uid => esc(userCache.get(uid)?.name || d.names[uid] || uid);
  const need = [...new Set([...d.topHost, ...d.topSender, ...d.topBuyer].map(x => x[0]))].filter(x => !userCache.has(x) && !d.names[x]);
  const cols = ['Periode', 'Akun baru', 'Siaran', 'Top up (transaksi)', 'Koin terjual', 'Pemasukan (Rp)', 'Koin bonus/manual', 'Hadiah (kali)', 'Koin hadiah', 'Penarikan dibayar', 'Dibayar ke user (Rp)', 'Kas bersih (Rp)'];
  const max = Math.max(1, ...d.rows.map(r => r['Pemasukan (Rp)']));
  const list = (title, arr, val, link = true) => `<div class="card"><h3>${title}</h3>${arr.length ? `<table class="tbl">${arr.map(([k, v], i) => `<tr><td class="muted">${i + 1}</td><td>${link ? `<a href="#" data-open-user="${esc(k)}">${nm(k)}</a>` : esc(giftName(k))}</td><td class="num">${val(v)}</td></tr>`).join('')}</table>` : '<div class="muted">Belum ada data</div>'}</div>`;
  $('fOut').innerHTML = `<h2 style="margin:6px 0 12px">Laporan ${d.mode === 'day' ? 'harian' : 'bulanan'} · ${esc(d.label)}</h2>
    ${d.st.giftErr ? `<div class="err-box" style="margin-bottom:12px">Data hadiah belum bisa dibaca: ${errText(d.st.giftErr)}</div>` : ''}
    <div class="kpis">
      <div class="kpi gold"><b>${rp(T['Pemasukan (Rp)'])}</b><span>Pemasukan top up · ${num(T['Top up (transaksi)'])} transaksi</span></div>
      <div class="kpi"><b>${rp(T['Dibayar ke user (Rp)'])}</b><span>Penarikan dibayar · ${num(T['Penarikan dibayar'])}×</span></div>
      <div class="kpi ${T['Kas bersih (Rp)'] < 0 ? 'warn' : 'gold'}"><b>${rp(T['Kas bersih (Rp)'])}</b><span>Kas bersih</span></div>
      <div class="kpi"><b>${num(T['Koin terjual'])}</b><span>Koin terjual · bonus ${num(T['Koin bonus/manual'])}</span></div>
      <div class="kpi"><b>${num(T['Koin hadiah'])}</b><span>Koin hadiah · ${num(T['Hadiah (kali)'])} kali</span></div>
      <div class="kpi"><b>${num(T['Poin dicairkan'])}</b><span>Poin dicairkan · bagian aplikasi ${rp(T['Bagian aplikasi atas poin (Rp)'])}</span></div>
      <div class="kpi"><b>${num(T['Akun baru'])}</b><span>Akun baru</span></div>
      <div class="kpi"><b>${num(T['Siaran'])}</b><span>Siaran · ${dur(T['Menit siaran'])}</span></div>
    </div>
    <div class="card"><h3>Pemasukan per ${d.mode === 'day' ? 'hari' : 'bulan'}</h3><div class="bar">${d.rows.map(r => `<div style="height:${Math.max(1, r['Pemasukan (Rp)'] / max * 100)}%" data-t="${esc(r.Periode)}: ${rp(r['Pemasukan (Rp)'])}"></div>`).join('')}</div>
      <div class="barx">${d.rows.map((r, i) => `<span>${d.mode === 'day' ? i + 1 : BL[i]}</span>`).join('')}</div></div>
    <div class="card" style="padding:0"><div class="scroll"><table class="tbl"><thead><tr>${cols.map((c, i) => `<th class="${i ? 'num' : ''}">${c}</th>`).join('')}</tr></thead>
      <tbody>${d.rows.map(r => `<tr>${cols.map((c, i) => `<td class="${i ? 'num' : 'nowrap'}">${i ? num(r[c]) : esc(r[c])}</td>`).join('')}</tr>`).join('')}</tbody>
      <tfoot><tr>${cols.map((c, i) => `<td class="${i ? 'num' : ''}">${i ? num(T[c]) : 'TOTAL'}</td>`).join('')}</tr></tfoot></table></div></div>
    <div class="grid2">${list('Host penerima hadiah terbanyak', d.topHost, v => num(v) + ' koin')}${list('Pengirim hadiah terbanyak', d.topSender, v => num(v) + ' koin')}${list('Pembeli koin terbanyak', d.topBuyer, v => rp(v))}${list('Hadiah terpopuler', d.topGift, v => num(v) + '×', false)}</div>`;
  if (need.length) { await Promise.all(need.slice(0, 60).map(userOf)); if (current === 'finance') renderFinance(d); }
}
function exportFinance(d) {
  const nm = uid => userCache.get(uid)?.name || d.names[uid] || uid;
  const st = d.st;
  const summary = [
    ['Laporan', `IndVoice · ${d.mode === 'day' ? 'Harian' : 'Bulanan'} · ${d.label}`], ['Rentang (WIB)', `${fmtDT(d.a)} – ${fmtDT(d.b - 60e3)}`], ['Dibuat', fmtDT(Date.now()) + ' WIB'], ['', ''],
    ...Object.entries(d.total).filter(([k]) => k !== 'Periode'),
    ['', ''], ['Catatan', `Pengguna melihat 1 poin = Rp${RP_PER_POIN_USER}. Nilai nominal 1 poin = Rp${RP_PER_POIN_NOMINAL}. Kas bersih = pemasukan top up − uang yang dibayarkan ke pengguna.`],
  ].map(([k, v]) => ({ Keterangan: k, Nilai: v }));
  exportXlsx(`IndVoice-laporan-${d.mode === 'day' ? 'harian' : 'bulanan'}-${d.label.replace(/\s+/g, '-')}.xlsx`, [
    ['Ringkasan', summary],
    [d.mode === 'day' ? 'Harian' : 'Bulanan', [...d.rows, d.total]],
    ['Top up', st.topups.sort((x, y) => ms(x.at) - ms(y.at)).map(t => ({ Waktu: fmtDT(ms(t.at)), Nama: t.name || '', UID: t.uid, Kode: t.code || '', Jenis: t.price > 0 ? 'Pembelian' : 'Bonus/manual', Koin: t.coins || 0, 'Dibayar (Rp)': t.price || 0 }))],
    ['Penarikan', st.wds.sort((x, y) => ms(x.doneAt) - ms(y.doneAt)).map(w => { const r = w.rp ?? (w.poin || 0) * RP_PER_POIN_USER; return { Diproses: fmtDT(ms(w.doneAt)), Diminta: fmtDT(ms(w.at)), Nama: w.name || '', UID: w.uid, GoPay: w.account || '', 'Atas nama': w.holder || '', Status: w.status, Poin: w.poin || 0, 'Rp ke user': w.status === 'paid' ? r : 0, 'Bagian aplikasi (Rp)': w.status === 'paid' ? (w.poin || 0) * RP_PER_POIN_NOMINAL - r : 0, Catatan: w.note || '' }; })],
    ['Hadiah', st.gifts.sort((x, y) => ms(x.at) - ms(y.at)).slice(0, 100000).map(g => ({ Waktu: fmtDT(ms(g.at)), Pengirim: g.fromName || '', 'UID pengirim': g.fromUid, Penerima: nm(g._to), 'UID penerima': g._to, Hadiah: giftName(g.giftId), Jumlah: g.qty || 1, Koin: g.total || 0, Room: g.roomId || '' }))],
    ['Akun baru', st.users.sort((x, y) => ms(x.createdAt) - ms(y.createdAt)).map(u => ({ Bergabung: fmtDT(ms(u.createdAt)), Nama: u.name || '', Username: u.username || '', 'Nomor ID': u.idNo || '', UID: u.id }))],
    ['Siaran', st.rooms.sort((x, y) => ms(x.startedAt) - ms(y.startedAt)).map(r => ({ Mulai: fmtDT(ms(r.startedAt)), Judul: r.title || '', Kategori: r.category || '', Host: r.hostName || '', 'UID host': r.hostUid, 'Durasi (menit)': (() => { const s = ms(r.startedAt), e = ms(r.endedAt) || ms(r.heartbeat); return s && e > s ? Math.round((e - s) / 60e3) : 0; })(), Suka: r.likes || 0, 'Koin hadiah': r.giftCoins || 0 }))],
    ['Peringkat', [...d.topHost.map(([k, v], i) => ({ Daftar: 'Host penerima hadiah', '#': i + 1, Nama: nm(k), UID: k, Nilai: v })), ...d.topSender.map(([k, v], i) => ({ Daftar: 'Pengirim hadiah', '#': i + 1, Nama: nm(k), UID: k, Nilai: v })),
      ...d.topBuyer.map(([k, v], i) => ({ Daftar: 'Pembeli koin (Rp)', '#': i + 1, Nama: nm(k), UID: k, Nilai: v })), ...d.topGift.map(([k, v], i) => ({ Daftar: 'Hadiah terpopuler (kali)', '#': i + 1, Nama: giftName(k), UID: k, Nilai: v }))]],
  ]);
}

// ================= Ekspor Excel (SheetJS, dimuat saat dibutuhkan) =================
let XLSX = null;
async function exportXlsx(filename, sheets) {
  try {
    toast('Menyiapkan file Excel…');
    XLSX = XLSX || await import('https://cdn.jsdelivr.net/npm/xlsx@0.18.5/xlsx.mjs');
    const wb = XLSX.utils.book_new();
    for (const [name, rows] of sheets) {
      const ws = rows.length ? XLSX.utils.json_to_sheet(rows) : XLSX.utils.aoa_to_sheet([['(kosong)']]);
      const keys = rows.length ? Object.keys(rows[0]) : ['x'];
      ws['!cols'] = keys.map(k => ({ wch: Math.min(48, Math.max(String(k).length + 2, ...rows.slice(0, 200).map(r => String(r[k] ?? '').length + 1))) }));
      if (rows.length) ws['!autofilter'] = { ref: ws['!ref'] };
      XLSX.utils.book_append_sheet(wb, ws, name.slice(0, 31));
    }
    wb.Props = { Title: filename, Author: 'IndVoice Panel Owner' };
    XLSX.writeFile(wb, filename);
    log('Unduh Excel', '', filename);
  } catch (e) { toast('Gagal membuat Excel: ' + errText(e), true); }
}
