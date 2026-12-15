# CHANGES-EMBER — perfecting pass, fresh eyes

Scope: the `candy-crush-rea` repo tree (`README.md` + `index.html`, read in
full: CSS, body copy, and script). Fixes were applied in the tree. No commit,
push, or remote was touched. No emulator or browser was started. The tree
holds no credentials or keystores. Files at the workspace root (`BRIEF.md`,
`PROMPT.md`, `ember.log`) are task scaffolding outside the repo and were not
modified; this file sits at the repo root next to `README.md`/`index.html`.

## Fixes applied

- F1 Cascade matches were silently dropped in manual play (gameplay bug).
  `settle()` counted only the first matched wave, then called
  `collapse(board, refillFn, null)`, which clears every cascade wave without
  counting it; the recursive `settle()` then found nothing left to count.
  Probe on the original code: 74 of 300 random boards produced matches beyond
  wave 1. Fix in `settle()` (`index.html` L804): capture `firstMatched` /
  `firstGoal`, pass the real `stats` object to `collapse()`, and add only the
  cascade remainder (`Math.max(0, stats.goalMatched - firstGoal)` and the
  score equivalent, L826–827). The `Math.max` guard keeps a mid-animation
  "New board" click (which deals a fresh run-free board) from subtracting
  stale tallies. The 1,000-board simulation already counted cascades via
  `collapseCount()`, so manual play and the simulation now agree.
- F2 Board cells were unusable with a screen reader, carried invalid ARIA,
  and dropped keyboard focus on every repaint. Cells are now labelled with
  position, candy colour, and selection (`Row 2 column 3, green, selected`);
  the invalid `role="grid"` / `role="gridcell"` pair was removed (container
  is now `role="group"`, cells are plain buttons); `render()` (L711) captures
  the focused cell's coordinates before rebuilding the DOM and restores focus
  to the same coordinates afterwards.
- F3 Near-miss meter kept stale values on a fresh board. `updateMeter()`
  (L740) returned early when `refillTotal === 0`, leaving the previous board's
  bar width, percentage class, and note on screen. The zero-state now resets
  fill to `0%`, clears the mode class, and restores the wake-up note. The CSS
  pre-JS placeholder width (`.meter i`, L249) changed from `20%` to `0%` to
  match.
- F4 Light-mode badge text failed WCAG AA contrast. Computed ratios:
  `--amber #b96a00` on `--amber-bg #fdf0da` = 3.64:1 and `--green #1e7d46` on
  `--green-bg #e2f4e8` = 4.498:1 (both need 4.5:1 at badge size). Light values
  darkened in place (L25, L27): amber `#9a5a00` (4.86:1), green `#1b7441`
  (5.06:1). Dark-mode values already pass (7.21:1 / 7.35:1) and are untouched.
- F5 Smooth scrolling ignored reduced-motion users. `scroll-behavior: smooth`
  is now gated behind `@media (prefers-reduced-motion: no-preference)` (L62),
  matching the pattern already used for the pulse/pop/drop animations.
- F6 Rotated candies un-rotated while dropping. The `drop` keyframes animate
  `transform: translateY(...)` only, which overrides the `rotate()` of the
  yellow diamond (`.k2`) and purple (`.k5`) during the fall (the `pop`
  animations already handled this). Added `dropr` / `dropr5` keyframes that
  keep the rotation (L211–214).
- F7 Hero image caused layout shift: the `<img>` had no dimensions. Added
  `width="2240" height="1120"` (L317), decoded from the WebP VP8X header
  (file is 197,048 bytes decoded; payload in the HTML is 262,732 base64
  characters).
- F8 Missing `main` landmark: sections now sit inside `<main>` (L325) with
  `</main>` before the footer (L518). No visual change.
- F9 Claim cards exist only via JavaScript: with JS off, the six verdicts
  vanished behind dead filter buttons. Added a `<noscript>` note inside
  `#claimGrid` (L343) pointing to the static verdict table below.
