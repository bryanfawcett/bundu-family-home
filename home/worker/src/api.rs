//! The Nyuchi API (api.nyuchi.com): what the Worker asks it, and what the
//! answers mean for the pages. Plain Rust; the calls are made in `entry`
//! through the resilient client.
//!
//! - As the **device** (its own JWT, `aud=device`): `GET /v1/devices/me`,
//!   `POST /v1/devices/me/heartbeat`.
//! - As the **person** (their platform JWT): `GET /v1/family/list`,
//!   `GET /v1/devices/pairings/{code}` and its `approve` / `deny`, and the
//!   household's devices under `/v1/devices`.
//! - **Public**: `GET /v1/weather/forecast` (the Mukoko weather service).
//!
//! The `/v1/devices` namespace is new (design: mukoko-dev/mukoko-home#24 §3),
//! so every reader here accepts the answer with or without the API's
//! `{"data": ...}` envelope and in snake or camel case.

use serde::Serialize;
use serde_json::{Map, Value, json};

/// The answer's payload: `data` when enveloped, else the body.
pub fn payload(body: &Value) -> &Value {
    body.get("data").filter(|d| !d.is_null()).unwrap_or(body)
}

/// The first string among `keys` (dotted paths allowed).
fn str_at(v: &Value, keys: &[&str]) -> Option<String> {
    keys.iter().find_map(|k| {
        let mut cur = v;
        for part in k.split('.') {
            cur = cur.get(part)?;
        }
        cur.as_str().map(str::to_string).filter(|s| !s.is_empty())
    })
}

fn val_at<'a>(v: &'a Value, keys: &[&str]) -> Option<&'a Value> {
    keys.iter().find_map(|k| {
        let mut cur = v;
        for part in k.split('.') {
            cur = cur.get(part)?;
        }
        (!cur.is_null()).then_some(cur)
    })
}

/// A path segment the Worker puts into an upstream URL: ids and codes only.
pub fn safe_segment(s: &str) -> Option<&str> {
    (!s.is_empty()
        && s.len() <= 96
        && s.bytes()
            .all(|b| b.is_ascii_alphanumeric() || matches!(b, b'-' | b'_' | b':' | b'.')))
    .then_some(s)
}

/// A name or room someone typed: trimmed, control characters dropped, at
/// most `max` characters. `None` when nothing is left.
pub fn clean_text(s: &str, max: usize) -> Option<String> {
    let t: String = s
        .chars()
        .filter(|c| !c.is_control())
        .collect::<String>()
        .trim()
        .chars()
        .take(max)
        .collect();
    (!t.is_empty()).then_some(t)
}

pub const NAME_MAX: usize = 60;
pub const ROOM_MAX: usize = 40;
pub const PLACE_MAX: usize = 80;

// ── The display profile ────────────────────────────────────────────────

#[derive(Debug, Clone, Serialize, PartialEq)]
pub struct Profile {
    /// "12h" or "24h".
    pub clock: String,
    /// "metric" or "imperial".
    pub units: String,
    pub weather: Option<WeatherPlace>,
}

#[derive(Debug, Clone, Serialize, PartialEq)]
#[serde(untagged)]
pub enum WeatherPlace {
    Slug(String),
    Coords {
        lat: f64,
        lon: f64,
        name: Option<String>,
    },
}

impl Default for Profile {
    fn default() -> Self {
        Profile {
            clock: "24h".into(),
            units: "metric".into(),
            weather: None,
        }
    }
}

pub fn clock_of(v: &str) -> Option<&'static str> {
    match v.to_ascii_lowercase().as_str() {
        "12" | "12h" | "h12" | "12-hour" => Some("12h"),
        "24" | "24h" | "h24" | "24-hour" => Some("24h"),
        _ => None,
    }
}

pub fn units_of(v: &str) -> Option<&'static str> {
    match v.to_ascii_lowercase().as_str() {
        "metric" | "c" | "celsius" => Some("metric"),
        "imperial" | "f" | "fahrenheit" => Some("imperial"),
        _ => None,
    }
}

