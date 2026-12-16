# Submission checklist: Pulse

> **Updated 16 Dec, 14:50.** Pulse is online: <https://edison0987.github.io/Pulse/>. The old `CandidateTracker` live link no longer works.

Checked against [brief.md](../brief.md) and Discovered's "What to submit" list on **16 Dec 2026, 14:50 (UTC+8)**. Status: **Done**, **Partial** or **Missing**.

## Current build (sha256, first 12 characters)

| File | Hash | Last changed |
|---|---|---|
| `src/core.js` | `d3a4e7c4d662` | 15 Dec 22:29 (§62, name only) |
| `src/app.js` | `ff3df205bfdd` | 16 Dec (§66) |
| `src/export.js` | `070213dacd3b` | 15 Dec 22:29 (§62, name in the PDF's file details) |
| `index.html` | `eb24b9421bdc` | 16 Dec 14:23 (§66) |
| `package.json` | `35a4764acf0c` | 15 Dec 22:29 (§62, name) |
| `rules.md` | `828f8874c649` | 15 Dec 21:57 (sections 3, 4, 5 and 7) |
| `tests/core.test.js` | `4c627914c2b8` | 15 Dec 17:09 (§51) |
| `tests/qa-regressions.test.js` | `2ed42d6471f8` | 15 Dec 17:09 (§51) |
| `tests/export.test.js` | `3ec95141a547` | 15 Dec 17:09 (§51) |
| `tests/attention.test.js` | `a78375fe0e4e` | 15 Dec 17:09 (§51) |
| `tests/qa-round3-fixes.test.js` | `0b95bb640f8c` | 13 Dec 11:14 |
| `tests/guesses.test.js` | `aee9f55e6afd` | 14 Dec 23:50 (§41) |
| `tests/undated.test.js` | `45ce2062ee15` | 15 Dec 17:09 (§51) |
| `tests/ask-manager.test.js` | `f0e95e2ec9ff` | 15 Dec 20:26 (§57) |
| `tests/qa-round5-fixes.test.js` | `ceff61c8d414` | 15 Dec 21:52 (§60, new) |

This build is commit `8896cd6` (16 Dec 14:41). It is on GitHub, and the live tool files match this table. `npm test`: **119 of 119 pass**, and the five browser scripts in `tests/browser/` pass **109 of 109 checks** (documentation agent, 16 Dec, 14:48, on this build).

**What QA approved:** the second QA agent passed exactly this build on 16 Dec ([review](../qa/round5/second/section66/REVIEW.md)), with one Low finding, listed in [KNOWN-LIMITATIONS.md](KNOWN-LIMITATIONS.md) §3.

## Against "What to submit"

| Discovered asks for | Status | Where / what's left |
|---|---|---|
| Repository link **or** zip, with the code | Done | <https://github.com/Edison0987/Pulse> (public). Live tool: <https://edison0987.github.io/Pulse/>. **Send the link, not the zip:** `CandidateTracker-submission.zip` is about 136 MB, too big for most email. |
| README that says how to run it | Done | [README.md](../README.md): the live link, the test files, and `npm test`. Also [HOW-TO-RUN.md](../HOW-TO-RUN.md) (one page) and [How-to-run-Pulse.docx](How-to-run-Pulse.docx) (with screenshots). The tool is opened online only. All three were updated on 16 Dec for everything up to §66; the Word guide has new screenshots. |
| Definition of done, written before building | Done, but changed | [rules.md](../rules.md) (11 Dec, 23:51; sections 3, 4, 5 and 7 updated on 15 Dec, decisions 64 and 70–77). [done.md](../done.md) was **replaced on 14 Dec** by your revised definition (10 targets for the next version); the originals of both from before building are in the git history ([commit 5bc093d](https://github.com/Edison0987/Pulse/tree/5bc093d)). Changes since then, with reasons: [decisions.md](../decisions.md), 80 decisions. |
| Questions for the customer | Done | decisions.md, "Questions for the customer" (6). |
| Evidence: test output | Done | [evidence/test-output.txt](../evidence/test-output.txt): 119 of 119, 16 Dec, on the current build. |
| Evidence: screenshots or a screen recording, normal and messy input | Done | [evidence/pulse/](../evidence/pulse/) has 23 screenshots of the current version. Recordings (Loom): 3 of Pulse (16 Dec: a timed run on the sample, a timed run on a messy file on a MacBook, and the settings) and 13 of version 1 (13 and 14 Dec). **The links are only in the submission email,** because some recordings show private details. The owner's test files are in [data/owner-tests/](../data/owner-tests/). |
| Evidence: independent testing | Done | QA rounds 1–5 in [qa/](../qa/). Round 5 (§36–56) was run by two QA agents; the second rechecked the fixes (§57–59) and passed §60. It also passed the renamed build (§62) and, on 16 Dec, the grouped Please check screen (§64, §66). |
| Raw agent session logs, unedited | Done, **with edits to disclose** | [logs/](../logs/): development (two sessions), two QA agents and documentation. Hidden for privacy: your email address, your Codex account ids, and a list of commands from your other projects ([logs/README.md](../logs/README.md), DECISION-LOG P20 and P28). The brief says "do not clean them up", so **say so in the submission email** (the draft does). **Re-copy at the end**: the copies are from 16 Dec, about 14:40, and this documentation session has continued since. |
| Half-page note | Done, needs your read-through | [NOTE-DRAFT.md](NOTE-DRAFT.md), about 265 words. Paste it into the email, or attach it. |
| Setup video (5–10 min) and links | Done | "My Setup" parts 1 and 2 (Loom, 14 Dec, 5.6 minutes together). Both links open and are in the email draft. They were recorded before the second QA agent (Codex) joined on 15 Dec; the email text covers that. |
| Answers to the five setup questions, in the email | **Drafted** | In the submission email draft (outside the repository, next to the zip). |
| Decisions and reasons, known limitations, change history | Done | [DECISION-LOG.md](DECISION-LOG.md), [KNOWN-LIMITATIONS.md](KNOWN-LIMITATIONS.md), [CHANGELOG.md](../CHANGELOG.md) §0–66 |

## Before you submit

1. **Freeze the build.** QA tests one version; any change after that needs another docs update and a re-check.
2. **QA: done.** QA2 passed this build on 16 Dec ([review](../qa/round5/second/section66/REVIEW.md)).
3. **Decide about what §43 hid** ([KNOWN-LIMITATIONS.md](KNOWN-LIMITATIONS.md) §2): Copy as text, Copy subject, the .txt and .csv downloads, the Everything in the file table, and reopening the upload log can no longer be reached. Keep them hidden, or ask for a way back to them. (The four questions from §41 and §55 were answered on 15 Dec: decisions 70–73.)
4. **A first-time user:** have someone who has never used the tool do one file with only the one-page guide, and time it ([done.md](../done.md) 1, 7 and 8).
5. **Recordings: done** (16 Dec). Keep the links out of the public documents unless the private details in the videos are blurred.
6. **Last, in this order** (development agent): commit the documentation changes of 16 Dec, re-copy the session logs into `logs/` **with every privacy edit listed in [logs/README.md](../logs/README.md)**. **Keep the documentation agent's log (`abed3468`) as copied on 16 Dec at 14:40:** later parts contain pictures from the recordings with private details, which blanking text does not remove. Then check that no file contains your email, commit, push (`master:main` only), open the live page once, and rebuild the zip. The tool itself is already pushed and live.
7. **Send the email.** The Drive copies of the README and the definition of done are older than the repository: update them, or point to GitHub.

## Personal data

The repository is public. Commits use your GitHub name with GitHub's private noreply address, and the logs have your email blanked. QA round 5 found the email in two leftover Git references on this computer (a backup and a tool checkpoint). A normal push doesn't send them; `git push --mirror` or `--all` might, so never use those. A backup of the old, unblanked history is kept outside the repository: never push or attach it.

## Housekeeping

- `docs/CHANGES-FOR-QA-ROUND3.md` is kept as a record: QA's round 3 report uses it to say which build was tested. Its build hashes are out of date, and it says so.
- `docs/CHANGES-FOR-QA-ROUND5.md` is kept as a record too: the list both QA agents used for round 5. Its fingerprints are for the §56 build, and it says so.
- `docs/SUGGESTED-EDITS-NEXT-STEP.md` was deleted on 13 Dec (applied or dropped).
