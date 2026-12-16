# How to run Pulse

Pulse reads the weekly applicant export from Discovered (a CSV file), shows which candidates are stuck, and drafts one follow-up email per hiring manager.

It runs in your web browser. There is nothing to install, and the file you choose is never uploaded: it is read only inside your browser.

It was built and tested in **Chrome on Windows**. The product owner also ran Pulse by hand in Chrome on **Windows** and on a **MacBook** (16 Dec), and an **earlier version** in **Microsoft Edge on Windows** (14 Dec, before the 3-step window); see the [README](README.md#evidence). Firefox and Safari have not been tested.

---

## Open the tool

1. Open <https://edison0987.github.io/Pulse/>.
2. Download a test file. Open it on GitHub and click **Download raw file** (the arrow icon at the top right of the file):

   | File | What it is |
   |---|---|
   | [`data/sample.csv`](https://github.com/Edison0987/Pulse/blob/main/data/sample.csv) | **Normal:** the sample export from the brief (47 rows) |
   | [`tests/fixtures/messy.csv`](https://github.com/Edison0987/Pulse/blob/main/tests/fixtures/messy.csv) | **Messy:** a small, deliberately broken file (27 rows) |
   | [`data/owner-tests/30-records-no-hiring-managers.csv`](https://github.com/Edison0987/Pulse/blob/main/data/owner-tests/30-records-no-hiring-managers.csv) | Product owner's test: 30 candidates, none with a hiring manager |
   | [`data/owner-tests/messy-100-records.csv`](https://github.com/Edison0987/Pulse/blob/main/data/owner-tests/messy-100-records.csv) | Product owner's messy test: 100 rows |
   | [`data/owner-tests/messy-100-records-redownload.csv`](https://github.com/Edison0987/Pulse/blob/main/data/owner-tests/messy-100-records-redownload.csv) | The same 100 rows, downloaded again with extra spaces around some values |

3. Drag the file onto the page, or click **Choose file…**.
4. Follow the steps described in "What you will see" below.

---

## What you will see

Every time you open it, a short **guided tour** starts by itself. **Skip tour** closes it; **Take the tour** at the top right starts it again; **⚙ Settings → Guide** stops it starting by itself.

The page itself only has the upload area and the report date. Everything else happens in one window:

1. **Upload log:** a short list of what the tool found in the file: candidates, duplicates, missing details. Click **Review Data**.
2. **Fix missing details** opens after every upload, with 3 steps plus a summary (a step with nothing to do is skipped):
   - **1 Please check:** one line per kind of missing detail (for example "5 have no clear status date"), with two choices. **Leave it to the hiring manager** is already picked: the email asks for the detail. A candidate with no usable date or status counts as stuck; one still within the time limit stays on track. **I'll fill it in now** gives you a box for each one, grouped by what is missing. A few things only the office can fix (a status the tool doesn't know, a damaged row, possible duplicates with no email, rows naming two hiring managers) are on the next screen. Not sure? Just click **Continue**.
   - **2 Hiring managers:** choose a manager for candidates who have none, and type any missing manager email addresses.
   - **Summary:** the results, a red bar when stuck candidates have no hiring manager, a per-manager count showing where every row of the file went, and **What the tool assumed for you**: what the tool decided by itself (for example, which of two clashing rows to use) and what was left to the hiring manager, each with a link to change it.
   - **3 Send emails:** a preview of each manager's email. **Send email…** asks which email app you use (Gmail, Outlook on the web, Outlook desktop, Apple Mail, or one of two choices that need no email account). With Gmail, a new Gmail message opens and the remaining steps are shown (paste, attach the PDF, press Send). The first time a PDF is saved, the tool asks for a folder to keep the PDFs in; **Use Downloads instead** skips that. Nothing is sent until you press Send in your own email app. The last screen says "You have completed the process" when every email is marked as sent and every candidate has a hiring manager; otherwise it says what is left. It also offers **Start again with a new file**.

   Nothing in your file is changed. **Finish later** closes the window; **Continue with [file name] →** under the upload area opens it again where you left it.

**Report date:** the tool counts "days in status" up to the report date, which is today by default. It is shown under the upload area and at the top of every screen of the window. The test data is from late 2026. To get the same results as the tests and screenshots in `evidence/`, change the report date to **1 Dec 2026**.

**Settings** (manager email addresses, "stuck after" days, remembered choices, the PDF folder) are saved in your browser only.

A step-by-step version of this guide, with a screenshot of every screen, is in Word: [`docs/How-to-run-Pulse.docx`](docs/How-to-run-Pulse.docx).

---

## Run the automated tests (optional)

You need a copy of the code (on [GitHub](https://github.com/Edison0987/Pulse), **Code → Download ZIP**, or the submission zip) and [Node.js](https://nodejs.org) 18 or newer. There are no packages to install. In the unzipped folder:

```
npm test
```

This runs 119 tests in 9 files and takes about a second.

A large file (12,000 rows) to try in the page is included: `data/large-12000.csv`. To make it again:

```
node tests/make-large-file.js 12000
```

---

## More

- [`README.md`](README.md): the full guide (weekly use for the office manager, every file explained, evidence list).
- [`rules.md`](rules.md): the definition of "stuck", written before building (four sections were updated on 15 Dec for later decisions; the original is in the git history).
- [`done.md`](done.md): the definition of "done", revised on 14 Dec as targets for the next version (the original, written before building, is in the git history).
- [`decisions.md`](decisions.md): what changed after looking at the data, and the questions for the customer.
- [`docs/KNOWN-LIMITATIONS.md`](docs/KNOWN-LIMITATIONS.md): what is still open.