/// The display settings, from a device answer or a profile answer.
pub fn profile_from(device: &Value) -> Profile {
    let d = val_at(
        device,
        &[
            "profile.display",
            "device_profile.display",
            "deviceProfile.display",
            "display",
            "profile",
        ],
    )
    .cloned()
    .unwrap_or(Value::Null);
    let mut p = Profile::default();
    if let Some(c) = str_at(&d, &["clock", "clockFormat", "clock_format"])
        .as_deref()
        .and_then(clock_of)
    {
        p.clock = c.into();
    }
    if let Some(u) = str_at(
        &d,
        &[
            "units",
            "units.temperature",
            "temperatureUnit",
            "temperature_unit",
        ],
    )
    .as_deref()
    .and_then(units_of)
    {
        p.units = u.into();
    }
    let place = val_at(
        &d,
        &[
            "weatherPlace",
            "weather_place",
            "weatherLocation",
            "weather_location",
        ],
    );
    p.weather = match place {
        Some(Value::String(s)) => clean_text(s, PLACE_MAX).map(WeatherPlace::Slug),
        Some(o @ Value::Object(_)) => {
            let lat = o.get("lat").and_then(Value::as_f64);
            let lon = o
                .get("lon")
                .or_else(|| o.get("lng"))
                .and_then(Value::as_f64);
            let name = str_at(o, &["name", "label"]);
            match (lat, lon) {
                (Some(lat), Some(lon))
                    if (-90.0..=90.0).contains(&lat) && (-180.0..=180.0).contains(&lon) =>
                {
                    Some(WeatherPlace::Coords { lat, lon, name })
                }
                _ => str_at(o, &["slug", "location", "name"])
                    .and_then(|s| clean_text(&s, PLACE_MAX))
                    .map(WeatherPlace::Slug),
            }
        }
        _ => None,
    };
    p
}

/// `GET /v1/weather/forecast` for a place (gateway routers/weather.py:
/// `location`, or `lat` and `lon`; `days` 1-7).
pub fn forecast_path(place: &WeatherPlace, days: u8) -> String {
    let mut q = url::form_urlencoded::Serializer::new(String::new());
    match place {
        WeatherPlace::Slug(s) => {
            q.append_pair("location", s);
        }
        WeatherPlace::Coords { lat, lon, .. } => {
            q.append_pair("lat", &format!("{lat:.4}"))
                .append_pair("lon", &format!("{lon:.4}"));
        }
    }
    q.append_pair("days", &days.clamp(1, 7).to_string());
    format!("/v1/weather/forecast?{}", q.finish())
}

/// The forecast, trimmed to what the display shows. Temperatures stay in
/// Celsius (the API's unit); the page converts for "imperial".
pub fn forecast(body: &Value) -> Option<Value> {
    let days = body.get("data")?.as_array()?;
    let days: Vec<Value> = days
        .iter()
        .take(7)
        .map(|d| {
            json!({
                "date": d.get("date"),
                "description": d.get("description"),
                "code": d.get("weather_code"),
                "high": d.get("high"),
                "low": d.get("low"),
                "precip": d.get("precipitation_probability"),
            })
        })
        .collect();
    let loc = body.get("location").cloned().unwrap_or(Value::Null);
    Some(json!({
        "place": str_at(&loc, &["name", "slug"]),
        "days": days,
        "source": body.get("source"),
        "attribution": body.get("attribution"),
        "fetched_at": body.get("fetched_at"),
    }))
}

// ── Devices ────────────────────────────────────────────────────────────

/// One device, in the shape the pages use.
pub fn device(v: &Value) -> Option<Value> {
    let id = str_at(v, &["id", "_id", "device_id", "deviceId"])?;
    Some(json!({
        "id": id,
        "name": str_at(v, &["name", "display_name", "displayName", "bundu.userDevice.displayName"]),
        "room": str_at(v, &["room", "bundu.userDevice.room", "location.room"]),
        "form_factor": str_at(v, &["form_factor", "formFactor"]),
        "platform": str_at(v, &["platform", "platformIdentifier", "platform_identifier"]),
        "trust_state": str_at(v, &["trust_state", "trustState"]),
        "last_seen_at": str_at(v, &["last_seen_at", "lastSeenAt"]),
        "registered_at": str_at(v, &["registered_at", "registeredAt", "created_at", "createdAt"]),
        "paired_by": str_at(v, &["paired_by_name", "pairedByName", "paired_by", "pairedBy", "msasaManagement.primaryAdministratorPersonId"]),
        "household_id": str_at(v, &["entity_id", "owner_entity_id", "ownerEntityId"]),
        "profile": profile_from(v),
    }))
}

/// A list answer: `{"data": [...]}`, `{"items": [...]}`, `{"devices": [...]}`
/// or a bare array.
pub fn devices(body: &Value) -> Vec<Value> {
    let list = [
        body.get("data"),
        body.get("items"),
        body.get("devices"),
        Some(body),
    ]
    .into_iter()
    .flatten()
    .find_map(Value::as_array);
    list.map(|l| l.iter().filter_map(device).collect())
        .unwrap_or_default()
}

/// What the display shows about itself.
pub fn display_device(body: &Value) -> Value {
    let d = payload(body);
    let inner = d.get("device").unwrap_or(d);
    let mut out = device(inner).unwrap_or_else(|| json!({}));
    if let (Some(o), Some(h)) = (
        out.as_object_mut(),
        str_at(d, &["household.name", "entity.name", "household_name"]),
    ) {
        o.insert("household".into(), Value::String(h));
    }
    out
}

