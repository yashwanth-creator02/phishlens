"""Tests for the cached RDAP domain-age provider and its service wiring."""
from __future__ import annotations

from datetime import UTC, datetime, timedelta
from pathlib import Path

from app.core.config import Settings
from app.features.common import NullDomainAge
from app.features.domain_age import CachedRdapDomainAge, HistoricalDomainAge
from app.services.analysis_service import default_domain_age_provider


def test_rdap_provider_parses_registration_date_and_persists_sqlite_cache(tmp_path: Path):
    calls: list[str] = []
    created = (datetime.now(UTC) - timedelta(days=400)).replace(microsecond=0)

    def fake_fetch(url: str, timeout: float):
        calls.append(url)
        return 200, {"events": [{"eventAction": "registration", "eventDate": created.isoformat()}]}

    db_path = tmp_path / "rdap.db"
    p1 = CachedRdapDomainAge(cache_path=db_path, fetcher=fake_fetch)
    age1 = p1.age_days("example.com")
    assert age1 is not None and 399 <= age1 <= 401
    assert len(calls) == 1

    # A fresh instance with a failing fetcher must read from the SQLite cache without network I/O.
    p2 = CachedRdapDomainAge(cache_path=db_path, fetcher=lambda u, t: (500, None))
    assert p2.age_days("example.com") == age1
    assert len(calls) == 1


def test_rdap_provider_skips_reserved_ips_and_fails_open_on_errors(tmp_path: Path):
    calls: list[str] = []

    def fake_fetch(url: str, timeout: float):
        calls.append(url)
        if "missing.com" in url:
            return 404, None
        return 0, None  # simulated network timeout

    provider = CachedRdapDomainAge(cache_path=tmp_path / "rdap.db", fetcher=fake_fetch)
    assert provider.age_days("192.168.1.1") is None
    assert provider.age_days("corp.internal") is None
    assert provider.age_days("foo.example") is None
    assert calls == [], "private, IP, and reserved domains must never trigger external RDAP calls"

    assert provider.age_days("missing.com") is None
    assert provider.age_days("missing.com") is None
    assert len(calls) == 1, "404 responses should be negative-cached"

    assert provider.age_days("timeout.org") is None
    assert provider.age_days("timeout.org") is None
    assert len(calls) == 3, "transient timeouts must fail open without poisoning cache"


def test_historical_domain_age_computes_age_relative_to_email_date(tmp_path: Path):
    def fake_fetch(url: str, timeout: float):
        return 200, {"events": [{"eventAction": "registration", "eventDate": "2022-01-01T00:00:00Z"}]}

    base = CachedRdapDomainAge(cache_path=tmp_path / "rdap.db", fetcher=fake_fetch)
    at_2024 = HistoricalDomainAge(base, datetime(2024, 1, 1, tzinfo=UTC))
    at_2020 = HistoricalDomainAge(base, datetime(2020, 1, 1, tzinfo=UTC))

    assert at_2024.age_days("brand.org") == 730
    assert at_2020.age_days("brand.org") is None, "re-registered domains newer than the email must read missing"


def test_default_domain_age_provider_respects_config_flag(tmp_path: Path):
    off = Settings(domain_age_enabled=False, domain_age_cache_path=tmp_path / "a.db")
    on = Settings(domain_age_enabled=True, domain_age_cache_path=tmp_path / "b.db")
    assert isinstance(default_domain_age_provider(off), NullDomainAge)
    assert isinstance(default_domain_age_provider(on), CachedRdapDomainAge)
