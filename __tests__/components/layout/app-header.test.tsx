import { fireEvent, render, screen, within } from "@testing-library/react";
import { AppHeader, AppNav } from "@/components/layout/app-nav";
import { useSidebar } from "@/lib/hooks/use-sidebar";
import { useSignageStore } from "@/lib/stores/signage-store";
import { useTvApp } from "@/lib/hooks/use-tv-app";

jest.mock("next/navigation", () => ({ usePathname: () => "/themes" }));
jest.mock("@/lib/hooks/use-tv-app", () => ({ useTvApp: jest.fn() }));
const onTv = jest.mocked(useTvApp);

function WithSidebar() {
  return <AppHeader sidebar={useSidebar()} />;
}

beforeEach(() => {
  onTv.mockReturnValue(false);
  useSignageStore.setState({ sidebarOpen: true });
});

describe("the header of every page", () => {
  it("leads home, to the call and to the profile, and marks the open page", () => {
    render(<AppHeader />);
    const header = within(screen.getByRole("banner"));
    expect(header.getByRole("link", { name: "Bundu Family" })).toHaveAttribute(
      "href",
      "/signage",
    );
    const icons = header
      .getAllByRole("link")
      .filter((link) => link.hasAttribute("aria-label"))
      .map((link) => link.getAttribute("aria-label"));
    expect(icons).toEqual(["Family call", "Profile"]);
    expect(header.getByRole("link", { name: "Themes" })).toHaveAttribute(
      "aria-current",
      "page",
    );
  });

  it("shows only the way home to someone who may not be signed in", () => {
    render(<AppHeader signedOut />);
    expect(screen.getAllByRole("link")).toHaveLength(1);
  });

  it("closes and opens the list beside the page", () => {
    render(<WithSidebar />);
    fireEvent.click(screen.getByRole("button", { name: "Close the list" }));
    expect(useSignageStore.getState().sidebarOpen).toBe(false);
    const open = screen.getByRole("button", { name: "Open the list" });
    expect(open).toHaveAttribute("aria-expanded", "false");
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
});
