// The two agents of the crew, both on Omega.
//   triage  - reads one issue and decides its type, priority and labels.
//   report  - turns the night's log into the morning report.
import { runAgent } from "@future-agi/omega-core";
import { config } from "./config.mjs";

const TYPES = ["bug", "feature", "question", "docs"];
const PRIORITIES = ["P0", "P1", "P2", "P3"];

const TRIAGE_INSTRUCTIONS = `You triage issues for a small open-source repository.
Read the issue and answer with one JSON object and nothing else, in this shape:
{"type":"bug|feature|question|docs","priority":"P0|P1|P2|P3","labels":["one or two short lowercase labels"],"reason":"one sentence"}
Rules: P0 is data loss or a security problem, P1 is a broken feature with no workaround,
P2 is a broken feature with a workaround, P3 is everything else. Do not invent details
that are not in the issue.`;

const REPORT_INSTRUCTIONS = `You write a short morning report for a developer who was asleep.
Use only the facts in the notes you are given. Say what the agents did, what needs a human,
and nothing else. Plain markdown, no more than twelve lines, no preamble.`;

/** Ask the triage agent about one issue. Returns {type, priority, labels, reason} or null. */
export async function triageIssue(issue, run = runAgent) {
  const prompt = `Issue #${issue.number}\nTitle: ${issue.title}\nBody:\n${(issue.body || "(no body)").slice(0, 2000)}`;
  const result = await run({
    name: "Issue triager",
    instructions: TRIAGE_INSTRUCTIONS,
    model: config.model
  }, prompt);
  return parseTriage(result.content);
}

export function parseTriage(text) {
  if (!text) return null;
  const match = String(text).match(/\{[\s\S]*\}/);
  if (!match) return null;
  let raw;
  try {
    raw = JSON.parse(match[0]);
  } catch {
    return null;
  }
  const type = TYPES.includes(raw.type) ? raw.type : "question";
  const priority = PRIORITIES.includes(raw.priority) ? raw.priority : "P3";
  const labels = Array.isArray(raw.labels)
    ? raw.labels.map((label) => String(label).toLowerCase().trim()).filter(Boolean).slice(0, 2)
    : [];
  const reason = typeof raw.reason === "string" ? raw.reason.slice(0, 300) : "";
  return { type, priority, labels, reason };
}

/** Turn the night's notes into the morning report. */
export async function writeMorningReport(notes, run = runAgent) {
  const result = await run({
    name: "Morning reporter",
    instructions: REPORT_INSTRUCTIONS,
    model: config.model
  }, notes);
  return (result.content || "").trim();
}
