# Submission checklist: Pulse

> **Updated 15 Dec, 23:40,** for QA round 5 and its fixes (CHANGELOG §57–61) and the new name (§62; the tool was called Stuck Candidates).
>
> **The `/Pulse` links in all documents do not work yet.** They start working when the GitHub repository is renamed from `CandidateTracker` to `Pulse` (step 5 below).

Checked against [brief.md](../brief.md) and Discovered's "What to submit" list on **15 Dec 2026, evening (UTC+8)**. Status: **Done**, **Partial** or **Missing**. This replaces that morning's version.

## Current build (sha256, first 12 characters)

| File | Hash | Last changed |
|---|---|---|
| `src/core.js` | `d3a4e7c4d662` | 15 Dec 22:29 (§62, name only) |
| `src/app.js` | `6d57225f3696` | 15 Dec 22:29 (§62, name and suggested folder) |
| `src/export.js` | `070213dacd3b` | 15 Dec 22:29 (§62, name in the PDF's file details) |
| `index.html` | `1883a61bb2d6` | 15 Dec 22:29 (§62, name and logo) |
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

The last commit is `0984410` (15 Dec 00:17: §41 and §42), which is also on GitHub and the live page. **§43–62 are only on your computer**: not committed, not on GitHub, not on the live page. `npm test`: **119 of 119 pass**, and the three browser scripts in `tests/browser/` pass **59 of 59 checks** (documentation agent, 15 Dec, 23:35, on this build).

**What QA approved:** the second QA agent approved the build of §60 at 22:07 and then passed this renamed one ([review](../qa/round5/second/pulse/REVIEW.md)). It differs from it only in the name, the logo and browser-tab icon, the suggested folder name and code comments (compared file by file with the copy in the 22:17 zip).

## Against "What to submit"

| Discovered asks for | Status | Where / what's left |
|---|---|---|
| Repository link **or** zip, with the code | Done | <https://github.com/Edison0987/Pulse> (public). Live tool: <https://edison0987.github.io/Pulse/>. Zip: `CandidateTracker-submission.zip`, next to the project folder. **Rebuild and push once more at the end** (see below). |
| README that says how to run it | Done | [README.md](../README.md): the live link, the test files, and `npm test`. Also [HOW-TO-RUN.md](../HOW-TO-RUN.md) (one page) and [How-to-run-Pulse.docx](How-to-run-Pulse.docx) (with screenshots). The tool is opened online only. All three were updated on 15 Dec, 23:40, for everything up to §62; the Word guide has new screenshots. |
| Definition of done, written before building | Done, but changed | [rules.md](../rules.md) (11 Dec, 23:51; sections 3, 4, 5 and 7 updated on 15 Dec, decisions 64 and 70–77). [done.md](../done.md) was **replaced on 14 Dec** by your revised definition (10 targets for the next version); the originals of both from before building are in the git history ([commit 5bc093d](https://github.com/Edison0987/Pulse/tree/5bc093d)). Changes since then, with reasons: [decisions.md](../decisions.md), 78 decisions. |
| Questions for the customer | Done | decisions.md, "Questions for the customer" (6). |
| Evidence: test output | Done | [evidence/test-output.txt](../evidence/test-output.txt): 119 of 119, 15 Dec 22:08, before the rename. Re-run at the end so it shows the new name. |
| Evidence: screenshots or a screen recording, normal and messy input | Done, but **out of date** | [evidence/](../evidence/) (dated table in the README): every picture there was taken before §41–43, so none shows the 3-step window, the tour or the cut-down page. The current screens are in the Word guide (15 Dec, evening) and `qa/round*/browser/shots/` (QA). Plus 11 Loom recordings by the owner: general testing, messy file, emails checked against the raw data, and a MacBook (links in the README). The owner's test files are in [data/owner-tests/](../data/owner-tests/). |
| Evidence: independent testing | Done | QA rounds 1–5 in [qa/](../qa/). Round 5 (§36–56) was run by two QA agents; the second rechecked the fixes (§57–59) and passed §60. It also passed the renamed build (§62). |
| Raw agent session logs, unedited | Done, **with edits to disclose** | [logs/](../logs/): development (two sessions), two QA agents and documentation. Hidden for privacy: your email address, your Codex account ids, and a list of commands from your other projects ([logs/README.md](../logs/README.md), DECISION-LOG P20 and P28). The brief says "do not clean them up", so **say so in the submission email** (the draft does). **Re-copy at the end**: the copies are from 15 Dec 22:16, and the development and documentation sessions have continued since. |
| Half-page note | Done, needs your read-through | [NOTE-DRAFT.md](NOTE-DRAFT.md), about 265 words. Paste it into the email, or attach it. |
| Setup video (5–10 min) and links | **Missing** | The 11 test recordings are evidence, not the setup video. Still to record: your setup, agents and the five answers (outline in the email draft). Upload with "anyone with the link". |
| Answers to the five setup questions, in the email | **Drafted** | In the submission email draft (outside the repository, next to the zip). |
| Decisions and reasons, known limitations, change history | Done | [DECISION-LOG.md](DECISION-LOG.md), [KNOWN-LIMITATIONS.md](KNOWN-LIMITATIONS.md), [CHANGELOG.md](../CHANGELOG.md) §0–62 |

## Before you submit

1. **Freeze the build.** QA tests one version; any change after that needs another docs update and a re-check.
2. **QA: done.** QA2 passed this build on 15 Dec ([review](../qa/round5/second/pulse/REVIEW.md)).
3. **Decide about what §43 hid** ([KNOWN-LIMITATIONS.md](KNOWN-LIMITATIONS.md) §2): Copy as text, Copy subject, the .txt and .csv downloads, the Everything in the file table, and reopening the upload log can no longer be reached. Keep them hidden, or ask for a way back to them. (The four questions from §41 and §55 were answered on 15 Dec: decisions 70–73.)
4. **A first-time user:** have someone who has never used the tool do one file with only the one-page guide, and time it ([done.md](../done.md) 1, 7 and 8).
5. **Last, in this order** (development agent, as agreed): delete the recording timer when you no longer need it (`index-timer.html` and `temp-timer.js`; Git already ignores both), commit §43–62, re-copy the five session logs into `logs/` **with every privacy edit listed in [logs/README.md](../logs/README.md)**, check that no file contains your email, **rename the GitHub repository to `Pulse`** (exactly that spelling: the live address is case-sensitive) and point the local copy at it, re-run `npm test` into `evidence/test-output.txt`, commit, push to GitHub (`master:main` only), and rebuild the zip. The zip of 15 Dec 22:17 is from before the rename.
6. **Check the live page once** after the push: open <https://edison0987.github.io/Pulse/> in a private window (the page should say Pulse and the tour should start) and drop `data/sample.csv` on it. The old live link stops working after the rename, so send the new one to anyone who has it.
7. **Record the setup video,** then send the email. The Drive copies of the README and the definition of done are older than the repository: update them, or point to GitHub.

## Personal data

The repository is public. Commits use your GitHub name with GitHub's private noreply address, and the logs have your email blanked. QA round 5 found the email in two leftover Git references on this computer (a backup and a tool checkpoint). A normal push doesn't send them; `git push --mirror` or `--all` might, so never use those. A backup of the old, unblanked history is kept outside the repository: never push or attach it.

## Housekeeping

- `docs/CHANGES-FOR-QA-ROUND3.md` is kept as a record: QA's round 3 report uses it to say which build was tested. Its build hashes are out of date, and it says so.
- `docs/CHANGES-FOR-QA-ROUND5.md` is kept as a record too: the list both QA agents used for round 5. Its fingerprints are for the §56 build, and it says so.
- `docs/SUGGESTED-EDITS-NEXT-STEP.md` was deleted on 13 Dec (applied or dropped).
