# Submission checklist

Checked against [brief.md](../brief.md) on **13 Dec 2026, late evening (UTC+8)**. Status: **Done**, **Partial** or **Missing**. This replaces the 13 Dec 10:05 version.

## Current build (sha256, first 12 characters)

| File | Hash | Last changed |
|---|---|---|
| `src/core.js` | `c48bf2dadc91` | 13 Dec 22:34 (§34) |
| `src/app.js` | `e79447996b32` | 13 Dec 22:35 (§34) |
| `src/export.js` | `3b7f171f46ab` | 13 Dec 01:26 (QA fixes, §25) |
| `index.html` | `6c329d2e2946` | 13 Dec 22:35 |
| `package.json` | `e87b790bf81e` | 13 Dec 10:59 |
| `tests/core.test.js` | `b13517cd474e` | 13 Dec 20:39 |
| `tests/qa-regressions.test.js` | `546a3d33ed88` | 13 Dec 20:39 |
| `tests/export.test.js` | `ce0b1a317023` | 12 Dec 21:46 |
| `tests/qa-round3-fixes.test.js` | `0b95bb640f8c` | 13 Dec 11:14 |
| `tests/attention.test.js` | `1ca2ab4295a2` | 13 Dec 22:35 |

This is the build in the last git commit (`7024d87`, 13 Dec 22:37). `npm test`: **81 of 81 pass** (documentation agent, 13 Dec, late evening).

## Against the brief

| Brief asks for | Status | Where / what's left |
|---|---|---|
| Working tool | Done | `index.html` + `src/`. Open issues: [KNOWN-LIMITATIONS.md](KNOWN-LIMITATIONS.md) §3, all Medium or Low. |
| Repository link **or** zip | Done, **needs rebuilding** | Local git repository in the project folder, and `CandidateTracker-submission.zip` next to it (13 Dec 22:37). The documentation changes made after that are not in it yet. |
| README that says how to run it | Done | [README.md](../README.md), updated 13 Dec late evening (81 tests, Chrome-only testing, dated evidence table). |
| Definition of done, written before building | Done | [rules.md](../rules.md), [done.md](../done.md). Changes since then: [decisions.md](../decisions.md), 49 decisions. |
| Questions for the customer | Done | decisions.md, "Questions for the customer" (6). None answered. |
| Evidence: test output | Done | [evidence/test-output.txt](../evidence/test-output.txt) (13 Dec 22:37). **Re-run as the last step before zipping.** |
| Evidence: screenshots, normal and messy input | Done | [evidence/](../evidence/) (development agent; the README table gives each picture's date, since older ones show old names) and `qa/round*/browser/shots/` (QA). All in Chrome. |
| Evidence: independent testing | **Partial** | Three QA rounds plus re-checks, up to the 13 Dec 01:33 build: [qa/TEST-PLAN.md](../qa/TEST-PLAN.md), [ROUND2-REPORT.md](../qa/round2/ROUND2-REPORT.md), [ROUND3-REPORT.md](../qa/round3/ROUND3-REPORT.md), [after-dashboard/SUMMARY.md](../qa/round3/after-dashboard/SUMMARY.md). **Gap:** CHANGELOG §26–34 hasn't been independently tested. |
| Raw, unedited agent session logs | Done, **needs re-copying** | [logs/](../logs/): development, QA and documentation agents. The copies were taken at 15:52 (QA, documentation) and 22:37 (development); later work is not in them. |
| Half-page note: what next, what to reuse | **Drafted** | [NOTE-DRAFT.md](NOTE-DRAFT.md). Needs your review. |
| Decisions and reasons | Done | [DECISION-LOG.md](DECISION-LOG.md) (who decided, and why) and decisions.md. Two reasons missing: 24 and P11 (section H). |
| Known limitations disclosed | Done | [KNOWN-LIMITATIONS.md](KNOWN-LIMITATIONS.md) |
| Change history | Done | [CHANGELOG.md](../CHANGELOG.md), §0–34 |

## Before you submit

1. **QA round 4** on CHANGELOG §26–34, then any fixes you choose.
2. **Decide on decision 47's side effect** (QA acceptance R-03 and R-04 now fail by design).
3. **Optional:** add your reasons for decision-log items 24 and P11.
4. **Optional:** open one ready-email file in Outlook desktop, and try the Gmail guide once on a real screen.
5. **Last, in this order** (the development agent's job, as agreed 13 Dec): re-copy the three session logs into `logs/`, re-run `npm test` into `evidence/test-output.txt`, commit, and rebuild the zip.

## Personal data

Each session log contains your personal email address several times; it was added automatically as session context. On 13 Dec you chose to submit the logs as they are (DECISION-LOG P14).

## Housekeeping (done 13 Dec, late evening)

- Deleted `docs/SUGGESTED-EDITS-NEXT-STEP.md`: two of its edits were applied, and you dropped the rest (decisions.md, "Assessment Completed wording").
- Kept `docs/CHANGES-FOR-QA-ROUND3.md` as a record, because QA's round 3 report uses it to say which build was tested. Its build hashes are out of date, and it says so.
- decisions.md: decision 12 moved back into number order; older decisions now point to the ones that replaced them.
