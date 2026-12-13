# TicketLens 3.0

[Open the dashboard](https://kaivo.info.vn/ticketlens/) · [Giao diện tiếng Việt](https://kaivo.info.vn/vi/ticketlens/) · [Model card](MODEL_CARD.md)

TicketLens is a bilingual help desk portfolio project by Kai Vo. Explore a reproducible 5,000-ticket snapshot, inspect SLA compliance, import an anonymized CSV, and test two lightweight machine learning classifiers. Runs locally in a browser with no API keys.

The overview lists up to ten open tickets with the earliest deadlines, including overdue tickets and those due within 60 minutes. The count covers all matches under the current filters. Deadlines use the imported snapshot age and your current targets. Tickets without age or priority are excluded. Reloading does not advance the clock.

## New in 3.0

Open **SLA risk** to see open tickets ordered by time remaining. Compare pooled history with same-priority cases. Export the filtered queue and its assumptions to Excel. Under **ML triage**, inspect which input terms favor the top category or priority over the next candidate.

[Architecture and benchmark](SLA.md) · [Python evaluation](benchmark_sla.py) · [Queue logic](ticketlens/risk.js)

The synthetic benchmark compares three methods at four checkpoints. The simple pooled estimate had the lowest Brier error at all four. The sample provides no evidence for ranking individual tickets at a fixed checkpoint. Real imports remain local and require separate validation.

## Sensitivity check · simulated SLA

Only the P2 target changes. The 278 open tickets stay outside the denominator.

| P2 target | Met | Missed | Closed-ticket compliance |
| --- | ---: | ---: | ---: |
| 240 min | 3,963 | 759 | 83.93% |
| 180 min | 3,787 | 935 | 80.20% |

The median stays at 115 minutes. A dashboard that omits the policy change could mislead a reviewer about team performance.

[Read the case study](https://kaivo.info.vn/case-studies/#ticketlens) · [Inspect the simulator](ticketlens/engine.js)

Reproduce both rows from the repository root with Node.js.

```js
// Run in the Node.js REPL
const engine = require('./ticketlens/engine.js')
const model = require('./ticketlens/model.js')
const tickets = engine.simulate()
for (const P2 of [240, 180]) {
  console.log(engine.stats(tickets, { ...model.limits, P2 }))
}
```

## Try it

1. Open **Overview**. The sample contains 4,722 closed tickets and 278 open ones. Median resolution time is 115 minutes. Select overdue SLA and inspect the remaining records in Tickets.
2. Under **SLA targets & data options**, change P2 from 240 to 180 minutes and compare results. Reset clears filters. Reload restores default targets and sample data.
3. Use **Agents** to compare workload and median resolution time. Account for case mix and sample size before interpreting differences.
4. In **ML triage**, try “Quên mật khẩu” and change urgency and impact. Compare category and priority models under **Model comparison**.
5. Excel exports the filtered snapshot as four sheets. PDF opens the print dialog for a summary report. Choose Save as PDF. Reports cover the dashboard data, not model results.

## Data contract

Use one row per ID, UTF-8 comma-separated CSV, up to 5 MB, 20,000 rows and 50 columns. See [sample.csv](sample.csv) for a minimal input. Download the full sample in the dashboard under SLA targets & data options. Import replaces the sample in memory. Refresh discards it. The app does not send tickets to a server or train on your data.

| Field | Rule |
| --- | --- |
| id | Required, non-empty unique text |
| category | Required non-empty label |
| status | Required, open or closed |
| minutes | Required column. Blank for open, whole nonnegative resolution minutes for closed |
| priority | Optional P1 through P4. Missing priorities are excluded from SLA calculations |
| age_minutes | Optional elapsed minutes at snapshot time for an open ticket. If missing, its SLA status is unknown |
| opened | Optional YYYY-MM-DD. Records without dates are excluded from the trend only |
| agent, description | Optional text. Use pseudonyms and redact sensitive details |

Exports contain the supported fields, not arbitrary extra columns. The sample also contains impact and urgency codes for training. The browser accepts the analytics columns above. The CSV export of the generated sample includes both training fields. Excel text is written as inline strings, not executable formulas.

## Definitions

Targets default to P1 60, P2 240, P3 480 and P4 1,440 elapsed minutes. These are editable demonstration targets, not company policy. A resolution exactly on target counts as met. SLA compliance is met / (met + missed) for eligible closed tickets. Open overdue tickets are shown separately. No pause or business-hour calendar is assumed. The chart groups tickets by opening date, showing how many in each cohort are now closed. It is not a closure-date time series.

## Run and reproduce

Open ticketlens/index.html directly, or serve this repository with Python. Node 20+ is required for parity tests. Python 3.12 is recommended.

    python -m http.server 8000 --bind 127.0.0.1
    # http://127.0.0.1:8000/ticketlens/

    python analyze.py sample.csv
    python dataset.py
    python analyze.py synthetic.csv
    python -m pip install -r requirements.txt
    python train.py

The CLI analyzer and generator use the standard library. Training regenerates ticketlens/model.js. The static site mirrors the ticketlens/ directory in DeenV0.github.io. Run tests before copying a new version.

    python -m unittest -v
    node test.cjs
    python -m pip install playwright openpyxl
    python -m playwright install chromium
    python browser_test.py

The browser suite checks mobile and desktop layouts, CSV import, predictions, workbook contents and printable output.
