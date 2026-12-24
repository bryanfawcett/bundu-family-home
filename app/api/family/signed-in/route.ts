/**
 * GET /api/family/signed-in: 204 for a device that is signed in. proxy.ts
 * answers 401 to any other, and renews a sign-in that has just expired.
 */
export function GET() {
  return new Response(null, {
    status: 204,
    headers: { "Cache-Control": "no-store" },
  });
}
