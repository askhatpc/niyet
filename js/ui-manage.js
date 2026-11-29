/* ui-manage.js — Habits, Reflections, Profiles, Preferences, data import/export, events, boot */
(() => {
'use strict';
const { D, store, stats: S } = App;
const UI = App.UI, ui = UI.state, t = UI.t, esc = UI.esc, I = UI.icon, $ = UI.$, $$ = UI.$$;
const prof = () => store.activeProfile();
const findH = (p, id) => p.habits.find(h => h.id === id);

/* ---------- HABITS ---------- */
UI.vHabits = (p) => {
  const tab = ui.habitTab;
  const act = p.habits.filter(h => h.active), pau = p.habits.filter(h => !h.active);
  const list = tab === 'active' ? act : tab === 'paused' ? pau : p.habits;
  const tpl = App.template(App.i18n.lang());
  const missing = tpl.filter(x => !p.habits.some(h => h.name.trim().toLowerCase() === x.name.toLowerCase()));
  return `<section class="page habits">
    <div class="page-h"><div><h1>${esc(t('nav_habits'))}</h1><p class="muted">${esc(t('habitsSub'))}</p></div><button class="btn primary" data-act="addHabit">${I('plus')}${esc(t('addHabit'))}</button></div>
    <div class="chips" role="tablist">
      ${[['active', act.length], ['paused', pau.length], ['all', p.habits.length]].map(([id, n]) => `<button class="chip ${tab === id ? 'on' : ''}" role="tab" aria-selected="${tab === id}" data-act="habitTab" data-tab="${id}">${esc(t('tab_' + id))} <span class="cnt">${n}</span></button>`).join('')}
    </div>
    ${list.length ? `<ul class="hlist" id="hlist">${list.map((h, i) => {
      const meta = [UI.catLabel(p, h.cat), UI.freqText(h), UI.targetText(h) && t('goalOf', { n: UI.targetText(h) }), h.reminder && '⏰ ' + h.reminder].filter(Boolean).map(esc).join(' · ').replace('⏰', I('bell', 'ic-s'));
      return `<li class="hrow ${h.active ? '' : 'off'}" data-h="${h.id}" style="--hc:${esc(h.color)}">
        <button class="grip" aria-label="${esc(t('dragToReorder'))}" title="${esc(t('dragToReorder'))}">${I('grip')}</button>
        <span class="hicon">${I(h.icon)}</span>
        <div class="hrow-t"><b>${esc(h.name)}</b><small>${meta}</small>${h.desc ? `<small class="desc">${esc(h.desc)}</small>` : ''}</div>
        <div class="hrow-a">
          <span class="mv"><button class="ib sm" data-act="move" data-h="${h.id}" data-d="-1" ${i === 0 ? 'disabled' : ''} aria-label="${esc(t('moveUp'))}">${I('up')}</button><button class="ib sm" data-act="move" data-h="${h.id}" data-d="1" ${i === list.length - 1 ? 'disabled' : ''} aria-label="${esc(t('moveDown'))}">${I('down')}</button></span>
          <label class="sw" title="${esc(h.active ? t('active') : t('paused'))}"><input type="checkbox" data-in="active" data-h="${h.id}" ${h.active ? 'checked' : ''} aria-label="${esc(t('activeFor', { h: h.name }))}"><span></span></label>
          <button class="ib" data-act="editHabit" data-h="${h.id}" aria-label="${esc(t('edit'))} ${esc(h.name)}">${I('edit')}</button>
          <button class="ib" data-act="delHabit" data-h="${h.id}" aria-label="${esc(t('delete'))} ${esc(h.name)}">${I('trash')}</button>
        </div></li>`;
    }).join('')}</ul>` : `<div class="empty card"><p>${esc(t(tab === 'paused' ? 'noPaused' : 'noHabitsB'))}</p>${tab !== 'paused' ? `<button class="btn primary" data-act="addHabit">${esc(t('addHabit'))}</button>` : ''}</div>`}
    <p class="muted small">${esc(t('pauseNote'))}</p>
    ${missing.length ? `<div class="card tpl"><div class="card-h"><h2>${esc(t('fromTemplate'))}</h2></div><p class="muted small">${esc(t('fromTemplateB'))}</p><div class="chips">${missing.map((h, i) => `<button class="chip" data-act="addTplOne" data-i="${tpl.indexOf(h)}">${I('plus')}${esc(h.name)}</button>`).join('')}</div></div>` : ''}
    <div class="card"><div class="card-h"><h2>${esc(t('categories'))}</h2><button class="btn soft" data-act="addCat">${I('plus')}${esc(t('addCategory'))}</button></div>
      <div class="chips">${App.CATS.map(c => `<span class="chip static"><span class="cdot" style="background:${c.color}"></span>${esc(t('cat_' + c.id))}</span>`).join('')}
      ${(p.cats || []).map(c => `<span class="chip static own"><span class="cdot" style="background:${esc(c.color)}"></span>${esc(c.name)}<button class="ib xs" data-act="editCat" data-c="${c.id}" aria-label="${esc(t('edit'))}">${I('edit')}</button><button class="ib xs" data-act="delCat" data-c="${c.id}" aria-label="${esc(t('delete'))}">${I('x')}</button></span>`).join('')}</div>
    </div>
  </section>`;
};
UI.afterHabits = (p) => {
  const list = $('#hlist'); if (!list) return;
  list.addEventListener('pointerdown', e => {
    const g = e.target.closest('.grip'); if (!g) return;
    e.preventDefault();
    const row = g.closest('.hrow'); row.classList.add('dragging');
    try { g.setPointerCapture(e.pointerId); } catch (x) { }
    const move = ev => {
      const rows = $$('.hrow:not(.dragging)', list); let before = null;
      for (const r of rows) { const b = r.getBoundingClientRect(); if (ev.clientY < b.top + b.height / 2) { before = r; break; } }
      if (before !== row.nextElementSibling) list.insertBefore(row, before);
    };
    const up = () => {
      g.removeEventListener('pointermove', move); g.removeEventListener('pointerup', up); g.removeEventListener('pointercancel', up);
      row.classList.remove('dragging');
      reorder(p, $$('.hrow', list).map(r => r.dataset.h));
    };
    g.addEventListener('pointermove', move); g.addEventListener('pointerup', up); g.addEventListener('pointercancel', up);
  });
};
function reorder(p, ids) {
  const vis = new Set(ids), q = ids.map(id => findH(p, id));
  const next = p.habits.map(h => vis.has(h.id) ? q.shift() : h);
  if (next.some((h, i) => h !== p.habits[i])) { p.habits = next; store.saveCore('habits'); UI.toast(t('orderSaved')); }
}

function setActive(p, h, on) {
  const td = App.today();
  h.pauses = h.pauses || [];
  if (!on && h.active) {
    const from = store.entry(p.id, td, h.id) ? D.add(td, 1) : td;
    h.pauses.push([from, null]); h.active = false;
  } else if (on && !h.active) {
    const last = h.pauses[h.pauses.length - 1];
    if (last && !last[1]) { if (last[0] >= td) h.pauses.pop(); else last[1] = td; }
    h.active = true;
  }
  store.saveCore('habits');
}

UI.habitForm = (p, h) => {
  const isNew = !h;
  const x = h ? JSON.parse(JSON.stringify(h)) : App.newHabit({ color: App.COLORS[p.habits.length % App.COLORS.length] });
  const ws = store.settings().weekStart;
  const wdOrder = [0, 1, 2, 3, 4, 5, 6].map(i => (i + ws) % 7);
  const cats = UI.allCats(p);
  UI.modal(`<form id="hf" novalidate>
    <h2 id="dlgT">${esc(isNew ? t('newHabit') : t('editHabit'))}</h2>
    <label class="fld"><span>${esc(t('fName'))} *</span><input name="name" maxlength="60" value="${esc(x.name)}" required placeholder="${esc(t('fNamePh'))}"><em class="err" data-err="name"></em></label>
    <label class="fld"><span>${esc(t('fIntention'))}</span><input name="desc" maxlength="140" value="${esc(x.desc)}" placeholder="${esc(t('fIntentionPh'))}"></label>
    <div class="fld2">
      <label class="fld"><span>${esc(t('fCategory'))}</span><select name="cat">${cats.map(c => `<option value="${esc(c.id)}" ${c.id === x.cat ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</select></label>
      <label class="fld"><span>${esc(t('fStart'))}</span><input type="date" name="start" value="${esc(x.start)}" max="${D.add(App.today(), 365)}"><em class="err" data-err="start"></em></label>
    </div>
    <fieldset class="fld"><legend>${esc(t('fIcon'))}</legend><div class="icopick">${App.ICONS.map(ic => `<label><input type="radio" name="icon" value="${ic}" ${ic === x.icon ? 'checked' : ''}><span title="${ic}">${I(ic)}</span></label>`).join('')}</div></fieldset>
    <fieldset class="fld"><legend>${esc(t('fColor'))}</legend><div class="colpick">${App.COLORS.map(c => `<label><input type="radio" name="color" value="${c}" ${c === x.color ? 'checked' : ''}><span style="background:${c}" aria-label="${c}"></span></label>`).join('')}</div></fieldset>
    <fieldset class="fld"><legend>${esc(t('fTrackAs'))}</legend>
      <div class="seg wide"><label><input type="radio" name="kind" value="check" ${x.kind !== 'amount' ? 'checked' : ''}><span>${esc(t('kCheck'))}</span></label><label><input type="radio" name="kind" value="amount" ${x.kind === 'amount' ? 'checked' : ''}><span>${esc(t('kAmount'))}</span></label></div>
      <div class="fld2 amt-only"><label class="fld"><span>${esc(t('fTarget'))} *</span><input type="number" name="target" min="0.1" step="any" inputmode="decimal" value="${x.target || ''}" placeholder="20"><em class="err" data-err="target"></em></label>
      <label class="fld"><span>${esc(t('fUnit'))}</span><input name="unit" maxlength="20" value="${esc(x.unit)}" placeholder="${esc(t('fUnitPh'))}"></label></div>
    </fieldset>
    <fieldset class="fld"><legend>${esc(t('fFreq'))}</legend>
      <select name="ftype" aria-label="${esc(t('fFreq'))}">${['daily', 'days', 'interval', 'weekly'].map(f => `<option value="${f}" ${x.freq.type === f ? 'selected' : ''}>${esc(t('ft_' + f))}</option>`).join('')}</select>
      <div class="f-days daychips">${wdOrder.map(d => `<label><input type="checkbox" name="days" value="${d}" ${(x.freq.days || []).includes(d) ? 'checked' : ''}><span>${esc(t('wdShort')[d])}</span></label>`).join('')}<em class="err" data-err="days"></em></div>
      <label class="f-interval fld inline"><span>${esc(t('everyLbl'))}</span><input type="number" name="n" min="1" max="30" value="${x.freq.n || 2}"><span>${esc(t('daysLbl'))}</span></label>
      <label class="f-weekly fld inline"><input type="number" name="times" min="1" max="7" value="${x.freq.times || 3}"><span>${esc(t('timesPerWeek'))}</span></label>
      <p class="muted small f-weekly">${esc(t('weeklyNote'))}</p>
    </fieldset>
    <label class="fld"><span>${esc(t('fReminder'))}</span><input type="time" name="reminder" value="${esc(x.reminder || '')}"><small class="muted">${esc(t('reminderNote'))}</small></label>
    <div class="dlg-foot"><button type="button" class="btn ghost" data-close>${esc(t('cancel'))}</button><button class="btn primary" type="submit">${esc(isNew ? t('addHabit') : t('save'))}</button></div>
  </form>`, {
    wide: true,
    onMount(dlg, close) {
      const f = $('#hf', dlg);
      const sync = () => {
        const kind = f.kind.value, ft = f.ftype.value;
        $$('.amt-only', f).forEach(e => e.hidden = kind !== 'amount');
        $$('.f-days', f).forEach(e => e.hidden = ft !== 'days');
        $$('.f-interval', f).forEach(e => e.hidden = ft !== 'interval');
        $$('.f-weekly', f).forEach(e => e.hidden = ft !== 'weekly');
      };
      f.addEventListener('change', sync); sync();
      f.addEventListener('submit', e => {
        e.preventDefault();
        $$('.err', f).forEach(x => x.textContent = '');
        const err = (k, m) => { const el = $(`[data-err="${k}"]`, f); if (el) el.textContent = m; ok = false; };
        let ok = true;
        const name = f.name.value.trim();
        if (!name) err('name', t('eName'));
        else if (p.habits.some(o => o.id !== x.id && o.name.trim().toLowerCase() === name.toLowerCase())) err('name', t('eDup'));
        const kind = f.kind.value, target = parseFloat(f.target.value);
        if (kind === 'amount' && !(target > 0 && target <= 100000)) err('target', t('eTarget'));
        const start = f.start.value;
        if (!D.valid(start)) err('start', t('eDate'));
        const ft = f.ftype.value, days = $$('input[name=days]:checked', f).map(i => Number(i.value));
        if (ft === 'days' && !days.length) err('days', t('eDays'));
        if (!ok) { const first = $('.err:not(:empty)', f); if (first) first.closest('.fld,.f-days').scrollIntoView({ block: 'center' }); return; }
        Object.assign(x, {
          name, desc: f.desc.value.trim(), cat: f.cat.value, start, icon: f.icon.value || 'star', color: f.color.value || x.color,
          kind, target: kind === 'amount' ? target : 0, unit: kind === 'amount' ? f.unit.value.trim() : '',
          freq: { type: ft, days: days.length ? days : [1, 2, 3, 4, 5], n: Math.min(30, Math.max(1, parseInt(f.n.value, 10) || 2)), times: Math.min(7, Math.max(1, parseInt(f.times.value, 10) || 3)) },
          reminder: f.reminder.value || ''
        });
        if (isNew) p.habits.push(x); else { const i = p.habits.findIndex(o => o.id === x.id); p.habits[i] = x; }
        store.saveCore('habits'); close(); UI.toast(isNew ? t('habitAdded') : t('saved'));
      });
    }
  });
};

async function deleteHabit(p, h) {
  if (!await UI.confirm(t('delHabitT', { h: h.name }), t('delHabitB'), { danger: true, ok: t('delete') })) return;
  const idx = p.habits.indexOf(h), removed = {};
  store.monthsOf(p.id).forEach(m => Object.keys(m.e).forEach(k => { if (m.e[k][h.id]) { (removed[k] = removed[k] || {})[h.id] = m.e[k][h.id]; } }));
  p.habits.splice(idx, 1);
  Object.keys(removed).forEach(k => store.setEntry(p.id, k, h.id, null));
  store.saveCore('habits');
  UI.toast(t('habitDeleted'), { label: t('undo'), fn: () => { p.habits.splice(idx, 0, h); Object.entries(removed).forEach(([k, v]) => store.setEntry(p.id, k, h.id, v[h.id])); store.saveCore('habits'); } });
}

function catForm(p, c) {
  const x = c ? Object.assign({}, c) : { id: App.uid('c'), name: '', color: App.COLORS[(p.cats || []).length % App.COLORS.length] };
  UI.modal(`<form id="cf"><h2 id="dlgT">${esc(c ? t('editCategory') : t('addCategory'))}</h2>
    <label class="fld"><span>${esc(t('fName'))} *</span><input name="name" maxlength="30" value="${esc(x.name)}" required><em class="err" data-err="name"></em></label>
    <fieldset class="fld"><legend>${esc(t('fColor'))}</legend><div class="colpick">${App.COLORS.map(k => `<label><input type="radio" name="color" value="${k}" ${k === x.color ? 'checked' : ''}><span style="background:${k}"></span></label>`).join('')}</div></fieldset>
    <div class="dlg-foot"><button type="button" class="btn ghost" data-close>${esc(t('cancel'))}</button><button class="btn primary">${esc(t('save'))}</button></div></form>`, {
    onMount(dlg, close) {
      const f = $('#cf', dlg);
      f.onsubmit = e => {
        e.preventDefault(); const n = f.name.value.trim();
        if (!n) { $('[data-err=name]', f).textContent = t('eName'); return; }
        x.name = n; x.color = f.color.value || x.color;
        p.cats = p.cats || [];
        const i = p.cats.findIndex(o => o.id === x.id); if (i >= 0) p.cats[i] = x; else p.cats.push(x);
        store.saveCore('cats'); close();
      };
    }
  });
}

/* ---------- REFLECTIONS ---------- */
UI.vReflections = (p) => {
  const q = (ui.noteQ || '').trim().toLowerCase();
  const all = [];
  store.monthsOf(p.id).forEach(m => Object.entries(m.n).forEach(([k, v]) => all.push({ k, v })));
  all.sort((a, b) => b.k.localeCompare(a.k));
  const list = q ? all.filter(n => n.v.toLowerCase().includes(q)) : all;
  const shown = list.slice(0, ui.noteLimit || 40);
  const td = App.today();
  return `<section class="page refls">
    <div class="page-h"><div><h1>${esc(t('nav_reflections'))}</h1><p class="muted">${esc(t('reflSub', { n: all.length }))}</p></div><button class="btn primary" data-act="writeToday">${I('pen')}${esc(store.note(p.id, td) ? t('editTodayNote') : t('writeTodayNote'))}</button></div>
    <label class="search"><span class="sr">${esc(t('search'))}</span>${I('search')}<input type="search" placeholder="${esc(t('searchNotes'))}" value="${esc(ui.noteQ || '')}" data-in="noteQ"></label>
    <div id="noteList">${shown.length ? shown.map(n => {
      const ds = S.day(p, n.k);
      return `<article class="card note"><header><div><h3>${esc(UI.wdName(n.k))}, ${esc(UI.longDate(n.k))}</h3>${ds.tracked && ds.exp ? `<span class="pill">${UI.pct(ds.rate)}</span>` : ''}</div>
        <div class="row"><button class="btn-link" data-act="openDay" data-k="${n.k}">${esc(t('openDay'))}</button><button class="ib sm" data-act="delNote" data-k="${n.k}" aria-label="${esc(t('delete'))}">${I('trash')}</button></div></header>
        <p class="note-t">${esc(n.v)}</p></article>`;
    }).join('') : `<div class="empty card">${I('note')}<p>${esc(q ? t('noMatches') : t('noNotes'))}</p></div>`}
    ${list.length > shown.length ? `<button class="btn soft wide" data-act="moreNotes">${esc(t('showMore'))}</button>` : ''}</div>
  </section>`;
};

/* ---------- PROFILES ---------- */
UI.vProfiles = (p) => {
  const ps = store.profiles(), td = App.today();
  return `<section class="page profs">
    <div class="page-h"><div><h1>${esc(t('nav_profiles'))}</h1><p class="muted">${esc(t('profSub'))}</p></div><button class="btn primary" data-act="addProfile">${I('plus')}${esc(t('addProfile'))}</button></div>
    <div class="pgrid">${ps.map(x => {
      const all = S.period(x, S.first(x), td), st = S.streaks(x), on = x.id === p.id;
      return `<article class="card prof ${on ? 'on' : ''}">
        <header><span class="av lg" style="--pc:${esc(x.color)}">${esc((x.name || '?').trim().charAt(0).toUpperCase())}</span><div><h2>${esc(x.name)}</h2><p class="muted small">${on ? esc(t('activeProfile')) : ''}${x.demo ? (on ? ' · ' : '') + esc(t('demoTag')) : ''}</p></div></header>
        <dl class="kv sm"><div><dt>${esc(t('nav_habits'))}</dt><dd>${x.habits.filter(h => h.active).length}</dd></div><div><dt>${esc(t('daysWithRecords'))}</dt><dd>${all.tracked}</dd></div><div><dt>${esc(t('tOverall'))}</dt><dd>${UI.pct(all.rate)}</dd></div><div><dt>${esc(t('tStreak'))}</dt><dd>${st.cur}</dd></div><div><dt>${esc(t('dailyGoal'))}</dt><dd>${x.goal || 60}%</dd></div></dl>
        <div class="row">${on ? '' : `<button class="btn primary" data-act="switchProfile" data-id="${x.id}">${esc(t('switchTo'))}</button>`}<button class="btn soft" data-act="editProfile" data-id="${x.id}">${I('edit')}${esc(t('edit'))}</button><button class="btn ghost" data-act="delProfile" data-id="${x.id}">${I('trash')}${esc(t('delete'))}</button></div>
      </article>`;
    }).join('')}</div>
    ${ps.some(x => x.demo) ? '' : `<div class="card demo"><div><h2>${esc(t('demoT'))}</h2><p class="muted">${esc(t('demoB'))}</p></div><button class="btn soft" data-act="demo">${I('sparkle')}${esc(t('addDemo'))}</button></div>`}
  </section>`;
};

UI.profileForm = (x, onDone) => {
  const isNew = !x;
  const v = x ? Object.assign({}, x) : { name: '', color: App.COLORS[store.profiles().length % App.COLORS.length], goal: 60, intention: '' };
  UI.modal(`<form id="pf"><h2 id="dlgT">${esc(isNew ? t('addProfile') : t('editProfile'))}</h2>
    <label class="fld"><span>${esc(t('fName'))} *</span><input name="name" maxlength="40" value="${esc(v.name)}" required><em class="err" data-err="name"></em></label>
    <fieldset class="fld"><legend>${esc(t('fColor'))}</legend><div class="colpick">${App.COLORS.map(k => `<label><input type="radio" name="color" value="${k}" ${k === v.color ? 'checked' : ''}><span style="background:${k}"></span></label>`).join('')}</div></fieldset>
    <label class="fld"><span>${esc(t('dailyGoal'))}: <b id="gv">${v.goal}%</b></span><input type="range" name="goal" min="10" max="100" step="5" value="${v.goal}"><small class="muted">${esc(t('goalNote'))}</small></label>
    <label class="fld"><span>${esc(t('myIntention'))}</span><textarea name="intention" rows="2" maxlength="300" placeholder="${esc(t('intentionPh'))}">${esc(v.intention || '')}</textarea></label>
    ${isNew ? `<fieldset class="fld"><legend>${esc(t('startWith'))}</legend><div class="seg wide col"><label><input type="radio" name="start" value="tpl" checked><span>${esc(t('startTpl'))}</span></label><label><input type="radio" name="start" value="empty"><span>${esc(t('startEmpty'))}</span></label></div></fieldset>` : ''}
    <div class="dlg-foot"><button type="button" class="btn ghost" data-close>${esc(t('cancel'))}</button><button class="btn primary">${esc(isNew ? t('create') : t('save'))}</button></div></form>`, {
    onMount(dlg, close) {
      const f = $('#pf', dlg);
      f.goal.oninput = () => $('#gv', dlg).textContent = f.goal.value + '%';
      f.onsubmit = e => {
        e.preventDefault(); const n = f.name.value.trim();
        if (!n) { $('[data-err=name]', f).textContent = t('eName'); return; }
        const vals = { name: n, color: f.color.value || v.color, goal: Number(f.goal.value), intention: f.intention.value.trim() };
        if (isNew) {
          const np = store.addProfile(Object.assign(vals, { habits: f.start.value === 'tpl' ? App.template(App.i18n.lang()) : [] }));
          store.setActive(np.id); close(); UI.toast(t('profileCreated')); if (onDone) onDone(np);
        } else { Object.assign(x, vals); store.saveCore('profiles'); close(); UI.toast(t('saved')); }
      };
    }
  });
};

/* ---------- WELCOME (no profiles yet) ---------- */
UI.vWelcome = () => `<section class="page welcome">
  <div class="welcome-card card">
    <div class="welcome-fig">${UI.star(0.68)}</div>
    <h1>${esc(t('welcomeT'))}</h1>
    <p class="muted">${esc(t('welcomeB'))}</p>
    ${UI.langSeg()}
    <form id="wf" class="wf">
      <label class="fld"><span>${esc(t('yourName'))}</span><input name="name" maxlength="40" required placeholder="${esc(t('yourNamePh'))}"></label>
      <div class="seg wide col"><label><input type="radio" name="start" value="tpl" checked><span>${esc(t('startTpl'))}</span></label><label><input type="radio" name="start" value="empty"><span>${esc(t('startEmpty'))}</span></label></div>
      <button class="btn primary wide">${esc(t('begin'))}</button>
    </form>
    <div class="or"><span>${esc(t('or'))}</span></div>
    <div class="row center"><button class="btn soft" data-act="demo">${I('sparkle')}${esc(t('exploreDemo'))}</button><label class="btn ghost file">${I('upload')}${esc(t('restoreBackup'))}<input type="file" accept=".json,application/json" data-in="restore" hidden></label></div>
  </div></section>`;
UI.afterWelcome = () => {
  const f = $('#wf'); if (!f) return;
  f.onsubmit = e => {
    e.preventDefault(); const n = f.name.value.trim() || t('me');
    const p = store.addProfile({ name: n, habits: f.start.value === 'tpl' ? App.template(App.i18n.lang()) : [] });
    store.setActive(p.id); location.hash = 'today'; UI.render();
  };
};

/* ---------- PREFERENCES ---------- */
UI.vPrefs = (p) => {
  const s = store.settings();
  const seg = (key, opts) => `<div class="seg" role="group">${opts.map(([v, l]) => `<button class="${String(s[key]) === String(v) ? 'on' : ''}" data-act="setPref" data-k="${key}" data-v="${v}" aria-pressed="${String(s[key]) === String(v)}">${esc(l)}</button>`).join('')}</div>`;
  const web = !!App.cloud;
  const stx = { saved: t(web ? 'syncSavedWeb' : 'syncSaved'), saving: t('syncSaving'), local: t(web ? 'syncLocalWeb' : 'syncLocal'), offline: t('syncOffline'), error: t('syncError') }[store.status];
  return `<section class="page prefs">
    <div class="page-h"><div><h1>${esc(t('nav_preferences'))}</h1></div></div>
    <div class="card"><h2>${esc(t('appearance'))}</h2>
      <div class="pref"><div><b>${esc(t('theme'))}</b></div>${seg('theme', [['system', t('thSystem')], ['light', t('thLight')], ['dark', t('thDark')]])}</div>
      <div class="pref"><div><b>${esc(t('language'))}</b></div>${UI.langSeg()}</div>
    </div>
    ${UI.securityCard(p)}
    <div class="card"><h2>${esc(t('daysWeeks'))}</h2>
      <div class="pref"><div><b>${esc(t('weekStarts'))}</b></div>${seg('weekStart', [[1, t('wdLong')[1]], [0, t('wdLong')[0]], [6, t('wdLong')[6]]])}</div>
      <div class="pref"><div><b>${esc(t('dayStarts'))}</b><p class="muted small">${esc(t('dayStartsB'))}</p></div><select data-in="dayStart" aria-label="${esc(t('dayStarts'))}">${[0, 1, 2, 3, 4, 5].map(h => `<option value="${h}" ${s.dayStart === h ? 'selected' : ''}>${String(h).padStart(2, '0')}:00</option>`).join('')}</select></div>
    </div>
    <div class="card"><h2>${esc(t('calculations'))}</h2>
      <div class="pref"><div><b>${esc(t('countUntracked'))}</b><p class="muted small">${esc(t('countUntrackedB'))}</p></div><label class="sw"><input type="checkbox" data-in="countUntracked" ${s.countUntracked ? 'checked' : ''} aria-label="${esc(t('countUntracked'))}"><span></span></label></div>
      <div class="pref"><div><b>${esc(t('dailyGoal'))} · ${esc(p.name)}: ${p.goal || 60}%</b><p class="muted small">${esc(t('goalNote'))}</p></div><button class="btn soft" data-act="editProfile" data-id="${p.id}">${esc(t('change'))}</button></div>
    </div>
    <div class="card"><h2>${esc(t('syncTitle'))}</h2>
      ${UI.cloudPref ? UI.cloudPref() : ''}
      <div class="pref"><div>${UI.statusHTML()}<p class="muted small">${esc(stx)}</p></div>${store.status === 'offline' || store.status === 'error' ? `<button class="btn soft" data-act="retrySync">${esc(t('retry'))}</button>` : ''}</div>
    </div>
    <div class="card"><h2>${esc(t('yourData'))}</h2><p class="muted small">${esc(t('yourDataB', { n: p.name }))}</p>
      <div class="actions">
        <button class="btn soft" data-act="exportXlsx">${I('download')}${esc(t('exportXlsx'))}</button>
        <button class="btn soft" data-act="exportCsv">${I('download')}${esc(t('exportCsv'))}</button>
        <button class="btn soft" data-act="backup">${I('download')}${esc(t('backupJson'))}</button>
        <label class="btn soft file">${I('upload')}${esc(t('restoreBackup'))}<input type="file" accept=".json,application/json" data-in="restore" hidden></label>
        <label class="btn soft file">${I('upload')}${esc(t('importXlsx'))}<input type="file" accept=".xlsx,.xls,.csv" data-in="importXl" hidden></label>
      </div>
      <p class="muted small">${esc(t('importNote'))}</p>
    </div>
    <div class="card danger-zone"><h2>${esc(t('dangerZone'))}</h2>
      <div class="pref"><div><b>${esc(t('clearData', { n: p.name }))}</b><p class="muted small">${esc(t('clearDataB'))}</p></div><button class="btn ghost" data-act="clearData">${esc(t('clear'))}</button></div>
      <div class="pref"><div><b>${esc(t('resetAll'))}</b><p class="muted small">${esc(t('resetAllB'))}</p></div><button class="btn danger" data-act="resetAll">${esc(t('reset'))}</button></div>
    </div>
    <p class="muted small center">${esc(t('footNote'))}</p>
  </section>`;
};

/* ---------- export / import ---------- */
let xlsxP = null;
function loadXLSX() {
  if (window.XLSX) return Promise.resolve(window.XLSX);
  if (!xlsxP) xlsxP = new Promise((res, rej) => {
    const s = document.createElement('script');
    s.src = 'https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js';
    s.onload = () => window.XLSX ? res(window.XLSX) : rej(new Error('xlsx'));
    s.onerror = () => { xlsxP = null; rej(new Error('xlsx')); };
    document.head.appendChild(s);
  });
  return xlsxP;
}
const stSym = (h, e) => {
  if (!e) return '';
  if (e.s === 'n') return 'n/a';
  if (h.kind === 'amount' && e.v != null) return e.v;
  return { d: '✓', p: '½', m: '✗' }[e.s] || '';
};
function trackerRows(p) {
  const td = App.today(), from = S.first(p);
  const head = [t('xDate'), ...p.habits.map(h => h.name + (h.kind === 'amount' && h.unit ? ` (${h.unit})` : '')), t('xResult'), t('xRate'), t('xNote')];
  const rows = [head];
  for (let k = from; k <= td; k = D.add(k, 1)) {
    const ds = S.day(p, k), note = store.note(p.id, k);
    if (!ds.tracked && !note) continue;
    rows.push([k, ...p.habits.map(h => stSym(h, store.entry(p.id, k, h.id))), ds.exp ? `${ds.d}/${ds.exp}` : '', ds.rate == null ? '' : Math.round(ds.rate * 100) / 100, note]);
  }
  return rows;
}
function longRows(p) {
  const rows = [['date', 'profile', 'habit', 'category', 'status', 'value', 'unit', 'target']];
  const map = { d: 'done', p: 'partial', m: 'not_done', n: 'not_applicable' };
  const ms = store.monthsOf(p.id).sort((a, b) => a.m.localeCompare(b.m));
  ms.forEach(m => Object.keys(m.e).sort().forEach(k => p.habits.forEach(h => { const e = m.e[k][h.id]; if (e) rows.push([k, p.name, h.name, UI.catLabel(p, h.cat), map[e.s] || e.s, e.v != null ? e.v : '', h.unit || '', h.target || '']); })));
  return rows;
}
const csvCell = v => { const s = String(v == null ? '' : v); return /[",\n;]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
const fileBase = p => 'tracker-' + (p.name || 'profile').replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '').toLowerCase() + '-' + App.today();

async function exportXlsx(p) {
  let X;
  try { X = await loadXLSX(); } catch (e) { UI.toast(t('xlsxFail')); return; }
  const wb = X.utils.book_new();
  const tr = trackerRows(p);
  const ws1 = X.utils.aoa_to_sheet(tr); ws1['!cols'] = tr[0].map((h, i) => ({ wch: i === 0 ? 12 : i === tr[0].length - 1 ? 40 : Math.max(8, String(h).length + 2) }));
  X.utils.book_append_sheet(wb, ws1, t('xSheetTracker').slice(0, 31));
  const td = App.today(), from = S.first(p);
  const sum = [[t('habit'), t('fCategory'), t('fFreq'), t('fTarget'), t('completion'), t('done'), t('partly'), t('notYet'), t('sNA'), t('amount'), t('bestStreak'), t('active')]];
  p.habits.forEach(h => { const s = S.habit(p, h, from, td); sum.push([h.name, UI.catLabel(p, h.cat), UI.freqText(h), UI.targetText(h), s.rate == null ? '' : Math.round(s.rate * 1000) / 10 + '%', s.d, s.pa, s.mi, s.na, h.kind === 'amount' ? s.total : '', s.best, h.active ? '✓' : '']); });
  const all = S.period(p, from, td), st = S.streaks(p);
  sum.push([], [t('tOverall'), UI.pct(all.rate)], [t('daysWithRecords'), all.tracked], [t('tStreak'), st.cur], [t('tBest'), st.best]);
  const ws2 = X.utils.aoa_to_sheet(sum); ws2['!cols'] = [{ wch: 26 }, { wch: 16 }, { wch: 16 }, { wch: 12 }, { wch: 12 }];
  X.utils.book_append_sheet(wb, ws2, t('xSheetSummary').slice(0, 31));
  const notes = [[t('xDate'), t('xNote')]];
  store.monthsOf(p.id).forEach(m => Object.entries(m.n).forEach(([k, v]) => notes.push([k, v])));
  notes.splice(1, notes.length, ...notes.slice(1).sort((a, b) => a[0].localeCompare(b[0])));
  const ws3 = X.utils.aoa_to_sheet(notes); ws3['!cols'] = [{ wch: 12 }, { wch: 80 }];
  X.utils.book_append_sheet(wb, ws3, t('xSheetNotes').slice(0, 31));
  X.utils.book_append_sheet(wb, X.utils.aoa_to_sheet(longRows(p)), 'Entries');
  const buf = X.write(wb, { bookType: 'xlsx', type: 'array' });
  await UI.saveFile(fileBase(p) + '.xlsx', new Uint8Array(buf));
}
async function exportCsv(p) {
  const csv = '﻿' + longRows(p).map(r => r.map(csvCell).join(',')).join('\n');
  await UI.saveFile(fileBase(p) + '.csv', csv, csv);
}
async function backup() {
  const j = await store.exportJSON();
  await UI.saveFile('tracker-backup-' + App.today() + '.json', j, j);
}
function readFile(file, asBuf) {
  return new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = rej; asBuf ? r.readAsArrayBuffer(file) : r.readAsText(file); });
}
async function restore(file) {
  if (!file) return;
  if (file.size > 20e6) { UI.toast(t('fileTooBig')); return; }
  let text; try { text = await readFile(file); JSON.parse(text); } catch (e) { UI.toast(t('badBackup')); return; }
  if (store.profiles().length) { if (!await UI.adminGate(t('restoreT'), t('restoreB'), t('restore'))) return; }
  try { store.importJSON(text); UI.toast(t('restored')); location.hash = 'today'; UI.render(); } catch (e) { UI.toast(t('badBackup')); }
}
async function importXl(p, file) {
  if (!file) return;
  let X; try { X = await loadXLSX(); } catch (e) { UI.toast(t('xlsxFail')); return; }
  let parsed;
  try {
    const buf = await readFile(file, true);
    const wb = X.read(buf, { type: 'array', cellDates: true });
    const ws = wb.Sheets[wb.SheetNames[0]];
    parsed = App.parseSheetRows(X.utils.sheet_to_json(ws, { header: 1, raw: true, defval: null }));
  } catch (e) { parsed = null; }
  if (!parsed || !parsed.habits.length) { UI.toast(t('importNone')); return; }
  const norm = s => s.toLowerCase().replace(/\s+/g, ' ').trim();
  const known = parsed.habits.filter(n => p.habits.some(h => norm(h.name) === norm(n)));
  UI.modal(`<h2 id="dlgT">${esc(t('importT'))}</h2>
    <p>${esc(t('importFound', { h: parsed.habits.length, d: parsed.days.length, m: parsed.marked }))}</p>
    <ul class="imp">${parsed.habits.map(n => `<li>${esc(n)} <em class="tag">${known.includes(n) ? esc(t('impMatch')) : esc(t('impNew'))}</em></li>`).join('')}</ul>
    <p class="muted small">${esc(t('importInto', { n: p.name }))}</p>
    <div class="dlg-foot"><button class="btn ghost" data-close>${esc(t('cancel'))}</button><button class="btn primary" id="impGo">${esc(t('import'))}</button></div>`, {
    onMount(dlg, close) { $('#impGo', dlg).onclick = () => { const r = App.applyImport(p, parsed); close(); UI.toast(t('imported', { c: r.created, f: r.filled })); UI.render(); }; }
  });
}

/* ---------- menus ---------- */
function profileMenu() {
  const p = prof();
  UI.modal(`<h2 id="dlgT">${esc(t('switchProfile'))}</h2><div class="plist">${store.profiles().map(x => `<button class="prow ${x.id === p.id ? 'on' : ''}" data-id="${x.id}"><span class="av" style="--pc:${esc(x.color)}">${esc(x.name.trim().charAt(0).toUpperCase())}</span><span>${esc(x.name)}</span>${x.id === p.id ? I('check') : ''}</button>`).join('')}</div>
    <div class="dlg-foot"><button class="btn ghost" data-close>${esc(t('close'))}</button><a class="btn soft" href="#profiles" data-close>${esc(t('manageProfiles'))}</a></div>`, {
    onMount(dlg, close) { $$('.prow', dlg).forEach(b => b.onclick = () => { store.setActive(b.dataset.id); close(); UI.render(); UI.toast(t('switchedTo', { n: store.activeProfile().name })); }); }
  });
}
function moreMenu() {
  UI.modal(`<h2 id="dlgT">${esc(t('more'))}</h2><nav class="morenav">${['analytics', 'reflections', 'profiles', 'preferences'].map(v => { const ic = UI.NAV.find(n => n[0] === v)[1]; return `<a href="#${v}" data-close class="${ui.view === v ? 'on' : ''}">${I(ic)}<span>${esc(t('nav_' + v))}</span>${I('chevR')}</a>`; }).join('')}</nav>`);
}

/* ---------- actions ---------- */
const A = {
  go: el => { location.hash = el.dataset.v; },
  dayNav: el => { const k = D.add(ui.date || App.today(), Number(el.dataset.d)); if (k <= App.today()) { ui.date = k; UI.render(); } },
  goToday: () => { ui.date = App.today(); UI.render(); },
  openDay: el => { ui.date = el.dataset.k; if (ui.view === 'today') UI.render(); else location.hash = 'today'; },
  toggle: el => {
    const p = prof(), h = findH(p, el.dataset.h), k = ui.date, e = store.entry(p.id, k, h.id);
    let val;
    if (e && e.s === 'd') val = null;
    else if (h.kind === 'amount' && h.target > 0) val = { s: 'd', v: Math.max(h.target, (e && e.v) || 0) };
    else val = { s: 'd' };
    UI.quiet = true; store.setEntry(p.id, k, h.id, val); UI.quiet = false; UI.refreshDay(p, h.id); refreshWeekly(p);
  },
  mark: el => {
    const p = prof(), h = findH(p, el.dataset.h), k = ui.date, e = store.entry(p.id, k, h.id), s = el.dataset.s;
    const val = e && e.s === s ? null : (h.kind === 'amount' && s !== 'n' ? { s, v: (e && e.v) || 0 } : { s });
    UI.quiet = true; store.setEntry(p.id, k, h.id, val); UI.quiet = false; UI.refreshDay(p, h.id); refreshWeekly(p);
  },
  step: el => {
    const p = prof(), h = findH(p, el.dataset.h), k = ui.date, e = store.entry(p.id, k, h.id);
    const v = Math.max(0, Math.round((((e && e.v) || 0) + Number(el.dataset.d)) * 100) / 100);
    setAmount(p, h, k, v);
  },
  calNav: el => { const d = Number(el.dataset.d); ui.calMonth = d === 0 ? D.monthStart(App.today()) : D.addMonths(ui.calMonth, d); UI.render(); },
  period: el => { ui.period = el.dataset.p; UI.render(); },
  addHabit: () => UI.habitForm(prof()),
  editHabit: el => { const p = prof(); UI.habitForm(p, findH(p, el.dataset.h)); },
  delHabit: el => { const p = prof(); deleteHabit(p, findH(p, el.dataset.h)); },
  move: el => {
    const p = prof(), ids = $$('#hlist .hrow').map(r => r.dataset.h), i = ids.indexOf(el.dataset.h), j = i + Number(el.dataset.d);
    if (j < 0 || j >= ids.length) return;[ids[i], ids[j]] = [ids[j], ids[i]]; reorder(p, ids);
    setTimeout(() => { const b = $(`[data-act="move"][data-h="${el.dataset.h}"][data-d="${el.dataset.d}"]`); if (b && !b.disabled) b.focus(); }, 0);
  },
  habitTab: el => { ui.habitTab = el.dataset.tab; UI.render(); },
  addTemplate: () => { const p = prof(); p.habits.push(...App.template(App.i18n.lang())); store.saveCore('habits'); UI.toast(t('habitAdded')); },
  addTplOne: el => { const p = prof(); const h = App.template(App.i18n.lang())[Number(el.dataset.i)]; if (h) { p.habits.push(h); store.saveCore('habits'); UI.toast(t('habitAdded')); } },
  addCat: () => catForm(prof()),
  editCat: el => { const p = prof(); catForm(p, (p.cats || []).find(c => c.id === el.dataset.c)); },
  delCat: async el => {
    const p = prof(), c = (p.cats || []).find(c => c.id === el.dataset.c); if (!c) return;
    const n = p.habits.filter(h => h.cat === c.id).length;
    if (!await UI.confirm(t('delCatT', { c: c.name }), n ? t('delCatB', { n }) : t('delCatB0'), { danger: true, ok: t('delete') })) return;
    p.habits.forEach(h => { if (h.cat === c.id) h.cat = 'other'; }); p.cats = p.cats.filter(x => x !== c); store.saveCore('cats');
  },
  profileMenu, moreMenu,
  switchProfile: el => { store.setActive(el.dataset.id); UI.toast(t('switchedTo', { n: prof().name })); },
  addProfile: () => UI.profileForm(null),
  editProfile: el => UI.profileForm(store.profile(el.dataset.id)),
  delProfile: async el => {
    const x = store.profile(el.dataset.id); if (!x) return;
    if (!await UI.confirm(t('delProfT', { n: x.name }), t('delProfB'), { danger: true, ok: t('delete'), typeText: x.name.trim() })) return;
    store.deleteProfile(x.id); UI.toast(t('profileDeleted'));
    if (!store.profiles().length) UI.render();
  },
  demo: () => { const p = App.makeDemo(t('demoName'), App.i18n.lang()); location.hash = 'dashboard'; UI.render(); UI.toast(t('demoAdded', { n: p.name })); },
  setLang: el => { App.i18n.set(el.dataset.l); store.setSetting('lang', el.dataset.l); },
  setPref: el => { const k = el.dataset.k; let v = el.dataset.v; if (k === 'weekStart') v = Number(v); store.setSetting(k, v); },
  retrySync: () => store.retrySync(),
  exportXlsx: () => exportXlsx(prof()), exportCsv: () => exportCsv(prof()), backup: () => backup(),
  clearData: async () => {
    const p = prof();
    if (!await UI.confirm(t('clearData', { n: p.name }), t('clearDataB'), { danger: true, ok: t('clear'), typeText: p.name.trim() })) return;
    store.clearProfileData(p.id); UI.toast(t('cleared'));
  },
  resetAll: async () => {
    if (!await UI.confirm(t('resetAll'), t('resetAllB'), { danger: true, ok: t('reset'), typeText: t('resetWord') })) return;
    store.resetAll(); location.hash = 'today'; UI.render();
  },
  delNote: async el => {
    if (!await UI.confirm(t('delNoteT'), UI.longDate(el.dataset.k), { danger: true, ok: t('delete') })) return;
    const p = prof(), k = el.dataset.k, old = store.note(p.id, k);
    store.setNote(p.id, k, ''); UI.toast(t('noteDeleted'), { label: t('undo'), fn: () => store.setNote(p.id, k, old) });
  },
  writeToday: () => { ui.date = App.today(); location.hash = 'today'; setTimeout(() => { const ta = $('#noteTA'); if (ta) { ta.focus(); ta.scrollIntoView({ block: 'center' }); } }, 60); },
  moreNotes: () => { ui.noteLimit = (ui.noteLimit || 40) + 40; UI.render(); }
};
function refreshWeekly(p) { p.habits.filter(App.isWeekly).forEach(h => { if ($(`[data-card="${h.id}"]`)) UI.refreshDay(p, h.id); }); }
function setAmount(p, h, k, v) {
  const e = store.entry(p.id, k, h.id);
  let val = null;
  if (v > 0) val = { s: App.statusFromValue(h, v), v };
  else if (e && e.s === 'n') val = e;
  UI.quiet = true; store.setEntry(p.id, k, h.id, val); UI.quiet = false; UI.refreshDay(p, h.id); refreshWeekly(p);
}

let noteT = null, noteK = null;
const IN = {
  pickDate: el => { if (D.valid(el.value) && el.value <= App.today()) { ui.date = el.value; UI.render(); } },
  amount: (el, ev) => {
    if (ev.type !== 'change') return;
    const p = prof(), h = findH(p, el.dataset.h); let v = parseFloat(String(el.value).replace(',', '.'));
    if (isNaN(v) || v < 0) v = 0; if (v > 1e6) v = 1e6;
    setAmount(p, h, ui.date, Math.round(v * 100) / 100);
  },
  note: el => {
    const p = prof(), k = ui.date, sv = $('#noteSaved');
    if (sv) sv.textContent = t('typing');
    clearTimeout(noteT); noteK = k;
    noteT = setTimeout(() => { UI.quiet = true; store.setNote(p.id, k, el.value); UI.quiet = false; noteT = null; const s2 = $('#noteSaved'); if (s2) s2.textContent = t('saved'); }, 600);
  },
  from: (el, ev) => { if (ev.type === 'change' && D.valid(el.value)) { ui.from = el.value; UI.render(); } },
  to: (el, ev) => { if (ev.type === 'change' && D.valid(el.value)) { ui.to = el.value; UI.render(); } },
  noteQ: el => { ui.noteQ = el.value; ui.noteLimit = 40; const pos = el.selectionStart; UI.render(); const n = $('[data-in="noteQ"]'); if (n) { n.focus(); try { n.setSelectionRange(pos, pos); } catch (e) { } } },
  active: (el, ev) => { if (ev.type !== 'change') return; const p = prof(); setActive(p, findH(p, el.dataset.h), el.checked); UI.toast(el.checked ? t('resumed') : t('pausedToast')); },
  dayStart: (el, ev) => { if (ev.type === 'change') store.setSetting('dayStart', Number(el.value)); },
  countUntracked: (el, ev) => { if (ev.type === 'change') store.setSetting('countUntracked', el.checked); },
  restore: (el, ev) => { if (ev.type === 'change') { restore(el.files[0]); el.value = ''; } },
  importXl: (el, ev) => { if (ev.type === 'change') { importXl(prof(), el.files[0]); el.value = ''; } }
};
function flushNote() { if (noteT) { clearTimeout(noteT); noteT = null; const ta = $('#noteTA'); const p = prof(); if (ta && p && noteK) { UI.quiet = true; store.setNote(p.id, noteK, ta.value); UI.quiet = false; } } }
UI.flushNote = flushNote;

document.addEventListener('click', e => {
  const el = e.target.closest('[data-act]'); if (!el || el.disabled) return;
  if (el.closest('#modal-root') && !el.closest('.dlg')) return;
  const f = A[el.dataset.act]; if (!f) return;
  if (el.tagName === 'A') e.preventDefault();
  flushNote(); f(el, e);
});
['input', 'change'].forEach(type => document.addEventListener(type, e => {
  const el = e.target.closest && e.target.closest('[data-in]'); if (!el) return;
  const f = IN[el.dataset.in]; if (f) f(el, e);
}));
document.addEventListener('keydown', e => {
  if (e.target.matches && e.target.matches('input.amt') && e.key === 'Enter') { e.target.blur(); }
  if (ui.view === 'today' && !e.target.closest('input,textarea,select,.dlg') && !e.metaKey && !e.ctrlKey) {
    if (e.key === 'ArrowLeft') A.dayNav({ dataset: { d: -1 } });
    if (e.key === 'ArrowRight') A.dayNav({ dataset: { d: 1 } });
  }
});

UI.A = A; UI.IN = IN;
/* ---------- render & routing ---------- */
const VIEWS = { today: 'vToday', dashboard: 'vDashboard', calendar: 'vCalendar', habits: 'vHabits', analytics: 'vAnalytics', reflections: 'vReflections', profiles: 'vProfiles', preferences: 'vPrefs' };
const AFTER = { dashboard: 'afterDashboard', calendar: 'afterCalendar', analytics: 'afterAnalytics', habits: 'afterHabits' };
let lastView = null;
function applyTheme() {
  const th = store.settings().theme, r = document.documentElement;
  if (th === 'light' || th === 'dark') r.setAttribute('data-mode', th); else r.removeAttribute('data-mode');
  r.lang = App.i18n.lang() === 'kz' ? 'kk' : 'en';
  document.title = t('appName') + ' · ' + t('tagline');
}
UI.render = () => {
  UI.clearCharts(); applyTheme();
  const y = window.scrollY, same = lastView === ui.view;
  const app = $('#app'), p = prof();
  app.innerHTML = UI.shell();
  const main = $('#main');
  try {
    if (ui.admin && store.adminPriv) { app.innerHTML = '<main id="main" class="adminmain" tabindex="-1"></main>'; $('#main').innerHTML = UI.vConsole(); UI.afterConsole(); lastView = 'admin'; return; }
  if (!store.profiles().length) { app.innerHTML = '<main id="main" class="lockmain" tabindex="-1"></main>'; $('#main').innerHTML = UI.vWelcome(); UI.afterWelcome(); lastView = 'welcome'; return; }
    if (!p) { app.innerHTML = '<main id="main" class="lockmain" tabindex="-1"></main>'; $('#main').innerHTML = UI.vLock(); UI.afterLock(); lastView = 'lock'; return; }
    main.innerHTML = UI[VIEWS[ui.view]](p);
    if (AFTER[ui.view]) UI[AFTER[ui.view]](p);
  } catch (err) {
    console.error(err);
    main.innerHTML = `<section class="page"><div class="empty card"><h2>${esc(t('oops'))}</h2><p class="muted">${esc(String(err && err.message || err))}</p><button class="btn primary" data-act="go" data-v="today">${esc(t('today'))}</button></div></section>`;
  }
  if (same) window.scrollTo(0, y); else { window.scrollTo(0, 0); if (lastView) main.focus({ preventScroll: true }); }
  lastView = ui.view;
};
function route() {
  flushNote();
  const v = location.hash.slice(1);
  ui.view = VIEWS[v] ? v : 'today';
  if (ui.view === 'today' && !ui.date) ui.date = App.today();
  UI.render();
}
window.addEventListener('hashchange', route);

store.on(what => {
  if (what === 'status') { UI.paintStatus(); return; }
  if (UI.quiet) return;
  if (what === 'remote') {
    const ae = document.activeElement;
    if (ae && (ae.id === 'noteTA' || (ae.matches && ae.matches('input,textarea'))) ) return;
    App.i18n.set(store.settings().lang);
    UI.render(); return;
  }
  if (what === 'ready') { App.i18n.set(store.settings().lang); UI.render(); return; }
  UI.render();
});

/* gentle in-app reminders, and a new day rolling over while open */
const notified = new Set(); let lastToday = null;
setInterval(() => {
  const p = prof(); if (!p) return;
  const td = App.today();
  if (lastToday && td !== lastToday && ui.date === lastToday && ui.view === 'today' && !(document.activeElement && document.activeElement.id === 'noteTA')) { ui.date = td; UI.render(); }
  lastToday = td;
  const now = new Date().toTimeString().slice(0, 5);
  p.habits.forEach(h => {
    if (!h.active || !h.reminder || !App.sched(h, td) || store.entry(p.id, td, h.id)) return;
    const key = p.id + h.id + td;
    if (h.reminder <= now && !notified.has(key)) { notified.add(key); if (h.reminder >= new Date(Date.now() - 5 * 6e4).toTimeString().slice(0, 5)) UI.toast(t('reminderToast', { h: h.name })); }
  });
}, 30000);
window.addEventListener('pagehide', flushNote);
document.addEventListener('visibilitychange', () => { if (document.hidden) flushNote(); });

/* boot */
App.boot = () => {
  store.loadLocal();
  App.i18n.set(store.settings().lang);
  route();
  store.init();
  lastToday = App.today();
};
})();
