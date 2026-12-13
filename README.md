# TicketLens

Turn a help desk snapshot into a JSON report with volume per category, open backlog, closed count and median resolution minutes. The fictional sample contains four tickets, one open and three closed. Median resolution time is 20 minutes.

## Input

Use one row per unique id. Required columns are id, category, status and minutes. An open ticket needs a blank minutes field. A closed ticket needs whole minutes from 0 to 99999999. Other columns are ignored. If nothing has closed, median_minutes is null. All tickets contribute to category volume.

This is a snapshot, not an event log. Duplicate IDs are rejected to prevent double counting. Select the latest event per ticket before importing an event history. Keep raw customer tickets private.

## Run locally

Python 3.10 or later, standard library only. Open a terminal in this directory.

    python analyze.py sample.csv
    python analyze.py sample.csv -o report.json
    python -m unittest -v

Replace sample.csv with your own UTF-8 comma-separated file. Quoted fields and UTF-8 BOM are supported. Headers must be unique and nonempty. All records must match the header width. Surrounding whitespace is trimmed. Invalid input exits with a diagnostic. Output files must be new to avoid overwriting data.
