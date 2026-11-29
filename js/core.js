/* core.js — dates, data model, statistics, storage. No DOM here. */
window.App = window.App || {};
(() => {
'use strict';
const pad = n => String(n).padStart(2, '0');

/* ---------- Dates: all days are local 'YYYY-MM-DD' strings ---------- */
const D = {
  utc(k) { const [y, m, d] = k.split('-').map(Number); return Date.UTC(y, m - 1, d); },
  fromUTC(ms) { const d = new Date(ms); return d.getUTCFullYear() + '-' + pad(d.getUTCMonth() + 1) + '-' + pad(d.getUTCDate()); },
  key(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); },
  add(k, n) { return D.fromUTC(D.utc(k) + n * 864e5); },
  diff(a, b) { return Math.round((D.utc(b) - D.utc(a)) / 864e5); },
  wd(k) { return new Date(D.utc(k)).getUTCDay(); },           // 0 = Sunday
  weekStart(k, ws) { const w = D.wd(k); return D.add(k, -((w - ws + 7) % 7)); },
  monthStart(k) { return k.slice(0, 8) + '01'; },
  monthEnd(k) { const [y, m] = k.split('-').map(Number); return D.fromUTC(Date.UTC(y, m, 0)); },
  addMonths(k, n) { const [y, m] = k.split('-').map(Number); return D.fromUTC(Date.UTC(y, m - 1 + n, 1)); },
  *range(a, b) { for (let k = a; k <= b; k = D.add(k, 1)) yield k; },
  min(a, b) { return a < b ? a : b; }, max(a, b) { return a > b ? a : b; },
  valid(k) { return /^\d{4}-\d{2}-\d{2}$/.test(k) && D.fromUTC(D.utc(k)) === k; }
};
App.D = D;

const uid = p => p + Math.random().toString(36).slice(2, 8) + Date.now().toString(36).slice(-4);
App.uid = uid;

/* ---------- Categories, icons, colors ---------- */
App.CATS = [
  { id: 'salah', color: '#12554f' }, { id: 'quran', color: '#2f6f8f' },
  { id: 'dhikr', color: '#6b5ca5' }, { id: 'dua', color: '#a0577a' },
  { id: 'learning', color: '#8a6d1f' }, { id: 'personal', color: '#4f7a3a' },
  { id: 'reading', color: '#9a5b2e' }, { id: 'language', color: '#3c6e9e' },
  { id: 'other', color: '#6b7470' }
];
App.COLORS = ['#12554f', '#2f6f8f', '#3c6e9e', '#6b5ca5', '#a0577a', '#b5473a', '#9a5b2e', '#8a6d1f', '#4f7a3a', '#6b7470'];
App.ICONS = ['sun', 'sunset', 'moon', 'repeat', 'hands', 'star', 'dome', 'book', 'beads', 'heart', 'globe', 'pen', 'leaf', 'lamp', 'drop', 'clock', 'target', 'sparkle'];

/* ---------- Settings defaults ---------- */
const DEFAULT_SETTINGS = { lang: 'en', theme: 'system', weekStart: 1, dayStart: 0, countUntracked: false, autoLock: 10 };

function today(settings) {
  const h = (settings && settings.dayStart) || 0;
  return D.key(new Date(Date.now() - h * 36e5));
}
App.today = () => today(App.store ? App.store.settings() : null);

/* ---------- Habit helpers ---------- */
function newHabit(o) {
  return Object.assign({
    id: uid('h'), name: '', cat: 'other', icon: 'star', color: '#12554f',
    kind: 'check', target: 0, unit: '',
    freq: { type: 'daily', days: [1, 2, 3, 4, 5], n: 2, times: 3 },
    desc: '', active: true, start: App.today(), pauses: [], reminder: ''
  }, o || {});
}
App.newHabit = newHabit;

function template(lang, start) {
  const kz = lang === 'kz', ru = lang === 'ru';
  const RU = { 'Duha prayer': 'Намаз Духа', 'Awwabin prayer': 'Намаз Аввабин', 'Qaza (missed) prayers': 'Каза-намазы (долги)', 'Salat al-Hajah': 'Намаз Хаджат', 'Tahajjud': 'Тахаджуд', 'Quran reading': 'Чтение Корана', 'Dua': 'Дуа', 'Dhikr': 'Зикры', 'Duolingo / language': 'Duolingo / язык', 'Reading a book': 'Художественная книга', prayers: 'намазов', pages: 'стр.', times: 'раз', min: 'мин' };
  const L = (en, k) => kz ? k : ru ? (RU[en] || en) : en;
  const T = [
    ['Duha prayer', 'Дұха намаз', 'salah', 'sun', 'check'],
    ['Awwabin prayer', 'Әуәббин намаз', 'salah', 'sunset', 'check'],
    ['Qaza (missed) prayers', 'Қарыз намаз', 'salah', 'repeat', 'amount', 5, L('prayers', 'намаз')],
    ['Salat al-Hajah', 'Қажет намаз', 'salah', 'hands', 'check'],
    ['Tahajjud', 'Тәхәджуд', 'salah', 'moon', 'check'],
    ['Quran reading', 'Құран оқу', 'quran', 'book', 'amount', 5, L('pages', 'бет')],
    ['Dua', 'Дұға', 'dua', 'heart', 'check'],
    ['Dhikr', 'Зікірлер', 'dhikr', 'beads', 'amount', 100, L('times', 'рет')],
    ['Duolingo / language', 'Дуолинго', 'language', 'globe', 'amount', 15, L('min', 'мин')],
    ['Reading a book', 'Көркем кітап', 'reading', 'lamp', 'amount', 20, L('pages', 'бет')]
  ];
  return T.map(r => newHabit({
    name: L(r[0], r[1]), cat: r[2], icon: r[3], kind: r[4], target: r[5] || 0, unit: r[6] || '',
    color: App.CATS.find(c => c.id === r[2]).color, start: start || App.today()
  }));
}
App.template = template;

const paused = (h, k) => (h.pauses || []).some(p => k >= p[0] && (!p[1] || k < p[1]));
const isWeekly = h => h.freq && h.freq.type === 'weekly';
function sched(h, k) {
  if (k < h.start || paused(h, k)) return false;
  const f = h.freq || { type: 'daily' };
  switch (f.type) {
    case 'days': return (f.days || []).includes(D.wd(k));
    case 'interval': return D.diff(h.start, k) % Math.max(1, f.n | 0) === 0;
    default: return true;               // daily, weekly (weekly = any day this week)
  }
}
App.sched = sched; App.isWeekly = isWeekly; App.paused = paused;

/* credit of one entry: done = 1, partial = share of target (or ½), else 0 */
function credit(h, e) {
  if (!e) return 0;
  if (e.s === 'd') return 1;
  if (e.s === 'p') return (h.kind === 'amount' && h.target > 0 && e.v > 0) ? Math.min(e.v / h.target, 0.99) : 0.5;
  return 0;
}
App.credit = credit;

/* status from a measured amount */
App.statusFromValue = (h, v) => {
  if (!(v > 0)) return 'm';
  if (h.target > 0 && v < h.target) return 'p';
  return 'd';
};

/* ---------- Encryption (Web Crypto: PBKDF2 → AES-GCM) ---------- */
const te = new TextEncoder(), tdc = new TextDecoder();
const b64 = buf => { const a = new Uint8Array(buf); let s = ''; for (let i = 0; i < a.length; i += 0x8000) s += String.fromCharCode.apply(null, a.subarray(i, i + 0x8000)); return btoa(s); };
const unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
const C = {
  ok: !!(window.crypto && crypto.subtle && crypto.getRandomValues),
  rand: n => crypto.getRandomValues(new Uint8Array(n)),
  base: pw => crypto.subtle.importKey('raw', te.encode(String(pw).normalize('NFC')), 'PBKDF2', false, ['deriveKey', 'deriveBits']),
  newAuth: () => ({ salt: b64(C.rand(16)), iter: 210000 }),
  async key(pw, a) { return crypto.subtle.deriveKey({ name: 'PBKDF2', salt: unb64(a.salt), iterations: a.iter, hash: 'SHA-256' }, await C.base(pw), { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']); },
  async hash(pw, a) { return b64(await crypto.subtle.deriveBits({ name: 'PBKDF2', salt: unb64(a.salt), iterations: a.iter, hash: 'SHA-256' }, await C.base(pw), 256)); },
  async seal(key, obj) { const iv = C.rand(12); const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, te.encode(JSON.stringify(obj))); return { iv: b64(iv), ct: b64(ct) }; },
  async open(key, s) { const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(s.iv) }, key, unb64(s.ct)); return JSON.parse(tdc.decode(pt)); }
};
App.crypto = C;
const clone = o => o == null ? o : JSON.parse(JSON.stringify(o));

/* ---------- Store ----------
   In memory, an unlocked profile and its months are plain objects. A password-protected
   profile that is locked stays in its sealed form ({id,name,color,auth,sec}) and its month
   docs as {pid,m,u,sec}. Only sealed forms are ever written to this browser or the cloud. */
const LS_KEY = 'nur-tracker.v1';
const store = {
  core: { settings: Object.assign({}, DEFAULT_SETTINGS), profiles: {}, order: [], active: null, admin: null, u: 0 },
  months: {}, sealed: {}, sv: {}, keys: {}, tomb: {}, dirty: new Set(),
  ver: 0, listeners: [], status: 'local', cloud: null, uidv: null, writing: {}, timer: null, ptimer: null
};
App.store = store;
const isProt = P => !!(P && P.auth);
const isLockedP = P => !!(P && P.sec && !P.habits);
store.isProt = isProt; store.isLocked = isLockedP;

store.emit = function (what) { store.ver++; store.listeners.forEach(f => { try { f(what); } catch (e) { console.error(e); } }); };
store.on = f => store.listeners.push(f);
store.settings = () => store.core.settings;
store.profile = id => store.core.profiles[id] || null;
store.profiles = () => store.core.order.map(id => store.core.profiles[id]).filter(Boolean);
store.activeProfile = () => { const P = store.core.profiles[store.core.active]; return P && !isLockedP(P) ? P : null; };
store.activeId = () => store.core.profiles[store.core.active] ? store.core.active : null;

function mkey(pid, k) { return 'm.' + pid + '.' + k.slice(0, 7); }
function month(pid, k, create) {
  const key = mkey(pid, k);
  if (!store.months[key] && create) store.months[key] = { pid, m: k.slice(0, 7), e: {}, n: {}, u: 0 };
  const mo = store.months[key];
  return mo && mo.e ? mo : (create ? null : undefined);
}
store.entry = (pid, k, hid) => { const m = month(pid, k); return m && m.e[k] ? m.e[k][hid] : undefined; };
store.dayEntries = (pid, k) => { const m = month(pid, k); return (m && m.e[k]) || null; };
store.note = (pid, k) => { const m = month(pid, k); return (m && m.n[k]) || ''; };

function mark(key) { delete store.sealed[key]; store.sv[key] = (store.sv[key] || 0) + 1; store.dirty.add(key); if (key !== 'core') delete store.tomb[key]; }
store.mark = k => { mark(k); schedule(); };
store.mkey = mkey;
function touch(key) { const now = Date.now(); if (key === 'core') store.core.u = now; else if (store.months[key]) store.months[key].u = now; mark(key); schedule(); }

store.setEntry = (pid, k, hid, val) => {
  const m = month(pid, k, true); if (!m) return;
  if (val == null) { if (m.e[k]) { delete m.e[k][hid]; if (!Object.keys(m.e[k]).length) delete m.e[k]; } }
  else { (m.e[k] = m.e[k] || {})[hid] = val; }
  touch(mkey(pid, k)); store.emit('entry');
};
store.setNote = (pid, k, text) => {
  const m = month(pid, k, true); if (!m) return;
  text = String(text || '').slice(0, 20000);
  if (text.trim()) m.n[k] = text; else delete m.n[k];
  touch(mkey(pid, k)); store.emit('note');
};
store.saveCore = (what) => { touch('core'); store.emit(what || 'core'); };
store.setSetting = (k, v) => { store.core.settings[k] = v; store.saveCore('settings'); };

store.addProfile = (p) => {
  p = Object.assign({ id: uid('p'), name: 'Me', color: '#12554f', goal: 60, habits: [], cats: [], created: App.today(), intention: '' }, p);
  store.core.profiles[p.id] = p; store.core.order.push(p.id);
  store.core.active = p.id;
  store.saveCore('profiles'); return p;
};
store.setActive = id => { if (store.core.profiles[id]) { store.core.active = id; store.saveCore('active'); } };
store.deleteProfile = id => {
  delete store.core.profiles[id]; delete store.keys[id];
  store.core.order = store.core.order.filter(x => x !== id);
  if (store.core.active === id) store.core.active = null;
  Object.keys(store.months).forEach(k => { if (store.months[k].pid === id) dropMonth(k); });
  store.saveCore('profiles');
};
function dropMonth(k) { delete store.months[k]; delete store.sealed[k]; store.dirty.delete(k); store.tomb[k] = Date.now(); schedule(); }
store.clearProfileData = id => {
  Object.keys(store.months).forEach(k => { if (store.months[k].pid === id) dropMonth(k); });
  store.emit('entry');
};
store.monthsOf = pid => Object.values(store.months).filter(m => m.pid === pid && m.e);
store.resetAll = () => {
  Object.keys(store.months).forEach(dropMonth);
  const s = store.core.settings;
  store.keys = {};
  store.core = { settings: s, profiles: {}, order: [], active: null, admin: null, u: Date.now() };
  mark('core'); schedule(); store.emit('reset');
};

/* ---------- passwords ----------
   Every protected profile has a random data key (DK). The DK is stored twice, wrapped:
   once with a key derived from the profile password (auth.wrap) and once with the admin's
   public key (auth.awrap). The admin's private key is itself encrypted with the admin password.
   So the owner opens a profile with their password, and the admin can open it from the console
   (to show activity and set a new password) — nobody else can. Older v1 profiles used the
   password-derived key directly; they are upgraded the next time they are opened. */
const RSA = { name: 'RSA-OAEP', hash: 'SHA-256' };
Object.assign(C, {
  genDK: () => crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, true, ['encrypt', 'decrypt']),
  impDK: raw => crypto.subtle.importKey('raw', raw, 'AES-GCM', true, ['encrypt', 'decrypt']),
  rawDK: k => crypto.subtle.exportKey('raw', k),
  async encBytes(key, bytes) { const iv = C.rand(12); return { iv: b64(iv), ct: b64(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, bytes)) }; },
  async decBytes(key, s) { return crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(s.iv) }, key, unb64(s.ct)); },
  async wrapPw(pw, raw) { const a = C.newAuth(); a.v = 2; a.wrap = await C.encBytes(await C.key(pw, a), raw); return a; },
  async keyFromPw(pw, a) { const pk = await C.key(pw, a); if (a.v === 2 && a.wrap) return C.impDK(await C.decBytes(pk, a.wrap)); return pk; },
  async awrap(pubB64, raw) { const pub = await crypto.subtle.importKey('spki', unb64(pubB64), RSA, false, ['encrypt']); return b64(await crypto.subtle.encrypt(RSA, pub, raw)); },
  async aunwrap(priv, s) { return C.impDK(await crypto.subtle.decrypt(RSA, priv, unb64(s))); },
  genAdmin: () => crypto.subtle.generateKey({ name: 'RSA-OAEP', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' }, true, ['encrypt', 'decrypt'])
});
store.adminPriv = null;
store.hasAdmin = () => !!(store.core.admin && store.core.admin.hash);
store.checkAdmin = async pw => { const a = store.core.admin; if (!a || !pw) return false; try { return (await C.hash(pw, a)) === a.hash; } catch (e) { return false; } };
async function adminAuth(pw, privPkcs8) {
  const a = C.newAuth(); a.hash = await C.hash(pw, a);
  a.ksalt = b64(C.rand(16));
  a.priv = await C.encBytes(await C.key(pw, { salt: a.ksalt, iter: a.iter }), privPkcs8);
  return a;
}
async function adminPrivFromPw(pw) {
  const a = store.core.admin; if (!a || !a.priv) return null;
  const ak = await C.key(pw, { salt: a.ksalt, iter: a.iter });
  return crypto.subtle.importKey('pkcs8', await C.decBytes(ak, a.priv), RSA, true, ['decrypt']);
}
/* create or change the admin password; keeps the same key pair when one exists */
store.DEFAULT_ADMIN = { user: 'admin', pw: 'admin123' };
store.setAdmin = async (pw, oldPw, isDefault) => {
  let priv = null, pub = store.core.admin && store.core.admin.pub;
  if (store.core.admin && store.core.admin.priv && oldPw != null) priv = await adminPrivFromPw(oldPw);
  if (!priv || !pub) { const kp = await C.genAdmin(); priv = kp.privateKey; pub = b64(await crypto.subtle.exportKey('spki', kp.publicKey)); }
  const a = await adminAuth(pw, await crypto.subtle.exportKey('pkcs8', priv));
  a.pub = pub; a.user = 'admin'; a.isDefault = !!isDefault; store.core.admin = a; store.adminPriv = store.adminPriv ? priv : null;
  // link every profile that is open right now
  for (const id of Object.keys(store.keys)) await linkAdmin(id);
  store.saveCore('admin');
};
async function linkAdmin(pid) {
  const P = store.core.profiles[pid], key = store.keys[pid], a = store.core.admin;
  if (!P || !P.auth || P.auth.v !== 2 || !key || !a || !a.pub) return;
  try { P.auth.awrap = await C.awrap(a.pub, await C.rawDK(key)); P.auth.apub = a.pub; } catch (e) { }
}
store.adminLogin = async (pw, user) => {
  if (user != null && String(user).trim().toLowerCase() !== ((store.core.admin && store.core.admin.user) || 'admin')) return false;
  if (!await store.checkAdmin(pw)) return false;
  let priv = null;
  try { priv = await adminPrivFromPw(pw); } catch (e) { priv = null; }
  if (!priv) { await store.setAdmin(pw, null, pw === store.DEFAULT_ADMIN.pw); priv = await adminPrivFromPw(pw); }   // older admin without a key pair
  store.adminPriv = priv; return true;
};
store.adminLogout = () => { store.adminPriv = null; };
/* every tracker has an admin: admin / admin123 until it is changed */
store.ensureAdmin = async () => { if (!store.hasAdmin() && C.ok) await store.setAdmin(store.DEFAULT_ADMIN.pw, null, true); };

