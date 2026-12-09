"""Train, compare, select, calibrate and register a PhishLens model.

    python -m training.train --source synthetic --n 2400 --out models --activate          # pipeline check ONLY
    python -m training.train --source corpus --phish-dir DIR --legit-dir DIR --activate   # real corpora

Outputs <out>/<version_tag>/ and, only with --activate, copies it to <out>/active/ (the directory the
API serves), plus reports/training_report.md|json. Without --activate the model stays a candidate so
an offline run can never replace the serving model. Metrics on synthetic data are a pipeline sanity
check, not results.
"""
from __future__ import annotations

import argparse
import hashlib
import json
import shutil
import tempfile
import time
from datetime import UTC, datetime
from math import isfinite
from pathlib import Path

import joblib
import numpy as np
from scipy.stats import binomtest
from sklearn.ensemble import ExtraTreesClassifier, HistGradientBoostingClassifier, RandomForestClassifier
from sklearn.isotonic import IsotonicRegression
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import (accuracy_score, average_precision_score, brier_score_loss, confusion_matrix, f1_score,
                             precision_score, recall_score, roc_auc_score)
from sklearn.model_selection import GroupShuffleSplit
from xgboost import XGBClassifier

from app.features.domain_age import CachedRdapDomainAge, HistoricalDomainAge
from app.features.feature_vector import (
    FEATURE_GROUP,
    FEATURE_NAMES,
    GROUPS,
    HYBRID_FEATURE_GROUP,
    HYBRID_FEATURE_NAMES,
    HYBRID_GROUPS,
)
from app.features.nlp_scorer import DebertaTextScorer
from app.ml.registry import SigmoidCalibrator

from . import corpus, synthetic
from .train_text_encoder import (
    build_nlp_feature_columns,
    extract_sample_texts,
    generate_oof_scores,
    load_nlp_cache,
    score_samples_hybrid,
)

REASON_MIN = {"xgboost": 0.10, "logistic_regression": 0.10, "random_forest": 0.02,
              "extra_trees": 0.02, "hist_gradient_boosting": 0.10}
FPR_CEILING = 0.03


def non_default_params(est) -> dict:
    """Only the settings that differ from the estimator's defaults.

    get_params() returns every parameter including sklearn's own defaults, and a model card that
    lists penalty=deprecated and warm_start=false shows noise instead of the choices made here.
    """
    try:
        defaults = type(est)().get_params()
    except Exception:
        defaults = {}
    out = {}
    for k, v in est.get_params().items():
        # Plain scalars only, and never NaN/inf: the model card is served as strict JSON.
        if type(v) not in (int, float, str, bool) or (type(v) is float and not isfinite(v)):
            continue
        if defaults.get(k, object()) != v:
            out[k] = v
    return out
# 70% fit, 20% test, 10% validation. Shares are counted in GROUPS (sender domain / campaign), so the
# message shares printed by the run differ whenever one group is large.
TEST_SIZE = 0.20
VAL_SIZE = 0.10


def metrics(y, p, thr=0.5) -> dict:
    pred = (p >= thr).astype(int)
    tn, fp, fn, tp = confusion_matrix(y, pred, labels=[0, 1]).ravel()
    return {"accuracy": accuracy_score(y, pred), "precision": precision_score(y, pred, zero_division=0),
            "recall": recall_score(y, pred, zero_division=0), "f1_phish": f1_score(y, pred, zero_division=0),
            "f1_macro": f1_score(y, pred, average="macro"), "fpr": fp / max(1, fp + tn),
            "roc_auc": roc_auc_score(y, p), "pr_auc": average_precision_score(y, p), "brier": brier_score_loss(y, p),
            "tn": int(tn), "fp": int(fp), "fn": int(fn), "tp": int(tp)}


def make_models(y_fit, seed):
    pos = max(1, int(y_fit.sum()))
    return {
        "logistic_regression": LogisticRegression(max_iter=2000, C=1.0, class_weight="balanced"),
        "random_forest": RandomForestClassifier(n_estimators=300, max_depth=12, min_samples_leaf=2,
                                                class_weight="balanced", n_jobs=-1, random_state=seed),
        "extra_trees": ExtraTreesClassifier(n_estimators=300, min_samples_leaf=2, class_weight="balanced",
                                            n_jobs=-1, random_state=seed),
        "hist_gradient_boosting": HistGradientBoostingClassifier(max_iter=300, max_depth=4, learning_rate=0.08,
                                                                 class_weight="balanced", random_state=seed),
        "xgboost": XGBClassifier(n_estimators=300, max_depth=4, learning_rate=0.08, subsample=0.9, colsample_bytree=0.9,
                                 scale_pos_weight=(len(y_fit) - pos) / pos, eval_metric="logloss", n_jobs=2,
                                 random_state=seed, verbosity=0),
    }


def aggregate(probs: dict[str, np.ndarray]) -> dict[str, np.ndarray]:
    """Combine the candidates' calibrated probabilities, one array per rule.

    The members are calibrated first, on their own, because their raw scores do not share a
    scale: a logistic regression's probability and a boosted tree's are both in [0, 1] but not
    comparably sharp, so averaging them raw lets the sharpest model decide.
    """
    stack = np.vstack([probs[name] for name in sorted(probs)])
    return {"mean": stack.mean(axis=0),
            "median": np.median(stack, axis=0),
            "vote": ((stack >= 0.5).mean(axis=0) >= 0.5).astype(float)}


