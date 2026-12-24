import { MAX_NAME_LENGTH, readText } from "@/lib/family/messages";
import { readBody, reply, withFamilyRoom } from "@/lib/family/session";

/** PUT /api/family/me {name}: what the family calls the signed-in person. */
export const PUT = withFamilyRoom(async (request, room, member) => {
  const name = readText((await readBody(request)).name, MAX_NAME_LENGTH);
  if (!name) return reply({ error: "Type your name first" }, 400);
  await room.setName(member.id, name);
  return reply({ message: "saved" });
});
