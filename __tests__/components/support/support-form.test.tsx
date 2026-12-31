import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import SupportForm from "@/app/support/page";
import { SUPPORT } from "@/lib/data/support";

let options: Parameters<NonNullable<typeof window.turnstile>["render"]>[1];
const reset = jest.fn();
beforeEach(() => {
  window.turnstile = {
    render: jest.fn((_element, props) => {
      options = props;
      return "widget";
    }),
    reset,
    remove: jest.fn(),
  };
  global.fetch = jest.fn();
  reset.mockClear();
});
afterEach(() => {
  delete window.turnstile;
  jest.restoreAllMocks();
});
function open() {
  render(<SupportForm />);
  for (const [label, value] of [
    ["Your name", "Tariro"],
    ["Your email address", "tariro@example.com"],
    ["What is it about?", "TV"],
    ["Your message", "Please help"],
  ]) {
    fireEvent.change(screen.getByLabelText(label), { target: { value } });
  }
  act(() => options.callback("one-use-token"));
}
it("posts once to the supplied provider and confirms only its accepted response", async () => {
  jest.mocked(fetch).mockResolvedValue({
    ok: true,
    json: async () => ({ next: "https://home.bundu.family/support/thanks" }),
  } as Response);
  open();
  fireEvent.click(screen.getByRole("button", { name: "Send message" }));
  expect(await screen.findByText(SUPPORT.success)).toBeVisible();
  expect(fetch).toHaveBeenCalledTimes(1);
  const [url, request] = jest.mocked(fetch).mock.calls[0];
  expect(url).toBe(SUPPORT.endpoint);
  expect(JSON.parse(request!.body as string)).toEqual({
    name: "Tariro",
    email: "tariro@example.com",
    subject: "TV",
    message: "Please help",
    "cf-turnstile-response": "one-use-token",
  });
  expect(reset).toHaveBeenCalledWith("widget");
  expect(screen.getByRole("button", { name: "Send message" })).toBeDisabled();
  expect(screen.getByLabelText("Your message")).toHaveValue("");
});
it.each([false, true])(
  "keeps the message for retry when acceptance is not confirmed (%s)",
  async (ok) => {
    jest.mocked(fetch).mockResolvedValue({
      ok,
      json: async () => ({ errors: [{ message: "Rejected" }] }),
    } as Response);
    open();
    fireEvent.click(screen.getByRole("button", { name: "Send message" }));
    expect(await screen.findByText(SUPPORT.failed)).toBeVisible();
    expect(screen.queryByText(SUPPORT.success)).toBeNull();
    expect(screen.getByLabelText("Your message")).toHaveValue("Please help");
    expect(reset).toHaveBeenCalledWith("widget");
    act(() => options.callback("fresh-retry-token"));
    expect(screen.getByText(SUPPORT.failed)).toBeVisible();
  },
);
it("requires a fresh verification after expiry and reports widget errors", () => {
  open();
  expect(options.action).toBe("feedback");
  act(() => options["expired-callback"]());
  expect(screen.getByRole("button", { name: "Send message" })).toBeDisabled();
  expect(reset).toHaveBeenCalledWith("widget");
  act(() => options["timeout-callback"]());
  expect(screen.getByText(SUPPORT.verificationError)).toBeVisible();
  act(() => options["error-callback"]());
  expect(screen.getByText(SUPPORT.verificationError)).toBeVisible();
});
it("fails safely on network failure without a false receipt", async () => {
  jest.mocked(fetch).mockRejectedValue(new Error("offline"));
  open();
  fireEvent.click(screen.getByRole("button", { name: "Send message" }));
  await waitFor(() => expect(screen.getByText(SUPPORT.failed)).toBeVisible());
  expect(reset).toHaveBeenCalledWith("widget");
});
it("offers direct email when the widget key is not configured", () => {
  jest.replaceProperty(SUPPORT, "siteKey", "" as typeof SUPPORT.siteKey);
  render(<SupportForm />);
  expect(screen.getByText(SUPPORT.unavailable)).toBeVisible();
  expect(screen.getByRole("button", { name: "Send message" })).toBeDisabled();
  expect(window.turnstile!.render).not.toHaveBeenCalled();
});

it("protects the submitted fields while waiting and restores them on failure", async () => {
  let answer!: (response: Response) => void;
  jest.mocked(fetch).mockReturnValue(
    new Promise<Response>((resolve) => {
      answer = resolve;
    }),
  );
  open();
  fireEvent.click(screen.getByRole("button", { name: "Send message" }));
  for (const label of [
    "Your name",
    "Your email address",
    "What is it about?",
    "Your message",
  ]) {
    expect(screen.getByLabelText(label)).toBeDisabled();
  }
  await act(async () =>
    answer({ ok: false, json: async () => ({ ok: false }) } as Response),
  );
  expect(screen.getByLabelText("Your message")).toBeEnabled();
  expect(screen.getByLabelText("Your message")).toHaveValue("Please help");
});

it.each([
  { errors: [{ message: "Rejected" }], next: "/thanks" },
  { error: "Rejected", next: "/thanks" },
  { ok: true },
  { next: 12 },
  null,
])("rejects malformed or error-bearing 2xx payloads: %j", async (body) => {
  jest
    .mocked(fetch)
    .mockResolvedValue({ ok: true, json: async () => body } as Response);
  open();
  fireEvent.click(screen.getByRole("button", { name: "Send message" }));
  expect(await screen.findByText(SUPPORT.failed)).toBeVisible();
  expect(screen.queryByText(SUPPORT.success)).toBeNull();
  expect(screen.getByLabelText("Your message")).toHaveValue("Please help");
});
