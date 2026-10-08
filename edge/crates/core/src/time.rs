//! Times as the location reads them (mukoko-home#30, P1).
//!
//! A weather payload carries times in one of two forms:
//!
//! - **with a zone** (`2026-10-08T12:00:00Z`, `…+02:00`): Tomorrow.io and the
//!   seasonal estimate. These are instants, shown at the location's offset.
//! - **with no zone** (`2026-10-08T14:00`): Open-Meteo asked with
//!   `timezone=auto`, which already writes the location's wall-clock time.
//!   These are shown as written.
//!
//! The location's offset comes, in order, from: the payload's own
//! `utc_offset_seconds` when it has one; the request's time zone
//! (`request.cf.timezone`, through the runtime's `Intl`) when the location
//! is the request's own; and last, the longitude's solar offset, rounded to
//! the hour and labelled approximate. The answer always says which it used.
//!
//! The date arithmetic is Howard Hinnant's civil-date algorithms, the same
//! as super-app-web's `api.rs`, so no time-zone database ships in the wasm.

/// A time zone: its offset from UTC at an instant. The Worker builds one
/// from `request.cf.timezone`; tests use [`FixedZone`].
pub trait Zone {
    /// Seconds east of UTC at `unix`, or `None` if the zone cannot say.
    fn offset_at(&self, unix: i64) -> Option<i32>;
}

/// A zone with one offset all year (UTC is `FixedZone(0)`).
pub struct FixedZone(pub i32);

impl Zone for FixedZone {
    fn offset_at(&self, _unix: i64) -> Option<i32> {
        Some(self.0)
    }
}

/// Where an offset came from.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum OffsetSource {
    /// The payload's `utc_offset_seconds`.
    Payload,
    /// The request's own time zone (`request.cf.timezone`).
    Location,
    /// The longitude's solar offset, rounded to the hour. Approximate.
    Longitude,
}

impl OffsetSource {
    pub fn as_str(self) -> &'static str {
        match self {
            OffsetSource::Payload => "payload",
            OffsetSource::Location => "location",
            OffsetSource::Longitude => "longitude",
        }
    }
}

/// The offset a location's times are shown at.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct Offset {
    /// Seconds east of UTC.
    pub seconds: i32,
    pub source: OffsetSource,
}

/// The longitude's solar offset, rounded to the hour (15° per hour).
pub fn longitude_offset(lon: f64) -> i32 {
    let hours = (lon / 15.0).round().clamp(-12.0, 14.0);
    hours as i32 * 3_600
}

/// Pick the offset: the payload's, else the zone's at `now`, else the
/// longitude's.
pub fn choose_offset(payload: Option<i64>, zone: Option<&dyn Zone>, lon: f64, now: i64) -> Offset {
    if let Some(s) = payload.filter(|s| (-50_400..=50_400).contains(s)) {
        return Offset {
            seconds: s as i32,
            source: OffsetSource::Payload,
        };
    }
    if let Some(s) = zone.and_then(|z| z.offset_at(now)) {
        return Offset {
            seconds: s,
            source: OffsetSource::Location,
        };
    }
    Offset {
        seconds: longitude_offset(lon),
        source: OffsetSource::Longitude,
    }
}

/// `UTC`, `UTC+2`, `UTC-3:30`.
pub fn offset_label(offset: i32) -> String {
    if offset == 0 {
        return "UTC".into();
    }
    let sign = if offset < 0 { '-' } else { '+' };
    let a = offset.unsigned_abs();
    let (h, m) = (a / 3_600, a % 3_600 / 60);
    if m == 0 {
        format!("UTC{sign}{h}")
    } else {
        format!("UTC{sign}{h}:{m:02}")
    }
}

/// `GMT`, `GMT+02:00`, `GMT-3:30` (what `Intl` writes for
/// `timeZoneName: "longOffset"`) → seconds east of UTC.
pub fn parse_gmt_offset(s: &str) -> Option<i32> {
    let rest = s.strip_prefix("GMT").or_else(|| s.strip_prefix("UTC"))?;
    if rest.is_empty() {
        return Some(0);
    }
    let (sign, rest) = match rest.strip_prefix('+') {
        Some(r) => (1, r),
        None => (
            -1,
            rest.strip_prefix('-')
                .or_else(|| rest.strip_prefix('\u{2212}'))?,
        ),
    };
    let (h, m) = rest.split_once(':').unwrap_or((rest, "0"));
    let (h, m): (i32, i32) = (h.parse().ok()?, m.parse().ok()?);
    (h <= 14 && (0..60).contains(&m)).then_some(sign * (h * 3_600 + m * 60))
}

