/* 理論ドリル — アプリ本体 */
(() => {
'use strict';

/* ================= 小道具 ================= */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ESC[c]);
const el = html => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; };
const ic = (n, c = '') => `<svg class="ic ${c}" viewBox="0 0 24 24" aria-hidden="true"><use href="#i-${n}"/></svg>`;
const today = () => Math.floor((Date.now() - new Date().getTimezoneOffset() * 60000) / 86400000);
const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const pick = a => a[Math.floor(Math.random() * a.length)];
const cssv = n => `var(${n})`;
const standalone = navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;
const isIOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const BASE = new URL('.', location.href).pathname;

const SUBJ = {
  kigyo: { name: '企業法', icon: 'kigyo', c: '--indigo', g: ['#6E6BF0', '#2F7BFF'] },
  zaimu: { name: '財務会計論', icon: 'zaimu', c: '--orange', g: ['#FF9F0A', '#FF6A3D'] },
  kansa: { name: '監査論', icon: 'kansa', c: '--teal', g: ['#22B8CF', '#2FBF71'] },
  kanri: { name: '管理会計論', icon: 'kanri', c: '--pink', g: ['#FF4F79', '#B455E8'] },
  sozei: { name: '租税法', icon: 'sozei', c: '--green', g: ['#3CCB5A', '#0E9F6E'] },
};
const STEP = { 1: 'まずは直感で', 2: 'ルールと手順', 3: '例外・ひっかけ', 4: '本番チャレンジ' };
const INTERVAL = [0, 1, 3, 7, 14, 30];

/* ================= 学習記録 ================= */
const KEY = 'ronri-drill.v1';
const S = { q: {}, ep: {}, day: {}, last: null, bm: {}, set: { theme: 'auto', size: 1, haptic: true }, guide: 0, off: null };
try { Object.assign(S, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) { /* 記録なし */ }
S.set = Object.assign({ theme: 'auto', size: 1, haptic: true }, S.set || {});
let saveT = 0;
const flush = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* 保存できない環境 */ } };
const save = () => { clearTimeout(saveT); saveT = setTimeout(flush, 200); };
addEventListener('pagehide', flush);
document.addEventListener('visibilitychange', () => { if (document.hidden) flush(); });

const epKey = (cid, no) => cid + ':' + no;
const epRec = (cid, no) => S.ep[epKey(cid, no)] || {};
const epDone = (cid, no) => !!epRec(cid, no).d;
function markDay(ok) { const k = String(today()); const d = S.day[k] || [0, 0]; d[0]++; if (ok) d[1]++; S.day[k] = d; }
function mark(qid, ok) {
  const r = S.q[qid] || [0, 0, 0, 0, 0];
  if (ok) r[0]++; else r[1]++;
  r[2] = today(); r[3] = ok ? Math.min(5, (r[3] || 0) + 1) : 0; r[4] = ok ? 1 : 0;
  S.q[qid] = r; markDay(ok); save();
}
const wrongIds = () => Object.keys(S.q).filter(k => S.q[k][4] === 0);
const dueIds = () => { const t = today(); return Object.keys(S.q).filter(k => { const r = S.q[k]; return r[4] === 1 && r[3] < 5 && r[2] + INTERVAL[r[3]] <= t; }); };
function streak() { let t = today(), n = 0; if (!S.day[t]) t--; while (S.day[t]) { n++; t--; } return n; }

/* ================= データ ================= */
const D = { index: null, chunks: new Map(), meta: new Map(), flat: [], terms: null };
async function getJSON(url) { const r = await fetch(url); if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); }
async function loadIndex() {
  D.index = await getJSON('data/index.json');
  D.meta.clear(); D.flat = [];
  for (const s of D.index.subjects) for (const ch of s.chapters) for (const c of ch.chunks) {
    c.subject = s.id; c.chapter = ch.title; D.meta.set(c.id, c);
    for (const e of c.eps) D.flat.push({ c, e });
  }
}
async function loadChunk(id) {
  if (!D.chunks.has(id)) { const m = D.meta.get(id); D.chunks.set(id, await getJSON(`data/${id}.json?v=${m ? m.h : ''}`)); }
  return D.chunks.get(id);
}
const subj = id => D.index.subjects.find(s => s.id === id);
function chunkProg(c) { let d = 0; for (const e of c.eps) if (epDone(c.id, e.no)) d++; return { n: c.eps.length, d }; }
function subjProg(s) { let n = 0, d = 0; for (const ch of s.chapters) for (const c of ch.chunks) { const p = chunkProg(c); n += p.n; d += p.d; } return { n, d }; }
function nextUp() {
  if (!D.flat.length) return null;
  if (S.last) {
    const i = D.flat.findIndex(x => x.c.id === S.last.c && x.e.no === S.last.e);
    if (i >= 0) {
      if (!epDone(S.last.c, S.last.e)) return { ...D.flat[i], label: 'つづきから' };
      for (let j = i + 1; j < D.flat.length; j++) if (!epDone(D.flat[j].c.id, D.flat[j].e.no)) return { ...D.flat[j], label: 'つぎの話' };
    }
  }
  const f = D.flat.find(x => !epDone(x.c.id, x.e.no));
  return f ? { ...f, label: Object.keys(S.ep).length ? 'つぎの話' : 'ここからスタート' } : null;
}
function nextEpisode(cid, no) {
  const i = D.flat.findIndex(x => x.c.id === cid && x.e.no === no);
  const n = i >= 0 ? D.flat[i + 1] : null;
  return n && n.c.subject === D.meta.get(cid).subject ? n : null;
}

/* ================= 触覚・トースト・シート ================= */
function haptic(kind = 'tick') {
  if (!S.set.haptic) return;
  try {
    if (navigator.vibrate) { navigator.vibrate(kind === 'ok' ? [10, 50, 14] : kind === 'ng' ? [28, 50, 28] : 8); return; }
    const lab = $('#hapticLabel'); const n = kind === 'ok' ? 2 : kind === 'ng' ? 3 : 1;
    lab.click(); for (let i = 1; i < n; i++) setTimeout(() => lab.click(), i * 90);
  } catch (e) { /* 触覚なし */ }
}
function toast(msg, icon) {
  const t = el(`<div class="toast glass">${icon ? ic(icon) : ''}<span>${esc(msg)}</span></div>`);
  $('#toasts').appendChild(t);
  setTimeout(() => { t.classList.add('out'); setTimeout(() => t.remove(), 320); }, 2400);
}
function overlay(inner, cls) {
  const scrim = el('<div class="scrim"></div>'); const box = el(inner);
  const host = $('#modals'); host.append(scrim, box);
  box.getBoundingClientRect(); scrim.classList.add('open'); box.classList.add('open');
  const close = () => { scrim.classList.remove('open'); box.classList.remove('open'); setTimeout(() => { scrim.remove(); box.remove(); }, 480); };
  scrim.addEventListener('click', close);
  return { box, close };
}
function actionSheet({ title, message, actions }) {
  const o = overlay(`<div class="asheet"><div class="box glass">${title || message ? `<div class="msg">${title ? `<b>${esc(title)}</b>` : ''}${esc(message || '')}</div>` : ''}
    ${actions.map((a, i) => `<button data-i="${i}" class="${a.destructive ? 'd' : ''}">${esc(a.label)}</button>`).join('')}</div>
    <div class="box glass cancel"><button data-i="-1">キャンセル</button></div></div>`);
  o.box.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; o.close(); const a = actions[+b.dataset.i]; if (a) setTimeout(a.fn, 120); });
  haptic();
}
function sheet(html) {
  const o = overlay(`<div class="sheet"><div class="grab"></div><div class="sbody">${html}</div></div>`);
  const g = $('.grab', o.box); let y0 = null;
  g.addEventListener('pointerdown', e => { y0 = e.clientY; g.setPointerCapture(e.pointerId); o.box.style.transition = 'none'; });
  g.addEventListener('pointermove', e => { if (y0 == null) return; o.box.style.transform = `translate3d(0,${Math.max(0, e.clientY - y0)}px,0)`; });
  const up = e => { if (y0 == null) return; const dy = e.clientY - y0; y0 = null; o.box.style.transition = ''; o.box.style.transform = ''; if (dy > 90) o.close(); };
  g.addEventListener('pointerup', up); g.addEventListener('pointercancel', up);
  return o;
}

