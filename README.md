# Night Shift

An Omega agent team that triages a repository's issues while nobody is watching, and leaves a
morning report behind. Built with Tirion for the WeMakeDevs **Night Shift** hackathon.

The job it takes over is the one every small repository has: new issues arrive, nobody sorts them,
and they pile up without a type or a priority. The crew reads each new issue, decides what kind of
issue it is and how urgent, labels it, leaves a one-line reason, and writes a report for the morning.

## The crew

| Agent | What it does | Model call |
| --- | --- | --- |
| `Issue triager` | Reads one issue and answers with `{type, priority, labels, reason}` | one per issue |
| `Morning reporter` | Turns the night's notes into a short report for a human | one per shift |

Both run on [Omega](https://github.com/future-agi/omega) through `runAgent`. The triager never sees
more than one issue at a time, so a bad answer costs one issue, not the night.

## How a night goes

1. **Fetch.** Read the repository's open issues and drop the ones already in the checkpoint.
2. **Triage.** Ask the triager about one issue.
3. **Apply.** Add the labels and leave the comment with the reason.
4. **Checkpoint.** Write `state/checkpoint.json` before the next issue starts.
5. **Wait.** Sleep until the next cycle, then start again.
6. **Report.** At the end of the shift, the reporter writes `runs/morning-report.md`.

Every step appends a timestamped line to `runs/night-shift.log`, which is committed with the run.
That log is the proof the crew worked on its own: it carries the real time of every cycle.

## It survives being pulled

`state/checkpoint.json` holds the issues already handled and the issue that was in flight. Kill the
process in the middle of an issue and start it again: it logs `shift.resume` with the interrupted
issue, keeps the finished ones, and carries on with the rest instead of starting over.

```
npm run shift      # runs a shift; SHIFT_HOURS and CYCLE_MINUTES shape it
npm test           # deterministic tests: the model's replies are replayed, the runtime is real
```

## Run it

```bash
npm install
# a model to think with: any Omega route works, this one is local and free
ollama serve &
ollama pull qwen2.5:7b
cp .env.example .env    # fill GITHUB_TOKEN with a token that can write issues
OMEGA_MODEL=ollama:qwen2.5:7b SHIFT_HOURS=6 npm run shift
```

`GITHUB_DRY_RUN=1` runs the whole shift without touching the repository, which is how the tests and
a first look work.

## What is in here

```
src/config.mjs   the environment, in one place
src/log.mjs      the timestamped log
src/state.mjs    the checkpoint, written atomically
src/github.mjs   the only part that talks to the repository
src/agents.mjs   the two Omega agents
src/shift.mjs    the cycles, the resume, the report
test/            deterministic tests with replayed model replies
runs/            the log and the report of each shift
state/           the checkpoint a restarted process reads
```

## Quality

The main branch passes the event's SonarQube quality gate. Tests run with `npm test`.

## License

Apache-2.0. See [LICENSE](LICENSE).
