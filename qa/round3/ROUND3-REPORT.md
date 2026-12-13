# QA round 3: Stuck Candidates

**For:** the product owner · **By:** independent QA · **Date:** 13 Dec 2026
**Build tested:** the hashes in `docs/CHANGES-FOR-QA-ROUND3.md` §1. I checked all 7 before starting, and they matched. The build didn't change during testing.
**Rules followed:** I changed nothing outside `qa/round3/`. Your decisions in §2 of that document were treated as requirements. A check is only marked passed if I ran it. Every finding below is **CONFIRMED** (I reproduced it) unless it says **SUSPECTED**.

---

## 1. Summary

- **The new email output mostly works.** In Chrome I downloaded these from the real page:
  - the picture;
  - the PDF;
  - the ready email file (.eml).

  All are structurally valid: the email file has the right parts, and the PDF attached to it is byte-identical. The 12,000-row PDF has 276 pages, takes about 0.5 s and froze the page for about 0.2 s. The Send step, Sent ✓, undo and "Add it in step 7" all behave as described.
- **Nobody has opened the email file in a real email app.** There is no email app on this machine, so that and pasting into Gmail or Outlook were **NOT RUN**. These need a person before submission (§5).
- **Your three High findings from round 2 are all still present:**
  - **N1:** a quoted line break, such as in a Notes column, is treated as a stray quote.
  - **N2:** a trailing comma on every row sends the whole file to review.
  - **N3:** the upload log ends with "Done. Every row is accounted for" even when lines were swallowed.
- **New defects:** none Critical or High; 2 Medium and 9 Low (§3). The two Medium ones:
  - **R3-1:** a manager whose candidates are all finished gets an empty email in step 8, while step 7 says "no email this week".
  - **R3-2:** the PDF prints "?" for letters such as Š, Ž and Ł, and the user is never told.
- **Count rules hold.** 2,000 random runs mixing deletes, row picks, Retake / Score not found and typed-in values over every fixture found no violation. "?: row" is gone in all four sequences.
- **No regressions.** My round 2 browser suite passes except the known N1, N2 and N9 and one probe made out of date by the email change. Developer tests: 58/58. Round 2 probes: 82/82.

## 2. Verdict on each change

| CHANGELOG | Change | Verdict | Evidence (Appendix A) |
|---|---|---|---|
| §10 | Multiple applications section, "Also applied for…" in emails | **Works.** I drove step 2 and the email notes, but not the page section's own buttons. | B-02; the picture shows "Also applied for HVAC Technician (Mike Torres · Interview Requested, 22 days)" |
| §11 | Delete rows | **Works**, with one edge (R3-5) | B-03, H-c, C-12, C-20 |
| §12 | Suggested deletions, Delete all suggested, "?: row" fix | **Works**, with one edge (R3-7) | B-02, B-03, B-05, H-b/c/d |
| §13 | No manager email step | **Partly works.** The refusal, saving and filter work, but there's a contradiction with step 8 (R3-1). | B-04, C-01, F-01 |
| §14 | Multiple applications screen redesign | **Works** | B-02, screenshot `B-02-multiple-applications.png` |
| §15 | Plain step names | **Works.** The sidebar names are unchanged, as the documentation says; that's still waiting for your answer. | B-01 chips |
| §16 | Upload log: 3 s, Review Data | **Partly works.** 2.5 s every time at normal speed. **4.0–4.4 s** for 12,000 rows on a 4× slower CPU (R3-8). The last line is still unconditional (N3). | A-* |
| §17 | Status date, Total wait time, `*` footnote | **Works** | X-30, X-31, picture |
| §18 | Summary as a table, "(N missing)" chips | **Works.** The chips equal "still missing" on sample, messy and qa-mix. | B-05, I-* |
| §19 | Score not found / Retake needed | **Works.** One small page/email mismatch is SUSPECTED (R3-9). | C-01…C-05, B-05 |
| §20 | "Open in email app" fix | **Replaced** by §21–22; the button no longer exists | — |
| §21 | Picture + PDF + ready email file | **Partly works.** Structure is valid and the 40-row cap is right, but see R3-2, R3-3 and R3-10. **Opening in an email app: NOT RUN.** | X-01…X-27, J-*, downloads check |
| §22 | Send with… menu | **Works in Chrome**: menu, remembered choice, "change", one-time tip, Gmail link encoding. Real apps NOT RUN. See R3-4. | B-07…B-09, E-* |
| §23 | Send emails step | **Works**, apart from R3-1 and R3-6 | B-06…B-10, C-01, D-01, E-01 |

