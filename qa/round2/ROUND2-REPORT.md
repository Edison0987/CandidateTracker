# Stuck Candidates: Round 2 Independent QA Report

**For:** the product owner · **Date:** 12 Dec 2026 · **Reviewer:** independent QA
**Build tested:** `src/core.js` 0acc5b843d2e, `src/app.js` 6bfc438ba11b, `index.html` 30ffcb15c27d (sha256, first 12 characters; last changed 17:30–17:35, unchanged throughout testing). I modified nothing outside `qa/`.

## The short version

The developer's fixes are real. I reproduced every claim myself:
- 48/48 developer tests pass.
- My original 82 probes now pass 82/82, after updating the two you ruled out of date.
- 1,000 randomly generated messy files never broke the counting rules.
- In a real browser, the fix window, Settings, Windows-1252 decoding, saved-pick pruning and the email ordering all work.

**But the fixes introduced two regressions, and two of the original findings are only partly fixed.**

| Should fix before submission | Why |
|---|---|
| **N1** A normal, correctly quoted line break (e.g. a Notes cell typed with Alt+Enter in Excel) is now treated as a "stray quote" | That candidate disappears from their manager's email, and the page warns about a problem that isn't there. *Regression.* |
| **N2** A file where every row ends with a trailing comma sends **every** candidate to "Needs a human check" | Zero emails for a valid file. *Regression.* |
| **N3** The upload log still ends with a green "✓ Every row accounted for" when lines were swallowed | Exactly the false reassurance of D1, in the log rather than the page |

Everything else is Medium or Low, or needs a decision from you (§4).

---

## 1. Verdict on each original finding

| ID (probe) | Finding | Verdict | Evidence |
|---|---|---|---|
| D1 (CS-04) | Stray quote silently drops rows | **Fixed and verified**, with one leftover (N3) | Probe CS-04; attacks Q-01…Q-08, L-01/02; browser U-10, U-19. *The fix caused regression N1.* |
| D2 (DU-02/03/04) | Different people on one email merged | **Fixed and verified** | Probes pass; attack Z-01. Side effect: N7 (a decision for you) |
| D3 (HM-06) | Manager pick leaks to next week's row | **Fixed and verified** | Probe; browser U-13 (no-email pick works this session, gone after reload; pick for a candidate with an email kept) |
| D4 (HM-01) | "N/A", "TBD" as managers | **Fixed and verified** | Probe; attack P-01 (real values like `none@x.com` are not wiped) |
| D5 (DT-22) | Day-first dates misread | **Partly fixed** | A clean UK file now works. Still wrong when UK dates carry a **time** (N4) or a UK file has **one** US-style typo (N5) |
| D6 (CS-05) | Shifted columns invent a manager | **Partly fixed** | Unquoted comma fixed. A row **missing** a middle value still creates a manager named "Offer Sent" (N6). *The fix caused regression N2.* |
| D7 (DT-21) | 1/1/1970 → 20,788 days | **Fixed and verified** | Probe; attack D-06 (365 days counts, 366 goes to review). These dates can't be corrected in the fix window (N12) |
| D8 (HM-07) | Unassigned on-track not listed | **Fixed and verified** | Probe; browser U-05 (the managers screen lists all 10 on the sample) |
| D9 (CS-11) | "Hiring Manager Name" not recognised | **Fixed and verified** | Probe; developer tests ("Assigned To", and "Hiring Manager Email" not mistaken for it) |
| D10 (EM-03) | Email said "missing details" for conflicts | **Fixed and verified** | Probe; developer test |
| D11 (EM-04) | Next-step wording overclaimed | **Fixed and verified** | Probe; browser U-08 |
| D12 (HM-03) | Manager punctuation variants split | **Fixed and verified** | Probe; look-alike warning (developer test) |
| D13 (DU-07) | Blank-manager duplicate sent to review | **Fixed and verified** | Probe |
| D14 (EM-05) | "Follow-up needed: 0 candidates" | **Fixed and verified** | Probe |
| D15 (EM-06) | "Hi Torres,," | **Fixed**; new small edge case N10 ("Mike Torres, Jr." → "Hi Jr.,") | Probe; attack E-01 |
| D16 (DT-23) | Year 0026 | **Fixed and verified** | Probe; attack D-08 |
| D17 (acceptance E-19) | Windows-1252 names garbled | **Fixed and verified in the browser** | U-11: "José Peña", "Zoë Müller" |
| D18 (E-34) | Long "Open in email app" link | **Mitigated**: the page now warns "Long email… use Copy email text" | U-16 |
| D19 (E-16) | Excel `sep=,` first line | **Not fixed** (wasn't in the developer's list) | Acceptance runner E-16 |
| CS-09, E-23 | Expected Hired/Withdrawn → review | **Probe outdated** (your decision 1) | Updated CS-09 now checks Hired/Withdrawn finished and On Hold → review: passes |
| E-06 | Expected 05/11/2026 flagged when the file has 1 day-first date | **Probe outdated** (decision 18: 1–2 day-first dates are typos; either-way dates get a warning). The warning is there. See N11 | Acceptance runner |
| E-29 | Score "N/A" → "not a number" | **Probe outdated** (decision 17: "N/A" is now a placeholder, so "no score" is the right warning) | Acceptance runner |
| E-19 (runner method) | Decoded the file as UTF-8 itself | **Probe outdated**: decoding moved into the page; checked in the browser instead (U-11) | — |
| HM-04 | Manual pick never overrides the file | Probe **made vacuous** by the key change (it used the old key and passed without testing anything). Updated to use the tool's own key: passes | — |

