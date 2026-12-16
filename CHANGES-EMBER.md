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

---

## Second pass — fresh eyes (appended)

Scope: the same tree re-read in full (CSS, body copy, script, harness), without redoing F1–F13 above. The first-pass harness was run before any edit this pass (`45/45 passed`, exit 0) and only then were the fixes below applied. `README.md` is untouched this pass. No commit, push, remote, browser, or emulator was touched.

### Fixes applied (second pass)

- G1 Pending timers from the old board ran against the new board (supersedes N9). `trySwap()`'s 130 ms timer, if New board/mode was clicked inside the window, applied its swap-back to the freshly dealt board — a probe fixture shows one such swap (0,4)–(0,5) creating a vertical triple in column 4, leaving the new board starting with an unmatched run. `settle()`'s 300 ms timer likewise counted cascade goals against the new board's `goalType`, and its delayed `endCheck()` could fire on the new board. Fix: a `dealGen` counter (declared with the lab state) bumped in `deal()` and in the reshuffle handler; `trySwap()` and both `settle()` timers capture it and return early when it has moved, without touching `busy` (which then belongs to the new board). The reshuffle handler also clears `selected`, which previously survived onto the replacement board. The 30 ms simulation timer needs no guard: `greedyPlay()` saves state when it runs and restores it, and never touches the live `board` array.
- G2 Taking the deal could soft-lock a dead board. `endCheck()` returns at `movesLeft <= 0` before its dead-board check, and the offer's buy handler added 5 moves without re-checking: on a dead board the player had moves but no legal swap and no visible Shuffle button, so the only way on was New board, losing all progress. Probe: 0/8,000 raw boards and 0/8,000 collapse-settled boards were dead (rare), but dead run-free boards exist — the diagonal `(r+c)%5` pattern has no runs and no legal swap. Fix in the buy handler: if `anyMoveExists(board)` is false, reveal Shuffle and focus it (mirroring `endCheck()`); otherwise focus the board.
- G3 Overlay focus stranded on hidden buttons (supersedes N5). Four buttons hide themselves or their overlay when activated — Take the deal, Walk away, Deal a new board, Shuffle board — dumping keyboard focus to `<body>`; and when an overlay appeared, focus stayed on a board cell underneath it. Fix: `endCheck()` focuses the overlay's primary button (Take the deal for the offer, Deal a new board for win/lose, Shuffle board for a dead board); Walk away focuses Deal a new board in the result it shows; Take the deal focuses Shuffle or the first cell as in G2; Deal a new board and Shuffle focus the first cell after dealing (Shuffle hides itself).
- G4 Board cells stayed activatable under an overlay. The overlay blocks the mouse (it covers the panel) but cells remain tab stops, so keyboard activation could select/swap behind the result and offer and re-run `endCheck()`. Fix: the board click handler returns early while `#offer` or `#result` has class `show`. Cells can still be tabbed to behind the overlay (G3 starts focus inside the overlay); activation is now inert.
- G5 Fair meter fill failed graphical contrast. Every text pair passes AA in both modes (see Verified), but the fair fill `--k-green #35b558` on its `--panel-2 #efe6f2` track measured 2.19:1 in light mode (needs 3:1). Fix: `.meter.fair i` now uses `var(--green)` — 4.77:1 (light) and 8.76:1 (dark) against the track by the same formula; the stacked fill (`--accent` on track, 4.83:1 both modes) already passed and is unchanged. This is the one visible-style change this pass, alongside G6's JS-off-only note.
- G6 No-JS lab state was unexplained. With JavaScript off, the board panel rendered empty with dead buttons (F9 covered only the claim grid). A `<noscript>` note under the panel now says the lab needs JavaScript and points at the verdict table. Invisible with JavaScript on.
- G7 Simulation results were silent for screen readers. The outcome sentence in `#simNote` is now `aria-live="polite"`, so activating Run announces the wins/heartbreaks sentence instead of requiring navigation to the two number boxes.
- G8 Run button could be re-activated during the simulation. The click handler now sets `disabled` while the two synchronous 1,000-board runs execute (~1 s per mode in Node), so a click queued during the freeze cannot start a second run.

