'use strict';
// The columns come from data.cols: {code, name, mine?, pin?}. "mine" marks the moving app
// column (GSU Connect); every other column is a reference column. "pin" keeps a column on
// the right edge while the others scroll. Nothing here names a column.
const OLD_COLS = ['W', 'T', 'H', 'I', 'X', 'F']; // columns that existed before stored picks kept a column list
const TAG = { Y: 'In GSU Connect', P: 'Partly in GSU Connect', O: 'Built in GSU Connect, switched off', N: 'Not in GSU Connect' };
const FILTERS = [['', 'Everything'], ['Y', 'Has it'], ['P', 'Has part'], ['O', 'Switched off'], ['N', 'Does not have']];
const $ = (s) => document.querySelector(s);
const el = (tag, props = {}, ...kids) => {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k === 'class') n.className = v; else if (k === 'style') n.style.cssText = v;
    else if (k.startsWith('on')) n.addEventListener(k.slice(2), v);
    else if (v === true) n.setAttribute(k, ''); else if (v !== false && v != null) n.setAttribute(k, v);
  }
  n.append(...kids.filter((k) => k != null)); return n;
};
const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const num = (n) => n.toLocaleString('en-GB');
const src = (size, app, id) => `i/${size}/${app.toLowerCase()}/${id}.webp`;
// PDF documents listed in data.pdfs, each opens in the browser's own viewer.
function documents() {
  $('#pdflist').replaceChildren(...(data.pdfs || []).map((p) => el('a', { href: encodeURI(p.f), target: '_blank', rel: 'noopener' }, p.t, p.n ? el('small', {}, p.n) : null)));
}
const store = { get(k, d) { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* private mode */ } } };

const MORE = 'More of this';
const PHONE_SIZES = [1, 1.7, 2.6, 3.8], WIDE_SIZES = [.6, .8, 1, 1.35, 1.8];

let data, chapter = 0, filter = '', groupOf = {};
let cols = [], MINE = 'G', NAME = {}, REFS = [], PINNED = new Set(), many = [];
const phone = matchMedia('(max-width:700px)');
let zoom = store.get('width7', phone.matches ? 0 : 2);
const sizes = () => (phone.matches ? PHONE_SIZES : WIDE_SIZES);
const shown = () => REFS.filter((a) => many.includes(a));
const order = () => cols.map((c) => c.code).filter((a) => a === MINE || many.includes(a));
const pinOf = (a) => PINNED.has(a);
const firstPin = (ord) => ord.find(pinOf) || null;
const lastPin = (ord) => [...ord].reverse().find(pinOf) || null;

const groupsOf = (t, a) => (t.r[a] || []).filter((g) => !filter || g.g === filter);
const count = (gs) => gs.reduce((n, g) => n + g.s.length, 0);
const passes = (a, s) => a === MINE || !filter || groupOf[a + s].g === filter;
const title = (a, s) => (a === MINE ? data.names[s] : groupOf[a + s].t);
const label = (a, s) => (a === MINE ? data.names[s] : /^v\d+$/.test(s) ? `Still ${s.slice(1)}` : s);

// The columns of one step, with the filter applied. Every step but the last keeps null at the top for "nothing here".
function columns(step, ord) {
  const out = {};
  for (const a of ord) {
    const col = step.c[a] || [];
    const lead = step.t !== MORE && (!col.length || col[0] === null || !passes(a, col[0]));
    const rest = col.filter((s) => s !== null && passes(a, s));
    out[a] = lead ? [null, ...rest] : rest;
  }
  return out;
}

function shot(t, step, r, a, s) {
  const tag = a === MINE ? null : groupOf[a + s].g;
  return el('button', { type: 'button', class: 'shot', 'aria-label': `${NAME[a]}: ${a === MINE ? title(a, s) : `${title(a, s)}, ${label(a, s)}. ${TAG[tag]}`}. Open full size`, onclick: () => view(t, a, s, step, r) },
    el('img', { src: src('s', a, s), width: 400, height: 867, loading: 'lazy', decoding: 'async', alt: '' }),
    el('span', { class: tag ? `cap ${tag}` : 'cap' }, label(a, s)));
}