Decisions 2 and 3 (no cap on the fix window; fix-window choices for this report only) didn't conflict with any probe. I checked them in the browser: U-03 shows find and fill instead of a cap; U-13 shows choices kept for the session only.

---

## 2. New defects (ranked by impact on the customer)

All are **CONFIRMED**: reproduced on the build above, with the input in Appendix A.

| # | Sev | Defect | Customer impact |
|---|---|---|---|
| **N1** | **High** | **Regression.** A correctly quoted value containing a line break is reported as "1 line swallowed by a stray quote mark". The candidate goes to "Needs a human check" and their hiring manager is ignored. | Any export with a multi-line Notes or Comments column pulls those candidates out of the emails and raises a false alarm. It worked in round 1. |
| **N2** | **High** | **Regression.** Header has 7 columns and every row ends with a trailing comma (8 values, the last blank). Every row is "damaged" and goes to review: 0 stuck, 0 emails. | A whole valid week produces nothing. Round 1 tolerated a blank extra value. |
| **N3** | **High** | The upload log's last line is still a green **"✓ Every row accounted for: 4 rows → 4 applications"** on a file where 2 lines were swallowed (the page line is correct and amber). | The log is the first thing the office manager reads; it contradicts the page. |
| **N4** | Medium | Day-first dates with a time (`25/11/2026 14:00`) aren't counted as evidence. The file is treated as US-style, and `05/11/2026 08:15` is read as **11 May → 204 days overdue, with no warning**. | Original D5, unchanged for exports that include times. Only affects day-first exports (the sample is US-style), but those are the ones D5 was about. |
| **N5** | Medium | A UK file with 10 day-first dates and **one** US-style typo is treated as US-style. All 10 genuine dates go to review, and `05/11/2026` is read as 11 May (204 days, with a "check the date" note). | One typo turns a working UK file into mostly manual review. (Decision 18 covers US files with UK typos, not the reverse.) |
| **N6** | Medium | A row missing a middle value (`A B,a@x.com,Plumber,Offer Sent,2026-11-10,70`: manager left out, score present) shifts left. It creates a hiring manager named **"Offer Sent"** with its own email card. | Variant of D6. Less common than an unquoted comma, but the same symptom. |
| N7 | Medium (decision) | A name typo between two rows of the same candidate (Ana Kim New candidate 10 Nov → **Anna** Kim Interview Requested 20 Nov) gives two applications. The superseded row is reported **stuck for 21 days**. Accent variants (José Peña / Jose Pena) are listed twice. Both carry a "check they really are different candidates" note, which also appears in the manager's email. | The intended effect of decision 15, but it creates false "stuck" entries. See §4. |
| N8 | Low | Placeholder job titles (`TBD`) block duplicate detection. Two identical rows are listed twice, with no "possibly the same person" warning. | Duplicate line in an email. |
| N9 | Low | On the 12,000-row file, measured in the page over 3 runs: screens save and open in 0.76–1.11 s (the 1,008-row score screen is over 1 s every time); "Create the lists" 1.42–1.57 s; session 4.5–4.7 s. The claim is "under 1 s each, about 4 s". | Roughly true and usable, but not as stated. Customer PCs may be slower. |
| N10 | Low | "Mike Torres, Jr." is greeted "Hi Jr.,". | Cosmetic. |
| N11 | Low (decision) | A misread either-way date goes into the **hiring manager's** email with its warning (e.g. "204d, 197d overdue · Check the date…"), rather than stopping with the office manager. | See §4. |
| N12 | Low | Dates over a year old or in the future go to "Needs a human check", but the fix window's date screen doesn't offer them, so they can only be fixed in Discovered. | Extra round trip. |
| N13 | Low | Docs out of date (Appendix C): `docs/KNOWN-LIMITATIONS.md` still lists D1–D7 as unfixed and says statuses can't be added in Settings; `docs/NOTE-DRAFT.md` and `docs/SUBMISSION-CHECKLIST.md` likewise. README's alternative test command runs 28 of the 48 tests. | A reviewer reading `docs/` sees a different product. |

