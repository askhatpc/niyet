/* ui-base.js — helpers, icons, shell, modal, toast, charts */
(() => {
'use strict';
const { D, store } = App;
const UI = App.UI = {};
UI.state = { view: 'today', date: null, period: 'month', from: null, to: null, calMonth: null, habitTab: 'active', noteQ: '' };

const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
UI.esc = esc;
UI.$ = (s, r) => (r || document).querySelector(s);
UI.$$ = (s, r) => [...(r || document).querySelectorAll(s)];
UI.pct = x => x == null ? '—' : Math.round(x * 100) + '%';
UI.num = x => { const r = Math.round(x * 10) / 10; return String(r); };
const t = UI.t = (k, v) => App.i18n.t(k, v);

/* ---------- dates in words ---------- */
UI.wdName = (k, short) => t(short ? 'wdShort' : 'wdLong')[D.wd(k)];
UI.monName = (mi, gen) => t(gen ? 'monGen' : 'monNom')[mi];
const L = () => App.i18n.lang();
UI.longDate = k => { const [y, m, d] = k.split('-').map(Number); return L() === 'kz' ? `${y} ж. ${d} ${UI.monName(m - 1, true)}` : L() === 'ru' ? `${d} ${UI.monName(m - 1, true)} ${y} г.` : `${d} ${UI.monName(m - 1)} ${y}`; };
UI.shortDate = k => { const [, m, d] = k.split('-').map(Number); return L() === 'en' ? `${d} ${UI.monName(m - 1).slice(0, 3)}` : `${d} ${UI.monName(m - 1, true).slice(0, 3)}`; };
UI.monthTitle = k => { const [y, m] = k.split('-').map(Number); return L() === 'kz' ? `${y} ж. ${UI.monName(m - 1)}` : `${UI.monName(m - 1)} ${y}`; };
UI.LANGS = [['en', 'English'], ['kz', 'Қазақша'], ['ru', 'Русский']];
UI.langSeg = () => `<div class="seg" role="group" aria-label="${esc(t('language'))}">${UI.LANGS.map(([l, n]) => `<button class="${L() === l ? 'on' : ''}" data-act="setLang" data-l="${l}" aria-pressed="${L() === l}">${n}</button>`).join('')}</div>`;
UI.pwField = (name, label, opts) => { opts = opts || {}; return `<label class="fld"><span>${esc(label)}${opts.req === false ? '' : ' *'}</span><input type="password" name="${name}" autocomplete="${opts.ac || 'new-password'}" maxlength="128" ${opts.req === false ? '' : 'required'}><em class="err" data-err="${name}"></em>${opts.note ? `<small class="muted">${esc(opts.note)}</small>` : ''}</label>`; };

/* ---------- icons (24px, stroke) ---------- */
const P = {
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2.2M12 19.3v2.2M4.6 4.6l1.6 1.6M17.8 17.8l1.6 1.6M2.5 12h2.2M19.3 12h2.2M4.6 19.4l1.6-1.6M17.8 6.2l1.6-1.6"/>',
  sunset: '<path d="M3 17h18M6 21h12M7.5 17a4.5 4.5 0 0 1 9 0"/><path d="M12 3v5M9.5 5.5 12 3l2.5 2.5M4.2 10.2l1.5 1.5M19.8 10.2l-1.5 1.5"/>',
  moon: '<path d="M19.5 14.6A7.8 7.8 0 0 1 9.4 4.5a7.8 7.8 0 1 0 10.1 10.1z"/><path d="M17 3.5l.6 1.4 1.4.6-1.4.6-.6 1.4-.6-1.4-1.4-.6 1.4-.6z"/>',
  repeat: '<path d="M4 12a8 8 0 0 1 13.7-5.6L20 8.5M20 4v4.5h-4.5M20 12a8 8 0 0 1-13.7 5.6L4 15.5M4 20v-4.5h4.5"/>',
  hands: '<path d="M8.5 21v-3.5L5.2 13a2 2 0 0 1 .3-2.6l.7-.6V5a1.5 1.5 0 0 1 3 0v6"/><path d="M15.5 21v-3.5l3.3-4.5a2 2 0 0 0-.3-2.6l-.7-.6V5a1.5 1.5 0 0 0-3 0v6"/>',
  star: '<path d="M12 2.8l2.6 3.4 4.2-.6-.6 4.2 3.4 2.6-3.4 2.6.6 4.2-4.2-.6L12 22l-2.6-3.4-4.2.6.6-4.2L2.4 12.4 5.8 9.8l-.6-4.2 4.2.6z"/>',
  dome: '<path d="M4 21h16M5.5 21v-7.5M18.5 21v-7.5M5.5 13.5a6.5 6.5 0 0 1 13 0zM12 7V3.5M12 3.5a1.2 1.2 0 1 0 0 0"/><path d="M10 21v-3.5a2 2 0 0 1 4 0V21"/>',
  book: '<path d="M12 6.5C10 5 7 4.5 3.5 5v13.5c3.5-.5 6.5 0 8.5 1.5 2-1.5 5-2 8.5-1.5V5C17 4.5 14 5 12 6.5zM12 6.5V20"/>',
  beads: '<circle cx="12" cy="4.5" r="1.6"/><circle cx="17.3" cy="6.7" r="1.6"/><circle cx="19.5" cy="12" r="1.6"/><circle cx="17.3" cy="17.3" r="1.6"/><circle cx="6.7" cy="17.3" r="1.6"/><circle cx="4.5" cy="12" r="1.6"/><circle cx="6.7" cy="6.7" r="1.6"/><path d="M12 19.5v2.5M10.6 22h2.8"/>',
  heart: '<path d="M12 20s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7.3a4.3 4.3 0 0 1 7.5 2.5C19.5 15.4 12 20 12 20z"/>',
  globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.6 2.7 3.8 5.7 3.8 9s-1.2 6.3-3.8 9c-2.6-2.7-3.8-5.7-3.8-9S9.4 5.7 12 3z"/>',
  pen: '<path d="M4 20l1.2-4.6L15.8 4.8a2 2 0 0 1 2.9 0l.5.5a2 2 0 0 1 0 2.9L8.6 18.8z"/><path d="M14 6.6l3.4 3.4"/>',
  leaf: '<path d="M5 19c0-8 5-13.5 15-14-.5 10-6 15-14 15"/><path d="M5 19c3-4 6-6.5 9.5-8.5"/>',
  lamp: '<path d="M9 20h6M10 17h4M12 3v1.5M8 9a4 4 0 0 1 8 0c0 2.5-2 3.5-2 6h-4c0-2.5-2-3.5-2-6z"/>',
  drop: '<path d="M12 3s6 6.4 6 11a6 6 0 0 1-12 0c0-4.6 6-11 6-11z"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.5 2"/>',
  target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.2"/>',
  sparkle: '<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8zM18.5 16l.7 1.8 1.8.7-1.8.7-.7 1.8-.7-1.8-1.8-.7 1.8-.7z"/>',
  check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>', plus: '<path d="M12 5v14M5 12h14"/>', minus: '<path d="M5 12h14"/>',
  x: '<path d="M6 6l12 12M18 6L6 18"/>', chevL: '<path d="M15 5l-7 7 7 7"/>', chevR: '<path d="M9 5l7 7-7 7"/>',
  up: '<path d="M6 15l6-6 6 6"/>', down: '<path d="M6 9l6 6 6-6"/>',
  edit: '<path d="M4 20h4L19 9a2.8 2.8 0 0 0-4-4L4 16z"/><path d="M13.5 6.5l4 4"/>',
  trash: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>',
  grip: '<circle cx="9" cy="6" r="1.2"/><circle cx="15" cy="6" r="1.2"/><circle cx="9" cy="12" r="1.2"/><circle cx="15" cy="12" r="1.2"/><circle cx="9" cy="18" r="1.2"/><circle cx="15" cy="18" r="1.2"/>',
  home: '<path d="M4 11l8-7 8 7v9H4z"/><path d="M10 20v-5h4v5"/>', today: '<rect x="3.5" y="5" width="17" height="15.5" rx="2.5"/><path d="M3.5 10h17M8 3v4M16 3v4"/><path d="M8.5 15l2.2 2.2 4.8-4.7"/>',
  cal: '<rect x="3.5" y="5" width="17" height="15.5" rx="2.5"/><path d="M3.5 10h17M8 3v4M16 3v4M8 14h.01M12 14h.01M16 14h.01M8 17.5h.01M12 17.5h.01"/>',
  chart: '<path d="M4 20V4M4 20h16M8 16v-5M12 16V8M16 16v-3M20 16V6"/>', list: '<path d="M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01"/>',
  note: '<path d="M6 3.5h9l4 4V20.5H6z"/><path d="M15 3.5V8h4M9 12h7M9 15.5h7"/>', users: '<circle cx="9" cy="8.5" r="3.5"/><path d="M3 20c.5-3.5 3-5.5 6-5.5s5.5 2 6 5.5"/><path d="M15.5 5.2a3.5 3.5 0 0 1 0 6.6M17.5 14.8c2 .7 3.2 2.5 3.5 5.2"/>',
  gear: '<circle cx="12" cy="12" r="3"/><path d="M12 2.8v2.5M12 18.7v2.5M4 7.3l2.2 1.2M17.8 15.5l2.2 1.2M4 16.7l2.2-1.2M17.8 8.5L20 7.3"/><circle cx="12" cy="12" r="6.6"/>',
  more: '<circle cx="5.5" cy="12" r="1.4"/><circle cx="12" cy="12" r="1.4"/><circle cx="18.5" cy="12" r="1.4"/>',
  download: '<path d="M12 4v11M7 10.5l5 5 5-5M5 20h14"/>', upload: '<path d="M12 20V9M7 13.5l5-5 5 5M5 4h14"/>',
  search: '<circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/>', pause: '<path d="M9 5v14M15 5v14"/>', play: '<path d="M7 5l12 7-12 7z"/>',
  bell: '<path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15z"/><path d="M10 20.5a2 2 0 0 0 4 0"/>', cloud: '<path d="M7 18.5a4.5 4.5 0 0 1-.6-9A6 6 0 0 1 18 9.8a4.4 4.4 0 0 1-.5 8.7z"/>',
  lock: '<rect x="5" y="10.5" width="14" height="10" rx="2.5"/><path d="M8.5 10.5V7.5a3.5 3.5 0 0 1 7 0v3M12 14.5v2.5"/>', shield: '<path d="M12 3l7.5 3v5.5c0 4.6-3.2 8.2-7.5 9.5-4.3-1.3-7.5-4.9-7.5-9.5V6z"/><path d="M9 12l2.2 2.2L15.5 10"/>', eye: '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="3"/>',
  device: '<rect x="6" y="2.5" width="12" height="19" rx="2.5"/><path d="M11 18.5h2"/>', info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5.5M12 7.6h.01"/>'
};
UI.icon = (n, cls) => `<svg class="ic ${cls || ''}" viewBox="0 0 24 24" aria-hidden="true">${P[n] || P.star}</svg>`;

/* ---------- eight-point star progress figure ---------- */
let starN = 0;
UI.star = (rate, opts) => {
  opts = opts || {};
  const id = 'st' + (++starN), R = 50, r = R * 0.7654, pts = [];
  for (let i = 0; i < 16; i++) { const a = (i * 22.5 - 90) * Math.PI / 180, rr = i % 2 ? r : R; pts.push((60 + rr * Math.cos(a)).toFixed(2) + ',' + (60 + rr * Math.sin(a)).toFixed(2)); }
  const poly = pts.join(' '), v = rate == null ? 0 : Math.max(0, Math.min(1, rate));
  const y = 110 - v * 100;
  return `<svg class="star ${opts.cls || ''}" viewBox="0 0 120 120" role="img" aria-label="${esc(opts.label || UI.pct(rate))}">
  <defs><clipPath id="${id}c"><polygon points="${poly}"/></clipPath>
  <linearGradient id="${id}g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="var(--star-hi)"/><stop offset="1" stop-color="var(--star-lo)"/></linearGradient></defs>
  <polygon points="${poly}" class="star-bg"/>
  <g clip-path="url(#${id}c)"><rect class="star-fill" x="0" y="${y.toFixed(1)}" width="120" height="${(120 - y).toFixed(1)}" fill="url(#${id}g)"/>
  <path class="star-wave" d="M0 ${y.toFixed(1)} q15 -4 30 0 t30 0 t30 0 t30 0 v4 h-120z"/></g>
  <polygon points="${poly}" class="star-line"/>
  <circle cx="60" cy="60" r="${(r * 0.86).toFixed(1)}" class="star-ring"/>
  </svg>`;
};

/* ---------- toast & save status ---------- */
let toastT;
UI.toast = (msg, action) => {
  const el = UI.$('#toast');
  el.innerHTML = `<span>${esc(msg)}</span>${action ? `<button class="btn-link" id="toastAct">${esc(action.label)}</button>` : ''}`;
  el.classList.add('show');
  if (action) UI.$('#toastAct').onclick = () => { action.fn(); el.classList.remove('show'); };
  clearTimeout(toastT); toastT = setTimeout(() => el.classList.remove('show'), action ? 6000 : 2600);
};
UI.statusHTML = () => {
  const s = store.status;
  const map = { saving: ['cloud', t('stSaving')], saved: ['cloud', t('stSaved')], local: ['device', t('stLocal')], offline: ['device', t('stOffline')], error: ['info', t('stError')] };
  const [ic, label] = map[s] || map.local;
  return `<span class="sync s-${s}" title="${esc(label)}">${UI.icon(ic)}<span>${esc(label)}</span></span>`;
};
UI.paintStatus = () => UI.$$('.sync-slot').forEach(el => el.innerHTML = UI.statusHTML());

/* ---------- modal ---------- */
let lastFocus = null;
UI.modal = (html, opts) => {
  opts = opts || {};
  if (UI.closeModal) { const c = UI.closeModal; UI.closeModal = null; c(); }
  const root = UI.$('#modal-root');
  lastFocus = document.activeElement;
  root.innerHTML = `<div class="ov"><div class="dlg ${opts.wide ? 'wide' : ''}" role="dialog" aria-modal="true" aria-labelledby="dlgT">${html}</div></div>`;
  const ov = root.firstElementChild, dlg = ov.firstElementChild;
  const close = () => { if (UI.closeModal === close) UI.closeModal = null; root.innerHTML = ''; document.removeEventListener('keydown', key); if (lastFocus && lastFocus.focus) try { lastFocus.focus(); } catch (e) { } if (opts.onClose) opts.onClose(); };
  const key = e => {
    if (e.key === 'Escape') close();
    if (e.key === 'Tab') { const f = UI.$$('button,input,select,textarea,[tabindex="0"]', dlg).filter(x => !x.disabled && x.offsetParent); if (!f.length) return; const a = f[0], b = f[f.length - 1]; if (e.shiftKey && document.activeElement === a) { e.preventDefault(); b.focus(); } else if (!e.shiftKey && document.activeElement === b) { e.preventDefault(); a.focus(); } }
  };
  document.addEventListener('keydown', key);
  ov.addEventListener('mousedown', e => { if (e.target === ov) close(); });
  UI.$$('[data-close]', dlg).forEach(b => b.onclick = close);
  const first = UI.$('input:not([type=hidden]),select,textarea', dlg) || UI.$('button', dlg);
  setTimeout(() => first && first.focus(), 30);
  UI.closeModal = close;
  if (opts.onMount) opts.onMount(dlg, close);
  return close;
};
UI.confirm = (title, body, opts) => new Promise(res => {
  opts = opts || {};
  let done = false;
  const close = UI.modal(`<h2 id="dlgT">${esc(title)}</h2><p class="muted">${esc(body)}</p>
    ${opts.typeText ? `<label class="fld"><span>${esc(t('typeToConfirm', { w: opts.typeText }))}</span><input id="cfT" autocomplete="off"></label>` : ''}
    <div class="dlg-foot"><button class="btn ghost" data-close>${esc(t('cancel'))}</button><button class="btn ${opts.danger ? 'danger' : 'primary'}" id="cfOk" ${opts.typeText ? 'disabled' : ''}>${esc(opts.ok || t('confirm'))}</button></div>`,
    {
      onMount(dlg, cl) {
        const ok = UI.$('#cfOk', dlg), inp = UI.$('#cfT', dlg);
        if (inp) inp.oninput = () => ok.disabled = inp.value.trim() !== opts.typeText;
        ok.onclick = () => { done = true; cl(); res(true); };
      }, onClose() { if (!done) res(false); }
    });
});

/* ---------- file save (downloads capability, with fallbacks) ---------- */
UI.saveFile = async (filename, data, copyText) => {
  let dl = null;
  try { dl = window.claude && window.claude.use ? await window.claude.use('downloads') : null; } catch (e) { dl = null; }
  if (dl) {
    try { await dl.save({ filename, data }); UI.toast(t('fileSaved')); return true; }
    catch (e) { if (e && e.code === 'declined') return false; if (e && e.code === 'rate_limited') { UI.toast(t('tryAgain')); return false; } }
  }
  // fallback: blob link (works when the page is opened outside the sandbox)
  try {
    const blob = data instanceof Blob ? data : new Blob([data]);
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = filename; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  } catch (e) { }
  if (copyText) {
    UI.modal(`<h2 id="dlgT">${esc(filename)}</h2><p class="muted">${esc(t('copyFallback'))}</p><textarea class="copybox" readonly rows="10">${esc(copyText)}</textarea>
      <div class="dlg-foot"><button class="btn ghost" data-close>${esc(t('close'))}</button><button class="btn primary" id="cpy">${esc(t('copy'))}</button></div>`,
      { onMount(dlg) { UI.$('#cpy', dlg).onclick = async () => { try { await navigator.clipboard.writeText(copyText); UI.toast(t('copied')); } catch (e) { const ta = UI.$('.copybox', dlg); ta.select(); UI.toast(t('pressCopy')); } }; } });
  }
  return false;
};

/* ---------- charts ---------- */
const observers = [];
UI.clearCharts = () => { while (observers.length) observers.pop().disconnect(); };
UI.mountChart = (el, draw) => { if (!el) return; const ro = new ResizeObserver(() => draw(el)); ro.observe(el); observers.push(ro); };

/* line/area chart of daily rates; gaps where no data */
UI.lineChart = (el, series) => {
  const W = el.clientWidth, H = el.clientHeight; if (!W || !H) return;
  const small = W < 520, pl = small ? 30 : 38, pr = 10, pt = 12, pb = 26;
  const n = series.length, iw = W - pl - pr, ih = H - pt - pb;
  const x = i => pl + (n <= 1 ? iw / 2 : i * iw / (n - 1)), y = v => pt + ih * (1 - v);
  let grid = '';
  [0, 0.5, 1].forEach(v => { grid += `<line x1="${pl}" x2="${W - pr}" y1="${y(v)}" y2="${y(v)}" class="gl"/><text x="${pl - 6}" y="${y(v) + 4}" text-anchor="end" class="tk">${v * 100}%</text>`; });
  const segs = []; let cur = [];
  series.forEach((s, i) => { if (s.rate == null) { if (cur.length) segs.push(cur); cur = []; } else cur.push([x(i), y(s.rate), i]); });
  if (cur.length) segs.push(cur);
  let paths = '';
  segs.forEach(sg => {
    const d = sg.map((p, j) => (j ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join('');
    if (sg.length > 1) paths += `<path d="${d}L${sg[sg.length - 1][0].toFixed(1)} ${y(0)}L${sg[0][0].toFixed(1)} ${y(0)}Z" class="area"/>`;
    paths += `<path d="${d}" class="ln"/>`;
    if (n <= 45 || sg.length === 1) sg.forEach(p => paths += `<circle cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="${n <= 45 ? 3 : 2}" class="dot"/>`);
  });
  const lbN = small ? 3 : 6, step = Math.max(1, Math.ceil(n / lbN));
  let xl = '';
  for (let i = 0; i < n; i += step) xl += `<text x="${x(i)}" y="${H - 7}" text-anchor="${i === 0 ? 'start' : 'middle'}" class="tk">${esc(UI.shortDate(series[i].k))}</text>`;
  const empty = !segs.length ? `<text x="${W / 2}" y="${H / 2}" text-anchor="middle" class="tk">${esc(t('noDataYet'))}</text>` : '';
  el.innerHTML = `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">${grid}${paths}${xl}${empty}<line class="hov" x1="0" x2="0" y1="${pt}" y2="${pt + ih}" style="display:none"/></svg><div class="tip" hidden></div>`;
  const svg = el.firstElementChild, tip = el.lastElementChild, hl = svg.querySelector('.hov');
  svg.onpointermove = e => {
    const b = svg.getBoundingClientRect(), px = e.clientX - b.left;
    const i = Math.max(0, Math.min(n - 1, Math.round((px - pl) / (iw / Math.max(1, n - 1)))));
    const s = series[i]; if (!s) return;
    hl.style.display = ''; hl.setAttribute('x1', x(i)); hl.setAttribute('x2', x(i));
    tip.hidden = false; tip.textContent = UI.shortDate(s.k) + ' · ' + (s.rate == null ? (s.future ? t('upcoming') : t('noRecord')) : UI.pct(s.rate));
    tip.style.left = Math.min(W - 120, Math.max(0, x(i) - 50)) + 'px';
  };
  svg.onpointerleave = () => { tip.hidden = true; hl.style.display = 'none'; };
};

/* HTML bar list: [{label, rate, sub, color}] */
UI.bars = (rows, opts) => {
  opts = opts || {};
  if (!rows.length) return `<p class="empty-s">${esc(opts.empty || t('noDataYet'))}</p>`;
  return `<div class="bars">${rows.map(r => `<div class="bar-row">
    <div class="bar-l">${r.icon ? `<span class="dotic" style="--hc:${esc(r.color || 'var(--teal)')}">${UI.icon(r.icon)}</span>` : ''}<span class="bar-name">${esc(r.label)}</span></div>
    <div class="bar-t"><span class="bar-f" style="width:${r.rate == null ? 0 : Math.round(r.rate * 100)}%;${r.color ? `background:${esc(r.color)}` : ''}"></span></div>
    <div class="bar-v">${UI.pct(r.rate)}${r.sub ? `<small>${esc(r.sub)}</small>` : ''}</div></div>`).join('')}</div>`;
};

/* column chart: [{label, rate, title}] */
UI.cols = (rows, opts) => {
  opts = opts || {};
  return `<div class="cols ${opts.cls || ''}">${rows.map(r => `<div class="col ${r.cls || ''}" title="${esc(r.title || '')}">
    <div class="col-v">${r.rate == null ? '·' : UI.pct(r.rate)}</div>
    <div class="col-t"><span class="col-f ${r.rate == null ? 'none' : ''}" style="height:${r.rate == null ? 0 : Math.max(2, Math.round(r.rate * 100))}%"></span></div>
    <div class="col-l">${esc(r.label)}</div></div>`).join('')}</div>`;
};

/* heat level class from a day rate */
UI.heat = (s) => {
  if (s.future) return 'h-fut';
  if (s.rate == null) return s.exp === 0 && s.tracked ? 'h-na' : 'h-none';
  if (s.rate < 0.01) return 'h0';
  if (s.rate < 0.34) return 'h1'; if (s.rate < 0.6) return 'h2'; if (s.rate < 0.85) return 'h3'; return 'h4';
};

UI.catLabel = (p, id) => {
  const c = (p && p.cats || []).find(c => c.id === id);
  if (c) return c.name;
  return t('cat_' + id) || id;
};
UI.catColor = (p, id) => { const c = (p && p.cats || []).find(c => c.id === id) || App.CATS.find(c => c.id === id); return c ? c.color : '#6b7470'; };
UI.allCats = p => App.CATS.map(c => ({ id: c.id, name: t('cat_' + c.id), color: c.color })).concat((p && p.cats) || []);

UI.freqText = h => {
  const f = h.freq || { type: 'daily' };
  if (f.type === 'days') { const ws = store.settings().weekStart; const ord = [0, 1, 2, 3, 4, 5, 6].map(i => (i + ws) % 7).filter(d => f.days.includes(d)); return ord.length === 7 ? t('fDaily') : ord.map(d => t('wdShort')[d]).join(', '); }
  if (f.type === 'interval') return t('fEveryN', { n: f.n });
  if (f.type === 'weekly') return t('fTimesWeek', { n: f.times });
  return t('fDaily');
};
UI.targetText = h => h.kind === 'amount' && h.target > 0 ? `${UI.num(h.target)} ${h.unit || ''}`.trim() : '';
})();
