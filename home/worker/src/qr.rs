//! The QR code of `verification_uri_complete`, drawn by this Worker (no
//! third-party QR service ever sees a pairing code). An SVG of plain
//! `<rect>`/`<path>` elements in `currentColor` on a white quiet zone, so
//! the page can colour it and a phone camera can always read it.

use qrcode::render::svg;
use qrcode::{EcLevel, QrCode};

/// `None` only for input too long for a QR code.
pub fn svg(data: &str) -> Option<String> {
    let code = QrCode::with_error_correction_level(data.as_bytes(), EcLevel::M).ok()?;
    let doc = code
        .render::<svg::Color<'_>>()
        .min_dimensions(200, 200)
        .quiet_zone(true)
        .dark_color(svg::Color("#000000"))
        .light_color(svg::Color("#ffffff"))
        .build();
    // The element only, without the XML declaration, to place in a page.
    let start = doc.find("<svg")?;
    Some(doc[start..].to_string())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn renders_an_svg() {
        let s = svg("https://home.mukoko.com/link?code=KTQBHRMX").unwrap();
        assert!(s.starts_with("<svg"));
        assert!(!s.contains("<script"));
        assert!(
            !s.contains("KTQBHRMX"),
            "the code is drawn, not embedded as text"
        );
    }
}