/* ================= 画面遷移 ================= */
const Nav = { tab: 'learn', stacks: { learn: [], review: [], terms: [], settings: [] } };
const stackEl = t => $(`.stack[data-tab="${t}"]`);
function makePage({ title, large = true, back = true, right = '' }) {
  const p = el(`<section class="page ${large ? '' : 'small-title'}">
    <header class="nav">${back ? `<button class="nav-btn glass" data-back aria-label="戻る">${ic('chev-l')}</button>` : '<span class="nav-sp"></span>'}
      <div class="nav-title"><span>${esc(title)}</span></div>${right || '<span class="nav-sp"></span>'}</header>
    <div class="scroll"><div class="wrap">${large ? `<h1 class="large-title">${esc(title)}</h1>` : ''}<div class="content"></div></div></div></section>`);
  p.scrollEl = $('.scroll', p); p.content = $('.content', p);
  p.scrollEl.addEventListener('scroll', () => p.classList.toggle('scrolled', p.scrollEl.scrollTop > (large ? 36 : 4)), { passive: true });
  const b = $('[data-back]', p); if (b) b.addEventListener('click', () => { haptic(); pop(); });
  return p;
}
function push(page) {
  const st = Nav.stacks[Nav.tab], host = stackEl(Nav.tab), prev = st[st.length - 1];
  st.push(page);
  if (!prev) { host.appendChild(page); return; }
  page.classList.add('enter'); host.appendChild(page);
  page.getBoundingClientRect();
  page.classList.remove('enter'); prev.classList.add('behind');
  setTimeout(() => { if (st[st.length - 1] === page) prev.classList.add('gone'); }, 560);
}
function pop() {
  const st = Nav.stacks[Nav.tab]; if (st.length < 2) return;
  const top = st.pop(), prev = st[st.length - 1];
  prev.classList.remove('gone'); if (prev.refresh) prev.refresh();
  prev.getBoundingClientRect();
  prev.classList.remove('behind'); top.classList.add('leave');
  setTimeout(() => top.remove(), 560);
}
function setTab(t) {
  const st = Nav.stacks[t];
  if (t === Nav.tab) {
    if (st.length > 1) { while (st.length > 2) st.splice(st.length - 2, 1)[0].remove(); pop(); }
    else if (st[0]) st[0].scrollEl.scrollTo({ top: 0, behavior: 'smooth' });
    return;
  }
  stackEl(Nav.tab).classList.add('hidden'); Nav.tab = t; stackEl(t).classList.remove('hidden');
  $$('#tabbar .tab').forEach(b => b.classList.toggle('on', b.dataset.tab === t));
  if (!st.length) push(ROOT[t]()); else if (st[st.length - 1].refresh) st[st.length - 1].refresh();
  haptic();
}
function refreshAll() { for (const t in Nav.stacks) for (const p of Nav.stacks[t]) if (p.refresh) p.refresh(); updateBadge(); }
function updateBadge() { const n = wrongIds().length + dueIds().length; const b = $('#reviewBadge'); b.hidden = !n; b.textContent = n > 99 ? '99+' : n; }
function initSwipeBack() {
  const host = $('#stacks'); let g = null;
  host.addEventListener('touchstart', e => {
    const st = Nav.stacks[Nav.tab]; if (st.length < 2 || e.touches.length !== 1) return;
    const t = e.touches[0]; if (t.clientX > 28) return;
    g = { x0: t.clientX, top: st[st.length - 1], prev: st[st.length - 2], w: innerWidth, moved: false, lx: t.clientX, lt: e.timeStamp, v: 0, dx: 0 };
  }, { passive: true });
  host.addEventListener('touchmove', e => {
    if (!g) return; const t = e.touches[0]; const dx = Math.max(0, t.clientX - g.x0);
    if (!g.moved) { if (dx < 8) return; g.moved = true; g.prev.classList.remove('gone'); g.top.classList.add('nt'); g.prev.classList.add('nt'); }
    e.preventDefault();
    g.v = (t.clientX - g.lx) / Math.max(1, e.timeStamp - g.lt); g.lx = t.clientX; g.lt = e.timeStamp; g.dx = dx;
    g.top.style.transform = `translate3d(${dx}px,0,0)`; g.prev.style.transform = `translate3d(${-30 * (1 - dx / g.w)}%,0,0)`;
  }, { passive: false });
  const end = () => {
    if (!g) return; const G = g; g = null; if (!G.moved) return;
    G.top.classList.remove('nt'); G.prev.classList.remove('nt'); G.top.getBoundingClientRect();
    G.top.style.transform = ''; G.prev.style.transform = '';
    if (G.dx > G.w * 0.36 || G.v > 0.4) pop();
    else setTimeout(() => { const st = Nav.stacks[Nav.tab]; if (st[st.length - 1] === G.top) G.prev.classList.add('gone'); }, 560);
  };
  host.addEventListener('touchend', end); host.addEventListener('touchcancel', end);
}

