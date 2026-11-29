/* ui-admin.js — admin console: every profile's activity, new passwords, deletion */
(() => {
'use strict';
const { D, store, stats: S } = App;
const UI = App.UI, ui = UI.state, t = UI.t, esc = UI.esc, I = UI.icon, $ = UI.$, A = UI.A;
const av = x => `<span class="av lg" style="--pc:${esc(x.color)}">${esc((x.name || '?').trim().charAt(0).toUpperCase())}</span>`;
const busy = (btn, on) => { if (!btn) return; btn.disabled = on; if (on) { btn.dataset.l = btn.textContent; btn.textContent = t('pleaseWait'); } else if (btn.dataset.l) btn.textContent = btn.dataset.l; };

/* ---------- open / close ---------- */
A.adminOpen = () => {
  UI.modal(`<form id="aof" novalidate><h2 id="dlgT">${I('shield')} ${esc(t('adminConsole'))}</h2><p class="muted">${esc(t('adminLoginB'))}</p>
    <label class="fld"><span>${esc(t('loginName'))} *</span><input name="user" autocomplete="username" autocapitalize="none" spellcheck="false" maxlength="40" required></label>
    ${UI.pwField('pw', t('adminPw'), { ac: 'current-password' })}
    <div class="dlg-foot"><button type="button" class="btn ghost" data-close>${esc(t('cancel'))}</button><button class="btn primary">${esc(t('adminLogin'))}</button></div></form>`, {
    onMount(dlg, close) {
      const f = $('#aof', dlg);
      f.onsubmit = async e => {
        e.preventDefault(); $('[data-err=pw]', f).textContent = '';
        const btn = $('button.primary', f); busy(btn, true);
        const ok = await store.adminLogin(f.pw.value, f.user.value);
        busy(btn, false);
        if (!ok) { $('[data-err=pw]', f).textContent = t('eLogin'); f.pw.select(); return; }
        close(); ui.admin = true; ui.consoleData = null; adminAct = Date.now(); UI.render();
      };
    }
  });
};
A.adminExit = () => { store.adminLogout(); ui.admin = false; ui.consoleData = null; if (UI.closeModal) UI.closeModal(); UI.render(); };

/* ---------- gather activity (decrypts each linked profile in memory only) ---------- */
async function load() {
  const td = App.today(), rows = [];
  for (const P of store.profiles()) {
    const r = { id: P.id, name: P.name, color: P.color, demo: !!P.demo, status: !store.isProt(P) ? 'none' : store.adminCanRead(P) ? 'pw' : 'legacy' };
    if (r.status !== 'legacy') {
      let view = null;
      try { view = await store.adminView(P.id); } catch (e) { view = null; r.status = 'legacy'; }
      if (view) store.withView(view, p => {
        r.demo = !!p.demo;
        let last = null, notes = 0;
        Object.values(view.months).forEach(m => { Object.keys(m.e || {}).forEach(k => { if (Object.keys(m.e[k]).length && (!last || k > last)) last = k; }); notes += Object.keys(m.n || {}).length; });
        const a30 = D.add(td, -29), p30 = S.period(p, a30, td), st = S.streaks(p);
        Object.assign(r, {
          last, notes, goal: p.goal || 60, created: S.first(p),
          c7: S.period(p, D.add(td, -6), td).rate, c30: p30.rate, days30: p30.tracked, all: S.period(p, S.first(p), td).rate,
          cur: st.cur, best: st.best, habits: p.habits.filter(h => h.active).length,
          strip: S.period(p, D.add(td, -13), td).series.map(s => ({ k: s.k, rate: s.rate, tracked: s.tracked, exp: s.exp })),
          hab: p.habits.filter(h => h.active).map(h => ({ label: h.name, icon: h.icon, color: h.color, rate: S.habit(p, h, a30, td).rate }))
        });
      });
    }
    rows.push(r);
  }
  return rows;
}
const ago = k => { if (!k) return t('noActivity'); const d = D.diff(k, App.today()); return d <= 0 ? t('todayW') : d === 1 ? t('yesterdayW') : t('daysAgo', { n: d }); };

UI.vConsole = () => {
  const rows = ui.consoleData, td = App.today();
  const head = `<header class="con-top"><div class="brand">${UI.star(0.62, { cls: 'logo', label: '' })}<span><b>${esc(t('adminConsole'))}</b><small>${esc(t('appName'))}</small></span></div>
    <div class="row"><div class="sync-slot">${UI.statusHTML()}</div>${UI.langSeg()}<button class="btn ghost" data-act="setAdmin">${I('lock')}${esc(t('changeAdmin'))}</button><button class="btn primary" data-act="adminExit">${esc(t('exitConsole'))}</button></div></header>`;
  if (!rows) return `<section class="page console">${head}<div class="empty card">${I('shield')}<p>${esc(t('loadingConsole'))}</p></div></section>`;
  const active7 = rows.filter(r => r.last && D.diff(r.last, td) < 7).length;
  const prot = rows.filter(r => r.status !== 'none').length;
  return `<section class="page console">${head}
    ${store.core.admin && store.core.admin.isDefault ? `<div class="privacy card">${I('shield')}<div><b>${esc(t('defaultAdminT'))}</b><p class="muted small">${esc(t('defaultAdminB'))}</p></div><button class="btn primary" data-act="setAdmin">${esc(t('changeAdmin'))}</button></div>` : ''}
    <p class="muted">${esc(t('consoleSub'))}</p>
    <div class="tiles row4">
      <div class="tile card"><span class="tile-l">${esc(t('nav_profiles'))}</span><b class="tile-v">${rows.length}</b></div>
      <div class="tile card"><span class="tile-l">${esc(t('activeWeek'))}</span><b class="tile-v">${active7}</b></div>
      <div class="tile card"><span class="tile-l">${esc(t('withPw'))}</span><b class="tile-v">${prot}<small>/${rows.length}</small></b></div>
      <div class="tile card"><span class="tile-l">${esc(t('avg30'))}</span><b class="tile-v">${UI.pct(avg(rows.map(r => r.c30)))}</b></div>
    </div>
    ${rows.length ? `<div class="con-grid">${rows.map(card).join('')}</div>` : `<div class="empty card"><p>${esc(t('noProfilesYet'))}</p></div>`}
    <div class="card danger-zone"><h2>${esc(t('dangerZone'))}</h2>
      <div class="pref"><div><b>${esc(t('resetAll'))}</b><p class="muted small">${esc(t('resetAllB'))}</p></div><button class="btn danger" data-act="conReset">${esc(t('reset'))}</button></div></div>
  </section>`;
};
function avg(a) { const v = a.filter(x => x != null); return v.length ? v.reduce((s, x) => s + x, 0) / v.length : null; }
function card(r) {
  const tag = { pw: ['lock', t('st_pw')], none: ['info', t('st_none')], legacy: ['info', t('st_legacy')] }[r.status];
  const head = `<header>${av(r)}<div><h2>${esc(r.name)}</h2><p class="muted small">${I(tag[0], 'ic-s')}${esc(tag[1])}${r.demo ? ' · ' + esc(t('demoTag')) : ''}</p></div></header>`;
  const acts = `<div class="row">${r.status !== 'legacy' ? `<button class="btn soft" data-act="conPw" data-id="${r.id}">${I('lock')}${esc(r.status === 'none' ? t('setPassword') : t('resetPw'))}</button>` : ''}<button class="btn ghost" data-act="conDel" data-id="${r.id}">${I('trash')}${esc(t('delete'))}</button></div>`;
  if (r.status === 'legacy' || r.c7 === undefined) return `<article class="card con">${head}<p class="muted small">${esc(t('legacyB'))}</p>${acts}</article>`;
  const strip = r.strip.map(s => `<span class="yc ${UI.heat(s)}" title="${esc(UI.shortDate(s.k))} · ${esc(s.rate == null ? t('noRecord') : UI.pct(s.rate))}"></span>`).join('');
  return `<article class="card con">${head}
    <p class="con-last">${I('clock', 'ic-s')}${esc(t('lastActive'))}: <b>${esc(ago(r.last))}</b>${r.last ? ` <span class="muted">(${esc(UI.shortDate(r.last))})</span>` : ''}</p>
    <dl class="kv sm">
      <div><dt>${esc(t('per_d30'))}</dt><dd>${UI.pct(r.c30)}</dd></div>
      <div><dt>${esc(t('last7'))}</dt><dd>${UI.pct(r.c7)}</dd></div>
      <div><dt>${esc(t('tOverall'))}</dt><dd>${UI.pct(r.all)}</dd></div>
      <div><dt>${esc(t('tStreak'))} / ${esc(t('tBest'))}</dt><dd>${r.cur} / ${r.best}</dd></div>
      <div><dt>${esc(t('days30'))}</dt><dd>${r.days30} / 30</dd></div>
      <div><dt>${esc(t('nav_habits'))} · ${esc(t('reflections'))}</dt><dd>${r.habits} · ${r.notes}</dd></div>
    </dl>
    <div class="con-strip"><span class="muted small">${esc(t('last14'))}</span><div>${strip}</div></div>
    <details><summary>${esc(t('habitsLast30'))}</summary>${UI.bars(r.hab)}</details>
    ${acts}</article>`;
}
UI.afterConsole = async () => {
  if (ui.consoleData) return;
  try { ui.consoleData = await load(); } catch (e) { console.error(e); ui.consoleData = []; }
  if (ui.admin) UI.render();
};
const reload = () => { ui.consoleData = null; UI.render(); };

/* ---------- actions ---------- */
A.conPw = el => {
  const P = store.profile(el.dataset.id); if (!P) return;
  UI.modal(`<form id="cpf" novalidate><h2 id="dlgT">${esc(t('resetPw'))} · ${esc(P.name)}</h2><p class="muted small">${esc(t('resetPwB', { n: P.name }))}</p>
    <input type="text" name="username" value="${esc(P.name)}" autocomplete="username" hidden>
    ${UI.pwField('pw', t('newPw'))}${UI.pwField('pw2', t('repeatPw'))}
    <div class="dlg-foot"><button type="button" class="btn ghost" data-close>${esc(t('cancel'))}</button><button class="btn primary">${esc(t('save'))}</button></div></form>`, {
    onMount(dlg, close) {
      const f = $('#cpf', dlg);
      f.onsubmit = async e => {
        e.preventDefault(); $('[data-err=pw]', f).textContent = ''; $('[data-err=pw2]', f).textContent = '';
        if (f.pw.value.length < 4) { $('[data-err=pw]', f).textContent = t('ePwShort', { n: 4 }); return; }
        if (f.pw.value !== f.pw2.value) { $('[data-err=pw2]', f).textContent = t('ePwMatch'); return; }
        const btn = $('button.primary', f); busy(btn, true);
        const ok = await store.adminResetPassword(P.id, f.pw.value);
        busy(btn, false);
        if (!ok) { $('[data-err=pw]', f).textContent = t('st_legacy'); return; }
        close(); UI.toast(t('pwResetDone', { n: P.name })); reload();
      };
    }
  });
};
A.conDel = async el => {
  const P = store.profile(el.dataset.id); if (!P) return;
  if (!await UI.confirm(t('delProfT', { n: P.name }), t('delProfB'), { danger: true, ok: t('delete'), typeText: P.name.trim() })) return;
  store.deleteProfile(P.id); UI.toast(t('profileDeleted')); reload();
};
A.conReset = async () => {
  if (!await UI.confirm(t('resetAll'), t('resetAllB'), { danger: true, ok: t('reset'), typeText: t('resetWord') })) return;
  store.resetAll(); store.adminLogout(); ui.admin = false; ui.consoleData = null; location.hash = 'today'; UI.render(); UI.toast(t('resetDone'));
};

/* close the console after inactivity, like a profile */
let adminAct = Date.now();
['pointerdown', 'keydown', 'touchstart', 'wheel'].forEach(ev => document.addEventListener(ev, () => { adminAct = Date.now(); }, { passive: true }));
setInterval(() => {
  const lim = Number(store.settings().autoLock) * 60000;
  if (ui.admin && lim > 0 && Date.now() - adminAct > lim) A.adminExit();
}, 15000);
document.addEventListener('visibilitychange', () => { if (!document.hidden && ui.admin) { const lim = Number(store.settings().autoLock) * 60000; if (lim > 0 && Date.now() - adminAct > lim) A.adminExit(); } });
})();

/* make sure an admin exists once data has loaded (existing trackers get admin / admin123) */
App.store.on(async what => { if (what === 'ready' && App.store.profiles().length && !App.store.hasAdmin()) { await App.store.ensureAdmin(); App.UI.render(); } });
