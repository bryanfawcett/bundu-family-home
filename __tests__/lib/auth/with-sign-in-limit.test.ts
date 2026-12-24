/** @jest-environment node */
import { env } from "cloudflare:workers";
import { NextRequest } from "next/server";
import { reply } from "@/lib/api/reply";
import { withSignInLimit } from "@/lib/auth/with-sign-in-limit";

const limit = env.SIGN_IN_LIMIT.limit as jest.Mock;
const handler = jest.fn(async () => reply({ status: "pending" }));
const ask = () =>
  withSignInLimit(handler)(
    new NextRequest("https://home.example/api/auth/device", {
      method: "POST",
      headers: { "cf-connecting-ip": "192.0.2.1" },
    }),
  );

beforeEach(() => handler.mockClear());

it("asks nothing for an address that has tried too often", async () => {
  limit.mockResolvedValueOnce({ success: false });
  const response = await ask();
  expect(response.status).toBe(429);
  expect(response.headers.get("Retry-After")).toBe("60");
  expect(handler).not.toHaveBeenCalled();
  expect(limit).toHaveBeenLastCalledWith({
    key: "/api/auth/device 192.0.2.1",
  });
});

it("still signs people in when the counter is broken", async () => {
  jest.spyOn(console, "error").mockImplementation(() => {});
  limit.mockRejectedValueOnce(new Error("down"));
  expect((await ask()).status).toBe(200);
});
