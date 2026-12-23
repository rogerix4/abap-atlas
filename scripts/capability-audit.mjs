/**
 * Checks `docs/CAPABILITY.md` and its zh-CN pair against the tool catalogue of a build.
 *
 * The capability matrix names tools and actions in every bullet, and a rename on the server side
 * leaves those names behind: the Markdown still renders, the gate still passes, and a reader
 * following the table sends a call the server refuses. Measured on 2026-12-24: 25 bullets credited
 * `action=create` / `action=update` / `action=delete` to the read tool after the write and delete
 * actions had moved to `*_write` / `*_delete` tools, in both language files.
 *
 * The catalogue comes from the core repository's fixture — the same file the native build embeds —
 * so the audit reads no network and no SAP system:
 *
 *   node scripts/capability-audit.mjs \
 *     --catalog ../abap-atlas-core/crates/atlas-capability/tests/fixtures/catalog.json
 *
 * What it checks, per language file:
 *
 * - every `adt_*` named in a bullet is a tool of that build;
 * - inside the bullet's parenthetical, every `action=<name>` belongs to the tool named right before
 *   it (the attribution a reader follows);
 * - every table row has six columns, one bullet, and no duplicate id;
 * - both language files carry the same row ids, and a row names as many operations in one language
 *   file as it does in the other.
 *
 * Exit code 0 means every check passed; 1 lists what failed.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(fileURLToPath(new URL(".", import.meta.url)), "..");

function argument(name, fallback) {
  const index = process.argv.indexOf(name);
  if (index < 0) return fallback;
  const value = process.argv[index + 1];
  if (!value) throw new Error(`${name} needs a value`);
  return value;
}

const catalogPath = argument("--catalog", undefined);
if (!catalogPath) {
  console.error(
    "usage: node scripts/capability-audit.mjs --catalog <path to catalog.json> [--english <file>] [--chinese <file>]",
  );
  process.exit(2);
}

const english = argument("--english", join(ROOT, "docs", "CAPABILITY.md"));
const chinese = argument("--chinese", join(ROOT, "docs", "CAPABILITY.zh-CN.md"));

/** Tool name → the actions its input schema offers. */
const actionsOf = new Map();
for (const tool of JSON.parse(readFileSync(catalogPath, "utf8")).tools ?? []) {
  const actions = tool.inputSchema?.properties?.action?.enum ?? [];
  actionsOf.set(tool.name, actions);
}

const BULLET = /^- \*\*([A-Z]\d+)\*\*/;
const BULLET_HEAD = /^- \*\*([A-Z]\d+)\*\*\s*[(（]([^\uFF09)]*)[)）]/;
const ROW = /^\|\s*([A-Z]\d+)\s*\|/;
const TOKEN = /`(adt_[a-z0-9_]+)`|`action=([a-z_]+)`/g;

function audit(path) {
  const lines = readFileSync(path, "utf8").split(/\r?\n/);
  const problems = [];
  const rows = new Map();
  const tableIds = [];
  const bulletIds = [];

  for (const line of lines) {
    const row = ROW.exec(line);
    if (row) {
      const id = row[1];
      tableIds.push(id);
      const cells = line.split("|");
      if (cells.length !== 8) {
        problems.push(`${id}: ${cells.length - 2} columns, expected 6`);
      }
      rows.set(id, cells.slice(5, 7));
    }
    const bullet = BULLET.exec(line);
    if (bullet) bulletIds.push(bullet[1]);
  }

  for (const id of new Set(tableIds.filter((id, at) => tableIds.indexOf(id) !== at))) {
    problems.push(`${id}: duplicate table row`);
  }
  for (const id of tableIds.filter((id) => !bulletIds.includes(id))) {
    problems.push(`${id}: table row without a bullet`);
  }
  for (const id of bulletIds.filter((id) => !tableIds.includes(id))) {
    problems.push(`${id}: bullet without a table row`);
  }

  for (const line of lines) {
    const bullet = BULLET.exec(line);
    if (!bullet) continue;
    const id = bullet[1];

    for (const [, tool] of line.matchAll(/`(adt_[a-z0-9_]+)`/g)) {
      if (!actionsOf.has(tool)) problems.push(`${id}: no such tool: ${tool}`);
    }

    const head = BULLET_HEAD.exec(line);
    if (!head) continue;
    let current;
    for (const token of head[2].matchAll(TOKEN)) {
      if (token[1]) {
        current = token[1];
        continue;
      }
      const action = token[2];
      if (!current) {
        problems.push(`${id}: action=${action} before any tool`);
        continue;
      }
      if (!actionsOf.get(current)?.includes(action)) {
        const holders = [...actionsOf]
          .filter(([, actions]) => actions.includes(action))
          .map(([name]) => name)
          .join(" ");
        problems.push(`${id}: ${current} does not serve action=${action} (served by: ${holders})`);
      }
    }
  }

  return { problems, rows, tableIds };
}

const languages = [
  ["en", audit(english)],
  ["zh", audit(chinese)],
];
const problems = [];
for (const [name, result] of languages) {
  for (const problem of result.problems) problems.push(`${name}: ${problem}`);
}

const [en, zh] = languages.map(([, result]) => result);
for (const id of en.tableIds.filter((id) => !zh.tableIds.includes(id))) {
  problems.push(`${id}: only in the English matrix`);
}
for (const id of zh.tableIds.filter((id) => !en.tableIds.includes(id))) {
  problems.push(`${id}: only in the Chinese matrix`);
}

/**
 * The operations a row names, per release column: a column split by `<br>` names one operation per
 * line, so a row must name as many operations in one language file as it does in the other. The two
 * release columns of a row are not compared: an older release legitimately carries fewer operations
 * (a service it does not publish), and demanding the same count there only forced `-` padding.
 */
const operations = (row) => row.map((cell) => cell.split("<br>").length);
for (const [id, cells] of en.rows) {
  const other = zh.rows.get(id);
  if (!other) continue;
  const [first, second] = operations(cells);
  const [firstZh, secondZh] = operations(other);
  if (first !== firstZh)
    problems.push(`${id}: English names ${first} operations in one column, Chinese ${firstZh}`);
  if (second !== secondZh)
    problems.push(`${id}: English names ${second} operations in one column, Chinese ${secondZh}`);
}

if (problems.length > 0) {
  console.error(`capability audit: ${problems.length} problem(s)`);
  for (const problem of problems) console.error(`  ${problem}`);
  process.exit(1);
}
console.log(
  `capability audit: OK (${en.tableIds.length} rows, ${actionsOf.size} tools in the catalogue)`,
);
