import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { RefreshCwIcon, SearchIcon } from "lucide-react";
import { api } from "@/api/client";
import RiskBadge from "@/components/RiskBadge";
import { filterCases, paginate } from "@/lib/cases";
import { cn } from "@/lib/utils";
import type { AnalysisSummary, Band } from "@/types";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";

type SortKey =
  | "date_desc"
  | "date_asc"
  | "risk_desc"
  | "risk_asc"
  | "subject_asc";

const SCOPE_LABEL: Record<string, string> = {
  direct: "Uploaded directly",
  forward_attachment: "Forwarded as attachment",
  forward_inline: "Forwarded inline",
};

function parseBandParam(raw: string | null): Band | "ALL" {
  const upper = raw?.toUpperCase();
  if (upper === "HIGH" || upper === "MEDIUM" || upper === "LOW") {
    return upper;
  }
  return "ALL";
}

export default function History() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [items, setItems] = useState<AnalysisSummary[] | null>(null);
  const [total, setTotal] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const [query, setQuery] = useState("");
  const [band, setBandState] = useState<Band | "ALL">(() =>
    parseBandParam(searchParams.get("band")),
  );
  const [sort, setSort] = useState<SortKey>("date_desc");
  const [pageSize, setPageSize] = useState(20);
  const [page, setPage] = useState(1);

  const setBand = (next: Band | "ALL") => {
    setBandState(next);
    const updated = new URLSearchParams(searchParams);
    if (next === "ALL") updated.delete("band");
    else updated.set("band", next);
    setSearchParams(updated, { replace: true });
  };

  const load = useCallback(() => {
    setRefreshing(true);
    setItems(null);
    setError(null);
    api
      .list(100, 0)
      .then((r) => {
        setItems(r.items);
        setTotal(r.total);
        setError(null);
      })
      .catch((e) => {
        setError((e as Error).message);
        setItems([]);
      })
      .finally(() => {
        setRefreshing(false);
      });
  }, []);

  useEffect(load, [load]);

  const filtered = useMemo(() => {
    if (!items) return [];
    let out = filterCases(items, { query, band });
    out = [...out].sort((a, b) => {
      switch (sort) {
        case "date_desc":
          return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
        case "date_asc":
          return new Date(a.created_at).getTime() - new Date(b.created_at).getTime();
        case "risk_desc":
          return b.risk_score - a.risk_score;
        case "risk_asc":
          return a.risk_score - b.risk_score;
        case "subject_asc":
          return (a.subject || "").localeCompare(b.subject || "");
        default:
          return 0;
      }
    });
    return out;
  }, [items, query, band, sort]);

  useEffect(() => {
    setPage(1);
  }, [query, band, sort, pageSize]);

  const { rows, pages, total: filteredTotal } = paginate(filtered, page, pageSize);

  const highCount = items?.filter((i) => i.risk_band === "HIGH").length ?? 0;
  const medCount = items?.filter((i) => i.risk_band === "MEDIUM").length ?? 0;
  const lowCount = items?.filter((i) => i.risk_band === "LOW").length ?? 0;
  const loadedCount = items?.length ?? 0;

  const filterButtons: Array<{ value: Band | "ALL"; label: string }> = [
    { value: "ALL", label: `All (${loadedCount})` },
    { value: "HIGH", label: `High (${highCount})` },
    { value: "MEDIUM", label: `Medium (${medCount})` },
    { value: "LOW", label: `Low (${lowCount})` },
  ];

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="font-heading text-2xl font-semibold tracking-tight">
            History
          </h1>
          <p className="text-sm text-muted-foreground">
            Every analysis you have run, searchable and sortable by band, date, or subject.
          </p>
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={load}
          disabled={refreshing}
          type="button"
        >
          <RefreshCwIcon className={refreshing ? "animate-spin" : undefined} />
          Refresh
        </Button>
      </div>

      {error ? (
        <Card className="border-[color-mix(in_srgb,var(--high)_40%,transparent)]">
          <CardContent className="flex flex-col items-start gap-3">
            <p className="text-sm font-medium text-[var(--high)]" role="alert">
              Failed to load history: {error}
            </p>
            <Button variant="outline" size="sm" onClick={load} type="button">
              Retry
            </Button>
          </CardContent>
        </Card>
      ) : (
        <>
          <Card size="sm">
            <CardContent className="flex flex-wrap items-center gap-3">
              <div className="relative min-w-56 flex-1">
                <SearchIcon
                  aria-hidden="true"
                  className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground"
                />
                <Input
                  type="search"
                  className="pl-8"
                  placeholder="Search subject or sender..."
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  aria-label="Search history"
                />
              </div>

              <div
                className="flex flex-wrap items-center gap-1.5"
                role="group"
                aria-label="Filter by risk band"
              >
                {filterButtons.map((btn) => {
                  const active = band === btn.value;
                  return (
                    <Button
                      key={btn.value}
                      type="button"
                      size="sm"
                      variant={active ? "default" : "outline"}
                      aria-pressed={active}
                      onClick={() => setBand(btn.value)}
                    >
                      {btn.label}
                    </Button>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={sort}
                  onChange={(e) => setSort(e.target.value as SortKey)}
                  aria-label="Sort by"
                  className="h-8 rounded-lg border border-input bg-background px-2.5 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
                >
                  <option value="date_desc">Newest first</option>
                  <option value="date_asc">Oldest first</option>
                  <option value="risk_desc">Highest risk</option>
                  <option value="risk_asc">Lowest risk</option>
                  <option value="subject_asc">Subject A-Z</option>
                </select>

                <select
                  value={pageSize}
                  onChange={(e) => setPageSize(Number(e.target.value))}
                  aria-label="Page size"
                  className="h-8 rounded-lg border border-input bg-background px-2.5 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
                >
                  <option value={10}>10 per page</option>
                  <option value={20}>20 per page</option>
                  <option value={50}>50 per page</option>
                  <option value={100}>100 per page</option>
                </select>
              </div>
            </CardContent>
          </Card>

          {items === null ? (
            <div className="space-y-2.5" role="status" aria-busy="true">
              <span className="sr-only">Loading history</span>
              <Skeleton className="h-16 w-full" />
              <Skeleton className="h-16 w-full" />
              <Skeleton className="h-16 w-full" />
            </div>
          ) : items.length === 0 ? (
            <Card>
              <CardContent className="flex flex-col items-center py-10 text-center">
                <p className="text-sm font-medium">Nothing analysed yet.</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  Upload an email from the dashboard to get started.
                </p>
                <Button asChild size="sm" className="mt-4">
                  <Link to="/">Go to dashboard</Link>
                </Button>
              </CardContent>
            </Card>
          ) : filteredTotal === 0 ? (
            <Card>
              <CardContent className="flex flex-col items-center py-10 text-center">
                <p className="text-sm font-medium">
                  No entries match the current filters.
                </p>
                <Button
                  variant="outline"
                  size="sm"
                  className="mt-3"
                  onClick={() => {
                    setQuery("");
                    setBand("ALL");
                  }}
                  type="button"
                >
                  Clear filters
                </Button>
              </CardContent>
            </Card>
          ) : (
            <>
              <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
                <span>
                  Showing {rows.length} of {filteredTotal} entries
                  {total > 100 ? ` · Total records: ${total}` : ""}
                </span>
                {(query !== "" || band !== "ALL") && (
                  <Button
                    variant="link"
                    size="xs"
                    className="h-auto p-0 text-xs"
                    onClick={() => {
                      setQuery("");
                      setBand("ALL");
                    }}
                    type="button"
                  >
                    Clear filters
                  </Button>
                )}
              </div>

              <Card>
                <CardContent className="divide-y divide-border py-0">
                  {rows.map((a) => (
                    <Link
                      key={a.id}
                      to={`/analyses/${a.id}`}
                      className={cn(
                        "grid grid-cols-1 items-center gap-2 px-1 py-3.5 transition-colors hover:bg-muted/60 md:grid-cols-[135px_minmax(0,1fr)_175px_160px] md:gap-4",
                      )}
                    >
                      <div>
                        <RiskBadge band={a.risk_band} score={a.risk_score} />
                      </div>
                      <div className="min-w-0">
                        <div
                          className="truncate text-sm font-medium text-foreground"
                          title={a.subject || "(no subject)"}
                        >
                          {a.subject || "(no subject)"}
                        </div>
                        <div
                          className="truncate text-xs text-muted-foreground"
                          title={`${a.sender_name ? `${a.sender_name} ` : ""}<${a.sender_address}>`}
                        >
                          {a.sender_name ? `${a.sender_name} ` : ""}
                          <span className="font-mono">&lt;{a.sender_address}&gt;</span>
                        </div>
                      </div>
                      <div className="text-xs text-muted-foreground">
                        {SCOPE_LABEL[a.scope] ?? a.scope}
                      </div>
                      <div className="font-mono text-xs text-muted-foreground md:text-right">
                        {new Date(a.created_at + "Z").toLocaleString()}
                      </div>
                    </Link>
                  ))}
                </CardContent>
              </Card>

              <nav
                className="flex items-center justify-center gap-3 pt-2"
                aria-label="Pagination"
              >
                <Button
                  variant="outline"
                  size="sm"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  type="button"
                >
                  Previous
                </Button>
                <span className="text-xs text-muted-foreground tabular-nums">
                  Page {Math.min(page, pages)} of {pages}
                </span>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={page >= pages}
                  onClick={() => setPage((p) => Math.min(pages, p + 1))}
                  type="button"
                >
                  Next
                </Button>
              </nav>
            </>
          )}
        </>
      )}
    </div>
  );
}
