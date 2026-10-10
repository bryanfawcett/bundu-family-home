//! The markets ticker: stock quotes in the household's currency, exchange
//! rates, and gold and silver.
//!
//! The legacy app called Yahoo Finance, Polygon and Frankfurter from its
//! own server routes (`app/api/signage/stocks`, `app/api/signage/rates`).
//! Here they come from the Nyuchi internal API only (api.nyuchi.com, the
//! market-data gap G5 in nyuchi/api-gateway#284), so no provider key and no
//! provider call is ever in this app, its Worker or the browser.
//!
//! The contract the BFF reads (proposed for G5):
//!
//! ```text
//! GET /v1/markets/quotes?symbols=AAPL,MSFT&currency=SGD
//!   {"data": [{"symbol", "name"?, "price", "currency", "changePercent"?, "asOf"?}], "asOf"?}
//! GET /v1/markets/fx?base=USD&symbols=SGD,CNY,ZWG,XAU,XAG
//!   {"base": "USD", "data": [{"symbol", "rate", "changePercent"?}], "asOf"?}
//! ```
//!
//! `rate` is units of `symbol` per one `base` (ISO 4217; XAU and XAG are
//! troy ounces). A quote carries the currency it is priced in, and the
//! ticker shows that currency: a price is never relabelled.

use serde_json::{Value, json};

/// The symbols the ticker shows unless the request names its own (the
/// legacy app's defaults).
pub const DEFAULT_SYMBOLS: [&str; 5] = ["AAPL", "MSFT", "GOOG", "AMZN", "TSLA"];
/// At most this many symbols per request.
pub const MAX_SYMBOLS: usize = 10;
/// The rates the ticker shows against the US dollar: the legacy app's
/// Singapore dollar, Chinese yuan and Zimbabwe Gold, then gold and silver.
pub const FX_SYMBOLS: [&str; 5] = ["SGD", "CNY", "ZWG", "XAU", "XAG"];

/// The currency a household in `country` reads prices in. Unknown → USD.
pub fn currency_for(country: Option<&str>) -> &'static str {
    match country.unwrap_or("") {
        "SG" => "SGD",
        "ZA" | "LS" | "NA" | "SZ" => "ZAR",
        "GB" => "GBP",
        "AT" | "BE" | "DE" | "ES" | "FI" | "FR" | "GR" | "IE" | "IT" | "NL" | "PT" => "EUR",
        "CN" => "CNY",
        "KE" => "KES",
        "NG" => "NGN",
        "BW" => "BWP",
        "ZM" => "ZMW",
        "MZ" => "MZN",
        "AU" => "AUD",
        "CA" => "CAD",
        "JP" => "JPY",
        "IN" => "INR",
        // Zimbabwe prices in US dollars day to day; so does the US.
        _ => "USD",
    }
}

/// A currency code from a query (ISO 4217: three letters), upper-cased.
pub fn currency_code(raw: &str) -> Option<String> {
    let c = raw.trim().to_ascii_uppercase();
    (c.len() == 3 && c.bytes().all(|b| b.is_ascii_uppercase())).then_some(c)
}

/// Ticker symbols from a query: comma-separated, each 1 to 12 of A-Z, 0-9,
/// `.`, `-`, `=` or `^`. `Err` names what is wrong; an empty query is the
/// defaults.
pub fn symbols(raw: Option<&str>) -> Result<Vec<String>, &'static str> {
    let Some(raw) = raw.map(str::trim).filter(|r| !r.is_empty()) else {
        return Ok(DEFAULT_SYMBOLS.iter().map(|s| s.to_string()).collect());
    };
    let list: Vec<String> = raw
        .split(',')
        .map(|s| s.trim().to_ascii_uppercase())
        .filter(|s| !s.is_empty())
        .collect();
    if list.is_empty() || list.len() > MAX_SYMBOLS {
        return Err("Send between 1 and 10 `symbols`.");
    }
    let ok = |s: &String| {
        s.len() <= 12
            && s.bytes()
                .all(|b| b.is_ascii_uppercase() || b.is_ascii_digit() || b".-=^".contains(&b))
    };
    if !list.iter().all(ok) {
        return Err("A symbol has characters a ticker never has.");
    }
    Ok(list)
}

fn num(v: &Value) -> Option<f64> {
    v.as_f64()
        .or_else(|| v.as_str().and_then(|s| s.trim().parse().ok()))
        .filter(|x| x.is_finite())
}