/// A pending pairing, as `/link` shows it: only what the API discloses
/// (form factor, platform, expiry).
pub fn pairing(body: &Value) -> Value {
    let d = payload(body);
    json!({
        "user_code": str_at(d, &["user_code", "userCode", "code"]),
        "form_factor": str_at(d, &["form_factor", "formFactor", "device_meta.form_factor"]),
        "platform": str_at(d, &["platform", "device_meta.platform"]),
        "os": str_at(d, &["os_name", "device_meta.os.name", "os.name"]),
        "expires_at": val_at(d, &["expires_at", "expiresAt"]),
        "status": str_at(d, &["status"]),
    })
}

/// The person's households from `GET /v1/family/list`:
/// `{"data": [{"role", "joinedAt", "family": {...}}]}`.
pub fn households(body: &Value) -> Vec<Value> {
    let Some(list) = body.get("data").and_then(Value::as_array) else {
        return vec![];
    };
    list.iter()
        .filter_map(|r| {
            let f = r.get("family").unwrap_or(r);
            let id = str_at(f, &["_id", "id"])?;
            Some(json!({
                "id": id,
                "name": str_at(f, &["name", "legalName", "alternateName"]).unwrap_or_else(|| "Household".into()),
                "role": str_at(r, &["role"]),
            }))
        })
        .collect()
}

/// `POST /v1/devices/pairings/{code}/approve`.
pub fn approve_body(entity_id: &str, name: &str, room: Option<&str>) -> Value {
    let mut m = Map::new();
    m.insert("entity_id".into(), entity_id.into());
    m.insert("name".into(), name.into());
    if let Some(r) = room {
        m.insert("room".into(), r.into());
    }
    Value::Object(m)
}

/// `PUT /v1/devices/{id}/profile`: the display settings the page edits,
/// validated. `None` when nothing valid was sent.
pub fn profile_body(input: &Value) -> Option<Value> {
    let mut display = Map::new();
    if let Some(c) = input
        .get("clock")
        .and_then(Value::as_str)
        .and_then(clock_of)
    {
        display.insert("clock".into(), c.into());
    }
    if let Some(u) = input
        .get("units")
        .and_then(Value::as_str)
        .and_then(units_of)
    {
        display.insert("units".into(), u.into());
    }
    match input.get("weather_place") {
        Some(Value::String(s)) if s.trim().is_empty() => {
            display.insert("weatherPlace".into(), Value::Null);
        }
        Some(Value::String(s)) => {
            display.insert("weatherPlace".into(), clean_text(s, PLACE_MAX)?.into());
        }
        _ => {}
    }
    (!display.is_empty()).then(|| json!({ "display": display }))
}

