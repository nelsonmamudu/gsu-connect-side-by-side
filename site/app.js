'use strict';
// The columns come from data.cols: {code, name, mine?, pin?}. "mine" marks the moving app
// column (GSU Connect); every other column is a reference column. Nothing here names a column.
// Steps show one tile per column that has a screen for that step; an empty cell is hidden.
const OLD_COLS = ['W', 'T', 'H', 'I', 'X', 'F']; // columns that existed before stored picks kept a column list
const TAG = { Y: 'In GSU Connect', P: 'Partly in GSU Connect', O: 'Built in GSU Connect, switched off', N: 'Not in GSU Connect' };
const FILTERS = [['', 'Everything'], ['Y', 'Has it'], ['P', 'Has part'], ['O', 'Switched off'], ['N', 'Does not have']];
const BASE_W = { wide: 98, phone: 82 }, SIZES = { wide: [.6, .8, 1, 1.3, 1.7], phone: [.75, 1, 1.35, 1.8] };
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
const store = { get(k, d) { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* private mode */ } } };

// PDF documents listed in data.pdfs, each opens in the browser's own viewer.
function documents() {
  $('#pdflist').replaceChildren(...(data.pdfs || []).map((p) => el('a', { href: encodeURI(p.f), target: '_blank', rel: 'noopener' }, p.t, p.n ? el('small', {}, p.n) : null)));
}

const MORE = 'More of this';
let data, chapter = 0, filter = '', groupOf = {};
let cols = [], MINE = 'G', NAME = {}, REFS = [], many = [];
let dark = false, sub = {}, swap = {};
const phone = matchMedia('(max-width:700px)');
let zoom = store.get('width7', phone.matches ? 1 : 2);
const sizes = () => (phone.matches ? SIZES.phone : SIZES.wide);
const order = () => cols.map((c) => c.code).filter((a) => a === MINE || many.includes(a));

const groupsOf = (t, a) => (t.r[a] || []).filter((g) => !filter || g.g === filter);
const count = (gs) => gs.reduce((n, g) => n + g.s.length, 0);
const passes = (a, s) => a === MINE || !filter || groupOf[a + s].g === filter;
const title = (a, s) => (a === MINE ? data.names[s] : groupOf[a + s].t);
const label = (a, s) => (a === MINE ? data.names[s] : /^v\d+$/.test(s) ? `Still ${s.slice(1)}` : s);

// Which image file to use. In dark mode a column swaps a screen for its own dark picture when
// one exists (data.dark.swap); for the six apps the dark screens are separate captures, so a
// cell shows its dark captures when it has any (data.dark.subset) and its light screens otherwise.
const hasSwap = (a, s) => dark && !!swap[a] && swap[a].has(s);
const src = (size, a, s) => `i/${hasSwap(a, s) ? 'd/' : ''}${size}/${a.toLowerCase()}/${s}.webp?v=9`;
function cellList(step, a) {
  let list = (step.c[a] || []).filter((s) => s !== null && passes(a, s));
  if (dark && sub[a]) { const d = list.filter((s) => sub[a].has(s)); if (d.length) list = d; }
  return list;
}

function shot(t, step, si, r, a, s) {
  const tag = a === MINE ? null : groupOf[a + s].g;
  return el('button', { type: 'button', class: 'shot', 'aria-label': `${NAME[a]}: ${a === MINE ? title(a, s) : `${title(a, s)}, ${label(a, s)}. ${TAG[tag]}`}. Open full size`, onclick: () => view(t, a, s, si, r) },
    el('img', { src: src('s', a, s), width: 400, height: 866, loading: 'lazy', decoding: 'async', alt: '' }),
    el('span', { class: tag ? `cap ${tag}` : 'cap' }, label(a, s)));
}

function tiles(t, step, si, ord) {
  const out = [];
  for (const a of ord) {
    const list = cellList(step, a);
    if (!list.length) continue;
    const cls = 'tile' + (a === MINE ? ' mine' : PINNED.has(a) ? ' ref' : '');
    out.push(el('div', { class: cls }, el('p', { class: 'who' }, NAME[a]),
      el('div', { class: 'shots' }, ...list.map((s, r) => shot(t, step, si, r, a, s)))));
  }
  return out.length ? el('div', { class: 'tiles' }, ...out) : null;
}

