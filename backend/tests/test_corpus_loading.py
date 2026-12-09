"""Real corpora must load whatever the file is called.

SpamAssassin ships hash-named files ("0001.217ba49e..."), so any loader that
filters on a .eml/.txt suffix silently returns zero legitimate samples.
"""
from __future__ import annotations

from pathlib import Path

from training import corpus

HAM = (
    b"Return-Path: <someone@example.com>\r\n"
    b"Received: from mail.example.com by mx.example.com; Mon, 1 Jan 2024 10:00:00 +0000\r\n"
    b"From: Someone <someone@example.com>\r\n"
    b"Subject: lunch\r\n"
    b"Date: Mon, 1 Jan 2024 10:00:00 +0000\r\n"
    b"Message-ID: <ham-1@example.com>\r\n"
    b"\r\n"
    b"Hello, see you at noon.\r\n"
)

PHISH = (
    b"From: Alerts <security@example.net>\r\n"
    b"Subject: Verify your account\r\n"
    b"Date: Mon, 1 Jan 2024 11:00:00 +0000\r\n"
    b"Message-ID: <phish-1@example.net>\r\n"
    b"\r\n"
    b"Sign in at http://example.net/verify within 24 hours or your account closes.\r\n"
)


def test_load_dir_accepts_extensionless_hash_named_files(tmp_path: Path):
    corpus_dir = tmp_path / "spamassassin"
    (corpus_dir / "easy_ham").mkdir(parents=True)
    (corpus_dir / "easy_ham" / "0001.217ba49e4b19f7dad40f9526b1a2b1ba").write_bytes(HAM)
    (corpus_dir / "manifest.json").write_text('{"count": 1, "files": []}')

    samples = corpus.load_dir(corpus_dir, 0)

    assert len(samples) == 1, "hash-named corpus file must load, manifest must not"
    assert samples[0].label == 0
    assert samples[0].group.startswith("legit-")


def test_load_dir_reads_mbox_next_to_loose_files(tmp_path: Path):
    corpus_dir = tmp_path / "nazario"
    corpus_dir.mkdir()
    (corpus_dir / "phishing0.mbox").write_bytes(b"From sender@example.net Mon Jan  1 00:00:00 2024\n" + PHISH)
    other = (
        b"From: Billing <billing@example.org>\r\n"
        b"Subject: Invoice overdue\r\n"
        b"Date: Mon, 1 Jan 2024 12:00:00 +0000\r\n"
        b"Message-ID: <phish-2@example.org>\r\n"
        b"\r\n"
        b"Pay the attached invoice at http://example.org/pay today.\r\n"
    )
    (corpus_dir / "loose.eml").write_bytes(other)

    samples = corpus.load_dir(corpus_dir, 1)

    assert len(samples) == 2, "both the mbox message and the loose .eml must load"
    assert {s.label for s in samples} == {1}
    assert all(s.group.startswith("phish-") for s in samples)


def test_load_mailbox_filters_spam_and_trash(tmp_path: Path):
    mbox_file = tmp_path / "Takeout.mbox"

    ham_msg = (
        b"From: friend@example.com\r\n"
        b"X-Gmail-Labels: Inbox,Important\r\n"
        b"Subject: Dinner\r\n"
        b"Date: Mon, 1 Jan 2026 12:00:00 +0000\r\n"
        b"Message-ID: <ham-mail@example.com>\r\n"
        b"\r\n"
        b"See you tonight.\r\n"
    )
    spam_msg = (
        b"From: scam@example.net\r\n"
        b"X-Gmail-Labels: Spam\r\n"
        b"Subject: Win money\r\n"
        b"Date: Mon, 1 Jan 2026 13:00:00 +0000\r\n"
        b"Message-ID: <spam-mail@example.net>\r\n"
        b"\r\n"
        b"Click here.\r\n"
    )
    trash_msg = (
        b"From: ad@example.org\r\n"
        b"X-Gmail-Labels: Trash\r\n"
        b"Subject: Sale\r\n"
        b"Date: Mon, 1 Jan 2026 14:00:00 +0000\r\n"
        b"Message-ID: <trash-mail@example.org>\r\n"
        b"\r\n"
        b"Buy now.\r\n"
    )

    content = b"From sender@example.com Mon Jan  1 00:00:00 2026\n" + ham_msg + \
              b"\nFrom sender@example.net Mon Jan  1 00:00:00 2026\n" + spam_msg + \
              b"\nFrom sender@example.org Mon Jan  1 00:00:00 2026\n" + trash_msg
    mbox_file.write_bytes(content)

    samples = corpus.load_mailbox(mbox_file, label=0)
    assert len(samples) == 1, "only inbox ham must be loaded, spam and trash must be filtered out"
    assert samples[0].label == 0
    assert "friend@example.com" in samples[0].raw.decode("utf-8", errors="ignore")


