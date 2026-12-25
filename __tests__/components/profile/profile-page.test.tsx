import { act, fireEvent, render, screen } from "@testing-library/react";
import { Providers } from "@/app/providers";
import { ProfilePage } from "@/components/profile/profile-page";
import { WelcomePage } from "@/components/profile/welcome-page";
import { SettingsPage } from "@/components/settings/settings-page";

const realFetch = global.fetch;
let account: {
  name: string;
  email: string;
  twoFactor: { on: boolean; available: boolean };
  passkeys: object[];
};
let isParent: boolean;
let addresses: { home: string | null; work: string | null; canSave: boolean };
let sent: Record<string, string>[];
let confirmed: boolean;
let askedToDelete: string | null;

const json = (body: object, status = 200) => ({
  ok: status < 400,
  status,
  json: async () => body,
});

/** Stands in for /api/security and /api/family/me, which have their own tests. */
async function server(url: string, init?: RequestInit) {
  if (url === "/api/family/me") {
    return json({
      data: {
        name: "Gogo",
        email: "gogo@example.com",
        familyName: "Moyo family",
        isParent,
        here: ["Gogo", "Tariro"],
        waiting: [],
        askedToDelete,
      },
    });
  }
  if (url === "/api/family/deletion") {
    askedToDelete = init?.method === "POST" ? "2026-12-25T09:00:00Z" : null;
    return json({ data: {} });
  }
  if (url === "/api/family/addresses") {
    if (init) {
      const { kind, address } = JSON.parse(init.body as string);
      addresses = { ...addresses, [kind]: address ?? null };
      return json({ data: {} });
    }
    return json({ data: addresses });
  }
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
  askedToDelete = null;
  account = {
    name: "",
    email: "gogo@example.com",
    twoFactor: { on: false, available: true },
    passkeys: [
      { id: "p1", createdAt: "2026-01-02T00:00:00Z", lastUsedAt: null },
    ],
  };
  isParent = true;
  addresses = { home: null, work: null, canSave: true };
  sent = [];
  confirmed = false;
  global.fetch = jest.fn(server) as unknown as typeof fetch;
});
afterEach(() => {
  window.location.hash = "";
  global.fetch = realFetch;
});

const open = (part: string) => {
  window.location.hash = part;
  return render(<SettingsPage />, { wrapper: Providers });
};
const openProfile = (part = "") => {
  window.location.hash = part;
  return render(<ProfilePage />, { wrapper: Providers });
};
/** jsdom follows a link to a part of the page only after a moment. */
const goTo = (hash: string) =>
  act(() => {
    window.location.hash = hash;
    window.dispatchEvent(new HashChangeEvent("hashchange"));
  });
const click = async (name: string | RegExp) =>
  fireEvent.click(await screen.findByRole("button", { name }));
const type = async (code: string) => {
  fireEvent.change(await screen.findByLabelText("Code"), {
    target: { value: code },
  });
  await click("Continue");
};

it("turns two-step sign-in on after an emailed code", async () => {
  open("two-step");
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
  open("passkeys");
  await click(/^Remove the passkey/);
  expect(sent).toEqual([]);
  await click("Remove it");
  await type("123456");
  expect(await screen.findByText("The passkey is removed.")).toBeVisible();
  expect(await screen.findByText("You have no passkeys")).toBeVisible();
});

