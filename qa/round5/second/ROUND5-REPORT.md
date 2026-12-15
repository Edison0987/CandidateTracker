# Round 5 | Independent second QA | 15 December 2026

**FAIL — hold release.** A single candidate assignment can put nine other candidates in the same manager’s draft. Fix F1 first. Also resolve F2–F5 before relying on the report for weekly follow-up. No messages were sent.

## Scope and evidence

Working copy only. SHA-256 prefixes matched before testing and after the main tests. Core c238b23818b8, app 3bf9488d531c, export f813bab44af0, index e1aea3c822f8. Node 24.13.1, automated headless Chrome on Windows, clean browser contexts, synthetic data, 1 Dec 2026 unless stated. Both guess and askManager enabled. No GitHub or production testing. Decisions 53–69 treated as requirements.

Evidence is in qa/round5/second/. Run node qa/round5/second/audit.cjs from the project root for the accounting checks. For a browser case use node qa/round5/second/ui.cjs assign.js with the local Chrome and Playwright installation. Each named .txt records the corresponding probe. Downloads use repeatable names and may be replaced on rerun. Webmail windows were deliberately blocked, clipboard results controlled, and external web requests blocked. Folder API exceptions were simulated. Browser downloads and MIME comparisons were real. No existing code, tests, documentation or first QA evidence edited.

## PASS and coverage

**A1–2.** Initial counts and row arithmetic passed. Each cell below counts applications except the input column. Audit ran 105 datasets × 4 states (initial, manager/date answers, removals, changed date), 420 analyses and 1,575 manager balance checks including unassigned. Random cases used seed 51 and 100 files of 100 rows. Checked unique source lines, outcomes, manager membership and movement arithmetic. These checks cannot establish whether an inferred recipient was authorized. See audit.txt and F1.

| File | Input | Stuck | Check | On track | Finished |
|---|---:|---:|---:|---:|---:|
| sample.csv |47|29|0|11|4|
| fixtures/messy.csv |27|18|2|3|1|
| messy-100-records.csv |100|65|0|17|9|
| messy-100-records-redownload.csv |100|65|0|17|9|
| 30-records-no-hiring-managers.csv |30|18|0|9|3|

**Manual sample cross-check.** Heading is row 1. Combine Hana 47 into 5, Tara 24 into 25 and Rosa 48 into 6. Rejected rows 11, 29, 31, 38 finish. Rows 8, 12, 16, 17, 19, 23, 25, 28, 30, 35, 40 are within their limits, including Tara at exactly seven days. Read slashes month-first from 11/18 and similar evidence. Rows 3, 4, 20, 45, 46 have no date. These five plus 24 beyond their limits give 29. Dana has 15 stuck, 4 on track, 1 finished. Mike has 8, 3, 3. Unassigned has 6, 4, 0. Total 44 applications.

**A3–5, A9.** dates.txt shows the known wait first, then blank, invalid leap day, ambiguous 11/12 and future 12 Dec with unknown waits and no invented days. Rejected blank excluded. Canvas text, PDF text and decoded plain email agree. Preview PNG equals inline PNG and downloaded PDF equals attachment byte for byte. All six request types and two missing details on one person passed in tests.txt. A saved 30 Nov date for Lena Lee moves Mike from 8 stuck to 7 and 3 on track to 4. Blank Carla stays delegated. On-track names still appear below the action list by design. Joining two rows retained 3 Nov history, the current 28 Nov date, score 82 and Dana assignment. Typing the same email twice for Bea in Chrome combined 82 into 81 (join.txt). See exceptions below.

**B10–14.** All six choices exercised through the app. Desktop Outlook and Apple Mail generated draft files. Save produced EML and PDF. Copy requested a PDF. Cancel left 0 sent. Downloads persisted after reload on disk and loopback HTTP. Simulated duplicate saves used identical names, and denied, deleted and locked folder errors triggered Downloads and a warning. See send.txt, folder.txt and http.txt. With job remembering off, adding Rosa invalidated Dana’s mark. Red warnings showed 6 stuck + 4 others, then 6 + 3 after assignment, 6 + 4 after removal, 7 + 3 on both Send screens and the last screen on 3 Dec, then 8 + 2 on 4 Dec. Skipping messy showed 2 + 1. The no-manager file showed 18 + 9 and no emails. See flow.txt, back.txt and later.txt.

