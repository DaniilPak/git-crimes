# Contributing

A new crime is a good first pull request, and the [starter issues](https://github.com/DaniilPak/git-crimes/labels/good%20first%20issue) have others. Comment on an issue before you start, so two people don't write the same thing. For an idea of your own, [propose it](https://github.com/DaniilPak/git-crimes/issues/new/choose) first.

## Get it running

You need git and Node 20 or later. There is nothing to install.

1. Fork the repo on GitHub, then clone your fork:

   ```sh
   git clone https://github.com/YOUR-NAME/git-crimes.git
   cd git-crimes
   git switch -c my-change
   ```

2. Run the tests, then run your copy on any repo you have:

   ```sh
   npm test
   node bin/git-crimes.js ../some-other-repo
   ```

| File | What it does |
|---|---|
| `src/crimes.js` | The crimes, the sentences and the verdicts |
| `src/git.js` | Reads the history with `git log` |
| `src/report.js` | Prints the rap sheet |
| `src/poster.js` | Draws the poster and the raccoon |
| `bin/git-crimes.js` | The command and its options |

## Add a crime

This example charges people for emoji. Yours needs the same three changes.

**1. Add the crime** to `CRIMES` in [`src/crimes.js`](src/crimes.js):

```js
{ id: "emoji", charge: "Impersonating a Greeting Card", detail: "used three or more emoji in one message", years: 2,
  find: some((c) => (c.subject.match(/\p{Extended_Pictographic}/gu)?.length ?? 0) >= 3) },
```

`years` is the sentence for the first count. For scale, littering is 1, a Friday evening commit is 5 and a `.env` file is 25.

`find` gets all the commits and returns the guilty ones. Two helpers cover most crimes:

- `some((commit) => …)` looks at one commit at a time.
- `adds((path) => …)` finds commits that add or change a file with a matching path. Deleting a file never counts.

If your crime needs several commits in order, start from `fixSprees` in the same file.

**2. Add a test** to [`test/crimes.test.js`](test/crimes.test.js), above "the law book is complete":

```js
test("emoji", () => {
  accuse("emoji", {
    guilty: ["🎉🎉🎉 Launch day", "Add 🐛 🔥 🚀"],
    innocent: ["🐛 Fix login", "Add the emoji picker"],
  });
});
```

The innocent list matters most. Fill it with normal commits that look a bit like the crime. A string is a commit with that message. If your crime looks at files or dates, use `commit()` instead:

```js
commit("Add parser", { files: ["src/a.js"] }) // adds one line to src/a.js
commit("Remove parser", { files: [{ path: "src/a.js", added: 0, removed: 4, deleted: true }] })
commit("Add parser", { at: "2026-03-10T03:12:00+00:00" })
```

**3. Add a row** to the table under "The law" in the [README](README.md).

Then run `npm test`. It tells you if a step is missing. Run your crime on a few real repos too, because that's where false accusations show up.

### What a commit looks like

| Field | Example |
|---|---|
| `subject` | `"Add parser"`, the first line of the message |
| `author`, `email` | `"Ann"`, `"ann@example.com"` |
| `date.hour`, `date.minute` | `0` to `23` and `0` to `59`, on the author's clock |
| `date.weekday` | `0` is Sunday, `5` is Friday |
| `date.year`, `date.month`, `date.day` | `2026`, `12`, `25`. January is `1` |
| `date.time` | Milliseconds, for comparing two commits |
| `isRoot` | `true` for a repo's first commit |
| `files` | A list of `{ path, added, removed, binary, deleted }`, where `added` and `removed` count lines |

Merge commits and bots are already left out.

### What makes a good crime

- Most developers have done it, and it's obvious why it's on the list.
- It can be read from the commit: its message, date, size or file names.
- It's about the commit, never about who the person is.

## Change something else

- No new dependencies.
- Nothing may leave the user's computer.
- The poster never shows anyone's name or a commit message.
- The suspect is always a raccoon, never a person. Add a screenshot if you change how the poster looks.
- For a bug, add a test that fails without your fix.

## Send it

Commit, push to your fork and open a pull request. One change per pull request is easiest to review. If it's your first one here, the checks start after a maintainer approves them. They run the same `npm test` on Linux, macOS and Windows.

Stuck? Open the pull request as a draft and say where.

Using AI tools is fine. Say so in the pull request, and make sure you understand and have run what you send.
