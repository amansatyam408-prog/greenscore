import type { Metadata, Route } from "next";
import { redirect } from "next/navigation";
import { Brand } from "@/components/brand";
import { describeAuthError } from "@/lib/account";
import { isGoogleEnabled, isPasswordEnabled } from "@/lib/auth";
import { safeRedirectPath } from "@/lib/redirect";
import { getCurrentUser } from "@/lib/session";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Sign in" };

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const { next, error, deleted } = await searchParams;
  const redirectPath = safeRedirectPath(next);
  if (await getCurrentUser()) redirect(redirectPath as Route);

  return (
    <div className="grid min-h-dvh grid-rows-[auto_1fr] bg-leaf-deep">
      <header className="px-4 py-4 sm:px-8">
        <Brand />
      </header>
      <main className="grid place-items-center px-4 pt-4 pb-16">
        <div className="w-full max-w-md rounded-panel bg-surface p-6 sm:p-8">
          <LoginForm
            redirectPath={redirectPath}
            initialError={describeAuthError(error)}
            isAccountDeleted={Boolean(deleted)}
            isGoogleEnabled={isGoogleEnabled}
            isPasswordEnabled={isPasswordEnabled}
            showDemoAccounts={isPasswordEnabled && process.env.NODE_ENV === "development"}
          />
        </div>
      </main>
    </div>
  );
}
