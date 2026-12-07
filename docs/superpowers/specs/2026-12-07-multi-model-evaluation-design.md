# Multi-model evaluation with aggregation, 70/20/10 split

Date: 2026-12-07
Status: approved by the owner in conversation ("fold it to the plan, and execute it")

## Intent

Today `training/train.py` fits three classifiers, picks one on validation, and throws the other two
away. Every number downstream — the model card, the held-out evaluation, `evaluate_modern.py` —
describes that one winner. Two consequences:

1. The reported quality is one model's, not the honest reading of what the features can do.
2. With a 10% validation set, "pick the winner from five models" is a coin toss dressed as a
   decision: differences under about 0.01 macro F1 on 10% of the data are noise.

So the evaluation reports every candidate *and* their aggregate, and the aggregate is the headline.
The owner also wants the split changed to 70% fit / 20% test / 10% validation.

A third item was folded in during the same conversation: the model card shows nine metrics all above
0.96, which invited a fair challenge from the owner's professor. The numbers are arithmetically
correct but measured on a ~52/48 phishing/legitimate test mixture drawn from the same corpora as
training. The page must say so, and it currently renders its synthetic/real caveat on the wrong
branch.

## Goals

- Fit 70% of the data, test on 20%, validate on 10%, by group in both split modes.
- Evaluate five candidates plus a URL-only floor on the same partitions.
- Report per-candidate metrics and three aggregations (mean, median, majority vote) of calibrated
  probabilities, with a McNemar test between the aggregate and the best single candidate.
- Score every candidate and the aggregate on the 2026 holdout in `evaluate_modern.py`.
- Make the model card state the test composition and the out-of-sample numbers, and fix the swapped
  caveat.

## Non-goals

- **The ensemble is not served.** `release/model/` keeps a single classifier, one calibrator, and
  one SHAP path. Serving a vote would mean averaging SHAP contributions across explainers, changing
  `shap_engine`, the faithfulness test, and the 512 MB Render ceiling (peak RSS is already 257 MB).
  That is a separate change, taken only if these numbers show the aggregate is materially better.
- No stacking / meta-learner. Explaining a stack needs `KernelExplainer` in the request path.
- No new dependencies. `lightgbm` and `catboost` are not installed; ExtraTrees and
  HistGradientBoosting ship with scikit-learn.
- No retraining of the shipped model in this change. The new split and report apply to the next
  training run; `backend/release/model/` is untouched.

## Approaches considered

**A. Aggregate for evaluation only (chosen).** Train all candidates, calibrate each on validation,
aggregate, report everything; ship the best single model exactly as today. Zero risk to the serving
path, and it answers the question actually asked ("a more accurate reading").

**B. Serve the ensemble.** Wrapper artifact whose `predict_proba` averages members. Real lift
possible; cost is the explanation path, artifact size, and memory. Deferred until A proves it pays.

**C. Stacked meta-learner.** Best accuracy in theory, opaque explanation, nested splits needed.
Rejected.

## Design

### Split

`TEST_SIZE = 0.20`, `VAL_SIZE = 0.10` in `training/train.py`.

- Temporal: newest 20% of groups test, next 10% validate, oldest 70% fit.
- Grouped: `split_groups(groups, 0.20)` for test, then `0.125` of the remainder for validation.
- Shares are counted in **groups**, not messages; the run prints both so a dominant sender is
  visible rather than hidden.
- Reported caveat: 10% validation makes isotonic calibration coarse and selection noisy. That is
  precisely why the aggregate, not the winner, is the headline.

### Candidates

`logistic_regression`, `random_forest`, `extra_trees`, `hist_gradient_boosting`, `xgboost`. The
URL-only random forest stays as the "existing approach" floor and is **excluded** from the
aggregate: it is a baseline, not a peer.

### Aggregation

Each member gets its own isotonic calibrator fitted on validation (raw scores do not share a scale,
so averaging raw probabilities would be dominated by the sharpest model). Then, over the calibrated
probability vectors:

- `mean` — equal weight, the headline.
- `median` — robust to one member going wrong.
- `vote` — majority at 0.5.

Operating points for the aggregate are read from its calibrated **validation** probabilities, never
from test. McNemar is exact (binomial on discordant pairs) against the best single member, so
"the aggregate is better" is a tested claim.

### Artifacts

`<out>/<tag>/members/<name>.joblib` and `<name>.calibrator.joblib`, plus `members/index.json` with
the member list and which ones vote. `release_model.py` copies only `ARTIFACTS`, so `members/`
cannot reach `release/model/` or the Docker image.

`meta.json` gains an `ensemble` block: members, aggregation, aggregate test metrics, McNemar.
`metrics` stays the selected single model's, because that is what is served.

### `evaluate_modern.py`

If the model directory carries `members/index.json`, score every member and the aggregate on the
same modern addresses and add a `models` section to `evaluation.json` and `evaluation.md`. The
existing single-model report is unchanged, so nothing downstream breaks.

### Model card

- Fix the swapped conditional in `frontend/src/pages/Model.tsx` (synthetic branch currently gets the
  real-corpus sentence).
- Expose `split` and `n_samples` on `GET /api/model` (both already exist in `meta.json`); show the
  test-split size and composition in the table caption.
- State plainly, on the real-model branch: the test set is drawn from the same corpora, about half
  of it phishing, and at the measured false-positive rate 2% phishing mail gives roughly one true
  alarm per two false ones. Cite the 2026 holdout numbers (recall 0.770, FPR 0.018, F1 0.829) with
  the `docs/22` reference.

## Left to the builder

- Wording of the model-card caveat, within the facts above.
- Whether to make the aggregate the *selected* model when it wins on validation rather than only
  reported. Not done here: it would change what ships.
- Real-corpus training and the 2026 holdout run are the owner's to launch (20-40 minutes per seed
  sweep); this change verifies on the synthetic path and the unit tests.
