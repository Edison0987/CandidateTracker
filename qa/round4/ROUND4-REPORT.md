# QA round 4: "Needs your attention", the date rule, per-manager counts

Independent QA review of CHANGELOG §26–34 (decisions 36–49), on the build below. Review only; nothing in `src/`, `tests/`, `index.html`, `package.json` or the docs was changed. Everything I wrote is in `qa/round4/`.

## Summary

**Overall:** the new work mostly does what the CHANGELOG says, and the counts are solid. But going back and changing answers is not reliable for rows with a missing email or name. I recommend fixing three things before submission.

**What works:**
- **Per-manager counts.** "Each hiring manager: from the file to the email" and "From the file to this email" add up for every manager. I checked:
  - every test file and every QA file (50 files);
  - the 12,000-row file;
  - 1,500 random messy files with random answers in every step;
  - 7 runs in Chrome.

  The stuck count always equals the email's list.
- **Row numbers** match an independent CSV reader on every file (Excel itself wasn't available; see section 6).
- **Step 8 answers.** Picking dates, "Date is correct", "Did you mean…?", keeping a new status, "Edit this row", Keep as is, a typed score or name, and refusing a score of 150 all work. Going back on the attention test file and clearing every answer puts the page and Settings back exactly as the file left them.
- **The date rule (decision 47)** follows your decision in every case I tried: majority, tie, all days 1–12, two vs one, dates with times.
- **No regressions** in anything that passed before. Every check that changed result is explained in section 5.

**What's wrong:**
1. **(High)** Typing an email or name in step 8 silently throws away answers the office gave earlier for that candidate: a date typed in step 4, a score or "Retake needed" in step 5, a one-off manager in step 6.
2. **(Medium)** "Undo" in step 8 doesn't fully undo two things: two rows merged by a typed email (only one row can be cleared), and "Remove this row" (the row disappears from step 8).
3. **(Medium)** "Use the file's usual reading for all" reads every held date month-first, even in a file that leans day-first. Those files have no usual reading; that's why the dates were held.
4. **(Medium, from round 2)** N6, a row missing a value in the middle, is still not detected. It now also creates a manager called "Offer Sent" with a drafted email, and step 8 offers to save a date as a new status.

**Your questions:**
- The two changed QA tests are **fair** (section 4).
- Decision 47 is **defensible, but I'd adjust it**. Ask once per file (or remember the answer) instead of holding every date. Never offer a reading that is after the report date (section 7).

## Fingerprints tested

All eight you gave matched before I started, and were the same when I finished.

| File | sha256 (first 12) |
|---|---|
| src/core.js | c48bf2dadc91 |
| src/app.js | e79447996b32 |
| src/export.js | 3b7f171f46ab |
| index.html | 6c329d2e2946 |
| tests/core.test.js | b13517cd474e |
| tests/qa-regressions.test.js | 546a3d33ed88 |
| tests/qa-round3-fixes.test.js | 0b95bb640f8c |
| tests/attention.test.js | 1ca2ab4295a2 |
| package.json (not in your list) | e87b790bf81e |

Every test file, fixture and data file is listed in `qa/round4/hashes.txt`. Browser: headless Chrome 158, with all outside network blocked.

---

## 1. Findings by severity

Each finding is marked CONFIRMED (I reproduced it) or SUSPECTED. The IDs in brackets point to the raw output in `qa/round4/out/`. Unless a finding says otherwise, the report date is 1 Dec 2026 and the heading row is `Candidate Name,Email,Job Title,Hiring Manager,Status,Status Date,Assessment Score`.

### Critical

None found.

### High

**R4-1. Typing an email or name in step 8 throws away earlier answers for that candidate.** CONFIRMED in the core (AT-01 to AT-05) and in Chrome (R-01, W-02).

- **Why:** the page stores answers from earlier steps under a key made from the email, job and name. A row with no email gets a stand-in key based on its line. When step 8 types the email or name, the key changes and the earlier answer no longer matches anything.

  Affected answers:
  - status and date typed in steps 3–4;
  - score, "Score not found" and "Retake needed" in step 5;
  - a one-off manager pick in step 6;
  - a date picked earlier in step 8 itself.

  A manager set with "remember for future [job] candidates" (ticked by default) survives, because job rules don't use the key.
- **Steps:**
  1. Upload `qa/round4/files/chain-no-email.csv`. It contains:
     - `Bea Lake,,Electrician,,Interview Scheduled,,`
     - one normal row.
  2. Step 4: type 20 Nov 2026.
  3. Step 6: untick "remember", pick Dana Wu.
  4. Step 8: type `bea@x.com`. Save.
- **What happened:** the summary chips say "4. Missing status dates (1 missing)" and "6. No managers assigned (1 missing)". Bea is back without a date or manager, and the summary no longer lists either answer as yours.
- **What should happen:** Bea is dated 20 Nov, under Dana Wu, and judged.
- **Worse case (silent):** a candidate with no email in "Assessment Completed" with no score, marked "Retake needed" in step 5. After the email is typed, the retake is gone. The manager's email shows the normal "Review results and call" next step instead of "Arrange a retake", and nothing on screen says so (AT-03). A typed score is lost the same way after a typed name (AT-04).
- **Who it hits:** only candidates with a missing email or name that also had an earlier fix. Your own messy file had such rows (Bea Lake ×2, the nameless row), and decision 48 exists for exactly these.

### Medium

**R4-2. Undo in step 8 doesn't undo everything.** CONFIRMED in Chrome (Q-04, Q-05, Q-06).

- **Steps:**
  1. Upload `qa/round4/files/owner-like-messy.csv`.
  2. In step 8, type `bea@x.com` on both Bea Lake rows (lines 2 and 3) and tick "Remove this row" on the nameless row. Save.
  3. Back.
- **What happened:**
  - Only **one** Bea Lake row is shown ("line 2, 3"). Clearing its email and saving clears only line 3's email. Line 2 keeps `bea@x.com`, and the summary still says "Email → bea@x.com (line 2)".
  - The removed nameless row is **not shown** in step 8 at all, so "Remove this row" can't be unticked there.
  - After clearing everything visible, the page still has 40 applications instead of 41 and 10 "need your attention" instead of 12.
- **What should happen:** CHANGELOG §30 says "Clearing one undoes it". Either show each file line separately, or clear every line behind a merged row together. Keep removed rows visible in step 8 with the box ticked.
- **Workaround today:** "Details you filled in" on the page has an undo per line.
- **Works correctly:** a row corrected with "Edit this row" that became a copy of another candidate is still shown when you go back, and "Cancel edit" restores the page exactly (X-02, X-03). On the attention test file, clearing every answer restores the page and Settings exactly (P-04). The only leftover there comes from step 7; see R4-13.

**R4-3. "Use the file's usual reading for all" is month-first, whatever the file shows.** CONFIRMED in Chrome (S-two-dayfirst-one-monthfirst, S-all-days-1-12).

- **Steps:** upload `qa/round4/files/two-dayfirst-one-monthfirst.csv`. Its dates are 25/11, 26/11, 11/27, 05/11 and 03/11. Go to step 8.
- **What happened:**
  - The file note correctly says "1 date only works month-first and 2 only day-first", and the two either-way dates are held.
  - The button reads "Use the file's usual reading for all 2". It fills **11 May** and **11 Mar** (month-first) instead of 5 Nov and 3 Nov.
  - With dates around 25–27 Nov in the same file, that would make these candidates look 6–9 months overdue.
- **What should happen:** under decision 47 these dates are held precisely because the file has **no** usual reading, so the label promises something that doesn't exist. Offer two clear buttons: "Read all as month-first (11/05 = 5 Nov)" and "Read all as day-first (11/05 = 11 May)". Or remember the office's answer (section 7).
- **Related:** a reading that is after the report date is still offered as a one-click pick; picking it is then refused when you save (DR-10).

**N6 (round 2). A row missing a value in the middle is still not detected, and now leads into the wrong fixes.** CONFIRMED (AT-19, attack R-04, core trace).

- **Steps:** a row `Ann Lo,ann@x.com,Plumber,Offer Sent,11/10/2026,70` (no manager value, so every value after it is shifted left).
- **What happened:**
  - The manager is read as **"Offer Sent"**, who gets a drafted email: "Hi Offer, Good news: none of your candidates are stuck… Also checking 1 record: Ann Lo". Step 7 asks for Offer Sent's address.
  - Ann first appears in **step 4, "Missing status dates"**, which asks for a date that is in the file (in the status column).
  - After a date is typed, she appears in step 8 as an unknown status "11/10/2026", with "Keep "11/10/2026" as a new status…", which would be **saved in Settings for future files**.
  - "Edit this row", which already knows how to fill in a missing value, is never offered.
- **What should happen:** treat a row whose status column holds a date (or whose date column holds a number) as damaged, and offer "Edit this row" with the best guess.

### Low

| # | Finding | Evidence | Status |
|---|---|---|---|
| R4-4 | **Wrong reason for held dates.** Every held either-way date says "this file writes dates both ways", including files with no clue at all (all dates on days 1–12). The file note at the top says the opposite ("This file does not show whether…"). | DR-07, DR-08, S-all-days-1-12 | CONFIRMED |
| R4-5 | **Summary undercounts "still missing".** A damaged row left unedited in step 8 isn't counted in the summary's "N still missing", but the step chips and sidebar count it. messy.csv: summary 13, chips 14; qa-mix.csv: 7 against 8. Cause: saving step 8 never marks an unedited damaged row as skipped. | ui-r3 I-messy, I-qa-mix | CONFIRMED |
| R4-6 | **"Skip everything left" summary no longer warns.** On the sample it used to say "You haven't changed anything yet. 19 details are still missing…". Since §31 lists "Rows combined by the tool", that sentence is never shown when the file has combined rows. The summary shows "0 details filled in" and no "still missing" count; only the step chips say "(n missing)". | dashboard DB-sample skip-all | CONFIRMED |
| R4-7 | **Capitals: jobs only within one candidate.** Job "plumber" on one candidate and "Plumber" on others still shows "plumber" for that candidate (decision 49 / your item 6). Related: a manager written only "dana wu"/"DANA WU" is greeted "Hi dana,"; "Ana de la Cruz" ×5 loses to one "Ana De La Cruz". | CAP-02, CAP-03, CAP-04 | CONFIRMED |
| R4-8 | **Score "101%" isn't held** (decision 48 says above 100 is held; "101" and "150" are). "1,000" gets the existing "not a number" note. | AT-11 | CONFIRMED |
| R4-9 | **A date with a comma before the time** ("25/11/2026, 14:00") is read, but isn't counted when the tool works out the file's date style, so a file written that way is "unsure". Other time formats count. | DR-09e | CONFIRMED |
| R4-10 | **Duplicate rows with the date written two ways** (`12 Nov 2026` and `11/12/2026`) in a file with no clue: shown as "Conflicting rows… the dates do not show which is current" in Clashing details, instead of as a duplicate. This is acceptance R-04. | DR-15, acceptance R-04 | CONFIRMED |
| R4-12 | Nit: `mailto:bea@x.com` is accepted as an email address. | AT-12 | CONFIRMED |
| R4-13 | Nit: saving step 7 with blank boxes saves every manager in the file to Settings, with no address (e.g. Lisa Park, who has only finished candidates). They then appear in every manager dropdown. | P-04 | CONFIRMED |

## 2. The open Lows from earlier rounds

| # | Now | Evidence |
|---|---|---|
| N6 Missing middle value | **Still present, and worse** (see Medium above) | R-04, AT-19 |
| N8 Job "TBD" blocks the duplicate check | Still present | attack P-02 |
| N9 12,000-row screens under 1 s | Still not met: 0.70–1.24 s per Save; "Next: send the emails" 1.76 s. Same as the 01:33 build. | ui-r3 N-01, r4-ui V-01 |
| N10 "Mike Torres, Jr." greeted "Hi Jr.," | Still present | attack E-01 |
| D19 `sep=,` first line | Still present: "missing these columns… Columns found: sep=." | acceptance E-16 |
| D-04 US file, early-month dates + 3 day-first typos → whole file read day-first | Still happens, but it **now follows your decision 47** (3 day-first-only dates and no month-first ones is a day-first majority). I list it as a risk in section 7, not a defect. | attack D-04 |
| R3-3 Ready-email attachment header with `"` or accents | Still present | export X-24, X-25 |
| R3-4 Pop-up blocked, still "Sent ✓" | Still present | ui-r3 K-01 |
| R3-5 Deleting every row is a dead end | Still present | ui-r3 G-01 |
| R3-6 Sent marks outlive a changed list | Still present (Mike 9 → 10 stuck, still Sent ✓) | ui-r3 D-01 |
| R3-7 Deleting the row you picked in step 1 | Still present (Rosa silently judged on line 48) | counts-r3 C-13 |
| R3-8 Upload log over 3 s at 4× slower CPU | Still present: 4.7 s | ui-r3 A-large-12000 |
| R3-9 Retake not yet overdue: card "0 days", email "—" | Still present (core value; the card wording is from reading the code) | counts-r3 C-06 |
| R3-10 PDF row taller than a page | Still present, from 36 applications by one person under one manager | export X-10b |
| R3-11 12,000 rows, opening the send step | Still present: 1.69 s, with one 1.5 s freeze | ui-r3 J-01 |

Also from earlier rounds:
- **Now fixed:** N4 and N5 (attack D-01 and D-02 now pass). N11 is resolved by decisions 36/47.
- **Your decision 40, not defects:** N7 name typos and accents (attack I-01, I-03).

## 3. The areas you asked about

**Step 8.**
- **Works:** picking a date, typing a date, "Date is correct", "Did you mean…?", keeping a new status (5 days, next step), "Edit this row" (best guess "Dana, Wu"), Keep as is, a typed score or name, and refusing 150. Settings remember the spelling and the new status, and they apply on the next upload (T-02). Settings shows a remove button for each (T-03). Going back shows every answer, marked fixed ✓ (P-03).
- **Undo** works for the attention test file (P-04, P-05). It doesn't work for merged typed rows or removed rows (R4-2).
- **Earlier answers** are lost when an email or name is typed (R4-1).

**The date rule.**
- **Matches decisions 45 and 47:**
  - month-first majority (5 vs 1) and day-first majority (4 vs 1) read either-way dates the majority's way, with a note;
  - one-way dates (27/11/2026) are always read;
  - a 3-vs-3 tie, 2 vs 0 and 2 vs 1 hold either-way dates;
  - a file with every slash date on days 1–12 holds each one (4 of 5 in my test file);
  - dates with a time count (space, seconds, AM/PM, "T", two spaces, a time zone offset, dot dates);
  - 05/05/2026 is never held;
  - the sample still reads month-first with nothing held.
- **Gaps:** R4-3, R4-4 and R4-9.

**Every row accounted for.** Both per-manager tables add up on everything I tried (PM-01, PM-04, the U-runs, V-01):
- the summary table "Each hiring manager: from the file to the email";
- each manager's "From the file to this email" on the Send screen, including that the line adds up, equals the "N stuck" heading, and lists as many rows as it says.

That covers all 50 files, 1,500 fuzz runs and the 12,000-row file. Row numbers match Python's CSV reader on 50 files (PM-02), including blank lines before the heading, a note over three lines and a name over two lines (PM-03). The Send screen shows "13 / line 14" for Zoe Hill, as §33 says.

**Missing or broken details, capitals.**
- **Bea Lake ×2 given the same email:** one candidate, using the latest row (Offer Sent, 26 Nov) (AT-06, Q-03).
- **If their statuses go backwards:** sent to Clashing details, not merged silently (AT-07).
- **If the two rows name different managers:** held (AT-08).
- **Finished candidates aren't checked** (AT-14), and the core doesn't trust the page: a typed 150 or bad email is still held (AT-15, AT-16).
- **Capitals:** "chris morgan"/"Chris Morgan" → "Hi Chris," (CAP-01), and the per-manager table uses the same spelling (CAP-06). Gaps: R4-7, R4-8.
- **Load on real-shaped files:** the sample and the 12,000-row file have no new holds from decision 48. The 12,000-row file's 418 held are all "No status date", as before (LD-01).

## 4. The two QA tests the developer changed: fair

I recovered the originals and diffed them. My round 3 test's fingerprint matches the 8eabb89ba783 I recorded; DT-22 came from the developer's own first version of the file.

- **tests/qa-round3-fixes.test.js (decision 41).** Only the line-break-in-a-name check changed.
  - **Before:** "a line break in a name is always a stray quote".
  - **Now:** it is read as "Ann One" when the row is otherwise sound, which is exactly decision 41.
  - **Fair:** the developer *added* a new guard (a short row is still a stray quote). The closed-quote guard that catches a swallowed whole row is unchanged. I also checked that a real stray quote at the start of a name is still caught: the "line looks like a row" rule rejects it.
- **DT-22 in tests/qa-regressions.test.js (decision 45).** One line changed. It used to require 25/11/2026 to be held as "day-first". It now requires 25/11/2026 to be read as 25 Nov, which is what decision 45 says. **Fair.**
  - Small point: the comment above it still says "1–2 day-first dates: month-first". Under decision 47 such files are "no majority" and either-way dates are held. The assertion below it still passes and is correct; only the comment is stale.
  - The developer also added two tests (D9, D11) to that file; nothing else changed.

## 5. Earlier scripts, re-run: what changed

I ran copies of my scripts from `qa/round4/rerun/` (only the project path pinned), so round 3's files weren't overwritten. The comparison is with the 01:33 build (`qa/round3/after-dashboard/`).

| Run | 01:33 build | Now | What changed |
|---|---|---|---|
| `npm test` | 64/64 | **81/81** | 17 new developer tests |
| Probes (`qa-probes.js`) | 82/82 | 81/82 | CS-09 out of date (decision 19: Hired is finished) |
| Round 2 probes | 82/82 | 82/82 | — |
| Attack script | 32 pass / 10 fail | **34 / 8** | D-01, D-02 now pass (N5, N4 fixed). Still failing: L-02 (my line invariant predates "wrapped lines"; with them every file balances), I-01, I-03 (decision 40), P-02 (N8), D-04 (now decision 47), R-04 (N6), E-01 (N10), E-03 (out of date since round 3) |
| Acceptance | 39/45 | **38/45** | E-06 now passes. **R-03 and R-04 now fail, as you expected (decision 47).** Others unchanged: E-16 (D19), E-19, E-23, E-29, E-34 |
| Export checks | 23 pass / 2 fail / 3 info | same | X-24, X-25 (R3-3) |
| Count checks (2,000 runs) | 9 pass / 3 info, 0 violations | same | — |
| Downloads check | 4/4 | 4/4 | — |
| Round 3 browser suite | 31 / 4 / 1 | 27 / 8 / 1 | **M-N2, F-01: out of date** (renamed "Needs your attention"; finished-only managers now shown "no email needed", as decision 34 asks). **I-messy, I-qa-mix: real (R4-5).** Still failing: A-12k at 4× CPU, G-01, K-01, N-01 |
| Dashboard check | 7/7 | 5/2 | **DB-N2: out of date** (rename). **DB-sample skip-all: real (R4-6)** |
| Round 2 browser suite | 18/2 | 18/2 | — |
| **New: round 4 core checks** | — | 32 pass / 11 fail / 9 info | `out/r4-core-output.txt` |
| **New: round 4 browser checks** | — | 19 pass / 6 fail / 5 info, no JS errors | `out/r4-ui-output.txt` |

The developer's §34 numbers (81 tests; probes 81/82 and 82/82; attack 34/42; acceptance 38/45) match what I measured.

## 6. What I did not verify (NOT RUN)

- **Excel and Google Sheets row numbers.** Neither Excel nor LibreOffice is installed here, and I had no Google account to use. Instead I used Python's `csv` module, which keeps blank lines as rows the way both do.
- **Your own "Messy DATA - Sheet1.csv".** It isn't in the project folder. I rebuilt its described problems in `qa/round4/files/owner-like-messy.csv`.
- **Opening the .eml in a real email app, and the Gmail / Outlook web guide on a real screen.** No email apps or accounts here (same as round 3).
- **Other browsers, accessibility, a clean machine.**
- **R3-9's card wording** comes from reading the code, not the screen.

## 7. Decision 47 (R-03 and R-04): my view

**The rule is right; asking about every date is the costly part.** Following the majority, and asking only when there is none, matches how people read such files. Holding a date that has no clue is safer than guessing.

What it costs:
- **More manual picks.** A file whose slash dates all fall on days 1–12 now puts *every* such candidate in step 8. With a small weekly file early in the month, that could be most candidates, each needing a separate pick (or the bulk button, which has R4-3's problem).
- **R-04's duplicate becomes a clash.** It ends up in "Clashing details" with a misleading reason (R4-10).
- **D-04 by design.** A US file whose dates are all early-month plus three day-first typos is now read day-first. That follows your rule, but it is the one case where the majority is likely wrong.

I'd keep decision 47 and add the three changes in the decision below.

## 8. Decisions I need from you

1. **When a file shows no date style, what should happen?**
   - (a) Keep decision 47 as it is: hold every either-way date (today's behaviour).
   - (b) **Ask once per file:** "This file doesn't show how it writes dates. 11/05/2026 means 5 Nov or 11 May?", then read every either-way date that way.
   - (c) As (b), but remember the answer in Settings ("Our exports write dates month-first") and use it automatically next time, with a note.
   - (d) Assume month-first (Discovered's US format), with a note, as before decision 47.

   **My recommendation:** (c). With (b) or (c) you never get a per-row pick, and the bulk button problem (R4-3) goes away.
2. **Either-way readings that are impossible:**
   - (a) Still offer a reading that is after the report date, or more than a year old (today's behaviour).
   - (b) **Drop such readings**, and read the date when only one is left.

   **My recommendation:** (b). It is cheap, and it removes many holds near the end of a month.
3. **A placeholder name** ("N/A", "-", "TBD", "test"): today it reaches the managers' emails as a name (decision 17 keeps names untouched; AT-13).
   - (a) Leave as is.
   - (b) Treat it like a missing name (decision 48: step 8, type or remove).

   **My recommendation:** (b).
4. **Capitals when no properly capitalised spelling exists** ("dana wu" / "DANA WU" only):
   - (a) Leave it ("Hi dana,").
   - (b) Show it capitalised ("Dana Wu").

   Also, should job capitals apply across all candidates (R4-7)? **My recommendation:** (b), and yes.

## 9. Recommended fixes, in priority order

| # | What to fix | Why | Size | Risk of leaving it | When |
|---|---|---|---|---|---|
| 1 | **R4-1:** when step 8 types an email or name, carry the earlier answers to the new key. Answers are stored by key in `state.overrides`, `settings.assignments`, `state.rowChoices` and `wiz.handled`. Or key rows that lack an email by their line, permanently. Add a test for each step. | The office's answers vanish; with a retake or score, the email is wrong and nothing says so | Medium | Wrong next step in a manager's email; office redoes work and may not notice | **Before submission** |
| 2 | **R4-2:** in step 8, show one row per file line behind a merged candidate (or clear all of its lines together), and keep removed rows listed with "Remove this row" ticked | §30 promises that clearing undoes; today it half-undoes, silently | Small–medium | Office believes it undid a change that is still applied | **Before submission** |
| 3 | **R4-3:** replace "Use the file's usual reading for all" with "Read all as month-first" / "Read all as day-first". Better still, decision 1 (b) or (c). | One click can put months-wrong dates into emails, under a label that says "usual" | Small | Candidates wrongly shown months overdue | **Before submission** |
| 4 | **N6:** flag a row whose status column holds a date (or date column holds a number) as damaged, and offer "Edit this row" with the existing best guess | A fake manager "Offer Sent" gets an email; step 8 can save a date as a status in Settings | Medium | A nonsense email draft; Settings polluted for future files | Before submission if time allows; it has been open since round 2 |
| 5 | **R4-4:** reason text for held dates should match the file note ("doesn't show how it writes dates") | Says the opposite of the note above it | Small | Confusing | Before submission (one line) |
| 6 | **R4-5, R4-6:** count unedited damaged rows as "still missing"; show the "N details still missing" sentence whenever something is | Summary understates what's left | Small | Office sends with open items they didn't see | Before submission (small) |
| 7 | **R4-7, R4-8, R4-9:** jobs capitalised across candidates; hold "101%"; count "date, time" as evidence | Match decisions 48–49 fully | Small each | Cosmetic / rare | Can wait |
| 8 | Round 3 Lows: R3-4 (pop-up blocked → not "Sent"), R3-6 (sent mark after a change), R3-7 (picked row deleted), R3-5 (all rows deleted) | Each gives the office a wrong impression in a rare case | Small each | Rare; confusing | Can wait; R3-4 and R3-6 are the most visible |
| 9 | Performance: N9, R3-8, R3-11 (12,000 rows: ~1 s per screen, 4.7 s log at 4× slower CPU, 1.7 s send step) | Only on very large files | Medium | Feels slow on big exports; nothing breaks | Can wait |
| 10 | R3-3, R3-9, R3-10, N8, N10, D19, R4-10, R4-12, R4-13 | Rare edge cases | Small each | Low | Can wait |

## Appendix A: scripts, outputs, how to rerun

All under `qa/round4/`. Run from the project root.

| Command | What it checks | Output |
|---|---|---|
| `node qa/round4/r4-core.js` | dates, step 8 keys and details, capitals, per-manager counts (50 files + 1,500 fuzz runs), row numbers vs Python (`rows.py`), load | `out/r4-core-output.txt`, `out/r4-core-results.json`; test files in `files/` |
| `node qa/round4/browser/r4-ui.js [letters]` | Chrome: P attention.csv answer/back/clear; Q owner-like file; R and W earlier answers lost; S date picks and the bulk button; T unknown status remembered; U and V Send screen counts (7 runs incl. 12,000 rows); X typed name and row edit | `out/r4-ui-output.txt`, `out/r4-ui-results.json`, `out/send-recon-*.json`, `browser/shots/` |
| `npm test` | developer tests | `out/npm-test-output.txt` |
| `node qa/round4/rerun/...` | copies of all earlier scripts (probes, round 2 probes, attack, acceptance, export, counts, downloads, round 3 browser, dashboard, round 2 browser) | `out/*-output.txt`; their browser files are under `rerun/round3/` |

`out/partial-runs/` holds my first single-scenario browser runs, kept for the record; `out/r4-ui-output.txt` is the final full run.

## Appendix B: my own mistakes, corrected before the final run

- **Probe paths.** The copied probe scripts first failed to load `./src/core.js` (a relative path resolved from their new folder); re-run with the full path.
- **PM-02** first compared the first cell of each row, but messy.csv puts the date first. Fixed to look for the name anywhere in the row; then all 50 files matched.
- **AT-05** first printed the wrong candidate; the result (date lost) was the same after fixing.
- **Q-03 and X-01** first looked for names in the email cards, which stay hidden until the lists are created. They now check the summary; the core confirms both (Bea on track under Dana Wu; Tess Ting stuck under Mike Torres).
- **T-01** is marked PASS only because the N6 row isn't in step 8. It goes to step 4 first, which is part of N6, reported above.
- **P-04**'s one difference (Lisa Park in the manager list) comes from step 7, not step 8 (R4-13).
