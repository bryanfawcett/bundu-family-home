import { logger } from "@/lib/utils/logger";

jest.mock("@sentry/core", () => ({ captureException: jest.fn() }));

test("an error keeps where it broke, but not what someone wrote", () => {
  const output = jest.spyOn(console, "error").mockImplementation(() => {});
  let error: unknown;
  try {
    JSON.parse("Meet me at the river");
  } catch (caught) {
    error = caught;
  }

  logger.error("Call failed", error);
  logger.error("Sign-in failed", new Error("No seat for tariro@example.com"));
  logger.error("Not an error", { note: "Meet me at the river" });

  const written = output.mock.calls.join("\n");
  expect(written).toContain("Call failed");
  expect(written).toContain("logger.test.ts");
  expect(written).not.toContain("river");
  expect(written).not.toContain("tariro");
  output.mockRestore();
});
