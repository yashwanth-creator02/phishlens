# 13 - Testing and evaluation

## Automated tests (`cd backend && python -m pytest -q`) - 144 passing, 1 skipped
| File | What it proves |
|---|---|
| `test_parser.py` | direct / forward-as-attachment / inline-forward parsing; inline forward marks authentication as **missing**; attachment metadata only |
| `test_features.py` | 65 unique features in 6 groups; phishing sample triggers expected features; legitimate sample is quiet; double-extension attachment; behavioural features need >= 3 history messages and detect new return-path / reply-to / link domain |
| `test_reasons_and_bands.py` | **a reason without evidence is discarded**; reasons use real values; negative contributions never become reasons; behavioural reasons suppressed on cold start; top-k with group diversity; band thresholds; generic fallback |
| `test_api.py` | health; phishing -> MEDIUM/HIGH with verified reasons; legitimate -> never HIGH; inline forward; list/detail/features/delete; empty upload 400; **auth required and users isolated** (Supabase JWT mode); webhook secret/alias/JSON form; baseline builds history and HIGH risk does not pollute it; model endpoint |
| `test_training_ensemble.py` | 70/10/20 split by group; the five-candidate set; aggregation rules; exact McNemar; per-candidate modern-mail scoring |
| `test_corpus_loading.py` | extensionless (hash-named) corpus files load; mbox plus loose files produce both classes |
The API tests train a small synthetic model once per session (about 10 s).

That placeholder model is fitted by the synthetic generator, so its calibrated score for a hand-written
sample such as `legit_newsletter.eml` sits near the LOW/MEDIUM boundary and moves with the training
configuration; it reads MEDIUM (score 44) on a 1,400-message synthetic fit. The suite therefore asserts
what any model can be held to (`legitimate mail is never HIGH`; `sender history grows exactly when the
band is LOW`) rather than a fixed band. The strict LOW promise belongs to the released model and is
measured on the 2026 holdout by `training.evaluate_modern` (docs/22, section 9); do not read the
placeholder model's band as a statement about the deployed service.

### Frontend

| Command | Scope | Result |
|---|---|---|
| `cd frontend; npm test` | Vitest + Testing Library across the API client, auth redirect helpers, case helpers, analytics helpers, theme provider, refresh context, delta UI primitive, shell, dashboard, history, model card (including DeBERTa hybrid card), login, profile, and feature table | 60 tests in 14 files |
| `cd extension; npm test` | Node `node:test` unit suite for raw `view=om` extraction, 10 MB size guard, auth refresh mutex, upload retry/cache, AI-overview anchor fallback, and Shadow DOM panel state rendering | 15 tests in 4 files; live Chrome Gmail integration verified manually |
| `cd frontend; npm run build` | type-check plus production bundle | passes |
| `cd frontend; npm run test:e2e` | Playwright smoke against a dev server | 1 passed; signed-in journey skips without `E2E_EMAIL` / `E2E_PASSWORD` |
| `cd frontend; npm run test:e2e` with `E2E_BASE_URL` set to the deployment | Playwright smoke against production | 2 passed |

The Playwright suite (`frontend/e2e/smoke.spec.ts`) is deliberately split: an unauthenticated check that runs in both
auth modes, and a signed-in journey (dashboard, history, model, how-it-works, profile, status) that needs a seeded
Supabase user. Set `E2E_BASE_URL` to run it against a deployment instead of `localhost:5173`. The vitest
`include` pattern is limited to `src/**`, so Playwright files are never picked up by the unit runner.

The signed-in journey passes against the live deployment with a dedicated test account. The credentials are not
stored in this repository - set them in your shell from an account you created in Supabase:

```powershell
cd frontend
$env:E2E_BASE_URL = "https://phishlens-gules.vercel.app"
$env:E2E_EMAIL = "<your Supabase account>"
$env:E2E_PASSWORD = "<its password>"
npm run test:e2e
```

