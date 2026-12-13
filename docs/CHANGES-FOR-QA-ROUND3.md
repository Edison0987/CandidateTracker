# Changes since QA round 2: for review

> **Status, 13 Dec ~10:05: done; kept as a record.** QA used this document for round 3 ([qa/round3/ROUND3-REPORT.md](../qa/round3/ROUND3-REPORT.md)). The QA agent then fixed N1, N2, N3, R3-1 and R3-2 (CHANGELOG §25, decisions 31–35), and the development agent added §24. The build hashes below are out of date: the current build is in [SUBMISSION-CHECKLIST.md](SUBMISSION-CHECKLIST.md). *13 Dec, late evening:* `docs/SUGGESTED-EDITS-NEXT-STEP.md`, mentioned in §6 below, has been deleted. Its README fixes were applied, and the rest was dropped (decisions.md, "Assessment Completed wording").

**For:** the independent QA reviewer
**Prepared:** 13 Dec 2026, 01:00 (UTC+8), by the documentation agent. I didn't write any of the code below. This replaces the 12 Dec 19:35 version of this file and covers **every** change since your round 2 report (12 Dec, 17:51).
**Sources:** the developer's session log (requests, the developer's summaries, and the product owner's answers to its questions), CHANGELOG.md §10–23 and decisions.md #22–30, plus checks I ran myself (marked **Verified by me**). Everything else is the **developer's claim** and is listed for you to verify.

---

## 1. The build to test

| File | sha256 (first 12 characters) | Last changed |
|---|---|---|
| `src/core.js` | `1346b96a9114` | 12 Dec 21:43 |
| `src/app.js` | `05e740279ba4` | 13 Dec 00:11 |
| `src/export.js` | `290871403a4c` | 12 Dec 21:46 (**new file**: image, PDF and email-file output) |
| `index.html` | `32d4adfc008c` | 13 Dec 00:11 |
| `tests/core.test.js` | `44dd292bb5d5` | 12 Dec 21:24 |
| `tests/qa-regressions.test.js` | `f275f5f2bfca` | 12 Dec 17:35 (unchanged since round 2) |
| `tests/export.test.js` | `ce0b1a317023` | 12 Dec 21:46 (**new file**) |

If the hashes differ when you start, the build has changed again. Stop and ask the product owner.

**Verified by me, 13 Dec 00:58:**
- `npm test`: **58 of 58 pass**. Round 2 had 48. It now runs three files: `core.test.js`, `qa-regressions.test.js` and `export.test.js`.
- `node qa/round2/qa-probes-r2.js "<abs>/src/core.js" ./data/sample.csv`: **82 of 82 pass**.
- Your round 2 inputs for N1, N2, N4 and N6 still reproduce (§4).

**Nothing below has been checked by any independent reviewer.** The developer checked UI changes in headless Chrome with new tabs and downloads captured rather than opened. **No real email has been sent, and no file has been opened in Outlook, Apple Mail or Gmail.**

---

## 2. The product owner's answers: treat these as requirements

Where the owner chose differently from the developer's recommendation, it's marked **(owner overrode)**.