// The empty box says why there is nothing to compare, the way the PDF did.
function box(t, step, a) {
  let long = 'No matching screen in the files', short = 'Not in the files';
  if (a !== MINE && step.c[a]?.[0]) [long, short] = ['Left out by the filter', 'Filtered'];
  if (a === MINE) {
    const tags = Object.entries(step.c).filter(([k]) => k !== MINE).flatMap(([k, col]) => col.filter(Boolean).map((s) => groupOf[k + s].g));
    const best = ['O', 'Y', 'P', 'N'].find((k) => tags.includes(k)) || 'N';
    [long, short] = { O: ['Built in GSU Connect, but switched off', 'Switched off'], Y: ['GSU Connect has this, but there is no picture of this step', 'No picture'], P: ['GSU Connect has part of this, but there is no picture of this step', 'Has part'], N: ['Not in GSU Connect', 'Not in the app'] }[best];
    if (step.x) long = step.x;
  }
  return el('div', { class: `none${a === MINE ? ' g' : ''}` }, el('span', { class: 'long' }, long), el('span', { class: 'short', 'aria-hidden': 'true' }, short));
}

function topicView(t) {
  const ord = order(), apps = ord.filter((a) => a !== MINE), n = ord.length;
  const own = Object.fromEntries(apps.map((a) => [a, count(groupsOf(t, a))])); own[MINE] = t.g.length;
  if (filter && !apps.some((a) => own[a])) return null;
  if (!ord.some((a) => own[a])) return null;
  const id = slug(t.t), fp = firstPin(ord), lp = lastPin(ord);
  const cls = (a) => [a === MINE ? 'g' : '', pinOf(a) ? 'pin' : '', pinOf(a) && a === fp ? 'pfirst' : '', pinOf(a) && a === lp ? 'plast' : ''].filter(Boolean).join(' ') || null;
  // Pinned columns stick to the right edge, stacked in their listed order. The right offset is
  // the width of every column after this one (plus gaps and the edge inset of the last one).
  const cell = (a, k) => {
    let style = `grid-column:${k + 1}`;
    if (pinOf(a)) {
      let w = 0, gaps = 0; const extra = [];
      for (let j = k + 1; j < ord.length; j++) {
        w++; gaps++;
        if (ord[j] === fp) extra.push('var(--inset)');
        if (ord[j] === lp && j === ord.length - 1) extra.push('var(--edge)');
      }
      style += `;right:calc(var(--w)*${w} + var(--gap)*${gaps}${extra.map((x) => ` + ${x}`).join('')})`;
    }
    const c = cls(a);
    return c ? { class: c, style } : { style };
  };
  const heads = () => el('div', { class: 'row names' }, ...ord.map((a, k) => el('p', { ...cell(a, k) }, el('b', {}, NAME[a]), el('span', {}, own[a] ? num(own[a]) : ''))));
  const sec = el('section', { class: 'topic', id, 'aria-labelledby': `${id}-h` }, el('h2', { id: `${id}-h`, class: 'pin' }, t.t));
  let run = null;
  t.w.forEach((step, si) => {
    const cs = columns(step, ord);
    if (!apps.some((a) => cs[a].some(Boolean)) && (filter || !cs[MINE].some(Boolean))) return;
    const by = [...ord].sort((a, b) => cs[b].length - cs[a].length), top = cs[by[0]].length, second = Math.max(1, cs[by[1]]?.length || 0);
    // When one column goes on alone, its screens fill the whole width instead of leaving empty columns.
    const alone = top - second >= 4 ? cs[by[0]].slice(second) : [], rows = alone.length ? second : top;
    if (!run) { run = el('div', { class: 'run' }, heads()); sec.append(run); }
    if (step.t) run.append(el('div', { class: 'step pin' }, el('h3', {}, step.t), step.n && !filter ? el('p', {}, step.n) : null));
    for (let r = 0; r < rows; r++) {
      const boxes = r === 0 && step.t !== MORE;
      run.append(el('div', { class: 'row', 'data-at': `${id}/${si}/${r}` }, ...ord.map((a, k) => {
        const s = cs[a][r];
        if (!s && !(boxes || a === MINE)) return null;
        return el('div', cell(a, k), s ? shot(t, si, r, a, s) : boxes ? box(t, step, a) : null);
      })));
    }
    if (alone.length) {
      const a = by[0], rest = t.w.slice(si + 1).some((x) => { const c = columns(x, ord); return apps.some((k) => c[k].some(Boolean)) || (!filter && c[MINE].some(Boolean)); });
      const band = el('div', { class: `alone${a === MINE ? ' mine' : ''}` }, el('p', { class: 'pin' }, el('b', {}, `Only ${NAME[a]} goes on from here`), ` ${num(alone.length)} more ${alone.length === 1 ? 'screen' : 'screens'}`));
      for (let i = 0; i < alone.length; i += n) band.append(el('div', { class: 'row', 'data-at': `${id}/${si}/${rows + i}` }, ...alone.slice(i, i + n).map((s, k) => el('div', { style: `grid-column:${k + 1}` }, shot(t, si, rows + i + k, a, s)))));
      sec.append(band); if (rest) run = null;
    }
  });
  return sec;
}

