import { useId, useRef, useState } from "react";
import { FileUpIcon } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";

interface Props {
  id?: string;
  label: string;
  hint: string;
  onFile: (file: File) => Promise<void>;
}

const SAMPLE_EMAILS = [
  { name: "PayPal Phishing", file: "phish_paypal_direct.eml", type: "phish" },
  {
    name: "Invoice Phishing (Inline)",
    file: "phish_invoice_forwarded_inline.eml",
    type: "phish",
  },
  {
    name: "Bank Security Alert (Legit)",
    file: "legit_bank_alert.eml",
    type: "legit",
  },
  {
    name: "Weekly Newsletter (Legit)",
    file: "legit_newsletter.eml",
    type: "legit",
  },
] as const;

export default function UploadBox({ id, label, hint, onFile }: Props) {
  const inputId = useId();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [busyLabel, setBusyLabel] = useState<string>("Analysing email...");
  const [error, setError] = useState<string | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const [fileName, setFileName] = useState<string | null>(null);

  async function handleFile(file: File | undefined, labelName?: string) {
    if (!file) return;
    setFileName(labelName ?? file.name);
    setBusy(true);
    setBusyLabel("Extracting 65 features and scoring...");
    setError(null);
    try {
      await onFile(file);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  }

  async function loadSample(sample: (typeof SAMPLE_EMAILS)[number]) {
    setBusy(true);
    setBusyLabel(`Loading sample: ${sample.name}...`);
    setError(null);
    try {
      const res = await fetch(`/samples/${sample.file}`);
      if (!res.ok) throw new Error(`Could not load ${sample.file}`);
      const blob = await res.blob();
      const file = new File([blob], sample.file, { type: "message/rfc822" });
      await handleFile(file, sample.name);
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  }

  return (
    <Card
      id={id}
      className={cn(
        "border border-dashed transition-colors",
        dragOver ? "border-primary bg-muted/60" : "border-border",
      )}
      onDragOver={(e) => {
        e.preventDefault();
        setDragOver(true);
      }}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node)) {
          setDragOver(false);
        }
      }}
      onDrop={(e) => {
        e.preventDefault();
        setDragOver(false);
        void handleFile(e.dataTransfer.files[0]);
      }}
    >
      <CardContent className="flex flex-col items-center py-6 text-center">
        <div
          className="mb-3 flex size-11 items-center justify-center rounded-full border bg-muted/50 text-foreground"
          aria-hidden="true"
        >
          <FileUpIcon className="size-5" />
        </div>

        <h2 className="font-heading text-base font-semibold tracking-tight">{label}</h2>
        <p className="mt-1 max-w-lg text-sm text-muted-foreground">{hint}</p>

        <div className="mt-3 flex flex-wrap items-center justify-center gap-1.5">
          <Badge variant="outline" className="font-mono text-[10px]">
            .EML
          </Badge>
          <Badge variant="outline" className="font-mono text-[10px]">
            RFC-822
          </Badge>
          <Badge variant="outline" className="font-mono text-[10px]">
            .TXT
          </Badge>
          <Badge variant="outline" className="font-mono text-[10px]">
            MAX 10 MB
          </Badge>
        </div>

        {fileName && (
          <p className="mt-3 font-mono text-xs text-muted-foreground">
            Selected: {fileName}
          </p>
        )}

        <input
          id={inputId}
          ref={fileInputRef}
          type="file"
          className="sr-only"
          accept=".eml,message/rfc822,.txt"
          onChange={(e) => void handleFile(e.target.files?.[0])}
        />

        <Button asChild className="mt-4 min-h-10 cursor-pointer px-4" disabled={busy}>
          <label htmlFor={inputId}>Choose email file</label>
        </Button>

        {busy && (
          <p className="mt-3 text-xs font-medium text-muted-foreground" role="status">
            {busyLabel}
          </p>
        )}

        {error && (
          <p className="mt-3 text-xs font-medium text-destructive" role="alert">
            {error}
          </p>
        )}

        <div className="mt-5 w-full border-t pt-4">
          <p className="mb-2.5 text-[11px] font-medium tracking-wider text-muted-foreground uppercase">
            Quick-test with sample emails
          </p>
          <div className="flex flex-wrap justify-center gap-2">
            {SAMPLE_EMAILS.map((s) => (
              <Button
                key={s.file}
                type="button"
                variant="outline"
                size="sm"
                onClick={() => void loadSample(s)}
                disabled={busy}
                className={cn(
                  "text-xs",
                  s.type === "phish"
                    ? "hover:border-[var(--high)] hover:text-[var(--high)]"
                    : "hover:border-[var(--low)] hover:text-[var(--low)]",
                )}
              >
                {s.name}
              </Button>
            ))}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