### Removals (disclosed, second pass)

None. No content, layout, or row-order changes beyond G5's meter colour and G6's JS-off-only note. No code was deleted; the reshuffle handler gained the generation bump and selection clear from G1 and the focus line from G3.

### Found, not fixed (second pass, mechanism stated)

- N1 unchanged: "8,599 thresholds" still appears three times, each paired with "(levels 201–8,800)" — an inclusive 8,600 levels. No APK or findings doc is in the tree to settle which number is wrong (see N10).
- Meter semantics: the bar has no `progressbar` role or `aria-valuenow`. The adjacent `#meterPct` text carries the same value in the accessibility tree, so the value is perceivable today; adding the role would require syncing `aria-valuenow` in both `updateMeter()` branches. The track-to-panel boundary is also low-contrast (~1.1:1); the track is identified by its label, fill, and percentage text. Left as is.
- N2 (inline base64 hero), N3 (Google Fonts), N4 (no meta description/social tags), N6 (49 tab stops; roving tabindex would be a new interaction), N7 (dead `.k5` candy CSS, `.badge-pending`/`STATUS_LABEL.pending`, write-only `runs[]` in `findRuns()` and `chain` in `collapse()` — all re-verified present and harmless), N8 (two heartbreak definitions, loose tally label), and N10 (investigation numbers unverifiable against the APK from this tree) are unchanged from the first pass. N5 is superseded by G3/G4 and N9 by G1.
- Cosmetic: `deal()` itself does not log; the New board and mode-switch handlers log after calling it, but the result overlay's Deal-a-new-board handler does not, so that path deals silently. Fixing it means moving log calls between handlers for no behavioural gain; left.
- Theoretical: `collapse()` loops `while (true)` with no cascade cap. Non-termination needs random refills to produce runs forever (~probability zero), and a cap would alter legitimate long cascades; left uncapped.
- At a 320 px viewport a board cell is ~39 px — above the WCAG 2.5.8 AA 24 px minimum, below the 44 px guideline. Enlarging means layout change, out of scope here.

### Verified sound (second pass)

- Contrast recomputed for every text pairing in both modes (WCAG relative luminance): all pass 4.5:1. Light minimums: accent on `--bg` 5.27:1, ink-soft on `--panel-2` 5.44:1; dark minimum: accent on `--panel` 5.32:1. Fixed-colour pairs also pass: HUD text on its composited stat background ≥7.23:1, offer text ≥11.83:1, gold button 8.05:1, white focus outline on cell backgrounds 14.13:1/15.89:1. The only sub-3:1 pair found anywhere was the G5 meter fill.
- Tag balance clean after edits (Python `html.parser`: no errors, nothing unclosed); still 39 ids, no duplicates. No `outline: none` anywhere; the only `:focus-visible` rule is the cell outline above.
- Injection sinks re-traced: `innerHTML` remains clear-only or static-template use; all dynamic text goes through `textContent`/text nodes. No user input exists on the page.
- Copy/structure counts still agree: six claims (2 board / 2 money / 2 tuning), nine verdict rows, four method steps, three hero facts, "+5 moves · 9 gold bars" matching the buy handler's `movesLeft += 5`.
- `greedyPlay()` restores mode, moves, collected, and goal type and never touches the live board/score/refill counters (code trace plus the first-pass state-restore check).

### Tests and checks — exact results (second pass)