// Column template: plain columns first, then the pinned ones (first gets the left inset, last gets the right edge).
function gridCols(ord) {
  const pin = ord.filter(pinOf), out = [];
  for (let i = 0; i < ord.length - pin.length; i++) out.push('var(--w)');
  pin.forEach((a, i) => {
    const extra = [];
    if (i === 0) extra.push('var(--inset)');
    if (i === pin.length - 1) extra.push('var(--edge)');
    out.push(extra.length ? `calc(var(--w) + ${extra.join(' + ')})` : 'var(--w)');
  });
  return out.join(' ');
}

// Column width: at the first size all columns fit the screen exactly.
function measure() {
  const css = getComputedStyle(document.documentElement), px = (v) => parseFloat(css.getPropertyValue(v));
  const ord = order(), n = ord.length, room = document.documentElement.clientWidth - px('--left') - px('--inset') - px('--edge');
  const fit = Math.floor((room - px('--gap') * (n - 1)) / n * 10) / 10;
  zoom = Math.max(0, Math.min(sizes().length - 1, zoom));
  document.documentElement.style.setProperty('--w', `${Math.round(fit * sizes()[zoom] * 10) / 10}px`);
  document.documentElement.style.setProperty('--n', n);
  document.documentElement.style.setProperty('--cols', gridCols(ord));
  document.documentElement.style.setProperty('--room', `${room}px`);
  document.documentElement.classList.toggle('tiny', fit * sizes()[zoom] < 78);
  document.documentElement.classList.toggle('wide', sizes()[zoom] > 1);
}

let lastWidth = 0;
function render() {
  const page = $('#page'), c = data.chapters[chapter];
  lastWidth = document.documentElement.clientWidth; measure();
  const refN = c.topics.reduce((n, t) => n + Object.values(t.r).reduce((m, gs) => m + gs.reduce((k, g) => k + g.s.filter((s) => s[0] !== 'v').length, 0), 0), 0);
  const mineN = new Set(c.topics.flatMap((t) => t.g)).size;
  const text = [refN && `${num(refN)} screens from the app and design columns`, mineN && `${num(mineN)} from GSU Connect`].filter(Boolean).join(', ');
  const secs = c.topics.map((t) => topicView(t)).filter(Boolean);
  const link = (i, before) => data.chapters[i] && el('a', { href: `#${slug(data.chapters[i].t)}` }, `${before}: ${data.chapters[i].t}`);
  const nothing = filter ? 'Nothing in this chapter matches that filter. Choose Everything to see all of it.' : 'The columns you picked have no screens in this chapter. Turn on another column above.';
  page.replaceChildren(el('h1', {}, c.t), el('p', { class: 'sum' }, text + '.'), ...(secs.length ? secs : [el('p', { class: 'wait' }, nothing)]),
    el('div', { class: 'next' }, link(chapter - 1, 'Previous') || el('span'), link(chapter + 1, 'Next') || null));
  document.title = `${c.t} · GSU Connect side by side`;
  watch();
}

