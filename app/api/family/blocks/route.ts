import { readBody } from "@/lib/api/read-body";
import { reply } from "@/lib/api/reply";
import { withFamily } from "@/lib/family/session";

const CHOOSE = { error: "Choose who first" };

/** POST /api/family/blocks {id}: hides what this person writes from the caller. */
export const POST = withFamily(async (request, family) => {
  const { id } = await readBody(request);
  if (typeof id !== "string" || !id) return reply(CHOOSE, 400);
  await family.block(id);
  await family.announce();
  return reply({ message: "blocked" }, 201);
}, "You can't block that person");

/** DELETE /api/family/blocks?id=...: the caller sees them again. */
export const DELETE = withFamily(async (request, family) => {
  const id = request.nextUrl.searchParams.get("id");
  if (!id) return reply(CHOOSE, 400);
  await family.unblock(id);
  await family.announce();
  return reply({ message: "saved" });
});
