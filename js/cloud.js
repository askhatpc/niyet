/* cloud.js — sign-in with Google and sync through Firebase (Firestore).
   It provides the same small storage interface the tracker already uses
   (collection / doc / set / delete / get / onSnapshot), so core.js needs no
   Firebase-specific code. Each person's data lives at users/<uid>/docs/* and
   the database rules let only that signed-in person read or write it. */
window.App = window.App || {};
(() => {
'use strict';
const CFG = {
  apiKey: 'AIzaSyAoJ6LGqbeXrkNuSjIm8LoPWUdlwC6TNZs',
  authDomain: 'niyet-tracker-1070c.firebaseapp.com',
  projectId: 'niyet-tracker-1070c',
  storageBucket: 'niyet-tracker-1070c.firebasestorage.app',
  messagingSenderId: '4681649378',
  appId: '1:4681649378:web:761935037d07e2564ee2bb'
};
const V = '10.12.5', BASE = `https://www.gstatic.com/firebasejs/${V}/`;
let readyP = null, auth = null, fs = null, user = null, failed = false;

const load = src => new Promise((res, rej) => { const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = rej; document.head.appendChild(s); });
function init() {
  if (readyP) return readyP;
  readyP = (async () => {
    try {
      await load(BASE + 'firebase-app-compat.js');
      await Promise.all([load(BASE + 'firebase-auth-compat.js'), load(BASE + 'firebase-firestore-compat.js')]);
      firebase.initializeApp(CFG);
      auth = firebase.auth(); fs = firebase.firestore();
      user = await new Promise(r => { const un = auth.onAuthStateChanged(u => { un(); r(u); }); });
    } catch (e) { failed = true; console.warn('cloud unavailable', e); }
  })();
  return readyP;
}
const mapErr = e => {
  const c = e && e.code || '';
  const code = c.includes('permission-denied') || c.includes('unauthenticated') ? 'revoked'
    : c.includes('resource-exhausted') ? 'quota_exceeded'
    : c.includes('invalid-argument') ? 'invalid_argument' : 'unavailable';
  throw { code, message: String(e && e.message || e) };
};
const wrap = d => ({ id: d.id, exists: d.exists, data: () => d.data(), metadata: { fromCache: d.metadata.fromCache, hasPendingWrites: d.metadata.hasPendingWrites } });
function dbApi() {
  return {
    collection(path) {
      const m = /^data\/users\/([^/]+)$/.exec(path);
      if (!m || !user || m[1] !== user.uid) throw new TypeError('bad path');
      const ref = fs.collection('users').doc(user.uid).collection('docs');
      return {
        async get() { try { const s = await ref.get(); return { docs: s.docs.map(wrap), size: s.size, empty: s.empty }; } catch (e) { mapErr(e); } },
        onSnapshot(next, err) {
          return ref.onSnapshot(s => next({ docs: s.docs.map(wrap), docChanges: () => s.docChanges().map(c => ({ type: c.type, doc: wrap(c.doc) })) }),
            e => { if (err) err({ code: 'unavailable', message: String(e) }); });
        },
        doc(id) {
          const d = ref.doc(id);
          return { id, set: b => d.set(b).catch(mapErr), delete: () => d.delete().catch(mapErr), get: async () => wrap(await d.get()) };
        }
      };
    }
  };
}
// The tracker asks for capabilities through window.claude.use(); answer here when not running inside Claude.
if (!window.claude) {
  window.claude = {
    async use(name) {
      await init();
      if (failed || !user) return null;
      if (name === 'db') return dbApi();
      if (name === 'user') return { id: async () => user.uid };
      return null;
    }
  };
}
App.cloud = {
  ready: init,
  user: () => user,
  failed: () => failed,
  async signIn() {
    await init(); if (failed) throw new Error('unavailable');
    const p = new firebase.auth.GoogleAuthProvider(); p.setCustomParameters({ prompt: 'select_account' });
    try { await auth.signInWithPopup(p); }
    catch (e) { if (e && (e.code === 'auth/popup-blocked' || e.code === 'auth/operation-not-supported-in-this-environment')) { await auth.signInWithRedirect(p); return; } throw e; }
    location.reload();
  },
  async signOut() { await init(); if (auth) await auth.signOut(); location.reload(); }
};
})();