/* give a profile a password: new data key, everything re-encrypted (plain or v1 profiles) */
async function freshKey(pid, pw) {
  const P = store.core.profiles[pid];
  const dk = await C.genDK(), raw = await C.rawDK(dk);
  P.auth = await C.wrapPw(pw, raw); store.keys[pid] = dk;
  await linkAdmin(pid);
  Object.keys(store.months).forEach(k => { if (store.months[k].pid === pid) touch(k); });
}
/* set or change the password of an open profile */
store.setPassword = async (pid, pw) => {
  const P = store.core.profiles[pid]; if (!P || isLockedP(P)) return false;
  if (P.auth && P.auth.v === 2 && store.keys[pid]) {            // same data key, new wrapping only
    const awrap = P.auth.awrap, apub = P.auth.apub;
    P.auth = await C.wrapPw(pw, await C.rawDK(store.keys[pid]));
    if (awrap) Object.assign(P.auth, { awrap, apub }); else await linkAdmin(pid);
  } else await freshKey(pid, pw);
  store.saveCore('password'); await persist(); return true;
};
store.createProtected = async (vals, pw) => {
  const id = uid('p'), dk = await C.genDK(), auth = await C.wrapPw(pw, await C.rawDK(dk));
  store.keys[id] = dk;
  const P = Object.assign(vals, { id, auth });
  if (store.core.admin && store.core.admin.pub) { auth.awrap = await C.awrap(store.core.admin.pub, await C.rawDK(dk)); auth.apub = store.core.admin.pub; }
  return store.addProfile(P);
};
/* verify a profile password against its sealed copy */
store.checkPassword = async (pid, pw) => {
  const P = store.core.profiles[pid]; if (!isProt(P) || !pw) return false;
  await persist();
  const s = isLockedP(P) ? P : store.sealed.core && store.sealed.core.profiles[pid];
  if (!s || !s.sec) return false;
  try { await C.open(await C.keyFromPw(pw, s.auth), s.sec); return true; } catch (e) { return false; }
};
async function openProfile(pid, key) {
  const P = store.core.profiles[pid];
  if (isLockedP(P)) { const rest = await C.open(key, P.sec); store.core.profiles[pid] = Object.assign(rest, { id: P.id, name: P.name, color: P.color, auth: P.auth }); }
  for (const k of Object.keys(store.months)) {
    const m = store.months[k];
    if (m.pid === pid && m.sec && !m.e) { try { const d = await C.open(key, m.sec); store.months[k] = { pid, m: m.m, u: m.u, e: d.e || {}, n: d.n || {} }; } catch (e) { console.warn('month decrypt failed', k); } }
  }
}
store.unlock = async (pid, pw) => {
  const P = store.core.profiles[pid]; if (!P) return false;
  if (isProt(P) && isLockedP(P)) {
    let key; try { key = await C.keyFromPw(pw, P.auth); await C.open(key, P.sec); } catch (e) { return false; }
    await store.lockAll(pid);
    store.keys[pid] = key; await openProfile(pid, key);
    const cur = store.core.profiles[pid];
    if (cur.auth.v !== 2) await freshKey(pid, pw);                                   // upgrade v1 profile
    else if (store.core.admin && store.core.admin.pub && cur.auth.apub !== store.core.admin.pub) await linkAdmin(pid);
  } else await store.lockAll(pid);
  store.core.active = pid; touch('core'); store.emit('unlock'); return true;
};