/* ================= 学習タブ ================= */
function homePage() {
  const p = makePage({ title: '学習', back: false });
  p.refresh = () => {
    if (!D.index) { p.content.innerHTML = `<div class="empty"><div class="big">${ic('book')}</div><h3>読み込み中…</h3></div>`; return; }
    if (!D.flat.length) { p.content.innerHTML = `<div class="empty"><div class="big">${ic('book')}</div><h3>問題を準備中です</h3><p>もうしばらくお待ちください。</p></div>`; return; }
    const nx = nextUp(); let h = '';
    if (nx) {
      const sj = SUBJ[nx.c.subject], cp = chunkProg(nx.c);
      h += `<button class="hero" data-ep="${nx.c.id}:${nx.e.no}" style="--c1:${sj.g[0]};--c2:${sj.g[1]}">
        <div class="k">${esc(nx.label)}　${esc(sj.name)}・${esc(nx.c.title)}</div>
        <div class="t">第${nx.e.no}話　${esc(nx.e.title)}</div>
        <div class="s">${nx.e.n}問＋本番チャレンジ${nx.e.ox}問</div>
        <div class="bar"><i style="width:${cp.n ? Math.round(cp.d / cp.n * 100) : 0}%"></i></div>
        <span class="go">${ic('play')}</span></button>`;
    } else {
      h += `<div class="hero" style="--c1:#34C759;--c2:#30B0C7"><div class="k">おつかれさま</div><div class="t">全部の話をクリアしました</div><div class="s">復習タブで、忘れたころにもう一度。</div></div>`;
    }
    h += `<div class="gh">科目</div><div class="tiles">`;
    for (const s of D.index.subjects) {
      const sj = SUBJ[s.id], pr = subjProg(s), pct = pr.n ? Math.round(pr.d / pr.n * 100) : 0;
      h += `<button class="tile" data-subj="${s.id}" style="--c:${cssv(sj.c)}" ${pr.n ? '' : 'disabled'}>
        <div class="top"><span class="ibox">${ic(sj.icon)}</span><span class="pct">${pr.n ? pct : '–'}<small>${pr.n ? '%' : ''}</small></span></div>
        <div class="nm">${esc(sj.name)}</div><div class="sub">${pr.n ? `${pr.d} / ${pr.n}話` : '準備中'}</div>
        <div class="pb"><i style="width:${pct}%"></i></div></button>`;
    }
    h += `</div>`;
    const d = S.day[today()] || [0, 0]; const all = Object.values(S.q).reduce((a, r) => [a[0] + r[0], a[1] + r[1]], [0, 0]);
    const rate = all[0] + all[1] ? Math.round(all[0] / (all[0] + all[1]) * 100) : null;
    h += `<div class="gh">きょうの記録</div><div class="stats">
      <div><b>${d[0]}<small>問</small></b><span>きょう解いた</span></div>
      <div><b>${streak()}<small>日</small></b><span>連続</span></div>
      <div><b>${rate == null ? '–' : rate}<small>${rate == null ? '' : '%'}</small></b><span>正答率</span></div></div>`;
    p.content.innerHTML = h;
  };
  p.content.addEventListener('click', e => {
    const t = e.target.closest('[data-ep],[data-subj]'); if (!t) return;
    if (t.dataset.ep) { const [c, n] = t.dataset.ep.split(':'); startEpisode(c, +n); }
    else if (t.dataset.subj) { haptic(); push(subjectPage(t.dataset.subj)); }
  });
  p.refresh(); return p;
}
function subjectPage(sid) {
  const s = subj(sid), sj = SUBJ[sid]; const p = makePage({ title: sj.name });
  p.style.setProperty('--c', cssv(sj.c));
  p.refresh = () => {
    const pr = subjProg(s); let h = `<p class="large-sub">${pr.d} / ${pr.n}話 クリア</p><div class="pb" style="margin:-6px 4px 6px"><i style="width:${pr.n ? pr.d / pr.n * 100 : 0}%"></i></div>`;
    for (const ch of s.chapters) {
      h += `<div class="gcap">${esc(ch.title)}</div><div class="group">`;
      for (const c of ch.chunks) {
        const cp = chunkProg(c), done = cp.d === cp.n;
        h += `<button class="row has-ic" data-chunk="${c.id}"><span class="ring ${done ? 'done' : ''}" style="--p:${cp.d / cp.n * 100}">${done ? ic('check') : ''}</span>
          <span class="tx"><span class="t1">${esc(c.title)}</span><span class="t2">${esc(c.catch || '')}</span></span>
          <span class="val">${cp.d}/${cp.n}</span>${ic('chev-r', 'chev')}</button>`;
      }
      h += `</div>`;
    }
    p.content.innerHTML = h;
  };
  p.content.addEventListener('click', e => { const t = e.target.closest('[data-chunk]'); if (t) { haptic(); push(chunkPage(t.dataset.chunk)); } });
  p.refresh(); return p;
}
function chunkPage(cid) {
  const c = D.meta.get(cid), sj = SUBJ[c.subject]; const p = makePage({ title: c.title });
  p.style.setProperty('--c', cssv(sj.c));
  p.refresh = () => {
    let h = `<p class="large-sub">${esc(c.catch || '')}</p><div class="group">`;
    let nowSet = false;
    for (const e of c.eps) {
      const r = epRec(cid, e.no), done = !!r.d; const now = !done && !nowSet; if (now) nowSet = true;
      h += `<button class="row has-ic" data-no="${e.no}"><span class="epno ${done ? 'done' : now ? 'now' : ''}">${done ? ic('check') : e.no}</span>
        <span class="tx"><span class="t1">${esc(e.title)}</span><span class="t2">第${e.no}話・${e.n}問＋本番${e.ox}問${done ? `・前回 ${r.s}%` : r.p ? '・とちゅう' : ''}</span></span>${ic('chev-r', 'chev')}</button>`;
    }
    h += `</div><div class="gcap">本番に近い形でためす</div><div class="group">
      <button class="row has-ic" data-mode="combo"><span class="ibox" style="--c:var(--red)">${ic('star')}</span><span class="tx"><span class="t1">本番形式（6択）</span><span class="t2">正しいものの組合せをえらぶ、本試験と同じ形</span></span>${ic('chev-r', 'chev')}</button>
      <button class="row has-ic" data-mode="ox"><span class="ibox" style="--c:var(--orange)">${ic('circle')}</span><span class="tx"><span class="t1">この節の○×をまとめて</span><span class="t2">本試験の言い回しだけを一気に</span></span>${ic('chev-r', 'chev')}</button></div>
      <p class="gfoot">${esc(c.chapter)}</p>`;
    p.content.innerHTML = h;
  };
  p.content.addEventListener('click', async e => {
    const t = e.target.closest('[data-no],[data-mode]'); if (!t) return;
    if (t.dataset.no) return startEpisode(cid, +t.dataset.no);
    const ch = await loadChunk(cid).catch(() => null); if (!ch) return toast('読み込めませんでした');
    const pool = oxPool(ch);
    if (t.dataset.mode === 'ox') openPlayer({ kind: 'ox', title: c.title + ' ○×', color: cssv(sj.c), items: shuffle(pool) });
    else {
      const items = makeCombos(pool, 5);
      if (!items.length) return toast('この節は○×の数が足りません');
      openPlayer({ kind: 'combo', title: c.title + ' 本番形式', color: cssv(sj.c), items });
    }
  });
  p.refresh(); return p;
}
const ctxOf = (cid, ep) => `${D.meta.get(cid) ? D.meta.get(cid).title : ''}　第${ep.no}話`;
function oxPool(ch) {
  const out = [];
  for (const ep of ch.episodes) ep.questions.forEach((q, i) => { if (q.type === 'ox') out.push({ qid: `${ch.id}:${ep.no}:${i}`, q, ctx: ctxOf(ch.id, ep) }); });
  return out;
}
function makeCombos(pool, n) {
  const T = shuffle(pool.filter(x => x.q.answer === true)), F = shuffle(pool.filter(x => x.q.answer === false)); const out = [];
  while (out.length < n && T.length >= 2 && F.length >= 2) out.push({ qid: null, q: { type: 'combo', step: 4, stmts: shuffle([T.pop(), T.pop(), F.pop(), F.pop()]) }, ctx: '本番形式' });
  return out;
}
async function startEpisode(cid, no, opt = {}) {
  haptic();
  let ch; try { ch = await loadChunk(cid); } catch (e) { return toast('読み込めませんでした。通信できる場所で一度開いてください'); }
  const ep = ch.episodes.find(x => x.no === no); if (!ep) return;
  const c = D.meta.get(cid), sj = SUBJ[c.subject];
  const items = ep.questions.map((q, i) => ({ qid: `${cid}:${no}:${i}`, q, ctx: ctxOf(cid, ep) }));
  S.last = { c: cid, e: no }; save();
  openPlayer({ kind: 'episode', title: c.title, color: cssv(sj.c), items, ep: { cid, no, title: ep.title, intro: ep.intro, summary: ep.summary || [] }, replace: opt.replace });
}

