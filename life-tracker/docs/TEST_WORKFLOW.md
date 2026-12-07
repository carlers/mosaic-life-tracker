# Test workflow

Mosaic keeps full verification as the completion gate while providing smaller commands
for the edit/fix loop. Run commands from `life-tracker/`.

The suite protects durable product, data-safety, accessibility, and browser-behavior
contracts. It must not freeze incidental JSX, Tailwind, DOM nesting, or today's visual
composition. A test that makes harmless UI customization expensive is a defect in the test
unless the exact visual/layout property is itself an explicit product contract.

## Test architecture

Use the cheapest layer that can decisively prove the requirement:

| Layer | Owns | Does not own |
|---|---|---|
| unit | pure logic, mappings, IDs, validation, queues, sync algorithms, formatting | rendered JSX/layout |
| handlers | authz/authn, validation, cross-user server writes, pagination, destructive server behavior | client presentation |
| DOM | user actions, state transitions, accessible semantics, integration between real React boundaries | Tailwind/class structure or browser geometry |
| browser | browser history/focus, gesture arbitration, scrolling/overflow, real layout/geometry, accessibility scans, browser-network privacy contracts | behavior already decisively proven below |
| performance | diagnostic timing/frame/long-task measurements | release correctness unless a reviewed numeric budget is explicitly adopted |
| manual/device | OS Back, installed-PWA lifecycle, real touch/device behavior, hosted-service evidence | automated claims |

Prefer one decisive acceptance layer plus narrow lower-level tests for algorithms. Duplicate
coverage at several layers is justified only when each layer protects a different failure
mode.

### UI assertion admission rule

For UI tests, assert what a user or assistive technology can observe:

- roles, names, labels, values, checked/selected/disabled/current state
- content appearing/disappearing after an action
- focus and keyboard behavior
- callbacks or domain state produced by an interaction
- navigation/history outcomes
- browser-measured containment, overflow, or gesture ownership when those are the bug

Do **not** add or preserve assertions solely for:

- Tailwind or CSS class names
- exact DOM parent/child/sibling structure
- which wrapper owns typography, padding, flex, width, or overflow classes
- exact RGB values, spacing, border treatment, font size, or decorative transforms
- element ordering that has no behavioral/accessibility consequence
- `data-testid` existence when a semantic query can prove the requirement
- snapshots of broad component markup

A visual or parity description in the product reference does not by itself require an
automated styling assertion. Treat it as design/manual-acceptance guidance unless the
observable geometry affects interaction, accessibility, clipping, overflow, or control
usability. In those cases assert the outcome, not the implementation. Examples: a switch
thumb remains inside its track; a page has no horizontal overflow at a supported viewport;
a six-week calendar does not clip its last row. Do not assert the specific utility classes
used to achieve those outcomes.

`data-testid` is acceptable for otherwise non-semantic gesture/scroll/measurement surfaces
and test harness outputs. It is a locator, not a reason to test implementation structure.

### Browser-contract admission rule

Playwright is deliberately scarce because it dominates canonical wall time. A browser test
belongs in `test:browser-contract` only when the decisive failure depends on a real browser
engine: layout/geometry, focus, scrolling, pointer/touch arbitration, browser history,
accessibility scanning, service-worker/browser APIs, or intercepted browser-network
contracts.

Before adding a browser case, ask whether an existing browser contract can absorb the new
assertion without another full setup, and whether a DOM/unit test can prove it instead.
Do not mirror every DOM regression in Playwright.

Performance probes are diagnostic and run via `npm run test:performance`; they are not
part of canonical acceptance unless the repository explicitly adopts a reviewed performance
budget.

### Firefox compatibility (issue #1009)

The separate `Firefox Compatibility (informational)` GitHub Actions workflow runs
a **small, explicitly tagged** cross-engine subset on an Ubuntu 24.04 runner
(pinned because Playwright 1.58.2 Firefox does not support Ubuntu 26.04),
concurrently with (and independent from) canonical Chromium Quality Gate jobs.
It does not enter `canonical-acceptance` or claim to be a required release check.
Its failing job is visible and must not be relabeled as a green compatibility result.

Run the same selection locally with `tests/e2e/node_modules/.bin/playwright test tests/e2e --config=playwright.firefox.config.mjs --project=firefox --reporter=line --grep-invert @performance` after
`npm run test:browser:prepare` and
`tests/e2e/node_modules/.bin/playwright install --with-deps firefox`.
`playwright.firefox.config.mjs` runs only `@firefox`-tagged test titles using
Firefox's desktop browser context. The CI workflow verifies that test discovery
returns a nonzero count before executing and uploads failure artifacts/traces.
The canonical `test:browser-contract` command is unchanged: selected cases run
under Chromium there as before. Performance probes stay excluded.

