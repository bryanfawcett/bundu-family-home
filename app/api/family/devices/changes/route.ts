import { readBody } from "@/lib/api/read-body";
import { reply } from "@/lib/api/reply";
import {
  atTheSealRoom,
  readBytes64,
  readDeviceId,
  readDevices,
} from "@/lib/family/sealed/server";
import { withFamily } from "@/lib/family/session";

/** Both grow with the family: about 6 KB for each device in it. */
const MAX_BYTES = 512 * 1024;

/**
 * POST /api/family/devices/changes: a parent's device lets devices in or takes
 * them out. `taken` is false when another change was first; the device follows
 * that one and tries again.
 */
export const POST = withFamily(async (request, family) => {
  const body = await readBody(request, 2 * MAX_BYTES + 32 * 1024);
  const group = readDeviceId(body.group);
  const commit = readBytes64(body.commit, MAX_BYTES);
  const added = readDevices(body.added);
  const removed = readDevices(body.removed);
  const welcome =
    body.welcome === null ? null : readBytes64(body.welcome, MAX_BYTES);
  const { epoch } = body;
  if (
    !group ||
    !commit ||
    !added ||
    !removed ||
    !Number.isSafeInteger(epoch) ||
    (added.length > 0) !== (welcome !== null)
  ) {
    return reply({ error: "That change can't be read" }, 400);
  }
  const room = await atTheSealRoom(family);
  const taken = await room.change({
    group,
    epoch: epoch as number,
    commit,
    welcome,
    added,
    removed,
  });
  if (taken) await family.announce();
  return reply({ data: { taken } });
}, "Only a parent can let devices in or take them out");
