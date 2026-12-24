import { readBody } from "@/lib/api/read-body";
import { reply } from "@/lib/api/reply";
import { readText } from "@/lib/family/messages";
import { MAX_NAME_LENGTH, realName } from "@/lib/family/names";
import { withFamily } from "@/lib/family/session";

/** PUT /api/family/name {name}: their name here and in every Mukoko app. */
export const PUT = withFamily(async (request, family) => {
  const name = realName(
    readText((await readBody(request)).name, MAX_NAME_LENGTH),
  );
  if (!name) {
    return reply({ error: "Type your name, not an email address" }, 400);
  }
  await family.rename(name);
  await family.announce();
  return reply({ data: { name } });
}, "Your name can't be changed right now");
