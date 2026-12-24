import { logger } from "@/lib/utils/logger";

describe("logger.error", () => {
  const written = jest.spyOn(console, "error").mockImplementation(() => {});
  afterEach(() => written.mockClear());
  afterAll(() => written.mockRestore());

  const line = () => String(written.mock.calls[0]?.[0]);

  it("keeps the place in the code, but not what someone wrote", () => {
    const error = new SyntaxError(
      `Unexpected token 'H', "Happy Christmas Gogo" is not valid JSON`,
    );
    logger.error("Could not read a message", error);
    expect(line()).toContain("Could not read a message");
    expect(line()).toContain("SyntaxError");
    expect(line()).toContain("logger.test.ts");
    expect(line()).not.toContain("Gogo");
  });

  it("cleans something thrown that is not an error", () => {
    logger.error("Failed", "no answer for tino@example.com");
    expect(line()).toContain("no answer for [email]");
  });
});
