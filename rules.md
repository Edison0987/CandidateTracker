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

Records without sufficient identifying information must not be automatically merged.

## 4. Missing Hiring Managers

Candidates without an assigned hiring manager are displayed in a separate unassigned section.

The user can select an existing hiring manager or add a new hiring manager.

Unassigned applications must remain visible until resolved.

Manual assignments must not overwrite the original source data.

## 5. Date Handling

The tool supports multiple explicitly defined date formats, including:

- MM/DD/YYYY
- M/D/YYYY
- YYYY-MM-DD
- Written month formats

Slash-formatted dates are interpreted using the month-first convention, based on evidence from the supplied sample.

Missing, invalid, and future status dates are flagged for manual review. The tool must not invent an inactivity duration.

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

## 8. Known Limitations

The export does not contain communication history or interview appointment dates. Therefore, current statuses are indicators that follow-up may be required, not definitive proof that a candidate has not been contacted.

The tool can only evaluate applications present in the uploaded export.

The sample does not include a unique application ID, so application identification relies on a documented composite-key assumption.

## 9. Customer Clarification

I requested any available documentation or standard operating procedures for the customer's recruitment workflow to improve the accuracy and relevance of the recommended next actions.

If documentation is unavailable, the tool will proceed using the documented assumptions above.