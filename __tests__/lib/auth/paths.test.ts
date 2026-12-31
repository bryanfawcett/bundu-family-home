import { isPublicPath, safeReturnPath } from "@/lib/auth/paths";
import { rememberFamily } from "@/lib/auth/device-family";

describe("safeReturnPath", () => {
  it("returns to a page of this app", () => {
    expect(safeReturnPath("/signage?_refresh=1")).toBe("/signage?_refresh=1");
  });

  it.each([
    "https://evil.example",
    "//evil.example",
    "/\\evil.example",
    "/\t/evil.example",
    "javascript:alert(1)",
    "/sign-in?from=/sign-in",
    undefined,
    ["/signage", "/"],
  ])("falls back to the display for %p", (value) => {
    expect(safeReturnPath(value)).toBe("/signage");
  });
});

describe("rememberFamily", () => {
  beforeEach(() => localStorage.clear());

  it("keeps settings when the same family signs in again", () => {
    rememberFamily("org_a");
    localStorage.setItem("bundu-signage-settings", "{}");
    rememberFamily("org_a");
    expect(localStorage.getItem("bundu-signage-settings")).toBe("{}");
  });

  it("clears what one family left when another signs in", () => {
    rememberFamily("org_a");
    localStorage.setItem("bundu-signage-settings", "{}");
    rememberFamily("org_b");
    expect(localStorage.getItem("bundu-signage-settings")).toBeNull();
    expect(localStorage.getItem("bundu-family-id")).toBe("org_b");
  });
});

// Legal information is public; family content must still require sign-in.
it("opens Terms without exposing family pages", () => {
  expect(isPublicPath("/terms")).toBe(true);
  expect(isPublicPath("/family")).toBe(false);
  expect(isPublicPath("/api/family/deletion")).toBe(false);
});
