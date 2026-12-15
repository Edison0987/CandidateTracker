# Business Rules and Assumptions

## 1. Definition of a Stuck Candidate

A candidate is considered stuck when their application remains in an active recruitment status beyond its designated follow-up threshold.

| Status | Threshold | Suggested Next Action |
|---|---|---|
| New candidate | More than 7 calendar days | Review the application and determine the next step. |
| Send Assessment | More than 7 calendar days | Verify that the assessment invitation was sent and follow up if necessary. |
| Assessment Completed | More than 2 calendar days | Review assessment results, verify whether contact has occurred, and follow up if necessary. |
| Interview Requested | More than 3 calendar days | Verify whether an interview has been booked and send a reminder if necessary. |
| Interview Scheduled | More than 7 calendar days | Verify the scheduled interview date or outcome. |
| Offer Sent | More than 7 calendar days | Follow up on the candidate's decision. |
| Rejected | Not applicable | Exclude from active follow-up reports. |

The shorter thresholds for assessment completion and interview requests are intended to reduce delays during important recruitment stages.

Thresholds should be configurable to support different recruitment workflows.

## 2. Reporting Date

Days in status are calculated using calendar days between the Status Date and the selected reporting date.

The reporting date defaults to the current date but can be changed by the user.

Exactly seven days does not exceed the general seven-day threshold.

## 3. Candidate and Application Identification

Each application is provisionally identified using the combination of normalized email address and job title.

A candidate applying for multiple positions must be evaluated separately for each position.

Identical duplicate records are consolidated and reported.

When records for the same application have different statuses and valid, distinct dates, the latest dated record is used as the provisional current record, and the conflict is reported.

Conflicts that cannot be reliably resolved are flagged for manual review.

A candidate who was finished (Rejected, Hired or Withdrawn) and then has a later-dated active row is active again: the later row is used, and the hiring manager is told. A finished row dated the same day or later still wins (decision 70).

When the records for one application name different hiring managers, the tool does not choose between them. The candidate is held out of every email, including notes about other candidates, until the office manager picks the correct row; the picked row's manager then receives the candidate (decision 71). If the picked row is later deleted, the pick is dropped. If the rows that are left still disagree, the office manager picks again. Otherwise the candidate is held out of every email until the office manager confirms the row that is left (decision 76).

An email address that is not valid is kept so it can be corrected, but it is never used to identify a candidate: it does not merge records, link a candidate's applications, or connect different candidates (decision 76).

Records with the same name and job title and no valid email address may be one person. All of them are held for the office manager until every one is settled, by a valid email address or by confirming it as it is. The same address joins them into one candidate; different addresses keep them apart. Until then none of them is in a follow-up list, and only their own hiring manager's email says that the record is being checked; emails about other applications do not mention it (decisions 73, 76 and 77). If all of the records are finished, nothing is asked.

Records without sufficient identifying information must not be automatically merged.

## 4. Missing Hiring Managers

Candidates without an assigned hiring manager are displayed in a separate unassigned section.

The user can select an existing hiring manager or add a new hiring manager.

Unassigned applications must remain visible until resolved.

A hiring manager can be remembered for a job title. A candidate the user leaves on "skip" stays unassigned even when their job title has a remembered manager, in this report and in later ones, until the user chooses a manager. The remembered manager still applies to the other candidates, unless the user stops remembering it (decision 76).

A candidate without a valid email address can only be recognised by the row in that file. A manager or a "skip" chosen for them applies to that file only and is never carried to another upload (decision 77).

Manual assignments must not overwrite the original source data.

## 5. Date Handling

The tool supports multiple explicitly defined date formats, including:

- MM/DD/YYYY
- M/D/YYYY
- YYYY-MM-DD
- Written month formats

Slash-formatted dates are interpreted using the month-first convention, based on evidence from the supplied sample.

An active candidate whose status date is missing, invalid, unclear, or after the reporting date is considered stuck until the date is known, and the date is flagged for checking. The tool must not invent an inactivity duration.

A missing or broken email address, a missing name or a score outside 0 to 100 does not by itself make a candidate stuck. A candidate whose status and date are known and who is within the threshold stays on track, and the hiring manager's email asks for the missing detail beside their name. A candidate who is past the threshold, or who has no usable status or date, is stuck, and the email asks for the detail too (decision 72).

## 6. CSV Handling

Columns are identified by their header names rather than their position.

Additional columns are safely ignored.

Missing required columns result in a clear and actionable message.

Empty files and header-only files are handled without crashing.

Unknown statuses and malformed records are reported for review.

No application may be silently discarded.

## 7. Report Generation

Generate one actionable report for each hiring manager.

Reports include:

- Candidate name
- Job title
- Current status
- Days in current status
- Reason for follow-up
- Suggested next action

Reports are available as copyable email drafts.

Email sending remains a manual action to allow the office manager to verify the report before sending.

The preview is always the email that will be sent. An email is marked as sent only after the copy or the email window worked, and the mark is removed if the recipient's address changes. The final screen says the process is completed only when every email is sent and no candidate is left out of the managers' lists; otherwise it says how many are (decision 74).

If an email changes after it was sent (for example a new report date, different candidates or different wording), it does not count as sent until it is sent again, or the user confirms that the email already sent is fine. That confirmation covers only that version: another change asks again (decision 77).

## 8. Known Limitations

The export does not contain communication history or interview appointment dates. Therefore, current statuses are indicators that follow-up may be required, not definitive proof that a candidate has not been contacted.

The tool can only evaluate applications present in the uploaded export.

The sample does not include a unique application ID, so application identification relies on a documented composite-key assumption.

## 9. Customer Clarification

I requested any available documentation or standard operating procedures for the customer's recruitment workflow to improve the accuracy and relevance of the recommended next actions.

If documentation is unavailable, the tool will proceed using the documented assumptions above.