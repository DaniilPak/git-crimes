const GENERATED = /(^|\/)(package-lock\.json|npm-shrinkwrap\.json|yarn\.lock|pnpm-lock\.yaml|bun\.lock|cargo\.lock|poetry\.lock|uv\.lock|gemfile\.lock|composer\.lock|go\.sum|podfile\.lock|package\.resolved)$|(^|\/)(node_modules|vendor|dist|build)\/|\.(min\.js|min\.css|map|svg|snap)$/i;
const SWEARING = /\b(?:wtf|damn(?:ed|it)?|crap(?:py)?|(?:bull)?shit(?:ty)?|(?:mother)?f+u+c+k+(?:ed|ing|er|s)?|goddamn(?:it)?|ffs|bastards?|arse|asshole)\b/gi;
const VAGUE = /^(?:(?:minor|small|quick|more|some|misc|various|random)\s+)?(?:fix(?:e[sd])?|bug ?fix(?:es)?|updates?|updated|chang(?:es?|ed)|stuff|things?|misc|cleanup|tweaks?|edits?|commit|save|temp|tmp|test(?:ing)?|a+s+d+\w*|ok|done|idk|\w{1,2}|(.)\1*)[.!]*$/i;
const PERJURY = /\b(?:final(?:ly)?|last|really|actually|hopefully)\W+(?:\w+\W+){0,2}?(?:fix\w*|works?|working|try|attempt|commit)\b|\b(?:should|must) (?:\w+ )?(?:work|be fixed|fix it)\b|\bfix\w*\b.*\b(?:for real|this time|hopefully|i swear|i promise|final)\b/i;
const FIXING = /^(?:[a-z]+(?:\([^)]*\))?!?:\s*)?(?:hot|bug)?fix(?:e[sd]|ing)?\b|^fix(?:\([^)]*\))?!?:/i;

const ONE_HOUR = 60 * 60 * 1000;
const some = (test) => (commits) => commits.filter(test);
const adds = (test) => some((c) => c.files.some((f) => (f.added > 0 || f.binary) && !f.deleted && test(f.path)));

export function linesChanged(commit) {
  return commit.files.reduce((sum, f) => (GENERATED.test(f.path) ? sum : sum + f.added + f.removed), 0);
}

export function censor(text) {
  return text.replace(SWEARING, (word) => word[0] + "*".repeat(word.length - 1));
}

/** Three or more fixes by one person, each within an hour of the last. The first one is just work. */
function fixSprees(commits) {
  const byAuthor = groupBy(commits, (c) => c.email);
  const guilty = [];
  for (const own of byAuthor.values()) {
    let spree = [];
    const close = () => {
      if (spree.length >= 3) guilty.push(...spree.slice(1));
      spree = [];
    };
    for (const commit of [...own].sort((a, b) => a.date.time - b.date.time)) {
      if (!FIXING.test(commit.subject)) close();
      else {
        if (spree.length && commit.date.time - spree.at(-1).date.time > ONE_HOUR) close();
        spree.push(commit);
      }
    }
    close();
  }
  return guilty;
}

/** Three or more identical subjects in a row for one author. The first commit is just work. */
function repeatedSubjects(commits) {
  const byAuthor = groupBy(commits, (c) => c.email);
  const guilty = [];
  for (const own of byAuthor.values()) {
    let run = [];
    const close = () => {
      if (run.length >= 3) guilty.push(...run.slice(1));
      run = [];
    };
    for (const commit of [...own].sort((a, b) => a.date.time - b.date.time)) {
      if (VAGUE.test(commit.subject)) {
        close();
        continue;
      }
      if (run.length && commit.subject !== run[0].subject) close();
      run.push(commit);
    }
    close();
  }
  return guilty;
}

function groupBy(items, key) {
  const groups = new Map();
  for (const item of items) {
    const group = groups.get(key(item));
    if (group) group.push(item);
    else groups.set(key(item), [item]);
  }
  return groups;
}

