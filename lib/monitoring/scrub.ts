import type { ErrorEvent } from "@sentry/core";

/** Longer than this, an error's text is more likely data than a fault. */
const MAX_TEXT = 300;

/**
 * An error's own text can quote what the app was handling: a JSON parser, for
 * one, repeats the start of the message it could not read.
 */
export function scrubText(text: string): string {
  return (
    text
      .replace(/[^\s@"'<>()]+@[^\s@"'<>()]+\.[^\s@"'<>()]+/g, "[email]")
      .replace(/((?:https?|wss?):\/\/[^\s?#"']+)[?#][^\s"']*/g, "$1")
      // From the first quote to the last, because a quoted message can have its
      // own. A cut-off one has no last quote.
      .replace(/"[\s\S]*"/, '"[text]"')
      .replace(/^([^"]*)"[^"]*$/, '$1"[text]"')
      .replace(/Unexpected token '[^']*'/g, "Unexpected token")
      .replace(/[\w-]{24,}(?:\.[\w-]+)*/g, "[id]")
      .slice(0, MAX_TEXT)
  );
}

const withoutQuery = (address?: string) => address?.replace(/[?#].*$/, "");

/**
 * Builds what goes to Sentry from a short list, instead of removing things from
 * what the SDK gathered, so an SDK update can't start sending something new.
 * Children use this app: no people, messages, addresses, cookies or codes.
 */
export function scrubEvent(event: ErrorEvent): ErrorEvent {
  return {
    type: undefined,
    event_id: event.event_id,
    timestamp: event.timestamp,
    platform: event.platform,
    level: event.level,
    release: event.release,
    dist: event.dist,
    environment: event.environment,
    sdk: event.sdk,
    debug_meta: event.debug_meta,
    transaction: withoutQuery(event.transaction),
    message: event.message && scrubText(event.message),
    tags: event.tags?.where ? { where: event.tags.where } : undefined,
    exception: event.exception && {
      values: event.exception.values?.map((exception) => ({
        type: exception.type,
        value: exception.value && scrubText(exception.value),
        mechanism: exception.mechanism && {
          type: exception.mechanism.type,
          handled: exception.mechanism.handled,
        },
        stacktrace: exception.stacktrace && {
          frames: exception.stacktrace.frames?.map((frame) => ({
            ...frame,
            vars: undefined,
            filename: withoutQuery(frame.filename),
            abs_path: withoutQuery(frame.abs_path),
          })),
        },
      })),
    },
  };
}
