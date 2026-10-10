//! Secrets come from Cloudflare Secrets Store bindings, never per-Worker
//! secrets (owner, 2026-10-08). Every wrangler scope declares every
//! binding the code reads, against the same store, and the Worker's source
//! never reads a secret any other way.

use mukoko_home::secrets;
use serde_json::Value;
use std::fs;
use std::path::Path;

/// JSONC to JSON: drop comments and trailing commas, leave strings alone.
fn parse_jsonc(text: &str) -> Value {
    let mut out = String::new();
    let mut chars = text.chars().peekable();
    let mut in_string = false;
    while let Some(c) = chars.next() {
        if in_string {
            out.push(c);
            if c == '\\' {
                if let Some(n) = chars.next() {
                    out.push(n);
                }
            } else if c == '"' {
                in_string = false;
            }
        } else if c == '"' {
            in_string = true;
            out.push(c);
        } else if c == '/' && chars.peek() == Some(&'/') {
            for n in chars.by_ref() {
                if n == '\n' {
                    out.push('\n');
                    break;
                }
            }
        } else if c == '/' && chars.peek() == Some(&'*') {
            chars.next();
            let mut prev = ' ';
            for n in chars.by_ref() {
                if prev == '*' && n == '/' {
                    break;
                }
                prev = n;
            }
        } else {
            out.push(c);
        }
    }
    // Trailing commas.
    let mut cleaned = String::new();
    let bytes: Vec<char> = out.chars().collect();
    for (i, c) in bytes.iter().enumerate() {
        if *c == ',' {
            let next = bytes[i + 1..].iter().find(|x| !x.is_whitespace());
            if matches!(next, Some('}') | Some(']')) {
                continue;
            }
        }
        cleaned.push(*c);
    }
    serde_json::from_str(&cleaned).expect("wrangler.jsonc parses")
}

fn wrangler() -> Value {
    let root = Path::new(env!("CARGO_MANIFEST_DIR"));
    parse_jsonc(&fs::read_to_string(root.join("../wrangler.jsonc")).unwrap())
}

fn scopes(cfg: &Value) -> Vec<(String, &Value)> {
    let mut out = vec![("(top level)".to_string(), cfg)];
    if let Some(envs) = cfg["env"].as_object() {
        for (k, v) in envs {
            out.push((format!("env.{k}"), v));
        }
    }
    out
}

#[test]
fn every_scope_binds_every_secret_from_one_store() {
    let cfg = wrangler();
    let all = scopes(&cfg);
    assert_eq!(all.len(), 3, "top level, beta and dev");
    let mut stores = vec![];
    for (where_, scope) in all {
        let list = scope["secrets_store_secrets"]
            .as_array()
            .unwrap_or_else(|| panic!("{where_}: no secrets_store_secrets"));
        for b in secrets::ALL {
            let entry = list
                .iter()
                .find(|e| e["binding"] == b.binding)
                .unwrap_or_else(|| panic!("{where_}: {} is not bound", b.binding));
            assert_eq!(entry["secret_name"], b.secret_name, "{where_}");
            stores.push(entry["store_id"].as_str().unwrap().to_string());
        }
        assert_eq!(list.len(), secrets::ALL.len(), "{where_}: no extra secrets");
    }
    stores.dedup();
    assert_eq!(stores.len(), 1, "one store: {stores:?}");
    assert!(
        stores[0].len() == 32 && stores[0].bytes().all(|c| c.is_ascii_hexdigit()),
        "a store id, not a value"
    );
}

#[test]
fn the_worker_never_reads_a_per_worker_secret() {
    let root = Path::new(env!("CARGO_MANIFEST_DIR"));
    for f in fs::read_dir(root.join("src")).unwrap() {
        let p = f.unwrap().path();
        let text = fs::read_to_string(&p).unwrap();
        let call = [".secret", "("].concat();
        assert!(
            !text.contains(&call),
            "{} reads a per-Worker secret",
            p.display()
        );
        // A secret is never read as a var either.
        for b in secrets::ALL {
            let as_var = format!("var(env, \"{}\")", b.binding);
            assert!(
                !text.contains(&as_var),
                "{} reads {} as a var",
                p.display(),
                b.binding
            );
        }
    }
}
