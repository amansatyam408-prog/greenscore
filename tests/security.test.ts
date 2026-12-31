import { describe, expect, it } from "vitest";
import { describeAuthError } from "@/lib/account";
import { createContentSecurityPolicy } from "@/lib/security-headers";

describe("createContentSecurityPolicy", () => {
  const policy = createContentSecurityPolicy("abc123");

  it("allows only scripts with this request's nonce", () => {
    const scripts = policy.split("; ").find((rule) => rule.startsWith("script-src"));
    expect(scripts).toContain("'nonce-abc123'");
    expect(scripts).not.toContain("unsafe");
  });

  it("allows map tiles and stops other sites from framing the app", () => {
    expect(policy).toContain("https://tile.openstreetmap.org");
    expect(policy).toContain("frame-ancestors 'none'");
  });
});

describe("describeAuthError", () => {
  it("explains known codes, and never repeats an unknown one", () => {
    expect(describeAuthError("account_not_linked")).toContain("connect Google in your profile");
    expect(describeAuthError("<b>call this number</b>")).toBe(
      "Google sign-in didn't work. Try again.",
    );
  });

  it("stays silent without an error", () => {
    expect(describeAuthError(undefined)).toBeUndefined();
    expect(describeAuthError("")).toBeUndefined();
  });
});
