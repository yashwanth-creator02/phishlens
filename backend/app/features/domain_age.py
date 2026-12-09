"""Cached RDAP domain-age provider (stdlib only, fail-open, SSRF-safe)."""
from __future__ import annotations

import ipaddress
import json
import re
import sqlite3
import threading
import time
import urllib.error
import urllib.request
from datetime import UTC, datetime
from pathlib import Path
from typing import Callable

from .common import DomainAgeProvider

_DOMAIN_RE = re.compile(r"^(?=.{1,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$")
_RESERVED_TLDS = frozenset({"local", "internal", "localhost", "example", "invalid", "test", "arpa", "lan", "home"})
_DEFAULT_RDAP_BASE = "https://rdap.org/domain/"


def _is_queryable_domain(domain: str) -> bool:
    d = domain.strip().lower().rstrip(".")
    if not d or ".." in d:
        return False
    try:
        ipaddress.ip_address(d.strip("[]"))
        return False
    except ValueError:
        pass
    if not _DOMAIN_RE.match(d):
        return False
    tld = d.rsplit(".", 1)[-1]
    return tld not in _RESERVED_TLDS


def _parse_registration_timestamp(payload: dict) -> float | None:
    events = payload.get("events")
    if not isinstance(events, list):
        return None
    for ev in events:
        if not isinstance(ev, dict) or ev.get("eventAction") != "registration":
            continue
        raw_date = ev.get("eventDate")
        if not isinstance(raw_date, str) or not raw_date.strip():
            continue
        try:
            dt = datetime.fromisoformat(raw_date.strip().replace("Z", "+00:00"))
        except ValueError:
            continue
        if dt.tzinfo is None:
            dt = dt.replace(tzinfo=UTC)
        return dt.timestamp()
    return None


def _default_fetch_json(url: str, timeout: float) -> tuple[int, dict | None]:
    req = urllib.request.Request(
        url,
        headers={"Accept": "application/rdap+json, application/json", "User-Agent": "PhishLens/0.2"},
    )
    try:
        with urllib.request.urlopen(req, timeout=timeout) as resp:
            status = getattr(resp, "status", 200)
            body = resp.read(262_144)  # 256 KB cap avoids oversized responses
            return int(status), json.loads(body.decode("utf-8", errors="replace"))
    except urllib.error.HTTPError as exc:
        return int(exc.code), None
    except (urllib.error.URLError, TimeoutError, OSError, ValueError):
        return 0, None


