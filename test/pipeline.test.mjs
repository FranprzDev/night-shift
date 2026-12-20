// Deterministic tests: the model's replies are replayed through Omega's own provider code
// (no key, no network), and only the GitHub calls are replaced, because they are the side effect.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, rmSync } from "node:fs";

process.env.OMEGA_MODEL = "openai:gpt-4o-mini";
process.env.GITHUB_DRY_RUN = "1";
process.env.STATE_PATH = "/tmp/night-shift-test/state.json";
process.env.LOG_PATH = "/tmp/night-shift-test/night-shift.log";
process.env.REPORT_PATH = "/tmp/night-shift-test/morning-report.md";
process.env.MAX_ISSUES_PER_CYCLE = "3";

const { installNetworkGuard, replyExchange, withReplay } = await import("@future-agi/omega-core/testing");
installNetworkGuard();

const { parseTriage, triageIssue } = await import("../src/agents.mjs");
const { runCycle, commentBody, fallbackReport, reportNotes } = await import("../src/shift.mjs");
const { loadState, saveState } = await import("../src/state.mjs");

const MODEL = "openai:gpt-4o-mini";
const VERDICT = { type: "bug", priority: "P1", labels: ["export"], reason: "The export button closes the dialog without writing a file." };
const ISSUE = { number: 901, title: "Export button does nothing", body: "Clicking export closes the dialog and no file arrives." };

function reset() {
  rmSync("/tmp/night-shift-test", { recursive: true, force: true });
  saveState({ version: 1, startedAt: new Date().toISOString(), cycle: 0, processed: [], inFlight: null, lastRunAt: null, resumed: 0, handled: [] });
}

test("parseTriage reads a plain JSON answer", () => {
  assert.deepEqual(parseTriage(JSON.stringify(VERDICT)), VERDICT);
});

test("parseTriage reads JSON inside a code fence and fixes an unknown priority", () => {
  const fenced = "```json\n" + JSON.stringify({ ...VERDICT, priority: "urgent" }) + "\n```";
  assert.equal(parseTriage(fenced).priority, "P3");
});

test("parseTriage returns null when there is nothing to read", () => {
  assert.equal(parseTriage("I could not decide."), null);
  assert.equal(parseTriage(""), null);
});

test("the triage agent answers through the real Omega runtime", async () => {
  const exchanges = [replyExchange(MODEL, { id: "t1", text: JSON.stringify(VERDICT) })];
  const replay = await withReplay({ exchanges }, () => triageIssue(ISSUE));
  assert.equal(replay.requests.length, 1);
  assert.deepEqual(replay.result, VERDICT);
});

test("a cycle labels the issue, comments on it and checkpoints it", async () => {
  reset();
  const state = loadState();
  const labelled = [];
  const commented = [];
  const handled = await runCycle(state, {
    issues: async () => [ISSUE],
    triage: async () => VERDICT,
    label: async (number, labels) => { labelled.push([number, labels]); },
    comment: async (number, body) => { commented.push([number, body]); }
  });

  assert.equal(handled.length, 1);
  assert.deepEqual(labelled[0], [901, ["bug", "p1", "export"]]);
  assert.match(commented[0][1], /bug · P1/);
  assert.deepEqual(loadState().processed, [901]);
  assert.equal(loadState().inFlight, null);
});

test("a second cycle does not handle the same issue again", async () => {
  const state = loadState();
  let calls = 0;
  const handled = await runCycle(state, {
    issues: async () => [ISSUE],
    triage: async () => { calls += 1; return VERDICT; },
    label: async () => {},
    comment: async () => {}
  });
  assert.equal(calls, 0);
  assert.equal(handled.length, 0);
});

test("a process that died mid-issue comes back with the issue still open", async () => {
  reset();
  const state = loadState();
  state.inFlight = { number: 901, title: ISSUE.title, step: "triage", since: new Date().toISOString() };
  saveState(state);
  const resumed = loadState();
  assert.equal(resumed.inFlight.number, 901);
  assert.deepEqual(resumed.processed, []);
});

test("the fallback report counts what the crew did", () => {
  const report = fallbackReport({ cycle: 3, handled: [{ number: 901, priority: "P1" }], resumed: 1 });
  assert.match(report, /triaged 1 issues/);
  assert.match(report, /Needs you: #901/);
});

test("the notes given to the report agent carry the shift's facts", () => {
  const notes = reportNotes({ startedAt: "2026-12-20T22:00:00Z", cycle: 4, handled: [{ number: 901, title: ISSUE.title, type: "bug", priority: "P1", labels: ["bug"] }], resumed: 1, inFlight: null });
  assert.match(notes, /#901 "Export button does nothing" -> bug\/P1/);
  assert.match(notes, /Restarts survived: 1/);
});
