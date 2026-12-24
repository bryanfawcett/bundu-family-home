import { readBody } from "@/lib/api/read-body";
import { reply } from "@/lib/api/reply";
import { withFamily } from "@/lib/family/session";

/** PUT /api/family/members {id, canWrite}: a parent turns writing off or on. */
export const PUT = withFamily(async (request, family) => {
  const { id, canWrite } = await readBody(request);
  if (typeof id !== "string" || !id || typeof canWrite !== "boolean") {
    return reply({ error: "Choose who first" }, 400);
  }
  await family.setCanWrite(id, canWrite);
  await family.announce();
  return reply({ message: "saved" });
}, "Only a parent can change this");
