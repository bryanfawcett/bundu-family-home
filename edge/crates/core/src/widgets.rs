//! What each read-only widget shows, shaped from its backend's answer.
//!
//! The browser gets small, display-ready JSON: the numbers rounded, the
//! times already on the location's clock, the condition already named. The
//! island script only places text; it never parses a weather payload.
//!
//! Every function takes the backend's body and returns `None` when the
//! body is not usable, so the route answers `degraded` instead of showing
//! something wrong.

use crate::location::Point;
use crate::time::{self, Offset, Zone};
use serde_json::{Map, Value, json};

/// WMO 4677 weather code → a short label and a visual group.
pub fn condition(code: i64) -> (&'static str, &'static str) {
    match code {
        0 => ("Clear", "clear"),
        1 => ("Mostly clear", "clear"),
        2 => ("Partly cloudy", "cloudy"),
        3 => ("Overcast", "cloudy"),
        45 | 48 => ("Fog", "fog"),
        51 | 53 | 55 | 56 | 57 => ("Drizzle", "rain"),
        61 | 80 => ("Light rain", "rain"),
        63 | 81 => ("Rain", "rain"),
        65 | 82 => ("Heavy rain", "rain"),
        66 | 67 => ("Freezing rain", "rain"),
        71 | 73 | 75 | 77 | 85 | 86 => ("Snow", "snow"),
        95 => ("Thunderstorm", "storm"),
        96 | 99 => ("Thunderstorm with hail", "storm"),
        _ => ("Unknown", "cloudy"),
    }
}

/// The WHO UV index band, in words.
pub fn uv_words(uv: f64) -> &'static str {
    match uv {
        x if x < 3.0 => "Low",
        x if x < 6.0 => "Moderate",
        x if x < 8.0 => "High",
        x if x < 11.0 => "Very high",
        _ => "Extreme",
    }
}

/// Degrees → one of 8 compass points.
pub fn compass(deg: f64) -> &'static str {
    const P: [&str; 8] = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"];
    P[((deg.rem_euclid(360.0) + 22.5) / 45.0) as usize % 8]
}

fn num(v: &Value) -> Option<f64> {
    v.as_f64()
        .or_else(|| v.as_str().and_then(|s| s.trim().parse().ok()))
        .filter(|x| x.is_finite())
}

fn round(v: Option<f64>) -> Value {
    v.map_or(Value::Null, |x| json!(x.round() as i64))
}

fn round1(v: Option<f64>) -> Value {
    v.map_or(Value::Null, |x| json!((x * 10.0).round() / 10.0))
}

fn at<'a>(block: &'a Value, key: &str, i: usize) -> &'a Value {
    block[key].get(i).unwrap_or(&Value::Null)
}

/// The time block every weather answer carries: which offset its times use.
pub fn time_block(o: Offset) -> Value {
    json!({
        "utc_offset_seconds": o.seconds,
        "label": time::offset_label(o.seconds),
        "source": o.source.as_str(),
        "approximate": matches!(o.source, time::OffsetSource::Longitude),
    })
}

pub fn location_block(p: &Point) -> Value {
    json!({
        "lat": p.lat,
        "lon": p.lon,
        "source": p.source.as_str(),
        "city": p.city,
    })
}

/// The offset for a weather payload at `p`.
pub fn offset_for(body: &Value, p: &Point, zone: Option<&dyn Zone>, now: i64) -> Offset {
    time::choose_offset(body["utc_offset_seconds"].as_i64(), zone, p.lon, now)
}

/// How many hours the current-conditions answer carries: the wall's strip.
pub const NEXT_HOURS: usize = 8;
/// How many hours the weather page's strip shows.
pub const DAY_HOURS: usize = 24;

/// The sky family a condition and day or night belong to: the key the
/// ambient plate is tinted by (mukoko-weather's plate families).
pub fn sky(group: &str, is_day: Option<bool>) -> &'static str {
    let day = is_day != Some(false);
    match (group, day) {
        ("clear", true) => "clear-day",
        ("clear", false) => "clear-night",
        ("cloudy", true) => "cloudy-day",
        ("cloudy", false) => "cloudy-night",
        ("fog", _) => "fog",
        ("rain", _) => "rain",
        ("snow", _) => "snow",
        ("storm", _) => "storm",
        (_, true) => "cloudy-day",
        (_, false) => "cloudy-night",
    }
}

/// `GET /v1/weather` (full WeatherData) → the current-conditions widget:
/// now, today's high and low with sunrise and sunset, and the next hours.
pub fn current(body: &Value, provider: Option<&str>, o: Offset, now: i64) -> Option<Value> {
    current_hours(body, provider, o, now, NEXT_HOURS)
}

/// `GET /v1/weather` → the weather page's hourly strip: the next 24 hours
/// from now, on the location's clock, with today's sunrise and sunset.
pub fn hourly(body: &Value, o: Offset, now: i64) -> Option<Value> {
    let v = current_hours(body, None, o, now, DAY_HOURS)?;
    let hours = v["next_hours"].clone();
    if hours.as_array().is_none_or(Vec::is_empty) {
        return None;
    }
    Some(json!({
        "hours": hours,
        "sunrise": v["today"]["sunrise"],
        "sunset": v["today"]["sunset"],
        "uv_index": v["uv_index"],
    }))
}

