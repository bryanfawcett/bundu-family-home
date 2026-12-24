import { readBody } from "@/lib/api/read-body";
import { reply } from "@/lib/api/reply";
import { readText } from "@/lib/family/messages";
import { MAX_NAME_LENGTH } from "@/lib/family/names";
import { withFamily } from "@/lib/family/session";

/** POST /api/family/join {name}: takes their place in the family. */
export const POST = withFamily(async (request, family) => {
  const name = readText((await readBody(request)).name, MAX_NAME_LENGTH);
  if (!name) return reply({ error: "Type your name first" }, 400);
  await family.join(name);
  await family.announce();
  return reply({ message: "saved" });
}, "You are not in this family any more");