/// Days since 1970-01-01 for a civil date (days-from-civil).
pub fn days_from_civil(y: i64, m: u32, d: u32) -> i64 {
    let y = if m <= 2 { y - 1 } else { y };
    let era = y.div_euclid(400);
    let yoe = y.rem_euclid(400);
    let mp = (i64::from(m) + 9) % 12;
    let doy = (153 * mp + 2) / 5 + i64::from(d) - 1;
    let doe = yoe * 365 + yoe / 4 - yoe / 100 + doy;
    era * 146_097 + doe - 719_468
}

/// The civil date of a day number (days-to-civil).
pub fn civil_from_days(days: i64) -> (i64, u32, u32) {
    let z = days + 719_468;
    let era = z.div_euclid(146_097);
    let doe = z.rem_euclid(146_097);
    let yoe = (doe - doe / 1_460 + doe / 36_524 - doe / 146_096) / 365;
    let doy = doe - (365 * yoe + yoe / 4 - yoe / 100);
    let mp = (5 * doy + 2) / 153;
    let d = (doy - (153 * mp + 2) / 5 + 1) as u32;
    let m = if mp < 10 { mp + 3 } else { mp - 9 } as u32;
    (yoe + era * 400 + i64::from(m <= 2), m, d)
}

fn days_in_month(y: i64, m: u32) -> u32 {
    match m {
        2 if (y % 4 == 0 && y % 100 != 0) || y % 400 == 0 => 29,
        2 => 28,
        4 | 6 | 9 | 11 => 30,
        _ => 31,
    }
}

/// `Z`, `±HH`, `±HHMM` or `±HH:MM` → seconds east of UTC.
fn parse_zone(o: &str) -> Option<i64> {
    if matches!(o, "Z" | "z") {
        return Some(0);
    }
    // Byte slicing below: anything but ASCII is not a zone (and must never
    // panic the Worker).
    if !o.is_ascii() {
        return None;
    }
    let sign = match o.as_bytes().first()? {
        b'+' => 1,
        b'-' => -1,
        _ => return None,
    };
    let two = |s: &str| -> Option<i64> {
        (s.len() == 2 && s.bytes().all(|c| c.is_ascii_digit())).then(|| s.parse().ok())?
    };
    let o = &o[1..];
    let (h, m) = match o.len() {
        2 => (two(o)?, 0),
        4 => (two(&o[..2])?, two(&o[2..])?),
        5 if o.as_bytes()[2] == b':' => (two(&o[..2])?, two(&o[3..])?),
        _ => return None,
    };
    (h <= 14 && m < 60).then_some(sign * (h * 3_600 + m * 60))
}

/// An ISO 8601 date-time, read.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Stamp {
    /// A whole day: `YYYY-MM-DD`.
    Day { y: i64, m: u32, d: u32 },
    /// Wall-clock time with no zone: seconds since the epoch *as if* UTC.
    Floating(i64),
    /// An instant: Unix seconds, UTC.
    Instant(i64),
}

