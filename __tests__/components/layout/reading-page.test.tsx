/** @jest-environment jsdom */
import { render, screen } from "@testing-library/react";
import { ReadingPage } from "@/components/layout/reading-page";

jest.mock("next/navigation", () => ({ usePathname: () => "/privacy" }));

const tv = window as { ReactNativeWebView?: unknown };
afterEach(() => delete tv.ReactNativeWebView);

const privacy = () =>
  render(
    <ReadingPage title="Privacy" back="home" forTv>
      Words
    </ReadingPage>,
  );

it("has a way home at the top in a browser, and no bar", () => {
  privacy();
  expect(screen.getByRole("link", { name: "Home" })).toBeInTheDocument();
  expect(screen.queryByRole("button")).toBeNull();
});

it("can be left with OK on a TV", () => {
  tv.ReactNativeWebView = { postMessage: jest.fn() };
  privacy();
  expect(screen.queryByRole("link", { name: "Home" })).toBeNull();
  expect(
    screen.getByRole("button", { name: "Press OK to go back" }),
  ).toHaveFocus();
});