/** `years` is the sentence for the first count. Repeat counts add less and less. */
export const CRIMES = [
  { id: "secrets", charge: "Leaking State Secrets", detail: "committed a .env file", years: 25,
    find: adds((p) => /(^|\/)\.env(\.(local|production|prod|development|dev|staging))?$/i.test(p)) },
  { id: "smuggling", charge: "Smuggling", detail: "committed node_modules", years: 20,
    find: adds((p) => /(^|\/)node_modules\//.test(p)) },
  { id: "massive-diff", charge: "Assault with a Massive Diff", detail: "changed 1,000+ lines in one commit", years: 6,
    find: some((c) => !c.isRoot && linesChanged(c) >= 1000) },
  { id: "friday", charge: "Endangering a Weekend", detail: "committed on a Friday after 5 p.m.", years: 5,
    find: some((c) => c.date.weekday === 5 && c.date.hour >= 17) },
  { id: "spree", charge: "Serial Fixing", detail: "fixed the fix, then fixed that", years: 5, find: fixSprees },
  { id: "perjury", charge: "Perjury", detail: 'swore it was "final" or "should work"', years: 5,
    find: some((c) => PERJURY.test(c.subject)) },
  { id: "night", charge: "Coding Under the Influence of 3 a.m.", detail: "committed between midnight and 5 a.m.", years: 4,
    find: some((c) => c.date.hour < 5) },
  { id: "holiday", charge: "Contempt of Family", detail: "committed on Christmas or New Year's Day", years: 4,
    find: some((c) => (c.date.month === 12 && c.date.day === 25) || (c.date.month === 1 && c.date.day === 1)) },
  { id: "vague", charge: "Withholding Evidence", detail: 'wrote "fix", "update" or "stuff" and nothing else', years: 3,
    find: some((c) => VAGUE.test(c.subject)) },
  { id: "repeat-subject", charge: "Repeating Testimony", detail: "reused a subject for three or more commits in a row", years: 3,
    find: repeatedSubjects },
  { id: "revert", charge: "Tampering with the Scene", detail: "reverted a commit", years: 3,
    find: some((c) => /^revert\b/i.test(c.subject)) },
  { id: "swearing", charge: "Disorderly Conduct", detail: "swore in a commit message", years: 2,
    find: some((c) => c.subject.search(SWEARING) >= 0) },
  { id: "wip", charge: "Leaving a Commit Unattended", detail: "committed work in progress", years: 2,
    find: some((c) => /^\W*wip\b/i.test(c.subject)) },
  { id: "shouting", charge: "Disturbing the Peace", detail: "WROTE IT LIKE THIS", years: 2,
    find: some((c) => /^[^a-z]*$/.test(c.subject) && (c.subject.match(/[A-Z]{3,}/g)?.length ?? 0) >= 2) },
  { id: "littering", charge: "Littering", detail: "left .DS_Store or Thumbs.db behind", years: 1,
    find: adds((p) => /(^|\/)(\.DS_Store|Thumbs\.db)$/i.test(p)) },
];

export function sentenceFor(years, counts) {
  return counts ? Math.round(years * (1 + Math.log2(counts))) : 0;
}

const VERDICTS = [
  [0, "Innocent. Nobody believes it."],
  [1, "Community service: writing the docs."],
  [25, "Probation, with a mandatory linter."],
  [60, "Hard time in the legacy codebase."],
  [110, "Maximum security. No merge rights."],
  [170, "Life, without the possibility of rebase."],
];

export function verdictFor(years) {
  return VERDICTS.findLast(([minimum]) => years >= minimum)[1];
}

export function investigate(commits) {
  const charges = CRIMES.map(({ find, years, ...crime }) => {
    const guilty = find(commits);
    return { ...crime, counts: guilty.length, years: sentenceFor(years, guilty.length), commits: guilty };
  })
    .filter((c) => c.counts > 0)
    .sort((a, b) => b.years - a.years || b.counts - a.counts);

  const guilty = new Set(charges.flatMap((c) => c.commits.map((commit) => commit.hash)));
  const years = charges.reduce((sum, c) => sum + c.years, 0);

  // Group by name, since one person often commits from several addresses.
  const suspects = new Map();
  for (const { author } of charges.flatMap((c) => c.commits)) suspects.set(author, (suspects.get(author) ?? 0) + 1);
  const ranked = [...suspects].map(([name, counts]) => ({ name, counts })).sort((a, b) => b.counts - a.counts);

  return { commits: commits.length, guilty: guilty.size, counts: charges.reduce((sum, c) => sum + c.counts, 0), years, verdict: verdictFor(years), charges, suspects: ranked };
}
