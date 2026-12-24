import { readBody, reply, withFamily } from "@/lib/family/session";

/** POST /api/family/members {id}: a parent lets in someone who is waiting. */
export const POST = withFamily(async (request, family) => {
  const { id } = await readBody(request);
  if (typeof id !== "string" || !id) {
    return reply({ error: "Choose who first" }, 400);
  }
  await family.letIn(id);
  await family.announce();
  return reply({ message: "saved" });
}, "Only a parent can let someone in, and they need a Mukoko profile first");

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