function controls() {
  const chip = (text, on, act, extra = {}) => el('button', { type: 'button', class: 'chip', 'aria-pressed': String(on), onclick: act, ...extra }, text);
  const pick = (a) => { const next = many.includes(a) ? many.filter((x) => x !== a) : [...many, a]; if (next.length) many = next; store.set('apps7', { on: many, known: REFS }); redraw(); };
  const apps = el('fieldset', { class: 'set' }, el('legend', {}, `Columns beside ${NAME[MINE]}`), ...REFS.map((a) => chip(NAME[a], many.includes(a), () => pick(a))));
  const show = el('fieldset', { class: 'set' }, el('legend', {}, `What ${NAME[MINE]} has`), ...FILTERS.map(([k, n]) => chip(n, filter === k, () => { filter = k; redraw(); }, k ? { 'data-tag': k } : {})));
  $('#controls').replaceChildren(apps, show);
  const step = (d) => () => { zoom = Math.max(0, Math.min(sizes().length - 1, zoom + d)); store.set('width7', zoom); redraw(); };
  $('#size').replaceChildren(el('span', {}, 'Screen size'),
    el('button', { type: 'button', class: 'btn', 'aria-label': 'Smaller screens', disabled: zoom <= 0, onclick: step(-1) }, '−'),
    el('button', { type: 'button', class: 'btn', 'aria-label': 'Bigger screens', disabled: zoom >= sizes().length - 1, onclick: step(1) }, '+'));
}
const headHeight = () => (parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--top')) || 0) + 40;
function redraw() {
  // Stay on the row being read when the size, the columns or the filter change.
  const top = headHeight(), row = scrollY > 200 ? [...document.querySelectorAll('[data-at]')].find((r) => r.getBoundingClientRect().bottom > top + 30) : null;
  const at = row?.dataset.at, off = row ? row.getBoundingClientRect().top : 0, inBars = '#controls, #size';
  const name = document.activeElement?.closest?.(inBars) && (document.activeElement.getAttribute('aria-label') || document.activeElement.textContent);
  controls(); render();
  if (name) [...document.querySelectorAll('#controls button, #size button')].find((b) => (b.getAttribute('aria-label') || b.textContent) === name)?.focus({ preventScroll: true });
  if (at) {
    const [id, si, r] = at.split('/'), same = [...document.querySelectorAll('[data-at]')].filter((x) => x.dataset.at.startsWith(`${id}/`)).map((x) => [x, ...x.dataset.at.split('/').slice(1).map(Number)]);
    const to = same.filter(([, s, k]) => s < +si || (s === +si && k <= +r)).at(-1)?.[0] || same[0]?.[0];
    if (to) scrollBy(0, to.getBoundingClientRect().top - Math.max(off, top + 4));
    else { const list = data.chapters[chapter].topics.map((t) => slug(t.t)); list.slice(list.indexOf(id)).map((x) => document.getElementById(x)).find(Boolean)?.scrollIntoView(); }
  }
}

function toc() {
  const q = $('#find').value.trim().toLowerCase(), box = $('#toc');
  if (q) {
    const hits = [];
    for (const c of data.chapters) for (const t of c.topics) {
      const inside = Object.entries(t.r).flatMap(([a, gs]) => gs.filter((g) => g.t.toLowerCase().includes(q)).map((g) => `${NAME[a]}: ${g.t}`));
      const mine = t.g.filter((s) => data.names[s].toLowerCase().includes(q)).map((s) => `${NAME[MINE]}: ${data.names[s]}`);
      if (t.t.toLowerCase().includes(q) || inside.length || mine.length) hits.push([c, t, [...mine, ...inside]]);
    }
    hits.sort((a, b) => b[1].t.toLowerCase().includes(q) - a[1].t.toLowerCase().includes(q));
    box.replaceChildren(...(hits.length ? hits.map(([c, t, m]) => el('a', { href: `#${slug(c.t)}/${slug(t.t)}` }, t.t, el('small', {}, t.t.toLowerCase().includes(q) || !m.length ? c.t : m[0] + (m.length > 1 ? ` and ${m.length - 1} more` : '')))) : [el('p', { class: 'none' }, 'Nothing found. Try another word.')]));
    return;
  }
  box.replaceChildren(...data.chapters.flatMap((c, i) => [
    el('a', { class: 'chap', href: `#${slug(c.t)}`, 'aria-current': i === chapter ? 'page' : null }, c.t),
    ...(i === chapter ? c.topics.map((t) => el('a', { class: 'sub', href: `#${slug(c.t)}/${slug(t.t)}`, 'data-t': slug(t.t) }, t.t)) : [])]));
}
let ticking = false;
function watch() {
  ticking = false;
  let cur = '';
  for (const s of document.querySelectorAll('.topic')) { if (s.getBoundingClientRect().top < 140) cur = s.id; else break; }
  $('#barTitle').textContent = data.chapters[chapter].topics.find((t) => slug(t.t) === cur)?.t || data.chapters[chapter].t;
  for (const a of document.querySelectorAll('#toc .sub')) {
    const on = a.dataset.t === cur;
    if (on !== a.hasAttribute('aria-current')) { a.toggleAttribute('aria-current', on); if (on) { a.setAttribute('aria-current', 'true'); a.scrollIntoView({ block: 'nearest' }); } }
  }
}
addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(watch); } }, { passive: true });

