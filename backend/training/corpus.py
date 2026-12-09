"""Load REAL labelled email corpora from disk (Nazario phishing corpus, SpamAssassin ham, Enron, ...).

Each directory holds .eml/.txt files (one email per file) and/or .mbox files. Returns Sample objects
compatible with training/synthetic.py so the same training code is used. Real corpora contain no
per-recipient sender history, so behavioural features are 'insufficient_history' here; evaluate them on
the semi-synthetic benchmark instead (see docs/08-ml-pipeline.md section 'Behavioural benchmark').
"""
from __future__ import annotations

import hashlib
import mailbox
import random
import re
from datetime import datetime, timezone
from email.message import EmailMessage
from email.utils import parsedate_to_datetime
from pathlib import Path

from app.features.behavioral_features import update_profile
from app.features.common import ExtractionContext, NullDomainAge, ProfileData, split_host
from app.features.feature_vector import extract_all
from app.ingestion.email_parser import parse_email

from .synthetic import Sample

_ARCHIVE_SUFFIXES = {".gz", ".bz2", ".zip", ".tar", ".tgz", ".xz", ".7z"}


def parse_date(value: str | None) -> datetime | None:
    """Parse an RFC 2822 Date header into an aware UTC datetime, or None when it is absent/unparsable."""
    if not value:
        return None
    try:
        dt = parsedate_to_datetime(value)
    except (TypeError, ValueError):
        return None
    if dt is None:
        return None
    return dt.replace(tzinfo=timezone.utc) if dt.tzinfo is None else dt.astimezone(timezone.utc)


def parse_cli_date(value: str | None) -> datetime | None:
    """Parse an ISO date from the command line into an aware UTC datetime."""
    if not value:
        return None
    dt = datetime.fromisoformat(value)
    return dt.replace(tzinfo=timezone.utc) if dt.tzinfo is None else dt.astimezone(timezone.utc)


def in_window(sample: Sample, since: datetime | None, until: datetime | None) -> bool:
    """True when the sample carries a date inside [since, until). Undated samples never match."""
    dt = parse_date(sample.date)
    if dt is None:
        return False
    return (since is None or dt >= since) and (until is None or dt < until)


def date_range(samples: list[Sample]) -> dict:
    dates = [d for d in (parse_date(s.date) for s in samples) if d is not None]
    return {
        "dated": len(dates), "undated": len(samples) - len(dates),
        "min": min(dates).isoformat() if dates else None,
        "max": max(dates).isoformat() if dates else None,
    }


def _iter_raw(path: Path):
    # Corpus files are not always named with an extension (SpamAssassin uses a hash suffix),
    # so every non-archive file is a candidate and the parser decides.
    for f in sorted(path.rglob("*")):
        if f.is_dir() or f.name == "manifest.json" or f.suffix.lower() in _ARCHIVE_SUFFIXES:
            continue
        if f.name.lower().endswith("mbox"):
            for msg in mailbox.mbox(str(f)):
                yield bytes(msg)
            continue
        try:
            yield f.read_bytes()
        except OSError:
            continue


def source_files(path: str | Path) -> list[str]:
    """Corpus files a loader would read from a directory, relative to that directory.

    Relative paths, not bare names, so two different corpora that happen to hold an archive with
    the same name are not mistaken for the same source.
    """
    root = Path(path)
    out = []
    for f in sorted(root.rglob("*")):
        if f.is_dir() or f.name == "manifest.json" or f.suffix.lower() in _ARCHIVE_SUFFIXES:
            continue
        out.append(f.relative_to(root).as_posix())
    return out


def source_label(path: str | Path) -> str:
    """A short, unique name for a corpus directory.

    The directory name alone is not unique: two corpora can each hold a ``phishing`` folder, and
    the provenance records these labels. The parent directory is included so the label identifies
    one source rather than a name that several sources share.
    """
    p = Path(path)
    parent = p.parent.name
    return f"{parent}/{p.name}" if parent and parent not in (".", "") else p.name


def name_digest(files: list[str]) -> str:
    """A digest of a corpus's file names, so a large corpus does not bloat the artifact.

    A corpus of one message per file has tens of thousands of names, and writing them all into
    the model metadata would make the artifact larger than the model. The digest identifies the
    corpus; the archive names are recorded separately because a holdout is made of archives.
    """
    return hashlib.sha256("\n".join(sorted(files)).encode("utf-8")).hexdigest()[:32]


def path_digest(path: str | Path) -> str:
    """A non-reversible identifier for a location.

    An absolute path carries the local account name, so a published artifact records only this
    digest. The same location always produces the same digest, which is what the leakage guard
    compares.
    """
    p = Path(path)
    try:
        resolved = str(p.resolve())
    except OSError:
        resolved = str(p)
    return hashlib.sha256(resolved.encode("utf-8", errors="ignore")).hexdigest()[:16]


