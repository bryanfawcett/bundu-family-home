/** @jest-environment jsdom */
import { render, screen } from "@testing-library/react";
import { ReadingPage } from "@/components/layout/reading-page";
import { Guides } from "@/components/help/guides";
import { Star } from "@/components/ui/icons";
import { MziziSectionsPage } from "@/components/ui/mzizi-sections-page";
import { SettingsCard } from "@/components/ui/settings-parts";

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

it("lists each guide as one row that says what it is for", () => {
  render(<Guides />);
  const rows = screen.getAllByRole("link");
  expect(rows).toHaveLength(5);
  expect(rows[0]).toHaveAttribute("href", "/help/getting-started");
  expect(rows[0]).toHaveAccessibleName(/^Start Here ?Set up a TV/);
});

it("keeps a card's title one step under the title above it", () => {
  const card = <SettingsCard title="Shares">Words</SettingsCard>;
  const { unmount } = render(<ReadingPage title="Stocks">{card}</ReadingPage>);
  expect(
    screen.getByRole("heading", { name: "Shares", level: 2 }),
  ).toBeVisible();
  unmount();
  render(
    <MziziSectionsPage
      title="Settings"
      groups={[{ sections: [{ id: "theme", label: "Theme", icon: Star }] }]}
      active="theme"
      open
      back={{ label: "Profile", href: "/profile" }}
      close={{ href: "/signage" }}
    >
      {card}
    </MziziSectionsPage>,
  );
  expect(
    screen.getByRole("heading", { name: "Shares", level: 3 }),
  ).toBeVisible();
});
