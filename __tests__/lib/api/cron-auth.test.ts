import type { NextRequest } from "next/server";
import { isCronAuthorized } from "@/lib/api/cron-auth";

function requestWith(authorization?: string): NextRequest {
  return {
    headers: new Map(
      authorization ? [["authorization", authorization]] : [],
    ) as unknown as Headers,
  } as unknown as NextRequest;
}

describe("isCronAuthorized", () => {
  const original = process.env.CRON_SECRET;

  afterEach(() => {
    if (original === undefined) delete process.env.CRON_SECRET;
    else process.env.CRON_SECRET = original;
  });

  it("fails closed when CRON_SECRET is unset", () => {
    delete process.env.CRON_SECRET;
    expect(isCronAuthorized(requestWith())).toBe(false);
    expect(isCronAuthorized(requestWith("Bearer "))).toBe(false);
    expect(isCronAuthorized(requestWith("Bearer undefined"))).toBe(false);
  });

  it("requires the matching bearer token", () => {
    process.env.CRON_SECRET = "s3cret";
    expect(isCronAuthorized(requestWith())).toBe(false);
    expect(isCronAuthorized(requestWith("Bearer wrong"))).toBe(false);
    expect(isCronAuthorized(requestWith("Bearer s3cret"))).toBe(true);
  });
});
