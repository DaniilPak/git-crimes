import { spawn } from "node:child_process";
import { basename } from "node:path";

const RECORD = "\x1e";
const FIELD = "\x1f";
const BOT = /\[bot\]|^(dependabot|renovate|github-actions|semantic-release-bot)\b/i;

function git(args, cwd) {
  return new Promise((resolve, reject) => {
    const child = spawn("git", args, { cwd, stdio: ["ignore", "pipe", "pipe"] });
    const out = [];
    let err = "";
    child.stdout.on("data", (chunk) => out.push(chunk));
    child.stderr.on("data", (chunk) => (err += chunk));
    child.on("error", (error) =>
      reject(error.code === "ENOENT" ? new Error("git is not installed, or that folder does not exist.") : error),
    );
    child.on("close", (code) =>
      code === 0 ? resolve(Buffer.concat(out).toString("utf8")) : reject(new Error(err.trim() || `git exited with ${code}`)),
    );
  });
}

/** Commit text is untrusted: drop control characters so it can't send escape codes to the terminal. */
export function clean(text) {
  // eslint-disable-next-line no-control-regex
  return text.replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g, " ").trim();
}

/** Reads the author's own clock from an ISO date, ignoring the timezone of this machine. */
export function parseDate(iso) {
  const [, y, mo, d, h, mi] = iso.match(/^(\d{4})-(\d\d)-(\d\d)T(\d\d):(\d\d)/).map(Number);
  return { year: y, month: mo, day: d, hour: h, minute: mi, weekday: new Date(Date.UTC(y, mo - 1, d)).getUTCDay(), time: Date.parse(iso) };
}

export function parseLog(raw) {
  const commits = [];
  for (const record of raw.split(RECORD)) {
    if (!record.trim()) continue;
    const [hash, parents, author, email, iso, rest = ""] = record.split(FIELD);
    if (!/^\d{4}-/.test(iso ?? "") || BOT.test(author) || BOT.test(email)) continue;
    const [subject, ...lines] = rest.split("\n");
    const files = [];
    const deleted = new Set(); // From --summary, since line counts can't show that a binary file was deleted
    for (const line of lines) {
      const match = line.match(/^(\d+|-)\t(\d+|-)\t(.+)$/);
      if (match) files.push({ added: Number(match[1]) || 0, removed: Number(match[2]) || 0, binary: match[1] === "-", path: match[3] });
      const gone = line.match(/^ delete mode \d+ (.+)$/);
      if (gone) deleted.add(gone[1]);
    }
    for (const file of files) file.deleted = deleted.has(file.path);
    commits.push({ hash, isRoot: !parents, author: clean(author), email: email.toLowerCase(), date: parseDate(iso), subject: clean(subject), files });
  }
  return commits;
}

export async function readHistory({ cwd = process.cwd(), author, since, until, limit = 20000 } = {}) {
  const root = (await git(["rev-parse", "--show-toplevel"], cwd)).trim();
  if (!(await git(["rev-list", "-n", "1", "--all"], root)).trim()) throw new Error("No commits yet. Suspiciously clean.");

  const args = ["log", "--no-merges", "--no-renames", "--numstat", "--summary", `--max-count=${limit}`];
  args.push(`--pretty=format:${RECORD}%H${FIELD}%P${FIELD}%aN${FIELD}%aE${FIELD}%aI${FIELD}%s`);
  if (author) args.push("--regexp-ignore-case", "--fixed-strings", `--author=${author}`);
  if (since) args.push(`--since=${since}`);
  if (until) args.push(`--until=${until}`);

  const commits = parseLog(await git(["-c", "core.quotePath=false", "-c", "log.showSignature=false", ...args], root));
  return { name: clean(basename(root)), commits, truncated: commits.length >= limit };
}

export async function myEmail(cwd = process.cwd()) {
  const email = (await git(["config", "user.email"], cwd).catch(() => "")).trim();
  if (!email) throw new Error("--me needs git to know who you are. Set user.email, or use --author.");
  return email;
}
