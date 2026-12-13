# Known limitations

What the tool does not do, or does not yet do correctly, as of **13 Dec 2026, late evening (UTC+8)**. The build is the one listed in [SUBMISSION-CHECKLIST.md](SUBMISSION-CHECKLIST.md) (CHANGELOG §0–34, 81 tests). This replaces the 13 Dec 10:05 version.

The limitations fall into four groups:
1. Limits that come from the export itself.
2. Limits that come from deliberate design choices.
3. Defects found by independent QA that are still open.
4. Things nobody has verified.

> **Most important:** independent QA last tested the build of 13 Dec 01:33. Everything in CHANGELOG §26–34 (the "Needs your attention" step, the new date rule, editing damaged rows, typed-in details, the per-manager counts) has been tested only by the development agent that wrote it.

---

## 1. Limits of the export

- **"Stuck" means the record hasn't moved, not that nobody acted.** The export has no call log, emails or interview dates.
  - "Assessment Completed for 5 days" is a prompt to check, not proof that the candidate was ignored.
  - An "Interview Scheduled" candidate's interview may still be ahead; the next step says to check the date first.
- **There is no unique application ID.** An application is identified by email, job title **and** name (decision 15). That stops different people on a shared or placeholder email being merged. The flip side: one person whose name is spelled two ways ("Ana" and "Anna") becomes two applications, each with a "check they really are different candidates" note. The product owner chose to keep it that way (decision 40, QA N7).
- **The thresholds and next steps are our assumptions, not the customer's process.** The customer only said "more than a week". The 2-day and 3-day limits, the pipeline order and every suggested next step are ours. Limits can be changed in Settings; the next-step wording of the standard statuses can't.
- **Unknown statuses need the office manager.** Rejected, Hired and Withdrawn are finished by default. Any other status the tool doesn't know goes to "Needs your attention", where it can be mapped to a known status or kept as a new status with its own limit (decision 42).
- **Dates written as `05/11/2026` can't always be read.** When most of the file shows which way it writes dates, the tool follows that (decision 47). When nothing shows it (a tie, only 1–2 day-first dates, or every date on days 1–12), each such date waits in "Needs your attention" for the office manager to pick.

## 2. Design choices

- **Settings live in one browser on one computer.** Manager emails, saved job → manager rules, changed limits, finished and added statuses, remembered spellings and the chosen email app are lost if browser data is cleared or a different computer is used. Two open tabs can overwrite each other's settings.
- **Choices made in the fix window apply to that report only.** That covers typed values, picked rows and dates, deleted rows, corrected rows, retakes and Sent marks. They are asked again on the next upload until the data is fixed in Discovered. (Remembered spellings, added statuses and job → manager rules are the exceptions: they are kept.)
- **"Edit this row" starts from a guess.** For a damaged row the tool fills in its best guess (decision 43); the office manager must check it against Discovered. A row run together by a stray quote mark can't be edited in the tool; the file has to be fixed.
- **Nothing is sent automatically.**
  - Gmail and Outlook on the web: the tool opens the compose window and shows a four-step guide, but the office manager still pastes the email and attaches the PDF. Removing those steps would need the tool hosted online and connected to the email account (decision 39).
  - Outlook desktop and Apple Mail get a downloaded ready-email file.
- **"Sent ✓" means Send was clicked, not that an email left.** The tool can't see the email app. There's an undo, but see R3-4 and R3-6 below.
- **The email picture shows at most the 40 most overdue candidates.** It says so, and the attached PDF lists everyone.
- **The PDF can't show every letter** (decision 35). It prints Western European letters exactly, drops accents from some others (Łukasz → Lukasz), and prints Chinese characters and emoji as "?". The PDF and the page say when this happened, and the email picture is always exact. Widths of accented letters are estimated, so a long accented name can sit slightly wider than measured (CHANGELOG §26).
- **Managers whose candidates are all finished get no email** (decision 34). They are still shown on the page and in the Send emails step, marked "no email needed".
- **The CSV download covers stuck candidates only.** It leaves out the on-track, to-check and unassigned candidates.

## 3. Open defects from independent QA

Sources: [qa/round3/ROUND3-REPORT.md](../qa/round3/ROUND3-REPORT.md) and [qa/round2/ROUND2-REPORT.md](../qa/round2/ROUND2-REPORT.md), with QA's severity ratings. **None are Critical or High.**

"Still there" means the documentation agent ran the current `src/core.js` on QA's example on 13 Dec, late evening, and got the same wrong result. "Not re-checked" means it needs the browser, and nobody has re-tested it since the 13 Dec 01:33 build.

