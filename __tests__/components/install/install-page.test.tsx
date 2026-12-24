import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import { InstallPage } from "@/components/install/install-page";

const LINK = "https://play.example/test";
const phone = jest.spyOn(window.navigator, "userAgent", "get");

function open(android: string | null, next?: string) {
  global.fetch = jest.fn(async () => ({
    ok: true,
    status: 200,
    json: async () => ({ data: { android, apple: null } }),
  })) as unknown as typeof fetch;
  render(
    <QueryClientProvider client={new QueryClient()}>
      <InstallPage next={next} />
    </QueryClientProvider>,
  );
}

it("shows a code and the link on a computer, and the way on", async () => {
  phone.mockReturnValue("Macintosh");
  open(LINK, "/family");
  expect(
    await screen.findByTitle("QR code for Google Play"),
  ).toBeInTheDocument();
  expect(screen.getByRole("link", { name: LINK })).toHaveAttribute(
    "href",
    LINK,
  );
  expect(screen.queryByRole("link", { name: /Install from/ })).toBeNull();
  expect(screen.getByRole("link", { name: /Not now/ })).toHaveAttribute(
    "href",
    "/family",
  );
});

it("installs straight from an Android phone", async () => {
  phone.mockReturnValue("Linux; Android 16");
  open(LINK);
  expect(
    await screen.findByRole("link", { name: "Install from Google Play" }),
  ).toHaveAttribute("href", LINK);
});

it("says so when there is no link yet", async () => {
  open(null);
  expect(
    await screen.findByText("There is no link to share yet."),
  ).toBeVisible();
});
