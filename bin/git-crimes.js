#!/usr/bin/env node
import { spawn } from "node:child_process";
import { mkdtemp, readFile, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { parseArgs } from "node:util";
import { investigate } from "../src/crimes.js";
import { myEmail, readHistory } from "../src/git.js";
import { renderPoster, renderSharePage } from "../src/poster.js";
import { renderReport } from "../src/report.js";

const HELP = `
  git-crimes: every repo has a record.

  Usage
    npx git-crimes [folder] [options]

  Options
    --me              only your own commits
    --author <name>   only commits by this name or email
    --since <date>    start date, for example 2026-01-01 or "1 year ago"
    --until <date>    end date
    --limit <n>       newest commits to read (default 20000)
    --poster [file]   write a wanted poster (default wanted.svg)
    --share           open the poster in your browser to save it as a PNG
    --json            print the results as JSON
    -h, --help        show this help
    -v, --version     show the version

  It only reads your git history. Nothing leaves your computer.
`;

/** Lets --poster be used with or without a file name, which parseArgs can't express. */
function splitPoster(argv) {
  const at = argv.findIndex((a) => a === "--poster" || a.startsWith("--poster="));
  if (at < 0) return { args: argv };
  if (argv[at].includes("=")) return { args: argv.toSpliced(at, 1), poster: argv[at].slice("--poster=".length) || "wanted.svg" };
  const named = argv[at + 1]?.toLowerCase().endsWith(".svg");
  return { args: argv.toSpliced(at, named ? 2 : 1), poster: named ? argv[at + 1] : "wanted.svg" };
}

function openInBrowser(file) {
  const [command, args] =
    process.platform === "darwin" ? ["open", [file]] : process.platform === "win32" ? ["explorer.exe", [file]] : ["xdg-open", [file]];
  spawn(command, args, { stdio: "ignore", detached: true }).on("error", () => {}).unref();
}

async function main() {
  const { args, poster } = splitPoster(process.argv.slice(2));
  const { values, positionals } = parseArgs({
    args,
    allowPositionals: true,
    options: {
      me: { type: "boolean" }, author: { type: "string" }, since: { type: "string" }, until: { type: "string" },
      limit: { type: "string", default: "20000" }, share: { type: "boolean" }, json: { type: "boolean" },
      help: { type: "boolean", short: "h" }, version: { type: "boolean", short: "v" },
    },
  });

  if (values.help) return console.log(HELP);
  if (values.version) return console.log(JSON.parse(await readFile(new URL("../package.json", import.meta.url), "utf8")).version);

  const limit = Number(values.limit);
  if (!Number.isInteger(limit) || limit < 1) throw new Error("--limit must be a whole number above 0.");

  const cwd = resolve(positionals[0] ?? ".");
  const author = values.me ? await myEmail(cwd) : values.author;
  const { name, commits, truncated } = await readHistory({ cwd, author, since: values.since, until: values.until, limit });
  const report = investigate(commits);

  if (values.json) {
    const charges = report.charges.map(({ commits: guilty, ...c }) => ({ ...c, commits: guilty.map((x) => x.hash) }));
    console.log(JSON.stringify({ name, ...report, charges }, null, 2));
  } else {
    const color = !process.env.NO_COLOR && (process.stdout.isTTY || Boolean(process.env.FORCE_COLOR));
    console.log(renderReport(report, { name, color, width: process.stdout.columns, truncated }));
  }

  if (!poster && !values.share) {
    if (!values.json && report.commits) console.log("  Print the wanted poster:  npx git-crimes --share\n");
    return;
  }
  const svg = renderPoster(report, { name });
  if (poster) {
    await writeFile(poster, svg);
    console.error(`  Poster saved to ${poster}`);
  }
  if (values.share) {
    const file = join(await mkdtemp(join(tmpdir(), "git-crimes-")), "wanted.html");
    await writeFile(file, renderSharePage(svg, name));
    openInBrowser(file);
    console.error(`  Poster opened in your browser: ${file}`);
  }
}

main().catch((error) => {
  console.error(`\n  ${error.message}\n`);
  process.exitCode = 1;
});