/* ================= プレイヤー ================= */
let player = null;
function openPlayer(sess) {
  if (player && !sess.replace) return;
  const old = player;
  const m = el(`<div class="player" style="--c:${sess.color || 'var(--blue)'}">
    <div class="p-head"><button class="nav-btn glass" data-x aria-label="とじる">${ic('x')}</button><div class="p-prog"></div><button class="nav-btn glass" data-bm aria-label="ブックマーク">${ic('bookmark')}</button></div>
    <div class="p-body"><div class="wrap"></div></div>
    <div class="p-foot"><div class="inner"><button class="btn" data-main></button></div></div></div>`);
  const body = $('.p-body', m), wrap = $('.wrap', m), prog = $('.p-prog', m), foot = $('.p-foot', m), mainBtn = $('[data-main]', m), bm = $('[data-bm]', m);
  const P = player = { el: m, sess, i: 0, res: [], onMain: null };
  const items = sess.items;
  $('#modals').appendChild(m); $('#tabbar').classList.add('down');
  if (old) { m.style.transition = 'none'; m.classList.add('open'); m.getBoundingClientRect(); m.style.transition = ''; old.el.remove(); }
  else { m.getBoundingClientRect(); m.classList.add('open'); }

  const setFoot = (label, fn, cls = '') => { mainBtn.className = 'btn ' + cls; mainBtn.textContent = label; mainBtn.disabled = false; P.onMain = fn; foot.classList.add('show'); };
  const hideFoot = () => { foot.classList.remove('show'); P.onMain = null; };
  mainBtn.addEventListener('click', () => { if (P.onMain) { haptic(); const f = P.onMain; f(); } });
  const close = () => {
    m.classList.remove('open'); $('#tabbar').classList.remove('down'); player = null;
    setTimeout(() => m.remove(), 560); refreshAll();
    if (pendingReload) setTimeout(() => location.reload(), 600);
  };
  $('[data-x]', m).addEventListener('click', () => { haptic(); close(); });
  bm.addEventListener('click', () => {
    const it = items[P.i]; if (!it || !it.qid) return;
    if (S.bm[it.qid]) delete S.bm[it.qid]; else S.bm[it.qid] = 1; save(); haptic(); drawBm();
    toast(S.bm[it.qid] ? 'ブックマークしました' : 'ブックマークを外しました', 'bookmark');
  });
  const drawBm = () => { const it = items[P.i]; const on = it && it.qid && S.bm[it.qid]; bm.innerHTML = ic(on ? 'bookmark-f' : 'bookmark'); bm.style.color = on ? 'var(--orange)' : ''; bm.style.visibility = P.stage === 'q' && it && it.qid ? '' : 'hidden'; };
  const drawProg = () => { prog.innerHTML = items.map((_, k) => `<i class="${P.res[k] === true ? 'ok' : P.res[k] === false ? 'ng' : k === P.i && P.stage === 'q' ? 'cur' : ''}"></i>`).join(''); };
  const swap = (html, cb) => {
    const cur = wrap.firstElementChild;
    const go = () => { wrap.innerHTML = html; body.scrollTop = 0; if (cb) cb(wrap.firstElementChild); };
    if (cur) { cur.classList.add('out'); setTimeout(go, 200); } else go();
  };

  /* --- はじまり --- */
  const showIntro = () => {
    P.stage = 'intro'; drawProg(); drawBm();
    const ep = sess.ep, nq = items.filter(x => x.q.step !== 4).length, nox = items.length - nq;
    swap(`<div class="intro"><div class="ep">第${ep.no}話</div><h2>${esc(ep.title)}</h2>
      <div class="story">${esc(ep.intro || '')}</div>
      <div class="meta"><span class="pill">${esc(sess.title)}</span><span class="pill">${nq}問</span><span class="pill">本番チャレンジ ${nox}問</span></div></div>`);
    setFoot('はじめる', () => showQ(0));
  };

  /* --- 問題 --- */
  const showQ = i => {
    P.i = i; P.stage = 'q'; hideFoot(); drawProg(); drawBm();
    const it = items[i], q = it.q;
    if (sess.kind === 'episode') { const k = epKey(sess.ep.cid, sess.ep.no); S.ep[k] = Object.assign(S.ep[k] || {}, { p: i }); save(); }
    const head = `<div class="ctx">${esc(it.ctx || '')}</div><span class="step s${q.step}"><b>${q.step === 4 ? '本' : q.step}</b>${STEP[q.step] || ''}</span>`;
    if (q.type === 'choice') {
      const order = shuffle([0, 1, 2]);
      swap(`<div class="qcard">${head}<div class="qtext">${esc(q.q)}</div><div class="opts">${order.map(o => `<button class="opt" data-o="${o}"><span class="tx">${esc(q.choices[o])}</span><span class="mk"></span></button>`).join('')}</div><div class="fbz"></div></div>`, card => {
        $('.opts', card).addEventListener('click', e => {
          const b = e.target.closest('.opt'); if (!b || card.classList.contains('locked')) return;
          card.classList.add('locked'); const o = +b.dataset.o, ok = o === 0;
          $$('.opt', card).forEach(x => { const xo = +x.dataset.o; if (xo === 0) { x.classList.add('ok'); $('.mk', x).innerHTML = ic('check'); } else if (x === b) { x.classList.add('ng'); $('.mk', x).innerHTML = ic('x'); } else x.classList.add('dim'); });
          if (!ok) b.classList.add('shake');
          const miss = ok ? '' : `<div class="note miss"><h4>えらんだ答えは、ここがちがう</h4>${esc((q.why_wrong || [])[o - 1] || '')}</div>`;
          answered(ok, card, fbHTML(q, ok, miss));
        });
      });
    } else if (q.type === 'sort') {
      let order = shuffle(q.items.map((_, k) => k)); let guard = 0;
      while (order.every((v, k) => v === k) && guard++ < 8) order = shuffle(order);
      swap(`<div class="qcard">${head}<div class="qtext">${esc(q.q)}</div><div class="qhint">正しい順番になるように、上下に動かそう</div>
        <div class="sortlist">${order.map((o, k) => `<div class="srow" data-o="${o}"><span class="num">${k + 1}</span><span class="tx">${esc(q.items[o])}</span><span class="grip">${ic('grip')}</span></div>`).join('')}</div><div class="fbz"></div></div>`, card => {
        const list = $('.sortlist', card); enableSort(list, card);
        setFoot('答え合わせ', () => {
          card.classList.add('locked'); const rows = $$('.srow', list); let ok = true;
          rows.forEach((r, k) => { const good = +r.dataset.o === k; r.classList.add(good ? 'ok' : 'ng'); if (!good) ok = false; });
          const ans = ok ? '' : `<div class="note"><h4>正しい順番</h4><div class="order-ans" style="padding:0;margin:0;background:none"><ol>${q.items.map((t, k) => `<li><span class="num">${k + 1}</span><span>${esc(t)}</span></li>`).join('')}</ol></div></div>`;
          answered(ok, card, fbHTML(q, ok, ans));
        });
      });
    } else if (q.type === 'ox') {
      swap(`<div class="qcard">${head}<div class="exam"><div class="lab">本試験の言い回しで　正しい？ 誤り？</div><div class="st sel-ok">${esc(q.q)}</div></div>
        <div class="oxbtns"><button class="oxb o" data-a="1" aria-label="正しい">○</button><button class="oxb x" data-a="0" aria-label="誤り">×</button></div><div class="fbz"></div></div>`, card => {
        $('.oxbtns', card).addEventListener('click', e => {
          const b = e.target.closest('.oxb'); if (!b || card.classList.contains('locked')) return;
          card.classList.add('locked'); const a = b.dataset.a === '1', ok = a === q.answer;
          b.classList.add('pick'); $$('.oxb', card).forEach(x => { if (x !== b) x.classList.add('dim'); }); if (!ok) b.classList.add('shake');
          const extra = `<div class="note"><h4>この肢は</h4><span class="tf ${q.answer ? 't' : 'f'}">${q.answer ? '○' : '×'}</span><b>${q.answer ? '正しい' : '誤り'}</b>　決め手：${esc(q.point || '')}</div>
            <div class="note"><h4>やさしく言うと</h4>${esc(q.plain || '')}</div>`;
          answered(ok, card, fbHTML(q, ok, extra));
        });
      });
    } else if (q.type === 'combo') {
      const LA = ['ア', 'イ', 'ウ', 'エ']; const pairs = [[0, 1], [0, 2], [0, 3], [1, 2], [1, 3], [2, 3]];
      const tr = q.stmts.map((s, k) => s.q.answer ? k : -1).filter(k => k >= 0);
      swap(`<div class="qcard">${head}<div class="qtext" style="font-size:calc(17px*var(--fs))">次の記述のうち、正しいものの組合せとして最も適切な番号を一つ選びなさい。</div>
        <div class="exam">${q.stmts.map((s, k) => `<div class="stm"><span class="la">${LA[k]}．</span><div><div class="st sel-ok" style="font-size:calc(16.5px*var(--fs))">${esc(s.q.q)}</div>
          <div class="res"><span class="tf ${s.q.answer ? 't' : 'f'}">${s.q.answer ? '○' : '×'}</span><b>${esc(s.q.point || '')}</b><br>${esc(s.q.plain || '')}</div></div></div>`).join('')}</div>
        <div class="combo">${pairs.map((pr, k) => `<button class="opt" data-k="${k}"><small>${k + 1}.</small>${LA[pr[0]]}${LA[pr[1]]}</button>`).join('')}</div><div class="fbz"></div></div>`, card => {
        $('.combo', card).addEventListener('click', e => {
          const b = e.target.closest('.opt'); if (!b || card.classList.contains('locked')) return;
          card.classList.add('locked', 'shown'); const k = +b.dataset.k; const good = pairs.findIndex(pr => pr[0] === tr[0] && pr[1] === tr[1]); const ok = k === good;
          $$('.combo .opt', card).forEach((x, j) => { if (j === good) x.classList.add('ok'); else if (x === b) x.classList.add('ng', 'shake'); else x.classList.add('dim'); });
          answered(ok, card, `<div class="fb"><div class="verdict ${ok ? 'ok' : 'ng'}"><span class="dot">${ic(ok ? 'check' : 'x')}</span>${ok ? '正解！' : `正解は ${good + 1}.${LA[tr[0]]}${LA[tr[1]]}`}</div><div class="note"><h4>見かた</h4>それぞれの肢の下に、○×と決め手を表示したよ。×の肢は「どこの1点がすり替えられているか」を確かめよう。</div></div>`);
        });
      });
    }
  };
  const answered = (ok, card, html) => {
    const it = items[P.i]; P.res[P.i] = ok;
    if (it.qid) mark(it.qid, ok); else { markDay(ok); save(); }
    haptic(ok ? 'ok' : 'ng'); drawProg();
    const z = $('.fbz', card); z.innerHTML = html;
    setTimeout(() => { const top = z.getBoundingClientRect().top - body.getBoundingClientRect().top + body.scrollTop - 90; if (top > body.scrollTop) body.scrollTo({ top, behavior: 'smooth' }); }, 260);
    const last = P.i === items.length - 1;
    setFoot(last ? '結果を見る' : 'つぎへ', () => last ? finish() : showQ(P.i + 1), ok ? 'green' : '');
  };

  /* --- おわり --- */
  const finish = () => {
    P.stage = 'done'; hideFoot(); drawBm();
    const n = items.length, okn = P.res.filter(Boolean).length, pct = Math.round(okn / n * 100);
    let nextBtn = null, sum = '';
    if (sess.kind === 'episode') {
      const k = epKey(sess.ep.cid, sess.ep.no), r = S.ep[k] || {};
      S.ep[k] = { d: today(), s: pct, b: Math.max(r.b || 0, pct), p: 0 }; save();
      sum = `<div class="gcap">この話でわかったこと</div><ul class="sumlist">${sess.ep.summary.map(t => `<li>${ic('check')}<span>${esc(t)}</span></li>`).join('')}</ul>`;
      nextBtn = nextEpisode(sess.ep.cid, sess.ep.no);
    }
    const wrong = items.filter((_, k) => P.res[k] === false);
    swap(`<div class="done"><div class="hd"><div class="bigring"><svg viewBox="0 0 132 132"><circle class="bg" cx="66" cy="66" r="55"/><circle class="fg" cx="66" cy="66" r="55"/></svg><div class="n"><span>${okn}<small> / ${n}</small></span></div></div>
      <h2>${sess.kind === 'episode' ? `第${sess.ep.no}話 クリア！` : pct === 100 ? '全問正解！' : 'おつかれさま'}</h2><p>${pct === 100 ? 'かんぺき。この調子でいこう。' : pct >= 60 ? 'いい感じ。まちがえた所は復習タブに入れておいたよ。' : 'だいじょうぶ。まちがえた問題は復習タブでもう一度。'}</p></div>${sum}
      <div style="margin-top:20px;display:flex;flex-direction:column;gap:10px">
      ${wrong.length ? `<button class="btn gray" data-retry>まちがえた${wrong.length}問をもう一度</button>` : ''}
      ${nextBtn ? '' : '<button class="btn gray" data-close>とじる</button>'}</div></div>`, card => {
      requestAnimationFrame(() => { $('.fg', card).style.strokeDashoffset = 345.6 * (1 - okn / n); });
      const rb = $('[data-retry]', card); if (rb) rb.addEventListener('click', () => openPlayer({ kind: 'review', title: 'もう一度', color: sess.color, items: wrong, replace: true }));
      const cb = $('[data-close]', card); if (cb) cb.addEventListener('click', close);
    });
    haptic('ok');
    if (nextBtn) setFoot(`つぎの話へ（第${nextBtn.e.no}話）`, () => startEpisode(nextBtn.c.id, nextBtn.e.no, { replace: true }));
  };

  /* --- 開始位置 --- */
  if (sess.kind === 'episode') {
    const r = epRec(sess.ep.cid, sess.ep.no);
    if (!r.d && r.p > 0 && r.p < items.length) { showQ(r.p); toast('とちゅうから再開します'); } else showIntro();
  } else showQ(0);
}
function markTerms(t) { return esc(t).replace(/『([^』]+)』/g, '<mark>『$1』</mark>'); }
function bridgeHTML(b) {
  const m = String(b).match(/^(今わかったコレ、本番の試験では)『([^』]+)』([^。]*。)([\s\S]*)$/);
  const head = `<h4>${ic('bolt')}本番ではこう呼ぶ</h4>`;
  if (!m) return `<div class="bridge">${head}${markTerms(b)}</div>`;
  return `<div class="bridge">${head}${esc(m[1])}<mark>『${esc(m[2])}』</mark>${markTerms(m[3])}${m[4].trim() ? `<span class="formal sel-ok">${markTerms(m[4].trim())}</span>` : ''}</div>`;
}
function fbHTML(q, ok, extra) {
  let h = `<div class="fb"><div class="verdict ${ok ? 'ok' : 'ng'}"><span class="dot">${ic(ok ? 'check' : 'x')}</span>${ok ? pick(['正解！', 'そのとおり！', 'いいね、正解！']) : pick(['おしい！', 'ここで覚えよう', 'ざんねん…'])}</div>`;
  h += extra || '';
  h += `<div class="note"><h4>解説</h4>${esc(q.explain || '')}</div>`;
  if (q.exam_bridge) h += bridgeHTML(q.exam_bridge);
  if (q.terms && q.terms.length) h += `<div class="tchips">${q.terms.map(t => `<div class="tchip"><b>${esc(t.exam)}</b><i>${esc(t.yomi || '')}</i>${t.en ? `<em>${esc(t.en)}</em>` : ''}<div>${esc(t.plain || '')}</div></div>`).join('')}</div>`;
  if (q.ref) h += `<div class="ref">${esc(q.ref)}</div>`;
  return h + '</div>';
}
function enableSort(list, card) {
  let d = null; const GAP = 8;
  const renum = () => $$('.srow', list).forEach((r, k) => { $('.num', r).textContent = k + 1; });
  list.addEventListener('pointerdown', e => {
    const row = e.target.closest('.srow'); if (!row || d || card.classList.contains('locked')) return;
    const rs = $$('.srow', list), idx = rs.indexOf(row), rects = rs.map(r => r.getBoundingClientRect());
    d = { row, idx, cur: idx, y0: e.clientY, rs, rects, h: rects[idx].height + GAP, id: e.pointerId };
    try { row.setPointerCapture(e.pointerId); } catch (err) { /* 古い環境 */ }
    row.classList.add('drag'); haptic(); e.preventDefault();
  });
  list.addEventListener('pointermove', e => {
    if (!d || e.pointerId !== d.id) return;
    const dy = e.clientY - d.y0; d.row.style.transform = `translate3d(0,${dy}px,0) scale(1.03)`;
    const c = d.rects[d.idx].top + d.rects[d.idx].height / 2 + dy; let ni = d.idx;
    d.rs.forEach((r, i) => {
      if (i === d.idx) return; const mid = d.rects[i].top + d.rects[i].height / 2;
      if (i < d.idx && c < mid) { r.style.transform = `translate3d(0,${d.h}px,0)`; ni--; }
      else if (i > d.idx && c > mid) { r.style.transform = `translate3d(0,${-d.h}px,0)`; ni++; }
      else r.style.transform = '';
    });
    if (ni !== d.cur) { d.cur = ni; haptic(); }
  });
  const end = e => {
    if (!d || (e && e.pointerId !== d.id)) return; const { row, idx, cur, rs, rects } = d; d = null;
    let off = 0;
    if (cur > idx) for (let i = idx + 1; i <= cur; i++) off += rects[i].height + GAP;
    else for (let i = cur; i < idx; i++) off -= rects[i].height + GAP;
    row.classList.remove('drag'); row.style.transform = `translate3d(0,${off}px,0)`;
    setTimeout(() => {
      rs.forEach(r => { r.style.transition = 'none'; r.style.transform = ''; });
      if (cur !== idx) list.insertBefore(row, cur > idx ? rs[cur].nextSibling : rs[cur]);
      list.getBoundingClientRect(); rs.forEach(r => { r.style.transition = ''; }); renum();
    }, 290);
  };
  list.addEventListener('pointerup', end); list.addEventListener('pointercancel', end);
}

