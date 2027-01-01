/**
 * Log lines leave through one of two channels.
 *
 * **MCP logging notifications** (`notifications/message`) are the only server-to-client channel that
 * carries a level, so the client renders `abap-atlas: ready {...}` as what it is. Measured in VS Code:
 * a line written to stderr arrives as `[warning] [server stderr] ...` whatever its level - the client
 * cannot know ours, and every MCP server's stderr reads like that. The channel is deprecated as of
 * protocol 2026-07-28 (SEP-2577) in favour of stderr, so it is used only while a session is attached.
 *
 * **stderr** stays the second channel: `doctor` and the argument checks run before a session exists,
 * and a warning or an error has to be readable even to a client that drops the notification. An
 * `info` line never goes to stderr, so the client's red warning styling means a real problem.
 */

export type LogLevel = "error" | "warn" | "info" | "debug";

/** Receives one line for the MCP logging channel. */
export type LogSink = (level: LogLevel, text: string) => void;

interface BufferedLine {
  level: LogLevel;
  text: string;
}

/**
 * One logger channel: its level, attached sink and the lines logged before a session attached.
 *
 * The process uses one default instance through the exported functions; a test or a second server
 * instance can own an independent one.
 */
export class Logger {
  private static readonly ORDER: Record<LogLevel, number> = {
    error: 0,
    warn: 1,
    info: 2,
    debug: 3,
  };
  private static readonly MAX_BUFFERED = 100;

  private level: LogLevel = "info";
  private sink: LogSink | undefined;
  /** Lines logged before a session existed, replayed when one attaches. */
  private readonly buffered: BufferedLine[] = [];

  setLevel(level: string | undefined): void {
    if (!level) return;
    const normalized = level.toLowerCase() as LogLevel;
    if (normalized in Logger.ORDER) this.level = normalized;
  }

  /**
   * Attaches the channel that carries a level, and replays whatever was logged before it existed.
   *
   * Called once per server instance. A stdio process has one session for its lifetime; the HTTP
   * listener builds a stateless instance per request, so whichever session attaches first takes the
   * lines logged during start-up. The buffer is bounded so an HTTP deployment without an initialized
   * session does not accumulate lines for the life of the process.
   */
  attachSink(next: LogSink): void {
    this.sink = next;
    for (const line of this.buffered.splice(0)) next(line.level, line.text);
  }

  /** The MCP spelling of one of our levels, for the notification a sink sends. */
  notificationLevel(level: LogLevel): "debug" | "info" | "warning" | "error" {
    // The protocol spells our `warn` as `warning`.
    return level === "warn" ? "warning" : level;
  }

  error(message: string, fields?: Record<string, unknown>): void {
    this.emit("error", message, fields);
  }

  warn(message: string, fields?: Record<string, unknown>): void {
    this.emit("warn", message, fields);
  }

  info(message: string, fields?: Record<string, unknown>): void {
    this.emit("info", message, fields);
  }

  debug(message: string, fields?: Record<string, unknown>): void {
    this.emit("debug", message, fields);
  }

  private emit(level: LogLevel, message: string, fields?: Record<string, unknown>): void {
    if (Logger.ORDER[level] > Logger.ORDER[this.level]) return;
    // An `info` line carries the fields the caller sent; anything louder keeps its level in the same
    // place, as a field, so a warning or an error is never read as ordinary progress.
    const carried =
      level === "info" || level === "debug" ? (fields ?? {}) : { level, ...(fields ?? {}) };
    const text = `${message}${Object.keys(carried).length > 0 ? " " + JSON.stringify(carried) : ""}`;
    if (this.sink) this.sink(level, text);
    else if (level === "info" || level === "debug") {
      this.buffered.push({ level, text });
      if (this.buffered.length > Logger.MAX_BUFFERED) this.buffered.shift();
    }
    // A warning or an error goes to stderr as well: it must be readable when no client is listening
    // or when the client drops the notification.
    if (level === "error" || level === "warn")
      process.stderr.write(`abap-atlas ${level}: ${text}\n`);
  }
}

const defaultLogger = new Logger();

export function setLogLevel(level: string | undefined): void {
  defaultLogger.setLevel(level);
}

export function attachLogSink(next: LogSink): void {
  defaultLogger.attachSink(next);
}

export function notificationLevel(level: LogLevel): "debug" | "info" | "warning" | "error" {
  return defaultLogger.notificationLevel(level);
}

export const log = {
  error: (m: string, f?: Record<string, unknown>) => defaultLogger.error(m, f),
  warn: (m: string, f?: Record<string, unknown>) => defaultLogger.warn(m, f),
  info: (m: string, f?: Record<string, unknown>) => defaultLogger.info(m, f),
  debug: (m: string, f?: Record<string, unknown>) => defaultLogger.debug(m, f),
};
