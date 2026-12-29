import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { censor, CRIMES, investigate, sentenceFor } from "../src/crimes.js";
import { clean, parseDate, parseLog } from "../src/git.js";

let n = 0;
/** A made-up commit. Without options it's innocent: a Tuesday at noon, with no files. */
function commit(subject, { at = "2026-03-10T12:00:00+01:00", files = [], email = "a@example.com", isRoot = false } = {}) {
  return { hash: String(++n).padStart(40, "0"), isRoot, author: email.split("@")[0], email, date: parseDate(at), subject,
    files: files.map((f) => ({ added: 1, removed: 0, binary: false, deleted: false, ...(typeof f === "string" ? { path: f } : f) })) };
}
const charged = (...commits) => Object.fromEntries(investigate(commits).charges.map((c) => [c.id, c.counts]));

const tried = new Set();
/** Checks one crime against commits that are guilty and similar ones that are innocent. A string is a commit with that message. */
function accuse(id, { guilty, innocent }) {
  tried.add(id);
  assert.ok(CRIMES.some((c) => c.id === id), `there is no crime with the id "${id}" in src/crimes.js`);
  const check = (example, expected) => {
    const suspect = typeof example === "string" ? commit(example) : example;
    const { subject, date, files } = suspect;
    const verdict = expected ? "should be guilty" : "should be innocent";
    assert.equal(id in charged(suspect), expected, `${id}: this commit ${verdict}: ${JSON.stringify({ subject, date, files })}`);
  };
  assert.ok(guilty.length && innocent.length, `${id}: give at least one guilty and one innocent commit`);
  for (const example of guilty) check(example, true);
  for (const example of innocent) check(example, false);
}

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

test("nights, Fridays and holidays", () => {
  const at = (iso) => commit("Add parser", { at: `${iso}:00+00:00` });
  accuse("night", { guilty: [at("2026-03-10T00:00"), at("2026-03-10T04:59")], innocent: [at("2026-03-10T05:00"), at("2026-03-10T23:59")] });
  accuse("friday", { guilty: [at("2026-03-13T17:00"), at("2026-03-13T23:59")], innocent: [at("2026-03-13T16:59"), at("2026-03-12T18:00")] });
  accuse("holiday", { guilty: [at("2026-12-25T10:00"), at("2026-01-01T10:00")], innocent: [at("2026-12-24T10:00"), at("2026-01-02T10:00")] });
});

test("vague messages", () => {
  accuse("vague", {
    guilty: ["fix", "Fixed.", "updates", "minor changes", "asdasd", "asdf", "f", "...", "stuff"],
    innocent: ["fix login", "Update README", "Test the parser", "add"],
  });
});

test("perjury", () => {
  accuse("perjury", {
    guilty: ["final fix", "really fix it", "last commit", "this should work", "fix tests for real", "fix build this time", "finally working"],
    innocent: ["Render the last rounding step, then try again later", "Add final keyword to the lexer", "Remove last page"],
  });
});

test("swearing is matched as whole words and censored", () => {
  accuse("swearing", {
    guilty: ["Fix the damn build"],
    innocent: ["Add Scunthorpe to the shitake list, class assessment"],
  });
  assert.equal(censor("Fix the damn build"), "Fix the d*** build");
});

test("reverts", () => {
  accuse("revert", {
    guilty: ['Revert "Add the pricing page"', "revert: feat: add the pricing page"],
    innocent: ["Add a revert button to the editor", "Reverted text is now shown in gray"],
  });
});

test("work in progress", () => {
  accuse("wip", {
    guilty: ["WIP", "wip: pricing page", "[WIP] Pricing page"],
    innocent: ["Wipe the cache on logout", "Hide pages marked as WIP"],
  });
});

test("shouting", () => {
  accuse("shouting", {
    guilty: ["FIX THE BUILD", "WHY IS THIS NOT WORKING!!!"],
    innocent: ["README", "Update the HTTP API docs", "Parse JSON"],
  });
});