def mcnemar(y, p_a, p_b, thr: float = 0.5) -> dict:
    """Exact McNemar on two models' paired predictions.

    Both models see the same test messages, so the only informative comparison is on the
    messages where exactly one of them is right. A binomial test on that discordant count
    says whether the difference is bigger than a coin toss.
    """
    y = np.asarray(y)
    a_right = (np.asarray(p_a) >= thr) == y
    b_right = (np.asarray(p_b) >= thr) == y
    a_only = int(np.sum(a_right & ~b_right))
    b_only = int(np.sum(b_right & ~a_right))
    total = a_only + b_only
    return {"a_right_only": a_only, "b_right_only": b_only,
            "p_value": 1.0 if total == 0 else float(binomtest(a_only, total, 0.5).pvalue)}


def split_groups(groups, test_size, seed):
    gss = GroupShuffleSplit(n_splits=1, test_size=test_size, random_state=seed)
    return next(gss.split(np.zeros(len(groups)), groups=groups))


def split_grouped(groups, seed, test_size=TEST_SIZE, val_size=VAL_SIZE):
    """70/20/10 over groups: 20% of the groups test, 10% of the whole validate, the rest fits."""
    rest, test = split_groups(groups, test_size, seed)
    fit_i, val_i = split_groups(groups[rest], val_size / (1.0 - test_size), seed)
    return rest[fit_i], rest[val_i], test


def split_temporal(groups, dates, test_size=TEST_SIZE, val_size=VAL_SIZE):
    """Split by time: the oldest mail fits, a later slice validates, the newest tests.

    A group is placed by its EARLIEST date, so a campaign that spans years never
    straddles a boundary - the whole campaign lands on one side of it. Groups
    with no usable date go to the fit split (earliest is None sorted first):
    with no date they cannot be the newest mail in the corpus, and leaving them
    out of the test set is the conservative choice.
    """
    groups = np.asarray(groups)
    dates = np.asarray(dates, dtype=object)
    order = []
    for g in sorted(set(groups.tolist())):
        mask = groups == g
        ds = [d for d in dates[mask].tolist() if d is not None]
        earliest = min(ds) if ds else None
        # Sort undated (earliest is None) first: tuple (True, ...) sorts before (False, ...)
        # Wait: tuple (is_none, date) where is_none=True comes AFTER False unless inverted.
        # We want undated to come first (fit), so key (earliest is None) should be 0 for None, 1 for dated.
        # Let's use: is_none = 0 if earliest is None else 1.
        is_none = 0 if earliest is None else 1
        order.append((is_none, earliest or datetime.min.replace(tzinfo=UTC), g))
    order.sort(key=lambda t: (t[0], t[1], t[2]))

    n = len(order)
    n_test = max(1, int(n * test_size))
    n_val = max(1, int(n * val_size))
    test_groups = {g for _, _, g in order[-n_test:]}
    val_groups = {g for _, _, g in order[-(n_test + n_val):-n_test]}
    fit_groups = {g for _, _, g in order[:-(n_test + n_val)]}

    idx = np.arange(len(groups))
    test = idx[np.isin(groups, list(test_groups))]
    val = idx[np.isin(groups, list(val_groups))]
    fit = idx[np.isin(groups, list(fit_groups))]
    if not len(fit) or not len(val) or not len(test):
        raise SystemExit("the temporal split produced an empty partition; "
                         "there is not enough dated mail to split by time")
    return fit, val, test


def operating_points(y, p, fpr_targets=(0.01, 0.05), calibrator=None) -> dict:
    """The thresholds that hold the false-positive rate inside a budget.

    These are chosen on VALIDATION data and never on the test set. The bands
    are then a presentation layer on top: HIGH above the 1% threshold, MEDIUM
    between the two, LOW below the 5% one.
    """
    from sklearn.metrics import roc_curve

    y = np.asarray(y)
    p = np.asarray(p)
    if len(set(y.tolist())) < 2:
        return {}
    fpr, tpr, thr = roc_curve(y, p)
    out = {}
    for target in fpr_targets:
        ok = np.where(fpr <= target)[0]
        if not len(ok):
            continue
        i = ok[-1]
        threshold = float(thr[i])
        if not np.isfinite(threshold):
            continue
        cal_threshold = threshold
        if calibrator is not None:
            try:
                cal_threshold = float(calibrator.predict([threshold])[0])
            except Exception:
                pass
        flagged_ham = int(np.sum(p[y == 0] >= threshold))
        flagged_phish = int(np.sum(p[y == 1] >= threshold))
        negatives = int(np.sum(y == 0))
        positives = int(np.sum(y == 1))
        out[f"fpr_{target:g}"] = {
            "threshold": threshold,
            "calibrated_threshold": cal_threshold,
            "score_threshold": int(round(cal_threshold * 100)),
            "fpr": float(flagged_ham / max(1, negatives)),
            "recall": float(flagged_phish / max(1, positives)),
            "precision": float(flagged_phish / max(1, flagged_phish + flagged_ham)),
        }
    if "fpr_0.01" in out and "fpr_0.05" in out:
        high_min = int(np.ceil(out["fpr_0.01"]["calibrated_threshold"] * 100))
        low_max = int(np.floor(out["fpr_0.05"]["calibrated_threshold"] * 100))
        if low_max >= high_min:
            low_max = high_min - 1
        out["recommended_bands"] = {"low_max": low_max, "high_min": high_min}
    return out


