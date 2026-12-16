// Ember perfecting-pass checks for the Candy Crush REA page.
// Dependency-free: run with `node tests/ember-checks.mjs` from the repo root
// (or `node candy-crush-rea/tests/ember-checks.mjs` from the workspace root).
// Static checks pin the markup/CSS fixes; functional checks extract the pure
// game functions from index.html and exercise them directly.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const html = fs.readFileSync(path.join(here, '..', 'index.html'), 'utf8');
const readme = fs.readFileSync(path.join(here, '..', 'README.md'), 'utf8');
const script = html.match(/<script>([\s\S]*?)<\/script>/)[1];

let total = 0;
const failures = [];
function check(name, ok, detail = '') {
  total++;
  if (!ok) failures.push(detail ? `${name} — ${detail}` : name);
}
function luminance(hex) {
  const rgb = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2];
}
function contrast(a, b) {
  const x = luminance(a), y = luminance(b);
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}
function extract(name) {
  const start = script.indexOf('function ' + name + '(');
  if (start < 0) throw new Error('missing function ' + name);
  let i = script.indexOf('{', start), depth = 0, j = i;
  for (; j < script.length; j++) {
    if (script[j] === '{') depth++;
    else if (script[j] === '}') { depth--; if (depth === 0) { j++; break; } }
  }
  return script.slice(start, j);
}
function fnRegion(name) {
  const start = script.indexOf('function ' + name + '(');
  return script.slice(start, start + 4000);
}

/* ---------------- static checks ---------------- */
check('hero img carries intrinsic width/height', html.includes('width="2240" height="1120"'));
check('no invalid grid roles remain', !html.includes('role="grid"') && !html.includes('gridcell') && !script.includes('gridcell'));
check('board container uses role=group', html.includes('id="board" role="group"'));
check('cell labels include candy colour', script.includes('colorNames[board[r][c]]'));
check('cell labels mark the selected cell', script.includes('", selected"'));
check('render preserves keyboard focus position', script.includes('document.activeElement') && script.includes('focusCell.focus()'));
check('meter zero-state resets fill width', script.includes('$("meterFill").style.width = "0%"'));
check('meter zero-state resets note', script.includes('$("meterNote").textContent = "Make some matches and the meter wakes up."'));
check('meter CSS default width is 0%', /\.meter i \{[^}]*width: 0%;/.test(html));
check('smooth scroll gated on no-preference', html.includes('@media (prefers-reduced-motion: no-preference) {\n        html { scroll-behavior: smooth; }'));
check('drop animation preserves diamond rotation', html.includes('@keyframes dropr {') && html.includes('.k2.drop'));
check('drop animation preserves purple rotation', html.includes('@keyframes dropr5 {') && html.includes('.k5.drop'));
check('settle passes stats to collapse', script.includes('}, stats);') && !script.includes('}, null);'));
check('settle adds cascade goal remainder', script.includes('stats.goalMatched - firstGoal'));
check('settle adds cascade score remainder', script.includes('stats.matched - firstMatched'));
check('greedy heartbreak requires moves exhausted', script.includes('movesLeft <= 0 && GOAL_COUNT - collected <= 3'));
check('greedy dead assignments removed', !script.includes('localGoal') && !script.includes('before2'));
check('newBoardArray resets guard per cell', fnRegion('newBoardArray').includes('guard = 0;'));
check('claim text fallback cannot render "undefined"', script.includes('c.found || c.hunt || ""'));
check('claim badge fallback cannot render "undefined"', script.includes('STATUS_LABEL[c.status] || c.status || ""'));
check('noscript fallback inside claim grid', html.includes('id="claimGrid"><noscript>'));
check('main landmark present once', (html.match(/<main>/g) || []).length === 1 && (html.match(/<\/main>/g) || []).length === 1);
check('README drops dangling findings-file reference', !readme.includes('Candy-Crush-REA-Findings.md'));
{
  const vars = {};
  for (const k of ['--amber', '--amber-bg', '--green', '--green-bg']) {
    const m = html.match(new RegExp(k + ':\\s*(#[0-9a-fA-F]{6})'));
    vars[k] = m && m[1];
  }
  const ra = vars['--amber'] && vars['--amber-bg'] ? contrast(vars['--amber'], vars['--amber-bg']) : 0;
  const rg = vars['--green'] && vars['--green-bg'] ? contrast(vars['--green'], vars['--green-bg']) : 0;
  check('light amber text meets AA contrast on amber-bg', ra >= 4.5, `ratio=${ra.toFixed(2)} amber=${vars['--amber']}`);
  check('light green text meets AA contrast on green-bg', rg >= 4.5, `ratio=${rg.toFixed(2)} green=${vars['--green']}`);
}

/* ---------------- functional checks: pure game logic ---------------- */
const pureNames = ['neededType', 'stackedActive', 'drawCandy', 'createsRun', 'newBoardArray', 'findRuns', 'hasRun', 'matchScore', 'anyMoveExists', 'collapse', 'collapseCount', 'greedyPlay'];
const pureCode = `
let N = 7, TYPES = 5, START_MOVES = 25, GOAL_COUNT = 22;
let movesLeft = 25, collected = 0, goalType = 0, mode = 'fair';
function randType() { return Math.floor(Math.random() * TYPES); }
${pureNames.map(extract).join('\n')}
return { newBoardArray, findRuns, hasRun, matchScore, anyMoveExists, collapse, drawCandy, greedyPlay,
  assign: (s) => { if ('movesLeft' in s) movesLeft = s.movesLeft; if ('collected' in s) collected = s.collected; if ('goalType' in s) goalType = s.goalType; if ('mode' in s) mode = s.mode; },
  get: () => ({ movesLeft, collected, goalType, mode }) };
`;
const L = new Function(pureCode)();