Also worth knowing: a design consequence of decision 18, not a defect (attack D-04). A US export covering only the first days of a month has no unambiguous US dates. With 3 day-first typos it flips to day-first, so `12/03/2026` is read as 12 March (271 days, flagged "read day-first"). Rare, and flagged.

## 3. Regressions

- **N1** (quoted line breaks) and **N2** (trailing commas) worked in round 1 and are broken now. Both come from the new "damaged row" rules.
- Nothing else that passed in round 1 fails now, except where your decisions changed the expected result (§1).

## 4. Decisions for you

1. **N7: name typos.** Keep decision 15 strict (safer against silent merging, but risks false "stuck" entries)? Or merge rows whose names are near-identical (accents, one letter) and flag them?
2. **N11: who sees "check the date".** Keep these candidates out of the hiring manager's email until the office manager confirms the date?
3. **N5/N4.** Decide the day-first rule by majority of the unambiguous dates, and count dates with times? That's my suggestion, but it changes decision 18.

## 5. What I could not verify

- Pasting into Gmail or Outlook, and whether a real email app opens the mailto link. I only confirmed the warning toast.
- Firefox, Edge and Safari. All browser tests ran in headless Chrome.
- A clean-machine README run (under 10 minutes), keyboard-only and screen-reader use, and two tabs at once.
- Real Discovered exports, which would settle whether N1/N2/N4 occur in practice.
- Timings on the customer's own hardware.

---

# Appendices

## A. Reproductions

All inputs use the header `Candidate Name,Email,Job Title,Hiring Manager,Status,Status Date,Assessment Score` (H) and report date **1 Dec 2026** unless stated. "Core" = `node qa/round2/attack.js <abs>/src/core.js`; "UI" = `node qa/round2/browser/run-ui.js`.

