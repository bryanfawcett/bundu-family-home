import { readBody } from "@/lib/api/read-body";
import { reply } from "@/lib/api/reply";
import { withFamily } from "@/lib/family/session";

/**
 * PUT /api/family/members {id, canWrite} or {id, canSendPhotos}: a parent turns
 * someone's writing, or sending photos, off or on.
 */
export const PUT = withFamily(async (request, family) => {
  const { id, canWrite, canSendPhotos } = await readBody(request);
  if (typeof id !== "string" || !id) {
    return reply({ error: "Choose who first" }, 400);
  }
  if (typeof canWrite === "boolean") {
    await family.setCanWrite(id, canWrite);
  } else if (typeof canSendPhotos === "boolean") {
    await family.setCanSendPhotos(id, canSendPhotos);
  } else {
    return reply({ error: "Choose who first" }, 400);
  }
  await family.announce();
  return reply({ message: "saved" });
}, "Only a parent can change this");
