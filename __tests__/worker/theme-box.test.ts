import { webcrypto } from "node:crypto";
import { LIMITS, type FamilyTheme } from "@/lib/family-themes/theme";
import { ThemeBox } from "@/worker/theme-box";

jest.mock(
  "cloudflare:workers",
  () => ({
    DurableObject: class {
      constructor(readonly ctx: unknown) {}
    },
  }),
  { virtual: true },
);

const theme = (name: string) => ({ name }) as FamilyTheme;
const picture = (value: number) => ({
  type: "image/png" as const,
  bytes: new Uint8Array([value]),
});

function openBox() {
  const kept = new Map<string, unknown>();
  const storage = {
    get: async (key: string) => kept.get(key),
    list: async ({ prefix }: { prefix: string }) =>
      new Map([...kept].filter(([key]) => key.startsWith(prefix))),
    put: async (key: string, value: unknown) => void kept.set(key, value),
    delete: async (keys: string[]) => {
      if (keys.length > 128) throw new Error("Too many keys");
      return keys.filter((key) => kept.delete(key)).length;
    },
  };
  const ctx = {
    storage,
    blockConcurrencyWhile: <T>(callback: () => Promise<T>) => callback(),
  };
  return { box: new ThemeBox(ctx as never, {}), kept };
}

beforeAll(() => {
  Object.defineProperty(globalThis.crypto, "randomUUID", {
    configurable: true,
    value: () => webcrypto.randomUUID(),
  });
});

it("replaces a theme of the same name, and leaves no old pictures", async () => {
  const { box, kept } = openBox();
  const first = await box.save(theme("Rain"), [picture(1), picture(2)]);
  const second = await box.save(theme("rain"), [picture(3)]);
  expect(first!.replaced).toBe(false);
  expect(second!.replaced).toBe(true);
  // Screens that chose it keep showing it.
  expect(second!.saved.id).toBe(first!.saved.id);
  expect(await box.list()).toHaveLength(1);
  expect(kept.size).toBe(2);
  expect(await box.picture(first!.saved.version, "0")).toBeNull();
  expect((await box.picture(second!.saved.version, "0"))!.bytes[0]).toBe(3);
});

it("removes a theme with its pictures, and ignores an unknown one", async () => {
  const { box, kept } = openBox();
  const { saved } = (await box.save(theme("Rain"), [picture(1)]))!;
  await box.remove("unknown");
  expect(kept.size).toBe(2);
  await box.remove(saved.id);
  expect(kept.size).toBe(0);
});

it("stops at the most a family may keep, but still updates", async () => {
  const { box } = openBox();
  for (let i = 0; i < LIMITS.themes; i += 1) await box.save(theme(`T${i}`), []);
  expect(await box.save(theme("One more"), [])).toBeNull();
  expect(await box.save(theme("T0"), [])).not.toBeNull();
});
