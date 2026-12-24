import { MAX_NAME_LENGTH, readText } from "@/lib/family/messages";
import { readBody, reply, withFamily } from "@/lib/family/session";

/** POST /api/family/join {name}: joins the family, or asks to. */
export const POST = withFamily(async (request, family) => {
  const name = readText((await readBody(request)).name, MAX_NAME_LENGTH);
  if (!name) return reply({ error: "Type your name first" }, 400);
  await family.join(name);
  await family.announce();
  return reply({ message: "saved" });
});
