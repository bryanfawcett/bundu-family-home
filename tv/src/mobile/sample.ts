import {
  PHOTO_TEXT,
  type FamilyMessage,
  type FamilyRoomView,
  type MessageKind,
  type Reaction,
} from "../../../lib/family/messages";
import type { OwnAddresses } from "../../../lib/family/address-types";
import type { FamilyStatus } from "../../../lib/family/status-type";
import { sampleRoom } from "../apple/sample";
import { LOCKED_SAMPLE, withZoe } from "../seal/sample";

/** The made-up family of the `sample` build. Writing works, on this phone only. */

const ME = "Tariro";
export const ON_CALL = ["Zoë"];
/** Stands in for a photo from the family. */
export const PHOTO = require("../../../public/themes/african-christmas/village.webp");
const SAMPLE_PHOTO = { id: "sample", width: 441, height: 211 };
const LIKED: Reaction[] = [
  { by: "Nomsa", key: "\u{1F44D}" },
  { by: "Zoë", key: "\u{1F44D}" },
];
let view: FamilyRoomView = {
  me: {
    id: ME,
    joined: false,
    isWaiting: false,
    isGuardian: true,
    canWrite: true,
    canSendPhotos: true,
  },
  ...(LOCKED_SAMPLE && { sealedFor: ME }),
  // Someone answers the first message, others like it, and one has a photo.
  chat: LOCKED_SAMPLE
    ? []
    : sampleRoom.chat.map((message, i, [first]) => {
        if (i === 0) return { ...message, reactions: LIKED };
        if (i === 2) return { ...message, photo: SAMPLE_PHOTO };
        return i === 1 ? { ...message, replyTo: first.id } : message;
      }),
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

let askedToDelete: string | null = null;

export const status = (): FamilyStatus => ({
  name: ME,
  email: "tariro@example.com",
  familyName: "Our family",
  isParent: true,
  here: view.circle.map(({ name }) => name),
  waiting: ["Rudo"],
  askedToDelete,
});

export const addresses = (): OwnAddresses => ({
  home: null,
  work: null,
  canSave: true,
});

const without = (list: FamilyMessage[], id: string | null) =>
  list.filter((message) => message.id !== id);

const answered = (messageId: string | null, reaction?: Reaction) => {
  view = {
    ...view,
    chat: view.chat.map((message) =>
      message.id === messageId
        ? {
            ...message,
            reactions: [
              ...(message.reactions ?? []).filter(({ by }) => by !== ME),
              ...(reaction ? [reaction] : []),
            ],
          }
        : message,
    ),
  };
};

export function change(method: string, path: string, body: object = {}) {
  const isForm = body instanceof FormData;
  const said = (isForm ? Object.fromEntries(body.entries()) : body) as {
    kind?: MessageKind;
    text?: string;
    id?: string;
    messageId?: string;
    replyTo?: string;
    key?: string;
  };
  const [what, search] = path.split("?");
  const query = new URLSearchParams(search);
  const id = said.id ?? query.get("id");
  switch (`${method} ${what}`) {
    case "POST join":
      view = { ...view, me: { ...view.me, joined: true } };
      break;
    case "POST deletion":
      askedToDelete = new Date().toISOString();
      break;
    case "DELETE deletion":
      askedToDelete = null;
      break;
    case "PUT members":
      view = {
        ...view,
        members: view.members.map((person) =>
          person.id === id ? { ...person, ...said } : person,
        ),
      };
      break;
    case "PUT reactions":
      answered(said.messageId ?? null, { by: ME, key: said.key ?? "" });
      break;
    case "DELETE reactions":
      answered(query.get("messageId"));
      break;
    case "POST blocks":
      view = { ...view, blocked: [...(view.blocked ?? []), id ?? ""] };
      break;
    case "DELETE blocks":
      view = {
        ...view,
        blocked: view.blocked?.filter((person) => person !== id),
      };
      break;
    case "DELETE reports":
    case "DELETE messages":
      view = {
        ...view,
        reports: view.reports?.filter(({ messageId }) => messageId !== id),
      };
      if (what === "reports") break;
      view = {
        ...view,
        chat: without(view.chat, id),
        notices: without(view.notices, id),
      };
      break;
    case "POST photos":
    case "POST messages": {
      const message: FamilyMessage = {
        id: `mine-${Date.now()}`,
        kind: said.kind ?? "chat",
        text: said.text?.trim() || (isForm ? PHOTO_TEXT : ""),
        dateCreated: new Date().toISOString(),
        author: { id: ME, name: ME },
        replyTo: said.replyTo,
        ...(what === "photos" && { photo: SAMPLE_PHOTO }),
      };
      view =
        message.kind === "chat"
          ? { ...view, chat: [...view.chat, message] }
          : { ...view, notices: [message, ...view.notices] };
    }
  }
}