The expanded sample also checks desktop Diary caret/width behavior, category
mouse editing and hit areas, compact Calendar period navigation, fixed-nav
scroll reachability, desktop Todo panel swipes, Widgets edit drag/resize,
and wallpaper shell ownership. Firefox CI uses two parallel workers **only in
its independent informational job**; required Chromium admission, job shards,
and canonical dependencies remain unchanged. Report actual Firefox runner and
critical-path durations from exact-SHA Actions; never infer them from test count.
The subsequent #1009 cross-engine wave extends the *same* independent Firefox
selection with Chat edge ownership, native full-month Calendar scrolling,
compact period navigation, floating dock behavior, widgets viewport
containment, and desktop category pointer lock; it does **not** add Chromium
browser tests, required CI dependencies, or real mobile Firefox support.
Do not claim a steady-state wall-time budget without repeated exact-SHA runs.
The separate nested Top Categories scroll-chaining Firefox discrepancy is tracked
in [#2691](https://github.com/carlers/mosaic-life-tracker/issues/2691), and is
**not** claimed as passing Firefox coverage. The initial Firefox suite instead
reuses the existing Widgets outer-viewport scrolling contracts.

Do not tag Chromium-CDP touch injection, Android user-agent, `isMobile: true`
or visual-keyboard simulation tests without a separate Firefox-compatible fixture.
Playwright Firefox on Linux is not installed Android Firefox, a real mobile
keyboard, installed PWA, or a signed-in device acceptance test. Tests use local
fixtures / intercepted requests, never Production accounts. Reconcile the
historical WebKit Preview work under issue #1008 independently; current `dev`
CI installs only Chromium. A required Firefox gate is a **separate reviewed
decision** after repeatable pass evidence, runner cost and critical-path
measurement; do not silently add it to trusted release acceptance.

### Firefox Phase 2 expansion (issue #1009)

The selected sample is **60 cases**, up from 48, while the canonical Chromium test count remains unchanged. Twelve existing browser contracts are selected for the independent Firefox lane: one cached-owner/offline-first startup contract using synthetic local data and intercepted Appwrite/PostHog requests (45-second test ceiling); five bottom-sheet browser-history, modal focus restoration, locked Back, inert underlay and exit-animation contracts moved into an explicit desktop browser-context fixture; and six keyboard, composer focus, nested route-history, 320 CSS-pixel overflow and non-visual WCAG A/AA contracts moved out of the interaction harness's Android-emulated fixture into an explicit desktop context. The remaining CDP touch-header drag, nested-sheet paint-depth and second data-backed exit-animation contracts stay in the original mobile-emulated fixture and continue running in Chromium. The **11 moved assertions are re-homed, not duplicated**, preserving the Chromium test count.

The first 66-case Firefox trial discovered all 66 tests; **65 passed**, and the offline-first test's 1-second initial-UI assertion selected hidden duplicate calendar/status locators even though the failure screenshot showed the cached Home calendar and Checking connection controls visibly rendered. The test now filters for visible semantic matches. A subsequent 60-case run showed the 1-second initial-UI deadline was still flaky in Firefox: held-Appwrite startup marks measured Home mount at 1,329ms and owner-data-ready at 1,488ms. Firefox therefore gets a bounded 2.5-second initial-UI ceiling; Chromium retains the original 1-second assertion. The first trimmed 60-case run then exposed a test-file extraction omission: the memo exit test's shared `armExitTiming` helper remained in the mobile fixture. The helper is now included in the desktop Firefox fixture; this was test-harness wiring, not an application/browser regression. All four split-panel live-resize combinations passed that exploratory run, but added about 30 seconds of wall time; they remain Chromium-only rather than being retained in the budgeted Firefox sample. Existing split-panel Firefox coverage is unchanged. Firefox remains informational, separate from canonical acceptance, with two workers, zero-test guard, failure traces and the existing 10-minute cap. This does not claim real Android/iOS, installed-PWA, or physical trackpad coverage.

### Firefox Phase 3 task candidate (issue #1009)

The next **unaccepted** sample selects 64 cases (four more than the accepted 60):
existing desktop category mouse-hold and drop-persistence behavior, and the
left/grid plus right/screen split-panel live-resize combinations. The category
mouse tests now use an explicit desktop browser context, while CDP-touch tests
retain their mobile Chromium fixture. The other two split-panel combinations
stay in Chromium. Canonical Chromium discovery remains 179 tests; browser
assertions, runtime, required CI and Firefox worker count do not change.

This candidate must pass focused verification and repeated exact-source Firefox
runs on Ubuntu 24.04; record measured runtime before accepting extra Firefox
coverage. If the runner exceeds the 2–3 minute informational wall-time target,
trim or rebalance only the measured costly selection. Keep #2691 and #2700
excluded until separately diagnosed. Task acceptance does not authorize stable
Preview promotion to dev/main.

### Firefox Phase 4 investigation candidate (#2691, #2700)

The diagnostic branch deliberately selects **66 Firefox cases** while preserving
the 179-case Chromium selection: the dense prewarmed year-grid swipe now moves
farther than the pager's 16% displacement threshold, and the existing nested
Top Categories scroll test covers fresh wheel transactions while preserving the
original strict stationary-pointer Chromium handoff assertion. In task trial
`4227a650`, Gecko's immediate and pointer-moved synthetic wheels left the
outer scrollTop at 126; after a fresh transaction, it moved to 252. This
supports a transaction-affinity diagnosis but **does not prove** uninterrupted
Firefox scroll chaining or a product fix. Issue #2691 remains open.

The same trial passed both #2691/#2700 browser cases but failed an unrelated
Chat Search → Send check (65/66 overall): the 80ms search autofocus intercepted
the composer fill, visible in the failure screenshot and DOM snapshot. The
fixture now waits for search autofocus before sending, without relaxing the
send-from-search assertion. Re-run before accepting this branch.

The informational workflow tests whether Ubuntu 24.04's preinstalled libraries
can launch pinned Firefox without rerunning apt on every CI job. Browser launch
or library failures remain fatal; neither mandatory CI jobs nor the pinned
Playwright/Firefox version changes. Retain this optimization only after
repeated exact-source runs demonstrate support and lower wall time.

### Firefox Phase 5 candidate (issue #1009)

From the Phase 4 **66-case** accepted task sample, select four more existing
Chromium browser contracts in the independent Firefox lane only: all four
left/right × grid/screen Todo live-resize combinations (two additional cases),
task/category row alignment during a divider drag, and compact Calendar
wallpaper/glass/forced-colors fallback. Chromium selection remains 179; avoid
duplicating cases, changing any app runtime or affecting mandatory CI edges.

Gate admission on repeated exact-source Firefox 70/70, measured independent
runner time below the required Chromium critical path, focused verification,
and fresh stable Preview canonical acceptance. Do not infer physical desktop
Firefox, installed PWA, trackpad or mobile keyboard compatibility from fixtures.
#2691 continuous nested scrolling remains unresolved.

### Firefox Phase 6 native desktop pointer expansion (#1009)

Five existing desktop-only interaction contracts are moved (not copied) out of
the Android-emulated interaction harness into `desktop-native-pointer.spec.mjs`.
The new explicit desktop fixture uses each browser's own User-Agent, preserving
the original 1280×840 mouse/no-touch geometry. Chromium continues running all
five unchanged assertions in the new file (179 Chromium cases). The first
Firefox selection (75 cases) exposed three genuine, unverified cross-engine
differences: Day View's compositor trackpad-settle duration assertion failed,
and two ordinary mouse-swipes failed to advance to the next day. Both were
recorded in the exact task run #46695370485 (72 passed, 3 failed).
Rather than weaken the contracts or claim a Gecko product bug, those three
remain Chromium-only pending separate compatibility investigation (#2715).
The subsequent 72-case Firefox run #46696482723 had 71 passes but exposed an
intermittent repeat-Calendar-trackpad failure at the immediate second month
wheel; that test passed in the prior 75-case run. Track the discrepancy in
#2716 and keep its original Chromium assertions intact. Only the held mouse
cross-day task drag passed both Firefox trials, so the independent selection
is now 71 cases pending final repeat verification. No CDP touch/mobile
assertions are moved, and no user-facing runtime changes are involved. Track
informational runner cost while preserving canonical gate parallelism.

### Firefox Phase 7 native desktop gesture fixture candidate (#2715, #2716)

The last accepted Preview remains 71 Firefox cases and 179 Chromium browser
cases. A new **test-only** candidate reselects four existing Chromium native
desktop contracts for Firefox: repeated Calendar trackpad wheel navigation,
Day View short compositor trackpad settles, ordinary mouse swipe release and
mouse release followed by keyboard navigation. Canonical Chromium still runs
the identical five original native desktop cases; no new Chromium tests or
required CI edges are added.

The diagnostic task #2719 on the same Ubuntu 24.04 runner established that
headless Firefox reported neither a fine nor coarse pointer and selected the
280ms fallback, whereas headless Chromium reported a fine pointer and used
the 140ms compositor path. A Firefox-only test initialization mimics a real
desktop fine-pointer capability *only when both pointer types are absent*;
the application and Chromium pointer detection remain unchanged. Its first
and repeated Day View wheel swipes passed in the diagnostic.

The same diagnostic measured a 1246px Day View swiper; a 240px test mouse
drag was shorter than its configured 45% long-swipe threshold (~561px).
Firefox correctly released to the current day on that slower synthetic
fling; Chromium crossed days through a faster short-swipe path. The fixture
now uses 50% of the measured Swiper width for both mouse contracts while
ensuring pointer travel remains inside the browser viewport. The old release
settle and keyboard assertions remain intact; no global timeout, product
runtime, or accessibility behavior changes.

This 75-case Firefox candidate is **not accepted** until the exact task
passes Firefox 75/75 and focused checks, and the squashed stable Preview
passes repeated Firefox 75/75, canonical Chromium 179/179, and Vercel
READY/alias exact-SHA checks. A separate physical Firefox trackpad and
pointer acceptance remains outside headless Playwright evidence. The
independent Firefox lane must not slow or gate canonical CI. Issue #2691
natural nested wheel chaining remains open as a separate engine discrepancy.

The merged Preview repeat exposed an intermittent held-task cross-day Firefox
test failure while the pointer remained beyond a sheet edge for several
seconds. Edge navigation **intentionally repeats** while holding a task, so
the fixture should not park its cursor at the edge while polling a transient
middle date. The native desktop test now watches for the target day before
entering either edge, moves the held pointer back inside as soon as that
date appears, and still checks forward/reverse navigation, the carried
overlay, clean mouse release and no autonomous movement afterward.

### Firefox Phase 8 nested modal history coverage (#1009)

Two existing browser contracts are rehomed rather than duplicated from the
Android-user-agent `bottom-sheet-history.spec.mjs` fixture into the existing
native-desktop `bottom-sheet-history-firefox.spec.mjs` fixture: stacked
Back/foreground paint order and a data-backed message sheet's animated exit.
These contracts use browser history, computed paint stacking, and exit
lifecycle only; neither requires Android CDP touch injection. The remaining
header touch-drag contract stays exclusively in the Android Chromium fixture.

This candidate raises the independent Firefox informational selection from
75 to **77**, with the canonical Chromium selection still **179**. The two
assertions remain unchanged apart from their Firefox selection tags. No app
runtime, Android gesture semantics, global timeout, required CI dependency,
backend or production release configuration changes. Native-browser suite
acceptance requires task Firefox 77/77 and focused CI before Preview squash,
then canonical Chromium 179/179, Firefox 77/77, exact Vercel READY/alias and
device follow-up; the separate #2691 Gecko wheel investigation remains open.

### Focused documentation-contract ownership (#592)

Markdown documentation read at runtime by the unit suite is not part of
Vitest's static dependency graph. Focused verification must explicitly run
`documentationContracts.test.ts` when `AGENTS.md`, project root Markdown or
`docs/*.md` changes, even if `--changed` selects no related tests. A full
focused run already includes the contract and does not repeat it. This avoids
repeating the #520 failure where a malformed session checkpoint passed focused
CI but failed canonical stable Preview acceptance.

## Fast loop

Start with the narrowest relevant command:

```bash
# One file (fastest feedback)
npm test -- tests/unit/sync.test.ts

# One behavior in a file
npm test -- tests/unit/sync.test.ts -t "pull pagination"

# One project
npm run test:unit
npm run test:handlers
npm run test:dom

# Browser-only correctness contracts
npm run test:browser-contract

# Diagnostic browser performance probe (not a correctness gate)
npm run test:performance
```

Use `test:unit` for pure helpers and local libraries, `test:handlers` for Appwrite
Function handlers, and `test:dom` for React hooks, providers, and components. Watch-mode
variants are `test:watch:unit`, `test:watch:handlers`, and `test:watch:dom`.

### GitHub-connected fast loop

AI-owned `chatgpt/**` and `codex/**` branches are deliberately quiet between verification
checkpoints. Ordinary pushes run classification only; agents should batch remote edits and
avoid turning every tiny repair into a GitHub Actions run. Local/IDE agents use the narrowest
relevant commands while editing. GitHub-only agents review/batch the intended tree, then push
one coherent verification commit.

The final task commit already contains its durable checkpoint and uses
`[verify:focused]`. That runs `scripts/verify-focused.mjs` against the push's real
before-SHA: contracts/discovery always run, ESLint receives changed code files, and Vitest
selects tests related to those changes. Use `[verify:browser]` instead when intermediate
real-browser feedback is decisive; it keeps focused checks and adds the browser contract
shards. `[verify:full]` remains an exceptional manual escape hatch.

After focused green, squash the task PR into its stable Preview branch. The stable Preview
push automatically runs the **single routine full canonical gate**: static/lint, unit,
handler, DOM, production build/PWA/size, and browser correctness contracts in parallel,
then emits `canonical-acceptance`. Vercel deploys that stable branch for manual/device
acceptance. Do not first run the same full gate on the task branch.

When an accepted stable Preview is later merged unchanged into `dev`, the promotion check
verifies merged-PR provenance, first-parent continuity, exact tree equality, and the source
SHA's successful `canonical-acceptance`. Matching evidence is reused; any mismatch or API
failure automatically runs the full gate on `dev` instead. `main` still always runs full.

Do not add a status-only documentation commit after a green run. GitHub Actions/Vercel retain
that evidence; a new committed source/doc change is new tree state and needs verification.

Use the stable Preview canonical gate for final acceptance when available; do not duplicate
the whole suite locally. See [delivery](DELIVERY.md).

## Spec-first TDD rule

For a new feature, changed product behavior, or bug regression, start from the governing
product/architecture requirement rather than the current implementation. When practical:

1. Write or strengthen the narrowest acceptance/regression test **before** the product
   implementation.
2. Run it against the incomplete/broken behavior and capture a `behavioral-red` failure
   that proves the assertion can detect the defect. A wholly new surface may begin with a
   `structural-red`.
3. Implement only enough product behavior to satisfy that requirement.
4. Run the focused test green, then run the broader repository gate as the regression
   check.

A test is not useful merely because it executes new code. Its decisive assertion must
describe an externally observable contract from `PROJECT_REFERENCE.md`, `AGENTS.md`,
another authoritative spec, or an explicit task-acceptance requirement. Assertions that
mirror private state, component structure, class lists, or helper implementation are not
acceptance evidence unless that exact structure is the documented contract.

### Traceability hygiene

Regression pointers should survive the task that created them. Once behavior has a canonical
repository requirement, point the test at that requirement rather than a temporary audit,
ticket, or task label. Prefer `// Regression: §<section> (<contract>)` for
`PROJECT_REFERENCE.md` and an explicit document name for other specs. Do not keep
`task acceptance`, `UIFIX-*`, `F*`, `A*`, `PH-*`, or similar historical IDs as the
sole requirement source after the behavior is formalized.

Do not add a citation comment to every test. Ordinary unit cases can stand on a descriptive
test name. Add a pointer where it explains *why the behavior must remain true* or connects a
non-obvious regression to a durable contract. Test titles themselves should remain readable
without knowing an old issue number.

For cross-component UI behavior, at least one acceptance layer must cross the boundary
being validated. A component test that mocks the child responsible for the behavior is
wiring coverage only; it cannot by itself prove that the integrated UI renders, scrolls,
or gestures correctly.

### Regression-test maintenance rule

When a harmless product refactor breaks a test, first ask whether the behavior changed.
If the user-visible/domain contract is still satisfied and only markup/classes/nesting
changed, fix or delete the brittle test rather than changing production code to satisfy it.

Do not add a regression test for every fixed line. Add one when it protects a meaningful
failure mode that could recur. Prefer table-driven coverage for families of equivalent
validation/mapping cases rather than many near-identical `it()` blocks.

Periodically remove tests whose only remaining purpose is enforcing historical design
choices. Git history is the archive for old implementation decisions.

## Data-safety coverage

Do not trade data safety for suite size. Strong direct coverage remains expected for:

- account isolation and authentication/offline identity
- sync pull/push boundaries, pagination, conflict/race behavior, tombstones, and mappings
- destructive deletion and retention behavior
- Appwrite Function authorization and cross-user writes
- message/social outboxes and retry/drop semantics
- stable row-ID rules and schema/remote parity
- privacy-minimal analytics/network contracts

These suites may be verbose when the state space is genuinely different. Refactor fixtures
or parameterize equivalent cases for readability, but do not remove distinct safety
conditions merely to reduce test counts.

## Optional test-evidence review

For an explicitly requested evidence audit, inventory the batch's externally observable
behavioral changes. Do not list files, functions, or refactor mechanics as behavior. Give
each behavior a stable task-local ID and requirement source, then record one current
evidence status:

| Status | Meaning | Required evidence |
|---|---|---|
| `existing-direct` | An existing assertion directly verifies the behavior | Test path and exact test name |
| `existing-indirect` | Existing execution reaches it without a decisive assertion | Test path and exact test name |
| `added-red-green` | A new/strengthened test demonstrated red then green | Test path/name, command, red class/signature, green result |
| `manual` | Credible verification requires a browser, device, deployment, or remote service | Reason and exact protocol |
| `skipped` | Verification was intentionally unavailable in this task | Reason |
| `not-applicable` | The change has no runtime behavioral contract | Reason |

The evidence check validates completeness, not adequacy. An automated row names the exact
behavior and decisive assertion. Merely executing code, belonging to a broad suite,
producing a snapshot without a relevant assertion, or increasing line coverage is not
`existing-direct` evidence.

### Red classifications

- `behavioral-red` — the relevant surface executes and fails the intended assertion.
- `structural-red` — a missing module/export/route or compilation failure prevents the
  behavior from executing.
- `unrelated-red` — environment, dependency, network, timeout, fixture, or pre-existing
  failure. It is never regression evidence.
- `unexpected-pass` — the candidate test passes against the base; it does not prove the
  test detects the change.

Prefer recording red when the test is authored. Do not recreate history merely to
manufacture red evidence.

When needed, the isolated fallback overlays only named test files onto a detached worktree
at the base commit:

```bash
npm run test:red -- --base <commit> --test tests/unit/example.test.ts --allow-dirty
npm run test:red -- --base <commit> --test tests/unit/example.test.ts --pattern "rejects invalid input" --allow-dirty
```

## Interaction regression coverage

Keep browser coverage focused on browser-only failure modes. Current durable examples are:

- Bottom-sheet Back consumes nested layers top-first and restores normal history afterward.
- A calendar swipe changes the calendar without advancing the friend/person carousel, while
  a swipe outside the calendar can advance the friend/person carousel.
- Nested Todo/Day View gestures do not leak to their parent carousel.
- Message sending preserves composer focus.
- Day View can close and reopen on another or the same day without stale browser state.
- Supported narrow viewports do not produce page-level horizontal overflow.
- Browser accessibility contracts have no detectable non-visual WCAG A/AA violations.

DOM tests may support these behaviors but do not replace real-browser evidence where
geometry/history/focus is the failure mode. Samsung/Android OS Back and real touch
recognizers remain manual hosted-Preview evidence when a task changes those surfaces.

## Discovery guard

`npm run verify` runs `npm run test:discovery` before lint/test/build, as do
focused and canonical CI. The guard inventories **all test-like filenames** under
`tests/` (`*.test.*` and `*.spec.*`), including unsupported extensions. It requires
exactly one configured runner owner: one of the Vitest projects for their documented
`*.test.ts[x]` patterns, or Playwright for `tests/e2e/**/*.spec.mjs`. Unmatched
and multiply matched candidates fail with their paths and reasons, instead of
silently passing because neither Vitest nor the earlier scanner found the file.
If adding a test intentionally changes the naming conventions, update the runner
and discovery policy together rather than renaming a test to make the guard green.

Playwright correctness contracts are filtered by `test:browser-contract`;
diagnostic performance cases carry the `@performance` tag and are selected by
`test:performance`. The guard checks their **discovery**, not which browser
tests run, and does not itself increase browser CI time.

The Vitest project patterns and Vitest configuration share
`scripts/lib/test-projects.mjs`; the discovery guard consumes those exact
patterns and independently checks documented Playwright filenames.

## Benchmark

`npm run test:benchmark` runs unit, handler, DOM, and full Vitest suites and reports
median wall time. Use at least three runs for timing decisions; one run is only a smoke
check. Canonical browser timing comes from Quality Gate job logs because browser contracts
run on the same CI runner shape used for acceptance.

When optimizing the suite, compare wall time and runner critical path rather than celebrating
a lower raw test count. Fewer tests are useful only when confidence is preserved or improved.

Historical timings and assertion maps remain available in Git history.

### Firefox Phase 9 native Memo row preservation and Diary portal candidate (#1009)

Rehome two **existing** Chromium browser assertions (without duplication) to a
412x915 native desktop Firefox context in `diary-sheet-exit-firefox.spec.mjs`:
Memo opens over Day View without remounting actual category/task rows, and Diary
preserves its portal through nested Reply/Escape and animated exit. The original
assertions are unchanged apart from Firefox selection tags.

The first task trial had 78/79 Firefox pass but exposed that the unrelated
mobile-specific dirty Diary Back confirmation requires mobile emulation:
Firefox's native **desktop** context did not show the Save changes prompt.
It remains unchanged in the mobile Chromium fixture; do not drop its
assertions or claim native desktop Firefox coverage for that mobile behavior.

This corrected candidate selects **79 Firefox** vs accepted 77 with **179
Chromium** unchanged. No product/runtime, mobile emulator, required CI or
backend changes. Require exact task focused and Firefox green, then canonical
Chromium and Firefox repeat on stable Preview with exact Vercel readiness.
Keep #2691 physical Gecko scroll-handoff verification open.

### Firefox Phase 10 native nested-sheet motion and inline overflow candidate (#1009)

Rehome four existing browser-geometry and wheel-scroll cases (without duplicate
Chromium tests) into the native desktop 412x915 Firefox fixture: nested action
exit restores parent geometry without late scale animation, opening a Memo
keeps Day View task/category row bounding boxes stationary across 36 frames,
and inline Todo and Diary scrolling still reaches the final task after a
substantial diary entry arrives after Swiper's first size measurement.
Assertions remain unchanged apart from Firefox tags. All tests depend on browser
rendering or scroll ownership; the separate mobile-keyboard viewport and dirty
Diary Back tests stay in their original Chromium mobile fixture.

Candidate target is **83 Firefox**, **179 Chromium**, with no production code,
backend, dependencies, required CI edges or release promotion. Require task
focused and Firefox gates, then complete stable Preview acceptance and exact
Vercel READY + alias verification. Keep #2691 physical Firefox wheel handoff open.

### Firefox Phase 11 native Calendar sticky/overflow and settings switch candidate (#1009)

Rehome five existing **browser-only** Chromium contracts, without duplicating
their assertions, to Firefox's native desktop context at 412x915:
three Calendar sticky-header geometry outcomes (pinned 3-day headings and
alignment across 4/7-day zoom) and both heavy-month final-task scroll
reachability cases (7-day and 3-day sticky), plus bounded Settings switch-thumb
geometry and off/on positioning. The original test code/assertions are moved
without weakening, adding only Firefox selection tags. Original CDP touch
gesture/Android-UA contracts remain in the mobile Chromium fixture.

The independent Firefox candidate increases from **83 to 88** cases; canonical
Chromium remains **179**, with no required runner dependency/workers change.
No application/runtime, Appwrite/backend, version, or Production behavior
changes. Accept only after exact focused + Firefox 88/88 task, then the stable
Preview canonical Chromium 179/179, Firefox 88/88 repeat and official exact-SHA
Vercel READY/alias evidence. Headless desktop does not replace physical Firefox
wheel/trackpad acceptance for #2691; leave that issue open pending observation.

### Firefox Phase 12 compact Todo/Diary paging and calendar overflow candidate (#1009)

Rehome four existing Chromium browser-only contracts to native desktop Firefox
at compact viewport 412x915: **two** compact Todo/Diary calendar distant Today
jump and 68 rapid month-arrow cases (real grid must never go blank), **one**
Todo selected-day content ownership case (no nested vertical scrollport), and
**one** six-week Todo calendar clipping/reachability case. Keep original
assertions, fixtures and rationale; only add Firefox selection tags. Existing
CDP touch swipe, Android Back and keyboard tests remain Chromium mobile.

Candidate informational Firefox selection is **92** (88+4), with Chromium
unchanged at **179**. No runtime/backend, version, required CI, Firefox
workers or browser preferences changed. Task focused and Firefox must pass
before squash into the already accepted stable Firefox Preview, followed by
full canonical/Firefox and exact Vercel READY/alias readback. Issue #2691
physical Firefox continuous nested-wheel confirmation is independent.

### Firefox Phase 13 native route-paint and legacy reorder readiness candidate (#1009)

Rehome four existing Chromium browser-only cases into Firefox's native
desktop context: chat entrance/exit must preserve outgoing route viewport
geometry (1); centered comfortable and wide routes must not paint into
side gutters while preserving the main vertical scroll owner and overlay
visibility (2); and untouched RxDocument-backed task rows remain visible,
readable and non-dragging before the first reorder gesture (1). Preserve all
original assertions, fixture roles, screenshot comparison and test comments.
Android CDP/touch interactions remain in the original Chromium fixture.

Candidate independent informational selection **96 Firefox** vs canonical
**179 Chromium** unchanged; no app/backend, CI dependencies, worker count or
browser preference changes. Full task focused and Firefox proof required before
stable Preview squash, followed by canonical Chromium/Firefox and Vercel
READY/alias exact-tree confirmation. Physical #2691 nested-wheel handoff is
not established by these desktop headless contracts.

### Firefox Phase 14 native sheet mount, category editor and responsive layout candidate (#1009)

Rehome four existing Chromium browser-only cases to native desktop Firefox
at a 412x915 viewport: Calendar first Day View open commits a visible shell
before slides load; Day View task rows remain interactive after a clean close
and reopen; responsive full sheet retains phone backdrop/close ownership and
fills the 1024px tablet viewport; and category edit menus expand/switch without
overlapping adjacent rows during 28 animation frames. The existing real
browser geometry, focus and scroll assertions and the original stability
helper are preserved; CDP/touch tests remain Chromium mobile.

Candidate informational Firefox increases **96→100**, while canonical Chromium
remains **179**. No application/backend, browser preferences, CI dependencies,
workers, version or release code changes. Require focused+Firefox100/100
task success, previously accepted stable Preview canonical/Firefox, then a
squashed stable Preview merge with full exact-tree canonical Chromium179/179,
Firefox100/100 and Vercel READY/alias evidence. Physical Firefox wheel
handoff #2691 remains a separate manual acceptance requirement.

### Firefox Phase 15 native trackpad/route ownership candidate (#1009)

Rehome four existing browser-only Chromium contracts, without duplicated
assertions, into a Firefox-native desktop Playwright fixture at 412x915:
Alerts' vertical activity scrollport must permit horizontal navigation,
the primary route compositor honors horizontal/vertical wheel and friend
detail edge rules, the Home friend carousel follows horizontal trackpad
movement while nested Calendar retains wheel ownership, and Calendar/Todo
horizontal wheel navigation does not advance the friend carousel. Original
assertions and momentum cooldown remain intact; add only Firefox selectors.
No global browser timeout, Firefox preferences, input-device simulation,
application/backend code, or mandatory CI dependency changes.

Candidate informational Firefox **104** (100+4), canonical Chromium **179**
unchanged. Require focused and independent exact-task Firefox104/104 pass,
then stable Preview canonical Chromium179/179 + Firefox104/104 repeat and
official READY/alias verification before acceptance. Synthetic wheel events
do **not** resolve #2691's physical Firefox Top Categories boundary handoff;
leave that separate issue open for explicit owner observations.

### Firefox Phase 16 native Calendar wheel accumulation and appearance contrast candidate (#1009)

Rehome three existing browser-only Chromium contracts into the same 412x915
native desktop Firefox fixture without duplicating assertions: partial
horizontal Calendar trackpad deltas accumulate before a single month snap,
incomplete Calendar task previews retain category hue across supported
themes, and Light appearance keeps task selection, selection toolbar and
Search readable at the existing rendered-CSS contrast threshold. Preserve
all original assertions, sample timing, and browser-rendered color checks;
Android touch/CDP contracts remain unchanged in Chromium.

Candidate Firefox informational **107** (104+3) and mandatory Chromium
**179** unchanged. No product/backend changes, browser preferences,
mandatory CI dependencies, screenshot thresholds, or global timeouts.
Require exact focused + Firefox task gates; accept only after predecessor
Preview is green, then new full canonical Chromium179/179 + independent
Firefox107/107 and official Vercel READY/alias on exact merge SHA.
Synthetic wheel tests cannot replace #2691's physical browser observation.

### Firefox Phase 17 native navigation pointer capture candidate (#1009)

Rehome one existing browser-only Chromium contract into a native desktop
Firefox fixture at 412x915: the small navigation trigger must retain
pointer capture during a drag that leaves its bounds. Reuse the original
Playwright mouse helper and assertion without changing timing or fallback.

The first 110-case task trial (#47720635983) passed **108/110** but identified
two native Firefox Day View mouse-swipe cases that did not advance to the next
day. They remain **fully asserted in the original Chromium fixture**; do not
silently weaken, skip, or count them as Firefox coverage. The passed nav
pointer-capture contract remains the only native mouse promotion. Preserve
the failure evidence and track the unresolved cross-engine difference
separately. This is not proof of a physical Firefox UX regression.

Candidate Firefox informational **108** (107+1) and canonical Chromium
**179** unchanged; no product/backend code, Firefox preferences, global
timeout, mandatory CI, or release changes. Require exact focused+Firefox
task acceptance, predecessor stable Preview acceptance, then squash into
stable Preview and repeat full canonical Chromium179/179, Firefox108/108,
and official Vercel READY/alias verification. #2691 physical wheel remains
a separate owner-dependent check.
