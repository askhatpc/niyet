/* ui-pages.js — shell, Today, Dashboard, Calendar, Analytics */
(() => {
'use strict';
const { D, store, stats: S } = App;
const UI = App.UI, ui = UI.state, t = UI.t, esc = UI.esc, I = UI.icon;

UI.NAV = [
  ['today', 'today'], ['dashboard', 'home'], ['calendar', 'cal'], ['habits', 'list'],
  ['analytics', 'chart'], ['reflections', 'note'], ['profiles', 'users'], ['preferences', 'gear']
];

UI.shell = () => {
  const p = store.activeProfile();
  const nav = UI.NAV.map(([v, ic]) => `<a href="#${v}" class="nav-a ${ui.view === v ? 'on' : ''}" ${ui.view === v ? 'aria-current="page"' : ''}>${I(ic)}<span>${esc(t('nav_' + v))}</span></a>`).join('');
  const mob = ['today', 'dashboard', 'calendar', 'habits'].map(v => { const ic = UI.NAV.find(n => n[0] === v)[1]; return `<a href="#${v}" class="tab ${ui.view === v ? 'on' : ''}">${I(ic)}<span>${esc(t('nav_' + v))}</span></a>`; }).join('')
    + `<button class="tab ${['analytics', 'reflections', 'profiles', 'preferences'].includes(ui.view) ? 'on' : ''}" data-act="moreMenu">${I('more')}<span>${esc(t('more'))}</span></button>`;
  const chip = p ? `<button class="pchip" data-act="profileMenu" aria-label="${esc(t('switchProfile'))}"><span class="av" style="--pc:${esc(p.color)}">${esc((p.name || '?').trim().charAt(0).toUpperCase())}</span><span class="pchip-n">${esc(p.name)}</span>${I('down')}</button>` : '';
  const lockBtn = p ? `<button class="ib sm lockb" data-act="lockNow" title="${esc(t('lockNow'))}" aria-label="${esc(t('lockNow'))}">${I('lock')}</button>` : '';
  return `<aside class="side">
      <a class="brand" href="#today">${UI.star(0.62, { cls: 'logo', label: '' })}<span><b>${esc(t('appName'))}</b><small>${esc(t('tagline'))}</small></span></a>
      <nav class="nav" aria-label="${esc(t('mainNav'))}">${nav}</nav>
      <div class="side-foot">${chip}<div class="side-row"><div class="sync-slot">${UI.statusHTML()}</div>${lockBtn}</div></div>
    </aside>
    <header class="top"><a class="brand sm" href="#today">${UI.star(0.62, { cls: 'logo', label: '' })}<b>${esc(t('appName'))}</b></a><div class="top-r"><div class="sync-slot">${UI.statusHTML()}</div>${lockBtn}${chip}</div></header>
    <main id="main" tabindex="-1"></main>
    <nav class="tabs" aria-label="${esc(t('mainNav'))}">${mob}</nav>`;
};

/* ---------- TODAY / DAILY TRACKER ---------- */
const PROMPTS = ['prompt1', 'prompt2', 'prompt3', 'prompt4', 'prompt5'];

UI.cardHTML = (p, h, k) => {
  const e = store.entry(p.id, k, h.id), s = e ? e.s : '';
  const amt = h.kind === 'amount';
  const td = App.today();
  let meta = [];
  if (amt && h.target > 0) meta.push(t('goalOf', { n: UI.targetText(h) }));
  if (App.isWeekly(h)) {
    const ws = D.weekStart(k, store.settings().weekStart); let c = 0;
    for (let i = 0; i < 7; i++) { const x = store.entry(p.id, D.add(ws, i), h.id); if (x && x.s === 'd') c++; else if (x && x.s === 'p') c += 0.5; }
    meta.push(t('weekProgress', { c: UI.num(c), n: h.freq.times }));
  } else if ((h.freq || {}).type !== 'daily') meta.push(UI.freqText(h));
  if (h.reminder && k === td) meta.push(I('bell', 'ic-s') + esc(h.reminder));
  const stLabel = { d: t('sDone'), p: t('sPartial'), m: t('sMissed'), n: t('sNA') }[s] || '';
  let ctl;
  if (amt) {
    const v = e && e.v != null ? e.v : '';
    const step = h.target >= 50 ? 10 : 1;
    ctl = `<div class="stepper" role="group" aria-label="${esc(t('amountFor', { h: h.name }))}">
      <button class="ib" data-act="step" data-h="${h.id}" data-d="-${step}" aria-label="−${step}">${I('minus')}</button>
      <input class="amt" type="number" inputmode="decimal" min="0" step="any" value="${esc(v)}" placeholder="0" data-in="amount" data-h="${h.id}" aria-label="${esc(h.name)}">
      <button class="ib" data-act="step" data-h="${h.id}" data-d="${step}" aria-label="+${step}">${I('plus')}</button>
      ${h.unit ? `<span class="unit">${esc(h.unit)}</span>` : ''}
    </div>
    <div class="seg" role="group"><button class="${s === 'n' ? 'on' : ''}" data-act="mark" data-s="n" data-h="${h.id}" aria-pressed="${s === 'n'}">${esc(t('bNA'))}</button></div>`;
  } else {
    ctl = `<div class="seg" role="group" aria-label="${esc(t('statusFor', { h: h.name }))}">
      ${['p', 'm', 'n'].map(x => `<button class="${s === x ? 'on' : ''}" data-act="mark" data-s="${x}" data-h="${h.id}" aria-pressed="${s === x}">${esc(t({ p: 'bPartial', m: 'bMissed', n: 'bNA' }[x]))}</button>`).join('')}
    </div>`;
  }
  const prog = amt && h.target > 0 ? `<div class="hprog"><span style="width:${Math.min(100, Math.round(((e && e.v) || 0) / h.target * 100))}%"></span></div>` : '';
  return `<article class="hcard s-${s || 'none'}" data-card="${h.id}" style="--hc:${esc(h.color)}">
    <button class="hmain" data-act="toggle" data-h="${h.id}" aria-pressed="${s === 'd'}">
      <span class="hicon">${I(h.icon)}</span>
      <span class="htext"><b>${esc(h.name)}</b><small>${meta.join(' · ')}${h.desc ? `${meta.length ? ' · ' : ''}<i>${esc(h.desc)}</i>` : ''}</small></span>
      <span class="hstate">${stLabel ? `<em>${esc(stLabel)}</em>` : ''}<span class="hcheck">${I(s === 'd' ? 'check' : s === 'n' ? 'minus' : 'check')}</span></span>
    </button>
    <div class="hctl">${ctl}</div>${prog}
  </article>`;
};

UI.daySummaryHTML = (p, k) => {
  const ds = S.day(p, k), td = App.today();
  const line = ds.exp ? t('xOfY', { x: ds.d, y: ds.exp }) + (ds.pa ? ' · ' + t('nPartly', { n: ds.pa }) : '') + (ds.na ? ' · ' + t('nNA', { n: ds.na }) : '') : t('nothingScheduled');
  let msg;
  if (!ds.exp) msg = t('restDay');
  else if (!ds.tracked) msg = k === td ? t('freshDay') : t('notRecorded');
  else if (ds.rate >= 0.999) msg = t('allDone');
  else if (ds.rate >= (p.goal || 60) / 100) msg = t('goalMet');
  else msg = t('keepGoing');
  return `<div class="sum-fig">${UI.star(ds.exp && ds.tracked ? ds.rate : 0, { label: UI.pct(ds.rate) })}<div class="sum-pct"><b>${ds.exp ? (ds.tracked ? UI.pct(ds.rate) : '0%') : '—'}</b></div></div>
    <div class="sum-txt"><p class="sum-line">${esc(line)}</p><p class="muted">${esc(msg)}</p></div>`;
};

UI.vToday = (p) => {
  const td = App.today();
  const k = ui.date && ui.date <= td ? ui.date : td;
  ui.date = k;
  const sch = p.habits.filter(h => App.sched(h, k));
  const extra = p.habits.filter(h => !App.sched(h, k) && (store.entry(p.id, k, h.id) || (h.active && k >= h.start && !App.paused(h, k))));
  const notStarted = p.habits.filter(h => h.start > k).length;
  const due = k === td ? sch.filter(h => h.reminder && !store.entry(p.id, k, h.id) && h.reminder <= new Date().toTimeString().slice(0, 5)) : [];
  const groups = [];
  sch.forEach(h => { let g = groups.find(g => g.cat === h.cat); if (!g) groups.push(g = { cat: h.cat, items: [] }); g.items.push(h); });
  const pr = PROMPTS[D.diff('2024-01-01', k) % PROMPTS.length];
  const isToday = k === td;
  return `<section class="page today">
    <div class="dayhead">
      <button class="ib lg" data-act="dayNav" data-d="-1" aria-label="${esc(t('prevDay'))}">${I('chevL')}</button>
      <div class="dayhead-t"><h1>${esc(isToday ? t('today') : UI.wdName(k))}</h1><p>${esc(isToday ? UI.wdName(k) + ', ' : '')}${esc(UI.longDate(k))}</p></div>
      <button class="ib lg" data-act="dayNav" data-d="1" ${isToday ? 'disabled' : ''} aria-label="${esc(t('nextDay'))}">${I('chevR')}</button>
      <div class="dayhead-r"><label class="sr" for="dpick">${esc(t('pickDate'))}</label><input id="dpick" type="date" value="${k}" max="${td}" data-in="pickDate">
        ${isToday ? '' : `<button class="btn soft" data-act="goToday">${esc(t('backToday'))}</button>`}</div>
    </div>
    <div class="today-grid">
      <div class="today-main">
        ${UI.privacyBanner(p)}
        <div class="daysum card" id="daySum">${UI.daySummaryHTML(p, k)}</div>
        ${due.length ? `<div class="remind">${I('bell')}<span>${esc(t('gentleReminder'))}: ${due.map(h => `<b>${esc(h.name)}</b> (${esc(h.reminder)})`).join(', ')}</span></div>` : ''}
        ${!p.habits.length ? `<div class="empty card">${I('sparkle')}<h2>${esc(t('noHabitsT'))}</h2><p>${esc(t('noHabitsB'))}</p><div class="row"><button class="btn primary" data-act="addHabit">${esc(t('addHabit'))}</button><button class="btn soft" data-act="addTemplate">${esc(t('useTemplate'))}</button></div></div>` : ''}
        ${p.habits.length && !sch.length ? `<div class="empty card"><p>${esc(t('noneScheduled'))}</p>${notStarted ? `<p class="muted">${esc(t('startsLater'))}</p>` : ''}</div>` : ''}
        ${groups.map(g => `<div class="grp"><h3 class="grp-h"><span class="cdot" style="background:${esc(UI.catColor(p, g.cat))}"></span>${esc(UI.catLabel(p, g.cat))}</h3><div class="cards">${g.items.map(h => UI.cardHTML(p, h, k)).join('')}</div></div>`).join('')}
        ${extra.length ? `<details class="extra"><summary>${esc(t('notScheduled', { n: extra.length }))}</summary><p class="muted small">${esc(t('notScheduledB'))}</p><div class="cards">${extra.map(h => UI.cardHTML(p, h, k)).join('')}</div></details>` : ''}
      </div>
      <aside class="today-side">
        <div class="card refl">
          <div class="refl-h"><h2>${esc(t('reflection'))}</h2><span class="saved-note" id="noteSaved" aria-live="polite"></span></div>
          <label class="muted small" for="noteTA">${esc(t(pr))}</label>
          <textarea id="noteTA" rows="7" data-in="note" placeholder="${esc(t('notePh'))}">${esc(store.note(p.id, k))}</textarea>
        </div>
        ${p.intention ? `<div class="card intention"><h3>${esc(t('myIntention'))}</h3><p>${esc(p.intention)}</p></div>` : ''}
      </aside>
    </div>
  </section>`;
};

UI.refreshDay = (p, hid) => {
  const k = ui.date;
  if (hid) {
    const old = UI.$(`[data-card="${hid}"]`), h = p.habits.find(x => x.id === hid);
    if (old && h) {
      const ae = document.activeElement, wasAmt = ae && ae.dataset && ae.dataset.in === 'amount' && ae.dataset.h === hid;
      const tmp = document.createElement('div'); tmp.innerHTML = UI.cardHTML(p, h, k);
      const nw = tmp.firstElementChild; old.replaceWith(nw);
      if (wasAmt) { const i = UI.$('.amt', nw); if (i) i.focus(); }
      else if (ae && ae.dataset && ae.dataset.act) { const b = UI.$(`[data-act="${ae.dataset.act}"][data-h="${hid}"]${ae.dataset.s ? `[data-s="${ae.dataset.s}"]` : ''}${ae.dataset.d ? `[data-d="${ae.dataset.d}"]` : ''}`, nw); if (b) b.focus(); }
    }
    // weekly habits show progress text that may change on other cards: cheap to refresh all weekly cards
  }
  const sum = UI.$('#daySum'); if (sum) sum.innerHTML = UI.daySummaryHTML(p, k);
};

/* ---------- DASHBOARD ---------- */
UI.vDashboard = (p) => {
  const td = App.today(), ws = store.settings().weekStart;
  const ds = S.day(p, td), st = S.streaks(p);
  const w0 = D.weekStart(td, ws), wk = S.period(p, w0, D.add(w0, 6));
  const mo = S.period(p, D.monthStart(td), D.monthEnd(td));
  const all = S.period(p, S.first(p), td);
  const tiles = [
    [t('tToday'), ds.exp ? `${ds.d}<small>/${ds.exp}</small>` : '—', ds.tracked ? UI.pct(ds.rate) : t('notStarted')],
    [t('tStreak'), `${st.cur}<small> ${t('days')}</small>`, t('streakRule', { g: p.goal || 60 })],
    [t('tBest'), `${st.best}<small> ${t('days')}</small>`, st.bestEnd ? t('endedOn', { d: UI.shortDate(st.bestEnd) }) : ''],
    [t('tWeek'), UI.pct(wk.rate), t('daysTracked', { a: wk.tracked, b: wk.days })],
    [t('tMonth'), UI.pct(mo.rate), t('daysTracked', { a: mo.tracked, b: mo.days })],
    [t('tOverall'), UI.pct(all.rate), t('sinceDate', { d: UI.shortDate(S.first(p)) })]
  ];
  const weekCols = [...Array(7)].map((_, i) => { const k = D.add(w0, i), s = wk.series[i]; return { label: t('wdShort')[D.wd(k)], rate: s.rate, cls: (k === td ? 'cur ' : '') + (k > td ? 'fut' : ''), title: UI.longDate(k) }; });
  const r30 = [D.add(td, -29), td];
  const hs = p.habits.map(h => ({ h, s: S.habit(p, h, r30[0], r30[1]) })).filter(x => x.s.exp >= 3);
  const top = [...hs].sort((a, b) => b.s.rate - a.s.rate).slice(0, 3);
  const low = [...hs].sort((a, b) => a.s.rate - b.s.rate).filter(x => x.s.rate < 0.8 && (hs.length <= 3 ? x !== top[0] : !top.includes(x))).slice(0, 3);
  const hr = new Date().getHours();
  const greet = t(hr < 12 ? 'greetM' : hr < 18 ? 'greetD' : 'greetE', { n: p.name });
  const toRow = x => ({ label: x.h.name, rate: x.s.rate, icon: x.h.icon, color: x.h.color, sub: x.s.cur ? t('nDayRun', { n: x.s.cur }) : '' });
  return `<section class="page dash">
    <div class="page-h"><div><h1>${esc(t('yourProgress'))}</h1><p class="muted">${esc(greet)}</p></div><button class="btn primary" data-act="go" data-v="today">${I('today')}${esc(t('trackToday'))}</button></div>
    ${UI.privacyBanner(p)}
    <div class="hero card">
      <div class="hero-fig">${UI.star(ds.exp && ds.tracked ? ds.rate : 0)}<div class="hero-pct"><b>${ds.exp ? UI.pct(ds.tracked ? ds.rate : 0) : '—'}</b><span>${esc(t('today'))}</span></div></div>
      <div class="tiles">${tiles.map(x => `<div class="tile"><span class="tile-l">${esc(x[0])}</span><b class="tile-v">${x[1]}</b><span class="tile-s">${esc(x[2])}</span></div>`).join('')}</div>
    </div>
    <div class="g2">
      <div class="card"><div class="card-h"><h2>${esc(t('thisWeek'))}</h2><span class="muted small">${esc(UI.shortDate(w0))} – ${esc(UI.shortDate(D.add(w0, 6)))}</span></div>${UI.cols(weekCols, { cls: 'week' })}</div>
      <div class="card"><div class="card-h"><h2>${esc(UI.monthTitle(td))}</h2><button class="btn-link" data-act="go" data-v="calendar">${esc(t('openCalendar'))}</button></div>${UI.miniMonth(p, td)}${UI.legend()}</div>
    </div>
    <div class="g2">
      <div class="card"><div class="card-h"><h2>${esc(t('mostConsistent'))}</h2><span class="muted small">${esc(t('last30'))}</span></div>${UI.bars(top.map(toRow), { empty: t('needMoreDays') })}</div>
      <div class="card"><div class="card-h"><h2>${esc(t('roomToGrow'))}</h2><span class="muted small">${esc(t('last30'))}</span></div>${low.length ? UI.bars(low.map(toRow)) + `<p class="muted small gentle">${esc(t('roomNote'))}</p>` : `<p class="empty-s">${esc(hs.length ? t('allSteady') : t('needMoreDays'))}</p>`}</div>
    </div>
    <div class="card"><div class="card-h"><h2>${esc(t('last30Days'))}</h2><button class="btn-link" data-act="go" data-v="analytics">${esc(t('seeAnalytics'))}</button></div><div class="fig" id="dashLine"></div></div>
  </section>`;
};
UI.afterDashboard = (p) => {
  const td = App.today();
  const ser = S.period(p, D.add(td, -29), td).series;
  UI.mountChart(UI.$('#dashLine'), el => UI.lineChart(el, ser));
};

UI.legend = () => `<div class="legend"><span><i class="lg h-none"></i>${esc(t('lgNone'))}</span><span><i class="lg h0"></i>0%</span><span><i class="lg h1"></i></span><span><i class="lg h2"></i></span><span><i class="lg h3"></i></span><span><i class="lg h4"></i>100%</span></div>`;

UI.miniMonth = (p, k, big) => {
  const ws = store.settings().weekStart, ms = D.monthStart(k), me = D.monthEnd(k), td = App.today();
  const g0 = D.weekStart(ms, ws), ps = S.period(p, ms, me);
  const heads = [...Array(7)].map((_, i) => `<span class="mh">${esc(t('wdShort')[(ws + i) % 7])}</span>`).join('');
  let cells = '';
  for (let c = g0; c <= me || D.wd(c) !== ws; c = D.add(c, 1)) {
    if (c < ms || c > me) { cells += `<span class="mc out"></span>`; continue; }
    const s = ps.series[D.diff(ms, c)];
    const note = big && store.note(p.id, c);
    cells += `<button class="mc ${UI.heat(s)} ${c === td ? 'is-td' : ''}" data-act="openDay" data-k="${c}" ${c > td ? 'disabled' : ''} aria-label="${esc(UI.longDate(c))}: ${esc(s.rate == null ? t('noRecord') : UI.pct(s.rate))}">
      <span class="mc-d">${Number(c.slice(8))}</span>${big && s.rate != null ? `<span class="mc-p">${UI.pct(s.rate)}</span>` : ''}${note ? `<span class="mc-n" title="${esc(t('hasNote'))}">${I('note')}</span>` : ''}</button>`;
  }
  return `<div class="mgrid ${big ? 'big' : ''}">${heads}${cells}</div>`;
};

/* ---------- CALENDAR ---------- */
UI.vCalendar = (p) => {
  const td = App.today();
  const mk = ui.calMonth || D.monthStart(td); ui.calMonth = mk;
  const ms = mk, me = D.monthEnd(mk), ps = S.period(p, ms, me);
  const best = ps.series.filter(s => s.rate != null).sort((a, b) => b.rate - a.rate)[0];
  const notes = ps.series.filter(s => store.note(p.id, s.k)).length;
  const isCur = ms === D.monthStart(td);
  return `<section class="page cal">
    <div class="page-h"><div><h1>${esc(t('nav_calendar'))}</h1><p class="muted">${esc(t('calSub'))}</p></div></div>
    <div class="g-cal">
      <div class="card">
        <div class="monnav"><button class="ib" data-act="calNav" data-d="-1" aria-label="${esc(t('prevMonth'))}">${I('chevL')}</button><h2>${esc(UI.monthTitle(ms))}</h2><button class="ib" data-act="calNav" data-d="1" ${isCur ? 'disabled' : ''} aria-label="${esc(t('nextMonth'))}">${I('chevR')}</button>${isCur ? '' : `<button class="btn-link" data-act="calNav" data-d="0">${esc(t('thisMonth'))}</button>`}</div>
        ${UI.miniMonth(p, ms, true)}
        ${UI.legend()}
        <p class="muted small">${esc(t('calHint'))}</p>
      </div>
      <div class="card msum">
        <h2>${esc(t('monthSummary'))}</h2>
        <dl class="kv">
          <div><dt>${esc(t('completion'))}</dt><dd>${UI.pct(ps.rate)}</dd></div>
          <div><dt>${esc(t('daysWithRecords'))}</dt><dd>${ps.tracked} / ${ps.days}</dd></div>
          <div><dt>${esc(t('fullDays'))}</dt><dd>${ps.perfect}</dd></div>
          <div><dt>${esc(t('habitsDone'))}</dt><dd>${ps.d}</dd></div>
          <div><dt>${esc(t('partly'))}</dt><dd>${ps.pa}</dd></div>
          <div><dt>${esc(t('reflections'))}</dt><dd>${notes}</dd></div>
          <div><dt>${esc(t('bestDay'))}</dt><dd>${best ? esc(UI.shortDate(best.k)) + ' · ' + UI.pct(best.rate) : '—'}</dd></div>
        </dl>
      </div>
    </div>
    <div class="card"><div class="card-h"><h2>${esc(t('yearView'))}</h2><span class="muted small">${esc(t('last12m'))}</span></div><div class="scroll yr-wrap" id="yrWrap">${UI.yearGrid(p)}</div>${UI.legend()}</div>
  </section>`;
};
UI.yearGrid = (p) => {
  const td = App.today(), ws = store.settings().weekStart;
  const end = D.add(D.weekStart(td, ws), 6), start = D.add(D.weekStart(td, ws), -52 * 7);
  const ps = S.period(p, start, end);
  let cols = '', months = '', lastM = D.add(start, 6).slice(0, 7) !== start.slice(0, 7) ? start.slice(0, 7) : '';
  for (let w = 0; w < 53; w++) {
    let col = '';
    for (let i = 0; i < 7; i++) {
      const k = D.add(start, w * 7 + i), s = ps.series[w * 7 + i];
      col += `<button class="yc ${UI.heat(s)}" data-act="openDay" data-k="${k}" ${k > td ? 'disabled' : ''} title="${esc(UI.longDate(k))} · ${esc(s.rate == null ? t('noRecord') : UI.pct(s.rate))}" aria-label="${esc(UI.longDate(k))}"></button>`;
    }
    const m0 = D.add(start, w * 7).slice(0, 7);
    const show = m0 !== lastM && w < 51; if (m0 !== lastM) lastM = m0;
    months += `<span>${show ? esc(UI.monName(Number(m0.slice(5)) - 1).slice(0, 3)) : ''}</span>`;
    cols += `<div class="ycol">${col}</div>`;
  }
  const wl = [...Array(7)].map((_, i) => `<span>${i % 2 === 0 ? esc(t('wdShort')[(ws + i) % 7]) : ''}</span>`).join('');
  return `<div class="yr"><div class="yr-m">${months}</div><div class="yr-b"><div class="yr-wd">${wl}</div><div class="yr-g">${cols}</div></div></div>`;
};
UI.afterCalendar = () => { const w = UI.$('#yrWrap'); if (w) w.scrollLeft = w.scrollWidth; };

/* ---------- ANALYTICS ---------- */
UI.periodRange = (id) => {
  const td = App.today(), ws = store.settings().weekStart;
  switch (id) {
    case 'today': return [td, td];
    case 'week': { const a = D.weekStart(td, ws); return [a, D.add(a, 6)]; }
    case 'month': return [D.monthStart(td), D.monthEnd(td)];
    case 'lastmonth': { const a = D.addMonths(td, -1); return [a, D.monthEnd(a)]; }
    case 'd30': return [D.add(td, -29), td];
    case 'd90': return [D.add(td, -89), td];
    default: {
      let a = ui.from && D.valid(ui.from) ? ui.from : D.add(td, -13), b = ui.to && D.valid(ui.to) ? ui.to : td;
      if (a > b) [a, b] = [b, a];
      if (D.diff(a, b) > 1100) a = D.add(b, -1100);
      return [a, b];
    }
  }
};
const PERIODS = ['today', 'week', 'month', 'lastmonth', 'd30', 'd90', 'custom'];

UI.vAnalytics = (p) => {
  const [a, b] = UI.periodRange(ui.period), td = App.today();
  const ps = S.period(p, a, b);
  const len = D.diff(a, b) + 1, pa = D.add(a, -len), pb = D.add(a, -1);
  const prev = S.period(p, pa, pb);
  const delta = ps.rate != null && prev.rate != null ? Math.round((ps.rate - prev.rate) * 100) : null;
  const tiles = [
    [t('completion'), UI.pct(ps.rate), delta == null ? t('noCompare') : (delta === 0 ? t('sameAsBefore') : (delta > 0 ? '+' : '') + delta + ' ' + t('ptsVsPrev'))],
    [t('habitsDone'), ps.d, t('nPartly', { n: ps.pa })],
    [t('notYet'), ps.mi, t('nNA', { n: ps.na })],
    [t('daysWithRecords'), `${ps.tracked}<small>/${ps.days}</small>`, t('fullDaysN', { n: ps.perfect })]
  ];
  // trend buckets
  let buckets = [];
  const end = D.min(b, td);
  if (len <= 14) buckets = ps.series.map(s => ({ label: len <= 7 ? t('wdShort')[D.wd(s.k)] : String(Number(s.k.slice(8))), rate: s.rate, title: UI.longDate(s.k), cls: s.k > td ? 'fut' : '' }));
  else if (len <= 120) {
    const ws = store.settings().weekStart;
    for (let w = D.weekStart(a, ws); w <= end; w = D.add(w, 7)) {
      const x = S.period(p, D.max(w, a), D.min(D.add(w, 6), b)); buckets.push({ label: UI.shortDate(D.max(w, a)), rate: x.rate, title: UI.shortDate(D.max(w, a)) + ' – ' + UI.shortDate(D.min(D.add(w, 6), b)) });
    }
  } else {
    for (let mm = D.monthStart(a); mm <= end; mm = D.addMonths(mm, 1)) {
      const x = S.period(p, D.max(mm, a), D.min(D.monthEnd(mm), b)); buckets.push({ label: UI.monName(Number(mm.slice(5)) - 1).slice(0, 3), rate: x.rate, title: UI.monthTitle(mm) });
    }
  }
  const rows = p.habits.map(h => ({ h, s: S.habit(p, h, a, b) })).filter(x => x.s.exp || x.s.d || x.s.pa || x.s.na || x.h.active);
  const cats = S.categories(p, a, b);
  const wdr = S.weekdays(p, a, b), ws = store.settings().weekStart;
  const wdCols = [...Array(7)].map((_, i) => { const d = (ws + i) % 7; return { label: t('wdShort')[d], rate: wdr[d] }; });
  const chips = PERIODS.map(id => `<button class="chip ${ui.period === id ? 'on' : ''}" data-act="period" data-p="${id}" aria-pressed="${ui.period === id}">${esc(t('per_' + id))}</button>`).join('');
  return `<section class="page ana">
    <div class="page-h"><div><h1>${esc(t('nav_analytics'))}</h1><p class="muted">${esc(UI.longDate(a))}${a !== b ? ' – ' + esc(UI.longDate(b)) : ''}</p></div></div>
    <div class="filters"><div class="chips scroll" role="group" aria-label="${esc(t('period'))}">${chips}</div>
      ${ui.period === 'custom' ? `<div class="custom"><label>${esc(t('from'))}<input type="date" value="${a}" max="${td}" data-in="from"></label><label>${esc(t('to'))}<input type="date" value="${b}" data-in="to"></label></div>` : ''}</div>
    <div class="tiles row4">${tiles.map(x => `<div class="tile card"><span class="tile-l">${esc(x[0])}</span><b class="tile-v">${x[1]}</b><span class="tile-s">${esc(x[2])}</span></div>`).join('')}</div>
    ${len > 1 ? `<div class="card"><div class="card-h"><h2>${esc(t('dailyProgress'))}</h2></div><div class="fig" id="anaLine"></div></div>` : ''}
    <div class="g2">
      <div class="card"><div class="card-h"><h2>${esc(t(len <= 14 ? 'byDay' : len <= 120 ? 'byWeek' : 'byMonth'))}</h2></div>${UI.cols(buckets, { cls: buckets.length > 10 ? 'dense' : '' })}</div>
      <div class="card"><div class="card-h"><h2>${esc(t('byWeekday'))}</h2></div>${UI.cols(wdCols)}<p class="muted small">${esc(t('weekdayNote'))}</p></div>
    </div>
    <div class="card"><div class="card-h"><h2>${esc(t('habitDetails'))}</h2></div>
      ${rows.length ? `<div class="tbl-wrap"><table class="tbl stack"><thead><tr><th>${esc(t('habit'))}</th><th>${esc(t('completion'))}</th><th class="n">${esc(t('done'))}</th><th class="n">${esc(t('partly'))}</th><th class="n">${esc(t('notYet'))}</th><th class="n">${esc(t('amount'))}</th><th class="n">${esc(t('streakNow'))}</th></tr></thead><tbody>
      ${rows.map(({ h, s }) => `<tr><td><span class="tn"><span class="dotic" style="--hc:${esc(h.color)}">${I(h.icon)}</span>${esc(h.name)}${h.active ? '' : ` <em class="tag">${esc(t('paused'))}</em>`}</span></td>
        <td><span class="mbar"><span style="width:${s.rate == null ? 0 : Math.round(s.rate * 100)}%;background:${esc(h.color)}"></span></span> ${UI.pct(s.rate)}</td>
        <td class="n">${App.isWeekly(h) ? `${s.d}` : s.d}</td><td class="n">${s.pa}</td><td class="n">${App.isWeekly(h) ? '—' : s.mi}</td>
        <td class="n">${h.kind === 'amount' ? `${UI.num(s.total)}${s.targetTotal ? ' / ' + UI.num(s.targetTotal) : ''} ${esc(h.unit || '')}` : '—'}</td>
        <td class="n">${s.cur}${App.isWeekly(h) ? ' ' + esc(t('wk')) : ''}</td></tr>`).join('')}
      </tbody></table></div>` : `<p class="empty-s">${esc(t('noDataYet'))}</p>`}
    </div>
    <div class="card"><div class="card-h"><h2>${esc(t('byCategory'))}</h2></div>${UI.bars(cats.map(c => ({ label: UI.catLabel(p, c.cat), rate: c.rate, color: UI.catColor(p, c.cat), sub: t('nHabits', { n: c.n }) })))}</div>
    <details class="card how"><summary>${I('info')}${esc(t('howCalc'))}</summary><ul>${['how1', 'how2', 'how3', 'how4', 'how5', 'how6'].map(x => `<li>${esc(t(x, { g: p.goal || 60 }))}</li>`).join('')}</ul></details>
  </section>`;
};
UI.afterAnalytics = (p) => {
  const [a, b] = UI.periodRange(ui.period);
  const ser = S.period(p, a, b).series;
  UI.mountChart(UI.$('#anaLine'), el => UI.lineChart(el, ser));
};
})();

App.UI.privacyBanner = (p) => {
  const UI = App.UI, t = UI.t, esc = UI.esc, I = UI.icon, st = App.store;
  const needPw = !st.isProt(p) && !p.demo, needAdmin = !st.hasAdmin();
  if (!needPw && !needAdmin) return '';
  return `<div class="privacy card">${I('shield')}<div><b>${esc(t('privT'))}</b><p class="muted small">${esc(needPw ? t('privPw') : '')}${needPw && needAdmin ? ' ' : ''}${esc(needAdmin ? t('privAdmin') : '')}</p></div>
    <div class="row">${needPw ? `<button class="btn primary" data-act="setPw">${esc(t('setPassword'))}</button>` : ''}${needAdmin ? `<button class="btn soft" data-act="setAdmin">${esc(t('setAdmin'))}</button>` : ''}</div></div>`;
};