fn current_hours(
    body: &Value,
    provider: Option<&str>,
    o: Offset,
    now: i64,
    hours: usize,
) -> Option<Value> {
    let c = &body["current"];
    let temp = num(&c["temperature_2m"])?;
    let code = num(&c["weather_code"]).map(|x| x as i64).unwrap_or(-1);
    let (label, group) = condition(code);
    let daily = &body["daily"];
    let hourly = &body["hourly"];

    // Today is the first daily row on the location's date (Tomorrow.io may
    // start its days the evening before, in UTC).
    let today = time::date_of(now + i64::from(o.seconds));
    let days = daily["time"].as_array().map_or(0, Vec::len);
    // No row for today (a stale payload, or one a day off): today's
    // figures are left empty rather than showing another day's as today's.
    let di = (0..days).find(|&i| {
        at(daily, "time", i)
            .as_str()
            .and_then(|t| time::wall_seconds(t, o.seconds, false))
            .map(|w| time::date_of(w + 6 * 3_600) == today || time::date_of(w) == today)
            .unwrap_or(false)
    });
    let day = |key: &str| di.map_or(&Value::Null, |i| at(daily, key, i));
    // Today's sunrise and sunset as seconds into the local day, to tell an
    // hour's day from its night when the payload has no hourly `is_day`.
    let second_of_day = |v: &Value| {
        v.as_str()
            .and_then(|t| time::wall_seconds(t, o.seconds, false))
            .map(|w| w.rem_euclid(86_400))
    };
    let (rise, set) = (second_of_day(day("sunrise")), second_of_day(day("sunset")));
    let clock = |v: &Value| v.as_str().and_then(|t| time::clock(t, o.seconds));

    // The next `hours` hours from now, the current hour first.
    let mut next = Vec::new();
    if let Some(times) = hourly["time"].as_array() {
        for (i, t) in times.iter().enumerate() {
            let Some(unix) = t
                .as_str()
                .and_then(|s| time::unix_seconds(s, o.seconds, false))
            else {
                continue;
            };
            if unix + 3_600 <= now {
                continue;
            }
            let hc = num(at(hourly, "weather_code", i))
                .map(|x| x as i64)
                .unwrap_or(-1);
            let (hl, hg) = condition(hc);
            let hour_is_day = num(at(hourly, "is_day", i)).map(|x| x >= 1.0).or_else(|| {
                let w = time::wall_seconds(t.as_str()?, o.seconds, false)?.rem_euclid(86_400);
                Some(w >= rise? && w < set?)
            });
            next.push(json!({
                "time": clock(t),
                "is_day": hour_is_day,
                "temperature_c": round(num(at(hourly, "temperature_2m", i))),
                "label": hl,
                "group": hg,
                "precipitation_probability": round(num(at(hourly, "precipitation_probability", i))),
            }));
            if next.len() == hours {
                break;
            }
        }
    }

    let is_day = num(&c["is_day"]).map(|x| x >= 1.0);
    let wind = num(&c["wind_speed_10m"]);
    let dir = num(&c["wind_direction_10m"]);
    let estimate = provider == Some("fallback");
    Some(json!({
        "observed": c["time"].as_str().and_then(|t| time::clock(t, o.seconds)),
        "temperature_c": round(Some(temp)),
        "feels_like_c": round(num(&c["apparent_temperature"])),
        "condition": { "code": code, "label": label, "group": group },
        "is_day": is_day,
        "humidity_pct": round(num(&c["relative_humidity_2m"])),
        "wind_kph": round(wind),
        "wind_from": dir.map(compass),
        "uv_index": round1(num(&c["uv_index"])),
        "uv_label": num(&c["uv_index"]).map(uv_words),
        "today": {
            "high_c": round(num(day("temperature_2m_max"))),
            "low_c": round(num(day("temperature_2m_min"))),
            "sunrise": clock(day("sunrise")),
            "sunset": clock(day("sunset")),
        },
        "next_hours": next,
        "sky": sky(group, is_day),
        "provider": if estimate { "estimate" } else { provider.unwrap_or("unknown") },
        "estimate": estimate,
    }))
}

/// How many days the forecast shows unless asked (`?days=`, 1 to 7).
pub const FORECAST_DAYS: usize = 5;

/// `GET /v1/forecast` (the daily contract) → the forecast widget.
pub fn forecast(body: &Value, o: Offset, now: i64) -> Option<Value> {
    forecast_days(body, o, now, FORECAST_DAYS)
}

