// A stand-in for the Nyuchi internal API (api.nyuchi.com), for the e2e
// tests only: the public news list, the RFC 8693 token exchange and the
// person ensure. It records what it was sent (never real credentials: the
// suite makes random ones) so the tests can check the BFF called it the
// way super-app-web does. Modes: ok, fail (503), slow (8 s), noperson (the
// first exchange answers 404 person_not_found), refuse (the news list
// answers 401 to a person token), slowexchange (the exchange takes 8 s).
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
    if (u.pathname === "/v1/news/articles") {
      if (mode === "refuse" && req.headers.get("authorization")) {
        return Response.json({ detail: "Invalid token" }, { status: 401 });
      }
      const now = Date.now();
      const at = (mins) =>
        new Date(now - mins * 60_000).toISOString().slice(0, 19);
      return Response.json({
        data: [
          {
            _id: "n1",
            headline: "Early rains reach Mashonaland East",
            datePublished: at(25),
          },
          {
            _id: "n2",
            headline: "Harare water supply returns to Avondale",
            datePublished: at(90),
          },
          {
            _id: "n3",
            headline: "Victoria Falls visitor numbers up this season",
            datePublished: at(200),
          },
          {
            _id: "n4",
            headline: "<script>alert(1)</script> is shown as text",
            datePublished: at(300),
          },
          { _id: "../x", headline: "dropped: unsafe id", datePublished: at(5) },
          {
            _id: "n5",
            headline: "Tobacco auction floors open early",
            datePublished: at(1500),
          },
        ],
        count: 6,
      });
    }
    return Response.json({ detail: "Not found" }, { status: 404 });
  },
};