/* ---------- admin console: read-only view of a profile, and password reset ---------- */
store.adminCanRead = P => !isProt(P) || !!(P.auth && P.auth.awrap && store.core.admin && P.auth.apub === store.core.admin.pub);
store.adminView = async pid => {
  const P = store.core.profiles[pid]; if (!P) return null;
  if (!isProt(P)) return { profile: P, months: store.monthsOf(pid).reduce((o, m) => (o[mkey(pid, m.m)] = m, o), {}) };
  if (!store.adminPriv || !store.adminCanRead(P)) return null;
  await persist();
  const s = isLockedP(P) ? P : store.sealed.core.profiles[pid];
  const dk = await C.aunwrap(store.adminPriv, s.auth.awrap);
  const profile = Object.assign(await C.open(dk, s.sec), { id: P.id, name: P.name, color: P.color, auth: P.auth });
  const months = {};
  for (const k of Object.keys(store.months)) {
    const m = store.sealed[k] || store.months[k];
    if (m.pid !== pid) continue;
    if (m.e) months[k] = m; else if (m.sec) { try { const d = await C.open(dk, m.sec); months[k] = { pid, m: m.m, u: m.u, e: d.e || {}, n: d.n || {} }; } catch (e) { } }
  }
  return { profile, months };
};
/* run fn with a decrypted profile view swapped in (synchronous, nothing persists meanwhile) */
store.withView = (view, fn) => {
  const pid = view.profile.id, oldP = store.core.profiles[pid], oldM = {};
  Object.keys(store.months).forEach(k => { if (store.months[k].pid === pid) oldM[k] = store.months[k]; });
  store.core.profiles[pid] = view.profile;
  Object.keys(oldM).forEach(k => { if (!view.months[k]) delete store.months[k]; });
  Object.assign(store.months, view.months); store.ver++;
  try { return fn(view.profile); }
  finally {
    store.core.profiles[pid] = oldP;
    Object.keys(view.months).forEach(k => delete store.months[k]); Object.assign(store.months, oldM); store.ver++;
  }
};
store.adminResetPassword = async (pid, pw) => {
  const P = store.core.profiles[pid]; if (!P || !store.adminPriv) return false;
  if (!isProt(P)) {                                  // plain profile: encrypt it now, then lock it
    store.keys[pid] = null; await freshKey(pid, pw); store.saveCore('password'); await persist();
    await store.lockAll(); return true;
  }
  if (!store.adminCanRead(P)) return false;
  await persist();
  const s = isLockedP(P) ? P : store.sealed.core.profiles[pid];
  const dk = await C.aunwrap(store.adminPriv, s.auth.awrap);
  const auth = await C.wrapPw(pw, await C.rawDK(dk));
  auth.awrap = s.auth.awrap; auth.apub = s.auth.apub;
  P.auth = auth;
  store.saveCore('password'); await persist(); return true;
};
/* re-seal every open protected profile except `keep`, and forget its key */
store.lockAll = async (keep) => {
  const open = Object.keys(store.keys).filter(id => id !== keep);
  if (!open.length) return;
  await persist();
  open.forEach(id => {
    const s = store.sealed.core && store.sealed.core.profiles[id];
    if (s && s.sec) store.core.profiles[id] = clone(s);
    Object.keys(store.months).forEach(k => { if (store.months[k].pid === id && store.sealed[k]) store.months[k] = clone(store.sealed[k]); });
    delete store.keys[id];
  });
  store.emit('lock');
};