def test_load_mailbox_excludes_sent_drafts_and_chat(tmp_path: Path):
    mbox_file = tmp_path / "Takeout.mbox"

    def message(address: str, label: str, subject: str) -> bytes:
        return (
            f"From: {address}\r\n"
            f"X-Gmail-Labels: {label}\r\n"
            f"Subject: {subject}\r\n"
            f"Date: Mon, 1 Jan 2026 12:00:00 +0000\r\n"
            f"Message-ID: <{subject}@example.com>\r\n"
            f"\r\n"
            f"{subject}\r\n"
        ).encode()

    messages = [
        message("friend@example.com", "Inbox", "received"),
        message("me@example.com", "Sent", "sent"),
        message("me@example.com", "Drafts", "draft"),
        message("friend@example.com", "Chat", "chat"),
    ]
    content = b""
    for raw in messages:
        content += b"From sender@example.com Mon Jan  1 00:00:00 2026\n" + raw + b"\n"
    mbox_file.write_bytes(content)

    samples = corpus.load_mailbox(mbox_file, label=0)

    assert len(samples) == 1, "sent, drafts, and chat must not count as received ham"
    assert b"Subject: received" in samples[0].raw
    assert "2026" in samples[0].date


def test_load_mailbox_replays_history_chronologically_without_future_leakage(tmp_path: Path):
    from training.synthetic import samples_to_matrix
    from app.features.feature_vector import FEATURE_NAMES

    mbox_file = tmp_path / "history.mbox"
    # Write newest message FIRST in the mbox to verify chronological sorting.
    dates = [
        ("1", "Sun, 04 Jan 2026 10:00:00 +0000"),
        ("2", "Thu, 01 Jan 2026 10:00:00 +0000"),
        ("3", "Fri, 02 Jan 2026 10:00:00 +0000"),
        ("4", "Sat, 03 Jan 2026 10:00:00 +0000"),
    ]
    raw_mbox = b""
    for idx, dt in dates:
        raw_mbox += (
            f"From sender@example.com Thu Jan  1 00:00:00 2026\n"
            f"From: Alice <alice@example.com>\r\n"
            f"Return-Path: <bounce@example.com>\r\n"
            f"Subject: Update {idx}\r\n"
            f"Date: {dt}\r\n"
            f"Message-ID: <msg-{idx}@example.com>\r\n"
            f"\r\n"
            f"Weekly status update number {idx} from Alice.\r\n\n"
        ).encode()
    mbox_file.write_bytes(raw_mbox)

    samples = corpus.load_mailbox(mbox_file, label=0, replay_history=True, min_history=3)
    assert [s.date for s in samples] == [
        "Thu, 01 Jan 2026 10:00:00 +0000",
        "Fri, 02 Jan 2026 10:00:00 +0000",
        "Sat, 03 Jan 2026 10:00:00 +0000",
        "Sun, 04 Jan 2026 10:00:00 +0000",
    ]
    assert samples[0].profile is None
    assert samples[3].profile is not None and samples[3].profile.message_count == 3

    X, y, _ = samples_to_matrix(samples, min_history=3)
    insuf_i = FEATURE_NAMES.index("insufficient_history")
    seen_i = FEATURE_NAMES.index("sender_seen_before")
    assert X[0, seen_i] == 0.0 and X[0, insuf_i] == 1.0
    assert X[3, seen_i] == 1.0 and X[3, insuf_i] == 0.0

    spoofs = corpus.inject_profile_spoofs(samples, seed=7, min_history=3)
    assert len(spoofs) == 1
    Xs, ys, _ = samples_to_matrix(spoofs, min_history=3)
    assert ys[0] == 1
    assert Xs[0, seen_i] == 1.0 and Xs[0, insuf_i] == 0.0
    assert Xs[0, FEATURE_NAMES.index("new_sending_domain")] == 1.0


