# Development

The layout of this repository, what a change has to pass, and where the native server comes from.
`CONTRIBUTING.md` states the rules a change has to satisfy; `AGENTS.md` lists the commands.

The package is a Node host around a native server. The host binds the MCP transport, reads the
configuration and serves outbound HTTP through Node's TLS stack; the native server owns the tool
catalogue, the ADT protocol, policy and execution. **The native server is built separately and
arrives as a published artefact** under `src/native/<platform>/`: `atlas-server.single[.exe]` and the
`manifest.json` that describes it. `npm run build` compiles `src/` into `dist/` and copies that
directory; it runs no cargo, and a tree whose `src/native` is empty still compiles and packages.

## 1. Layout

```text
src/
  index.ts            entry: serve / doctor / secret
  cli.ts              CLI dispatch, stdio/HTTP server setup, host bridge wiring
  mcp/                MCP adapter forwarding tools, resources, and prompts to the native server
  core/               thin host concerns: config discovery, inbound JWT auth, HTTP server
  kernel/             errors, Node HTTP/HTTPS outbound transport, log, version, native IPC
  native/<platform>/  the published native server and its manifest
gates/                static checks: the import graph and the Markdown rules
scripts/              build tooling: compiles the tree and copies `src/native` into `dist`
docs/                 public reference
```

| Path | Content | Published |
| --- | --- | --- |
| `src/` | the thin host | compiled into `dist/` |
| `src/native/` | the native server and its manifest | yes, as `dist/native/` |
| `dist/` | compiled host and the copied native tree | yes |
| `gates/` | `arch-gate`, `md-check` | no |
| `scripts/` | `build.mjs`, `manifest.mjs` | no |

The native manifest is **written by the build that produces the binary**, not here: it carries that
build's `builtAt`, the compiler, the target triple and the digest of every file that ships.
`scripts/manifest.mjs` verifies it - byte length and SHA-256 - so a mismatch fails at build time
instead of on a user's machine. A build that produces only the working copy writes no manifest,
because a manifest describes what ships.

`npm run check` typechecks the host and the gates, and `npm run gates` runs them; `prepublishOnly`
runs the whole sequence in release order.

## 2. Changing a tool

The tools themselves live in the native server, which is built and packaged outside this repository.
What a change has to update here is the part a user reads and the part that is verified:

1. **The published artefact.** Replace `src/native/<platform>/` with a build of the published profile
   and commit it with the change; `scripts/manifest.mjs` proves the pair matches. A platform
   directory that is missing makes the host answer `E_UNSUPPORTED` on that platform rather than fail
   at start-up, so an incomplete set is visible but not fatal.
2. **The documentation of what a user sees**: `README.md`, the capability matrix in
   `docs/CAPABILITY.md` (and its zh-CN pair), `docs/RELEASE-PROFILE.md` when a chapter opens or
   closes, and a key in `docs/CONFIGURATION.md` when the capability adds one.
3. **The repository instructions** an agent reads: `AGENTS.md`, and the pointer files listed in
   section 4 when a new client needs one.

`npm run verify` - typecheck, architecture gate, Markdown gate - is the gate every change passes
before it is committed.

### 2.1 Compatibility with abap-atlas-skill

`abap-atlas-skill` consumes this server through its MCP surface only (`tools/list`, `adt_help`,
`adt_catalog_search`). The two repositories share one contract block, generated from the skill's
`config/mcp-contract.json` by `tools/sync-contract.mjs`; the same block lives in this repository's
`README.md` and `README.zh-CN.md` and in the skill's `README.md`. `compatible` is a semantic-version
range: within a major version, tool names and action names are additive; a rename or a removal is a
major change and is recorded in `CHANGELOG.md`. After a release the workflow tells the skill repository
to run its contract test against the published tarball; a red run means the skill's references need the
matching update. Skill-side card routing is generated from card descriptions; its check suite also
verifies that block-map route tables stay in sync with those descriptions.

## 3. Machine-local material

Some working copies keep reference material outside version control under `.local/`. It is
gitignored, listed in `.ignore` so `rg` and glob skip it, and excluded from editor search. A clone
has none of it: never require it, never link to it as documentation, and do not read it during
ordinary work.

The same applies to two other local-only things: `abap-atlas.config.jsonc` (real hosts, clients and
credential references) and `src/native/*/atlas-server.full[.exe]` (the working-copy build a
contributor runs). Both are ignored by `.gitignore` and absent from the package.

## 4. Agent files in this repository

Every file below points at `AGENTS.md`; none of them repeats a rule.

| File | Used by |
| --- | --- |
| `AGENTS.md` | Codex, Cursor, Zed, Jules and any tool that reads the AGENTS convention |
| `CLAUDE.md` | Claude Code |
| `GEMINI.md` | Gemini CLI |
| `.github/copilot-instructions.md` | GitHub Copilot in VS Code |
| `.github/instructions/abap-atlas.instructions.md` | VS Code Copilot custom instructions |
| `.cursor/rules/abap-atlas.mdc` | Cursor project rules |
| `.windsurfrules` | Windsurf |
| `.clinerules/abap-atlas.md` | Cline |
| `CONVENTIONS.md` | Aider |

## 5. Writing documentation

[docs/MARKDOWN-STYLE.md](MARKDOWN-STYLE.md) is the format standard: structure, headings, tables,
code fences, links, terminology and privacy. Write to that standard first, then write the content.
Every document states what the server does and does not do; it does not describe intent, rationale or
history.