function go() {
  const [c, t] = location.hash.slice(1).split('/');
  const i = data.chapters.findIndex((x) => slug(x.t) === c);
  const next = i < 0 ? 0 : i, changed = next !== chapter || !$('#page h1');
  chapter = next; nav(false);
  if (changed) render();
  toc();
  let target = t && document.getElementById(t);
  if (t && !target && filter) { filter = ''; redraw(); target = document.getElementById(t); }
  if (target) target.scrollIntoView(); else if (t) { $('#page').prepend(el('p', { class: 'absent', role: 'status' }, 'The columns you picked have no screens of that topic. Turn on another column above.')); scrollTo(0, 0); } else scrollTo(0, 0);
  watch();
}
function nav(open) { document.documentElement.classList.toggle('navopen', open); if (open) $('#find').focus(); }

// Full size. Every column of the topic is one tap away; GSU Connect stays beside it on a wide screen.
let open = null;
const narrow = matchMedia('(max-width:900px)');
function view(t, a, s, step, r) {
  const lists = {}, ord = order();
  for (const k of ord) {
    const l = t.w.flatMap((w, si) => columns(w, ord)[k].map((x, i) => x && { s: x, si, r: i }).filter(Boolean));
    if (l.length) lists[k] = l;
  }
  open = { t, lists, i: {}, a, left: a === MINE ? ord.find((k) => k !== MINE && lists[k]) : a };
  for (const k of Object.keys(lists)) open.i[k] = nearest(lists[k], step, r);
  open.i[a] = lists[a].findIndex((x) => x.s === s && x.si === step);
  paint(); $('#viewer').showModal(); history.pushState({ viewer: true }, '');
}
// The screen of another column closest to the row being looked at.
const nearest = (l, si, r) => { let best = 0, d = Infinity; l.forEach((x, i) => { const m = Math.abs(x.si - si) * 1000 + Math.abs(x.r - r); if (m < d) { d = m; best = i; } }); return best; };
function choose(k) {
  const from = open.lists[open.a][open.i[open.a]];
  open.i[k] = nearest(open.lists[k], from.si, from.r); open.a = k; if (k !== MINE) open.left = k;
  paint(); [...$('#flip').children].find((b) => b.textContent === NAME[k])?.focus();
}
function paint() {
  const ord = order();
  $('#flip').replaceChildren(...ord.map((k) => el('button', { type: 'button', class: 'btn dark', disabled: !open.lists[k], 'aria-pressed': String(narrow.matches ? k === open.a : k === open.left || k === MINE), onclick: () => choose(k) }, NAME[k])));
  const strip = $('#flip'), on = [...strip.children].find((b) => b.textContent === NAME[open.a]);
  $('#panes').replaceChildren(...(narrow.matches ? [open.a] : [open.left, MINE]).filter((k) => k && open.lists[k]).map(pane));
  if (on) strip.scrollLeft = on.offsetLeft - strip.clientWidth / 2 + on.offsetWidth / 2;
}
function pane(k) {
  const l = open.lists[k], i = open.i[k], { s, si } = l[i], step = open.t.w[si].t;
  const img = el('img', { alt: `${NAME[k]}: ${title(k, s)}`, width: 780, height: 1690, src: src('l', k, s), draggable: 'false', style: `background-image:url(${src('s', k, s)})` });
  for (const d of [-1, 1]) if (l[i + d]) new Image().src = src('l', k, l[i + d].s);
  let x = null, y = 0;
  const hold = el('div', { class: 'view', onpointerdown: (e) => { x = e.isPrimary ? e.clientX : null; y = e.clientY; }, onpointerup: (e) => { if (x !== null && Math.abs(e.clientX - x) > 40 && Math.abs(e.clientX - x) > Math.abs(e.clientY - y)) move(k, e.clientX < x ? 1 : -1); x = null; }, onpointercancel: () => { x = null; } }, img);
  const btn = (d, text) => el('button', { type: 'button', class: 'btn dark', disabled: !l[i + d], onclick: () => { move(k, d); [...document.querySelectorAll('#panes button')].find((b) => b.dataset.k === k + d && !b.disabled)?.focus(); }, 'data-k': k + d }, text);
  return el('figure', { class: 'pane' }, hold,
    el('figcaption', {}, el('b', {}, k === MINE ? title(k, s) : `${NAME[k]} ${label(k, s)}`), el('span', {}, k === MINE ? NAME[MINE] : `${title(k, s)}. ${TAG[groupOf[k + s].g]}`)),
    el('div', { class: 'turn' }, btn(-1, 'Previous'), el('span', { 'aria-live': 'polite', title: step || open.t.t }, `${num(i + 1)} of ${num(l.length)}`), btn(1, 'Next')));
}
function move(k, d) { const n = open.i[k] + d; if (n >= 0 && n < open.lists[k].length) { open.i[k] = n; open.a = k; paint(); } }
narrow.addEventListener('change', () => { if ($('#viewer').open) paint(); });
$('#viewer').addEventListener('keydown', (e) => { if (e.key === 'ArrowRight') move(open.a, 1); if (e.key === 'ArrowLeft') move(open.a, -1); });
$('#closeViewer').addEventListener('click', () => $('#viewer').close());
// The phone's Back button closes the full-size view instead of leaving the page.
$('#viewer').addEventListener('close', () => { if (history.state?.viewer) history.back(); });
addEventListener('popstate', () => { if ($('#viewer').open) $('#viewer').close(); });
$('#openNav').addEventListener('click', () => nav(true));
$('#closeNav').addEventListener('click', () => { nav(false); $('#openNav').focus(); });
addEventListener('keydown', (e) => { if (e.key === 'Escape' && document.documentElement.classList.contains('navopen')) nav(false); });
$('#find').addEventListener('input', toc);
$('#toc').addEventListener('click', (e) => { const a = e.target.closest('a'); if (a && a.hash === location.hash) { e.preventDefault(); go(); } });
addEventListener('hashchange', go);
phone.addEventListener('change', () => { zoom = phone.matches ? 0 : 2; redraw(); });
let timer; addEventListener('resize', () => { clearTimeout(timer); timer = setTimeout(() => { if (data && document.documentElement.clientWidth !== lastWidth) { lastWidth = document.documentElement.clientWidth; measure(); } }, 150); });