/// [`forecast`], `n` days from today.
pub fn forecast_days(body: &Value, o: Offset, now: i64, n: usize) -> Option<Value> {
    let rows = body["data"].as_array()?;
    let today = time::date_of(now + i64::from(o.seconds));
    let tomorrow = time::date_of(now + i64::from(o.seconds) + 86_400);
    let days: Vec<Value> = rows
        .iter()
        .filter_map(|r| {
            let date = r["date"].as_str()?;
            let weekday = time::weekday(date)?;
            if date < today.as_str() {
                return None;
            }
            let code = num(&r["weather_code"]).map(|x| x as i64).unwrap_or(-1);
            let (label, group) = condition(code);
            let name = if date == today {
                "Today"
            } else if date == tomorrow {
                "Tomorrow"
            } else {
                weekday
            };
            Some(json!({
                "date": date,
                "day": name,
                "weekday": weekday,
                "high_c": round(num(&r["high"])),
                "low_c": round(num(&r["low"])),
                "label": label,
                "group": group,
                "precipitation_probability": round(num(&r["precipitation_probability"])),
            }))
        })
        .take(n)
        .collect();
    let days = with_ranges(days);
    if days.is_empty() {
        return None;
    }
    Some(json!({
        "days": days,
        "provider": body["source"].as_str().unwrap_or("unknown"),
        "attribution": body["attribution"].as_str(),
        "place": body["location"]["name"].as_str(),
    }))
}

/// How many steps a forecast range bar has: its grid lines are 1 to
/// `RANGE_STEPS + 1`, so CSS draws it from attributes, never a style.
pub const RANGE_STEPS: i64 = 20;

/// Each day's low-to-high span on the shown days' own scale, as grid lines
/// (`range_from` < `range_to`, both 1 to 21), like a weather app's bars.
fn with_ranges(mut days: Vec<Value>) -> Vec<Value> {
    let lows: Vec<f64> = days.iter().filter_map(|d| d["low_c"].as_f64()).collect();
    let highs: Vec<f64> = days.iter().filter_map(|d| d["high_c"].as_f64()).collect();
    let (Some(min), Some(max)) = (
        lows.iter().chain(&highs).copied().reduce(f64::min),
        lows.iter().chain(&highs).copied().reduce(f64::max),
    ) else {
        return days;
    };
    let span = (max - min).max(1.0);
    let line = |t: f64| 1 + (((t - min) / span) * RANGE_STEPS as f64).round() as i64;
    for d in &mut days {
        if let (Some(lo), Some(hi)) = (d["low_c"].as_f64(), d["high_c"].as_f64()) {
            let from = line(lo.min(hi)).clamp(1, RANGE_STEPS);
            let to = line(lo.max(hi)).clamp(from + 1, RANGE_STEPS + 1);
            d["range_from"] = json!(from);
            d["range_to"] = json!(to);
        }
    }
    days
}

/// The EPA category's words and the advice line for it.
pub fn aqi_words(level: &str) -> Option<(&'static str, &'static str)> {
    Some(match level {
        "good" => ("Good", "Air quality is fine for everyone."),
        "moderate" => ("Moderate", "Fine for most people."),
        "unhealthy_sensitive" => (
            "Unhealthy for sensitive groups",
            "Children, older people and anyone with asthma: take it easy outdoors.",
        ),
        "unhealthy" => (
            "Unhealthy",
            "Everyone: cut down on long or hard effort outdoors.",
        ),
        "very_unhealthy" => ("Very unhealthy", "Everyone: avoid hard effort outdoors."),
        "hazardous" => ("Hazardous", "Everyone: stay indoors if you can."),
        _ => return None,
    })
}

fn pollutant_name(key: &str) -> &str {
    match key {
        "pm2_5" | "pm25" => "PM2.5",
        "pm10" => "PM10",
        "o3" | "ozone" => "Ozone",
        "no2" => "NO₂",
        "so2" => "SO₂",
        "co" => "CO",
        "nh3" => "NH₃",
        other => other,
    }
}

/// `GET /v1/air-quality` → the air-quality widget.
pub fn air_quality(body: &Value, o: Offset) -> Option<Value> {
    let aqi = num(&body["aqi"])?;
    let level = body["level"].as_str()?;
    let (words, advice) = aqi_words(level)?;
    let fetched = body["fetchedAt"]
        .as_str()
        .or_else(|| body["fetched_at"].as_str())
        .and_then(|t| time::clock(t, o.seconds));
    Some(json!({
        "aqi": aqi.round() as i64,
        "level": level,
        "label": words,
        "advice": advice,
        // Out of 500, for the meter.
        "percent": ((aqi / 500.0) * 100.0).clamp(0.0, 100.0).round() as i64,
        "dominant": body["dominantPollutant"].as_str().map(pollutant_name),
        "observed": fetched,
    }))
}

/// A news article id that is safe in a URL path.
fn safe_id(id: &str) -> bool {
    !id.is_empty()
        && id.len() <= 64
        && id
            .bytes()
            .all(|b| b.is_ascii_alphanumeric() || b"-_".contains(&b))
}

fn first_text<'a>(v: &'a Value, keys: &[&str]) -> Option<&'a str> {
    keys.iter().find_map(|k| {
        v.get(*k)
            .and_then(Value::as_str)
            .map(str::trim)
            .filter(|s| !s.is_empty())
    })
}

/// How many headlines the dashboard's widget shows.
pub const NEWS_LIMIT: usize = 6;
/// How many headlines a signage region shows (3 to 5, owner, P2).
pub const REGION_HEADLINES: usize = 5;
/// How many articles the BFF reads, so each region has a chance of five.
pub const NEWS_FETCH: usize = 60;

