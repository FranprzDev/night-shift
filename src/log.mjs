// One line per step, timestamped, appended to runs/night-shift.log.
// The log is the evidence that the crew ran on its own: every line carries the time it happened.
import { appendFileSync, mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { config } from "./config.mjs";

export function log(level, message, extra) {
  const line = `${new Date().toISOString()} ${level.padEnd(5)} ${message}${extra ? ` ${JSON.stringify(extra)}` : ""}`;
  mkdirSync(dirname(config.paths.log), { recursive: true });
  appendFileSync(config.paths.log, `${line}\n`);
  console.log(line);
  return line;
}

export const info = (message, extra) => log("INFO", message, extra);
export const warn = (message, extra) => log("WARN", message, extra);
export const error = (message, extra) => log("ERROR", message, extra);
