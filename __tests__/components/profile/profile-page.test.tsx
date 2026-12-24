import { fireEvent, render, screen } from "@testing-library/react";
import { Providers } from "@/app/providers";
import { ProfilePage } from "@/components/profile/profile-page";

const realFetch = global.fetch;
let account: {
  name: string;
  email: string;
  twoFactor: { on: boolean; available: boolean };
  passkeys: object[];
};
let sent: Record<string, string>[];
let confirmed: boolean;

const json = (body: object, status = 200) => ({
  ok: status < 400,
  status,
  json: async () => body,
});

/** Stands in for /api/security, which has its own tests. */
async function server(_url: string, init?: RequestInit) {
  if (!init) return json(account);
  const body = JSON.parse(init.body as string);
  sent.push(body);
  if (body.action === "send-code") return json({ ok: true, challengeId: "c1" });
  if (body.action === "check-code") {
    confirmed = body.code === "123456";
    return confirmed
      ? json({ ok: true })
      : json({ ok: false, reason: "wrong-code" }, 409);
  }
  if (!confirmed) return json({ ok: false, reason: "confirm" }, 409);
  if (body.action === "start-two-factor") {
    return json({
      ok: true,
      challengeId: "c2",
      secret: "KEY",
      uri: "otpauth://totp/x",
    });
  }
  if (body.action === "finish-two-factor") account.twoFactor.on = true;
  if (body.action === "remove-passkey") account.passkeys = [];
  return json({ ok: true });
}

beforeEach(() => {
  account = {
    name: "",
    email: "gogo@example.com",
    twoFactor: { on: false, available: true },
    passkeys: [
      { id: "p1", createdAt: "2026-01-02T00:00:00Z", lastUsedAt: null },
    ],
  };
  sent = [];
  confirmed = false;
  global.fetch = jest.fn(server) as unknown as typeof fetch;
});
afterEach(() => {
  global.fetch = realFetch;
});

const open = () => render(<ProfilePage />, { wrapper: Providers });
const click = async (name: string | RegExp) =>
  fireEvent.click(await screen.findByRole("button", { name }));
const type = async (code: string) => {
  fireEvent.change(await screen.findByLabelText("Code"), {
    target: { value: code },
  });
  await click("Continue");
};

it("turns two-step sign-in on after an emailed code", async () => {
  open();
  await click("Turn on");
  expect(
    await screen.findByRole("heading", { name: "Confirm it's you" }),
  ).toHaveFocus();
  await type("000000");
  expect(await screen.findByText(/isn't right/)).toBeVisible();
  await type("123456");
  expect(await screen.findByText("KEY")).toBeVisible();
  await type("654321");
  expect(await screen.findByText("Two-step sign-in is on.")).toBeVisible();
  expect(await screen.findByRole("button", { name: "Turn off" })).toBeVisible();
  expect(sent.at(-1)).toEqual({
    action: "finish-two-factor",
    challengeId: "c2",
    code: "654321",
  });
});

it("asks before it removes a passkey", async () => {
  open();
  await click("Passkeys (1)");
  await click(/^Remove the passkey/);
  expect(sent).toEqual([]);
  await click("Remove it");
  await type("123456");
  expect(await screen.findByText("The passkey is removed.")).toBeVisible();
  expect(await screen.findByText(/You have none/)).toBeVisible();
});

it("says so when WorkOS can't be reached", async () => {
  global.fetch = jest.fn(async () => json({}, 500)) as unknown as typeof fetch;
  open();
  expect(
    await screen.findByText(/can't be shown/, {}, { timeout: 8000 }),
  ).toBeVisible();
}, 10_000);
