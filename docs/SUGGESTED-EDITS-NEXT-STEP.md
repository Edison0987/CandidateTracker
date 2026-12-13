# Suggested edits: next-step wording

**For:** the development agent, to apply. The product owner approved writing these up on 12 Dec 2026.
**Prepared:** 20:53 (UTC+8), by the documentation agent, against `README.md` (last saved 20:21), `src/core.js` (20:20) and `decisions.md` (20:21). If those files have changed since, re-check the "current text" before applying.

The tool picks the next step from the candidate's status alone (`DEFAULT_RULES` in `src/core.js`). Three places disagree with each other or with [rules.md](../rules.md) §1, which is the original, written before building.

---

> **Status, 13 Dec ~10:05:** Edits **1a and 1b have been applied** to the README by the documentation agent; they only bring the README in line with decisions 19 and 21, which were already in the code. **Edits 1c, 2 and 3 are still waiting for the development agent.** They change what the tool says, plus one test.

## Edit 1: the README table is out of date (documentation only)

`README.md`, the table under "What counts as stuck" (lines 48–54).

**a. Interview Scheduled (line 52).** It still has the wording that decision 21 removed, because the export has no interview date.

| | Text |
|---|---|
| Current | `\| Interview Scheduled \| 7 days \| Confirm the interview happened; record the outcome \|` |
| Suggested | `\| Interview Scheduled \| 7 days \| Check the interview date; if it has passed, record the outcome \|` |

**b. Finished statuses (line 54).** Only Rejected is listed, but Rejected, Hired and Withdrawn count as finished (decision 19; README line 75 already says so).

| | Text |
|---|---|
| Current | `\| Rejected \| never \| (finished, not followed up) \|` |
| Suggested | `\| Rejected, Hired, Withdrawn (and any you add in Settings) \| never \| (finished, not followed up) \|` |

**c. Assessment Completed (line 48).** Update this only if Edit 2 is applied, so the README matches the code:

| | Text |
|---|---|
| Current | `\| Assessment Completed \| 2 days \| Review results and call the candidate \|` |
| Suggested | `\| Assessment Completed \| 2 days \| Review results; call the candidate if nobody has yet \|` |

## Edit 2: Assessment Completed assumes nobody has called (changes behaviour)

rules.md §1 says: *"Review assessment results, **verify whether contact has occurred**, and follow up if necessary."* The code dropped the "verify" part:

| `src/core.js` | Current (lines 43–44) | Suggested |
|---|---|---|
| `action` (page) | `'Review the assessment results and call the candidate.'` | `'Review the assessment results and check whether anyone has called the candidate; if not, call them.'` |
| `short` (email "Next step" column) | `'Review results and call'` | `'Review results; call if not done'` |

**Why:** the export has no call log, so "nobody called" is a guess. Decision 21 fixed the same kind of overclaim for Send Assessment and Interview Scheduled. This one was missed. Leave the `reason` on line 42 ("Finished the assessment, no next step recorded") as it is: it states only what the record shows.

**This breaks one test, which must be updated in the same change:** `tests/core.test.js:479` matches `| Review results and call\n`. Change it to `| Review results; call if not done\n`. Run `npm test` afterwards; there should still be 52 tests, all passing.

**Check:** the email table's "Next step" column on narrow screens. The new short text is 9 characters longer.

## Edit 3: record it in decisions.md

Add after the last decision. When this was written that was 26; by 13 Dec 10:00 decisions 27–35 had been used, so this one is **36**. Use the next free number.

| # | Topic | Decision | Change from rules.md? |
|---|---|---|---|
| 36 | Next-step wording for Assessment Completed | The step says to check whether anyone has called before calling, as rules.md §1 says. The export has no call log, so the tool can't know whether a call happened. | Restores rules.md §1 wording |

Also add a line to CHANGELOG.md in the current section, for example: "Assessment Completed's next step no longer assumes nobody has called (rules.md §1); README table brought in line with decisions 19 and 21."

---

## Not an edit: a decision for the product owner

**Candidates in "Needs a human check" get no next step.** These are candidates with a missing or old date, disagreeing rows, an unknown status or a damaged row. They aren't in the managers' main lists, and the email has only one line saying their record is being checked. That's deliberate (decision 11): the office manager deals with them first. But if she uses "Finish later" and sends anyway, a hiring manager could miss a candidate who is really overdue.

Options:
1. **Keep it as it is.** This is the current design.
2. **Give each one a next step for the office manager** on the page (for example "Add the status date in Discovered"). The reason text already exists; this would only add an action.
3. **Put them in the hiring manager's email** with the next step "Check the record with the office manager". QA's round 2 finding N11 raised a similar question for dates that may have been misread.

No change should be made until the product owner chooses.