**C15–18.** Tested report date changes during detail entry, manager entry, summary, Send and closing. Changing to 29 Nov retained an unsaved 30 Nov answer and blocked saving it. Unsaved manager address survived a date change. Saved answers survived Continue. One of two marked gave Almost done. Start again with confirmation cleared the file and reset date to 15 Dec, and a different file retained Dana’s address. Tour Back to log, Next, Skip, Esc, Finish, reload, Settings off and save controls passed on the tested sample path at 1280×800 and 420×800. See tour.txt. No required navigation button was blocked on those paths.

## FAIL | Findings and fixes

**F1 · High · Recipient assignment · A2/B12/D6.** data/sample.csv, src/app.js saveManagerPicks around 2865–2884. Continue to Hiring managers. Leave Set all empty and the default “remember for future” checked. Choose Dana only for Rosa Smith. Save. Nine selects still read skip before saving, yet Dana gains all ten Electricians, from 15 stuck/4 on track to 21/8. The warning disappears. With remembering cleared Dana gains only Rosa and nine remain unassigned. See assign.txt and assignment-true.png / assignment-false.png. Decision 6 distinguishes individual assignment from Set all. Filtering out blank picks before checking unanimity lets a partial selection become a job rule. **Fix** apply only explicit picks to this report. Require explicit Set all or confirmation showing affected names and count for a group rule. Preserve skipped rows and separate future defaults. Regression test one of ten, mixed picks, all ten, and a subsequent file.

**F2 · High · Incorrect completion · B10/C16, R3-4.** send.js, src/app.js sendWith around 1051. Use one manager with a synthetic address. Block window.open for Gmail or Outlook web, or refuse rich, text and fallback copying for Copy + PDF. In each case the chip becomes 1 of 1 sent and Finish says completed. Copy explicitly says it failed. Expected a known failure to remain pending. **Fix** delay marking until the requested handoff succeeds, leave a retry on failure and distinguish saved/copied from confirmed delivery. Decisions 30 and 53 allow a mark on successful handoff. They cannot establish delivery. See send.txt.

**F3 · High · Office-only records · A6, R4-5/6.** tests/fixtures/messy.csv, src/core.js buildEmail and src/app.js summary. Continue with defaults. Please check identifies Hal Ito and Ray Ru. Skip everything left, read Dana’s preview, then Back. Hal is named in “Also checking” despite the office-only instruction. The summary counts two checks but names neither in the changes table and omits the missing total. On normal saves the chips total seven tasks, while four missing plus two addresses explain six. Ray is listed only for a missing manager despite the damaged row. See attention.txt, conflict.txt, back.txt. **Fix** derive an always-visible office queue from current exceptions with source row, reason and repair link, independent of navigation history. Keep office-only details out of manager drafts under A6. Clarify the older decision 46 wording with the owner.

**F4 · Medium · Lost edits · A5/C17.** sample.csv, src/app.js wizardBack and closeWizard. Choose to fill dates, type 30 Nov for Lena, then Back and reopen Fill, or Finish later and Continue. Her box is empty with no warning. Switching to Leave and back also loses it. Saving first works. **Fix** preserve draft values by source row and field through navigation or confirm discard. Revalidate drafts against the current report date. See later.txt and back.txt.

**F5 · High · Contradictory history · A7, R3-7.** change.js, src/app.js summary and src/core.js resolveGroup. Ada Tech has Rejected on 1 Oct under Dana, then New candidate on 1 Nov under Mike. Change to line 3 successfully routes to Mike. Review or delete rows, delete 3 and save. Ada silently finishes again. History says both “Used line 3 (Rejected, 1 Oct 2026)” and “Removed line 3 (New candidate)”. Rejected was line 2. **Fix** invalidate deleted choices, require a new choice when it reverses disposition, and build history from surviving source lines. See change.txt.

**F6 · Medium · No recovery · R3-5.** typo.js, src/app.js. Upload two identical Ada rows, review rows and delete both. No visible restore action on the summary, and Finish later removes Continue. Expected access to removed rows without re-upload. **Fix** retain Continue whenever removed rows exist and offer Restore all. See typo.txt.

**F7 · Medium · Incorrect delegation text · A4.** sample.csv, src/app.js changeText. Save dates with Eli Kim, Electrician blank and no manager. The assumptions section correctly says nobody is asked. What you changed says “Left to the hiring manager” twice. **Fix** use the actual assigned manager for both sections and show “No manager assigned — nobody asked” once per unresolved item. See flow.txt.

**F8 · Medium · Undo scope · A8.** typo.js, src/app.js asm-typo. Give Ada and Ben Rejectd. Both finish. One row’s Undo moves both into Please check without specifying the scope beforehand. **Fix** show “Undo for both Rejectd rows” or offer per-row undo. See typo.txt.

## PRODUCT DECISION