/* ---------- sealing & persistence ---------- */
async function sealKey(k) {
  if (store.sealed[k]) return store.sealed[k];
  const v = store.sv[k] || 0; let out;
  if (k === 'core') {
    const c = store.core, profiles = {};
    for (const [id, P] of Object.entries(c.profiles)) {
      if (!isProt(P) || isLockedP(P)) { profiles[id] = clone(P); continue; }
      const key = store.keys[id]; if (!key) throw new Error('no key');
      const rest = clone(P); delete rest.id; delete rest.name; delete rest.color; delete rest.auth;
      profiles[id] = { id, name: P.name, color: P.color, auth: P.auth, sec: await C.seal(key, rest) };
    }
    out = { settings: clone(c.settings), profiles, order: c.order.slice(), active: c.active, admin: c.admin || null, u: c.u };
  } else {
    const m = store.months[k]; if (!m) return null;
    const P = store.core.profiles[m.pid];
    if (isProt(P) && m.e) { const key = store.keys[m.pid]; if (!key) throw new Error('no key'); out = { pid: m.pid, m: m.m, u: m.u, sec: await C.seal(key, { e: m.e, n: m.n }) }; }
    else out = clone(m);
  }
  if ((store.sv[k] || 0) === v) store.sealed[k] = out;
  return out;
}
let persisting = null;
async function persist() {
  if (persisting) { await persisting; }
  persisting = (async () => {
    for (let round = 0; round < 3; round++) {
      const ks = ['core', ...Object.keys(store.months)].filter(k => !store.sealed[k]);
      if (!ks.length) break;
      for (const k of ks) { try { await sealKey(k); } catch (e) { console.error(e); } }
    }
    saveLocal();
  })();
  try { await persisting; } finally { persisting = null; }
  if (store.cloud) flush();
}
store.persist = persist;
function schedule() {
  clearTimeout(store.ptimer); store.ptimer = setTimeout(persist, 250);
  if (store.cloud) setStatus('saving'); else if (store.cloudTried) setStatus('local');
}
function saveLocal() {
  try {
    const months = {}; Object.keys(store.months).forEach(k => { if (store.sealed[k]) months[k] = store.sealed[k]; });
    if (!store.sealed.core) return;
    localStorage.setItem(LS_KEY, JSON.stringify({ core: store.sealed.core, months, tomb: store.tomb, dirty: [...store.dirty] }));
  } catch (e) { }
}
function adoptStored(core, months) {
  store.core = clone(core); store.core.settings = Object.assign({}, DEFAULT_SETTINGS, core.settings);
  store.core.order = (core.order || Object.keys(core.profiles)).filter(id => store.core.profiles[id]);
  store.core.admin = core.admin || null;
  store.sealed = { core: clone(store.core) }; store.months = {}; store.keys = {};
  Object.entries(months || {}).forEach(([k, m]) => { if (/^m\.[\w-]+\.\d{4}-\d{2}$/.test(k) && m && (m.e || m.sec)) { if (m.e) m.n = m.n || {}; store.months[k] = clone(m); store.sealed[k] = clone(m); } });
}
function loadLocal() {
  try {
    const raw = localStorage.getItem(LS_KEY); if (!raw) return false;
    const o = JSON.parse(raw);
    if (o && o.core && o.core.profiles) {
      adoptStored(o.core, o.months); store.tomb = o.tomb || {};
      (o.dirty || []).forEach(k => store.dirty.add(k));
      return true;
    }
  } catch (e) { }
  return false;
}
store.exportJSON = async () => { await persist(); const months = {}; Object.keys(store.months).forEach(k => months[k] = store.sealed[k]); return JSON.stringify({ app: 'spiritual-routine-tracker', version: 2, exported: new Date().toISOString(), core: store.sealed.core, months }); };
store.importJSON = (text) => {
  const o = JSON.parse(text);
  if (!o || !o.core || !o.core.profiles || !o.months) throw new Error('bad');
  const oldKeys = Object.keys(store.months);
  adoptStored(o.core, o.months);
  oldKeys.forEach(k => { if (!store.months[k]) { store.tomb[k] = Date.now(); } });
  const now = Date.now(); store.core.u = now; store.sealed.core.u = now;
  store.dirty.add('core'); Object.keys(store.months).forEach(k => { store.months[k].u = now; store.sealed[k].u = now; store.dirty.add(k); delete store.tomb[k]; });
  saveLocal(); if (store.cloud) flush(); store.emit('reset');
};

