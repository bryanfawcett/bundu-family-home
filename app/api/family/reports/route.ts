import { readBody } from "@/lib/api/read-body";
import { reply } from "@/lib/api/reply";
import { isKind, isMessageId } from "@/lib/family/messages";
import { withFamily } from "@/lib/family/session";

const CHOOSE = { error: "Choose a message first" };

/** POST /api/family/reports {kind, id}: asks the parents to look at it. */
export const POST = withFamily(async (request, family) => {
  const { kind, id } = await readBody(request);
  if (!isKind(kind) || !isMessageId(id)) return reply(CHOOSE, 400);
  await family.report(kind, id);
  await family.announce();
  return reply({ message: "reported" }, 201);
}, "You can't report that message");

/** DELETE /api/family/reports?id=...: a parent leaves the message there. */
export const DELETE = withFamily(async (request, family) => {
  const id = request.nextUrl.searchParams.get("id");
  if (!isMessageId(id)) return reply(CHOOSE, 400);
  await family.settleReport(id);
  await family.announce();
  return reply({ message: "saved" });
}, "Only a parent can do this");
