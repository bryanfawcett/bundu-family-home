import { fireEvent, render, screen, within } from "@testing-library/react";
import { AppHeader, AppNav } from "@/components/layout/app-nav";
import { useTvApp } from "@/lib/hooks/use-tv-app";

jest.mock("next/navigation", () => ({ usePathname: () => "/themes" }));
jest.mock("@/lib/hooks/use-tv-app", () => ({ useTvApp: jest.fn() }));
const onTv = jest.mocked(useTvApp);

beforeEach(() => {
  onTv.mockReturnValue(false);
  // jsdom has no showModal and close.
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true;
  };
  HTMLDialogElement.prototype.close = function () {
    this.open = false;
    this.dispatchEvent(new Event("close"));
  };
});

describe("the header of every page", () => {
  it("uses the official Bundu Family mark in the header and sidebar", () => {
    const { container } = render(<AppHeader dark />);
    fireEvent.click(screen.getByRole("button", { name: "Open the menu" }));
    const marks = container.querySelectorAll('[data-slot="brand-mark"]');
    expect(marks).toHaveLength(2);
    for (const mark of marks) {
      expect(mark).toHaveAttribute("data-brand", "bundu-family");
      expect(mark.parentElement).toHaveAttribute("data-mode", "dark");
      expect(mark.querySelectorAll("img")).toHaveLength(2);
      for (const image of mark.querySelectorAll("img")) {
        expect(image).toHaveAttribute("alt", "");
        expect(image).toHaveAttribute("width", "33");
        expect(image).toHaveAttribute("height", "33");
      }
    }
  });

  it("leads home, to search, to the call and to the profile, and marks the open page", () => {
    render(<AppHeader />);
    const header = within(screen.getByRole("banner"));
    const home = header.getByRole("link", { name: "Bundu Family" });
    expect(home).toHaveAttribute("href", "/signage");
    expect(home).toHaveTextContent(/^Family$/);
    const icons = header
      .getAllByRole("link")
      .filter((link) => link.hasAttribute("aria-label"))
      .map((link) => link.getAttribute("aria-label"));
    expect(icons).toEqual(["Bundu Family", "Search", "Family call", "Profile"]);
    expect(header.getByRole("link", { name: "Themes" })).toHaveAttribute(
      "aria-current",
      "page",
    );
  });

  it("shows only the way home to someone who may not be signed in", () => {
    render(<AppHeader signedOut />);
    expect(screen.getAllByRole("link")).toHaveLength(1);
  });

  it("opens a list of everything, and closes it again", () => {
    render(<AppHeader />);
    const button = screen.getByRole("button", { name: "Open the menu" });
    fireEvent.click(button);
    const menu = within(screen.getByRole("dialog", { name: "Menu" }));
    expect(
      menu.getAllByRole("link").map((link) => link.getAttribute("href")),
    ).toEqual([
      "/signage",
      "/family",
      "/calls",
      "/themes",
      "/settings",
      "/stocks",
      "/search",
      "/profile",
      "/install",
      "/help",
      "/privacy",
    ]);
    expect(menu.getByRole("link", { name: "Themes" })).toHaveAttribute(
      "aria-current",
      "page",
    );
    menu.getByRole("button", { name: /Sign out/ });
    fireEvent.click(menu.getByRole("button", { name: "Close the menu" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(button).toHaveAttribute("aria-expanded", "false");
  });

  it("stays off a TV, with the bar at the foot", () => {
    onTv.mockReturnValue(true);
    render(
      <>
        <AppHeader />
        <AppNav />
      </>,
    );
    expect(screen.queryAllByRole("link")).toEqual([]);
  });

  it("leaves both to the phone app, which has its own", () => {
    const page = window as { BunduFamilyApp?: true };
    page.BunduFamilyApp = true;
    const { container } = render(
      <>
        <AppHeader />
        <AppNav />
      </>,
    );
    delete page.BunduFamilyApp;
    expect(container).toBeEmptyDOMElement();
  });
});
