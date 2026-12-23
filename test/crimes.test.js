import assert from "node:assert/strict";
import { test } from "node:test";
import { censor, investigate, sentenceFor } from "../src/crimes.js";
import { clean, parseDate, parseLog } from "../src/git.js";

let n = 0;
function commit(subject, { at = "2026-03-10T12:00:00+01:00", files = [], email = "a@example.com", isRoot = false } = {}) {
  return { hash: String(++n).padStart(40, "0"), isRoot, author: email.split("@")[0], email, date: parseDate(at), subject,
    files: files.map((f) => ({ added: 1, removed: 0, binary: false, ...(typeof f === "string" ? { path: f } : f) })) };
}
const charged = (...commits) => Object.fromEntries(investigate(commits).charges.map((c) => [c.id, c.counts]));

test("a good commit is not a crime", () => {
  assert.deepEqual(charged(commit("Add retry to the upload client", { files: ["src/a.js"] })), {});
  assert.equal(investigate([]).years, 0);
});

test("uses the author's clock, not this computer's", () => {
  assert.deepEqual(charged(commit("Add parser", { at: "2026-03-10T03:12:00+09:00" })), { night: 1 });
  assert.deepEqual(charged(commit("Add parser", { at: "2026-03-10T05:00:00-08:00" })), {});
  assert.deepEqual(charged(commit("Add parser", { at: "2026-03-13T17:00:00+14:00" })), { friday: 1 });
  assert.deepEqual(charged(commit("Add parser", { at: "2026-12-25T10:00:00+00:00" })), { holiday: 1 });
});

test("vague messages", () => {
  for (const s of ["fix", "Fixed.", "updates", "minor changes", "asdasd", "asdf", "f", "...", "stuff"]) assert.equal(charged(commit(s)).vague, 1, s);
  for (const s of ["fix login", "Update README", "Test the parser", "add"]) assert.equal(charged(commit(s)).vague, undefined, s);
});

test("perjury", () => {
  for (const s of ["final fix", "really fix it", "last commit", "this should work", "fix tests for real", "fix build this time", "finally working"])
    assert.equal(charged(commit(s)).perjury, 1, s);
  for (const s of ["Render the last rounding step, then try again later", "Add final keyword to the lexer", "Remove last page"])
    assert.equal(charged(commit(s)).perjury, undefined, s);
});

test("swearing is matched as whole words and censored", () => {
  assert.equal(charged(commit("Fix the damn build")).swearing, 1);
  assert.equal(charged(commit("Add Scunthorpe to the shitake list, class assessment")).swearing, undefined);
  assert.equal(censor("Fix the damn build"), "Fix the d*** build");
});

test("massive diffs ignore first commits, lockfiles and generated files", () => {
  const big = (path) => [{ path, added: 900, removed: 100 }];
  assert.equal(charged(commit("Add app", { files: big("src/a.js") }))["massive-diff"], 1);
  assert.equal(charged(commit("Add app", { files: big("src/a.js"), isRoot: true }))["massive-diff"], undefined);
  assert.equal(charged(commit("Add dep", { files: big("web/package-lock.json") }))["massive-diff"], undefined);
});

test("files that should not be there", () => {
  assert.equal(charged(commit("Add config", { files: ["api/.env"] })).secrets, 1);
  assert.equal(charged(commit("Add config", { files: [".env.example", "src/.environment"] })).secrets, undefined);
  assert.equal(charged(commit("Remove config", { files: [{ path: ".env", added: 0, removed: 4 }] })).secrets, undefined);
  assert.equal(charged(commit("Add deps", { files: ["node_modules/x/index.js"] })).smuggling, 1);
  assert.equal(charged(commit("Add icon", { files: [{ path: "img/.DS_Store", added: 0, binary: true }] })).littering, 1);
});

test("a spree needs three fixes by one person, each within an hour", () => {
  const fix = (minute, email) => commit(`fix: button ${minute}`, { at: `2026-03-10T12:${minute}:00+00:00`, email });
  assert.equal(charged(fix("01"), fix("20"), fix("40")).spree, 2);
  assert.equal(charged(fix("01"), fix("20")).spree, undefined);
  assert.equal(charged(fix("01"), fix("20", "b@example.com"), fix("40")).spree, undefined);
});

test("repeat offenses add less and less", () => {
  assert.equal(sentenceFor(5, 0), 0);
  assert.equal(sentenceFor(5, 1), 5);
  assert.equal(sentenceFor(5, 4), 15);
});

test("log parsing skips bots and strips terminal escapes", () => {
  const line = (author, email, subject) => `\x1eabc\x1fdef\x1f${author}\x1f${email}\x1f2026-03-10T12:00:00Z\x1f${subject}\n\n3\t1\ta b.js\n-\t-\timg.png\n`;
  const commits = parseLog(line("Ann", "ann@example.com", "Add \x1b[31mred\x07 text") + line("dependabot[bot]", "x@example.com", "Bump y"));
  assert.equal(commits.length, 1);
  assert.equal(commits[0].subject, "Add  [31mred  text");
  assert.deepEqual(commits[0].files.map((f) => [f.path, f.added, f.binary]), [["a b.js", 3, false], ["img.png", 0, true]]);
  assert.equal(clean("a\u202eb"), "a b");
});
