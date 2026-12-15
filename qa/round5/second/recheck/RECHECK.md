# Second QA | Round 5 fixes, changelog §57 | 15 Dec 2026

**FAIL — hold the public push and submission.** The original single-pick case and stale preview passed. Other paths still send the wrong information into drafts. No email was transmitted.

Local working copy, SHA-256 first 12 characters unchanged before and after testing. Core bb4494ac7388, app 4b90bd4c5d49, export f813bab44af0, index 64af21c3dd81. Chrome headless on Windows, synthetic data, fresh profiles, report date 1 Dec 2026 unless stated. Testing followed decisions 70–74. Round 5's earlier hash list describes the previous build.

## Fix these before release

1. **High | R5-17 partial | Explicit skip overridden.** In sample.csv leave remembering checked. Set all Electricians to Dana Wu. Change Rosa Smith back to skip, save and inspect Dana's draft. All 10 move, the red bar disappears and a rule persists. Rosa is in the saved email. Expected nine moved and Rosa unassigned. The group selection still wins over individual blanks in src/app.js saveManagerPicks around 2920. Synchronize the group selector after individual edits and preserve explicit skips against current and remembered defaults. Require confirmation before saving a rule with exceptions. Test this again with an existing job rule. [Selection evidence](picks.txt) and [decoded draft](drafts.txt).
2. **High | Decision 71 partial | Held candidate disclosed.** Ada, Tech, same email, Offer Sent on 30 Nov under Dana and New candidate on 20 Nov under Mike. Include another Dana candidate. Skip without choosing. The summary promises no email inclusion, but Dana's preview and saved EML name Ada under “Also checking”. Decision 11 permits ordinary review notices. Decision 71 explicitly excludes these conflicts until picked. Filter unresolved manager conflicts from every manager-facing surface before grouping, including the footer and other-job notes. Retain office accounting. Verify zero disclosures before picking, then inclusion only under the chosen manager. [Chrome](confirm.txt), [EML](exports.txt).
3. **High | R5-18 failed | Deleted choice silently closes application.** Ada rejected 1 Oct under Dana, active 1 Nov under Mike. Pick line 3, save, review rows and delete line 3. The message promises another question. Instead the summary has zero to check, one finished, “Please check ✓” and “Used line undefined”. src/app.js clears rowChoices near 736, but changeText still reads the deleted choice. Invalidate the history entry and require explicit confirmation of the remaining disposition even with one row left. Test active-to-finished and manager changes. [Evidence](clash.txt).
4. **High | R5-14 deferred by developer | Unrelated names in drafts.** Use two overdue Tech candidates with different names and managers, both with not-an-email. Each draft names the other manager's candidate in a shared-address note. Ignore invalid addresses for identity and cross-candidate links in src/core.js around 876. Assert that neither draft contains the unrelated name. [Evidence](decisions.txt).
5. **Medium | Decision 73 partial | Duplicate returns after partial entry.** In messy-100-records.csv type bea@example.com on line 81 alone. The other row leaves review and is delegated. An equivalent two-row browser test shows the same name once stuck and once on track. With neither filled, the review footer repeats the name twice. With both matching, one correct entry remains. Keep the pair in office review until resolved together or explicitly separated. Suppress duplicate footer entries. [Owner file](held.txt), [decoded emails](exports.txt).
6. **Medium | R5-7 deferred | Changed recipient still marked sent.** With one manager, complete Copy + PDF using a simulated successful clipboard. Finish later, change only the saved address from old@example.com to new@example.com, then Continue. The new recipient shows 1 of 1 sent. Invalidate the mark on recipient changes and flag changed draft content separately. [Address-only test](address.txt).

**Usability follow-up | Decision 72.** A single recent candidate missing email skips Please check. The subject says “No follow-ups needed” although the body requests an address. The on-track nameless example also lacks an email identifier in plain text. Offer a way to fill these details, show an identifying field, distinguish detail requests from overdue follow-ups and align the tour, rules and summary. See [Chrome](confirm.txt), [email](exports.txt) and [model](decisions.txt).

## Verified improvements

| Area | Result |
|---|---|
| R5-17 original | PASS. Selecting Rosa alone moved one, nine stayed unassigned, no default persisted. Explicit Set all and ten matching manual picks saved the rule. |
| R5-1 | PASS. Finish later, change 1 Dec to 10 Dec, Continue. Dana’s subject, text and picture show two candidates. Preview image matched the EML byte for byte. Threshold and signature changes refreshed too. See drafts.txt and settings.txt. |
| R5-2 | PASS under simulated clipboard refusal and blocked Gmail and Outlook web. Persistent alert, zero marked. Simulated successful Gmail retry marked one. See handoff.txt. |
| R5-3, R5-11 | PASS for skipped queue visibility. Messy names all four pending rows. Fix them reopens the four records. See office.txt and confirm.txt. |
| R5-4, R5-5 | PASS for tested paths. Lena’s 30 Nov date survived Back, Skip, Finish later and Esc. 3 Dec blocked exit. Ida’s saved Offer Sent remained in history on resume. See leave.txt and office.txt. |
| R5-6 | PASS for explicit pick. Summary names selected and alternative managers. See clash.txt for the subsequent deletion failure. |
| 70 | PASS for all nine date comparisons across Rejected, Hired and Withdrawn. Only a later active row reopened the application and prompted a note. |
| 72 | PASS for classification and requests. Missing or invalid email, name and out-of-range score stayed on track within the limit. Missing date or status stayed stuck. |
| 74 closing | PASS for tested wording. One unassigned and one office-only record gave two excluded. No outstanding candidates gave completed. The footer disclosure above contradicts the count in some cases. |

## Counts and readiness

npm test passed 108/108 in [tests.txt](tests.txt). [Accounting](audit.txt) balanced 420 analyses and 1,575 manager checks across five supplied files and 100 seeded random datasets in four states. This checks arithmetic, not recipient authorization. Both app flags enabled.

| File | Stuck | Check | On track | Finished |
|---|---:|---:|---:|---:|
| sample |29|0|11|4|
| messy |16|4|3|1|
| both 100-row exports, each |62|2|18|9|
| 30 without managers |18|0|9|3|

The old default counts for messy exports no longer apply under decisions 72–73.

**done.md** 2 and 3 passed on exercised paths. 4 and 6 fail on traceability and recipient handling. 5 passes the targeted preview retest. 9 passes execution, but evidence/test-output.txt still reports 89. 10 remains incomplete with logs last updated at 00:17. 1, 7 and 8 need human trials. Native folder picker, physical clipboard, real mail clients, live build, other browsers and a full rerun of deferred low items were not tested.

Browser probes run from the project root with node qa/round5/second/recheck/ui.cjs followed by a case filename such as clash.js. Logs are named after the case. Each run can replace same-named synthetic downloads. Run decisions.cjs and audit.cjs directly with Node. No application, source test, project documentation, branch or remote was changed.
