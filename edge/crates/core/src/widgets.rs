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

/// `GET /v1/weather` (full WeatherData) → the current-conditions widget:
/// now, today's high and low with sunrise and sunset, and the next hours.
pub fn current(body: &Value, provider: Option<&str>, o: Offset, now: i64) -> Option<Value> {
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

    // The next six hours from now.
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
            if next.len() == 6 {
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
        "today": {
            "high_c": round(num(day("temperature_2m_max"))),
            "low_c": round(num(day("temperature_2m_min"))),
            "sunrise": clock(day("sunrise")),
            "sunset": clock(day("sunset")),
        },
        "next_hours": next,
        "provider": if estimate { "estimate" } else { provider.unwrap_or("unknown") },
        "estimate": estimate,
    }))
}

/// `GET /v1/forecast` (the daily contract) → the forecast widget.
pub fn forecast(body: &Value, o: Offset, now: i64) -> Option<Value> {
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
        .take(5)
        .collect();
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

/// How many headlines the widget shows.
pub const NEWS_LIMIT: usize = 6;

/// `GET /v1/news/articles` → the headlines widget. Each links to the
/// article on news.mukoko.com; times are on the location's clock (the
/// Nyuchi API writes UTC, with or without a zone).
pub fn news(body: &Value, o: Offset, now: i64) -> Option<Value> {
    let rows = body["data"].as_array().or_else(|| body.as_array())?;
    let articles: Vec<Value> = rows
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
            Some(Value::Object(m))
        })
        .take(NEWS_LIMIT)
        .collect();
    Some(json!({ "articles": articles }))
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
