# Independent reference for spreadsheet row numbers: Python's csv module.
# Prints, for every record (blank lines included, as Excel and Google Sheets keep them),
# [first cell, number of cells]. Index i is spreadsheet row i + 1.
import csv, json, sys

with open(sys.argv[1], newline='', encoding='utf-8', errors='replace') as f:
    text = f.read()
delim = ','
first = text.lstrip('﻿\r\n').split('\n', 1)[0]
if first.count(';') > first.count(',') and first.count(';') > first.count('\t'):
    delim = ';'
elif first.count('\t') > first.count(','):
    delim = '\t'
import io
rows = list(csv.reader(io.StringIO(text, newline=''), delimiter=delim))
print(json.dumps([[r[0] if r else "", len(r), r] for r in rows]))
