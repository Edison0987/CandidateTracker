# Submission checklist

Checked against [brief.md](../brief.md) on **13 Dec 2026, about 10:05 (UTC+8)**. Status: **Done**, **Partial** or **Missing**. This replaces the 12 Dec 16:32 version.

## Current build (sha256, first 12 characters)

| File | Hash | Last changed |
|---|---|---|
| `src/core.js` | `22ff63473eb7` | 13 Dec 01:27 (QA fixes, §25) |
| `src/app.js` | `d98ddacc617c` | 13 Dec 01:33 (summary boxes, §24) |
| `src/export.js` | `3b7f171f46ab` | 13 Dec 01:26 (QA fixes, §25) |
| `index.html` | `2e4abce6e158` | 13 Dec 01:33 |
| `package.json` | `e097cfc33919` | 13 Dec 01:27 |
| `tests/core.test.js` | `aff0b0908cbb` | 13 Dec 01:25 |
| `tests/qa-regressions.test.js` | `f275f5f2bfca` | 12 Dec 17:35 |
| `tests/export.test.js` | `ce0b1a317023` | 12 Dec 21:46 |
| `tests/qa-round3-fixes.test.js` | `8eabb89ba783` | 13 Dec 01:27 |

These match QA's re-check in [qa/round3/after-dashboard/SUMMARY.md](../qa/round3/after-dashboard/SUMMARY.md). `npm test`: **64 of 64 pass** (I ran it at about 10:00).

## Against the brief

| Brief asks for | Status | Where / what's left |
|---|---|---|
| Working tool | Done | `index.html` + `src/`. Open issues: [KNOWN-LIMITATIONS.md](KNOWN-LIMITATIONS.md) §3, all Medium or Low. |
| Repository link **or** zip | **Missing** | Still no git repository and no zip. |
| README that says how to run it | Done | [README.md](../README.md), updated 13 Dec for 64 tests and the round 3 fixes. |
| Definition of done, written before building | Done | [rules.md](../rules.md), [done.md](../done.md). Changes since then: [decisions.md](../decisions.md), 35 decisions. |
| Questions for the customer | Done | decisions.md, "Questions for the customer" (6). None answered. |
| Evidence: test output | Done | [evidence/test-output.txt](../evidence/test-output.txt) shows 64 tests (13 Dec 01:34). **Re-run as the last step before zipping.** |
| Evidence: screenshots, normal and messy input | Done | [evidence/](../evidence/) (developer) and `qa/round*/browser/shots/` (QA). All in headless Chrome. |
| Evidence: independent testing | **Partial** | Three QA rounds: [qa/TEST-PLAN.md](../qa/TEST-PLAN.md), [ROUND2-REPORT.md](../qa/round2/ROUND2-REPORT.md), [ROUND3-REPORT.md](../qa/round3/ROUND3-REPORT.md), plus re-checks after the fixes. **Gaps:** no real email sent or opened in an email app; only Chrome tested; the QA-written fixes (§25) haven't been reviewed by anyone else. |
| Raw, unedited agent session logs | **Missing** | Not in the folder yet. See "Session logs" below. |
| Half-page note: what next, what to reuse | **Drafted** | [NOTE-DRAFT.md](NOTE-DRAFT.md). Needs your review. |
| Decisions and reasons | Done | [DECISION-LOG.md](DECISION-LOG.md) (who decided, and why) and decisions.md. **Three items need your input:** reasons for 18b and 18c, and confirming decisions 34 and 35 (QA's choices). |
| Known limitations disclosed | Done | [KNOWN-LIMITATIONS.md](KNOWN-LIMITATIONS.md) |
| Change history | Done | [CHANGELOG.md](../CHANGELOG.md), §0–25 |

## Before you submit

1. **Have a person test the email once.** Open a ready-email file in Outlook desktop, and paste a picture email into Gmail. Until then, the README describes these as how they *should* work, and KNOWN-LIMITATIONS says they're untested.
2. **Confirm or reverse QA's two choices.**
   - **R3-1:** managers with only finished candidates get no email.
   - **R3-2:** the PDF drops accents rather than printing "?".
3. **Decide whether the development agent should review the QA-written fixes** (CHANGELOG §25) before submission.
4. **Apply or drop** [SUGGESTED-EDITS-NEXT-STEP.md](SUGGESTED-EDITS-NEXT-STEP.md) edits 1c, 2 and 3. Edits 1a and 1b are applied.
5. **Answer the open questions in the logs:**
   - N7 (name typos), N11 (who sees "check the date"), N4/N5 (the day-first rule).
   - Whether to rename the "Needs a human check" and "No hiring manager" sidebar items.
   - Whether to let the fix window correct old and future dates and unknown statuses.
6. **Create the repository or zip, add the session logs, re-run `npm test`, and refresh `evidence/test-output.txt`**, in that order.

## Session logs

Stored at `C:\Users\My PC\.claude\projects\c--Users-My-PC-CandidateTracker\`:

| File | Session |
|---|---|
| `da484f21-….jsonl` (30.9 MB) | Development agent: the main build, 11 Dec 23:59 onwards |
| `97728997-….jsonl` (7.3 MB) | Independent QA agent: rounds 1–3, and the round 3 fixes |
| `abed3468-….jsonl` (2.9 MB) | Documentation agent |

**Personal data:** each log contains your personal email address, 4–6 times. It was added automatically as session context. The brief says not to clean the logs up, so either submit them as they are or ask Discovered first.

## Housekeeping

- decisions.md still lists decision 12 last, after 35. This is cosmetic.
- `docs/CHANGES-FOR-QA-ROUND3.md` is now a record only; its build hashes are out of date, and it says so.
