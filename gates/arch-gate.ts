/**
 * The layer rules, checked on the import graph.
 *
 * `docs/ARCHITECTURE.md` states the direction: `mcp` and `core` use `kernel`, `cli` wires them
 * together, and `kernel` sits at the bottom. A diagram nobody checks drifts, and the drift is
 * invisible until a module is imported from two sides and the reviewer notices a cycle. Two rules
 * are checked here, each one a property the tree has to keep:
 *
 * 1. `kernel` is the bottom: it imports nothing else from this repository.
 * 2. The layers form a DAG: `mcp`, `core` and `kernel` have no cycle at file granularity.
 *
 * The gates run without a SAP system and without the MCP server: they read the sources.
 */
import { readdirSync, readFileSync } from "node:fs";
import { join, posix } from "node:path";

const LAYERS = ["mcp", "core", "kernel"] as const;
type Layer = (typeof LAYERS)[number];

function sources(directory: string): string[] {
  const out: string[] = [];
  const step = (current: string): void => {
    for (const entry of readdirSync(current, { withFileTypes: true })) {
      const full = join(current, entry.name).replace(/\\/g, "/");
      if (entry.isDirectory()) step(full);
      else if (entry.name.endsWith(".ts")) out.push(full);
    }
  };
  step(directory);
  return out.sort();
}

/**
 * Every static import of one file, resolved against it.
 *
 * `import(...)` is left out on purpose: the bridge catalog stores one thunk per handler, so a
 * dynamic edge is the mechanism that keeps those modules out of start-up, not a dependency that
 * decides initialisation order. Counting them would report the catalog's own design as a cycle.
 */
function importsOf(file: string): string[] {
  const text = readFileSync(file, "utf8");
  const out: string[] = [];
  for (const match of text.matchAll(
    /^\s*(?:import|export)[^;\n]*?from\s+"(\.[^"]*)"|^\s*import\s+"(\.[^"]*)"/gm,
  )) {
    const specifier = match[1] ?? match[2]!;
    const resolved = posix
      .normalize(posix.join(posix.dirname(file), specifier))
      .replace(/\.js$/, ".ts");
    out.push(resolved);
  }
  return out;
}

function layerOf(file: string): Layer | undefined {
  const head = file.replace(/^src\//, "").split("/")[0];
  return (LAYERS as readonly string[]).includes(head ?? "") ? (head as Layer) : undefined;
}

const files = sources("src");
const edges = new Map<string, string[]>();
for (const file of files)
  edges.set(
    file,
    importsOf(file).filter((target) => files.includes(target)),
  );

const problems: string[] = [];

// 1. kernel is the bottom.
for (const [file, targets] of edges) {
  if (layerOf(file) !== "kernel") continue;
  for (const target of targets) {
    if (layerOf(target) !== "kernel")
      problems.push(`${file} imports ${target}: kernel must stay below every layer`);
  }
}

// 2. No cycle between the layers, at file granularity.
const state = new Map<string, "visiting" | "done">();
const stack: string[] = [];
function visit(file: string): void {
  const seen = state.get(file);
  if (seen === "done") return;
  if (seen === "visiting") {
    const from = stack.indexOf(file);
    problems.push(`cycle: ${[...stack.slice(from), file].join(" -> ")}`);
    return;
  }
  state.set(file, "visiting");
  stack.push(file);
  for (const target of edges.get(file) ?? []) visit(target);
  stack.pop();
  state.set(file, "done");
}
for (const file of files) visit(file);

if (problems.length > 0) {
  for (const problem of problems) process.stderr.write(`${problem}\n`);
  process.stderr.write(`\narchitecture gate: ${problems.length} problem(s)\n`);
  process.exit(1);
}
process.stdout.write(
  `architecture gate: ok (${files.length} modules, ${edges.size} with imports)\n`,
);
