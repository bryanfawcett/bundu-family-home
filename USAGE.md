# Mukoko Home - Usage Guide

This codebase is legacy and is being rebuilt
([#24](https://github.com/mukoko-dev/mukoko-home/issues/24)). Sign-in, the
portfolio, device pairing and AI move to Mukoko (WorkOS, Shamwari) in the
rebuild. What remains here is the signage display.

## Signage display

Open `/signage` in the TV or display browser (`http://localhost:3073/signage`
in dev, `https://home.mukoko.com/signage` in production). No account or pairing
is needed; settings are kept in the display's browser storage.

Widgets:

- Clock
- Weather (Mukoko Weather, over a private Worker link)
- Stock ticker (symbols from `SIGNAGE_STOCK_SYMBOLS`, or the defaults)
- Exchange rates
- News headlines

Keyboard shortcuts on the display:

```
F    Fullscreen
S    Settings (widgets, weather location, clock format)
Esc  Close settings
```

`/dashboard`, `/settings`, `/setup` and the pairing and portfolio help pages
show a "being rebuilt" page.

## Environment variables

None are required to build or run. See `.env.example` for the names.

`CRON_SECRET` is required for the price cron: `/api/cron/prices` and
`/api/prices/fetch` return 401 when it is unset, and expect
`Authorization: Bearer <CRON_SECRET>`. The cron also skips (with a log line)
when Supabase is not configured.

## Troubleshooting

### Styling not loading

```
Problem: Page shows no colors/gradients
Solution:
1. Clear .next cache: rm -rf .next
2. Restart dev server: pnpm dev
3. Hard refresh browser: Cmd+Shift+R
```

### Stock prices not showing

```
Problem: The stock ticker is empty
Solution:
1. Yahoo Finance is the default source; check network connectivity
2. If NEXT_PUBLIC_POLYGON_API_KEY is set, check it is valid
```

## Support

- Help Center: <https://home.mukoko.com/help>
- Support: <https://home.mukoko.com/support>
