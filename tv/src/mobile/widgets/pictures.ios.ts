import { Asset } from "expo-asset";
import { Directory, File } from "expo-file-system";
import { widgetsDirectory } from "expo-widgets";

/**
 * Pictures outside the app come from a folder that both can read. The scenes
 * are painted by scripts/paint-widgets.py. Give the folder a new number when
 * they change, because phones keep what is there.
 */
const FOLDER = new Directory(widgetsDirectory, "pictures-1");

const MARK = require("../../../assets/android/notification.png");
const SCENES = require.context(
  "../../../assets/widgets",
  false,
  /^\.\/(board_wide|\w+_small)_\w+\.webp$/,
);

async function share(picture: number, name: string) {
  const copy = new File(FOLDER, name);
  if (copy.exists) return copy.uri;
  const { localUri } = await Asset.fromModule(picture).downloadAsync();
  if (localUri) new File(localUri).copy(copy);
  return copy.uri;
}

/** The family's wild dog. */
export const shareMark = () => {
  FOLDER.create({ intermediates: true, idempotent: true });
  return share(MARK, "mark.png");
};

/** Where the widgets find their pictures. */
export const PICTURES = FOLDER.uri.replace(/\/?$/, "/");

/** Puts them there. True when some were missing until now. */
export async function shareScenes(): Promise<boolean> {
  const isNew = !new File(FOLDER, "mark.png").exists;
  await Promise.all(
    SCENES.keys().map((name: string) => {
      FOLDER.create({ intermediates: true, idempotent: true });
      return share(SCENES(name) as number, name.replace("./", ""));
    }),
  );
  await shareMark();
  return isNew;
}
