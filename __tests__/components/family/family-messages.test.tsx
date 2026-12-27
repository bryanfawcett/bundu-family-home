import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { FamilyMessages } from "@/components/family/family-messages";
import { ON_CALL_PATH } from "@/lib/calls/protocol";
import type { FamilyRoomView } from "@/lib/family/messages";
import type { FamilyStatus } from "@/lib/family/status-type";

const shrinkPhoto = jest.fn();
jest.mock("@/lib/family/shrink-photo", () => ({
  shrinkPhoto: (file: Blob) => shrinkPhoto(file),
}));

type TvWindow = { ReactNativeWebView?: { postMessage: jest.Mock } };

class Socket {
  static OPEN = 1;
  static last: Socket;
  readyState = 1;
  onmessage?: (event: { data: string }) => void;
  send = jest.fn();
  constructor(readonly url: string) {
    Socket.last = this;
  }
  close() {}
}

let room: FamilyRoomView;
let status: FamilyStatus;
let onCall: string[];
let sent: { method: string; url: string; body: unknown }[];
let seen: unknown[];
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
  seen = [];
  onCall = [];
  writeStatus = 201;
  status = {
    name: "Tariro Moyo",
    email: "tari@example.com",
    familyName: "The Moyos",
    isParent: false,
    here: [],
    waiting: ["Rudo"],
    askedToDelete: null,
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
    if (method === "GET" && url === ON_CALL_PATH) {
      return {
        ok: true,
        status: 200,
        json: async () => ({ data: { names: onCall } }),
      };
    }
    if (method === "GET") {
      return { ok: true, status: 200, json: async () => ({ data: room }) };
    }
    const body =
      init.body instanceof FormData
        ? init.body
        : JSON.parse(String(init.body ?? "null"));
    if (url === "/api/family/seen") seen.push(body);
    else sent.push({ method, url, body });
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
  Socket.last.onmessage?.({ data: "changed" });
  expect(await screen.findByText("I'm here")).toBeVisible();
});

const choose = async (text: string) =>
  fireEvent.click(await screen.findByText(text));

it("never makes a link, and lets a child remove only their own", async () => {
  room.chat.push(chatMessage("2", "mine", "Tari"));
  open();
  await choose("mine");
  expect(within(screen.getByRole("list")).queryByRole("link")).toBeNull();
  expect(screen.getByRole("button", { name: "Remove" })).toBeVisible();
  expect(screen.queryByRole("button", { name: "Report" })).toBeNull();
  await choose("see https://example.com");
  expect(screen.queryByRole("button", { name: "Remove" })).toBeNull();
  expect(screen.getByRole("button", { name: "Report" })).toBeVisible();
  fireEvent.click(screen.getByRole("button", { name: /people/ }));
  expect(screen.queryByRole("switch")).toBeNull();
});

it("gives a keyboard the same options", async () => {
  open();
  const options = await screen.findByRole("button", { name: /^Options/ });
  expect(options).toHaveAttribute("aria-expanded", "false");
  fireEvent.click(options);
  expect(screen.getByRole("button", { name: "Reply" })).toBeVisible();
});

it("answers a message, and shows what an answer is about", async () => {
  room.chat.push({
    ...chatMessage("2", "Yes!", "Mum"),
    replyTo: "1",
  });
  room.chat.push({ ...chatMessage("3", "What?", "Mum"), replyTo: "gone" });
  open();
  expect(
    await screen.findByRole("button", { name: /Answers Mum\s*see https/ }),
  ).toBeVisible();
  expect(screen.getByText("An earlier message")).toBeVisible();
  await choose("Yes!");
  fireEvent.click(screen.getByRole("button", { name: "Reply" }));
  const box = screen.getByLabelText("Write a message");
  expect(box).toHaveFocus();
  fireEvent.change(box, { target: { value: "Great" } });
  fireEvent.keyDown(box, { key: "Enter" });
  await waitFor(() => expect(box).toHaveValue(""));
  expect(sent.find(({ url }) => url === "/api/family/messages")?.body).toEqual({
    kind: "chat",
    text: "Great",
    replyTo: "2",
  });
  expect(screen.queryByText(/^Answer Mum/)).toBeNull();
});

