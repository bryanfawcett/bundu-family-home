import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { FamilyMessages } from "@/components/family/family-messages";
import type { FamilyRoomView } from "@/lib/family/messages";
import type { FamilyStatus } from "@/lib/family/status-type";

type TvWindow = { ReactNativeWebView?: { postMessage: jest.Mock } };

class Socket {
  static OPEN = 1;
  static last: Socket;
  readyState = 1;
  onmessage?: () => void;
  constructor(readonly url: string) {
    Socket.last = this;
  }
  close() {}
}

let room: FamilyRoomView;
let status: FamilyStatus;
let sent: { method: string; url: string; body: unknown }[];
let writeStatus: number;

const chatMessage = (id: string, text: string, author: string) => ({
  id,
  kind: "chat" as const,
  text,
  dateCreated: "2026-12-24T09:00:00.000Z",
  author: { id: author, name: author },
});

beforeEach(() => {
  delete (window as TvWindow).ReactNativeWebView;
  sent = [];
  writeStatus = 201;
  status = {
    name: "Tariro Moyo",
    email: "tari@example.com",
    familyName: "The Moyos",
    isParent: false,
    here: [],
    waiting: ["Rudo"],
  };
  room = {
    me: {
      id: "Tari",
      joined: true,
      isWaiting: false,
      isGuardian: false,
      canWrite: true,
    },
    chat: [chatMessage("1", "see https://example.com", "Mum")],
    hasEarlierChat: false,
    notices: [],
    circle: [],
    members: [],
  };
  global.WebSocket = Socket as unknown as typeof WebSocket;
  global.fetch = jest.fn(async (url: string, init: RequestInit = {}) => {
    const method = init.method ?? "GET";
    if (method === "GET" && url === "/api/family/me") {
      return { ok: true, status: 200, json: async () => ({ data: status }) };
    }
    if (method === "GET") {
      return { ok: true, status: 200, json: async () => ({ data: room }) };
    }
    sent.push({ method, url, body: JSON.parse(String(init.body ?? "null")) });
    return {
      ok: writeStatus < 400,
      status: writeStatus,
      json: async () => ({ error: "No" }),
    };
  }) as unknown as typeof fetch;
});

const open = () =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <FamilyMessages />
    </QueryClientProvider>,
  );

it("sends with Enter, but not while the keyboard is still choosing", async () => {
  open();
  const box = await screen.findByLabelText("Write a message");
  fireEvent.change(box, { target: { value: "Hello" } });
  fireEvent.keyDown(box, { key: "Enter", isComposing: true });
  expect(sent).toEqual([]);
  fireEvent.keyDown(box, { key: "Enter" });
  await waitFor(() => expect(box).toHaveValue(""));
  expect(sent[0].body).toEqual({ kind: "chat", text: "Hello" });
});