/// The regions the signage rotates through, in order, with their names.
/// The Nyuchi API has no region filter yet (api-gateway#284, G8), so the
/// BFF groups the latest articles by each article's own country.
pub const NEWS_REGIONS: [(&str, &str); 3] = [
    ("ZW", "Zimbabwe"),
    ("US", "United States"),
    ("SG", "Singapore"),
];

/// An article's country (ISO 3166-1 alpha-2), from the platform's
/// `bundu.countryCode` or the Schema.org location fields.
fn article_country(a: &Value) -> Option<String> {
    let raw = a["bundu"]["countryCode"]
        .as_str()
        .or_else(|| a["countryCode"].as_str())
        .or_else(|| a["country"].as_str())
        .or_else(|| a["contentLocation"]["address"]["addressCountry"].as_str())?;
    crate::location::country_code(Some(raw))
}

/// `GET /v1/news/articles` → the headlines. Each links to the article on
/// news.mukoko.com; times are on the location's clock (the Nyuchi API
/// writes UTC, with or without a zone).
///
/// `articles` is the latest few, for the dashboard. `regions` is the
/// signage's rotation: Zimbabwe, the United States and Singapore, each with
/// up to five headlines and only when it has one. When no article says
/// where it is from, one group, "Mukoko News", rather than a region label
/// the articles do not support.
pub fn news(body: &Value, o: Offset, now: i64) -> Option<Value> {
    let rows = body["data"].as_array().or_else(|| body.as_array())?;
    let shaped: Vec<(Option<String>, Value)> = rows
        .iter()
        .filter_map(|a| {
            let id = first_text(a, &["_id", "id"]).filter(|i| safe_id(i))?;
            let headline: String = first_text(a, &["headline", "title"])?
                .chars()
                .take(160)
                .collect();
            let published = first_text(a, &["datePublished", "date_published"]);
            let unix = published.and_then(|p| time::unix_seconds(p, 0, true));
            let ago = unix.map(|t| {
                let mins = (now - t).max(0) / 60;
                match mins {
                    0 => "Just now".to_string(),
                    1..=59 => format!("{mins} min ago"),
                    60..=1439 => format!("{} h ago", mins / 60),
                    _ => format!("{} d ago", mins / 1_440),
                }
            });
            let source = a["publisher"]["name"]
                .as_str()
                .or_else(|| a["mediaOrganizationName"].as_str())
                .map(str::trim)
                .filter(|s| !s.is_empty())
                .map(|s| s.chars().take(60).collect::<String>());
            let mut m = Map::new();
            m.insert("id".into(), json!(id));
            m.insert("headline".into(), json!(headline));
            m.insert(
                "url".into(),
                json!(format!("https://news.mukoko.com/article/{id}")),
            );
            m.insert(
                "published".into(),
                unix.map_or(Value::Null, |t| json!(time::iso_instant(t))),
            );
            m.insert(
                "published_local".into(),
                unix.map_or(Value::Null, |t| {
                    let w = t + i64::from(o.seconds);
                    let s = w.rem_euclid(86_400);
                    json!(format!("{:02}:{:02}", s / 3_600, s % 3_600 / 60))
                }),
            );
            m.insert("ago".into(), ago.map_or(Value::Null, Value::from));
            m.insert("source".into(), source.map_or(Value::Null, Value::from));
            Some((article_country(a), Value::Object(m)))
        })
        .collect();
    let articles: Vec<&Value> = shaped.iter().map(|(_, a)| a).take(NEWS_LIMIT).collect();
    let mut regions: Vec<Value> = NEWS_REGIONS
        .iter()
        .filter_map(|(code, label)| {
            let items: Vec<&Value> = shaped
                .iter()
                .filter(|(c, _)| c.as_deref() == Some(*code))
                .map(|(_, a)| a)
                .take(REGION_HEADLINES)
                .collect();
            (!items.is_empty()).then(|| json!({ "code": code, "label": label, "articles": items }))
        })
        .collect();
    if regions.is_empty() && !shaped.is_empty() {
        let items: Vec<&Value> = shaped
            .iter()
            .map(|(_, a)| a)
            .take(REGION_HEADLINES)
            .collect();
        regions.push(json!({ "code": null, "label": "Mukoko News", "articles": items }));
    }
    Some(json!({ "articles": articles, "regions": regions }))
}

/// The full mukoko weather page for a place, from its slug, when the slug
/// is one a URL path can carry as it is (`{name}--{geohash}` and seed slugs).
fn weather_url(place: &Value) -> Value {
    let slug = place["slug"].as_str().unwrap_or("");
    let ok = !slug.is_empty()
        && slug.len() <= 100
        && slug
            .bytes()
            .all(|b| b.is_ascii_lowercase() || b.is_ascii_digit() || b == b'-');
    if ok {
        json!(format!("https://weather.mukoko.com/{slug}"))
    } else {
        Value::Null
    }
}

