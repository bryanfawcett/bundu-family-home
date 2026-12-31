//! Family's view of the existing Servers API responses. Domain rules and data
//! stay in the shared Campfire/Circles service; these adapters perform no I/O.
//! No route uses this module yet. Shared fixtures hold it to the current app.

use serde_json::{Value, json};

type ContractResult = Result<Value, &'static str>;

fn text<'a>(value: &'a Value, field: &'static str) -> Result<&'a str, &'static str> {
    value[field].as_str().ok_or(field)
}

/// The API reads legacy UTC timestamps without a zone; explicit zones stay intact.
fn in_utc(time: &str) -> String {
    let suffix = time.as_bytes().get(time.len().saturating_sub(6)..);
    let offset = suffix.is_some_and(|s| {
        s.len() == 6
            && matches!(s[0], b'+' | b'-')
            && s[3] == b':'
            && [s[1], s[2], s[4], s[5]].iter().all(u8::is_ascii_digit)
    });
    if time.ends_with('Z') || offset {
        time.to_owned()
    } else {
        format!("{time}Z")
    }
}

pub fn chat_message(message: &Value) -> ContractResult {
    let reactions = match message.get("reactions") {
        None | Some(Value::Null) => vec![],
        Some(Value::Array(items)) => items
            .iter()
            .map(|reaction| {
                Ok(json!({"by": text(reaction, "reactorPersonId")?,
                    "key": text(reaction, "key")?}))
            })
            .collect::<Result<Vec<_>, &'static str>>()?,
        _ => return Err("reactions"),
    };
    let mut out = json!({
        "id": text(message, "_id")?, "kind": "chat",
        "text": text(message, "content")?,
        "dateCreated": in_utc(text(message, "sentAt")?),
        "authorId": text(message, "senderPersonId")?, "reactions": reactions,
    });
    match message.get("replyToMessageId") {
        None | Some(Value::Null) => {}
        Some(Value::String(reply)) if reply.is_empty() => {}
        Some(Value::String(reply)) => out["replyTo"] = json!(reply),
        _ => return Err("replyToMessageId"),
    }
    Ok(out)
}

pub fn read_receipt(receipt: &Value) -> ContractResult {
    let sequence = &receipt["lastReadSequence"];
    if !sequence.is_number() {
        return Err("lastReadSequence");
    }
    Ok(json!({"by": text(receipt, "readerPersonId")?,
        "messageId": text(receipt, "lastReadMessageId")?, "sequence": sequence}))
}

pub fn notice(post: &Value) -> ContractResult {
    let mut parts = vec![];
    for field in ["headline", "articleBody"] {
        match post.get(field) {
            None | Some(Value::Null) => {}
            Some(Value::String(part)) if part.is_empty() => {}
            Some(Value::String(part)) => parts.push(part.as_str()),
            _ => return Err(field),
        }
    }
    Ok(json!({"id": text(post, "_id")?, "kind": "notice",
        "text": parts.join("\n"), "dateCreated": in_utc(text(post, "datePublished")?),
        "authorId": text(post, "authorPersonId")?}))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn matches_the_current_typescript_client_contract() {
        let fixtures: Value =
            serde_json::from_str(include_str!("../../../tests/fixtures/family-contract.json"))
                .expect("valid synthetic fixtures");
        for case in fixtures.as_array().expect("fixture cases") {
            let adapter = match case["kind"].as_str() {
                Some("chat") => chat_message,
                Some("notice") => notice,
                Some("receipt") => read_receipt,
                _ => panic!("unknown fixture kind"),
            };
            assert_eq!(
                adapter(&case["wire"]),
                Ok(case["expected"].clone()),
                "{}",
                case["name"]
            );
        }
    }

    #[test]
    fn malformed_responses_do_not_become_empty_content() {
        assert_eq!(chat_message(&json!({})), Err("_id"));
        assert_eq!(
            read_receipt(&json!({"lastReadSequence": "1"})),
            Err("lastReadSequence")
        );
        assert_eq!(notice(&json!({"headline": []})), Err("headline"));
    }
}
