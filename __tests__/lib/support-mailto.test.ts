import { siteConfig } from "@/lib/data/site";
import { buildSupportMailto } from "@/lib/support-mailto";

describe("buildSupportMailto", () => {
  it("addresses support and keeps special characters intact", () => {
    const href = buildSupportMailto({
      name: "Tariro",
      email: "tariro@example.com",
      subject: "TV & weather?",
      message: "Line one\nLine two #1",
    });
    expect(href.startsWith(`mailto:${siteConfig.supportEmail}?subject=`)).toBe(
      true,
    );
    const params = new URL(href).searchParams;
    expect(params.get("subject")).toBe("TV & weather?");
    expect(params.get("body")).toBe(
      "Line one\nLine two #1\n\nTariro\ntariro@example.com",
    );
  });
});
