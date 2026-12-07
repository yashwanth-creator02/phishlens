import { useState } from "react";
import { Link } from "react-router-dom";
import { CheckIcon, CopyIcon, MailIcon, XIcon } from "lucide-react";
import { useForwardingAlias } from "@/hooks/useForwardingAlias";
import { useToast } from "@/components/Toast";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export function SidebarForwardingCard() {
  const aliasState = useForwardingAlias();
  const toast = useToast();
  const [dismissed, setDismissed] = useState(false);
  const [copied, setCopied] = useState(false);

  if (dismissed) {
    return null;
  }

  const copyAddress = () => {
    if (aliasState.status !== "verified") return;
    void navigator.clipboard.writeText(aliasState.address);
    setCopied(true);
    toast.show("Forwarding address copied", "success");
    window.setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div
      className={cn(
        "group/forwarding relative flex flex-col gap-1.5 overflow-hidden rounded-lg border bg-background px-3.5 pt-3 pb-2.5",
        "group-data-[collapsible=icon]:hidden",
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="font-mono text-[10px] font-medium tracking-wider text-muted-foreground uppercase">
          {aliasState.status === "verified" ? "Forwarding active" : "Forward email"}
        </span>
        <Button
          type="button"
          variant="ghost"
          size="icon-xs"
          aria-label="Dismiss forwarding card"
          onClick={() => setDismissed(true)}
          className="size-5 rounded-full opacity-60 hover:opacity-100"
        >
          <XIcon className="size-3 text-muted-foreground" />
        </Button>
      </div>

      {aliasState.status === "verified" ? (
        <>
          <p
            className="truncate font-mono text-[11px] font-medium text-foreground"
            title={aliasState.address}
          >
            {aliasState.address}
          </p>
          <div className="flex items-center gap-1.5 pt-0.5">
            <Button
              type="button"
              variant="outline"
              size="xs"
              onClick={copyAddress}
              aria-label="Copy forwarding address"
              className="h-6 px-2 text-[11px]"
            >
              {copied ? (
                <>
                  <CheckIcon className="size-3 text-[var(--low)]" />
                  <span>Copied</span>
                </>
              ) : (
                <>
                  <CopyIcon className="size-3" />
                  <span>Copy alias</span>
                </>
              )}
            </Button>
          </div>
        </>
      ) : (
        <div className="flex flex-col gap-1">
          <p className="text-[11px] leading-snug text-muted-foreground">
            {aliasState.status === "unverified"
              ? "Confirm your email to unlock forwarding."
              : "Use a personal alias to forward suspicious mail."}
          </p>
          <Link
            to="/profile"
            className="inline-flex items-center gap-1 text-xs font-medium text-foreground underline-offset-4 hover:underline"
          >
            <MailIcon className="size-3" />
            <span>
              {aliasState.status === "unverified" ? "Verify in Profile" : "Alias setup"}
            </span>
          </Link>
        </div>
      )}
    </div>
  );
}
