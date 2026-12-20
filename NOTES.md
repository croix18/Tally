# Tally — working notes

Read this first in a new session. It holds everything that isn't obvious from the code: Croix's setup, the
decisions behind the design (including the ones we reversed), the weekly routine, what's open, and how a
Claude session pushes to this repo. `README.md` says what Tally does; `GRADES_SPEC.md` is the Grades design;
`REVIEW_CONTEXT.md` and `ROUND2_FINDINGS.md` are the two earlier review rounds (historical — they describe the
per-section-file era and many items in them are now done).

## Croix's setup (as of 27 Sep 2026)

- Windy Hill Middle School (Lake County, FL). Five periods: **1st and 3rd accelerated** (MA.7 + MA.8),
  **2nd, 4th, 5th on-level** (MA.7). About 91 students in all (23 / 20 accelerated, 13 / 16 / 19 on-level).
- IXL is exported **course-wide**: one Score Grid per course (accelerated plan, on-level plan) with every
  student in it and no section code in the file name. Both files list all 91 students. Tally keeps each as a
  *pool* and carves classes out of it (see Decisions).
- Focus gradebook exports are one CSV per period, columns as multi-line headers ("Unit 1 IXL / 17 Points /
  Assigned 09/04 / Due 09/22"), cells like `16.5 - 79 % - C`, `NHI Not Handed In`, `NG`, a `Grade` column
  (`79% C`) and an `Average` row. Student names are `LAST, FIRST MIDDLE`; IXL names are `FIRST LAST`.
- Focus categories and weights: **Assessments 70 · Classwork 25 · Participation 5**. Quizzes, unit
  assessments, vocabulary quizzes, notebook checks and the IXL unit columns are Assessments; worksheets are
  Classwork; whiteboard practice is Participation. Proved exactly against the Grade column.
- Goals: SmartScore 67 accelerated, 60 on-level. One point per skill at goal, one Focus column per unit.
- Units: accelerated assigns Unit 1 but only **15 of its 23 skills**; on-level's **Unit 1 is a review unit
  and never counts**, Unit 2 is assigned with a subset of skills. Which skills are skipped is chosen in the
  Focus check's tick-list (course-wide).
- Devices: laptop, a Samsung tablet, and the classroom Promethean panel (Chromebox, touch, projected).
  The tablet opens the file from the Files app (`content://` address), which breaks storage and the
  clipboard API — Tally works around the clipboard; storage needs GitHub Pages (below).
- Full saves go in his school Google Drive. The laptop and tablet are separate Tallys; the Full save is the bridge.

## Decisions (and reversals)

- **Classes come from Focus gradebooks, periods from a picker.** With course-wide IXL exports the period
  can't come from IXL. A gradebook that matches no class offers "+ New class"; Croix picks period 1–7 and
  course once; the class (`sec.pool = true`, key `period-N`) is carved from `state.pools[prep]` by matching
  the gradebook's names. Re-importing a pool refreshes its classes; a class made before its pool waits.
  Per-section IXL files (`1205050-7T1A-…`) still work and label by period ("1st Period · Accelerated").
- **Gradebooks place themselves** (4 Oct, Croix's ask — it reverses round 6's "the confirming tap stays", which was
  kept because the old suggestion called a half-match a match). `matchSection(gb, taken)` in `app.js` compares the
  file's students with each class's own Focus list (its last gradebook, else its roster) by student ID and by name;
  a class with neither is compared through the IXL name matcher. It places the file without asking only when at
  least 80 % of its students are in the class, at least 60 % of the class is in the file and no other class holds
  more than 40 % of them (60 % / 20 % through the IXL matcher, which leaves double surnames for the fixer). Otherwise
  "Which class is this gradebook?" opens and says why ("split between…", "only 14 of its 23…", "only 5 of the 23
  students in…", "another file in this drop already went to…"). A file whose students are in no class (fewer than 3
  or under 15 %) goes straight to "New class" — period and course can't be read from a Focus file, and both course
  exports list every student, so the course can't be read from IXL either — with "It belongs to a class I already
  have" as the way back. The import card says "placed by its students (23 of 23)". There is no override when a file is
  plainly one class; if that is ever wrong, the fix is to make the dialog reachable from the import card.
  `tests/auto-place.js`.
- **The header is three places and one action** (4 Oct, Croix chose it from a mockup — `review/mockups/`). `#nav` holds
  **Classes** (`#btnHome`: the Overview, and "on" for everything inside a class), **Students** (`#btnStudents`) and
  **Board** (`#btnLb`: Race + Data Lab). Then search, the names switch (`#btnHide`, an eye; filled = names showing,
  crossed out = initials — kept one tap away because the grid gets projected), a ⋯ menu (`#btnMore` / `#topMenu`:
  Details view as a switch, Settings, Guide, Save backup with "3 days ago") and Import, the only filled button. The
  ids are the old ones, so handlers and tests kept working; tests reach the menu items through `more(p, sel)` in
  `tests/lib.js`. `wireMenu(button, menu)` is the one menu behaviour (overlay, Escape, arrows, focus back to the
  button) for this menu and the class bar's. Before the first import the header is just Guide (`#btnGuide0`) and
  Import. One row from 700 px up (the search field gives way first); below that it wraps. `tests/header.js`.
- **Roster = the gradebook's student column** (Focus order, with IDs). Filled in automatically when a class
  has no roster and at least half the names match its IXL students; offered when a pasted roster differs.
- **"Working in" unit per course** (`settings.currentUnit[prep]`): everything up to it is assigned and is a column
  on the class grid; review units (`settings.skipFirst[prep]`, default acc 0 / on-level 1) leave the grid.
- **One "Ahead" column instead of the upcoming units** (4 Oct, Croix chose it from a mockup — `review/mockups/`).
  Later units are no longer columns: the last column, **Ahead**, shows a student's skills at goal past the current
  unit ("5 skills · Unit 8"), only for students who have some; its header opens a floating list of the later units
  (`#aheadMenu`, appended to `body` because the sticky table header is its own stacking layer), and a cell opens the
  first later unit that student has work in. Opening a later unit and tapping **Not assigned → Assigned** makes it a
  column early. `renderGrid` only — `unitsOf` still returns every unit with `upcoming: true` for the later ones, so
  points, copying, the Race and the Focus check are untouched. **"Just Unit N" is gone**; instead the grid lands
  scrolled to the current unit and Ahead (`landOnCurrent`). **The 25 % rule is gone for numbered units**: it used to
  assign whatever a quarter of the class had started when no unit was picked, which gave scattered units (2, 3, 8
  and 10). Now a course always has a "Working in". `defaultWorkingIn()` runs at import, at start-up (older saves),
  after a backup is loaded and when Settings is saved, and:
  - with no unit yet, takes the **later** of the latest unit Focus has an IXL column for and the last unit of the
    unbroken run a quarter of the course has started (Focus lags: its column appears when the unit is graded), else
    the first counted unit;
  - moves a unit **it** set forward when Focus gets an IXL column for a later unit; never moves a unit Croix picked
    (`settings.curUnitTouched`); re-seats one that Settings' review-unit count has swallowed;
  - marks a unit that was already **copied to Focus** but lies past the result as Assigned, so an older save never
    silently drops a copied unit (the verifier's P0 — `review/verify-4oct.md`);
  - is reported by `noteWorkingIn()` as a line on the Overview's import card ("Working in set to / moved from … —
    why"), because a toast is gone in seconds and never shows when Tally reopens on the Board.
  The selector has no "— pick —" once set. The unit toggle (Assigned / Not assigned) deletes its mark when it returns
  to what the course would do anyway, so a later unit toggled twice goes back under Ahead. Only a skill plan whose
  sections aren't "Unit N" keeps the old rule (`startedShare`), because it can't be put in order.
  `settings.onlyCurrent` is still read by `migrate()` but no longer used. `tests/ahead.js`, `tests/working-in.js`.
- **The Focus check is two dialogs in one function** (4 Oct, `openFocusCheck`). *Setup* — when Focus's column and Tally
  disagree on what the unit is out of, the dialog is titled "Set up Unit N for Focus" and is only the question "which
  N don't count?" (the tick-list, one filled button); the student rows, which all differ until the points agree, are
  folded under "Student by student". *Check* — once the points agree: the count is the headline, then only the
  students who differ, one filled button "Copy N corrections". "Which Focus column is this" is behind "Wrong column?"
  in both. A fold the teacher opened stays open when a row action redraws the dialog (`m.dataset.fc`). `details.fold`
  is the one fold style for dialogs.
- **Settings is three scopes** (4 Oct, `openSettings`): *This class* (with a class picker `#setClass` — it used to be
  whichever tab was last open), *This course* (review units, course settings file), *All of Tally* (best score,
  reminder, copy format, backup, own data, share, storage, clear). Same ids, same Save. `tests/settings.js`.
- **The Guide is two printed pages** (4 Oct): the routine, then "Words on the screen" in two balanced columns. It was
  three because a two-column grid does not balance. `tests/reminders-lab-guide.js` counts the pages.
- **One scale for corners, control heights and weights** (4 Oct). `<style id="tallyTokens">` in `app.html` is the only
  place a radius (`--r-xs` 4 · `--r-s` 8 · `--r-m` 12 · `--r` 16 cards · `--r-l` 20 dialogs · `--r-pill`), a control
  height (`--h-s` 32 · `--h-m` 38 · `--h-touch` 44 · `--h-l` 48) or a weight (`--w-reg` 500 … `--w-black` 900) is a
  number. The app's CSS — every other `<style>` in `app.html` plus `LB_CSS`, `LAB_ONLY_CSS`, `CHART_CSS`, `STU_CSS` —
  uses the tokens (17 radii became 6, 8 heights became 4); `tests/style-contract.js` fails on a bare number. A page
  saved out of Tally (Race, Data Lab) embeds the same block through `tokensCss()`, so it no longer keeps a second
  copy of the theme. Printed pages (reports, still-owed, guide, seating) are plain black-and-white documents and keep
  literal styles. Not done, on purpose: weights were named, not reduced (900 is still used 82 times — that is a
  design decision for Croix, now a one-line change), and the button / card / table families were not merged into
  single components. 36 declarations that could never win (an older value left under a newer rule with the same
  selector) and three rules for classes that no longer exist were removed.
- **How a refactor like that is checked** (scratch tools, not in the repo, described here so they can be rebuilt):
  open the saved five-class state at 1536×864, 1280×720, 1366×768, a touch tablet and the touch panel; visit twenty
  screens; save a screenshot and, for every button / select / tab / cell / card, the style it computes to. Compare
  two builds pixel by pixel and style by style. The exact-token pass and the dead-declaration pass were both 0
  pixels and 0 styles different over 143 screenshots. Snapping near-misses onto the scale did move things: most
  controls by 2 px, but "Generate seating" went 52 → 48 (the list under it rises 4–5 px), the roster-fixer chips
  40 → 38 (the list is 9 px shorter), and three corners changed by 3–8 px (`.lbTools` 28 → 20, `#drop` 24 → 20, the
  seating photo placeholder 5 → 8). No colour or weight changed (a second reviewer checked 72 more screens).
- **`body.home` / `body.grades` collided with `.home` / `.grades`** (found 4 Oct by that comparison): the page body
  wears those classes as mode flags, and the containers' rules (`padding:4px 0 40px; gap:16px`) were styling the
  body too — the Overview, Grades and Students sat 20 px lower than a class page and wasted 40 px at the bottom. The
  rules are `div.home` / `div.grades` now.
- **Short windows** (`@media (max-height:800px)`): tighter margins around the header, tabs and board. A 1080p Windows
  laptop at 150 % scale is 1280×720 CSS px: 10 student rows (was 9), and the Overview's class cards are whole on the
  first screen. `tests/contract.js` now measures 1536×864 (125 %) and 1280×720 (150 %) with row floors.
- **What the second verifier found in that batch** (`review/verify-4oct-b.md`) and what changed because of it: the
  Settings picker no longer moves the page behind the dialog (`openSettings(key)`) and asks before dropping *any*
  unsaved field (`unsaved()`); flipping the course in the dialog re-points "This course"; the dialog focus trap
  counts `<summary>` and skips what is inside a closed fold (`tabbable`), so Shift+Tab and the copy buttons work
  again in the Focus check; "Wrong column?" asks first and Settings → This class lists changed columns with Reset
  (`#gbMaps`); a kept **blank** copies as blank (`unitColumn` — pre-existing, and the one item that could have put a
  wrong number in Focus); while a dialog is open the toast goes to the top; Focus-check badges have ids so focus
  returns to them. A browser *window* on the laptop is shorter than the screen: `@media (max-height:680px)` and the
  contract suite's 1536×735 and 1280×595 cases (7 student rows at 150 %, no page scroll).
- **Menus** (`wireMenu(button, menu, place)`): one open at a time (`closeOpenMenu`), closed by any `render()` so a
  key listener or overlay never outlives its screen; `role="menu"`, arrows / Home / End / Escape; a floating menu
  (`place`) closes on resize or page scroll; `keepInside()` keeps the header's menu in the window when the header
  wraps. The header is one row from 760 px.
- **Skill skips are course-wide** (`state.skips[prep]`, shared as `sec.excluded` by every class of the
  course). Per-student skips (tap a cell) stay per student.
- **Race ranks on movement**: share of the class that reached ≥1 more skill since the league's shared
  baseline (earliest "previous snapshot" date across the prep), gain as tiebreak, completion after.
  Headline hides a 1–2 student remainder ("nearly all"). "Furthest along" tag for the completion leader.
- **Grades** (`grades.js`, `GRADES_SPEC.md`): weighted categories on points earned ÷ possible, NHI = 0, NG
  out, rounded; categories proved by coordinate descent against the Grade column, asked only when the data
  can't decide; what-ifs (turn in, retake, next assessment, IXL), per-student print page, history per
  import, IXL-vs-assessments scatter. Weights editable per prep from the Grades bar.
- **Storage**: everything in localStorage, gradebook included. (Session-only gradebook storage was tried
  for a few hours and reversed when trends needed history; a leftover sessionStorage copy is folded in once.)
  `gradeHistory` keeps computed grades and aggregates, never raw scores. Backup JSON carries rosters,
  goals, skips, matches, category weights/map, weekly skill counts and computed grades per import.
- **Privacy**: projected mode forces initials; the one-student card has a near-opaque blurred backdrop and
  dismisses toasts; the shipped build has no `window.__tally` (test build keeps it); DM Sans is embedded so
  the page makes no network requests.
- **Command center** (26 Sep, evening): opens on an Overview of all classes; calm grid with a Details toggle (`settings.details`); Data Lab "Show as" graph types (`settings.labKind`, `labBin`); charts in `charts.js` use the validated categorical order for class-vs-class and the house teal for single series; each class has one fixed colour (`classColor`, by period) that follows it through tabs, Overview cards, Race cards, Data Lab rows and every chart; letter grades use one teal ramp with F in coral. See `COMMAND_CENTER.md`.
- **What changed digest** (home.js `digestFor` / `openDigest`): per class, from the two histories — IXL total and per-student gain, share moved up, biggest movers, drops, units everyone finished, new/gone students; Focus average change, missing change, sliding/climbing, letter changes, newly missing / turned in, new assignments. From the Overview card and the class ⋯ menu; printable; private backdrop.
- **Visual system** (26 Sep, evening): paper-and-ink — warm paper `#F6F5F0`, no graph-paper grid, white cards on hairlines with soft shadows, ink `#16213A`, accent teal `#0F766E` / bright `#2DD4BF`, warning wash `#FBDAD2` with ink `#D9442F`. Old token names kept (`--cream`, `--turq`, …) with new values so every rule resolves. Overview and Grades float on the paper (`body.home`, `body.grades`).
- **Round 3 hardening** (27 Sep): four reviewers (`review/`, ranked in `ROUND3_FINDINGS.md`) → every P0/P1 fixed.
  Snapshots carry per-unit counts so movement is read on today's assigned units (`movement()`, `snapTotals()`);
  skips re-snapshot; class average = mean of rounded grades; `neededOn` on the half-point grid; fixer uses pool
  keys; empty roster → empty class; old backups can't drag `skipFirst` back; one focus manager for `#modal`;
  ⋯ menu overlay; 44 px touch targets under `(pointer:coarse)`; Still-owed chooser (slips / initials / names)
  with unmatched students listed; histogram/circle/stem/line-label fixes; shape sentence by the mean-vs-median rule.
- **Seating** (27 Sep): the standalone Seating Chart v8 ported into Tally as a class surface (`seating.js`,
  `SEATING_SPEC.md`) — one shared room, solver, moves with consequences, prints. v8 stays the yearly importer of
  photos + FAST: drop its JSON backup on Tally. Placement uses a live "standing" (FAST pct blended with the class
  percentile ranks of the Focus grade and IXL completion). Decision: no pdf.js in Tally (would quadruple the file).
- **Round 4 hardening** (27 Sep, late): four reviewers on Seating (`review/round4-*.md`, `ROUND4_FINDINGS.md`) →
  every P0/P1 fixed: fit no longer collapses on save, options/selection are per class, zero desks can't crash,
  leaving mid-solve aborts it, ghosts of departed students are freed, per-section re-import keeps
  grades/seating, Names off hides every seating detail, imports are coerced (ids, numbers, data-URL photos
  only), save() reports quota failures, Seat by hand, honest fit caption, standing shows its ranks. The P2s followed
  (28 Sep): keep-by-desk-number templates, room undo with seats, 45-day retention for departed students, list
  search + quick toggles, keyboard room editor, seeded fit baseline, room name on prints, "Shown as" names. **Place by** (Priorities): standing from the blend, FAST only, Focus grade, assessments
  only, or IXL progress. **Partners**: keep lows apart / tutor pairs / similar level.
- **Round 5** (28 Sep): whole-project debug/harden (`review/round5-*.md`, `ROUND5_FINDINGS.md`) — every P0/P1
  fixed: projected Data Lab keeps Focus scores aggregate whatever was toggled before; prototype pollution and XSS
  through backups closed (`SAFE_KEY`); course change with a unit open; save failures no longer masked by success
  toasts; pool replacement asks when a file is undated or barely overlaps; Overview search; view scroll reset and
  focus restore in `render()`; Working in never offers review units; percent axes end at 100; CSV formula guard.
  Open P2s are listed at the end of the findings file.
- **Focus-check overrides** (3 Oct): "Keep Focus" on a differing row stores `sec.overrides[unit][student] = {focus,
  tally, at, why}`; the row counts as *accepted* (no badge/notice/attention) as long as Focus still holds that number,
  Copy carries Focus's number for kept students, "Flag again" undoes it, and a Focus change re-flags it with a note.
  In backups and per-section re-imports. The student card's what-ifs were rewritten as plain conditions with deltas.
- **Not-on-roster flag** asks "new student? re-paste roster" vs "gone? skip"; copies report students left
  out. The Focus check ignores columns that map to unassigned units.

- **Students + Quarters** (30 Sep – 1 Oct): Croix wanted the grades in a teacher-only place where he can see everything
  about one student fast — for conferences, trends, and what-ifs shown to the student — because Tally had only been
  telling him IXL. And Q1 ends 9 Oct: its assignments should "go dark" (no alerts) but stay tracked and viewable; he
  doesn't change grades after a quarter ends. His answers: Focus exports **only the new quarter** after a quarter ends;
  he shows what-ifs on **his laptop or tablet** turned toward the student (not projected); **nothing extra** on the page
  (no notes/contact log/goals). Built: `students.js` (Students list, student page, Show student) and `quarters.js`
  (close/reopen, `sec.qArchive[n]` with scores + categories + weights + finals, `state.quarters.units` for IXL units,
  `openSec()` = the open part of the gradebook that every alerting screen now reads). Grade snapshots carry `q` and
  `cats`; "since last import" and sliding compare within a quarter only. A review subagent found 10 issues (Q2 export
  before closing wiped Q1; one-column merge; backup reopening; archive XSS; digest; open column for a closed unit;
  null grades; all-closed crash; drops under Show; weights drift) — all fixed and covered in `tests/students-quarters.js`.
- **Quickest way to the next letter** (1 Oct): asked for after Students — fewest steps to F→D, D→C, …, missing work (NHI)
  and IXL first because that's what failing students lack; retakes only if needed. `quickestPath` in students.js, §8.1 of GRADES_SPEC.
- **Find a student** on the Overview now opens the Students list (every class) instead of the active class grid.
- **Round 6 — the Apple review** (3–4 Oct): four reviewers with opposed lenses (visual, interaction/accessibility,
  product, engineering) each wrote `review/round6-*.md`, then read each other and traded in a crit (each file's
  `## Crit response`). `ROUND6_FINDINGS.md` is the consensus and the running build log. **Build 1 shipped:** the false
  "can't get you to a C" sentence on Show student; `.warnline` as a block; focus rings that can be seen (`#top .pill`,
  dialog ×) and a keyboard exit from the Race; four CSS specificity bugs (F chip, Race chip, unit-view Copy, dead header
  rule); the Overview chip reads "Focus: N up since copy" instead of ✓ over a stale unit; the shell has a floor
  (`--board-min`) and a one-row header to ~1,070 px so the Chromebox and 150–200 % zoom show rows; an import's result
  is a card on the Overview (`state.lastImport`, drops within 15 min merge) and multi-class drops land there; the
  landing is hidden until boot decides; Show student pins name + grade and lost the trend card; `--test` builds
  `Tally.test.html` (git-ignored) so a test run can never ship `window.__tally`; `tests/contract.js` measures layout
  (one-row header, rows visible, sticky header, ring contrast, chip colours, font applied, no overflow, no debug handle).
  Build 2 and the items that are Croix's call are listed in the findings file.
- **Round 6, Build 2** (4 Oct, seven commits + one of fixes after an independent verifier's pass —
  `review/round6-build2-verify.md`). What changed and where to look:
  *Alerts* — "No IXL account" is a row status (`noAccount`, alias `'#none'`), so the fixer really clears the flag, the
  notice and the tab dot; Needs attention is one line per cause (`attentionGroups` in `home.js`, per-class chips when
  the cause is per class), warnings first, notes folded; the class page's notice band is a count chip in the bar
  (`noticeChip`), open by default only when the class has nothing to show. *Quarter close* — waiting cards read "Focus
  · Q1 final 84%" and "Q2 gradebook not in yet", no dashes or zeros; "Quarters" opens on the dates until the quarter
  has ended, with closing early behind a fold (`#qEarly`). *Backup* — `state.lastBackup`, "backed up 3 days ago" on
  the Overview and in Settings, a nudge when imports are newer than the backup. *Working in* — set at import from the
  latest unit that has a Focus IXL column (`defaultWorkingIn`), never a review unit, never over a choice Croix made
  (`settings.curUnitTouched`, which `migrate()` must keep in its whitelist). *Headers* — unit headers have fixed slots
  (title, status, action) so Copy lines up across units; skill names stand vertically on up to four lines
  (`fitSkillHeads`, cached per unit) so none is cut and three or four more students fit. *Board* — one unit (`--bu`)
  sizes the Race and Data Lab for the room, `LB_CSS` is the single source for the app and the saved page, the Race
  card is one line, and the Data Lab's data-set list no longer carries 219 single skills (a second select appears
  for "A single skill…"). *Student page and report* — tiles with sparklines, the answer first, numeric columns
  right-aligned; the printed report is one page; `nextAssessment` in `grades.js` is the one source for "what score
  on the next assessment". *Glyphs* — the font is re-subset with arrows and ≤ ≥ ≈ (recipe in `fonts/README.md`), and
  check/warning/lock/trash are inline SVG (`ICO`, `ico()`), so nothing falls back to a system face; every printed
  page embeds DM Sans via `printFontCss()` (the `@font-face` block only). *Storage* — a pool's classes no longer
  save a second copy of the course's skills (`stateForSave`, `poolSkills: true`, **`skills: []` not `null`** so an
  older Tally.html opening a newer save can't drop the class), and Settings shows how full the browser's storage is.
  Two lessons worth keeping: a `//` comment inside a one-line function swallows its closing brace (use `/* */`; the
  ship script now parse-checks), and `${...}` only works inside back-ticks — both broke a build this round.
- **Chart colours and the Board heading** (4 Oct, late; Croix, with a screenshot of the Data Lab circle graph: *"The
  title looks unprofessional and comes off very ai… use common sense colors like As should get a green, Fs red… They
  should not just be different shades of aqua"*). The rule now, in one place (`charts.js` header, `tests/colors.js`):
  - **Letter grades** are A green `#55b872`, B blue `#1c7abb`, C yellow `#efd127`, D orange `#d88018`, F red
    `#c51d28` — `LETTER_COLORS` in `charts.js`, the same five as `--g-a … --g-f` in `app.html`, with a pale wash of
    each (`--g-*-wash`) for chips. Used by: the Data Lab circle graph of a Focus assignment, the Overview's stacked
    letter bars, letter chips on class cards / Grades / the student page, and a student's category bars (a bar showing
    a percent grade wears the colour of the letter that percent earns, `gradeFill`).
  - **How much is done** (a unit's points in quarters of the maximum, at goal / below goal) uses the same scale
    without blue: red, orange, yellow, green (`QUARTER_COLORS`). "Not started" is grey (`NEUTRAL_FILL`).
  - **A class's own plot wears that class's colour** (`--cc` on the row: histogram, bar graph, dot plot, box plot
    tint and dots, the Grades scatter); class against class uses the class colours, as before. Teal is only the
    fallback where there is no class.
  - Red and green together are the classic colour-blind trap, so the five were picked by search and checked with the
    dataviz palette validator over **every pair** (a circle graph can put any two side by side): worst pair under
    simulated protanopia/deuteranopia ΔE 8.0 (target 8), 19.3 with full colour vision; `tests/colors.js` repeats the
    maths. What the validator still flags, on purpose: the yellow is lighter than its "chart" band and yellow, green
    and orange are under 3:1 against white — a yellow that passes those is mustard, not the yellow he asked for. So
    no mark relies on colour: slices are labelled "A 21%", segments carry their count, every legend names the letter,
    and each grade-coloured mark has a dark hairline.
  - **Board heading**: `boardHead(title, facts)` — an `<h1>` naming what is shown ("Unit 1 Assessment", "Unit 2:
    Probability", "Race") and one ordinary line under it ("On-level classes, points out of 21 per student, as of
    Sep 26"). No "Data Lab · … · … · …" chain, no scale in the heading (the axis shows it), no dashes. The line above
    the plots was a sentence (`LAB_NOTE`; removed the next day, see below). Race league lines say "counting Units 1–3" (`unitSpan`). The Data Lab's line
    graph labels its lines "5th Period", not "5th Period · On-level" (the heading already says which course; the long
    label was running off the card).
  - `chartCircle` sets its own type sizes (inline, 19/21 px in its 216-high box) and its own width from the longest
    legend line, so it no longer depends on the `#lb` overrides (a saved Data Lab page has no `#lb`) and slice
    labels are anchored away from the circle (they used to run into the legend). On the laptop with three classes
    the circles are still small because the rows share the height; laying circle graphs side by side instead of
    stacked would fix that and has not been done.
- **The app does not describe itself** (5 Oct; Croix: *"remove any of the little irrelevant titles all over the
  place. There's no need to describe what a tool does inside the tool on a title. It screams ai."*). The rule, held
  by `tests/plain.js`: a screen shows names, numbers, dates, and the key needed to read a mark. How something works
  is in the Guide (⋯ → Guide) and in tooltips, nowhere else. Do not add a caption that explains a screen, a chart
  type, or a gesture.
  - **Removed:** the header tagline "IXL → FOCUS"; the landing's sub-paragraph and "How it works" card (it is now
    a headline, the button, and "Student data stays in this browser."); "Tap a class / unit / student…" on the
    Overview, Details grid, Grades and Students bars; the unit view's "Tap a skill to skip it…"; Grades' "Course
    grade = …" (the "Matches the Focus Grade column" result stays) and "…so it isn't circular"; the student page's
    "Each line below changes one thing…" and "Each cell: the grade if…"; Show student's "Slide to the score…",
    "starts at your usual score" and the bars sentence (now a one-word key, "now", beside the dark tick); the
    Quarters dialog's due-date rule; Seating's idle instructions (the prompts while moving a student stay) and most
    of the room editor's paragraph; the Still owed and Student reports dialog intros; "Tally places a gradebook by
    itself…" and "The class's IXL grid comes from…" in the import dialogs.
  - **Board:** the Race's line is the date only ("As of Sep 26"; each card already says "% moved up"); every
    "Circle graph: each slice is…" / "Dot plot: one dot per student." line is gone (`LAB_NOTE` deleted), and so is
    "The stats are hidden. Read the plots first…". The box plot keeps its key and the stem-and-leaf plot its key
    ("Key: 1 | 3 means 13"): a key is not a description. Rows get the freed height (`--lhead` on `.labRows`).
  - **Shortened:** "Sliding" on class cards and Grades reads "since Sep 19" with the definition as a tooltip; the
    Overview card "A note from Tally" is "Note".
  - **Overview class cards** (same day, Croix with a screenshot of a card: *"Remove the busyness of this. The whole
    19 students line. The faded lines under missing work and sliding. That small stuff should not be displayed on
    the overall screen"*): a card is the class name, four numbers with their labels, the chips and "What changed".
    The "23 students · goal 60 · IXL Sep 26" line and every faded line under a number (students with missing work,
    "since Sep 19", and also the two change lines under IXL work at goal and Focus average) show only in Details
    view (`settings.details`; `sub()` in `home.js`). The change since last week is still one tap away in "What
    changed". A line stays only when it is the reason a number is a dash or last quarter's ("needs 2 gradebooks",
    "Q2 gradebook not in yet").
  - **Needs attention is one line that opens** (same day: *"The needs attention can be a whole collapsible thing
    with a notification when I need to look at it"*). On the Overview it is `<details id="hAtt" class="hneeds">`:
    closed, the name and a count — red (`.hneeds.warn .hcount`) for things to fix, plain and titled "Reminders" when
    there are only notes (an old export, a backup due). Open, the fixes then the reminders, each a way in as before
    (the old nested "2 notes" fold, `#hNotes`, is gone). It stays as he left it while Tally is open
    (`homeAttOpen`, not saved), starts closed on the next open, and starts open in Details view. Nothing shows when
    there is nothing to look at.
  - **Moved to the Guide:** the grade rule (missing as zero, excused left out), Sliding's definition, the quarter
    due-date rule. Skipping a skill and the Race rule were already there.
  - **Left alone, on purpose:** chart names and tile labels (they name a number); the Data Lab's facts line
    ("On-level classes, points out of 21 per student, as of Sep 26" — it is the unit and the date); notices and
    warnings; empty states ("Appears after a second gradebook import."); the notes under options in Settings and in
    the Focus check (they say what a choice does before he makes it); printed pages; `Scrub.html`; the
    screen-reader-only legend (`.vh`).

- **Class averages in the Data Lab** (5 Oct; Croix: *"Can I get a class average option in the data lab"*; asked which
  of three readings he meant, he chose all three):
  - **Average** (`#labAvg`, `settings.labAvg`): each class's average beside its name (`.labAvg`, one decimal,
    `fmtAvg`) and a dashed line with a diamond at it on the plots that have a number line — box plot (the mark it
    already had under "Show more"), dot plot, histogram, bar graph (`meanMark` in `charts.js`; the plot grows 16–18
    units of headroom so the diamond never sits on the data). Stem-and-leaf and circle graph show the number only.
    The key gains "average (mean)"; on the forms that otherwise have no key it is that one item.
  - **Class averages** (graph type `avg`): one chart, one bar per class in period order (the Race ranks; this
    compares), class colours, value on each bar, round axis ticks. Works for every data set. A class under
    `MIN_N` students gets no bar and a line saying so.
  - **Course grade** (data set `grade:course`, "Course grade · Quarter N"): each student's open-quarter Focus grade
    as Focus rounds it, so a class's average is the Overview card's "Focus average". It is a Focus set
    (`focusSet(id)`, `FOCUS_KINDS`): box plot, histogram (bins of 5+), circle graph (letters), line graph (the
    Overview's "class average by import"), class averages — never dots, values or outliers.
  - An average is over the students with a score (`n`), as the row already says ("n = 11 · 2 no score"). In % the
    per-student values are whole percents first, so the average can differ from points ÷ maximum by a tenth.
  - Fixed on the way: a Focus data set's heading said "as of" the IXL export date (now its gradebook's,
    `labAsOf`); "Our own data" sets were lost as the chosen data set on reload (`labUnit`'s prefix check);
    Outliers showed on Focus box plots where it does nothing; Show stats and Values showed on the line graph where
    they do nothing.
  - Tests: `tests/lab-average.js` recounts every average from raw state and checks it against the class grid's
    footer and the Overview card.
- **Quickest way: in the order to do it, with the grade after each line** (7 Oct; Croix, with a student's page:
  *"How does the math here make sense? Quickest path should be the two [big ones], not 2.02 and 1.4"* and *"NHI
  isn't in the retake category because it hasn't even happened yet"*). The plan itself was right (all four missing
  pieces plus nine IXL skills, 34 → 60); the list was in gradebook order, so a +3 worksheet sat above a +7 one and
  read as the tool's first pick. Now `quickestPath` returns `plan`: the same work ordered by what each line adds
  (an IXL line is judged per skill; retakes last), each with `after`, the grade once that line and everything above
  it is done. `quickestList` draws from `plan` and ends each line "→ 41%"; the last line is the heading's number.
  Same list on the student page, Show student and the printed report. The teacher's "If an assessment were
  retaken" table lists only assessments that have a score (`status === 'score'`); a never-handed-in one is missing
  work and stays in the table above it (Show student already did this). **Not changed, and his to decide:** the
  rule that retakes are used only when missing work and IXL cannot reach the letter. It is why a plan can be 13
  steps when missing work plus one retake would be about five. `tests/quickest.js` reshapes a scrubbed student to
  match his page.
- **The what-if page audited; retake eligibility; Board file and full save** (19 Oct; Croix: *"make sure all the math
  is solid and everything works on the what if page… a student landed at 59% despite them supposed to be at 60"*,
  *"students can't take a retake unless they are completely caught up… no NHIs"*, *"Tally wouldn't let me upload the
  json saved file… on my Promethean… maybe it can make a scrubbed save file"*).
  - **The 1 % slip, found:** the retake table showed a half-point score ("21.5/27" for 80 %) but computed the grade from
    the exact percent behind it (21.6). Where the shown score is the lower half point, the prediction ran high — a
    student who scored exactly what the cell said could land one point under it. The cell now computes from the score
    it shows. Everything else on the page was already the formula's answer: `tests/whatif-audit.js` recomputes all
    227 cells of the scrubbed class (missing rows, "All N turned in", every retake cell, IXL rows, the next-assessment
    slider and the "N/21 for a D" minimum, Show student's live grade) with its own copy of the formula.
  - **Rounding, checked against Focus:** the grade is points earned ÷ possible per category, weighted, rounded half
    up — a real export shows a 37.5 as 38 — and the engine matches the Grade column for every student. `roundPct`
    adds a hair of slack so a 59.5 that floating point makes 59.49999… still rounds up, as Focus shows it.
  - **Retake eligibility** (`retakeStatus`, `retakeWhy` in `students.js`): no NHI in the open quarter and every counted
    IXL skill in the unit the course is working in (`settings.currentUnit[prep]`; the last assigned unit if none) at
    goal. Shown as a tile on the student page, a column and a sort on the Students list, a tag on the "If an
    assessment were retaken" heading, a line at the top of Show student's retake section, and a line on the printed
    report. A student with no IXL row is "no IXL", never eligible. The quickest-way plan still adds a retake only when
    missing work and IXL cannot reach the letter, so by then nothing is missing — it does not check the unit's IXL.
  - **Why the Promethean refused the file:** a backup is settings-only (no scores — by design, for the Drive), so on a
    Tally with no exports there was nothing to show; and `#cfgFile` had `accept=".json"`, which Android's picker
    turns into "no files". Two new files (`saveFull`, `boardFile`/`saveBoardFile`, `loadTallyFile` in `app.js`):
    **Full save** = the whole saved state (`stateForSave()`), exports and gradebooks included; loading replaces this
    browser's Tally after a confirm. **Board file** = per class: IXL rows with best scores baked in, rows shuffled and
    named "Aa", "Ab"…; history keys remapped the same way so the Race still counts movers; each Focus assignment's
    scores shuffled on their own (no row is a student); the course grades as one shuffled list (`boardGrades`, which
    `labSeries` reads for `grade:course`); no roster, IDs, pool, seating, kept quarters, receipts or raw cells. A Tally
    holding one has `state.board` and renders only a card ("Board file · Saved Oct 19 · 5 classes · no names · Open
    the Board") and the Board itself (`renderBoardOnly`); names are forced hidden; nav, eye and ⋯ are gone. Any of the
    three files loads through Import or Settings → Load a Tally file (`.json` with `tally`); a full save or Board
    file ends the import batch. The weekly backup is unchanged. `tests/board-file.js` checks that no name, first or
    last, no ID and no student's row of grades is in the file, and that the panel's Race and every Data Lab summary
    equal the laptop's.
  - Two tests moved with the calendar: after Oct 9 the first attention row is "close Quarter 1", so
    `command-center.js` now clicks the first row that opens a class.
- **21 Oct 2026 — Parent conference form, student notes, FAST results.** Croix sent the school's *Parent Conference
  Input Form*: "Can you make it so Tally can generate this for me for whichever student I select? I can upload pm data
  into Tally … Also a way to keep notes about a student." His answers: Strengths/Concerns **drafted from the data, he
  edits**; the redo list is **assessments under 70 %**; a semester grade is **the average of its two quarters**
  (rounded half up, no exam); he sent his FAST report with names and IDs deleted (not fakes) — it was read for its
  shape only and is **not in the repo**; `tests/conference.js` builds a synthetic report in the same shape.
  - **Notes** (`students.js`): a dated log per student on the class, `sec.stuNotes[norm(name)] = [{id, at, text}]`,
    newest first on the student page, Add (or Ctrl+Enter) and Remove. Hidden while names are hidden; never on Show
    student or in a Board file; carried by the weekly backup and the full save.
  - **FAST** (`parser.js` `parseFastReport`, `conference.js`): the Focus FAST report has three header rows (names;
    school year; window PM1/PM2/PM3/Total under "Achievement Level", "Growth", "Scale Score", "Growth"). Tally reads
    ID, Student, the level and scale score for each window, the one Percentile column (it belongs to the PM3: same
    PM3 score, same percentile, in his file), PM3TestLevel (grade of last year's test) and TestedAboveGrade (this
    year's windows). (Superseded the same day: every column is now kept, see below.) Growth columns are
    worked out from the scores. His copy had the BOM and the en dash mangled by a wrong-encoding round trip; the
    year match tolerates that. Kept once for the app in `state.tests`, keyed `id:<Focus ID>` and `n:<last|first>`,
    so a student who changes period keeps their history; importing again replaces a window. A report with no IDs
    or names is refused with a reason. The student page shows a FAST table (newest first, change in scale score);
    hidden while names are hidden; not on Show student, not in a Board file. Without a report, the FAST score a
    Seating Chart backup carried is still used.
  - **Conference form** (`conference.js`, button on the student page): an editable dialog — header fields, current
    grade (open quarter, as Focus rounds), Q1–S2 from closed quarters only, FAST line, Strengths, Concerns, "Missing
    & redo" (not handed in, assessments under 70 %, and the retake line in the words Show student uses) — with the
    student's notes beside it ("+ Strengths" / "+ Concerns" copy one in) and the gradebook facts. Print opens the
    school's form as one Letter page: its own banner and footer artwork (`forms/`, embedded by `build.py` as data
    URIs), the same labels and underlines, long text shrinking to fit. Teacher name, grade and course (per prep) are
    remembered in settings (added to `migrate()`'s whitelist); a student's edited text is kept in
    `sec.confForms[norm(name)]` only when it differs from the fresh draft, with "Start over from Tally".
- **21 Oct 2026 — Two saves only; a Tally that can't keep anything says so.** Croix: "I just did a ton of work,
  clicked the save thinking it was the whole thing, accidentally refreshed the page and lost it all because all I
  saved were the settings. So I need a full save and a board save, that's it. No settings save." And: "Tally won't
  even save itself between sessions on the Google Sites. If I accidentally navigate away from the site I lose it all."
  - The settings-only backup is gone from every screen (⋯ menu, Settings, the Overview's reminder). The ⋯ menu has
    **Full save** (with how long ago) and **Board save**; Settings → Saving has both and **Open a save**. The Overview
    reminder downloads a Full save. "Board file" is "Board save" on screen. Old backup files still load (the merge
    loader is unchanged; `tests/lib.js` `legacyOf()` rebuilds one from a Full save so the loader stays tested). The
    course file for another teacher is renamed "Share this setup" / "Use a shared setup" so no other button reads as a save.
  - **Unsaved work** = a fingerprint (`workPrint()`, FNV-1a over what a Full save would hold, minus the open class,
    `lastBackup`, the last-import card and view switches) differs from `state.savedPrint`, taken at the last Full save
    or when a Full save is opened.
  - **Storage that does not last** (`storageFragile`): localStorage refuses a write, the origin is opaque, the page is on
    googleusercontent.com, or it is framed under sites.google.com. A Google Sites embed is a sandboxed frame on a
    googleusercontent.com address; nothing Tally writes there comes back. Tally can't fix that from inside, so: a strip
    under the header ("This page can't keep your work after you leave it." + whether everything is in the last Full
    save, with Full save / Open a save), the Overview's save line counts any unsaved work, leaving with unsaved work
    triggers the browser's "Leave site?" prompt, and the storage-blocked error toast is not shown there. Opening a Full
    save no longer goes through localStorage (`hydrate()`), so it loads even where storage is refused.
    Elsewhere Tally asks the browser to keep its storage (`navigator.storage.persist()`).
  - The real fix is where Tally runs: as its own page. GitHub Pages (`https://croix18.github.io/Tally/`, see Open items)
    or the downloaded Tally.html opened in Chrome on the laptop both keep their data. On the Google Site, link to the
    Pages address (opens in a new tab) instead of embedding the file.
  - New suite `tests/saving.js` (the frame case is a sandboxed iframe with no storage).
- **21 Oct 2026 — Built for living in Google Sites.** Croix: "Assume it's going to live in Google Sites so I need it
  to be as fluid in the handoff as possible. Fortify the safeguards and do whatever else you think may be necessary."
  The exact sandbox flags of a Sites embed could not be read (Google's frame page refuses fetching), so every feature
  is built to work without storage, without the browser's confirm/print boxes and without writing into a pop-up:
  - **Questions** (`ask()`): in that mode Tally asks in its own dialog (named button, Escape cancels) — a sandboxed
    frame without allow-modals answers the browser's confirm() with an instant No, which would have silently blocked
    removing a note, opening a save over work, etc. Elsewhere the browser's box stays (all 19 call sites now await it).
  - **Autosave** (`settings.autosave`, default 10 min; Off/5/10/15/30 in Settings → Saving; travels in the Full save):
    a Full save downloads after that long with unsaved work, and when the page is hidden (tab switch, lid, the Site
    navigating), at most every two minutes. Marked `full.how: 'auto'`. Chrome may ask once to allow multiple downloads.
  - **File names to the minute** (`tally-full-2026-10-21-1432.json`, Board the same) so the newest sorts last.
  - **The strip**: green "Everything is in ‹file› (today 2:32 PM)", yellow "Changes from the last N minutes are only on
    this page. Autosave every 10 min is on.", orange after 10 minutes; Ctrl+S hint and a Full save button. Empty Tally
    there opens on "Open your newest Full save" with an Open a save button.
  - **Ctrl+S = Full save, Ctrl+O = open a save**, in every mode (not on the Board or Show student).
  - **Opening a save never loses work**: unsaved work on screen is Full-saved first; a save older than the one open
    says so in the question; the strip then names the opened file.
  - **Printing** (`openPrint()`, all six printed pages): pop-up blocked → the page downloads to open and print; a
    sandboxed frame can't write into its own pop-up (a new opaque origin), so the pop-up is sent to a blob: URL of the
    page instead; there the page carries "If Print does nothing, press Ctrl+P."
  - `tests/saving.js` runs Tally in frames sandboxed without allow-same-origin and allow-modals (and one without
    allow-popups) and checks all of the above, including an autosave with no click behind it.
- **21 Oct 2026 — FAST keeps every column; matching by name; drafts rewritten; retakes never a shortcut.**
  - Croix: "I don't want Tally to ignore that stuff. I want it to log it. It's all important. I eventually want this thing
    running data all sorts of ways … check for correlations and connections in everything that I feed it. The L30 is
    especially important because the lower quartile is a whole bucket item on the school grade." `parseFastReport`
    now returns every non-score column under its own heading (`info`: Teacher, GradeLevel, Race, ELL, ESE, 504, L30,
    Percentile, Survey 2Match, TestedAboveGrade, PM3TestLevel, Gain, "Level growth PM1", "Scale growth Total", …; the
    growth columns are named by window alone because the report's year row is offset under them); a new column in a
    later export is kept without code changes. Stored in `state.testInfo[key].FAST = { fields, at, file }`. Shown on the
    student page (flags L30 / ESE / 504 / ELL / tests above grade, then "Everything in the report" folded), beside the
    conference form, and in Students (an L30 tag and an L30-only button). Teacher-only like the rest: hidden while
    names are hidden, never on Show student or in a Board save; in the Full save. The data is there for the
    correlation work he wants next (FAST against grade, IXL, missing work, by L30/ESE/ELL…).
  - Croix: "It already matches by name, why wouldn't it do that instead of matching by id?" Matching is now by name
    across every roster (exact, then last + first, then last + a first name that starts the same), the ID only for
    a row with no name or to settle two same-name students. Keys: `n:<norm(roster name)>` and `id:<Focus ID>`.
  - Strengths/Concerns rewritten after three agent reviews of 23 drafts (teacher, data auditor, parent). Findings:
    notebook checks and 7-point vocab quizzes praised as "best"; the Assessments category (which holds the IXL
    columns) called a test average; "strong on assessments" beside a 45% unit test; "Turns in every assignment" with
    nothing graded; the year-long IXL total (59) beside the unit count (18); "First no IXL account on file" printed to
    parents; missing work counted but never said what it costs; A students given unfinished IXL as a concern; blank
    Concerns boxes. New rules (conference.js): parent words ("tests and quizzes", "missing", "IXL practice"), the
    student's first name, full sentences, at most four per box; Strengths = best unit test (or a 10+ point non-vocab
    quiz) at 85%+ or 10+ above the class average, "turned in every assignment" only with 3+ graded items and nothing
    missing, current-unit IXL finished, grade up 3+ since a dated import; Concerns in order of grade impact = missing
    work with "could raise the grade from X% to as high as Y%", missed tests to make up, the lowest test under 70%
    with the class average and what opens a retake, IXL in Focus under 60% (only below a B), grade down 3+, else "No
    concerns at this time." (nothing with only participation graded). The third box: Missing / Tests and quizzes to
    make up / Below 70% (can be retaken), then one sentence on what opens a retake. Beside the form, "Check before
    printing" (never printed): no gradebook, participation only, a score under 20% (absence or blank?), IXL not
    linked, missing work over 30 days old (still accepted?), fewer than two tests graded. `retakeWhy` no longer says
    "no IXL account on file" (teacher: "IXL not linked"; student: "check your IXL account with your teacher").
  - Croix: "It should not suggest a retake if it is the quickest route. A student cannot take a retake unless they are
    all caught up on everything." The quickest path already tried missing work and IXL first, but a planned retake
    could skip prerequisites (found on 10 fixture students). Now, before any retake, the plan turns in every missing
    assignment and finishes the current unit's IXL (an "ixlreq" line when that unit isn't in Focus yet); a retake is
    listed only if that catch-up still falls short, and its line says "allowed once everything above is done". No IXL
    link in Tally → no retake is planned, and the teacher's card says why.
- **22 Oct 2026 — One class per period.** Croix: "It keeps adding an extra 5th period class when I try to upload IXL
  data." A class made from the course export plus a gradebook is keyed `period-N`; a class's own IXL export is keyed
  by its section code (`1205050-7T5A`), so the export started a second class. Now (`periodTwin()` in importFiles) a
  class export for a period Tally already has goes to that class: if the class reads a course export from the same
  day or later, nothing changes (the import line says so); if the class export is newer, its data replaces the
  class's IXL data (`fromSection`), and an older course export no longer overwrites it (a newer one takes over
  again). On load, `foldPeriodTwins()` folds an existing duplicate (section-keyed, holding no gradebook, roster,
  notes, seating, conference text or kept quarter) into the real class, taking its IXL data if newer, and says so.
  Found on the way: a class keyed by its own export rebuilt its object from a fixed list on every weekly import, so
  student notes, conference text and Focus column links (`gbUnitMap`) were dropped each week; it now starts from the
  class as it was. New suite `tests/period-twin.js`.
- **22 Oct 2026 — Full audit.** Croix: "Set up a plan to run a full audit looking for any other critical bugs and
  strengthening and hardening the things Tally does." Plan, every finding and what was fixed: `AUDIT_PLAN.md`. Six
  parallel auditors (imports, grades/plans, keeping data, time, privacy, flows). Five Critical and eighteen High fixed,
  each with a failing-first check in `tests/audit-oct22.js`. Patterns to keep in mind: (1) anything rebuilt from a list
  of fields drops what the list forgot — spread the old object; (2) `materialize()` is called from many places, so it
  must respect data the class already holds; (3) Copy must follow the open gradebook, never a roster that can go stale;
  (4) a file's quarter and age decide whether it may replace what is in use; (5) a `//` comment added mid-line in these
  long one-line functions silently comments out the rest of the line (it happened twice in this pass: chartDots and a
  test) — use `/* */` inside a line.
  - GitHub is blocked on the school wifi, so Pages is not an option at school. Offered: Tally served from Google Apps
    Script, autosaving to a file in his school Drive (one Tally across laptop, panel and tablet). Croix: "Let's hold
    off on that option and stick to the html for now." So: the HTML file, opened directly in Chrome on the laptop,
    with Full saves to Drive.
- **23 Oct 2026 — Round 7: design and usability (`tests/design-oct23.js`).** Croix: "solely focused on the design
  elements … and especially usability", after two mistakes that were hard to undo.
  - **Quarters close only after they end** (his pick). Before the end date the Quarters dialog has dates and nothing
    that closes. Closing early is in Settings → All of Tally → Quarters → "Close Quarter N early…", behind a tick
    ("I know Quarter N runs until …"). Every close has Undo; while a quarter is closed before its end date the
    Overview leads with a coral notice and a one-tap Reopen; Reopen never asks; a gradebook for a quarter closed
    early asks "Reopen and import" (Cancel only updates the kept record). Why it mattered: `currentQuarter()` is the
    first open quarter, so a stray close hides every missing assignment of the quarter still being taught (that is
    what made his conference forms wrong).
  - **Category mistakes undo in one tap.** The import asker is one dropdown per assignment, already on Tally's guess;
    only a row he changes becomes "Set by you" (Apply used to lock every row). Grades → Assignments says where each
    category came from (Proved by Focus · From the file · Tally's guess · Set by you), offers "Use Focus's categories"
    when the Focus Grade column fits better with the ones he set changed (`fitCategories().focusMap`), "Let Tally
    decide" per row and for all, and Undo on every change. Needs attention says when categories he set disagree with
    Focus, and when a quiz or test sits outside Assessments.
  - **Conference form = short notes** (his pick: "short notes but also give me space to edit"). One bullet per fact,
    each with its number ("• 45% on the Unit 1 Assessment (class average 60%)", "• 2 missing assignments, zeros until
    turned in (grade 78% → up to 88% if turned in)"). The third box: Turn in · Not taken yet · Finish on IXL (only
    when it stands between the student and a retake) · Can be retaken · "Retake allowed after: missing work + Unit 3
    IXL". "Make up" is gone. Each box is kept on its own: an untouched box follows the numbers; an edited one says
    when Tally's numbers changed since and offers "Add the new lines" or "Back to Tally's draft".
  - **Board:** Data Lab compares the two courses (Accelerated | On-level | Both; By course | By class; an assignment
    is paired with its twin in the other course, or he picks the pair). The course, chart and assignment are
    remembered per course, so switching classes no longer resets the highlight. Axis numbers bold navy, stem-and-leaf
    in DM Sans, "Q1 = 12", toolbar scales with the screen, messages go to the top on the Board.
  - **Look:** class colours moved off the grade hues (purple, berry, bronze, cyan, slate, rose, olive; checked in
    `tests/colors.js`); dialog headers are light; F chips are no longer alert-coral; danger buttons are red-outlined.
    Not done (his call): gold and DM Serif Display from the house style; the ~230 em dashes in on-screen text.
- **23 Oct 2026 — Phones.** Croix: "Oh man it's terrible for mobile", then, of the first pass (a squeezed desktop):
  "Come on. Is that your best work?" It wasn't. The phone layout (`@media (max-width:640px),(max-height:500px) and
  (pointer:coarse)` at the end of app.html's main style; a phone on its side counts) is designed for a phone:
  - a tab bar at the bottom (Classes · Students · Board · Import, icons in `#nav`), the header one slim row plus search,
    clear of the notch and home bar (`viewport-fit=cover`, `env(safe-area-inset-*)`); the page scrolls, not the board;
  - any table wider than its box becomes one card per row, its column headings as labels (`phoneTables()` in app.js,
    run by a MutationObserver on #gridwrap and #modal); Students has its own card; the class grid is its own scroll box
    so its header and names stay put, with 2-line names and narrow unit columns;
  - charts are drawn at phone width (`PHONE()`/`CW()` in charts.js; long class names shortened to "1st Period");
  - inputs are 16px (iPhone zooms on anything smaller); text 12px or more; dialogs fill the screen; menus open as a
    sheet above the tab bar; messages never block a tap (their Undo still works); seating pans at a usable size;
  - the Board folds its controls behind Options, with Race/Data Lab and Hold to exit always on screen.
  An independent review agent drove every screen at 375/390/430 and landscape and its ten findings were fixed. Not done:
  a sticky mini-header on the long student page (Prev/Next are at the top only). Checked by `tests/phone.js`.
- **24 Oct 2026 — Round 8: the high-level audit and the UI cleanup** (`AUDIT_PLAN.md`, second section;
  `tests/audit-oct24.js`). Croix: "take a high level approach to the audit this time … bugs, weak spots, vulnerabilities
  … Also look for ways to improve the UI. It's still very messy. Don't reduce the functions." And: "on the comparison
  between the classes, it doesn't make sense to compare the same unit because they are on different content at
  different speeds. I need to be able to adjust each side."
  - **Data Lab, Both:** one picker per course (`#labA` vs `#labO`), each remembered on its own (`labPick`), no pairing;
    the subtitle says "percent of the maximum" when the two sides are out of different totals.
  - **Retakes:** "caught up on everything" means everything Focus grades: every unit with an IXL column in the open
    gradebook whose cell isn't at full credit (Croix, later that day: "if I haven't graded unit 4 IXLs yet, it shouldn't
    be required to be finished before a retake"), the unit being worked in included only on those terms. Every unit with an IXL column
    (`retakeStatus().behind`), not only the unit being worked in. Students, student page, conference form and the
    quickest plan all say the same.
  - **Control vocabulary** (app.html, "the control vocabulary"): `.pill` primary (one per screen; the header's Import
    is pale once classes exist), `.pill.pale` secondary, `.pill.toggle` quiet (white, thin border, navy when pressed),
    `.seg` segment (white track, navy for the chosen one). `.chip`, `.ft`, selects and the old `.seg.small` map onto
    these. The class screen's notices open under the bar as one group (the #notices element now lives inside #board);
    Still owed and the unassigned-units toggle live in ⋯ only; tabs are the class name only; the Overview card no
    longer repeats "N things to look at"; Settings is four tabs (Class · Course · Tally · Files) with the class picker
    beside them (tests call `seeTab(p, sel)` from tests/lib.js before touching a control); the Board's toggles sit
    behind Options at every width (`lbOpt(p, sel)` in tests); em dashes in on-screen text became colons or full stops;
    "FOCUS" is "Focus".
- **24 Oct 2026 — FAST levels and learning gains on the student page** (conference.js, `FAST_MATH`, `fastTargets`).
  Croix sent the state cut-score chart (FAST Mathematics, grades 3 to 8, with the Level 1 and Level 2 subcategories)
  and asked for each student's last-year PM3, this year's PM1, and "what they need to get on PM2 and PM3 to reach a
  gain / the next level, to pass with a 3". His rule: "a gain is defined by moving to the next bucket up" (a Low
  Level 1 on the grade-6 test, 180, needs 191 on the grade-7 test, Mid Level 1). "The threes need to get a four for a
  gain. The fours need a five. The fives have to maintain their five." (The state chart also counts a Level 3 or 4
  with a higher score; Croix's rule is the one Tally shows.) The page's FAST section shows the two
  scores in their buckets (each on its own grade's table: last year's uses the report's PM3TestLevel, else the grade
  below) and a table of targets on this year's scale: the gain, then Level 2, Level 3 (on grade level; Croix, 24 Oct: "let's reframe it from passing", a 3 means on grade level), Level 4, Level 5,
  each marked reached when the latest window already got there, else "N more than PM1". The conference form's
  "From the gradebook" aside carries the gain line. The accelerated classes sit the grade-8 test, so their windows this
  year sit on the grade-8 table while last year's PM3 stays on grade 6 (`gradeNow = gradeLevel + 1` for `prep === 'acc'`).
- **24 Oct 2026 — Two printed reports per student.** Croix: "a highly organized, easy to read and understand, high
  concentration on data, report … two reports. One is FAST test data … The other is the print report from the individual
  pages, but I want it revamped for clarity, ease of use, and accountability … I will print for students every week."
  - **Weekly report** (`studentReportSection`, grades.js): header with a "Since the last report" strip (grade, missing
    work, IXL skills, each with its change), the grade with its categories beside a four-number scoreboard (missing,
    IXL at goal, tests and quizzes, retake), "Do this week" as a checklist of the quickest path's steps with a box and
    the grade after each, the retake line, IXL by unit with a bar, tests and quizzes in one line, "What would move the
    grade", and a pledge box (This week I will · Last week's plan done/partly/not yet · student, parent, date). One
    Letter page. Printing logs `sec.reportLog[norm(name)]` (date, grade, missing, ixl; last 12) so the next report can
    say what moved; a re-print the same day replaces that day's entry.
  - **FAST report** (`fastReportSection`, conference.js; the ⋯ menu's Student reports dialog and a FAST report button
    on the student page): cards (last year's PM3, each window this year, the gain target, Level 3), last year's scale
    and this year's scale drawn from the cut scores with the scores and targets marked, a sentence on what a gain means
    for this student, the targets table, every window, and a goal box (PM2, PM3, how I'll get there, signatures).
  - **Audit of the two reports (24 Oct, Croix: "Can you run an audit on them").** Found and fixed: a student with only
    last year's PM3 (missed PM1) had it shown as "PM3 this year" on this year's scale with no gain target; "this year"
    is now the newest school year in any FAST result in Tally (`fastYearNow`), last year the one before it. The scale a
    student is on this year comes from the class (accelerated sits the grade above), the report's tested-above-grade
    flag, and Focus's own achievement level for the window: the table whose cut scores reproduce that level wins. A
    score below a table's first cut is Low Level 1, not off the table. On the this-year scale, scores sit above the
    bands and targets below, equal values share one label and near ones take turns standing taller (the PM1, gain
    and Level 3 labels used to print on top of each other). When the gain is the Level 3 floor there is one card, one
    row and one mark ("Gain · grade level"). "PM1 already got there" adds "and PM3 is the one that counts, so hold it".
    Last year's scale with no prior is the grade below the student's grade, not below the test they sit now. Weekly:
    the log entry carries the quarter and the Focus and IXL export dates, the strip only moves from a report in the
    same quarter, and it says "Focus and IXL exports unchanged since then" when nothing was re-imported (otherwise
    every "same" is the export, not the student); the "goes into Focus" step is a note under the list, not a box the
    student can't tick; the log is written only for a report that opens; with names hidden every print (one, a class,
    FAST) asks first.
  - **Batches and the reminder (24 Oct, Croix).** "Make those dashed lines solid for the signatures and date": the
    signature lines in both reports are ruled lines. "One at a time is fine for the path towards a better grade": the
    checklist keeps aiming at the next letter. "Remind me to update if it's been too long before generating the weekly
    report": `staleExports` asks before a weekly print unless the Focus gradebook and the IXL export are both from today
    (first five days, then Croix: "tighter. Like Monday morning print should have a Monday morning grade and ixl
    updates"); with names hidden that is folded into the same one question. "Batches of reports by class … as well as by class average, so if
    I only wanted to print reports for my c, d, and f students": the Student reports dialog (⋯ on the class) is pick
    who (Everyone · Owe something · By grade, with A/B/C/D/F/No grade yet chips, C D F on by default; the choice is
    kept for the session in `reportWho`), then Weekly report or FAST report, each button counting its pages. The
    student page still prints one student's weekly or FAST report on its own.
  - **One Print button (24 Oct, Croix: "a bit awkward with the menus and titles of those things. Can you take a
    critical look at the way to pull up reports").** Printing was split between two ⋯ entries with "(print)" in their
    names ("Still owed (print)", "Student reports (print)"), each opening its own dialog, while the student page said
    "Weekly report". Now a visible **Print** button on the class bar opens one dialog, "Print · 1st Period": "One page
    per student" (who, then Weekly report / FAST report, each saying its pages and what it holds) and "IXL still owed"
    (slips, one list with initials, one list with full names). ⋯ keeps "What changed this week" and the unassigned
    units toggle. `openPrintMenu` (grades.js); `openStillOwed` stays for any other caller. The student page keeps its
    direct Weekly report and FAST report buttons: one tap there beats a menu.
  - **The FAST report is the student's page (24 Oct, Croix, from a print on his tablet).** "Get rid of the tests above
    grade pill, the mention of tally (that entire text actually), a gain counts for school grade, basically anything
    and everything that students don't know or need to worry about … fix the spacing in the my goal box … Math Grade 6
    FAST and Math Grade 8 FAST … a bit more thought into the overall design and language and layout." So: no flags, no
    footnote, no "school grade", no Tally; tests are named `fastTestName(g)` ("Math Grade 8 FAST", on-level 7th
    graders "Math Grade 7 FAST") on the cards, the scale headings, the gain sentence and the history; cards read
    Last year · PM3 / This year · PM1 / Your target · a gain / On grade level; "Your targets for PM2 and PM3"; "Every
    FAST so far" with one Level column (the subcategory); the goal box has taller lines, three for "How I'll get
    there", and room before the signatures. The weekly report's "check the roster in Tally" line is now "IXL is not
    linked to this report yet".
- **24 Oct 2026 — The weekly report, calmer.** Croix, of a print: "Super busy looking!" (the IXL skill lists) and
  "Get rid of the course grade lines at the bottom." IXL still owed is now one line per unit (bar, at goal, "1 below
  goal · 11 not started · nearest: <skill>"), the names stay in IXL where the student works down the unit; the
  checklist names two skills then "and N more"; the formula footnote is gone; the header is one line with the date
  and, small, the Focus and IXL export dates; the move table shows three missing assignments then "and N more".
  Then, with a mock-up: "see how much the borders and boxes complement the data and make it easier to understand",
  so the page is a form: a dark "Weekly progress report" badge under the class line, the name beside it, grey cards,
  every section a boxed panel with a dark header bar (Do this week darkest, with the retake line as its grey foot),
  the pledge box with the grey "Last week's plan" cell, and a signature box (student, date, parent or guardian,
  date). The on-screen Print button sits bottom-right now; it was covering the since-strip's corner on his tablet.
  Then: "listing out each ixl still owed is messy and needs a better solution … list them all out more neatly and put
  what the student currently has on it in parentheses next to the unit. If a student has zero put zero next to each
  one … you are not limited to one page per student." So IXL still owed is a full-width panel below the two columns:
  per unit a three-shade bar (at goal · started · not started, keyed once) and the count, then every owed skill in
  IXL's order, two columns, each with a box and the SmartScore in parentheses, (0) when not begun; skills at goal are
  not listed. A long unit may run onto a second page (`.u.long`); print colours are forced (`print-color-adjust`), or
  the dark bars printed blank. And: "a checklist … as a separate page at the end of the print so that I can hold them
  responsible for getting their progress report signed by parent and turned back in": a batch (two or more
  students) ends with `returnChecklist`, "Reports out and back": every student in the batch with grade, missing
  count, a box for handed out, a box for back signed, a date and a note column. One student's print has no such page.
  "Also give me some space to three whole punch the printed pages" (25 Oct): both reports print with a 1-inch left
  margin (`@page{margin:.45in .45in .45in 1in}`); the FAST page's "By topic" table sits under the history, full
  width, so it still fits one page at the narrower width.
  "A notice to trigger if a student is eligible for retake and could improve their grade … come into my howl time
  during Wednesday or Thursday and to notify the teacher they are supposed to be in that they are with me either
  verbally in person with that teacher or via focus message" (25 Oct): a black-headed "Retake this week" panel above
  Do this week when `retakeStatus` is ok and some assessment at full marks would raise the rounded grade; it names
  the assessment (or how many) and the grade it reaches, the HOWL time line with the teacher's name from Settings
  ("your math teacher" when blank), and three boxes: told my HOWL teacher, came Wednesday, came Thursday. The
  Do this week fallback no longer says "every assessment at full marks" when a retake is on the table.
- **25 Oct 2026 — Weekly report, three fixes from the printer.** Croix: "make the this week I will full lines, not
  split, also there are several occasions of it splitting that box across two pages, also that first report pill."
  The plan lines run the full width (three of them); the pledge box and the signature box travel together
  (`.pledgeWrap`, break-inside avoid) and now sit above the IXL list, so page 1 is the page that gets signed and the
  owed list is the back page; a first report carries no since-box at all (there is nothing to move from).
- **25 Oct 2026 — IXL Students Quickview PDF.** Croix: "it's gonna be big. I have pdfs with this data. Can you
  utilize it?" (Analytics → Students Quickview, printed: 79 pages for a class). What it adds over the Score Grid:
  effort (questions, minutes) and recency per student, and per skill the questions, time, start and current score,
  including skills outside the assigned units. `parseIxlQuickviewPdf` (students.js) on pdf.js text: a header line
  ("Hayden Sutter · 375 questions · 7 hr 3 min · Practiced 2 days ago") starts a student; rows match grade/code ·
  name · permanent ID · questions · time · from · to; "N Mastered N Proficient" closes it; the DATE RANGE end is the
  as-of day and "practiced N days ago" is counted back from it. Matched by IXL name (both spellings of first/last
  tried), kept as `sec.practice[norm(ixlName)]` (cleanPractice; held, merged, never on the Board). Shown: an IXL
  practice section on the student page (three cards, skills by time, "not in a unit" for extras), a line on the
  weekly report's IXL panel plus the minutes beside each owed skill (a (0) with 1 hr 23 min beside it is a student
  stuck, not idle), and an Overview item for students idle a week or more. Fixture:
  fixtures/make_ixl_quickview_pdf.py; tests/quickview.js. Not seen: the real PDF; the parser ignores non-ASCII glyphs
  (stars, arrows) and tolerates "8th" without a code, "<1 min", "1 hr 12 min" and blocks split across pages.
  Croix, after a real import: "The time spent is extremely hit or miss." Without the file, the row parser was
  loosened: it reads from the right (current score, start score if any, the time if any, the questions) and takes
  the three-character ID off the end of what is left, lines cluster within 4 units (the small grey ID can sit on its
  own baseline), and a row with no time keeps min null; the weekly report then shows the questions instead. A
  scrubbed text sample of one student's block from the real PDF is the next step. Then: "Don't worry about putting
  time in the progress report": the weekly report carries no Quickview data at all; it stays on the student page and
  the Overview's idle-a-week item.
- **25 Oct 2026 — FAST report: the percentile on this year's card, no history table.** Croix marked a print: "Show
  percentile" on the PM1 card, and "Repeated / Redundant" on "Every FAST so far" (the cards already carry each
  window's test, score, level and now percentile). The card reads "Math Grade 8 FAST · 53rd percentile · 2 higher
  than last year"; the table is gone and By topic follows the targets. Then "get rid of the on grade level card at the
  top. Not needed": the cards are last year, each window this year, and the gain target; Level 3 stays a targets row
  and a mark on the scale.
- **25 Oct 2026 — Signed reports, from his marked-up screenshot.** "Refresh button or clear": Clear the list (asks
  first) marks each student's latest report `cleared`; the list then reads "Cleared" until the next print; every
  report and its signed-back date stay on the student's page. "Not needed verbiage": the instructions are gone; the
  head reads "Week of Oct 26" and, in coral, "N reports still out". "Make this a week of, not a date printed": the
  Printed column is gone and the week is in the head (`weekOf`: that week's Monday; a Saturday or Sunday print
  belongs to the week ahead). "Link to student's contact section or a card that I can quick edit": the Home cell is a
  button ("Add a contact" when there is none) that opens a contact card in the list, saved straight to the student,
  with "Open <first name>'s page" to jump to the Family section.
- **25 Oct 2026 — FAST report cards and targets, from a marked print.** The card header names the test and window
  ("Math Grade 6 FAST PM3", "Math Grade 8 FAST PM1"); this year's score carries its change in brackets ("231 (−16)")
  and the "higher than last year" words are gone; the bottom line is the percentile alone. "What is the purpose of
  this? Maybe it could fill in their level within their current level. Like the graph below": the level pill is a
  small bar from that level's floor to the next cut, filled to the score, with the range at its right. "There is
  nothing higher than 5": the gain sentence drops "or higher" for Level 5. "This should not be a target because it's
  less than his PM3 level" (Level 2 for a Level 4 student) while Level 3, 4 and the gain are "good": target rows start
  at the lower of last year's level and Level 3, so Level 3 (on grade level) always stays.
  Then: "Switch learning gain and level 5 on the targets list": the gain row names the level first and "learning
  gain" beside it ("Level 5 learning gain", "Mid Level 1 learning gain"), like "Level 3 on grade level". "I really
  like the two bars … it's just tough to compare the two, being at two different levels … a line chart would be
  cool": the two scales share band widths (`fastBandWidths`, the average of the two tables' proportions) so each
  level sits at the same place on both bars and a score is placed by how far it is through its own level
  (`fastPos`); "Every window" (`fastLineChart`) plots last year's PM3 and this year's PM1, PM2, PM3 on a level axis
  (every level an equal height, Level 1 and 2 split into their subcategories), the gain target dashed, windows not
  yet taken marked "to come". It sits beside the targets; the page still fits one sheet (he said more pages are fine
  if they help). Then (25 Oct): "Instead of to come, put the date of the fast: pm2 is December 8, pm3 is in May"
  (`FAST_WHEN`); "Every window" became "Your FAST scores"; the "Last year and this year …" heading is gone (the two
  bar titles say which is which); the explanation follows his wording: "Hayden scored a 247 (Level 4) on last year's
  Math Grade 6 FAST. A learning gain this year means scoring a 263 (Level 5) or higher on the Math Grade 8 FAST.
  Hayden scored a 229 (Low Level 2) on the PM1. Hayden must increase by 34 points to achieve a gain."
  Then "I might've put Hayden's name in that text too many times": the name appears once ("On the PM1, the score was a
  229 (Low Level 2), so 34 more points are needed for a gain."). "Change last year and this year to 25/26 School Year
  and 26/27 School Year" (`syShort`): the bar titles, the sentence ("on the 25/26 Math Grade 6 FAST", "a learning gain
  in 26/27") and the chart's window labels. A mock-up with a dashed grade-7 bar between the two (an accelerated
  student's PM1 placed on the test they skipped) was sent for him to judge; he declined it: "7th grade math is behind
  them they need to focus on moving forward." Not built. The bar titles then became "2025/26 (6th Grade) · Math Grade 6
  FAST" and "2026/27 (7th Grade) · Math Grade 8 FAST" (the student's grade that year; "School Year" taken out at his
  word), and the sentence says "on the 2025/26 Math Grade 6 FAST", "a learning gain in 2026/27".
  "Remove the shading from the line chart. Leave it dotted maybe … remove the shading around the dot indicating topic
  level": the chart's level bands are dotted lines on white, and the By topic dots sit on white.
  The explanation, in his final words: "Hayden scored a 247 (Level 4) on the 25/26 Math Grade 6 FAST. A learning gain
  in 26/27 means scoring a 263 (Level 5) or higher on the Math Grade 8 FAST. On the PM1, Hayden scored a 229 (Low
  Level 2) and 34 more points are needed for a gain."
  A 244 then and a 244 now: the card keeps "(+0)" (he prefers it to "same"). "Scale the chart for the grade 8 test
  (grade 7 for the on level students) but don't include the fast level labels. Put pm3 from last year on the chart
  where it would lie on the 8th grade test … the 244 would remain level": `fastLineChart`'s y axis is this year's
  test's scale score; last year's PM3 sits at its own number; the level floors (Level 2 to 5) are dotted lines marked
  only by their scores; the gain target stays dashed. The bars above keep their lined-up levels.
- **25 Oct 2026 — Family: contacts, the contact log, signed reports.** Croix: "I thought it meant number of missing
  signed progress reports. I'd like that tracked somehow as well, conveniently for me. I can input it as I get them
  as a check mark or something. Then I can have a list of parents to contact. Can you also give me a space or a tab
  or something on the students page for parent contact information … email, phone number, relationship to student,
  contact log, notes about times I've had to contact that I can write in … to fortify my command center and make it
  easier for me to contact parents and log interactions." `sec.family[norm(name)] = { contacts, log }` (students.js:
  cleanFamily, familyOf, setFamily; hydrated, held, merged on a course import and emptiness-checked like stuNotes;
  never in a Board file, which lists its fields; hidden while names are hidden; not on Show student). The student
  page's Family section: contact cards (tap-to-call phone, mailto email, relationship from a datalist, a note), an
  inline add/edit form, a contact log (date, how, who, what) newest first, and the weekly reports printed for that
  student with a box per report; ticking it stamps `back` on that reportLog entry (kept by cleanReportLog). Class
  level: ⋯ → Signed reports (`openReturns`): every student's latest report, back or "N days out", the first contact
  beside each, still-out first, a tick per row, and Copy the still-out list. tests/family.js.
- **24 Oct 2026 — The state's score report PDF.** Croix: "I want to upload this report of their pm 1 data because it
  will fill in their percentiles as well as give more in depth detail of the standard sections broken down. I can
  only get it as a pdf, so I'd need tally to be able to get it and match it to the students names." The report is
  Cambium's "Score, Achievement and Points Earned on Grade N FAST Mathematics (PM1 2026-27) of All Rosters, by Student
  and Reporting Category": page 1 the Total table (Student · FLEID · Scale Score · Achievement Level · Percentile
  Rank, summary rows above the students), then one page per reporting category whose rows read Below / At/Near /
  Above the Standard. pdf.js 3.11 (vendor/, Apache-2.0, +1.4 MB; the worker is inert text started as a blob worker,
  so startup is unchanged; the CSP's script-src gained `blob:`) reads the text with positions; `parseFastItemsPdf`
  (conference.js) anchors each row on its FLEID, takes the name from the items left of it within a line's reach (names
  wrap), the values from the items right of it, and the category from the last header seen on the page. Students are
  matched by name (the FLEID is not a Focus ID; it is kept in testInfo and matches next time). `mergeTests` now merges a
  window's fields instead of replacing the record, so the Focus report's level, scale and above-grade flag stay and
  the PDF adds pct, grade and cats ({ "1. Number Sense…": below | near | above }, kept by cleanTests). `fastTargets`
  takes the test grade the PDF names. Shown as "By topic" on the student page (dots: coral below, sand near, turquoise
  above) and as a three-column table on the FAST report beside "Every FAST so far". Fixtures:
  fixtures/make_fast_items_pdf.py draws the report's shape with reportlab from the scrubbed roster (grade 7 and 8)
  with the answers in JSON; tests/fast-pdf.js. Not seen: the real PDF (Croix can't upload it); the parser tolerates
  split text items, "n/a", "<1", repeated headers and a table split across pages. If a real file fails, the fail toast
  says so and nothing changes.
- **25 Oct 2026 — Audit of the day's work.** Croix: "Can you run an audit and debugging and hardening on everything
  that we've done today. It's been a lot and might be messy." Three reviewers (weekly report and family; FAST report;
  the PDFs) on snapshots, then my own pass; every finding fixed with a check that fails on the code before it
  (`tests/audit-oct25.js`, 39 checks, plus quickview.js and grades.js). AUDIT_PLAN.md, "Third audit", lists them all.
  What changes how Tally behaves:
  - **The report log keeps one entry per school week** (`weekOf`: Monday; a weekend print belongs to the week ahead).
    A reprint or a second look the same week replaces that week's entry and keeps its "back, signed" tick (opening a
    report used to wipe it); a list cleared with Clear is not carried over. "Since the last report" moves from the
    last report of an earlier week, so a reprint shows the same box as the first print.
  - **Focus is dated by the file**: `gb.exportedAt` (the file's time on disk) before `importedAt`, in the report header,
    the reminder before printing and "unchanged since then" (now compared by that time, `gbAt` on the log entry).
    Friday's export brought in on Monday is Friday's numbers. The suites touch the fixtures' times at start.
  - The weekly report never says "Nothing missing" over missing work: when the IXL copy alone reaches the next letter
    it says so in one sentence and lists what is still missing. The tests tile counts an NHI as 0 (as the student
    page does) and says "N graded"; an NHI IXL column is one row in "What would move the grade", not two.
  - "Eligible … IXL at goal" names only the units the check looked at (those with an IXL column in the open
    gradebook): `retakeStatus().checked` and `retakeOkWhy`, on the report, the Retake tile, Show student and the chip.
    The conference strength "Every Unit N IXL skill finished" uses `unitDone` (all of the unit's skills at goal).
  - A batch prints even if one student's record is bad: that page says Tally could not make it and a toast names
    the student (weekly and FAST). A batch's Print bar says "Print one-sided so no sheet holds two students."
  - Family: up to 20 contacts (an eleventh used to vanish at the next load); Add contact hides at the cap.
  - IXL Quickview: rows are rebuilt from their pieces (a skill name or a time wrapped onto a second line in its cell,
    the other cells centred between), anchored on the grade cell; a header that can't be read joins its rows to no one
    and the toast counts them; the same student's header again on the next page continues the list; "Practiced Oct
    3" and "2 weeks ago" read; accents in names are kept (the old ASCII filter turned "José" into "Jos").
    Fixture `ixl_quickview_hard.pdf` (`make_ixl_quickview_pdf.py --hard`) draws all of that.
  - Practice is stored as four numbers per skill (`{ ID: [questions, minutes, from, to] }`); a skill's name is kept
    once per class under `practice['#names']`, and only for skills the class's export doesn't list. A save in the
    first format loads. "Not practiced in a week" counts to the Quickview's date, not today.
  - pdf.js is inert text until the first PDF (the library too, not just the worker), under the ids `tallyPdfLib` and
    `tallyPdfWorker`; one worker serves every PDF of the session. A PDF dropped on the window is read; a PDF-only
    import leaves the screen where it was and adds its line to the Overview's import lines.
  - FAST: the state's split category tables keep their category on a page without a header; the FLEID survives a
    Focus re-import; last year's PM3 from the Seating Chart stays beside this year's windows; a newest year holding
    only PM3s is last year; the test grade is the newest window's; an accelerated grade-8 class stays on the
    grade-8 table; a level pill ends one below the next level (239–253); close scores share one mark with a line
    per window; "1 more point is needed"; the chart's gain label sits in the right margin and a skipped window
    reads "missed"; the page still fits one sheet with every window and four topics.
  Open for Croix: should the FAST window dates (PM2 Dec 8, PM3 May) live in Settings? (He prints two-sided: built,
  see the next entry.)
- **25 Oct 2026 — Two-sided printing, and every class in one print.** Croix: "I do print 2 sided. Id also like a way
  to print all classes in one go." Two-sided printing put the next student's report on the back of a one-page report,
  so a sheet went home with two students on it. Chrome ignores `break-before: right` (tested: it adds no blank page),
  so a print page set for two-sided lays itself out when it opens (`PAGER_JS`, `DUPLEX_CSS` in grades.js): each
  `body > section` (a report, a checklist, a slip, a class list) is poured into page-sized boxes (940 px of the 969.6
  a Letter page holds inside its .45in margins); a long IXL list splits between units and then between skills
  (`data-items` marks what may split, `data-keep` what stays in the frame), its header carried over with
  "(continued)"; the checklist splits between rows with its header repeated; a section that ends on a front gets a
  blank back unless it is the last. Every box is shorter than the page, so the boxes are exactly the printed pages
  (checked against the PDF). `@page :left` mirrors the margin, so the punch holes stay clear on the backs (PDF: front
  text at 72 pt, back at 39 pt). Print waits for the layout (the page's `print()` is wrapped), and a layout error falls
  back to the browser's own page breaks. Two-sided is on unless unticked in Print (`settings.duplex`); one-sided keeps
  the browser's page breaks and says to print one-sided. The Print bar says which: "Print two-sided: each student
  starts on a new sheet." The print menu has "This class | All classes": weekly reports for every class (each class's
  reports, then its own "Reports out and back" page), FAST reports for every class, slips for every student (each with
  its class and export date at the top, since a slip no longer sits under a class heading) and a list per class.
  Before printing every class, old exports are named once each with their classes ("… (every class)", "… (2nd
  Period)"). The buttons count students ("46 students, 2 classes"), not pages. 138 reports lay out in under 3 s.
  `tests/print-duplex.js`.
- **25 Oct 2026 — The weekly report after a second review.** Croix had another agent review a printed report and asked
  what I thought; I agreed with five points and disagreed with the rest (its ">100% A" was the arrow in "→ 100% A";
  the grade math it wanted audited is how Tally already works, checked against Focus's Grade column). His answers:
  "79.5 rounds to 80 a B" (Tally's assumption, confirmed) and "They can retake multiple" (so a retake is offered while
  it can still raise the grade). Then: "Implement all of the things you say it got right. I agree the bars are dark …
  the last week's plan box … is taking up way too much space. Also, can you move missing assignments and ixls on the
  back page. Remove the your smartscore in parentheses line." Built:
  - **One panel for what to do.** The separate "Retake this week" box is gone; the retake is part of "Do this week".
    When the plan's way to the next letter is a retake, its step gives the score to aim for and a full score second
    ("score at least 22 / 30 · a full score: 100% A"); "once everything above is done" only when something is above
    it. When a retake isn't needed for the next letter but would still raise the grade (an A already, or the IXL copy
    reaches the letter), one line says what it would do ("Retake X: 26/30 or better takes your grade to 95% A; a full
    score, 98% A"). Eligible students get the HOWL lines under it with the dates of the coming Wednesday and Thursday
    (next week's once Wednesday has passed), "Need another time? Tell Mr. Shaffer", and four boxes: told my HOWL
    teacher, came Wednesday, came Thursday, need another time. Not yet eligible: "Retakes: not yet. To retake: …".
  - **Three tiles:** Missing assignments, IXL at goal, Retake. The tests-and-quizzes figure heads its own panel
    ("78% overall · NHI counts as 0").
  - **Light header bars** (#e8e8e8, black text; "Do this week" #d9d9d9 with a heavier border) and an outlined title.
  - **The plan box:** "This week I will" on full-width lines; "Last week's plan ☐ done ☐ partly ☐ not yet" on one line,
    only when the student had a report the week before ("My plan from Oct 10" when the last one was older).
  - **The since strip** sits under the header, so the student's name keeps one line.
  - **The back (page 2):** every missing assignment with a box, its points and due date and what turning it in does
    (biggest first; an NHI IXL column says "do the IXL skills"), then the IXL still owed ("goal SmartScore 67", the
    caption about the parentheses gone). The front's "What would move the grade" sums the missing work in one line.
    Two-sided: the page layout starts the back on a new box (`data-newpage`); one-sided: CSS breaks before it.
  `tests/weekly-layout.js` (14 checks, all failing on the build before).
- **25 Oct 2026 — Signatures at the foot of the front; the next test on the front.** Croix: "Can you take the
  signatures out of the box, move it to the bottom, and give more space." Then, with the "All test dates" lists from
  mrshaffer.org/a7 and /m7: "Can you use the space on the front to add in a test reminder of when the next scheduled
  test is. Give me an option in settings to update them if I need to later." Built:
  - **Signatures:** no box; two rows, "Student signature ___ Date ___" and "Parent or guardian signature ___ Date ___",
    labels under 30 px lines (each signature line about 5 in wide; the four used to share one boxed row). Their own
    block after the plan box, marked `data-bottom`: the page layout keeps their height free on the report's first page
    while the rest is laid out, then sets them at its foot (moved down with `position: relative`, so nothing else
    moves). A front too full for everything sends what doesn't fit to page 2 and keeps the signatures on the front;
    `data-newpage` (the back) now starts a new page only from the first page, so that overflow and the back share
    page 2 rather than leaving a page with one panel on it.
  - **One-sided printing is laid out too** (it kept the browser's own breaks before): the same page boxes, with no blank
    backs and the punch margin on the left of every page (`PAGED_CSS` always; `DUPLEX_CSS` is now only `@page :left`
    and the mirrored preview). So the signatures sit at the foot in both modes, and what the window shows is what prints.
  - **Test dates:** `state.testDates[prep]`, a list of `{ unit, title, from, to }` (`to` only for a test over more than
    one day; on-level tests are two days). A new Tally, or a save from before, starts from the 2026-27 lists he sent
    (`TEST_DATES` in quarters.js: A7 13 tests from Unit 3 on Oct 15 to Unit 17 on Apr 15, "Units 8–9" and "Units 15–16"
    as one test each; M7 11 tests from Unit 3 on Sep 24–25 to Unit 13 on Apr 27–28). An emptied list stays empty.
    Cleaned on load: days must be real days, a last day only after the first, empty rows dropped.
  - **On the report:** a "Next test" panel under "Tests & quizzes" (the left column had room beside "What would move
    the grade"): the day ("Monday, Oct 26"; "Monday, Nov 2 and Tuesday, Nov 3" for two days) and the unit with its name
    (a blank name takes the IXL unit's: A7's Units 7 to 17 have none on his page). The next test is the first whose
    last day is today or later, so a report printed on Sunday for Monday names Monday's test. No test ahead: no panel.
    A line under it on the unit's IXL ("All Unit 4 IXL skills are due by the test. You have 3 of 6 at goal.") shipped
    and went the same evening: "Get rid of the all ixl skills line in the next test box."
  - **Settings → Course → Test dates:** the next test in a line, and a Test dates list for each course (Accelerated |
    On-level): unit, name, day, last day, a × per row with Undo, "Add a test". Changes are kept as they are made, like
    the quarter dates; Done goes back to Settings. Past tests are grey; the one the report prints is marked.
  - The tests move when his plan moves (the plan engine pushes tests to the next allowed day): these dates are Tally's
    own copy, changed by hand. Reading them from the plan where Tally is opened from mrshaffer.org is a later option.
  `tests/test-dates.js` (33 checks); `print-duplex.js` and `weekly-layout.js` updated for one-sided layout.
- **25 Oct 2026 — The tests box in rows; "Do this week" alone.** Croix, looking at the front: "Get rid of the all ixl
  skills line in the next test box. Can you make the test assessment box more organized. Get rid of the quickest way
  to a b title." "Tests & quizzes" was one run-on line ("Unit 1 Assessment 10/21 48% · Unit 1 Notebook Check …"); it is
  a table now, one row per assessment in Focus's order (newest first): the name, the score, the percent, the numbers
  right-aligned in their own columns, a quiz not handed in "NHI, 0%". The header keeps "51% overall · NHI counts as
  0". The main panel's title is "Do this week" (": the quickest way to a B" is gone; the line under it still says
  "These steps take the grade from 76% to 93% A"). The student page and Show student keep their "Quickest way to"
  heading. The Next test panel is the day and the unit. Checks in `weekly-layout.js` and `test-dates.js`.
- **25 Oct 2026 — Reminders that clear.** Croix, with two Overview screenshots: "I can't make these notifications go
  away about the no grade column. I've set the assignments. So I don't know what else it wants from me. Same with the
  one student has not practiced ixl notification." Both lines had nothing that could end them:
  - **"Gradebook has no Grade column: categories are guesses"** showed whenever the export had no Grade column, however
    the categories had been set (his Q2 exports have none). Now a category has a fifth standing, `how: 'ok'`: Tally's
    guess, checked by the teacher. Unlike `user` it stays free, so a later export with a Grade column can still prove
    or move it (`fitCategories` locks only `user`; checked in `tests/reminders-clear.js`). The import's question marks
    what it showed as checked on "Looks right" / "Save n changes" (a changed row is still `user`); "Decide later"
    leaves them guesses. `catGuesses(sec)` lists the open quarter's unchecked guesses; only those raise anything: the
    Overview says "check 2 categories: the gradebook has no Grade column" (one line per course), and the Grades page
    says "2 categories are Tally's guesses from their names: this export has no Grade column to check them against.
    Change any that are wrong under Assignments." with **These are right** (checks them, with Undo). The Assignments
    list says "Checked by you". A new assignment in a later export is a new guess, so the line comes back for that one.
  - **"1 student has not practiced IXL in a week or more"** named no one and led to the class grid, which doesn't show
    practice. It names the students now, up to three ("Logan Easton has not practiced IXL since Oct 12 (Quickview of
    Oct 24)"; initials when names are hidden), one student's line opens their page at IXL practice, and an × dismisses
    it until a newer Quickview finds someone idle (`state.dismissed`, keyed by class, Quickview day and a hash of who,
    so no name is stored; the newest 100 kept). Undo in the toast.
  `tests/reminders-clear.js` (20 checks); `grades.js` updated (the import's answered question leaves nothing to check).
- **31 Oct 2026 — An NHI IXL column is missing work.** Croix: "it says no missing assignments, when ixl is missing. If
  ixl is missing, they have a missing assignment." The tile and the back already counted it; "Do this week" didn't:
  its words came from the non-IXL missing list, so a student with only an IXL column NHI read "Nothing missing".
  Now: "Still missing: Unit 2 IXL. Do the Unit 2 IXL skills this week." (with other work: "Turn them in and do the
  IXL skills"); with no IXL link the plan lists the column whole ("Do the Unit 2 IXL skills · 17 pts"), since Tally
  can't name its skills; when the student has every skill done and Focus just hasn't been updated, the copy note
  ("Your Unit 2 IXL points go into Focus at the next grade update") stands alone and nothing says "nothing missing".
  Retake eligibility is unchanged: an IXL column is judged by its skills. Check in `tests/weekly-layout.js`.
- **31 Oct 2026 — Four things from a review Croix passed on** ("You don't have to follow this review … think about what
  we can change for the better"; then "All 4 do it"). I took four of its fourteen sections and pushed back on the rest
  in the chat (the grade audit, the dates, the week-over-week strip and the conditional panels were already built; the
  per-student "interpretation" paragraph would read as canned and be wrong often enough to cost trust).
  - **Retake tile:** "None · none needed: every assessment at full marks" when no scored assessment is below full
    marks (it said "Not yet" over IXL owed, which read as a warning to students with nothing to retake). The
    "Retakes: not yet…" line in Do this week goes with it; Eligible / Not yet are unchanged for everyone else.
  - **"Start here" on the back:** the three started skills closest to goal across the open units, each with its score
    and the points to goal, at the top of the IXL list (`data-keep`, so it stays with the header). The list keeps
    IXL's order.
  - **The plan box:** "My plan this week · pick a step from Do this week or Start here on the back", then My goal /
    My first step / I will have it done by ___ ☐ in class ☐ at home ☐ during HOWL, and the last plan's check as before.
  - **A line for the family** above the signatures: "Talk about it together: what is going well in math, and what is
    the first step this week? Questions? Message Mr. Shaffer in Focus."
  The signatures and plan box were tightened a little so a three-step front still fits on one page. Checks in
  `tests/weekly-layout.js` (22).
- **31 Oct 2026 — From a Gemini draft Croix passed on** ("See if it has any worth"), the parts worth keeping: "Start
  here" skips skills at 0 (a zero is no head start) and lists one per line with the points to goal in a black tag;
  the at goal / started / not yet key sits in the IXL header, not on a line of its own; dotted leaders join a skill
  to its score across the two columns, with a rule between them; unit headers are lightly shaded; the plan box's
  where-boxes stay with their words; the last plan's line has a dashed rule above it; a missing IXL row says "do
  the IXL skills, listed below". Left out: "—" for an unstarted skill (Croix asked for zeros, 24 Oct), a shaded
  checkbox for a started skill (reads as half-ticked), grey pills on the "→ 93%" figures, equal-height side-by-side
  panels (an empty tall box), smaller skill type.
- **3 Nov 2026 — Ten things that confused, read as a student or parent would.** Croix: "Run the report with some fake
  names and missing ixls. Take a look at it closely. Tell me if there's anything confusing or difficult to understand
  from a student or parents point of view"; then "Fix all ten". Seven synthetic students (an IXL column NHI with the
  skills done, part done, not linked; a quiz missing; two IXL columns missing).
  1. **One baseline.** When IXL had points Focus didn't, the plan counted them and the table beside it didn't ("Turn in
     the quiz → 86%" in one, "→ 82% B" in the other). Now every projection (plan, What would move the grade, next
     assessment, retakes, each missing assignment on the back) starts from the grade with those points in. The big
     grade stays Focus's, with "96% A once your IXL is in Focus" beside it, "(96% with IXL)" in the since strip, and
     "Do this week" opens "Your IXL points go into Focus at the next grade update: Unit 3 IXL (all 17 points) → 96% A."
     `pendingCopies()` is the one list (it also stops a no-op copy when Focus already has a column in full);
     `quickestPath(…, { fromCopies: true })` plans from it for the report only (the teacher's pages keep the copy as
     step one). Retake eligibility counts IXL points enough for full credit as full credit, so copying them changes
     nothing on the page but the grade at the top. Before printing, the question names those students.
  2. **One missing count.** The tile counted every NHI, "Still missing" left out a done IXL column, the retake line
     left out every IXL column. `owedWork()`: NHI work, less an IXL column whose skills are all at goal in IXL (that one
     is done; the tile says "Unit 3 IXL done, not in Focus yet", the back notes it without a box). The tile, the
     since strip, the back's header, the log (so next week's strip) and "Reports out and back" all use it. This keeps
     Croix's 31 Oct rule: an IXL column with skills still to do is a missing assignment.
  3. **"listed below" only over a list:** "do the skills listed below", "6 of 17 points so far: the rest are below",
     "do the skills in IXL" (no IXL link), or the done note.
  4. **A part-done column says so:** "Unit 3 IXL (1 of 17 points so far)", here and in the table ("6 of 17 so far").
  5. **"Make up"** a quiz or test (`looksLikeTest`), "made up → 86% B"; worksheets are still turned in.
  6. **The family's words:** "skills in Units 2 and 3" (not "assigned units"), "not on this report" and "Your IXL
     skills aren't on this report. Ask Mr. Shaffer which ones are still owed." (not "not linked"); the retake line
     names what is needed ("To retake: turn in Whiteboard Practice Week 10/19 and Unit 2 Notebook Check, and finish 18
     IXL skills in Unit 3"; "all 5 missing assignments" when the tile counts the same five); "ask Mr. Shaffer to check
     your IXL" replaces "check your IXL account with your teacher" (also on Show student). Before printing, the students
     not matched to an IXL account are named ("No IXL account" on the roster is an answer, not listed).
  7. **IXL's skill ID** after each owed skill and in Start here ("ZE9", "6T7": two skills are both "Evaluate expressions
     using properties of exponents"); the header says "codes are IXL skill IDs".
  8. **The next assessment** is one row across the table; two missing read "Both missing assignments turned in"; with
     an IXL column on the tile too, "Every missing assignment but Unit 3 IXL turned in".
  9. **Start here** only within 15 of goal ("23 from goal" is no head start).
  10. **The other retakes by name** ("Unit 2 Vocab Retake Quiz can be retaken too"); the plan box points only at what
     the page has ("Start here" on the back, the lists on the back, or Do this week alone).
  Room on the front: the IXL line is one line, the with-IXL grade sits beside the big grade, so the plan box stays on
  the front (the 5-missing student in `weekly-layout.js` had under 17 px to spare before; its main panel is now 16 px
  shorter than it was). New suite `tests/review-nov3.js` (20 checks; 17 fail on the build before); `weekly-layout.js`
  (23), `audit-oct25.js` and `grades.js` updated for the new words, `round6.js` for the next-assessment row (compared
  from the same baseline), `whatif-audit.js` with its Unit 1 set up for Focus (two skills short are short under either
  rule). The print menu's "Owe work" counts missing work the same way.
- **3 Nov 2026 — Sync: "Suggest one" never offers a passphrase Tally would refuse.** Found while checking the weekly
  report fixes: the full suite failed once on "orchard avocado speak speak put". The five words were drawn with
  replacement, so about one suggestion in 200 repeated a word or ran under 24 characters, and the strength check refused
  Tally's own suggestion. It now draws five different words that pass the same check. `tests/sync.js` +1 (3000 draws).
- **4 Nov 2026 — The Data Lab for the room.** Croix: "I love the tab where I can show the students the comparison
  between classes of stuff done", and five asks:
  1. **Full screen, the screen kept on** ("a full screen mode that request chrome to stay on and not black out"). A
     Full screen button on the board (Race and Data Lab) calls `requestFullscreen({ navigationUI: 'hide' })` and asks for
     a screen wake lock (`navigator.wakeLock.request('screen')`). Chrome lets the lock go whenever the tab is hidden, so
     it is asked for again when the board is back in view (`visibilitychange`). Both end together: the button, Esc, or
     Hold to exit. In full screen the bar fades after 3½ still seconds (not while Options is open or a menu has focus)
     and comes back with any touch, click or key; the room kept for it at the bottom drops from 96 to 28 px. A refused
     lock (battery saver, a policy) still gives full screen. The lock holds only while Chrome shows the page: the panel's
     own power settings still apply. `lbFull`, `lbWake`, `lbFullSync`, `lbPoke`; `body.lbFull`, `body.lbShowTools`.
  2. **Bigger pies** ("my favorite of the comparisons but it views as kinda small on the board"). Circle graphs are a
     grid of pies (`chartPie`: no key inside) under one shared key, each card with its counts beside the pie ("6–11: 3"),
     1, 2 or 3 across (4 as 2×2, 5–6 as 3×2, more 4 across), each as tall as its share of the screen allows. At
     1920×1080 with five classes a pie is 233 px across; the circle graphs it replaces drew 92. Two classes: 412.
  3. **IXL and a test** (Show as; his example: Unit 3 IXL and the Unit 3 assessment "on a line chart"). Students are
     grouped by how much of the unit they have at goal (four ranges, a quarter of the unit each, in skills: "0–5 …
     18–23" of 23), and each point is that group's average on the test, so the line climbs when more IXL goes with
     higher scores. A point stands for 3 or more students (`CORR_MIN`): no one's score is on the board, as with every
     Focus set there. r is worked out over every student with both (8 or more) and said in words ("no clear
     relationship", "a moderate tendency for students with more of the IXL at goal to score higher"). One line per
     class with the course dashed, the course alone, or a class beside the course (both r's). Two pickers: the unit (in
     Focus / not yet) and the test; a new unit brings its own test (an assessment, test or exam first, then a quiz); a
     unit with no test in Focus yet is set beside the course grade. One course at a time, remembered per course
     (`labCorr`). A scatter of single students stays on the Grades screen, for the teacher.
  4. **Compare** ("all of a7 or all of m7 compared to a specific class"): one course: Each class · All accelerated
     together · "3rd Period vs all accelerated"; Both: Each course · Each class · a class vs all of the other course.
     Every graph follows it: box and dot plots (the course row stacks its dots on its own, so the class's stay
     readable), histograms and bars in percent of each row's students when the rows differ in size, pies, class
     averages, the line graph (a course's line takes each class as of its latest import on or before the day) and IXL
     and a test. `labCmp` per course, `labRows` for Both (now also `vs:<key>`); a class that is gone, or a bad value in a
     file, reads as each class. A class too small to draw (under 5) now keeps its place, in its course's group and
     beside the course it is compared with, instead of moving to the end.
  5. **IXL units not in Focus yet** ("students should be finished with their unit 5 ixls by Thurs in a7 but I don't
     have it in the grade book yet"). The data list groups IXL units as "in Focus" (the gradebook has its column,
     `gbUnitFor`) and "not in Focus yet". Both are Tally's own count, so both work in every graph. A single unit now has
     a line graph: each class's average share of the unit at goal at each IXL import, from the history snapshots
     (`pu`, `ua`), so Unit 5 shows its week before its column is in Focus.
  Also: line graphs on the board are taller (380 of 900, 300 on a phone); IXL and a test says "IXL as of Sep 26,
  Focus as of Nov 4" when the two imports are from different days; two thin slices meeting at the top or bottom of a
  pie (an A and an F) have their labels moved apart. New suite `tests/lab-board.js` (89 checks, every number recounted
  from the raw state; on the previous build it fails at the first new feature it reaches). `colors.js`,
  `lab-average.js`, `command-center.js`, `plain.js` and `gradebook-import.js` follow the pie grid and the longer Show as
  list.
- **4 Nov 2026 — The Data Lab hardened.** Croix: "Can you harden it and check for bugs and fringe cases." An independent
  review and probes in the browser found these; each is fixed and checked (AUDIT_PLAN.md, "The Data Lab hardened"):
  - **Privacy, a whole course beside its classes.** A course row of Focus scores now counts only the classes shown on
    their own (5 or more scores). Before, one make-up score in 5th Period was the course's F count minus the classes',
    and "5th Period vs all accelerated" showed both. The same rule for each course in Both, and on a line over time.
  - **Privacy, IXL and a test.** A point needs 5 students (was 3), as every Focus number on the board does. The course's
    point at a range is left off when the students no class line shows there number 1 to 4, in every view alike, and
    the caption says so ("Left off the course's line: 0–5").
  - **Privacy, a Focus line over time.** A class's point needs 5 scores that day, and the course's point counts only the
    classes that have one. A gradebook import now keeps each assignment's count (`n` in `gradeHistory`); older imports
    count the students not marked missing.
  - **The wake lock.** Entering full screen signals twice, so two locks were asked for and one was never let go; Exit
    before Chrome answered kept one. Now one request at a time, and a lock that arrives after full screen ended is let
    go at once (`lbWant`, `lbLockAsk`).
  - **The bar.** Options left open, then IXL and a test (no Options there) or the Race, kept the bar up for good.
    Options closes when its button is gone; a menu holding the focus lets the bar go after 20 still seconds.
  - **Stuck choices.** One class left in a course reads as each class (the Compare menu is gone, so a saved "vs"
    could not be undone). "vs:__proto__" in a file crashed the board; keys are checked before use. A renamed file's
    class key (spaces, dots) now survives a reload. A class with nothing for the data set shows "No scores for this yet"
    in its place instead of the rows falling back to each class under a subtitle naming it.
  - **A Board save.** No IXL and a test there (its Focus columns are shuffled one by one, so no student's IXL sits beside
    their test; it said "No student has both" instead); the Compare choice now travels in it.
  - **The saved Data Lab page** drew a dot per student for a Focus assignment in Both (the dots followed the wrong
    pick). `labMarkup` turns them off itself now.
  - **Math.** A skill's pie counts at goal by each class's own goal, and the key says "each class's goal" when they
    differ. The same assignment out of different totals in different classes is shown in percent. A unit of 1 or 2
    skills gets one range per count (it read "0, 1, 1, 2"). Extra credit over 100% raises the axis. "Unit 3 Pretest" or
    a retake is never taken for the unit's test.
  - **Layout.** The pie grid fills the board under the heading: its rows share the height left and each pie takes what
    its card leaves, so stats under the pies, ten classes by course or a two-line bar no longer overflow (the room kept
    for the bar is measured, `--barH`). Five across put the counts under each pie; a phone shows one pie across at full
    width (the board's 62vw cap on a circle graph had left it 242 px); a tablet on its end two across. With no gradebook
    in Tally the units are one plain group.
  New suite `tests/lab-hardening.js` (40 checks; 35 fail on the build before). `tests/lab-board.js` (91) recounts IXL
  and a test by the new rules, with 3rd Period's Unit 1 split so a class line exists and the course's 0–5 point is
  left off.
- **7 Nov 2026 — The shell: one spine (phase 1 of the navigation redesign).** Croix: "Moving from menu to menu is clunky.
  The information is great, but somewhat unorganized. It's difficult to tell sometimes how to navigate or find
  something." Mockups on the canvas "Tally navigation redesign" (Direction A, his pick); five phases, each shipped on
  its own: 1 the shell, 2 one Actions menu and one Attention inbox, 3 students inside the class and the ⋯ menu folded
  into the rail, 4 Reports and Settings as pages, 5 the finder (⌘K). The phone layout is a later round.
  Phase 1: Tally → a class → a tab.
  - **The rail** (`#rail`, `renderRail`): All classes, then every class under its course (Accelerated, On-level) with
    how many things it has to fix, and at its foot the Board (`#btnLb`), Settings, the Guide and Full save with its age.
    `#btnHome` is All classes; class items are `.rc[data-k]`. The three top tabs and the pill row are gone; the header
    keeps search (first now), the names switch, the ⋯ menu and Import. The wordmark moves to the rail.
  - **The class header** (`#chead`, `renderChead`): the class's name, course and dates, then one tab strip every class
    has: Grid (`#openGrid`, with the to-fix count), Grades, Students, Seating, Reports. All classes has Overview,
    Students (`#btnStudents`), Reports. Grades and Seating are tabs, not sub-pages: their bars lose the "‹ class" crumb.
    Each tab's own controls sit on the tab row (`#bar` inside `.tabrow`); a unit's and a student's bar, which carry a
    crumb and a name, get a row of their own (`#bar.own`). Reports opens the print menu for the class, or for every
    class from All classes, until phase 4 makes it a page.
  - **Students** is per class: `stuClass` is the class whose tab is open (no Class menu, no Class column, A–Z instead of
    By class); All classes › Students is every class. A student stays under the class's Students tab with Prev/Next.
  - **Layout:** `body.has` is a grid, the rail sticky down the left (232 px; 196 under 1100 px). A short window
    (≤ 680 px tall) scrolls as one page rather than squeezing the grid to a sliver under the bar and the notices. On
    a phone the rail is a strip of classes under the header, with Board/Settings/Guide/Full save on a second line;
    the bottom tab bar is gone.
  New suite `tests/shell.js` (30 checks). `header.js` rewritten for the rail; `contract.js` lowers the unit view's row
  minimums by two (the class header's two rows); `ahead`, `board-file`, `grid`, `phone`, `round5`, `round6`,
  `reminders-lab-guide`, `settings`, `students-quarters`, `contract` and the suites that pressed `#btnStudents` or
  `#back` from Grades or Seating follow the new places.
- **7 Nov 2026 — Phase 2: one Actions menu per class, one Attention inbox.**
  - **Actions** (`#actBtn`, on the class header): Copy <the unit being worked in> to Focus (with when it was last
    copied), What changed this week, Signed reports, Print…, Close Quarter N / Quarters, Board save, Class settings.
    All classes: Quarters, Board save, Full save, Settings. The grid bar keeps Working in (and Show/Hide unassigned
    units); its Print button and ⋯ menu are gone. The old ids (`btnPrint`, `mDigest`, `mReturns`) live in the menu;
    `tests/lib.js` has `act(p, sel)`.
  - **The inbox:** `attentionItems` now carries, per item, `detail` (the fuller sentence, names when they show) and
    `act` (the button that fixes it: roster, import, gbroster). The class page's notice band is gone; `renderNotices`
    draws the same items as a list (`#nAtt`, warnings first, each with its fix: Fix roster, Import, Use the gradebook's
    list, Grades, Open, Settings, dismiss). It opens from the count in the bar (`#nToggle`, "2 to fix · 1 note"), is
    open in Details view or when the grid has nothing to show. The Overview's list and the rail's All classes count
    are the same count (`fixCount`: one line per cause across classes, a quarter past its end, a full browser);
    each class on the rail shows its own warnings. Two notices only the band had (the loose-match names, a roster older
    than the export) are items now; the "Focus matches Tally" line is gone (the unit badges say it).
  `tests/shell.js` +11 (41); `command-center`, `grid`, `hardening`, `family`, `plain`, `round6` and the suites that
  pressed Print or ⋯ follow.
- **7 Nov 2026 — Phase 3: the ⋯ menu folded into the rail.** The header's ⋯ menu (Details view, Settings, Guide, Full
  save, Board save, Sync) is gone. The rail's foot holds Board, Details view (a switch), Sync where it exists
  (`renderRail` draws `#btnSync` once `SY.ready`; `syncBoot` redraws the rail), Settings, Guide and Full save with its
  age; Board save is in Actions. The ids stayed (`btnDetails`, `btnSettings`, `btnGuide`, `btnFullSave`), so the suites
  press them where they are; `more(p, sel)` in `tests/lib.js` just clicks (Board save through Actions). The header is
  search, the names switch and Import. `syncUI` no longer needs the button to be on the page (an empty Tally's "Turn on
  sync" showed only because the old menu always had one). Students inside the class was phase 1's work; nothing more
  to fold.
- **7 Nov 2026 — Phase 4: Reports and Settings are pages, not dialogs.**
  - **Reports** (`view.mode === 'reports'`, `renderReportsPage` in grades.js): the Reports tab of a class, and of All
    classes (`view.all`). Three cards: Print (what the Print dialog offered: who, Weekly and FAST, the IXL still owed,
    two-sided; a class's page keeps the `#rpScope` toggle for printing every class), Reports out and back (the
    signed-reports list that was behind ⋯, now `returnsHtml` / `wireReturns` in students.js; All classes shows one line
    per class with the way to its list), and Also (What changed this week, Board save, Save the Race / Data Lab page).
    `openPrintMenu(s, all)` and `openReturns(s)` keep their names and now open the page (every caller and `openStudentReports`
    still work); Print… and Signed reports left the Actions menu. A print re-renders the page so the list shows it.
  - **Settings** (`view.mode === 'settings'`, `renderSettingsPage` in app.js): a page under the class header, the bar's
    own row carrying ‹ Back, "Settings" and the four tabs (`#stabs`: Class · Course · Tally · Files). The rail is the
    class picker (`#setClass` is gone): tapping a class on the rail while in Settings opens that class's; All classes ›
    Settings has Classes (each class under its course, with the way to its Settings and its course's), Tally and Files.
    `openSettings(key, tab)` navigates; `settingsBack` remembers the page that was open, and Cancel, Escape, Save and
    ‹ Back return to it (after moving to another class on the rail, to that class's grid). The ids of every control stayed
    (`#mSave`, `#mCancel`, `#thr`, `#roster`, …). Leaving with unsaved edits asks first: `pageGuard` is checked by `nav()`,
    which every rail button, tab, the search box and All classes go through; Cancel and Escape ask only about a pasted
    roster, as the dialog did.
  - The Guide describes the rail, the tabs, Actions, Reports and Settings. `tests/shell.js` +6 (47); `tests/settings.js` rewritten for the page
    (38); `header`, `shell`, `print-duplex`, `family`, `command-center`, `grid`, `best-score-and-receipts` and the suites
    that pressed Print or Signed reports follow (`act(p, '#btnPrint')` → `p.click('#openReports')`).
- **7 Nov 2026 — Phase 5: the finder.** The search box is also the way anywhere (`finderItems` / `finderShow` in
  app.js, `#finder` under the box in app.html): students (this class first, then every class; none while names are
  hidden), classes, the class's units, pages (Overview, Grid, Grades, Students, Seating, Reports, Settings, Board,
  Guide) and actions (Quarters / Close Qn, Copy the unit to Focus, What changed this week, Signed reports, Test dates,
  Board save, Full save, Import, Show/Hide names, Details view, Sync). Ctrl+K / ⌘K puts the cursor in the box; nothing
  typed lists pages and actions; a label that begins with what was typed comes first; Enter takes the selected row,
  arrows move, Escape closes. Matching keeps digits (`fnorm`; `norm()` drops them, so "unit 5" needs its own). Typing no
  longer moves pages: the grid and the Students list still filter their rows, every other page stays put and the finder
  is the way on (before: typing on the Overview opened the Students list, typing on Grades went to the grid).
  `tests/shell.js` +12 (59); `round5`, `students-quarters`, `contract` follow.
- **7 Nov 2026 — Blank backs carry one faint line.** Croix: "I printed all of the progress reports and the tracker page
  kicked the next class off the correct page sequencing." The blank back after a one-page checklist (or any report that
  ends on a front) was an empty page; a printer or driver set to skip empty pages drops it and the next class starts on
  a back. Every blank back now prints "This side is left blank so the next page starts on a new sheet." in 7pt grey at
  its foot, so nothing can skip it. `tests/print-duplex.js` +1 (24).
- **7 Nov 2026 — The weekly progress report, redesigned for the people who read it.** Croix: "I want them perfect and
  easy to understand and read." Audit and mock-ups on the canvas "Tally weekly report redesign"; built as drawn.
  - **One grade, nothing under it but the bars.** The `.withixl` line and the copy line that opened Do this week are
    gone; a sentence under the grade ("This is the grade in Focus today…") lasted an hour: Croix had it removed. When
    IXL points wait for Focus, the Do this week hint carries the baseline instead ("the steps that lift the grade most,
    from 48% once the 2 IXL points already earned are in Focus"). The categories are three bars (`.catbar`: name,
    weight, bar, percent; points in the title).
  - **Each fact once.** Tiles: Missing work (N, "assignments, 50 points: all on the back"), IXL at goal, Retake a test?
    (Not yet, "missing work and IXL come first"). Do this week is a table (`.steps`) with a **Grade after** column; the
    letter is written only when a step crosses into a new one (`letterAfter`: 53%, 58%, 63% D) and always on the
    totals under the steps (`.tot`: "All 5 missing assignments turned in → 73% C", "…and the IXL in Unit 1 and Unit 2
    finished (35 skills) → 90% A"; with an IXL column owed too, "Every missing assignment but the IXL"). The "What
    would move the grade" table is gone: the IXL columns are sentences in **IXL and the grade** ("Unit 1 IXL: 3 of 23
    skills at goal. Finishing it lifts the grade to 56%."); the next-assessment sentence is gone at Croix's word ("I
    don't need that info"), the **Next test** box stays, date and unit only, under it. Retakes: "not yet. A retake
    opens once you …". The HOWL boxes read "I plan to come Wednesday / Thursday" (Croix: "like in the future").
  - **Family words.** "not handed in" for NHI; "Words on this page" under the signatures (Grade after, IXL at goal, a
    missing assignment counts as zero, a retake can be taken more than once); the A case: "Keep every assignment in on
    time and Unit 3's IXL at goal. Two skills in Unit 3 are still below goal; they are listed on the back."
  - **The back on one sheet.** Missing assignments: Assignment · Was due · "Grade after, in this order", the front's
    steps first and each row cumulative (`cumRows`), a note "The first 3 are the steps on the front. Each line's grade
    counts the lines above it too." IXL still owed in three columns (`.sks` grid), started skills first inside each
    unit (closest to goal at the top), the header saying "goal: SmartScore 67 · (your score now) · a grey code typed
    into IXL's search box opens that skill · unit bar: at goal / started". Micah's 59 skills and 5 assignments fit the
    back; the front keeps the plan box and signatures.
  `tests/report-redesign.js` (18); `review-nov3`, `audit-oct25`, `grades`, `hardening`, `print-duplex`, `round6` follow
  the new words (the "continued" check became "every report is one sheet" for the fixture).
- **7 Nov 2026 — Croix's strike-throughs on the printed pages.** Gone: the "Since the last report" strip (the log still
  keeps one entry per week for the signed-reports list and the last-plan line); the sentence under the grade; the line
  under each tile (label and number only; a word stays only where the number alone would mislead: "done, not in Focus
  yet", "not on this report"); the "Retakes: not yet…" sentence (the tile says Not yet; the eligible line and the HOWL
  boxes stay); "Words on this page"; on the back, "tick each one as you turn it in", the note under the missing table
  and the codes sentence in the IXL header. The Do this week hint carries the baseline when IXL points wait for Focus
  ("from 48% once the 2 IXL points already earned are in Focus"). The suites above follow.
- **8 Nov 2026 — The "IXL and the grade" box is gone too** (Croix: "Get rid of ixl and the grade box"). The front's
  middle row is Tests & quizzes and the Next test box; the IXL is the totals under the steps and the list on the back.
- **8 Nov 2026 — "Do this week" stands alone**: the hint after the title (the steps that lift the grade most; the
  baseline once the IXL points are in Focus; the full lists are on the back) went at Croix's word.
- **8 Nov 2026 — The plan box's "I will have it done by" is a full line**: the in class / at home / during HOWL boxes went
  at Croix's word.
- **8 Nov 2026 — The Next test box sits under the three tiles**, beside the category bars (`.tcol`: the tiles, then the
  box, date and unit on one line); Tests & quizzes runs the full width under Do this week.
- **8 Nov 2026 — The last plan's check row (done / partly / not yet) is gone** at Croix's word; the plan box is the
  three lines.
- **8 Nov 2026 — "Working in" on the report** (Croix: "put in what unit and standards we are currently working in"): a
  line inside the Next test box (a box of its own lasted an hour: "it doesn't need a separate box") with the unit the
  course is working in and its Florida B.E.S.T. benchmark codes. The codes come
  from Windmill's spine (`spine.skills[id].benchmarks`), vendored as `vendor/benchmarks.json` (252 skills, 74 codes;
  build.py splices it in as `BENCHMARKS`); a unit whose skills the map lacks shows the unit alone. Refresh the file from
  croix18/Windmill when the course map changes.
- **8 Nov 2026 — The report's Assessments box, the quarter's IXL, and a leaked comment** (Croix, on Micah's page: "why
  does it say 80% overall but at the top it says ... 60% of assessments. Also what's with the ... And IXL in Unit 1 and
  2. All of the missing ixl for the quarter should be shown and they can't go back to a previous quarter to make stuff
  up"):
  · The box was "Tests & quizzes" with a figure of its own (Micah: 64 of 80, 80%), but in Focus the IXL columns sit in
    Assessments with the tests (67 of 112, the bar's 60%). It is the **Assessments** box now: every graded item of the
    category, IXL columns included, and the bar's figure in its header ("· not handed in counts as 0" when one is).
  · The totals under the steps say the quarter's IXL whole: "All 5 turned in and this quarter's IXL finished (54 skills
    in Units 1, 2 and 3) → 90% A" (it was "…and the IXL in Unit 1 and Unit 2 finished (35 skills)": only the units
    with a Focus column, under a leading ellipsis). The count is the tile's and the back's. The grade counts the IXL
    columns Focus has; when finishing it would not move the grade past the missing work alone (no Focus column for those
    units yet, the columns already full, or rounding), the line claims no grade and names the skills still below goal
    ("21 IXL skills in Units 1, 2 and 3 are still below goal; they are listed on the back"). With no steps, the
    sentence under "Keep every assignment in" names the same skills and units ("this quarter's IXL at goal", not one
    unit's).
  · A past quarter's unit is not owed even before that quarter is closed in Tally (`unitClosed`): a Q2 export that
    arrives with Q1 still open moves Q1's columns into the kept copy, and a unit whose latest Focus IXL column is in an
    earlier, still-open quarter is past (a unit with no column anywhere is past when a later unit's is). A unit with a
    Q2 column ("Unit 2 IXL Review") stays owed; so does one left unticked when a quarter closes (closing settles its
    units). The grid tags a past unit "Q1" (with no Focus check showing), "Q1 closed" once closed; the close dialog
    pre-ticks units from the kept copy too (`unitsDueIn`). The report, the tile, the back and the still-owed list follow.
  · **A source comment printed on every weekly report from 47ae4a5 to 9c51765**: "// the title alone (Croix, 8 Nov 2026:
    …)" sat inside the report's template string, so it printed at the top of each report's first page (the pager pages
    element children only, so stray text lands above page 1, and the line fit the page's slack). Fixed;
    `tests/print-hygiene.js` reads every print page (weekly reports and checklist, FAST, still-owed in three modes, the
    guide, the conference form, both seating copies) and the main views for comment marks, "${", undefined/NaN/null and
    loose text outside the page elements. It fails on the old leak.
  `tests/migration-and-history.js` had stopped three checks early since phase 4 (leaving the Board lands on All
  classes, whose Settings hold no roster); it opens the class first now.
  `tests/quarter-units.js` (Q2 export before Q1 closes; closing; a unit left unticked); `report-redesign` (the
  Assessments box against the bar for every student, the quarter's IXL count and units, the IXL total's grade),
  `weekly-layout` and `audit-oct25` follow the Assessments box.
## Where Tally runs: a file on the teacher's computer (9 Nov 2026)

Croix, 9 Nov 2026: *"Tally is never going to live on mrshaffer.org because the risk of the data is too high. So instead, can
you make the website have the latest html pushed at all times so when you click on tally, it downloads the latest html."*

- Tally runs only from a downloaded `Tally.html`. Its data stays in that browser's storage for local files (in Chrome and
  Edge every local file shares it, so a newer download, `Tally (1).html` or in another folder, opens the same classes) and
  in the Full saves the teacher keeps in the school Drive. The page could connect to nothing (`connect-src 'none'`) until Tests (16 Nov 2026): now `connect-src https://mrshaffer.org` only, for Tests' two GETs (see "Tests").
- mrshaffer.org → Teacher → **Tally** downloads the newest `Tally.html`: the site's Worker reads this repository's `main`
  (its commit from GitHub's git endpoint, then the file at that commit) and hands it out as a download, never as a page, so
  it never runs on the site. A push to `main` is what Croix gets within a minute: **`main` must always be a tested build.**
  The site's side is `tally.js` in croix18/mrshaffer-site; `/teacher/tally/` there is the move-out page (see below).
- The move from the site (9 Nov 2026): until then Tally ran at mrshaffer.org/teacher/tally/ and kept its data in that
  site's browser storage. The site's `/teacher/tally/` now saves what a browser still holds there as a Full save
  (`{tally: 4, full: {…}, state}`, the same file `saveFull` writes, from `localStorage["tally.v1"]`), removes it from that
  browser, and offers the download.
- **Sync is retired** (Croix chose it, 9 Nov 2026: "Retire Sync, delete the copy"). It locked the whole state with a
  passphrase and kept the locked copy in a Durable Object on mrshaffer.org (22 Oct 2026) so the laptop and the Promethean
  shared one Tally; it could only work where the site served Tally. `sync.js`, `sync-words.txt` and `tests/sync.js` are gone
  (in git history before this change). The Promethean gets the classes from a Full save or the Board from a Board save, as
  before Sync. The site's store went the same day (Croix: "I never used sync so go ahead and retire it"): mrshaffer-site's
  migration v3 deletes the TallyStore Durable Object, and /api/sync answers 410.

## IXL beside its own unit's tests; who differs from Focus and why (13 Nov 2026)

Croix, three asks in one evening: *"I recently added a correlation chart of ixls to assessments. Can you harden that
engine. Make sure the ixl units match the assessment units. Can you also make each dot clickable and it pops up the
students name who it represents."* and, mid-work: *"I'm still getting the error about the mismatch of grades and it
links me to the categories page which I can't do anything to rectify the situation, even though I have no idea what
the situation is."*

- **The Grades scatter was not unit-matched.** `ixlVsTests` set ALL the assigned IXL beside ALL the non-IXL
  assessments: on-level's Unit 1 Assessment sat beside IXL that starts at Unit 2, a Q2 gradebook's tests sat beside
  Q1's IXL, and a test not handed in counted as a 0. `ixlTestPairs(sec)` (grades.js) now builds each dot from matched
  units only: an assessment belongs to the unit(s) its name carries (`asgUnitNums`: "Unit 3 Assessment", "Units 3-4
  Test", "Unit 3 & 4 Quiz", a lesson number "3.02 Quiz"; a date is never a unit) or, with no unit in the name, to the
  one unit whose IXL column's Assigned–Due dates hold its due date (said under the chart: "by its due date"). Only
  tests the student has a score on count, and only those tests' units count on the IXL side (each student's own skill
  list). Pretests, tests whose unit has no assigned IXL, and tests no unit can be found for are left out **and named
  with the reason** under the chart, as are students not matched to IXL. `ixlVsTests` stays only for the Students
  table's "IXL at goal" column.
  - **14 Nov 2026, Croix's answer: "It should use the unit assessments only for that specific chart. The Unit
    assessments to the unit ixls."** The test side is now `isUnitAssessment(name)`: named for its unit(s) and called
    an assessment, test or exam. Vocabulary quizzes, notebook checks, other quizzes, practice tests, retakes and
    pretests are left out and named under the chart with the reason; nothing is placed by due date any more (the
    date-window match of the 13th is gone). Retakes are out so a dot is the first attempt, the one the IXL came before.
- **Dots are buttons.** `scatterSVG` draws one `g.ptg` per spot (dots closer than 9 units share one dot that carries
  its count, so no student is hidden under another), a 12-unit halo under every dot for fingers, and the axis rises
  past 100 for extra credit. `wireScatter` opens a card (`.scpop`) with each student's name, both numbers and their
  units; the name opens the student's page; Enter/Space open, Escape or a click elsewhere closes; names hidden →
  initials. **The board's "IXL and a test" stays in groups of 5 and names no one**: that is the student-facing screen.
- **The board's pair** (`corrPick`) reads a name's unit through the same `asgUnitNums` (so "Units 3-4 Test" is Unit
  3's and Unit 4's), and a pair picked by hand across units says "Different units: …" on the board.
- **"Grades don't all match Focus" is now "Tally's grade differs from Focus's for N of M students"**, with the first
  three named (both numbers) and a **See why** button; it no longer points at Categories. `gradeDiff(sec, fit)`
  compares the grade every screen shows (the categories in use, not the fit's best try: chasing a class-wide cause
  the fit moves categories that were right) with the Grade column, then tests what could explain it: one assignment
  Focus isn't counting, empty cells Focus counts as zeros, NHIs it leaves out (per assignment, then across the
  board), other weights in whole fives ("Use these weights", with undo), and per student any single cell that closes
  the gap (a cell Tally couldn't read first, then a blank as 0, an excused mark as 0, an NHI left out, a score left
  out, a grade on the rounding line), with Tally's category averages to set beside Focus's. **Stop flagging these**
  takes it off Needs attention (`state.dismissed['gradediff|<class>|<hash>']`) until a student or number in it
  changes; the Grades screen keeps a quiet line. Cached per gradebook and category map (`gradeDiffCache`).
  - **Not seen yet: his real mismatch.** No real export was in this session (he can't upload real names). What his
    dialog says for the students it lists is the next piece of evidence: if a pattern shows that the tests above
    don't cover (it reads "No single score explains it" for most), add that test to `gradeDiff`.
- `tests/corr-match.js` (36 checks) covers all of it. `tests/grades.js` compared the import's LOCAL day with the UTC
  day and failed every evening after 7 pm Eastern: fixed.

## Review items 1 and 2 built (14 Nov 2026): the reader asks instead of guessing; "See why" claims nothing it can't prove

Croix, on the priority list: *"Yes. Get on it"* (items 1 and 2 of the backlog below, together).

**1. The gradebook reader** (`parseGradebook` in app.js; `computeGrade`, `applyCodes`, `gbQuestions`,
`openGbQuestions` in grades.js; `cleanGB` keeps `a.codes`)
- **A percent cell is a percent of the column's points.** "50%" in a "20 Points" column is 10; only a column with no
  points anywhere is read out of 100. (One percent cell used to make the whole column out of 100.)
- **A 0-point column is extra credit**: its points add to the category's earned and nothing to the possible. This is
  Focus's own rule (Focus teacher help, "Extra Credit Assignments": points left blank or zero → "automatically
  calculated as extra credit"). Tally used to drop these columns.
- **A column whose export shows no points at all** (`max == null`) is NOT counted and is asked about: Extra credit /
  Not in the grade (`g.ec[name]`, per course). Never guessed: a header Tally failed to read must not become bonus points.
- **Text grades are asked, not guessed.** Only words with one meaning are read: NHI / M / Missing = zero; NG / EX / EXC
  / Excused / Exempt = left out; Z = 0. Anything else ("Late", "-", "*", "X", "I", "Inc", "E", "N/A": Focus's custom
  grades are set by the district and each either zeroes or excludes) is kept in `a.codes[i]`, left out of the grade
  (`unread`), and decided once per course in **Decide** (`g.codes[CODE] = 'zero' | 'out'`). `applyCodes(gb, prep)` runs
  on every import and on every rule change (`regradeCourse`). Where the export has the Grade column each choice shows
  "Focus's grades match this way" / "Closer to Focus's grades".
- **A score below 0 or over twice the points** is left out, kept in `a.codes` and shown in Decide ("out of range").
- Grades screen: a notice above everything while something is undecided ("N things in this gradebook need a
  decision … [Decide]"), a quiet line with **Change** afterwards. Needs attention carries it too.
- A gradebook saved before today keeps the statuses the old reader gave it ("Late" as a zero, and so on) until the
  next export of it is imported; then its text grades become questions.

**2. "See why"** (`gradeDiff`, `openGradeDiff`)
- A class-wide cause is reported only when it reproduces **every** student's grade, and each comes with a one-click
  fix where the fix is Tally's to make: the categories the fit proves (when the stored category is a wrong guess and
  the fit is exact: this case used to raise nothing), a text grade's rule, a no-points column as extra credit, other
  weights, and weights **with one assignment in another category** (searched on plain arrays: ~250k trials in
  milliseconds; skipped unless the arrays reproduce `computeGrade` first). When more than one setup of weights and
  categories reproduces every grade, all are shown (three closest) with "the export can't tell them apart: look at
  the weights in Focus". Causes that are Focus's to change (an assignment not counted, blanks as zeros, NHIs left
  out) are named without a button.
- Per student: what is simply true is always said (a cell Tally couldn't read, a grade on the rounding line). A
  single-cell line is worded **"Would match if … That is arithmetic, not proof"**, only when exactly one cell does
  it, never for a one-point gap (three points for "this score weren't counted"), and never when more than a third
  of the class (or more than three students) is off: then the row says it is class-wide.
- Every fix is one undo (`gradingSnap` / `gradingRestore`) that puts back weights, categories, text-grade rules and
  extra credit together (the first build's undo left categories moved).
- `gradeOff(sec)` compares the grade the screens show with Focus whatever the fit says; the notice and Needs
  attention use it.
- `tests/gradebook-reading.js` (30 checks), including the negative cases the first build had none of: random ±1
  noise → no claim; half the class off → "class-wide", no per-student guesses; a 65-assignment class where nothing
  explains it → the whole diagnosis in well under 4 s and claims nothing.
- Still not seen: his real mismatch. With extra credit now counted and text grades asked about, the next real import
  is the test. If "See why" still says class-wide with nothing found, the next suspects are in backlog item 11
  (categories beyond the three, tab-separated exports) or a Grade column that lags the scores.

## Review items 3, 5, 6, 7 and 8 built (14 Nov 2026)

Croix: *"Yep keep going"* down the backlog below. `tests/review-nov14.js` (16 checks) covers these.

- **3. Two students with one name.** Every screen finds a student by name, so the fix is at the name: `uniqueNames`
  (app.js) marks each of a same-name pair with the end of the Focus Student ID ("DOE, JANE (ID …0421)"), or (1)/(2)
  in row order when the export has no IDs. It runs in `parseGradebook` and, for gradebooks already saved, in
  `migrate`. `findStudent` tries the exact name before the normalized one (`norm()` strips the mark). Still shared by
  a same-name pair: anything stored under `norm(name)` (report log, conference form text, notes): they would need an
  ID key, which is the real fix if he ever has such a pair.
- **5. Two tabs.** While something is being typed (a changed text field in the open dialog, or the focused field),
  another tab's save no longer closes the dialog: it waits (`extPending`), and comes in when the dialog closes or the
  field is left (`extIdle`), or at this tab's next save when no dialog is open, by a three-way merge (`merge3`: base
  = this tab's saved form when the other save arrived). Both tabs end with both changes; a clash on the very same
  value keeps what was done in the typing tab. With nothing being typed the other tab's save is taken at once, as
  before (the 22 Oct rule stands: a stale tab never writes over newer work).
- **6. Speed.** `fitCategories` keeps its answer (`fitCache`, 24 entries) under a key of everything it depends on
  (scores, statuses, Grade column, weights, categories, extra credit), so the Overview and Students no longer refit
  every class on every render.
- **7. "IXL at goal"** on the Grades table is now `ixlFor(sec, i).pct`, the Students screen's own figure (open-quarter
  units), instead of a second calculation over every assigned unit.
- **8. An unreadable saved gradebook (or class)** is no longer dropped silently: at boot the saved data as it was is
  downloaded (`tally-before-repair-….json`) and kept under `tally.v1.broken`, and a message names the class and says
  to import the Focus export again.
- **Not built yet, in order:** 4 (Hide names: needs Croix's choice of what replaces initials), 9 (Board file keeps a
  consistent IXL column per unnamed student: the board's own charts need a look before shuffling), 10 (school-year
  rollover, before August 2027), then the smaller ones in 11.

## Tests: unit tests taken on mrshaffer.org, opened here (16 Nov 2026; branch `tests`, NOT on main yet)

Croix, 15 Nov 2026: *"You build me a descrytor inside tally or something like that."* *"I want literally all the data
that is possible to get, how long on each question, did they change answers, did they utilize the calculators o[r]
scratch pad, I want this to be as data forward and collecting as possible."* *"How do I know it'll open on my tally?"*
The design is Windmill's `practice/exam/DESIGN.md` (branch `exam`), sections 3 and 4. **Not merged to `main`**: `main`
is what the website hands Croix; this waits for review.

**Files.** `vendor/seal.js` (Windmill `practice/kit/exam/seal.js`, copied unchanged from commit `d834a78` (first from `134d46c`; re-vendored for review L1); SHA-256 in
`vendor/seal.json`; `build.py` refuses to build and `tests/exam-core.js` fails if the copy differs; on the page as
`window.ExamSeal`) · `examcore.js` (pure: the response sheet, names, the record read for the screens, `placeAll`, `flags`;
`window.ExamCore` and a Node module) · `exams.js` (spliced into app.js at `/*__EXAMS__*/`: keeping, fetching, the screens) ·
CSS in app.html under "Tests" · `fixtures/seal_vector.json` (Windmill's vector) · `fixtures/exams/` (made by
`tests/exam/fixtures.js`) · `tests/exam/site.js` (a stand-in for the two public routes) · `tests/exam/shots.js` (review
screenshots, not a suite) · suites `tests/exam-core.js` (Node, no browser) and `tests/exam-e2e.js` (Chromium, the SHIPPED
Tally.html from file://; its https://mrshaffer.org requests are answered by the stand-in through Playwright routing).

**Where it lives.** A sixth class tab, **Tests**, between Seating and Reports (`view.mode = 'tests'`; `view.code` = one test
whole, with a "‹ Tests" crumb; Escape goes back). `tests/header.js` and `tests/shell.js` now expect the sixth tab: the only
change to an existing suite. The tab's count is the warn flags of the class's newest test.

**What Tally keeps** (data model v2 since the review fixes; layout in the comment at the top of exams.js). Tally's key
pairs are kept as JSON text (`state.exam.pairs`, every key ever made, newest last) so the cross-tab merge can never splice
two keys together; the private half is in Tally's storage and the Full save, and in nothing else (Board save builds its
own state; tested). **The key to paste is always this browser's own newest key** (`tally.exam.local.mine`); a key that
came in a Full save opens tests but is never offered for pasting, and Connect says so. **Opening a Full save never takes a
key away** (`examKeysNow` / `examKeepKeys`). Site keys are kept in `state.exam.sites`. A site key is trusted only in this browser
(`tally.exam.local.checked`): when a trial proved it here, or when a Full save brought it marked `paired` AND the site serves
that same key now (R3-C1; one GET of the key on opening the save, at Connect, and whenever the site answers). A key in a
file is never trusted on the file's say-so; a new key the site hands out is kept unchecked until the next trial (L6). **Records:** `state.exam.recs[code]` = a small summary plus the entry {who {sec, n, how, at}, no[], nobody,
was}; the locked text (as the site sent it) is in IndexedDB `tally-tests`/`locked`, falling back to `state.exam.locked`
when IndexedDB is missing; the Full save carries every locked text (`examForSave`), never an opened record. Every session
re-opens and re-checks each record (`examVerifyAll`); a record not checked this session is never shown and never scored,
and "checked with the site's signature" is said only of records checked this session. Old v1 data (`sec.exams`, opened
JSON) is migrated to `legacy` and kept until its locked text is fetched again; nothing is dropped.

**Network.** The shipped CSP is `connect-src https://mrshaffer.org` (was `'none'`); the test build adds `http://127.0.0.1:*`.
Requests: `GET <site>/api/test/key`, `GET <site>/api/test/result/<code>`; `credentials: 'omit'`, `referrerPolicy:
'no-referrer'`, `cache: 'no-store'`, 15 s timeout, three at a time. The address is a setting (Connection › Address, keys);
it says which addresses this copy may reach (read from its own CSP).

**Matching** (review C1, C2, H1). A typed name is placed only when it is exact (every word in the student's name,
first and last present; order, case, accents, a left-out middle name, punctuation forgiven) **and unrivaled**: no other
student in any class is one slip, a prefix or a nickname away. Anything forgiving is a suggestion on the row ("Bob Doe —
DOE, BOBBY?" with Yes / Someone else). A remembered answer (`state.exam.alias`) is used only when it is the only sensible
reading, is offered rather than given to other rows, is marked on the row ("remembered"), and can be cleared in the quiet
place under the list ("Remembered names and dismissed flags": Forget / Bring back). When the candidates are in two classes
the question says "The test started 9:40 am with 4th Period's tests". Every placed record has **Not theirs** (→ another
student, Nobody yet, Undo). The student is stored on the entry, so dropping response rows never unplaces a test; a test
follows its student when they change class; if the student is gone, it goes back to "Nobody turned in" with a line saying
whose it had been. Under the list: "All classes: N tests held = A with a student + B waiting for you + C nobody turned in"
(adds up by construction; on the e2e fixture after answering: 33 = 33 + 0 + 0).

**Flags** (examcore `flags`, each with `text` + `todo` and, on screen, the button that acts): shared code (say whose) · code
not on the site (with the nearest unclaimed code when one is a character or two away: "Give it to …") · not a record ·
locked to another Tally's key · not signed by the site (content never shown, never kept) · another code's record · not
fetched (network: Try again) · two tests by one student (choose the one that counts; `state.exam.picks`) · ended by leaving
· finished outside the period (only when the period's times are set in Tests: Tally has no bell schedule) · tests of another
unit/course (open that test) · a test nobody turned in (give it to a student) · a name Tally isn't sure of · a code that
isn't one. More than four: the first three show, the rest behind "N more".
After the adversarial review of the site (16 Nov 2026, `/home/claude/reviews/CHANGES-16NOV.md` §7; the realistic cheats are
taking the test at home while it is open, taking it twice and turning in the better code, and starting early to see the
questions), also, per class, test and day once five or more records are in: **apart** (a start more than 20 min before the
class's median start or after its median finish, said with the times: "took it at 1:05 pm–1:33 pm; the rest of this class
took it 9:41 am–10:16 am"), **opening** (`site.opened` not the class's most common; an older record without it is left
alone), **long** (`seconds` over twice the class median); and for each record: **period** now for a start or a finish
outside the period's times, **rule** (lock after N: more than N times away and never unlocked; end after N: N or more and
it did not end), **teacher** (`ended: 'teacher'`: the site closed it with what was saved), **time** (CHANGES §9, `ended:
'time'`: "ran out of time (N minutes allowed): the site closed it with what was saved"). `site.limit` (minutes, or null) is
shown under the rule on a test's page ("120 minutes allowed" / "no time limit"). Times away are counted the
site's way: `[at, sec, kind, q]` with 0 ≤ sec ≤ 86400, the sum capped at the sitting's seconds.

**A test nobody turned in** (abandoned tests the site now finishes and seals come in the cockpit's results file, whose rows
carry `opened` and `started`) is a flag with its score, start–finish and opening, an **Open** button and **Give it to a
student** (a picker: this class's students, anyone else by search); the test page of a given test says "You gave this test
to …" with **Take it back** (the pin is cleared and it is nobody's again). `state.exam.loose` holds them.

**Text only** (review N4): everything from a record is put on the page through `esc()`; answers and keys are cut at 300
characters ("… (N more characters)"), a nonsense answer reads "(unreadable)", text is isolated (`unicode-bidi: isolate`) so
right-to-left characters cannot run into the page. The fixture record of 5th Period's first student carries markup, a
closing script tag, a 200-character run, RTL and zero-width characters, a 2 KB answer and junk times away;
`tests/exam-e2e.js` opens it in the built Tally and checks nothing ran and nothing was made an element.

**The pairing** (CHANGES §5): the cockpit no longer shows words. Tally shows its four words (lower case, 30 px, a Copy
button) and says to type them into the box under the trial code on the cockpit's Test card; the site checks them.

**Scores to Focus:** Copy scores = the Focus gradebook's rows in order (else the roster), the points or blank, through the
same clipboard path as a unit's IXL (`legacyCopy`, else `showCopyBox`). It does not write a receipt and does not take part in
the Focus check. Blank for a student with two tests until one is chosen.

**Decisions made here, not in the design:** see the report in the session; the main ones: the tab's place; periods' times
set by hand per class; flags shown per class (a code nobody was matched to shows in every class of its course); the
results file's own `site.key` is never trusted (records open only against keys from the site itself); Tally has no dark
mode, so Tests has none either (the dark screenshots look the same as light); mc answers show the choice's letter (the
record carries no choice text).

**Not done / known:** the tablet (`content://`) was not tried: Tests says plainly when Web Crypto or the platform's
deflate is missing (simulated in Chromium) and then scores nothing. The real site, real Google Forms exports and a laptop
in another time zone were not tried.

### Review fixes (16 Nov 2026; `/home/claude/reviews/tally-tests/REVIEW.md`, probes rerun from `/home/claude/tally-rerun`)
- **Storage (H3), measured:** 28 students × 10 tests add 438 bytes a test to `tally.v1` (+0.12 MB; was +1.63 MB opened);
  150 × 15 = 2,250 tests: 0.94 MB of localStorage, 5.22 MB of IndexedDB (2,433 bytes a locked text), Full save 6.22 MB;
  700 records render Tests in 99 ms. Tests warns at 70% of the browser's quota (`xtStoreLine`) and a failed save names
  what fills storage (`whatFills`). `tests/exam-storage.js` measures it and checks the v1 migration.
- **Flags (M1, M2, N1, N2, L5):** groups by opening plus 30-minute start clusters; nobody is "apart" unless one group holds
  60% of the class; else a note "This class sat in two groups: 10:41 am (3) and 1:05 pm (3)"; a lone test in its own
  opening is a make-up note, not a warning; facts in the list, possibilities on the test page; flags are recomputed every
  render (stale ones clear); the same child twice is "two tests", not a shared code; every flag can be dismissed and
  brought back; the period's times have a 1-minute grace both sides; one clock style ("9:41 am").
- **The rest:** M3 a 404 that isn't the site's `{error:'none'}` or a non-JSON answer is a network failure (Try again);
  M4 a bad code's text is masked under Hide names; M5 records are capped on reading (a 1e9-second record renders in 0.6 s,
  was 28 s); L2, L3, L4 (Open a file with no site key says to connect first), L6 (a rotated site key needs a new trial),
  N5; L1 `seal.js` re-vendored from `d834a78`. CHANGES §11: `how:'tap'` reads "picked", `log: null` gets "this device sent
  no log (or one too large to keep)", blocked kind `find` reads "Find (Ctrl+F)", unknown kinds show as their own word.
- **Decisions that may be wrong (for Croix):** strict per-browser trust of the site key means a new computer must do a
  trial before anything scores, and records signed by a site key that was rotated before that trial cannot be scored
  there; names taken from an e-mail address are only suggested; "John Smith" asks when a "Jon Smith" exists; response rows
  are kept up to 6,000 (only placed or nobody rows are pruned).

### Second review (16 Nov 2026; `/home/claude/reviews/tally-tests/REVIEW2.md`, probes `r2_*` rerun from `/home/claude/tally-rerun/r2`)
Croix's decisions, as built:
- **R2-C1, a placement belongs to one child.** `e.who` carries the Focus Student ID when the roster has one (`examRoster`
  reads it from the roster lines / gradebook). When the student is no longer on their class's roster the test follows them
  only on the same ID (and a name sharing a word with the old one: an ID on a different child is not trusted), or, with no
  IDs, to a student of the same full name who is NEW in another class in that import while nobody of that name was on any
  roster before it (`state.exam.seen`, the roster at the last refile). Otherwise `e.gone` = whose it had been (with the
  class) and the test is in Nobody turned in: "It had been given to SMITH, JOHN (4th Period), who is no longer on that
  roster" ("with" when he hadn't given it). A response row typed with the name never puts it on a namesake.
- **R2-C2, nothing in limbo.** `xtLedger()` puts every held test in exactly one of: a student's row, **Waiting for you**
  (a new list on every Tests page: shared codes, names Tally isn't sure of, tests that can't be scored as they are: locked
  copy missing, earlier build, unchecked key, failed check), **Nobody turned in** (a list too). Rows, both lists and the
  count line are drawn from it; neither list can be dismissed. Not theirs changes nothing until answered (Cancel leaves it
  where it was). Every Tests change goes through `xtDo`, whose Undo puts back exactly what Tests held before, and refuses
  plainly when tests were fetched or a roster changed since. `tests/exam-invariant.js` runs random sequences (2,000 by
  default, about 0.2 s each; the runner gives it 20 minutes) of every action and fails on the first violation, printing
  the sequence. With the old Not theirs planted back in, it fails on its first sequence.
- **R2-H1, rivals.** `examcore.js`: `NICKNAMES` (one plain list, one group a line; Croix can add to it), `osa` (a swap of
  two letters is one edit), `rival()`: the same or near last name (run together, or word by word, one edit at 3+ letters)
  and a related first name (prefix of 3+, nicknames, or edits: 1 for names under 5 letters, 2 from 5 letters). **Decision
  of mine:** two edits on 3-4 letter names made Ava/Mia and Ana/Mia rivals, so short names get one edit. The class hint
  only speaks when every candidate class has placed tests of that test (R2-L3); the picker puts that class's student first.
- **R2-H2:** Fetch again fetches a held test whose locked copy is missing; if the site no longer has it, the waiting item
  says so. "Fetch all N again" when there are several.
- **R2-H3:** a Full save carries the site keys with `paired`; opened in a fresh browser it scores at once, and Connect and
  the status say "Connected (from your Full save of Nov 16)". In a browser with its own key, the key to paste stays its own.
- **R2-M1:** no IndexedDB: a notice on Tests (kept only in Tally's own storage; the Full save is the only other copy); the
  storage warning starts at 40% there. **R2-M2:** flag ids are kind|code|names|test|what makes it unique (rows by time, line
  and code; "two tests" by its codes; network and "another test" notes by their codes, so they come back when the cause
  changes). **R2-M3:** Copy waits for the session's check ("Checking N of M tests…"). **R2-L1** no summary of an unchecked
  test in the give/whose dialogs; **R2-L2** a v1 test that was nobody's is in Waiting for you with Fetch again.
  Remembered names are no longer in the page's markup under Hide names (the Forget button carries an index).
- Probe numbers after: 2,250 tests check in 3.6 s, Tests opens in 0.94 s, a draw 62 ms, Full save 6.29 MB (`r2_p11`).

### Third review (16 Nov 2026; `REVIEW3.md`, probes `r3_*` rerun from `/home/claude/tally-rerun/r3`)
- **R3-C1:** `paired` in a save only makes a key *confirmable*. On opening a save (`examReset(saved)` → `examConfirmSaved`),
  at Connect and on Tests (again every 15 s, and at once on the browser's `online` event, while the site can't be reached),
  Tally asks `GET /api/test/key` once; a saved key the site serves is remembered as checked for this browser. Until then its
  tests wait under Waiting for you ("Signed by a key this Tally has not checked: connect to the site once, or run a trial").
  Connect says "Connected to mrshaffer.org (from your Full save of Nov 16, checked with the site today)", or "… not checked
  yet: the site could not be reached", or that the site's key now is another one (tests signed with a key the site replaced
  can't be checked in this browser; their scores are in the cockpit). The forged-save probe: the made-up test stays
  `unchecked`, never scored.
- **R3-H1:** one queue: a paste, file or Try again while a fetch runs adds to it; when a pass ends another starts for whatever
  is queued or named by a response and never fetched; opening Tests fetches codes left over from an earlier session once.
  A code a response names that Tally neither holds nor was answered for is in the ledger as "Not fetched yet" (Waiting for
  you, the count line: "All classes: N tests = …", no longer "held"). Copy waits while anything is left to fetch.
- **R3-M1:** first names with the same first letter are rivals (with the same or near last name); the nickname table has the
  third review's lines and Xander/Sasha. The cost, measured by `r3_p1d`: the fixture still asks 3; the probe's synthetic
  school of 150 with only 30 last names asks 42 a test (it asked 8). Croix may find that too many; a real roster has far
  more distinct last names. Left silent: "Ana Schmidt" typed by Smith, Ana (last names too far apart).
- **R3-L2:** a question open when a Full save is opened is closed (examReset). **R3-L3:** `python3 build.py --check` builds in
  memory and compares; `tests/shipped-build.js` fails if the shipped pages are not the build of the sources or are changed
  and uncommitted.

### Croix's first dummy run (16 Nov 2026, evening)
He opened A7 Unit 6 on the site, took it on his Android tablet (Brave, Tally from a content:// file) and pasted the bare code
into Tally. Fetching, opening and checking worked: *"That's really excellent! … It seems to work really well."* Four things
came back, built here (branch `tests`; not on `main` until the site has the new teacher copies):
1. *"If I'm running a test in one class, why are all the other classes getting scored on it."* / *"a way to run an open test
   that's not attached to a specific class."* A class lists a test (course + unit) only when one of ITS OWN students holds a
   test of it (`xtTests`); `xtCurrent` returns no test otherwise, and the class shows a plain empty state (Paste responses /
   Open a file), then the two lists at the foot, the count line and the quiet section: no cards, no table, no phantom
   current-unit test. A code with no name is in Nobody turned in, opens whole from there and touches no class.
   **The tab's count (decided here):** the warnings of the class's own test on screen, plus each test in Waiting for you that
   names one of this class's students (its own student, or a response row matched, suggested or remembered as one of them)
   and isn't already counted by a warning. A waiting test that names no student of any class counts in no class's tab; it is
   in Waiting for you on every class's Tests page.
2. *"A way to delete a test so it doesn't show up in the stats for a class and it clears from my tally."* "Delete this test"
   (quiet, at the foot of a test's page) and "Delete" on every item of Waiting for you and Nobody turned in. Tally's own dialog
   names the test (name, score, code, whose: masked under Hide names), says what happens and that the site still has it;
   Cancel has the focus (`data-autofocus`, which the modal's focus handler in app.js now honors). Deleting takes the summary
   and the locked text out of state and IndexedDB, with its pick, fail and v1 copy. **The tombstone (decided here):**
   `state.exam.deleted[code] = {at, course, unit, points, of}` (points/of only when it was checked this session; no name),
   carried by the Full save. **The rows (decided here):** response rows that name a deleted code stay (they are the sheet's
   history, so pasting the same sheet again adds nothing), but every reader skips the code: no fetch (not by a paste, the
   auto-fetch, a pass that was already queued, or the cockpit's file), no list, no flag. **The merge rule (decided here): the
   tombstone wins.** Whatever brings the record back (another tab's save through the merge, a Full save, a fetch that was in
   flight), `xtPurge` takes it out again on the next refile or ledger. "Deleted tests" in the quiet section lists each with
   its code, test, score and day, and Bring back (the tombstone off, fetched again; if the site can't be reached or no longer
   has it, it says so and the tombstone stays). Through `xtDo`, so Undo puts back exactly what Tests held, the locked text
   included (kept in memory for the session).
3. *"Is there any way to have it be able to show me the exact questions as well?"* "See the test" on a test's page: a real link
   (new tab, noopener noreferrer) to `<site>/teacher/<course>/unit-<N>/practice/#test=<payload>`, built from the record checked
   this session by `ExamCore.teacherLink(site, record)` (`teacherPayload(record)` gives the object; both pure, Node-loadable).
   payload = base64url(UTF-8 JSON) of `{v: 1, course, unit, seed, cv, kit, code, points, of, parts: [[id, answer, result, key]]}`:
   answer as the Answer column shows it ("" when blank, clipped at 300), result "almost" / right / wrong / blank / "unread",
   key the record's raw key. No name, class or roster id. With a quiet line: be signed in to the teacher section in that
   browser.
4. He looked in Tally for how to end a test and start a new one (*"Oh shoot I was looking at tally not the website. I found
   it"*). Tests now says once, quietly, under its title (and in the empty state): "Tests are opened and closed on the site, on
   the cockpit's Test card: mrshaffer.org/teacher ↗".

### School accounts (16 Nov 2026, 8:22 pm)
Croix: *"Also, the Google form I can force them to use a managed account ie their school account so I should be able to
easily id who submits the form."* Asked what an address looks like: *"It's their name but also sometimes abbreviated and
mixed. So also learn. I can help assign the first time."* The site's form steps now say: Settings › Responses › Collect email
addresses › Verified, only his district; the name question stays. A sheet is Timestamp, Email Address, First and last name,
Test code, in any order. As built (`examcore.js` readSheet / acctFit / acctCands; `exams.js` examMatch, xtAnswer,
xtConflict, xtForgetAccount):
- **The reader** finds the address column whenever there is one: by its header (Email Address, Email, Username, School
  account), else the column whose cells are addresses; every row keeps `addr` (lower case, trimmed). A Username/Email column
  is never taken for the name. **Found while testing:** an address can read as a code ("elindqvist35" → E11NDQV1ST35), so an
  address cell is never scored as a code. With no name column the row's name is empty (it was the part before the @, as a
  suggestion): the account itself now does that job.
- **Learned accounts:** `state.exam.accounts[address] = {sec, n, id, how: 'name' | 'you', at}`; in the Full save and the
  cross-tab merge like the rest of state.exam; not in the Board save (which holds no Tests at all). An account follows its
  student by the same rule as a placed test (same Student ID; or plainly the same child moved); otherwise it is marked
  "no longer on a roster" and places nothing until the student is back.
- **A row from a learned account** is that student's (how "school account"), unless the typed name is a certain match
  for a different student: then it waits with both facts ("Row 2 came from LINDQVIST, ELSA's school account; the name typed
  is PATEL, ROHAN") and three choices: the account's student; the typed one this time (the account stays); the typed one
  and the account moves; or Someone else.
- **A new address with a certain name** is placed as before and learned, unless (a) that student already has another
  account, or (b) the address reads as some student and not this one. **(b) is stricter than the brief, on purpose:** a
  child typing a classmate's exact name on his own login would otherwise teach Tally his login as the classmate's. Either
  waits with the facts; nothing is learned until he answers.
- **A new address, a name not certain:** today's question, with the account as evidence: the candidates who fit both the
  name and the address come first, and when exactly one does, that is the suggestion (one press). No name (or no name
  column): the candidates are the students the address reads as; one fits → suggested. His answer learns the account (and
  the name, as before). The address only ever ranks and narrows; nobody is placed by how an address reads.
- **Waiting for you** gives each such row one press for the suggestion (the student's name on the button), Someone else,
  Nobody yet; a conflict row has "Whose is it?". No "yes to all".
- **Not theirs** on a test its account placed: after the student is picked, the same dialog asks "And the school
  account?": theirs from now on (Tally learned it wrong) or it stays (a test on a classmate's login).
- **Forget** (the quiet section's "School accounts" list): the next row from that address asks again (or is learned again
  from a certain name); the rows it placed are kept where they are (`r.kept`), so nothing already placed moves. Making an
  account another student's freezes its earlier rows the same way.
- **Shown:** the row's how "school account"; the test's page "Turned in from X's school account (address): Tally learned it
  from a name it was sure of on Nov 16". Under Hide names every address is masked (`a•••@domain`) on screen and in markup
  (Forget buttons carry an index). No address in a request, the See-the-test link or the Board save. Under the paste box,
  when the sheet has addresses: Tally takes the account as the student only because the form collects it Verified, and it
  can't tell a typed address from a verified one.
- **The fixture** (`tests/exam/fixtures.js` `account()`): each synthetic student has one address in one of five house
  styles (flast12, lastf, first.l, josmi4821, first.last); responses.tsv was regenerated with only that column changed.
- Suites: exam-core (reader, the part before the @), `tests/exam-accounts.js` (new: every rule above in the page, 26
  checks, screenshots), exam-invariant (rows from accounts, Forget, conflict answers among the random actions; a row placed
  by an account is always placed by the account Tally holds now).

### Lesson tests (16 Nov 2026, 8:12 pm)
Croix: *"I want you to apply that across all of the practice tests, so I can test on a specific unit or lesson to test on."*
Settled with him: the same locked test, drawing one lesson's 8 questions, opened from the site's Test card. What reaches
Tally: a lesson test's record is a unit test's plus `scope` (the practice page's id: "lesson-10.03", a two-lesson day
"lesson-10.09+10", a thread day "lesson-t-a1") and `scopeName` ("Lesson 10.03 · Writing inequalities"); a unit test's record
is exactly as before. As built:
- **The test is course + unit + scope** (`testKey(course, unit, scope)`: a unit test's key is unchanged, "m7/10"; a lesson
  test's is "m7/10#lesson-10.03"; `sameTest`). The class's list and picker, its numbers and table, picks for a student
  with two tests, flags and their ids, the period/apart/opening/long comparisons, the tab's count, Copy scores, the test
  remembered per class, tombstones, fails (from the cockpit's file) and the summary Tally keeps all carry the scope. A
  student with the unit test and a lesson test of the same unit has two different tests, not "two tests".
- **Decided here:** a lesson test of the class's own unit is in the picker, not an "another test" note (that note stays for
  another unit or course); a shared code shows under its own test only.
- **Names:** `testName` short for lists and the picker ("On-level Unit 10 · Lesson 10.03", from the part of scopeName
  before " · ", else from the scope); `testFull` with the lesson's own name on the test's page and under the class's title.
  A record without the fields is the unit test. The scope is read from the record (an odd scope is no scope; the name is
  text, capped at 120 characters, isolated with `unicode-bidi: isolate`, always through esc()). An old summary without a
  scope reads as a unit test until the record is checked again this session, when its summary is made from the record.
- **See the test:** a lesson test's payload carries `scope` right after `seed`; a unit test's is byte for byte as before.
- **The cockpit's results file** with lesson rows opens as before; the row's scope is kept only as a label on a code that
  failed to open (where its note shows); the test is whatever the locked record says.
- Fixtures: `tests/exam/fixtures.js` `lessons()` (4th Period: five of Lesson 10.03, three of them with the unit test too;
  5th Period: a two-lesson day only; one hostile lesson name), sealed by the suites. Suites: exam-core (keys, names, the
  payload, flags), `tests/exam-lessons.js` (new, 16 checks, screenshots), exam-invariant (lesson tests among the records).

### School accounts: the adversarial review (16 Nov 2026; `/home/claude/reviews/tally-accounts/REVIEW.md`, "do not ship")
The rule underneath was wrong: a learned account outranked any typed name that wasn't an exact, unrivaled match, and the
checks on learning missed common cases. Each finding below has a check that failed on 7183562 for the reviewer's reason
(`tests/exam-accounts.js` section 7, on the reviewer's synthetic rosters in `tests/exam/fx-accounts`; the reader and the
ties in exam-core), and the probes re-run against this build (`/home/claude/tally-rerun/acct`, a copy of the probes with
`tally` linked to this repo) print `held` for every one.
- **C1:** a learned account places a row by itself only when no name was typed or the name typed fits the account's student
  (the student is among the names it could be). Any other name, certain or not ("Rohan Pattel", "Camile Moreau",
  "Mikayla" from Elsa's account), waits with both facts. Rows an account placed are read again whenever the accounts change
  (so rows placed under the old rule are re-read once too).
- **C2:** an account is learned from a certain name only when the address reads as that student first and alone, or as
  nobody (`acctReads`); "Alice Khanna" from akhan@ (reads as KHAN, ALI first) waits and teaches nothing.
- **H1:** an account whose student is off the roster still counts as held: nothing is learned over it, a certain name for
  someone else waits ("no longer on a roster"), and only his answer replaces it.
- **H2:** with a header row, the account column is taken by its header only (Email Address, Email, Username, Student
  email…), never one that names someone else (Parent/Partner email); the content fallback is for headerless pastes only.
  The Verified note shows only for Google's own "Email Address" column (`readSheet(…).google`).
- **H3 (done differently from the suggestion's details, same aim):** when he says an account was learned wrong (Not theirs
  › "Tally learned it wrong", or a conflict's "the account is theirs from now on"), every test that account placed by itself
  on the old student leaves that student and waits (`r.recheck`, kind 'moved': "Tally had learned it as X's … you said it is
  Y's", choices Y's / X's after all / Someone else). Tests he placed himself stay. Forget still freezes (it promises nothing
  placed moves). A test's page reads whose account it was from its row: "…which Tally knew then as X's; it is Y's now".
- **H4:** a name is remembered only when it can only mean that student: never from a row whose account and name disagreed,
  never a name that is certainly someone else's.
- **M1:** a cell with an @ is never scored as a code; "Name <address>" and "mailto:" give the address (`addrOf`).
- **L1:** the address test is linear (`addrOf`: a length check first, then a split, no backtracking): ten 50,000-character
  crafted answers read in ~45 ms (were ~20 s). **L2:** an address that reads as two students equally reads as neither:
  "reads as more than one student", no "as the account reads" button.
- **My own look for the same class of mistake:** (1) a remembered name could place a row against what its address reads as:
  now it is only offered then; (2) his generic answer could overwrite a gone account: now only an explicit "theirs from now
  on" replaces an entry; (3) rows placed by an account under the old rule: re-read when the accounts change, as above.
  **Left, by design (R2):** a test placed by a certain name stays with that student if a rival later joins the roster (the
  test's entry holds the student; the row's words are not re-judged). **Left, a limit:** a headerless paste of only a
  Partner-email column can't be told from the account column (no header to read).
- The invariant suite gains: nothing is placed by an account against a typed name that points elsewhere.
- The whole suite's first run after these fixes found one more thing (exam-invariant, sequence 1494): Undo after an answer
  gave back a row with `conflict: null, kept: false` where it had had neither field (a row reopened from a Full save, then
  read again). Matching now leaves absent fields absent. `INV_FROM=<n>` replays from a given sequence.

### School accounts: the second review (17 Nov 2026; `/home/claude/reviews/tally-accounts2/REVIEW2.md`, "ship after fixes")
C2, H1–H4, L1, L2 closed; C1 and M1 only partly, and the C1 fix had brought in a regression (N1). The coordinator set the
rule as a table, built here as written:
1. **A row from a learned account (gone ones count as held), student X.** No name → X, by the account. A name → every
   student on every roster is ranked by how strongly the name points at them (`ExamCore.nameStrength`, one order: 5 the
   exact full name · 4 near: each part exact or one slip · 3 a nickname or prefix of the first name with the last · 2 the
   first or last name alone, exactly · 1 a part, a prefix or a look-alike · 0 none). X only if the name points at X at all
   and at nobody else more strongly; a tie that includes X is X's (two Marias, "Maria" on one's account; two Avas). Anything
   else waits with both facts. **N1** ("Ali Khan" on Alice Khanna's account, "Alice Khanna" on Ali's, "Dana Hughes" on her twin
   Daria's) and **N4** ("Ali" on Alice's) now wait; a slip of X's own name, X's own first name, no name, still place.
2. **A placement whose basis is gone** (the account moved, or was forgotten and learned again for someone else, by any
   path) is judged again by the table against the account as it is now, whatever placed it, unless he placed it himself
   (`examRefile`, rule 3). **N3**: an exact-name test from an account then said to be another student's waits. Note the
   consequence: after "the account was learned wrong", the account's other tests with **no name** go to the account's new
   student (rule 1), not to Waiting as the first fix had it; those with a name that points elsewhere wait.
3. **Learning** (an address not learned yet) from a certain name: only when the address reads as that student first and
   alone, or among equals, or as nobody (`ExamCore.acctAgrees`). **N7**: "Maria Garcia" from maria.g@ learns.
- **N2:** on a row from a held account the question no longer says the answer teaches the account; it offers "and the
  school account is theirs from now on" (unticked: it teaches nothing, and says so).
- **N5:** with a header row the code column is never one whose header says name, email, username or account; nothing
  with an @ is a code (an address typed as the code is dropped; a real code beside it is kept); no request is made.
- **N6:** an account header in any words ("Your school email", "Email (school)", "School Email:"…), never one naming someone
  else; a headerless paste with two address columns reads no account and the paste box says why.
- **N8:** "the account was learned wrong" (not "Tally learned it wrong"); the toasts say that the account's other tests are
  judged again; "X's (as the account reads), and the account is theirs".
- **Guards:** exam-accounts section 8 and exam-core (each failed on 5a25f91, run in a worktree of it); the invariant suite's
  account rule is judged by its own oracle written from the table (`window.__inv.strength`, never the code's helpers), its
  roster now holds look-alikes (Khan/Khanna, Hughes Dana/Daria) and the account paste types the owner's look-alike; on
  5a25f91 it fails at sequence 110. "No needless questions" (the review's q4) is in exam-accounts: 28 of 28 with exact
  names and their own addresses placed with no question, 28 of 28 with a slip, first name only or no name placed.
- **The reviewer's probes re-run** (`/home/claude/tally-rerun/acct2`, `tally` linked to this repo): q1 (a, b, c) held; q3's
  question held; q4 14/14 and 14/14 in each half; q5 every header held, "code + address" held; q7 "Ali" held; q8 against the
  code (`q8b`, the reviewer's q8 evaluates the old expression inline) held. Lines still printed FINDING are the table's
  own rules, not regressions: q2 (no-name tests go to the account's new student), q3's second line and q7's "Ava" / no
  name (the account places by rule 1 or a tie), q5's two headerless two-address pastes (no account read, by the rule).

### School accounts: the third review, and the decision (17 Nov 2026; `/home/claude/reviews/tally-accounts3/REVIEW3.md`)
N1–N8 closed. Found:
- **F1 (Critical):** a classmate's exact first or last name plus an initial or a stray word tied with the account's student
  under `nameStrength` (every multi-word form that isn't first + last scored 1), so the tie went to the account: "Ali K." and
  "A Khan" from Alice Khanna's account, "Ava B." from Ava Nguyen's, "Ava Marie" (Nguyen's first and middle) from Ava
  Brooks's, all placed with no question on the first paste and later. The single word "Ali" waited, so an initial made the
  evidence weaker.
- **F2 (Medium):** an address that reads as nobody was learned from whichever certain name came first in the paste, even
  when another student's certain name came from the same address; blank rows then followed row order.
- **F3 (Low):** after Forget, his answer learning the account for someone else moved the forgotten student's tests, and the
  toast didn't say so.
- **F4:** the invariant's oracle was `nameStrength` typed out again (0 disagreements in 19,200 pairs), so it shared F1.

**The decision (the coordinator's, for now): in the shipped build AN ACCOUNT NEVER PLACES A ROW BY ITSELF. It learns, and it
suggests.** Why: three rounds of review found three different ways for the account to outvote the name typed (C1, N1/N4,
F1), each with the same result, a test silently on the wrong student; Croix may give a real unit test to real classes in a
few hours, and a fourth version of the ranking rule could not be reviewed in time. A wrong suggestion costs one press of
"Someone else"; a wrong placement costs a wrong grade nobody sees.
- **The switch:** `ACCOUNT_PLACES` (exams.js), `false` in the shipped build. With it off, a row that rules 1–2 would have
  placed by the account waits in Waiting for you with the account's student as the one-press suggestion and both facts on
  its line ("Turned in as no name from Ali Khan's school account (khana@…)", or the name typed). His press is his own
  placement (`how: 'you'`); nothing is placed by `'account'`. A certain name places by the name as on 6444eed, except where
  the learning rule asks (the address reads as someone else, or is another student's, or is learned as someone else's:
  those stay questions). Rule 3 still judges again a placement whose account moved, which now only ever makes a row wait.
  Only the test build's debug handle (`window.__tally.accountPlaces(true)`, stripped from the shipped page with the rest of
  `window.__tally`) turns it on: exam-accounts and exam-invariant run with it on, so the placing rule keeps being exercised
  for later. `tests/shipped-build.js` fails if the shipped page has the switch on, sets it twice, or carries the hook.
- **F2:** an address Tally has seen with two different students' certain names is learned from neither, and each name places
  itself (as on 6444eed); a blank row from it waits with no suggestion. All of a paste's new rows are in before any is
  matched, so the answer does not depend on row order. An account already learned is never overwritten except by his answer.
- **F3:** his answer's toast counts the account's other tests that refile judges again whether or not Tally still held the
  account ("1 other test from it is judged again against it: waiting for you, with them suggested where the name fits").
- **Words:** under the paste, "Tally uses the school account to suggest the student and learns it; you confirm. A name Tally
  is sure of still places a test by itself."; the Verified note says "Tally can suggest the student from a school account
  because…"; the row's line and the picker say "from X's school account". The switched-on wording is kept for later.
- **F1 and F4 are not fixed in `nameStrength`**: with the switch off it decides nothing that places a test.
- **Guards:** `tests/exam-accounts-shipped.js` (the switch as shipped): the reviewer's S1–S10 (69 rows): 0 placed by an
  account, 0 placed anywhere 6444eed didn't place them, the 16 exact own names place by the name, the 11 rows an account would
  have placed wait with the account's student suggested and one press puts each there; F2 both orders; his second paste (10
  rows, all wait), Forget, the answer, F3's toast, Undo exact; the q4 roster: 28 of 28 exact names placed with zero questions,
  28 of 28 slips / first names / blanks waiting with the right suggestion, 28 of 28 right after the press. On 522f4c4 it fails.

**For when placement is turned on later: try TOKEN DOMINANCE instead of the strength order** (the coordinator's rule; not
built). Score each typed token against each student: an exact name part 3; a nickname or one slip of a part 2; a prefix or
initial of a part 1; none 0. The account's student X takes the row only if X matches at least one token, and for EVERY
other student Y, X's score is at least Y's on every token (ties allowed); anything else asks. Before it places anything:
an oracle written from that sentence alone (not from the code), and the property "adding evidence for Y never makes X more
likely" (adding a token that matches Y, or upgrading a token's match to Y, never turns a question into a placement on X),
checked over generated names on rosters with look-alikes, twins, shared first names and first + middle names. With it,
"Ali K." from Alice's account asks (the token "Ali" scores 3 for Ali, 1 for Alice), "Ava Marie" from Brooks's asks
("Marie" 3 for Nguyen, 0 for Brooks), "Ava" on either Ava's account places (a tie on the only token).

- **Suite run on the build that ships** (`99841e8`, ACCOUNT_PLACES off): **78 suites · 2,557 passed · 0 failed · 0 skipped**
  (17 Nov, 3:13 am; `build.py --check` passes; Tally.html SHA-256
  `48d8a41ef3a7dad8389f067d761acde8b9ffe856ffdaeb1fe80273939abeeb56`). The coordinator then ran the third review's probes on a
  copy of it: first paste, 69 rows against `6444eed`: 59 the same, 10 where this build asks and the old one placed, **0
  placed by an account, 0 placed where the old build asked**; second paste: every line held, no row by an account.

### Suite runs
- Before any change (`61d4374`): **70 suites · 2,228 passed · 0 failed** (`node tests/run.js`).
- After, first run (`ffb456d` + the layout fixes): **72 suites · 2,349 passed · 3 failed**. Two were checks of what this
  change changes on purpose: `audit-oct22.js` asserted `connect-src 'none'` (now asserts the shipped page reaches
  https://mrshaffer.org only, and never 127.0.0.1) and `header.js` "Seating too" listed five tabs. The third,
  `audit-nov15-grad.js` GRD-01 round 2, is a timing check (6,534 ms against a 4,000 ms ceiling) on a machine at load
  ~9 on 2 cores; it passed alone (5 suites rerun: 236 passed, 0 failed). Changed suites: `header.js`, `shell.js`,
  `audit-oct22.js` (expectations only).
- `5b92694` (parts 1–3): **72 suites · 2,352 passed · 0 failed**.
- `b8b659f` (part 4, the review's T items): **72 suites · 2,370 passed · 0 failed**.
- Part 5 (CHANGES §9, time allowed; touches only examcore.js, exams.js, the fixtures and the two Tests suites): exam-core
  78, exam-e2e 66, header 55, shell 59, style-contract 14 passed, 0 failed (the whole suite was not run again for it).
- Review fixes (`5889a39`): **73 suites · 2,419 passed · 1 failed**. The failure was `audit-nov15-data.js` DAT-06: the
  review fix had replaced the storage-full toast's wording from the deep audit; the audit's sentence is back, with the
  measured breakdown (`whatFills`) after it. Rerun: audit-nov15-data 12, exam-core 106, exam-e2e 78, exam-storage 8
  passed, 0 failed.
- Second review (`414a2ab`): **74 suites · 2,437 passed · 1 failed**: `style-contract.js`, a bare `999px` radius in the
  new list's CSS; now `var(--r-pill)` (`ccd32f0`), style-contract 14 and exam-core 110 passed on the rerun. The Tests
  suites in that run: exam-core 110, exam-e2e 82, exam-invariant 9 (2,000 sequences, 11,649 actions, 0 violations),
  exam-storage 9.
- Third review (`72d3002`, the shipped pages rebuilt last): **75 suites · 2,446 passed · 0 failed · 0 skipped**. Tests:
  exam-core 110, exam-e2e 87, exam-invariant 10 (2,000 random sequences, now with pastes during a fetch: 0 violations),
  exam-storage 9, shipped-build 2 (`build.py --check`: Tally.html, index.html and Scrub.html are the build of the sources).
- After the dummy run (`4dcaf9c`, shipped pages rebuilt): **75 suites · 2,462 passed · 0 failed · 0 skipped**. exam-core 113,
  exam-e2e 100, exam-invariant 10 (2,000 sequences, now with Delete and Bring back), exam-storage 9, shipped-build 2.
- School accounts (`9657e39`, shipped pages rebuilt): **76 suites · 2,494 passed · 0 failed · 0 skipped**. exam-accounts 26 (new),
  exam-core 119, exam-e2e 100, exam-invariant 10 (2,000 sequences, now with school accounts), exam-storage 9, shipped-build 2.
- Lesson tests (`8823ed4`): **77 suites · 2,515 passed · 0 failed · 0 skipped** (exam-lessons 16 new, exam-core 124).
- The two accounts reviews (`31c755a`): **77 suites · 2,539 passed · 0 failed · 0 skipped** (exam-accounts 41, exam-core 133,
  exam-invariant 10 with the table's oracle and look-alikes, 2,000 sequences). The first full run after the first review
  failed once (exam-invariant, Undo after a reopened row; fixed in `9384f70`).

## Deep audit, 15 Nov 2026: found, fixed and left (the full list is `review/audit-nov15/RESULTS.md`)

Croix: *"I want you to run a deep dive on the cores and engines that make up tally. Look at all edge cases. I need
all of the math and the information absolutely correct at all times. Graphs, what ifs, charts, everything ... Don't
make any decisions before running it against a counter agent."* (A first start on Fable agents was stopped: *"using
fable only was ridiculous and burning usage. Use the most efficient model with the highest quality output."* All
agents then ran on Opus 5.5.) After the findings were logged: *"Look carefully over the results and make the changes
you think are best."*

**How it ran:** 12 auditors (one per engine, each with its own recount and a reproduction per finding) → 12 counter
agents (tried to refute every finding) → 10 fixers (one file or region each, a failing-first check per fix) → 4
counter-reviewers on the merged fixes (26 more problems, several caused by the fixes themselves) → a second round. Briefs, reports,
reproductions, fix plans and the reviewers' probes are all in `review/audit-nov15/`.

**Full suite after the fixes: 70 suites · 2,228 passed · 0 failed** (59 suites · 1,933 before; the ten `audit-nov15-*`
suites are new).

**The core arithmetic held**: the Focus grade, IXL points, copy order, what-if math, the Lab's statistics and date
math matched independent recounts with zero disagreements. What was wrong sat at the edges: which student's row,
which units, which import, which label. About 90 defects were fixed; `RESULTS.md` lists them, the ten calls made for
Croix, what was left for him, and what is logged.

**What a later session must keep to** (each has a check in `tests/audit-nov15-*.js`, ten suites):
- **A student's gradebook row** is found with `gbIndex` / `gbIdKey` / `gbRowMatcher`: Focus ID, then the exact name,
  then a plain name only one row has. Never `findIndex(norm === norm)`: `norm()` strips the "(ID …)" mark.
- **Per-student records** (notes, family, report log, conference forms) are keyed with `stuKey(sec, name)`.
- **Pool classes** keep the course export's keys (`sec.poolKeys`); a student who changes classes takes his bests only
  on the same Focus Student ID (`sec.bestIds`, `carryBest`); `rekeyClass` moves best, skips, ignored and history.
  IXL accounts are still matched by name and position: two students of one IXL name in a course is the known weak
  spot (see RESULTS "Left for Croix"). The real fix is an ID key.
- **IXL history entries** may carry `own` (a student's own counted total where it differs from `ua`) and `best` (the
  best-score basis): the load, file-load and Board-save whitelists keep both. **Grade snapshots** carry their rules;
  `prevGradeSnap` is null when two imports cannot be compared (`snapsComparable`): say "grading settings changed",
  never "first gradebook". Only columns with a counted cell carry a category into that comparison.
- **Retakes:** `retakeStatus` gives `need` (skills that fill the Focus column) per unit; a 0-point column is never
  missing work; an excused IXL column does not block; a column is IXL only when `gbUnitFor` maps it; `owedWork`
  agrees (a column is done at `min(a.max, the student's own list)`; an empty own list is neither owed nor earned).
- **A closed quarter** shows the kept Focus `final`; Tally's recount beside it, labelled, only when it differs.
- **`unitClosed`:** a unit whose test date is in the live quarter or later is not past (units are not taught in
  number order).
- **Dates:** `localDayOf` to show a timestamp's day; a gradebook is dated `exportedAt || importedAt`; quarter and
  test dates are kept when the box is left; `quarters()` falls back to `Q_ENDS` when stored ends are out of order.
- **No school:** `NO_SCHOOL` and `LAST_SCHOOL_DAY` sit beside `Q_ENDS` (2026-27 only: add them to the rollover).
  Spring break (22-26 Mar 2027) came from calendar sites, not the district's PDF: Croix to confirm.
- **Charts:** `histBins(max, bin)` (one bar per value in bins of 1, the same for every row); `tenth` / `fmt1` round
  half up with the engine's slack and `roundPct` rounds every percent; `asOfLine` prints both ends of "as of".
- **Seating:** links are read from either student (`seatLinks`); room Undo never restores a chart wholesale.
- **Saves:** `save()` holds another tab's changes while Settings has unsaved edits; only the removal of Tally's own
  key makes another tab start over; a veiled page prints only the veil.
- **The test build** exposes every top-level name as `window.__all` (build.py, test build only).

## The quarter's IXL on the board: one pie a class (15 Nov 2026)

Croix: *"Can I get an option on the board to show all ixls for the current grading period on one pie for each
class."*
- **Where:** Board → Data Lab → the data-set menu → **"Quarter N IXL · skills at goal"** (beside "All assigned units"),
  shown as **Circle graph**. The id is `ixl:quarter` whatever the quarter, so the choice carries over when the
  quarter changes; the name comes from `liveQ()`.
- **What it counts:** `openUnits(sec)` (app.js): the class's units that are assigned, have counted skills and are not
  from a quarter it has moved past (`unitClosed`): the same "this quarter's IXL" the Students page, the weekly report
  and the still-owed list use. Not the units ahead of "Working in".
- **The pie** (`labSeries` → `cells`, `pieParts`): every skill of those units once for each counted student, on the
  student's own list (`activeFor`): **At goal / Below goal / Not started**, the same three slices a single skill's pie
  has, so the slices count skills, not students; the line under the title says "every skill counted once for each
  student" and names the units ("Units 3–5"). Each card: "n = 16 · 35 skills each" (the count is dropped when lists
  differ inside the class). A whole course ("All accelerated together", one class vs the course, both courses) adds
  the classes' counts (`labPool`). A class under 5 counted students is not drawn, as everywhere on the board.
- **The other forms** use each student's skills at goal on the quarter's units (box, dots, histogram, stem, bar,
  class averages; Points or %). **Line graph:** each class's average share of the quarter's skills at goal at each
  import *of the quarter* (imports dated on or before the previous quarter's end are left off: nobody had started).
- **His reading, decided without asking** (he was on his phone; easy to change): "all IXLs on one pie" = the pie is
  made of the IXLs (skills), as his single-skill pies are, not of students bucketed by how far along they are. If he
  wants the student-bucket pie for the quarter, it is `pieParts`' ordinary branch: drop the `x.cells` case.
- **A class reads its quarter from its own gradebook**, so a class one export behind can count other units than the
  rest. Then the line under the title says "each class's own units for the quarter" and names no span.
- **Board save:** each class carries `openUnits` (the unit names). The save holds no kept quarter and no hand-matched
  column, so worked out again there Unit 1 came back into Quarter 2 (tested): `openUnits()` uses the carried list
  when a class has one. Only a Board save's classes have that field.
- "IXL and a test" does not offer it (its own pickers take single units and All assigned units).
- `tests/quarter-pie.js` (37 checks): Quarter 1 → Quarter 2 with the same choice, recounts of every pie, a modified
  list, a small class, pool / vs / both courses, the other forms, the line, a Board save on another browser, a class
  an export behind, nothing assigned.

## The privacy screen (14 Nov 2026)

Croix: *"Can you make a privacy screen. So if I haven't used it in x amount of time it blurs the screen."*
- `settings.privacy` = minutes untouched before Tally is hidden: Off, 1, 2, 5, 10, 15; **default 5** (Settings →
  Files, above Autosave). `veil()` / `unveil()` / `veilTick()` in app.js; `#veil` in app.html.
- Hidden means: every top-level element is blurred (28px) and `inert` (no click, no Tab, no shortcut: a window-level
  capture key handler swallows the key that wakes it), under a cover with a card saying why and a **Show Tally**
  button. A click anywhere or a key press shows it again; moving the mouse does not (a bumped desk mustn't uncover
  it). Any use, mouse movement included, restarts the clock; coming back to the tab after the time has passed hides
  it at once.
- Without a PIN it is a guard against eyes on an unattended screen: anyone at the keyboard can bring it back.
- **The PIN** (Croix, same day: *"Oh yeah a pin would be great!"*). Settings → Files → "Ask for a PIN instead": 4 to
  8 digits, typed twice; Change / Remove need no PIN (Settings is only reachable when Tally is showing). With one set:
  the hidden screen has a PIN box (digits shown as dots; `type=text` + `-webkit-text-security`, so the browser never
  offers to save it); a click or a key no longer shows Tally; **a reload stays hidden** (`tally.veil` in
  localStorage); a Tally opened after the time has passed starts hidden (`tally.use`, the last-use stamp, written at
  most every 30 s, only while a PIN is set); five wrong tries wait 30 seconds.
  - The PIN is per computer: `tally.pin` = { salt, hash } in its own localStorage key, never in `state`, so it is not
    in a Full save and can't be merged or adopted from another tab or file. "Clear data" removes it (`pinClear`).
  - **Forgotten:** "Forgot the PIN?" on the hidden screen takes one of his own Full save files as proof (`ownSave`:
    a Full save in which at least half of this Tally's classes appear with four in five of the same students). The
    file is only read, nothing is loaded from it; the PIN is removed and Tally shows. A made-up save, a save of other
    students or a Board save is refused. So a PIN without any Full save can't be recovered: setting one with no Full
    save on record says "make a Full save now".
  - What it is not: encryption. The data is still plain in this browser's storage (dev tools, or another local page,
    can read it: review item on file:// storage). The PIN keeps hands and eyes off an unattended screen.
- Never hides: with no class loaded, in a Board save, on the Board (`lbMode`) or a student's Show page (`showMode`):
  those are there to be looked at and carry no names.
- On demand: "Hide the screen now" in the finder (type "hide").
- `tests/privacy-screen.js` (36 checks; `__tally.idle(ms)` moves the clock).

## Remove a print (14 Nov 2026)

Croix: *"I printed off worksheets a few weeks ago as an experiment and tally is still expecting and tracking for them
to come back. Is there a way to delete that instance?"* then *"Yeah add a remove this print option."* Clear the list
only marks each student's latest report `cleared`; the reports stay on the students' pages. **Reports tab → Reports
out and back → Remove a print** (`openRemovePrint`, `printsOf`, `removePrint` in students.js) lists each day's print
for the class (date, week, how many reports, how many back) with a Remove button: it asks, then deletes that day's
entry from every student's `reportLog` in the class, with one Undo. With the newest print removed the list falls
back to the print before it. Per class, like Clear. tests/family.js (section 4).

## Review: item 4 parked, item 9 judged, the small ones done (14 Nov 2026)

- **4 (Hide names → initials) is parked by Croix:** *"Leave the initials for now, and skip 4. I'll figure it out
  later."* Initials stay; don't change Hide names until he says what should replace them.
- **9 (Board file keeps one unnamed IXL row per student) is NOT built, on purpose.** Looked at what the Board reads:
  the Lab's per-unit and all-units plots, per-student skill skips, and the Race's growth between snapshots
  (`history.per` / `history.pu`, joined by the stand-in key) all need a student's skills to stay together, and
  students who join mid-year make a per-unit shuffle give wrong growth. Shuffling per unit would trade a small risk
  (someone must get the JSON file off the panel and already know a classmate's exact scores) for wrong numbers on
  the student board. The real fix is a different Board file: no score matrix at all, only the finished lists each
  chart draws (the way `boardGrades` already carries course grades). That is a project of its own; ask Croix before
  starting it. Meanwhile the README says plainly that IXL scores travel as unnamed rows.
- **11, done:** tab-separated exports go through the quote-aware reader (`sniffDelim` + `csvToRows(text, delim)`,
  parser.js: a line break inside a header cell no longer cuts the row; a comma file with a stray tab stays comma);
  wrong-file messages say what the file looked like and what Tally takes (a gradebook with no students, a damaged
  save, a non-spreadsheet, anything else); the print screen's heading is "One report per student" (it is one sheet,
  two sides); "Quickest way" says "N steps for the student · M copies into Focus for you" so the count matches the
  list; seating's "gone" date is the local day.
- **11, judged not a defect:** `#btnHide`'s aria-pressed (pressed = names showing, and the label states the state:
  consistent and tested in header.js).
- **11, still open:** categories can't be added or renamed (matters only if Focus has more than his three);
  duplicate assignment names told apart by column order; the Students header's quarter wording in a mixed-quarter
  state; Grades at 1366×768 (belongs with the navigation redesign). And **10**, the school-year rollover, before
  August 2027: needs Croix's decisions on what a new year keeps.

## Hostile review, 14 Nov 2026: the backlog (nothing here is built yet except where said)

Croix: *"run over tally with an aggressive reviewer that wants to break or criticize everything. Then look over it's
legitimate criticizems and give me a priority list of possible upgrades or fixes."* A separate reviewer attacked a
copy of the repo (33 findings, most reproduced with throwaway scripts; the scripts were not kept). Vetted list, in
the order recommended to Croix. "Checked" = the claim was confirmed in the code by the session that vetted it; the
rest rest on the reviewer's own reproduction.

1. **DONE 14 Nov (see the section above).** Gradebook reading that silently changes grades (likely feeds his real Focus mismatch). Checked.
   - a column whose header has no "N Points" gets `max = null` and `computeGrade` skips it with no notice;
   - one percent cell in a column sets the whole column's max to 100 (`if (pct[j]) max = 100`, parseGradebook);
   - 0-point (extra credit) columns are dropped; `missingRe` reads "Late", "-" and "—" as NHI = 0 and `excusedRe`
     reads "I", "Inc", "E" as excused: guesses, not Focus's documented codes; scores below 0 or far above max pass.
   Fix: notice + ask instead of guessing; then re-check against a real export.
2. **DONE 14 Nov (see the section above).** "See why" states coincidences as facts (`gradeDiff`, built 13 Nov). With Focus's grade off by a random 1 point,
   every student got 1–9 single-cell "explanations", all false; `tests/corr-match.js` plants only true causes. Fix:
   name a cell only when it is the single explanation, word it "would match if", say nothing per student when most
   of the class is off or the gap is 1 point, search weights and categories together, add a noise test. Related:
   `gradeOff` returns nothing when the fit is exact although screens grade from the stored map; "Use these weights →
   Undo" restores weights but not categories `applyCategories` moved.
3. **DONE 14 Nov.** Two students with the same name show one student's numbers (`openProfile`, `studentSummary`, `findStudent`
   look up by name; `gb.ids` is parsed and unused). Fix: key by Focus Student ID.
4. **"Hide names" initials identify everyone** (23 of 23 unique in the real class; Reports calls the initials list
   "safe to post or project"). Croix's call on what replaces initials.
5. **DONE 14 Nov.** Typing in one tab is wiped when another Tally tab saves (the `storage` listener closes the modal).
6. **DONE 14 Nov.** Home and Students take ~0.5 s per render at 6 × 30 × 60: `fitCategories` runs uncached per class per render.
7. **DONE 14 Nov.** "IXL at goal" differs between Grades and Students after a quarter closes (`ixlVsTests` vs `ixlFor`).
8. **DONE 14 Nov.** A gradebook `cleanGB` rejects disappears with no message, and the next save makes it permanent.
9. **The Board file keeps one consistent IXL column per (unnamed) student** across every skill: a known pattern
   finds a full record. Gradebook columns are already shuffled per assignment; IXL should be too.
10. **Before August 2027: the school year never rolls over.** `Q_ENDS` is 2026–27 only and `mdToISO` takes its year
    from it, so next year's gradebook files into this year's closed Q1 and goes quiet. Checked.
11. Smaller: tab-separated exports with multi-line headers parse wrong (`fileToRows` splits lines before quotes;
    checked); categories can't be added or renamed; duplicate assignment names are told apart by column order;
    wrong-file messages name the wrong thing; the weekly report says "one page per student" and prints two;
    "Quickest way" says 3 steps over a list of 4; `#btnHide` aria-pressed is wrong; seating's "gone" date is UTC;
    Students header says Quarter 2 over Q1 grades; Grades at 1366×768 is mostly header.
12. Judged low or not worth doing now: any local HTML file can read Tally's localStorage (true of every file://
    page in Chrome; worth one line in the Guide); full names in `data-` attributes with names hidden (needs dev
    tools on his laptop); long one-line functions (the repo's house style).

Held up under attack: HTML injection through every import (names, skills, units, assignments) across all screens
and print popups; no visible name with names hidden; name matching (apostrophes, hyphens, accents, suffixes);
unreadable saved state is kept with a message; rounding; the diff dialog's focus trap. Not covered: storage quota
over a full year, the tablet, FAST/Quickview/PDF imports, the seating algorithm, conference printing, DST edges.

**Fixed the same day from the review:** the unit-name reader now reads "Unit 3/4 Test", "Unit 3 and Unit 4 Test"
and "Units 3, 4, and 5 Test", and "Re-Assessment" / "Test Corrections" are not unit assessments.

## M7's test dates moved (18 Nov 2026, M7 ruling 57; session_01W9n2X1DGdhkjT92EJfNN3K)

Croix moved M7's Unit 10 test past Thanksgiving (Tue–Wed 1–2 Dec) and put Unit 13 before the winter break (Tue–Wed
15–16 Dec, its grade in Q3 "so they can make it up if needed"); Unit 8 now closes the year (Thu–Fri 22–23 Apr).
`quarters.js` TEST_DATES carries the new on-level list — it is only the starting list of a Tally with none saved:
**Croix's own Tally keeps the list he edits in Settings → Course → Test dates, so M7's Unit 10, Unit 13 and Unit 8 rows
there are his to change** (he was told). Closing Q2: leave Unit 13 unticked so its IXL stays owed in Q3. Two pinned
checks moved with the data: test-dates.js (the next on-level test after 4 Nov is Unit 10 on 1 Dec) and
audit-nov15-quar.js TIM-09 (typing 21 over Unit 10's last day, now Dec 2, keeps Dec 21).
The full suite then: 2555 passed, 2 failed — shipped-build.js (the uncommitted Tally.html, gone once committed) and
weekly-layout.js, which fails this week without the change too: it expects the retake notice's HOWL days to be Wed 25 and
Thu 26 Nov, which are Thanksgiving break, and the notice (rightly, RPT-09) names Wed 2 and Thu 3 Dec. A date-dependent check
to fix: it should take the next school-week Wednesday and Thursday.

## Outside review (Gemini), first half of the file: what was taken, changed and declined (29 Nov 2026; session_01W9n2X1NAfuqoVBaEr3cnuR)

Croix had Gemini audit the built `Tally.html` from the top down to `renderGrades` (the parser, the seal, `examcore.js` and
the first part of `app.js`) and brought its "critical and high-impact" list here: *"Weigh them against your own thoughts.
If they make sense push them."* Each item was read against the source before anything changed. The rest of the file
(`renderGrades` to the end of the app's script, without pdf.js and with the conference form's artwork cut to a placeholder)
went back to him as fourteen `.js` chunks under 80 KB for the second half of that review; those are not in the repo.
`tests/review-nov29.js` (25 checks) pins everything below.

**Taken as proposed**
- `parser.js` `inflateRaw`: malformed input now throws instead of decoding to garbage. A Huffman code past 15 bits, a
  back-reference before the start of the output, a stored block whose LEN and NLEN disagree or whose data runs past the
  input. Added in the same spirit (mine): length symbols above 285, distance symbols above 29, HLIT/HDIST out of range,
  a repeat code with nothing to repeat, and code lengths that overrun. A valid file decodes byte for byte as before
  (every member of every `.xlsx` fixture, and zlib levels 0/1/6/9).
- `readZip`: a cut-off central directory says "Bad zip central directory" instead of DataView's RangeError; an entry
  that points outside the file says "Bad zip entry"; the entries dictionary has no prototype.
- `examcore.js`: the internal dictionaries keyed by outside strings (`byQ` in `readRecord`; `by` in `placeAll`; `held`,
  `holds`, `claimed`, `byStu`, `days`, `go`, `other` in `flags`) are `Object.create(null)` through a `dict()` helper.
  **This one was a real crash**: a Form row whose code was the word `constructor` threw "by[c].push is not a function"
  in `placeAll` and `flags`, which is the Tests screen. What these functions return keeps its plain-object shape.
- `computeGrade`: `cats` has no prototype. The real case behind it: a column mapped to an unweighted category named
  `toString` or `constructor` found the inherited function and its points were added onto that function instead of
  the grade. Ordinary category names grade exactly as before.
- `openGbQuestions`: pressing a chip redraws the dialog, which destroyed the chip and dropped keyboard focus to the
  page. Focus now returns to the same chip, and the list keeps its scroll.
- `.letters` CSS: the B–F washes are scoped to `.gcard .letters` and `.hchip.letters` like A; a doubled
  `.hchip.letters i.A` and a doubled `#top .ibtn:focus-visible` are gone. Nothing renders differently.

**Taken, but changed**
- `csvToRows`: Gemini's rule was "a quote opens a quoted field only when the field is empty". Used "empty or only
  spaces" instead, so `a, "b,c"` keeps reading as it always has; a quote in the middle of an unquoted field (an inch
  mark) is now a literal character instead of swallowing delimiters and line breaks up to the next quote. `sniffDelim`
  follows the same rule. Every CSV fixture reads identically before and after.
- `--ink-soft`: the finding is right (4.18:1 on `--sand`, 3.88 on `--grid`, 3.78 on `--coral`; AA wants 4.5). Gemini
  proposed `#525C75`; it is now **`#59637C`**, which clears 4.5:1 on all eleven surface tokens (white 6.00, cream 5.50,
  sand 5.08, grid 4.71, paleturq 5.22, coral 4.59, the grade washes 4.79 to 5.35) while moving about half as far from
  the old value, to keep the step down from `--navy`. The seating chart's door label (`SEAT_SVG_CSS`) carried the old
  value as a literal and moved with it. **This is a visible change to every piece of secondary text; if Croix wants the
  old softness back somewhere, the answer is ink-soft only on white and cream there, not the old value.**
- The dialog's name: `#modal` no longer carries a hardcoded `aria-label="Settings"`. `app.js` already named an opening
  dialog by its `h2`, but a dialog that redrew itself while open lost the name (the new `h2` had no id). `nameModal()`
  now runs on open and on every change inside the dialog; a dialog with no heading is "Dialog".
- `wireScatter`: the popover could only overflow when it was wider than the chart. `.scpop` can no longer be wider
  than its chart (`max-width:min(280px,calc(100% - 4px))`), and the clamp centers it if it ever is.

**Guards for things that were not live bugs** (said plainly so nobody later reads them as fixed holes)
- `scatterSVG`'s color: its one caller passes `classColor()`, a constant from a fixed palette, so nothing could be
  injected. Only a hex color reaches the `style` attribute now.
- `teacherLink`: the site address is already checked where it enters (`cleanExam`, the `#xtSiteSave` handler). The core
  now also returns `#` for anything that isn't http(s).

**Declined**
- "Add `role="alertdialog" aria-modal="true"` to `#ask`": `ask()` already renders its box with exactly that, and
  `aria-labelledby` on the message.

**Left, known**
- `placeAll`'s returned `place` and `state` are plain objects, so a record whose code was literally `__proto__` would
  be mishandled (not a crash). A record's code has to match `XCODE` (twelve characters of the code alphabet) before
  Tally keeps it, so it can't arrive; changing the returned shape wasn't worth the risk to their readers.
- Maps keyed by assignment name elsewhere in the app (`sec._map`, `g.ec`, `g.codes`) are still plain objects. A Focus
  column would have to be named `constructor` or `toString`. Not chased.
- The scroll half of the `openGbQuestions` fix has no check: the fixtures' dialog is too short to scroll.

The full suite: 78 suites, 2557 passed, 0 failed before the change (run on an untouched clone of `afd9e58`); 79 suites,
2582 passed, 0 failed after (the 25 new checks; `shipped-build.js` run with `ALLOW_DIRTY=1` because the commit came after
the run). Implemented by a delegated Opus 5.5 session from a written spec; the diff was read and the suites run here.

## Class lists: names for Deckhand (1 Dec 2026)

Deckhand (his classroom board) runs from his website now, where it has its own browser storage, so its name picker had
no class lists; Tally is where the rosters live. Croix: *"can you have tally kick out both a roster with both first names
only as well as a first and last name if I need it. Let me toggle."*

**What was built** (`openClassLists` and the helpers above it in `app.js`, after `showCopyBox`; CSS `.clPanel` / `.clCard` in
`app.html`): one dialog, **Class lists**, with a two-option toggle **First names | First and last** (default First names),
one card per class that has students, in period order (the period label, the student count, the names as they will
leave), and three ways out: **Copy** per class (one name per line: Deckhand's roster boxes take commas or new lines),
**Copy all** (a "Period N" line, its names, a blank line between classes; a class with no period number heads its block
with its label), and **Download for Deckhand** (one file for every class). Copy goes through `legacyCopy` then the
clipboard API, and falls back to `showCopyBox` (which now takes a third argument for where the text goes) as every other
copy does; the file goes through `downloadJson`, the Full save's own path.
- **Where it lives:** Actions → **Class lists…** (both a class's menu and All classes'), **Settings → Files** under its own
  "Class lists" heading (after Share, before This computer; the Files tab's subtitle names it), and the search box
  ("Class lists", an action). It is an export, not a save: the Files tab still offers exactly two saves, Full and Board,
  and the button and its line never say "save".
- **The toggle** is `settings.classLists` (`'first'` | `'full'`, anything else reads as first), in `migrate()`'s whitelist,
  so it survives a reload and rides the Full save with the other settings. Not in the Board save (whose settings are a
  list of their own and hold no names) and not in `workPrint()`: flipping it is a view choice, like Hide names and
  Details view, so it does not count as unsaved work (and never sets off an autosave on the Google Site).
- **The names** (`classListNames`): each class's own students as the Students tab lists them (`classStudents`: the roster
  rows, which follow the Focus gradebook, in Focus order, plus any gradebook name the roster lacks; IXL-only names left
  out; inactive rows were already dropped at import; a class with no roster lists its IXL names by last name, as its grid
  does). The mark two same-name students carry in a gradebook ("(ID …1234)") is taken off. Split and cased by Seating's
  helpers, `splitDisplay` + `seatParts` (`titleCase`: McDonald, O'Brien, De La Cruz, Smith-Jones; the same casing as
  `niceName` on the student page, which the suite checks name by name), so the middle name never shows and a student's
  **"Shown as"** first and last name in Seating (`sec.seatInfo[display].nick` / `.shownLast`, the only goes-by name Tally
  has) wins in both modes. A comma or line break becomes a space, spaces collapse, 40 characters at most.
- **The collision rule (First names):** within one class, students who would print the same first name (case ignored) get
  the shortest start of their last name that no other one of them shares, with a period: "Ben M." / "Ben R."; "Ben Ma." /
  "Ben Mi." when the initials match; the start never ends on an apostrophe or a space ("Cal O'B." / "Cal Or."). When no
  start tells them apart (one last name starts the other: "Gus Mill" / "Gus Mille.", or the same name twice: "Hal Moss"
  twice), the whole last name; it never loops. Only the students who collide get a suffix. First and last mode is
  "First Last".
- **The file for Deckhand** (`classListFile`), exactly this shape (Deckhand's reader is built to it; do not change it
  without changing Deckhand):
  ```json
  {
    "tool": "Tally",
    "kind": "class-lists",
    "v": 1,
    "made": "2026-12-01",
    "names": "first",
    "classes": [
      { "period": 1, "label": "Period 1", "names": ["Ava", "Ben M.", "Ben R.", "Cal"] }
    ]
  }
  ```
  `names` is `"first"` or `"full"`; `made` is the local date; `label` is the class's label as Tally shows it ("1st Period ·
  Accelerated"); `period` is an integer 1–99: the class's own period (`sec.period`), else the one number in its label.
  A class with neither (or a second class on a period already taken) is left out of the file, and the dialog's footer
  says so in one line ("Not in the Deckhand file: Team Wolf (no period number in its name)."). File name `Tally class lists
  (first names).json` or `Tally class lists (first and last).json`. **What Deckhand does with it:** Deckhand 7.68's
  Settings → Rosters → "Import a class list file…" fills its period boxes from it by period number; pasting a class's
  Copy into a box works too.
- **Hide names:** the dialog draws no name and no initials, not even into its markup: each card keeps its label and count,
  a line says "Names are hidden. Turn on Show names to see, copy or download the class lists.", and Copy, Copy all and
  Download are disabled (and their handlers are not wired). What Hide names shows elsewhere is unchanged (item 4 is
  still parked).
- **Privacy:** nothing leaves the browser but the file he downloads and what he copies; no network. The dialog is a
  `#modal` with the `private` backdrop, so the privacy screen and the PIN cover it like any teacher screen.
  `openClassLists()` returns at once on the Board (`lbMode`), on a student's Show page (`showMode`) and in a Tally that
  holds a Board save, so nothing student-facing can reach it.
- **Empty:** with no class that has students, the dialog is one line: "No class lists yet. Drop a Focus gradebook on
  Tally, or paste a roster in a class's Settings, first."
- New suite `tests/class-lists.js` (51 checks, invented names only). Screenshots for review were taken at 1366×768 and
  1920×1080 outside the repo.
- The new Actions item moved three expectations (expectations only): `header.js` and `shell.js` list the menus;
  `saving.js` lists All classes' menu and now also checks that only Board save and Full save in it say "save";
  `hardening.js` reaches Quarters from the class menu by keyboard (End, then three ArrowUps, was two).
- Suite runs: before the change, on an untouched copy of `0b2eb97` (`git archive`, run beside the other run on 2 cores):
  **79 suites · 2,579 passed · 0 failed**, `exam-invariant.js` stopped at its 1,200 s limit with 8 of 10 passed; alone it
  passed 10 of 10 (738 s). After: **80 suites · 2,628 passed · 5 failed**: the three expectations above, GRD-01 round 2
  (the timing check: 6,283 ms against 4,000 under the doubled load) and `shipped-build.js` (the shipped pages are
  uncommitted); rerun with the expectations moved and `ALLOW_DIRTY=1`, those five suites and `class-lists` passed
  (154 passed, 0 failed), so **2,633 passed, 0 failed** in all.

## A7's Unit 11 test moved to Mon 14 Dec (4 Dec 2026; session_01W9n2X2BSmZxhWECQkTD61u)

Croix, 4 Dec, 9:38 pm: *"We did one, infinitely many, and no solutions today in a7. Can you adjust the calendar and website
and anything else needed accordingly"*. A7 began 11.03 a class day behind its plan, so its Unit 11 test moved from Fri
11 Dec to **Mon 14 Dec** (his choice over teaching 11.07 and 11.08 in one day; A7's NOTES and Windmill's HANDOFF of
4 Dec have the plan). `quarters.js` TEST_DATES carries that one date; with it the accelerated list is the plan's test
days again, unit for unit (checked against Windmill's spine `a2018ff`; the on-level list already was).
**It is only the starting list of a Tally with none saved: Croix's own Tally keeps the list he edits in Settings →
Course → Test dates, so A7's Unit 11 row there is his to change (he was told)** — the weekly reports' test reminder
reads that list. The test is in Q2's last week: whether Unit 11 is ticked when Q2 is closed is his call (M7's Unit 13,
tested 15–16 Dec, is left unticked so it counts in Q3).

`Tally.html` and `index.html` rebuilt: against the files before, the two lines of that list and nothing else
(`build.py --check` held before and after). No suite pins the date. Run: the eight suites that read test dates and
`shipped-build.js` — 293 passed, 1 failed (`shipped-build.js`, the uncommitted pages, gone once committed), and
`round6.js` passed its 32 checks and then died at its line 114 (`page.pdf`: "Page is already being printed"); it does
the same on the files before this change, in this session's browser. The full suite was not run.

## A7's Unit 11 test moved to Thu 7 Jan (10 Dec 2026, night; session_01W9n2X2HBoyvweBzE8ZapYV)

Croix, 10 Dec, 10:35 pm: *"I'm going to move the a7 test back to after break. I want the students to focus on missing
assignments and makeup work. However lessons will still continue and students who want to test before break may."*
A7's ruling 62 (A7's NOTES and Windmill's HANDOFF of 10 Dec have the plan): the Unit 11 test is **Thu 7 Jan**, open on
request any day of 14–18 Dec, its grade and IXL in **Q3**; Unit 7's test is **Fri 15 Jan** and Unit 10's **Fri 29 Jan**.
`quarters.js` TEST_DATES carries those three dates; the accelerated list is the plan's test days again, unit for unit
(checked against Windmill's spine `7395c7c`). **It is only the starting list of a Tally with none saved: Croix's own
Tally keeps the list he edits in Settings → Course → Test dates, so those three rows there are his to change (he was
told)**, and Unit 11 is left unticked when Q2 is closed so it counts in Q3.

`Tally.html` and `index.html` rebuilt: against the files before, the comment and the line of that list and nothing
else (`build.py --check` held before and after). No suite pins the dates. Run: `test-dates`, `weekly-layout` and
`report-redesign` — 79 passed, 0 failed. The full suite was not run.

## Focus's Grade column behind its scores; FAST results without a student (10 Dec 2026; session_01W9n2X2sfECQyD3u9dc18PD)

Croix, 10 Dec, 7:51 am: *"There's a bug in tally where when I update the focus grades, upload a new copy of the gradebook,
and it says those that I updated are off. But they are never off. It fixes itself eventually but it almost always does
that. Also, I uploaded my fast test results. Most of the students it tagged to a name but there were a few it couldn't
figure out but didn't give me the option to assign them."*

### "Those that I updated are off"

**What it was not.** Read first as the Focus check (IXL points against the Focus column). The weekly loop was run in
Tally: five classes over both course exports, weeks of IXL scores going up and down, units copied, Focus made to agree
with Tally for every flagged student, the gradebooks dropped again (all in one drop, and one at a time). Every updated
student matched every time, and a gradebook import never moved a student's points. That loop is now a suite,
`tests/focus-recheck.js` (12 checks), so it stays true. A new assignment entered for a few students and then for all of
them was tried too (three names, three true categories): the fit placed it every time.

**What it was** (Croix, 8:22 am, asked which message: *"Tallys grade differs from focus is the message I get, but the
grades are not different"*). That notice compares two things in the same export: the grade Tally works out from the
scores, and Focus's own Grade column. Focus can write an export in which a student's new scores sit beside the Grade
from before they were entered, so Tally flagged exactly the students he had just updated; a later export, with the
column caught up, cleared it. Reproduced with the scrubbed real class: three students given a new score, their Grades
left as they were, gives "Tally's grade differs from Focus's for 3 students". **How long Focus's column lags, and what
makes it catch up, is not known** (he has not been asked to time it).

**What was built** (`grades.js`, the section "Focus's Grade column behind its own scores"; called from the gradebook
import in `app.js`). Proved, never guessed. At import the gradebook being replaced (same class, same quarter) is held
for a moment as `prevGb`. A student's Grade is *behind* when a counted cell of theirs changed since that gradebook, the
Grade in the new file is exactly the grade Tally works out from their scores in the old one, and the scores in the new
file make another grade.
- `behindCandidates` runs before the categories are fitted and takes every such Grade out of `gb.overall` (null), so the
  fit reads only Grades that follow their scores. `settleBehind` runs after: a candidate whose new scores make the very
  grade the column shows was never behind (the change didn't move the grade) and goes back, and the categories are
  fitted once more with them in. What stays is `gb.behind = { row: { focus, since } }`.
- With the Grade out of the column, everything that reads it goes by the scores for that student: the fit, `gradeOff`
  and the Overview notice, "See why", and a kept quarter's final. The Grade the column showed is kept in `gb.behind`.
- **Said, not hidden:** the import line gains "Focus's Grade column was behind the scores for N students: Tally goes by
  the scores", and Grades → Categories lists them with both numbers ("it showed 79; the scores make 82"). No alert.
- **It lasts one export.** The next file is judged against this one's scores, so a Grade that still doesn't follow them
  is flagged as before. The exception is a column still showing the very number already proved old (the same file
  dropped twice, or exported again before Focus caught up): it stays behind for a day (`BEHIND_MS`) from the first
  proof, then it is a difference like any other.
- **What this costs, on purpose:** a new column that Focus does not count toward the grade looks the same on its first
  export (old Grade, new scores), so that real difference is now raised one export, or at most a day, later than it used
  to be, and is named in the import line meanwhile.
- No proof without a gradebook to compare with: the first import of a class or of a quarter flags as before.
- `migrate()` reads `gb.behind` back through `cleanBehind`. It rides the Full save inside the gradebook.
- `tests/grade-behind.js` (19 checks): the three updated students proved behind and not flagged; the other 20 still
  prove every category; the import line and the Grades line; the same file again; a reload; Focus catching up; a Grade
  that changed with no score behind it (flagged); new scores beside a Grade that is neither grade (flagged); a change too
  small to move the grade (not behind, stays in the column); the 26-hour bound; a new quiz for the whole class.

### FAST results without a student

Both FAST imports (`importFast`, the Focus report; `importFastItems`, the score report PDF) named a row that matched
nobody in a 10-second toast ("N not in your classes … kept, in case they join") and offered nothing. Built by a
delegated Opus session to a written brief, reviewed and run here (`conference.js`, the section "FAST results without a
student"; `home.js`; `app.js`):
- **The list.** "FAST results without a student" opens by itself when an import leaves a row waiting (after the whole
  drop and its own dialogs; never under Hide names), and from an Overview line ("FAST: N results are not matched to a
  student", counted in the rail badge) and the search box. Each row shows the report's spelling, its newest result and
  the file, up to two students whose names are close as one-press buttons, **Someone else** (the Tests picker), and
  **Not my student**; with more than one row, **None of these are my students**. Every answer has Undo.
- **Nothing is given by likeness.** A suggestion is a button. Scores: last name equal 50, a shared part of a double
  name 35, a letter off 30 (two for seven letters and up); first name equal 40, one starts the other 25, a letter off
  20, the same initial 8; both must score and the total must reach 40; "FIRST LAST" order is tried at −5.
- **It remembers.** `state.fastWho` keeps his answer under every token the row has (`id:` the report's Focus ID, `fl:`
  the FLEID, `n:` the report's name); both imports read it before matching. `state.fastNot` is "not my student";
  `state.fastAsk` is what still waits. All three hold names: Full save only, never the Board (checked in the suite).
- **Results already in Tally** from before this build join the list once (`state.fastSeeded`, set the first time the
  list is worked out with classes present), so he does not import again.
- **Assigning** moves the row's results and columns onto the student's keys (a window already on file gains the new
  fields; the student's own columns win; the row's ID, FLEID and name are kept where the student has none) and deletes
  the row's own keys.
- **Two defects fixed on the way.** A second import of the same score report counted a row that had matched nobody as
  "matched by FLEID", because the key kept for that row held the FLEID: a FLEID now counts only when the key belongs to
  a student on a roster. And an unmatched Focus row whose name was a roster student's but whose ID clashed was written
  onto that student's name key.
- Not covered by a check: the toast for two same-named students with no Focus ID; the rule that the list waits while
  another dialog is up; suggestion scores beyond the suite's one-letter misspelling.
- `tests/fast-assign.js` (45 checks); `tests/conference.js` expects the new toast wording and the list opening.

### Suite runs
- Before the Grade-column change, with the FAST work in: **82 suites · 2,615 passed · 3 failed · 3 crashed**. Crashed:
  `conference.js`, `fast-pdf.js`, `round6.js` at `page.pdf` ("Page is already being printed"), as on the files before
  (this session's browser; recorded for `round6.js` on 4 Dec). Failed: `design-oct23.js` twice (the Quarters dialog; the
  same two with the changes stashed) and `shipped-build.js` (pages not yet rebuilt and committed).
- After it, both changes in, shipped pages rebuilt: **83 suites · 2,634 passed · 3 failed · 3 crashed · 0 skipped**: the
  same three crashes and the same three failures (`shipped-build.js` fails only "no uncommitted change to a shipped
  page", gone once committed). New: `grade-behind.js` 19, `focus-recheck.js` 12, `fast-assign.js` 45.

## Tickets (12 Dec 2026; branch `tickets`, NOT on main)

Croix, 11–12 Dec 2026 (his words bind): *"We have tickets we give the students. I could have tally create a unique ticket/username
for each student for each test. Id print them out before each test."* · *"I have no problem printing and cutting."* · *"if a kid has
to take multiple retakes, they should have multiple tickets generated."* · on the retake list, *"Show everyone and flag. But let me
manually override as needed."* · *"I'll put in time accommadations. And tally can adjust perfectly for the ones who have no extra time,
1.5 time, and double time."* · a stopped test goes on with a continue ticket, *"But only for students that get it"*; *"Anything youve
touched or looked at is locked."* · *"10 is fine. Can you utilize the most space with the largest text that still gives me space. You
can get rid of the dotted lines. Just give me dotted cut lines."* · *"I don't want the good for line."* Standing: Tally never lives on
the website; names stay in Tally; the site sees only scrambled codes (tids), tags and settings.

**The contract** is the site repo's `SIT_DESIGN.md` (another builder makes the site's side from it). Two changes from the coordinator
while this was built, both followed: `GET /api/tally/records` answers `{records: [{code, finished, record}], next}` with **no tid** beside
a record (Tally places each by the `ticket` inside the opened record), and the site's board drops a locked test's tag and tid after the
day's 4:15 close; in the v2 record the count of a split test's parts is **`nparts`** (`parts` stays the answer array; everywhere else,
the tickets body and the board rows, `parts` is the count). I found the `parts` collision; the coordinator agreed.

**Not merged to `main`**: `main` is what the website hands Croix. The site's engine is off until he turns it on.

### Files
- `examcore.js` (pure, Node-loadable; `tests/sit-core.js`): the ticket section before `fmtCode`: `sitNorm`, `sitTid` (SHA-256 of
  `"sit-ticket|" + norm(code)`, first 16 hex, Web Crypto in both places), `WORDS1`/`WORDS2` (128 each), `evenly` (unbiased: a 32-bit draw
  at or past the last whole multiple of n is drawn again), `sitCode(rand)`, `sitIsCode`, `readCatalog`, `proposeCut`, `cutOk`,
  `partsOfCut`, `TICKET_KEYS` + `wireTicket` (the 13 keys, nothing else), `ticketProblem` (Tally's side of the store's rules),
  `readSent`, `badWords`, `readBoard`, `ticketLine`; `sitOf` and the `v: 2` fields in `readRecord`; `kindGroup`, and `testKey`/
  `testName`/`testFull`/`sameTest` take the kind; `flags` treats parts as one test.
- `tickets.js` (new; spliced into app.js at `/*__TICKETS__*/` right after exams.js, same closure): what Tally keeps, the requests, the
  screens (Tickets, the Make tickets sheet, Live, the student's page section). The data model is in its head comment.
- `exams.js`: `renderTests` sends `view.xv` 'tickets' / 'live' to tickets.js; the Results · Tickets · Live switch (`#xtSeg`) is in every
  Tests page's head (the bar had no room for it at 1366 px); `how: 'ticket'`; `examSum`/`cleanSum` carry v, ticket, tag, kind, part,
  parts (from nparts), mult, reached, win, allow, used, id, acts; `examRefile` calls `sitPlace()` first; `xtTests` keys by kind; a row
  of a test in parts shows each part (a link to its record) and the sum; a part held twice is chosen like two tests (the pick key ends
  `|p<part>`); Copy scores leaves blank a student with a part still to come; the Connection text names the new requests.
- `students.js`: the student's page has a "Tests on the site" section (`sitProfileSection` / `sitProfileWire`).
- `app.js`: `state.sit = cleanSit(state.sit)` in `migrate()`; the splice marker. `app.html`: CSS under "Tickets"; the head comment.
- `build.py`: splices tickets.js. `README.md`: Tickets and the network line.
- Tests: `tests/sit-core.js` (Node, 67), `tests/sit-e2e.js` (Chromium, 114), `tests/sit-real.js` (the real engine under wrangler dev, 26, on request), `tests/sit-privacy.js` (the audit + its own 14 checks),
  `tests/exam/sit.js` (the stand-in for every `/api/tally/` address, mounted by `tests/exam/site.js`).

### The data model (`state.sit`, Full save only)
`{v: 1, tickets: {tid: ticket}, time: {key: 150 | 200}, acts: [...], kept: {testId: {...}}, catalog: {at, data} | null, since}`. A ticket
is `{code, tid, student: {sec, n, id?}, course, unit, scope, scopeName, kind, part, parts, cut, mult, tag, per, batch, made, state, after,
cont, printed, out, bad, unvoided, log: [[ISO, words, 'override'?]]}`; states `made` (not on the site), `sent` (the site said so),
`used` (the board showed it started, or its record came), `void`. Keyed by tid so the cross-tab merge (`merge3`) merges ticket by
ticket. The Board save builds its own state, so it carries none of it (checked). Time settings: `'id:<Focus ID>'` when the roster has
one, else `sec\u0001name`; Standard is no entry.

### Decisions the contract did not make (and why)
- **The pass** (`POST /api/tally/pass`): Tally sends `{}`; the answer `{pass}` is a locked text Tally opens with `examOpen` (its own keys,
  the site's keys) and takes only when the signature is a site key this browser has **checked** (`checked: true`) and the opened
  object has a `pass` string (16–200 of `[A-Za-z0-9_-.]`; the site's is 32 hex, inside `{v: 1, kind: "tally-pass", pass, ends, made}`);
  `ends` (ms) is read and capped at 18 h. Kept in memory (`sitPass`) for its 18 hours, never stored; a new one is asked for only when
  it is missing, past its end, or refused 401 (the site gives 10 an hour an address). 409 → "type the four words into the cockpit";
  429 → "passes for this hour are used"; 404 `{error: "off"}` → "Tickets are off on the site" (any `/api/tally/` call answered off is
  said the same way, and tickets stay `made`, not counted as gone out).
- **The catalog's layout** is not in the contract; the site answers `{on, now, units: [{course, unit, title, sections, lessons, kit,
  cv}]}` (sit.js `catalog()`), which `readCatalog` takes, with `{courses: [{course, units}]}` and the obvious variants. The last catalog seen is kept in `state.sit.catalog` (it
  holds nothing about a student) so tickets can be made with no connection; the screens say which day's it is. With none ever seen:
  "Tally needs the site's list of tests once" (no typed-in fallback).
- **Codes**: unique among every ticket Tally holds (void and used too). The two digits are each 2–9 (the fresh-eyes review, L5: in DM
  Sans a 0 reads as an O and a 1 as an l), each drawn evenly from the eight: 128 × 128 × 64 = 1,048,576 codes. A code made before
  (with a 0 or 1) still loads and works: the tid is the same function of any code. Words: nature, color and
  weather words, then animals; no animal used as an insult (pig, cow, rat, whale, hippo, sloth, skunk, donkey, weasel, toad, shrimp,
  chicken, turkey, worm, slug, mole), none with a crude second meaning (beaver, cougar, booby), none easily misspelled (desert/dessert,
  arctic, giraffe, raccoon, prairie, glacier); the list check is in sit-core.
- **Tag** (changed after the fresh-eyes review, H1, 12 Dec 2026: the first build numbered the roster alphabetically, so 4-01 was the
  first surname): `per-NN`, `per` the class's period as Class lists reads it (`classListPeriod`: its own, else the one number in its
  name), NN a random number 10–99 (`ExamCore.drawTags`, a fair shuffle) different for every ticket of that period in one Make; the
  numbers the period's live tickets (and kept tests) hold now are used only after every other one, so the board rarely shows one tag
  twice; past 90 tickets of one period in one Make, 100–999. A later part shares its Part 1's tag (the site's check needs it); a
  continue ticket keeps the kept ticket's tag and period (`sitContinue`, no roster lookup); New code and a dup's new code keep the tag.
  No period → just `NN`. Pinned on the ticket when made.
- **The printed name** (changed 12 Dec 2026, 3:37 pm; Croix: *"I need the students full name on the ticket. I have several with the
  same name and similar last names."*; the first build printed "Bobby R."): the full name, the first name (or the nickname Seating
  has) and the whole last name, as Class lists' "First and last" has it, no middle name (`sitNameParts` / `sitFullName`). Where two
  students of the class would still print the same, the middle initial when Tally has one ("Bobby J. Rodriguez", "Bobby L. Rodriguez";
  "Jordan E. Smith" beside "Jordan Smith"); twins with no middle name print the same, and their tags differ. Never cut, shortened or
  ellipsized: the name keeps the largest size that fits on one line, down to 16 px; below that it wraps to a second line, between the
  first name and the whole last name while the last name fits a line (else within it), and if a ticket's lines are ever taller than
  the ticket the code gives way a pixel at a time, so nothing is clipped. The same for every print (a batch, a class, one student, a
  reprint): one function, `sitSheetHtml`. Hide names on screen is unchanged.
- **Batch**: 12 random hex characters for each Make (the contract does not shape it). One PUT per batch, 400 at most a request; parts
  sorted Part 1 first.
- **Parts**: Part k carries `after` = Part k−1's tid (the contract names only Part 2 → Part 1). Only for the unit test (`scope ""`) and
  only when the unit has at least as many sections as parts; Whole / Two parts / Three parts (four is allowed by the site but not
  offered: no unit has needed it). The break proposed is the section break nearest each share of the points; movable; a move that
  would leave a part empty is refused.
- **dup**: a ticket that never went out → a new code (and its later parts follow); if its strip was printed the toast names whose
  ("Print again: …"). A ticket that **had** gone out with no answer (a request that failed in flight, or a tickets file) and comes back
  `dup` is the site's copy of this very ticket: marked sent, not changed. (Without this, a lost answer would orphan a live ticket.)
- **bad**: the ticket stays `made` with the reason in plain words (`badWords`), shown on its row and in the waiting notice; Tally first
  checks its own side (`ticketProblem`) and never sends a ticket it knows the site would refuse.
- **New code** (reprint): voids the old one (on the site too) and makes the same student's same assessment with a new code; a later
  part that waits on it gets a new code as well (a sent one can't be changed on the site); the new strips open to print at once.
- **Void**: a ticket never sent is void at once; one the site has is voided there; if the site can't be reached it is void in Tally,
  marked `unvoided`, and told the next time Tally reaches the site (Tickets says so).
- **Kinds**: a quiz or a check of a unit is a test of its own (`testKey` ends `!quiz` / `!check`); a retake is the unit test again, so a
  student with both is "two tests: choose the one that counts", as before.
- **The time setting** is on the student's page only (not under Hide names, not on Show student, never printed, never sent except as the
  ticket's `mult`). Tickets made pin it; changing it later changes no ticket made before (make a new code for that).
- **Hide names** also masks the codes on screen (`•••• 4-03`) and the room code: a projected Tally must not show a working code.
- **Print** opens the sheet in its own window with its Print button (no automatic print, like Class lists). (Changed 18 Dec 2026: the
  print box opens by itself; see "The ticket flow".) Font sizes start at name
  28 px, assessment 19 px, code 44 px (the mockup's 26/18/36, larger where the 2 in height allows); the assessment and the code shrink by
  half pixels until each fits on one line, the name as above (`SIT_FIT`, run after the fonts load; `window.__paged`). Cut lines: the left column's right border and the
  first four rows' bottom border, 2 px dotted; padding .24 in × .27 in inside each ticket; .2 in page margin.
- **Records** are asked for (`?since=` 15 minutes before the newest `finished` Tally holds, because a record can be locked minutes after
  its finish (the site's SIT_NOTES 18); pages followed by `next` while it grows; each code kept once) when Tests
  opens (at most once a minute), from Tickets, and while Live is open, but only while a ticket on the site (sent or started, made in
  the last 45 days: the site's 10 school days run past three weeks over a break) waits for its record or a kept test is known: a Tally with no tickets out asks the site nothing new. Each goes through `examOpen` / `examPut` / the session's check
  unchanged; `sitPlace` puts it on the ticket's student (by Focus ID, else class and name) as `how: 'ticket'`, unless he said Not theirs,
  Nobody, or the student left the roster. A record whose code isn't one is skipped and counted.
- **Kept tests** are learned from the board (`state.sit.kept`, by test id, with the time left) and dropped when the board shows them
  final or their record arrives. The board lists every kept test until it is final, whatever its day (the site's decision 26, asked
  for from here), and Tickets looks at the board once when it opens (`sitBoardPeek`: at most once a minute, only with tickets out), so
  a continue ticket can be made though Live was not open the day the test was kept. **Make continue ticket** where the ticket's time setting is over Standard and time is left; otherwise
  only **Continue anyway**, which asks and logs an override. A continue ticket keeps the original's kind, part and time setting.
- **Live**: every 5 s while the view is open and the window visible (stopped on leaving the view or hiding the window). Row: name and tag
  (or the tag alone, or "no tag" after the close), the assessment, "question N of M" (`cur` when it is a number, else `front`), minutes
  left, times away, the state and what needs a look; never the time setting (review H1: a mirrored screen), which shows in the row's
  More sheet beside the test's name (and not under Hide names). Hold / Resume / Make final on the row; More: add time (1–120 min), move, keep or
  don't keep, end. End and Make final ask first. Each act is logged in `state.sit.acts` with its time and tid.
- **Things to look at for a ticket test** (review L4): a ticket test's record is final, so a test that ended itself (End after N),
  was ended by him or by the 4:15 close (the new flag `day`, "Ended at 4:15") says how many questions were never reached and that it
  can't be reopened: the score stands, or he gives a retake ticket. A test with extra time left was kept, not ended: it is not a record
  yet and goes on with a continue ticket from Tests › Tickets. A kept test made final without a continue ticket (by him, or the site
  after its 10 school days) keeps the `ended` it was kept with; one kept at the bell (the site's `ended: "bell"`, its decision 31) is
  the flag `bell`, "Kept at the bell", with the same words. A test of the old engine (v: 1) still says to open it again in the cockpit.
- **A continued test's record** is named by its last sitting's ticket (the continue ticket); the first sitting's is in
  `sittings[0].tid` (the site's SIT_NOTES). Tally places a record by its `ticket`, else by any sitting's tid, and marks all of
  them Used; the summary keeps the sittings' tids (`sum.tids`).
- **Records asked for while a pass runs**: a forced ask (Live, Tickets, a suite) waits for the pass in flight and then runs once more,
  so a record locked meanwhile is not left for the next minute.
- **Overrides per student** (their page): the tickets made against his retake rule, continue tickets without time left, Tally's row
  actions on their tickets, and the record's `acts` (those already in Tally's log are not listed twice).
- **Retake suggestions**: a unit test of this course scored under 70 % (a checked record of the unit test, or a Focus column named like
  "Unit 9 Assessment") whose unit the catalog publishes; the first one is preselected; he always chooses. Nobody is ticked at first
  (he ticks who retakes); ticking a flagged student shows "Override" and the reason goes into the ticket's log.

### What looks wrong or missing in the contract (for the coordinator; not changed here)
1. (Resolved) the record's `parts` collided with today's answer array → `nparts`.
2. (Resolved: the site's decision 26) kept tests from another day: the board now lists every kept test until it is final, and
   Tickets looks at it when it opens.
3. The catalog's JSON layout, the pass's inner shape, what `next` is in records and `cur`'s type were not pinned in the contract; the
   site's SIT_NOTES now says them and Tally reads them (proved against the real engine, below).
4. A continue ticket of a part ticket: the contract does not say whether `part`/`parts`/`cut` ride along with `cont`. Tally sends them as
   the original had them.
5. `acts[].by` values are not named; Tally shows "Tally" for `by: 'tally'`, else "the cockpit".

### Checked (each by a check that ran; see Suite runs)
sit-core: the tid and norm vectors, agreement with Node's SHA-256 for 300 random codes, the lists, the even draw, the catalog reader,
the proposed cut, the wire's keys, the strict reading of the send answer, the board, v2 and v1 records, kinds and parts in flags.
sit-e2e (Chromium, the test build, the stand-in over real HTTP with real CORS preflights): the time setting (and that Hide names and
Show student don't show it), by class (28 tickets, tags, pinned times, tids, on the site), parts (the proposal, a moved break, `after`),
by student (three retakes for one student; a 5th Period student from 4th Period's page), the retake list (everyone, flags, a logged
override, suggestions), the print measured (3 Letter pages 10/10/8, each ~4 × 2 in inside its page, nothing wrapped or clipped, the cut
lines exactly between, DM Sans, no time setting, the longest name and code shrinking to fit, one PDF page), send with no pass (wait as
made), the tickets file (same body), dup (as the site's own after a file; a new code otherwise, the printed strip named), bad (reason in
plain words), void, New code (and a Part 1's new code bringing a new Part 2), Live (names, question, time left, extra time, out of time,
5 s polling and its stop, every row action on the site and in Tally's log, a row by tag), kept tests and both kinds of continue ticket,
records placed by ticket (parts side by side, adding up, a part to come, not "two tests", Copy scores blank for a partial), the 4:15
close, the Full save round trip (tickets and time settings into a fresh browser), the Board save (none), and the privacy audit over every
request the suite's Tally sent. sit-privacy: the audit catches each planted leak and passes each allowed shape.

### Against the real engine (`tests/sit-real.js`)
The site's engine was finished while this was built (site repo, branch `tickets`, e919794: `sit.js`, `SIT_NOTES.md`). `tests/sit-real.js`
runs it under `wrangler dev` (its own port and store, never deployed) with Tally's test build in Chromium as the client: the pairing
proven through the real cockpit with Tally's four words, the engine off (the pass answers off; Tally says so), forms uploaded from the
unit's sample, the real pass and catalog, 28 whole tickets and 12 part tickets taken by the real checks, Live reading the real board
with names, a student taking the test with the printed code, Hold and Resume from Tally, the real v: 2 record fetched, opened, checked
and placed by its ticket, the code spent, Void from Tally, and the privacy audit over every request: 22 checks, all held on 12 Dec
2026 at 9:30 am. After the fresh-eyes fix round it was run again against the site's `tickets` at 6614efb (the fix round's engine part,
with one live pass at a time, M3), and grew four checks: a test kept from Tally's Live (Keep, then End), learned by Tickets from the
board with Live closed, continued with a continue ticket the real engine takes (same tag; `Continue anyway`, as an override, for a
standard-time student), and its code opening the kept test with the minutes left: 26 of 26 at about 2:30 pm. It runs only when asked (it needs the site repo and wrangler; `npm test` reports it as skipped):
`SIT_REAL=1 SITE_REPO=/home/claude/mrshaffer-site WRANGLER=/home/claude/wr/node_modules/.bin/wrangler node tests/sit-real.js` (before
4:15 pm school time: no room starts after it). The stand-in (`tests/exam/sit.js`) was made to answer as sit.js does where Tally depends
on it: the flat catalog, `{pass, ends}` with the inner `kind: "tally-pass"`, 404 `off`, records paged by finish time (inclusive, a
page ending between two finish times), the after/cont rules.

### Suite runs (12 Dec 2026)
- **Before** (main, 38a0915, in its own worktree): **83 suites · 2,635 passed · 2 failed · 3 crashed · 0 skipped**.
- **After** (`tickets`, ba94af8): **87 suites · 2,796 passed · 2 failed · 3 crashed · 1 skipped**. Every suite that was there before has
  exactly the counts it had on main; the 161 new passes are `sit-core.js` 52, `sit-e2e.js` 95, `sit-privacy.js` 14; `sit-real.js`
  skips unless asked (22 of 22 when run against the real engine, above).
- **After the fresh-eyes fix round** (f01115a: random tags, the L4 words, digits 2–9, the site's fix round): **87 suites · 2,819
  passed · 2 failed · 3 crashed · 1 skipped**; every older suite again exactly as on main; `sit-core.js` 67, `sit-e2e.js` 103,
  `sit-privacy.js` 14; `sit-real.js` 26 of 26 against the site's `tickets` at 6614efb (run on request).
- **Before publishing** (e7595d2: full names on the ticket, Retakes by score): **88 suites · 2,871 passed · 2 failed · 3 crashed ·
  1 skipped**; every older suite exactly as on main; `sit-core.js` 67, `sit-e2e.js` 114, `sit-privacy.js` 14, `sit-retakes.js` 41;
  `sit-real.js` skipped (run on request).
- **After the review's five changes to Retakes by score** (b3ac30f): **88 suites · 2,911 passed · 2 failed · 3 crashed · 1 skipped**;
  every older suite exactly as on main; `sit-core.js` 67, `sit-e2e.js` 114, `sit-privacy.js` 14, `sit-retakes.js` 81; `sit-real.js`
  skipped (run on request); `shipped-build.js` 3 of 3 and `python3 build.py --check` clean.
- **Tick all never ticks one who retook** (the coordinator's one change on review, 12 Dec): `sit-core.js` 67, `sit-e2e.js` 114,
  `sit-privacy.js` 14, `sit-retakes.js` 84, `shipped-build.js` 3 of 3, `python3 build.py --check` clean. The full `npm test` was not
  run again for it (one filter; the full run above passed on b3ac30f), as the coordinator asked.
- The same five fail on main's code too, each run alone as well as in the full run, so they are neither this branch nor the machine's
  load: `conference.js`, `fast-pdf.js` and `round6.js` crash at `page.pdf` ("Page is already being printed": this session's headless
  Chromium after a page has called `print()`, recorded here since 4 Dec); `design-oct23.js` fails its first two checks because it sets
  Quarter 1's end to Dec 1, 2026 and assumes today is before it (written in October; true until Dec 1). Tickets never call `print()`
  by themselves (the sheet opens with its Print button).

### Full names on the ticket (12 Dec 2026, 3:37 pm)
Checked in `tests/sit-e2e.js` (section 6a, 114 checks in all): a synthetic 6th Period of 14 (Bobby Rodriguez twice with different
middle names, Bobby Rodrigues, Roberto Rodriquez, Jordan Smith twice, Jordan Smyth, Jordyn Smith, Anh Nguyen twice with no middle name,
and the longest realistic names: María Fernández-Castellanos, Alexandria Van Der Berg-Whittington, Maximilian Montgomery-Fitzgerald,
Jacqueline Okonkwo-Abernathy) imported, a ticket each made and printed, and every name measured: whole, the expected full name, one
line unless at 16 px, two lines at most and the last name kept whole, the code on one line, nothing outside the ticket; plus the
unrealistic 59-character name on the long-name page. One page of it at 2× (the address as the shipped Tally prints it) is
`/home/claude/build/ticket-sheet-fullnames.png` when the suite is run with `TICKET_PNG=` that path. Run for this change: sit-core,
sit-e2e, sit-privacy, shipped-build and `python3 build.py --check`. **The full `npm test` waits until before publishing** (Croix's
coordinator, 12 Dec): run it then, and expect the same five old failures (see Suite runs).

### Retakes by score (12 Dec 2026, 4:59 pm; for the retake week of 14–18 Dec, mostly in HOWL)
Croix: *"Can I get an option for tally to auto create all the tickets for all the students that scored a certain grade on a test like
everyone who flunked a ticket I can auto generate a report and tickets."* The fourth way in the Make tickets sheet, **Retakes by score**
(`tickets.js`: `SIT_UNITCOL`, `sitUnitScore`, `sitRetakeOf`, `sitUnder`, `sitReportData`, `sitReportHtml`, the sheet's mode `score`).
Built in e7595d2; changed the same evening on the coordinator's review (five changes: the column reader, students who already retook,
the report of everyone under the cutoff, Print report at any time, Tick all):
- **What he picks:** the course (M7 / A7), one of its unit tests the catalog publishes (it opens on the one whose Focus column is newest:
  A7's tests are not in unit order), and "Scored under N %": a number field with one tap for 60 and 70; 60 the first time, then the
  cutoff he last made tickets with (`state.sit.cutoff`, in the Full save).
- **The score** is the one Tally reads for that unit test, with grades.js's own readers (the correlation chart's, hardened in the
  Nov 13–15 audit): a column with points that `isUnitAssessment` takes (assessment, test or exam; never a quiz, vocabulary, notebook,
  practice, review, corrections, retake or re-test), not `isPretest`, and named for that one unit (`asgUnitNums` exactly `[unit]`:
  "Units 8-9 Test" is not Unit 9's). With two, the one most of the class has a score in; newest quarter first. Where the student's cell
  holds no score (blank, not handed in) or no gradebook has the column: the newest checked record of that unit test from the site (kind
  test, whole; marked "from the site"). Excused, or no score anywhere: not listed (a student who never sat it needs the test, not a
  retake). A "not handed in" cell is no score (Focus counts it 0, but the student never took the test). The retake suggestions (the
  Retakes way) read the same score through the same reader.
- **The list:** every student of the course's classes under the cutoff, by class then name, with the score (percent, and points of the
  total) and where they stand:
  - **has a retake ticket · made Dec 8**: a live, unused retake ticket for the test; unticked and can't be ticked (no duplicates).
  - **retook · 72%**: a used retake ticket for the test (same course and unit, no scope; void ones don't count), or a retake record
    back; the score is the retake's, from its record (kind retake, whole, newest), "retook" alone until the record is back. Unticked by
    default; ticking one is a **second retake**, chipped "Second retake" and written to the new ticket's log ("Second retake: already
    retook the Unit 9 test (72%)", marker `second`, as an override is), and listed with the overrides on the student's page.
  - **cleared** (ticked by default), or what the retake rule wants, in its few words (unticked; ticking one is an **override**, chipped
    and logged as in Retakes). A student who retook and is not cleared shows both, and ticking them logs both.
  - **Tick all**, above the list, means "everyone who flunked and hasn't retaken": it ticks every student under the cutoff with no
    live ticket who has not retaken it (the flagged become overrides). Those who retook stay as they are: a second retake is only ever
    ticked by hand, since Focus may still hold the old score of one who retook at 72% (the coordinator's call, 12 Dec, on review). Once
    all of those are ticked it reads **Untick all**, which unticks everyone, a second retake ticked by hand too.
- **One press** makes a retake ticket for each ticked student (kind `retake`, the student's time setting pinned, a random tag as now),
  sends them when connected (as every Make does), and the sheet then offers **Print tickets** (those new tickets: the full-name sheet),
  **Print report** and **Done**.
- **The report** (`sitReportData` → `sitReportHtml`): **Print report** is there at any time, beside "Make N retake tickets" and with
  nothing to make, and prints the list as it stands (a ticked student with no ticket yet is as they are). "Retakes · M7 · Unit 9 Test",
  "Scored under 60% · Saturday, December 12, 2026", then each class: its name and how many of it are under the cutoff, and **everyone
  under the cutoff** by name: Name | Score | Status, the status one of **Retake ticket** (" · override", " · second retake" when its
  ticket's log says so), **Retook · 72%** (or **Retook**), **Not cleared:** and the retake rule's words, **Cleared · no ticket**. Totals
  at the foot: "10 under 60% · 5 retake tickets · 2 retook · 2 not cleared · 1 cleared, no ticket · 2 overrides · 2 second retakes"
  (a count of none is left out, but for the retake tickets; the four kinds of status add up to the first number). Full names as the ticket prints them, every name whole; no
  ticket code, no time setting, no accommodation: he may hand it to the teachers whose students come to HOWL. Letter; it may run past one
  page: a class is never split across pages (it moves whole to the next) unless it alone is longer than a page, and then it starts where
  it falls and runs on, so the first page is never left with the heading alone (the page measures each class at the printed width:
  `SIT_REPORT_FIT`).
- **Checked** in `tests/sit-retakes.js` (84 checks, Chromium, the test build against the stand-in): the column reader on "Unit 9 Test
  Corrections", "Unit 9 Re-test", "Unit 9 Test Review", "Unit 9 Pre-Test", "Unit 9 Exam", "Unit 9 Assessment", "Unit 9 Test",
  "Units 8-9 Test" and "Unit 9 Vocabulary Quiz", for both the score and the suggestions, and two Unit 9 columns; 4th and 5th Period's
  Unit 9 scores set above and below the cutoff, with a live retake ticket made Dec 8, two retakes back (72%, 65%), two started with no
  record yet, one blank, one not handed in, one excused, one whose only score is a site record; the list, its order, the scores, the
  default ticks, each status's words; 60 / 70 / a typed 50; Tick all (never one who retook; one ticked by hand stays ticked) and
  Untick all (everyone); the chips; the report before Make and after (every
  status, the class counts, the totals, the full names in order, no code, no time setting, every name whole, one Letter page), a long
  report printed to PDF and read back page by page (two classes past one page: each whole on its own page; a class longer than a page
  starts under the heading and runs on, the next one whole); the tickets made (only the ticked, the override and the second retake each
  logged once, none twice) and their sheet measured; a second run after one of the new tickets is used ("retook · 75%", unticked;
  ticked, its new ticket logs "second retake" once with the score; at 70 only the cleared with no ticket are ticked); the cutoff
  remembered; the privacy audit over every request. The sheet and the report page at 2×: `/home/claude/build/retake-sheet.png` and
  `/home/claude/build/retake-report.png` (synthetic names; `RETAKE_SHEET_PNG=` and `RETAKE_REPORT_PNG=`).

### Not done / unsure
- The laptop's real printer was not tried; the sheet was measured in Chromium's print layout and as a PDF.
- The tablet (`content://`) was not tried.
- The live view with 30+ rows at once was not measured for speed.
- Tickets do not show on the Overview or the Students list; a student's tickets are on their page.
- **Later, Tally's: individual analytics** (Croix, 12 Dec: *"as for the advanced analytics, tally should handle that. I mean individual
  analytics"*): each student by question and skill, first try against retake, time per question, the skills to work on before a retake,
  from the records Tally already opens. The site keeps only nameless question and test counts (its own `sit_qstat` / `sit_tstat`).

## The ticket flow: a ticket for a student, the stop, Tests on the rail, Watch (18 Dec 2026; published 19 Dec 2026)

Croix, 18 Dec 2026, the evening the retake week (14–18 Dec) ended (his words bind): *"I need you to look at tally. I want that thing
to be perfect. But it's still wonky. The test tickets work ok but there are a lot of clicks to get there. And no way to stop me if the
kid hasn't done their ixls. And also to print a retake is ridiculous. And I find it difficult to pull up a student who is currently
testing to watch them."*

**Published 19 Dec 2026 at his word.** He was shown what was found and what was built (below, with screenshots and the branch's
build), told the stop could still be overridden and that Watch shows only what the site's board reports, and asked whether to
publish. Croix, 19 Dec 2026: *"Yes publish and merge. Yes, hard block on stop, and yes I want live answers in watch."* `tickets-flow`
was merged to `main` (fast-forward) as it was tested. The hard block is the next section ("The retake stop is a hard block"); the
live answers have their own once built. What this section says of the override ("Give it anyway", "All N anyway", the halt) is how
it was for one night: read the next section for how it is.

### What was found (the build of 15 Dec, walked at 1366 × 768 against the stand-in)
- One retake ticket on paper was **ten presses, three screens and a window**: the class, Tests, Tickets, Make tickets, Retakes, the
  tick, Make, Print, the sheet's own Print, the browser's Print. From a student's page it was worse: Make sent him to a toast that
  said "Print it from Tickets".
- **For a student never looked at the retake rule.** Its kind opened on Retake, and nothing on it said whether the student was
  cleared. The two lists (Retakes, Retakes by score) tinted the row and showed an "Override" chip; Make made the ticket all the same.
  That is "no way to stop me".
- **Live opened only from inside a class** (the class, Tests, Live), though the room is one room whatever the class and All classes
  had no way to it at all; a row was everything there was of a student, and four things the site's board already sends (answered,
  flagged, last heard, the seconds away) were never shown.
- In the sheet the Make button was below the fold at 768 px (the body scrolled and the button was its last line), and the gap between
  its fields never applied (`#modal .body.one{display:block}` outranked `#modal .skBody{display:flex;gap:16px}`).
- Back from a student's page opened from Tickets or Live landed on Results, under a button that said "Students".

### What changed, and why it is this way
- **A ticket for a student** (`sitMakeSheet`, mode `student`, rebuilt): a name box in place of the one long list. Every word typed
  begins a word of the name ("al ga"), any class, the class Tally is on first, six at most; Enter takes the first, and Enter in the
  empty box is the press. Several students in one go (HOWL: whoever walks in), each a card, each with one or more tests ("Another
  test"). The unit list carries the student's own score beside each unit ("Unit 9 · Expressions · 53%"); the other course's tests
  are in the same list under their course, so the M7 / A7 switch on each row is gone and a pulled-in student still gets any test.
  **`sitPropose`**: the retake of a unit test under 70% that has not been retaken (the first the site lists; the Retakes list
  preselects the same), else the unit being worked in: its retake when they have a score for it, the test itself when they have
  none (they were out). He always chooses.
- **It opens from anywhere**: **Ticket** in the header (shown once Tally has anything to do with the site's tests: `sitInUse`; not on
  a phone, whose header is a fixed three-column row), the finder (the action "Ticket", and "Ticket" under each student found), the
  Retake card of a student's page, and Make tickets › For a student.
- **A ticket already held prints again** (`sitHave`): an unused ticket for the same course, unit, scope and kind (whole, not a
  continue ticket) is the one printed, with "Has this ticket · made Dec 14 · maple-otter-42 · it prints again"; no second code is
  made (New code on its row is the way to one). A ticket that waits unsent goes out with the press. **But not an old one**
  (`sitMayBeExpired`): an unused ticket is good on the site for 10 school days after the site got it, and Tally is not told when
  one expires. Ten school days are never over within 14 days, so a ticket the site has held longer than that is not offered as
  "prints again": the card says "it may have expired on the site: it gets a new code", and the press does what New code does (the
  old code void here and on the site, the same test and tag with a new code, sent and printed). The two lists still only say "has
  a retake ticket · made …" for such a student: New code on its row, or the Ticket sheet, is the way.
- **THE STOP.** His earlier call stands (11 Dec, on the retake list: *"Show everyone and flag. But let me manually override as
  needed."*), so the stop can be passed, but not by accident:
  - *For a student*: a retake the retake rule does not clear turns the card coral and both Make buttons off; the foot names who. The
    card says what is owed (`sitOwed`): each missing assignment by name, each unit's IXL with how many skills are still needed and the
    skills nearest the goal with their scores (the quickest way there, so the student can be told what to do), and the day the
    numbers are from (`sitAsOf`: "IXL of Nov 16 · 5 weeks ago", and the Focus date when work is missing). An IXL export a week old
    may be behind the student, which is why the date is in the stop and why he can still say yes. **Give it anyway** is that yes: the
    override is written to the ticket's log exactly as before (`'override'`, "retake given though the retake rule did not clear it
    (…)"), and is taken back when the test on the row changes.
  - *A second retake* of the same unit test (a used retake ticket or a retake's record: `sitRetakeOf().retook`) stops the same way,
    "Already retook the Unit 9 test · 70%", and is logged `'second'` as Retakes by score does.
  - *The two lists*: the press on Make stops (`M.halt`) when any ticked student is not clear: "3 of 5 are not clear to retake", each
    with the reason, the day the numbers are from, then **Only the N cleared**, **All N anyway** (the overrides and second retakes
    logged as before), or **Back**. Ticks and chips work as they did.
  - The Retakes list now knows what Retakes by score knew: a student who holds an unused retake ticket for the unit on their row
    can't be ticked ("has a retake ticket · made …"), one who retook says so and ticking them is a second retake.
  - A hard block (no way past) would be: leave `Give it anyway` and `#skHaltAll` out. Not built: he has not asked for it.
- **Make and print** (every way): the tickets made, sent, and the print box opened, in one press. **Make** (the second button) does
  what Make did before. The sheet's window is opened **at the press** (`sitPrintWindow`), before the wait on the site: a browser
  lets a page open a window only at a press, and one opened after a slow answer would be blocked as a pop-up (the sheet would
  download as a file instead). It is shut again when nothing is printed. **Nothing is printed for a ticket the site does not hold**
  (its code would not work): the message says why and that nothing was printed, and the tickets wait in Tickets. With no connection
  at all the strips print and the tickets wait for a tickets file, as before.
- **The print box opens by itself** for every ticket print (`sitPrint` → `openPrint(…, true)`; until now the sheet waited for its
  own Print button: "to print a retake is ridiculous"). On a computer the sheet's window closes once the print box has (`afterprint`;
  not on a tablet, where the page may hear it before the system's box is done). The retake report still opens with its Print button.
- **For the class** takes several classes in one Make (a test day is every class of the course): the classes are buttons, the one it
  was opened from on, the last one can't be taken off; the students are listed class by class. One batch, each ticket tagged with its
  own period. **Retakes** names its class (a list of the classes). Both needed it: the sheet opens from anywhere now and no longer
  leans on the class page it was opened from.
- **Tests on the rail** (`view.hub`; `sitOpenHub`): the room and the tickets, whatever the class. Two tabs, **Live** and **Tickets**
  (every class's tickets, the class under each name; **Print N not printed** puts every strip not yet on paper on one sheet: when
  connected, only those the site holds). It
  opens on Live while a sitting is open or a test is going, else on Tickets. No Results there: results are a class's (Copy scores
  pastes in one class's Focus order). A class's own Tests tab is unchanged (Results · Tickets · Live).
- **The quiet look** (`sitQuiet`): while tickets are out (`sitAwaited`, the rule the records already went by) Tally reads the board
  by itself, once a minute, every ten seconds while a sitting is open or a test is going, only with the window in view and never
  while Live is open (it asks every five seconds itself); after a refused pass it waits five minutes, after an unreachable site one.
  A Tally with no ticket out still asks the site nothing. From it: a started ticket is Used and a kept test is known without Live
  having been open, finished tests come back (`sitRecords`), the rail's **count of who is at a test** (turquoise; the warning color
  when one of them needs a look), the finder's **Watch** above a student who is testing, the "Testing now" line on a student's page,
  and **a message when a student leaves the test or runs out of time** while he is somewhere else in Tally ("Kofi Abara left the
  test (2 times) · Watch"; said once; never on Live, the Board, Show student or behind the privacy screen). The request is the same
  `GET /api/tally/board` with the pass: no name, nothing new on the wire.
- **Watch** (`view.watch = {id, tid}`; `sitWatchHtml`): a row of Live pressed (again to put it back), a testing student chosen in the
  finder, or Watch on their page pulls that student up over the list. The card: the name (large: it is read from across a room),
  tag and class, the state and what needs a look; **Question** N of M; **Answered** and flagged; **Time left** (by the second under
  five minutes); **Away**, the times and the time in all; **Last heard** (how long since the device reported, and its network
  label); every question as a cell (reached, the one they are on) with **the time Tally saw them spend on it** (`sitTrail`: from the
  board read every few seconds, in memory only, so "Timed since 10:42 am" says when Tally began to look; a hold stops the clock);
  **Hold / Resume**, **5 more minutes**, **More** (the row's sheet), and for a finished test its **score** and **See the test**
  once the record is back. With exactly one student testing, that student is pulled up without a press; closed stays closed. Live
  has a name-or-tag filter once the room has more than seven rows. A finished row shows its score (the board row's `points` / `of`,
  which the site already sent and `readBoard` now keeps). The time setting is still never on Live (a mirrored screen).
- **What Watch is not**: the board says where a student is, never what they answered. The answers are in the record, once the test
  is turned in. Live answers would need a new address on the site (say `GET /api/tally/watch?id=` → the saved answers of the reached
  questions of one test) and Croix's word to publish it; he was told so. Nothing on the site changed for any of this.
- Small: the sheet's buttons are a foot that stays in view (`.skFoot`) and its fields have the 16 px between them the design meant;
  back from a student's page returns to Tickets or Live where it was left (the rail's or a class's, the student still pulled up)
  under a button that says so; the finder has "Tests" and "Make tickets".

### Files
`tickets.js` (the sheet rebuilt from "Make tickets" to "Live"; Live, Watch, the quiet look and the rail's count; `sitPrint`,
`sitPrintWindow`; `sitSend` returns what it said), `app.js` (`#btnTicket`, the rail's `#btnTests`, `renderChead`'s Tests header, the
finder's Watch / Ticket / Tests, `openPrint`'s fourth argument: a window opened at the press), `exams.js` (the bar of the rail's
Tests), `students.js` (`#pLive`, the Retake card's Ticket, `profileLeave`), `examcore.js` (`readBoard`: `points`, `of`), `app.html`
(the header button; CSS under "18 Dec 2026"). Nothing new is saved: `state.sit` is as it was (no migration, Full saves unchanged).

### Checked
- `tests/sit-flow.js` (new; Chromium, the test build against the stand-in): everything above, press by press, with the privacy
  audit over every request and a window 620 px high.
- `tests/sit-e2e.js` and `tests/sit-retakes.js`: For a student is driven by name (`T.pick`); the lists' Make goes through the stop
  (checked there too); every older check as it was.
- The stand-in (`tests/exam/sit.js`) gained `/__ctl/sit/at` (a test moved along: the question, reached, answered, flagged, away,
  last heard), marks a row `away` for a look as the site's `rowOf` does, and sends `points` / `of` on a locked row as the site does.
- **The print box in the suites**: headless Chromium cannot show one, and a page that has called `print()` can no longer be saved as
  a PDF there. `setup()` in sit-e2e.js therefore replaces `window.print` on every page of the suite with a counter
  (`window.__printed`): the suites check that the box was asked for, once, and still measure the sheet. sit-flow also proves the
  sheet's window opens at the press with a slow site (1.2 s an answer: open in under a second, "Making the tickets…", then the
  sheet) and closes on `afterprint`.
- **The three suites that crashed since 4 Dec run again**: `conference.js`, `fast-pdf.js` and `round6.js` died at `page.pdf` ("Page
  is already being printed") after a one-student report had asked for the print box. The same stand-in for `window.print` (one line
  after each `newContext`) lets them run to the end: 69, 15 and 38 checks, all passing (they stopped at 25, 10 and 32). Nothing in
  the app changed for it.

### Suite runs (18 Dec 2026, night)
- **Before** (main, b8ddad0, in its own copy): **88 suites · 2,912 passed · 4 failed · 3 crashed · 1 skipped**. None of the seven is this
  branch's: `conference.js`, `fast-pdf.js` and `round6.js` crashed at `page.pdf` (above); `design-oct23.js` fails its first two checks
  (it sets Quarter 1's end to Dec 1, 2026 and assumes today is before it); `audit-nov15-quar.js` TIM-04 wants A7's Unit 8 not past
  in Quarter 3 and gets it past (new since the run of 12 Dec; most likely the Units 8–9 test taken off the list on 15 Dec, not looked
  into); `weekly-layout.js` wants the HOWL days of Dec 23 and 24 on a report made this week (new since 12 Dec too; tied to the date,
  not looked into).
- **After** (`tickets-flow`, 4a36fc2): **89 suites · 3,074 passed · 4 failed · 0 crashed · 1 skipped** (`sit-real.js`, run on request).
  Compared suite by suite with the run on main: every suite has exactly the status and the counts it has there, but for
  `sit-e2e.js` 114 → 118, `sit-retakes.js` 84 → 88, `sit-flow.js` (new, 99), and the three that crashed: `conference.js` 25 → 69,
  `fast-pdf.js` 10 → 15, `round6.js` 32 → 38, all passing. The same four checks fail. `shipped-build.js` 3 of 3 and
  `python3 build.py --check` clean. (The run crossed midnight: the suites from `plain.js` on ran on 19 Dec.)

### Not done / unsure
- **A real print was not tried**: that Chrome on his laptop opens the print box by itself and that the sheet's tab closes after it
  rest on `openPrint`'s auto-print (in use for one-student reports since October) and on `afterprint`; headless Chromium can prove
  only that `print()` is called. If the tab closing surprises him, it is one line in `sitPrint`.
- `tests/sit-real.js` (the real engine under wrangler) was not rerun: no room starts after 4:15 pm school time, and this was built
  at night. No request changed shape; the board is asked for more often and two more of its fields are read.
- A test in parts can't be made for several classes with different breaks (one break for the Make, as for one class).
- The Overview does not show who is testing (the rail's count does).
- Live answers (above) and the per-student analytics of 12 Dec are still to come.

## The retake stop is a hard block (19 Dec 2026; published the same day)

Croix, 19 Dec 2026, 9:11 am, answering whether the stop built the night before should be one he cannot pass (his words bind):
*"Yes publish and merge. Yes, hard block on stop, and yes I want live answers in watch."* This section is the second of the three.
It ends his rule of 11 Dec for the retake list (*"Show everyone and flag. But let me manually override as needed."*): everyone is
still shown and flagged; the override is gone.

### What it is now
- **A retake ticket is never made for a student the retake rule does not clear** (`retakeStatus`, students.js: nothing not handed
  in, every IXL unit Focus grades at goal). No tick, no "anyway", no second screen.
- **One function says no**: `sitRetakeBarred(req)` (tickets.js, above `sitMake`), and `sitMake` drops such a request before it
  draws a tag. So the three screens cannot make one, and neither can anything added later that calls `sitMake`.
- **For a student** (the Ticket sheet): the card of a student who is not cleared shows what is owed and the day the numbers are
  from, as on 18 Dec, with no tick under it. The other students on the sheet still get their tickets in the same press (the
  button counts only what will be made; the foot reads "Alexander Garcia-Lopez not cleared: no retake ticket", and the message
  after the press names who got none). With nobody else on the sheet the buttons are off and Enter does nothing.
- **Retakes and Retakes by score**: a flagged row's box is disabled. Tick all ticks only whom the rule clears. The halt screen of
  18 Dec ("3 of 4 are not clear to retake · Only the 1 cleared · All 4 anyway · Back") is gone: there is nothing left to ask, so
  Make goes straight through. Under each list: the day the flags' numbers are from.
- **The way on is the work itself.** A stop that cannot be passed must not strand him when the student did the IXL yesterday and
  Tally's export is a week old, so the stop (and the line under each list) has **Import a newer export**: the file picker, and
  the open sheet reads the new numbers the moment the import is done (`sitSheetFresh`, called at the end of `importFiles`; the
  cards and both lists are judged again, a tick on the retake list stays where the rule still clears the student). The same
  happens for a file dropped on Tally while the sheet is open.
- The Guide's Retake paragraph says there is no override.

### Decided here, without asking (told to him in the summary)
- **A ticket made as a Test, Quiz or Check is not judged.** The rule is about retakes. A make-up (a student absent on test day,
  usually with missing work for the same reason) has to go through, and Focus may already hold a 0 for it, so "has a score" cannot
  be what makes a ticket a retake. This is also the one door left in the wall: he can make a "Test" ticket for a unit the student
  has already taken. It says Test on the paper and in the record, not Retake. If he wants that door shut, it is a few lines in
  `rowState` (treat kind test + a real score as a retake), and the 0-for-absent case needs his answer first.
- **A second retake is still his call.** His rule says nothing about how many, the 12 Dec list let him tick one by hand, and what
  he asked to be stopped was "the kid hasn't done their ixls". For a student the rule clears: on the card a tick, now worded
  **Give a second retake**; on the lists the tick by hand; noted on the ticket's log as before ("Second retake: already retook the
  Unit 9 test (70%)"). For a student the rule does not clear there is nothing to tick.
- **A continue ticket is not judged** (`cont`): it carries on a sitting that was already allowed. Its own override (a continue
  ticket for a student with no extra time left, 12 Dec) is unchanged and still logged.
- **An unused retake ticket he already made still prints again**, whatever the rule says today: it was made when he was allowed
  to. But one the site has held more than 14 days (it may have expired there) gets a new code only if the rule clears the student
  now: a new code is a new ticket. New code on a ticket's own row in Tickets is untouched (the old code is void in the same step).
- **Tickets made by the override before today keep saying so**: the log line, "Retake ticket · override" and "N overrides" on the
  by-score report, and Overrides on the student's page all still read the mark; nothing can add a new one for the retake rule.

### Found on the way
- **The class heading of Retakes by score was broken on main for a morning.** 18 Dec's `.skCls{display:flex}` (the class chips of
  For the class) also caught `tr.skCls`, the class heading row of the by-score list: the heading shrank to its words and the tick
  column grew to a third of the list. It went to main with the publish of 9:15 am on 19 Dec (a Saturday) and is fixed here
  (`div.skCls`); sit-retakes.js now measures the heading and the tick column.

### Files
- `tickets.js`: `sitRetakeBarred`, `sitMake` (the filter), `sitSheetLive` / `sitSheetFresh`, and in `sitMakeSheet`: `rowState` (an
  old ticket is judged), `barredPick` / `barred` / `needsOver` / `blocked`, `pickHtml` (`.skStop.hard`, `[data-skimp]`, "Give a
  second retake"), both lists (disabled boxes, the hints, `asOfLine`), `plan()` (no `why`, nothing barred on it), `foot()`,
  `go(print)` (no `pass`, the names of who got none), the wiring; the halt (`M.halt`, `#skHalt*`) removed.
- `app.js`: `importFiles` calls `sitSheetFresh()`; the Guide's Retake paragraph. `app.html`: `.skWay`, `.skAsOf`, `div.skCls`;
  the halt's styles removed. `README.md`: Tickets, and "The stop is a hard block".
- `tests/sit-flow.js` (114 checks, was 99), `tests/sit-retakes.js` (90, was 88), `tests/sit-e2e.js` (119, was 118).

### Checked
- sit-flow: the card has no tick and no "anyway"; Enter makes nothing; the retake of another unit is stopped the same; a Quiz and
  a Test are not; `sitMake` asked directly makes none (and a Test and a continue ticket are not barred); with two more students
  on the sheet the press makes their two tickets, none for the stopped one, and the message names him; a 5th Period student is
  stopped beside them and named too; **Import a newer export on the stop, with the sheet open**: a newer IXL export (the fixture a
  month on, his skills at 100) is read, the sheet is still there, his card reads cleared and Enter makes, sends and prints his
  retake with nothing noted against it; the second retake is a tick ("Give a second retake") and logged; an old ticket still gets
  its new code for a cleared student; the retake list's flagged rows cannot be ticked.
- sit-retakes: the five flagged rows cannot be ticked, not even with the box forced open and pressed; Tick all ticks the two the
  rule clears; Make goes straight through and makes exactly the ticked; no new ticket carries an override; the report before and
  after (a ticket made by the old override still reads "Retake ticket · override"); the second run.
- sit-e2e: the retake list of 4th Period, a flagged row forced, a cleared one made at once; an override from before still on the
  student's page.
- A retake ticket from before the block is put into those suites' fixtures as a test set to a retake before it is sent (`mk` in
  sit-retakes.js), since `sitMake` makes none.

### Suite run (19 Dec 2026, morning) and the publish
- `stop-hard`, dea5c05, in its own copy: **89 suites · 3,091 passed · 4 failed · 0 crashed · 1 skipped** (`sit-real.js`, run on request).
  Compared suite by suite with the run of `tickets-flow` the night before (3,074 passed, the same 4 failed): every suite has
  exactly the status and the counts it had, but for the three reworked here: `sit-e2e.js` 118 → 119, `sit-flow.js` 99 → 114,
  `sit-retakes.js` 88 → 90. The four that fail are main's own and are about the date, not this: `design-oct23.js` (2),
  `audit-nov15-quar.js` TIM-04 (1), `weekly-layout.js` (1). `shipped-build.js` 3 of 3 in the repo; `python3 build.py --check` clean.
- **Published**: `stop-hard` fast-forwarded into `main` and pushed, 19 Dec 2026, on his word of that morning ("Yes, hard block on
  stop"). The Tally link on mrshaffer.org hands out this build.

### Added after the publish (branch `watch-answers`): a way on where Tally cannot see the IXL
With the override gone, "IXL not linked" was a wall for two kinds of student, found once the block was live:
- **Not matched to an IXL account** (the grid's flag): still no retake ticket (Tally cannot tell whether the IXL is done), and the
  stop now offers **Match to an IXL account**, which opens the match fixer on that student (`[data-skfix]`; the sheet closes, the
  fixer is a sheet of its own). Matched, they are judged by their IXL like anyone.
- **Marked *No IXL account*** (the fixer's answer: "Tally stops flagging them and copies a blank row"): they owe no IXL, so for
  a ticket they are judged **on missing work alone**. Their card and their row say "cleared · no IXL account"; with an assignment
  not handed in they are stopped like anyone, and what is owed names the work and no IXL.
- This is the tickets' own reading (`sitRule`, tickets.js, used by `sitRetakeBarred`, the card, both lists and the by-score
  report); **`retakeStatus` is unchanged**, so the Students list, a student's page, the what-ifs, the conference form and the
  reports still say "IXL not linked" for both, as the 15 Nov audit left them. Decided without asking and told to him: if he would
  rather a student with no IXL account never retakes, it is one line in `sitRule`.
- sit-flow section 11b walks it: a student unmatched (barred, the fixer offered), answered "No IXL account" in the fixer (the
  rule's words unchanged, not barred, the card "cleared · no IXL account"), then with an assignment missing (barred, "1 missing").

### Not done / unsure
- Until the branch above is published, a student whose IXL is "not linked" has no retake ticket and no way on from the stop
  (match them from the grid's flag, or make the ticket as a Test).
- Nothing tells him afterwards that a student was stopped (no list of the day's refusals). The by-score report has "Not cleared:
  why" for everyone under the cutoff, which is the nearest thing.

## Watch's answers: what the student pulled up has put, live (19 Dec 2026; both halves published the same day, each at his word)

Croix, 19 Dec 2026, 9:11 am (his words bind): *"Yes publish and merge. Yes, hard block on stop, and yes I want live answers in
watch."* This section is the third of the three. He had been told the night before that Watch says where a student is and never
what they answered, and that the answers would need a new address on the site and his word to publish it.

**Two halves.** The site's half is `watch()` in `croix18/mrshaffer-site`'s `sit.js` (its SIT_NOTES.md, "The watch", and the
contract in SIT_DESIGN.md): `GET /api/tally/watch?id=<test id>`, behind Tally's pass. It was built on branch `tickets-watch` and
waited there for his word, since the site's `main` deploys itself on every push. Tally's half is here and went out first, that
morning: against a site without the address Tally is exactly what it was.

**The site's half was published at 12:13 pm on 19 Dec 2026, at his word.** Asked that morning whether to merge the branch into the
site's `main`, he answered at 12:09 pm, in the middle of another question: *"And yes publish that other stuff when you get a
chance."* Checked first, since nothing goes onto the site while a test is open: `GET /api/sit/status` answered
`{"on":true,"open":false,"room":null}` and the older engine's `GET /api/test/status` `{"open":false,"pin":false,…}` (a Saturday),
and GitHub's `main` of the site was still 29d960b. The site's `main` was then fast-forwarded to the branch (4022e31: the tested
tree, 59e3391's code, plus one notes commit; no merge commit). Cloudflare's deploy was in between 12:15:11 and 12:15:27 pm:
`https://mrshaffer.org/api/tally/watch?id=0123456789abcdef` answered 404 `no route` until then and 401 `pass` from then on, with
no pass and with a made-up one; the preflight from a local file (`Origin: null`) answers 204 with the Tally addresses' CORS
headers; `/api/tally/board` still 401 `pass`, both status addresses, the home page and `/test/` as before. **Not seen: the answers
on the live site with a test going**, which needs his Tally (only it can open the pass) and a student testing; the same code was
seen doing it through `wrangler dev` (`sit-real.js`, below).

### What it does
- With a student pulled up on Live (a row pressed, the finder's Watch, Watch on their page, or the one student testing pulled up
  by itself), the card now also has, under the question cells: **each question they have reached with what it holds and the
  judge's word on it**: "1 B Right", "3a -4 Not right", "3b 7 Right", "4 A, C Not right Flagged", "5 2.5 Almost". A value is
  printed as the record view prints it (`answerText`: a choice by its letter, a number line in words). The question still being
  answered says "nothing yet" and gets no verdict. Three columns on the laptop, one on a phone.
- **The cells take the verdict**: right, not right, part right (some parts right, or one almost); the question they are on stays
  dark. The colors are the record view's own (`.xtV`).
- **Points so far**: parts answered right, of the parts answered ("Points 3 of 6 so far"). It is points, a part a point, as the
  score will be, so it is named apart from **Answered** (questions, the board's count).
- **The student's flags**, and on hover how many saves changed a part.
- **No right answer.** The site does not send the key before the end and Tally would not keep one (`readWatch` builds its own
  parts and has no place for it). The key is in the record after the hand-in, where See the test shows it.
- A test turned in and locked shows none of this: its answers are in the record (the card has the score and See the test).

### How (tickets.js, examcore.js)
- `sitAnsAsk(now)`: asks for the one test of the card, at most once in 4 s; called at the end of every paint of Live, so a card
  just opened asks at once and the board's own five-second tick brings the rest. The card is painted again only when what the
  answers hold has changed (or stops being old). Another student pulled up while the site answered: theirs is asked at once,
  and the first one's is never under their name (`sitAnsOf` matches the test id).
- `sitAns` (`{id, at, data}`) is **in memory only**: not in `state`, not in a save, not on the Board. Dropped when the card
  closes, when Live is left (`sitBoardStop`) and when the tab is hidden.
- `readWatch` (examcore.js, pure): the site's answer read strictly, as `readBoard` reads the board: a part without a whole
  question number or a part id is dropped, a verdict that is not the judge's is null (never shown as right), blank is the site's
  own blank, the counts are counted from the parts read, and nothing else of the body is kept.
- **A site without the address** (404 `no route`: mrshaffer.org until 12:15 pm on 19 Dec 2026, and any older copy of the site): `sitAnsM.no` is set, nothing is asked for ten
  minutes, and the card is as it was: no list, no Points, no message. **The site out of reach**: what was read last stays, and
  once it is older than 20 s the card says "Answers from 10:42 am".
- Nothing new is sent but the test's id (which the board gave Tally): no name, no tag, no ticket. `tests/sit-privacy.js` knows the
  address and refuses anything else on it (a name beside the id, a name or a ticket in its place, a body, a POST).

### Decided here, without asking (told to him in the summary)
- **Right and wrong are shown, the right answer is not.** Whether an answer is right is what makes watching worth the look; the
  key itself stays on the site until the record, so the site's own rule (no key leaves before the end) still holds everywhere.
- **Always on the card, no switch.** He asked for the answers in Watch. They are for his laptop: the card already carries the
  student's name in large type. Under Hide names the name is initials; the answers still show. If Live is ever up on a screen
  the room can see, the answers are up with it: said to him.
- **"Changes" is only a hover.** The site counts the saves that changed a part, and a typed answer is saved while it is typed, so
  the count is not "changed their mind three times". The record's own list of values (after the hand-in) is the true one.
- **Every five seconds, with the board.** Each look is two requests to the site while one card is open (the browser asks leave
  before each, from a file). Nothing is asked with no card open.

### Files
- `tickets.js`: `sitAns`, `sitAnsM`, `sitAnsOf`, `sitAnsRow`, `sitAnsAsk`; `sitWatchHtml` (Points, the cells' `v-…`, the list
  `ol.skWAns`); `sitPaintLive` (asks at its end); `sitBoardStop` (drops them). `examcore.js`: `readWatch`, `blankVal`.
  `app.html`: `.skWAns`, `.skWTrack i.v-right / v-wrong / v-part`. `README.md`.
- `tests/exam/sit.js` (the stand-in): `GET /api/tally/watch`, `/__ctl/sit/answers` (what a test's parts hold; the stand-in does
  not judge) and `/__ctl/sit/old` (a site from before the address). `tests/sit-privacy.js` (19 checks, was 14),
  `tests/sit-core.js` (76, was 67), `tests/sit-flow.js` (132, was 114), `tests/sit-real.js` (32 with the address, 29 without; was 26).

### Checked
- **Against the real engine** (`tests/sit-real.js`, the site's branch under `wrangler dev`, Saturday morning): a student starts
  with their printed code and answers two questions; Tally's card reads "1 A, C, E Right | 2 k >= 1 Right | 3a nothing yet | 3b
  nothing yet" and "Points 2 of 2 so far"; the student changes question 2 and flags it, and after the next look the card reads
  "2 k >= 19 Not right Flagged", "Points 1 of 2"; no key and nothing naming the ticket in any answer; the watch asked by GET with
  the id alone; the privacy audit over every request. 32 of 32.
- **Against the site as it is on `main` today** (the same suite, `SITE_REPO` a worktree of `main`): the address is 404 "no route",
  asked once; the card is as before (the question, no answers, no Points, no message) and two more looks do not ask again. 29 of 29.
- sit-flow against the stand-in: the asks (GET, the id, the pass, no body); the card unchanged while the site holds no answer;
  the six lines word for word, Points, the cells, the hover, no key shown or held; a new answer after the next look with no
  press; not in `state` nor in the browser's store; another student's card with their own; the card closed drops them; the site
  not answering (the last read stays, then "Answers from …", gone when it is back); a site without the address (asked once, card
  as before, not asked again; back after the ten minutes); a locked test (none, and not asked).

### Suite run (19 Dec 2026, late morning) and the publish
- `watch-answers`, 1436421, in its own copy: **89 suites · 3,130 passed · 4 failed · 0 crashed · 1 skipped**. Compared suite by suite
  with the hard block's run of that morning (3,091 passed): every suite has exactly its status and counts but `sit-core.js` 67 →
  76, `sit-flow.js` 114 → 139 (the answers, and the way on where Tally cannot see the IXL), `sit-privacy.js` 14 → 19. The four
  that fail are main's own (`design-oct23.js` 2, `audit-nov15-quar.js` TIM-04, `weekly-layout.js`), all about the date.
  `sit-real.js`, on request: 32 of 32 against the site's branch (again after its last commit, 59e3391), 29 of 29 against a
  worktree of the site's `main`. `shipped-build.js` 3 of 3 in the repo; `python3 build.py --check` clean.
- **Tally's half is published**: `watch-answers` fast-forwarded into `main` and pushed, 19 Dec 2026, that morning. Against the site
  as it was then it showed nothing new (proven above); the answers appear once the site has the address, with no new Tally needed.
- **The site's half is published** (12:13 pm the same day, at his word; "Two halves" above has the checks before and after). A
  Tally that was open over the change had been told 404 `no route` and asks again within ten minutes (`sitAnsM.no`); a Tally
  opened after it asks at the first card.

### Not done / unsure
- Not seen on the live site with a test going (above): the first student he pulls up in Live is the first real one.
- Not seen on his laptop with a real class: the timing of the saves on real Chromebooks decides how "live" an answer is (the
  page saves a changed answer within a few seconds, the card looks every five).
- The cockpit has no such view: he asked for it in Tally.
- A graph answer (`cgraph`) prints as its names and degrees, as in the record view; it was not in any test here.

## The passphrase: Tally's storage and Full saves locked (19 Dec 2026; published to main that evening at his word)

Croix, 19 Dec 2026: *"How secure is the whole setup? And what would need to be done to fortify it?"* The review that answered it
(kept out of this public repository; see Open items) found that Tally keeps everything unencrypted: in Chrome and Edge every
HTML file opened from the disk shares one localStorage, so any local page he opens can read `tally.v1` (every name, grade, time
setting and the private key Tests opens records with); every Full save carries the same in plain JSON; the PIN is a screen cover,
not encryption. He was offered *"A passphrase that truly encrypts Tally's storage and Full saves. You'd type it each time, and a
forgotten one can't be recovered"*, and asked *"Want me to start building the Tally passphrase and the site changes, each on a
branch for you to approve before anything is published?"* He answered: *"Yes"*. That was branch `vault`, and it waited
there, `main` (what mrshaffer.org hands him) untouched, for his word.

**Published 19 Dec 2026, in the evening, at his word.** Shown the first build in the afternoon, he raised one concern (4:03 pm:
having to remember and type it every time), and the everyday mode, Full saves only, was added at his *"Yes please do so."*
("Full saves only" below). With that handed over (screenshots, what it does, its limits, what was and was not checked) he was
asked: *"Want me to publish both: merge Tally's vault branch into main, so your download link serves the passphrase build, and
merge the website's tally-guard branch into main, which deploys it to mrshaffer.org once I've confirmed no test is open?"* Croix,
7:33 pm: *"Yes"*. `vault` was merged to `main` (fast-forward) as it was tested: the build of `17f0f19`, on which the whole suite
ran, with notes after it and no other change. **Until he sets a passphrase in Settings › Files nothing about his Tally changes**
but that box: the storage, the saves and every screen are as before.

**After the push** (7:38 pm). GitHub's `main` at `7cd0e27`. `Tally.html` at that commit and at `main`, read from
raw.githubusercontent.com (where the site's Tally link reads it), is the tested build byte for byte: 3,289,779 bytes, sha256
`3b96d7dd7aeaa475db7648642e0f000424f69df6c76f6dbf62cb709e560a83e7`, the same blob as at `17f0f19`. The download through the
site's own link sits behind his sign-in and was not pressed. The website's half went out the same evening (8:18 pm, with no test
open; the site's own notes have what was checked before and after).

### What it does
- **Off unless he sets it** (Settings › Files, under the PIN). With no passphrase nothing changes: `tally.v1` is the plain state,
  every save is written at once, the boot runs straight through, every screen is as before.
- **Set**: typed twice, 12 characters or more; **Suggest** fills both with six words drawn with `crypto.getRandomValues` from the
  256 ticket words (`examcore.js` `WORDS1` + `WORDS2`, drawn by its `evenly`: 8 bits a word, about 48 bits; five words in the
  afternoon's build, six since the evening's) and shows them, in the fields and in full in the line under them (a field shows
  about five of the six), so they can be written down. The form itself says, in red, beside the button: *"Nobody can recover a forgotten passphrase: not you, not
  Tally, not anyone."* **Change** and **Remove** ask for the current one.
- **At rest nothing readable.** With a passphrase the state is only in `tally.v1.vault`, locked; `tally.v1` holds a note in words
  (`VAULT_NOTE`) for an older Tally.html. The lock is `vault.js` (its own script, `window.TallyVault`, functions only): Web Crypto
  only, PBKDF2-HMAC-SHA-256, 600,000 rounds, a 16-byte random salt → an AES-256-GCM key that is not extractable; deflate-raw
  (`CompressionStream`, as `seal.js` does) before the lock, so the stored text is a fraction of the plain one; a fresh 12-byte IV
  for every write; a versioned envelope `{vault: 1, ctx, kdf: {alg, iter, salt}, enc: {alg, iv}, zip, ct}` whose every parameter
  and its use (`store`, `full`, `found`, `broken`) is bound in as additional data, so a changed count, salt, IV or a stored copy
  passed off as a file does not open. A count outside 100,000–5,000,000 is not taken from a file.
- **The key is in the tab's memory only** (`vaultK`), never stored; a reload asks again.
- **The lock card** (`vaultCard`, `#vaultLock`): a locked Tally opens on it before anything is read. The app's closure is now an
  `async function`, and the boot `await`s the card only when `tally.v1.vault` exists; an async function runs straight through
  until its first `await`, so a Tally with no passphrase boots exactly as before, synchronously. Until the card opens there is no
  state, nothing rendered, no `window.__tally`; everything else is inert and hidden under an opaque cover. A wrong passphrase:
  *"That is not the passphrase."*, nothing else (no count, no wait, nothing written; each try costs the time PBKDF2 takes). The
  card can also **Erase Tally in this browser**, asked once in plain words (`vaultEraseAll`: every Tally key, the locked copy, the
  Tests database, the PIN).
- **Saving** (`save()` → `storeState()` → `vaultWrite()` → `vaultPump()`): the snapshot is taken at the call; locking and the
  write follow at once, one at a time, the newest snapshot last. A refused write (full, blocked) says what a plain one says
  (`saveFailed`, the old message). Leaving the page while a write is on its way asks first (`beforeunload`). `vaultFlush()` waits
  for every write.
- **Full saves** (manual and automatic) are locked with the same key (same salt, so one made this session opens here with no
  question; the file carries its salt and count, so it opens anywhere with the passphrase): `{tally: 4, full: {saved, classes,
  how, locked: true}, locked: <envelope>}`, no `state`. Opening one (`loadTallyFile` → `vaultOpenFile`): the session key if it
  fits, else the card asks ("tally-full-….json is locked", Open the save / Cancel); then it opens as any Full save. A plain Full
  save opens as before, and in a locked Tally what it brings is stored locked. **A Tally with no passphrase that opens a locked
  save is locked with that passphrase** (`vaultAdoptKey`) and says so in one line ("It was locked, so Tally in this browser is now
  locked with the same passphrase."). A locked save opened in a Tally with another passphrase loads, and is stored under that
  Tally's own passphrase. The PIN's "Forgot the PIN?" takes a locked Full save made with the passphrase in use.
- **Other tabs**: a tab without the key never writes. Every plain write first looks for a locked copy (`storeState`): one there,
  it writes nothing and covers itself. A tab that sees the passphrase set or changed elsewhere covers itself and asks for it
  (`vaultFollow`: "The passphrase was set / changed in another Tally tab."); what is being typed under the card stays; once it
  is typed, the other tab's state comes in by the 14 Nov merge (`vaultTakeIn` → `settleExt`/`merge3`, base = the state this tab
  last wrote or took in). Two tabs that hold the key merge as plain tabs do (`vaultArrive`), and a tab with no change of its own
  takes the other's save without writing it back (no echo).
- **A tab that holds the key trusts storage only where the key vouches for it** (the coordinator's review F1, 19 Dec 2026,
  afternoon). The passphrase is against another HTML file opened from the disk, and that file shares Tally's storage: it can
  read it, and also write and delete keys while a Tally tab is open and unlocked. The first version let such a file switch an
  open tab to plain (remove `tally.v1.vault`, write any state into `tally.v1`: the tab dropped its key, took that state in and
  from then on wrote the whole real state in plain text), reload it (remove both keys: the state in memory gone), or strand it
  under a card (plant a copy the key doesn't fit). Now, for a tab with the key (`vaultHolding()`), **its state in memory is the
  truth**:
  - **The say-note.** Before Change, Remove or Clear all Tally data, the tab doing it writes `tally.v1.vault.say`: a note locked
    with the CURRENT key (`ctx: 'say'`), `{op: 'change' | 'remove' | 'erase', at, salt}` (`vaultSay`). Another tab that holds
    that key follows only when the note opens with its key, is under ten minutes old and names the op (for a change, the new
    copy's salt must be the note's) (`vaultSaid`, `vaultDecide`): then it asks for the new passphrase, drops to plain and takes
    the plain copy in (`vaultDrop`), or reloads, as before. A note under an earlier key opens with no later key; setting a
    passphrase removes old notes. The note stays after Clear all (the other tabs read it after the keys go): a locked note
    naming the op, no data.
  - **No valid note is tampering, never a reason to let go.** The locked copy missing, present but not under this key (with no
    matching change note), under this key but not opening (changed text), or storage cleared: the tab keeps its key and state,
    puts its own locked copy back from memory (the write queue, as a "first" write) and the note back in `tally.v1`, and says
    once: *"Something other than Tally changed Tally's locked data in this browser. This tab put its copy back."* No plain
    write, no reload, no card (`vaultTamper`). `vaultPump`'s two checks, the storage listener's `tally.v1` and `tally.v1.vault`
    branches and `localStorage.clear()` all go through `vaultCheck` → `vaultDecide`; no path reaches the old drop (`vaultSync`)
    from a key-holding tab without a valid note.
  - **Only `vaultDecide`, on a valid 'remove' note, turns a locked tab plain (`vaultDrop`)** (review G1). A locked tab that can't
    check a note (under the follow card, or its copy unread) whose locked copy goes starts over (reload), giving up what is in
    memory, and never writes it plain. **A note never outlives what it announced** (G2, G3): Change and Remove remove it when they
    fail after writing it; setting a passphrase and opening a locked save (which can bring the same key back) remove any old one.
    Tests G1–G3 in `vault-tabs.js`.
  - **Tabs without the key are as before**: a plain tab that sees a locked copy appear covers itself; a tab at the boot card
    reloads when the copy goes; a covered tab follows as before. **Erase from the boot card** leaves no note (that tab has no
    key): another tab that is open and unlocked keeps its data and puts its copy back. That is on purpose: a tab that can't
    prove it knows the passphrase can't make an unlocked one throw its data away.
- **Older copies of Tally** (`Tally (3).html`): the build before this (444fbdf) reads `tally.v1`, which is now the note: it can't
  parse it, so it does what it does with any unreadable data: keeps it as `tally.v1.broken`, downloads it as
  `tally-unreadable-….json` (the note: "Tally is locked with a passphrase in this browser. This Tally.html is older than the lock
  and cannot open it; nothing was lost. Download the newest Tally (mrshaffer.org, Teacher, Tally), open it and type your
  passphrase."), says *"Tally couldn't read what this browser had saved, so it started empty."* and starts empty. It never touches
  `tally.v1.vault`, a key it has never heard of. If it is used, it saves in `tally.v1` in plain text. **What is found unlocked in
  `tally.v1` is set aside, never taken in** (review F2; `vaultQuarantine`): at the next unlock, or within a second or two when
  it is written while a tab holds the key, a state with a class or a key pair is downloaded, locked, as `tally-found-….json`
  (a Full save: opening it gives back what that Tally had; at most once a page load however often it is written), the note goes
  back, and one message says so: *"Unlocked Tally data was found in this browser (2 classes), saved by an older Tally.html or by
  another file. It was not added. It is kept, locked, as tally-found-….json. If an older Tally had newer exports, import them
  here again."* No class, key pair, site key, record or setting comes in. (The first version merged classes, keys and records in;
  any local file could then have planted a class, a site key that makes forged records check out, or forged records. The
  requirement "without losing either side's data" was the coordinator's and was withdrawn: the found file keeps the old build's
  work.) The old build opening a locked Full save asks "Open the Full save…?" (only
  when it holds classes) and then refuses it, "not a Tally file", with its data left alone: the file has `full` but no `state`.
- **Erase** (Settings' Clear all Tally data, and the card's Erase) removes the locked copy too. **The PIN and the privacy screen**
  are unchanged beside it. **The Guide** has one line (in the Full save step: two printed pages is a test). **The content security
  policy and the request audits are unchanged**; `vault.js` makes no request.

### Every place Tally writes in the browser, and what was decided (R3)
| where | holds | decided |
| --- | --- | --- |
| localStorage `tally.v1` | the whole state: names, grades, notes, time settings, Tests' key pairs | plain as before with no passphrase; with one, only `VAULT_NOTE` (words, no data) |
| localStorage `tally.v1.vault` (new) | the state, locked | written only by a tab holding the key; removed by Remove and Erase |
| localStorage `tally.v1.broken` | the saved text a boot couldn't fully read: can hold everything | plain mode as before; with a passphrase never written plain (the copy goes to `tally.v1.vault.broken`); one left from before is locked into `tally.v1.vault.broken` when the passphrase is set or adopted and removed; Remove puts it back plain. An old build writes the note there (harmless) |
| localStorage `tally.v1.vault.broken` (new) | a locked copy kept aside (the locked text as it was at a boot that couldn't read all of it, or the old `.broken` locked) | Change re-locks it; Remove unlocks it back to `tally.v1.broken`; Erase removes it |
| localStorage `tally.v1.probe` | `'1'`, written and removed at once (can storage be used) | no data: left |
| localStorage `tally.exam.local` | the public keys this browser made, the site keys a trial proved here | public keys only, no student data, no private key: left plain |
| localStorage `tally.pin`, `tally.veil`, `tally.use` | the PIN's salt and hash, "hidden", the last-use time | no student data: left (the PIN is unchanged, R10) |
| sessionStorage `tally.v1.gradebooks` | gradebooks of one old build | only read once and removed, never written: left |
| IndexedDB `tally-tests` / `locked` | test code → the site's sealed text | sealed by `seal.js` to Tally's public key (ECDH P-256 → AES-256-GCM); opening needs the private key, which is now only in the locked state. The codes are random record names. Left; break-in 1 reads it and finds no name |
| IndexedDB `tally-keys` / `k` (new, Full saves only) | the kept key(s): non-extractable `CryptoKey`s, their salts and counts, a check envelope | only in Full saves only; deleted when the strict mode is set, by Turn off, Remove, Clear all and the lock card's Erase. No passphrase, no key bytes |
| Windmill room, Deckhand hand-off | — | no browser storage in Tally's sources (the room's part is in the state; Class lists for Deckhand is a download). Nothing to cover |
| downloads | Full save, autosave, `tally-found-`, and with a passphrase `tally-before-repair-` / `tally-unreadable-` | locked with the passphrase. **Not locked:** the Board save (no names, for the panel, unchanged), the Race / Data Lab pages (no names), printed pages, and **Class lists** (names, a download for Deckhand he asked for: an export, not a save) |

### Decided here, without asking (to be told to him with the summary)
- **Where the locked copy lives**: its own key, `tally.v1.vault`, with `tally.v1` holding a note of plain words. A note that is not
  JSON is what makes an older build *say* it could not read the data (and download the note, which tells him what to do) instead
  of opening an empty Tally without a word; removing `tally.v1` would have given the silent empty Tally. The key starts with
  `tally.v1` so Settings' storage line counts it as Tally's.
- **How the boot waits**: the `async` closure, awaiting only when locked (the safest of the two ways offered: nothing of the app
  runs until the state exists, so nothing can write an empty state over the locked one; the other way would have run every boot
  step on an empty state with saving blocked). Timers that run before the state exists were checked: one (`sitQuiet`, tickets.js)
  read `state.board` and now waits for a state.
- **The passphrase as typed**: Unicode normalized (NFC), the ends trimmed and runs of spaces made one; upper and lower case differ.
  So "maple otter" and " maple  otter " are one passphrase; "Maple otter" is another.
- **Strength**: 12 characters or more, nothing else enforced. Six suggested words are about 48 bits (the afternoon's build
  suggested five, about 40; six since the evening's, when the default became a passphrase he prints and does not type); with
  600,000 PBKDF2 rounds that is out of reach of anyone guessing at the lock card (each try takes a fraction of a second to a
  second) and expensive for someone who has copied a locked file, but not out of reach of a determined attacker with many GPUs
  and years to spend. He can type a longer one.
- **A wrong passphrase costs only time**: no counter, no wait, no erase after N tries (it could not stop anyone who has copied the
  locked text anyway, and a lockout could only hurt him).
- **The PIN with a passphrase**: typing the passphrase at the card clears the PIN's "stay hidden through a reload" mark, and the
  "opened after the time has passed starts hidden" check does not run on a locked boot: he has just proved more than the PIN. The
  PIN works as before for the rest of the session. The privacy screen never comes up over the lock card.
- **A boot that can't read part of the locked state** keeps the locked text aside (`tally.v1.vault.broken`) and downloads the data
  as it was as a locked Full save; if it can't read it at all, the tab writes nothing at all until a Full save is opened (no empty
  state over the locked copy). With part of it read, the rest is used and saved, as plain Tally does.
- **What is found unlocked in `tally.v1`** (the review, F2): set aside, never merged; the found file only for a state with a class
  or a key pair (an empty save, or something that isn't a Tally state, is just replaced by the note, without a word); the found
  file and its message once a page load. When the tampering message and the found message come together they are one message.
- **The say-note's age**: ten minutes, either way of the clock. **The tampering message**: once, then again only with what was set
  aside (a message replaces the last). **A locked copy under this tab's own salt that doesn't open** counts as tampering too.
- **An older locked copy put back while a tab is open** opens with the key, so it comes in by the merge as another tab's save
  ("Updated with the changes made in another Tally tab."): not prevented (see the limits below).
- **An older build's "Clear all Tally data"** (asked, "0 classes") would empty `tally.exam.local` and the Tests database (the
  sealed texts; every Full save carries them) but not the locked copy. Not prevented: it is a deliberate, confirmed act in a file
  this build cannot change.
- **The locked Full save keeps `full`** (with `locked: true`, the date, the class count and how it was made): the old build then
  refuses it as "not a Tally file" without loading anything, and the new build ends an import batch at it as at any Full save.
- **A locked save opened in a Tally with another passphrase** is stored under that Tally's passphrase (not adopted); a locked
  save adopts its passphrase only in a Tally that has none.
- **Remove** leaves every locked Full save locked (said in the message); **Change** leaves older Full saves on the old passphrase
  (said too). After setting it the message says Full saves made before are not locked and asks for a new one.
- **Inputs**: `type=password`, `autocomplete=off`; whether a password manager keeps it is left to the browser and to him.
- **Leaving with a write in flight** asks first. The honest limit: if he leaves anyway at that prompt, or the browser is closed or
  crashes in the few tens of milliseconds a write takes, that last change is lost (a plain save has no such gap). Chrome shows the
  prompt only to a page he has clicked or typed in, which is any page where he just changed something.

### Files
`vault.js` (new; built into Tally.html as its own script, `build.py`), `app.js` (the block "The passphrase" above the privacy
screen; `save`/`saveFailed`/`storeState`; the boot; `saveFull`, `loadTallyFile`, the wipe, the PIN's Forgot, Settings › Files,
`veilAllowed`, the Guide, `window.__tally.vault` in the test build), `app.html` (`#vaultLock`, the script slot, styles from the
tokens), `tickets.js` (`sitQuiet` waits for a state), suites `tests/vault-core.js` (Node), `tests/vault.js`, `tests/vault-tabs.js`,
`tests/vault-old.js` (boots the real build of 444fbdf from `git show`; skips if that commit is not in the clone).

### Checked (break-in checks of the brief, by number)
1. After setting it, a page from another folder dumps every localStorage key and every IndexedDB database it can open: no name,
   grade, time setting or `"d":` (`vault.js`). 2. A wrong passphrase: refused, the store byte for byte the same, Tally stays shut.
3. A change by a click, then a reload at once: the change is there after the passphrase (and 25 saves in a row keep the newest).
4. Two tabs: one sets it while the other has an unsaved edit on its Settings page: the other covers itself, writes nothing (tally.v1
   stays the note), keeps the edit, and after the passphrase both tabs have both changes (`vault-tabs.js`). 5. The previous build
   over a locked store, and opening a locked save (`vault-old.js`). 6. A locked Full save in a fresh browser with the passphrase:
   every class, name, time setting and key pair back, and the restored key opens a record sealed to it. 7. Remove: plain again,
   the locked copy gone.
The review's (F1, F2), in `vault-tabs.js` and `vault-old.js`: A. a page from another folder removes the locked copy and writes a
plain state into `tally.v1`, then the tab saves an edit: storage holds no name, time setting or `"d":`, the locked copy is back and
opens with the passphrase, the tab has every class and its edit, the planted state is nowhere. B. `localStorage.clear()`: no
reload, state kept, copy back. C. a copy locked with another passphrase put in its place: the tab is not covered, its copy is back
(and one under its own salt with changed text: the same). D. a planted state with a class, a key pair, a site key and a record,
written three times: none of the four in the state, the found file downloaded once and locked, the note back. E. two real tabs:
Change in one, the other asks for the new passphrase and keeps an edit being typed; Remove, the other goes plain; Clear all, the
other reloads empty. F. the previous build's classes saved over the note: not in the state after the unlock, the found file
locked, every class of the locked copy and the key intact (and a key and a changed class from it: not taken in either).

### Suite runs (19 Dec 2026, afternoon)
`node tests/run.js <prefixes>` (it builds the test build first). The whole suite was **not** run here (about an hour on this box);
the coordinator runs it. Run here, on the code as it is on the branch:
- `vault-core` 31 · `vault` 54 · `vault-tabs` 24 · `vault-old` 16: all pass (`node tests/run.js vault`, about 1.5 minutes).
- Every existing suite that touches saving, Full / Board saves, storage, the PIN, several tabs, the shell, header, Settings, Tests'
  storage and the request audits (49 suites with the four above: ahead, assigned-and-skips, audit-nov15-data, audit-nov15-imp,
  audit-oct22, audit-oct24, board-file, class-lists, conference, contract, exam-core, exam-e2e, exam-storage, fast-assign,
  focus-export, gradebook-import, grades, grid, hardening, header, lab-hardening, migration-and-history, overrides, plain, pool,
  privacy-screen, quarter-pie, race-and-lab, reminders-lab-guide, review-nov14, round5, round6, saving, scrub, seating, settings,
  shell, shipped-build, sit-core, sit-flow, sit-privacy, students-quarters, style-contract, test-dates, working-in): **1,993
  passed, 1 failed**; the one was `shipped-build` (the sources had been edited after the commit while the run went on); after the
  rebuild and commit it passes (3). Then, after the last code changes: vault ×4, shipped-build, saving, privacy-screen, settings,
  plain, style-contract, sit-privacy: 11 suites, 330 passed, 0 failed; after the last two style rules: vault ×4, style-contract,
  plain, settings: all pass.
- **After the review's F1/F2 (19 Dec 2026, late afternoon)**: vault-core 32, vault 54, vault-tabs 36, vault-old 16, saving 32,
  privacy-screen 36, settings 38, plain 63, style-contract 14, shipped-build 3, sit-privacy 19, reminders-lab-guide 26:
  12 suites, 369 passed, 0 failed. The 49-suite run above was before F1/F2.
- **After the review's G1–G3**: vault-core 32, vault 54, vault-tabs 46, vault-old 16, saving 32, privacy-screen 36, settings 38,
  plain 63, style-contract 14, shipped-build 3: 10 suites, 334 passed, 0 failed. One earlier run of the same set had vault-tabs fail
  "B follows: unlocked, and says so" once (a fixed 1.5 s wait under load); the check now waits for the tab to follow, and passed
  four runs in a row.
- `reminders-lab-guide` failed once on the way ("the Guide prints on two pages": 3): the Guide's passphrase line first went into
  "Words on the screen" and pushed it to a third page; it is now one sentence in the Full save step, and the suite passes (26).
- The four failures known on `main` (date-tied: `design-oct23` 2, `audit-nov15-quar` TIM-04 1, `weekly-layout` 1) are in suites not
  run here.

### Checked again, apart from the build (19 Dec 2026, afternoon)
The build above was done by a worker given the brief; the session that ordered it then read `vault.js` whole and the locking
code in `app.js` (the boot, the write, the tabs, the files, the card; not every line of Settings and the styles) and tried to
break it, so that the two do not vouch for each other. What that added:
- **The review's findings, all closed above**: F1 (an open tab could be made to write plain text by removing the locked copy and
  planting a state), F2 (what was found unlocked was merged in), then G1–G3 (a covered tab could still go plain; a say-note that
  outlived a change that did not happen; a note under a key that comes back with a Full save). The first build passed every one
  of its own checks with F1 and F2 in it: its checks read storage, and nothing in them wrote to it from outside.
- **`tests/vault-shipped.js`** (28 checks, about a minute): the same break-ins against the shipped `Tally.html`, which has no
  test hooks, driven as he would drive it and read from outside (a page in another folder that dumps the shared storage, and
  `vault.js` under Node opening what is stored). The passphrase set in Settings; nothing readable; the stored text's parameters;
  a passphrase one letter off, one changed character, and the stored text passed off as a file all refused; the lock card shows
  no student and no class and a wrong passphrase leaves storage byte for byte; with Tally open, the downgrade, storage cleared,
  a locked copy made with another passphrase, and a class, key pair, site key and record planted three times: never a plain
  write, never a reload, nothing planted in the state, one locked found-file; a Full save locked and opened under Node; the
  build of 444fbdf over the locked store (it says it couldn't read, the locked copy byte for byte, nothing it saved taken in);
  the locked save in a fresh browser; the old build handed the locked save ("not a Tally file", its own data kept).
- **The whole suite** on `34f7a18` (`node tests/run.js`, 50 minutes): **93 suites · 3,278 passed · 5 failed · 1 skipped**. Suite
  by suite it is the run made before this work (89 suites · 3,130 · 4 failed, on the build that went to `main` that morning)
  except: the four vault suites (148 checks), `shipped-build` 3 where that run's copy without git counted 2, and `sit-core` 75
  with one failure. So no suite that existed before changed its count: plain mode is what it was. The five: the four date-tied
  ones known on `main` (`design-oct23` 2, `audit-nov15-quar` TIM-04, `weekly-layout`), and `sit-core`'s "each of the eight digits
  comes up evenly", which is a check of chance and lost its toss (4783–5178 in 40,000, a ratio of 1.083 against 1.08; alone, a
  minute later, it passed). That check now draws 320,000 codes against 1.04 (`4be55da`: chance crossed the old line about once in
  150 runs, the new one about twice in a million). `vault-shipped` and `sit-core` after that: 104 passed, 0 failed.
- **`tests/sit-real.js`** (Tally's test build against the real engine under `wrangler dev`, the site's branch with its own half
  of the fortifying): 32 of 32. The passphrase changes nothing between Tally and the site.
- The form in Settings and the lock card were looked at in the shipped build (the warning in red on the form; the card with the
  passphrase, Open Tally, and Erase behind its one question).

### Full saves only: the everyday mode (19 Dec 2026, late afternoon)

Croix, shown the build (4:03 pm): *"I have one I guess concern, do I have to remember and type that code every time I use tally?
Or can I print it out, store it somewhere safe if I need to use it. Or can I auth with my phone ? Remembering passwords is not one
of my strong suits"*. He was told that writing it down is the intended way to keep it, and that a passkey or a phone prompt can't
work for a file opened from the disk (Chrome refuses it: "Public-key credentials are only available to HTTPS origins"). He was
offered, as the default for him, *"Saves only (my pick for you). Tally opens with no typing, as it does today. Every Full save is
locked, and the passphrase is needed only to open a save, such as on a new laptop. Tally would print a sheet for you to file. If
you lost the sheet, Tally would still work and you'd set a new passphrase; only the old save files would stay locked."*, with
the built mode kept as the stricter setting, and the trade said plainly (Full saves only protects the copies in Drive and
Downloads, not the browser's storage against another file on the laptop). He answered (4:11 pm): *"Yes please do so."*

**The two modes of the one passphrase** (Settings › Files; the form offers both, Full saves only first and chosen):
- **Full saves only** (`'saves'`). Storage and boot are plain, exactly as with no passphrase: no lock card, no envelope in
  localStorage, the plain several-tabs merge. Every file Tally downloads that holds the state is locked in the same file format
  (`{tally, full: {…, locked: true, mode: 'saves'}, locked}`): the Full save, the automatic one, and the copies kept at a boot that
  couldn't read everything (when the key is at hand; otherwise plain, as before). The Board save and Class lists are unchanged.
  **What is kept on the browser**: the key made from the passphrase, as a non-extractable AES-GCM `CryptoKey`, in its own IndexedDB
  database (`tally-keys` / `k` / `'ring'`), with its salt and count, and the keys of up to four earlier passphrases (a ring of
  five), plus a `check` envelope (the word "tally" locked with the key, `ctx: 'check'`, so a typed passphrase can be proven).
  Never the passphrase, never key bytes: a `CryptoKey` can't be read out of the database or exported (tested from another file).
  A locked save whose salt matches a kept key opens with no question; anywhere else it asks for the passphrase.
- **Full saves and this browser** (`'all'`): the build described above (the lock card, the locked copy, F1/F2/G1–G3), unchanged. It
  keeps NO key on the browser: going into it deletes the key database (and a strict boot deletes any left over).

**How it works** (`app.js`, the block "Full saves only" under the passphrase's): `savesLoad` reads the ring after the boot (nothing
waits for it); `savesOn()` = not strict, and either the state's mark (`settings.saveLock`: salt, count, check; no secret) or the
key database says on. The database is the truth: `savesReconcile` puts a lost mark back (an older build drops a setting it doesn't
know) and says once *"Full saves are locked on this browser, but Tally's data had lost that mark … The mark is back."*. `saveFull`
takes its snapshot at once; with no passphrase (and the ring read) everything goes on synchronously as before; otherwise
`savesFull` locks it with the kept key, or, with the mark but no key (the database deleted), asks for the passphrase (the lock
card in a mode with Cancel; proven on the check envelope, and the key kept again) and an automatic save waits and says *"Autosave
is waiting…"*: **never a plain Full save by accident**. The message after a save says *"locked"*. `savesSet` (set, and a new
passphrase without the old), `savesKeep` (into the ring), `savesOff` (Turn off), `savesAdopt` (a plain Tally that opens a save made
in this mode), `vaultSet(pass, mode, k)`, `vaultRemove(cur, toSaves)` (strict → Full saves only: the key into the ring and the mark
into the state first, then the 'remove' say-note with `mode: 'saves'`; another key-holding tab follows on that note and loads the
ring, F1 kept), `vaultOpenFile` (tries the ring; returns the save's mode), `loadTallyFile` (adopts in the save's mode).

**Switching and the rest**: Full saves only → both: the passphrase in use typed and proven on the check envelope first (he has
the key but may not have the paper at hand); the same key becomes the strict key (older saves still open with no question). Both →
Full saves only: the current passphrase, as Remove. **A new passphrase** in Full saves only needs no old one (*"Older Full saves
still open on this computer; elsewhere they need the passphrase they were made with."*); in the strict mode Change needs the current
one, as before. **Turn off** (Full saves only) asks nothing more than the press. **A locked save opened in a Tally with no
passphrase** takes on its passphrase in the mode the save was made in (`full.mode`; a save with no mode is from the strict build).
**Clear all Tally data and the lock card's Erase** delete the key database too. **Suggest** gives six words (about 48 bits).

**The sheet** (`passSheet`): offered the moment a passphrase is set or changed (or a new one set), while the form still holds it;
Tally never keeps the passphrase, so it can't print it later. One Letter page printed from a frame of the page (no pop-up, no
file): the passphrase large in Courier, its words spaced, a line spelling out any of l, I, 1, O, o, 0, |; the date it was set;
what it opens; *"Nobody can recover it… Keep this page somewhere safe, away from the laptop, and not in Drive."* Nothing else (no
student, class or key). Beside the button: *"Print it on paper: don't save it as a PDF or a file."* Done (or leaving Settings)
drops the passphrase and the frame; the frame also goes after printing, or after two minutes.

**Decided here, without asking**
- Full saves only is the default on the form, as offered to him; the strict mode stays one tap away.
- The ring keeps five keys. A key that falls off the ring means a save that old asks for its passphrase on this computer too.
- Turn off in Full saves only needs no passphrase (nothing is unlocked by it: the browser's storage is plain in this mode anyway,
  and saves made before stay locked); one press of a red button, said in the box.
- A saves-only Tally that opens a strict save stays in Full saves only (what it loads goes into plain storage, his chosen mode); a
  strict Tally that opens a saves-only save stays strict; only a Tally with no passphrase takes on the save's mode.
- The copies kept at a broken boot are locked only when the key is at hand at that moment (the ring is read after the boot);
  otherwise they go out plain, as before the passphrase. The brief said "when the key is at hand".
- The sheet's typeface is Courier (Tally embeds only DM Sans, where l and I look alike), with the read-as line for ambiguous
  characters; suggested passphrases are lowercase words, so the line usually just says so.
- A Full save made in the old build over a saves-only Tally is not locked: the old build knows nothing of the lock (said below).
- Where the browser refuses storage (a sandboxed frame, the old Google Sites path) Tally doesn't look for the key database at all
  (Chrome leaves an unhandled rejection there; `saving.js` caught it): a key from a locked save opened there is kept for that page
  only, so its Full saves are still locked while it is open.

**Limits of Full saves only, plainly**: it does not protect the browser's storage: another file opened from the disk reads every
name in `tally.v1` (tested, on record). It locks the files that leave the computer. Something that can rewrite that storage AND
delete the key database can switch the lock off unseen (the state's mark and the ring both gone); **the save message saying
"locked" is the tell**, and a Full save file opened in a text editor shows `"locked"` at its start. An older Tally.html opened over
it reads the plain state as it always did and its own Full saves are not locked.
The same reach lets that file put a key of its own in the ring (and its check envelope in the record and in the state's mark):
the box still reads "Full saves are locked", every save says locked and opens on this computer, and none opens anywhere with his
sheet. Nothing on this browser is a secret from that file, so nothing Tally keeps here can tell; only what he types can.
`tests/vault-shipped.js` has that on record.

**Check the sheet** (added by the review, 19 Dec 2026, evening). In this mode he is not asked for the passphrase day to day
(*"Remembering passwords is not one of my strong suits"*), so the first time he would learn that the paper is wrong is the day he
needs a save on another computer: a passphrase set later than the sheet, a slip of the pen, or the planted key above. The box
has **Check the sheet**: he types what the sheet has, and Tally locks a probe with the key in the ring (the key it really locks
saves with) and opens it with the key the typed passphrase makes. The same key, or it does not open: "That is the passphrase in
use: it opens the Full saves made on this computer." or "That is not the passphrase in use. Full saves made here do not open with
it." The check envelope in the state is not used for this (anything could have rewritten it). Nothing is stored and nothing
changes. The box's label now names both modes ("Passphrase: lock every Full save, or this browser too"); it had described the
strict one only.

**Checks** (`tests/vault-saves.js`, 51 checks, the build of these sources): 1 the default set (no lock card, `tally.v1` plain, no
envelope); 2 Full and automatic saves locked, here with no question, in a fresh browser with the passphrase (everything back, a
sealed record opens, that browser in Full saves only, its saves locked); 3 the key database from another file (one CryptoKey,
not extractable, export refused, no passphrase; and the names in `tally.v1`, the limit); 4 the key database deleted (Ctrl+S asks,
no plain file; Cancel; wrong passphrase; then locked; the automatic save writes nothing; Settings says so; Type the passphrase
keeps it again); 5 a new passphrase without the old (old saves here with no question, elsewhere only with the old; new ones with
the new); 6 both ways, with a second tab (wrong passphrases refused; the key database gone in the strict mode; a planted state
turns neither tab plain; the other tab follows on the note); 7 a strict save locks a fresh browser, a saves-only save does not;
8 the sheet (at set and at a new passphrase; its content; nothing of the passphrase left after Done; not offered later); 9 the
build of 444fbdf over it (opens the plain state; drops the mark; the new build puts it back and says so); Clear all deletes the
key database. The other vault suites now choose the strict mode where they set a passphrase (and press Done on the sheet).

**Suite runs (19 Dec 2026, evening; `node tests/run.js …`)**: 22 suites (vault-core, vault, vault-tabs, vault-old, vault-saves,
vault-shipped, saving, board-file, privacy-screen, settings, plain, style-contract, shipped-build, reminders-lab-guide, sit-privacy,
migration-and-history, audit-oct22, audit-oct24, review-nov14, hardening, exam-storage, round6): 625 passed, 2 failed. The two were
in `vault.js`: the box had come to say "That is not the passphrase." where Change and Remove had said "…the current passphrase.";
the words are back. After that: vault ×6, settings, plain: all pass (vault-core 32, vault 54, vault-tabs 46, vault-old 16,
vault-saves 51, vault-shipped 28, settings 38, plain 63), and shipped-build 3 after the commit. Earlier on the way, `saving.js`
failed once ("no errors": an unhandled rejection in its sandboxed frame, from asking Chrome for the IndexedDB list there; fixed,
32/32).

### Full saves only, checked again apart from the build (19 Dec 2026, evening)

Checked by the session that wrote the brief, so nothing here rests on the build's own run. **Read**: the key database (`kdb…`,
`savesLoad`, `savesKeep`, `savesKeyFor`, `savesReconcile`), `savesFull` and `saveFull`, `vaultSet`, `vaultRemove`, the Settings
box (`drawVault`) and `passSheet` / `sheetGone`. Not read again: the rest of the strict mode's block, read in the afternoon.

**What the review changed**, each with its checks: **Check the sheet** and the box's label (above; `ed67969`); **Suggest shows
the six words in full** in the line under the fields (`17f0f19`: a field shows about five of the six, so the sixth was out of
sight for anyone writing them down); the key-substitution limit written into the limits above and put on record in a check.

**`tests/vault-shipped.js`, now 47 checks**, against the shipped `Tally.html` and read from outside (a second file in another
folder, and `vault.js` under Node). The 19 for this mode: the form offers both modes and Full saves only is the one chosen;
Suggest shows all six words under the fields; the sheet has the passphrase and no student, class or key, and is gone after Done;
the stated limit (the plain storage is readable from another file); the kept key refuses to be exported raw, as JWK or wrapped;
no lock card; Ctrl+S gives a locked file that opens under Node with the passphrase; the key database deleted from outside (no
file written, the passphrase asked for, a wrong one refused); a new passphrase without the old; Check the sheet tells the old
passphrase from the one in use; a key planted in the ring from outside goes unseen by Tally, and Check the sheet finds it; a
fresh browser handed a save takes on Full saves only.

**Runs** (this machine, Chromium headless): on `c993a08` 13 suites, 433 passed, 0 failed; on `ed67969` the same 13, 457 passed, 0
failed; on `17f0f19` 7 suites (vault, vault-saves, vault-shipped, plain, settings, style-contract, shipped-build), 270 passed, 0
failed. **The whole suite on `17f0f19`: 95 suites · 3,377 passed · 4 failed · 1 skipped.** The four are the date-tied checks
that failed the same way in the run before any of the passphrase work (`audit-nov15-quar` TIM-04, `design-oct23` ×2,
`weekly-layout` ×1). Suite by suite it is the afternoon's run on `34f7a18` (93 suites · 3,278 · 5 failed) with `sit-core` now
passing (76: its evenness check was the fifth failure, chance crossing its line, made sound in `4be55da`) and the two new suites
(`vault-saves` 51, `vault-shipped` 47); no other suite's counts moved. The skipped one is `sit-real.js`, which runs only when
asked: **32 of 32** on `17f0f19` against the site's engine as it stands on the site's waiting branch, under `wrangler dev`. That
run was in the evening, and the engine opens no room after 4:15 pm school time; run plainly it stopped there (10 passed, 3 failed
for that reason and no other: the privacy audit's list of offending requests was empty). So the full run had the test machine's
wall clock set ten hours back for the whole of it (Node, wrangler, the engine and Chromium on the one shifted clock) by a small
preloaded shim that is in no repository. Since `34f7a18`, where it last ran in full, no line that names a site address or sends
a request has changed (`app.js` and `vault.js` only; `tickets.js`, `exams.js`, `examcore.js` untouched).

**One failure not explained.** The first run of `vault-shipped.js` after it grew past its 28 strict checks reported one failing
check among its first 24, all of them in the strict part; that run's output was not kept, so which one is not known. It has not
failed in any run since: more than a dozen alone or in small sets, two of them with the machine loaded, and the whole-suite run
above. Open, not cleared: if it shows again, keep the output.

**Not checked**: on his Windows laptop or the Promethean; the sheet on paper from his printer (its page was looked at as a
screenshot of the frame); anything by hand, by him.

### Not done / unsure
- **What the passphrase does NOT do.** It keeps the data secret; it cannot keep it from being destroyed or rolled back. Another
  local page can still DELETE Tally's storage, or put back an OLDER locked copy it saved earlier, while Tally is closed: the next
  start then asks for the passphrase and opens the older copy (or nothing). While a tab is open and unlocked it puts its own
  copy back when the copy is deleted or replaced by one it can't open; but an older locked copy (made with the same passphrase)
  opens, so it comes in through the merge as "another tab's save" (its message shows; not prevented). Full saves are the remedy
  for both.
- **Full saves made before the passphrase are plain** and stay so; the copies in his Drive should be replaced by a new (locked) one
  and the old ones deleted. Tally can't reach them.
- Six suggested words are about 48 bits (see above). The Promethean's Chromebox may take a second or two for the 600,000 rounds.
- The website's half (the other branch, in the site's private repository) is not in this one.
- Not checked by hand on his Windows laptop; Chromium headless only.

## Weekly routine

1. Export both IXL Score Grids (accelerated, on-level) and the five Focus gradebooks.
2. Drop all seven on Tally in any order (and, once a year, the Seating Chart's JSON backup for photos and FAST). Pools refresh their classes; each gradebook lands on its class by
   its students' names and IDs, with no question (see "Gradebooks place themselves" below). Accept the category asker if it appears.
3. Check the roster-mismatch notice (new or withdrawn students), then copy each unit into Focus. The Focus
   check badge on each unit says whether Focus agrees.
4. Save backup to Drive.

At a quarter's end: import the last exports of the quarter, then Overview → **Close Quarter N** (the button turns
primary once the end date has passed). Tick the IXL units that were that quarter's work (pre-ticked from Focus due dates).

## Open items

- **A review of the whole setup, and a plan for the room's controls in Tally** (19 Dec 2026; Croix: *"Is it possible to bring all
  that test control that currently sits in the cockpit on the site to tally? How secure is the whole setup? And what would need to
  be done to fortify it?"*). He was answered in chat; nothing was built and he has decided nothing yet. The long form is in the
  site's repository, which is private (`SECURITY_REVIEW.md`, branch `security-review` of `croix18/mrshaffer-site`), and is kept
  out of this one on purpose: this repository is public. Read it before the next work on the tickets, on either side.
  - Tally's half of the fortifying, the passphrase, was built on branch `vault` (19 Dec 2026; his *"Yes"*) and published to
    `main` that evening at his word: see "The passphrase" above. The website's half went out the same evening.
- (Dropped 9 Nov 2026: hosting Tally on GitHub Pages. Tally runs only from a downloaded file; see "Where Tally runs".)
- **Rotate the fine-grained PAT** that was pasted into chat on 26 Sep once pushing is done.
- First week of history: Race movement, trends, "since last import" and sliding need a second import.
- **Student report** (27 Sep): one page per student — Focus grade, what would move it, IXL still owed — from the
  student card's Print or the class ⋯ menu (everyone / only those who owe). See `GRADES_SPEC.md` §4.2.
- Not yet built: plain-language parent version of the student report; Race naming pass; a way to mark a
  student's modified assignment list once for every unit (per-student skips are per cell today).
- Known rough edges: a student in two classes of the same course can't be — pools carve each name into one
  class; the IXL-only "not on roster" flag for a pool class means the name matched no roster line anywhere;
  category asker fires for every new
  assignment when a gradebook has no Grade column.
- `Scrub.html` still exposes `window.__scrub` (test-only data, left on purpose).

## Working on the code

- Source: `app.html` (markup + CSS), `parser.js`, `grades.js`, `charts.js`, `home.js`, `seating.js`, `app.js` (an IIFE; the
  four are spliced into it at `/*__GRADES__*/`, `/*__CHARTS__*/`, `/*__HOME__*/`, `/*__SEATING__*/` so they share state), `scrub.src.html`. `python3 build.py` writes
  `Tally.html`, `index.html` and `Scrub.html`; `--test` builds `Tally.test.html` / `Scrub.test.html` (git-ignored) with the debug handle instead.
- Tests: `npm test` (builds the test build, runs every `tests/*.js`, restores the shipped build). Suites
  write only to a temp dir. Fixtures are synthetic or scrubbed; never commit unscrubbed exports.
  `tests/lib.js` has `unskip(p)` (every unit counts + Details view) and `dense(p)` (Details view) for suites written before calm mode.
- Fixtures worth knowing: `ixl_7T1A_scrubbed_*.csv` + `focus_gradebook_scrubbed.csv` +
  `focus_roster_scrubbed.txt` are one real class; `course_acc_*` / `course_on_*` are the real course-wide
  exports; `focus_gradebook_pool_p1/p2.csv` are synthetic gradebooks of pool names (7 names in the real
  class and one in the pool are scrubber artifacts that legitimately don't match).
- Commit as `Croix Shaffer <268190892+croix18@users.noreply.github.com>` (the gmail address is rejected by
  email privacy). Trailers: `Co-Authored-By` and `Claude-Session` lines.

## Pushing from a Claude session

The sandbox proxy answers git's first unauthenticated request with 403, so git never offers credentials.
Send Basic auth up front, per command; never put the token in the remote URL or commit it:

```sh
T=$(tr -d '[:space:]' < .github-token)          # fine-grained PAT, this repo only, Contents: read/write; git-ignored, chmod 600
B=$(printf 'x-access-token:%s' "$T" | base64 -w0)
git -c "http.https://github.com/.extraheader=Authorization: Basic $B" push origin main
git -c "http.https://github.com/.extraheader=Authorization: Basic $B" ls-remote origin main | cut -f1   # trust this, not the push output
```

If a push fails: `curl -s -o /dev/null -w "%{http_code}\n" -u "x-access-token:$T" https://github.com/croix18/Tally.git/info/refs?service=git-receive-pack` — 200 means the token can push, 401 means ask for a new one.
GitHub Releases and other API writes are refused from a session; Croix does those in the browser.

## Windmill and the room (3 Oct 2026)

Croix's tools now coordinate through **Windmill** (`croix18/Windmill`): the spine (the year's plan as one
JSON — every school day, both courses, lesson, benchmarks, IXL due dates, the bell and week colour from
Deckhand's own schedule), the **room** (one small object the tools exchange: `plan` · `tally` · `panel` ·
`roster` · `log`, one owner per part, newest copy per part, data tiers so counts ride every road, first
names ride Drive or encrypted, and grades never leave Tally), the reader every tool embeds, two room-code
forms, and a conformance test each repo runs. The design — alternatives, the contract, three transports
(room code · Drive file · Apps Script), per-tool changes, the spiral rule, the build order — is the
*Room Coordination Plan*, a Claude doc of Croix's: https://claude.ai/code/artifact/9db84d04-9444-48c4-adad-9c68905eefd8 (open it with the docs tool). Croix's standing
instruction: "Keep it over engineered. I want everything." Read Windmill's `README.md` and `HANDOFF.md`
before building this tool's part.

**Tally's part (plan phase 2; next to build).** Tally is the source of "where are we": `settings.currentUnit[prep]`
(the "Working in" selector) is the unit per course, and IXL skills at goal, mapped to benchmarks through
Windmill's `spine.skills`, are the benchmark heat (share of the course's students at goal per benchmark,
with the count). Tally gets a **Publish** button: it writes `room.js` (`window.ROOM = {…}`, the `tally`
part, open tier only) into the Drive folder the panel's tools open from, through a File System Access
handle picked once (test 4 in `Windmill/tests/room-test/`), posts the same to the Apps Script if a link
is set, and shows both room codes (the readable line and the compact one) for typing on the panel. The
roster part (first names per period, seating) can ride the Drive file; nothing from Grades, Students or
Quarters ever goes in the room — the reader and the schema refuse it. Later: exit-ticket results from
Cadence into the heat map, a heat map over time on the Overview, the nightly digest. Storage keys stay
as they are; the room is written beside Tally's own store, never read from `tally.v1` by any other tool.

**The plan moves now (4 Oct 2026) — what that changes in this tool's part.** Croix: *"I need the plan
to be fluid and adjust on the fly."* The year's plan is no longer a table of dates: it is a sequence
of lessons laid onto the school days that are left, by one engine (Windmill `kit/lib/flow.py` for the
calendar tools, `kit/lib/flow.js` for a browser; the spine carries each course's sequence as `flow`).
A lost day is one line in a course's as-run log and everything after it moves; his rule is push
everything back, flex and spiral days absorbing first, then tests to the next allowed day. On the
panel the unit console records what each period actually did (`panel.asRun` in the room) and offers
the period's next lesson; on his phone a plan page (a claude.ai artifact, link in Windmill's
`HANDOFF.md`) shows the laid year and takes a logged day. Windmill's `HANDOFF.md`, "The plan follows
the class", is the whole of it; the *Room Coordination Plan* doc has a dated amendment.

This tool does not read the plan yet, so nothing here changed. When its part is built:
- Publish is unchanged: the unit per course (`settings.currentUnit[prep]`) and the heat;
- anything that places a lesson on a date — the heat map over time, the digest, "taught so far" —
  takes it from `room.asRun(course, period)` where the panel part is present and from the spine's
  `days` otherwise, never from a date table of Tally's own;
- a day's plan entry may be of kind `extra` (a review or catch-up day) or `off` (no class): both
  mean "no lesson that day";
- **a unit's test can now cross a quarter's end** (A7's Unit 3 test moved from Q1 to Q2 on 4 Oct):
  nothing in Tally may assume a unit's test falls in the quarter the plan first gave it. The
  quarter ends themselves are unchanged.

## Test dates moved for January and February (15 Dec 2026, evening)

A7's and M7's ruling 63 (their NOTES and Windmill's HANDOFF have the plan). `quarters.js` TEST_DATES: A7 Unit 11 **Mon 11 Jan**,
Unit 7 Tue 19 Jan, Unit 10 Mon 1 Feb, Unit 12 Thu 11 Feb, Units 8–9 Fri 19 Feb; M7 Unit 5 **Mon–Tue 25–26 Jan**, Unit 7
Thu–Fri 11–12 Feb. Every other date is the same. It is only the starting list of a Tally with none saved: Croix's own Tally
keeps the list he edits in Settings → Course → Test dates, and he was given the rows to change.

## A7's Units 8–9 are cut: their test is off the list (15 Dec 2026, night)

A7's ruling 64. `quarters.js` TEST_DATES: the Units 8–9 row is gone (12 accelerated tests), and Unit 10 is **Thu 4 Feb**, Unit 12
Tue 16 Feb, Unit 13 Thu 25 Feb, Unit 14 Tue 9 Mar. Still only the starting list of a Tally with none saved.