/* ---------- cloud sync: data/users/<id>/core + one doc per profile-month (sealed) ---------- */
function setStatus(s) { if (store.status !== s) { store.status = s; store.listeners.forEach(f => { try { f('status'); } catch (e) { } }); } }
async function flush() {
  if (!store.cloud) return;
  const col = store.cloud.collection('data/users/' + store.uidv);
  const jobs = [];
  for (const k of [...store.dirty]) {
    if (store.writing[k]) continue;
    if (k !== 'core' && !store.months[k]) { store.dirty.delete(k); continue; }
    const body = store.sealed[k]; if (!body) continue;
    store.dirty.delete(k); store.writing[k] = true;
    jobs.push(writeWithRetry(() => col.doc(k).set(clone(body))).catch(e => { store.dirty.add(k); throw e; }).finally(() => { store.writing[k] = false; }));
  }
  for (const k of Object.keys(store.tomb)) {
    if (store.writing[k]) continue;
    store.writing[k] = true;
    jobs.push(writeWithRetry(() => col.doc(k).delete()).then(() => { delete store.tomb[k]; }).finally(() => { store.writing[k] = false; }));
  }
  try {
    await Promise.all(jobs); saveLocal();
    if (store.dirty.size || Object.keys(store.tomb).some(k => !store.writing[k])) { clearTimeout(store.timer); store.timer = setTimeout(flush, 800); setStatus('saving'); } else setStatus('saved');
  } catch (e) {
    saveLocal();
    const code = e && e.code;
    if (code === 'quota_exceeded') { setStatus('error'); }
    else if (code === 'revoked' || code === 'invalid_argument' || code === 'not_granted') { store.cloud = null; setStatus('local'); }
    else { setStatus('offline'); clearTimeout(store.timer); store.timer = setTimeout(flush, 15000); }
  }
}
async function writeWithRetry(fn) {
  try { return await fn(); }
  catch (e) {
    if (e && (e.code === 'unavailable' || !e.code)) { await new Promise(r => setTimeout(r, 600 + Math.random() * 900)); return fn(); }
    throw e;
  }
}
store.retrySync = () => { if (store.cloud) flush(); };