{
  let badRuns = 0, dead = 0;
  for (let i = 0; i < 200; i++) {
    const b = L.newBoardArray(false);
    if (Object.keys(L.findRuns(b)).length) badRuns++;
    if (!L.anyMoveExists(b)) dead++;
  }
  check('fresh boards start run-free with a legal move (200 boards)', badRuns === 0 && dead === 0, `runs=${badRuns} dead=${dead}`);
}
{
  // Deterministic cascade: row-6 run + column-0 run (5 cells, all colour 1),
  // then refills 1,1,1 down column 0 forcing a second vertical run (3 more).
  const b = Array.from({ length: 7 }, (_, r) => Array.from({ length: 7 }, (_, c) => (r + c) % 5));
  b[6][0] = b[6][1] = b[6][2] = 1; b[5][0] = 1; b[4][0] = 1;
  L.assign({ goalType: 1, mode: 'fair', movesLeft: 20, collected: 0 });
  const firstKeys = Object.keys(L.findRuns(b));
  const firstGoal = firstKeys.filter((k) => { const [r, c] = k.split(','); return b[+r][+c] === 1; }).length;
  check('cascade fixture first wave is exactly the 5 planted cells', firstKeys.length === 5 && firstGoal === 5, `first=${firstKeys.length} firstGoal=${firstGoal}`);
  const seq = [1, 1, 1, 0, 2, 0, 2, 3, 4, 0, 2, 3, 4, 0];
  let n = 0;
  const stats = { matched: 0, goalMatched: 0, refills: 0, refillGoal: 0 };
  L.collapse(b, () => seq[n++] ?? 0, stats);
  check('collapse counts cascade wave in matched total', stats.matched === 8, `matched=${stats.matched}`);
  check('collapse counts cascade wave in goal total', stats.goalMatched === 8, `goalMatched=${stats.goalMatched}`);
  check('settle remainder arithmetic reaches the same totals',
    firstGoal + Math.max(0, stats.goalMatched - firstGoal) === 8 && firstKeys.length + Math.max(0, stats.matched - firstKeys.length) === 8);
  check('board is settled after collapse', Object.keys(L.findRuns(b)).length === 0);
}
{
  const draws = (m) => { const cnt = Array(5).fill(0); for (let i = 0; i < 20000; i++) cnt[L.drawCandy(true)]++; return cnt.map((x) => x / 20000); };
  L.assign({ goalType: 2, mode: 'stacked', movesLeft: 5, collected: 0 });
  const st = draws('stacked');
  check('stacked refill rarely deals the needed colour (~5%)', st[2] > 0.02 && st[2] < 0.08, `share=${st[2].toFixed(3)}`);
  L.assign({ mode: 'fair' });
  const fa = draws('fair');
  check('fair refill deals each colour near 20%', fa[2] > 0.15 && fa[2] < 0.25, `share=${fa[2].toFixed(3)}`);
}
{
  L.assign({ goalType: 0, mode: 'fair', movesLeft: 25, collected: 0 });
  const before = L.get();
  const t0 = Date.now();
  const f = L.greedyPlay('fair');
  const ms = Date.now() - t0;
  const after = L.get();
  check('greedy fair simulation wins the large majority', f.wins >= 800 && f.wins <= 1000, `wins=${f.wins} heartbreaks=${f.heartbreaks}`);
  check('greedy simulation accounts for at most 1000 boards', f.wins + f.heartbreaks <= 1000);
  check('greedy simulation restores page state', JSON.stringify(after) === JSON.stringify(before), JSON.stringify(after));
  console.log(`greedy fair 1000 boards: wins=${f.wins} heartbreaks=${f.heartbreaks} in ${ms}ms (node)`);
}