## 3. New defects, ranked

Full reproduction steps are in Appendix B. Each script output in `qa/round3/out/` gives the exact actual values.

| # | Severity | Defect | Status |
|---|---|---|---|
| R3-1 | **Medium** | **A manager whose candidates are all finished** (e.g. all Rejected): step 7 says "only finished candidates (no email this week)". Step 8 still lists them and says "Nobody is stuck… the email still goes out so they know their candidates are on track", though they have **none**. It then asks for an address ("Add it in step 7") and counts them in "N of M sent". Their email is "No follow-ups needed… No candidates need a next step." | CONFIRMED (F-01, X-11) |
| R3-2 | **Medium** | **The PDF garbles names, with no warning.** Š, Ž and Œ print as "?", though the PDF's own font encoding has them: "?árka ?ák". Letters outside it print "?": "?ukasz Wójcik", "??" for 王伟. The picture shows them correctly, so the manager's attachment disagrees with the email body. Neither the page nor the README warns about this; only decisions.md #28 mentions it. | CONFIRMED (X-06, X-07) |
| R3-3 | Low | **Ready email file: attachment header.** A manager name with a double quote (e.g. `Michael "Mike" Torres`) breaks the PDF's file-name header: a mail reader takes `Follow-up list - Michael `. A non-ASCII manager name (José Peña) is written raw into the headers rather than encoded. Many apps tolerate this; I couldn't test one. | CONFIRMED structure (X-24, X-25); effect in apps NOT RUN |
| R3-4 | Low | **Pop-up blocked, still marked "Sent ✓".** With Gmail chosen and the new tab blocked, the user is told "Your browser blocked the new tab…", yet the manager is marked Sent ✓ (Gmail). | CONFIRMED (K-01; the blocker was simulated in the page) |
| R3-5 | Low | **Deleting every row is a dead end.** The page says "Every candidate row has been removed. Undo some of the removed rows". No undo is visible, Fix missing details won't reopen, and the fix window stays on "Ready to create the lists". Only uploading again recovers. | CONFIRMED (G-01) |
| R3-6 | Low | **Sent marks outlive a changed list.** After Send, going Back to step 6 and moving a candidate to Mike Torres changes his list (9 → 10 stuck). He stays "Sent ✓", with no hint that the email he got is now out of date. | CONFIRMED (D-01) |
| R3-7 | Low | **Deleting the row you picked.** Pick Rosa's line 6 in step 1, then delete line 6 in step 2. She is then judged silently on line 48 ("New candidate"), the row you rejected, and nothing in her notes says so. | CONFIRMED in core (C-13); not driven in the page |
| R3-8 | Low | **Upload log over 3 s on a slow machine:** 12,000 rows with the CPU slowed 4× takes 4.0 / 4.3 / 4.4 s. Normal speed and the sample stay at 2.5 s. | CONFIRMED (A-large-12000, CPU 4x) |
| R3-9 | Low | **Retake not yet overdue:** the email shows Overdue by "—", but the page card prints `plural(overdueDays)`, i.e. "0 days". | SUSPECTED (core value confirmed in C-06; card wording from reading `app.js`) |
| R3-10 | Low | **A PDF row taller than a page runs off the bottom.** This happens from 36 applications by one person under one manager. Very rare. | CONFIRMED (X-10b) |
| R3-11 | Low | **12,000 rows, step 8:** "Next: send the emails" takes 1.6–2.0 s, with one 1.5 s freeze while it builds the picture and the whole PDF for the preview. It works, but it's the slowest click in the tool. | CONFIRMED (J-01, N-01) |

## 4. Round 2 findings now