it("keeps what someone wrote when it can't be sent", async () => {
  writeStatus = 500;
  open();
  const box = await screen.findByLabelText("Write a message");
  fireEvent.change(box, { target: { value: "Hello" } });
  fireEvent.keyDown(box, { key: "Enter" });
  expect(await screen.findByText(/didn't go through/)).toBeVisible();
  expect(box).toHaveValue("Hello");
});

it("shows a new message as soon as the family's room says so", async () => {
  open();
  await screen.findByText(/example.com/);
  room = { ...room, chat: [...room.chat, chatMessage("2", "I'm here", "Mum")] };
  Socket.last.onmessage?.();
  expect(await screen.findByText("I'm here")).toBeVisible();
});

it("never makes a link, and offers a child only their own Remove", async () => {
  room.chat.push(chatMessage("2", "mine", "Tari"));
  open();
  await screen.findByText("mine");
  expect(within(screen.getByRole("list")).queryByRole("link")).toBeNull();
  expect(screen.getAllByRole("button", { name: /^Remove/ })).toHaveLength(1);
  fireEvent.click(screen.getByRole("button", { name: "People" }));
  expect(screen.queryByRole("switch")).toBeNull();
});

it("explains how to stay safe before someone joins", async () => {
  room.me.joined = false;
  open();
  expect(await screen.findByText("Before you write")).toBeVisible();
  expect(screen.queryByLabelText("Write a message")).toBeNull();
  fireEvent.change(screen.getByLabelText("Your name"), {
    target: { value: "Tari" },
  });
  fireEvent.click(screen.getByRole("button", { name: /let me in/ }));
  await waitFor(() => expect(sent[0]?.url).toBe("/api/family/join"));
  expect(sent[0].body).toEqual({ name: "Tari" });
});

it("tells someone who is waiting what happens next", async () => {
  room.me = { ...room.me, joined: false, isWaiting: true };
  open();
  expect(await screen.findByText("A parent goes first")).toBeVisible();
  expect(screen.queryByLabelText("Your name")).toBeNull();
  // Who they are, what they are here, their family, and who else is waiting.
  expect(await screen.findByText("tari@example.com")).toBeVisible();
  for (const text of ["Family member", "The Moyos", "Waiting: Rudo"]) {
    expect(screen.getByText(text)).toBeVisible();
  }
  expect(screen.getByRole("link", { name: /How family/ })).toHaveAttribute(
    "href",
    "/help/family-messages",
  );
});

it("says why a family can't open, and still who is signed in", async () => {
  const answer = global.fetch;
  global.fetch = jest.fn(async (url: string, init?: RequestInit) =>
    url.startsWith("/api/family/messages")
      ? {
          ok: false,
          status: 503,
          json: async () => ({ error: "The fault is in the app" }),
        }
      : answer(url, init),
  ) as unknown as typeof fetch;
  status.isParent = true;
  render(
    <QueryClientProvider
      client={
        new QueryClient({ defaultOptions: { queries: { retry: false } } })
      }
    >
      <FamilyMessages />
    </QueryClientProvider>,
  );
  expect(await screen.findByText("The fault is in the app")).toBeVisible();
  expect(await screen.findByText("Parent")).toBeVisible();
  expect(screen.queryByText("A parent goes first")).toBeNull();
});

it("has the way to every other page at the bottom, but not on a TV", async () => {
  const { unmount } = open();
  const bar = screen.getByRole("navigation", { name: "Main" });
  expect(
    within(bar)
      .getAllByRole("link")
      .map((link) => link.getAttribute("href")),
  ).toEqual(["/signage", "/family", "/calls", "/themes", "/profile"]);
  unmount();
  (window as TvWindow).ReactNativeWebView = { postMessage: jest.fn() };
  open();
  expect(screen.queryByRole("navigation")).toBeNull();
});

it("lets a parent turn writing off for a child", async () => {
  room.me = {
    id: "Mum",
    joined: true,
    isWaiting: false,
    isGuardian: true,
    canWrite: true,
  };
  room.members = [{ id: "Tari", name: "Tari", canWrite: true }];
  open();
  fireEvent.click(await screen.findByRole("button", { name: "People" }));
  fireEvent.click(screen.getByRole("switch", { name: /Tari/ }));
  await waitFor(() =>
    expect(sent[0]?.body).toEqual({ id: "Tari", canWrite: false }),
  );
});

it("is for reading on a TV, with the way back selected", async () => {
  (window as TvWindow).ReactNativeWebView = { postMessage: jest.fn() };
  open();
  expect(await screen.findByText(/example.com/)).toBeVisible();
  expect(screen.queryByRole("textbox")).toBeNull();
  expect(screen.getByRole("button", { name: /go back/ })).toHaveFocus();
});

it("shows the board on a TV that nobody gave a name on", async () => {
  (window as TvWindow).ReactNativeWebView = { postMessage: jest.fn() };
  room.me = { ...room.me, id: "", joined: false, canWrite: false };
  room.circle = [{ id: "Mum", name: "Mum" }];
  room.notices = [
    { ...chatMessage("2", "Cousins on Saturday", "Mum"), kind: "notice" },
  ];
  open();
  expect(await screen.findByText("Cousins on Saturday")).toBeVisible();
  expect(screen.queryByText(/Your phone will ask/)).toBeNull();
});
