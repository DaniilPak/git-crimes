# git-crimes

**Every repo has a record.** Find the 3 a.m. commits, the fix-fix-fix sprees and the Friday evening pushes, then print the wanted poster.

```sh
npx git-crimes
```

> **Not on npm yet.** Until it is, use `npx github:DaniilPak/git-crimes` instead.

<img src="docs/wanted.svg" alt="Wanted poster of a pixel-art raccoon for a made-up repo, legacy-monolith, sentenced to 87 years" width="420">

Run it in any git repo. There is nothing to set up, it has no dependencies, and **nothing leaves your computer**.

```text
  RAP SHEET  legacy-monolith
  ────────────────────────────────────────────────────────────────────────────
  Leaking State Secrets  ×1                                           25 years
  committed a .env file
  ↳ 4567ac6  Wed 2026-07-01 12:00  Add local config

  Endangering a Weekend  ×5                                           17 years
  committed on a Friday after 5 p.m.
  ↳ 4d20078  Fri 2026-05-01 17:30  Turn on the new checkout for everyone

  Perjury  ×2                                                         10 years
  swore it was "final" or "should work"
  ↳ 41a24bc  Fri 2026-03-13 18:40  final fix

  Disorderly Conduct  ×1                                               2 years
  swore in a commit message
  ↳ 0e60ed9  Thu 2026-06-11 01:15  why does this d*** test only fail on CI
  …
  Most wanted  Sam (10), Kit (5), Robin (3)
  Sentence     87 years
  Verdict      Hard time in the legacy codebase.
```

## Share it

```sh
npx git-crimes --share            # open the poster and save it as a PNG
npx git-crimes --poster           # write wanted.svg, ready for a README
npx git-crimes --me               # only your own crimes
npx git-crimes --since 2026-01-01 # this year's crimes
```

The poster shows the repo's name and the totals. It never shows anyone's name or any commit message.

Install it with `npm install -g git-crimes` and it becomes a git command: `git crimes`.

## The law

| Charge | What you did |
|---|---|
| Leaking State Secrets | Committed a `.env` file |
| Smuggling | Committed `node_modules` |
| Assault with a Massive Diff | Changed 1,000+ lines in one commit |
| Endangering a Weekend | Committed on a Friday after 5 p.m. |
| Serial Fixing | Fixed the fix, then fixed that |
| Perjury | Swore it was "final" or "should work" |
| Coding Under the Influence of 3 a.m. | Committed between midnight and 5 a.m. |
| Contempt of Family | Committed on Christmas or New Year's Day |
| Withholding Evidence | Wrote "fix", "update" or "stuff" and nothing else |
| Repeating Testimony | Reused the same subject for three or more consecutive commits by one author (except vague subjects) |
| Tampering with the Scene | Reverted a commit |
| Disorderly Conduct | Swore in a commit message |
| Leaving a Commit Unattended | Committed work in progress |
| Disturbing the Peace | WROTE IT LIKE THIS |
| Littering | Left `.DS_Store` or `Thumbs.db` behind |

Times come from each author's own clock. Merges, bots, lockfiles, generated files and a repo's first commit don't count.

**One charge is serious.** If you're accused of Leaking State Secrets, check that file. Deleting it isn't enough, because it stays in the history, so replace any keys that were in it.

## Options

| Option | |
|---|---|
| `[folder]` | Repo to investigate (default: the current one) |
| `--me` | Only your own commits |
| `--author <name>` | Only commits by this name or email |
| `--since <date>`, `--until <date>` | Only commits in these dates |
| `--limit <n>` | Newest commits to read (default: 20,000) |
| `--poster [file.svg]` | Write the poster |
| `--share` | Open the poster in your browser |
| `--json` | Print the results as JSON |

It needs Node 20 or later.

## Propose a new law

Know a crime that's missing? Most take about five lines. See [CONTRIBUTING.md](CONTRIBUTING.md).

It's a joke, not a performance review. Please don't use it as one.

[MIT](LICENSE)
