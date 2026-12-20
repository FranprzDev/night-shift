// The shift: cycles that triage the repository's issues, a checkpoint after every step,
// and a morning report at the end. Restarting the process resumes from the checkpoint.
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { config } from "./config.mjs";
import { error, info, warn } from "./log.mjs";
import { loadState, saveState } from "./state.mjs";
import { addComment, addLabels, listOpenIssues } from "./github.mjs";
import { triageIssue, writeMorningReport } from "./agents.mjs";

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const COMMENT_HEADER = "_Triaged by the Night Shift crew while nobody was watching._";

export function commentBody(issue, verdict) {
  const reason = verdict.reason ? ` ${verdict.reason}` : "";
  return `${COMMENT_HEADER}\n\n**${verdict.type} · ${verdict.priority}**${reason}\n\nLabels: ${verdict.labels.join(", ") || "(none)"}`;
}

/** One pass over the open issues. Exported so the test can drive it without a clock. */
export async function runCycle(state, deps = {}) {
  const {
    issues = listOpenIssues,
    triage = triageIssue,
    label = addLabels,
    comment = addComment
  } = deps;

  state.cycle += 1;
  state.lastRunAt = new Date().toISOString();
  saveState(state);
  info("cycle.start", { cycle: state.cycle });

  const open = await issues();
  const seen = new Set(state.processed);
  const pending = open.filter((issue) => !seen.has(issue.number)).slice(0, config.maxIssuesPerCycle);
  info("cycle.queue", { open: open.length, pending: pending.length });

  const handled = [];
  for (const issue of pending) {
    state.inFlight = { number: issue.number, title: issue.title, step: "triage", since: new Date().toISOString() };
    saveState(state);
    try {
      const verdict = await triage(issue);
      if (!verdict) {
        warn("triage.unparsed", { number: issue.number });
        state.inFlight = null;
        saveState(state);
        continue;
      }
      info("triage.done", { number: issue.number, type: verdict.type, priority: verdict.priority, labels: verdict.labels });
      state.inFlight.step = "apply";
      saveState(state);

      const labels = [...new Set([verdict.type, verdict.priority.toLowerCase(), ...verdict.labels])];
      await label(issue.number, labels);
      await comment(issue.number, commentBody(issue, verdict));

      const record = { number: issue.number, title: issue.title, type: verdict.type, priority: verdict.priority, labels, at: new Date().toISOString() };
      state.processed.push(issue.number);
      state.handled = [...(state.handled || []), record];
      state.inFlight = null;
      saveState(state);
      handled.push(record);
      info("issue.done", { number: issue.number, labels });
    } catch (err) {
      error("issue.failed", { number: issue.number, message: String(err?.message || err) });
      state.inFlight = null;
      saveState(state);
    }
  }

  info("cycle.end", { cycle: state.cycle, handled: handled.length });
  return handled;
}

export function reportNotes(state) {
  const handled = state.handled || [];
  const lines = handled.map((item) => `- #${item.number} "${item.title}" -> ${item.type}/${item.priority}, labels ${item.labels.join(", ")}`);
  return [
    `Shift started: ${state.startedAt}`,
    `Last cycle: ${state.lastRunAt || "none"}`,
    `Cycles run: ${state.cycle}`,
    `Issues handled: ${handled.length}`,
    ...lines,
    `Restarts survived: ${state.resumed || 0}`,
    `Still in flight when this process started: ${state.inFlight ? `#${state.inFlight.number}` : "nothing"}`
  ].join("\n");
}

export function fallbackReport(state) {
  const handled = state.handled || [];
  const byPriority = handled.reduce((acc, item) => {
    acc[item.priority] = (acc[item.priority] || 0) + 1;
    return acc;
  }, {});
  const needsYou = handled.filter((item) => item.priority === "P0" || item.priority === "P1");
  const summary = Object.entries(byPriority).map(([priority, count]) => `${priority}: ${count}`).join(", ") || "none";
  return [
    "# Morning report",
    "",
    `The crew ran ${state.cycle} cycles and triaged ${handled.length} issues.`,
    "",
    `By priority: ${summary}.`,
    "",
    needsYou.length
      ? `Needs you: ${needsYou.map((item) => `#${item.number} (${item.priority})`).join(", ")}.`
      : "Nothing needs you: no P0 or P1 came in.",
    "",
    `Restarts survived: ${state.resumed || 0}.`
  ].join("\n");
}

export async function writeReport(state, report = writeMorningReport) {
  let body;
  try {
    body = await report(reportNotes(state));
  } catch (err) {
    warn("report.failed", { message: String(err?.message || err) });
    body = "";
  }
  if (!body || body.length < 20) {
    warn("report.fallback", { reason: "the model returned nothing usable" });
    body = fallbackReport(state);
  }
  mkdirSync(dirname(config.paths.report), { recursive: true });
  writeFileSync(config.paths.report, `${body}\n`);
  info("report.written", { path: config.paths.report, chars: body.length });
  return body;
}

export async function runShift({ hours = config.shiftHours, cycleMinutes = config.cycleMinutes, report = writeMorningReport } = {}) {
  const startedAt = Date.now();
  const deadline = startedAt + hours * 3600_000;
  const state = loadState();
  if (state.inFlight) {
    state.resumed = (state.resumed || 0) + 1;
    info("shift.resume", { interrupted: state.inFlight, cycle: state.cycle, processed: state.processed.length });
  }
  info("shift.start", { hours, cycleMinutes, model: config.model, repo: config.repo, cycle: state.cycle, processed: state.processed.length });

  let cycles = 0;
  while (Date.now() < deadline) {
    await runCycle(state);
    cycles += 1;
    const remaining = deadline - Date.now();
    if (remaining <= 0) break;
    const waitMs = Math.min(cycleMinutes * 60_000, remaining);
    info("cycle.wait", { minutes: Number((waitMs / 60_000).toFixed(1)) });
    await sleep(waitMs);
  }

  await writeReport(state, report);
  info("shift.end", { cycles });
  return state;
}

if (process.argv[1] === import.meta.filename) {
  runShift().catch((err) => {
    error("shift.crashed", { message: String(err?.stack || err) });
    process.exitCode = 1;
  });
}