- **Medium · A1/A4.** Both 100-row exports, Bea Lake lines 81–82, Dana. Default missing-email handling produces two entries and the five-day Offer Sent counts as stuck inside its seven-day limit. Decision 68 explains the latter. Merging solely by name risks merging different people. Flag possible duplicates for confirmation. Supplying a shared email gives 63 stuck, 18 on track, 9 finished. See audit.txt and join.txt.
- **High impact · A7.** audit.cjs and change.js. Older Rejected, Hired or Withdrawn beats newer active under decision 54. An older Offer Sent under Dana also beats a newer New candidate under Mike, including tied dates or an undated Offer. Two finished statuses stay closed. Change corrects the selection. Summary explains the chosen status but requires opening Change to compare managers. Recommend flagging reopened applications and showing both managers before sending.
- **Medium · B11, R3-6.** flow.js. Remove Rosa after resending and then change date. Dana remains marked. Decisions 57/65 retain marks unless a candidate is added. Recommend a visible “changed since sent” indicator for removals and changed content.

## KNOWN LIMITATION and earlier checks | C19–20

| Severity and evidence | Reproduction and result | Recommended fix |
|---|---|---|
| Medium · speed.txt, N9/R3-8/11 | speed.js, 12,000 rows split evenly between unknown status and undated Offer. Opening 6,000 correction rows took 5.361 s. Upload 0.701 s, next save 1.543 s, summary 1.909 s, Send 1.779 s. One run, log off. | Render visible rows in batches and show progress. |
| Medium · older.txt, R3-10 | src/export.js buildPdf, 36 long job titles for one person. Text coordinate −62.78 falls outside the page. | Split tall rows across pages and assert printable bounds. |
| Low · older.txt, R3-3 | buildEml, Dana "D" Wu creates unescaped quotes in attachment filename. | Encode MIME filename parameters and test parsing. |
| Low · older.txt, R3-9 | Retake after one day has zero overdue internally and a dash in the model. The old card is hidden. | Use consistent zero wording if the card returns. |
| Low · older.txt, R4-10 | 12 Nov 2026 and 11/12/2026 with no style clue give one guessed conflict, zero exact duplicates. | Explain ambiguity and allow confirmation before merging. |
| Medium · audit.txt, N8 | Two identical TBD job rows give two entries. | Flag for confirmation without auto-merging uncertain identities. |
| Low · audit.txt, R4-7/N10 | dana wu and “Mike Torres, Jr.” give “Hi dana,” and “Hi Jr.,”. | Prefer saved display names and handle suffixes. |
| Low · audit.txt, D19 | Prepend sep=, to a valid CSV. Required columns reported missing. | Recognize the optional directive before reading headers. |

**OUTDATED TEST.** Old ten-step browser scripts, tourDone and unconditional US interpretation of ambiguous dates do not describe this build. R3-9’s hidden card is not evidence of a current visible mismatch.

**BLOCKED.** Real OS picker selection, actual locked/deleted directory and persisted native folder permissions require an interactive person. Simulations do not certify these. **NOT RUN.** Actual mail client delivery, physical clipboard, 4× CPU throttling, cosmetic stray-quote and trailing-comma wording, exhaustive date changes inside optional editors, real novice trials and private log verification. No real addresses contacted.

## done.md | Individual verdicts

| # | Label | Basis |
|---|---|---|
|1|NOT RUN|Real first-time user under five minutes required.|
|2|PASS|Three numbered stages in the window. Upload precedes them. Summary sits within review.|
|3|PASS|Skip reaches actionable drafts while exceptions remain unresolved.|
|4|FAIL|Arithmetic balances but skipped exceptions and deleted-row history cannot be reliably traced, F3/F5.|
|5|PASS|Recipient or missing address, subject and scrollable preview available before user action.|
|6|FAIL|F1 assigns skipped candidates to an unconfirmed recipient.|
|7|NOT RUN|One-page guide needs a first-time user.|
|8|NOT RUN|No timed human trial or recording.|
|9|PASS|npm test 102/102. Output in second/tests.txt under round5. The requested write boundary precludes updating evidence/test-output.txt.|
|10|NOT RUN|Completeness and redaction of all session logs and private originals not verified.|

## Questions for the product owner

1. Should remembering a job apply only to future uploads unless Set all is explicitly chosen?
2. Should office-only records be completely absent from drafts as A6 requests, including the older “Also checking” footer?
3. Should ambiguous identity pairs such as Bea require confirmation, and should missing email alone still imply stuck inside the normal time limit?
4. Should a newer active row after closure or conflicting managers require an explicit choice before routing?
5. Should saved, copied and opened drafts count as completed, and should edits after preparation require renewed confirmation?