/* ---------------- functional checks: render + meter with a fake DOM ---------------- */
{
  class FakeEl {
    constructor(tag) {
      this.tagName = tag; this.children = []; this.firstChild = null;
      this.style = {}; this.attrs = {}; this.className = ''; this.textContent = ''; this.focused = false;
    }
    set innerHTML(v) { if (v === '') { this.children = []; this.firstChild = null; } }
    get innerHTML() { return ''; }
    get classList() {
      const self = this;
      return {
        contains: (s) => self.className.split(/\s+/).includes(s),
        add: (s) => { if (!self.className.split(/\s+/).includes(s)) self.className = (self.className + ' ' + s).trim(); },
      };
    }
    setAttribute(k, v) { this.attrs[k] = String(v); }
    getAttribute(k) { return k in this.attrs ? this.attrs[k] : null; }
    appendChild(c) { this.children.push(c); this.firstChild = this.children[0] || null; }
    focus() { this.focused = true; documentStub.activeElement = this; }
  }
  const documentStub = { createElement: (t) => new FakeEl(t), activeElement: null };
  const boardEl = new FakeEl('div');
  const els = {};
  const $ = (id) => (els[id] ||= new FakeEl('div'));
  const pattern = Array.from({ length: 7 }, (_, r) => Array.from({ length: 7 }, (_, c) => (r + c) % 5));
  const domCode = `
let N = 7, GOAL_COUNT = 22;
let movesLeft = 20, collected = 3, score = 40, goalType = 1, mode = 'fair';
let refillTotal = 0, refillNeeded = 0, selected = [1, 2];
let board = ${JSON.stringify(pattern)};
${extract('neededType')}
${extract('stackedActive')}
${extract('render')}
${extract('updateMeter')}
return { render, updateMeter, set: (s) => { if ('mode' in s) mode = s.mode; if ('refillTotal' in s) refillTotal = s.refillTotal; if ('refillNeeded' in s) refillNeeded = s.refillNeeded; } };
`;
  const D = new Function('boardEl', 'document', '$', domCode)(boardEl, documentStub, $);

  const focusedBefore = new FakeEl('button');
  focusedBefore.className = 'cell';
  focusedBefore.setAttribute('data-r', 2); focusedBefore.setAttribute('data-c', 3);
  documentStub.activeElement = focusedBefore;
  D.render(null);
  check('render rebuilds all 49 cells', boardEl.children.length === 49, `n=${boardEl.children.length}`);
  check('render restores focus to the same coordinates', boardEl.children[2 * 7 + 3].focused === true);
  check('cells carry no gridcell role', boardEl.children.every((c) => c.getAttribute('role') === null));
  check('selected cell label names colour and selection', boardEl.children[1 * 7 + 2].getAttribute('aria-label') === 'Row 2 column 3, green, selected', boardEl.children[1 * 7 + 2].getAttribute('aria-label'));
  check('unselected cell label names its colour', boardEl.children[0].getAttribute('aria-label') === 'Row 1 column 1, red', boardEl.children[0].getAttribute('aria-label'));

  const meterFill = $('meterFill'), meterPct = $('meterPct'), meterWrap = $('meterWrap'), meterNote = $('meterNote');
  meterFill.style.width = '73%'; meterPct.textContent = '73%'; meterWrap.className = 'meter fair'; meterNote.textContent = 'stale note';
  D.set({ mode: 'stacked', refillTotal: 0, refillNeeded: 0 });
  D.updateMeter();
  check('meter resets to empty on a fresh board', meterFill.style.width === '0%' && meterPct.textContent === '—', `w=${meterFill.style.width} pct=${meterPct.textContent}`);
  check('meter zero-state clears stale fair styling in stacked mode', meterWrap.className === 'meter', meterWrap.className);
  check('meter zero-state restores the wake-up note', meterNote.textContent === 'Make some matches and the meter wakes up.', meterNote.textContent);
  D.set({ mode: 'fair', refillTotal: 10, refillNeeded: 5 });
  D.updateMeter();
  check('meter shows refill share once data exists', meterFill.style.width === '50%' && meterPct.textContent === '50%' && meterWrap.className === 'meter fair');
}

