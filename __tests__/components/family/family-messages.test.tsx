import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { FamilyMessages } from "@/components/family/family-messages";
import type { FamilyRoomView } from "@/lib/family/messages";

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
    waiting: [],
  };
  global.WebSocket = Socket as unknown as typeof WebSocket;
  global.fetch = jest.fn(async (url: string, init: RequestInit = {}) => {
    const method = init.method ?? "GET";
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
  expect(screen.queryByRole("link")).toBeNull();
  expect(screen.getAllByRole("button", { name: /^Remove/ })).toHaveLength(1);
  expect(screen.queryByRole("button", { name: "People" })).toBeNull();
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
  expect(await screen.findByText("Ask a parent to let you in")).toBeVisible();
  expect(screen.queryByLabelText("Your name")).toBeNull();
});

it("shows a parent who is waiting, and lets them in", async () => {
  room.me.isGuardian = true;
  room.waiting = [{ id: "user_1", name: "Rudo" }];
  open();
  fireEvent.click(await screen.findByRole("button", { name: /People.*1/ }));
  fireEvent.click(screen.getByRole("button", { name: "Let in Rudo" }));
  await waitFor(() => expect(sent[0]?.body).toEqual({ id: "user_1" }));
  expect(sent[0]).toMatchObject({ method: "POST", url: "/api/family/members" });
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
