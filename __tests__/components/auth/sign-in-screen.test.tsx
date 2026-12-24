import { act, render, screen } from "@testing-library/react";
import { SignInScreen } from "@/components/auth/sign-in-screen";

const CODE = {
  userCode: "ABCD-EFGH",
  verificationUri: "https://sign-in.example/device",
  verificationUriComplete: "https://sign-in.example/device?user_code=ABCD-EFGH",
  interval: 5,
};

let polls: Array<Record<string, string>>;
let pollTimes: number[];
const realFetch = global.fetch;

beforeEach(() => {
  jest.useFakeTimers();
  localStorage.clear();
  polls = [];
  pollTimes = [];
  global.fetch = jest.fn(async (url: string) => {
    if (url.endsWith("/poll")) pollTimes.push(Date.now());
    const body = url.endsWith("/poll") ? (polls.shift() ?? {}) : CODE;
    return { ok: true, status: 200, json: async () => body };
  }) as unknown as typeof fetch;
});

afterEach(() => {
  jest.useRealTimers();
  global.fetch = realFetch;
});

const pass = (seconds: number) =>
  act(() => jest.advanceTimersByTimeAsync(seconds * 1000));

it("shows the code, then opens once it is approved", async () => {
  polls = [{ status: "pending" }, { status: "signed_in", familyId: "org_a" }];
  const onSignedIn = jest.fn();
  render(<SignInScreen returnTo="/signage" onSignedIn={onSignedIn} />);
  await pass(0);
  expect(screen.getByText("ABCD-EFGH")).toBeInTheDocument();
  expect(screen.getByText("sign-in.example/device")).toBeInTheDocument();
  await pass(5);
  expect(onSignedIn).not.toHaveBeenCalled();
  await pass(5);
  expect(onSignedIn).toHaveBeenCalledWith("/signage");
});

it("checks less often when asked to slow down", async () => {
  polls = [{ status: "slow_down" }, { status: "pending" }];
  render(<SignInScreen returnTo="/" onSignedIn={jest.fn()} />);
  await pass(0);
  await pass(16);
  expect(pollTimes).toHaveLength(2);
  expect(pollTimes[1] - pollTimes[0]).toBe(10_000);
});

it("puts the remote on the button when a code expires", async () => {
  polls = [{ status: "expired" }];
  render(<SignInScreen returnTo="/" onSignedIn={jest.fn()} />);
  await pass(0);
  await pass(5);
  const button = screen.getByRole("button", { name: "Get a new code" });
  expect(button).toHaveFocus();
  act(() => button.click());
  await pass(0);
  expect(screen.getByText("ABCD-EFGH")).toBeInTheDocument();
});

it("explains when the account isn't in a family", async () => {
  polls = [{ status: "no_family" }];
  render(<SignInScreen returnTo="/" onSignedIn={jest.fn()} />);
  await pass(0);
  await pass(5);
  expect(screen.getByRole("alert")).toHaveTextContent(
    "That account isn't in a family here",
  );
});