test("massive diffs ignore first commits, lockfiles and generated files", () => {
  const big = (path) => [{ path, added: 900, removed: 100 }];
  accuse("massive-diff", {
    guilty: [commit("Add app", { files: big("src/a.js") })],
    innocent: [
      commit("Add app", { files: [{ path: "src/a.js", added: 900, removed: 99 }] }),
      commit("Add app", { files: big("src/a.js"), isRoot: true }),
      commit("Add dep", { files: big("web/package-lock.json") }),
    ],
  });
});

test("files that should not be there", () => {
  const adding = (...files) => commit("Add things", { files });
  accuse("secrets", {
    guilty: [adding("api/.env"), adding(".env.production")],
    innocent: [adding(".env.example", "src/.environment"), commit("Remove config", { files: [{ path: ".env", added: 0, removed: 4 }] })],
  });
  accuse("smuggling", { guilty: [adding("node_modules/x/index.js")], innocent: [adding("docs/node_modules.md")] });
  accuse("littering", { guilty: [adding({ path: "img/.DS_Store", added: 0, binary: true })], innocent: [adding("src/DS_Store.js")] });
});

test("a spree needs three fixes by one person, each within an hour", () => {
  const fix = (minute, email) => commit(`fix: button ${minute}`, { at: `2026-03-10T12:${minute}:00+00:00`, email });
  assert.equal(charged(fix("01"), fix("20"), fix("40")).spree, 2);
  assert.equal(charged(fix("01"), fix("20")).spree, undefined);
  assert.equal(charged(fix("01"), fix("20", "b@example.com"), fix("40")).spree, undefined);
});

test("identical subjects need three consecutive commits by one author", () => {
  tried.add("repeat-subject");
  const repeat = (minute, email, subject = "address review comments") =>
    commit(subject, { at: `2026-03-10T12:${minute}:00+00:00`, email });
  const a = repeat("01"), b = repeat("10"), c = repeat("20"), d = repeat("30");
  const other = repeat("15", "b@example.com");

  // Chronological per-author ordering, even if another author intervenes and
  // the input is newest-first like git log.
  const charge = investigate([d, c, other, b, a]).charges.find((x) => x.id === "repeat-subject");
  assert.deepEqual(charge?.commits.map((x) => x.hash), [b.hash, c.hash, d.hash]);
  assert.equal(charged(a, b, c)["repeat-subject"], 2);
  assert.equal(charged(a, b)["repeat-subject"], undefined);
  assert.equal(charged(a, other, c)["repeat-subject"], undefined);

  // A different subject by the same author ends the run, even if it returns
  // later. Exact equality is case-sensitive.
  assert.equal(charged(a, repeat("05", undefined, "Add tests"), b, repeat("15", undefined, "Address review comments"), c)["repeat-subject"], undefined);
  assert.equal(charged(a, repeat("05", undefined, "Address review comments"), b)["repeat-subject"], undefined);
  // Two separate qualifying runs both count; there is no one-hour limit in
  // the repeated-subject rule.
  const later = (day) => commit("Address more feedback", { at: `2026-03-${day}T12:00:00+00:00` });
  assert.equal(charged(a, b, c, later("11"), later("12"), later("13"))["repeat-subject"], 4);
});

test("identical vague subjects are charged only as Withholding Evidence", () => {
  const fixes = ["01", "10", "20"].map((minute) =>
    commit("update", { at: `2026-03-10T12:${minute}:00+00:00` }));
  assert.equal(charged(...fixes).vague, 3);
  assert.equal(charged(...fixes)["repeat-subject"], undefined);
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

test("the law book is complete", () => {
  const readme = readFileSync(new URL("../README.md", import.meta.url), "utf8");
  assert.equal(new Set(CRIMES.map((c) => c.id)).size, CRIMES.length, "two crimes have the same id");
  for (const { id, charge, detail, years } of CRIMES) {
    assert.ok(charge && detail, `${id}: needs a charge and a detail`);
    assert.ok(Number.isInteger(years) && years > 0, `${id}: years must be a whole number above 0`);
    assert.ok(readme.includes(`| ${charge} |`), `${id}: add "${charge}" to the table in README.md`);
    // Sprees need several commits, so they have their own test above.
    assert.ok(tried.has(id) || id === "spree", `${id}: add accuse("${id}", { guilty: […], innocent: […] }) to a test above this one`);
  }
});
