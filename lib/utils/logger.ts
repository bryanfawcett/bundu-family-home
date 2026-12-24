import { captureException } from "@sentry/core";
import { scrubText } from "@/lib/monitoring/scrub";

/**
 * Logging Utility
 *
 * Centralized logging with log levels and structured output.
 * Errors also go to Sentry, without their context (lib/monitoring).
 */

export enum LogLevel {
  DEBUG = "DEBUG",
  INFO = "INFO",
  WARN = "WARN",
  ERROR = "ERROR",
}

interface LogContext {
  [key: string]: unknown;
}

class Logger {
  private isDevelopment: boolean;

  constructor() {
    this.isDevelopment = process.env.NODE_ENV !== "production";
  }

  /**
   * Format log message with timestamp and level
   */
  private formatMessage(
    level: LogLevel,
    message: string,
    context?: LogContext,
  ): string {
    const timestamp = new Date().toISOString();
    const contextStr = context ? ` ${JSON.stringify(context)}` : "";
    return `[${timestamp}] [${level}] ${message}${contextStr}`;
  }

  /**
   * Log debug messages (only in development)
   */
  debug(message: string, context?: LogContext): void {
    if (this.isDevelopment) {
      console.log(this.formatMessage(LogLevel.DEBUG, message, context));
    }
  }

  /**
   * Log informational messages
   */
  info(message: string, context?: LogContext): void {
    console.log(this.formatMessage(LogLevel.INFO, message, context));
  }

  /**
   * Log warning messages
   */
  warn(message: string, context?: LogContext): void {
    console.warn(this.formatMessage(LogLevel.WARN, message, context));
  }

  /**
   * Log error messages
   */
  error(message: string, error?: unknown, context?: LogContext): void {
    const errorContext = {
      ...context,
      error:
        error instanceof Error
          ? {
              // Its text can quote what someone wrote, and logs are kept.
              message: scrubText(error.message),
              stack: error.stack?.match(/^\s+at .*$/gm)?.join("\n"),
              name: error.name,
            }
          : error && scrubText(String(error)),
    };
    console.error(this.formatMessage(LogLevel.ERROR, message, errorContext));
    captureException(error ?? new Error(message), { tags: { where: message } });
  }

  /**
   * Log success messages with emoji for visual distinction
   */
  success(message: string, context?: LogContext): void {
    console.log(`✅ ${this.formatMessage(LogLevel.INFO, message, context)}`);
  }
}

// Export singleton instance
export const logger = new Logger();
