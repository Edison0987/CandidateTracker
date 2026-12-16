# Pulse QA2 | Grouped Please check | 16 December 2026

**Hold sign-off on decision 80.** Two Medium issues and one Low layout issue. No incorrect recipient observed in these checks.

Local build 9f680e8, sections 64–65. SHA-256 prefixes matched before and after testing.

| File | Prefix |
| --- | --- |
| src/core.js | d3a4e7c4d662 |
| src/app.js | 108d014042e2 |
| src/export.js | 070213dacd3b |
| index.html | 291ff3d688bf |

## 1. Medium | Missing email hides other problems

Use 1 Dec 2026 as report date. Add Max with no email, Tech, Dana Wu, Offer Sent, 3 Jan 2027, blank score. Select “I'll fill it in now” for both the unclear date and missing email. Only the email group appears. Leave email blank and continue. Dana's saved draft requests both the correct date and the email. The office never had a date field. See [Max's run](max.txt), [screen](max.png) and [draft](max.eml).

Also reproduced with an invalid assessment score, a date over a year old and an unknown status. With Dan, blank email and On Hold, even the red office-only status group is absent. Fix it returns to email. Saving an address or choosing Keep as is finally exposes the status. See [overlap](overlap.txt) and [Dan](unknown.txt).

Review src/app.js around 1580–1584, attentionFix and showCheckStep. The attention category excludes candidates already being asked about details. Build a list of independent issues per application, deduplicate by field, show office-only groups first and count each application once. Preserve whole-row Keep and Remove. Defer only issues that actually depend on another answer.

Retest Max by correcting only the date. Dana should be asked only for the missing email. Dan should have an actionable red status group on the first screen. Add automated cases for all four combinations.

## 2. Medium | Search hides the error blocking Save

On the sample at 1 Dec 2026, choose to fill dates. Enter 25 Dec 2026 in the first date, search for Quinn and save. Save stops with a message about a red row. No invalid row is visible. Clearing search manually reveals it. See [screen](filtered.png) and [run](errors.txt).

In saveCheckParts around src/app.js 3018–3027, reveal the first invalid entry even when filtered, expand its group, scroll to it and focus the field. Name the candidate and field in the warning. Retest with a folded group and an active search. Other entries should survive.

## 3. Low | Narrow screens separate the name from the input

At 420 × 800 the 669 px table has 340 px of visible width. Users must scroll sideways to reach the answer field and lose sight of the candidate. See [narrow screen](scroll420.png), [desktop](owner1280.png) and [measurements](layout.txt). Stack the field under the name on narrow screens or keep the candidate name visible while scrolling.

## Checks passed and scope

- [119/119 automated tests](tests.txt) and [22/22 grouped browser checks](groups-retry.txt), no page errors in that browser suite.
- Owner file at 16 Dec showed 18 candidates across six groups. Standalone office-only problems came first. Search reopened folded groups. Filtered bulk fill respected visible blanks and retained manual entries after Back.
- [Multiple groups](combined.txt) saved dates, statuses, identity and a subsequent score correction into the expected draft. [Linked controls](linked.txt) applied Keep and Remove to the whole record.
- Local Chrome, project fixtures and synthetic cases only. Saved drafts inspected locally. No real mail delivery, native folder picker, hosted build or other browsers tested. No product or documentation edits.