`tests/ember-checks.mjs` gained 35 checks (14 static, 21 functional with fake timers, a fake DOM, and the real extracted `endCheck`/handlers/`trySwap`/`settle`): generation guard present in `deal`/reshuffle/`trySwap`/`settle`; a stale swap timer leaving a fresh board byte-identical while live swap/settle controls still count and settle; stale settle timer doing no collapse/render/finish; all four `endCheck()` outcomes showing the right overlay with focus on the right button (dead-board scenario uses the real `anyMoveExists` on the `(r+c)%5` fixture); buy-on-live vs buy-on-dead board behaviour; Walk away and Deal-a-new-board focus; board clicks inert under each overlay yet selecting/swapping normally without one; reshuffle bumping the generation, clearing selection, hiding itself, and focusing the board; meter-fill contrast ≥3:1 in both modes; noscript lab note; live-region note; run-button disable. One harness-only bug was found and fixed while writing these (the fake handler scope initially lacked `N`); shipped code was unaffected.

- `node candy-crush-rea/tests/ember-checks.mjs` → `ember-checks: 80/80 passed`, exit 0 (45 first-pass + 35 second-pass checks). This run's greedy fair simulation: wins=963, heartbreaks=26 per 1,000 in 890 ms (Node; counts vary by run, the ≥800-wins assertion is the pin).
- `node --check` on the script extracted from `index.html` → syntax OK. Harness syntax check → OK.
- Python `html.parser` tag-balance check after edits → errors: none; unclosed at EOF: none.
- Pre-fix probes (Node, scratch scripts kept outside the repo): all-pairs contrast table above; dead boards 0/8,000 raw and 0/8,000 settled, with five `(ar+bc)%5` formula boards all run-free and dead; adjacent-swap-creates-run found on probe boards (fixture reused in the harness); baseline first-pass harness 45/45 before edits.

No build exists to run (static single-file page). Feasible checks above were run on this machine; nothing was faked.

### Unverified, plainly (second pass)

- Real-browser behaviour of the new focus moves (`focus()` and `:focus-visible` presentation differ per browser/input modality), tab traversal around overlays with a real keyboard or screen reader, lab animation timing, and the simulation's wall-clock time in a browser. All focus/timer behaviour is pinned only against fake DOM/timers in Node. No browser or emulator was started.
- GitHub Pages serving and the live Google Fonts fetch.
- Every REA investigation claim against the actual APK (see N1, N10).

### Files changed (second pass)

- `index.html` — G1–G8 (now 1,060 lines, 322,553 bytes).
- `tests/ember-checks.mjs` — second-pass section added (now 475 lines, 80 checks total).
- `CHANGES-EMBER.md` — this section appended; the first-pass section above is unchanged.

Nothing was committed, pushed, or re-pointed at a remote.

---

## Third pass — targeted (appended)

Scope: same tree, themes only — clean-checkout buildability, README accuracy, and game-logic correctness a player could hit. Passes 1–2 (F1–F13, G1–G8) were read and not redone; every item below was probed on the pre-fix code before any edit. Baseline before edits: `ember-checks: 80/80 passed`, exit 0. `README.md` is untouched this pass: every claim in it was checked against the page and none was wrong (see Verified sound). No commit, push, remote, browser, or emulator was touched. No `.git` directory exists in this workspace copy, so no history or remote state was available to inspect.

### Fixes applied (third pass)

- H1 Clicking the already-active mode toggle silently wiped the board in play. `setMode()` (`index.html` L929) unconditionally called `deal()`, so pressing Fair while already in Fair (or Stacked while in Stacked) replaced the board, reset moves/collected/score, and incremented the session "played" tally — a misclick or a click to confirm the current mode lost all progress. Probe on the original code (extracted `setMode` + real button handlers, stubbed `deal`): clicking Fair with `mode === "fair"` dealt once (`dealCalls=1`). Fix: `if (m === mode) return;` at the top of `setMode()`; the aria-pressed state and blurb are already correct for the active mode, and the New board button still redeals on purpose. Switching modes still deals exactly once.
- H2 The near-miss meter claimed the squeeze "hasn't started" after the player had just won a late stacked board. `updateMeter()` chose its note with `stackedActive()`, which is false once `collected >= GOAL_COUNT` — so on a stacked win with ≤10 moves left (the squeeze window), the note read "Stacked deck — but the squeeze hasn't started. It waits until the last 40% of your moves," the opposite of what just happened. Reachability probe (greedy stacked simulation, 1,000 boards, instrumented for moves left at the win): 745 wins, 330 of them (44%) ending with `movesLeft <= 10`; in manual play the same state is reached through `settle()` → `endCheck()` (win overlay) → `updateMeter()`, and already during the winning cascade's first wave. Fix at `index.html` L759–761: a goal-reached branch ("Stacked deck: goal reached. The meter above keeps this board's full refill record.") that is neutral about whether the squeeze ran, so early wins don't falsely claim it ran either. The squeeze-on and not-started branches are byte-identical to before.

