# QA2 targeted review | Changelog §60 · Decision 77

15 December 2026 · **PASS for the targeted build.** Close 59-1 and 59-2. The changed-email workflow passed. No new release blocker was reproduced in scope. Proceed to submission preparation.

## What was verified

| Requirement | Result and evidence |
|---|---|
| 59-1 · File isolation | PASS. Both Start again and direct replacement cleared row-based choices for blank and invalid addresses. Ada's new Driver application stayed unassigned. Dana's saved email contained only Bob. Reload, row and name controls passed. Valid-address choices and job rules persisted. [Controls](controls.txt) · [Decoded output](newfile.txt) · [Image](newfile.png) |
| 59-2 · Pending pairs | PASS. Both Tech rows stayed under office review after one address was entered. Chris's saved draft contained Alex's Driver application alone, with no Tech or Dana reference. [Decoded output](pairjob.txt) · [Image](pairjob.png) |
| Changed drafts | PASS. A date or signature change removed the draft from the sent count. Finish displayed the affected manager and Review. Start again required confirmation. Accepting settled the current version only. A subsequent change reopened review. Resending settled the new version. A changed recipient required a fresh handoff. [Version test](confirmVersion.txt) · [Address](address.txt) · [Wording](more.txt) |
| Independent two-manager case | PASS. A changed draft and an unsent draft produced 0/2. After both were settled the result was 2/2. A second date change reopened both. Accepting one left 1/2 and Almost done. Resending the other restored All done. [Evidence](mixed.txt) |

For 59-1 and 59-2 I decoded saved EML files, checked inclusion and exclusion in plain text and PDF text, checked HTML for excluded references and visually reviewed both embedded PNGs. [Checks](mime.txt) · [Dana draft](newfile.eml) · [Chris draft](pairjob.eml).

## Test record

Local Windows build. SHA-256 prefixes before and after matched the supplied values for core b979b3d376ce, app bb295ffad90b, export f813bab44af0 and index 64af21c3dd81.

- [Automated tests](tests.txt) passed 119/119 with zero skipped.
- Developer Chrome checks passed [29/29](section59-retry.txt), [20/20](section58-retry.txt) and [10/10](recheck-round5-retry.txt). The sandbox initially blocked the local browser connection. Fresh-profile retries outside the sandbox ran to completion with no page errors.
- [Accounting](audit.txt) passed 420 analyses and 1,575 manager balances across five supplied files and 100 seeded random files in four states. These checks establish arithmetic consistency. Separate browser tests checked recipients.
- Independent probes also covered [saved job rules](routes.txt), [date and preview consistency](drafts.txt), [deleted choices](deleteActive.txt), [unsaved edits](leave.txt) and [failed handoffs](handoff.txt).

| 1 Dec 2026, no answers | Stuck | Check | On track | Finished |
|---|---:|---:|---:|---:|
| Sample |29|0|11|4|
| Messy |16|4|3|1|
| Both 100-row exports, each |62|2|18|9|
| 30 without managers |18|0|9|3|

## Submission preparation

Refresh evidence/test-output.txt (still 89 tests) and the redacted logs (latest workspace entry 15 Dec at 00:17). Complete the real first-time user trial, guide check and recording for done.md 1, 7 and 8. The targeted pass does not certify the native folder picker, real email delivery, other browsers, the deployed site or every deferred Low item. The tests used synthetic records, local headless Chrome, simulated popup and clipboard outcomes and real local draft downloads. No email was sent.

QA files stayed under qa/round5/second/section60/. Run node qa/round5/second/section60/ui.cjs with newfile.js, pairjob.js, mixed.js or confirmVersion.js as the final argument to repeat those cases. This review changed no application code, project documentation or tracked tests and made no commit or push.