fn change(row: &Value) -> Option<f64> {
    num(&row["changePercent"]).or_else(|| num(&row["change_percent"]))
}

/// A change in per cent, written out: the sign and the word, never colour
/// alone.
fn change_block(pct: Option<f64>) -> Value {
    match pct {
        None => json!({ "direction": null, "text": null, "spoken": null }),
        Some(p) => {
            let r = (p * 10.0).round() / 10.0;
            let (dir, sign, word) = if r > 0.0 {
                ("up", "+", "up")
            } else if r < 0.0 {
                ("down", "−", "down")
            } else {
                ("flat", "", "unchanged")
            };
            let mag = format!("{:.1}%", r.abs());
            json!({
                "direction": dir,
                "text": if dir == "flat" { "0.0%".to_string() } else { format!("{sign}{mag}") },
                "spoken": if dir == "flat" { word.to_string() } else { format!("{word} {mag}") },
            })
        }
    }
}

/// Grouped thousands, with `dp` decimals: `2410.5, 0` → `2,411`.
pub fn grouped(x: f64, dp: usize) -> String {
    // Half away from zero, as people round (the formatter rounds to even).
    let scale = 10f64.powi(dp as i32);
    let s = format!("{:.*}", dp, (x.abs() * scale).round() / scale);
    let (int, frac) = s
        .split_once('.')
        .map_or((s.as_str(), None), |(a, b)| (a, Some(b)));
    let mut out = String::new();
    for (i, c) in int.chars().enumerate() {
        if i > 0 && (int.len() - i) % 3 == 0 {
            out.push(',');
        }
        out.push(c);
    }
    if let Some(f) = frac {
        out.push('.');
        out.push_str(f);
    }
    if x < 0.0 { format!("−{out}") } else { out }
}

fn as_of(body: &Value) -> Option<String> {
    body["asOf"]
        .as_str()
        .or_else(|| body["as_of"].as_str())
        .map(|s| s.chars().take(40).collect())
}

/// `GET /v1/markets/quotes` → the ticker's stocks.
pub fn quotes(body: &Value) -> Option<Value> {
    let rows = body["data"].as_array()?;
    let items: Vec<Value> = rows
        .iter()
        .filter_map(|r| {
            let symbol = r["symbol"].as_str()?.trim();
            if symbol.is_empty() || symbol.len() > 12 {
                return None;
            }
            let price = num(&r["price"])?;
            let currency = r["currency"].as_str().and_then(currency_code)?;
            Some(json!({
                "symbol": symbol,
                "name": r["name"].as_str().map(|n| n.chars().take(60).collect::<String>()),
                "currency": currency,
                "price": (price * 100.0).round() / 100.0,
                "price_text": format!("{currency} {}", grouped(price, 2)),
                "change": change_block(change(r)),
            }))
        })
        .take(MAX_SYMBOLS)
        .collect();
    if items.is_empty() {
        return None;
    }
    Some(json!({ "items": items, "as_of": as_of(body) }))
}