This pass's only visible change is H2's corrected status sentence in states that previously showed a false one. No layout, content-order, or other copy changes.

### Removals (disclosed, third pass)

None. No code or content was deleted; H1 adds a one-line guard and H2 adds one ternary branch.

### Found, not fixed (third pass, mechanism stated)

- Session tally counts deals, including the load-time deal and boards abandoned untouched: `deal()` increments `session[mode]` on every deal, so the page opens showing "1 played" and repeated New board clicks inflate the count. The label ("boards played") vs. the counter (boards dealt) is a copy/semantics decision for the owner; the H1 fix removes the one path that inflated it without any board changing hands. Left as is.
- N1 unchanged ("8,599 thresholds (levels 201–8,800)" inclusive is 8,600): still no APK or findings doc in the tree to settle which number is wrong (see N10). README repeats no threshold count, so no README change arises from it.
- N2–N4, N6–N8, N10 unchanged (inline base64 hero, Google Fonts dependency, no meta description, 49 tab stops, dead vocabulary, two heartbreak definitions, unverifiable investigation numbers). Pass 2's cosmetic note (result-overlay deal path does not log) and uncapped `collapse()` loop also stand as recorded there.
- Theoretical paths probed and left below the bar: `deal()` gives up after 60 run-free-but-dead board tries and `newBoardArray()` accepts a run-forming candy after 500 per-cell retries — both need astronomically unlikely random sequences to matter (0/8,000 dead boards measured in pass 2), and the player retains the New board button. Cascade waves after the first are counted but not animated wave-by-wave (`collapse()` settles all waves inside one timer); totals are correct since F1, so this is presentation, not wrong behaviour.

### Verified sound (third pass)

- Clean checkout: the tree is `index.html` + `README.md` + `tests/ember-checks.mjs` + this file. No build exists or is needed; the only references in `index.html` besides inline data are the Google Fonts preconnect/stylesheet URLs, with `system-ui` fallbacks and `display=swap`, so `file://` open works offline. All 39 ids defined in the markup; every `$("…")` reference in the script resolves (checked programmatically, none missing).
- Harness is cwd-independent (resolves `index.html` from its own path via `import.meta.url`): run from the workspace root and from the repo root, both `88/88 passed`, exit 0; also passed from `/tmp` in a pre-fix baseline run (80/80). Only prerequisite is Node (v24.21.0 here); no `package.json`, install step, or network is needed.
- README accuracy, line by line: version `v1.339.0.2` matches the page; "six claims" matches the six `CLAIMS` entries and filters (2 board / 2 money / 2 tuning); the four grade names match the page's status labels; "1,000-board test" matches the simulation (1,000 per mode, as the page copy states); "no King assets" was checked by decoding and viewing the inline hero WebP (197,048 bytes): it is an original illustration of glossy candies with a purple candy cut open to reveal gears — the same scene its `alt` text describes — not a King screenshot or asset. "GitHub Pages serves it at the repo URL" cannot be confirmed from this tree (no remote or Pages config in the copy); recorded under Unverified.
- Script extracted from the edited `index.html` passes `node --check`; Python `html.parser` tag balance after edits: errors none, unclosed at EOF none.

### Tests and checks — exact results (third pass)

