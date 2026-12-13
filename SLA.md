# TicketLens 3.0 · SLA risk

[Try the demo](https://kaivo.info.vn/ticketlens/) · [Estimator](ticketlens/risk.js) · [Reproduce the benchmark](benchmark_sla.py)

## Decision

Which open tickets deserve a closer look before the deadline? The sample has 278 open tickets. Of these, 268 are already late and 10 are still within target. The queue orders these ten by minutes remaining. An estimate gives context for manual review. Tickets are never reassigned automatically.

## Data flow

```mermaid
flowchart TD
 A[Local CSV or synthetic snapshot] --> B[Validate IDs and durations]
 B --> C[Closed durations divided by target]
 B --> D[Filtered open tickets]
 C --> E[Sorted reference groups]
 D --> F[Check deadline and age]
 F --> G[Eligible open tickets]
 E --> H[Conditional miss rate]
 G --> H
 H --> I[Queue and Excel export]
```

For a ticket that has consumed fraction f of its target, find closed cases that took more than f of their own target. Divide the number of misses by that reference count. A ticket closed exactly at target counts as met. For example, if 30 closed tickets lasted past the halfway point and 15 exceeded their deadlines, the estimate at halfway is 50%.

The default pools priorities after dividing durations by the applicable target. The alternative restricts the reference to the same priority. Search and filters only narrow the displayed queue. Changing the SLA targets also changes historical labels. Below 30 comparable outcomes, the estimate is blank. A sample of 30 still carries substantial uncertainty.

## Time split and model comparison

Run the following from the repository root with Python 3.12.

    python -m pip install -r requirements.txt
    python benchmark_sla.py
    node test.cjs

The benchmark uses the deterministic simulator and default targets. Day 60 separates the first 60 opening dates from the last 30. Training excludes records whose latest possible closing date overlaps the test period. This leaves 3,146 training and 1,529 test records. Only eventually closed records are included. At each landmark the evaluator retains records still unresolved at that instant. Final duration supplies the outcome and the historical at-risk set. No classifier receives final duration as a feature.

| Target elapsed | Test cases | Misses | Pooled Brier | Priority Brier | Logistic Brier |
| --- | ---: | ---: | ---: | ---: | ---: |
| 25% | 866 | 239 | 0.19984 | 0.20076 | 0.20073 |
| 50% | 621 | 239 | 0.23679 | 0.23929 | 0.23924 |
| 75% | 420 | 239 | 0.24582 | 0.24883 | 0.24872 |
| 90% | 296 | 239 | 0.15551 | 0.15644 | 0.15636 |

Brier is mean squared probability error. Lower is better. Each landmark fits a separate logistic regression with one-hot priority. The pooled method had the lowest error in each row. At 50%, its ROC AUC was 0.5000 and both priority models scored 0.4856. There is no evidence of useful individual ranking at a fixed landmark. That is why the queue uses deadline order. Repeated landmarks share cases and the model choice uses this comparison. A fresh independent test is needed for external performance claims.

## Limits and privacy

The generator scales duration to the target, so pooling works particularly well here. The snapshot omits outcomes of unresolved cases, which can bias estimates down. Imported CSV results use the current file as a cross-sectional reference and assume closed outcomes are already known at snapshot time. Historical replay needs dated snapshots. Validate on representative local data and account for censoring, working hours and priority changes before operational use.

Use anonymized records. The browser processes the file in memory. The separate triage classifiers stay fixed when a CSV is loaded. The exported queue includes IDs, timing and counts. Handle exported files as sensitive data.
