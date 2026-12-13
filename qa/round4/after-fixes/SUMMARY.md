# Round 4 fixes (CHANGELOG §35): verification

The build checked here is commit 27bf14c. The round 4 outputs in `qa/round4/out/` were not changed. Nothing outside `qa/round4/` was written.

## Fingerprints (sha256, first 12)

| File | Now | Round 4 build |
|---|---|---|
| src/core.js | 7aa32de945bd | c48bf2dadc91 |
| src/app.js | ac881a8b5389 | e79447996b32 |
| index.html | 9b9788217383 | 6c329d2e2946 |
| tests/attention.test.js | 1ace252f9e5f | 1ca2ab4295a2 |

These files are unchanged:

| File | Fingerprint |
|---|---|
| src/export.js | 3b7f171f46ab |
| package.json | e87b790bf81e |
| tests/core.test.js | b13517cd474e |
| tests/qa-regressions.test.js | 546a3d33ed88 |
| tests/qa-round3-fixes.test.js | 0b95bb640f8c |
| tests/export.test.js | ce0b1a317023 |

`CandidateTracker-submission.zip` (23:17) contains these same fingerprints.

## Verdict on each claim

| Claim | Verdict | Evidence |
|---|---|---|
| 1. Typed email/name keeps earlier answers | **True for one row; not when the typed email merges two rows.** Two merge cases are **new regressions** (see below). | merge-keys MK-01–08, MK-06b; r4-core AT-01–05 now pass; Chrome F-01, W-02 pass; F-05 and G-01 fail |
| 2a. Bea Lake ×2: one row on Back; clearing it clears both | True | Chrome F-02, F-03, Q-06 |
| 2b. Removed nameless row stays listed; unticking restores it | True | Chrome F-02, F-03, Q-05 |
| 3. Two "Fill all blank dates" buttons | True. On my file they fill 5 Nov / 3 Nov (day-first) and 11 May / 11 Mar (month-first). The "5 Nov / 6 Nov, 11 May / 11 Jun" in the message is from another file. | Chrome F-04 |
| 82 tests pass | True | out/npm-test-output.txt |
| QA scripts give the same results | True. Every earlier script has identical statuses check by check. My round 4 checks changed only where the fixes apply. | out/*.txt compared with ../out/*.txt |
| Chrome checks with no errors | True: no JS errors in any suite | Z-01 in each output |

## Still wrong after the fix (CONFIRMED)

**V-1. Two rows that a typed email merges into one candidate.** The candidate is now keyed by its *first* line, but it uses its *latest* row's details.

**Answers given for the other row are lost.** In MK-03, MK-04 and MK-07 these were already lost before the fix:
- **Repro (Chrome F-05):** rows `Bea Lake,,Plumber,Dana Wu,New candidate,2026-11-10,` and `Bea Lake,,Plumber,Dana Wu,Assessment Completed,2026-11-28,`.
  1. Step 5: "Retake needed".
  2. Step 8: type bea@x.com on both rows.
  3. **Actual:** chip "5. Missing scores (1 missing)", and the retake is gone.
  4. **Expected:** the retake kept.

**New regression: an answer for one row is applied to the other row's data (MK-06, MK-06b).**
- **Repro (Chrome G-01):** rows `Bea Lake,,Plumber,Dana Wu,Interview Requested,,` and `Bea Lake,,Plumber,Dana Wu,Offer Sent,2026-11-26,`.
  1. Step 4: 15 Nov for the undated row.
  2. Step 8: the same email on both rows.
  3. "Choose the right row" → pick "Offer Sent · 26 Nov 2026 line 3".
  4. **Actual:** the email says Offer Sent for 16 days, 9 days overdue (from 15 Nov). Nothing warns about it.
  5. **Expected:** 26 Nov, 5 days, on track.
- On the previous core.js the date was dropped, so the email was right.

**New regression: a row that already has the email loses its own answer when a typed row joins it (MK-08).**
- **Repro:** rows `Bea Lake,bea@x.com,Electrician,,Interview Requested,2026-11-10,` and `Bea Lake,,Electrician,,Interview Requested,2026-11-28,`.
  1. One-off manager Mike Torres for line 2.
  2. Type bea@x.com on line 3.
  3. **Actual:** no manager.
  4. Before the fix: Mike Torres kept.

**Suggested fix:** when rows merge, use every member row's original key: their overrides, assignments and handled marks. Apply a row's answer only to that row's values (e.g. a typed date belongs to the row it was typed for). If two rows' answers conflict, show the clash instead of choosing silently.

## Results

| Run | Before §35 | After §35 |
|---|---|---|
| npm test | 81/81 | 82/82 |
| probes / round 2 probes / attack / acceptance | 81/82, 82/82, 34/42, 38/45 | identical, check by check |
| export / counts / downloads | 23-2-3, 9-3 (0 violations), 4/4 | identical |
| round 3 browser / dashboard / round 2 browser | 27-8-1, 5-2, 18-2 | identical, check by check |
| r4-core | 32 pass / 11 fail / 9 info | 37 / 6 / 9 (AT-01–05 now pass) |
| r4-ui | 19 / 6 / 5 | 26 / 5 / 5 incl. new F and G checks (Q-05, Q-06, W-02 now pass; F-05, G-01 fail) |
| merge-keys (new) | 3 pass / 5 fail + MK-06b pass (previous core) | 3 / 5 + MK-06b fail |

Notes on my own checks:
- **Q-04** expected two Bea rows on Back. The developer chose one row that covers both lines, and F-02/F-03 show that it undoes correctly, so Q-04 is out of date.
- **R-01**'s "manager lost" test is weak. It looks for the name in the "No managers assigned" section, which also lists candidates whose manager came from a job rule. W-02 is the strict version, and it passes.
- **P-04** is R4-13 (step 7 saves blank managers), unchanged.
- **S** used the removed button; it is replaced by F-04.

## Files

- `merge-keys.js` and `merge-keys-output.txt`: core checks on the merge cases.
- `r4-core.js` and `browser/r4-ui.js`: copies of my round 4 scripts with adjusted paths. The browser copy adds scenarios F and G.
- `out/`: every output.
- `browser/shots/`: screenshots F-* and G-*.