function topicView(t, ti) {
  const ord = order();
  const sec = el('section', { class: 'topic', id: slug(t.t), 'aria-labelledby': `${slug(t.t)}-h` });
  const hasG = ord.includes(MINE) && t.g.length;
  if (filter && !ord.some((a) => a !== MINE && groupsOf(t, a).length) && !hasG) return null;
  const steps = [];
  let n = 0;
  t.w.forEach((step, si) => {
    const ts = tiles(t, step, si, ord);
    if (!ts) return;
    const art = el('article', { class: 'step', 'data-at': `${slug(t.t)}/${si}` });
    const more = step.t === MORE;
    if (step.t) {
      if (more) art.append(el('h3', { class: 'more' }, step.t));
      else { n++; art.append(el('h3', {}, el('span', { class: 'no' }, String(n)), step.t)); }
    }
    if (step.n && !filter && !more) art.append(el('p', { class: 'note' }, step.n));
    art.append(ts);
    steps.push(art);
  });
  if (!steps.length) return null;
  // Who has screens in this topic, counted on what is shown.
  const seen = new Set(), who = [];
  for (const a of ord) {
    const set = new Set();
    if (a === MINE) for (const s of t.g) if (!dark || !sub[a] || sub[a].has(s)) set.add(s);
    for (const w of t.w) for (const s of cellList(w, a)) set.add(s);
    if (set.size) who.push(`${NAME[a]} ${num(set.size)}`);
  }
  sec.append(el('h2', { id: `${slug(t.t)}-h` }, t.t));
  if (who.length > 1) sec.append(el('p', { class: 'tsum' }, who.join(' · ')));
  sec.append(...steps);
  return sec;
}

function chapterView(c) {
  const refN = c.topics.reduce((n, t) => n + Object.values(t.r).reduce((m, gs) => m + gs.reduce((k, g) => k + g.s.filter((s) => s[0] !== 'v').length, 0), 0), 0);
  const mineN = new Set(c.topics.flatMap((t) => t.g)).size;
  const text = [refN && `${num(refN)} reference screens`, mineN && `${num(mineN)} from ${NAME[MINE]}`, filter ? `showing “${FILTERS.find(([k]) => k === filter)[1]}”` : ''].filter(Boolean).join(' · ');
  const secs = c.topics.map((t, ti) => topicView(t, ti)).filter(Boolean);
  const link = (i, before) => data.chapters[i] && el('a', { href: `#${slug(data.chapters[i].t)}` }, `${before}: ${data.chapters[i].t}`);
  const nothing = filter ? 'Nothing in this chapter matches that filter. Choose Everything to see all of it.' : 'The columns you picked have no screens in this chapter. Turn on another column above.';
  return [el('h1', {}, c.t), el('p', { class: 'sum' }, text + '.'), ...(secs.length ? secs : [el('p', { class: 'wait' }, nothing)]),
    el('div', { class: 'next' }, link(chapter - 1, 'Previous') || el('span'), link(chapter + 1, 'Next') || null)];
}

function paintWidth() {
  zoom = Math.max(0, Math.min(sizes().length - 1, zoom));
  const base = phone.matches ? BASE_W.phone : BASE_W.wide;
  document.documentElement.style.setProperty('--w', `${Math.round(base * sizes()[zoom] * 10) / 10}px`);
}

let lastWidth = 0, PINNED = new Set();
function render() {
  const page = $('#page');
  lastWidth = document.documentElement.clientWidth; paintWidth();
  page.replaceChildren(...chapterView(data.chapters[chapter]));
  document.title = `${data.chapters[chapter].t} · GSU Connect side by side`;
  watch();
}
function themeButton() {
  const b = $('#theme');
  b.textContent = dark ? 'Light' : 'Dark';
  b.setAttribute('aria-pressed', String(dark));
  b.setAttribute('aria-label', dark ? 'Switch to light screens' : 'Switch to dark screens');
  b.title = dark ? 'Switch to light screens' : 'Switch to dark screens';
}
function setTheme(on, save = true) {
  dark = on; document.documentElement.classList.toggle('dark', dark);
  if (save) store.set('theme8', dark ? 'dark' : 'light');
  themeButton(); redraw();
  if ($('#viewer').open) paint();
}