- F10 Latent "undefined" text in `renderClaims()`: `c.found || c.hunt` and
  `STATUS_LABEL[c.status]` render the string `undefined` if a future claim
  lacks both fields or carries an unknown status. Both now fall back to `""`
  (L606). No current claim triggers this; all six carry `found` + a known
  status.
- F11 Simulation heartbreaks could count dead-board stops. `greedyPlay()`
  counted a heartbreak whenever the greedy player stopped 1–3 candies short,
  including stops with moves remaining (dead board). The count now also
  requires `movesLeft <= 0` (L987), matching the page copy ("out of moves with
  three or fewer candies still needed").
- F12 Initial-board retry budget was shared across all 49 cells.
  `newBoardArray()` (L658) incremented one `guard` for the whole board and
  accepted the candy even if it created a run once the total hit 500. The
  guard now resets per cell (L662). Probe: 200/200 original boards were
  already run-free with a legal move, so this path was theoretical.
- F13 README pointed at `Candy-Crush-REA-Findings.md`, which is not in this
  tree (see Removals).

## Removals (disclosed)

- `README.md`: removed the bullet "Full findings: see
  Candy-Crush-REA-Findings.md in the project files" — that file does not exist
  in this tree, so the reference was a dead end for readers.
- `role="grid"` on `#board` and `role="gridcell"` on cells: removed as invalid
  ARIA (gridcells without rows, grid keyboard pattern absent). Replaced with
  `role="group"` + per-cell labels (F2).
- Dead assignments in `greedyPlay()`: the double-assigned `localGoal` and the
  unused `before2` / `void before2` lines. No behaviour change.
- Meter CSS placeholder width `20%` → `0%` (F3). No other content, layout, or
  row-order changes. The only visible-style changes are the two AA colour
  darkenings (F4) and the pre-JS meter bar (F3).

## Found, not fixed (mechanism stated)

- N1 Threshold count vs range is off by one. The page repeats "8,599
  thresholds (levels 201–8,800)" in the hero fact, one claim card, and one
  verdict row. Inclusive, 201–8,800 is 8,600 levels. Which number is wrong
  cannot be settled here: neither the APK nor the findings document is in
  this tree, and guessing would falsify investigation copy. Owner should
  reconcile against the source data.
- N2 Hero image is inline base64 (262,732 chars; 197,048 bytes decoded inside
  a 321,352-byte `index.html`). Extracting it to a separate cacheable `.webp`
  asset would shrink the HTML but restructures the single-file delivery this
  repo ships; F7 fixes the layout-shift harm without that churn.
- N3 Google Fonts stylesheet is an external, render-blocking dependency
  (privacy/offline cost) on an otherwise single-file page. Fallbacks are
  already sound (`system-ui` stack, `display=swap`). Self-hosting fonts means
  adding binary assets — beyond a smallest-fix pass.
- N4 No meta description or social-card tags. Title, `lang`, charset,
  viewport, and `color-scheme` are present and sound. Adding description copy
  is a content decision for the owner.
- N5 Overlay focus is unmanaged: the deal/result overlays do not move focus in
  or restore it on hide, so focus can strand on a hidden button. A correct
  fix needs focus handling around the timed settle/offer flows; board-cell
  focus loss (F2) was the contained part and is fixed.
- N6 The board is 49 tab stops. A roving-tabindex grid with arrow keys would
  be a new interaction feature; F2 removes the invalid roles and keeps
  Tab/Enter/Space play working with focus preserved.
- N7 Harmless dead vocabulary left in place: `.k5` purple candy CSS (the lab
  deals 5 types; hero art shows purple), `.badge-pending` /
  `STATUS_LABEL.pending` (schema for future pending claims; none are pending),
  and write-only locals (`runs[]` in `findRuns()`, `chain` in `collapse()`).
- N8 Two "heartbreak" definitions coexist, both described correctly in copy:
  the manual offer appears in stacked mode at ≤5 candies short (tally counts
  it), while the simulation counts ≤3 short with no moves left (F11). The
  session tally label "One-move-short heartbreaks" is loose for both; left as
  copy.
- N9 Clicking New board / mode mid-settle races the pending timers. Traced
  benign and left unlocked: swap-back is synchronous, `collapse()` on a fresh
  run-free board no-ops, and F1's remainders are `Math.max(0, …)`-guarded.
- N10 Investigation numbers could not be re-verified in this pass (23,765
  levels; 8,599 thresholds; 866 config files; 27,648 classes; 83.6 MB native
  library; SHA-256 prefix). No APK or findings doc exists in the tree. Page
  internal consistency was checked instead (see Verified sound), apart from N1.

## Verified sound (restated)

- Tag balance clean before and after fixes (Python `html.parser`: no errors,
  nothing unclosed). 39 ids, no duplicates. No `outline: none` anywhere.
- No user-data HTML injection sinks: claim cards and the lab log use
  `textContent` / text nodes; `innerHTML` is used only to clear containers
  and with static template strings.
- Dealing rates measured by extraction: fair ≈20% per colour; stacked needed
  colour ≈5.1% (≈4× rarer), matching the page copy. Fresh boards run-free
  with a legal move in 200/200 samples.
- `greedyPlay()` restores page state (mode, moves, collected, goal colour) —
  pinned by test.
- Structure counts agree with copy: six claims (filters 2 board / 2 money /
  2 tuning), nine verdict rows, four method steps. Heading order h1 → h2 →
  h3 has no skips; filter chips correctly toggle `aria-pressed`; the viewport
  allows zoom.

## Tests and checks — exact results

No test harness or build config existed in the tree (no `package.json`,
Makefile, CI config, or test directory). Added `tests/ember-checks.mjs`, a
dependency-free Node harness (25 static checks pinning F2–F13 markup/CSS, 11
pure-logic checks including a deterministic cascade fixture for F1, 9 fake-DOM
checks for `render()`/`updateMeter()`). Run from the workspace root:

- `node candy-crush-rea/tests/ember-checks.mjs` →
  `ember-checks: 45/45 passed`, exit 0 (Node v24.21.0). This run's greedy fair
  simulation: wins=958, heartbreaks=23 per 1,000 in 1249 ms (Node; the count
  varies by run, the ≥800-wins assertion is the pin).
- `node --check` on the script extracted from `index.html` → syntax OK.
- Python `html.parser` tag-balance check, before and after fixes → errors:
  none; unclosed at EOF: none.
- Pre-fix probe (Node, pure functions extracted from the original file;
  scratch script kept outside the repo): cascades beyond wave 1 in 74/300
  boards; stacked needed-colour share 5.1% vs fair 20.3% (20,000 draws);
  greedy per 1,000 — fair wins 967 / heartbreaks 19 (1378 ms), stacked wins
  736 / heartbreaks 121 (1102 ms), page state restored.
- Contrast ratios computed with WCAG relative luminance: before — amber
  3.64:1 (fail), green 4.498:1 (fail); the assigned file values now pass the
  harness's ≥4.5:1 assertions (amber 4.86:1, green 5.06:1 by the same formula).

No build exists to run (static single-file page, served as-is). Feasible
checks above were run on this machine; nothing was faked.

## Unverified, plainly

- Real-browser behaviour: rendering, lab play, overlay timing, the
  1,000-board simulation's wall-clock time in a browser (Node measured
  ≈1.1–1.4 s per mode), and focus restoration with a real keyboard/screen
  reader (pinned only against a fake DOM). No browser or emulator was started.
- GitHub Pages serving and the live Google Fonts fetch.
- Every REA investigation claim against the actual APK (see N1, N10). This
  pass verified the page's internal consistency, not King's binary.

## Files changed

- `index.html` — F1–F12 (now 1,032 lines, 321,352 bytes).
- `README.md` — F13 (one bullet removed).
- `tests/ember-checks.mjs` — new, 210 lines.
- `CHANGES-EMBER.md` — this file, new.

Nothing was committed, pushed, or re-pointed at a remote.
