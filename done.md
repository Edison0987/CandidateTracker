# Definition of Done

## Customer Problem

The office manager currently spends approximately two hours every Monday manually reviewing applicant records, identifying candidates who need follow-up, and preparing individual reports for hiring managers.

The goal is to eliminate most of this repetitive work while allowing the office manager to review and resolve data quality issues before sending the reports.

## Definition of Done

The solution is complete when the office manager can upload a weekly CSV export, review candidates requiring follow-up, resolve missing hiring manager assignments, and generate ready-to-send reports for each hiring manager.

Each report must include the candidate's name, position, reason for being flagged, number of days in their current status where calculable, and recommended next action.

The tool must handle missing fields, multiple date formats, duplicate records, multiple job applications, reordered columns, additional columns, empty files, and files containing more than 10,000 records.

Data quality issues must be clearly communicated rather than silently ignored.

All candidate data must be processed locally in the browser without requiring an external API, database, or account.

The application must be runnable in under ten minutes using the repository's README instructions.

The solution must be verified through automated tests and independent manual testing before submission.

## Expected Customer Outcome

The office manager should be able to replace the repetitive spreadsheet review process with a simple upload, review, and report-generation workflow.

Actual time savings will need to be validated with the customer.