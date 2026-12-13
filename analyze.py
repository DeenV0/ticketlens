import argparse
import csv
import json
from pathlib import Path


def read_rows(stream):
    reader = csv.reader(stream, strict=True)
    rows = ([v.strip() for v in row] for row in reader)
    rows = (row for row in rows if row and (len(row) > 1 or row[0]))
    header = next(rows, [])
    if not header or not all(header) or len(header) != len(set(header)):
        raise ValueError("Expected unique, non-empty column names")
    for index, row in enumerate(rows, 2):
        if len(row) != len(header):
            raise ValueError(f"Record {index}: expected {len(header)} fields")
        yield dict(zip(header, row))


def analyze(stream):
    from collections import Counter
    from statistics import median

    ids, groups, times = set(), Counter(), []
    for index, row in enumerate(read_rows(stream), 2):
        if not {"id", "category", "status", "minutes"} <= row.keys():
            raise ValueError("Expected id,category,status,minutes")
        uid, group = row["id"], row["category"]
        state, duration = row["status"], row["minutes"]
        if not uid or uid in ids or not group:
            raise ValueError(f"Record {index}: duplicate or missing ID, or blank category")
        if state == "closed" and duration.isascii() and duration.isdigit() and len(duration) <= 8:
            times.append(int(duration))
        elif state != "open" or duration:
            raise ValueError(f"Record {index}: invalid status or duration")
        groups[group] += 1
        ids.add(uid)
    if not ids:
        raise ValueError("No tickets")
    return dict(total=len(ids), open=len(ids)-len(times), closed=len(times),
                median_minutes=median(times) if times else None, by_category=dict(groups))


if __name__ == "__main__":
    cli = argparse.ArgumentParser(description="Generate a local CSV report as JSON.")
    cli.add_argument("file", type=Path, nargs="?", default=Path("sample.csv"))
    cli.add_argument("-o", "--output", type=Path, help="New JSON file, must not already exist")
    args = cli.parse_args()
    try:
        with args.file.open(encoding="utf-8-sig", newline="") as stream:
            report = json.dumps(analyze(stream), indent=2, ensure_ascii=False)
        if args.output:
            with args.output.open("x", encoding="utf-8") as output:
                output.write(report + "\n")
        else:
            print(report)
    except (OSError, ValueError, csv.Error) as error:
        cli.error(str(error))
