// The stand-in answers like mukoko-weather-api's /health. A test flips it
// to failing or slow with `?mode=` on its own control path, so the BFF's
// fallback and timeout are exercised for real (the chaos test).
let mode = "ok";

export default {
  async fetch(req) {
    const u = new URL(req.url);
    if (u.pathname === "/__mode") {
      mode = u.searchParams.get("mode") ?? "ok";
      return Response.json({ mode });
    }
    if (u.pathname === "/health") {
      if (mode === "fail")
        return Response.json({ detail: "boom" }, { status: 503 });
      if (mode === "slow") await new Promise((r) => setTimeout(r, 8000));
      return Response.json({
        service: "mukoko-weather-api",
        status: "ok",
        version: "stub",
      });
    }
    return Response.json({ detail: "Not found" }, { status: 404 });
  },
};
