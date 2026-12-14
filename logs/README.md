# Agent session logs

Copied from Claude Code's session store. One `.jsonl` file per session (one JSON event per line), plus a folder with that session's sub-agent calls and saved tool results.

| File | Session |
|---|---|
| `da484f21-….jsonl` | Development agent: the main build, from 11 Dec 23:59 |
| `97728997-….jsonl` | Independent QA agent: test rounds 1–4, and the round 3 fixes |
| `abed3468-….jsonl` | Documentation agent: decision log, limitations, checklist, note draft |
| `db3263d7-….jsonl` | Development agent, second session (14–15 Dec): project review, fewer steps in the fix window (decision 54), guided tour (decision 55) |

**One edit, for privacy:** the product owner's personal email address has been replaced with `[email hidden]` everywhere it appeared (and its first part, on its own, with `[hidden]`). Nothing else in the logs was changed. Every commit in this repository's history has the same edit.

The second development session's log (`db3263d7`) was copied while that session was still running, so it ends just before the commit that added it.