class CachedRdapDomainAge:
    """DomainAgeProvider backed by RDAP with in-memory + SQLite TTL caching.

    Fails open (returns None -> *_domain_age_missing = 1.0) on timeouts, network errors,
    invalid/reserved hosts, or unregistered domains.
    """

    def __init__(
        self,
        cache_path: str | Path | None = None,
        timeout_sec: float = 1.5,
        ttl_hours: int = 168,
        negative_ttl_hours: int = 24,
        offline: bool = False,
        rdap_base: str = _DEFAULT_RDAP_BASE,
        fetcher: Callable[[str, float], tuple[int, dict | None]] | None = None,
    ) -> None:
        self.cache_path = Path(cache_path) if cache_path else None
        self.timeout_sec = timeout_sec
        self.ttl_sec = max(60, ttl_hours * 3600)
        self.negative_ttl_sec = max(60, min(ttl_hours, negative_ttl_hours) * 3600)
        self.offline = offline
        self.rdap_base = rdap_base.rstrip("/") + "/"
        self._fetcher = fetcher or _default_fetch_json
        self._lock = threading.Lock()
        self._mem: dict[str, tuple[float | None, float, bool]] = {}  # domain -> (created_ts, fetched_ts, is_positive)
        self._db_ready = False

    def _ensure_db(self) -> sqlite3.Connection | None:
        if not self.cache_path:
            return None
        self.cache_path.parent.mkdir(parents=True, exist_ok=True)
        conn = sqlite3.connect(str(self.cache_path), timeout=2.0)
        if not self._db_ready:
            conn.execute(
                "CREATE TABLE IF NOT EXISTS rdap_domain_age ("
                "domain TEXT PRIMARY KEY, created_ts REAL, fetched_ts REAL NOT NULL, is_positive INTEGER NOT NULL)"
            )
            conn.commit()
            self._db_ready = True
        return conn

    def _read_cache(self, domain: str, now_ts: float) -> tuple[bool, float | None]:
        entry = self._mem.get(domain)
        if entry is not None:
            created_ts, fetched_ts, is_pos = entry
            ttl = self.ttl_sec if is_pos else self.negative_ttl_sec
            if now_ts - fetched_ts < ttl:
                return True, created_ts
        with self._lock:
            conn = self._ensure_db()
            if conn is None:
                return False, None
            try:
                row = conn.execute(
                    "SELECT created_ts, fetched_ts, is_positive FROM rdap_domain_age WHERE domain = ?",
                    (domain,),
                ).fetchone()
            finally:
                conn.close()
        if row is None:
            return False, None
        created_ts, fetched_ts, is_pos = row[0], float(row[1]), bool(row[2])
        ttl = self.ttl_sec if is_pos else self.negative_ttl_sec
        if now_ts - fetched_ts >= ttl:
            return False, None
        self._remember(domain, created_ts, fetched_ts, is_pos)
        return True, created_ts

    def _remember(self, domain: str, created_ts: float | None, fetched_ts: float, is_pos: bool) -> None:
        if len(self._mem) > 10_000:
            self._mem.clear()
        self._mem[domain] = (created_ts, fetched_ts, is_pos)

    def _write_cache(self, domain: str, created_ts: float | None, fetched_ts: float, is_pos: bool) -> None:
        self._remember(domain, created_ts, fetched_ts, is_pos)
        with self._lock:
            conn = self._ensure_db()
            if conn is None:
                return
            try:
                conn.execute(
                    "INSERT INTO rdap_domain_age (domain, created_ts, fetched_ts, is_positive) "
                    "VALUES (?, ?, ?, ?) ON CONFLICT(domain) DO UPDATE SET "
                    "created_ts=excluded.created_ts, fetched_ts=excluded.fetched_ts, is_positive=excluded.is_positive",
                    (domain, created_ts, fetched_ts, int(is_pos)),
                )
                conn.commit()
            finally:
                conn.close()

    def created_timestamp(self, registered_domain: str) -> float | None:
        d = (registered_domain or "").strip().lower().rstrip(".")
        if not _is_queryable_domain(d):
            return None
        now_ts = time.time()
        hit, cached = self._read_cache(d, now_ts)
        if hit:
            return cached
        if self.offline:
            return None

        status, payload = self._fetcher(f"{self.rdap_base}{d}", self.timeout_sec)
        if status == 200 and isinstance(payload, dict):
            created_ts = _parse_registration_timestamp(payload)
            if created_ts is not None:
                self._write_cache(d, created_ts, now_ts, True)
                return created_ts
            self._write_cache(d, None, now_ts, False)
            return None
        if status == 404:
            self._write_cache(d, None, now_ts, False)
            return None
        # Transient failures (timeout, 429, 5xx) are not persisted so later requests can retry.
        return None

    def age_days(self, registered_domain: str, as_of: datetime | None = None) -> int | None:
        created_ts = self.created_timestamp(registered_domain)
        if created_ts is None:
            return None
        ref = as_of or datetime.now(UTC)
        if ref.tzinfo is None:
            ref = ref.replace(tzinfo=UTC)
        delta_days = int((ref.timestamp() - created_ts) // 86400)
        # If an archival email is older than the domain's current registration (re-registered domain),
        # treat age-at-send-time as unknown rather than returning a negative or leaked 2026 age.
        if delta_days < 0:
            return None
        return delta_days


class HistoricalDomainAge:
    """Bind a CachedRdapDomainAge provider to a specific email timestamp for training/evaluation."""

    def __init__(self, base: DomainAgeProvider, as_of: datetime | None) -> None:
        self.base = base
        self.as_of = as_of

    def age_days(self, registered_domain: str) -> int | None:
        if isinstance(self.base, CachedRdapDomainAge):
            return self.base.age_days(registered_domain, as_of=self.as_of)
        return self.base.age_days(registered_domain)