/* ================= 復習タブ ================= */
async function itemsFromIds(ids) {
  const out = []; const by = {};
  for (const id of ids) { const [c, e, i] = id.split(':'); (by[c] = by[c] || []).push([+e, +i, id]); }
  for (const c in by) {
    if (!D.meta.has(c)) continue;
    let ch; try { ch = await loadChunk(c); } catch (err) { continue; }
    for (const [e, i, id] of by[c]) { const ep = ch.episodes.find(x => x.no === e); const q = ep && ep.questions[i]; if (q) out.push({ qid: id, q, ctx: ctxOf(c, ep) }); }
  }
  return out;
}
async function startReview(ids, title, max = 15) {
  haptic(); const items = shuffle(await itemsFromIds(ids)).slice(0, max);
  if (!items.length) return toast('いまは対象の問題がありません');
  openPlayer({ kind: 'review', title, color: 'var(--blue)', items });
}
async function donePool() {
  const cids = [...new Set(Object.keys(S.ep).filter(k => S.ep[k].d).map(k => k.split(':')[0]))].filter(c => D.meta.has(c));
  const out = [];
  for (const c of cids) { let ch; try { ch = await loadChunk(c); } catch (e) { continue; } out.push(...oxPool(ch).filter(x => epDone(c, +x.qid.split(':')[1]))); }
  return out;
}
function reviewPage() {
  const p = makePage({ title: '復習', back: false });
  p.refresh = () => {
    updateBadge();
    if (!Object.keys(S.q).length) { p.content.innerHTML = `<div class="empty"><div class="big">${ic('review')}</div><h3>まだ復習はありません</h3><p>学習タブで話を解くと、まちがえた問題や、<br>忘れかけた問題がここに集まります。</p></div>`; return; }
    const w = wrongIds().length, du = dueIds().length, bm = Object.keys(S.bm).length;
    const row = (act, c, icn, t1, t2, n) => `<button class="row has-ic" data-act="${act}"><span class="ibox" style="--c:var(${c})">${ic(icn)}</span><span class="tx"><span class="t1">${t1}</span><span class="t2">${t2}</span></span>${n == null ? '' : `<span class="val">${n}</span>`}${ic('chev-r', 'chev')}</button>`;
    p.content.innerHTML = `<div class="group">${row('wrong', '--red', 'x', 'まちがえた問題', '正解できるまで、ここに残ります', w)}${row('due', '--orange', 'review', 'きょうの復習', '忘れかけのころに、もう一度', du)}${row('bm', '--blue', 'bookmark', 'ブックマーク', '自分でしるしを付けた問題', bm)}</div>
      <div class="gcap">クリアした話から、本番の形で</div><div class="group">${row('ox', '--purple', 'circle', '○×ランダム10問', '本試験の言い回しに慣れる')}${row('combo', '--red', 'star', '本番形式（6択）5問', '正しいものの組合せをえらぶ')}</div>
      <p class="gfoot">正解した問題は、1日後・3日後・1週間後…と間をあけて「きょうの復習」に出てきます。</p>`;
  };
  p.content.addEventListener('click', async e => {
    const t = e.target.closest('[data-act]'); if (!t) return; const a = t.dataset.act;
    if (a === 'wrong') return startReview(wrongIds(), 'まちがえた問題');
    if (a === 'due') return startReview(dueIds(), 'きょうの復習');
    if (a === 'bm') return startReview(Object.keys(S.bm), 'ブックマーク', 30);
    haptic(); const pool = await donePool();
    if (a === 'ox') { if (!pool.length) return toast('まず学習タブで1話クリアしよう'); return openPlayer({ kind: 'ox', title: '○×ランダム', color: 'var(--purple)', items: shuffle(pool).slice(0, 10) }); }
    const items = makeCombos(pool, 5); if (!items.length) return toast('クリアした話がもう少し増えると解けます');
    openPlayer({ kind: 'combo', title: '本番形式', color: 'var(--red)', items });
  });
  p.refresh(); return p;
}

