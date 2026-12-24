import { readBody, reply, withFamilyRoom } from "@/lib/family/session";

/** PUT /api/family/members {id, canWrite}: a parent turns writing off or on. */
export const PUT = withFamilyRoom(async (request, room, member) => {
  if (!member.isGuardian) {
    return reply({ error: "Only a parent can change this" }, 403);
  }
  const { id, canWrite } = await readBody(request);
  return typeof id === "string" &&
    typeof canWrite === "boolean" &&
    (await room.setCanWrite(id, canWrite))
    ? reply({ message: "saved" })
    : reply({ error: "Nobody here by that name" }, 404);
});
