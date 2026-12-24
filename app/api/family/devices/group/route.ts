import { readBody } from "@/lib/api/read-body";
import { reply } from "@/lib/api/reply";
import {
  atTheSealRoom,
  readDeviceId,
  readKind,
} from "@/lib/family/sealed/server";
import { withFamily } from "@/lib/family/session";

/**
 * POST /api/family/devices/group {device, kind, group, instead}: a parent's
 * device started the family's group. Answers with the one the family has, which
 * is another parent's when they were first.
 */
export const POST = withFamily(async (request, family) => {
  const body = await readBody(request);
  const device = readDeviceId(body.device);
  const group = readDeviceId(body.group);
  if (!device || !group) {
    return reply({ error: "Say which device this is" }, 400);
  }
  const room = await atTheSealRoom(family);
  const current = await room.start(
    device,
    readKind(body.kind),
    group,
    readDeviceId(body.instead),
  );
  await family.announce();
  return reply({ data: { group: current } });
}, "Only a parent can start the locked chat");
