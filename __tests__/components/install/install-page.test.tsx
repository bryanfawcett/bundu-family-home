import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen } from "@testing-library/react";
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

const choose = (name: string) =>
  fireEvent.click(screen.getByRole("button", { name }));

it("shows a code and the link once someone says which phone they have", async () => {
  phone.mockReturnValue("Windows");
  open(LINK, "/family");
  expect(screen.queryByTitle(/QR code/)).toBeNull();
  choose("Android");
  expect(
    await screen.findByTitle("QR code for Google Play"),
  ).toBeInTheDocument();
  expect(screen.getByRole("link", { name: LINK })).toHaveAttribute(
    "href",
    LINK,
  );
  expect(screen.queryByRole("link", { name: "Open Google Play" })).toBeNull();
  expect(screen.getByRole("link", { name: /Not now/ })).toHaveAttribute(
    "href",
    "/family",
  );
});

it("knows an Android phone, and opens Google Play from it", async () => {
  phone.mockReturnValue("Linux; Android 16");
  open(LINK);
  expect(
    await screen.findByRole("link", { name: "Open Google Play" }),
  ).toHaveAttribute("href", LINK);
});

it("helps an iPhone with a Google TV", async () => {
  phone.mockReturnValue("iPhone");
  open(LINK);
  expect(
    screen.getByText(/The link for iPhone and iPad is coming/),
  ).toBeVisible();
  expect(screen.getByText("Add to Home Screen")).toBeVisible();
  choose("Google TV");
  expect(
    await screen.findByTitle("QR code for Google Play"),
  ).toBeInTheDocument();
  expect(screen.getByText(/If your phone is an iPhone/)).toBeVisible();
});

it("says that the link for Apple TV is coming", () => {
  phone.mockReturnValue("Linux; Android 16");
  open(LINK);
  choose("Apple TV");
  expect(screen.getByText(/The link for Apple TV is coming/)).toBeVisible();
});

it("says so when there is no link yet", async () => {
  phone.mockReturnValue("Linux; Android 16");
  open(null);
  expect(
    await screen.findByText("There is no link to share yet."),
  ).toBeVisible();
});