| # | Input | Actual | Expected | Check |
|---|---|---|---|---|
| N1 | `H,Notes` then `A B,a@x.com,Plumber,Mike Torres,Offer Sent,2026-11-10,,"Called twice,⏎left voicemail"` | A B → review, manager ignored; "1 line … swallowed by a stray quote mark" | Stuck under Mike Torres, 21 days, no warning | Q-03, Q-03b, U-15a (`shots/U-15a-notes-linebreak.png`) |
| N2 | H then `A B,a@x.com,Plumber,Mike Torres,Offer Sent,2026-11-10,70,` and `C D,…,Interview Requested,2026-11-20,,` | "Row has 8 values but the file has 7 columns"; 0 stuck, 2 to check | 2 stuck | R-01, U-15b (`shots/U-15b-trailing-commas.png`) |
| N3 | `tests/fixtures/stray-quote.csv` with the upload log on | Log ends "✓ Every row accounted for: 4 rows → 4 applications"; page says "6 lines → 4 candidate rows … 2 lines swallowed" | Log's final line reflects the swallowed lines | U-19 (`shots/U19-log-stray-quote.png`) |
| N4 | H then four rows dated `13/11/2026 09:00`, `20/11/2026 10:30`, `25/11/2026 14:00`, `05/11/2026 08:15` | convention `mdy`; 05/11 → 11 May, stuck 204 days, no warning | Same as without times: day-first, 5 Nov | D-02 |
| N5 | Dates `13/11`…`22/11/2026` (10 rows) + `05/11/2026` + `11/23/2026` | convention `mdy-suspect`; 10/10 UK dates → review; 05/11 → 11 May, 204 days | Day-first; only 11/23 flagged | D-01 |
| N6 | H then `A B,a@x.com,Plumber,Offer Sent,2026-11-10,70` | Manager "Offer Sent"; review for unknown status "2026-11-10" | Row flagged as shifted; no manager | R-04 |
| N7 | `Ana Kim,ana@x.com,Plumber,Mike Torres,New candidate,2026-11-10,` + `Anna Kim,ana@x.com,…,Interview Requested,2026-11-20,` | Two applications; Ana Kim stuck 21 days (with note) | Superseded row not reported stuck | I-01, I-03 |
| N8 | Two identical rows with Job `TBD` | Listed twice; no warning | One listing or "possibly the same person" | P-02 |
| N9 | `data/large-12000.csv` | Final run: 0.76 / 1.07 / 0.84 s per screen; Create 1.42 s; session 4.5 s (range over 3 runs: 0.76–1.11 s, 1.42–1.57 s, 4.5–4.7 s) | < 1 s each; ~4 s | U-17 |
| N10 | Manager `"Mike Torres, Jr."` | "Hi Jr.," | "Hi Mike," | E-01 |
| N11 | `qa/acceptance/fixtures/E06-day-first-file.csv` | Mike Torres email: "B Two … 204d, 197d overdue · Note: Check the date…" | (decision) | Acceptance runner E-06 |
| N12 | `qa/round2/browser/tmp/old-future-dates.csv` | Date screen lists only "No Date"; Old Date and Future Date only in "Needs a human check" | Offered in the date screen | `browser/n14-output.txt`, `shots/N14-old-future-dates.png` |

## B. Do the developer's regression tests prove the fixes?

`npm test`: 48/48 pass (`qa/round2/npm-test-output.txt`). Judged one by one:

| Test | Proves the fix? | Could pass while a bug remains? |
|---|---|---|
| CS-04, CS-04b | Yes, for a mid-value quote and an unclosed quote | **Yes:** no test of a *legitimate* quoted line break, so regression N1 passed unnoticed |
| DU-02/03/04, DU-07 | Yes | Doesn't cover name variants (N7) |
| HM-06 | Partly: proves the key includes the name | The real protection (not saving `line:` keys) is in app.js and has no automated test. Browser U-13 confirms it works |
| HM-01, HM-03, CS-11, D9, Hired/Withdrawn, HM-07, EM-03…06, DT-21, DT-23 | Yes | Minor: no boundary test at 365/366 days (I added D-06; passes) |
| DT-22 | Only on clean, time-free files | **Yes:** N4 (times) and N5 (one typo) pass the test while D5 remains |
| CS-05 | Yes, for the exact input | **Yes:** doesn't test a missing middle value (N6) or a harmless trailing comma (N2) |
| D11, EM-04 | Check the wording constants | Fine for wording |
| *(none)* | Windows-1252 decoding, fix-window find/fill, 30-day pruning, line accounting on random files | No automated tests; I verified them in the browser (U-11, U-03, U-14) and by fuzzing (Z-01) |