| # | Round 2 | Now | Evidence |
|---|---|---|---|
| N1 Quoted line break treated as a stray quote | High | **Still present.** A B goes to "Needs a human check", with no manager. | Q-03, Q-03b, M-N1, U-15a |
| N2 Trailing comma on every row → all to review | High | **Still present.** 0 stuck, 2 to check. | R-01, M-N2, U-15b |
| N3 Upload log all-clear when lines were swallowed | High | **Still present.** The log warns "Some rows are jumbled together", then ends "✓ Done. Every row is accounted for". The page line is correct. | A-N3, screenshot `A-N3-stray-quote-log.png` |
| N4 Day-first dates with a time misread | Medium | Still present | D-02 |
| N5 UK file + one US date → all to review | Medium | Still present | D-01 |
| N6 Missing middle value → manager "Offer Sent" | Medium | Still present | R-04 |
| N7 Name typo / accents → two applications | Medium (your decision) | Still present; no decision yet | I-01, I-03 |
| N8 Job "TBD" blocks duplicate check | Low | Still present | P-02 |
| N9 12,000-row timings | Low | **Still present:** screens 0.64–1.01 s (over 1 s once in 3 runs); step 8 1.6–2.0 s. **PDF is fine:** 276 pages in 0.44–0.48 s. | N-01, J-02 |
| N10 "Mike Torres, Jr." → "Hi Jr.," | Low | Still present | E-01 |
| N11 "Check the date" warnings go to the manager | Low (your decision) | Still present | `out/n11-check-output.txt` |
| N12 Old/future dates can't be fixed in the window | Low | Still present: they go to "Needs a human check"; only the blank date reaches "Missing status dates" | `out/n12-old-future-dates-output.txt` |
| N13 Docs out of date | Low | **Partly still true.** See §6 and Appendix C. | — |
| D18 Long mailto links | — | **Probe outdated:** mailto was removed (§20–21) | E-03, E-34, U-16 |
| D19 `sep=` line | Low | Still present | acceptance E-16 |

## 5. What I could not verify, and why

| Not verified | Why | What a person should do |
|---|---|---|
| Opening the .eml in **Outlook desktop, Thunderbird or Apple Mail**: draft or read-only, picture shown, PDF attached | No email app on this machine (only an unused "Windows Mail" folder) | Open `qa/round3/tmp/browser-dana.eml` in each app. Check it opens as an **editable new message** with To, Subject, the picture and the PDF. The file relies on `X-Unsent: 1`, which the code comments say is for Outlook. Whether Thunderbird or Apple Mail open it as a draft is unknown. |
| Pasting **Copy email** / the Gmail flow into **Gmail and Outlook on the web** | No signed-in accounts; I blocked all outside network on purpose, so nothing reached Google or Microsoft | Paste the clipboard into both and check the picture survives. Gmail is known to drop some pasted pictures. |
| The Gmail / Outlook-web tab **opening signed in** | Same | Click Send with Gmail in a normal Chrome window |
| Chrome's **"Always open files of this type"** tip | Headless Chrome can't open downloads | Follow the tip once in normal Chrome |
| Firefox, Edge, Safari; a real pop-up blocker | Only headless Chrome; the blocker was simulated | — |
| Clean-machine setup from the README; screen readers; keyboard only; two tabs; real Discovered exports | Out of reach here | — |

## 6. Documentation against behaviour

| Where | Problem |
|---|---|
| README "What counts as stuck" table | Interview Scheduled still says "Confirm the interview happened". The tool says "Check date; record outcome", which matches what you decided. The table lists only Rejected as finished; the README's own line 83 says Rejected, Hired and Withdrawn. |
| README test command | `node --test tests/core.test.js` runs 1 of the 3 test files |
| README "It takes under 3 seconds" (upload log) | True at normal speed; not on a slow machine with 12,000 rows (R3-8) |
| README "Apple Mail… opening it shows a new message" | Not verified by anyone (§5) |
| README, page | Neither says the PDF can't print some names (R3-2) |
| README "Managers with nobody stuck still get their on-track list" | True, but managers with **only finished** candidates get an empty email too, and step 7 says they won't (R3-1) |
| decisions.md #28 "characters outside Western European ones print as ?" | Understates it: Š, Ž and Œ are Western European (Windows-1252) and still print "?" |
| decisions.md #20, CHANGELOG §9 "under a second" per screen | Still not met on 12,000 rows (N9) |

## 7. What I would fix before submission

1. **N1, N2, N3:** still High. N1 and N2 lose candidates from managers' emails on ordinary files; N3 tells the user all is well when it isn't.
2. **R3-1:** don't offer an email to a manager with no open candidates, or change step 7's wording.
3. **R3-2:** add Š/Ž/Œ and the rest of the Windows-1252 table (a small fix). Tell the user when a PDF had to replace letters.
4. **README stuck table** (one paragraph, already drafted in `docs/SUGGESTED-EDITS-NEXT-STEP.md`).
5. **Before claiming the email works, have a person open the .eml in Outlook and paste into Gmail** (§5).

Everything else can wait.

---

## Appendix A: scripts, results and how to rerun

