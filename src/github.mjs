// The only part of the crew that touches the outside world: the repository's issues.
import { config, repoParts } from "./config.mjs";
import { info } from "./log.mjs";

const API = process.env.GITHUB_API_URL || "https://api.github.com";
const TOKEN = process.env.GITHUB_TOKEN || "";

async function call(path, options = {}) {
  if (config.dryRun) {
    info("github.dry-run", { method: options.method || "GET", path });
    return null;
  }
  if (!TOKEN) throw new Error("GITHUB_TOKEN is not set and GITHUB_DRY_RUN is not 1");
  const res = await fetch(`${API}${path}`, {
    ...options,
    headers: {
      Accept: "application/vnd.github+json",
      Authorization: `Bearer ${TOKEN}`,
      "X-GitHub-Api-Version": "2022-11-28",
      "User-Agent": "night-shift-crew",
      ...(options.headers || {})
    }
  });
  if (!res.ok) {
    throw new Error(`GitHub ${options.method || "GET"} ${path} -> ${res.status} ${await res.text()}`);
  }
  return res.status === 204 ? null : res.json();
}

export async function listOpenIssues() {
  if (config.dryRun) {
    return [{ number: 901, title: "Dry run: the export button does nothing", body: "Clicking export closes the dialog and no file arrives.", labels: [] }];
  }
  const { owner, name } = repoParts();
  const issues = await call(`/repos/${owner}/${name}/issues?state=open&per_page=50`);
  return issues.filter((issue) => !issue.pull_request);
}

export async function addLabels(number, labels) {
  const { owner, name } = repoParts();
  return call(`/repos/${owner}/${name}/issues/${number}/labels`, {
    method: "POST",
    body: JSON.stringify({ labels })
  });
}

export async function addComment(number, body) {
  const { owner, name } = repoParts();
  return call(`/repos/${owner}/${name}/issues/${number}/comments`, {
    method: "POST",
    body: JSON.stringify({ body })
  });
}