it("reacts to a message, and takes it back", async () => {
  room.circle = [
    { id: "Mum", name: "Mum" },
    { id: "Tari", name: "Tari" },
  ];
  room.chat = [
    {
      ...chatMessage("1", "hello", "Mum"),
      reactions: [
        { by: "Tari", key: "👍" },
        // Not one this app draws, so it stays unseen.
        { by: "Mum", key: "a whole sentence" },
      ],
    },
  ];
  open();
  expect(await screen.findByText("Thumbs up from Tari")).toBeInTheDocument();
  expect(screen.queryByText(/a whole sentence/)).toBeNull();
  await choose("hello");
  fireEvent.click(screen.getByRole("button", { name: "Heart" }));
  await waitFor(() => expect(sent.at(-1)?.method).toBe("PUT"));
  expect(sent.at(-1)?.body).toEqual({ messageId: "1", key: "❤️" });
  await waitFor(() =>
    expect(screen.queryByRole("button", { name: "Heart" })).toBeNull(),
  );
  await choose("hello");
  fireEvent.click(screen.getByRole("button", { name: "Thumbs up" }));
  await waitFor(() => expect(sent.at(-1)?.method).toBe("DELETE"));
});

it("reports a message only after saying what happens", async () => {
  open();
  await choose("see https://example.com");
  fireEvent.click(screen.getByRole("button", { name: "Report" }));
  const dialog = screen.getByRole("dialog", { name: /Tell a parent/ });
  expect(sent.filter(({ url }) => url.endsWith("reports"))).toEqual([]);
  expect(within(dialog).getByRole("link")).toHaveAttribute(
    "href",
    expect.stringContaining("mailto:"),
  );
  fireEvent.click(within(dialog).getByRole("button", { name: "Report" }));
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  expect(sent.at(-1)).toEqual({
    method: "POST",
    url: "/api/family/reports",
    body: { kind: "chat", id: "1" },
  });
});

it("blocks someone only after saying what happens, and can undo it", async () => {
  room.circle = [{ id: "Mum", name: "Mum" }];
  open();
  await choose("see https://example.com");
  fireEvent.click(screen.getByRole("button", { name: "Block" }));
  const dialog = screen.getByRole("dialog", { name: "Block Mum?" });
  expect(sent.filter(({ url }) => url.endsWith("blocks"))).toEqual([]);
  room = { ...room, blocked: ["Mum"], chat: [] };
  fireEvent.click(within(dialog).getByRole("button", { name: "Block" }));
  await waitFor(() =>
    expect(sent.at(-1)).toEqual({
      method: "POST",
      url: "/api/family/blocks",
      body: { id: "Mum" },
    }),
  );
  fireEvent.click(screen.getByRole("button", { name: /people|person/ }));
  fireEvent.click(await screen.findByRole("button", { name: "Unblock Mum" }));
  await waitFor(() =>
    expect(sent.at(-1)?.url).toBe("/api/family/blocks?id=Mum"),
  );
});

it("lets a parent undo what someone else blocked", async () => {
  room.me = { ...room.me, isGuardian: true };
  room.blocks = [
    { by: { id: "7", name: "Kuda" }, person: { id: "8", name: "Rudo" } },
  ];
  open();
  fireEvent.click(await screen.findByRole("button", { name: /people|person/ }));
  fireEvent.click(
    screen.getByRole("button", { name: "Unblock Rudo for Kuda" }),
  );
  await waitFor(() =>
    expect(sent.at(-1)?.url).toBe("/api/family/blocks?id=8&by=7"),
  );
});

it("sends no rude word, keeps what was written, and covers one that came", async () => {
  room.chat = [chatMessage("1", "you shit", "Mum")];
  open();
  expect(await screen.findByText("you ****")).toBeVisible();
  const box = screen.getByRole("textbox", { name: "Write a message" });
  fireEvent.change(box, { target: { value: "sh1t!" } });
  fireEvent.click(screen.getByRole("button", { name: "Send" }));
  expect(await screen.findByText(/There is a rude word/)).toBeVisible();
  expect(box).toHaveValue("sh1t!");
  expect(sent.filter(({ url }) => url.endsWith("messages"))).toEqual([]);
});

