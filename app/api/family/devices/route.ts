import { readBody } from "@/lib/api/read-body";
import { reply } from "@/lib/api/reply";
import {
  atTheSealRoom,
  readBytes64,
  readDeviceId,
  readKind,
} from "@/lib/family/sealed/server";
import { withFamily } from "@/lib/family/session";

/** Several times the size of a real one. */
const MAX_KEY_PACKAGE = 16 * 1024;

/** GET /api/family/devices?device=...&since=0: what this device has to follow. */
export const GET = withFamily(async (request, family) => {
  const { searchParams } = request.nextUrl;
  const device = readDeviceId(searchParams.get("device"));
  const since = Number(searchParams.get("since") ?? 0);
  if (!device || !Number.isSafeInteger(since) || since < 0) {
    return reply({ error: "Say which device this is" }, 400);
  }
  const room = await atTheSealRoom(family);
  return reply({ data: await room.look(device, since) });
});

/** POST /api/family/devices {device, kind, keyPackage}: asks to be let in. */
export const POST = withFamily(async (request, family) => {
  const body = await readBody(request);
  const device = readDeviceId(body.device);
  const keyPackage = readBytes64(body.keyPackage, MAX_KEY_PACKAGE);
  if (!device || !keyPackage) {
    return reply({ error: "Say which device this is" }, 400);
  }
  const room = await atTheSealRoom(family);
  if (!(await room.ask(device, readKind(body.kind), keyPackage))) {
    return reply({ error: "Too many of your devices are waiting" }, 409);
  }
  await family.announce();
  return reply({ message: "asked" }, 201);
});