/// `GET /v1/geo?lat=&lon=` (mukoko-weather-places, through
/// mukoko-weather-api) → the name of a point: the nearest known place
/// within 150 km. `None` when the backend names nothing.
pub fn place_name(body: &Value) -> Option<Value> {
    let n = &body["nearest"];
    let name = first_text(n, &["name"])?;
    Some(json!({
        "name": name.chars().take(80).collect::<String>(),
        "province": first_text(n, &["province"]),
        "country": crate::location::country_code(n["country"].as_str()),
        "weather_url": weather_url(n),
    }))
}

/// `GET /v1/search?q=` → the places a person can pick for the signage's
/// manual location: up to five, each with its point.
pub fn places(body: &Value) -> Option<Value> {
    let rows = body["locations"].as_array()?;
    let found: Vec<Value> = rows
        .iter()
        .filter_map(|r| {
            let name = first_text(r, &["name"])?;
            let (lat, lon) = (num(&r["lat"])?, num(&r["lon"])?);
            if !(-90.0..=90.0).contains(&lat) || !(-180.0..=180.0).contains(&lon) {
                return None;
            }
            Some(json!({
                "name": name.chars().take(80).collect::<String>(),
                "province": first_text(r, &["province"]),
                "country": crate::location::country_code(r["country"].as_str()),
                "weather_url": weather_url(r),
                "lat": (lat * 100.0).round() / 100.0,
                "lon": (lon * 100.0).round() / 100.0,
            }))
        })
        .take(5)
        .collect();
    Some(json!({ "places": found }))
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::location::PointSource;
    use crate::time::{OffsetSource, days_from_civil};

    fn harare() -> Offset {
        Offset {
            seconds: 7_200,
            source: OffsetSource::Payload,
        }
    }

    /// 2026-10-08 12:00Z (14:00 in Harare).
    fn noon() -> i64 {
        days_from_civil(2026, 10, 8) * 86_400 + 12 * 3_600
    }

    fn open_meteo() -> Value {
        // Open-Meteo, timezone=auto: floating, local times.
        json!({
            "current": {"time": "2026-10-08T14:00", "temperature_2m": 27.6, "apparent_temperature": 26.2,
                        "weather_code": 2, "is_day": 1, "relative_humidity_2m": 31,
                        "wind_speed_10m": 12.4, "wind_direction_10m": 140, "uv_index": 8.26},
            "hourly": {"time": ["2026-10-08T13:00", "2026-10-08T14:00", "2026-10-08T15:00", "2026-10-08T16:00"],
                       "temperature_2m": [27.0, 27.6, 28.1, 28.4], "weather_code": [2, 2, 3, 95],
                       "precipitation_probability": [0, 0, 10, 60]},
            "daily": {"time": ["2026-10-08", "2026-10-09"], "temperature_2m_max": [29.4, 30.0],
                      "temperature_2m_min": [14.2, 15.0],
                      "sunrise": ["2026-10-08T05:41", "2026-10-09T05:40"],
                      "sunset": ["2026-10-08T18:12", "2026-10-09T18:12"]},
        })
    }

    #[test]
    fn current_from_open_meteo() {
        let v = current(&open_meteo(), Some("open-meteo"), harare(), noon()).unwrap();
        assert_eq!(v["temperature_c"], 28);
        assert_eq!(v["feels_like_c"], 26);
        assert_eq!(v["condition"]["label"], "Partly cloudy");
        assert_eq!(v["condition"]["group"], "cloudy");
        assert_eq!(v["is_day"], true);
        assert_eq!(v["wind_from"], "SE");
        assert_eq!(v["uv_index"], 8.3);
        assert_eq!(v["observed"], "14:00");
        assert_eq!(v["today"]["high_c"], 29);
        assert_eq!(v["today"]["sunrise"], "05:41");
        assert_eq!(v["today"]["sunset"], "18:12");
        // The 13:00 hour is over; from 14:00 on.
        let hours = v["next_hours"].as_array().unwrap();
        assert_eq!(hours.len(), 3);
        assert_eq!(hours[0]["time"], "14:00");
        assert_eq!(hours[2]["group"], "storm");
        // No hourly is_day: from today's sunrise (05:41) and sunset (18:12).
        assert_eq!(hours[0]["is_day"], true);
        assert_eq!(hours[2]["precipitation_probability"], 60);
        assert_eq!(v["estimate"], false);
    }

    #[test]
    fn current_from_tomorrow_io_in_utc() {
        // Tomorrow.io: instants in UTC; its day starts 22:00Z the evening before.
        let body = json!({
            "current": {"time": "2026-10-08T12:00:00Z", "temperature_2m": 25.0, "weather_code": 0},
            "hourly": {"time": ["2026-10-08T12:00:00Z", "2026-10-08T13:00:00Z"], "temperature_2m": [25.0, 26.0],
                       "weather_code": [0, 1]},
            "daily": {"time": ["2026-10-07T22:00:00Z"], "temperature_2m_max": [30.0], "temperature_2m_min": [12.0],
                      "sunrise": ["2026-10-08T03:41:00Z"], "sunset": ["2026-10-08T16:12:00Z"]},
        });
        let v = current(&body, Some("tomorrow"), harare(), noon()).unwrap();
        assert_eq!(v["observed"], "14:00");
        assert_eq!(v["today"]["sunrise"], "05:41");
        assert_eq!(v["today"]["sunset"], "18:12");
        assert_eq!(v["today"]["high_c"], 30);
        assert_eq!(v["next_hours"][1]["time"], "15:00");
        assert_eq!(v["wind_from"], Value::Null);
    }

    #[test]
    fn night_hours_and_a_missing_today() {
        let mut b = open_meteo();
        b["hourly"]["time"] = json!(["2026-10-08T19:00", "2026-10-08T20:00"]);
        b["hourly"]["is_day"] = json!([null, 1]);
        b["current"]["time"] = json!("2026-10-08T19:00");
        // 17:30Z is 19:30 in Harare, after sunset.
        let evening = noon() + 5 * 3_600 + 1_800;
        let v = current(&b, None, harare(), evening).unwrap();
        assert_eq!(v["next_hours"][0]["is_day"], false, "derived: after sunset");
        assert_eq!(
            v["next_hours"][1]["is_day"], true,
            "the payload's own is_day wins"
        );
        // Daily rows that do not include today: no "today" figures at all.
        b["daily"]["time"] = json!(["2026-10-01", "2026-10-02"]);
        let v = current(&b, None, harare(), evening).unwrap();
        assert_eq!(v["today"]["high_c"], Value::Null);
        assert_eq!(v["today"]["sunrise"], Value::Null);
        assert_eq!(v["next_hours"][0]["is_day"], Value::Null);
    }

    #[test]
    fn the_seasonal_estimate_is_labelled() {
        let mut b = open_meteo();
        b["current"]["time"] = json!("2026-10-08T12:00:00+00:00");
        let v = current(&b, Some("fallback"), harare(), noon()).unwrap();
        assert_eq!(v["estimate"], true);
        assert_eq!(v["provider"], "estimate");
        assert_eq!(v["observed"], "14:00");
    }

    #[test]
    fn current_refuses_an_unusable_body() {
        assert_eq!(current(&json!({}), None, harare(), noon()), None);
        assert_eq!(
            current(
                &json!({"current": {"temperature_2m": "x"}}),
                None,
                harare(),
                noon()
            ),
            None
        );
    }

    #[test]
    fn forecast_names_the_days_on_the_location_clock() {
        let body = json!({
            "location": {"name": "Harare"},
            "data": [
                {"date": "2026-10-07", "weather_code": 0, "high": 28, "low": 12, "precipitation_probability": 0},
                {"date": "2026-10-08", "weather_code": 2, "high": 29.4, "low": 14.2, "precipitation_probability": 5},
                {"date": "2026-10-09", "weather_code": 61, "high": 26, "low": 15, "precipitation_probability": 70},
                {"date": "2026-10-10", "weather_code": 95, "high": 24, "low": 15, "precipitation_probability": 80},
            ],
            "source": "open-meteo",
            "attribution": "Weather data by Open-Meteo.com (CC BY 4.0).",
        });
        let v = forecast(&body, harare(), noon()).unwrap();
        let days = v["days"].as_array().unwrap();
        assert_eq!(days.len(), 3, "yesterday is dropped");
        assert_eq!(days[0]["day"], "Today");
        assert_eq!(days[1]["day"], "Tomorrow");
        assert_eq!(days[2]["day"], "Sat");
        assert_eq!(days[0]["high_c"], 29);
        assert_eq!(days[1]["label"], "Light rain");
        assert_eq!(v["provider"], "open-meteo");
        assert_eq!(v["place"], "Harare");
        // Late evening UTC is already tomorrow in Harare.
        let late = days_from_civil(2026, 10, 8) * 86_400 + 23 * 3_600;
        let v = forecast(&body, harare(), late).unwrap();
        assert_eq!(v["days"][0]["date"], "2026-10-09");
        assert_eq!(forecast(&json!({"data": []}), harare(), noon()), None);
    }

    #[test]
    fn air_quality_words() {
        let body = json!({"aqi": 112.4, "level": "unhealthy_sensitive", "dominantPollutant": "pm2_5",
                          "fetchedAt": "2026-10-08T12:05:00Z"});
        let v = air_quality(&body, harare()).unwrap();
        assert_eq!(v["aqi"], 112);
        assert_eq!(v["label"], "Unhealthy for sensitive groups");
        assert_eq!(v["dominant"], "PM2.5");
        assert_eq!(v["percent"], 22);
        assert_eq!(v["observed"], "14:05");
        assert_eq!(
            air_quality(&json!({"aqi": 10, "level": "weird"}), harare()),
            None
        );
        assert_eq!(air_quality(&json!({}), harare()), None);
    }

    #[test]
    fn news_headlines() {
        let body = json!({"data": [
            {"_id": "a1", "headline": "Rains arrive early in Mashonaland", "datePublished": "2026-10-08T11:30:00"},
            {"_id": "../evil", "headline": "dropped: unsafe id"},
            {"_id": "a2", "headline": "  ", "datePublished": "2026-10-08T10:00:00Z"},
            {"id": "a3", "title": "Markets steady", "datePublished": "2026-10-06T09:00:00Z"},
        ], "count": 4});
        let v = news(&body, harare(), noon()).unwrap();
        let a = v["articles"].as_array().unwrap();
        assert_eq!(a.len(), 2);
        assert_eq!(a[0]["url"], "https://news.mukoko.com/article/a1");
        assert_eq!(a[0]["published_local"], "13:30");
        assert_eq!(a[0]["ago"], "30 min ago");
        assert_eq!(a[0]["published"], "2026-10-08T11:30:00Z");
        assert_eq!(a[1]["headline"], "Markets steady");
        assert_eq!(a[1]["ago"], "2 d ago");
        assert_eq!(news(&json!({"detail": "x"}), harare(), noon()), None);
    }

    #[test]
    fn news_by_region_for_the_signage() {
        let mut rows = vec![];
        for (i, c) in ["ZW", "US", "zw", "SG", "ZW", "ZW", "ZW", "ZW", "GB"]
            .iter()
            .enumerate()
        {
            rows.push(json!({"_id": format!("a{i}"), "headline": format!("H{i}"),
                             "bundu": {"countryCode": c}, "publisher": {"name": "The Herald"}}));
        }
        let v = news(&json!({"data": rows}), harare(), noon()).unwrap();
        let r = v["regions"].as_array().unwrap();
        assert_eq!(r.len(), 3);
        assert_eq!(r[0]["code"], "ZW");
        assert_eq!(r[0]["label"], "Zimbabwe");
        assert_eq!(r[0]["articles"].as_array().unwrap().len(), REGION_HEADLINES);
        assert_eq!(r[1]["code"], "US");
        assert_eq!(r[2]["label"], "Singapore");
        assert_eq!(r[0]["articles"][0]["source"], "The Herald");
        assert_eq!(v["articles"].as_array().unwrap().len(), NEWS_LIMIT);

        // No article says where it is from: one honest group.
        let v = news(
            &json!({"data": [{"_id": "x", "headline": "Hello"}]}),
            harare(),
            noon(),
        )
        .unwrap();
        assert_eq!(v["regions"][0]["code"], Value::Null);
        assert_eq!(v["regions"][0]["label"], "Mukoko News");
        // Nothing at all: no groups.
        let v = news(&json!({"data": []}), harare(), noon()).unwrap();
        assert_eq!(v["regions"], json!([]));
    }

    #[test]
    fn place_names_and_search() {
        let v = place_name(
            &json!({"nearest": {"name": "Borrowdale", "province": "Harare",
                                               "country": "ZW", "lat": -17.75, "lon": 31.1}}),
        )
        .unwrap();
        assert_eq!(v["name"], "Borrowdale");
        assert_eq!(v["country"], "ZW");
        assert_eq!(place_name(&json!({"detail": "x"})), None);
        let v = places(&json!({"locations": [
            {"name": "Bulawayo", "province": "Bulawayo", "country": "ZW", "lat": -20.1534, "lon": 28.5876},
            {"name": "Nowhere", "lat": 200, "lon": 0},
            {"name": "Singapore", "country": "SG", "lat": 1.29, "lon": 103.85},
        ]}))
        .unwrap();
        let p = v["places"].as_array().unwrap();
        assert_eq!(p.len(), 2);
        assert_eq!(p[0]["lat"], -20.15);
        assert_eq!(p[1]["province"], Value::Null);
        assert_eq!(places(&json!({})), None);
    }

    #[test]
    fn eight_hours_for_the_wall_in_the_location_zone() {
        // Singapore, UTC+8; Tomorrow.io-style instants in UTC. 12:00Z is
        // 20:00 there, so the strip starts at 20:00 and crosses midnight.
        let sg = Offset {
            seconds: 28_800,
            source: OffsetSource::Payload,
        };
        let times: Vec<String> = (0..30)
            .map(|h| {
                let t = noon() + (h - 2) * 3_600;
                time::iso_instant(t)
            })
            .collect();
        let body = json!({
            "current": {"time": times[2], "temperature_2m": 28.0, "weather_code": 0, "is_day": 0},
            "hourly": {"time": times, "temperature_2m": vec![27.0; 30], "weather_code": vec![1; 30]},
            "daily": {"time": ["2026-10-08"], "sunrise": ["2026-10-08T07:00:00+08:00"],
                      "sunset": ["2026-10-08T19:05:00+08:00"]},
        });
        let v = current(&body, None, sg, noon()).unwrap();
        let h = v["next_hours"].as_array().unwrap();
        assert_eq!(h.len(), NEXT_HOURS);
        assert_eq!(
            h[0]["time"], "20:00",
            "the current hour first, on the location's clock"
        );
        assert_eq!(h[4]["time"], "00:00", "across the location's midnight");
        assert_eq!(h[7]["time"], "03:00");
        assert_eq!(v["sky"], "clear-night");
        let d = hourly(&body, sg, noon()).unwrap();
        assert_eq!(d["hours"].as_array().unwrap().len(), DAY_HOURS);
        assert_eq!(d["hours"][23]["time"], "19:00");
        // Too few hours left in the payload: what there is, never padding.
        let mut short = body.clone();
        short["hourly"]["time"] = json!(&body["hourly"]["time"].as_array().unwrap()[..5]);
        assert_eq!(
            hourly(&short, sg, noon()).unwrap()["hours"]
                .as_array()
                .unwrap()
                .len(),
            3
        );
        short["hourly"]["time"] = json!([]);
        assert_eq!(hourly(&short, sg, noon()), None);
    }

    #[test]
    fn sky_families_follow_mukoko_weathers_plates() {
        assert_eq!(sky("clear", Some(true)), "clear-day");
        assert_eq!(sky("clear", Some(false)), "clear-night");
        assert_eq!(sky("clear", None), "clear-day");
        assert_eq!(sky("cloudy", Some(false)), "cloudy-night");
        assert_eq!(sky("storm", Some(true)), "storm");
        assert_eq!(sky("rain", Some(false)), "rain");
        assert_eq!(sky("unknown", Some(false)), "cloudy-night");
    }

    #[test]
    fn a_week_when_asked() {
        let rows: Vec<Value> = (0..8)
            .map(|i| json!({"date": format!("2026-10-{:02}", 8 + i), "weather_code": 0, "high": 30, "low": 15}))
            .collect();
        let body = json!({"data": rows});
        assert_eq!(
            forecast(&body, harare(), noon()).unwrap()["days"]
                .as_array()
                .unwrap()
                .len(),
            5
        );
        assert_eq!(
            forecast_days(&body, harare(), noon(), 7).unwrap()["days"]
                .as_array()
                .unwrap()
                .len(),
            7
        );
    }

    #[test]
    fn weather_page_links_only_for_safe_slugs() {
        let v = place_name(&json!({"nearest": {"name": "Harare", "slug": "harare"}})).unwrap();
        assert_eq!(v["weather_url"], "https://weather.mukoko.com/harare");
        let v = place_name(&json!({"nearest": {"name": "Spot", "slug": "west-paddock--ksy4dd7"}}))
            .unwrap();
        assert_eq!(
            v["weather_url"],
            "https://weather.mukoko.com/west-paddock--ksy4dd7"
        );
        for bad in ["../x", "Harare", "a/b", "", "x?y=1"] {
            let v = place_name(&json!({"nearest": {"name": "X", "slug": bad}})).unwrap();
            assert_eq!(v["weather_url"], Value::Null, "{bad}");
        }
    }

    #[test]
    fn forecast_range_bars_on_the_weeks_scale() {
        let body = json!({"data": [
            {"date": "2026-10-08", "weather_code": 0, "high": 30, "low": 10},
            {"date": "2026-10-09", "weather_code": 0, "high": 20, "low": 15},
            {"date": "2026-10-10", "weather_code": 0, "high": 22, "low": 22},
            {"date": "2026-10-11", "weather_code": 0, "high": null, "low": 12},
        ]});
        let v = forecast(&body, harare(), noon()).unwrap();
        let d = v["days"].as_array().unwrap();
        assert_eq!(
            (d[0]["range_from"].clone(), d[0]["range_to"].clone()),
            (json!(1), json!(21))
        );
        assert_eq!(
            (d[1]["range_from"].clone(), d[1]["range_to"].clone()),
            (json!(6), json!(11))
        );
        // A day with one temperature still draws a step.
        assert_eq!(
            (d[2]["range_from"].clone(), d[2]["range_to"].clone()),
            (json!(13), json!(14))
        );
        assert_eq!(d[3]["range_from"], Value::Null);
        for x in d.iter().filter(|x| x["range_from"].is_i64()) {
            let (f, t) = (
                x["range_from"].as_i64().unwrap(),
                x["range_to"].as_i64().unwrap(),
            );
            assert!((1..=RANGE_STEPS).contains(&f) && f < t && t <= RANGE_STEPS + 1);
        }
    }

    #[test]
    fn uv_bands() {
        assert_eq!(uv_words(0.0), "Low");
        assert_eq!(uv_words(2.99), "Low");
        assert_eq!(uv_words(3.0), "Moderate");
        assert_eq!(uv_words(7.9), "High");
        assert_eq!(uv_words(8.26), "Very high");
        assert_eq!(uv_words(11.0), "Extreme");
        let v = current(&open_meteo(), None, harare(), noon()).unwrap();
        assert_eq!(v["uv_label"], "Very high");
    }

    #[test]
    fn helpers() {
        assert_eq!(compass(0.0), "N");
        assert_eq!(compass(359.0), "N");
        assert_eq!(compass(225.0), "SW");
        assert_eq!(condition(99).1, "storm");
        assert_eq!(condition(-1).0, "Unknown");
        let p = Point {
            lat: -17.83,
            lon: 31.05,
            source: PointSource::Default,
            city: None,
            country: None,
        };
        assert_eq!(location_block(&p)["source"], "default");
        assert_eq!(time_block(harare())["label"], "UTC+2");
        assert_eq!(
            time_block(Offset {
                seconds: 0,
                source: OffsetSource::Longitude
            })["approximate"],
            true
        );
    }
}
