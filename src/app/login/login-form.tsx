"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Field, FormMessage, inputClass } from "@/components/ui/field";
import { authClient } from "@/lib/auth-client";
import { DEMO_ACCOUNTS, DEMO_PASSWORD } from "@/lib/demo-accounts";
import { ROLE_LABELS } from "@/lib/roles";

type AuthResult = { error: { message?: string; status: number } | null };

export function LoginForm({
  redirectPath,
  initialError,
  isAccountDeleted,
  isGoogleEnabled,
  isPasswordEnabled,
  showDemoAccounts,
}: {
  redirectPath: string;
  initialError?: string;
  isAccountDeleted: boolean;
  isGoogleEnabled: boolean;
  isPasswordEnabled: boolean;
  showDemoAccounts: boolean;
}) {
  const [mode, setMode] = useState<"signIn" | "signUp">("signIn");
  const [error, setError] = useState(initialError);
  const [isPending, setIsPending] = useState(false);
  const isSignUp = mode === "signUp";

  async function run(request: () => Promise<AuthResult>) {
    setIsPending(true);
    setError(undefined);
    try {
      const result = await request();
      if (!result.error) return true;
      setError(
        result.error.status === 429
          ? "Too many attempts. Wait a minute and try again."
          : (result.error.message ?? "Sign-in failed. Try again."),
      );
    } catch {
      setError("Can't reach the server. Check your connection and try again.");
    }
    setIsPending(false);
    return false;
  }

  async function signIn(email: string, password: string) {
    if (await run(() => authClient.signIn.email({ email, password }))) {
      window.location.assign(redirectPath);
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const email = String(form.get("email"));
    const password = String(form.get("password"));

    if (!isSignUp) return signIn(email, password);

    const name = String(form.get("name")).trim();
    if (await run(() => authClient.signUp.email({ name, email, password }))) {
      window.location.assign(redirectPath);
    }
  }

  return (
    <>
      <h1 className="text-4xl heading">{isSignUp ? "Create an account" : "Sign in"}</h1>

      <div className="mt-6 grid gap-5">
        {isAccountDeleted && (
          <FormMessage tone="success">Your account and its photos are deleted.</FormMessage>
        )}
        {error && <FormMessage tone="error">{error}</FormMessage>}

        {isGoogleEnabled && (
          <Button
            variant="outline"
            disabled={isPending}
            onClick={() =>
              run(() =>
                authClient.signIn.social({
                  provider: "google",
                  callbackURL: redirectPath,
                  errorCallbackURL: `/login?next=${encodeURIComponent(redirectPath)}`,
                }),
              )
            }
          >
            Continue with Google
          </Button>
        )}

        {isPasswordEnabled && (
          <>
            <form onSubmit={handleSubmit} className="grid gap-5">
              {isSignUp && (
                <Field id="name" label="Name">
                  {(props) => (
                    <input
                      {...props}
                      name="name"
                      autoComplete="name"
                      required
                      minLength={2}
                      maxLength={60}
                      className={inputClass}
                    />
                  )}
                </Field>
              )}
              <Field id="email" label="Email">
                {(props) => (
                  <input
                    {...props}
                    type="email"
                    name="email"
                    autoComplete="email"
                    required
                    className={inputClass}
                  />
                )}
              </Field>
              <Field
                id="password"
                label="Password"
                hint={isSignUp ? "At least 10 characters." : undefined}
              >
                {(props) => (
                  <input
                    {...props}
                    type="password"
                    name="password"
                    autoComplete={isSignUp ? "new-password" : "current-password"}
                    required
                    minLength={isSignUp ? 10 : undefined}
                    className={inputClass}
                  />
                )}
              </Field>
              <Button disabled={isPending}>
                {isPending ? "One moment" : isSignUp ? "Create account" : "Sign in"}
              </Button>
            </form>
            <p className="text-muted">
              {isSignUp ? "Already have an account?" : "New here?"}{" "}
              <button
                type="button"
                className="font-semibold text-leaf hover:underline"
                onClick={() => {
                  setError(undefined);
                  setMode(isSignUp ? "signIn" : "signUp");
                }}
              >
                {isSignUp ? "Sign in" : "Create an account"}
              </button>
            </p>
          </>
        )}

        {!isGoogleEnabled && !isPasswordEnabled && (
          <FormMessage tone="error">Sign-in isn&apos;t set up on this server yet.</FormMessage>
        )}

        {(isGoogleEnabled || isPasswordEnabled) && (
          <p className="text-sm text-muted">
            By creating an account, you confirm that you&apos;re 18 or older and accept the{" "}
            <Link href="/terms" className="underline">
              terms
            </Link>{" "}
            and{" "}
            <Link href="/privacy" className="underline">
              privacy notice
            </Link>
            .
          </p>
        )}

        {showDemoAccounts && (
          <div className="border-t border-line pt-5">
            <p className="mb-3 font-semibold">Test accounts (development only)</p>
            <div className="grid grid-cols-3 gap-2">
              {DEMO_ACCOUNTS.map((account) => (
                <Button
                  key={account.email}
                  variant="outline"
                  className="px-2"
                  disabled={isPending}
                  onClick={() => signIn(account.email, DEMO_PASSWORD)}
                >
                  {ROLE_LABELS[account.role]}
                </Button>
              ))}
            </div>
          </div>
        )}
      </div>
    </>
  );
}