| Area | Owner's answer |
|---|---|
| Multiple applications section (§10) | Overview plus actions. On the report page. Exact duplicates included and marked merged. Emails name the other job, its manager and its status. |
| Delete rows (§11) | Delete applies to this report only. Keep or Delete per row, nothing else. List **everyone** with more than one row ("the point is to filter out possible errors"). Deleted rows are shown as "removed by you". |
| Suggested deletions (§12) | Suggest the delete and add a **Delete all suggested** button; don't pre-select Delete **(owner overrode)**. Exact copies suggested too. The picked row is tagged "your choice". |
| Step names (§15) | Owner's names: 1 Clashing details · 2 Multiple applications (screen title "Multiple applications for the same candidate") · 3 Missing status · 4 Missing status dates · 5 Missing scores · 6 No managers assigned · 7 No manager email. |
| Upload log (§16) | Finish in **3 seconds at most**. Short, plain wording. The button reads **Review Data**. |
| Email table (§17) | "Total wait time" = days in the current status (same number as before). Status date right after Status, written "12 Nov 2026". Typed-in dates marked with `*` and a footnote. |
| "None" label (after §17) | Say **No manager assigned yet** instead of "none". |
| Retake (§19) | **Retake needed:** stays Assessment Completed, goes on the manager's list, next step "Arrange a retake". **Score not found:** judged normally, with a note in the email. Optional reason text. This report only. |
| Email format (§21) | **Picture of the table plus a PDF (owner overrode** the recommendation to keep a text table). Which email app is used: "not sure / it varies". Wanted: "click the button, then it already has a composed message + the image + the PDF". Built as a ready email file for desktop apps, with a copy-and-attach fallback for web mail (owner accepted). Keep "Copy as text". |
| Send with… (§22) | One paste for Gmail or Outlook web is acceptable. Menu: Gmail, Outlook on the web, Outlook desktop, Apple Mail. Remember the choice, with a "change" link. Show a one-time tip for desktop apps. |
| Send step (§23) | Comes after the summary. **One manager at a time** rather than a list view (*corrected 13 Dec: the developer didn't recommend either option, so this was the owner's choice, not an override*). Auto-mark "Sent ✓" when Send is clicked, with undo. Managers with nothing stuck still get an email. |

---

## 3. What changed (CHANGELOG section numbers)

### Data and review changes

**§10 Multiple applications section (decision 22).**
- Groups everyone with more than one row by person; on the sample that's 7 people.
- Each application shows its outcome, manager, and what was done with its rows.
- **Pick the correct details** opens step 1, with undo.
- "Also applied for … (manager · status, days)" in emails, or "record being checked" while rows still clash.

**§11 Delete rows (decision 23).** Step 2 has Keep or Delete for each line.
- Deleted rows are left out of the lists but still counted: "N rows removed by you for this report".
- Deleted rows can be undone from the section, "Details you filled in", or the step itself.

**§12 Suggested deletions (decision 23).**
- The row not picked in step 1 and exact copies get **suggested: delete**.
- **Delete all suggested (N)** button.
- Clashes with no pick yet (Tara Reyes) stay "check".
- **Fixed after the owner found it:** the summary showed 7 lines of "?: row". Saving step 2 recorded *people* as filled-in items. Step 2 no longer writes to the summary, and the summary skips anything it can't name.
  - **Verified by me (code reading, 12 Dec 19:30):** only steps 1, 3–5 and 6 write to `wiz.handled`.
  - **Not covered by any automated test.**

**§13 No manager email step (decision 24).**
- Lists each manager in the file, plus any the user assigned, with saved / not saved status and an email box.
- An address without "@" and "." is refused.
- "Only show missing addresses" filter.
- **No automated test.**

**§14 Multiple applications screen redesign.**
- Shown as a real table, with one heading row per person and a tag: looks fine / N to check / N suggested.
- Short notes. A Keep/Delete switch.
- Row notes now carry a `kind` (copy, conflict, chosen, not-chosen, used, older, separate, removed), which the tests check instead of the wording.

**§17 Status date in emails (decision 26).** Status date column, "Total wait time", `*` for typed-in dates with a footnote. The plain-text version reads "Interview Requested since 11 Nov 2026, 31d, 28d overdue".

**After §17: "No manager assigned yet"** replaces "none" in step 2. If a manager is assigned in step 6 or by a saved rule, it shows "Name (assigned by you)".

**§19 Score not found / Retake needed (decision 27).**
- Each row in step 5 has an "or…" menu and an optional reason. A typed score wins over the menu.
- **Retake needed:** the candidate goes on the manager's list **even if not overdue**. Next step "Arrange a retake". "Overdue by" shows "—" when not overdue.
- **Score not found:** judged normally, with a note in the email.

### Wording and flow changes

**§15 Plain step names (decision 25).**
- The owner's names are used everywhere in the fix window, the report section and the README.
- **Not renamed:** the sidebar items "No hiring manager" and "Needs a human check", and the reasons listed under "Needs a human check" (e.g. "Conflicting rows for the same application"). The developer asked the owner whether to rename these; no answer is recorded.