function controls() {
  const chip = (text, on, act, extra = {}) => el('button', { type: 'button', class: 'chip', 'aria-pressed': String(on), onclick: act, ...extra }, text);
  const pick = (a) => { const next = many.includes(a) ? many.filter((x) => x !== a) : [...many, a]; if (next.length) many = next; store.set('apps7', { on: many, known: REFS }); redraw(); };
  const apps = el('fieldset', { class: 'set' }, el('legend', {}, `Columns beside ${NAME[MINE]}`), ...REFS.map((a) => chip(NAME[a], many.includes(a), () => pick(a))));
  const show = el('fieldset', { class: 'set' }, el('legend', {}, `What ${NAME[MINE]} has`), ...FILTERS.map(([k, n]) => chip(n, filter === k, () => { filter = k; redraw(); }, k ? { 'data-tag': k } : {})));
  $('#controls').replaceChildren(apps, show);
}
function sizeButtons() {
  const step = (d) => () => { zoom = Math.max(0, Math.min(sizes().length - 1, zoom + d)); store.set('width7', zoom); redraw(); };
  $('#smaller').disabled = zoom <= 0; $('#bigger').disabled = zoom >= sizes().length - 1;
  $('#smaller').onclick = step(-1); $('#bigger').onclick = step(1);
}
const headHeight = () => (parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--top')) || 0) + 12;
function redraw() {
  // Stay on the step being read when the size, the columns, the filter or the theme change.
  const top = headHeight(), at = scrollY > 120 ? [...document.querySelectorAll('[data-at]')].find((r) => r.getBoundingClientRect().bottom > top + 30)?.dataset.at : null;
  const off = at ? document.querySelector(`[data-at="${at}"]`).getBoundingClientRect().top : 0;
  const focus = document.activeElement?.closest?.('#controls, #size') ? (document.activeElement.getAttribute('aria-label') || document.activeElement.textContent) : null;
  controls(); sizeButtons(); themeButton(); render();
  if (focus) [...document.querySelectorAll('#controls button, #size button')].find((b) => (b.getAttribute('aria-label') || b.textContent) === focus)?.focus({ preventScroll: true });
  if (at) { const to = document.querySelector(`[data-at="${at}"]`); if (to) scrollBy(0, to.getBoundingClientRect().top - Math.max(off, top + 4)); }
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
function view(t, a, s, si, r) {
  const lists = {}, ord = order();
  for (const k of ord) {
    const l = t.w.flatMap((w, wi) => cellList(w, k).map((x, i) => ({ s: x, si: wi, r: i })));
    if (l.length) lists[k] = l;
  }
  open = { t, lists, i: {}, a, left: a === MINE ? ord.find((k) => k !== MINE && lists[k]) : a };
  for (const k of Object.keys(lists)) open.i[k] = nearest(lists[k], si, r);
  open.i[a] = lists[a].findIndex((x) => x.s === s && x.si === si);
  paint(); $('#viewer').showModal(); history.pushState({ viewer: true }, '');
}
// The screen of another column closest to the step being looked at.
const nearest = (l, si, r) => { let best = 0, d = Infinity; l.forEach((x, i) => { const m = Math.abs(x.si - si) * 1000 + Math.abs(x.r - r); if (m < d) { d = m; best = i; } }); return best; };
function choose(k) {
  const from = open.lists[open.a][open.i[open.a]];
  open.i[k] = nearest(open.lists[k], from.si, from.r); open.a = k; if (k !== MINE) open.left = k;
  paint(); [...$('#flip').children].find((b) => b.textContent === NAME[k])?.focus();
}
function paint() {
  const ord = order();
  $('#flip').replaceChildren(...ord.map((k) => el('button', { type: 'button', class: 'btn ondark', disabled: !open.lists[k], 'aria-pressed': String(narrow.matches ? k === open.a : k === open.left || k === MINE), onclick: () => choose(k) }, NAME[k])));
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
  const btn = (d, text) => el('button', { type: 'button', class: 'btn ondark', disabled: !l[i + d], onclick: () => { move(k, d); [...document.querySelectorAll('#panes button')].find((b) => b.dataset.k === k + d && !b.disabled)?.focus(); }, 'data-k': k + d }, text);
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
$('#theme').addEventListener('click', () => setTheme(!dark));
phone.addEventListener('change', () => { zoom = phone.matches ? 1 : 2; redraw(); });
let timer; addEventListener('resize', () => { clearTimeout(timer); timer = setTimeout(() => { if (data && document.documentElement.clientWidth !== lastWidth) { lastWidth = document.documentElement.clientWidth; paintWidth(); } }, 150); });

function about() {
  const per = cols.filter((c) => !c.mine).map((c) => {
    if (c.code === 'D') { const set = new Set(); for (const ch of data.chapters) for (const t of ch.topics) for (const g of (t.r[c.code] || [])) for (const s of g.s) set.add(s); return { c, n: set.size }; }
    const set = new Set(); for (const ch of data.chapters) for (const t of ch.topics) for (const g of (t.r[c.code] || [])) for (const s of g.s) set.add(s);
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
  const dk = d.dark || {};
  sub = Object.fromEntries(Object.entries(dk.subset || {}).map(([a, l]) => [a, new Set(l)]));
  swap = Object.fromEntries(Object.entries(dk.swap || {}).map(([a, l]) => [a, new Set(l)]));
  const saved = store.get('apps7', null), on = Array.isArray(saved) ? saved : saved && Array.isArray(saved.on) ? saved.on : null;
  const known = !Array.isArray(saved) && saved && Array.isArray(saved.known) ? saved.known : null;
  many = REFS.filter((a) => (on ? (known ? on.includes(a) : on.includes(a) || !OLD_COLS.includes(a)) : true));
  if (!many.length) many = REFS.slice();
  dark = store.get('theme8', 'light') === 'dark';
  document.documentElement.classList.toggle('dark', dark);
  for (const c of d.chapters) for (const t of c.topics) for (const [a, gs] of Object.entries(t.r)) for (const g of gs) for (const s of g.s) groupOf[a + s] = g;
  about(); documents(); themeButton(); controls(); sizeButtons(); go();
})
  .catch(() => { $('#page').replaceChildren(el('p', { class: 'wait' }, 'The screens could not load. Check your connection, then reload the page.')); });
