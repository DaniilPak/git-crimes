import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, before, test } from "node:test";
import { fileURLToPath } from "node:url";

const cli = fileURLToPath(new URL("../bin/git-crimes.js", import.meta.url));
const windows = process.platform === "win32";
let dir;
const run = (...args) => spawnSync(process.execPath, [cli, ...args], { cwd: dir, encoding: "utf8", env: { ...process.env, NO_COLOR: "1" } });

before(() => {
  dir = mkdtempSync(join(tmpdir(), windows ? "crimes & " : "crimes <&> ")); // Windows forbids < and > in names
  const git = (args, env) => execFileSync("git", ["-c", "commit.gpgsign=false", ...args], { cwd: dir, env: { ...process.env, ...env } });
  git(["init", "-q"]);
  const commit = (name, message, date) => {
    writeFileSync(join(dir, "a.txt"), message + date);
    git(["add", "."]);
    const env = { GIT_AUTHOR_NAME: name, GIT_AUTHOR_EMAIL: `${name}@example.com`, GIT_COMMITTER_NAME: name, GIT_COMMITTER_EMAIL: `${name}@example.com`, GIT_AUTHOR_DATE: date, GIT_COMMITTER_DATE: date };
    git(["commit", "-q", "-m", message], env);
  };
  commit("ann", "Add the first page", "2026-03-10T12:00:00+0000");
  commit("ann", "stuff", "2026-03-11T03:10:00+0000");
  commit("bob", "fix the damn thing", "2026-03-13T18:00:00+0000");
});
after(() => rmSync(dir, { recursive: true, force: true }));

test("prints a rap sheet without color codes", () => {
  const { stdout, status } = run();
  assert.equal(status, 0);
  assert.match(stdout, /RAP SHEET/);
  assert.match(stdout, /Endangering a Weekend +×1/);
  assert.match(stdout, /fix the d\*\*\* thing/);
  assert.doesNotMatch(stdout, /\x1b|damn/);
});

test("filters by author and date", () => {
  const report = (...args) => JSON.parse(run("--json", ...args).stdout);
  assert.equal(report().commits, 3);
  assert.equal(report("--author", "bob").commits, 1);
  assert.equal(report("--until", "2026-03-12").commits, 2);
  assert.match(run("--author", "nobody").stdout, /No commits match/);
});

test("the poster is valid, escaped, and never shows names or commit messages", () => {
  const { status } = run("--poster", "out.svg");
  assert.equal(status, 0);
  const svg = readFileSync(join(dir, "out.svg"), "utf8");
  assert.match(svg, /^<svg /);
  assert.match(svg, windows ? /CRIMES &#38; / : /CRIMES &#60;&#38;&#62; /);
  assert.doesNotMatch(svg, /ann|bob|stuff|damn|NaN|undefined/);
});

test("deleting a file is not a crime, even a binary one", () => {
  const repo = mkdtempSync(join(tmpdir(), "crimes-deleted-"));
  try {
    const env = { ...process.env, GIT_AUTHOR_DATE: "2026-03-10T12:00:00+0000" };
    const git = (...args) => execFileSync("git", ["-c", "commit.gpgsign=false", "-c", "user.name=ann", "-c", "user.email=ann@example.com", ...args], { cwd: repo, env });
    git("init", "-q");
    writeFileSync(join(repo, ".DS_Store"), Buffer.from([0, 1, 2, 0]));
    git("add", "-f", ".");
    git("commit", "-q", "-m", "Add the first page");
    rmSync(join(repo, ".DS_Store"));
    git("commit", "-q", "-a", "-m", "Remove the leftover file");
    const { charges } = JSON.parse(spawnSync(process.execPath, [cli, repo, "--json"], { encoding: "utf8" }).stdout);
    assert.deepEqual(charges.map((c) => [c.id, c.counts]), [["littering", 1]]);
  } finally {
    rmSync(repo, { recursive: true, force: true });
  }
});

test("filibustering excludes the commit body and reverts", () => {
  const repo = mkdtempSync(join(tmpdir(), "crimes-long-subject-"));
  try {
    const env = { ...process.env, GIT_AUTHOR_DATE: "2026-03-10T12:00:00+0000", GIT_COMMITTER_DATE: "2026-03-10T12:00:00+0000" };
    const git = (...args) => execFileSync("git", ["-c", "commit.gpgsign=false", "-c", "user.name=ann", "-c", "user.email=ann@example.com", ...args], { cwd: repo, env, encoding: "utf8" });
    git("init", "-q");
    const subject = "Describe the change ".padEnd(100, "x");
    git("commit", "-q", "--allow-empty", "-m", subject);
    git("commit", "-q", "--allow-empty", "-m", "Add parser", "-m", "Long explanation ".repeat(20));
    writeFileSync(join(repo, "a.txt"), "a");
    git("add", "a.txt");
    git("commit", "-q", "-m", subject + "x");
    const guilty = git("rev-parse", "HEAD").trim();
    git("revert", "--no-edit", "HEAD");
    const result = spawnSync(process.execPath, [cli, repo, "--json"], { encoding: "utf8" });
    assert.equal(result.status, 0, result.stderr);
    const charge = JSON.parse(result.stdout).charges.find((c) => c.id === "filibustering");
    assert.equal(charge?.counts, 1);
    assert.deepEqual(charge.commits, [guilty]);
  } finally {
    rmSync(repo, { recursive: true, force: true });
  }
});

test("fails clearly", () => {
  const bad = run("--limit", "0");
  assert.equal(bad.status, 1);
  assert.match(bad.stderr, /--limit/);
  const outside = spawnSync(process.execPath, [cli, tmpdir()], { encoding: "utf8" });
  assert.equal(outside.status, 1);
  assert.match(outside.stderr, /not a git repository/);
});