**§16 Upload log.**
- A fixed finish 2.5 s after the file is chosen. Remaining lines speed up if the page is busy.
- About 12 short lines on the sample, ending "Done. Every row is accounted for".
- The button is renamed **Review Data**.
- Developer's timings: sample about 2.5 s; 12,000 rows 2.1–2.5 s.

**§18 Summary as a table.**
- Counts at the top: filled in, removed, still missing, manager emails.
- One table (Candidate · Job · What changed), grouped by step, showing the new value.
- Removed rows are in a red group; skipped items in amber.
- **Fixed:** step buttons on the summary showed ✓ for skipped steps; they now show "(N missing)".

### Email output (all new; the main risk area)

**§20 "Open in email app" did nothing.**
- **Cause:** email links over about 2,000 characters are silently ignored on Windows. The sample's links were 4,000 and 2,291 characters.
- **Fix:** copy the email to the clipboard, then open a short link with only the address and subject.
- §21–22 later replaced this button.

**§21 Picture plus PDF (decision 28), in the new `src/export.js`.**
- A picture of the table in the email body, capped at **the 40 most overdue rows** with a "Showing 40 of N; full list in the PDF" line.
- The PDF lists everyone, in landscape, with headings repeated and page numbers. The 12,000-row file gives 276 pages.
- **Open ready email** downloads an email file (`.eml`) containing the picture and the PDF, for Outlook desktop, Thunderbird or Apple Mail.
- **Copy email** copies the picture version, for web mail. **Copy as text** keeps the old text table. **Copy subject**.
- **Removed:** "Open in email app" and "Download .txt".
- **Known limit (developer's statement):** the PDF uses standard fonts, so characters outside Western European languages print as "?".
- 4 new tests: PDF structure, accented names, the 40-row cap, and the email file's parts (the attached PDF comes back byte for byte).

**§22 Send with… (decision 29).**
- One **Send email…** button opens a menu: Gmail / Outlook on the web / Outlook desktop / Apple Mail.
- The choice is remembered, with a "change" link.
- **Web:** opens the compose page with address and subject filled in. The email is already copied (Ctrl+V), and the PDF downloads at the same time to be dragged in.
- **Desktop:** uses the ready email file, with a one-time tip about Chrome's "Always open files of this type".

**§23 Send step in the fix window (decision 30).**
- **8. Send emails**, after the summary. The summary's button becomes **Next: send the emails →**, which creates the lists.
- One manager per screen: To, subject, preview, and the Send button.
- Clicking Send marks the manager **Sent ✓** with the app and time, for this report only, with undo.
- A manager with no address gets **Add it in step 7**, which returns to the same manager afterwards.
- An "All done" table at the end. **Send them one by one** button on the page. ✓ marks on email cards and in the menu.
- Pop-up messages now show on top of the window.
- **The developer did not send a real email.**

---

## 4. Your round 2 findings: current status

The owner hasn't asked for any of these to be fixed.

| # | Round 2 severity | Status now | How I know |
|---|---|---|---|
| N1 Quoted line break treated as a stray quote | High (regression) | **Still reproduces** | **Verified by me**, 00:58 |
| N2 Trailing comma on every row sends the whole file to review | High (regression) | **Still reproduces** | **Verified by me**, 00:58 |
| N3 Upload log claims every row is accounted for when lines were swallowed | High | **Still present.** The log was rewritten (§16), but its last line is now an unconditional "Done. Every row is accounted for" (`app.js:275`) | **Verified by me** (code reading) |
| N4 Day-first dates with a time are misread | Medium | **Still reproduces** | **Verified by me**, 00:58 |
| N6 Missing middle value creates manager "Offer Sent" | Medium | **Still reproduces** | **Verified by me**, 00:58 |
| N9 12,000-row timings | Low | Not re-checked. The fix window now has 8 steps and an export module | Please re-measure, including PDF generation |
| N12 Old and future dates can't be fixed in the window | Low | **Still open.** The developer confirmed it on 12 Dec and proposed adding them (and unknown statuses) to steps 3–4. The owner hasn't answered | Session log |
| N13 Docs out of date | Low | **Partly still true** | §6 |
| N5, N7, N8, N10, N11, D19 | Medium / Low | Not re-checked; no fix requested | Please confirm |

Your three decision questions (N7, N11, N4/N5) are still unanswered by the owner.

---

## 5. Suggested areas to attack

These are my suggestions; I haven't tested any of them.

**Email output (new, and never tested end to end)**
- Open the `.eml` file in Outlook desktop and Thunderbird, and Apple Mail if one is available. Check that To, Subject, the picture and the PDF are all present, and whether it opens as an editable draft.
- Paste **Copy email** into Gmail and Outlook web. Does the picture survive? (The developer warns that Gmail may drop pasted pictures.)
- The PDF with names in non-Latin scripts (they'll print "?"; is that disclosed to the user?), very long names and jobs, and `&`, `<` and quotes in names.
- The 40-row cap in the picture: exactly 40, 41, and 0 stuck with only on-track candidates.
- 12,000 rows: time PDF generation (276 pages) and check memory. Does the page freeze?
- **Privacy:** the picture and PDF should show only that manager's candidates. Check that the "also applied for" note doesn't reveal more than job, manager, status and days.
- The Gmail and Outlook-web compose links with an address containing `+` or an apostrophe, and a subject with `&` or `#`.

**Send step (§23)**
- Sent ✓ is set when Send is *clicked*, not when an email leaves. Check that undo works, and that marks reset on a new upload and don't survive a reload.
- Add an address via "Add it in step 7": does it return to the right manager with the address filled in?
- Go Back from step 8 into step 6, reassign a manager, then come forward again. Are the lists, previews and sent marks still right?
- A manager with no candidates at all (assigned, then unassigned). Is there an empty email?

**Retake (§19) and the count invariants**
- A Retake candidate who isn't overdue is listed as stuck. Does `stuck + review + onTrack + closed = applications` still hold, and is the candidate counted only once?
- Retake on a candidate whose score is then typed in: the typed score should win.

**Summary and steps (§12, §18)**
- The four "?: row" checks from the previous version of this document: the owner's sequence, deleting every row of one application, Back and changing deletes, and deletes only.
- The step chips' "(N missing)" counts against the "still missing" count, on the messy and qa-mix fixtures.

**Upload log (§16)**
- The 3-second promise on a slow machine (CPU throttled in DevTools) and on 12,000 rows.
- N3 on `tests/fixtures/stray-quote.csv`.

**Saved state (new localStorage entries)**
- The remembered email-app choice and the one-time tip. Are they cleared by Settings → Reset? Are they harmless if corrupted?

---

## 6. Documents that don't match the build

| Document | Problem |
|---|---|
| README "What counts as stuck" table | Still says Interview Scheduled → "Confirm the interview happened" (removed by decision 21), and lists only Rejected as finished. `docs/SUGGESTED-EDITS-NEXT-STEP.md` has the fix, **not applied**. |
| README, alternative test command | `node --test tests/core.test.js` runs 1 of the 3 test files. |
| decisions.md #20, CHANGELOG §9 | "Under a second" per screen: contradicted by N9. |
| CHANGELOG §9 | "A real UK export is read day-first": not with times (N4) or one US-style date (N5). |
| Upload log, final line | "Every row is accounted for", even when it isn't (N3). |
| `docs/KNOWN-LIMITATIONS.md`, `NOTE-DRAFT.md`, `SUBMISSION-CHECKLIST.md`, `DECISION-LOG.md` | Written 12 Dec 16:32. They predate decisions 15–30. **The documentation agent will update them; ignore them this round.** |

## 7. Still not verified by anyone

- **Sending a real email** through any route, and opening the `.eml` file in any email app.
- Pasting the picture email into Gmail or Outlook.
- Firefox, Edge and Safari. All browser runs used headless Chrome.
- A clean-machine setup from the README in under 10 minutes.
- Screen readers, keyboard-only use, and two tabs open at once.
- Real Discovered exports.
