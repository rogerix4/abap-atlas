/**
 * Checks the Markdown in this repository against the rules the project holds itself to.
 *
 *   npx tsx gates/md-check.ts          # every public document
 *   npm run md                           # same, through the package script
 *
 * It enforces the rules a machine can decide: privacy tokens, em dashes, untagged code fences,
 * heading level jumps, local absolute paths and broken relative links. The rules about voice and
 * structure stay human. Every rule that had to compare against the tool catalogue moved out with the
 * catalogue: this gate reads the documents in this repository and nothing else.
 */
import { existsSync, readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";

interface Problem {
  file: string;
  line: number;
  rule: string;
  detail: string;
}

const PUBLIC = [
  "README.md",
  "CONTRIBUTING.md",
  "SECURITY.md",
  "AGENTS.md",
  "CLAUDE.md",
  "GEMINI.md",
  "CONVENTIONS.md",
  "CODE_OF_CONDUCT.md",
  ".github/PULL_REQUEST_TEMPLATE.md",
  ".github/copilot-instructions.md",
  ".github/instructions/abap-atlas.instructions.md",
  ".clinerules/abap-atlas.md",
  "docs/CONFIGURATION.md",
  "docs/ARCHITECTURE.md",
  "docs/DIAGRAMS.md",
  "docs/DEVELOPMENT.md",
  "docs/MARKDOWN-STYLE.md",
  "docs/RELEASE-PROFILE.md",
  "README.zh-CN.md",
  "docs/CONFIGURATION.zh-CN.md",
  "docs/ARCHITECTURE.zh-CN.md",
  "docs/DIAGRAMS.zh-CN.md",
  "docs/RELEASE-PROFILE.zh-CN.md",
  "LICENSE",
];

/**
 * Hosts, system ids and user names from a real landscape must never reach a document. The list
 * lives in `.local/md-private.json` (gitignored) so the values themselves stay out of the
 * repository; this file only carries the generic shapes.
 */
const PRIVATE_PATTERNS: Array<[RegExp, string]> = [
  [/\b(?:10|192\.168|172\.(?:1[6-9]|2\d|3[01]))\.\d{1,3}\.\d{1,3}\.\d{1,3}\b/, "private address"],
];

const PRIVATE_FILE = ".local/md-private.json";
if (existsSync(PRIVATE_FILE)) {
  for (const [source, what] of JSON.parse(readFileSync(PRIVATE_FILE, "utf8")) as Array<
    [string, string]
  >) {
    PRIVATE_PATTERNS.push([new RegExp(source, "i"), what]);
  }
}

const problems: Problem[] = [];

/**
 * Console output stays ASCII. Node writes UTF-8, and a Windows console decodes those bytes with
 * its OEM code page unless UTF-8 is switched on, so a status symbol reaches the reader as garbage.
 * A report about symbols is not worth losing to the console, so the four symbols and the section
 * sign become words here.
 */
function plain(text: string): string {
  return text
    .replaceAll("\u2705", "ok")
    .replaceAll("\u274c", "x")
    .replaceAll("\ud83d\udd12", "off")
    .replaceAll("\u2796", "-")
    .replaceAll("\u26a0\ufe0f", "!")
    .replaceAll("\u00a7", "section ")
    .replaceAll("\u2014", "-")
    .replaceAll("\u2026", "...");
}

function report(file: string, line: number, rule: string, detail: string): void {
  problems.push({ file, line, rule, detail });
}

/**
 * The anchors a document produces, the way GitHub derives them: lower-case, punctuation dropped,
 * whitespace to `-`, and a repeated heading numbered `-1`, `-2`. Code fences are skipped, because a
 * heading inside one is an example, not a heading.
 */
function headingSlugs(text: string): Set<string> {
  const slugs = new Set<string>();
  const seen = new Map<string, number>();
  let fenced = false;
  for (const line of text.split(/\r?\n/)) {
    if (/^\s*(```|~~~)/.test(line)) {
      fenced = !fenced;
      continue;
    }
    if (fenced) continue;
    // A folded translation is reached through `<a id="...">`, which produces an anchor the same
    // way a heading does, and the switch line links to it.
    for (const anchor of line.matchAll(/<a\s+(?:id|name)="([^"]+)"/giu))
      slugs.add(anchor[1]!.toLowerCase());
    const match = /^#{1,6}\s+(.*)$/.exec(line);
    if (!match) continue;
    const base = match[1]!
      .trim()
      .toLowerCase()
      .replace(/[^\p{L}\p{N}\p{M}_\-\s]/gu, "")
      .trim()
      .replace(/\s+/g, "-");
    const count = seen.get(base) ?? 0;
    seen.set(base, count + 1);
    slugs.add(count === 0 ? base : `${base}-${count}`);
  }
  return slugs;
}

function checkLines(file: string, text: string): void {
  const lines = text.split(/\r?\n/);
  const anchors = headingSlugs(text);
  let fence: string | undefined;
  let fenceLine = 0;
  let h1 = 0;
  let previousLevel = 0;
  let inFrontMatter = false;
  let inHero = false;
  let foldDepth = 0;

  lines.forEach((line, index) => {
    const number = index + 1;

    // Privacy applies to every file that can leave the machine: the habit is the risk.
    for (const [pattern, what] of PRIVATE_PATTERNS) {
      if (pattern.test(line))
        report(file, number, "privacy", `${what} in: ${line.trim().slice(0, 80)}`);
    }

    if (index === 0 && line.trim() === "---") {
      inFrontMatter = true;
      return;
    }
    if (inFrontMatter) {
      if (line.trim() === "---") inFrontMatter = false;
      return;
    }

    if (/^<div align="center">\s*$/.test(line)) inHero = true;
    if (/^<\/div>\s*$/.test(line)) inHero = false;

    if (/^\s*(```|~~~)/.test(line)) {
      if (fence === undefined) {
        fence = line.trim();
        fenceLine = number;
        if (
          file.endsWith(".md") &&
          !/^\s*```\s*[a-z]/i.test(line) &&
          !line.trim().startsWith("~~~")
        ) {
          report(file, number, "code-fence", "opening fence has no language");
        }
      } else {
        fence = undefined;
      }
      return;
    }
    if (fence !== undefined) return;

    // A folded translation lives inside `<details>`: the heading it opens with is that block's
    // title, not a second title of the page, so it stays out of the one-h1 rule. Every other rule
    // applies to the block as it does to the page.
    const insideFold = foldDepth > 0;
    foldDepth = Math.max(
      0,
      foldDepth +
        (line.match(/<details\b/giu) ?? []).length -
        (line.match(/<\/details>/giu) ?? []).length,
    );

    // U+2014 and `--` are banned in prose; a table cell may use a dash as a symbol the style
    // defines. An HTML comment is markup, not prose: `<!--` and `-->` necessarily contain `--`.
    const isTableRow = /^\s*\|/.test(line);
    const isHtmlComment = /^\s*<!--.*-->\s*$/.test(line);
    if (!isTableRow && !isHtmlComment && /—/.test(line))
      report(file, number, "em-dash", "U+2014 in prose");
    if (!isTableRow && !isHtmlComment && /[^-\w]--[^-\w]/.test(line))
      report(file, number, "em-dash", "`--` used as a dash");
    // A status is a word. The capability matrix, the one document that used the four symbols, is
    // checked by the run that produced it, not by this gate.
    if (/[\u2705\u274c\ud83d\udd12\u2796]/u.test(line))
      report(file, number, "status-mark", "a status symbol instead of a word");
    if (/file:\/\/|[A-Za-z]:\\Users\\|\/Users\/|\/home\//.test(line))
      report(file, number, "local-path", line.trim().slice(0, 80));

    const heading = /^(#{1,6})\s/.exec(line);
    if (heading) {
      const level = heading[1]!.length;
      if (level === 1 && !insideFold) h1 += 1;
      // The centred hero of a README sets its own visual scale (title, tagline, badges), so its
      // heading sizes are typography, not outline. The outline starts at the first heading outside
      // the block, and the rule is written down in section 3.1 of the style guide.
      if (!inHero) {
        if (previousLevel > 0 && level > previousLevel + 1) {
          report(file, number, "heading-jump", `h${previousLevel} to h${level}`);
        }
        previousLevel = level;
        // A reader who is told "see section 4.2" needs every section to carry a number, and a
        // number that is retyped by hand is a number that drifts. The rule is section 3.1 of the
        // style guide; the hero of a README is typography and stays out of it.
        const numbered =
          file === "README.md" ||
          file === "CONTRIBUTING.md" ||
          file === "SECURITY.md" ||
          file.startsWith("docs/");
        if (numbered && level === 2 && !/^## \d+\. /.test(line)) {
          report(file, number, "section-number", "a level-2 heading without `## N. `");
        }
        if (numbered && level === 3 && !/^### \d+\.\d+ /.test(line)) {
          report(file, number, "section-number", "a level-3 heading without `### N.M `");
        }
      }
      if (/[.?!]\s*$/.test(line)) report(file, number, "heading-punctuation", line.trim());
    }

    // Inline code is not a link: the style guide writes `[label](#anchor)` as an example, and a
    // fenced block is skipped above.
    const linkLine = line.replace(/`[^`]*`/g, "");
    for (const match of linkLine.matchAll(/\[([^\]]*)\]\(([^)\s]+)\)/g)) {
      const target = match[2]!;
      if (/^(https?:|mailto:)/.test(target)) continue;
      if (target.startsWith("#")) {
        // A table of contents is read by people who cannot repair it: an anchor that no heading
        // produces is a dead link, and a translated file keeps the anchors of the language it is
        // written in, not the ones it was translated from.
        const anchor = target.slice(1).toLowerCase();
        if (anchor.length > 0 && !anchors.has(anchor)) report(file, number, "broken-link", target);
        continue;
      }
      const path = target.split("#")[0]!;
      if (path.length === 0) continue;
      const absolute = resolve(dirname(resolve(file)), path);
      if (!existsSync(absolute)) report(file, number, "broken-link", target);
    }
  });

  if (file.endsWith(".md") && h1 !== 1)
    report(file, 1, "heading-h1", `${h1} level-1 headings, expected 1`);
  if (fence !== undefined) report(file, fenceLine, "code-fence", "fence opened and never closed");
}

/**
 * The separator row of a Markdown table has to have exactly as many cells as its header.
 *
 * A one-off text replacement once widened every `|---|---|...|` line it could find to eight cells,
 * which silently broke ten tables at once: they still render, the extra column is empty, and
 * nothing else complained. This rule is why it cannot happen twice.
 */
function checkTableShape(file: string, text: string): void {
  const lines = text.split(/\r?\n/);
  for (let index = 1; index < lines.length; index += 1) {
    const line = lines[index] ?? "";
    if (!/^\|[\s:|-]+\|$/.test(line)) continue;
    const separator = line.split("|").length - 2;
    const header = (lines[index - 1] ?? "").split("|").length - 2;
    if (separator !== header) {
      report(
        file,
        index + 1,
        "table-shape",
        `separator has ${separator} cells, header has ${header}`,
      );
    }
  }
}

function main(): void {
  const files = PUBLIC.filter((file) => existsSync(file));
  for (const file of files) {
    const text = readFileSync(file, "utf8");
    checkLines(file, text);
    if (file.endsWith(".md")) checkTableShape(file, text);
  }

  for (const problem of problems) {
    console.log(
      `${problem.file}:${problem.line}  ${problem.rule.padEnd(20)} ${plain(problem.detail)}`,
    );
  }
  console.log(
    problems.length === 0
      ? `\nMD OK - ${files.length} files, 0 problems`
      : `\nMD FAILED - ${problems.length} problem(s) in ${files.length} files`,
  );
  process.exit(problems.length === 0 ? 0 : 1);
}

main();