def fit_calibrator(p_val, y_val, method: str = "isotonic"):
    if method == "sigmoid":
        return SigmoidCalibrator().fit(np.asarray(p_val, dtype=float), np.asarray(y_val, dtype=int))
    return IsotonicRegression(out_of_bounds="clip", y_min=0.0, y_max=1.0).fit(p_val, y_val)


def fit_and_evaluate(X, y, groups, dates, seed: int, split_mode: str,
                     calibration_method: str = "isotonic") -> dict:
    """Fit every candidate, pick one on validation, calibrate every candidate, measure them all.

    The selected model is the one that ships. Every candidate is also calibrated and aggregated,
    because one model's test score is not a reading of what the feature set can do, and because a
    10% validation set cannot reliably rank five models that sit within a point of each other.

    Returns the fitted models, their calibrators, the partitions and the numbers, so that the same
    pipeline can be run again with another seed and the two can be compared.
    """
    if split_mode == "temporal":
        fit, val, test = split_temporal(groups, dates)
    else:
        fit, val, test = split_grouped(groups, seed)

    Xf, yf, Xv, yv, Xt, yt = X[fit], y[fit], X[val], y[val], X[test], y[test]
    models = make_models(yf, seed)
    results_val, results_test, calibrators = {}, {}, {}
    pv, pt, cv, ct = {}, {}, {}, {}
    for name, m in models.items():
        m.fit(Xf, yf)
        pv[name] = m.predict_proba(Xv)[:, 1]
        pt[name] = m.predict_proba(Xt)[:, 1]
        results_val[name] = metrics(yv, pv[name])
        results_test[name] = metrics(yt, pt[name])
        calibrators[name] = fit_calibrator(pv[name], yv, method=calibration_method)
        cv[name] = calibrators[name].predict(pv[name])
        ct[name] = calibrators[name].predict(pt[name])

    # selection on the validation split: best macro F1 subject to FPR ceiling, tie -> ROC-AUC
    ok = {k: v for k, v in results_val.items() if v["fpr"] <= FPR_CEILING} or results_val
    best = max(ok, key=lambda k: (round(ok[k]["f1_macro"], 4), ok[k]["roc_auc"]))
    model = models[best]
    iso = calibrators[best]
    p_test_cal = ct[best]
    selected_test = metrics(yt, p_test_cal)
    # The operating point is chosen on validation, on the RAW probabilities: the calibrator is
    # monotone, so it does not change the ranking, and a threshold taken from calibrated
    # validation scores would be fitted on the very data it is measured against.
    ops = operating_points(yv, pv[best], calibrator=iso)

    # The aggregate. Equal weights, and the aggregate's operating points come from its own
    # calibrated validation probabilities, so the threshold is not fitted on test either.
    ensemble_val = {rule: metrics(yv, p) for rule, p in aggregate(cv).items()}
    ensemble_test = {rule: metrics(yt, p) for rule, p in aggregate(ct).items()}
    ensemble_ops = operating_points(yv, aggregate(cv)["mean"])
    paired = mcnemar(yt, aggregate(ct)["mean"], ct[best])
    return {"fit": fit, "val": val, "test": test, "models": models, "model": model, "iso": iso,
            "best": best, "results_val": results_val, "results_test": results_test,
            "calibrators": calibrators, "calibrated_test": {n: metrics(yt, p) for n, p in ct.items()},
            "selected_test": selected_test, "operating_points": ops,
            "ensemble_val": ensemble_val, "ensemble_test": ensemble_test,
            "ensemble_operating_points": ensemble_ops, "paired_test": paired,
            "X": (Xf, yf, Xv, yv, Xt, yt)}



def check_activation_allowed(provenance: dict, allow_personal_data: bool) -> None:
    """Refuse to promote a model derived from personal mail unless it is explicitly acknowledged."""
    if provenance.get("contains_personal_data") and not allow_personal_data:
        raise SystemExit(
            "Refusing to promote: this model was trained on personal mail, so it is derived from private data. "
            "Keep it local and never bake it into an image. Pass --allow-personal-data if that is what you want "
            "(the model then stays local and out of any public deployment).")


def activate(candidate: Path, active: Path) -> None:
    """Swap a candidate model into place without ever leaving the serving model missing.

    The copy lands in active.new first, the previous model moves to active.prev, and only then is
    active.new renamed to active. If either step fails, the previous model is put back, so a failed
    promotion leaves the service with the model it already had.
    """
    active = Path(active)
    staging = active.with_name(active.name + ".new")
    previous = active.with_name(active.name + ".prev")
    if staging.exists():
        shutil.rmtree(staging)
    shutil.copytree(candidate, staging)
    if active.exists():
        if previous.exists():
            shutil.rmtree(previous)
        active.rename(previous)
    try:
        staging.rename(active)
    except Exception:
        if previous.exists():
            previous.rename(active)
        raise


