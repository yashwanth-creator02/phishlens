import { useContext, useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import {
  ArrowLeftIcon,
  CheckSquareIcon,
  ClockIcon,
  EyeIcon,
  EyeOffIcon,
  LockIcon,
  ShieldCheckIcon,
  ShieldIcon,
  XIcon,
} from "lucide-react";
import { api } from "@/api/client";
import {
  AuthContext,
  clearPostLoginRedirect,
  resolveLoginRedirect,
  setPostLoginRedirect,
} from "@/auth";
import { supabase } from "@/supabase";
import { Logo } from "@/components/Logo";
import { usePendingAction } from "@/hooks/usePendingAction";
import type { ForwardingConfig } from "@/types";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";

type LoginProps = {
  signIn?: (email: string, password: string) => Promise<void>;
  signInAsGuest?: () => Promise<void>;
  signUp?: (email: string, password: string) => Promise<void>;
};

function getFriendlyError(err: unknown): string {
  const msg = (err as Error)?.message || String(err);
  if (
    msg.includes("Failed to fetch") ||
    msg.includes("NetworkError") ||
    err instanceof TypeError
  ) {
    console.error("Network/Fetch error:", err);
    return "Could not reach the server. Check that the API is running.";
  }
  return msg;
}

export default function Login({
  signIn: signInProp,
  signInAsGuest: signInAsGuestProp,
  signUp: signUpProp,
}: LoginProps) {
  const nav = useNavigate();
  const location = useLocation();
  const nextPath = resolveLoginRedirect(location.state, location.search);
  const auth = useContext(AuthContext);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fieldError, setFieldError] = useState<string | null>(null);
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [signUpSuccess, setSignUpSuccess] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const { pending, run } = usePendingAction<"email" | "google" | "guest">();
  const [forwardingConfig, setForwardingConfig] = useState<
    ForwardingConfig | null | undefined
  >(undefined);
  const [dismissed, setDismissed] = useState(() => {
    try {
      return sessionStorage.getItem("phishlens-dismiss-forwarding") === "true";
    } catch {
      return false;
    }
  });

  useEffect(() => {
    api
      .forwardingConfig()
      .then((cfg) => setForwardingConfig(cfg))
      .catch(() => {
        setForwardingConfig(null);
      });
  }, []);

  const dismissForwarding = () => {
    setDismissed(true);
    try {
      sessionStorage.setItem("phishlens-dismiss-forwarding", "true");
    } catch {
      /* ignore */
    }
  };

  const showDisabled =
    !supabase && !signInProp && !signInAsGuestProp && !signUpProp;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setFieldError(null);
    setSignUpSuccess(false);
    await run("email", async () => {
      try {
        if (mode === "signup") {
          if (signUpProp) {
            await signUpProp(email, password);
          } else if (supabase) {
            const { data, error } = await supabase.auth.signUp({ email, password });
            if (error) throw new Error(error.message);
            if (!data.session) {
              setSignUpSuccess(true);
              return;
            }
          }
          clearPostLoginRedirect();
          nav(nextPath, { replace: true });
        } else {
          if (signInProp) {
            await signInProp(email, password);
          } else if (supabase) {
            const { error } = await supabase.auth.signInWithPassword({
              email,
              password,
            });
            if (error) throw new Error(error.message);
          }
          clearPostLoginRedirect();
          nav(nextPath, { replace: true });
        }
      } catch (err) {
        throw new Error(getFriendlyError(err));
      }
    }).catch((err) => {
      setFieldError((err as Error).message || "Action failed.");
    });
  }

  async function handleGoogle() {
    setFieldError(null);
    await run("google", async () => {
      try {
        if (!supabase) return;
        setPostLoginRedirect(nextPath);
        const { error } = await supabase.auth.signInWithOAuth({
          provider: "google",
          options: { redirectTo: window.location.origin },
        });
        if (error) {
          clearPostLoginRedirect();
          throw new Error(error.message);
        }
      } catch (err) {
        clearPostLoginRedirect();
        throw new Error(getFriendlyError(err));
      }
    }).catch((err) => {
      setFieldError((err as Error).message || "Google sign-in failed.");
    });
  }

  async function handleGuest() {
    setFieldError(null);
    await run("guest", async () => {
      if (signInAsGuestProp) {
        await signInAsGuestProp();
        clearPostLoginRedirect();
        nav(nextPath, { replace: true });
        return;
      }
      if (auth) {
        const err = await auth.signInAsGuest();
        if (err) throw new Error(err);
        clearPostLoginRedirect();
        nav(nextPath, { replace: true });
        return;
      }
      if (supabase) {
        const { error } = await supabase.auth.signInAnonymously();
        if (error) throw new Error(error.message);
        clearPostLoginRedirect();
        nav(nextPath, { replace: true });
      }
    }).catch((err) => {
      setFieldError((err as Error).message || "Guest sign-in failed.");
    });
  }

  if (showDisabled) {
    return (
      <div className="flex min-h-svh items-center justify-center p-6">
        <Card className="w-full max-w-md text-center">
          <CardHeader>
            <h1 className="font-heading text-xl font-semibold">
              Authentication disabled
            </h1>
            <CardDescription>
              Authentication is disabled in this environment (local development mode
              with <code className="font-mono">AUTH_MODE=disabled</code>).
            </CardDescription>
          </CardHeader>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-svh bg-background px-4 py-10 md:px-8">
      <div className="mx-auto grid w-full max-w-5xl grid-cols-1 items-center gap-10 lg:grid-cols-[1.15fr_0.85fr]">
        {/* LEFT: Brand & Capabilities Hero */}
        <div className="space-y-6">
          <div className="space-y-2">
            <div className="flex items-center gap-3">
              <Logo size={36} />
              <h1 className="font-heading text-3xl font-semibold tracking-tight">
                PhishLens
              </h1>
            </div>
            <p className="text-sm font-medium text-muted-foreground">
              Explainable phishing-triage console
            </p>
            <p className="max-w-lg text-sm leading-relaxed text-muted-foreground">
              Upload or forward suspicious emails to receive calibrated risk scoring,
              multi-vector feature extraction across 65 signals, and evidence-verified
              SHAP reasons.
            </p>
          </div>

          <div className="grid gap-3">
            <Card size="sm">
              <CardContent className="flex items-start gap-3">
                <div className="flex size-8 shrink-0 items-center justify-center rounded-md border bg-muted/50">
                  <ShieldIcon className="size-4" aria-hidden="true" />
                </div>
                <div>
                  <h3 className="text-sm font-medium">
                    65-Feature Multi-Vector Analysis
                  </h3>
                  <p className="text-xs text-muted-foreground">
                    Header authentication, URL lexical depth, NLP semantics, and
                    sender behavioral profiles.
                  </p>
                </div>
              </CardContent>
            </Card>

            <Card size="sm">
              <CardContent className="flex items-start gap-3">
                <div className="flex size-8 shrink-0 items-center justify-center rounded-md border bg-muted/50">
                  <CheckSquareIcon className="size-4" aria-hidden="true" />
                </div>
                <div>
                  <h3 className="text-sm font-medium">Evidence-Verified Reasons</h3>
                  <p className="text-xs text-muted-foreground">
                    SHAP attributions cross-checked against raw message artifacts to
                    eliminate unsupported claims.
                  </p>
                </div>
              </CardContent>
            </Card>

            <Card size="sm">
              <CardContent className="flex items-start gap-3">
                <div className="flex size-8 shrink-0 items-center justify-center rounded-md border bg-muted/50">
                  <ClockIcon className="size-4" aria-hidden="true" />
                </div>
                <div>
                  <h3 className="text-sm font-medium">Calibrated Three-Tier Triage</h3>
                  <p className="text-xs text-muted-foreground">
                    Low, Medium, and High probability-calibrated bands designed for
                    rapid analyst workflow.
                  </p>
                </div>
              </CardContent>
            </Card>
          </div>

          <div className="flex flex-wrap gap-4 text-xs text-muted-foreground">
            <span className="inline-flex items-center gap-1.5">
              <LockIcon className="size-3.5" aria-hidden="true" />
              Zero-execution sandbox
            </span>
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheckIcon className="size-3.5" aria-hidden="true" />
              Strict RLS tenant isolation
            </span>
          </div>
        </div>

        {/* RIGHT: Form & Floating Notification */}
        <div className="space-y-4">
          <Card>
            <CardContent className="pt-2">
              <form
                onSubmit={submit}
                aria-busy={pending !== null}
                className="flex flex-col gap-4"
              >
                {mode === "signup" && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="xs"
                    className="w-fit -ml-2 text-muted-foreground"
                    onClick={() => {
                      setMode("signin");
                      setSignUpSuccess(false);
                      setFieldError(null);
                    }}
                    aria-label="Back to sign in"
                  >
                    <ArrowLeftIcon aria-hidden="true" />
                    Back to sign in
                  </Button>
                )}

                <div className="space-y-1">
                  <h2 className="font-heading text-lg font-semibold">
                    {mode === "signin" ? "Analyst sign in" : "Create an account"}
                  </h2>
                  <p className="text-xs text-muted-foreground">
                    {mode === "signin"
                      ? "Enter your credentials to access triage queues."
                      : "Register a new analyst account with your email."}
                  </p>
                </div>

                {signUpSuccess && (
                  <Card
                    size="sm"
                    className="border-l-4 border-l-[var(--low)] bg-[var(--low-bg)]"
                  >
                    <CardContent className="text-xs font-medium">
                      Check your email to confirm the address, then sign in.
                    </CardContent>
                  </Card>
                )}

                <div className="space-y-1.5">
                  <label htmlFor="email-input" className="text-xs font-medium">
                    Email address
                  </label>
                  <Input
                    id="email-input"
                    name="email"
                    type="email"
                    autoComplete="email"
                    autoCapitalize="none"
                    spellCheck={false}
                    required
                    disabled={pending !== null}
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="analyst@domain.com"
                    aria-invalid={fieldError ? true : undefined}
                    aria-describedby={fieldError ? "login-error" : undefined}
                  />
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="password-input" className="text-xs font-medium">
                    Password
                  </label>
                  <div className="relative flex items-center">
                    <Input
                      id="password-input"
                      name="password"
                      type={showPassword ? "text" : "password"}
                      autoComplete={
                        mode === "signin" ? "current-password" : "new-password"
                      }
                      required
                      disabled={pending !== null}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••••••"
                      aria-invalid={fieldError ? true : undefined}
                      aria-describedby={fieldError ? "login-error" : undefined}
                      className="pr-9"
                    />
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-xs"
                      className="absolute right-1.5"
                      onClick={() => setShowPassword((v) => !v)}
                      disabled={pending !== null}
                      aria-label={showPassword ? "Hide password" : "Show password"}
                      aria-pressed={showPassword}
                    >
                      {showPassword ? (
                        <EyeOffIcon aria-hidden="true" />
                      ) : (
                        <EyeIcon aria-hidden="true" />
                      )}
                    </Button>
                  </div>
                </div>

                <Button type="submit" disabled={pending !== null} className="w-full">
                  {pending === "email"
                    ? mode === "signin"
                      ? "Signing in..."
                      : "Creating account..."
                    : mode === "signin"
                      ? "Sign in"
                      : "Create account"}
                </Button>

                <div className="text-center">
                  {mode === "signin" ? (
                    <Button
                      type="button"
                      variant="link"
                      size="xs"
                      onClick={() => {
                        setMode("signup");
                        setSignUpSuccess(false);
                        setFieldError(null);
                      }}
                    >
                      Create an account
                    </Button>
                  ) : (
                    <Button
                      type="button"
                      variant="link"
                      size="xs"
                      onClick={() => {
                        setMode("signin");
                        setSignUpSuccess(false);
                        setFieldError(null);
                      }}
                    >
                      Sign in to an existing account
                    </Button>
                  )}
                </div>

                {supabase && mode === "signin" && (
                  <>
                    <div className="flex items-center gap-3">
                      <div className="h-px flex-1 bg-border" />
                      <span className="text-xs text-muted-foreground">or</span>
                      <div className="h-px flex-1 bg-border" />
                    </div>
                    <div className="grid grid-cols-2 gap-2.5">
                      <Button
                        type="button"
                        variant="outline"
                        onClick={handleGoogle}
                        disabled={pending !== null}
                        aria-label={
                          pending === "google"
                            ? "Opening Google..."
                            : "Continue with Google"
                        }
                      >
                        {/* The official four-colour Google mark. These hex values are Google's own brand
                            specification and are the one deliberate exception to the house rule that
                            colours come from the design tokens: a recoloured Google logo is a wrong logo. */}
                        <svg
                          width="16"
                          height="16"
                          viewBox="0 0 24 24"
                          aria-hidden="true"
                          className="shrink-0"
                        >
                          <path
                            fill="#4285F4"
                            d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.66-5.17 3.66-9.17z"
                          />
                          <path
                            fill="#34A853"
                            d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.13 0-5.78-2.11-6.73-4.96H1.19v3.15C3.17 21.36 7.23 24 12 24z"
                          />
                          <path
                            fill="#FBBC05"
                            d="M5.27 14.24c-.25-.72-.39-1.49-.39-2.24s.14-1.52.39-2.24V6.6H1.19C.43 8.13 0 9.87 0 11.75s.43 3.62 1.19 5.15l4.08-2.66z"
                          />
                          <path
                            fill="#EA4335"
                            d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.23 0 3.17 2.64 1.19 6.6l4.08 3.15c.95-2.85 3.6-4.96 6.73-4.96z"
                          />
                        </svg>
                        <span>{pending === "google" ? "Opening..." : "Google"}</span>
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        onClick={handleGuest}
                        disabled={pending !== null}
                        aria-label={
                          pending === "guest"
                            ? "Starting guest session..."
                            : "Try it as a guest"
                        }
                      >
                        <Logo size={16} />
                        <span>{pending === "guest" ? "Starting..." : "Guest"}</span>
                      </Button>
                    </div>
                    <p className="text-center text-[11px] leading-snug text-muted-foreground">
                      A guest can upload emails and use the whole triage flow, but has
                      no forwarding address, because a forwarding address belongs to a
                      confirmed email account.
                    </p>
                  </>
                )}

                {fieldError && (
                  <p
                    className="text-center text-xs font-medium text-[var(--high)]"
                    role="alert"
                    id="login-error"
                  >
                    {fieldError}
                  </p>
                )}
              </form>
            </CardContent>
          </Card>

          {forwardingConfig && !dismissed && (
            <Card
              size="sm"
              role="region"
              aria-label="Forwarding inbox notice"
            >
              <CardHeader className="flex flex-row items-center justify-between gap-2">
                <CardTitle className="text-sm">Forwarding inbox</CardTitle>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-xs"
                  aria-label="Dismiss"
                  onClick={dismissForwarding}
                >
                  <XIcon aria-hidden="true" />
                </Button>
              </CardHeader>
              <CardContent className="space-y-1 text-xs text-muted-foreground">
                <p>
                  Domain:{" "}
                  <span className="font-mono text-foreground">
                    {forwardingConfig.alias_domain}
                  </span>
                </p>
                <p>
                  Pattern:{" "}
                  <span className="font-mono text-foreground">
                    {forwardingConfig.alias_pattern}
                  </span>
                </p>
                <p>Your own address appears on your Profile once you sign in.</p>
                {!forwardingConfig.inbound_configured && (
                  <p className="font-medium text-[var(--high)]">
                    Inbound forwarding is not connected yet.
                  </p>
                )}
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