/* apply a newer stored doc from the cloud; decrypt it if its profile is open here */
async function applyRemote(id, data) {
  if (!data || typeof data !== 'object') return false;
  if (id === 'core') {
    if (!data.profiles || (data.u || 0) <= (store.core.u || 0) || store.dirty.has('core')) return false;
    const keep = store.keys;
    const prevActive = store.core.active;
    store.core = clone(data); store.core.settings = Object.assign({}, DEFAULT_SETTINGS, data.settings);
    store.core.order = (data.order || []).filter(x => data.profiles[x]); store.core.admin = data.admin || null;
    store.core.active = prevActive && data.profiles[prevActive] ? prevActive : null;   // which profile is open is a per-device choice
    store.sealed.core = clone(data);
    for (const pid of Object.keys(keep)) {
      const P = store.core.profiles[pid];
      if (!P) { delete store.keys[pid]; continue; }
      try { await openProfile(pid, keep[pid]); } catch (e) { delete store.keys[pid]; }   // password changed elsewhere → stays locked
    }
    return true;
  }
  if (!/^m\./.test(id) || store.tomb[id] || store.dirty.has(id)) return false;
  const loc = store.months[id];
  if (loc && (loc.u || 0) >= (data.u || 0)) return false;
  store.months[id] = clone(data); store.sealed[id] = clone(data);
  const key = store.keys[data.pid];
  if (key && data.sec) { try { const d = await C.open(key, data.sec); store.months[id] = { pid: data.pid, m: data.m, u: data.u, e: d.e || {}, n: d.n || {} }; } catch (e) { } }
  return true;
}

store.loadLocal = loadLocal;
store.init = async function () {
  store.cloudTried = false;
  let db = null, user = null;
  try {
    if (window.claude && typeof window.claude.use === 'function') {
      [db, user] = await Promise.all([window.claude.use('db'), window.claude.use('user')]);
    }
  } catch (e) { db = null; }
  store.cloudTried = true;
  let id = null;
  try { id = db && user ? await user.id() : null; } catch (e) { id = null; }
  if (!db || !id) { setStatus('local'); persist(); store.emit('ready'); return; }
  store.uidv = id;
  const col = db.collection('data/users/' + id);
  let timedOut = false;
  const timer = setTimeout(() => { timedOut = true; setStatus('offline'); }, 10000);
  try {
    const snap = await col.get();
    clearTimeout(timer);
    store.cloud = db;
    const remote = {};
    snap.docs.forEach(d => { if (d.exists) remote[d.id] = d.data(); });
    let changed = false;
    // the first time this device syncs with this account, keep profiles that exist only here
    const firstKey = 'nur-synced-' + id; let first = false;
    try { first = !localStorage.getItem(firstKey); } catch (e) { }
    const localCore = clone(store.sealed.core || null);
    if (remote.core && await applyRemote('core', clone(remote.core))) changed = true;
    if (first && remote.core && localCore && localCore.profiles) {
      let added = false;
      [localCore, remote.core].forEach(src => Object.keys(src.profiles || {}).forEach(pid => {
        if (store.core.profiles[pid]) return;
        store.core.profiles[pid] = clone(src.profiles[pid]); store.core.order.push(pid); added = true;
      }));
      if (!store.core.admin && localCore.admin) store.core.admin = clone(localCore.admin);
      if (added) { store.core.u = Date.now(); mark('core'); changed = true; }
    }
    try { localStorage.setItem(firstKey, '1'); } catch (e) { }
    for (const [k, data] of Object.entries(remote)) { if (k !== 'core' && await applyRemote(k, clone(data))) changed = true; }
    if (!remote.core || (store.core.u || 0) > (remote.core.u || 0)) { if (store.profiles().length || remote.core) store.dirty.add('core'); }
    Object.keys(store.months).forEach(k => { if (!remote[k] || (store.months[k].u || 0) > (remote[k].u || 0)) store.dirty.add(k); });
    Object.keys(store.months).forEach(k => { if (!store.core.profiles[store.months[k].pid]) dropMonth(k); });
    await persist();
    if (!store.dirty.size && !Object.keys(store.tomb).length) setStatus('saved');
    if (changed || timedOut) store.emit('remote');
    try {
      let chain = Promise.resolve();
      col.onSnapshot(s => {
        const ch = s.docChanges().filter(c => c.type !== 'removed' && !c.doc.metadata.hasPendingWrites).map(c => [c.doc.id, clone(c.doc.data())]);
        if (!ch.length) return;
        chain = chain.then(async () => {
          let any = false;
          ch.sort((a, b) => (a[0] === 'core' ? -1 : b[0] === 'core' ? 1 : 0));
          for (const [k, d] of ch) if (await applyRemote(k, d)) any = true;
          if (any) { saveLocal(); store.emit('remote'); }
        });
      }, () => { });
    } catch (e) { }
  } catch (e) {
    clearTimeout(timer);
    setStatus(e && e.code === 'unavailable' ? 'offline' : 'local');
    persist();
  }
  store.emit('ready');
};

/* ---------- Statistics (memoised per data version) ---------- */
let memo = { ver: -1, map: new Map() };
function m(key, fn) {
  if (memo.ver !== store.ver) memo = { ver: store.ver, map: new Map() };
  if (!memo.map.has(key)) memo.map.set(key, fn());
  return memo.map.get(key);
}
const S = {};
App.stats = S;

/* earliest day worth looking at for a profile */
S.first = p => m('first' + p.id, () => {
  let f = p.created || App.today();
  p.habits.forEach(h => { if (h.start < f) f = h.start; });
  store.monthsOf(p.id).forEach(mo => Object.keys(mo.e).forEach(k => { if (k < f) f = k; }));
  return f;
});

S.day = (p, k) => m('d' + p.id + k, () => {
  const es = store.dayEntries(p.id, k) || {};
  const r = { k, exp: 0, cr: 0, d: 0, pa: 0, mi: 0, na: 0, tracked: false, rate: null };
  for (const h of p.habits) {
    const e = es[h.id];
    if (e) r.tracked = true;
    if (!sched(h, k)) continue;
    if (e && e.s === 'n') { r.na++; continue; }
    if (isWeekly(h) && !(e && (e.s === 'd' || e.s === 'p'))) continue;   // weekly goals never lower a single day
    r.exp++; r.cr += credit(h, e);
    if (e && e.s === 'd') r.d++; else if (e && e.s === 'p') r.pa++; else r.mi++;
  }
  r.rate = r.exp ? r.cr / r.exp : null;
  return r;
});

/* does this day count in rates? */
S.counts = (ds, td) => ds.exp > 0 && (ds.tracked || (store.settings().countUntracked && ds.k < td));

S.period = (p, from, to) => m('p' + p.id + from + to, () => {
  const td = App.today();
  const r = { from, to, exp: 0, cr: 0, d: 0, pa: 0, mi: 0, na: 0, days: 0, tracked: 0, perfect: 0, series: [], rate: null };
  const start = D.max(from, S.first(p)), end = D.min(to, td);
  for (let k = from; k <= to; k = D.add(k, 1)) {
    if (k < start || k > end) { r.series.push({ k, rate: null, tracked: false, future: k > td }); continue; }
    const ds = S.day(p, k);
    const c = S.counts(ds, td);
    if (ds.exp > 0) r.days++;
    if (ds.tracked) r.tracked++;
    if (c) { r.exp += ds.exp; r.cr += ds.cr; r.d += ds.d; r.pa += ds.pa; r.mi += ds.mi; if (ds.rate >= 0.999) r.perfect++; }
    r.na += ds.na;
    r.series.push({ k, rate: c ? ds.rate : null, tracked: ds.tracked, exp: ds.exp });
  }
  r.rate = r.exp ? r.cr / r.exp : null;
  return r;
});

