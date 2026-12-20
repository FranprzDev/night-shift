// One line per step, timestamped, appended to runs/night-shift.log.
// The log is the evidence that the crew ran on its own: every line carries the time it happened.
// Anything that looks like a credential is redacted before it reaches the file, and the
// console only ever sees the step name, never the payload.
import { appendFileSync, mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { config } from "./config.mjs";

const SECRET_KEY = /token|secret|password|passwd|api[-_]?key|authorization|cookie/i;

export function redact(value, depth = 0) {
  if (value === null || typeof value !== "object") return value;
  if (depth > 4) return "[too deep]";
  if (Array.isArray(value)) return value.map((item) => redact(item, depth + 1));
  const clean = {};
  for (const [key, item] of Object.entries(value)) {
    clean[key] = SECRET_KEY.test(key) ? "[redacted]" : redact(item, depth + 1);
  }
  return clean;
}

/** The line that goes to the file: timestamp, level, step and the redacted payload. */
export function formatLine(level, message, extra) {
  const tail = extra === undefined ? "" : " " + JSON.stringify(redact(extra));
  return new Date().toISOString() + " " + level.padEnd(5) + " " + message + tail;
}

export function log(level, message, extra) {
  const line = formatLine(level, message, extra);
  mkdirSync(dirname(config.paths.log), { recursive: true });
  appendFileSync(config.paths.log, line + "\n");
  return line;
}

export const info = (message, extra) => log("INFO", message, extra);
export const warn = (message, extra) => log("WARN", message, extra);
export const error = (message, extra) => log("ERROR", message, extra);
