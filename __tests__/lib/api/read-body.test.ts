/** @jest-environment node */
import { NextRequest } from "next/server";
import { readBody } from "@/lib/api/read-body";
import { reply } from "@/lib/api/reply";
import { withApiHandler } from "@/lib/api/with-api-handler";

const POST = withApiHandler(async (request) => reply(await readBody(request)));
const send = (body: string) =>
  POST(new NextRequest("https://home.example/api", { method: "POST", body }));

it("reads an object, and takes anything else as empty", async () => {
  expect(await (await send('{"text":"Mhoro 👋🏾"}')).json()).toEqual({
    text: "Mhoro 👋🏾",
  });
  for (const body of ["", "{", '"text"', "null"]) {
    expect(await (await send(body)).json()).toEqual({});
  }
});

it("refuses a body far longer than any message", async () => {
  const response = await send(JSON.stringify({ text: "a".repeat(70_000) }));
  expect(response.status).toBe(413);
  expect(response.headers.get("Cache-Control")).toBe("no-store");
});