it("says so when WorkOS can't be reached", async () => {
  global.fetch = jest.fn(async () => json({}, 500)) as unknown as typeof fetch;
  open("two-step");
  expect(
    await screen.findByText(/can't be shown/, {}, { timeout: 8000 }),
  ).toBeVisible();
}, 10_000);

it("shows only the sign-in in the phone app, which has the rest itself", async () => {
  (window as { BunduFamilyApp?: true }).BunduFamilyApp = true;
  openProfile("passkeys");
  await screen.findByRole("button", { name: "Turn on" });
  expect(screen.getByRole("heading", { name: "Passkeys" })).toBeVisible();
  expect(screen.queryByText("Sign out of this family")).toBeNull();
  expect(screen.queryByRole("tab")).toBeNull();
  delete (window as { BunduFamilyApp?: true }).BunduFamilyApp;
});

it("moves to the section in the address, and drops what was half done", async () => {
  open("two-step");
  await click("Turn on");
  await screen.findByRole("heading", { name: "Confirm it's you" });
  goTo("#passkeys");
  expect(screen.getByRole("heading", { name: "Passkeys" })).toBeVisible();
  expect(screen.queryByLabelText("Code")).toBeNull();
  // The layout's "Skip to content" link changes the address too.
  goTo("#main-content");
  expect(screen.getByRole("heading", { name: "Passkeys" })).toBeVisible();
  goTo("#security");
  expect(screen.getByRole("tab", { name: "Security" })).toHaveAttribute(
    "aria-selected",
    "true",
  );
  expect(screen.getByRole("link", { name: /^Passkeys/ })).toHaveAttribute(
    "href",
    "/settings#passkeys",
  );
});

it("starts settings on General, with a tab for each kind", () => {
  open("");
  expect(
    screen.getAllByRole("tab").map(({ textContent }) => textContent),
  ).toEqual(["General", "Privacy", "Security"]);
  expect(screen.getByRole("link", { name: /^Theme ?Mzizi/ })).toHaveAttribute(
    "href",
    "/settings#theme",
  );
});

it("shows a parent their email and the other Bundu apps", async () => {
  openProfile();
  expect(await screen.findByText("gogo@example.com")).toBeVisible();
  goTo("#apps");
  expect(screen.getByRole("heading", { name: "Bundu apps" })).toBeVisible();
});

it("shows neither to anyone else", async () => {
  isParent = false;
  openProfile("apps");
  expect(await screen.findByText("Member of your family")).toBeVisible();
  expect(screen.queryByText("gogo@example.com")).toBeNull();
  expect(screen.queryByText("Bundu apps")).toBeNull();
  expect(screen.getByRole("link", { name: /^How you sign in/ })).toBeVisible();
});

it("shows who is in under My family", async () => {
  openProfile("family");
  expect(await screen.findByText("Tariro")).toBeVisible();
});

it("asks to delete the account only after a second yes, and takes it back", async () => {
  open("delete-account");
  await click("Delete my account");
  expect(screen.getByRole("heading", { name: "Are you sure?" })).toHaveFocus();
  await click("No, keep it");
  expect(askedToDelete).toBeNull();
  await click("Delete my account");
  await click("Yes, delete my account");
  expect(await screen.findByText(/by 24 January 2027/)).toHaveTextContent(
    /You asked on 25 December 2026/,
  );
  goTo("#privacy");
  expect(
    screen.getByRole("link", { name: /^Delete my account/ }),
  ).toHaveTextContent("Asked on 25 December 2026");
  goTo("#delete-account");
  await click("Keep my account");
  expect(await screen.findByText("You keep your account")).toBeVisible();
  expect(askedToDelete).toBeNull();
});

describe("their name", () => {
  let saved: string[];
  let refuses: boolean;
  beforeEach(() => {
    saved = [];
    refuses = false;
    global.fetch = jest.fn(async (url: string, init?: RequestInit) => {
      if (url === "/api/family/me") {
        return json({ data: { name: saved.at(-1) ?? "Ada", here: [] } });
      }
      if (url !== "/api/family/name") return json(account);
      if (refuses) return json({ error: "Type your name" }, 400);
      saved.push(JSON.parse(init!.body as string).name);
      return json({ data: {} });
    }) as unknown as typeof fetch;
  });
  const change = async (name: string) => {
    openProfile();
    await click(/name/i);
    fireEvent.change(screen.getByRole("textbox"), { target: { value: name } });
    await click(/^Save/);
  };

  it("changes it for every Mukoko app", async () => {
    await change("Ada Moyo");
    expect(await screen.findByText(/now use this name/)).toBeVisible();
    expect(saved).toEqual(["Ada Moyo"]);
    expect(await screen.findByText("Ada Moyo")).toBeVisible();
  });

  it("keeps what they typed when it can't be saved", async () => {
    refuses = true;
    await change("ada@example.com");
    expect(await screen.findByDisplayValue("ada@example.com")).toBeVisible();
    expect(saved).toEqual([]);
  });
});

it("lets a new person go on without giving a name", () => {
  render(<WelcomePage next="/family" />, { wrapper: Providers });
  expect(screen.getByRole("link", { name: "Not now" })).toHaveAttribute(
    "href",
    "/family",
  );
  expect(
    screen.getByRole("button", { name: "Save and continue" }),
  ).toBeDisabled();
});

it("saves, changes and removes someone's own address", async () => {
  openProfile("addresses");
  const home = await screen.findByLabelText("Home address");
  fireEvent.change(home, { target: { value: " Avondale, Harare " } });
  fireEvent.click(screen.getByRole("button", { name: "Save" }));
  await screen.findByText("Saved");
  expect(addresses.home).toBe("Avondale, Harare");
  fireEvent.click(await screen.findByRole("button", { name: "Remove" }));
  await screen.findByText("The address is removed");
  expect(addresses.home).toBeNull();
  expect(home).toHaveValue("");
});

it("has a row for the addresses, but not for a child", async () => {
  addresses.work = "Avondale";
  const { unmount } = openProfile();
  expect(
    await screen.findByRole("link", {
      name: /Home and work address\s*Work saved/,
    }),
  ).toBeInTheDocument();
  unmount();
  addresses.canSave = false;
  openProfile();
  await screen.findByText(/Two-step sign-in is/);
  expect(screen.queryByText("Home and work address")).toBeNull();
});
