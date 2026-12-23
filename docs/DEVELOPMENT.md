# Development

The layout of this repository, what a change has to pass, and where the native server comes from.
`CONTRIBUTING.md` states the rules a change has to satisfy; `AGENTS.md` lists the commands.

The package is a Node host around a native server. The host binds the MCP transport, reads the
configuration and serves outbound HTTP through Node's TLS stack; the native server owns the tool
catalogue, the ADT protocol, policy and execution. **The native server is built separately and
arrives as a published artefact** under `src/native/<platform>/`: `atlas-server[.exe]` and the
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
| `scripts/` | `build.mjs`, `manifest.mjs`, `capability-audit.mjs` | no |

The native manifest is **written by the build that produces the binary**, not here: it carries that
build's `builtAt`, the compiler, the target triple and the digest of every file that ships.
`scripts/manifest.mjs` verifies it (byte length and SHA-256), so a mismatch fails at build time
instead of on a user's machine. A build that produces only the working copy writes no manifest,
because a manifest describes what ships.

`npm run check` typechecks the host and the gates, and `npm run gates` runs them; `prepublishOnly`
runs the whole sequence in release order.

## 2. Changing a tool

The tools themselves live in the native server, which is built and packaged outside this repository.
What a change has to update here is the part a user reads and the part that is verified:

1. **The published artefact.** Replace `src/native/<platform>/` with a build of the core server
   and commit it with the change; `scripts/manifest.mjs` proves the pair matches. A platform
   directory that is missing makes the host answer `E_UNSUPPORTED` on that platform rather than fail
   at start-up, so an incomplete set is visible but not fatal.
2. **The documentation of what a user sees**: `README.md`, the capability matrix in
   `docs/CAPABILITY.md` (and its zh-CN pair), and a key in `docs/CONFIGURATION.md` when the
   capability adds one. `npm run audit:capability` reads that matrix against the catalogue of a
   build (`../abap-atlas-core/crates/atlas-capability/tests/fixtures/catalog.json` beside a core
   checkout, or `--catalog` to name another): a tool that is gone, an `action=` the tool before it
   does not serve, a row that lost a column and a row present in one language only are all refused
   there; none of them turns the Markdown gate red.
3. **The repository instructions** an agent reads: `AGENTS.md`, and the pointer files listed in
   section 4 when a new client needs one.

`npm run verify` (typecheck, architecture gate, Markdown gate) is the gate every change passes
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

### 2.2 A request keeps the shape the official provider gives it

Write paths are copied from the official ADT client (`adt-jars`) and carry nothing extra. An extra
parameter is not harmless: it can change what the server does with the call while the answer still
reads like a success.

- **A source save** is `PUT <source uri>?lockHandle=…`, plus `corrNr` when the object is booked in
  a request (`DeclarativeAdtContentProvider.getQueryParametersForUpdateRequest`). `version` is a
  **read** parameter and the save never carries it. On 8.16 whether the save *registers* the object
  is **not stable**: the same request shape answered `activationExecuted="true"` on one `$TMP`
  program and `activationExecuted="false"` with no message on the next, and `DWINACTIV` stayed empty
  after the save with `version=inactive`, with `version=active`, without any `version`, after
  `POST /sap/bc/adt/activation/inactiveobjects?action=add` (answered `304`), after a syntax check and
  after the same text was saved twice. A program is certainly registered by its **create** (one row,
  consumed by the first activation) and by a **text-element save**: after that one the activation
  answers `activationExecuted="true"` and clears the list while the **source** stays on its old
  text. 7.50 registers the save and activates as usual. Because neither the list nor the
  answer can be trusted alone, the activation verdict reads the two stored source texts and reports
  `active: false` with `sourceNotActive: true` while they differ.
- **The active text is read without `version`**: measured on 8.16, `?version=active` answered the
  working area of a program whose active source was still the old text, so a comparison built on
  that parameter would call that object active.
- **The lock** is `POST <object uri>?_action=LOCK&accessMode=MODIFY`, released with `_action=UNLOCK`
  and the handle; neither carries `corrNr`.
- **An activation** is `POST /sap/bc/adt/activation?method=activate&preauditRequested=…` with the
  object references, `forced=true` only when the caller asked for it. The official client sends the
  editor's own object and nothing else, so no part list is invented here.
- **The lock is released before the activation.** The official editor sends the lock id with its own
  activation request (`getQueryParametersForActivateRequest`), and holding the lock across the
  activation was tried here: on 8.16 the activation of a `$TMP` program answered `403
  ExceptionResourceNoAccess` - "user <the same user> is currently editing <the object>" - while the
  write still held its lock, and `200` once the lock was released. The release therefore stays part
  of the write, and the activation carries no lock id.
- **The recovery route** is the workbench's own activation, not ADT: the bridge's
  `ACTIVATION.WORKBENCH` calls `RS_WORKING_OBJECTS_ACTIVATE` (`DWINACTIV`'s own object type, `REPS`
  for a program) with `with_popup` empty and a message container, so it runs without a dialog. It is
  sent only on the state it exists for: an activation that ends with two different stored sources
  (`sourceNotActive`) asks for it once, and an object that activated sends nothing extra. Measured
  on 8.16 with a `$TMP` program: the ADT service answered `200` with `activationExecuted="false"`
  and two different source hashes; the workbench activation answered `sySubrc = 0`, and the two
  hashes were equal right afterwards with no further activation. The answer then carries `recovered:
  true`, `witness: "workbench"`, `recoveryRoute`, the whole `recovery` report and the two hashes
  read after the recovery; what described the state before it (`sourceNotActive`, `remainingInactive`,
  `nextAction`) is removed, and `active: false` stays if the recovery did not clear. A type the bridge
  has no workbench name for is reported as not attempted rather than guessed.

Two rules follow for the answers, not only for the requests:

1. A write that was accepted is still only a write. `activationExecuted="false"` with two different
   source hashes means the change sits in the inactive version and the system runs the old text:
   that answer says `active: false` and names the state, and it never reads as done. The same call then
   asks for the recovery route once and says which route activated the text, so an edit that was
   saved is an edit that runs.
2. A parameter kept "because a release once needed it" is a decision that needs a measurement in
   the same comment, and a test that pins the request line, which is where the shape shows up.

## 3. Machine-local material

Some working copies keep reference material outside version control under `.local/`. It is
gitignored, listed in `.ignore` so `rg` and glob skip it, and excluded from editor search. A clone
has none of it: never require it, never link to it as documentation, and do not read it during
ordinary work.

The same applies to two other local-only things: `abap-atlas.config.jsonc` (real hosts, clients and
credential references) and `src/native/*/` ahead of a sync (a platform directory the package carries
is committed; anything else under it is a leftover). Both are ignored by `.gitignore` and absent from
the package.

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