def path_digests(path: str | Path) -> set[str]:
    """Digests of a location and of the files it can contain.

    A model trained on a directory and evaluated on a file inside it are the same source, and a
    model trained on a file and evaluated on a directory that contains it are the same source too,
    because a directory load reads every mbox beneath it. The comparison has to be symmetric in
    both directions or the leakage guard would call an in-sample window clean.
    """
    p = Path(path)
    out = {path_digest(p)}
    if p.is_file():
        out.add(path_digest(p.parent))
    elif p.is_dir():
        for mbox in sorted(p.rglob("*.mbox")):
            out.add(path_digest(mbox))
    return out


def _gmail_labels(message) -> set[str]:
    """Label tokens of a Takeout message, normalised.

    Takeout writes labels as comma-separated tokens, but other exports quote or escape them
    ("\\Sent", '"Spam"'), so quotes and backslashes are stripped and only the last segment of
    a "\\Inbox\\Sent" style token is compared.
    """
    raw = str(message.get("X-Gmail-Labels", ""))
    out = set()
    for part in raw.split(","):
        token = part.strip().strip('"').strip("\\").strip().lower()
        if not token:
            continue
        out.add(token.split("\\")[-1].split("/")[-1])
    return out


def campaign_key(subject: str, host: str) -> str:
    """A grouping key that keeps one campaign on one side of a split.

    Near-duplicate phishing share a subject template but not always a host, and
    a host can be reused by unrelated campaigns. A distinctive subject is the
    better campaign marker, so it wins when there is one; a short or empty
    subject falls back to the host.

    The subject is normalised before it is used, so that "Invoice #12345" and
    "Invoice #67890" land in the same group.
    """
    words = re.sub(r"\d+", "#", (subject or "").lower()).split()
    if len(words) >= 4:
        return "subj:" + " ".join(words[:8])[:80]
    return "host:" + (host or "unknown")


def load_dir(path: str | Path, label: int, limit: int | None = None, stats: dict | None = None,
             source: str | None = None) -> list[Sample]:
    """Load labelled messages from a directory. `stats` collects the drop reasons when given."""
    out: list[Sample] = []
    seen_raw: set[str] = set()
    seen_msg_id: set[str] = set()
    seen_body: set[str] = set()
    counts = {"parsed": 0, "failed": 0, "duplicate": 0, "loaded": 0}
    src = source if source is not None else source_label(path)
    for raw in _iter_raw(Path(path)):
        try:
            p = parse_email(raw)
        except Exception:
            counts["failed"] += 1
            continue
        counts["parsed"] += 1
        # Dedupe by raw hash, Message-ID, and body content hash.
        msg_id = (p.headers.get("message-id") or "").strip().lower()
        body_hash = hashlib.sha256(p.text_body.encode("utf-8", errors="ignore")).hexdigest()
        if p.raw_sha256 in seen_raw or (msg_id and msg_id in seen_msg_id) or body_hash in seen_body:
            counts["duplicate"] += 1
            continue
        seen_raw.add(p.raw_sha256)
        if msg_id:
            seen_msg_id.add(msg_id)
        seen_body.add(body_hash)
        if label == 1:
            host = ""
            if p.links:
                h, reg, _ = split_host(p.links[0].href)
                host = reg or h
            if not host:
                host = p.from_domain or "unknown"
            group = f"phish-{campaign_key(p.subject, host)}"
        else:
            group = f"legit-{p.from_domain or 'unknown'}"   # split by sender domain
        out.append(Sample(raw=raw, label=label, group=group, profile=None, domain_age=NullDomainAge(),
                          date=p.date, source=src))
        counts["loaded"] += 1
        if limit and len(out) >= limit:
            break
    if stats is not None:
        stats.update(counts)
    return out


def _clone_profile(prof: ProfileData | None) -> ProfileData | None:
    if prof is None:
        return None
    return ProfileData(
        message_count=prof.message_count,
        first_seen=prof.first_seen,
        last_seen=prof.last_seen,
        urgency_mean=prof.urgency_mean,
        urgency_m2=prof.urgency_m2,
        reply_domains=set(prof.reply_domains),
        return_path_domains=set(prof.return_path_domains),
        link_domains=set(prof.link_domains),
        centroid=list(prof.centroid) if prof.centroid is not None else None,
    )


