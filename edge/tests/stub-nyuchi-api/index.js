// A stand-in for the Nyuchi internal API (api.nyuchi.com), for the e2e
// tests only: the public news list, the RFC 8693 token exchange and the
// person ensure. It records what it was sent (never real credentials: the
// suite makes random ones) so the tests can check the BFF called it the
// way super-app-web does. Modes: ok, fail (503), slow (8 s), noperson (the
// first exchange answers 404 person_not_found), refuse (the news list
// answers 401 to a person token), slowexchange (the exchange takes 8 s),
// nomarkets (the market data routes answer 404, as they do until G5 ships).
// The market routes answer the contract proposed for G5
// (crates/core/src/markets.rs).
let mode = "ok";
let seen = [];
let ensured = false;

export default {
  async fetch(req) {
    const u = new URL(req.url);
    if (u.pathname === "/__mode") {
      mode = u.searchParams.get("mode") ?? "ok";
      seen = [];
      ensured = false;
      return Response.json({ mode });
    }
    if (u.pathname === "/__seen") return Response.json(seen);
    const body = req.method === "POST" ? await req.text() : "";
    seen.push({
      method: req.method,
      path: u.pathname,
      query: u.search,
      authorization: req.headers.get("authorization"),
      clientId: req.headers.get("x-client-id"),
      hasClientSecret: Boolean(req.headers.get("x-client-secret")),
      grant: new URLSearchParams(body).get("grant_type"),
    });
    if (mode === "fail")
      return Response.json({ detail: "boom" }, { status: 503 });
    if (mode === "slow") await new Promise((r) => setTimeout(r, 8000));
    if (mode === "slowexchange" && u.pathname === "/v1/auth/token") {
      await new Promise((r) => setTimeout(r, 8000));
    }

    if (u.pathname === "/v1/auth/token" && req.method === "POST") {
      const form = new URLSearchParams(body);
      if (!req.headers.get("x-client-id") || !form.get("subject_token")) {
        return Response.json(
          { detail: { error: "invalid_client" } },
          { status: 401 },
        );
      }
      if (mode === "noperson" && !ensured) {
        return Response.json(
          { detail: { error: "person_not_found" } },
          { status: 404 },
        );
      }
      return Response.json({
        access_token: "person-token-e2e",
        expires_in: 900,
        token_type: "Bearer",
      });
    }
    if (u.pathname === "/v1/identity/persons/ensure" && req.method === "POST") {
      ensured = true;
      return Response.json({ data: { id: "person_e2e" } }, { status: 201 });
    }
    if (
      u.pathname === "/v1/markets/quotes" ||
      u.pathname === "/v1/markets/fx"
    ) {
      if (mode === "nomarkets") {
        return Response.json({ detail: "Not Found" }, { status: 404 });
      }
      const asOf = new Date().toISOString();
      if (u.pathname === "/v1/markets/fx") {
        return Response.json({
          base: "USD",
          asOf,
          data: [
            { symbol: "SGD", rate: 1.2903, changePercent: 0.12 },
            { symbol: "CNY", rate: 7.1012, changePercent: -0.05 },
            { symbol: "ZWG", rate: 26.81, changePercent: 0 },
            { symbol: "XAU", rate: 0.000415, changePercent: 0.64 },
            { symbol: "XAG", rate: 0.0333, changePercent: -1.1 },
          ],
        });
      }
      const currency = u.searchParams.get("currency") ?? "USD";
      const fx = { USD: 1, SGD: 1.2903, ZAR: 17.6 }[currency] ?? 1;
      const base = {
        AAPL: 233.4,
        MSFT: 512.1,
        GOOG: 188.2,
        AMZN: 221.9,
        TSLA: 251.3,
      };
      const moves = {
        AAPL: 1.24,
        MSFT: -0.36,
        GOOG: 0.02,
        AMZN: 2.1,
        TSLA: -3.05,
      };
      const symbols = (u.searchParams.get("symbols") ?? "").split(",");
      return Response.json({
        asOf,
        data: symbols
          .filter((s) => s in base)
          .map((s) => ({
            symbol: s,
            price: base[s] * fx,
            currency: fx === 1 ? "USD" : currency,
            changePercent: moves[s],
          })),
      });
    }
    if (u.pathname === "/v1/news/articles") {
      if (mode === "refuse" && req.headers.get("authorization")) {
        return Response.json({ detail: "Invalid token" }, { status: 401 });
      }
      const now = Date.now();
      const at = (mins) =>
        new Date(now - mins * 60_000).toISOString().slice(0, 19);
      const rows = [
        ["n1", "ZW", "The Herald", "Early rains reach Mashonaland East", 25],
        ["n2", "ZW", "NewsDay", "Harare water supply returns to Avondale", 90],
        [
          "n3",
          "ZW",
          "The Chronicle",
          "Victoria Falls visitor numbers up this season",
          200,
        ],
        [
          "n4",
          "ZW",
          "The Herald",
          "<script>alert(1)</script> is shown as text",
          300,
        ],
        ["n5", "ZW", "NewsDay", "Tobacco auction floors open early", 1500],
        [
          "n6",
          "US",
          "AP",
          "Federal Reserve holds rates steady for a second month",
          40,
        ],
        ["n7", "US", "Reuters", "Storm season eases along the Gulf coast", 130],
        ["n8", "US", "AP", "Rail strike averted after overnight talks", 260],
        [
          "n9",
          "SG",
          "The Straits Times",
          "MRT line extension opens to commuters",
          55,
        ],
        ["n10", "SG", "CNA", "Hawker centres get a new food waste scheme", 180],
        [
          "n11",
          "SG",
          "The Straits Times",
          "Changi passenger numbers pass pre-2020 peak",
          420,
        ],
      ];
      return Response.json({
        data: [
          ...rows.map(([id, cc, pub, headline, mins]) => ({
            _id: id,
            headline,
            datePublished: at(mins),
            bundu: { countryCode: cc },
            publisher: { name: pub },
          })),
          { _id: "../x", headline: "dropped: unsafe id", datePublished: at(5) },
        ],
        count: rows.length + 1,
      });
    }
    return Response.json({ detail: "Not found" }, { status: 404 });
  },
};
