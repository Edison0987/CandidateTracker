# Decision log

Every decision made while building the Stuck Candidates tool, who made it, and why. These come from the raw agent session logs submitted with this work. Times are local (UTC+8), 12 Dec 2026 unless stated otherwise. *Updated 13 Dec ~10:05 (sections D–E, everything after 12 Dec 16:32) and 13 Dec late evening (sections F–G, everything from 13 Dec 10:41 to 22:37; section H, what is still open).*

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
| P3 | 00:10 | Leave rules.md and done.md unchanged and record later changes in decisions.md. | Agent (I said "your call") | The brief asks for what was written *before* building, so the original has to survive. |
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

## F. More process decisions (13 Dec)

| # | When | Decision | Who | Why |
|---|---|---|---|---|
| P13 | 10:41 | Had the **development agent review** the five fixes the QA agent wrote (CHANGELOG §26). | Me, on agent's advice | The agent asked "Do you want me to review them before you submit?"; I said yes. It closes the gap left by P11: nobody else had checked QA's code. |
| P14 | 10:41–10:45 | Submit as a **local git repository plus a zip**, with the three session logs copied in **unedited**, although they contain my email address. | Me, on agent's advice | The brief asks for a repository or zip and the raw, unedited logs. |
| P15 | 10:41 | Tested a real email myself, and the README's setup time. | Me | "I have tested the email and it works" (from the message, the Gmail route; this was before the on-screen Gmail guide was added). On the "under 10 minutes" check: "I tested it it is faster now". |
| P16 | 22:22 | Gave the development agent my own messy 100-row file and asked which parts the tool can't handle (CHANGELOG §34). | Me | To test with data I made, not only the agents' test files. |
| P17 | 13 Dec, night | Asked the documentation agent to review every change, tidy the docs, and write a prompt for QA to review and recommend fixes. | Me | The changes since 13 Dec 01:33 (CHANGELOG §26–34) have not been independently tested. |

## G. Product decisions, 13 Dec from 10:41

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

## H. Decisions still open

- **Reasons to add** for 24 and P11. (18b is filled in; 18c was skipped, 13 Dec.)
- **Decision 47's side effect:** accept that files whose dates all fall on days 1–12 ask about each date (QA acceptance R-03, R-04), or change it.
- **Independent testing of the changes since 13 Dec 01:33** (CHANGELOG §26–34): no QA round has covered them yet (P17).
- **The six questions for the customer** in decisions.md are unanswered.
