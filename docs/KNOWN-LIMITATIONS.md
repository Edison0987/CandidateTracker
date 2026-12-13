# Known limitations

What the tool does not do, or does not yet do correctly, as of **13 Dec 2026, about 10:05 (UTC+8)**. The build is the one listed in [SUBMISSION-CHECKLIST.md](SUBMISSION-CHECKLIST.md). This replaces the 12 Dec 16:32 version, which predated three rounds of fixes.

The limitations fall into four groups:
1. Limits that come from the export itself.
2. Limits that come from deliberate design choices.
3. Defects found by independent QA that are still open.
4. Things nobody has verified.

> **Before submitting:** check group 3 against anything fixed since. Remove an item only when it has been fixed **and** re-tested.

---

## 1. Limits of the export

- **"Stuck" means the record hasn't moved, not that nobody acted.** The export has no call log, emails or interview dates.
  - "Assessment Completed for 5 days" is a prompt to check, not proof that the candidate was ignored.
  - An "Interview Scheduled" candidate's interview may still be ahead; the next step says to check the date first.
- **There is no unique application ID.** An application is identified by email, job title **and** name (decision 15). That stops different people on a shared or placeholder email being merged. The flip side: one person whose name is spelled two ways ("Ana" and "Anna") becomes two applications, and the older one can be reported as stuck (QA N7, still open).
- **The thresholds and next steps are our assumptions, not the customer's process.** The customer only said "more than a week". The 2-day and 3-day limits, the pipeline order and every suggested next step are ours. Limits can be changed in Settings; the next-step wording can't.
- **Only the statuses we have seen are understood.** Finished statuses can be added in Settings (Rejected, Hired and Withdrawn are the defaults). A new *active* status with its own limit can't be added; it goes to "Needs a human check".

## 2. Design choices

- **Settings live in one browser on one computer.** Manager emails, saved job → manager rules, changed limits, finished statuses and the chosen email app are lost if browser data is cleared or a different computer is used. Two open tabs can overwrite each other's settings.
- **Choices made in the fix window apply to that report only.** That covers typed values, picked rows, deleted rows, retakes and Sent marks. They are asked again on the next upload until the data is fixed in Discovered.
- **Slash dates follow a rule decided per file** (decision 18). Month-first is the default. A file is read day-first only with at least 3 day-first dates and no month-first ones. See group 3 (N4, N5) for files where this goes wrong.
- **Nothing is sent automatically.**
  - Gmail and Outlook on the web need one paste (Ctrl+V) and one drag-in of the PDF per manager. Making that automatic would need the tool hosted online and connected to the email account.
  - Desktop apps get a downloaded ready-email file.
- **"Sent ✓" means Send was clicked, not that an email left.** The tool can't see the email app. There's an undo, but see R3-4 and R3-6 below.
- **The email picture shows at most the 40 most overdue candidates.** It says so, and the attached PDF lists everyone.
- **The PDF can't show every letter** (decision 35, written by QA, owner to confirm). It prints Western European letters exactly, drops accents from some others (Łukasz → Lukasz), and prints Chinese characters and emoji as "?". The PDF and the page say when this happened, and the email picture is always exact.
- **Managers whose candidates are all finished get no email** (decision 34, written by QA, owner to confirm).
- **Candidates in "Needs a human check" get no next step.** They aren't in the managers' main lists. The email has one line saying their records are being checked. The fix window covers most causes, but not old or future dates, unknown statuses, or damaged rows (QA N12).
- **The CSV download covers stuck candidates only.** It leaves out to-check and unassigned candidates.

## 3. Open defects from independent QA

Sources: [qa/round3/ROUND3-REPORT.md](../qa/round3/ROUND3-REPORT.md) and [qa/round2/ROUND2-REPORT.md](../qa/round2/ROUND2-REPORT.md). QA's severity ratings. **None are Critical or High.** QA's re-check after the latest change is in [qa/round3/after-dashboard/SUMMARY.md](../qa/round3/after-dashboard/SUMMARY.md).

| # | Severity | What happens |
|---|---|---|
| N4 | Medium | In a day-first file whose dates include a time (`25/11/2026 14:00`), the times stop the tool recognising the file as day-first, so `05/11/2026 08:15` is read as 11 May and reported as hundreds of days stuck, with no warning. |
| N5 | Medium | A day-first file with a single month-first date is treated as month-first, so most of its genuine dates go to review. |
| N6 | Medium | A row missing a middle value (manager left out, score present) shifts left and creates a manager named after a status, e.g. "Offer Sent". |
| N7 | Medium (decision needed) | Name typos between two rows of the same candidate give two applications; the superseded one can show as stuck. |
| N8 | Low | A placeholder job title (`TBD`) stops duplicate rows being detected. |
| N9 | Low | On 12,000 rows, some fix-window screens take just over 1 second (the docs say under 1 second). |
| N10 | Low | A manager named "Mike Torres, Jr." is greeted "Hi Jr.,". |
| N11 | Low (decision needed) | A date that may have been misread reaches the hiring manager's email with a "check the date" note, instead of staying with the office manager. |
| N12 | Low | Old and future dates go to "Needs a human check", but the fix window doesn't offer to correct them. |
| D19 | Low | An Excel `sep=,` first line isn't handled. |
| R3-3 | Low | In the ready-email file, a manager name containing a double quote breaks the PDF's file name, and accented manager names are written into the headers unencoded. The effect in real email apps hasn't been tested. |
| R3-4 | Low | If the browser blocks the Gmail tab, the manager is still marked Sent ✓. |
| R3-5 | Low | Deleting every row is a dead end: there's no visible undo, and the fix window won't reopen. Uploading again recovers. |
| R3-6 | Low | After a Sent mark, changing that manager's list (going back to step 6) keeps the mark, with no hint that the sent email is out of date. |
| R3-7 | Low | Deleting the row you picked in step 1 silently falls back to the row you rejected. |
| R3-8 | Low | The upload log takes about 4–4½ s, not 2½ s, for 12,000 rows on a 4× slower computer. |
| R3-9 | Low (suspected) | For a retake that isn't overdue yet, the email shows "—" but the page card may show "0 days". |
| R3-10 | Low | In the PDF, one person with about 36 or more applications under one manager overflows the page. |
| R3-11 | Low | On 12,000 rows, opening the Send emails step takes 1.6–2.0 s, with one freeze of about 1.5 s. |

**Fixed since the 12 Dec version of this file**, each with tests and QA re-checks:
- Round 1 findings D1–D16 (CHANGELOG §9).
- N1, N2 and N3, the three Highs from round 2.
- R3-1 and R3-2 from round 3 (CHANGELOG §25).

The last five were **written by the QA agent and haven't yet been reviewed** by the development agent or an independent reviewer.

## 4. Not verified by anyone

- **Sending a real email by any route.** Nobody has opened the ready-email file in Outlook, Thunderbird or Apple Mail, or pasted the picture email into Gmail or Outlook on the web. QA had no email app or signed-in account. **A person needs to try both before the email features are described as working.**
- **Other browsers:** Firefox, Edge and Safari. All browser checks used headless Chrome.
- **Setup on a clean machine:** the README's "under 10 minutes" hasn't been tried on another computer.
- **Accessibility and multiple tabs:** keyboard-only use, screen readers, and two tabs at once.
- **Real Discovered exports.** All testing used the sample and made-up files.
- **Independent review of the QA-written fixes** (CHANGELOG §25).
- **What has been verified:**
  - `npm test`: 64 of 64 pass. I ran it on 13 Dec at about 10:00.
  - QA's probes, browser checks and count fuzzing, as reported in `qa/round3/after-dashboard/`.
