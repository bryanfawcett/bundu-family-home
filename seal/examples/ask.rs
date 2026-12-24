//! Answers a request on each line, as the apps ask them. It is for the website's
//! tests, which let devices of an app and of a browser talk to each other.
use std::io::{BufRead, Write, stdin, stdout};

fn main() -> std::io::Result<()> {
    for request in stdin().lock().lines() {
        writeln!(stdout(), "{}", family_seal::call(&request?))?;
        stdout().flush()?;
    }
    Ok(())
}
