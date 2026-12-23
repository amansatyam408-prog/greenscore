import { describe, expect, it } from "vitest";
import { safeRedirectPath } from "@/lib/redirect";
import { hasRole } from "@/lib/roles";

describe("hasRole", () => {
  it("ranks admin above moderator above citizen", () => {
    expect(hasRole("admin", "moderator")).toBe(true);
    expect(hasRole("moderator", "moderator")).toBe(true);
    expect(hasRole("moderator", "admin")).toBe(false);
    expect(hasRole("citizen", "moderator")).toBe(false);
  });
});

describe("safeRedirectPath", () => {
  it("keeps paths on this site", () => {
    expect(safeRedirectPath("/feed?type=tree_planting")).toBe("/feed?type=tree_planting");
  });

  it.each([
    "https://evil.example",
    "//evil.example",
    "/\\evil.example",
    "/\t/evil.example",
    "javascript:alert(1)",
    "",
    undefined,
    ["/feed", "/admin"],
  ])("falls back to the dashboard for %j", (value) => {
    expect(safeRedirectPath(value)).toBe("/dashboard");
  });
});