/* ---------------- second perfecting pass ---------------- */
{
  function makeEl() {
    const el = { className: '', style: {}, textContent: '', focused: false, listeners: {}, _cls: new Set() };
    el.classList = {
      add: (s) => { el._cls.add(s); },
      remove: (s) => { el._cls.delete(s); },
      contains: (s) => el._cls.has(s),
    };
    el.focus = () => { el.focused = true; };
    el.addEventListener = (ev, fn) => { el.listeners[ev] = fn; };
    return el;
  }
  function makeTimers() {
    const queue = [];
    return {
      setTimeout: (fn) => { queue.push(fn); return queue.length; },
      fireNext: () => { const fn = queue.shift(); if (fn) fn(); },
    };
  }
  // Run-free board with a legal move; swapping (0,4)-(0,5) makes a vertical triple in column 4.
  const liveBoard = [[0,1,1,3,0,1,1],[4,1,2,4,1,1,2],[1,0,2,2,1,3,3],[2,2,3,4,3,0,2],[3,4,0,2,1,2,4],[0,1,0,4,1,2,3],[4,3,3,2,2,1,0]];
  // Diagonal pattern: run-free and dead (no adjacent swap makes a run).
  const deadBoard = Array.from({ length: 7 }, (_, r) => Array.from({ length: 7 }, (_, c) => (r + c) % 5));

  /* static checks */
  check('fair meter fill uses the AA green variable', html.includes('.meter.fair i { background: var(--green); }'));
  {
    const lightBlock = html.match(/:root \{([\s\S]*?)\n      \}/)[1];
    const darkBlock = html.match(/prefers-color-scheme: dark\) \{\s*:root \{([\s\S]*?)\n        \}/)[1];
    const varOf = (block, name) => { const m = block.match(new RegExp(name + ':\\s*(#[0-9a-fA-F]{6})')); return m && m[1]; };
    const fairL = contrast(varOf(lightBlock, '--green'), varOf(lightBlock, '--panel-2'));
    const fairD = contrast(varOf(darkBlock, '--green'), varOf(darkBlock, '--panel-2'));
    const stackL = contrast(varOf(lightBlock, '--accent'), varOf(lightBlock, '--panel-2'));
    const stackD = contrast(varOf(darkBlock, '--accent'), varOf(darkBlock, '--panel-2'));
    check('light fair meter fill meets 3:1 against its track', fairL >= 3, `ratio=${fairL.toFixed(2)}`);
    check('dark fair meter fill meets 3:1 against its track', fairD >= 3, `ratio=${fairD.toFixed(2)}`);
    check('stacked meter fill meets 3:1 against its track in both modes', stackL >= 3 && stackD >= 3, `light=${stackL.toFixed(2)} dark=${stackD.toFixed(2)}`);
  }
  check('noscript note covers the lab', html.includes('The lab needs JavaScript to deal and play boards.'));
  check('simulation note is a polite live region', html.includes('id="simNote" aria-live="polite"'));
  check('deal bumps the timer generation', fnRegion('deal').includes('dealGen++'));
  {
    const rStart = script.indexOf('$("reshuffle").addEventListener');
    const reshuffleRegion = script.slice(rStart, script.indexOf('$("offerBuy").addEventListener', rStart));
    check('reshuffle bumps the timer generation', reshuffleRegion.includes('dealGen++;'));
    check('reshuffle clears the selection', reshuffleRegion.includes('selected = null;'));
    const settleRegion = script.slice(script.indexOf('function settle('), script.indexOf('function endCheck('));
    check('settle guards both timers with the generation', settleRegion.includes('var gen = dealGen;') && (settleRegion.match(/gen !== dealGen/g) || []).length === 2);
    check('trySwap guards its timer with the generation', fnRegion('trySwap').includes('gen !== dealGen'));
    check('board clicks bail out under an overlay', script.includes('$("offer").classList.contains("show")') && script.includes('$("result").classList.contains("show")'));
    const oStart = script.indexOf('$("offerBuy").addEventListener');
    const offerBuyRegion = script.slice(oStart, script.indexOf('$("offerQuit").addEventListener', oStart));
    check('taking the deal checks for a dead board', offerBuyRegion.includes('anyMoveExists(board)') && offerBuyRegion.includes('$("reshuffle").style.display = ""'));
    const simRegion = script.slice(script.indexOf('$("runSim").addEventListener'));
    check('run button disables while simulating', simRegion.includes('.disabled = true') && simRegion.includes('.disabled = false'));
  }

  /* functional: trySwap timer generation guard */
  const trySwapCode = `
let N = 7, movesLeft = 20, busy = false, dealGen = 0, settleCalls = 0, renderCalls = 0;
let board = ${JSON.stringify(liveBoard)};
function render() { renderCalls++; }
function settle() { settleCalls++; }
${extract('findRuns')}
${extract('trySwap')}
return { trySwap, setBoard: (b) => { board = b; }, getBoard: () => board,
  setGen: (g) => { dealGen = g; }, setBusy: (v) => { busy = v; },
  runsNow: () => Object.keys(findRuns(board)).length,
  get: () => ({ movesLeft, busy, settleCalls, renderCalls }) };
`;
  const tryTimers = makeTimers();
  const T = new Function('setTimeout', '$', trySwapCode)(tryTimers.setTimeout, () => ({ textContent: '' }));
  check('stale-swap fixture board starts run-free', T.runsNow() === 0);
  T.trySwap(0, 4, 0, 5);
  const renderAfterSwap = T.get().renderCalls;
  T.setBoard(JSON.parse(JSON.stringify(liveBoard)));
  T.setGen(1); T.setBusy(false);
  tryTimers.fireNext();
  check('stale trySwap timer leaves the freshly dealt board untouched',
    JSON.stringify(T.getBoard()) === JSON.stringify(liveBoard) && T.get().settleCalls === 0 && T.get().renderCalls === renderAfterSwap);
  check('stale trySwap timer does not touch new-board busy or moves', T.get().busy === false && T.get().movesLeft === 20);
  T.setBusy(false);
  T.trySwap(0, 4, 0, 5);
  tryTimers.fireNext();
  check('live trySwap timer counts a matching move and settles', T.get().movesLeft === 19 && T.get().settleCalls === 1);
  T.setBoard(JSON.parse(JSON.stringify(deadBoard)));
  T.setBusy(false);
  T.trySwap(0, 0, 0, 1);
  tryTimers.fireNext();
  check('live trySwap timer swaps back a non-matching move',
    JSON.stringify(T.getBoard()) === JSON.stringify(deadBoard) && T.get().movesLeft === 19 && T.get().busy === false && T.get().settleCalls === 1);

  /* functional: settle timer generation guard */
  const settleBoard0 = Array.from({ length: 7 }, (_, r) => Array.from({ length: 7 }, (_, c) => (r + c) % 5));
  settleBoard0[6][0] = settleBoard0[6][1] = settleBoard0[6][2] = 1; settleBoard0[5][0] = 1; settleBoard0[4][0] = 1;
  const freshBoard = Array.from({ length: 7 }, (_, r) => Array.from({ length: 7 }, (_, c) => (r + 2 * c) % 5));
  const settleBoardEl = { children: Array.from({ length: 49 }, () => ({ firstChild: makeEl() })) };
  const settleCode = `
let N = 7, goalType = 1, collected = 0, score = 0, busy = true, dealGen = 0;
let board = ${JSON.stringify(settleBoard0)};
let collapseCalls = 0, renderCalls = 0, afterCalls = 0;
function render() { renderCalls++; }
function updateMeter() {}
function collapse() { collapseCalls++; }
${extract('findRuns')}
${extract('settle')}
return { runSettle: () => settle(() => { afterCalls++; }),
  set: (s) => {
    if ('board' in s) board = s.board;
    if ('collected' in s) collected = s.collected;
    if ('score' in s) score = s.score;
    if ('busy' in s) busy = s.busy;
    if ('dealGen' in s) dealGen = s.dealGen;
  },
  get: () => ({ collected, score, collapseCalls, renderCalls, afterCalls }) };
`;
  const settleTimers = makeTimers();
  const S2 = new Function('boardEl', 'setTimeout', settleCode)(settleBoardEl, settleTimers.setTimeout);
  S2.runSettle();
  S2.set({ board: JSON.parse(JSON.stringify(freshBoard)), collected: 0, score: 0, busy: false, dealGen: 1 });
  settleTimers.fireNext();
  check('stale settle timer does not collapse, render, or finish the old board',
    S2.get().collapseCalls === 0 && S2.get().renderCalls === 0 && S2.get().afterCalls === 0);
  check('stale settle timer leaves new-board tallies untouched', S2.get().collected === 0 && S2.get().score === 0);
  const settleTimers2 = makeTimers();
  const S3 = new Function('boardEl', 'setTimeout', settleCode)(settleBoardEl, settleTimers2.setTimeout);
  S3.runSettle();
  settleTimers2.fireNext();
  check('live settle timer collapses once and re-renders', S3.get().collapseCalls === 1 && S3.get().renderCalls === 1);

  /* functional: endCheck overlays take focus (real anyMoveExists on the dead fixture) */
  const endEls = {};
  for (const id of ['resultTitle', 'resultText', 'result', 'offerText', 'offer', 'reshuffle', 'resultAgain', 'offerBuy']) endEls[id] = makeEl();
  const endCode = `
let N = 7, GOAL_COUNT = 22, mode = 'fair', movesLeft = 10, collected = 0, goalType = 1, score = 0;
let board = ${JSON.stringify(deadBoard)};
let session = { near: 0 };
function updateTally() {}
function log() {}
${extract('findRuns')}
${extract('hasRun')}
${extract('anyMoveExists')}
${extract('endCheck')}
return { endCheck, near: () => session.near, set: (s) => {
  if ('mode' in s) mode = s.mode;
  if ('movesLeft' in s) movesLeft = s.movesLeft;
  if ('collected' in s) collected = s.collected;
} };
`;
  const E = new Function('$', 'boardEl', endCode)((id) => endEls[id], { inert: false });
  const resetEnd = () => { for (const el of Object.values(endEls)) { el.focused = false; el._cls.clear(); el.style = {}; } };
  E.set({ mode: 'fair', movesLeft: 3, collected: 22 });
  check('win overlay shows and receives focus', E.endCheck() === true && endEls.result.classList.contains('show') && endEls.resultAgain.focused === true);
  resetEnd();
  E.set({ mode: 'stacked', movesLeft: 0, collected: 19 });
  check('stacked short loss shows offer, focuses Take the deal, counts heartbreak',
    E.endCheck() === true && endEls.offer.classList.contains('show') && endEls.offerBuy.focused === true && E.near() === 1);
  resetEnd();
  E.set({ mode: 'fair', movesLeft: 0, collected: 20 });
  check('fair short loss shows result and focuses Deal a new board',
    E.endCheck() === true && endEls.result.classList.contains('show') && endEls.resultAgain.focused === true && E.near() === 2);
  resetEnd();
  E.set({ mode: 'fair', movesLeft: 5, collected: 0 });
  check('dead board reveals and focuses Shuffle board',
    E.endCheck() === false && endEls.reshuffle.style.display === '' && endEls.reshuffle.focused === true);

  /* functional: offer/result button handlers (real anyMoveExists) */
  const handlerEls = {};
  for (const id of ['offerBuy', 'offer', 'offerQuit', 'result', 'resultTitle', 'resultText', 'resultAgain', 'reshuffle']) handlerEls[id] = makeEl();
  handlerEls.reshuffle.style.display = 'none';
  const handlerBoardEl = { children: [makeEl(), makeEl()] };
  const handlerStart = script.indexOf('$("offerBuy").addEventListener');
  const handlerRegion = script.slice(handlerStart, script.indexOf('\n      /* ---------- Monte Carlo', handlerStart));
  const handlerCode = `
let N = 7, movesLeft = 0;
let session = { spend: 0 };
let renderCalls = 0, dealCalls = 0;
let board = ${JSON.stringify(liveBoard)};
function updateTally() {}
function render() { renderCalls++; }
function deal() { dealCalls++; }
function log() {}
${extract('findRuns')}
${extract('hasRun')}
${extract('anyMoveExists')}
${handlerRegion}
return { setBoard: (b) => { board = b; }, get: () => ({ movesLeft, spend: session.spend, renderCalls, dealCalls }) };
`;
  const H = new Function('$', 'boardEl', handlerCode)((id) => handlerEls[id], handlerBoardEl);
  handlerEls.offer.classList.add('show');
  handlerEls.offerBuy.listeners.click();
  check('taking the deal on a live board resumes play and focuses the board',
    H.get().movesLeft === 5 && H.get().spend === 1 && !handlerEls.offer.classList.contains('show') &&
    H.get().renderCalls === 1 && handlerBoardEl.children[0].focused === true && handlerEls.reshuffle.style.display === 'none');
  handlerBoardEl.children[0].focused = false;
  handlerEls.offer.classList.add('show');
  H.setBoard(JSON.parse(JSON.stringify(deadBoard)));
  handlerEls.offerBuy.listeners.click();
  check('taking the deal on a dead board reveals and focuses Shuffle board',
    H.get().movesLeft === 10 && H.get().spend === 2 && !handlerEls.offer.classList.contains('show') &&
    handlerEls.reshuffle.style.display === '' && handlerEls.reshuffle.focused === true && handlerBoardEl.children[0].focused === false);
  handlerEls.reshuffle.focused = false;
  handlerEls.reshuffle.style.display = 'none';
  handlerEls.offer.classList.add('show');
  handlerEls.offerQuit.listeners.click();
  check('walking away shows the result overlay and focuses Deal a new board',
    !handlerEls.offer.classList.contains('show') && handlerEls.result.classList.contains('show') &&
    handlerEls.resultTitle.textContent === 'You walked away' && handlerEls.resultAgain.focused === true);
  handlerEls.resultAgain.focused = false;
  handlerBoardEl.children[0].focused = false;
  const dealCallsBefore = H.get().dealCalls;
  handlerEls.resultAgain.listeners.click();
  check('Deal a new board deals and focuses the board',
    H.get().dealCalls === dealCallsBefore + 1 && handlerBoardEl.children[0].focused === true);

  /* functional: board click guard under overlays */
  const clickEls = { offer: makeEl(), result: makeEl() };
  let clickFn = null;
  const clickBoardEl = { addEventListener(ev, fn) { clickFn = fn; } };
  const clickStart = script.indexOf('boardEl.addEventListener("click"');
  const clickRegion = script.slice(clickStart, script.indexOf('function deal()', clickStart));
  const clickCode = `
let selected = null, busy = false, renderCalls = 0, swapCalls = 0;
function render() { renderCalls++; }
function trySwap() { swapCalls++; }
${clickRegion}
return { getSelected: () => selected, getCounts: () => ({ renderCalls, swapCalls }) };
`;
  const C = new Function('$', 'boardEl', clickCode)((id) => clickEls[id], clickBoardEl);
  const cellEvent = (r, c) => ({ target: { closest: () => ({ getAttribute: (k) => (k === 'data-r' ? String(r) : String(c)) }) } });
  clickEls.offer.classList.add('show');
  clickFn(cellEvent(0, 0));
  check('board clicks are ignored while the offer overlay is shown', C.getSelected() === null && C.getCounts().renderCalls === 0);
  clickEls.offer.classList.remove('show');
  clickEls.result.classList.add('show');
  clickFn(cellEvent(0, 1));
  check('board clicks are ignored while the result overlay is shown', C.getSelected() === null && C.getCounts().renderCalls === 0);
  clickEls.result.classList.remove('show');
  clickFn(cellEvent(1, 2));
  check('board click selects a cell when no overlay is shown', JSON.stringify(C.getSelected()) === '[1,2]' && C.getCounts().renderCalls === 1);
  clickFn(cellEvent(1, 3));
  check('adjacent board click still swaps when no overlay is shown', C.getCounts().swapCalls === 1 && C.getSelected() === null);

  /* functional: reshuffle handler (stubbed dealing, focused-button case) */
  const reshuffleEl = makeEl();
  reshuffleEl.style.display = '';
  const reshuffleBoardEl = { children: [makeEl(), makeEl()] };
  const reshuffleStart = script.indexOf('$("reshuffle").addEventListener');
  const reshuffleRegionFn = script.slice(reshuffleStart, script.indexOf('$("offerBuy").addEventListener', reshuffleStart));
  const reshuffleCode = `
let dealGen = 0, selected = [1, 1];
let board = null;
function render() {}
function newBoardArray() { return ${JSON.stringify(liveBoard)}; }
function anyMoveExists() { return true; }
${reshuffleRegionFn}
return { get: () => ({ dealGen, selected }) };
`;
  const R = new Function('$', 'boardEl', reshuffleCode)((id) => (id === 'reshuffle' ? reshuffleEl : makeEl()), reshuffleBoardEl);
  reshuffleEl.listeners.click();
  check('reshuffle bumps generation, clears selection, hides itself, and focuses the board',
    R.get().dealGen === 1 && R.get().selected === null &&
    reshuffleEl.style.display === 'none' && reshuffleBoardEl.children[0].focused === true);
}

