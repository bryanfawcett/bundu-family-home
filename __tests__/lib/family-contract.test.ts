/** @jest-environment node */
import { readFileSync } from "node:fs";
import { env } from "cloudflare:workers";
import { Campfire } from "@/lib/family/campfire";

jest.mock("cloudflare:workers", () => ({
  env: { SERVERS_API: { fetch: jest.fn() } },
}));

/** The Rust core reads this exact fixture too; no real family data belongs here. */
const cases = JSON.parse(
  readFileSync("edge/tests/fixtures/family-contract.json", "utf8"),
) as {
  name: string;
  kind: "chat" | "notice" | "receipt";
  wire: object;
  expected: object;
}[];

it.each(cases)(
  "preserves the shared $name contract",
  async ({ name, kind, wire, expected }) => {
    const fetch = jest.mocked(env.SERVERS_API.fetch);
    fetch.mockImplementation(async (request: Request) => {
      const path = new URL(request.url).pathname;
      return Response.json(
        path.endsWith("/conversation")
          ? { conversation: { _id: "chat-a" } }
          : { data: [wire] },
      );
    });
    const campfire = new Campfire(
      `fixture-${name}`,
      "person-a",
      "fixture-token",
    );
    const actual = await (kind === "chat"
      ? campfire.chat(1)
      : kind === "notice"
        ? campfire.notices()
        : campfire.seen());
    expect(actual).toEqual([expected]);
  },
);