| # | Severity | What happens | Status now |
|---|---|---|---|
| N6 | Medium | A row missing a middle value (manager left out, score present) shifts left and creates a manager named after a status, e.g. "Offer Sent". The candidate goes to "Needs your attention", but "Offer Sent" is listed as a manager. | Still there |
| N8 | Low | A placeholder job title (`TBD`) stops duplicate rows being detected: two identical rows are listed twice. | Still there |
| N9 | Low | On 12,000 rows, some fix-window screens take just over 1 second. | Not re-checked |
| N10 | Low | A manager named "Mike Torres, Jr." is greeted "Hi Jr.,". | Still there |
| D19 | Low | An Excel `sep=,` first line isn't handled: the file is reported as missing all its columns. | Still there |
| D-04 | (attack test) | A US-style file with mostly first-week dates plus 3 UK-style dates is read day-first. | Still failing in QA's attack script, per CHANGELOG §27 and §34 |
| R3-3 | Low | In the ready-email file, a manager name containing a double quote breaks the PDF's file name, and accented manager names are written into the headers unencoded. The effect in real email apps hasn't been tested. | Not re-checked (`src/export.js` unchanged since) |
| R3-4 | Low | If the browser blocks the Gmail window, the manager is still marked Sent ✓. | Not re-checked |
| R3-5 | Low | Deleting every row is a dead end: there's no visible undo, and the fix window won't reopen. Uploading again recovers. | Not re-checked |
| R3-6 | Low | After a Sent mark, changing that manager's list keeps the mark, with no hint that the sent email is out of date. | Not re-checked |
| R3-7 | Low | Deleting the row you picked in step 1 silently falls back to the row you rejected. | Not re-checked |
| R3-8 | Low | The upload log takes about 4–4½ s, not 2½ s, for 12,000 rows on a 4× slower computer. | Not re-checked |
| R3-9 | Low (suspected) | For a retake that isn't overdue yet, the email shows "—" but the page card may show "0 days". | Not re-checked |
| R3-10 | Low | In the PDF, one person with about 36 or more applications under one manager overflows the page. | Not re-checked (`src/export.js` unchanged since) |
| R3-11 | Low | On 12,000 rows, opening the Send emails step takes 1.6–2.0 s, with one freeze of about 1.5 s. | Not re-checked |

Also known, cosmetic: the stray-quote warning says "1 line of the file were swallowed", and the trailing-comma note says "Every row ends…" even when only most rows do (CHANGELOG §26).

**Fixed since the 12 Dec version of this file:**
- Round 1 findings D1–D16 (CHANGELOG §9).
- N1, N2 and N3 (the three Highs from round 2) and R3-1, R3-2 from round 3: written by the QA agent (§25), reviewed by the development agent (§26).
- N4, N5 and N11 (date rule, decision 36, later refined by decisions 45 and 47) and N12 (old and future dates can be corrected in step 8, decision 37): by the development agent (§27). **Not yet re-tested by QA.** QA's attack script now passes D-01 and D-02 (N4, N5).
- N7 is closed as a decision, not a fix: the product owner chose the current behaviour (decision 40).

**Tests that now fail on purpose:** QA's acceptance tests R-03 and R-04 expected dates on days 1–12 to be read month-first. Under decision 47 the tool asks about them instead, so acceptance went from 40 of 45 to 38 of 45 (CHANGELOG §34). The product owner has not yet said whether that is acceptable.

## 4. Not verified, or only partly

- **Independent testing of CHANGELOG §26–34.** See the note at the top.
- **Two QA-written test files were changed by the development agent** to match later decisions: `tests/qa-round3-fixes.test.js` (decision 41, §28) and DT-22 in `tests/qa-regressions.test.js` (decision 45, §32). QA hasn't reviewed those changes.
- **Sending a real email.** The product owner sent one through Gmail on 13 Dec, 10:41, before the on-screen Gmail guide existed. Nobody has opened a ready-email file in Outlook desktop or Apple Mail, or tried the current Gmail guide on a real screen (CHANGELOG §27: headless Chrome reports a small screen).
- **Other browsers:** Firefox, Edge and Safari. All browser checks used Chrome.
- **Setup time:** the product owner tried the README and said it was well under 10 minutes ("it is faster now"). It's not recorded whether that was on a separate, clean computer.
- **Accessibility and multiple tabs:** keyboard-only use, screen readers, and two tabs at once.
- **Real Discovered exports.** Testing used the sample, made-up files, and one messy file the product owner made (§34). No real export has been tried.
- **What has been verified:**
  - `npm test`: 81 of 81 pass (documentation agent, 13 Dec, late evening).
  - `src/core.js` reads the 12,000-row file in about 0.3 s in Node (same check).
  - The development agent's own Chrome checks and QA script runs, as reported in CHANGELOG §26–34.
  - QA's own checks up to the 13 Dec 01:33 build, in `qa/round3/after-dashboard/`.