/// `GET /v1/markets/fx` → the ticker's rates and metals.
pub fn rates(body: &Value) -> Option<Value> {
    let base = body["base"].as_str().and_then(currency_code)?;
    let rows = body["data"].as_array()?;
    let items: Vec<Value> = rows
        .iter()
        .filter_map(|r| {
            let symbol = r["symbol"].as_str().and_then(currency_code)?;
            let rate = num(&r["rate"]).filter(|x| *x > 0.0)?;
            let metal = match symbol.as_str() {
                "XAU" => Some("Gold"),
                "XAG" => Some("Silver"),
                _ => None,
            };
            // A metal reads as its price per troy ounce in the base; a
            // currency as one base unit in that currency.
            let (label, value_text, kind) = match metal {
                Some(m) => (
                    m.to_string(),
                    {
                        // Gold reads in whole dollars; silver keeps cents,
                        // so its daily move shows in the price as well.
                        let price = 1.0 / rate;
                        format!(
                            "{base} {} /oz",
                            grouped(price, if price >= 100.0 { 0 } else { 2 })
                        )
                    },
                    "metal",
                ),
                None => (
                    format!("{base}/{symbol}"),
                    grouped(rate, if rate >= 10.0 { 2 } else { 4 }),
                    "currency",
                ),
            };
            // A metal's change is quoted on its price, which moves the other
            // way to its rate: the API sends the price's change.
            Some(json!({
                "symbol": symbol,
                "label": label,
                "kind": kind,
                "value_text": value_text,
                "change": change_block(change(r)),
            }))
        })
        .collect();
    if items.is_empty() {
        return None;
    }
    Some(json!({ "base": base, "items": items, "as_of": as_of(body) }))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn currencies_by_country() {
        assert_eq!(currency_for(Some("SG")), "SGD");
        assert_eq!(currency_for(Some("ZW")), "USD");
        assert_eq!(currency_for(Some("DE")), "EUR");
        assert_eq!(currency_for(None), "USD");
        assert_eq!(currency_code(" sgd ").as_deref(), Some("SGD"));
        for bad in ["SG", "SGDX", "S1D", ""] {
            assert_eq!(currency_code(bad), None, "{bad}");
        }
    }

    #[test]
    fn symbol_lists() {
        assert_eq!(symbols(None).unwrap(), DEFAULT_SYMBOLS);
        assert_eq!(symbols(Some(" ")).unwrap(), DEFAULT_SYMBOLS);
        assert_eq!(
            symbols(Some("aapl, brk.b,GC=F,^GSPC")).unwrap(),
            ["AAPL", "BRK.B", "GC=F", "^GSPC"]
        );
        assert!(symbols(Some("A,B,C,D,E,F,G,H,I,J,K")).is_err());
        assert!(symbols(Some("AAPL;DROP")).is_err());
        assert!(symbols(Some("<script>")).is_err());
        assert!(symbols(Some(",,")).is_err());
    }

    #[test]
    fn grouping() {
        assert_eq!(grouped(2410.5, 0), "2,411");
        assert_eq!(grouped(1234567.891, 2), "1,234,567.89");
        assert_eq!(grouped(0.775, 4), "0.7750");
        assert_eq!(grouped(-12.0, 1), "−12.0");
        assert_eq!(grouped(999.0, 0), "999");
    }

    #[test]
    fn quotes_keep_their_own_currency() {
        let v = quotes(&json!({"data": [
            {"symbol": "AAPL", "name": "Apple", "price": 301.204, "currency": "SGD", "changePercent": 1.24},
            {"symbol": "MSFT", "price": "512", "currency": "usd", "change_percent": -0.04},
            {"symbol": "TSLA", "price": 250, "currency": "USD", "changePercent": -2.06},
            {"symbol": "BAD", "price": 1},
            {"symbol": "", "price": 1, "currency": "USD"},
        ], "asOf": "2026-10-09T13:30:00Z"}))
        .unwrap();
        let i = v["items"].as_array().unwrap();
        assert_eq!(i.len(), 3, "a quote without a currency is never shown");
        assert_eq!(i[0]["price_text"], "SGD 301.20");
        assert_eq!(i[0]["change"]["text"], "+1.2%");
        assert_eq!(i[0]["change"]["spoken"], "up 1.2%");
        assert_eq!(i[1]["price_text"], "USD 512.00");
        assert_eq!(i[1]["change"]["direction"], "flat");
        assert_eq!(i[2]["change"]["text"], "−2.1%");
        assert_eq!(v["as_of"], "2026-10-09T13:30:00Z");
        assert_eq!(quotes(&json!({"data": []})), None);
        assert_eq!(quotes(&json!({"detail": "Not found"})), None);
    }

    #[test]
    fn rates_and_metals() {
        let v = rates(&json!({"base": "USD", "data": [
            {"symbol": "SGD", "rate": 1.2903, "changePercent": 0.1},
            {"symbol": "ZWG", "rate": 26.8},
            {"symbol": "XAU", "rate": 0.000415, "changePercent": 0.6},
            {"symbol": "XAG", "rate": 0.0333},
            {"symbol": "JPY", "rate": 149.123},
            {"symbol": "BAD", "rate": 0},
        ]}))
        .unwrap();
        let i = v["items"].as_array().unwrap();
        assert_eq!(i.len(), 5);
        assert_eq!(i[0]["label"], "USD/SGD");
        assert_eq!(i[0]["value_text"], "1.2903");
        assert_eq!(i[1]["value_text"], "26.80");
        assert_eq!(i[1]["change"]["direction"], Value::Null);
        assert_eq!(i[2]["label"], "Gold");
        assert_eq!(i[2]["value_text"], "USD 2,410 /oz");
        assert_eq!(i[3]["value_text"], "USD 30.03 /oz");
        assert_eq!(i[4]["value_text"], "149.12");
        assert_eq!(rates(&json!({"data": []})), None);
        assert_eq!(rates(&json!({"base": "USD", "data": []})), None);
    }
}
