import type { AnalysisDetail } from "@/types";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export default function EvidencePanel({ analysis }: { analysis: AnalysisDetail }) {
  return (
    <div
      className="grid grid-cols-1 gap-4 lg:grid-cols-2"
      aria-label="Evidence panels"
    >
      <Card>
        <CardHeader>
          <CardTitle className="text-sm">Links ({analysis.links.length})</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {analysis.links.length === 0 ? (
            <p className="text-sm text-muted-foreground">No external links found.</p>
          ) : (
            <ul className="space-y-2 text-xs">
              {analysis.links.map((l, i) => (
                <li key={i} className="break-all rounded-md border bg-muted/30 p-2.5">
                  <code className="font-mono text-foreground">{l.href}</code>
                  {l.text && (
                    <div className="mt-1 text-muted-foreground">
                      Shown text: {l.text}
                    </div>
                  )}
                </li>
              ))}
            </ul>
          )}

          <div className="border-t pt-4">
            <h3 className="mb-2 font-heading text-sm font-medium">
              Attachments ({analysis.attachments.length})
            </h3>
            {analysis.attachments.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                No attachments present.
              </p>
            ) : (
              <ul className="space-y-1.5 text-xs">
                {analysis.attachments.map((x, i) => (
                  <li key={i} className="rounded-md border bg-muted/30 px-2.5 py-2">
                    <strong className="text-foreground">
                      {x.filename || "(unnamed)"}
                    </strong>{" "}
                    <span className="font-mono text-muted-foreground">
                      ({x.content_type}, {x.size} bytes)
                    </span>
                  </li>
                ))}
              </ul>
            )}
            <p className="mt-3 text-xs text-muted-foreground">
              Attachment contents are never opened or executed. Only metadata is shown.
            </p>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-sm">Authentication headers</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {Object.keys(analysis.auth).length === 0 ? (
            <p className="text-sm text-muted-foreground">
              No authentication headers recorded.
            </p>
          ) : (
            <ul className="divide-y divide-border">
              {Object.entries(analysis.auth).map(([k, v]) => {
                const val = String(v).toLowerCase();
                const toneClass =
                  val === "pass"
                    ? "border-[color-mix(in_srgb,var(--low)_30%,transparent)] bg-[var(--low-bg)] text-[var(--low)]"
                    : val === "fail"
                      ? "border-[color-mix(in_srgb,var(--high)_30%,transparent)] bg-[var(--high-bg)] text-[var(--high)]"
                      : "";
                return (
                  <li
                    key={k}
                    className="flex items-center justify-between gap-3 py-2 text-xs"
                  >
                    <span className="font-mono font-semibold text-muted-foreground">
                      {k.toUpperCase()}
                    </span>
                    <Badge variant="outline" className={`font-mono ${toneClass}`}>
                      {String(v).toUpperCase()}
                    </Badge>
                  </li>
                );
              })}
            </ul>
          )}

          <div className="border-t pt-4">
            <h3 className="mb-2 font-heading text-sm font-medium">
              Message preview
            </h3>
            <pre className="max-h-72 overflow-auto rounded-lg border bg-muted/40 p-3 font-mono text-xs leading-relaxed whitespace-pre-wrap text-foreground">
              {analysis.text_preview || "(no text content)"}
            </pre>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
