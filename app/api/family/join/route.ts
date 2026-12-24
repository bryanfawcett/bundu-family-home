import { MAX_NAME_LENGTH, readText } from "@/lib/family/messages";
import { readBody, reply, withFamily } from "@/lib/family/session";

/** POST /api/family/join {name}: accepts the invitation to the family. */
export const POST = withFamily(async (request, family) => {
  const name = readText((await readBody(request)).name, MAX_NAME_LENGTH);
  if (!name) return reply({ error: "Type your name first" }, 400);
  await family.join(name);
  await family.announce();
  return reply({ message: "joined" });
}, "Ask a parent to invite you to your family");