/* ---------------- third pass — targeted (buildability, README, game logic) ---------------- */
{
  function makeEl3() {
    const el = { className: '', style: {}, textContent: '', attrs: {}, listeners: {} };
    el.setAttribute = (k, v) => { el.attrs[k] = String(v); };
    el.addEventListener = (ev, fn) => { el.listeners[ev] = fn; };
    return el;
  }
  check('setMode ignores the already-active mode', script.includes('if (m === mode) return;'));
  {
    const modeEls = { modeFair: makeEl3(), modeStacked: makeEl3(), modeBlurb: makeEl3() };
    modeEls.modeFair.attrs['aria-pressed'] = 'true';
    const setModeRegion = script.slice(script.indexOf('function setMode('), script.indexOf('$("newBoard").addEventListener'));
    const modeCode = `
let mode = 'fair', dealCalls = 0, logCalls = 0;
function deal() { dealCalls++; }
function log() { logCalls++; }
${setModeRegion}
return { get: () => ({ mode, dealCalls, logCalls }) };
`;
    const M3 = new Function('$', modeCode)((id) => modeEls[id]);
    modeEls.modeFair.listeners.click();
    check('clicking the active mode deals no new board', M3.get().dealCalls === 0 && M3.get().mode === 'fair');
    modeEls.modeStacked.listeners.click();
    check('switching mode deals once and updates the toggle state',
      M3.get().dealCalls === 1 && M3.get().mode === 'stacked' &&
      modeEls.modeStacked.attrs['aria-pressed'] === 'true' && modeEls.modeFair.attrs['aria-pressed'] === 'false' &&
      modeEls.modeBlurb.textContent.includes('~4× rarer'));
    modeEls.modeStacked.listeners.click();
    check('re-clicking the now-active mode deals no new board', M3.get().dealCalls === 1 && M3.get().logCalls === 1);
  }
  {
    const meterEls = { meterFill: makeEl3(), meterPct: makeEl3(), meterWrap: makeEl3(), meterNote: makeEl3() };
    const meterCode = `
let START_MOVES = 25, GOAL_COUNT = 22;
let mode = 'stacked', movesLeft = 20, collected = 0;
let refillTotal = 10, refillNeeded = 2, goalType = 0;
${extract('neededType')}
${extract('stackedActive')}
${extract('updateMeter')}
return { updateMeter, set: (s) => {
  if ('mode' in s) mode = s.mode;
  if ('movesLeft' in s) movesLeft = s.movesLeft;
  if ('collected' in s) collected = s.collected;
} };
`;
    const UM = new Function('$', meterCode)((id) => meterEls[id]);
    const note = () => meterEls.meterNote.textContent;
    UM.set({ mode: 'stacked', movesLeft: 5, collected: 22 });
    UM.updateMeter();
    check('stacked win late does not claim the squeeze never started',
      note().includes('goal reached') && !note().includes("hasn't started"), note());
    UM.set({ mode: 'stacked', movesLeft: 5, collected: 19 });
    UM.updateMeter();
    check('stacked squeeze-on note unchanged before the goal',
      note().includes('squeeze is ON'), note());
    UM.set({ mode: 'stacked', movesLeft: 20, collected: 3 });
    UM.updateMeter();
    check('stacked early note still says the squeeze has not started',
      note().includes("hasn't started"), note());
    UM.set({ mode: 'stacked', movesLeft: 20, collected: 22 });
    UM.updateMeter();
    check('stacked early win also reads as goal reached, not squeeze pending',
      note().includes('goal reached'), note());
  }
}

