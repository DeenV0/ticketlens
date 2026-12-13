# TicketLens model card

## Purpose

Practice routing IT support requests in English and Vietnamese. Predictions are suggestions for a human reviewer. The tool cannot establish business impact from prose, resolve incidents, evaluate employees or authorize operational decisions.

## Reproducible experiment

The generator uses a fixed seed (2026), five categories, ten issue phrases per category and ten contextual suffixes. It creates 5,000 synthetic tickets from 1 September through 29 November 2026. There are repeated descriptions. The sample represents simulated rules and frequencies, not an actual company.

For each category, phrase indices 0–7 are available for training and 8–9 for testing. The split has 4,000 training rows and 1,000 holdout rows, with no exact description overlap. Context suffixes and individual words can recur. This is a limited template holdout, not a production validation.

- Category uses description only. Text is lowercased, stripped of Vietnamese accents and tokenized. TF-IDF vocabulary and IDF weights are fitted only on training descriptions.
- Priority uses two categorical features only. Scope runs from individual to team to organization. Urgency runs from deferrable to disrupted to blocked. The synthetic rule is P4/P4/P3, P3/P3/P2, P2/P2/P1 across the three rows, with a 9% chance of attempting an adjacent shift, clipped to P1–P4. Both sets share this rule. This task approximates the generator.
- Neither task uses resolution duration, SLA outcome, agent or post-resolution status. The browser runs the exported Logistic Regression weights. A top softmax score below 45% triggers manual review. Unknown text with no vocabulary overlap returns no category. This threshold is illustrative. Scores are not calibrated confidence intervals.

## Held-out results

| Task | Model | Accuracy | Macro precision | Macro recall | Macro F1 |
| --- | --- | ---: | ---: | ---: | ---: |
| Category | Logistic Regression | 1.0000 | 1.0000 | 1.0000 | 1.0000 |
| Category | Multinomial Naive Bayes | 0.9580 | 0.9512 | 0.9594 | 0.9496 |
| Category | Random Forest | 0.9130 | 0.9327 | 0.9028 | 0.8988 |
| Priority | Logistic Regression | 0.9320 | 0.9375 | 0.9317 | 0.9345 |
| Priority | Multinomial Naive Bayes | 0.7300 | 0.5701 | 0.6334 | 0.5980 |
| Priority | Random Forest | 0.9320 | 0.9375 | 0.9317 | 0.9345 |

Macro scores give equal weight to each class. Rows of the confusion matrix represent actual labels. Columns represent predictions. The perfect category result reflects a small, separable phrase vocabulary and repeated test patterns. It should not be presented as an estimate of accuracy on live tickets. Before any operational use, test on consented, redacted real tickets with independent labels and a time-based holdout.

## Version 3.0

[The SLA benchmark](SLA.md) covers a separate statistical estimate and temporal evaluation. Triage lists up to four normalized input terms with positive contributions to the leading class relative to the runner-up. The ranking uses term frequency times IDF times the difference between class weights. The common positive normalization does not change that order. Intercepts and negative contributions still affect the result. These terms explain the fitted model only.