`tests/ember-checks.mjs` gained 8 checks (80 → 88): `setMode` guard present; clicking the active mode deals nothing; switching mode still deals once with correct `aria-pressed` and blurb; re-clicking the now-active mode deals nothing and logs nothing; `updateMeter` notes for stacked late-win (goal reached, no "hasn't started"), stacked squeeze-on pre-goal (unchanged), stacked early (unchanged), and stacked early win (goal reached). Pre-fix probes (Node, scratch script kept outside the repo at `/tmp/probe-pass3.mjs`): active-mode click dealt a board (`dealCalls=1`); stacked greedy 745 wins/1,000 with 330 late wins; 39 ids defined, 0 referenced-but-missing; only external references are the three Google Fonts URLs.

- `node candy-crush-rea/tests/ember-checks.mjs` → `ember-checks: 88/88 passed`, exit 0 (this run's greedy fair simulation: wins=955, heartbreaks=31 per 1,000 in 910 ms; counts vary by run).
- Repo-root invocation `node tests/ember-checks.mjs` → `88/88 passed`, exit 0 (wins=947, heartbreaks=31, 918 ms).
- `node --check` on the script extracted from `index.html` → syntax OK; harness syntax check → OK.
- HTML tag balance after edits → errors: none; unclosed at EOF: none.

No build exists to run (static single-file page). Feasible checks above were run on this machine; nothing was faked.

### Unverified, plainly (third pass)

- Real-browser behaviour of H1/H2 (toggle clicks, meter note rendering, overlay timing) — pinned only against the Node fake DOM. No browser or emulator was started, per instructions.
- GitHub Pages serving at the repo URL and the live Google Fonts fetch.
- Every REA investigation claim against the actual APK (see N1, N10).

### Files changed (third pass)

- `index.html` — H1, H2 (now 1,062 lines, 322,779 bytes).
- `tests/ember-checks.mjs` — third-pass section added (now 541 lines, 88 checks total).
- `CHANGES-EMBER.md` — this section appended; passes 1–2 above unchanged.
- `README.md` — unchanged (verified accurate).

Nothing was committed, pushed, or re-pointed at a remote.

---

## Fourth pass — performance + accessibility, evidence first (appended)

Scope: same tree, themes only — measurable waste and unreachable/inert controls. Passes 1–3 (F1–F13, G1–G8, H1–H2) were read and not redone; every item below was probed on the pre-fix code before any edit, and three probed candidates were rejected on their own numbers (see Found, not fixed). Baseline before edits: `ember-checks: 88/88 passed`, exit 0. `README.md` is untouched this pass. No commit, push, remote, browser, or emulator was touched. No `.git` directory exists in this workspace copy.

### Fixes applied (fourth pass)

- I1 The 1,000-board simulation froze the page on a full `findRuns()` build per candidate swap. `greedyPlay()` scored all 84 adjacent swaps per move by building `findRuns()`' string-keyed object (`"r,c"` keys, `split(",")` parsing) and allocated a fresh `dirs` table per cell; `anyMoveExists()` likewise built the full object to test non-emptiness. Measured on Node (best of 3, extracted pure functions): fair 871 ms, stacked 940 ms for 1,000 boards each — a ~1.8 s main-thread freeze behind the disabled Run button (G8), worse on slower hardware. Fix: `hasRun(b)` (L701), an early-exit boolean twin of `findRuns()` that allocates nothing and respects the same `>= 0` guard, now backs `anyMoveExists()` (L750); `matchScore(b, gType)` (L718) reproduces the greedy score (matched cells + 2 per goal cell) over a `Uint8Array` mark set; the greedy search gates on it — `var s = hasRun(b) ? matchScore(b, gType) : 0;` (L1048) — and hoists `dirs` out of the loops (L1033). Equivalence before the edit: 33,600 prototype swap checks and 400 boards, 0 mismatches; pinned in the harness on 6,720 swaps. Post-fix shipped timing (best of 3, Node): fair 529 ms, stacked 588 ms (~38% less freeze; harness single runs: 883 ms baseline → 549–592 ms). Simulation semantics are unchanged: same iteration order, same strict-`>` tie-breaking, same `collapseCount()` settles; win counts stay in the established range (952–967 fair per 1,000 across this pass's runs).
- I2 The 49 board cells stayed in the tab order behind the result/offer overlays. G4 made clicks inert under an overlay, but nothing removed the cells from keyboard reach: a `grep` confirmed no `inert` anywhere and the only `disabled` toggles in the script are the Run button's. Fix: `boardEl.inert = true` at all three overlay shows in `endCheck()` (L892 win, L906 offer, L916 loss) and `boardEl.inert = false` where play resumes — in `deal()` before rendering (L971, which also covers New board / mode-switch / Deal-a-new-board recovery) and in the Take-the-deal handler before it re-renders and focuses the board (L1005). Inert sits on `#board` only, so the overlay buttons (siblings inside the panel) stay reachable, and G3's focus moves are unaffected. Browsers without `inert` support degrade to the pre-fix behaviour with G4's click guard still in force. The dead-board path shows no overlay and leaves the board interactive (pinned).
- I3 A swap's outcome was announced nowhere. Probe on the extracted `trySwap()` (fake timers/DOM): a failed swap and a matched swap each produced 0 writes to any `aria-live` region and 0 `log()` calls — the only feedback was the focused cell's restored label and non-live HUD text a screen-reader user must navigate away to read (WCAG 4.1.3 status messages). Fix: a visually-hidden polite status region `#swapNote` (markup L440, `.sr-only` pattern L265) written by `trySwap()` — `"No match — swap undone."` (L941) on swap-back, `"Match made. N moves left."` (L945) on a counting swap. Terminal states still announce through `#labLog` as before; no visible change. Known limit: two identical consecutive failures replace the text with itself, which some screen readers may not re-announce.