/// An API error's code and message, wherever FastAPI put them.
pub fn error_of(body: &Value) -> (Option<String>, Option<String>) {
    let detail = body.get("detail");
    let code = str_at(body, &["error", "detail.error"]);
    let msg = str_at(
        body,
        &["error_description", "detail.error_description", "message"],
    )
    .or_else(|| detail.and_then(Value::as_str).map(str::to_string));
    (code, msg.map(|m| m.chars().take(200).collect()))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn segments_and_text() {
        assert_eq!(safe_segment("dev_01HXYZ"), Some("dev_01HXYZ"));
        assert_eq!(safe_segment("../admin"), None);
        assert_eq!(safe_segment("a/b"), None);
        assert_eq!(safe_segment(""), None);
        assert_eq!(
            clean_text("  Kitchen\u{0007} display ", NAME_MAX).as_deref(),
            Some("Kitchen display")
        );
        assert_eq!(clean_text("   ", NAME_MAX), None);
        assert_eq!(
            clean_text(&"x".repeat(100), NAME_MAX).unwrap().len(),
            NAME_MAX
        );
    }

    #[test]
    fn profiles() {
        let p = profile_from(
            &json!({"profile": {"display": {"clock": "12h", "units": "imperial", "weatherPlace": "harare"}}}),
        );
        assert_eq!(p.clock, "12h");
        assert_eq!(p.units, "imperial");
        assert_eq!(p.weather, Some(WeatherPlace::Slug("harare".into())));
        let p = profile_from(
            &json!({"display": {"clockFormat": "24", "temperatureUnit": "C", "weatherPlace": {"lat": -17.83, "lon": 31.05, "name": "Harare"}}}),
        );
        assert_eq!(p.clock, "24h");
        assert!(matches!(
            p.weather,
            Some(WeatherPlace::Coords { name: Some(_), .. })
        ));
        assert_eq!(profile_from(&json!({})), Profile::default());
        // Out-of-range coordinates fall back to a name, or nothing.
        let p = profile_from(&json!({"display": {"weatherPlace": {"lat": 200, "lon": 0}}}));
        assert_eq!(p.weather, None);
    }

    #[test]
    fn forecast_paths() {
        assert_eq!(
            forecast_path(&WeatherPlace::Slug("harare".into()), 3),
            "/v1/weather/forecast?location=harare&days=3"
        );
        assert_eq!(
            forecast_path(
                &WeatherPlace::Coords {
                    lat: -17.8292,
                    lon: 31.0522,
                    name: None
                },
                9
            ),
            "/v1/weather/forecast?lat=-17.8292&lon=31.0522&days=7"
        );
        assert_eq!(
            forecast_path(&WeatherPlace::Slug("a b&c".into()), 1),
            "/v1/weather/forecast?location=a+b%26c&days=1"
        );
    }

    #[test]
    fn forecasts() {
        let body = json!({
            "location": {"slug": "harare", "name": "Harare"},
            "data": [{"date": "2026-10-07", "description": "Clear", "weather_code": 0, "high": 29.5, "low": 14.0, "precipitation_probability": 5}],
            "source": "stationkit", "fetched_at": "2026-10-07T06:00:00Z", "attribution": "Mukoko Weather"
        });
        let f = forecast(&body).unwrap();
        assert_eq!(f["place"], "Harare");
        assert_eq!(f["days"][0]["high"], 29.5);
        assert_eq!(f["days"][0]["code"], 0);
        assert_eq!(forecast(&json!({"detail": "x"})), None);
    }

    #[test]
    fn device_shapes() {
        let snake = json!({"data": {"id": "dev_1", "name": "Kitchen", "room": "Kitchen", "trust_state": "trusted", "profile": {"display": {"clock": "12h"}}}});
        let d = display_device(&snake);
        assert_eq!(d["id"], "dev_1");
        assert_eq!(d["profile"]["clock"], "12h");
        let camel = json!({"_id": "dev_2", "bundu": {"userDevice": {"displayName": "Lounge TV"}}, "trustState": "probationary", "lastSeenAt": "2026-10-07T06:00:00Z"});
        let d = device(&camel).unwrap();
        assert_eq!(d["name"], "Lounge TV");
        assert_eq!(d["trust_state"], "probationary");
        assert_eq!(
            devices(&json!({"data": [camel.clone(), {"no": "id"}]})).len(),
            1
        );
        assert_eq!(devices(&json!([camel.clone()])).len(), 1);
        assert_eq!(devices(&json!({"items": [camel]})).len(), 1);
        let wrapped =
            json!({"data": {"device": {"id": "dev_3"}, "household": {"name": "Moyo family"}}});
        assert_eq!(display_device(&wrapped)["household"], "Moyo family");
    }

    #[test]
    fn pairings_and_households() {
        let p = pairing(
            &json!({"data": {"user_code": "KTQBHRMX", "form_factor": "display", "platform": "web_chrome", "expires_at": "2026-10-07T06:10:00Z", "device_code_hash": "never shown"}}),
        );
        assert_eq!(p["form_factor"], "display");
        assert!(!p.to_string().contains("never shown"));
        let h = households(&json!({"data": [
            {"role": "guardian", "family": {"_id": "fam_1", "name": "Moyo family"}},
            {"role": "member", "family": {"name": "no id"}}
        ]}));
        assert_eq!(
            h,
            vec![json!({"id": "fam_1", "name": "Moyo family", "role": "guardian"})]
        );
    }

    #[test]
    fn bodies() {
        assert_eq!(
            approve_body("fam_1", "Kitchen", Some("Kitchen")),
            json!({"entity_id": "fam_1", "name": "Kitchen", "room": "Kitchen"})
        );
        assert_eq!(
            approve_body("fam_1", "Kitchen", None),
            json!({"entity_id": "fam_1", "name": "Kitchen"})
        );
        assert_eq!(
            profile_body(&json!({"clock": "12h", "units": "f", "weather_place": " harare "})),
            Some(
                json!({"display": {"clock": "12h", "units": "imperial", "weatherPlace": "harare"}})
            )
        );
        assert_eq!(
            profile_body(&json!({"weather_place": ""})),
            Some(json!({"display": {"weatherPlace": null}}))
        );
        assert_eq!(profile_body(&json!({"clock": "13h"})), None);
    }

    #[test]
    fn errors() {
        assert_eq!(
            error_of(
                &json!({"detail": {"error": "not_found", "error_description": "No such code"}})
            ),
            (Some("not_found".into()), Some("No such code".into()))
        );
        assert_eq!(
            error_of(&json!({"detail": "Forbidden"})),
            (None, Some("Forbidden".into()))
        );
    }
}
