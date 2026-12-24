import type {
  FamilyMessage,
  FamilyRoomView,
  MessageKind,
} from "../../../lib/family/messages";
import type { FamilyStatus } from "../../../lib/family/status-type";
import { sampleRoom } from "../apple/sample";
import { LOCKED_SAMPLE, withZoe } from "../seal/sample";

/** The made-up family of the `sample` build. Writing works, on this phone only. */

const ME = "Tariro";
export const ON_CALL = ["Zoë"];
let view: FamilyRoomView = {
  me: {
    id: ME,
    joined: false,
    isWaiting: false,
    isGuardian: true,
    canWrite: true,
  },
  ...(LOCKED_SAMPLE && { sealedFor: ME }),
  chat: LOCKED_SAMPLE ? [] : sampleRoom.chat,
  hasEarlierChat: false,
  notices: sampleRoom.notices,
  circle: sampleRoom.circle,
  members: sampleRoom.circle.map((person) => ({ ...person, canWrite: true })),
};

export async function room() {
  if (LOCKED_SAMPLE) {
    const before = view;
    const after = await withZoe(before);
    // Something written meanwhile stays, and Zoë answers next time.
    if (view === before) view = after;
  }
  return view;
}

export const status = (): FamilyStatus => ({
  name: ME,
  email: "tariro@example.com",
  familyName: "Our family",
  isParent: true,
  here: view.circle.map(({ name }) => name),
  waiting: ["Rudo"],
});

const without = (list: FamilyMessage[], id: string | null) =>
  list.filter((message) => message.id !== id);

export function change(method: string, path: string, body: object = {}) {
  const said = body as {
    kind?: MessageKind;
    text?: string;
    id?: string;
    canWrite?: boolean;
  };
  if (path === "join") {
    view = { ...view, me: { ...view.me, joined: true } };
  } else if (path === "members") {
    view = {
      ...view,
      members: view.members.map((person) =>
        person.id === said.id
          ? { ...person, canWrite: said.canWrite === true }
          : person,
      ),
    };
  } else if (method === "DELETE") {
    const id = new URLSearchParams(path.split("?")[1]).get("id");
    view = {
      ...view,
      chat: without(view.chat, id),
      notices: without(view.notices, id),
    };
  } else {
    const message: FamilyMessage = {
      id: `mine-${Date.now()}`,
      kind: said.kind ?? "chat",
      text: said.text?.trim() ?? "",
      dateCreated: new Date().toISOString(),
      author: { id: ME, name: ME },
    };
    view =
      message.kind === "chat"
        ? { ...view, chat: [...view.chat, message] }
        : { ...view, notices: [message, ...view.notices] };
  }
}
