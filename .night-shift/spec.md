Work with your tools, not with prose. Create every file with your file-writing tool and run the tests with your shell tool. Do not paste file contents into your answer: write the files.

You are building a Node.js project in this empty folder. Read this whole task first, then write the files. Keep every file small and readable.

PROJECT: an Omega agent team that triages a GitHub repository's issues overnight.

Requirements:
1. Node.js 22, ES modules, no build step, no TypeScript.
2. Install and use Omega: @future-agi/omega-core from npm. The agents run through Omega's runAgent.
3. Two agents:
   - "Issue triager": given one issue (title and body), answer with a single JSON object:
     {"type":"bug|feature|question|docs","priority":"P0|P1|P2|P3","labels":["one or two short lowercase labels"],"reason":"one sentence"}
     P0 is data loss or a security problem, P1 is a broken feature with no workaround, P2 is a broken feature with a workaround, P3 is everything else.
   - "Morning reporter": given plain notes about the night, write a short markdown report for a human, at most twelve lines, using only the facts in the notes.
4. The shift loop: read the repository's open issues from the GitHub REST API, skip the ones already handled, triage up to three per cycle, add the labels, leave a comment with the reason, and then wait for the next cycle. Cycles run for a configurable number of hours.
5. Durability: save progress to state/checkpoint.json after every step, writing a temporary file and renaming it, so a process killed in the middle of an issue comes back, keeps the finished issues, and carries on with the rest. Log a "shift.resume" line when it starts with an issue in flight.
6. Logging: append one timestamped line per step to runs/night-shift.log, in the form "2026-12-20T23:04:11.512Z INFO cycle.start {...}".
7. At the end of the shift the reporter writes runs/morning-report.md.
8. Environment: OMEGA_MODEL (default ollama:qwen2.5:7b), GITHUB_TOKEN, GITHUB_REPOSITORY, CYCLE_MINUTES (default 20), SHIFT_HOURS (default 6), MAX_ISSUES_PER_CYCLE (default 3), GITHUB_DRY_RUN=1 to run without touching the repository.
9. Files: src/config.mjs, src/log.mjs, src/state.mjs, src/github.mjs, src/agents.mjs, src/shift.mjs, test/pipeline.test.mjs, .env.example, README.md, package.json with scripts "shift" and "test".
10. Tests: use node:test and Omega's @future-agi/omega-core/testing withReplay and replyExchange so the model's replies are replayed with no API key and no network. Cover: parsing the triager's JSON, one full cycle, a second cycle that does not repeat an issue, and a restart that keeps the checkpoint.
11. No secrets in the code. Never hardcode a token.

Write the files, run the tests with node --test, and fix them until they pass.
