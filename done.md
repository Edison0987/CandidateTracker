# Definition of Done

**Revised on 14 Dec 2026 by the product owner.** This replaces the definition of done written before building (11 Dec, 23:51). That original is still in the git history: [done.md at commit 5bc093d](https://github.com/Edison0987/Pulse/blob/5bc093d/done.md).

These are the targets for the next version of the tool. Each one says how it will be checked.

*Where they stand (16 Dec):* QA round 5 checked them on 15 Dec ([report, section 4 D](qa/round5/ROUND5-REPORT.md)). 2, 3, 4 and 9 passed. 5 and 6 failed, were fixed, and passed the recheck. 10 was met by copying the session logs again. **1, 7 and 8 are still open:** they need a first-time user. (The product owner, who knows the tool, timed Pulse on 16 Dec from upload to the last email prepared: 2:30 with sample.csv, and 3:41 with a messy file on a MacBook.)

## Revision acceptance criteria

1. **A first-time user can complete a typical Monday routine in under 5 minutes.**
   How it is checked: someone who has never seen the tool opens the live link and uploads [data/sample.csv](data/sample.csv). They deal with whatever the tool asks and send or save every hiring manager's email. The clock runs from opening the link to the last email being sent or saved, and must stop under 5:00.

2. **The primary workflow consists of no more than three stages.**
   How it is checked: the steps from opening the tool to sending the emails are shown on screen as no more than three stages: upload, review and send. We count the stages a first-time user goes through.

3. **Valid candidate records can be processed without resolving unrelated exceptions.**
   How it is checked: upload a file in which some rows have problems, such as [tests/fixtures/messy.csv](tests/fixtures/messy.csv). The emails for candidates whose rows have no problems can be sent without first answering the questions about the other rows.

4. **Records requiring attention are clearly identified and accounted for.**
   How it is checked: every row in the file ends up in exactly one place: a manager's email, on track, finished, needs attention, or removed with a stated reason (a blank row or a duplicate). The numbers on screen add up to the number of rows in the file. This is checked with messy.csv and the files in [data/owner-tests/](data/owner-tests/).

5. **Emails are reviewed before sending.**
   How it is checked: the user can read each email in full before sending it, including the recipient, the subject and the list of candidates. Nothing is sent until the user chooses to send it.

6. **No duplicate emails or incorrect recipients.**
   How it is checked: each upload produces one email per hiring manager. Each email goes only to that manager's address and lists only that manager's candidates. This is checked by the automated tests, and by hand by comparing the emails with the raw data.

7. **A one-page guide is sufficient to operate the application.**
   How it is checked: the first-time user in point 1 is given only a guide that fits on one printed page, and gets no other help. If they have to ask a question, the guide is not yet sufficient.

8. **A first-time user's completion time is recorded.**
   How it is checked: the attempt in point 1 is written down in [evidence/](evidence/). The record gives the date, the browser, the file used, the time taken and anywhere the user got stuck. A screen recording of the attempt is kept as well.

9. **Existing automated tests continue to pass.**
   How it is checked: `npm test` passes every existing test (84 at the time of this revision) and any new ones. The output is saved to [evidence/test-output.txt](evidence/test-output.txt).

10. **New raw agent session logs are preserved.**
    How it is checked: every agent session used for the revision is copied into [logs/](logs/), unedited except that the owner's email address is hidden. The product owner keeps the fully unedited originals privately.

The five-minute target is the product owner's own benchmark, not a requirement from Discovered.