/* ================= 用語タブ ================= */
const KANA = [['あ', 'あいうえおぁぃぅぇぉゔ'], ['か', 'かきくけこがぎぐげご'], ['さ', 'さしすせそざじずぜぞ'], ['た', 'たちつてとだぢづでどっ'], ['な', 'なにぬねの'], ['は', 'はひふへほばびぶべぼぱぴぷぺぽ'], ['ま', 'まみむめも'], ['や', 'やゆよゃゅょ'], ['ら', 'らりるれろ'], ['わ', 'わをん']];
const kanaRow = y => { const c = (y || '')[0] || ''; for (const [k, s] of KANA) if (s.includes(c)) return k; return '英数'; };
function termsPage() {
  const p = makePage({ title: '用語', back: false });
  let filt = 'all', kw = '', list = [], shown = 0;
  p.content.innerHTML = `<div class="search">${ic('search')}<input type="search" placeholder="試験用語・やさしい言葉でさがす" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" enterkeyhint="search"></div>
    <div class="seg" style="margin-bottom:6px"><button data-f="all" class="on">すべて</button>${Object.keys(SUBJ).map(k => `<button data-f="${k}">${SUBJ[k].name.replace('会計論', '')}</button>`).join('')}</div><div class="tlist"></div>`;
  const tl = $('.tlist', p);
  const more = () => {
    let h = '', last = shown ? kanaRow(list[shown - 1].y) : null; const to = Math.min(list.length, shown + 80);
    let open = false;
    for (let i = shown; i < to; i++) {
      const t = list[i], r = kanaRow(t.y);
      if (r !== last) { if (open) h += '</div>'; h += `<div class="term-h">${r}</div><div class="group">`; open = true; last = r; }
      else if (!open) { h += '<div class="group">'; open = true; }
      h += `<button class="row term" data-i="${i}"><span class="tx"><span class="t1">${esc(t.e)}<span class="yomi">${esc(t.y)}</span></span><span class="t2">${esc(t.p)}</span></span></button>`;
    }
    if (open) h += '</div>';
    tl.insertAdjacentHTML('beforeend', h); shown = to;
  };
  const draw = () => {
    if (!D.terms) { tl.innerHTML = `<div class="empty"><h3>読み込み中…</h3></div>`; return; }
    const k = kw.trim().toLowerCase();
    list = D.terms.filter(t => (filt === 'all' || t.s === filt) && (!k || (t.e + t.y + t.p + (t.en || '')).toLowerCase().includes(k)));
    tl.innerHTML = ''; shown = 0;
    if (!list.length) { tl.innerHTML = `<div class="empty"><div class="big">${ic('search')}</div><h3>見つかりません</h3><p>別の言葉でためしてみてください。</p></div>`; return; }
    more();
  };
  p.scrollEl.addEventListener('scroll', () => { if (shown < list.length && p.scrollEl.scrollTop + p.scrollEl.clientHeight > p.scrollEl.scrollHeight - 600) more(); }, { passive: true });
  $('input', p).addEventListener('input', e => { kw = e.target.value; draw(); });
  $('.seg', p).addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; filt = b.dataset.f; $$('.seg button', p).forEach(x => x.classList.toggle('on', x === b)); haptic(); draw(); });
  tl.addEventListener('click', e => {
    const b = e.target.closest('.term'); if (!b) return; const t = list[+b.dataset.i]; const c = D.meta.get(t.c); haptic();
    const o = sheet(`<p style="color:var(--label2);font-size:14px">${esc(t.y)}</p><h2 class="sel-ok">${esc(t.e)}</h2>${t.en ? `<p style="color:var(--indigo);font-weight:600;margin-top:2px" class="sel-ok">${esc(t.en)}</p>` : ''}
      <div class="note" style="margin-top:16px"><h4>やさしく言うと</h4>${esc(t.p)}</div>
      ${c ? `<div class="gcap" style="margin-left:4px">この用語が出てくる話</div><div class="group"><button class="row" data-go><span class="tx"><span class="t1">${esc(c.title)}　第${t.n}話</span><span class="t2">${esc(SUBJ[c.subject].name)}・${esc(c.chapter)}</span></span>${ic('chev-r', 'chev')}</button></div>` : ''}`);
    const go = $('[data-go]', o.box); if (go) go.addEventListener('click', () => { o.close(); startEpisode(t.c, t.n); });
  });
  p.refresh = () => { if (!D.terms) getJSON('data/terms.json').then(t => { D.terms = t; draw(); }).catch(() => { tl.innerHTML = `<div class="empty"><h3>用語はまだありません</h3></div>`; }); };
  draw(); p.refresh(); return p;
}