The journey waits for the dashboard heading after clicking sign-in before navigating. Without that wait the page is
reloaded while the sign-in request is still in flight, the session is never written to storage, and the auth guard
sends the browser back to `/login` - a failure in the test, not in the app.

### Real-data evaluation harness

`backend/training/evaluate.py` runs the grouped-split experiment: URL host and sender domain are kept inside one fold,
and a random-split baseline is reported alongside for comparison. It writes `reports/evaluation.json` and
`reports/evaluation.md`.

```powershell
cd backend
python -m training.download_datasets                    # Nazario + SpamAssassin, SHA-256 manifests recorded
python -m training.evaluate                             # grouped split -> reports/evaluation.{json,md}
```

Measured result on 4,102 messages (1,390 Nazario phishing, 2,712 SpamAssassin ham), grouped split, 3,092 train /
1,010 test: **F1 0.948, PR-AUC 0.990, precision 0.968, recall 0.930, FPR 0.025**, against a leaky random-split F1
of 0.962. Method, caveats, and the exact reasons those numbers are not production accuracy are in
[17-real-corpus-evaluation.md](17-real-corpus-evaluation.md).

### Modern-mail operating points and calibration

`backend/training/evaluate_modern.py` scores a model against a modern inbox and a held-out phishing window, and
now also answers the two questions a triage tool is judged on: **recall at a fixed false-positive rate** (1% and 5%)
and **whether the score means what it says** (per-band calibration and a reliability curve). It refuses to score a
window the model was trained on unless it is told to, and it fails closed when the model's provenance cannot prove
the window was disjoint.

```powershell
cd backend
python -m training.evaluate_modern --model release/model `
  --mailbox "data/raw/mailbox" --mailbox-since 2026-01-01 `
  --phish-dir "..\.tmp\nazario-holdout-2024-2025" --phish-since 1970-01-01 --phish-until 2039-01-01 `
  --out "..\.tmp\eval-release-new"
```

Measured on the shared 2026 holdout (2,865 legitimate messages never seen in training, 788 phishing from the
2024-2025 archives): at a 1% false-positive budget the model catches 522 of 788 phishing messages at 94.9%
precision; at 5% it catches 635. The HIGH band is calibrated (predicted 0.930, observed 0.949) and the LOW band is
not (predicted 0.025, observed 0.061). Method and the full curves:
[21-modern-corpus-evaluation-plan.md](21-modern-corpus-evaluation-plan.md) section 18.

## Evaluation experiments (to run on REAL data)
| ID | Experiment | Purpose |
|---|---|---|
| E1 | proposed models vs the existing-approach baseline on identical splits | Objective 2, model selection || E2 | cross-dataset: train on one corpus, test on another | generalisation |
| E3 | temporal split (train earlier, test later) | robustness over time |
| E4 | test on LLM-rewritten / LLM-generated phishing | generative-AI robustness |
| E5 | ablation: drop one feature group at a time (script already in `train.py`) | value of each evidence group |
| E6 | error analysis of false positives / false negatives | Objective 4 |
| E7 | explanation faithfulness (deletion test, stability) + manual audit | Objective 3 |
| E8 | latency per email and per stage | feasibility of synchronous processing |

Measures: accuracy, precision, recall, F1 (macro and phishing), FPR, ROC-AUC, PR-AUC, Brier. Bootstrap 95% CIs; McNemar for paired comparisons.
Error taxonomy: FN - well-written LLM phishing, compromised sender, very short messages, image-only; FP - marketing with shortened links, automated notifications, genuine unfamiliar senders.

E1 now runs five candidates on a 70/10/20 group split: each is calibrated on validation, the run reports
the mean, median and majority vote of their calibrated probabilities, and an exact McNemar test compares
the aggregate with the selected model (`21-modern-corpus-evaluation-plan.md` section 20).
`evaluate_modern.py` repeats the comparison on modern mail. The aggregate is evaluation only; the served
artifact stays one model.

## What not to claim
Nothing from the synthetic generator. Nothing about behavioural features beyond what the semi-synthetic benchmark supports. No accuracy figure without the split procedure.