function about() {
  const per = cols.filter((c) => !c.mine).map((c) => {
    const set = new Set();
    for (const ch of data.chapters) for (const t of ch.topics) for (const g of (t.r[c.code] || [])) for (const s of g.s) set.add(s);
    return { c, n: set.size };
  });
  const mine = new Set();
  for (const ch of data.chapters) for (const t of ch.topics) for (const s of t.g) mine.add(s);
  const plain = per.filter((x) => !PINNED.has(x.c.code)), pins = per.filter((x) => PINNED.has(x.c.code));
  const parts = [];
  if (plain.length) {
    const words = { 3: 'three', 4: 'four', 5: 'five', 6: 'six', 7: 'seven', 8: 'eight' };
    parts.push(`${num(plain.reduce((n, x) => n + x.n, 0))} phone screens from the ${words[plain.length] || plain.length} apps`);
  }
  for (const x of pins) parts.push(`${num(x.n)} from ${x.c.name}`);
  parts.push(`${num(mine.size)} from ${NAME[MINE]}`);
  const list = parts.length > 1 ? parts.slice(0, -1).join(', ') + ', and ' + parts.at(-1) : parts[0];
  $('#about').textContent = `${list}.`;
}
fetch('data.json').then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); }).then((d) => {
  data = d; chapter = -1;
  cols = d.cols;
  MINE = (cols.find((c) => c.mine) || { code: 'G' }).code;
  NAME = Object.fromEntries(cols.map((c) => [c.code, c.name]));
  REFS = cols.filter((c) => !c.mine).map((c) => c.code);
  PINNED = new Set(cols.filter((c) => c.pin).map((c) => c.code));
  const saved = store.get('apps7', null), on = Array.isArray(saved) ? saved : saved && Array.isArray(saved.on) ? saved.on : null;
  const known = !Array.isArray(saved) && saved && Array.isArray(saved.known) ? saved.known : null;
  many = REFS.filter((a) => (on ? (known ? on.includes(a) : on.includes(a) || !OLD_COLS.includes(a)) : true));
  if (!many.length) many = REFS.slice();
  for (const c of d.chapters) for (const t of c.topics) for (const [a, gs] of Object.entries(t.r)) for (const g of gs) for (const s of g.s) groupOf[a + s] = g;
  about(); documents(); controls(); go();
})
  .catch(() => { $('#page').replaceChildren(el('p', { class: 'wait' }, 'The screens could not load. Check your connection, then reload the page.')); });
