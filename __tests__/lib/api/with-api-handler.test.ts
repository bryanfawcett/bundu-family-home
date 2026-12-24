/**
 * @jest-environment node
 */
import { NextRequest, NextResponse } from "next/server";
import { withApiHandler } from "@/lib/api/with-api-handler";

// Mock the logger
jest.mock("@/lib/utils/logger", () => ({
  logger: {
    error: jest.fn(),
    info: jest.fn(),
    warn: jest.fn(),
    debug: jest.fn(),
  },
}));

function createMockRequest(
  url = "http://localhost:3073/api/test",
  method = "GET",
) {
  return new NextRequest(url, { method });
}

describe("withApiHandler", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("should pass through successful handler responses", async () => {
    const handler = withApiHandler(async () => {
      return NextResponse.json({ data: "success" });
    });

    const response = await handler(createMockRequest());
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.data).toBe("success");
  });

  it("should catch thrown errors and return 500", async () => {
    const handler = withApiHandler(async () => {
      throw new Error("Database connection failed");
    });

    const response = await handler(createMockRequest());
    const body = await response.json();

    expect(response.status).toBe(500);
    expect(body.error).toBeDefined();
  });

  it("should log errors without the address's query", async () => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { logger } = require("@/lib/utils/logger");

    const handler = withApiHandler(async () => {
      throw new Error("Test error");
    });

    await handler(
      createMockRequest("http://localhost:3073/api/test?code=secret"),
    );

    expect(logger.error).toHaveBeenCalledWith("API error", expect.any(Error), {
      path: "/api/test",
      method: "GET",
    });
  });

  it("should handle non-Error throws", async () => {
    const handler = withApiHandler(async () => {
      throw "string error";
    });

    const response = await handler(createMockRequest());
    const body = await response.json();

    expect(response.status).toBe(500);
    expect(body.error).toBeDefined();
  });

  it("should preserve handler status codes", async () => {
    const handler = withApiHandler(async () => {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    });

    const response = await handler(createMockRequest());
    expect(response.status).toBe(404);
  });
});
