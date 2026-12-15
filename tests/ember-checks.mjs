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
const pureNames = ['neededType', 'stackedActive', 'drawCandy', 'createsRun', 'newBoardArray', 'findRuns', 'anyMoveExists', 'collapse', 'collapseCount', 'greedyPlay'];
const pureCode = `
let N = 7, TYPES = 5, START_MOVES = 25, GOAL_COUNT = 22;
let movesLeft = 25, collected = 0, goalType = 0, mode = 'fair';
function randType() { return Math.floor(Math.random() * TYPES); }
${pureNames.map(extract).join('\n')}
return { newBoardArray, findRuns, anyMoveExists, collapse, drawCandy, greedyPlay,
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

console.log(`ember-checks: ${total - failures.length}/${total} passed`);
if (failures.length) {
  for (const f of failures) console.log('FAIL: ' + f);
  process.exit(1);
}
