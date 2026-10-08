//! The frontend Worker never talks to AI directly (owner, 2026-10-08: "The
//! worker ai should be served to the backend only and any surface comes
//! through the backend connection not directly from cloudflare."). No
//! Workers AI binding, no AI Gateway URL, no AI token name, in the Worker's
//! source or its wrangler config. Shamwari reaches home through the backend
//! (the Nyuchi internal API, or a backend Worker over a service binding).

use std::fs;
use std::path::Path;

/// Assembled at run time, so this file does not match its own check.
fn needles() -> Vec<String> {
    let mut n = vec![["gateway", "ai", "cloudflare", "com"].join(".")];
    for t in [
        ["CF", "AIG", "TOKEN"].join("_"),
        ["AI", "GATEWAY", "TOKEN"].join("_"),
        ["AI", "GATEWAY", "KEY"].join("_"),
        ["CLOUDFLARE", "AI", "TOKEN"].join("_"),
        ["CLOUDFLARE", "AI", "GATEWAY", "TOKEN"].join("_"),
        ["WORKERS", "AI", "TOKEN"].join("_"),
        ["SHAMWARI", "AI", "TOKEN"].join("_"),
    ] {
        n.push(t);
    }
    n
}

fn sources(dir: &Path, out: &mut Vec<(String, String)>) {
    for e in fs::read_dir(dir).unwrap() {
        let p = e.unwrap().path();
        if p.is_dir() {
            sources(&p, out);
        } else if p.extension().is_some_and(|x| x == "rs") {
            out.push((p.display().to_string(), fs::read_to_string(&p).unwrap()));
        }
    }
}

#[test]
fn no_ai_gateway_or_token_in_the_worker() {
    let root = Path::new(env!("CARGO_MANIFEST_DIR"));
    let mut files = vec![];
    sources(&root.join("src"), &mut files);
    sources(&root.join("../crates"), &mut files);
    let wrangler = root.join("../wrangler.jsonc");
    files.push((
        wrangler.display().to_string(),
        fs::read_to_string(&wrangler).unwrap(),
    ));
    assert!(files.len() > 3, "found the sources");
    for (path, text) in &files {
        for n in needles() {
            assert!(!text.contains(&n), "{path} mentions {n}");
        }
    }
}

#[test]
fn no_workers_ai_binding_in_wrangler() {
    let root = Path::new(env!("CARGO_MANIFEST_DIR"));
    let text = fs::read_to_string(root.join("../wrangler.jsonc")).unwrap();
    for key in ["\"ai\"", "\"ai_gateway\""] {
        assert!(!text.contains(key), "wrangler.jsonc declares {key}");
    }
}

#[test]
fn the_worker_never_reads_an_ai_binding() {
    let root = Path::new(env!("CARGO_MANIFEST_DIR"));
    let mut files = vec![];
    sources(&root.join("src"), &mut files);
    let call = ["env", "ai("].join(".");
    for (path, text) in &files {
        assert!(!text.contains(&call), "{path} uses a Workers AI binding");
    }
}