/* ================= 設定タブ ================= */
function applySettings() {
  const r = document.documentElement;
  if (S.set.theme === 'auto') r.removeAttribute('data-theme'); else r.dataset.theme = S.set.theme;
  r.style.setProperty('--fs', S.set.size);
  const dark = S.set.theme === 'dark' || (S.set.theme === 'auto' && matchMedia('(prefers-color-scheme: dark)').matches);
  $('#themeColor').content = dark ? '#000000' : '#F2F2F7';
}
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', applySettings);
let offState = { done: 0, total: 0, busy: false, ok: false };
function settingsPage() {
  const p = makePage({ title: '設定', back: false });
  p.refresh = () => {
    const seg = (name, opts, cur) => `<div class="seg" data-seg="${name}">${opts.map(([v, l]) => `<button data-v="${v}" class="${String(cur) === String(v) ? 'on' : ''}">${l}</button>`).join('')}</div>`;
    const t = D.index ? D.index.totals : { eps: 0, qs: 0 };
    const offTxt = !('caches' in window) ? 'この環境では保存できません' : offState.busy ? `保存中… ${offState.done} / ${offState.total}` : offState.ok ? 'オフラインで使えます' : '未保存';
    p.content.innerHTML = `
      <div class="gcap">表示</div><div class="group">
        <div class="row" style="flex-direction:column;align-items:stretch;gap:8px"><span class="t1">外観</span>${seg('theme', [['auto', '自動'], ['light', 'ライト'], ['dark', 'ダーク']], S.set.theme)}</div>
        <div class="row" style="flex-direction:column;align-items:stretch;gap:8px"><span class="t1">文字の大きさ</span>${seg('size', [[0.9, '小'], [1, '標準'], [1.12, '大'], [1.25, '特大']], S.set.size)}</div></div>
      <div class="gcap">操作</div><div class="group">
        <button class="row" data-act="haptic"><span class="tx"><span class="t1">触覚フィードバック</span><span class="t2">正解・不正解を振動で知らせる（対応機種のみ）</span></span><span class="switch ${S.set.haptic ? 'on' : ''}"></span></button></div>
      <div class="gcap">オフライン</div><div class="group">
        <div class="row has-ic"><span class="ibox" style="--c:var(${offState.ok ? '--green' : '--orange'})">${ic(offState.ok ? 'check' : 'offline')}</span><span class="tx"><span class="t1">${offTxt}</span><span class="t2">問題データを本体に保存して、圏外でも使えるようにします</span></span></div>
        <button class="row center" data-act="sync">もう一度保存する</button>
        ${standalone ? '' : `<button class="row center" data-act="guide">ホーム画面に追加する方法</button>`}</div>
      <div class="gcap">学習記録</div><div class="group">
        <button class="row center" data-act="export">記録を書き出す（バックアップ）</button>
        <button class="row center" data-act="import">記録を読み込む</button>
        <button class="row center danger" data-act="reset"><span class="t1">記録をすべて消す</span></button></div>
      <p class="gfoot">記録はこのiPhoneの中だけに保存されます。機種変更の前に「書き出す」でバックアップしてください。</p>
      <div class="gcap">このアプリについて</div><div class="group">
        <div class="row"><span class="tx"><span class="t1">収録</span></span><span class="val">${t.eps}話・${t.qs}問</span></div>
        <div class="row"><span class="tx"><span class="t1">対象</span></span><span class="val">${esc(D.index ? D.index.asof : '')}</span></div>
        <div class="row"><span class="tx"><span class="t1">バージョン</span></span><span class="val">${esc(D.index ? D.index.version : '-')}</span></div></div>
      <p class="gfoot">問題と解説は、予備校テキストの内容をもとに、最新の出題範囲と過去の本試験の出題傾向に合わせて独自に作成したものです。法令・基準の改正にご注意ください。</p>
      <input type="file" accept="application/json,.json" hidden>`;
  };
  p.content.addEventListener('click', e => {
    const sb = e.target.closest('.seg button');
    if (sb) { const name = sb.parentNode.dataset.seg; S.set[name] = name === 'size' ? +sb.dataset.v : sb.dataset.v; save(); applySettings(); haptic(); p.refresh(); return; }
    const t = e.target.closest('[data-act]'); if (!t) return; const a = t.dataset.act;
    if (a === 'haptic') { S.set.haptic = !S.set.haptic; save(); $('.switch', t).classList.toggle('on', S.set.haptic); haptic(); }
    else if (a === 'sync') { haptic(); syncOffline(true); }
    else if (a === 'guide') showGuide(true);
    else if (a === 'export') exportData();
    else if (a === 'import') $('input[type=file]', p).click();
    else if (a === 'reset') actionSheet({ title: '学習記録をすべて消しますか？', message: 'クリアした話・まちがえた問題・ブックマークが消えます。元に戻せません。', actions: [{ label: 'すべて消す', destructive: true, fn: () => { S.q = {}; S.ep = {}; S.day = {}; S.bm = {}; S.last = null; flush(); refreshAll(); toast('記録を消しました'); } }] });
  });
  p.content.addEventListener('change', async e => {
    if (e.target.type !== 'file' || !e.target.files[0]) return;
    try {
      const d = JSON.parse(await e.target.files[0].text()); if (!d || typeof d.q !== 'object' || typeof d.ep !== 'object') throw 0;
      actionSheet({ title: '記録を読み込みますか？', message: 'いまの記録は、読み込んだ記録に置きかわります。', actions: [{ label: '読み込む', fn: () => { for (const k of ['q', 'ep', 'day', 'bm', 'last']) if (k in d) S[k] = d[k]; flush(); refreshAll(); toast('読み込みました', 'check'); } }] });
    } catch (err) { toast('このファイルは読み込めません'); }
    e.target.value = '';
  });
  p.refresh(); return p;
}
async function exportData() {
  haptic();
  const data = JSON.stringify({ app: 'ronri-drill', at: new Date().toISOString(), q: S.q, ep: S.ep, day: S.day, bm: S.bm, last: S.last });
  const name = `理論ドリル_記録_${new Date().toISOString().slice(0, 10)}.json`;
  const file = new File([data], name, { type: 'application/json' });
  try { if (navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file] }); return; } } catch (e) { if (e && e.name === 'AbortError') return; }
  const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}

