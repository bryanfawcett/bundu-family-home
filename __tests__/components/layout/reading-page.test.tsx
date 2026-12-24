/** @jest-environment jsdom */
import { render, screen } from "@testing-library/react";
import { ReadingPage } from "@/components/layout/reading-page";

jest.mock("next/navigation", () => ({ usePathname: () => "/privacy" }));

const tv = window as { ReactNativeWebView?: unknown };
afterEach(() => delete tv.ReactNativeWebView);

const privacy = () =>
  render(
    <ReadingPage title="Privacy" signedOut forTv>
      Words
    </ReadingPage>,
  );

it("has the header in a browser, and nothing that needs a sign-in", () => {
  privacy();
  expect(screen.getByRole("link", { name: "Bundu Family" })).toHaveAttribute(
    "href",
    "/signage",
  );
  expect(screen.queryByRole("link", { name: "Family" })).toBeNull();
  expect(screen.queryByRole("button")).toBeNull();
});

it("can be left with OK on a TV", () => {
  tv.ReactNativeWebView = { postMessage: jest.fn() };
  privacy();
  expect(screen.queryByRole("link", { name: "Bundu Family" })).toBeNull();
  expect(
    screen.getByRole("button", { name: "Press OK to go back" }),
  ).toHaveFocus();
});
