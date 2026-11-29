/* ui-security.js — lock screen, profile & admin passwords, profile management, auto-lock */
(() => {
'use strict';
const { store, stats: S, crypto: C } = App;
const UI = App.UI, ui = UI.state, t = UI.t, esc = UI.esc, I = UI.icon, $ = UI.$, $$ = UI.$$, A = UI.A;
const MINPW = 4;

const av = x => `<span class="av" style="--pc:${esc(x.color)}">${esc((x.name || '?').trim().charAt(0).toUpperCase())}</span>`;
const busy = (btn, on) => { if (!btn) return; btn.disabled = on; if (on) { btn.dataset.l = btn.textContent; btn.textContent = t('pleaseWait'); } else if (btn.dataset.l) btn.textContent = btn.dataset.l; };
function checkNewPw(f, a, b) {
  const p1 = f[a].value, p2 = b ? f[b].value : p1;
  const err = (k, m) => { const el = $(`[data-err="${k}"]`, f); if (el) el.textContent = m; };
  if (p1.length < MINPW) { err(a, t('ePwShort', { n: MINPW })); return null; }
  if (b && p1 !== p2) { err(b, t('ePwMatch')); return null; }
  return p1;
}
const clearErr = f => $$('.err', f).forEach(e => e.textContent = '');

/* ---------- LOCK SCREEN ---------- */
let fails = 0, waitUntil = 0;
UI.vLock = () => {
  const ps = store.profiles();
  const sel = ps.find(x => x.id === ui.lockSel) || (ps.length === 1 ? ps[0] : null);
  return `<section class="page lock">
    <div class="lock-card card">
      <div class="welcome-fig sm">${UI.star(0.62, { label: '' })}</div>
      <h1>${esc(t('lockT'))}</h1>
      <p class="muted">${esc(t('lockB'))}</p>
      <div class="plist lock-list">${ps.map(x => `<button class="prow ${sel && sel.id === x.id ? 'on' : ''}" data-act="lockPick" data-id="${x.id}" aria-pressed="${!!(sel && sel.id === x.id)}">${av(x)}<span>${esc(x.name)}</span>${store.isProt(x) ? I('lock') : `<em class="tag">${esc(x.demo ? t('demoTag') : t('noPw'))}</em>`}</button>`).join('')}</div>
      ${sel && store.isProt(sel) ? `<form id="unlockF" class="wf">
        <input type="text" name="username" value="${esc(sel.name)}" autocomplete="username" hidden>
        ${UI.pwField('pw', t('passwordFor', { n: sel.name }), { ac: 'current-password' })}
        <button class="btn primary wide">${I('lock')}${esc(t('unlock'))}</button>
        <details class="forgot"><summary>${esc(t('forgotPw'))}</summary><p class="muted small">${esc(t('forgotPwB'))}</p></details>
      </form>` : ''}
      <div class="row center"><button class="btn ghost" data-act="addProfile">${I('plus')}${esc(t('addProfile'))}</button>${store.hasAdmin() ? `<button class="btn ghost" data-act="adminOpen">${I('shield')}${esc(t('adminConsole'))}</button>` : ''}</div>
      ${UI.cloudBox()}
      ${UI.langSeg()}
      <p class="muted small">${I('shield', 'ic-s')}${esc(t('lockNote'))}</p>
    </div></section>`;
};
UI.afterLock = () => {
  const f = $('#unlockF'); if (!f) return;
  setTimeout(() => f.pw.focus(), 50);
  f.onsubmit = async e => {
    e.preventDefault(); clearErr(f);
    const sel = store.profiles().find(x => x.id === ui.lockSel) || store.profiles()[0];
    if (Date.now() < waitUntil) { $('[data-err=pw]', f).textContent = t('waitTry', { s: Math.ceil((waitUntil - Date.now()) / 1000) }); return; }
    const btn = $('button.primary', f); busy(btn, true);
    const ok = await store.unlock(sel.id, f.pw.value);
    busy(btn, false);
    if (!ok) { fails++; if (fails >= 5) { waitUntil = Date.now() + 30000; fails = 0; } $('[data-err=pw]', f).textContent = t('ePwWrong'); f.pw.select(); return; }
    fails = 0; ui.date = App.today(); lastAct = Date.now();
    if (location.hash !== '#today') location.hash = 'today'; else UI.render();
  };
};
async function goLock(sel) {
  UI.flushNote(); if (UI.closeModal) UI.closeModal();
  await store.lockAll();
  ui.lockSel = sel || store.core.active;
  store.core.active = null; store.saveCore('lock');
  UI.render();
}
UI.goLock = goLock;
A.lockNow = () => goLock(store.core.active);
A.lockPick = async el => {
  const x = store.profile(el.dataset.id); if (!x) return;
  ui.lockSel = x.id;
  if (!store.isProt(x)) { await store.unlock(x.id); ui.date = App.today(); location.hash = 'today'; UI.render(); return; }
  UI.render();
};
A.switchProfile = el => goLock(el.dataset.id);
A.profileMenu = () => {
  const p = store.activeProfile();
  UI.modal(`<h2 id="dlgT">${esc(t('switchProfile'))}</h2><div class="plist">${store.profiles().map(x => `<button class="prow ${p && x.id === p.id ? 'on' : ''}" data-pick="${x.id}">${av(x)}<span>${esc(x.name)}</span>${p && x.id === p.id ? I('check') : store.isProt(x) ? I('lock') : ''}</button>`).join('')}</div>
    <div class="dlg-foot"><button class="btn ghost" data-close>${esc(t('close'))}</button><button class="btn soft" id="pmLock">${I('lock')}${esc(t('lockNow'))}</button></div>`, {
    onMount(dlg, close) {
      $$('[data-pick]', dlg).forEach(b => b.onclick = () => { close(); if (p && b.dataset.pick === p.id) return; goLock(b.dataset.pick); });
      $('#pmLock', dlg).onclick = () => { close(); goLock(store.core.active); };
    }
  });
};

/* ---------- WELCOME (first run) ---------- */
UI.vWelcome = () => `<section class="page welcome">
  <div class="welcome-card card">
    <div class="welcome-fig">${UI.star(0.68)}</div>
    <h1>${esc(t('welcomeT'))}</h1>
    <p class="muted">${esc(t('welcomeB'))}</p>
    ${UI.langSeg()}
    ${C.ok ? '' : `<p class="err">${esc(t('noCrypto'))}</p>`}
    ${UI.cloudBox()}
    <form id="wf" class="wf" novalidate>
      <label class="fld"><span>${esc(t('yourName'))} *</span><input name="name" maxlength="40" required autocomplete="username" placeholder="${esc(t('yourNamePh'))}"><em class="err" data-err="name"></em></label>
      ${UI.pwField('pw', t('profilePw'), { note: t('profilePwNote') + ' ' + t('adminSees') })}
      ${UI.pwField('pw2', t('repeatPw'))}
      <div class="seg wide col"><label><input type="radio" name="start" value="tpl" checked><span>${esc(t('startTpl'))}</span></label><label><input type="radio" name="start" value="empty"><span>${esc(t('startEmpty'))}</span></label></div>
      <button class="btn primary wide" ${C.ok ? '' : 'disabled'}>${esc(t('begin'))}</button>
    </form>
    <div class="or"><span>${esc(t('or'))}</span></div>
    <div class="row center"><button class="btn soft" data-act="demo">${I('sparkle')}${esc(t('exploreDemo'))}</button><label class="btn ghost file">${I('upload')}${esc(t('restoreBackup'))}<input type="file" accept=".json,application/json" data-in="restore" hidden></label></div>
  </div></section>`;
UI.afterWelcome = () => {
  const f = $('#wf'); if (!f) return;
  f.onsubmit = async e => {
    e.preventDefault(); clearErr(f);
    const name = f.name.value.trim();
    if (!name) { $('[data-err=name]', f).textContent = t('eName'); return; }
    const pw = checkNewPw(f, 'pw', 'pw2'); if (!pw) return;
    const btn = $('button.primary', f); busy(btn, true);
    UI.quiet = true;
    try { await createProfile({ name, habits: f.start.value === 'tpl' ? App.template(App.i18n.lang()) : [] }, pw); await store.ensureAdmin(); }
    finally { UI.quiet = false; }
    ui.date = App.today(); location.hash = 'today'; UI.render();
  };
};
async function createProfile(vals, pw) {
  await store.lockAll();
  return store.createProtected(vals, pw);
}

/* ---------- PROFILES ---------- */
UI.vProfiles = (p) => {
  const ps = store.profiles(), td = App.today();
  return `<section class="page profs">
    <div class="page-h"><div><h1>${esc(t('nav_profiles'))}</h1><p class="muted">${esc(t('profSub'))}</p></div><button class="btn primary" data-act="addProfile">${I('plus')}${esc(t('addProfile'))}</button></div>
    <div class="pgrid">${ps.map(x => {
      const on = x.id === p.id;
      if (!on) return `<article class="card prof"><header>${av(x).replace('class="av"', 'class="av lg"')}<div><h2>${esc(x.name)}</h2><p class="muted small">${I(store.isProt(x) ? 'lock' : 'info', 'ic-s')}${esc(store.isProt(x) ? t('privateProfile') : x.demo ? t('demoTag') : t('noPw'))}</p></div></header>
        <div class="row"><button class="btn primary" data-act="switchProfile" data-id="${x.id}">${esc(t('switchTo'))}</button><button class="btn ghost" data-act="delProfile" data-id="${x.id}">${I('trash')}${esc(t('delete'))}</button></div></article>`;
      const all = S.period(x, S.first(x), td), st = S.streaks(x);
      return `<article class="card prof on">
        <header>${av(x).replace('class="av"', 'class="av lg"')}<div><h2>${esc(x.name)}</h2><p class="muted small">${esc(t('activeProfile'))} · ${I(store.isProt(x) ? 'lock' : 'info', 'ic-s')}${esc(store.isProt(x) ? t('pwProtected') : t('noPw'))}</p></div></header>
        <dl class="kv sm"><div><dt>${esc(t('nav_habits'))}</dt><dd>${x.habits.filter(h => h.active).length}</dd></div><div><dt>${esc(t('daysWithRecords'))}</dt><dd>${all.tracked}</dd></div><div><dt>${esc(t('tOverall'))}</dt><dd>${UI.pct(all.rate)}</dd></div><div><dt>${esc(t('tStreak'))}</dt><dd>${st.cur}</dd></div><div><dt>${esc(t('dailyGoal'))}</dt><dd>${x.goal || 60}%</dd></div></dl>
        <div class="row"><button class="btn soft" data-act="editProfile" data-id="${x.id}">${I('edit')}${esc(t('edit'))}</button><button class="btn soft" data-act="setPw">${I('lock')}${esc(store.isProt(x) ? t('changePw') : t('setPassword'))}</button><button class="btn ghost" data-act="delProfile" data-id="${x.id}">${I('trash')}${esc(t('delete'))}</button></div>
      </article>`;
    }).join('')}</div>
    <p class="muted small">${I('shield', 'ic-s')}${esc(t('profPrivacy'))}</p>
    ${ps.some(x => x.demo) ? '' : `<div class="card demo"><div><h2>${esc(t('demoT'))}</h2><p class="muted">${esc(t('demoB'))}</p></div><button class="btn soft" data-act="demo">${I('sparkle')}${esc(t('addDemo'))}</button></div>`}
  </section>`;
};

UI.profileForm = (x) => {
  const isNew = !x;
  const v = x ? Object.assign({}, x) : { name: '', color: App.COLORS[store.profiles().length % App.COLORS.length], goal: 60, intention: '' };
  UI.modal(`<form id="pf" novalidate><h2 id="dlgT">${esc(isNew ? t('addProfile') : t('editProfile'))}</h2>
    <label class="fld"><span>${esc(t('fName'))} *</span><input name="name" maxlength="40" value="${esc(v.name)}" required autocomplete="username"><em class="err" data-err="name"></em></label>
    ${isNew ? UI.pwField('pw', t('profilePw'), { note: t('profilePwNote') + ' ' + t('adminSees') }) + UI.pwField('pw2', t('repeatPw')) : ''}
    <fieldset class="fld"><legend>${esc(t('fColor'))}</legend><div class="colpick">${App.COLORS.map(k => `<label><input type="radio" name="color" value="${k}" ${k === v.color ? 'checked' : ''}><span style="background:${k}"></span></label>`).join('')}</div></fieldset>
    <label class="fld"><span>${esc(t('dailyGoal'))}: <b id="gv">${v.goal}%</b></span><input type="range" name="goal" min="10" max="100" step="5" value="${v.goal}"><small class="muted">${esc(t('goalNote'))}</small></label>
    <label class="fld"><span>${esc(t('myIntention'))}</span><textarea name="intention" rows="2" maxlength="300" placeholder="${esc(t('intentionPh'))}">${esc(v.intention || '')}</textarea></label>
    ${isNew ? `<fieldset class="fld"><legend>${esc(t('startWith'))}</legend><div class="seg wide col"><label><input type="radio" name="start" value="tpl" checked><span>${esc(t('startTpl'))}</span></label><label><input type="radio" name="start" value="empty"><span>${esc(t('startEmpty'))}</span></label></div></fieldset>` : ''}
    <div class="dlg-foot"><button type="button" class="btn ghost" data-close>${esc(t('cancel'))}</button><button class="btn primary">${esc(isNew ? t('create') : t('save'))}</button></div></form>`, {
    onMount(dlg, close) {
      const f = $('#pf', dlg);
      f.goal.oninput = () => $('#gv', dlg).textContent = f.goal.value + '%';
      f.onsubmit = async e => {
        e.preventDefault(); clearErr(f); const n = f.name.value.trim();
        if (!n) { $('[data-err=name]', f).textContent = t('eName'); return; }
        const vals = { name: n, color: f.color.value || v.color, goal: Number(f.goal.value), intention: f.intention.value.trim() };
        if (isNew) {
          const pw = checkNewPw(f, 'pw', 'pw2'); if (!pw) return;
          busy($('button.primary', f), true);
          UI.flushNote();
          UI.quiet = true;
          try { await createProfile(Object.assign(vals, { habits: f.start.value === 'tpl' ? App.template(App.i18n.lang()) : [] }), pw); } finally { UI.quiet = false; }
          close(); ui.date = App.today(); location.hash = 'today'; UI.render(); UI.toast(t('profileCreated'));
        } else { Object.assign(x, vals); store.saveCore('profiles'); close(); UI.toast(t('saved')); }
      };
    }
  });
};
A.addProfile = () => UI.profileForm(null);
A.editProfile = el => { const x = store.profile(el.dataset.id); if (x && !store.isLocked(x)) UI.profileForm(x); };

/* set / change the open profile's password */
A.setPw = () => {
  const p = store.activeProfile(); if (!p) return;
  const has = store.isProt(p);
  UI.modal(`<form id="spf" novalidate><h2 id="dlgT">${esc(has ? t('changePw') : t('setPassword'))}</h2><p class="muted small">${esc(t('profilePwNote'))}</p>
    <input type="text" name="username" value="${esc(p.name)}" autocomplete="username" hidden>
    ${has ? UI.pwField('cur', t('currentPw'), { ac: 'current-password' }) : ''}${UI.pwField('pw', t('newPw'))}${UI.pwField('pw2', t('repeatPw'))}
    <div class="dlg-foot"><button type="button" class="btn ghost" data-close>${esc(t('cancel'))}</button><button class="btn primary">${esc(t('save'))}</button></div></form>`, {
    onMount(dlg, close) {
      const f = $('#spf', dlg);
      f.onsubmit = async e => {
        e.preventDefault(); clearErr(f);
        const pw = checkNewPw(f, 'pw', 'pw2'); if (!pw) return;
        const btn = $('button.primary', f); busy(btn, true);
        if (has && !await store.checkPassword(p.id, f.cur.value)) { busy(btn, false); $('[data-err=cur]', f).textContent = t('ePwWrong'); return; }
        await store.setPassword(p.id, pw); close(); UI.toast(t('pwSaved')); UI.render();
      };
    }
  });
};

/* admin password */
A.setAdmin = () => {
  const has = store.hasAdmin();
  UI.modal(`<form id="saf" novalidate><h2 id="dlgT">${esc(has ? t('changeAdmin') : t('setAdmin'))}</h2><p class="muted small">${esc(t('adminPwNote'))}</p>
    <input type="text" name="username" value="admin" autocomplete="username" hidden>
    ${has ? UI.pwField('cur', t('currentAdmin'), { ac: 'current-password' }) : ''}${UI.pwField('pw', t('newPw'))}${UI.pwField('pw2', t('repeatPw'))}
    <div class="dlg-foot"><button type="button" class="btn ghost" data-close>${esc(t('cancel'))}</button><button class="btn primary">${esc(t('save'))}</button></div></form>`, {
    onMount(dlg, close) {
      const f = $('#saf', dlg);
      f.onsubmit = async e => {
        e.preventDefault(); clearErr(f);
        const pw = checkNewPw(f, 'pw', 'pw2'); if (!pw) return;
        const btn = $('button.primary', f); busy(btn, true);
        if (has && !await store.checkAdmin(f.cur.value)) { busy(btn, false); $('[data-err=cur]', f).textContent = t('ePwWrong'); return; }
        await store.setAdmin(pw, has ? f.cur.value : null); close(); UI.toast(t('adminSaved')); if (ui.admin) UI.render();
      };
    }
  });
};
/* ask for the admin password before a far-reaching action */
UI.adminGate = (title, body, okLabel) => new Promise(res => {
  let done = false;
  if (!store.hasAdmin()) {
    UI.modal(`<h2 id="dlgT">${esc(title)}</h2><p class="muted">${esc(t('needAdminFirst'))}</p><div class="dlg-foot"><button class="btn ghost" data-close>${esc(t('cancel'))}</button><button class="btn primary" id="goAd">${esc(t('setAdmin'))}</button></div>`,
      { onMount(dlg, close) { $('#goAd', dlg).onclick = () => { close(); A.setAdmin(); }; }, onClose() { res(false); } });
    return;
  }
  UI.modal(`<form id="agf" novalidate><h2 id="dlgT">${esc(title)}</h2><p class="muted">${esc(body)}</p>
    <input type="text" name="username" value="admin" autocomplete="username" hidden>
    ${UI.pwField('pw', t('adminPw'), { ac: 'current-password' })}
    <div class="dlg-foot"><button type="button" class="btn ghost" data-close>${esc(t('cancel'))}</button><button class="btn danger">${esc(okLabel)}</button></div></form>`, {
    onMount(dlg, close) {
      const f = $('#agf', dlg);
      f.onsubmit = async e => {
        e.preventDefault(); clearErr(f);
        const btn = $('button.danger', f); busy(btn, true);
        if (!await store.checkAdmin(f.pw.value)) { busy(btn, false); $('[data-err=pw]', f).textContent = t('ePwWrong'); return; }
        done = true; close(); res(true);
      };
    }, onClose() { if (!done) res(false); }
  });
});

A.delProfile = el => {
  const x = store.profile(el.dataset.id); if (!x) return;
  const prot = store.isProt(x), adm = store.hasAdmin();
  if (!prot && !adm) {
    UI.confirm(t('delProfT', { n: x.name }), t('delProfB'), { danger: true, ok: t('delete'), typeText: x.name.trim() }).then(ok => { if (ok) finishDelete(x); });
    return;
  }
  UI.modal(`<form id="dpf" novalidate><h2 id="dlgT">${esc(t('delProfT', { n: x.name }))}</h2><p class="muted">${esc(t('delProfB'))}</p>
    ${UI.pwField('pw', prot && adm ? t('pwOrAdmin') : prot ? t('passwordFor', { n: x.name }) : t('adminPw'), { ac: 'current-password' })}
    <div class="dlg-foot"><button type="button" class="btn ghost" data-close>${esc(t('cancel'))}</button><button class="btn danger">${esc(t('delete'))}</button></div></form>`, {
    onMount(dlg, close) {
      const f = $('#dpf', dlg);
      f.onsubmit = async e => {
        e.preventDefault(); clearErr(f);
        const btn = $('button.danger', f); busy(btn, true);
        const ok = (adm && await store.checkAdmin(f.pw.value)) || (prot && await store.checkPassword(x.id, f.pw.value));
        if (!ok) { busy(btn, false); $('[data-err=pw]', f).textContent = t('ePwWrong'); return; }
        close(); finishDelete(x);
      };
    }
  });
};
function finishDelete(x) {
  const wasActive = store.core.active === x.id;
  store.deleteProfile(x.id); UI.toast(t('profileDeleted'));
  if (wasActive || !store.activeProfile()) { ui.lockSel = null; UI.render(); }
}

A.resetAll = async () => {
  if (!await UI.adminGate(t('resetAll'), t('resetAllB'), t('reset'))) return;
  store.resetAll(); ui.lockSel = null; location.hash = 'today'; UI.render(); UI.toast(t('resetDone'));
};
A.demo = async () => {
  UI.flushNote(); await store.lockAll();
  const p = App.makeDemo(t('demoName'), App.i18n.lang());
  await store.ensureAdmin();
  location.hash = 'dashboard'; UI.render(); UI.toast(t('demoAdded', { n: p.name }));
};
A.clearData = async () => {
  const p = store.activeProfile(); if (!p) return;
  if (!await UI.confirm(t('clearData', { n: p.name }), t('clearDataB'), { danger: true, ok: t('clear'), typeText: p.name.trim() })) return;
  store.clearProfileData(p.id); UI.toast(t('cleared'));
};

/* ---------- settings card ---------- */
UI.securityCard = (p) => {
  const s = store.settings();
  return `<div class="card"><h2>${esc(t('security'))}</h2>
    <div class="pref"><div><b>${esc(t('profilePw'))} · ${esc(p.name)}</b><p class="muted small">${esc(store.isProt(p) ? t('pwProtectedB') : t('noPwB'))}</p></div><button class="btn soft" data-act="setPw">${esc(store.isProt(p) ? t('changePw') : t('setPassword'))}</button></div>
    <div class="pref"><div><b>${esc(t('adminPw'))}</b><p class="muted small">${esc(store.hasAdmin() ? t('adminSetB') : t('adminNoneB'))}</p></div><button class="btn soft" data-act="setAdmin">${esc(store.hasAdmin() ? t('changeAdmin') : t('setAdmin'))}</button></div>
    <div class="pref"><div><b>${esc(t('autoLock'))}</b><p class="muted small">${esc(t('autoLockB'))}</p></div><select data-in="autoLock" aria-label="${esc(t('autoLock'))}">${[0, 1, 5, 10, 30, 60].map(m => `<option value="${m}" ${Number(s.autoLock) === m ? 'selected' : ''}>${m ? esc(t('nMin', { n: m })) : esc(t('never'))}</option>`).join('')}</select></div>
    <div class="pref"><div><b>${esc(t('lockNow'))}</b><p class="muted small">${esc(t('privacyNote'))}</p></div><button class="btn soft" data-act="lockNow">${I('lock')}${esc(t('lockNow'))}</button></div>
  </div>`;
};
UI.IN.autoLock = (el, ev) => { if (ev.type === 'change') store.setSetting('autoLock', Number(el.value)); };

/* ---------- auto-lock after inactivity ---------- */
let lastAct = Date.now(), hiddenAt = 0;
['pointerdown', 'keydown', 'touchstart', 'wheel'].forEach(ev => document.addEventListener(ev, () => { lastAct = Date.now(); }, { passive: true }));
const shouldLock = () => { const p = store.activeProfile(); return p && store.isProt(p) && Number(store.settings().autoLock) > 0; };
const limit = () => Number(store.settings().autoLock) * 60000;
setInterval(() => { if (shouldLock() && Date.now() - lastAct > limit()) goLock(store.core.active); }, 15000);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) hiddenAt = Date.now();
  else if (hiddenAt && shouldLock() && Date.now() - hiddenAt > limit()) goLock(store.core.active);
});
})();

