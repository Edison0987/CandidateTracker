# Decision log

Every decision made while building **Pulse** (called Stuck Candidates until 15 Dec 2026, row 75), who made it, and why. These come from the raw agent session logs submitted with this work. Times are local (UTC+8), 12 Dec 2026 unless stated otherwise. *Updated 13 Dec ~10:05 (sections D–E, everything after 12 Dec 16:32) 13 Dec late evening and 14 Dec afternoon (sections F–G, everything from 13 Dec 10:41 to 14 Dec 15:39; section H, what is still open), 14 Dec evening (P21–P22, row 62), 15 Dec late morning (P23, rows 63–65) and 15 Dec evening (P24–P25, rows 66–74, section H), and 15 Dec 22:35 (row 75, the new name) and 23:40 (P26–P29, rows 76–82, section H), and 16 Dec 14:50 (P30–P31, rows 83–84, section H).*

**Older entries use older step numbers.** The window had up to 10 steps until 14 Dec; names such as "step 8" or "Needs your attention" in entries before row 63 refer to that version. Pulse has **3 steps plus a summary** and an interactive guide.

The numbers in sections C, E and G are this log's own; they don't match the decision numbers in decisions.md, which are given in brackets.

[decisions.md](../decisions.md) records the *rules* that changed after looking at the data. This log adds *who* decided and *why*, including product and process decisions that aren't rules.

**Who decided:**
- **Me:** my own requirement or answer.
- **Me, on agent's advice:** the agent recommended it and I agreed.
- **Me, against agent's advice:** the agent recommended something else and I chose differently.
- **Agent:** the agent decided, either because I left it to the agent or because it was a technical call. I accepted it by not objecting.

Where the log doesn't record my reason, the entry says so rather than inventing one.

---

## A. Process decisions

| # | When | Decision | Who | Why |
|---|---|---|---|---|
| P1 | 11 Dec, 23:51 | Write the definition of "stuck" ([rules.md](../rules.md)) and of "done" ([done.md](../done.md)) before any code. | Me | The brief asks for "done" to be defined before building. |
| P2 | 00:01 | The agent's first task was to read the brief, rules and sample, then give its plan and questions **before writing code**. | Me | So that misunderstandings came up before any code existed. This produced the findings behind decisions 1–8. |
| P3 | 00:10 | Leave rules.md and done.md unchanged and record later changes in decisions.md. | Agent (I said "your call") | The brief asks for what was written *before* building, so the original has to survive. **Reversed later by me:** done.md in P22, rules.md in P24 and P27. The originals are in the git history. |
| P4 | 16:18 | Start a separate, independent **QA agent** while development continues. It must not modify source files and must not mark a test as passed unless it was run. | Me | An agent checking its own work is not independent. The brief also scores running work in parallel and catching the agent's mistakes. |
| P5 | 16:31 | The QA agent sorts findings by severity, and **I** decide which get fixed before submission. | Me | What to fix is a product decision, not the agent's. |
| P6 | 12 Dec, from 16:32 | A third agent writes documentation in parallel. It may not touch source files or the logs, and may not report unverified work as done. From 13 Dec it was also allowed to edit README.md, CHANGELOG.md and decisions.md. | Me | Keeps the docs honest and separate from the code. |

## B. Scoping decisions (my answers to the agent's questions, 00:09)

| # | Decision | Who | Why |
|---|---|---|---|
| 1 | The report date defaults to **today** and is shown large at the top. | Me, on agent's advice | The newest date in the sample is 30 Nov, so "today" flags almost everyone. Showing the date prominently makes that visible instead of hiding it. A staleness warning was added (decisions.md #1). |
| 2 | Applications whose rows go **backwards** (e.g. Offer Sent, then New candidate) go to manual review with **no** stuck verdict. **This changes rules.md** ("latest date wins"). | Me, on agent's advice | Under the original rule, Tara Reyes would have been silently reset from Offer Sent to New candidate. |
| 3 | Flag assessment-score/status mismatches. | Me, on agent's advice | A "Send Assessment" row with a score probably means the assessment was finished and the call is overdue. |
| 4 | Let the user type each manager's email address and **add new managers**. | Me | Emails aren't in the export. I went further than the agent's options ("leave To: blank" or "remember emails") and asked for adding managers too. |
| 5 | **Remember a job → manager choice** for future weeks, with an option to add a manager. | Me | Every Electrician row has no manager, so without this the same gap comes back every Monday. |
| 6 | Keep the 2-day and 3-day thresholds as editable defaults, and list them as a question for the customer. | Agent | I didn't understand the question at first. The agent explained that 2 and 3 days came from my rules, not the customer, who only said "more than a week". Nothing for me to decide yet. |
| 7 | Output is an **HTML page** opened from disk, with copyable email drafts and .txt/.csv downloads. | Agent (proposed in its plan; I agreed) | The office manager has to make decisions (assign managers, check flags) before sending, which a static file can't support. No install is needed, which meets the "under 10 minutes" requirement. |

