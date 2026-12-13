# Re-check after CHANGELOG §24 (results dashboard on the summary), 13 Dec 2026, 01:55–01:57

## Build (sha256, first 12 characters)
Full list, with timestamps, in `hashes.txt`.

| File | Hash | Compared with after-fixes |
|---|---|---|
| src/core.js | 22ff63473eb7 | same |
| src/app.js | d98ddacc617c | **changed** (was c9afb8715ea3) |
| src/export.js | 3b7f171f46ab | same |
| index.html | 2e4abce6e158 | **changed** (was 32d4adfc008c) |
| package.json | e097cfc33919 | same |
| tests/core.test.js | aff0b0908cbb | same |
| tests/export.test.js | ce0b1a317023 | same |
| tests/qa-regressions.test.js | f275f5f2bfca | same |
| tests/qa-round3-fixes.test.js | 8eabb89ba783 | same |
| tests/make-large-file.js | 1edbfbc32f6e | same |
| tests/fixtures/* | hashes in `hashes.txt` | — |

My `app.js` changes for N1, N3 and R3-2 are still in the new `app.js`. The dashboard reuses the page's own boxes and line-check text, so it gets the N1 count of wrapped lines for free.

## Results

| Run | Result | Compared with after-fixes |
|---|---|---|
| `npm test` | 64/64 | same |
| `run-ui-r3.js` | 31 pass, 4 fail, 1 info, no JS errors | **No status changed.** Only the summary text changed: it now starts with the boxes (H-b, H-c, H-d). |
| `dashboard-check.js` (new) | 7/7 | new: the summary boxes and line check equal the page's on sample (owner sequence), sample after "Skip everything left", N1, N2, N3 and messy |
| `check-downloads.js` | 4/4 | same |
| `run-ui-r2-suite-adapted.js` | 18 pass, 2 fail | Not run after the fixes, so compared with the original round 3 run: U-15a and U-15b (N1, N2) now **pass**. U-16 is out of date; U-17 is N9. |
| `export-checks.js` (doesn't load app.js) | 23 pass, 2 fail, 3 info | same |
| `counts-r3.js` (doesn't load app.js) | 9 pass, 3 info, 0 violations | same |

The four `run-ui-r3` failures are the open Low items: R3-8 (slow-CPU log), R3-5 (G-01), R3-4 (K-01) and N9 (N-01). The two `export-checks` failures are R3-3 (X-24, X-25).

## Fixes still working
- **N1:** M-N1, U-15a, DB-N1.
- **N2:** M-N2, U-15b, DB-N2.
- **N3:** A-N3, U-19, DB-N3.
- **R3-1:** F-01.
- **R3-2:** X-06, unit tests.

## Notes
- **dashboard-check.js:** three first-run failures were mistakes in my script, fixed before the final run:
  - N1 and N2 have nothing missing after the fixes, so the fix window correctly doesn't open by itself; the script now opens it from the menu.
  - My "skip-all" case first saved blank screens instead of clicking "Skip everything left".
  - The N2 box pattern expected a space ("2 stuck") that the page doesn't have.
- **Screenshots in `browser/shots/`:** overwritten by each run, including the after-fixes run. They show the latest build, not the original round 3 build.
- **Round 2 suite:** its original round 3 screenshots and results were copied to `out/shots-r2-suite-original/` and `out/ui-r2-suite-results-original.json` before this run.
- **after-fixes downloads:** the files the browser downloaded in the after-fixes run were copied to `after-fixes/downloads/` before this run.