/* ---------- Google sign-in for sync (only on the standalone site) ---------- */
(() => {
const UI = App.UI, t = UI.t, esc = UI.esc, I = UI.icon, A = UI.A;
UI.cloudBox = () => {
  const c = App.cloud; if (!c) return '';
  const u = c.user();
  if (u) return `<p class="muted small cloud-line">${I('cloud', 'ic-s')}${esc(t('signedInAs', { e: u.email || u.displayName || '' }))}</p>`;
  return `<div class="cloud-box"><p class="small">${esc(t('haveAccount'))}</p><button class="btn soft wide" data-act="cloudIn">${I('cloud')}${esc(t('signInGoogle'))}</button></div>`;
};
UI.cloudPref = () => {
  const c = App.cloud; if (!c) return '';
  const u = c.user();
  return u ? `<div class="pref"><div><b>${esc(t('signedInAs', { e: u.email || '' }))}</b></div><button class="btn ghost" data-act="cloudOut">${esc(t('signOut'))}</button></div>`
    : `<div class="pref"><div><b>${esc(t('signInGoogle'))}</b><p class="muted small">${esc(t('syncLocalWeb'))}</p></div><button class="btn primary" data-act="cloudIn">${I('cloud')}${esc(t('signIn'))}</button></div>`;
};
A.cloudIn = async el => {
  if (el) el.disabled = true;
  try { UI.flushNote && UI.flushNote(); await App.store.persist(); await App.cloud.signIn(); }
  catch (e) { if (el) el.disabled = false; if (!(e && e.code === 'auth/popup-closed-by-user')) UI.toast(t('signInFail')); }
};
A.cloudOut = async () => {
  if (!await UI.confirm(t('signOutT'), t('signOutB'), { ok: t('signOut') })) return;
  await App.store.persist();
  try { localStorage.removeItem('nur-tracker.v1'); } catch (e) { }
  await App.cloud.signOut();
};
})();