def main(argv=None) -> dict:
    ap = argparse.ArgumentParser()
    ap.add_argument("--source", choices=["synthetic", "corpus"], default="synthetic")
    ap.add_argument("--n", type=int, default=2400)
    ap.add_argument("--seed", type=int, default=7)
    ap.add_argument("--phish-dir", nargs="+", required=False,
                    help="phishing corpus directories. More than one is allowed when the corpora "
                         "are disjoint, for example a research archive plus a Kaggle corpus")
    ap.add_argument("--legit-dir", nargs="+", required=False,
                    help="legitimate corpus directories. More than one is allowed when the corpora "
                         "are disjoint")
    ap.add_argument("--legit-mailbox", nargs="+", default=None,
                    help="additional legitimate source(s): one or more Gmail Takeout mbox files or directories. "
                         "Personal data: the resulting model is derived from it and must not be published")
    ap.add_argument("--public-legit-mbox", action="store_true",
                    help="treat .mbox files inside --legit-dir (e.g. public Apache/Kernel/IETF mailing lists) "
                         "as public data rather than flagging them as personal mail")
    ap.add_argument("--replay-history", action="store_true",
                    help="replay sender history chronologically on --legit-mailbox and pair with behavioural spoof injections")
    ap.add_argument("--rdap-cache", default=None,
                    help="optional SQLite RDAP cache DB (offline mode) to populate historical domain-age features")
    ap.add_argument("--legit-until", default=None,
                    help="keep only mailbox messages dated before this ISO date, so later ones stay a holdout")
    ap.add_argument("--phish-until", default=None,
                    help="drop phishing dated on/after this ISO date (and undated phishing) so a later "
                         "window can be held out for generalization testing")
    ap.add_argument("--activate", action="store_true",
                    help="promote the trained model to <out>/active (the directory the API serves)")
    ap.add_argument("--allow-personal-data", action="store_true",
                    help="allow promoting a model trained on personal mail. Such a model is derived from "
                         "private data: keep it local, never commit it, never bake it into an image")
    ap.add_argument("--limit", type=int, default=None, help="max emails per class (corpus mode)")
    ap.add_argument("--split", choices=["grouped", "temporal"], default="grouped",
                    help="grouped = random over groups; temporal = oldest fit, later validation, newest test")
    ap.add_argument("--calibration", choices=["isotonic", "sigmoid"], default="isotonic",
                    help="probability calibration method fitted on the validation split")
    ap.add_argument("--seeds", default=None,
                    help="comma separated seeds to sweep, e.g. 7,8,9. The first one is the published candidate")
    ap.add_argument("--out", default="models")
    ap.add_argument("--reports", default="reports")
    ap.add_argument("--train-text-encoder", action="store_true",
                    help="fine-tune microsoft/deberta-v3-small via fit-only GroupKFold OOF into a 67-feature hybrid")
    ap.add_argument("--text-model", default=None,
                    help="use an existing fine-tuned text encoder directory for 67-feature hybrid scoring")
    ap.add_argument("--nlp-cache", nargs="+", default=None,
                    help="optional sha256->nlp_phish_prob CSV file(s) to reuse precomputed OOF/eval NLP scores")
    ap.add_argument("--text-oof-splits", type=int, default=3,
                    help="number of GroupKFold OOF splits for --train-text-encoder")
    args = ap.parse_args(argv)
    if args.train_text_encoder and args.text_model:
        raise SystemExit("pass at most one of --train-text-encoder and --text-model")
    t0 = time.time()

    phish_dirs = [Path(d) for d in (args.phish_dir or [])]
    legit_dirs = [Path(d) for d in (args.legit_dir or [])]
    provenance = {"phish_dir": "+".join(corpus.source_label(d) for d in phish_dirs) if phish_dirs else None,
                  "legit_dir": "+".join(corpus.source_label(d) for d in legit_dirs) if legit_dirs else None,
                  "phish_until": args.phish_until,
                  "phish_min_date": None, "phish_max_date": None, "legit_min_date": None, "legit_max_date": None,
                  "phish_undated_dropped": 0, "n_phish": 0, "n_legit": 0,
                  "legit_until": args.legit_until,
                  "legit_mailbox_min_date": None, "legit_mailbox_max_date": None,
                  "n_legit_mailbox": 0, "contains_personal_data": False}
    personal = None
    if args.source == "synthetic":
        samples = synthetic.build_samples(n=args.n, seed=args.seed)
        data_source = "synthetic (pipeline check only, NOT a result)"
    else:
        if not phish_dirs or not (legit_dirs or args.legit_mailbox):
            raise SystemExit("corpus mode needs --phish-dir and at least one of --legit-dir / --legit-mailbox")
        # The date cutoff is applied before --limit: Nazario is stored as per-year archives, so a limit
        # taken first would keep only the oldest years and the cutoff would have no effect.
        phish_stats: dict = {}
        legit_stats: dict = {}
        mailbox_stats: dict = {}
        phish = []
        for d in phish_dirs:
            part = corpus.load_dir(d, 1, stats=phish_stats)
            print(f"phishing corpus {d.name}: {len(part)} messages")
            phish.extend(part)
        legit = []
        for d in legit_dirs:
            part = corpus.load_dir(d, 0, stats=legit_stats)
            print(f"legitimate corpus {d.name}: {len(part)} messages")
            legit.extend(part)
        mailbox = []
        mailbox_paths = [Path(p) for p in (args.legit_mailbox or [])]
        if mailbox_paths:
            for mb_path in mailbox_paths:
                part_stats: dict = {}
                part = corpus.load_mailbox(mb_path, label=0, stats=part_stats, replay_history=args.replay_history)
                for k, v in part_stats.items():
                    mailbox_stats[k] = mailbox_stats.get(k, 0) + v
                mailbox.extend(part)
            if args.legit_until:
                until = corpus.parse_cli_date(args.legit_until)
                kept, late, undated = [], 0, 0
                for s in mailbox:
                    d = corpus.parse_date(s.date)
                    if d is None:
                        undated += 1
                    elif d >= until:
                        late += 1
                    else:
                        kept.append(s)
                print(f"mailbox cutoff {args.legit_until}: kept {len(kept)}, dropped {late} dated on/after the "
                      f"cutoff and {undated} undated messages")
                mailbox = kept
            if args.limit:
                mailbox = mailbox[:args.limit]
            print(f"mailbox legitimate messages used for training: {len(mailbox)} "
                  f"(personal data: the model derived from it must not be published)")
            provenance["n_legit_mailbox"] = len(mailbox)
            provenance["legit_mailbox_min_date"] = corpus.date_range(mailbox)["min"]
            provenance["legit_mailbox_max_date"] = corpus.date_range(mailbox)["max"]
            # The flag follows the data that was actually loaded, not the flag that was passed.
            provenance["contains_personal_data"] = len(mailbox) > 0
        if args.phish_until:
            until = corpus.parse_cli_date(args.phish_until)
            kept, late, undated = [], 0, 0
            for s in phish:
                d = corpus.parse_date(s.date)
                if d is None:
                    undated += 1
                elif d >= until:
                    late += 1
                else:
                    kept.append(s)
            print(f"phish cutoff {args.phish_until}: dropped {late} dated on/after the cutoff and "
                  f"{undated} undated messages")
            provenance["phish_undated_dropped"] = undated
            phish = kept
        if args.limit:
            phish = phish[:args.limit]
            legit = legit[:args.limit]
        if not phish:
            raise SystemExit("no phishing messages left after the date cutoff and --limit")
        if not legit and not mailbox:
            raise SystemExit("no legitimate messages left after the date cutoff and --limit")
        spoofs = corpus.inject_profile_spoofs(mailbox, seed=args.seed) if (args.replay_history and mailbox) else []
        if spoofs:
            print(f"behavioural spoof injections paired with mailbox history: {len(spoofs)}")
            phish.extend(spoofs)
        samples = phish + legit + mailbox
        if args.rdap_cache:
            rdap = CachedRdapDomainAge(cache_path=args.rdap_cache, offline=True)
            for s in samples:
                s.domain_age = HistoricalDomainAge(rdap, corpus.parse_date(s.date))
        # Which corpus each message came from, so the report can say how much of the model came
        # from where. A corpus that contributes a small share cannot carry the model.
        source_counts: dict[str, int] = {}
        for s in samples:
            key = s.source or "unknown"
            source_counts[key] = source_counts.get(key, 0) + 1
        provenance["source_counts"] = source_counts
        # Rows that came from personal mail (including spoofs derived from personal profiles). Used to keep
        # personal-derived vectors out of the published artifacts (the SHAP background sample) and metadata.
        personal = np.array(
            [s.source == "behavioural-spoof-injection" for s in phish]
            + [False] * len(legit)
            + [True] * len(mailbox)
        )
        # Only the directory names go into the artifact: a full path can carry the local account
        # name into a published model file.
        data_source = (f"corpus: phish={provenance['phish_dir']} "
                       f"legit={provenance['legit_dir'] if provenance['legit_dir'] else 'personal mailbox'}")
        provenance["n_phish"] = len(phish)
        provenance["n_legit"] = len(legit)
        provenance["loader_drops"] = {"phish": phish_stats, "legit": legit_stats, "mailbox": mailbox_stats}
        # The phishing split is by archive file, not by message date: the corpus dates are unreliable
        # (some archives carry dates from 1970 to 2038), so the file list is what proves a holdout.
        # Each source is recorded by its label, its size, and a digest of its file names. A corpus
        # of one message per file has tens of thousands of names, and listing them all would make
        # the artifact larger than the model. The archive names are listed in full, because a
        # holdout is made of archives and that is what the leakage guard compares.
        provenance["phish_sources"] = [
            {"label": corpus.source_label(d),
             "count": len(files),
             "name_digest": corpus.name_digest(files),
             "archives": [f for f in files if f.lower().endswith(".mbox")]}
            for d in phish_dirs
            for files in [corpus.source_files(d)]
        ]
        provenance["phish_files"] = [f"{s['label']}/{a}" for s in provenance["phish_sources"]
                                     for a in s["archives"]]
        # The mailbox is personal data, so only non-reversible digests of its locations are recorded.
        # An absolute path would carry the local account name into a published artifact.
        if mailbox_paths:
            digests = [corpus.path_digest(p) for p in mailbox_paths]
            provenance["legit_mailbox_ids"] = digests
            provenance["legit_mailbox_id"] = digests[0]
            provenance["legit_mailbox_scope"] = "directory" if any(p.is_dir() for p in mailbox_paths) else "file"
        # The file name is not recorded: a Takeout export is named after the account, so even the
        # base name would carry an identifier into a published artifact.
        # A --legit-dir that points at a mailbox export loads the same personal data unless --public-legit-mbox is set.
        if not args.public_legit_mbox and any(d.rglob("*.mbox") for d in legit_dirs):
            provenance["contains_personal_data"] = True
        provenance.update({
            "phish_min_date": corpus.date_range(phish)["min"],
            "phish_max_date": corpus.date_range(phish)["max"],
            "legit_min_date": corpus.date_range(legit)["min"],
            "legit_max_date": corpus.date_range(legit)["max"],
        })
    X, y, groups = synthetic.samples_to_matrix(samples)
    # The date of each message, for the temporal split. A message with no usable date is None
    # and the temporal split puts it in the fit partition rather than in the test set.
    dates = [corpus.parse_date(s.date) for s in samples]
    print(f"dataset: {len(y)} emails, {int(y.sum())} phishing, {X.shape[1]} features, {len(set(groups))} groups")

    # Corpus hygiene: SpamAssassin rewrites some hostnames to spamassassin.taint.org, which lands 633+ messages in a
    # single sender-domain group that the grouped split puts entirely in one partition, inflating false positives.
    taint = np.array([g == "legit-spamassassin.taint.org" for g in groups])
    if taint.sum() > 0:
        keep = ~taint
        print(f"Excluding {int(taint.sum())} messages with sender domain spamassassin.taint.org (corpus artefact).")
        X, y, groups = X[keep], y[keep], groups[keep]
        samples = [s for s, k in zip(samples, keep) if k]
        dates = [d for d, k in zip(dates, keep) if k]
        if personal is not None:
            personal = personal[keep]
    provenance["n_dropped_taint"] = int(taint.sum())
    provenance["n_samples_after_filter"] = int(len(y))

    seeds = [int(s) for s in (args.seeds or str(args.seed)).split(",") if s.strip()]
    if args.train_text_encoder and len(seeds) > 1:
        raise SystemExit("--train-text-encoder requires a single seed so OOF folds never leak across seeds")

    is_hybrid = bool(args.train_text_encoder or args.text_model or args.nlp_cache)
    feature_names = HYBRID_FEATURE_NAMES if is_hybrid else FEATURE_NAMES
    feature_group = HYBRID_FEATURE_GROUP if is_hybrid else FEATURE_GROUP
    groups_list = HYBRID_GROUPS if is_hybrid else GROUPS

    staged_encoder_dir: tempfile.TemporaryDirectory | None = None
    if args.train_text_encoder:
        if args.split == "temporal":
            fit_for_nlp, _, _ = split_temporal(groups, dates)
        else:
            fit_for_nlp, _, _ = split_grouped(groups, seeds[0])
        staged_encoder_dir = tempfile.TemporaryDirectory(prefix="phishlens_enc_")
        texts = extract_sample_texts(samples)
        probs = generate_oof_scores(
            texts,
            y,
            groups,
            fit_for_nlp,
            n_splits=args.text_oof_splits,
            encoder_out_dir=Path(staged_encoder_dir.name),
            seed=seeds[0],
        )
        X = np.hstack([X, build_nlp_feature_columns(texts, probs)])
    elif args.text_model or args.nlp_cache:
        cache = load_nlp_cache(args.nlp_cache) if args.nlp_cache else {}
        X = np.hstack([X, score_samples_hybrid(samples, text_model_dir=args.text_model, nlp_cache=cache)])

    # A seed sweep repeats the whole pipeline with several seeds, so the spread of the
    # result is known instead of one number from one split.
    runs = []
    for seed in seeds:
        run = fit_and_evaluate(X, y, groups, dates, seed, args.split, args.calibration)
        runs.append(run)
        print(f"  seed {seed}: {run['best']}  test macro F1 {run['selected_test']['f1_macro']:.3f}  "
              f"ROC-AUC {run['selected_test']['roc_auc']:.3f}")
    sweep = None
    if len(runs) > 1:
        f1s = [r["selected_test"]["f1_macro"] for r in runs]
        aucs = [r["selected_test"]["roc_auc"] for r in runs]
        fprs = [r["selected_test"]["fpr"] for r in runs]
        sweep = {"seeds": seeds,
                 "f1_macro": {"mean": float(np.mean(f1s)), "spread": float(np.max(f1s) - np.min(f1s)),
                              "values": f1s},
                 "roc_auc": {"mean": float(np.mean(aucs)), "spread": float(np.max(aucs) - np.min(aucs)),
                             "values": aucs},
                 "fpr": {"mean": float(np.mean(fprs)), "spread": float(np.max(fprs) - np.min(fprs)),
                         "values": fprs}}
        print(f"  seed spread: F1 {sweep['f1_macro']['mean']:.3f} "
              f"(+/- {sweep['f1_macro']['spread']:.3f}), ROC-AUC {sweep['roc_auc']['mean']:.3f} "
              f"(+/- {sweep['roc_auc']['spread']:.3f})")

    # The candidate that is published is the first seed, so that a sweep is reproducible.
    chosen = runs[0]
    fit, val, test = chosen["fit"], chosen["val"], chosen["test"]
    Xf, yf, Xv, yv, Xt, yt = chosen["X"]
    model, iso, best = chosen["model"], chosen["iso"], chosen["best"]
    results_val, results_test = chosen["results_val"], chosen["results_test"]
    selected_test = chosen["selected_test"]
    ops = chosen["operating_points"]
    calibrators = chosen["calibrators"]
    calibrated_test = chosen["calibrated_test"]
    ensemble_test = chosen["ensemble_test"]
    ensemble_ops = chosen["ensemble_operating_points"]
    paired = chosen["paired_test"]
    provenance["split_mode"] = args.split
    provenance["calibration_method"] = args.calibration
    provenance["seeds"] = seeds
    for name, idx in (("fit", fit), ("validation", val), ("test", test)):
        if len(idx):
            ph = int(y[idx].sum())
            print(f"  {name}: {len(idx)} messages ({len(idx) / len(y):.1%}), {ph} phishing, "
                  f"{len(idx) - ph} legitimate")
    print(f"  candidates on test, after their own {args.calibration} calibration: " + ", ".join(
        f"{n} F1 {m['f1_macro']:.3f}" for n, m in calibrated_test.items()))
    print("  aggregate on test: " + ", ".join(f"{r} F1 {m['f1_macro']:.3f}" for r, m in ensemble_test.items()))
    print(f"  exact McNemar, aggregate vs {best}: {paired['a_right_only']} vs {paired['b_right_only']} "
          f"discordant, p = {paired['p_value']:.4f}")
    if ops:
        print(f"operating points on validation: " + ", ".join(
            f"FPR<={k.split('_')[1]}: threshold {v['score_threshold']} "
            f"(recall {v['recall']:.3f}, precision {v['precision']:.3f})"
            for k, v in ops.items() if k.startswith("fpr_")))
        if "recommended_bands" in ops:
            b = ops["recommended_bands"]
            print(f"recommended bands from validation: LOW <= {b['low_max']}, HIGH >= {b['high_min']} "
                  f"(the shipped bands are a product decision; see docs/21)")

    # "existing approach" baseline (simplified re-implementation): URL-only random forest
    url_idx = [i for i, n in enumerate(feature_names) if feature_group[n] == "url"]
    base = RandomForestClassifier(n_estimators=300, max_depth=12, min_samples_leaf=2, class_weight="balanced",
                                  n_jobs=-1, random_state=args.seed).fit(Xf[:, url_idx], yf)
    results_test["baseline_url_only_rf"] = metrics(yt, base.predict_proba(Xt[:, url_idx])[:, 1])

    # ablation (XGBoost): drop one feature group at a time
    ablation = {}
    for g in groups_list:
        keep = [i for i, n in enumerate(feature_names) if feature_group[n] != g]
        m = make_models(yf, args.seed)["xgboost"].fit(Xf[:, keep], yf)
        mm = metrics(yt, m.predict_proba(Xt[:, keep])[:, 1])
        ablation[g] = {"f1_macro": mm["f1_macro"], "roc_auc": mm["roc_auc"]}

    tag = f"{best}-{args.source}-{datetime.now(UTC).replace(tzinfo=None):%Y%m%d}-s{args.seed}"
    out = Path(args.out) / tag
    if out.exists():
        # Two runs on the same day would otherwise share a tag and the second would overwrite the
        # first candidate, so a report could be re-attributed to different content.
        tag = f"{tag}-{hashlib.sha256(f'{args.source}{args.seed}{t0}'.encode()).hexdigest()[:6]}"
        out = Path(args.out) / tag
    out.mkdir(parents=True, exist_ok=True)
    joblib.dump(model, out / "model.joblib")
    joblib.dump(iso, out / "calibrator.joblib")
    # Every candidate, for the multi-model evaluation. These stay out of release/model/ because
    # scripts/release_model.py copies an explicit file list; a release still carries one model.
    members_dir = out / "members"
    members_dir.mkdir(exist_ok=True)
    for name, member in chosen["models"].items():
        joblib.dump(member, members_dir / f"{name}.joblib")
        joblib.dump(calibrators[name], members_dir / f"{name}.calibrator.joblib")
    (members_dir / "index.json").write_text(json.dumps(
        {"members": list(chosen["models"]), "voting": list(chosen["models"]),
         "aggregation": "mean of per-member isotonic-calibrated probabilities"}, indent=2))
    # The SHAP background is a published artifact, so it is sampled only from non-personal rows:
    # a vector drawn from someone's real mail is derived personal data even without any text in it.
    bg_pool = np.arange(len(Xf))
    if personal is not None and personal.any():
        bg_pool = bg_pool[~personal[fit]]
        if len(bg_pool) == 0:
            raise SystemExit("no non-personal rows left for the SHAP background sample")
        print(f"SHAP background sample: {len(bg_pool)} non-personal rows "
              f"({int(personal[fit].sum())} personal rows excluded)")
    bg_pick = np.random.RandomState(args.seed).choice(bg_pool, min(100, len(bg_pool)), replace=False)
    personal_in_background = int(personal[fit][bg_pick].sum()) if personal is not None else 0
    if personal_in_background:
        raise SystemExit("refusing to write a SHAP background sample that contains personal rows")
    np.save(out / "background.npy", Xf[bg_pick])
    provenance["background_rows"] = int(len(bg_pick))
    provenance["background_rows_personal"] = personal_in_background
    provenance["fit_rows_personal"] = int(personal[fit].sum()) if personal is not None else 0
    # Every candidate, for the model card: the served model is one of several fits, and a reader
    # cannot judge the selection without seeing what it beat.
    candidate_meta = [
        {"name": name, "selected": name == best,
         "calibration": f"{args.calibration} on the validation split",
         "params": non_default_params(m),
         "test": {k: float(v) for k, v in chosen["calibrated_test"][name].items()
                  if k not in ("tn", "fp", "fn", "tp")}}
        for name, m in chosen["models"].items()
    ]
    meta = {"version_tag": tag, "algorithm": best, "trained_at": datetime.now(UTC).replace(tzinfo=None).isoformat(timespec="seconds"),
            "feature_names": feature_names, "data_source": data_source, "n_samples": int(len(y)),
            "split": {"fit": len(fit), "validation": len(val), "test": len(test), "mode": args.split},
            "operating_points": ops,
            "ensemble": {"members": list(chosen["models"]), "aggregation": "mean of calibrated probabilities",
                         "operating_points": ensemble_ops,
                         "test": {k: float(v) for k, v in ensemble_test["mean"].items()
                                  if k not in ("tn", "fp", "fn", "tp")},
                         "paired_vs_selected": paired},
            "seed_sweep": sweep,
            "training": provenance,
            "candidates": candidate_meta,
            "reason_min_contribution": REASON_MIN.get(best, 0.10), "fpr_ceiling": FPR_CEILING,
            "metrics": {k: float(v) for k, v in selected_test.items() if not k in ("tn", "fp", "fn", "tp")}}
    if is_hybrid:
        meta["text_encoder"] = {
            "base_model": "microsoft/deberta-v3-small",
            "max_length": 256,
            "oof_splits": args.text_oof_splits if args.train_text_encoder else None,
        }
    if staged_encoder_dir is not None:
        enc_dest = out / "text_encoder"
        if enc_dest.exists():
            shutil.rmtree(enc_dest)
        shutil.copytree(staged_encoder_dir.name, enc_dest)
        staged_encoder_dir.cleanup()
    elif args.text_model:
        enc_dest = out / "text_encoder"
        if enc_dest.exists():
            shutil.rmtree(enc_dest)
        shutil.copytree(args.text_model, enc_dest)
    (out / "meta.json").write_text(json.dumps(meta, indent=2))
    active = Path(args.out) / "active"
    if args.activate:
        check_activation_allowed(provenance, args.allow_personal_data)
        activate(out, active)
        print(f"activated {tag} -> {active}")
    else:
        print(f"candidate model written to {out}. Not activated; pass --activate to replace {active}.")

    rep_dir = Path(args.reports)
    rep_dir.mkdir(parents=True, exist_ok=True)
    full = {"meta": meta, "validation": results_val, "test": results_test, "selected_calibrated_test": selected_test,
            "candidates_calibrated_test": calibrated_test, "aggregate_test": ensemble_test,
            "aggregate_operating_points": ensemble_ops, "paired_test": paired,
            "operating_points": ops, "seed_sweep": sweep, "ablation_xgboost": ablation}
    (rep_dir / "training_report.json").write_text(json.dumps(full, indent=2))
    (rep_dir / "training_report.md").write_text(render_report(full, data_source))
    print(f"selected: {best}  (macro F1 on test, calibrated = {selected_test['f1_macro']:.3f})  tag={tag}  [{time.time()-t0:.0f}s]")
    return full


