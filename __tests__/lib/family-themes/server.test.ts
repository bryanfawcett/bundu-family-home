/** @jest-environment node */
import { NextRequest } from "next/server";
import { GET, POST } from "@/app/api/themes/route";
import { LIMITS } from "@/lib/family-themes/theme";
import { DELETE } from "@/app/api/themes/[id]/route";
import { GET as picture } from "@/app/api/themes/pictures/[version]/[picture]/route";

const getByName = jest.fn();
let session: { userId: string; organizationId: string } | null;

jest.mock(
  "cloudflare:workers",
  () => ({ env: { THEME_BOX: { getByName: (n: string) => getByName(n) } } }),
  { virtual: true },
);
jest.mock("@/lib/auth/workos", () => ({
  getAuthConfig: () => ({ clientId: "client", familyIds: ["org_one"] }),
  verifyAccessToken: async () => session,
}));

const request = new NextRequest("https://home.example/api/themes", {
  headers: { cookie: "family_access=token" },
});
const params = Promise.resolve({ id: "a", version: "v", picture: "0" });

beforeEach(() => {
  getByName.mockReset().mockReturnValue({ list: async () => [] });
});

it("opens only the box of the family in the token", async () => {
  session = { userId: "user", organizationId: "org_one" };
  expect((await GET(request)).status).toBe(200);
  expect(getByName.mock.calls).toEqual([["org_one"]]);
});

it("opens nothing without a sign-in", async () => {
  session = null;
  const answers = [
    await GET(request),
    await DELETE(request, { params }),
    await picture(request, { params }),
  ];
  expect(answers.map(({ status }) => status)).toEqual([401, 401, 401]);
  expect(getByName).not.toHaveBeenCalled();
});

it("stops reading a zip that is too big", async () => {
  session = { userId: "user", organizationId: "org_one" };
  let sent = 0;
  const endless = new ReadableStream({
    pull(controller) {
      sent += 1;
      controller.enqueue(new Uint8Array(1024 * 1024));
    },
  });
  const response = await POST(
    new NextRequest(request.url, {
      method: "POST",
      headers: request.headers,
      body: endless,
      duplex: "half",
    }),
  );
  expect(response.status).toBe(413);
  expect((await response.json()).problems).toHaveLength(1);
  expect(sent).toBeLessThan(LIMITS.zipBytes / 1024 / 1024 + 5);
});
