import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { CheckIcon, CopyIcon, LogOutIcon } from "lucide-react";
import { api } from "@/api/client";
import { useSession } from "@/auth";
import { useForwardingAlias } from "@/hooks/useForwardingAlias";
import { supabase } from "@/supabase";
import UploadBox from "@/components/UploadBox";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export default function Profile() {
  const { user, signOut } = useSession();
  const nav = useNavigate();
  const aliasState = useForwardingAlias();

  const [baselineMsg, setBaselineMsg] = useState<string | null>(null);
  const [baselineError, setBaselineError] = useState<string | null>(null);
  const [resendStatus, setResendStatus] = useState<string | null>(null);
  const [resendError, setResendError] = useState<string | null>(null);
  const [resending, setResending] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [copiedAlias, setCopiedAlias] = useState(false);

  const copyAlias = () => {
    if (aliasState.status === "verified") {
      void navigator.clipboard.writeText(aliasState.address);
      setCopiedAlias(true);
      window.setTimeout(() => setCopiedAlias(false), 2000);
    }
  };

  const handleResend = async () => {
    if (!user?.email || !supabase) return;
    setResending(true);
    setResendError(null);
    setResendStatus(null);
    const { error } = await supabase.auth.resend({
      type: "signup",
      email: user.email,
    });
    setResending(false);
    if (error) {
      setResendError(error.message);
    } else {
      setResendStatus("Verification email sent. Check your inbox.");
    }
  };

  return (
    <div className="flex flex-col gap-5">
      <div>
        <h1 className="font-heading text-2xl font-semibold tracking-tight">
          Profile
        </h1>
        <p className="text-sm text-muted-foreground">
          Your account, the forwarding address you hand to senders, and your
          trusted-sender baseline.
        </p>
      </div>

      <Card aria-labelledby="profile-account-heading">
        <CardHeader>
          <CardTitle id="profile-account-heading">Account</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <dl className="grid gap-2.5 text-sm">
            <div className="grid grid-cols-1 gap-1 border-b pb-2 sm:grid-cols-[160px_1fr]">
              <dt className="text-muted-foreground">Signed in as</dt>
              <dd className="font-mono text-xs sm:text-sm">
                {user?.is_anonymous
                  ? "Guest user (anonymous session)"
                  : user?.email ?? "Authentication is disabled on this deployment"}
              </dd>
            </div>
            <div className="grid grid-cols-1 gap-1 sm:grid-cols-[160px_1fr]">
              <dt className="text-muted-foreground">Session</dt>
              <dd>{user ? "Authenticated" : "No authentication configured"}</dd>
            </div>
          </dl>

          <div>
            <Button
              variant="outline"
              size="sm"
              type="button"
              disabled={signingOut}
              onClick={async () => {
                setSigningOut(true);
                try {
                  await signOut();
                  nav("/login");
                } finally {
                  setSigningOut(false);
                }
              }}
            >
              <LogOutIcon />
              {signingOut ? "Signing out..." : "Sign out"}
            </Button>
          </div>
        </CardContent>
      </Card>

      <Card aria-labelledby="profile-alias-heading">
        <CardHeader>
          <CardTitle id="profile-alias-heading">Forwarding address</CardTitle>
        </CardHeader>
        <CardContent>
          {user?.is_anonymous ? (
            <Card
              size="sm"
              role="region"
              aria-labelledby="guest-heading"
              className="border-l-4 border-l-[var(--medium)] bg-muted/40"
            >
              <CardHeader>
                <CardTitle id="guest-heading" className="text-sm">
                  Guest account
                </CardTitle>
                <CardDescription>
                  Upload an email to try the full flow. A guest has no forwarding
                  address; sign up with an email to get one.
                </CardDescription>
              </CardHeader>
            </Card>
          ) : aliasState.status === "loading" ? (
            <p className="text-sm text-muted-foreground">
              Loading your forwarding address...
            </p>
          ) : aliasState.status === "verified" ? (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-3">
                <span className="rounded-lg border bg-muted/40 px-3 py-1.5 font-mono text-sm font-semibold">
                  {aliasState.address}
                </span>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={copyAlias}
                >
                  {copiedAlias ? <CheckIcon className="text-[var(--low)]" /> : <CopyIcon />}
                  {copiedAlias ? "Copied!" : "Copy address"}
                </Button>
              </div>
              <p className="max-w-[68ch] text-xs leading-relaxed text-muted-foreground">
                Forward suspicious emails to this address. Forward them as an attachment
                so the original authentication headers (SPF, DKIM, DMARC) stay
                intact. Inline forwarding drops them, and the system then reports them
                as missing rather than failed.
              </p>
            </div>
          ) : aliasState.status === "unverified" ? (
            <Card
              size="sm"
              role="region"
              aria-labelledby="verify-heading"
              className="border-l-4 border-l-[var(--medium)] bg-muted/40"
            >
              <CardHeader>
                <CardTitle id="verify-heading" className="text-sm">
                  Verify your email address
                </CardTitle>
                <CardDescription>
                  Account email:{" "}
                  <span className="font-mono">{user?.email ?? "unknown"}</span>
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                <p className="max-w-[68ch] text-xs text-muted-foreground">
                  Forwarding alias remains unavailable until your email address is
                  confirmed.
                </p>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleResend}
                  disabled={resending || !user?.email}
                >
                  {resending ? "Sending..." : "Resend verification email"}
                </Button>
                {resendStatus && (
                  <p className="text-xs font-medium" style={{ color: "var(--low)" }}>
                    {resendStatus}
                  </p>
                )}
                {resendError && (
                  <p className="text-xs font-medium text-[var(--high)]" role="alert">
                    {resendError}
                  </p>
                )}
              </CardContent>
            </Card>
          ) : aliasState.status === "unconfigured" ? (
            <Card
              size="sm"
              role="region"
              aria-labelledby="unconfigured-heading"
              className="border-l-4 border-l-[var(--medium)] bg-muted/40"
            >
              <CardHeader>
                <CardTitle id="unconfigured-heading" className="text-sm">
                  Email verification not configured
                </CardTitle>
                <CardDescription>
                  Email verification is not configured on this server yet. Forwarding
                  alias is temporarily unavailable.
                </CardDescription>
              </CardHeader>
            </Card>
          ) : (
            <p className="text-sm font-medium text-[var(--high)]" role="alert">
              Could not load your forwarding address: {aliasState.message}
            </p>
          )}
        </CardContent>
      </Card>

      <Card role="region" aria-labelledby="profile-data-heading">
        <CardHeader>
          <CardTitle id="profile-data-heading">Data handling</CardTitle>
          <CardDescription>
            Forwarding or uploading an email means any personal data contained within
            it is processed by the system.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <ul className="list-disc space-y-1.5 pl-5 text-xs leading-relaxed text-muted-foreground">
            <li>
              Raw uploaded emails, headers, extracted links and attachments, 65
              feature values, and generated explanations are stored.
            </li>
            <li>
              Data is retained for 30 days, after which the automated retention purge
              deletes it.
            </li>
            <li>
              Attachments are recorded as metadata only (name, size, type) and are
              never opened, executed, or rendered.
            </li>
            <li>
              Analyses are isolated per account; only the signed-in account that owns
              them can access them.
            </li>
            <li>
              The active model was trained partly on the owner's mailbox, and the
              published model artifact was verified by a privacy audit that found no
              addresses, subjects, or message text.
            </li>
          </ul>
          <p className="text-xs text-muted-foreground">
            For further technical details, see the security and privacy documentation
            at <span className="font-mono">docs/11-security-privacy.md</span>.
          </p>
        </CardContent>
      </Card>

      <Card aria-labelledby="profile-baseline-heading">
        <CardHeader>
          <CardTitle id="profile-baseline-heading">Trusted sender baseline</CardTitle>
          <CardDescription className="max-w-[68ch]">
            Upload emails you know are genuine. PhishLens then flags later messages
            from that sender when they deviate from the established pattern. Only
            LOW-risk results and explicit uploads update the profile, so a phishing
            message never teaches the system to trust its own sender.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <UploadBox
            label="Add known-good email"
            hint="Only upload messages from verified trusted contacts."
            onFile={async (f) => {
              setBaselineError(null);
              try {
                const r = await api.baseline(f);
                setBaselineMsg(
                  `${r.sender}: recorded ${r.message_count} trusted message(s). ${r.note}`,
                );
              } catch (e) {
                setBaselineError((e as Error).message);
              }
            }}
          />
          {baselineMsg && (
            <Card
              size="sm"
              className="border-l-4 border-l-[var(--low)] bg-[var(--low-bg)]"
            >
              <CardContent className="text-sm">{baselineMsg}</CardContent>
            </Card>
          )}
          {baselineError && (
            <p className="text-sm font-medium text-[var(--high)]" role="alert">
              {baselineError}
            </p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
