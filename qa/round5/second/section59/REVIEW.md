# QA2 independent review | Changelog §59, decision 76

15 December 2026 · **FAIL for release.** All five original reproduction cases passed. One new High finding can put a candidate from a second upload into the wrong draft. A second finding concerns information in other-job notes. No actual email was sent.

## High · 59-1 · A one-off manager crosses into the next file

1. In a fresh tab upload a CSV with Ada on row 2, Tech, no manager, address not-an-email, Offer Sent on 1 Nov. Add Bob on row 3 with manager Dana Wu.
2. Select Dana only for Ada. Clear “remember” for Tech. Save Dana's synthetic address, finish and choose Start again. Both saved assignments and job defaults are empty in browser storage.
3. Without refreshing the page upload a second CSV. Row 2 now has Ada, Driver, no manager, a different invalid address. Skip to Send and save the email.

**Observed** Dana is preselected and the saved email includes Ada (Driver). Neither a valid identifier nor a job rule connects the applications. Blank addresses reproduce the issue. Reloading before the second upload, moving Ada to row 3 or changing her name keeps the second record unassigned.

**Expected** new uploads must not inherit row-based choices. This fails recipient isolation under done.md criterion 6. A fresh page between files is a temporary workaround.

**Fix** separate report-only assignment and skip maps from persistent settings. At minimum purge line-based keys from assignments, skips and assignmentSeen on every file reset. src/app.js saveSettings at line 36 sanitizes a copy, leaving the live maps intact when clearAnswers at line 583 resets the report. Preserve valid persistent identities and job defaults. Add tests for Start again and direct replacement uploads with invalid and blank addresses, and for a valid address retaining an intended assignment.

[Saved draft](newfile.eml) · [Steps and decoded output](newfile.txt) · [Control cases](controls.txt) · [Reproduction script](newfile.js)

## Medium · 59-2 · A partial answer can disclose a pending application in another job's note

Two Alex Lee records for Tech under Dana have blank addresses. A third Alex Lee record for Driver under Chris has alex@example.com. Enter that address on only the first Tech row. The summary says both Tech records are waiting for the office. Neither enters a follow-up list. However, Chris's saved draft says “Also applied for Tech (Dana Wu · record being checked)”. The partial answer has already connected the jobs. This is separate from the intended single “Also checking” footer for the responsible manager.

**Recommendation** keep pending pairs out of cross-job notes until the office settles every member. src/core.js otherJobNotes filters heldForPick but does not filter pairHold. Test the partial, matched, distinct and Keep as is outcomes. Avoid promising that a name appears nowhere if a review footer is intentionally included.

[Decoded draft](pairjob.txt) · [Saved draft](pairjob.eml) · [Reproduction script](pairjob.js)

## Product decision · Changed drafts at Finish

I reproduced “Send it again” followed by “You have completed the process” after changing only the signature. Changing the report date also triggered the warning, which disappeared when the original date was restored. A recipient change correctly cleared the mark.

**Recommendation** count outstanding changed drafts on the last screen, list the affected managers and offer Review. Withhold Completed until each is resent or the office explicitly accepts the previous version. Tie acknowledgment to that exact draft and invalidate it after another edit. A different recipient must require a new handoff. Use the same comparison in Send and Finish. This is an open decision, separate from the release blocker.

[Closing evidence](more.txt) · [Recipient change](address.txt)

## Results against the five requested fixes

| Case | Verified result |
|---|---|
| Saved job rule | PASS. Rosa stayed on skip after Back and reload. Dana gained nine and the rule remained. Selecting a manager later ended the skip. [Evidence](existing.txt) |
| Shared email | PASS. Chris's saved draft omitted held Alex. The ordinary footer and other-job paths also excluded the manager conflict. [Draft checks](routes.txt) |
| Invalid addresses | PASS for the original cases. No cross-job reference or same-job merge. See 59-1 for a different issue across files. [Identity checks](identity.txt) |
| Partially answered pair | PASS for list membership. Both wait and the footer names the person once. Equal addresses join. Distinct addresses or Keep as is on both keep them apart. See 59-2 for another job. [Draft checks](exports.txt) |
| Deleted pick | PASS. Ada was absent before confirmation and present afterward for an active remaining row. Confirmation survived navigation until acknowledged. The rejected-row message identified the remaining status. [Active row](deleteActive.txt) · [Finished row](clash.txt) |

## Build and scope

All four supplied SHA-256 prefixes matched before and after. Core f816b3285d08, app 379eb508a707, export f813bab44af0, index 64af21c3dd81. Local working copy, Chrome headless on Windows, isolated synthetic data. The two developer CDP scripts initially failed to connect inside the sandbox and passed on retry with fresh profiles. No page errors were reported. Popup and clipboard outcomes were simulated. Downloaded drafts were decoded. Both date-change and assignment previews matched the embedded PNGs.

- [Automated suite, 118/118](tests.txt)
- [New browser suite, 20/20](section58-retry.txt) and [earlier suite, 9/9](recheck-round5-retry.txt)
- [420 analyses, 1,575 manager balances](audit.txt) across five supplied datasets and 100 seeded random files in four states. Arithmetic checks alone cannot establish correct authorization.
- [Preview](drafts.txt), [navigation](leave.txt), [saved history](office.txt), [blocked handoffs and retry](handoff.txt)

| 1 December 2026 | Stuck | Check | On track | Finished |
|---|---:|---:|---:|---:|
| Sample |29|0|11|4|
| Messy |16|4|3|1|
| Both 100-row exports, each |62|2|18|9|
| 30 without managers |18|0|9|3|

The native folder picker, actual delivery, physical clipboard, live site, other browsers, novice trials and full deferred Low backlog were not tested. Tracked evidence still shows 89 tests and the latest logs entry was 00:17. Refresh them after the final build. All review artifacts are under qa/round5/second/section59/. No implementation, project docs, tracked tests, commits or remote branches were changed.

Run node qa/round5/second/section59/ui.cjs newfile.js from the root, then repeat with controls.js and pairjob.js. These scripts use local Chrome and the installed Playwright runtime. Scratch profiles are excluded by the folder's local ignore file.