Run from the project root. Each script only reads `src/`, `data/` and `tests/`; outputs go in `qa/round3/`.

| Script | What it checks | Result |
|---|---|---|
| `npm test` (developer's) | 58 tests | **58/58 pass**: `out/npm-test-output.txt` |
| `node qa/round2/qa-probes-r2.js "<abs>/src/core.js" ./data/sample.csv` | round 2 probes | **82/82**: `out/qa-probes-r2-on-r3-build.txt` |
| `node qa/round2/attack.js "<abs>/src/core.js"` | round 2 adversarial set | **30 pass / 12 fail**, the same 12 as round 2 (2 now probe outdated): `out/attack-r2-on-r3-build.txt` |
| `node qa/acceptance/run-acceptance.js` | round 1 acceptance | **39/45**, the same failures as round 2 (E-34 now probe outdated): `out/acceptance-runner-on-r3-build.txt` |
| `node qa/round3/export-checks.js` | PDF, picture content, .eml, email words, 12,000-row PDF | **21 pass / 3 fail / 4 info**: `out/export-checks-output.txt` |
| `node qa/round3/counts-r3.js` | count rules after deletes, picks, retakes; 2,000-run fuzz | **9 pass / 3 info, 0 violations**: `out/counts-r3-output.txt` |
| `node qa/round3/browser/run-ui-r3.js [letters]` | real page in headless Chrome, outside network blocked | **27 pass / 8 fail / 1 info, no JS errors**: `out/ui-r3-output.txt`, `browser/ui-r3-results.json`, `browser/shots/` |
| `node qa/round3/check-downloads.js` (after the browser run) | the .eml and PDFs the page really downloaded | **4/4 pass**: `out/check-downloads-output.txt`; picture and attached PDF extracted to `tmp/` |
| `node qa/round3/browser/run-ui-r2-suite-adapted.js` | round 2 browser suite on this build (regressions) | **16 pass / 4 fail** (U-15a/b = N1/N2, U-17 = N9, U-16 outdated): `out/ui-r2-suite-on-r3-build.txt` |
| `node qa/round3/n11-check.js`, `node qa/round2/browser/n14.js` | N11, N12 | still present: `out/n11-check-output.txt`, `out/n12-old-future-dates-output.txt` |

The browser run's letters are:
- A: upload log
- B: owner sequence and Send
- C: Add it in step 7
- D: Back and reassign
- E: sent marks and saved state
- F: finished-only manager
- G: delete every row
- H: "?: row"
- I: chips
- J: 12,000-row email output
- K: pop-up blocked
- M: N1/N2
- N: N9

Helpers: `lib.js` is an independent PDF reader and MIME parser, so it doesn't reuse `export.js`. `browser/cdp3.js` is the Chrome driver.

**Key measurements (headless Chrome 158, this PC):**

| Measurement | Result |
|---|---|
| Upload log | Sample 2.50–2.51 s; messy 2.50–2.51 s; 12,000 rows 2.50–2.51 s; sample at 4× CPU 2.51–2.52 s; 12,000 rows at 4× CPU **4.00–4.39 s** |
| 12,000 rows, Download PDF (Dana Wu, 4,175 rows, 276 pages, 3.4 MB) | 435–480 ms until the file is saved; 170–206 ms of blocked page per click |
| 12,000 rows, .eml | 7.0 MB (picture 1,224 KB, 1500×3721 px) |
| 12,000 rows, Email preview / Copy email | 206 / 173 ms |
| JS heap afterwards | 78 MB |
| Sample picture (Dana Wu, 26 rows) | 1500×2814 px, 817 KB; I looked at it and it reads correctly |

## Appendix B: reproduction steps for new defects

Open `index.html` in Chrome and set the report date to 12 Dec 2026. CSV header for each case: `Candidate Name,Email,Job Title,Hiring Manager,Status,Status Date,Assessment Score`.

- **R3-1:** upload `qa/round3/tmp/only-finished-manager.csv`. It contains:
  - Ann One: Dana Wu, Offer Sent, 2026-11-20.
  - Ben Two and Cat Three: Mike Torres, both Rejected.

  Then:
  1. In the fix window, step 7 shows Mike Torres as "only finished candidates (no email this week)".
  2. Click "Skip everything left and go to the emails" and choose Mike Torres.
  3. **Actual:** "Mike Torres 0 stuck · To: No email address saved · Add it in step 7 · Subject: No follow-ups needed (as of 12 Dec 2026) · Nobody is stuck for Mike Torres. The email still goes out so they know their candidates are on track."
  4. **Expected:** no email for him, or step 7 doesn't say "no email this week".
- **R3-2:** rows `Šárka Žák,s@x.com,Plumber,Mike Torres,Offer Sent,2026-11-10,` and `Łukasz Wójcik,l@x.com,Plumber,Mike Torres,Offer Sent,2026-11-10,`. Create the lists, then click Download PDF for Mike Torres.
  - **Actual:** the PDF shows "?árka ?ák" and "?ukasz Wójcik"; the picture is correct; no warning.
  - **Expected:** "Šárka Žák" (in the font's encoding). For Ł, a warning that the PDF couldn't print some letters.
- **R3-3:** manager cell `"Michael ""Mike"" Torres"`. Send with Outlook desktop and open the .eml as text.
  - **Actual:** `Content-Disposition: attachment; filename="Follow-up list - Michael "Mike" Torres - 2026-12-12.pdf"`.
  - **Expected:** the quotes escaped or removed in the file name.
- **R3-4:** choose Gmail with "Remember", and block pop-ups for the page. Click Send with Gmail.
  - **Actual:** toast "Your browser blocked the new tab…" and the manager shows "Sent ✓ Gmail".
  - **Expected:** not marked, or a clear "not sent" state.
- **R3-5:** upload `qa/round3/tmp/every-row-multi.csv`, which has 2 people with 2 rows each. In step 2 set all 4 rows to Delete and Save.
  - **Actual:** the page says "Every candidate row has been removed. Undo some of the removed rows…". There's no undo anywhere, and Fix missing details does nothing.
  - **Expected:** an undo, or re-open step 2.
- **R3-6:** sample, owner sequence through step 8; send both managers. Then:
  1. "Send them one by one", then Back, Back, Back to step 6.
  2. Change one Electrician candidate (Rosa Smith) to Mike Torres; Save, Save, Next.
  3. **Actual:** Mike has 10 stuck (was 9) and still shows "Sent ✓ Gmail".
  4. **Expected:** the mark cleared, or flagged as sent before the change.
- **R3-7:** in step 1 pick line 6 (Interview Scheduled) for Rosa Lopez; in step 2 delete line 6; Save.
  - **Actual:** Rosa is judged on line 48 (New candidate), with no note.
  - **Expected:** tell the user their pick was deleted, or keep the conflict open.
- **R3-8:** DevTools → Performance → CPU 4× slowdown. Upload `data/large-12000.csv` with the log on.
  - **Actual:** 4.0–4.4 s to "Review Data".
  - **Expected:** ≤ 3 s.
- **R3-9:** a candidate in Assessment Completed since 11 Dec, no score. Choose Retake needed in step 5.
  - **Email:** Overdue by "—".
  - **Page card** (from reading `app.js` `renderEmails`): "0 days".
- **R3-10:** one candidate applying for 36 jobs under one manager, all stuck. In the PDF, text falls below the page bottom.
- **R3-11:** upload `data/large-12000.csv` and click "Skip everything left…". Opening step 8 takes 1.6–2.0 s, with a 1.5 s freeze.

## Appendix C: documentation details

See §6. Also, the README's evidence table still calls the step 1 screenshot "rows that disagree" (line 159). Nothing else in §6 of the change document turned out to be wrong.

## Appendix D: probes made out of date by your decisions or this build

- **E-03, E-34 (mailto length) and U-16 ("Open in email app" warning):** the button and mailto links were removed (§20–21).
- **U-19 (round 2 suite):** now **passes vacuously**. It matched the old wording "Every row accounted for", but the new line reads "Every row **is** accounted for". N3 is still present; A-N3 checks it with the new wording.

## Appendix E: my own mistakes, corrected before the final run

- **B-09:** first failed because I expected a literal apostrophe in the Gmail link; Chrome writes it as `%27`, which is correct. I fixed the check.
- **M-N2:** first passed wrongly, because the page's stats text has no spaces ("0stuck"). I fixed the check; N2 is still present.
- **Round 2 suite rerun:** first stopped because its screen match `/date/` also matched the new title "…same candi**date**". Narrowed to `/status dates/`. This and the button rename are the only changes to that suite; both are noted at the top of `run-ui-r2-suite-adapted.js`.
- **Long-task figures in J-03:** each appears more than once because the observer was registered several times. Read them as distinct values: 205, 173, 252 and 937 ms.