This pass's only visible change is none: the sim runs faster, tab order behind overlays closes, and swap status reaches assistive tech invisibly.

### Removals (disclosed, fourth pass)

None. No content, layout, or row-order changes; the only markup addition is the sr-only status paragraph, and the only deleted code is the greedy search's inline `findRuns()` scoring (replaced by the gated `matchScore()` call).

### Found, not fixed (fourth pass, mechanism stated)

- Font-weight trim probed and rejected on measurement: a selector audit showed Nunito 600 is declared by no rule (all explicit 600s are Fredoka), suggesting an unused download. Fetching the live Google Fonts CSS disproved the saving: every Nunito normal weight (400/600/700/800) and every Fredoka weight (500/600/700) resolves to one shared variable `.woff2` per subset (identical latin URL for all four Nunito weights), and browsers only download faces matching rendered text — so trimming the URL saves 0 requests and 0 bytes, and Fredoka 500 is in fact used (`.offer .price` sets Fredoka with inherited weight 400, which matches the 500 face). URL left byte-identical.
- `render()` rebuild measured and left: one render creates 103 elements, 98 appends, 147 attribute writes (49 buttons + 49 spans), and a matched swap renders ≥3 times (~300+ nodes). At human tap/click rates that is well under a millisecond of DOM work per interaction in any browser; an in-place update rewrite would put F2's focus-restoration behaviour at risk for no measurable user gain.
- `drawCandy()` fast path probed and rejected: 200,000 draws took 7 ms (Node) — the per-call weight array is not measurable waste.
- Hero image is 2,240 px wide against a ≤1,020 px display (2.2×, appropriate for retina); N2's single-file trade-off stands. `fetchpriority`/`decoding` hints were not added: their benefit cannot be measured without a browser, and this pass adds nothing unmeasured.
- Meter `progressbar` semantics (pass 2 note) stand: the value is carried by the adjacent `#meterPct` text and swap outcomes are announced as of I3; a role would need dual `aria-valuenow` sync for no new information.
- Forced-colors mode: candies are identified by background colour plus inset shadow only (`.k0`–`.k5`, no border or text), so under Windows forced-colors the backgrounds are stripped and the board becomes indistinguishable for sighted users (cell `aria-label`s still verbalize colours). Unverifiable in this environment (no browser/device), and the remedy is new forced-colors styling — recorded here for a browser pass rather than guessed.
- N6 (49 tab stops in normal play; I2 closes them only while an overlay is open — roving tabindex remains a new interaction), the 320 px cell-size note, N1–N4, N7–N8, and N10 are unchanged from passes 1–3.

