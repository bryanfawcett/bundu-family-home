# Local Mzizi components (to upstream)

The Mzizi registry has no Astro or Rust component for these yet (listed in
the P2 pull request). They are built here to the registry's node rules
(`mzizi:scaffold-component`) so they can move upstream as they are: one
file per component, in the directory its node names, `data-slot` and
`data-portal` on the root, semantic tokens only, no inline style, no
script of their own (the page's one island script drives them through
`data-*` attributes).

| Node | Component          | What it is                                                         |
| ---- | ------------------ | ------------------------------------------------------------------ |
| N2   | `pill-button`      | The app's one button: the app recipe, pill, forwards `data-*`/aria |
| N2   | `weather-icon`     | The missing glyphs: rain, storm, fog, snow, wind, trends, more     |
| N3   | `condition-icon`   | A condition glyph chosen by CSS from `data-group` / `data-day`     |
| N3   | `wall-clock`       | A clock and date that always fit their column                      |
| N3   | `weather-now`      | Current conditions, at reading distance                            |
| N3   | `hour-strip`       | The next hours, in the location's own time zone                    |
| N3   | `weather-outlook`  | Five days with range bars, and the air quality                     |
| N3   | `sky-backdrop`     | The condition and day/night plate behind the wall                  |
| N3   | `news-rotator`     | Three to five headlines, rotating by region, with its label        |
| N3   | `market-ticker`    | Stocks, rates and metals, change written out                       |
| N7   | `place-search`     | Place search through the BFF, shared by the wall and the dashboard |
| N7   | `account-chip`     | The signed-in person, filled by the server (no build-time text)    |
| N7   | `signage-settings` | The wall's settings sheet, a native `<dialog>`                     |

List rows (place-search results, the account menu) stay on
`@bundu/ui/app/Button.astro` with its small corners: they are rows in a
list, not buttons standing alone, so they are not pills.
