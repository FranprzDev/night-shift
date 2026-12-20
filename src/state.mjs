// The checkpoint. Every step writes it before the next one starts, so a process that dies
// mid-cycle comes back knowing which issues it already handled and which one it was on.
import { mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { config } from "./config.mjs";

function emptyState() {
  return {
    version: 1,
    startedAt: new Date().toISOString(),
    cycle: 0,
    processed: [],
    inFlight: null,
    lastRunAt: null,
    resumed: 0
  };
}

export function loadState() {
  try {
    const saved = JSON.parse(readFileSync(config.paths.state, "utf8"));
    return { ...emptyState(), ...saved };
  } catch {
    return emptyState();
  }
}

export function saveState(state) {
  mkdirSync(dirname(config.paths.state), { recursive: true });
  const tmp = `${config.paths.state}.tmp`;
  writeFileSync(tmp, `${JSON.stringify(state, null, 2)}\n`);
  renameSync(tmp, config.paths.state);
}
