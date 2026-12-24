import type {
  FamilyMessage,
  FamilyRoomView,
} from "../../../lib/family/messages";
import {
  SealedChat,
  type OpenedMessage,
  type SavedDevice,
  type SealKit,
  type SealServer,
} from "../../../lib/family/sealed/chat";
import type {
  DeviceName,
  FamilyDevice,
  SealedChange,
} from "../../../lib/family/sealed/protocol";

/**
 * A made-up family with a locked chat, for the `sample-locked` build. The keys
 * and the locks are real. The server is a small copy of worker/seal-room.ts,
 * and Zoë has a tablet of her own that lives in this app.
 */
export const LOCKED_SAMPLE = process.env.EXPO_PUBLIC_SAMPLE === "locked";

export const SAMPLE_PERSON = "Tariro";
const ZOE = "zoe";
/** A parent takes a while to compare the codes. */
const PARENT_MS = 15_000;

let group: string | null = null;
let changes: SealedChange[] = [];
let devices: (FamilyDevice & { welcome: string | null })[] = [];

const same = (a: DeviceName) => (b: DeviceName) =>
  a.person === b.person && a.device === b.device;

export const sampleServer = (person: string): SealServer => ({
  async look(device, since) {
    const mine = devices.find(same({ person, device }));
    return {
      group,
      changes: changes.filter(({ epoch }) => epoch >= since),
      welcome: mine?.welcome || null,
      asked: !!mine,
      devices: devices.map(({ welcome: _, ...device }) => device),
    };
  },
  async ask(device, kind, keyPackage) {
    if (devices.some(same({ person, device }))) return;
    devices.push({ person, device, kind, keyPackage, welcome: null });
  },
  async start(device, kind, started, instead) {
    if (group !== instead) return group ?? started;
    group = started;
    changes = [];
    devices = [{ person, device, kind, keyPackage: null, welcome: "" }];
    return started;
  },
  async change({ epoch, commit, welcome, added, removed }) {
    if (epoch !== changes.length) return changes[epoch]?.commit === commit;
    changes.push({ epoch, commit });
    devices = devices
      .filter((device) => !removed.some(same(device)))
      .map((device) =>
        added.some(same(device))
          ? { ...device, keyPackage: null, welcome: welcome ?? "" }
          : device,
      );
    return true;
  },
});

function memoryStore(): SealKit["store"] {
  let device: SavedDevice | undefined;
  const opened = new Map<string, OpenedMessage>();
  return {
    device: async () => device && { ...device },
    opened: async () => new Map(opened),
    save: async (saved, texts, gone = []) => {
      device = { ...saved };
      for (const [key, text] of texts) opened.set(key, text);
      for (const key of gone) opened.delete(key);
    },
    forgetDevice: async () => void (device = undefined),
    forgetAll: async () => {
      device = undefined;
      opened.clear();
    },
  };
}

let zoe: SealedChat | undefined;
let zoeIsParent = false;

/** Zoë's tablet, which shares nothing with this device but the server. */
export function meetZoe(kit: SealKit, isParent: boolean) {
  zoe = new SealedChat({
    ...kit,
    kind: "tablet",
    store: memoryStore(),
    server: sampleServer(ZOE),
    alone: (run) => run(),
  });
  zoeIsParent = isParent;
}

const asZoe = (view: FamilyRoomView): FamilyRoomView => ({
  ...view,
  me: { ...view.me, id: ZOE, isGuardian: zoeIsParent },
  sealedFor: ZOE,
});

let askedAt: number | undefined;

/**
 * What Zoë's tablet does when it looks at the chat. It answers a message that
 * it could open with what it read, so that both ways are tried.
 */
async function zoeLooks(view: FamilyRoomView): Promise<string | null> {
  if (!zoe) return null;
  const { view: seen, status } = await zoe.sync(asZoe(view), ZOE);
  if (zoeIsParent && status.isIn && status.asking.length > 0) {
    askedAt ??= Date.now();
    if (Date.now() - askedAt < PARENT_MS) return null;
    await zoe.letIn(status.asking, ZOE);
    return zoe.write("Welcome! I let this TV in 🎄", ZOE, true);
  }
  const last = seen.chat.at(-1);
  if (!status.isIn || !last || last.seal || last.author.id === ZOE) return null;
  return zoe.write(`I can read "${last.text}"`, ZOE, zoeIsParent);
}

/** The room once Zoë's tablet has had its turn. */
export async function withZoe(view: FamilyRoomView): Promise<FamilyRoomView> {
  const text = await zoeLooks(view);
  if (!text) return view;
  const message: FamilyMessage = {
    id: `zoe-${view.chat.length}`,
    kind: "chat",
    text,
    dateCreated: new Date().toISOString(),
    author: { id: ZOE, name: "Zoë" },
  };
  return { ...view, chat: [...view.chat, message] };
}
