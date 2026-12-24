// Builds the word lists. Run by hand with "npm run wordlists" and commit the output.
// The rules are described under "Dictionary" in PLAN.md.
import { copyFileSync, readFileSync, writeFileSync } from "node:fs";

const root = new URL("../", import.meta.url);
const scowl = new URL("node_modules/wordlist-english/", root);
const SIZES = [10, 20, 35, 40, 50, 55, 60, 70];
const DIALECTS = ["english", "american", "australian", "british", "canadian"];
const ANSWER_SIZES = [10, 20, 35];
const ANSWER_DIALECTS = ["english", "american", "british"];

const read = (path: string) => readFileSync(new URL(path, root), "utf8");
const isFive = (word: string) => /^[a-z]{5}$/.test(word);
const sorted = (words: Iterable<string>) => [...new Set(words)].sort();

function readScowl(dialects: string[], sizes: number[]): string[] {
  return dialects.flatMap((dialect) =>
    sizes.flatMap((size) => {
      const file = new URL(`${dialect}-words-${String(size)}.json`, scowl);
      return JSON.parse(readFileSync(file, "utf8")) as string[];
    }),
  );
}

/** Reads a hand-kept list: one word per line, "#" starts a comment. */
function readHandKept(name: string): Set<string> {
  const words = read(`tools/${name}`)
    .split("\n")
    .map((line) => line.replace(/#.*/, "").trim())
    .filter((line) => line !== "");
  const seen = new Set<string>();
  for (const word of words) {
    if (!isFive(word)) throw new Error(`${name}: "${word}" is not five letters a to z`);
    if (seen.has(word)) throw new Error(`${name}: "${word}" is listed twice`);
    seen.add(word);
  }
  return seen;
}

const enable = read("tools/raw/enable1.txt").split(/\r?\n/);
const yawl = read("tools/raw/yawl.txt").split(/\r?\n/);
const scowlAll = readScowl(DIALECTS, SIZES);
const blocklist = readHandKept("blocklist.txt");
const exclude = readHandKept("answers-exclude.txt");
const extra = readHandKept("answers-extra.txt");

// Rule 4: a word is inflected when a rule matches its ending and the shorter word exists.
const known = new Set([...enable, ...scowlAll].filter((word) => /^[a-z]+$/.test(word)));
const RULES: { name: string; matches: (word: string) => boolean }[] = [
  { name: "S", matches: (w) => /[^s]s$/.test(w) && known.has(w.slice(0, -1)) },
  { name: "ES", matches: (w) => w.endsWith("es") && known.has(w.slice(0, -2)) },
  { name: "IES", matches: (w) => w.endsWith("ies") && known.has(`${w.slice(0, -3)}y`) },
  {
    name: "ED",
    matches: (w) => /[^e]ed$/.test(w) && (known.has(w.slice(0, -2)) || known.has(w.slice(0, -1))),
  },
  { name: "IED", matches: (w) => w.endsWith("ied") && known.has(`${w.slice(0, -3)}y`) },
];

const union = sorted([...enable, ...yawl, ...scowlAll].filter(isFive));
const allowed = union.filter((word) => !blocklist.has(word));
const allowedSet = new Set(allowed);

const candidates = sorted(readScowl(ANSWER_DIALECTS, ANSWER_SIZES).filter(isFive));
const removed = new Map<string, string[]>();
const kept: string[] = [];
for (const word of candidates) {
  const reason =
    RULES.find((rule) => rule.matches(word))?.name ??
    (blocklist.has(word) ? "blocklist" : exclude.has(word) ? "exclude" : undefined);
  if (reason === undefined) kept.push(word);
  else removed.set(reason, [...(removed.get(reason) ?? []), word]);
}
const answers = sorted([...kept, ...extra]);

// Mistakes in the hand-kept files stop the build.
const problems: string[] = [];
for (const word of answers) if (!allowedSet.has(word)) problems.push(`answer not allowed: ${word}`);
for (const word of blocklist) if (!union.includes(word)) problems.push(`blocklist, not in any source: ${word}`);
for (const word of exclude) if (!removed.get("exclude")?.includes(word)) problems.push(`exclude, has no effect: ${word}`);
for (const word of extra) if (kept.includes(word)) problems.push(`extra, has no effect: ${word}`);
const variants = JSON.parse(read("src/data/variants-v1.json")) as string[][];
const variantWords = variants.flat();
for (const word of variantWords) if (!allowedSet.has(word)) problems.push(`variant not allowed: ${word}`);
if (new Set(variantWords).size !== variantWords.length) problems.push("a word is in two variant groups");
if (problems.length > 0) throw new Error(`\n${problems.join("\n")}`);

const toJson = (words: string[]) => `[\n${words.map((word) => `"${word}"`).join(",\n")}\n]\n`;
writeFileSync(new URL("src/data/answers-v1.json", root), toJson(answers));
writeFileSync(new URL("src/data/allowed.json", root), toJson(allowed));
copyFileSync(new URL("Copyright", scowl), new URL("public/scowl-copyright.txt", root));

function columns(words: string[], perRow = 12): string {
  const rows: string[] = [];
  for (let i = 0; i < words.length; i += perRow) rows.push(words.slice(i, i + perRow).join("  "));
  return `\`\`\`\n${rows.join("\n")}\n\`\`\``;
}

const TITLES: Record<string, string> = {
  S: "Rule 4: ends in S",
  ES: "Rule 4: ends in ES",
  IES: "Rule 4: ends in IES",
  ED: "Rule 4: ends in ED",
  IED: "Rule 4: ends in IED",
  exclude: "answers-exclude.txt",
  blocklist: "blocklist.txt",
};
const count = (n: number) => n.toLocaleString("en-GB");
const letters = [...new Set(answers.map((word) => word.charAt(0)))];
const report = [
  "# Word list report",
  "Written by `npm run wordlists`. Do not edit by hand.",
  "## Counts",
  [
    "| List | Words |",
    "| --- | --- |",
    `| Allowed guesses | ${count(allowed.length)} |`,
    `| Answer candidates | ${count(candidates.length)} |`,
    ...Object.entries(TITLES).map(([k, t]) => `| Removed: ${t} | ${count(removed.get(k)?.length ?? 0)} |`),
    `| Added: answers-extra.txt | ${count(extra.size)} |`,
    `| **Answers** | **${count(answers.length)}** |`,
    `| Days in a cycle | ${count(Math.floor(answers.length / 8))} |`,
  ].join("\n"),
  "## Spelling variants",
  variants.map((group) => `- ${group.join(" / ")}`).join("\n"),
  "## Answers",
  ...letters.flatMap((letter) => {
    const words = answers.filter((word) => word.startsWith(letter));
    return [`### ${letter.toUpperCase()} (${String(words.length)})`, columns(words)];
  }),
  "## Added by hand",
  columns([...extra]),
  "## Removed from the answers",
  "Each word is listed under the first rule that matched. All except those from the blocklist can still be guessed.",
  ...Object.entries(TITLES).flatMap(([k, t]) => [`### ${t}`, columns(removed.get(k) ?? [])]),
];
writeFileSync(new URL("tools/wordlist-report.md", root), `${report.join("\n\n")}\n`);
console.log(`${count(answers.length)} answers, ${count(allowed.length)} allowed guesses`);