S.qualifies = (p, ds) => ds.exp > 0 && ds.tracked && ds.rate >= (p.goal || 60) / 100 - 1e-9;
S.streaks = p => m('s' + p.id, () => {
  const td = App.today(), f = S.first(p);
  let best = 0, run = 0, bestEnd = null;
  for (let k = f; k <= td; k = D.add(k, 1)) {
    const ds = S.day(p, k);
    if (ds.exp === 0) continue;                       // nothing scheduled: neutral
    if (S.qualifies(p, ds)) { run++; if (run > best) { best = run; bestEnd = k; } }
    else if (k !== td) run = 0;                       // today is still in progress
  }
  let cur = 0;
  for (let k = td; k >= f; k = D.add(k, -1)) {
    const ds = S.day(p, k);
    if (ds.exp === 0) continue;
    if (S.qualifies(p, ds)) cur++;
    else if (k === td) continue;
    else break;
  }
  return { cur, best, bestEnd };
});

S.habit = (p, h, from, to) => m('h' + p.id + h.id + from + to, () => {
  const td = App.today();
  const end = D.min(to, td), start = D.max(from, D.max(h.start, S.first(p)));
  const r = { exp: 0, cr: 0, d: 0, pa: 0, mi: 0, na: 0, total: 0, targetTotal: 0, rate: null, cur: 0, best: 0, weeks: 0 };
  if (isWeekly(h)) {
    const ws = store.settings().weekStart, times = Math.max(1, h.freq.times | 0);
    for (let w = D.weekStart(start, ws); w <= end; w = D.add(w, 7)) {
      let cnt = 0;
      for (let i = 0; i < 7; i++) {
        const k = D.add(w, i); if (k < start || k > end) continue;
        if (!sched(h, k)) continue;
        const e = store.entry(p.id, k, h.id);
        if (e && e.s === 'd') { cnt += 1; r.d++; } else if (e && e.s === 'p') { cnt += 0.5; r.pa++; } else if (e && e.s === 'n') r.na++;
        if (e && e.v > 0) r.total += e.v;
      }
      const inProgress = D.add(w, 6) >= td;
      if (inProgress && cnt < times) continue;
      r.weeks++; r.exp += 1; r.cr += Math.min(cnt, times) / times;
      if (cnt >= times) { r.cur++; r.best = Math.max(r.best, r.cur); } else r.cur = 0;
    }
    r.targetTotal = h.target > 0 ? h.target * times * r.weeks : 0;
    r.rate = r.exp ? r.cr / r.exp : null;
    return r;
  }
  let run = 0;
  for (let k = start; k <= end; k = D.add(k, 1)) {
    if (!sched(h, k)) continue;
    const ds = S.day(p, k);
    const e = store.entry(p.id, k, h.id);
    if (e && e.s === 'n') { r.na++; continue; }
    if (!S.counts(ds, td)) { if (k !== td) run = 0; continue; }
    r.exp++; r.cr += credit(h, e);
    if (e && e.v > 0) r.total += e.v;
    if (h.target > 0) r.targetTotal += h.target;
    if (e && e.s === 'd') { r.d++; run++; r.best = Math.max(r.best, run); }
    else { if (e && e.s === 'p') r.pa++; else r.mi++; if (k !== td) run = 0; }
  }
  // current streak for this habit, counted back from today
  let cur = 0;
  for (let k = end; k >= h.start; k = D.add(k, -1)) {
    if (!sched(h, k)) continue;
    const e = store.entry(p.id, k, h.id);
    if (e && e.s === 'n') continue;
    if (e && e.s === 'd') cur++; else if (k === td) continue; else break;
  }
  r.cur = cur;
  r.rate = r.exp ? r.cr / r.exp : null;
  return r;
});

S.categories = (p, from, to) => {
  const map = {};
  p.habits.forEach(h => {
    const hs = S.habit(p, h, from, to);
    if (!hs.exp) return;
    const c = map[h.cat] = map[h.cat] || { cat: h.cat, exp: 0, cr: 0, n: 0 };
    c.exp += hs.exp; c.cr += hs.cr; c.n++;
  });
  return Object.values(map).map(c => Object.assign(c, { rate: c.cr / c.exp })).sort((a, b) => b.rate - a.rate);
};

S.weekdays = (p, from, to) => {
  const per = Array.from({ length: 7 }, () => ({ exp: 0, cr: 0 }));
  S.period(p, from, to).series.forEach(s => {
    if (s.rate == null) return;
    const ds = S.day(p, s.k); const w = per[D.wd(s.k)]; w.exp += ds.exp; w.cr += ds.cr;
  });
  return per.map(w => w.exp ? w.cr / w.exp : null);
};