/* ================= オフライン保存 ================= */
const rel = u => { const x = new URL(u, location.href); return x.pathname.slice(BASE.length) + x.search; };
async function syncOffline(force) {
  if (!('caches' in window) || !D.index || offState.busy) return;
  offState.busy = true;
  try {
    const cache = await caches.open('ronri-data');
    const want = D.index.files.map(([f, h]) => `${f}?v=${h}`);
    const have = new Set((await cache.keys()).map(r => rel(r.url)));
    const todo = want.filter(u => force ? true : !have.has(u));
    offState.total = want.length; offState.done = want.length - todo.length; let fail = 0;
    const tick = () => { const st = Nav.stacks.settings; if (Nav.tab === 'settings' && st.length) st[0].refresh(); const dl = $('.dl'); if (dl) dl.textContent = `オフライン用に保存中… ${offState.done} / ${offState.total}`; };
    tick();
    for (let i = 0; i < todo.length; i += 6) {
      await Promise.all(todo.slice(i, i + 6).map(async u => { try { const r = await fetch(u, { cache: 'reload' }); if (!r.ok) throw 0; await cache.put(u, r); } catch (e) { fail++; } offState.done++; }));
      tick();
    }
    const ws = new Set(want);
    for (const r of await cache.keys()) if (!ws.has(rel(r.url))) await cache.delete(r);
    const was = S.off && S.off.ok && S.off.v === D.index.version;
    offState.ok = fail === 0; S.off = { v: D.index.version, ok: offState.ok }; save();
    if (offState.ok && (!was || force) && todo.length) toast('オフラインで使えるようになりました', 'check');
    if (fail) toast('保存できなかったデータがあります。通信できる場所でもう一度');
  } catch (e) { /* 保存不可 */ }
  offState.busy = false;
  const st = Nav.stacks.settings; if (st.length) st[0].refresh();
  const dl = $('.dl'); if (dl) dl.textContent = offState.ok ? 'オフライン用のデータを保存しました' : '';
}
let pendingReload = false;
function initSW() {
  if (!('serviceWorker' in navigator) || location.protocol === 'file:') return;
  const had = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then(reg => {
    let last = Date.now();
    document.addEventListener('visibilitychange', () => { if (!document.hidden && Date.now() - last > 3600e3) { last = Date.now(); reg.update().catch(() => {}); } });
  }).catch(() => {});
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (!had) return; if (player) pendingReload = true; else location.reload(); });
}

/* ================= はじめての案内 ================= */
function showGuide(force) {
  if (standalone || (!force && (S.guide || !isIOS))) return;
  const g = el(`<div class="guide"><div class="logo"></div><h1>理論ドリル</h1>
    <p class="lead">ホーム画面に追加すると、アプリとして全画面で開けて、<br>電波がなくても使えます。</p>
    <ol><li><span class="n">1</span><span>Safari の ${ic('share')}<b>共有</b> ボタンをタップ</span></li>
    <li><span class="n">2</span><span>${ic('plus-sq')}<b>ホーム画面に追加</b> をえらぶ</span></li>
    <li><span class="n">3</span><span>ホーム画面の<b>「理論ドリル」</b>から開く</span></li></ol>
    <p class="gfoot" style="margin:0 8px 8px">学習の記録は、ホーム画面から開いたアプリの中に保存されます。先に追加してから学習を始めるのがおすすめです。</p>
    <div class="sp"></div><button class="btn gray" data-skip>このままブラウザで使う</button><div class="dl"></div></div>`);
  document.body.appendChild(g);
  $('[data-skip]', g).addEventListener('click', () => { S.guide = 1; save(); g.classList.add('bye'); setTimeout(() => g.remove(), 500); });
}

/* ================= 起動 ================= */
const ROOT = { learn: homePage, review: reviewPage, terms: termsPage, settings: settingsPage };
async function boot() {
  applySettings();
  document.addEventListener('touchstart', () => {}, { passive: true });
  document.addEventListener('gesturestart', e => e.preventDefault());
  document.addEventListener('contextmenu', e => { if (!e.target.closest('.sel-ok,input')) e.preventDefault(); });
  $('#tabbar').addEventListener('click', e => { const b = e.target.closest('.tab'); if (b) setTab(b.dataset.tab); });
  initSwipeBack(); initSW();
  push(homePage());
  showGuide(false);
  try { await loadIndex(); }
  catch (e) {
    Nav.stacks.learn[0].content.innerHTML = `<div class="empty"><div class="big">${ic('offline')}</div><h3>データを読み込めません</h3><p>通信できる場所で、もう一度開いてください。</p><button class="btn" style="margin-top:20px" onclick="location.reload()">もう一度ためす</button></div>`;
    return;
  }
  offState.ok = !!(S.off && S.off.ok && S.off.v === D.index.version);
  refreshAll();
  setTimeout(() => syncOffline(false), 800);
}
boot();
window.__ronri = { S, D, Nav };
})();
