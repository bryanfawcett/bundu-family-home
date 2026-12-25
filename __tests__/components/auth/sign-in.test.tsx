import { fireEvent, render, screen } from "@testing-library/react";
import { SignedIn, SignIn } from "@/components/auth/sign-in";
import { guessScreenKind } from "@/lib/auth/screen-kind";

const realFetch = global.fetch;
beforeEach(() => {
  localStorage.clear();
  global.fetch = jest.fn(
    () => new Promise(() => {}),
  ) as unknown as typeof fetch;
});
afterEach(() => {
  global.fetch = realFetch;
  delete (window as { ReactNativeWebView?: unknown }).ReactNativeWebView;
});

it("gives a phone or computer a sign-in button and never a code", () => {
  render(<SignIn returnTo="/family?tab=board" screen="browser" />);
  expect(screen.getByRole("link", { name: "Sign in" })).toHaveAttribute(
    "href",
    "/api/auth/login?from=%2Ffamily%3Ftab%3Dboard",
  );
  expect(screen.queryByRole("button")).toBeNull();
  expect(global.fetch).not.toHaveBeenCalled();
});

it.each(["web-view", "browser"] as const)(
  "shows the code in the TV app, whatever its browser is called (%s)",
  (kind) => {
    Object.assign(window, { ReactNativeWebView: { postMessage: jest.fn() } });
    render(<SignIn returnTo="/signage" screen={kind} problem="expired" />);
    expect(screen.getByText("Getting a code")).toBeInTheDocument();
    expect(screen.queryByRole("link")).toBeNull();
    expect(global.fetch).toHaveBeenCalledWith(
      "/api/auth/device",
      expect.anything(),
    );
  },
);

it("offers a TV's own browser the code as well, with the remote on it", async () => {
  render(<SignIn returnTo="/signage" screen="tv-browser" />);
  expect(screen.getByRole("link", { name: "Sign in" })).toBeInTheDocument();
  const useCode = screen.getByRole("button", { name: "Use my phone instead" });
  expect(useCode).toHaveFocus();
  fireEvent.keyDown(window, { key: "ArrowUp" });
  expect(screen.getByRole("link", { name: "Sign in" })).toHaveFocus();
  fireEvent.keyDown(window, { key: "ArrowDown" });
  expect(useCode).toHaveFocus();
  useCode.click();
  expect(await screen.findByText("Getting a code")).toBeInTheDocument();
});

it("says why a sign-in didn't work and lets the person start again", () => {
  render(<SignIn returnTo="/signage" screen="browser" problem="no_family" />);
  expect(screen.getByRole("alert")).toHaveTextContent(
    "That account isn't in a family here",
  );
  expect(
    screen.getByRole("link", { name: "Use another account" }),
  ).toHaveAttribute("href", "/api/auth/login?from=%2Fsignage");
});

it("tells someone who wants to create an account to ask a parent", () => {
  render(<SignIn returnTo="/signage" screen="browser" problem="invite_only" />);
  expect(screen.getByRole("alert")).toHaveTextContent(
    "Ask a parent in the family to add your email address",
  );
  expect(screen.getByRole("link", { name: "Sign in" })).toHaveFocus();
  expect(
    screen.queryByRole("link", { name: /create|sign up|join/i }),
  ).toBeNull();
});

it("wipes the last family's settings when another family signs in", () => {
  localStorage.setItem("bundu-family-id", "org_a");
  localStorage.setItem("theme", "theirs");
  const onReady = jest.fn();
  render(<SignedIn familyId="org_b" returnTo="/family" onReady={onReady} />);
  expect(localStorage.getItem("theme")).toBeNull();
  expect(onReady).toHaveBeenCalledWith("/family");
});

it.each([
  [
    "Mozilla/5.0 (Linux; Android 11; Chromecast Build/RP1A; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/140.0 Safari/537.36",
    "web-view",
  ],
  [
    "Mozilla/5.0 (Web0S; Linux/SmartTV) AppleWebKit/537.36 Chrome/108 Safari/537.36",
    "tv-browser",
  ],
  [
    "Mozilla/5.0 (Linux; Android 9; AFTMM) AppleWebKit/537.36 Chrome/140 Safari/537.36",
    "tv-browser",
  ],
  [
    "Mozilla/5.0 (iPhone; CPU iPhone OS 26_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Mobile/15E148 Safari/604.1",
    "browser",
  ],
  [
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Version/26.0 Safari/605.1.15",
    "browser",
  ],
  [
    "Mozilla/5.0 (Linux; Android 16; Pixel 10) AppleWebKit/537.36 Chrome/145 Mobile Safari/537.36",
    "browser",
  ],
])("reads %s", (userAgent, kind) => {
  expect(guessScreenKind(userAgent)).toBe(kind);
});
