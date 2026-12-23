import { censor } from "./crimes.js";

const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const two = (n) => String(n).padStart(2, "0");
const cut = (text, width) => (text.length > width ? `${text.slice(0, width - 1)}…` : text);

export const plural = (n, word) => `${n.toLocaleString("en-US")} ${word}${n === 1 ? "" : "s"}`;

/** The commit that best shows the crime: the largest diff, the latest hour of the night, otherwise the newest. */
function exhibit(charge) {
  const rank = {
    "massive-diff": (c) => c.files.reduce((sum, f) => sum + f.added + f.removed, 0),
    night: (c) => -Math.abs(c.date.hour * 60 + c.date.minute - 200),
  }[charge.id];
  return rank ? charge.commits.reduce((best, c) => (rank(c) > rank(best) ? c : best)) : charge.commits[0];
}

export function renderReport(report, { name, color = true, width = 80, truncated = false } = {}) {
  const paint = (code) => (text) => (color ? `\x1b[${code}m${text}\x1b[0m` : text);
  const [bold, dim, red, yellow] = ["1", "2", "31", "33"].map(paint);
  const inner = Math.min(Math.max(width, 50), 88) - 4;
  const rule = dim("─".repeat(inner));
  const lines = ["", bold(red("RAP SHEET")) + bold(`  ${cut(name, inner - 11)}`), rule];

  if (!report.commits) return [...lines, "No commits match. The witness saw nothing.", ""].map((l) => `  ${l}`).join("\n");

  for (const charge of report.charges) {
    const right = plural(charge.years, "year");
    const left = `${charge.charge}  ×${charge.counts.toLocaleString("en-US")}`;
    const { hash, date, subject } = exhibit(charge);
    const when = `${DAYS[date.weekday]} ${date.year}-${two(date.month)}-${two(date.day)} ${two(date.hour)}:${two(date.minute)}`;
    lines.push(
      bold(charge.charge) + yellow(`  ×${charge.counts.toLocaleString("en-US")}`) + " ".repeat(Math.max(2, inner - left.length - right.length)) + red(right),
      dim(charge.detail),
      dim(cut(`↳ ${hash.slice(0, 7)}  ${when}  ${censor(subject) || "(no message)"}`, inner)),
      "",
    );
  }

  if (report.suspects.length > 1) {
    const top = report.suspects.slice(0, 3).map((s) => `${censor(s.name)} (${s.counts.toLocaleString("en-US")})`);
    lines.push(`${bold("Most wanted")}  ${cut(top.join(", "), inner - 13)}`);
  }

  const share = Math.round((report.guilty / report.commits) * 100);
  lines.push(
    `${bold("Record")}       ${plural(report.guilty, "guilty commit")} out of ${report.commits.toLocaleString("en-US")} (${share}%)`,
    `${bold("Sentence")}     ${bold(red(plural(report.years, "year")))}`,
    `${bold("Verdict")}      ${report.verdict}`,
  );
  if (truncated) lines.push(dim(`Only the newest ${report.commits.toLocaleString("en-US")} commits were investigated. Raise it with --limit.`));
  return [...lines, rule, ""].map((l) => `  ${l}`.trimEnd()).join("\n");
}
