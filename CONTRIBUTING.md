# Contributing

New crimes are welcome, and a good first pull request.

## Add a crime

1. Add an entry to `CRIMES` in [`src/crimes.js`](src/crimes.js):

   ```js
   { id: "emoji", charge: "Impersonating a Greeting Card", detail: "used three or more emoji in one message", years: 2,
     find: some((c) => (c.subject.match(/\p{Extended_Pictographic}/gu)?.length ?? 0) >= 3) },
   ```

   `years` is the sentence for the first count. For scale, littering is 1 and committing a `.env` file is 25.

2. Add a test to [`test/crimes.test.js`](test/crimes.test.js) with commits that are guilty **and** similar ones that are innocent. False accusations are the main thing reviewers look for.
3. Add a row to the table in the README.
4. Run `npm test`. There is nothing to install.

## What makes a good crime

- Most developers have done it, and it's obvious why it's on the list.
- It can be read from the commit: its message, date, size or file names.
- It's about the commit, never about who the person is.

Every commit has `subject`, `author`, `email`, `date` (`hour`, `weekday`, `month`, `day` on the author's clock), `isRoot` and `files` (`path`, `added`, `removed`, `binary`).

Using AI tools is fine. Say so in the pull request, and make sure you understand and have run what you send.