def render_report(full: dict, data_source: str) -> str:
    cols = ["f1_macro", "f1_phish", "precision", "recall", "fpr", "roc_auc", "pr_auc", "brier"]
    lines = ["# Training report", "", f"Data source: **{data_source}**", ""]
    if data_source.startswith("synthetic"):
        lines += ["> WARNING: trained on generated data. These numbers only show that the pipeline runs; they are NOT",
                  "> evidence about real phishing. Re-run with real corpora before reporting any result.", ""]
    lines += [f"Selected model: **{full['meta']['algorithm']}** (`{full['meta']['version_tag']}`), "
              f"split fit/validation/test = {full['meta']['split']}", "", "## Held-out test set (uncalibrated models)", "",
              "| model | " + " | ".join(cols) + " |", "|---|" + "---|" * len(cols)]
    for k, v in full["test"].items():
        lines.append(f"| {k} | " + " | ".join(f"{v[c]:.3f}" for c in cols) + " |")
    cal_method = ((full["meta"].get("training") or {}).get("calibration_method")) or "isotonic"
    s = full["selected_calibrated_test"]
    lines += ["", f"## Selected model after {cal_method} calibration (test)", "",
              "| " + " | ".join(cols) + " |", "|" + "---|" * len(cols), "| " + " | ".join(f"{s[c]:.3f}" for c in cols) + " |",
              "", f"Confusion matrix (TN, FP, FN, TP): {s['tn']}, {s['fp']}, {s['fn']}, {s['tp']}", ""]
    if full.get("candidates_calibrated_test"):
        lines += [f"## Every candidate after its own {cal_method} calibration (test)", "",
                  "Each candidate is calibrated on the validation split before it is compared or aggregated.", "",
                  "| model | " + " | ".join(cols) + " |", "|---|" + "---|" * len(cols)]
        for k, v in full["candidates_calibrated_test"].items():
            lines.append(f"| {k} | " + " | ".join(f"{v[c]:.3f}" for c in cols) + " |")
        lines += ["", "## Aggregate of the calibrated candidates (test)", "",
                  "| aggregation | " + " | ".join(cols) + " |", "|---|" + "---|" * len(cols)]
        for k, v in full["aggregate_test"].items():
            lines.append(f"| {k} | " + " | ".join(f"{v[c]:.3f}" for c in cols) + " |")
        p = full.get("paired_test") or {}
        if p:
            lines += ["", f"Exact McNemar, aggregate vs the selected model, on the same test messages: "
                          f"{p['a_right_only']} messages only the aggregate gets right, "
                          f"{p['b_right_only']} only the selected model, p = {p['p_value']:.4f}. "
                          f"Above 0.05 means the difference is not distinguishable from a coin toss."]
        lines += ["", "The aggregate is not served: the released artifact stays one model with one SHAP path. "
                      "Treat these rows as the reading of the feature set, not as a shipped model."]
    lines += ["", "## Ablation (XGBoost, drop one feature group)", "", "| dropped group | macro F1 | ROC-AUC |", "|---|---|---|"]
    for g, v in full["ablation_xgboost"].items():
        lines.append(f"| {g} | {v['f1_macro']:.3f} | {v['roc_auc']:.3f} |")
    return "\n".join(lines) + "\n"


if __name__ == "__main__":
    main()
