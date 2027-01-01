/**
 * The layer rules, checked on the import graph.
 *
 * `docs/ARCHITECTURE.md` states the direction. The layers are `mcp`, `core`, `backend`, `engine`
 * and `kernel`, and the allowed edges are:
 *
 * - `kernel` is the bottom: it imports only `kernel`.
 * - `engine` imports `engine` or `kernel`.
 * - `backend` imports `backend`, `engine` or `kernel`.
 * - `mcp` and `core` import their own layer or `kernel`.
 * - `cli.ts` and `index.ts` are the composition root and are exempt from the layer edges.
 *
 * Two properties are checked, each one a property the tree has to keep:
 *
 * 1. Every layered file only imports the layers its rules allow (and never a non-layered file).
 * 2. The graph has no cycle at file granularity, across every source file.
 *
 * The gates run without a SAP system and without the MCP server: they read the sources.
 */
import { readdirSync, readFileSync } from "node:fs";
import { join, posix } from "node:path";

const LAYERS = ["mcp", "core", "backend", "engine", "kernel"] as const;
type Layer = (typeof LAYERS)[number];

const ALLOWED: Record<Layer, ReadonlySet<Layer>> = {
  kernel: new Set(["kernel"]),
  engine: new Set(["engine", "kernel"]),
  backend: new Set(["backend", "engine", "kernel"]),
  core: new Set(["core", "kernel"]),
  mcp: new Set(["mcp", "kernel"]),
};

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

function layerOf(file: string, root: string): Layer | undefined {
  const relative = posix.relative(root, file);
  if (relative === "" || relative.startsWith("../") || relative.startsWith("/")) return undefined;
  const head = relative.split("/")[0];
  return (LAYERS as readonly string[]).includes(head ?? "") ? (head as Layer) : undefined;
}

const root = posix.normalize((process.argv[2] ?? "src").replace(/\\/g, "/"));
const files = sources(process.argv[2] ?? "src");
const edges = new Map<string, string[]>();
for (const file of files)
  edges.set(
    file,
    importsOf(file).filter((target) => files.includes(target)),
  );

const problems: string[] = [];

// 1. Every layered source keeps to its allowed target layers; root composition files are exempt.
for (const [file, targets] of edges) {
  const from = layerOf(file, root);
  if (!from) continue;
  for (const target of targets) {
    const to = layerOf(target, root);
    if (from === "kernel" && to !== "kernel") {
      problems.push(`${file} imports ${target}: kernel must stay below every layer`);
      continue;
    }
    if (to === undefined || !ALLOWED[from].has(to)) {
      problems.push(
        `${file} imports ${target}: ${from} may import only ${[...ALLOWED[from]].join(", ")}`,
      );
    }
  }
}

// 2. No cycle between files, across every source file.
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