/// Reads `YYYY-MM-DD`, `YYYY-MM-DDTHH:MM[:SS[.fff]]` and the same with a
/// zone. `None` for anything else.
pub fn parse(iso: &str) -> Option<Stamp> {
    let iso = iso.trim();
    let b = iso.as_bytes();
    if b.len() < 10 || b[4] != b'-' || b[7] != b'-' {
        return None;
    }
    let num = |r: std::ops::Range<usize>| -> Option<u32> {
        let s = iso.get(r)?;
        s.bytes()
            .all(|c| c.is_ascii_digit())
            .then(|| s.parse().ok())?
    };
    let (y, m, d) = (i64::from(num(0..4)?), num(5..7)?, num(8..10)?);
    if !(1..=12).contains(&m) || d == 0 || d > days_in_month(y, m) {
        return None;
    }
    if b.len() == 10 {
        return Some(Stamp::Day { y, m, d });
    }
    if b.len() < 16 || !(b[10] == b'T' || b[10] == b' ') || b[13] != b':' {
        return None;
    }
    let (h, min) = (num(11..13)?, num(14..16)?);
    let mut sec = 0;
    let mut rest = iso.get(16..)?;
    if rest.starts_with(':') {
        sec = num(17..19)?;
        rest = iso.get(19..)?;
        if let Some(r) = rest.strip_prefix('.') {
            rest = r.trim_start_matches(|c: char| c.is_ascii_digit());
        }
    }
    if h > 23 || min > 59 || sec > 59 {
        return None;
    }
    let wall = days_from_civil(y, m, d) * 86_400
        + i64::from(h) * 3_600
        + i64::from(min) * 60
        + i64::from(sec);
    if rest.is_empty() {
        return Some(Stamp::Floating(wall));
    }
    Some(Stamp::Instant(wall - parse_zone(rest)?))
}

/// Seconds since the epoch on the location's wall clock, or `None`.
/// A floating time is already the location's; an instant is shifted by
/// `offset`. With `floating_is_utc` (the Nyuchi API writes UTC with no
/// zone) a floating time is treated as an instant instead.
pub fn wall_seconds(iso: &str, offset: i32, floating_is_utc: bool) -> Option<i64> {
    match parse(iso)? {
        Stamp::Day { y, m, d } => Some(days_from_civil(y, m, d) * 86_400),
        Stamp::Floating(w) if !floating_is_utc => Some(w),
        Stamp::Floating(t) | Stamp::Instant(t) => Some(t + i64::from(offset)),
    }
}

/// Unix seconds of a stamp, reading a floating time as the location's wall
/// clock at `offset` (or as UTC with `floating_is_utc`).
pub fn unix_seconds(iso: &str, offset: i32, floating_is_utc: bool) -> Option<i64> {
    match parse(iso)? {
        Stamp::Day { y, m, d } => Some(days_from_civil(y, m, d) * 86_400 - i64::from(offset)),
        Stamp::Floating(w) if !floating_is_utc => Some(w - i64::from(offset)),
        Stamp::Floating(t) | Stamp::Instant(t) => Some(t),
    }
}

/// `HH:MM` on the location's clock.
pub fn clock(iso: &str, offset: i32) -> Option<String> {
    let w = wall_seconds(iso, offset, false)?;
    let s = w.rem_euclid(86_400);
    Some(format!("{:02}:{:02}", s / 3_600, s % 3_600 / 60))
}

/// `YYYY-MM-DD` of a wall-clock second count.
pub fn date_of(wall: i64) -> String {
    let (y, m, d) = civil_from_days(wall.div_euclid(86_400));
    format!("{y:04}-{m:02}-{d:02}")
}

/// The short English weekday of a date (`YYYY-MM-DD`).
pub fn weekday(date: &str) -> Option<&'static str> {
    const DAYS: [&str; 7] = ["Thu", "Fri", "Sat", "Sun", "Mon", "Tue", "Wed"];
    match parse(date)? {
        Stamp::Day { y, m, d } => Some(DAYS[days_from_civil(y, m, d).rem_euclid(7) as usize]),
        _ => None,
    }
}

