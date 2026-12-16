# Agent session logs

Copied from Claude Code's session store, and for the second QA reviewer from Codex. One `.jsonl` file per session (one JSON event per line), plus a folder with that session's sub-agent calls and saved tool results.

| File | Session |
|---|---|
| `da484f21-….jsonl` | Development agent: the main build, from 11 Dec 23:59 |
| `97728997-….jsonl` | Independent QA agent: test rounds 1–5, and the round 3 fixes |
| `abed3468-….jsonl` | Documentation agent: decision log, limitations, checklist, note draft |
| `db3263d7-….jsonl` | Development agent, second session (14–16 Dec): project review, fewer steps in the fix window, guided tour, and everything up to the submission (decisions 54–80) |
| `qa2-codex-01a2789e-….jsonl` | Second, independent QA reviewer ("QA2"), in Codex: round 5 and the rechecks, 15–16 Dec |

**Edits, for privacy only:**
- The product owner's personal email address is replaced with `[email hidden]` everywhere it appeared, and its first part, on its own, with `[hidden]`. Every commit in this repository's history has the same edit.
- In the QA2 log, the product owner's Codex account ids are replaced with `[account id hidden]`.
- Codex copies a list of previously approved commands into its log. They come from the product owner's other, unrelated projects, so the list is replaced with a note saying so. The same list is removed from `db3263d7`, where it was shown while preparing the QA2 log. One other project's folder name is replaced with `[other project]`.

Nothing else in the logs was changed.

The second development session's log (`db3263d7`) was copied while that session was still running, so it ends shortly before the submission was packaged.

QA2's reports and scripts are in [qa/round5/second/](../qa/round5/second/).
