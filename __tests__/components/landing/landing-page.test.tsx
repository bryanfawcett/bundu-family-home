import { render, screen } from "@testing-library/react";
import { LandingPage } from "@/components/landing/landing-page";

jest.mock("next/navigation", () => ({ usePathname: () => "/" }));

it("leads to signing in and the open pages, and nowhere else", () => {
  render(<LandingPage />);
  const addresses = screen
    .getAllByRole("link")
    .map((link) => link.getAttribute("href"));
  expect(new Set(addresses)).toEqual(
    new Set([
      "/",
      "/sign-in",
      "#inside",
      "/privacy",
      "/terms",
      "/help",
      "/support",
    ]),
  );
  expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
});

it("says that nobody can join by themselves", () => {
  render(<LandingPage />);
  expect(screen.getByText(/You can’t join by yourself/)).toBeInTheDocument();
  expect(
    screen.queryByRole("link", { name: /create|sign up|join/i }),
  ).toBeNull();
});

it("leaves the drawings of the app out for a screen reader", () => {
  render(<LandingPage />);
  expect(
    screen
      .getByText("The fire is lit. Drive slowly ❤️")
      .closest("[aria-hidden]"),
  ).not.toBeNull();
});