/* ---------- Demo data ---------- */
App.makeDemo = function (name, lang) {
  const td = App.today(), days = 120, start = D.add(td, -days);
  const p = { id: uid('p'), name, color: '#6b5ca5', goal: 60, habits: template(lang, start), cats: [], created: start, intention: '', demo: true };
  // make a couple of habits more varied
  p.habits[3].freq = { type: 'weekly', days: [1, 2, 3, 4, 5], n: 2, times: 2 };    // Hajah: twice a week
  p.habits[1].freq = { type: 'days', days: [1, 2, 3, 4, 5], n: 2, times: 3 };     // Awwabin: weekdays
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const base = [0.75, 0.6, 0.5, 0.5, 0.35, 0.8, 0.85, 0.7, 0.55, 0.5];
  const notesEn = ['Fajr felt peaceful today.', 'Busy day at school, but I kept my dhikr.', 'Grateful for a quiet evening of Quran.', 'Read with my daughter before sleep.', 'Hard to wake for Tahajjud, will sleep earlier.', 'A calm, focused day. Alhamdulillah.'];
  const notesKz = ['Бүгін таң намазы ерекше тыныш болды.', 'Мектепте күн қарбалас өтті, бірақ зікірді қалдырмадым.', 'Кешкі Құран оқу жанға жайлы болды.', 'Ұйқы алдында қызыммен кітап оқыдық.', 'Тәхәджудке тұру қиын болды, ертерек жатамын.', 'Тыныш, жинақы күн. Әлхамдулиллаһ.'];
  const notes = lang === 'kz' ? notesKz : notesEn;
  const months = {};
  for (let i = 0; i <= days; i++) {
    const k = D.add(start, i);
    if (k === td) continue;
    if (rnd() < 0.06) continue;                        // a few untracked days
    const trend = 0.75 + 0.3 * (i / days), wk = [0, 6].includes(D.wd(k)) ? 1.08 : 1;
    const mk = mkey(p.id, k), mo = months[mk] = months[mk] || { pid: p.id, m: k.slice(0, 7), e: {}, n: {}, u: Date.now() };
    const de = {};
    p.habits.forEach((h, j) => {
      if (!sched(h, k)) return;
      const pr = Math.min(0.97, base[j] * trend * wk), x = rnd();
      if (isWeekly(h)) { if (x < 0.32) de[h.id] = { s: 'd' }; return; }
      if (j === 4 && x > 0.93) { de[h.id] = { s: 'n' }; return; }
      if (h.kind === 'amount') {
        if (x < pr) de[h.id] = { s: 'd', v: Math.round(h.target * (1 + rnd() * 0.6)) };
        else if (x < pr + 0.15) { const v = Math.max(1, Math.round(h.target * (0.3 + rnd() * 0.5))); de[h.id] = { s: App.statusFromValue(h, v), v }; }
        else de[h.id] = { s: 'm' };
      } else {
        if (x < pr) de[h.id] = { s: 'd' }; else if (x < pr + 0.08) de[h.id] = { s: 'p' }; else de[h.id] = { s: 'm' };
      }
    });
    mo.e[k] = de;
    if (rnd() < 0.18) mo.n[k] = notes[Math.floor(rnd() * notes.length)];
  }
  store.core.profiles[p.id] = p; store.core.order.push(p.id);
  Object.assign(store.months, months);
  Object.keys(months).forEach(k => store.mark(k));
  store.core.active = p.id;
  store.saveCore('profiles');
  return p;
};

/* ---------- Import from the original Excel tracker layout ---------- */
App.parseSheetRows = function (rows) {
  // rows: array of arrays (first sheet). Find header row: first cell is a date label.
  const dateRe = /^(күні|күн|date|дата|день)$/i;
  let hr = rows.findIndex(r => r && typeof r[0] === 'string' && dateRe.test(r[0].trim()));
  if (hr < 0) hr = rows.findIndex(r => r && r.filter(c => typeof c === 'string' && c.trim()).length >= 3);
  if (hr < 0) return null;
  const head = rows[hr];
  const skipRe = /(қорытынд|summary|итог|result|барлығы)/i, noteRe = /(ескерту|note|заметк|примечан|ой)/i;
  const cols = []; let noteCol = -1;
  head.forEach((c, i) => {
    if (i === 0 || typeof c !== 'string' || !c.trim()) return;
    if (noteRe.test(c)) { noteCol = i; return; }
    if (skipRe.test(c)) return;
    cols.push({ i, name: c.trim() });
  });
  const days = [];
  for (let r = hr + 1; r < rows.length; r++) {
    const row = rows[r]; if (!row) continue;
    let k = null, c0 = row[0];
    if (c0 instanceof Date && !isNaN(c0)) k = D.key(new Date(c0.getTime() + 12 * 36e5));  // noon to dodge tz shifts
    else if (typeof c0 === 'number' && c0 > 20000 && c0 < 80000) k = D.fromUTC(Math.round((c0 - 25569) * 864e5));
    else if (typeof c0 === 'string') {
      const s = c0.trim(); let mm;
      if ((mm = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/))) k = mm[1] + '-' + pad(mm[2]) + '-' + pad(mm[3]);
      else if ((mm = s.match(/^(\d{1,2})[./](\d{1,2})[./](\d{4})/))) k = mm[3] + '-' + pad(mm[2]) + '-' + pad(mm[1]);
    }
    if (!k || !D.valid(k)) continue;
    const vals = {};
    cols.forEach(c => {
      const v = row[c.i];
      if (v == null || v === '') return;
      const s = String(v).trim().toLowerCase();
      if (/^(✓|✔|☑|v|x|\+|yes|да|иә|1|true)$/.test(s)) vals[c.name] = { s: 'd' };
      else if (/^(½|partial|жартылай|частично|0[.,]5)$/.test(s)) vals[c.name] = { s: 'p' };
      else if (/^(n\/a|na|—|-|н\/д)$/.test(s)) vals[c.name] = { s: 'n' };
      else if (/^(✗|✘|×|no|нет|жоқ|0)$/.test(s)) vals[c.name] = { s: 'm' };
      else if (!isNaN(parseFloat(s))) vals[c.name] = { num: parseFloat(s) };
    });
    const note = noteCol >= 0 && row[noteCol] != null ? String(row[noteCol]).trim() : '';
    days.push({ k, vals, note });
  }
  return { habits: cols.map(c => c.name), days, marked: days.filter(d => Object.keys(d.vals).length || d.note).length };
};

App.applyImport = function (p, parsed) {
  const norm = s => s.toLowerCase().replace(/\s+/g, ' ').trim();
  const byName = {}; p.habits.forEach(h => byName[norm(h.name)] = h);
  let created = 0, filled = 0;
  const firstDay = parsed.days.reduce((a, d) => (Object.keys(d.vals).length && d.k < a ? d.k : a), App.today());
  parsed.habits.forEach(n => {
    if (!byName[norm(n)]) { const h = newHabit({ name: n, start: firstDay }); p.habits.push(h); byName[norm(n)] = h; created++; }
    else if (byName[norm(n)].start > firstDay) byName[norm(n)].start = firstDay;
  });
  parsed.days.forEach(d => {
    Object.entries(d.vals).forEach(([n, v]) => {
      const h = byName[norm(n)];
      let val;
      if (v.num != null) val = h.kind === 'amount' ? { s: App.statusFromValue(h, v.num), v: v.num } : { s: v.num > 0 ? 'd' : 'm' };
      else val = v;
      const mo = month(p.id, d.k, true); (mo.e[d.k] = mo.e[d.k] || {})[h.id] = val; mo.u = Date.now(); store.mark(mkey(p.id, d.k)); filled++;
    });
    if (d.note) { const mo = month(p.id, d.k, true); mo.n[d.k] = d.note; mo.u = Date.now(); store.mark(mkey(p.id, d.k)); }
  });
  store.saveCore('import');
  return { created, filled };
};
})();
