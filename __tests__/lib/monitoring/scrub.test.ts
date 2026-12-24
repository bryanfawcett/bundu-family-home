import type { ErrorEvent } from "@sentry/core";
import { scrubEvent, scrubText } from "@/lib/monitoring/scrub";

describe("scrubText", () => {
  it("keeps what helps to fix a fault", () => {
    const text = "Cannot read properties of undefined (reading 'name')";
    expect(scrubText(text)).toBe(text);
  });

  it("removes a message quoted by the JSON parser", () => {
    const text = scrubText(
      `Unexpected token 'S', "See "you" at gran's at 5" is not valid JSON`,
    );
    expect(text).toBe('Unexpected token, "[text]" is not valid JSON');
    expect(scrubText('Bad reply: "See you at')).toBe('Bad reply: "[text]"');
  });

  it("removes emails, address details and long ids", () => {
    expect(scrubText("No access for tariro@example.com")).toBe(
      "No access for [email]",
    );
    expect(
      scrubText("Failed https://home.bundu.family/sign-in?user_code=ABCD2345"),
    ).toBe("Failed https://home.bundu.family/sign-in");
    expect(
      scrubText("Bad token eyJhbGciOiJSUzI1NiIsImtpZCI6.eyJzdWIi.c2ln"),
    ).toBe("Bad token [id]");
  });
});

describe("scrubEvent", () => {
  it("sends only what is on the list", () => {
    const sent = scrubEvent({
      type: undefined,
      message: "Call failed",
      server_name: "tariros-ipad",
      user: { email: "tariro@example.com", ip_address: "192.0.2.1" },
      request: {
        url: "https://home.bundu.family/sign-in?user_code=ABCD2345",
        cookies: { session: "secret" },
      },
      extra: { name: "Tariro" },
      breadcrumbs: [{ message: "Tariro joined" }],
      tags: { where: "Call failed", family: "Tariro" },
      contexts: { state: { name: "Tariro" } },
      exception: {
        values: [
          {
            type: "Error",
            value: "Bad name",
            stacktrace: {
              frames: [
                {
                  filename: "https://home.bundu.family/calls?name=Tariro",
                  function: "join",
                  vars: { name: "Tariro" },
                },
              ],
            },
          },
        ],
      },
    } as unknown as ErrorEvent);

    const text = JSON.stringify(sent);
    expect(text).not.toMatch(/Tariro|tariro|192\.0|ABCD2345|secret/);
    expect(sent.exception?.values?.[0]?.stacktrace?.frames?.[0]).toEqual({
      filename: "https://home.bundu.family/calls",
      function: "join",
    });
    expect(sent.tags).toEqual({ where: "Call failed" });
  });
});
