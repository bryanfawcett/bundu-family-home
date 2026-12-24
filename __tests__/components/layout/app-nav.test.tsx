import { render, screen } from "@testing-library/react";
import { AppNav } from "@/components/layout/app-nav";
import { BackToDisplay } from "@/components/layout/back-to-display";

jest.mock("next/navigation", () => ({ usePathname: () => "/profile" }));

afterEach(() => {
  delete (window as { BunduFamilyApp?: true }).BunduFamilyApp;
});

it("gives a browser the navigation and a way back", () => {
  render(<BackToDisplay inBrowser />);
  expect(screen.getByRole("navigation")).toBeInTheDocument();
  expect(screen.getByRole("button")).toBeInTheDocument();
});

it("leaves both to the phone app, which has its own", () => {
  (window as { BunduFamilyApp?: true }).BunduFamilyApp = true;
  const { container } = render(
    <>
      <AppNav />
      <BackToDisplay inBrowser />
    </>,
  );
  expect(container).toBeEmptyDOMElement();
});