it("shows a parent what was reported", async () => {
  room.me = { ...room.me, isGuardian: true };
  room.reports = [
    { kind: "chat", messageId: "1", author: "Rudo", by: ["Kuda"] },
    { kind: "chat", messageId: "gone", author: "Rudo", by: ["Kuda"] },
  ];
  open();
  fireEvent.click(
    await screen.findByRole("button", { name: "2 messages were reported" }),
  );
  expect(screen.getByText("see https://example.com")).toBeVisible();
  expect(
    screen.getByText(/isn't among the messages you can see/),
  ).toBeVisible();
  fireEvent.click(screen.getByRole("button", { name: "Leave it" }));
  await waitFor(() =>
    expect(sent.at(-1)?.url).toBe("/api/family/reports?id=1"),
  );
});

it("shows a parent who asked to delete their account", async () => {
  room.me = { ...room.me, isGuardian: true };
  room.leaving = [{ id: "r", name: "Rudo", askedAt: "2026-12-25T09:00:00Z" }];
  open();
  fireEvent.click(
    await screen.findByRole("button", {
      name: "Rudo asked to delete their account",
    }),
  );
  expect(
    screen.getByText(/Rudo asked us on 25 December 2026/),
  ).toHaveTextContent("We do it by 24 January 2027.");
});

it("says who has seen the newest message, and that this person has", async () => {
  room.circle = ["Mum", "Rudo", "Tari"].map((id) => ({ id, name: id }));
  open();
  await waitFor(() => expect(seen).toEqual([{ messageId: "1" }]));
  room = { ...room, chat: [...room.chat, chatMessage("2", "mine", "Tari")] };
  act(() => Socket.last.onmessage?.({ data: "changed" }));
  await screen.findByText("mine");
  expect(screen.queryByText(/^Seen/)).toBeNull();
  for (const [by, words] of [
    ["Mum", "Seen by Mum"],
    ["Rudo", "Seen by everyone"],
  ]) {
    const data = JSON.stringify({ seen: { by, messageId: "2", sequence: 2 } });
    act(() => Socket.last.onmessage?.({ data }));
    expect(await screen.findByText(words)).toBeVisible();
  }
  // A delayed live event from an older device must not change the receipt.
  act(() =>
    Socket.last.onmessage?.({
      data: JSON.stringify({
        seen: { by: "Mum", messageId: "1", sequence: 1 },
      }),
    }),
  );
  expect(screen.getByText("Seen by everyone")).toBeVisible();
});

it("says who is writing until they stop or send it", async () => {
  room.circle = [{ id: "Mum", name: "Mum" }];
  open();
  await screen.findByText(/example.com/);
  expect(Socket.last.url).toContain("?with=typing");
  act(() => Socket.last.onmessage?.({ data: '{"typing":"Mum"}' }));
  expect(screen.getByText("Mum is writing…")).toBeVisible();
  act(() => Socket.last.onmessage?.({ data: "changed" }));
  expect(screen.queryByText("Mum is writing…")).toBeNull();

  const box = screen.getByLabelText("Write a message");
  for (const value of ["H", "He"]) fireEvent.change(box, { target: { value } });
  expect(Socket.last.send.mock.calls).toEqual([["typing"]]);
});

it("invites everyone to a call that has started", async () => {
  onCall = ["Rudo", "Mum"];
  open();
  expect(await screen.findByText("Rudo and Mum are on a call")).toBeVisible();
  expect(screen.getByRole("link", { name: /Join/ })).toHaveAttribute(
    "href",
    "/calls",
  );
});

it("keeps the newest notice above the chat, and opens the board", async () => {
  room.notices = [
    { ...chatMessage("n", "Braai on Saturday", "Mum"), kind: "notice" },
  ];
  open();
  fireEvent.click(
    await screen.findByRole("button", { name: /Newest on the board/ }),
  );
  expect(screen.getByRole("button", { name: "Board" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
});

it("offers the way back down to someone reading older messages", async () => {
  open();
  const list = (await screen.findByText(/example.com/)).closest("ul")!
    .parentElement!.parentElement!;
  list.scrollTo = jest.fn();
  Object.defineProperty(list, "scrollTop", { value: -500 });
  fireEvent.scroll(list);
  expect(screen.getByRole("button", { name: "Latest" })).toBeVisible();
  room = { ...room, chat: [...room.chat, chatMessage("2", "News", "Mum")] };
  Socket.last.onmessage?.({ data: "changed" });
  fireEvent.click(await screen.findByRole("button", { name: "New message" }));
  expect(list.scrollTo).toHaveBeenCalledWith({ top: 0 });
  expect(screen.queryByRole("button", { name: "New message" })).toBeNull();
});

it("explains how to stay safe before someone joins", async () => {
  room.me.joined = false;
  status.name = null;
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

it("doesn't ask for a name it already has", async () => {
  room.me.joined = false;
  open();
  expect(await screen.findByText("Hello, Tariro Moyo")).toBeVisible();
  expect(screen.queryByLabelText("Your name")).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: /let me in/ }));
  await waitFor(() => expect(sent[0]?.body).toEqual({ name: "Tariro Moyo" }));
});

it("tells someone who is waiting what happens next", async () => {
  room.me = { ...room.me, joined: false, isWaiting: true };
  open();
  expect(await screen.findByText("A parent goes first")).toBeVisible();
  expect(screen.queryByLabelText("Your name")).toBeNull();
  // Who they are, what they are here, their family, and who else is waiting.
  expect(await screen.findByText("tari@example.com")).toBeVisible();
  for (const text of ["Family member", "The Moyos", "Waiting: Rudo"]) {
    expect(screen.getAllByText(text).at(-1)).toBeVisible();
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
  room.members = [
    { id: "Tari", name: "Tari", canWrite: true, canSendPhotos: false },
  ];
  open();
  fireEvent.click(await screen.findByRole("button", { name: /people/ }));
  const [writing, photos] = screen.getAllByRole("switch", { name: /Tari/ });
  expect(photos).not.toBeChecked();
  fireEvent.click(writing);
  fireEvent.click(photos);
  await waitFor(() =>
    expect(sent.map(({ body }) => body)).toEqual([
      { id: "Tari", canWrite: false },
      { id: "Tari", canSendPhotos: true },
    ]),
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

it("closes a message's options where scrolling returns a promise", async () => {
  // As new browsers do. An effect that passes it on crashes the page.
  Element.prototype.scrollIntoView = jest.fn(() => Promise.resolve()) as never;
  try {
    open();
    await choose("see https://example.com");
    fireEvent.click(screen.getByRole("button", { name: "Reply" }));
    expect(screen.getByLabelText("Write a message")).toHaveFocus();
  } finally {
    delete (Element.prototype as Partial<Element>).scrollIntoView;
  }
});

describe("photos", () => {
  const small = new Blob(["small"], { type: "image/jpeg" });
  const pick = () =>
    fireEvent.change(screen.getByTestId("photo-file"), {
      target: { files: [new File(["large"], "IMG_1.HEIC")] },
    });

  beforeEach(() => {
    localStorage.clear();
    shrinkPhoto.mockReset().mockResolvedValue(small);
    URL.createObjectURL = jest.fn(() => "blob:photo");
    URL.revokeObjectURL = jest.fn();
  });

  it("offers them only to someone who may send them", async () => {
    open();
    await screen.findByLabelText("Write a message");
    expect(screen.queryByRole("button", { name: "Send a photo" })).toBeNull();
  });

  it("reminds a child once, then sends the smaller photo with its words", async () => {
    room.me.canSendPhotos = true;
    open();
    const button = await screen.findByRole("button", { name: "Send a photo" });
    fireEvent.click(button);
    expect(screen.getByText("Before you send a photo")).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "Choose a photo" }));
    expect(screen.queryByText("Before you send a photo")).toBeNull();
    fireEvent.click(button);
    expect(screen.queryByText("Before you send a photo")).toBeNull();

    pick();
    expect(await screen.findByAltText(/about to send/)).toBeVisible();
    const box = screen.getByLabelText("Write a message");
    fireEvent.change(box, { target: { value: "Our dog" } });
    fireEvent.click(screen.getByRole("button", { name: "Send" }));
    await waitFor(() => expect(box).toHaveValue(""));
    const [{ url, body }] = sent;
    expect(url).toBe("/api/family/photos");
    expect((body as FormData).get("text")).toBe("Our dog");
    expect((body as FormData).get("photo")).toHaveProperty("size", small.size);
    expect(screen.queryByAltText(/about to send/)).toBeNull();
  });

  it("says so when a picture can't be opened", async () => {
    room.me.canSendPhotos = true;
    shrinkPhoto.mockRejectedValue(new Error("That picture can't be opened."));
    open();
    await screen.findByLabelText("Write a message");
    pick();
    expect(await screen.findByText(/can't be opened/)).toBeVisible();
  });

  it("shows one in the chat, and larger", async () => {
    room.chat.push({
      ...chatMessage("2", "Photo", "Mum"),
      photo: { id: "p 1", width: 30, height: 20 },
    });
    open();
    const photo = await screen.findByAltText("Photo from Mum");
    expect(photo).toHaveAttribute("src", "/api/family/photos?id=p%201");
    // What stands in for it on an older screen isn't needed here.
    expect(screen.queryByText("Photo")).toBeNull();
    fireEvent.click(photo);
    fireEvent.click(screen.getByRole("button", { name: "Larger" }));
    const dialog = screen.getByRole("dialog", { name: "Photo from Mum" });
    expect(within(dialog).getByAltText("Photo from Mum")).toBeVisible();
  });

  it("shows a TV only the last day's", async () => {
    (window as TvWindow).ReactNativeWebView = { postMessage: jest.fn() };
    const photo = { id: "p", width: 30, height: 20 };
    room.chat = [
      { ...chatMessage("1", "Old", "Mum"), photo },
      {
        ...chatMessage("2", "New", "Rudo"),
        photo,
        dateCreated: new Date().toISOString(),
      },
    ];
    room.chat[0].dateCreated = new Date(
      Date.now() - 25 * 3600_000,
    ).toISOString();
    open();
    expect(await screen.findByAltText("Photo from Rudo")).toBeVisible();
    expect(screen.getByText("Old")).toBeVisible();
    expect(screen.queryByAltText("Photo from Mum")).toBeNull();
  });
});