def load_mailbox(path: str | Path, label: int = 0, limit: int | None = None,
                 stats: dict | None = None, replay_history: bool = False,
                 min_history: int = 3) -> list[Sample]:
    """Load messages from an mbox file or directory of mbox files (such as Google Takeout mailbox export),
    skipping messages labeled as Spam, Trash, Sent, Drafts or Chat via X-Gmail-Labels.

    When ``replay_history`` is True, messages are sorted chronologically and each sender's
    ``ProfileData`` is updated strictly after snapshotting that message's prior profile.
    """
    out: list[Sample] = []
    loaded_records: list[tuple[datetime, bytes, object, str]] = []
    seen_raw: set[str] = set()
    seen_msg_id: set[str] = set()
    seen_body: set[str] = set()
    counts = {"parsed": 0, "failed": 0, "label_filtered": 0, "duplicate": 0, "loaded": 0}

    mbox_path = Path(path)
    if not mbox_path.exists():
        if stats is not None:
            stats.update(counts)
        return out

    mbox_files = [mbox_path] if mbox_path.is_file() else sorted(mbox_path.rglob("*.mbox"))
    for f in mbox_files:
        try:
            box = mailbox.mbox(str(f))
        except Exception:
            continue
        for msg in box:
            try:
                if _gmail_labels(msg) & {"spam", "trash", "sent", "drafts", "chat"}:
                    counts["label_filtered"] += 1
                    continue
                raw = bytes(msg)
                p = parse_email(raw)
            except Exception:
                counts["failed"] += 1
                continue
            counts["parsed"] += 1

            msg_id = (p.headers.get("message-id") or "").strip().lower()
            body_hash = hashlib.sha256(p.text_body.encode("utf-8", errors="ignore")).hexdigest()
            if p.raw_sha256 in seen_raw or (msg_id and msg_id in seen_msg_id) or body_hash in seen_body:
                counts["duplicate"] += 1
                continue
            seen_raw.add(p.raw_sha256)
            if msg_id:
                seen_msg_id.add(msg_id)
            seen_body.add(body_hash)

            group = f"legit-mailbox-{p.from_domain or 'unknown'}"
            if replay_history:
                dt = parse_date(p.date) or datetime.min.replace(tzinfo=timezone.utc)
                loaded_records.append((dt, raw, p, group))
            else:
                out.append(Sample(raw=raw, label=label, group=group, profile=None, domain_age=NullDomainAge(),
                                  date=p.date, source="personal mailbox"))
            counts["loaded"] += 1
            if limit and counts["loaded"] >= limit:
                break
        if limit and counts["loaded"] >= limit:
            break

    if replay_history:
        loaded_records.sort(key=lambda item: item[0])
        profiles: dict[str, ProfileData] = {}
        for dt, raw, p, group in loaded_records:
            sender_key = (p.from_addr or "unknown").lower()
            prof = profiles.get(sender_key)
            snapshot = _clone_profile(prof)
            ctx = ExtractionContext(profile=snapshot, min_history=min_history, now=dt)
            fx = extract_all(p, ctx)
            out.append(Sample(raw=raw, label=label, group=group, profile=snapshot, domain_age=NullDomainAge(),
                              date=p.date, source="personal mailbox", now=dt))
            updated = update_profile(prof or ProfileData(), p, fx.urgency, fx.link_domains, dt)
            profiles[sender_key] = updated

    if stats is not None:
        stats.update(counts)
    return out


def inject_profile_spoofs(samples: list[Sample], seed: int = 7, max_spoofs: int = 400,
                          min_history: int = 3) -> list[Sample]:
    """Build spoofed/compromised phishing samples against replayed sender profiles.

    Without paired phishing examples carrying ``sender_seen_before=1``, replaying history
    only on legitimate mail would teach the classifier that any known sender is safe.
    """
    eligible = [s for s in samples if s.label == 0 and s.profile is not None and s.profile.message_count >= min_history]
    if not eligible:
        return []
    rng = random.Random(seed)
    target = min(max_spoofs, max(1, len(eligible) // 4), len(eligible))
    picked = rng.sample(eligible, target)
    spoofs: list[Sample] = []
    attack_domains = ["secure-verify-portal.top", "account-update-help.icu", "billing-notice-check.xyz", "mail-auth-check.click"]
    subjects = [
        "Urgent: verify your account details immediately",
        "Action required: confirm pending wire transfer",
        "Final notice: password expiration today",
        "Updated shared invoice document - review now",
    ]
    bodies = [
        "Please verify your account immediately within 24 hours at https://{dom}/login or access will be suspended.",
        "Confirm the updated payment details now at https://{dom}/confirm to avoid late fees.",
        "Your password expires today. Sign in at https://{dom}/reset to keep your mailbox active.",
        "Review the urgent invoice update at https://{dom}/doc and confirm your credentials.",
    ]
    for i, base in enumerate(picked):
        parsed = parse_email(base.raw)
        attack_dom = attack_domains[i % len(attack_domains)]
        msg = EmailMessage()
        msg["From"] = f"{parsed.from_name or 'Sender'} <{parsed.from_addr or 'sender@example.com'}>"
        msg["To"] = "user@example.com"
        msg["Subject"] = subjects[i % len(subjects)]
        msg["Date"] = base.date or "Mon, 1 Jan 2024 12:00:00 +0000"
        msg["Return-Path"] = f"<bounce@{attack_dom}>"
        msg["Reply-To"] = f"claims@{attack_dom}"
        msg["Authentication-Results"] = f"mx.example; spf=fail; dkim=none; dmarc=fail"
        text = bodies[i % len(bodies)].format(dom=attack_dom)
        msg.set_content(text)
        msg.add_alternative(f"<html><body><p>{text}</p><p><a href=\"https://{attack_dom}/verify\">Verify now</a></p></body></html>", subtype="html")
        spoofs.append(Sample(
            raw=msg.as_bytes(),
            label=1,
            group=f"phish-spoof-{i % 20}",
            profile=_clone_profile(base.profile),
            domain_age=NullDomainAge(),
            date=base.date,
            source="behavioural-spoof-injection",
            now=base.now,
        ))
    return spoofs
