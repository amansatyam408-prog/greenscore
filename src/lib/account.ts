/**
 * Stands in for people who deleted their account, but only on drives that also earned points for
 * others. It has no way to sign in.
 */
export const FORMER_MEMBER_ID = "former-member";

const AUTH_ERRORS: Record<string, string> = {
  access_denied: "You closed the Google page before finishing. Try again when you're ready.",
  account_not_linked:
    "This email already has an account with a password. Sign in with the password, then connect Google in your profile.",
  email_does_not_match:
    "That Google account has a different email. Choose the one with the same email as this account.",
  account_already_linked_to_different_user:
    "That Google account already belongs to another GreenScore account.",
};

/** Explains an error code that Google sign-in added to the address. */
export function describeAuthError(code: string | string[] | undefined): string | undefined {
  if (typeof code !== "string" || !code) return undefined;
  return AUTH_ERRORS[code] ?? "Google sign-in didn't work. Try again.";
}
