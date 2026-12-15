# Independent second QA | Changelog §58 and decision 75

15 December 2026 · **FAIL — hold the public push and submission.**

All 112 automated tests and all nine developer browser checks passed. The original cases improved, but three related paths still route or link candidate information incorrectly. Each was reproduced in a saved synthetic draft. No emails were transmitted.

## High priority findings

### 1. A saved job rule still overrides an explicit skip

**Reproduce** with sample.csv at 1 Dec. Leave remembering enabled, set every Electrician to Dana Wu and save. Go Back, set Rosa Smith to Skip, save and open Dana's draft. Repeat after reloading and uploading the sample with the saved rule.

**Observed** the individual and group selectors clear, but Dana gains all ten. Rosa appears in the saved draft. Without the previous save Dana gains nine and Rosa is excluded. Expected an explicit skip to win in both cases.

**Fix** in src/app.js saveManagerPicks around 2948–2959 and src/core.js assignManager around 1680. Distinguish explicit skip from no choice. Apply that override before falling back to jobDefaults and preserve it on re-render. Define whether breaking unanimity also retires the future rule. Test the two-save sequence and an existing rule from a previous week.

[Fresh rule](picks.txt) · [Back and reload](existing.txt) · [Draft](existing.eml)

### 2. A shared-address note can name a held candidate

**Reproduce** with Alex Lee, Tech, alex@example.com under Dana Wu and Mike Torres on conflicting rows. Add Bob with that same job and address under Chris. Leave Alex unresolved.

**Observed** the summary says Alex is in no email. Chris's saved draft for Bob names Alex Lee in “Shares the email …”. The ordinary footer and other-job cases now exclude the held application correctly. Decision 75 also requires exclusion from this note.

**Fix** build shared-address notes from eligible records after resolving holds. src/core.js around 866–878 currently embeds names before heldForPick is determined. Filter the referenced applications, including after the office makes a pick. Assert all manager outputs, including notes, plain text, image and PDF.

[Core comparison](identity.txt) · [Draft](common.eml)

### 3. Invalid addresses still link people with matching names

**Reproduce** with two overdue Alex Lee rows using not-an-email, Tech under Dana and Driver under Mike. Each draft describes the other job, manager and status. In a second test using the same job and manager, an Offer Sent on 1 Nov and a Rejected row on 20 Nov became one closed application. There is insufficient identifying information to safely infer one person.

**Expected** decision 75 excludes invalid email from identity matching. The original different-name example now passes.

**Fix** validate an address once before using it for any identity key. Keep invalid values for correction, give unresolved records distinct row keys, and require office review for possible duplicates. Cover application grouping, saved assignments and the byPerson and people indexes in src/core.js around 858–878, 971–994 and 1233. Test same name with different jobs and same job with conflicting outcomes.

[Grouped rows and drafts](identity.txt) · [Draft](invalid.eml) · [Browser output for findings 1–3](routes.txt)

## Recheck of the other changes

| Area | Result and evidence |
|---|---|
| Deleted pick | PASS for the decision 75 note. The new state is accurate, no undefined line, note survives Back and Finish later, and confirmation dismisses it. [Closed](clash.txt) · [Active](deleteActive.txt) |
| Missing-email pair | PARTIAL. Both blank produce one footer name. Equal answers merge. With one answer, the unanswered row stays in review, but the answered row enters the manager list. The same name appears in the list and footer. Decision 75 says both stay with the office until settled. Keep the entire pair under review until both are resolved or explicitly separated. [Draft text](exports.txt) · [Two managers](identity.txt) |
| Recipient | PASS. Changing only the address resets 1 of 1 to 0 of 1. Date and signature changes show Send it again. [Address](address.txt) · [Wording](more.txt) |
| Decision 72 | PASS. Details needed subject, nameless record identified by email, office can fill the missing address, corrected candidate remains on track. [Saved email text](exports.txt) · [Core](decisions.txt) · [Office entry](more.txt) |
| Earlier fixes | Date change after Continue refreshed the draft. Embedded PNG matched preview. Saved history, typed values, invalid-date blocking, blocked webmail, refused copy, retry and closing warnings passed on tested paths. [Preview](drafts.txt) · [History](office.txt) · [Navigation](leave.txt) · [Send](handoff.txt) |

### Two workflow decisions to clarify

- **Deleted pick.** rules.md §3 says the candidate is held again. Decision 75 specifies a persistent note. In Chrome, deleting the selected Mike row put Ada in Dana's next preview before “That is right” was clicked. The toast still promises another question. Recommend holding reassignment until confirmation and aligning the rule, toast and implementation. [Evidence](deleteActive.txt)
- **Changed draft.** The warning appears as requested, yet a changed signature still leaves 1 of 1 sent and Finish says completed. Recommend carrying the warning to the final screen or requiring resend or explicit acknowledgment. [Evidence](more.txt)

## Test record

Four working-copy SHA-256 prefixes matched before and after. Core 21d1170c497e, app c2fa018f69c6, export f813bab44af0, index 64af21c3dd81. Local headless Chrome with fresh profiles and synthetic data. External mail was blocked. Clipboard and popup outcomes were simulated. Screens and actual downloaded EML parts were inspected. The developer CDP suite initially failed to connect in the sandbox and passed using a fresh profile on retry. No page errors reported.

[112 tests](tests.txt) · [9 browser checks](developer-retry.txt) · [420 analyses and 1,575 manager balances](audit.txt). The accounting tests cover five supplied files and 100 seeded files over four states. Arithmetic cannot verify manager authorization.

| 1 Dec 2026, no answers | Stuck | Check | On track | Finished |
|---|---:|---:|---:|---:|
| Sample |29|0|11|4|
| Messy |16|4|3|1|
| Each 100-row export |62|2|18|9|
| 30 without managers |18|0|9|3|

**Submission status.** done.md criterion 6 fails. Criterion 4 needs resolution of identity handling despite balanced totals. Criteria 1, 7 and 8 still require a real novice trial. The tracked test evidence shows 89 and the latest logs entry is 00:17. Refresh with the final build. Native folder selection, actual delivery, physical clipboard, other browsers, live deployment and remaining deferred Low items were outside this targeted run.

Reproduce from the root with node qa/round5/second/section58/ui.cjs routes.js and node qa/round5/second/section58/identity.cjs. Other browser cases use the same runner and the matching .js filename. The three named .eml files are test artifacts. Developer scratch profiles are local only and should be excluded from submission.