def test_train_corpus_mode_supports_omitted_mailbox_public_mbox_and_multi_mailbox(tmp_path: Path):
    import json
    from training import train
    from training.evaluate_modern import ham_leakage

    phish_dir = tmp_path / "phish"
    phish_dir.mkdir()
    for i in range(6):
        (phish_dir / f"p{i}.eml").write_bytes(
            f"From: Alerts <sec@evil{i}.top>\r\n"
            f"Subject: Urgent verify account #{i}\r\n"
            f"Date: Mon, {i+1} Jan 2024 10:00:00 +0000\r\n"
            f"Message-ID: <p{i}@evil{i}.top>\r\n\r\n"
            f"Verify at http://evil{i}.top/login now.\r\n".encode()
        )

    pub_dir = tmp_path / "public_lists"
    pub_dir.mkdir()
    pub_mbox = b""
    for i in range(6):
        pub_mbox += (
            f"From dev@apache.org Mon Jan  1 00:00:00 2024\n"
            f"From: Dev <dev{i}@apache{i}.org>\r\n"
            f"Subject: Release notes {i}\r\n"
            f"Date: Mon, {i+1} Jan 2024 10:00:00 +0000\r\n"
            f"Message-ID: <pub{i}@apache{i}.org>\r\n\r\n"
            f"Discussion on patch {i}.\r\n\n"
        ).encode()
    (pub_dir / "list.mbox").write_bytes(pub_mbox)

    # 1. Public mbox dir without --legit-mailbox must not crash and must not flag personal data.
    out1 = tmp_path / "models1"
    rep1 = tmp_path / "rep1"
    train.main([
        "--source", "corpus",
        "--phish-dir", str(phish_dir),
        "--legit-dir", str(pub_dir),
        "--public-legit-mbox",
        "--out", str(out1), "--reports", str(rep1),
    ])
    meta1 = json.loads((next(out1.iterdir()) / "meta.json").read_text())
    assert meta1["training"]["contains_personal_data"] is False

    # 2. Multiple --legit-mailbox files must all be recorded in legit_mailbox_ids for leakage checks.
    mb1 = tmp_path / "friend1.mbox"
    mb2 = tmp_path / "friend2.mbox"
    for idx, mb in enumerate((mb1, mb2), start=1):
        mb.write_bytes(
            f"From u{idx}@mail.com Mon Jan  1 00:00:00 2025\n"
            f"From: Friend{idx} <u{idx}@domain{idx}.com>\r\n"
            f"Subject: Hello {idx}\r\n"
            f"Date: Mon, {idx} Jan 2025 10:00:00 +0000\r\n"
            f"Message-ID: <mb{idx}@domain{idx}.com>\r\n\r\n"
            f"Normal mail {idx}.\r\n\n".encode()
        )
    out2 = tmp_path / "models2"
    rep2 = tmp_path / "rep2"
    train.main([
        "--source", "corpus",
        "--phish-dir", str(phish_dir),
        "--legit-dir", str(pub_dir),
        "--public-legit-mbox",
        "--legit-mailbox", str(mb1), str(mb2),
        "--replay-history",
        "--out", str(out2), "--reports", str(rep2),
    ])
    meta2 = json.loads((next(out2.iterdir()) / "meta.json").read_text())
    assert meta2["training"]["contains_personal_data"] is True
    assert len(meta2["training"]["legit_mailbox_ids"]) == 2
    assert ham_leakage(meta2, str(mb1), None, None) == "overlap"
    assert ham_leakage(meta2, str(mb2), None, None) == "overlap"

