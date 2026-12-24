/** @jest-environment node */
import { GET } from "@/app/api/themes/route";
import { DELETE } from "@/app/api/themes/[id]/route";
import { GET as picture } from "@/app/api/themes/pictures/[version]/[picture]/route";

const getByName = jest.fn();
let session: { userId: string; organizationId: string } | null;

jest.mock(
  "cloudflare:workers",
  () => ({ env: { THEME_BOX: { getByName: (n: string) => getByName(n) } } }),
  { virtual: true },
);
jest.mock("next/headers", () => ({
  cookies: async () => ({ get: () => ({ value: "token" }) }),
}));
jest.mock("@/lib/auth/workos", () => ({
  getAuthConfig: () => ({ clientId: "client", familyIds: ["org_one"] }),
  verifyAccessToken: async () => session,
}));

const request = new Request("https://home.example/api/themes");
const params = Promise.resolve({ id: "a", version: "v", picture: "0" });

beforeEach(() => {
  getByName.mockReset().mockReturnValue({ list: async () => [] });
});

it("opens only the box of the family in the token", async () => {
  session = { userId: "user", organizationId: "org_one" };
  expect((await GET()).status).toBe(200);
  expect(getByName.mock.calls).toEqual([["org_one"]]);
});

it("opens nothing without a sign-in", async () => {
  session = null;
  const answers = [
    await GET(),
    await DELETE(request, { params }),
    await picture(request, { params }),
  ];
  expect(answers.map(({ status }) => status)).toEqual([401, 401, 401]);
  expect(getByName).not.toHaveBeenCalled();
});
