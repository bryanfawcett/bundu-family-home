import { DurableObject } from "cloudflare:workers";
import type { ThemePicture } from "@/lib/family-themes/read-zip";
import {
  LIMITS,
  type FamilyTheme,
  type SavedTheme,
} from "@/lib/family-themes/theme";

const themeKey = (id: string) => `theme:${id}`;
const pictureKey = (version: string, picture: number | string) =>
  `picture:${version}/${picture}`;

/** Every key a theme's pictures can have. Deleting a missing one is fine. */
const pictureKeys = (version: string) =>
  Array.from({ length: LIMITS.pictures }, (_, i) => pictureKey(version, i));

/**
 * The themes one family has uploaded, with their pictures. There is one box
 * per WorkOS organization, reached only after the sign-in is checked, so one
 * family can never see or change another's.
 */
export class ThemeBox extends DurableObject {
  async list(): Promise<SavedTheme[]> {
    const saved = await this.ctx.storage.list<SavedTheme>({
      prefix: themeKey(""),
    });
    return [...saved.values()].sort((a, b) =>
      a.theme.name.localeCompare(b.theme.name),
    );
  }

  /**
   * Keeps a checked theme. One with the same name is replaced and keeps its
   * id, so the screens that show it get the new version. Null when it's full.
   */
  async save(
    theme: FamilyTheme,
    pictures: ThemePicture[],
  ): Promise<{ saved: SavedTheme; replaced: boolean } | null> {
    // Two uploads at once must not both take the last place.
    return this.ctx.blockConcurrencyWhile(async () => {
      const all = await this.list();
      const old = all.find(
        (one) => one.theme.name.toLowerCase() === theme.name.toLowerCase(),
      );
      if (!old && all.length >= LIMITS.themes) return null;

      const saved: SavedTheme = {
        id: old?.id ?? crypto.randomUUID(),
        version: crypto.randomUUID(),
        theme,
      };
      // Writes with nothing awaited between them are saved together or not at
      // all, so a theme never appears without its pictures.
      const { storage } = this.ctx;
      const writes: Promise<unknown>[] = pictures.map((picture, i) =>
        storage.put(pictureKey(saved.version, i), picture),
      );
      writes.push(storage.put(themeKey(saved.id), saved));
      if (old) writes.push(storage.delete(pictureKeys(old.version)));
      await Promise.all(writes);
      return { saved, replaced: old !== undefined };
    });
  }

  async remove(id: string): Promise<void> {
    const old = await this.ctx.storage.get<SavedTheme>(themeKey(id));
    if (!old) return;
    await this.ctx.storage.delete([themeKey(id), ...pictureKeys(old.version)]);
  }

  async picture(version: string, number: string): Promise<ThemePicture | null> {
    const picture = await this.ctx.storage.get<ThemePicture>(
      pictureKey(version, number),
    );
    return picture ?? null;
  }
}
