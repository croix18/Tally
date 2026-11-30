# Outside audit of 29 Nov 2026 — what was checked, fixed and refused

Croix, 29 Nov, 9:38 pm: *"Here's some more. Remember don't be afraid to push back if you need to"*, with an audit of Tally
written by someone who had not run the code. Every item was checked against the code. A bug was fixed only after a test
failed on main's code; the tests are `tests/audit-nov29-zip.js`, `tests/audit-nov29-data.js` and `tests/audit-nov29-ui.js`.
Branch `claude/audit-nov29`. **Not on main: the download still serves main until Croix says.**

| # | The audit said | Verdict | What is true |
|---|---|---|---|
| 1 | The .xlsx reader can hang on a corrupt file | **Fixed** (`52d8993`) | It never hung. The real fault was worse and silent: 948 of 1,200 damaged copies of the real exports read back as *different data* with no error. Every malformed code, block and distance now throws; the zip reader checks its bounds, each entry's size and CRC-32, and stops at the stated size. One message: "This file is damaged or incomplete…". 375 good streams still read exactly. |
| 2a | `seatConfirm` shows unescaped text | **Not a bug** | Both callers already escape. The audit's patch would have shown "Tom &amp;amp; Jerry". A guard test now holds it. |
| 2b | Colors are interpolated unsanitized | **Not a bug** | Every color is one of Tally's own constants. None comes from a file. |
| 2c | `teacherLink` should validate the address | **Not a bug** | The site address is validated when it is loaded and when it is typed. A throw there would break the Tests card. |
| 2+ | (found while checking 2) | **Fixed** (`ae2cc8a`) | In Scrub, a file *name* holding markup ran as a script in the log. |
| 3 | Names like "constructor" collide with built-ins | **Fixed** (`49c49fe`) | Worse than the audit said: an *assignment* named `constructor` or `__proto__` made 20 of 23 grades in a real class wrong. Assignment-keyed maps are now plain dictionaries with no built-ins. The same in the test decoder, the IXL Quickview reader and the IXL list. The counter-review found the first pass incomplete, and the rest is now done (`1579b5f`). The quickest path, every what-if (the student page, Show student, the weekly report, the conference form), the Focus-code what-ifs and See why still used plain maps. On main a column named `constructor` was never offered as a retake, and a what-if on `__proto__` was lost. Now 93 plans, what-ifs and reports read exactly as they do with ordinary names. Hand-set categories on these names now also survive an old settings backup (which used to drop `constructor` and `__proto__`), a Full save, and a kept quarter after a reload. |
| 4 | A quote in the middle of a CSV field corrupts the rest | **Fixed** (`7aab2c6`) | `Robert "Bob" Smith` no longer swallows the rest of the file. The comma-or-tab guess is fixed too. A quote that never closes is now an error that names its line. Every fixture reads byte-identically. |
| 5 | `svgPt` can crash on a hidden room | **Not reproduced** | Tried a re-render, a settings change and hiding the stage mid-drag. None threw. Nothing changed. |
| 6 | Saving all-zero weights wipes every grade | **Fixed, our own fix** (`ae2cc8a`) | Save is blocked and says why. The audit's silent 0–100 clamp was refused. The counter-review found a second way to the same blank grades: weight only on categories with no graded work (for example Participation 10 and the rest 0, with no participation work). In that case the dialog now names those categories and says every grade would be blank until they have work (`1579b5f`). Save stays on, because Focus shows no grade then either, so it can be right in a term's first days. No valid grade changes. |
| 7 | Cancel in the custom-data editor keeps the edits | **Fixed** (`ae2cc8a`) | The editor works on a copy until Save. |
| 8.1 | Overview cards hide their numbers from a screen reader | **Fixed** | The card now points a reader at its four numbers. Pixel compare before and after: 0 px changed. |
| 8.2 | Category menus have no label | **Fixed** | |
| 8.3 | PIN boxes should be `type="password"` | **Refused** | Chrome would offer "Save password?" and autofill on a projected classroom panel. |
| 8.4 | No main landmark | **Fixed** | Added without moving anything. |
| 8.5–8.6 | Dialogs lose focus and their name on redraw | **Fixed** | Focus and the title come back after a redraw. |
| 9 | `--ink-soft` fails contrast | **Croix's call** | 48 small labels are at 4.18 : 1 on sand (Seating's L / M / H buttons, a grid "0") and one is at 3.88 : 1 on the gray chip; 4.5 : 1 is the standard. Text on white and cream passes. The smallest change that passes everywhere is `#5C657D` (the audit's `#525C75` is darker than needed). Not shipped. |
| 10 | Photo imports allow SVG | **Not a bug** | Photos are redrawn as JPEG on import, and an SVG in an image tag runs nothing. A guard test holds it. |
| 11 | The grade-fit cache and the print pager are slow | **Measured, refused** | A cached fit takes 0.065 ms (0.62 ms at 65 columns). The pager lays out 47 pages in 0.3–0.5 s, once per print. The audit's replacement, a hand-kept revision counter, could show a stale grade; the current cache cannot. |
| 12 | The chart popover runs off the right edge | **Fixed, our own fix** | It ran off the *left* edge at 320–360 px, because it was measured while squeezed. |
| 13 | Centralize z-index; move hex colors into tokens | **Refused** | Refactors nobody would see, with a real chance of a layering or color regression. |
| Minor | Leaked `.letters` selectors, duplicate selectors, file-input reset | **Fixed** | Two places relied on the leak; each now has its own rules. |
| Minor | `setPointerCapture` unguarded | **Not reproduced** | |
| Minor | `LETTERS` shadowed; `line()`'s argument | **Not bugs** | |

## Decisions waiting for Croix
1. **Contrast (item 9):** keep `#66708A`; change the token to `#5C657D`; or darken only the two places that fail.
2. **Merging this branch to main**, which is what puts it on the download.

## Tests
- **The whole suite on the final commit** (`1fb9996`, 30 Nov): 81 suites, 2,628 checks passed, 0 failed. One long suite
  (`exam-invariant`, 2,000 random sequences) ran out of its 20 minutes on a machine busy with other builds; run alone it
  finished: ALL PASS, 10 of 10.
- **A second reviewer tried to break the branch** before anything was merged, and said merge: every grade, category fit,
  what-if and "quickest path" on the 9 gradebook fixtures (197 students) is identical to main; 53 good zip files (Excel-,
  LibreOffice- and Python-written, with every zip feature it could think of) read byte-identically; 3,000 generated CSVs
  read the same or better; a save from main loads on the branch and the reverse; each fix fails its own test when it is
  reverted. It found three gaps, all closed since (`1579b5f`): item 3 now covers the quickest path and every what-if; item 6
  now warns when the only weighted categories have no graded work; old settings backups keep every assignment name.