## C. Docs versus behaviour

| Where | Claim | Reality |
|---|---|---|
| CHANGELOG §9 | "A real UK export is read day-first" | Not if the dates have times (N4) or there is one US-style date (N5) |
| CHANGELOG §9 | "each fix-window screen opens and saves in under 1 s, a full session about 4 s" | 0.76–1.11 s per screen, 1.4–1.6 s create, 4.5–4.7 s here (N9) |
| README "Quote marks" | A quote that never closes runs lines together and is flagged | True, but a *valid* multi-line quoted value is flagged the same way (N1); not documented |
| README "Damaged rows" | Rows with too many values go to review | True, including harmless trailing commas, which send the whole file to review (N2); not documented |
| README footer line | "checked against the actual lines in the file" | True on the page; the upload log still uses the old row-based "✓ Every row accounted for" (N3) |
| README reviewers section | "48 tests … (or: node --test tests/core.test.js)" | The alternative runs only 28 tests |
| docs/KNOWN-LIMITATIONS.md | D1–D7 "not fixed"; "New statuses cannot be added in Settings" | Out of date: most are fixed and finished statuses can be added |
| docs/NOTE-DRAFT.md, docs/SUBMISSION-CHECKLIST.md | Integrity issues still open; D1 contradicts "no row silently dropped" | Out of date |
| *(not documented)* | — | Old saved one-off picks (old key format) stop applying after this update and are pruned after 30 days (verified, U-14); affected candidates reappear once as "No hiring manager" |
| decisions 15, 17, 19, 20, 21 | — | Match the behaviour I observed |

## D. Probe and runner updates

- `qa/round2/qa-probes-r2.js` (copy of `qa/qa-probes.js`), with two changes:
  - **CS-09** now expects Hired/Withdrawn → finished and On Hold → review (decision 1).
  - **HM-04** now uses the tool's own application key.

  Result: **82/82** (`qa-probes-r2-output.txt`).
- The round-1 acceptance runner (`qa/acceptance/run-acceptance.js`, unchanged) gives 39/45. The 6 failures are:
  - out of date: E-06, E-23, E-29, E-19 (method);
  - still open: E-16 (D19);
  - mitigated in the UI: E-34 (D18).

  Output: `acceptance-runner-r2-output.txt`.
- New: `attack.js`, 42 adversarial checks, 30 pass / 12 fail (`attack-output.txt`). The 12 failures are:
  - defects: N1 (×2), N2, N4, N5, N6, N8, N10;
  - decision consequences: N7 (×2), D-04;
  - mitigated: E-03 (D18).

## E. Browser tests and rerunning

- `node qa/round2/browser/run-ui.js` drives `index.html` from disk in headless Chrome over the DevTools protocol (`browser/cdp.js`, no dependencies, throwaway profile). **20 checks: 16 pass, 4 fail** (N1, N2, N3, N9), with no JavaScript errors. Output: `browser/ui-output.txt`, `browser/ui-results.json`; screenshots in `browser/shots/`.
- Covered: the sample flow (log → fix window → lists), with page numbers and the Dana Wu email order matching my independent calculation. Also:
  - the find box, "fill blank rows" (visible rows only), Back keeping entries, and a red row blocking save;
  - all 10 files in `tests/fixtures/`;
  - Settings: add, normalise, refuse and remove finished statuses, and Reset;
  - no-email picks not surviving a reload;
  - 30-day pruning (including old-format keys);
  - Windows-1252;
  - the long-mailto warning;
  - 12,000-row timings.
- **My own mistakes, corrected before these results:**
  - Three browser checks first failed because of my script, not the app: the wrong table column (U-06/07), and reading a hidden section's leftover drop-down (U-13).
  - One check first passed wrongly: U-19 missed the "✓" symbol.
  - One expected order (U-06) broke a tie by name where the tool correctly uses days waiting.