/* ---------------- fourth pass — performance + accessibility ---------------- */
{
  function makeEl4() {
    const el = { className: '', style: {}, textContent: '', focused: false, listeners: {}, _cls: new Set() };
    el.classList = {
      add: (s) => { el._cls.add(s); },
      remove: (s) => { el._cls.delete(s); },
      contains: (s) => el._cls.has(s),
    };
    el.focus = () => { el.focused = true; };
    el.addEventListener = (ev, fn) => { el.listeners[ev] = fn; };
    return el;
  }
  const liveBoard4 = [[0,1,1,3,0,1,1],[4,1,2,4,1,1,2],[1,0,2,2,1,3,3],[2,2,3,4,3,0,2],[3,4,0,2,1,2,4],[0,1,0,4,1,2,3],[4,3,3,2,2,1,0]];
  const deadBoard4 = Array.from({ length: 7 }, (_, r) => Array.from({ length: 7 }, (_, c) => (r + c) % 5));

  /* static checks */
  check('swap status region is a polite sr-only live region',
    html.includes('id="swapNote" aria-live="polite"') && html.includes('.sr-only {') && html.includes('clip: rect(0 0 0 0)'));
  check('trySwap announces both outcomes to the status region',
    fnRegion('trySwap').includes('$("swapNote").textContent = "No match') &&
    fnRegion('trySwap').includes('$("swapNote").textContent = "Match made. "'));
  check('all three overlay shows inert the board', (script.match(/boardEl\.inert = true/g) || []).length === 3);
  check('deal clears board inert before rendering',
    fnRegion('deal').includes('boardEl.inert = false') &&
    fnRegion('deal').indexOf('boardEl.inert = false') < fnRegion('deal').indexOf('render(null)'));
  {
    const obStart = script.indexOf('$("offerBuy").addEventListener');
    const obRegion = script.slice(obStart, script.indexOf('$("offerQuit").addEventListener', obStart));
    check('taking the deal clears board inert before focusing the board',
      obRegion.includes('boardEl.inert = false') && obRegion.indexOf('boardEl.inert = false') < obRegion.indexOf('.focus()'));
  }
  check('anyMoveExists uses the early-exit hasRun scan', fnRegion('anyMoveExists').includes('var ok = hasRun(b);'));
  check('greedy search gates scoring on hasRun', script.includes('var s = hasRun(b) ? matchScore(b, gType) : 0;'));
  {
    const gRegion = script.slice(script.indexOf('function greedyPlay('), script.indexOf('function collapseCount('));
    check('greedy hoists the direction table out of the cell loop', (gRegion.match(/var dirs/g) || []).length === 1);
  }

  /* functional: hasRun / matchScore equivalence with the original findRuns-based logic */
  {
    let mismatches = 0, boards = 0;
    const eq = (b) => { boards++; if (L.hasRun(b) !== (Object.keys(L.findRuns(b)).length > 0)) mismatches++; };
    for (let i = 0; i < 100; i++) eq(L.newBoardArray(false));
    for (let i = 0; i < 100; i++) eq(Array.from({ length: 7 }, () => Array.from({ length: 7 }, () => Math.floor(Math.random() * 5))));
    for (let i = 0; i < 50; i++) eq(Array.from({ length: 7 }, () => Array.from({ length: 7 }, () => (Math.random() < 0.2 ? -1 : Math.floor(Math.random() * 5)))));
    eq(deadBoard4);
    eq(liveBoard4);
    const planted = deadBoard4.map((row) => row.slice()); planted[6][0] = planted[6][1] = planted[6][2] = 1; eq(planted);
    const holes = deadBoard4.map((row) => row.slice()); holes[0][0] = holes[0][1] = holes[0][2] = -1; eq(holes);
    check('hasRun matches findRuns emptiness on fresh/random/holed boards', mismatches === 0, `boards=${boards} mismatches=${mismatches}`);
  }
  {
    let checkedSwaps = 0, mismatches = 0;
    const oracle = (b, gType) => {
      const keys = Object.keys(L.findRuns(b));
      let s = 0;
      if (keys.length) { s = keys.length; keys.forEach((k) => { const p = k.split(','); if (b[+p[0]][+p[1]] === gType) s += 2; }); }
      return s;
    };
    const boards = [];
    for (let i = 0; i < 40; i++) boards.push(L.newBoardArray(false));
    for (let i = 0; i < 40; i++) boards.push(Array.from({ length: 7 }, () => Array.from({ length: 7 }, () => Math.floor(Math.random() * 5))));
    for (const b of boards) {
      const gType = Math.floor(Math.random() * 5);
      for (let r = 0; r < 7; r++) for (let c = 0; c < 7; c++) for (const [dr, dc] of [[0, 1], [1, 0]]) {
        const r2 = r + dr, c2 = c + dc;
        if (r2 >= 7 || c2 >= 7) continue;
        const t = b[r][c]; b[r][c] = b[r2][c2]; b[r2][c2] = t;
        if (L.matchScore(b, gType) !== oracle(b, gType)) mismatches++;
        checkedSwaps++;
        b[r2][c2] = b[r][c]; b[r][c] = t;
      }
    }
    check('matchScore reproduces the original greedy score on every swap', mismatches === 0 && checkedSwaps > 4000, `swaps=${checkedSwaps} mismatches=${mismatches}`);
  }
  check('anyMoveExists still finds no move on the dead fixture and one on the live fixture',
    L.anyMoveExists(deadBoard4) === false && L.anyMoveExists(liveBoard4) === true);

  /* functional: overlays inert the board behind them */
  {
    const els4 = {};
    for (const id of ['resultTitle', 'resultText', 'result', 'offerText', 'offer', 'reshuffle', 'resultAgain', 'offerBuy']) els4[id] = makeEl4();
    const boardStub4 = { inert: false };
    const endCode4 = `
let N = 7, GOAL_COUNT = 22, mode = 'fair', movesLeft = 10, collected = 0, goalType = 1, score = 0;
let board = ${JSON.stringify(deadBoard4)};
let session = { near: 0 };
function updateTally() {}
function log() {}
${extract('findRuns')}
${extract('hasRun')}
${extract('anyMoveExists')}
${extract('endCheck')}
return { endCheck, set: (s) => {
  if ('mode' in s) mode = s.mode;
  if ('movesLeft' in s) movesLeft = s.movesLeft;
  if ('collected' in s) collected = s.collected;
} };
`;
    const E4 = new Function('$', 'boardEl', endCode4)((id) => els4[id], boardStub4);
    const reset4 = () => { for (const el of Object.values(els4)) { el.focused = false; el._cls.clear(); el.style = {}; } boardStub4.inert = false; };
    E4.set({ mode: 'fair', movesLeft: 3, collected: 22 });
    check('win overlay inerts the board behind it', E4.endCheck() === true && boardStub4.inert === true);
    reset4();
    E4.set({ mode: 'stacked', movesLeft: 0, collected: 19 });
    check('offer overlay inerts the board behind it', E4.endCheck() === true && boardStub4.inert === true);
    reset4();
    E4.set({ mode: 'fair', movesLeft: 0, collected: 20 });
    check('loss overlay inerts the board behind it', E4.endCheck() === true && boardStub4.inert === true);
    reset4();
    E4.set({ mode: 'fair', movesLeft: 5, collected: 0 });
    check('dead board without overlay leaves the board interactive', E4.endCheck() === false && boardStub4.inert === false);
  }

  /* functional: taking the deal un-inerts the board */
  {
    const els5 = { offerBuy: makeEl4(), offer: makeEl4(), reshuffle: makeEl4() };
    els5.reshuffle.style.display = 'none';
    const board5 = { children: [makeEl4()], inert: true };
    const obStart = script.indexOf('$("offerBuy").addEventListener');
    const obRegion4 = script.slice(obStart, script.indexOf('$("offerQuit").addEventListener', obStart));
    const obCode = `
let N = 7, movesLeft = 0;
let session = { spend: 0 };
let board = ${JSON.stringify(liveBoard4)};
function updateTally() {}
function render() {}
function log() {}
${extract('findRuns')}
${extract('hasRun')}
${extract('anyMoveExists')}
${obRegion4}
return { get: () => ({ movesLeft }) };
`;
    const OB = new Function('$', 'boardEl', obCode)((id) => els5[id] || makeEl4(), board5);
    els5.offer.classList.add('show');
    els5.offerBuy.listeners.click();
    check('taking the deal un-inerts the board and resumes play',
      board5.inert === false && OB.get().movesLeft === 5 && !els5.offer.classList.contains('show'));
  }

  /* functional: swap outcomes go to the status region */
  {
    const timers4 = [];
    const note4 = { textContent: '' };
    const swapCode4 = `
let N = 7, movesLeft = 20, busy = false, dealGen = 0;
let board = ${JSON.stringify(liveBoard4)};
function render() {}
function settle(after) { after && after(); }
function endCheck() {}
function updateMeter() {}
${extract('findRuns')}
${extract('trySwap')}
return { trySwap, setGen: (g) => { dealGen = g; }, setBusy: (v) => { busy = v; }, setBoard: (b) => { board = b; } };
`;
    const T4 = new Function('setTimeout', '$', swapCode4)((fn) => timers4.push(fn), () => note4);
    T4.trySwap(0, 0, 0, 1);
    timers4.shift()();
    check('failed swap announces "No match" to the status region', note4.textContent === 'No match — swap undone.', note4.textContent);
    note4.textContent = '';
    T4.setBoard(JSON.parse(JSON.stringify(liveBoard4))); T4.setBusy(false);
    T4.trySwap(0, 4, 0, 5);
    timers4.shift()();
    check('matched swap announces the match and moves left', note4.textContent === 'Match made. 19 moves left.', note4.textContent);
    note4.textContent = 'unchanged';
    T4.setBoard(JSON.parse(JSON.stringify(liveBoard4))); T4.setBusy(false);
    T4.trySwap(0, 0, 0, 1);
    T4.setGen(1);
    timers4.shift()();
    check('stale swap timer writes no status announcement', note4.textContent === 'unchanged');
  }
}

console.log(`ember-checks: ${total - failures.length}/${total} passed`);
if (failures.length) {
  for (const f of failures) console.log('FAIL: ' + f);
  process.exit(1);
}