### Verified sound (fourth pass)

- Tag balance clean after edits (Python `html.parser`: no errors, nothing unclosed); 40 ids (39 + `#swapNote`), no duplicates. Extracted script and harness both pass `node --check`.
- Harness remains cwd-independent: `107/107 passed` from the workspace root and from the repo root, exit 0 both.
- `greedyPlay()` still restores page state and never touches the live board (pass-1 pin, green); dealing-rate and cascade pins from passes 1–3 all green unchanged.

### Tests and checks — exact results (fourth pass)

`tests/ember-checks.mjs` gained 19 checks (88 → 107) and three extraction-scope updates for the new helpers: static pins (sr-only live region + clip CSS, both `swapNote` writes, exactly three `inert = true` sites, `inert = false` ordering in `deal()` and Take-the-deal, `hasRun` in `anyMoveExists`, gated greedy line, single hoisted `dirs`); `hasRun` ≡ `findRuns` non-emptiness on 254 boards (fresh, random fills, −1-holed boards, planted run, three −1s in a row); `matchScore` ≡ original score on 6,720 swaps; dead/live `anyMoveExists` fixtures; win/offer/loss overlays inerting and the dead board not; Take-the-deal un-inerting; failed/matched/stale-timer `swapNote` writes via extracted `trySwap()`. Pre-fix probes (Node, scratch scripts kept outside the repo at `/tmp/probe-pass4.mjs`, `/tmp/probe-pass4b.mjs`, `/tmp/probe-pass4c.mjs`, `/tmp/probe-pass4-final.mjs`): equivalence 33,600 swaps / 400 boards, 0 mismatches; greedy best-of-3 fair 871→529 ms, stacked 940→588 ms; `anyMoveExists` ×2,000 boards 10→5 ms; `drawCandy` ×200,000 = 7 ms; one `render()` = 103 creates/98 appends/147 attribute writes; failed and matched swaps = 0 live-region writes pre-fix; live Google Fonts CSS showing shared variable files per subset.

- `node candy-crush-rea/tests/ember-checks.mjs` → `ember-checks: 107/107 passed`, exit 0 (greedy fair: wins=967, heartbreaks=23 in 592 ms this run; counts vary, the ≥800-wins assertion is the pin).
- `node tests/ember-checks.mjs` (repo root) → `ember-checks: 107/107 passed`, exit 0 (wins=952, heartbreaks=30, 558 ms).
- `node --check` on the script extracted from `index.html` → syntax OK; harness syntax check → OK.
- HTML tag balance after edits → errors: none; unclosed at EOF: none.

No build exists to run (static single-file page). Feasible checks above were run on this machine; nothing was faked.

### Unverified, plainly (fourth pass)

- Real-browser behaviour of `inert` tab exclusion and focus landing, screen-reader announcement of `#swapNote` (including the identical-text repeat limit), and the simulation's wall-clock time in a browser — pinned only against fake DOM/timers in Node. No browser or emulator was started.
- Forced-colors rendering of the candy shapes (see above) — mechanism traced from CSS, not observed.
- GitHub Pages serving and the live Google Fonts fetch (the CSS was fetched once to measure font files; page serving was not).
- Every REA investigation claim against the actual APK (see N1, N10).

### Files changed (fourth pass)

- `index.html` — I1–I3 (now 1,109 lines, 324,651 bytes).
- `tests/ember-checks.mjs` — fourth-pass section added, three extraction scopes extended (now 718 lines, 107 checks total).
- `CHANGES-EMBER.md` — this section appended; passes 1–3 above unchanged.
- `README.md` — unchanged.

Nothing was committed, pushed, or re-pointed at a remote.
