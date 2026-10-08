//! Filling the Astro-built page shells.
//!
//! Copied from mukoko-dev/super-app-web `crates/shell` (v0.4.0), unchanged in
//! behaviour (mukoko-home#30, decision H4: copy now, share a crate later).
//! Keep the two copies identical until they become one crate.
//!
//! The pages are designed in Astro (`src/pages/tpl/*.astro`, on `@bundu/ui`)
//! and built to static HTML with `{{key}}` placeholders. The Worker fills
//! them, HTML-escaped, in a single pass, so nothing inserted is scanned
//! again. A key with no value becomes the empty string. Conditional parts are
//! shown and hidden by `data-*` attributes and CSS.
//!
//! Lists are the one exception to "text only": `{{{key}}}` takes trusted
//! HTML, and the only HTML a Worker puts there is fragments it filled itself
//! with [`fill`] (a card per item, from a `/tpl/` fragment shell, see
//! [`fragment`]). Nothing from the API is ever inserted unescaped.

use std::collections::HashMap;

pub fn escape(s: &str) -> String {
    let mut out = String::with_capacity(s.len() + 8);
    for ch in s.chars() {
        match ch {
            '&' => out.push_str("&amp;"),
            '<' => out.push_str("&lt;"),
            '>' => out.push_str("&gt;"),
            '"' => out.push_str("&quot;"),
            '\'' => out.push_str("&#39;"),
            _ => out.push(ch),
        }
    }
    out
}

pub type Vars = HashMap<&'static str, String>;

/// Trusted HTML for `{{{key}}}`: fragments already filled by [`fill`].
pub type Html = HashMap<&'static str, String>;

fn is_key(key: &str) -> bool {
    !key.is_empty() && key.bytes().all(|b| b.is_ascii_alphanumeric() || b == b'_')
}

/// Fill `{{key}}` (escaped). A `{{{key}}}` is left empty: use
/// [`fill_with`] to give it HTML.
pub fn fill(template: &str, vars: &Vars) -> String {
    fill_with(template, vars, &Html::new())
}

/// Fill `{{key}}` (escaped) and `{{{key}}}` (trusted HTML, verbatim), in
/// one pass.
pub fn fill_with(template: &str, vars: &Vars, html: &Html) -> String {
    let mut out = String::with_capacity(template.len() + 256);
    let mut rest = template;
    while let Some(start) = rest.find("{{") {
        out.push_str(&rest[..start]);
        if let Some(inner) = rest[start..].strip_prefix("{{{")
            && let Some(end) = inner.find("}}}")
            && is_key(inner[..end].trim())
        {
            if let Some(v) = html.get(inner[..end].trim()) {
                out.push_str(v);
            }
            rest = &inner[end + 3..];
            continue;
        }
        let after = &rest[start + 2..];
        match after.find("}}") {
            Some(end) => {
                let key = after[..end].trim();
                if is_key(key) {
                    out.push_str(&escape(vars.get(key).map(String::as_str).unwrap_or("")));
                } else {
                    out.push_str(&rest[start..start + 2 + end + 2]);
                }
                rest = &after[end + 2..];
            }
            None => {
                out.push_str(&rest[start..]);
                rest = "";
            }
        }
    }
    out.push_str(rest);
    out
}

/// The part of a built fragment shell between `<!--fragment-->` and
/// `<!--/fragment-->`: Astro wraps even a fragment page in a document.
pub fn fragment(page: &str) -> Option<&str> {
    let start = page.find("<!--fragment-->")? + "<!--fragment-->".len();
    let end = page[start..].find("<!--/fragment-->")? + start;
    Some(page[start..end].trim())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn fills_and_escapes_once() {
        let mut v = Vars::new();
        v.insert("name", "<b>{{name}}</b>".into());
        assert_eq!(
            fill("<p title=\"{{name}}\">Hi {{ name }}{{missing}}</p>", &v),
            "<p title=\"&lt;b&gt;{{name}}&lt;/b&gt;\">Hi &lt;b&gt;{{name}}&lt;/b&gt;</p>"
        );
    }

    #[test]
    fn leaves_non_placeholders() {
        let v = Vars::new();
        assert_eq!(fill("a {{ not a key }} b {{", &v), "a {{ not a key }} b {{");
    }

    #[test]
    fn trusted_html_slots() {
        let mut v = Vars::new();
        v.insert("t", "<i>".into());
        let mut h = Html::new();
        h.insert("cards", "<li>{{t}}</li>".into());
        // The HTML goes in verbatim and is not scanned again.
        assert_eq!(
            fill_with("<ul>{{{cards}}}</ul>{{t}}{{{none}}}", &v, &h),
            "<ul><li>{{t}}</li></ul>&lt;i&gt;"
        );
        // Plain `fill` never inserts HTML.
        assert_eq!(fill("<ul>{{{cards}}}</ul>", &v), "<ul></ul>");
        assert_eq!(fill("{{{ not a key }}}", &v), "{{{ not a key }}}");
    }

    #[test]
    fn fragments() {
        assert_eq!(
            fragment("<html><!--fragment-->\n<li>x</li>\n<!--/fragment--></html>"),
            Some("<li>x</li>")
        );
        assert_eq!(fragment("<li>x</li>"), None);
    }
}