The agent also made technical decisions that are now in decisions.md: #8 (rows with no email are never merged), #9 (day-first dates are flagged, not guessed), #10 (spelling variants of a manager count as one), #11 (candidates under review get one line in the email).

## C. Decisions made while using the tool

| # | When | Decision | Who | Why |
|---|---|---|---|---|
| 8 | 00:23 | Add a left-hand **sidebar** with every section. | Me | I wanted to see the whole menu at once. |
| 9 | 00:30 | Let the sidebar be **hidden**. | Me | More room for the report. |
| 10 | 00:31 | Put the show/hide button **top-left** whatever the state. | Me | It had appeared on the right while the menu is on the left: "it is confusing". The agent also removed a second hide link that did the same job. |
| 11 | 00:35 | Take Settings **off the main page**. It opens only from the menu. | Me | The main page should be the weekly task only. |
| 12 | 13:14 | Show an **upload log** window explaining each step. | Me | "It happens too fast that I can't catch up to what is happening." |
| 13 | 13:35 | Add a **Fix missing details** step (missing status, date, score, manager) **before** any manager list is created. | Me | Missing data should be fixed before lists go out, not after. (decisions.md #13) |
| 13a | 13:35 | Order the steps status → date → score → manager, not the order I gave. | Agent (accepted) | A filled-in status or date can make a candidate newly stuck, and so newly need a manager. This way nobody is asked twice. |
| 13b | 13:35 | Treat unreadable dates (e.g. `next tuesday`) like missing ones. | Agent (accepted) | The tool can't use either. |
| 14 | 13:48 | Rebuild the fix step as **one table per kind of detail**, with an input on every row, instead of one candidate per screen. | Me | "Not user friendly… my goal is to lessen the number of clicks." On the sample this went from about 13 screens to 3. |
| 15 | 13:59 | Always show the managers screen when the file has blank managers, even when a saved rule filled them. | Agent, after my report | I couldn't find where to assign managers. A saved rule from my own testing was hiding the screen. Saved-rule rows are now marked and can be changed. |
| 16 | 14:04 | Replace the three Settings menu links with **one ⚙ Settings link**. | Me | All three opened the same page. |
| 17 | 14:19 | Make the email a **compact table**, sorted **most overdue first**. | Me | "Too long to read, the recipient might get bored." |
| 17a | 14:19 | "Most overdue" means **days past that status's limit**, not raw days waiting. | Agent (accepted) | 16 days against a 3-day limit is more urgent than 19 days against a 7-day limit. |
| 18 | 14:29 | Let the office manager settle **rows that disagree** in the fix window. | Me | Conflicting rows were piling up in "Needs a human check". (decisions.md #14, which updates #2) |
| 18a | 14:30 | Show each conflicting row as an option, and the user picks one or skips. | Me, on agent's advice | One click per candidate. |
| 18b | 14:30 | Apply the choice to **this report only** and ask again on the next upload. | **Me, against agent's advice** | The agent recommended remembering the choice. My reason (added 13 Dec): it gives the user more flexibility to choose for this report only and be asked again on the next upload. |
| 18c | 14:30 | **Add a note** in the hiring manager's email ("2 records found; using …"). | **Me, against agent's advice** | The agent recommended no note. No reason recorded (skipped, 13 Dec). |
| 19 | 15:33 | Add an **On track** table to each email, sorted by least time left. | Me | I noticed the email didn't show on-track candidates. Managers can now see who is about to slip. |

## D. More process decisions (12 Dec evening to 13 Dec)

| # | When | Decision | Who | Why |
|---|---|---|---|---|
| P7 | 16:40 | Challenged the QA agent's assumption that Hired and Withdrawn were statuses in the file ("I do not see hired and withdrawn in the CSV file where did you get this"). | Me | Checking an agent's claims against the data rather than accepting them. |
| P8 | 17:19 | After reviewing QA round 1 and the developer's check of it, told the developer to **fix everything**. | Me | All the findings were confirmed by a second agent. |
| P9 | 17:36 | Had the developer write the brief for QA round 2. It tells QA not to trust the developer's claims, and lists my decisions so they aren't reported as defects. | Me | Independent verification of the fixes. |
| P10 | 13 Dec 01:01 | Sent QA round 3 a hand-off from the documentation agent, with build fingerprints and a rule to mark anything not run as NOT RUN. | Me | Stops QA testing a moving build, and stops untested email features being reported as passed. |
| P11 | 13 Dec 01:24 | Asked **the QA agent** (not the developer) to fix N1, N2, N3, R3-1 and R3-2. | Me | *My reason isn't recorded in the log; add it here before submitting.* The trade-off: QA can no longer review these fixes independently, so CHANGELOG §25 says they're unreviewed. |
| P12 | 13 Dec 09:51 | When the build changed under the documentation agent, had QA re-run its checks before the fixes were documented. | Me, on agent's advice | The documentation agent recommended it; the fixes were re-confirmed on the current build first. |

## E. Product decisions, 12 Dec evening to 13 Dec

| # | When | Decision | Who | Why |
|---|---|---|---|---|
| 20 | 17:19 | Hired and Withdrawn count as finished by default (decision 19). | Me, on agent's advice | QA and the developer pointed out that otherwise they would land in "Needs a human check" every week. |
| 21 | 17:19 | **No cap** on long lists in the fix window. Instead, a find box and "fill blank rows" (decision 20). | **Me, against agent's advice** | The developer proposed showing 50 rows with a "show more" button. I said "the show more button might be missed". |
| 21a | 17:19 | The detail of every round 1 fix: name-based identity, the 3-date day-first rule, the 365-day limit, 30-day pruning of saved picks, and the placeholder list (decisions 15–18). | Agent | Technical choices made while fixing the QA findings. These are assumptions; see KNOWN-LIMITATIONS §1. |
| 22 | 17:58 | Multiple applications section: overview plus actions, on the report page, duplicates shown as merged, and emails name the other job, its manager and its status (decision 22). | Me, on agent's advice (all 4 answers) | — |
| 23 | 19:06 | Delete rows: this report only, Keep or Delete only, deleted rows shown as "removed by you" (decision 23). | Me, on agent's advice | — |
| 23a | 19:06 | List **every** applicant with several rows, not just likely errors. | Me | "The point is to filter out possible errors with the applications." Built as "list everyone, plus a filter". |
| 24 | 19:18 | Suggested deletions: suggest only, plus a **Delete all suggested** button, rather than pre-selecting Delete. | **Me, against agent's advice** | *My reason isn't recorded in the log.* The effect is that nothing is deleted until I choose. |
| 24a | 19:18 | Exact copies suggested too; the picked row tagged "your choice". | Me, on agent's advice | — |
| 25 | 19:34 | Add a step to check every manager's email address (decision 24). | Me | — |
| 26 | 19:42–19:49 | Proposed my own order for the fix steps and asked the agent to contest it; then **kept the existing order**. | Me | After discussing it with the agent. |
| 27 | 19:49 | Make the Multiple rows screen easier to read (CHANGELOG §14). | Me | "The description looks kinda messy." |
| 28 | 20:01–20:04 | Rename the steps for a non-technical user, using my own names: Clashing details, Multiple applications, … (decision 25). | Me | "Rows that disagree is kind of something like only a data person can understand." |
| 29 | 20:09 | Upload log: 3 seconds at most, plain words, button renamed **Review Data**. | Me | It took about 8 seconds: "Feels too long." |
| 30 | 20:18 | Status date column and "Total wait time" in emails, typed-in dates starred (decision 26). | Me, on agent's advice (all 4 answers) | I was checking the emails' accuracy by hand. |
| 31 | 20:48 | Show "No manager assigned yet" instead of "none". | Me | Plain wording. |
| 32 | 21:16 | Summary of changes as a table. | Me | "The summary looks confusing." |
| 33 | 21:21 | "Score not found" / "Retake needed" in Missing scores (decision 27). | Me, on agent's advice (all 4 answers) | To prepare for missing scores or failed assessments. |
| 34 | 21:34–21:40 | Email as a **picture plus a PDF**, not a text table (decision 28). | **Me, against agent's advice** | The agent recommended keeping the clickable text table. I wanted "a composed message + the image + the PDF" in one click. I accepted the ready-email file plus the web fallback once the agent explained that web email can't take attachments from a page on disk. |
| 35 | 21:55 | "Send with…" menu: Gmail, Outlook web, Outlook desktop and Apple Mail, remembered, with a one-time tip (decision 29). | Me, on agent's advice | — |
| 36 | 13 Dec 00:06 | Send step after the summary; **one manager at a time**; Sent marked on click; "nothing stuck" managers included (decision 30). | Me | The agent recommended placing it after the summary. For the rest it gave options without a recommendation. |
| 37 | 13 Dec 01:33 | Result boxes on the summary (CHANGELOG §24). | Me | — |
| 38 | 13 Dec 01:24 | R3-1: managers with only finished candidates get no email (decision 34). | QA agent; **confirmed by me, 13 Dec 10:41**, with a change (see 40) | The alternative was to change step 7's wording. |
| 39 | 13 Dec 01:24 | R3-2: the PDF drops accents it can't print rather than printing "?" (decision 35). | QA agent; **confirmed by me, 13 Dec 10:41** | "This is okay for me." |

## F. More process decisions (13–14 Dec)

| # | When | Decision | Who | Why |
|---|---|---|---|---|
| P13 | 10:41 | Had the **development agent review** the five fixes the QA agent wrote (CHANGELOG §26). | Me, on agent's advice | The agent asked "Do you want me to review them before you submit?"; I said yes. It closes the gap left by P11: nobody else had checked QA's code. |
| P14 | 10:41–10:45 | Submit as a **local git repository plus a zip**, with the three session logs copied in **unedited**, although they contain my email address. | Me, on agent's advice | The brief asks for a repository or zip and the raw, unedited logs. **Replaced by P20.** |
| P15 | 10:41 | Tested a real email myself, and the README's setup time. | Me | "I have tested the email and it works" (from the message, the Gmail route; this was before the on-screen Gmail guide was added). On the "under 10 minutes" check: "I tested it it is faster now". |
| P16 | 22:22 | Gave the development agent my own messy 100-row file and asked which parts the tool can't handle (CHANGELOG §34). | Me | To test with data I made, not only the agents' test files. |
| P17 | about 22:50 | Asked the documentation agent to review every change, tidy the docs, and write a prompt for QA to review and recommend fixes. QA round 4 followed ([qa/round4/ROUND4-REPORT.md](../qa/round4/ROUND4-REPORT.md)). This time QA only recommended; it didn't change the code. | Me | The changes since 13 Dec 01:33 (CHANGELOG §26–34) hadn't been independently tested. Unlike round 3 (P11), keeping QA out of the code keeps its checks independent. |
| P18 | 23:15–23:28 | Passed QA's round 4 findings to the development agent to fix (§35), then QA's check of those fixes (§36). | Me | "Can you fix this for me this are issues found by my QA". |
| P19 | 23:41–23:43 | Asked why Bea Lake's rows kept causing problems, then took the agent's recommendation: a new first step for missing emails and names (§37). | Me, on agent's advice | The export has no email for her, and the email is how the tool recognises a person: "Is it because the raw file doesnt have its email?" |
| P20 | 23:57 – 14 Dec 00:19 | Put the project online: a **public GitHub repository with GitHub Pages** (§38). Commits show my GitHub name, with a private noreply address. The 12 commits were kept but cleaned. The **session logs are online with my email address replaced by `[email hidden]`**; nothing else in them is changed. | Me; repository, history and set-up on agent's advice; the logs **against agent's advice** | "I want my email to be hidden … public only … i think its fine to show my github name". The agent recommended leaving the logs out of GitHub; I chose to put them online, blanked. Replaces P14. |
| P21 | 14 Dec, evening | Documentation: reviewers open the tool **online only** (the "download and double-click index.html" option removed everywhere); **my own test files** added under `data/owner-tests/` and linked; and my hand tests in **Chrome on a MacBook** and **Microsoft Edge on Windows** recorded as such. | Me | To keep the instructions to one simple way in, and to show the data I tested with. The agents have not checked my browser tests. |
| P22 | 14 Dec, 23:30 | **Replace done.md** with a revised definition of done: 10 targets for the next version (a first-time user finishes a Monday in under 5 minutes, no more than three stages, valid rows sent without solving unrelated problems, every row accounted for, emails reviewed before sending, no duplicate or wrong recipients, a one-page guide, the first-time user timed and recorded, existing tests still pass, new agent logs kept), each with how it will be checked. The original is kept only in the git history. This reverses P3. | Me | The reason is not recorded in the logs. The five-minute target is my own benchmark, not a requirement from Discovered. QA round 5 checked them on 15 Dec; 1, 7 and 8 still need a first-time user. |
| P23 | 14 Dec 23:23 – 15 Dec 00:16 | Start a **second development session** (`db3263d7`) from the documentation agent's handover, asking it to review the project before a new feature; then **push** §41–42 to GitHub (commit `0984410`, with the session logs refreshed and my email blanked). §43 was not pushed. | Me | "hello can you review the whole project and I want to implement a new feature"; "can you push the latest updates". The log does not record why §43 was left unpushed; at 11:09 I asked for a link to test it. |
| P24 | 15 Dec 17:06 | **Update one sentence of rules.md** (section 5: missing, invalid and future dates) instead of only recording the change in decisions.md. | Me, on agent's advice | It no longer matched the new rule (row 66). The original is in the git history. |
| P25 | 15 Dec 11:56–13:58 | Have the QA agent **comment on the round 5 test list before running it**, then have a second QA review that assessment, and test by hand first. Round 5 itself was run later (P26). | Me | "Can you comment on this before doing anything." QA found risks the list missed (KNOWN-LIMITATIONS §2). |
| P26 | 15 Dec 18:46–22:07 | Run round 5 with **two QA agents working separately**: the one from rounds 1–4, and a second one in Codex ("QA2"). QA2 then rechecked every set of fixes, and the build was **kept off GitHub until QA2 approved it**: §57, §58 and §59 each came back with findings; §60 passed. | Me | Not recorded. It paid off: QA2 found the most serious fault (one pick gave a whole job to one manager), which the first QA had missed. |
| P27 | 15 Dec 20:58 | **Update rules.md again** (sections 3, 4, 5 and 7) for decisions 70–77. Extends P24. | Me, in QA2's message that I passed on | So the rules and the tool say the same. The original is in the git history. |
| P28 | 15 Dec 22:15 | Add **QA2's Codex log** to the submitted logs, with more removed than my email: account ids, and a list of commands from my other projects (also removed from the second development log). Extends P20. | Adding the log: me. What to remove: agent | The list comes from other projects and has nothing to do with this one. Every edit is listed in [logs/README.md](../logs/README.md). |
| P29 | 15 Dec 22:07 | **Submit with the remaining Low findings open** and listed (§61). | Me, on QA2's advice | "No further development changes are requested by QA2 at this stage." |
| P30 | 15 Dec 23:50 – 16 Dec 14:10 | Publish Pulse on GitHub with a **temporary recording timer**, then remove the timer (§63, §65, decision 79). | Me | To record myself using the tool and to test on my MacBook. "im done with the timer". |
| P31 | 16 Dec 14:40 | **Push the §66 build and submit it.** | Me, after trying it by hand and QA2's pass | "i checked it and it looks good"; "push the latest update now to git I will submit it now". |

## G. Product decisions, 13 Dec 10:41 to 16 Dec

Decision numbers in brackets are decisions.md's. "Agent" here is the development agent.

| # | When | Decision | Who | Why |
|---|---|---|---|---|
| 40 | 10:41 | Managers with only finished candidates still get no email, but **stay visible**: a grey card on the page and a "–" in the Send emails step (decision 34). | Me; where to show them on agent's advice | "The user of the system should still be able to see it so that the user knows it is good to know." |
| 41 | 10:41 | Drop the suggested Assessment Completed wording ("Review results; call if not done"). | Me | Not recorded: "drop this for now". |
| 42 | 10:41 | Put "Needs a human check" into the fix window as **one new step** with a next step for the office manager (decision 37). | Me; one step rather than two on agent's advice | "I want it to be included in the fix window so the user can give it some attention." |
| 43 | 10:41 | The fix window may correct future and old dates, but not unknown statuses. | Me | Not recorded. **Reversed by me at 11:09** (see 47). |
| 44 | 10:41 | Rename "Needs a human check" to **Needs your attention** and "No hiring manager" to **No managers assigned** (decision 38). | Me (the agent offered three names without recommending one) | To match the plain step names (my earlier decision 28). |
| 45 | 10:41–10:45 | QA's questions: N7 (name typos stay separate, decision 40); N11 (the office manager sees the check-the-date cases); N4/N5 (decide day-first by majority, decision 36). | Me; N4/N5 on agent's advice | N7: "correct", meaning the current behaviour; the log has no further reason. |
| 46 | 10:41–10:45 | Gmail: an **on-screen guide** beside the Gmail window (decision 39). | **Me, against agent's advice**; the side-by-side layout on agent's advice | The agent recommended "paste only, PDF when needed". I found the paste and the PDF drag "annoying" and asked for "a guiding prompt in the screen when GMAIL shows up". |
| 47 | 11:09 | Unknown statuses **can** be fixed in the tool: change to a known status (spelling remembered) or keep as a new status (decision 42). | Me; remembering the spelling on agent's advice | "I want the user to have the option to fix it within the tool so theres no need to fix the file or in discovered or no need to re upload." Reverses 43. |
| 48 | 11:09 | A line break inside a name, status or date is fixed automatically (decision 41). | Me, on agent's advice | Same reason as 47. |
| 49 | 11:09 | Other damaged rows: **edit the row's values** in the tool (decision 43). | Me (the agent didn't recommend one of the three options) | Same reason as 47. |
| 50 | 12:02 | The guide shows both Windows and Mac paste keys (CHANGELOG §29). | Me | "We do not know what device/os the user will be using." |
| 51 | 12:25 | Going back to "Needs your attention" must keep and show my answers (CHANGELOG §30). | Me (bug report) | "I cannot change any of my previous answers." |
| 52 | 15:46 | Summary: a hiring-manager column, **as written in the file**, plus a per-manager count (decision 44). | Me, on agent's advice | "In the file there is 42 candidates under dana wu but in the email theres only 35 … im trying to find out who was removed." |
| 53 | 20:38 | A date that can only be one date (27/11/2026) is read, not held (decision 45). | Me | "27/11/2026 is already obvious that it is nov 27 2026." |
| 54 | 21:18 | Each manager's Send screen gets **From the file to this email**: counts plus who is missing, folded, with spreadsheet row numbers (decision 46). | Me, on agent's advice, except the position: **below** the preview, where the agent recommended above | "When I countercheck the actual file it is easier for me." |
| 55 | 22:30 | Missing or broken email, missing name, and scores outside 0–100 go to "Needs your attention", with a box or **Keep as is**; a nameless row can be removed (decision 48). | Me; the choices on agent's advice | Found by reviewing my own messy file (P16): Bea Lake was in Dana Wu's email twice, and a nameless test row and a score of 101 reached the emails. |
| 56 | 22:30 | The properly capitalised spelling wins: "Chris Morgan", "Plumber" (decision 49). | Me, on agent's advice | The email said "Hi chris,". |
| 57 | 22:30 | Dates that could be read either way **follow the file's majority**; ask only when there is no majority (decision 47). | Me, on agent's advice | "If the system sees other formats like 11/25/2026 … it should be obvious that the format is MM/DD/YYYY." **Side effect:** a file whose slash dates all fall on days 1–12 now asks about each one, so QA's acceptance tests R-03 and R-04 fail. The agent flagged this; I haven't said whether that is acceptable. |
| 58 | 23:15 | Fix QA round 4's three problems: answers kept when an email or name is typed, Back that fully undoes, and two "Fill all blank dates" buttons (month-first / day-first) instead of "the file's usual reading" (decision 50). | Me (QA's findings; the fixes are the agent's) | QA rated the first one High: a "Retake needed" could vanish and the email showed the wrong next step. |
| 59 | 23:28 | When typed emails join rows, keep every row's answers; two different manager picks become a clash (decision 51). | Me (QA's findings; the fix is the agent's) | QA found that §35 still lost or moved answers when rows joined. |
| 60 | 23:43 | New **first** step, **Missing emails & names**, so rows join before any other answer is given (decision 52). | Me, on agent's advice | "Okay let's go with your recommendation." |
| 61 | 14 Dec 15:34 | On the Send screen, group the rows behind the count by reason, in the count line's order (§39). | Me | The combined and finished rows were mixed together, so the numbers were hard to check against the file. |
| 62 | 14 Dec 17:30–17:47 | Two "Send with…" choices that need no email account: **No email account (save it)** and **Copy the email + PDF**; then copy before downloading, so the paste works (§40, decision 53). | Me (asked for, then two follow-ups) | On a browser where I was not signed in, every choice asked me to sign in. "where's the copy option?" Then: "when I paste it nothing happens". |
| 63 | 14 Dec 23:33 – 15 Dec 00:05 | **Fewer steps:** the fix window goes from 10 steps to **3 plus the summary** (Please check, Hiring managers, Send emails), and the tool **guesses** three things: the furthest step for rows that disagree, status typos one or two letters off, and a missing score as "not found". Each guess is listed on the summary with Change / Undo (§41, decision 54). Not guessed: missing emails and names, unclear dates, old dates, and a manager from other rows. | Me (asked for, then answered the agent's questions) | "lessen th 10 steps in the window … let the tool do more assumptions". |
| 64 | 15 Dec 00:05–00:16 | **Guided tour** of 5 steps instead of having to read the README: starts on the first visit, darkens the page around each item, Back / Next / Skip, remembered in this browser, restartable (§42, decision 55). | Me (requirements pasted in, then answered the agent's questions: two parts, 5 steps, stop at the window, link at the top of the menu) | "I want the user to not need to read a readme". |
| 65 | 15 Dec 00:30–00:40 | **Less on the screen:** the page keeps only the upload area and the report date, and the menu only ⚙ Settings; everything else goes through the window, with **Continue with [file] →** to reopen it. The other page sections are **hidden, not deleted**. The tour moves into the window, with "Take the tour" at the top right (§43, decision 56). | Me (asked for, then answered the agent's questions) | "remove everything in the sidebar except settings … except the drop the csv export section and the date setting". **Side effect, not discussed in the log:** the hidden sections held Copy as text, Copy subject, the .txt and .csv downloads, the Everything in the file table and the way back to the upload log, so these can no longer be reached (KNOWN-LIMITATIONS §2). At 11:11 I asked again for the tour to stay inside the window; the agent replied that my screenshot showed the old (online) version. |
| 66 | 15 Dec 17:04–17:06 | A candidate with **no usable status date**, in the export or typed in by the office manager, is **stuck** and goes in the manager's email (§51, decision 64). Shown as "No date on file", listed last. | Me; how it looks and the order on agent's advice. The agent recommended including unreadable dates; I added future dates and dates that could be read two ways | No reason recorded. It came after I asked what happens when the date is left blank, and learned the candidate was left out of the follow-up list. |
| 67 | 15 Dec 15:35 | **Report date inside the window**, on every screen (§44, decision 57). | Me; the QA agent had also advised it at 13:58 | "when i already upload the file I dont have an option to change the reporting date within the flow". |
| 68 | 15 Dec 15:43–15:44 | The **tour starts every time** the page opens, with an off switch in Settings (§45, decision 58). Changes row 64. | Me; the details on agent's advice (all 4 answers) | Not recorded. |
| 69 | 15 Dec 15:46–16:07 | The tour covers more: the upload log (§46, decision 59), the save button (§47–48, decisions 60–61) and each section as you scroll (§49, decision 62). | Me; the details mostly on agent's advice. I chose to show the save pointer right after "Got it", and to include Please check in the section tips, which the agent had not recommended | "let the user know they need to click it to proceed to the next step". On the first design: "the message looks like another button". |
| 70 | 15 Dec 16:40 | A **closing note** and **Start again with a new file** (§50, decision 63). | Me; "Almost done", the question before clearing and what is kept: agent | Not recorded. |
| 71 | 15 Dec 17:17–17:26 | A **red warning** when stuck candidates have no hiring manager, with a link to fix it, and the tour points it out (§52–53, decisions 65–66). An email marked as sent asks to be sent again when candidates are added. | Me, on agent's advice; the send-again part: agent | I asked who is left out of the emails if nothing is filled in. |
| 72 | 15 Dec 17:37–17:39 | **One folder for the PDFs**, chosen once; the same manager and date replaces the old file (§54, decision 67). | Me, on agent's advice (all answers) | "it is spammed with all the PDF files". I wanted the tool to create the folder itself; a web page can't. |
| 73 | 15 Dec 18:00–18:03 | **Who fills in what is missing:** one line per kind of problem, with "leave it to the hiring manager" already picked. Those candidates count as stuck and the email asks for the detail (§55, decision 68). | Me; the details on agent's advice (all 4 answers) | "make everything easy for the user and let the tool do most of the heavy lifting". **Side effect, not discussed in the log:** a candidate whose email is missing can be in the email twice again (Bea Lake), which rows 55 and 60 had fixed. |
| 74 | 15 Dec 18:17–18:18 | Wording: **"Leave it to the hiring manager"** instead of "Ask the hiring manager" (§56, decision 69). | Me, on agent's advice | "is ask the hiring manager really the correct wording?" |
| 75 | 15 Dec 22:27–22:29 | **New name: Pulse** (§62, decision 78), with a small heartbeat-line logo. "Stuck" stays the word for a candidate who has waited too long. The GitHub repository and the live link take the new name at the next push; older records keep the old name. | Me; the logo, keeping the line beside the name and the timing of the new links: on agent's advice | Not recorded. |
| 76 | 15 Dec 20:20 | **Applied again after being finished:** a later active row wins over an older Rejected, Hired or Withdrawn one, and the manager is told (§57, decision 70). Changes part of row 63's rule that the furthest step wins. | Me, on QA's and the agent's advice | Not recorded. QA: "a person who re-applied is exactly who this tool must not miss". |
| 77 | 15 Dec 20:20 | **Rows that name two hiring managers:** the tool asks the office instead of guessing (§57, decision 71). | Me, on QA's and the agent's advice | Not recorded. QA: a wrong guess tells the wrong person while the right one hears nothing. |
| 78 | 15 Dec 20:20 | **Within the time limit, a missing email, name or score doesn't make anyone stuck;** they stay on track and the email asks for it (§57, decision 72). Narrows row 73. | Me, on QA's and the agent's advice | Not recorded. |
| 79 | 15 Dec, about 20:20 | **Same name and job, no email:** the office is asked, so nobody is listed twice (Bea Lake). The last screen says **completed** only when nobody is left out (§57, decisions 73–74). | QA's recommendation, built by the agent; I was not asked about these two separately | The same problem I raised on 13 Dec (P19). |
| 80 | 15 Dec 20:58–21:50 | **Held means held:** a candidate waiting for a manager pick is named in nobody's email. **Skip beats a remembered job.** A **broken email address identifies nobody.** A deleted pick waits until the office confirms it (§58–59, decisions 75–76). | QA2's findings, which I passed on to be fixed; the details: agent | Each one could put a candidate in the wrong manager's email. |
| 81 | 15 Dec 21:50 | **An email that changed after it was sent doesn't count as sent** until it is sent again or the office says the old one is fine (§60, decision 77). | Me, on QA2's recommendation | "I also approve the recommendation to prevent the closing screen from displaying Completed while previously sent emails have outstanding changes." |
| 82 | 15 Dec 21:50 | **Nothing chosen by row number carries over to the next file** (§60, decision 77). | QA2's finding, which I passed on; the fix: agent | A manager chosen in one file could get a different candidate from the next one. |
| 83 | 16 Dec 00:04–00:06 | **Please check, grouped by what is missing:** a title and count per group, red groups first for what only the office can fix, all open but foldable, help said once (§64, decision 80). | Me; the details on agent's advice (all 4 answers) | "the visuals here is kinda confusing to the user … each group should have each header title so that the user can be guided". |
| 84 | 16 Dec 14:19 | Fix QA2's three findings on that screen: every problem shown in its own group, a mistake never hidden by a search, and no sideways scrolling on narrow screens (§66). | QA2's findings, which I passed on; the fix: agent | A missing email hid the candidate's other problems. |

## H. Decisions still open

- **Reasons to add** for 24 and P11. (18b is filled in; 18c was skipped, 13 Dec.)
- **QA round 4's four questions** ([ROUND4-REPORT.md](../qa/round4/ROUND4-REPORT.md) §8), none answered yet:
  1. A file that doesn't show which way it writes dates: hold every either-way date (today), ask once per file, ask once and remember, or assume month-first? QA recommends "ask once and remember". This also settles decision 47's side effect (QA acceptance R-03, R-04 fail by design).
  2. Drop an either-way reading that is after the report date or over a year old? QA recommends yes.
  3. Treat a placeholder name ("N/A", "TBD", "test") like a missing name? QA recommends yes.
  4. Capitalise a manager written only in lower or upper case ("dana wu" → "Hi Dana,")? QA recommends yes.
- **What §43 hid** (row 65): keep Copy as text, Copy subject, the .txt and .csv downloads, the Everything in the file table and reopening the upload log out of reach, or bring them back into the window?
- **Rejected and active on the same day** (Iris Tan): the finished row wins, so the candidate is in no email. QA recommended holding these for the office; decision 70 kept today's rule.
- **Version numbers on the page's files,** so that browsers never run a saved old copy after an update. The development agent recommends it; not decided.
- **The six questions for the customer** in decisions.md are unanswered.