/// Unix seconds → `YYYY-MM-DDTHH:MM:SSZ`.
pub fn iso_instant(unix: i64) -> String {
    let (y, m, d) = civil_from_days(unix.div_euclid(86_400));
    let s = unix.rem_euclid(86_400);
    format!(
        "{y:04}-{m:02}-{d:02}T{:02}:{:02}:{:02}Z",
        s / 3_600,
        s % 3_600 / 60,
        s % 60
    )
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn parses_each_form() {
        assert_eq!(
            parse("2026-10-08"),
            Some(Stamp::Day {
                y: 2026,
                m: 10,
                d: 8
            })
        );
        let w = days_from_civil(2026, 10, 8) * 86_400 + 14 * 3_600;
        assert_eq!(parse("2026-10-08T14:00"), Some(Stamp::Floating(w)));
        assert_eq!(parse("2026-10-08T14:00:00Z"), Some(Stamp::Instant(w)));
        assert_eq!(
            parse("2026-10-08T14:00:00+02:00"),
            Some(Stamp::Instant(w - 7_200))
        );
        assert_eq!(parse("2026-10-08T14:00:00.123Z"), Some(Stamp::Instant(w)));
        // A non-ASCII suffix from upstream is refused, never a panic.
        assert_eq!(parse("2026-10-08T14:00:00+1é2"), None);
        assert_eq!(parse("2026-10-08T14:00:00é"), None);
        for bad in [
            "",
            "garbage",
            "2026-13-01",
            "2026-02-30",
            "2026-10-08T25:00",
            "2026-10-08T14:00+99",
        ] {
            assert_eq!(parse(bad), None, "{bad:?}");
        }
    }

    #[test]
    fn a_floating_time_is_already_local() {
        // Open-Meteo, timezone=auto: written on Harare's clock already.
        assert_eq!(clock("2026-10-08T14:00", 7_200).as_deref(), Some("14:00"));
    }

    #[test]
    fn an_instant_moves_to_the_location_offset() {
        // Tomorrow.io: 12:00Z is 14:00 in Harare (UTC+2).
        assert_eq!(
            clock("2026-10-08T12:00:00Z", 7_200).as_deref(),
            Some("14:00")
        );
        // Across midnight, and a half-hour zone (India, UTC+5:30).
        assert_eq!(
            clock("2026-10-08T23:30:00Z", 7_200).as_deref(),
            Some("01:30")
        );
        assert_eq!(
            clock("2026-10-08T12:00:00Z", 19_800).as_deref(),
            Some("17:30")
        );
        // Seasonal estimate writes +00:00.
        assert_eq!(
            clock("2026-10-08T03:15:00+00:00", -14_400).as_deref(),
            Some("23:15")
        );
    }

    #[test]
    fn offset_precedence() {
        let zone = FixedZone(3_600);
        let z: Option<&dyn Zone> = Some(&zone);
        assert_eq!(
            choose_offset(Some(7_200), z, 31.0, 0),
            Offset {
                seconds: 7_200,
                source: OffsetSource::Payload
            }
        );
        assert_eq!(
            choose_offset(None, z, 31.0, 0),
            Offset {
                seconds: 3_600,
                source: OffsetSource::Location
            }
        );
        assert_eq!(
            choose_offset(None, None, 31.05, 0),
            Offset {
                seconds: 7_200,
                source: OffsetSource::Longitude
            }
        );
        // An absurd payload offset is ignored.
        assert_eq!(
            choose_offset(Some(999_999), None, 0.0, 0).source,
            OffsetSource::Longitude
        );
        assert_eq!(longitude_offset(-74.0), -18_000);
        assert_eq!(longitude_offset(179.9), 43_200);
    }

    #[test]
    fn labels_and_intl_offsets() {
        assert_eq!(offset_label(0), "UTC");
        assert_eq!(offset_label(7_200), "UTC+2");
        assert_eq!(offset_label(-12_600), "UTC-3:30");
        assert_eq!(parse_gmt_offset("GMT"), Some(0));
        assert_eq!(parse_gmt_offset("GMT+02:00"), Some(7_200));
        assert_eq!(parse_gmt_offset("GMT\u{2212}3:30"), Some(-12_600));
        assert_eq!(parse_gmt_offset("GMT-05:00"), Some(-18_000));
        assert_eq!(parse_gmt_offset("PST"), None);
    }

    #[test]
    fn weekdays_and_dates() {
        assert_eq!(weekday("2026-10-08"), Some("Thu"));
        assert_eq!(weekday("2026-10-11"), Some("Sun"));
        assert_eq!(weekday("1970-01-01"), Some("Thu"));
        assert_eq!(weekday("nope"), None);
        let w = wall_seconds("2026-10-08T23:30:00Z", 7_200, false).unwrap();
        assert_eq!(date_of(w), "2026-10-09");
        assert_eq!(iso_instant(0), "1970-01-01T00:00:00Z");
        // The Nyuchi API writes UTC with no zone.
        assert_eq!(
            unix_seconds("2026-10-08T12:00:00", 7_200, true),
            unix_seconds("2026-10-08T12:00:00Z", 0, false)
        );
        assert_eq!(
            unix_seconds("2026-10-08T14:00", 7_200, false),
            unix_seconds("2026-10-08T12:00:00Z", 0, false)
        );
    }
}
