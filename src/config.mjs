// Everything the shift reads from the environment, in one place.
const repo = process.env.GITHUB_REPOSITORY || "FranprzDev/night-shift";

export const config = {
  repo,
  model: process.env.OMEGA_MODEL || "ollama:qwen2.5:7b",
  cycleMinutes: Number(process.env.CYCLE_MINUTES || 20),
  shiftHours: Number(process.env.SHIFT_HOURS || 6),
  maxIssuesPerCycle: Number(process.env.MAX_ISSUES_PER_CYCLE || 3),
  dryRun: process.env.GITHUB_DRY_RUN === "1",
  paths: {
    state: process.env.STATE_PATH || "state/checkpoint.json",
    log: process.env.LOG_PATH || "runs/night-shift.log",
    report: process.env.REPORT_PATH || "runs/morning-report.md"
  }
};

export function repoParts() {
  const [owner, name] = config.repo.split("/");
  if (!owner || !name) throw new Error(`GITHUB_REPOSITORY must be owner/name, got "${config.repo}"`);
  return { owner, name };
}
