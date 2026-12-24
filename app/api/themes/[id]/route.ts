import { openThemeBox, signInFirst } from "@/lib/family-themes/server";

/** DELETE /api/themes/<id>: removes a theme and its pictures for good. */
export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const box = await openThemeBox();
  if (!box) return signInFirst();
  await box.remove((await params).id);
  return new Response(null, { status: 204 });
}
