import { readBody } from "@/lib/api/read-body";
import { reply } from "@/lib/api/reply";
import { isPushToken, readPushDevice } from "@/lib/family/notifications";
import { withFamily } from "@/lib/family/session";

/** PUT /api/family/notifications {token, kinds, quiet, timeZone}: this phone's. */
export const PUT = withFamily(async (request, family) => {
  const device = readPushDevice(await readBody(request));
  if (!device) return reply({ error: "That can't be saved" }, 400);
  await family.saveDevice(device);
  return reply({ message: "saved" });
});

/** DELETE /api/family/notifications {token} */
export const DELETE = withFamily(async (request, family) => {
  const { token } = await readBody(request);
  if (!isPushToken(token)) return reply({ error: "That isn't a phone" }, 400);
  await family.removeDevice(token);
  return reply({ message: "removed" });
});
