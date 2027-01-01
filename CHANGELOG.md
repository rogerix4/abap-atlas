# Changelog

Notable changes to this package, newest first. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and the version numbers follow
[Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [1.1.10] - 2027-01-01

### Changed

- Host architecture refactored into focused objects with a protocol-neutral `ToolRuntime`/`CoreAdmin`/`CoreBackend` seam: `src/backend` holds the Rust core backend and pool, `src/kernel` owns logging, outbound HTTP, native binary/process spawning, JSON-RPC, browser launch and the core contract, while `src/core` holds configuration, JWT/JWKS, CORS/inbound hardening and the HTTP listener; `src/mcp` and the CLI depend on the seam.
- Added an offline `node:test` characterization suite (`test/`, 55 tests) covering config, auth/JWT, outbound HTTP, HTTP hardening, MCP, native binary/IPC, CLI/host runner, backend pool, logging and the architecture gate; `npm run verify` now runs `check`, `check:test`, `gates` and `test`.
- Capability-sweep behaviour alignment across the bridge and server: AFF read rejects undeclared file names before any request; 7.50 table types are read through the dictionary in the ADT vocabulary (`typeKind`/`accessType`/`keyDefinition`/`keyKind`, normalized lengths, `keyComponents`, `initialRowCount`); 7.50 package create shares the release preflight before the bridge; lock objects use the customer namespace `EY*`/`EZ*`, refuse existing names, report and roll back `TADIR` registration failures, and remove TADIR-less orphans with a read-back witness; `WORKINGAREA.DELETE` fallback and enhancement/inactive cleanup; DDIC name-resolution fields (`resolvedType`/`resolvedTypeLabel`/`typeNote`) and neutral `E_SAP` wording for invalid DDLS sources.
- CDS, code-intelligence and data fixes: shared `StatementPlan` / parenthesis repair on both freestyle and DDIC fallback routes, insertion position fragments and upper-cased `patternKey`, logpoint URI normalization to `/source/main` and include candidates, `path`/`paths` precedence in dictionary reads, full annotation-definition collection reads with bounded XML, migration logs by `logId`, discovery gating for quickfixes, and `E_NOT_ADVERTISED` for unadvertised capabilities.
- Documentation synced with the measured behaviour on both releases: `README.md` / `README.zh-CN.md`, `SECURITY.md`, `docs/ARCHITECTURE.md` / `.zh-CN.md`, `docs/CONFIGURATION.md` / `.zh-CN.md`, and `docs/CAPABILITY.md` / `.zh-CN.md`, including the 7.50 `TADIR` row retention and blank `DELFLAG` wording.
- Native server rebuilt for `win32-x64` and `linux-x64` (`src/native`) from the current core source.
- Source and test files formatted with Prettier; privacy fixtures use synthetic non-private host/client literals so the public privacy scan reports 0 hits.

### Added

- TypeScript core seam (`src/kernel/core-contract.ts`) and backend implementations (`src/backend/rust-backend.ts`, `src/backend/backend-pool.ts`).
- Architecture gate extended with backend and engine layers.

### Fixed

- Lock-object read on 8.16 falls back to the bridge dictionary read on timeout, 5xx or transport errors while keeping 404 as `E_NOT_FOUND`; lock-object delete verifies definition and generated lock modules are gone.
- Content-read and write-readback edge cases from the capability sweep (table type key components, related objects collection, migration log template expansion, quickfix discovery gate, package create request handling).

## [1.1.9] - 2026-12-30

### Changed

- Repository agent guidance is now one `AGENTS.md`: the model-specific pointer files (`CLAUDE.md`, `GEMINI.md`,
  `CONVENTIONS.md`, `.windsurfrules`, `.clinerules/abap-atlas.md`, `.cursor/rules/abap-atlas.mdc`,
  `.github/copilot-instructions.md` and `.github/instructions/abap-atlas.instructions.md`) are removed, and
  `AGENTS.md` is trimmed from 149 to 80 lines; ABAP task workflow guidance now points to `abap-atlas-skill`.
- Release workflow validates the two supported platforms (`win32-x64`, `linux-x64`) instead of four, so tagging
  a release no longer fails on non-existent macOS artifacts; CI comments and `scripts/build.mjs` header notes
  updated.
- Distribution metadata follows the GitHub release model: the unused MCP Registry workflow and `server.json`
  (and the `mcpName` package field) are removed, since the package is not published to npm.
- `atlas doctor` now prints the per-system `journal` and `backups` root paths returned by the native server,
  formats a string `systems[].error` correctly, and exits non-zero when any system fails.
- CLI argument handling: `--config=<path>` / `--system=<id>` and flags placed before a subcommand (`doctor`,
  `secret`, ...) are parsed correctly; missing flag values and unknown positional arguments are refused.
- `ABAP_ATLAS_TOOL_TIMEOUT_MS` is now implemented in the host (`tools/call` ceiling, default 360000 ms, `0`
  disables; non-numeric or negative values fall back to the default; a timeout returns `E_TIMEOUT` with
  `nextAction`).
- Configuration hardening: JSONC trailing commas are stripped without touching string literals; a
  non-object config root and an unknown `server.auth.mode` are refused with `E_INVALID_ARGUMENT`; JWTs
  without a finite `exp` are refused with `E_AUTH`; the missing-scope hint names `server.auth.requiredScopes`.
- HTTP transport: an oversized chunked request now receives `413 Payload Too Large` instead of a dropped
  socket; HTTP mode validates the native binary and full Rust config at startup; HTTPS marks a request
  connected only after `secureConnect` (TLS failures no longer report `outcomeUnknown`); host MCP logging
  limits in HTTP mode are documented.
- Native server rebuilt for `win32-x64` and `linux-x64` (`src/native`): `--host-bridge` now takes precedence
  over a configured `transport: http`; standalone HTTP refuses unverified `jwt` auth and validates
  `server.auth.mode`; `denyActions` is enforced against a tool's default action when `action` is omitted
  (and denied defaults are no longer advertised); the standalone config loader reads
  `~/.abap-atlas/config.jsonc` as the fourth step; login form percent-decoding no longer panics on multibyte
  characters; `secret set` accepts `--client` before or between positional arguments; malformed HTTP requests
  answer 400 while only oversized bodies answer 413; API key handling uses constant-time comparison and
  `env:`/`file:` references (401/403 statuses); cancelled-request tracking is bounded.
- Documentation synced with the current runtime and release model: `docs/CONFIGURATION.md` (and `.zh-CN`),
  `docs/CAPABILITY.zh-CN.md` chapter 14 rewritten to match the English version, `docs/ARCHITECTURE.md`
  (and `.zh-CN`) error-code table rebuilt from the current source (45 emitted codes, how to obtain the full
  list), `docs/DEVELOPMENT.md`, `docs/DIAGRAMS.md` (and `.zh-CN`), `docs/MARKDOWN-STYLE.md`, `README.md` /
  `README.zh-CN.md`, `SECURITY.md`, `abap-atlas.config.example.jsonc` and `gates/md-check.ts`.
- `package.json` keywords updated toward the current skill/agent positioning.

- Development dependency `minimatch` updated from 11.0.20 to 11.0.31 (Dependabot PR #15).

### Added

- Capability poster asset under `images/capability-poster.png` (`.gitignore` no longer ignores a
  `capability-poster.png` at the repository root).

### Fixed

- MCP tool results now always carry a schema-conforming `structuredContent` object for every tool that
  declares `outputSchema` (including detailed responses, writes, `adt_invoke` results and `isError` envelopes),
  so strict MCP hosts no longer reject detailed or write results; large concise answers keep a bounded
  structured document with `truncated` / `nextAction`.
- Removed the unused `E_CONFIRM_REQUIRED` error-code member (`E_CONFIRMATION` is the code actually emitted).
- `CHANGELOG.md` 1.1.8 entry: two Chinese bullet lines rewritten in English.
- `abap-atlas-skill` installation guidance in the README reflects the single `.agents/skills/abap-atlas/` root
  and the Orca ADE install mode.

## [1.1.8] - 2026-12-23

### Changed

- The package carries the native server for `win32-x64` and `linux-x64`: `src/native/` holds those two platform directories, and the READMEs, the docs and the build scripts describe the same two platforms.
- `adt_object_activate` on a program now sends the program's text-elements object (`PROG/PX`) in the same activation request when the text elements hold an inactive version (read at `/sap/bc/adt/textelements/programs/<name>?version=inactive`): SAP answered `activationExecuted="false"` with no message for `PROG/P` alone and activated nothing (measured on 8.16).
- `http.rateLimit` / `endpoint.limits` (`requestsPerSecond` + `burst`) are now enforced by a per-system token bucket in the session layer; a `429` drains the bucket and never shortens an active pause, a throttled read is replayed once and a write is reported as `E_RATE_LIMITED`.
- Refusal next steps come from one shared T100 identity table (`EU 510`, `E2 071`, `TR 022`, `TR 024`, `PAK 051`, `TK 106/117`, `CTS_WBO_API 019/020`, `/IWBEP/CM_MED 005`), applied in the dictionary delete path.
- The per-system journal line now carries `requestId` (session id + per-call counter) and `code` (the failure code a refused call opened with, `null` on success).
- TADIR handling in the bridge follows the standard SAP call shapes: `tadir_forget` is one `TR_TADIR_INTERFACE` call (`wi_delete_tadir_entry = 'X'` for a local row, `iv_delflag = 'X'` for a transportable one), `directory_purge` attempts one delete shape; docs now state that `allowTadirDelete` cannot force a row of a package that records changes (`TR 024`).

- `adt_data_sql` answers a column the entity does not have with the columns that read closest to it: `details.suggestions` carries up to three names per unknown name, each with its DDIC description, and the message names the nearest (`nearest to obj_name: PROGNAME (Program Name)`). A name the preview refuses is read from its own sentence (`Unknown column name "X"`) when the select list does not name it, so a misspelling in a `WHERE` clause is named too. A column the dictionary matches to 80% or better is written under that spelling wherever the statement names it and the statement is run again (`rewritten: ["column"]`, note `X→Y`); below that the refusal carries `details.retrySql`, the statement with the nearest column written in. On 7.50 the column name comes from the DDIC route's sentence, so both releases answer with the same suggestions and the same ready-to-send statement.
- `adt_catalog_search` relaxes a query that nothing matched whole: the entries matching any of its words answer with `relaxed: true` and a note naming the words.
- `adt_object_patch` does not write an edit that would bring the source back to the active version: the patched text is compared with the active text before the PUT and a match answers `changed: false` with a note.
- `adt_object_activate` compares the two versions when the activator answers `activationExecuted="false"`: `activeSha`, `inactiveSha` and `inactiveIdenticalToActive` say whether the write brought a change at all; two versions that differ are reported as `active: false` rather than as done.
- `adt_text_search` takes `group`: one function group's includes and function modules are scanned from the group's own element list, because no name search lists them; inside a group `type` answers only `FUGR/I` or `FUGR/FF`.
- `adt_manage`: `discovery_raw_get` `maxBytes` defaults to 60000 and `feature_probe` `maxResults` to 100, and the answer pages with `nextOffset`.
- `adt_repository action=executable_object_types_list` answers a note that this build has no tool that runs an object: code runs here only through `adt_quality`.
- The bridge's SMW0 upload books the object in the transport request before it writes the content, so a refused booking no longer leaves the new content stored behind a failed answer.
- `docs/CAPABILITY.md` and `docs/CAPABILITY.zh-CN.md`: rows A6, A7, B4, B6, C2, C5 and L7 carry the above.

### Added

- `adt_object_activate` clears a save that left the object "modified, not activated" itself: when its activation ends with `sourceNotActive` (two different stored source hashes) it calls the workbench's own activation inside the system (`RS_WORKING_OBJECTS_ACTIVATE` through the bridge, `DWINACTIV`'s own object type - `REPS` for a program), which does not go through `/sap/bc/adt/activation` at all, and reports `recovery.steps`, `recovery.cleared` and `recovery.pending`, judged by the two stored source hashes. Measured on 8.16 with a `$TMP` program: the ADT service answered `200` with `activationExecuted="false"` and two different source hashes, the workbench activation answered `sySubrc = 0`, and the two hashes were equal right afterwards. An object that activated sends nothing extra; when the recovery cleared the state the answer carries `active: true`, `recovered: true`, `witness: "workbench"`, `recoveryRoute` and the two hashes read afterwards, the fields that described the state before it (`sourceNotActive`, `remainingInactive`, `nextAction`) are gone, and `active: false` stays when the recovery did not clear.
- Every ADT request carries `sap-adt-request-id`, the per-request id the official ADT client generates (`HeadersUtil`), so a push message or log entry can be matched to the request that caused it; a media-type retry reuses the same id.
- The lock result exposes `modificationSupportSet` and `modificationSupportLoggedOnly`, derived from the system's `MODIFICATION_SUPPORT` values (`NoModification`, `ModificationsLoggedOnly`) the way the official `AdtLockResult` reads them.
- `server.denyActions`: a list of tool names or `tool.action` pairs the server refuses for every caller with `E_POLICY` while the tool stays listed; empty by default, and a `tool.action` entry leaves the other actions of that tool reachable.
- `policy.blockedDataSources`: a shell-style, case-insensitive blocklist for the source a row read addresses (the preview `entity` and the table a statement names); a match answers `E_POLICY` before a request is composed, so nothing is sent and no row is read. Empty by default and inherited like the other policy lists.
- `adt_system_list` reports `deployment.server.denyActions` and `policy.blockedDataSources` so an operator can read both lists without opening the file.
- `server.denyActions` prunes what `tools/list` advertises: a denied `tool.action` disappears from `action.enum`, and a tool whose every action is denied is not listed at all (a direct call is still refused with `E_POLICY`).
- A write to an existing object now reads the object's own document first and judges `policy.writePackages` against the package it really lives in: an object outside the list is refused with `E_PACKAGE_FORBIDDEN`, and naming a local package for an object in a transportable one is refused as well. A create that writes its own source names the package itself and reads nothing. The same check guards `adt_object_patch`; the read also feeds the description a dictionary document must carry, so no second read is made.
- `registry.rs` is split into submodules (`registry/auth.rs`, `system.rs`, `facts.rs`, `log.rs`, `call.rs`) with no behaviour change.
- No `$`-specific rule is decided here any more: `adt_object_create` accepts `$` in an object name, `adt_package_write action=create` no longer refuses a `$` package, and the local-package rules (a `$` package with a `transportRequest`, and a local package named for an object that lives in a transportable one) are gone too; when `writePackages` / `writeObjects` allow the name the call reaches the system and the system's own rules answer (measured: `$ZTESTAI` as an object name reached SAP and its transport check refused it).
- Every `adt_http_log` entry now carries `requestId`: the `sap-adt-request-id` that exchange actually sent, so a line in the ring matches the header the system logged.
- `adt_object_write` takes `objects` for a batch (each entry takes the single-write path, order kept, refusals named in `failed` beside `written`) and `plan: true` for a dry answer that sends nothing (a batch plan needs `confirm: "WRITE"` when the system requires confirmation).
- Documentation: `docs/CAPABILITY.md`, `docs/CAPABILITY.zh-CN.md`, `docs/CONFIGURATION.md`, `docs/CONFIGURATION.zh-CN.md`, `docs/ARCHITECTURE.md`, `docs/ARCHITECTURE.zh-CN.md`
- Native binary: `src/native/win32-x64/atlas-server.exe` and `src/native/win32-x64/manifest.json`

### Fixed

- A source save (`adt_object_write`, `adt_object_patch`) keeps the shape the official provider gives it - `lockHandle`, `corrNr` when the object is booked in a request, and no `version` parameter. Measured on 8.16 with `$TMP` programs, whether the save *registers* the object for activation is not stable: the same request shape answered `activationExecuted="true"` on one program and `activationExecuted="false"` with no message on the next, and `DWINACTIV` stayed empty with `version=inactive`, with `version=active`, without `version`, after `POST /sap/bc/adt/activation/inactiveobjects?action=add` (answered `304`), after a syntax check and after the same text was saved twice; 7.50 registers the save and activates as usual. The registration is done by the object's create and by a text-element save - and after a text-element save the activation answers `activationExecuted="true"` and clears the inactive list while the *source* stays on its old text.
- `adt_object_activate` no longer takes the inactive list as proof that the text is active: the verdict compares the two stored source texts and answers `active: false` with `sourceNotActive: true`, `witness: "source"`, a note and a `nextAction` while the inactive source differs from the active one. Measured on 8.16: an activation that answered `activationExecuted="true"` cleared the inactive list while the program's source was still the old text, and the call reported `active: true` on top of a change nothing activated.
- The active source is read **without** `version` in that comparison: measured on 8.16, `?version=active` answered the working area of a program whose active source was still the old text.
- `adt_object_activate` with an `objects` list no longer reports a batch as `activated: true` / `ok: true` for an object whose single answer carried `active: false`: the batch judged by `refused` alone, so an activation the service did not execute was still named as activated (measured on 8.16); the object stays out of `objects` and is named in `remainingInactive`.
- The lock is released **before** the activation: holding it across the activation was tried and measured, and on 8.16 the activation of a `$TMP` program answers `403 ExceptionResourceNoAccess` - "user <the same user> is currently editing <the object>" - while the write still holds its lock, and `200` once it is released. The official editor's lock id in its own activation request does not transfer to this server's save-then-activate sequence.
- The capability matrix credited write and delete actions to the read tool in 25 bullets of each language file: every `action=` now sits under the tool that serves it, and rows L1 to L6 carry one line per operation.
- `npm run audit:capability` (`scripts/capability-audit.mjs`) reads the matrix against the catalogue of a build and refuses a tool that is gone, an `action=` the tool before it does not serve, a row with the wrong column count and a row present in one language only; the release docs audit runs the same script.
- `docs/DEVELOPMENT.md` §2.2 states the rule behind the request shape: a request keeps the shape the official provider gives it, and an extra parameter needs a measurement and a test that pins the request line.

## [1.1.7] - 2026-12-22

### Changed

- One build, one binary: the `full`/`single` profiles are gone. The package ships the complete tool
  catalogue (93 tools, 209 actions) and the native server is `atlas-server[.exe]` with `manifest.json`
  on every platform; the restricted surface, its development-systems-only start rule and its
  `E_CAPABILITY_DISABLED` chapter refusals are removed. `docs/RELEASE-PROFILE.md` is deleted.
- `tools/list` now carries 23 tools: `adt_transport`, `adt_data_preview` and `adt_data_sql` are
  visible beside the rest of the core set; the CDS/RAP, enhancement, GUI status/title, screen,
  transaction and SmartForm families are reachable in the same binary through `adt_invoke`.
- Write refusals for another user's transport number state the attempt, the number passed and its
  request: `write of PROG Z... refused: task DEVK900002 belongs to OTHER (request DEVK900001), not
  to you. Nothing was sent. Ask OTHER and pass confirmForeignRequest: true, or use a request of your
  own.`
- An unknown tool name answers `E_UNKNOWN` ("no tool named X on this server; adt_help without `tool`
  lists every name it serves") in every build.
- `scripts/manifest.mjs`, `package.json` `files` and the repository ignore allowlist name
  `atlas-server` / `atlas-server.exe`.
- Three irreversible actions now have switches of their own, all `false` by default like
  `allowReleaseTransport`: `allowDeletePackage` gates `adt_package action=delete`,
  `allowDeleteTransport` gates `adt_transport action=delete`, and `allowTadirDelete` gates removing a
  `TADIR` row that is not a local `$TMP` one. Each refusal is `E_CAPABILITY_DISABLED` and names the
  key to turn on.
- `adt_tadir_sweep` follows SAP's own split of the catalogue: a `$TMP` row is removed with its
  object, a row of a package that records changes is only flagged deleted (`DELFLAG = 'X'`) unless
  `allowTadirDelete` is on - decided from `TDEVC-KORRFLAG`, with the object's own storage as the only
  proof that it is gone, and a kept row is counted under `blocked` with a note naming it. A sweep
  that removes rows needs `confirm` repeating `namePattern`; nothing is sent without it.
- `adt_object_delete` with `purgeOrphan` follows the same rule, and its schema description says so.
- `docs/CONFIGURATION.md` / `.zh-CN.md` document the three switches and the rule,
  `docs/CAPABILITY.md` / `.zh-CN.md` note them on the package, transport and delete rows, and
  `abap-atlas.config.example.jsonc` carries them, commented.

### Fixed

- A bridge-created object on a release without the ADT dictionary collections (7.50) now leaves the
  object directory entry the ADT route leaves, so deleting it works on that route too.
  `RS_DD_DELETE_OBJ` answered `E_AUTH 403` ("no package") for a table and opened the request dialog
  (`SAPLSTRD 0100`) for a lock object, because the object had no `TADIR` row. A bridge create inserts
  the missing row once through `TR_TADIR_INTERFACE`; a bridge delete sets it as SE11's delete does -
  removed for a local package, `DELFLAG = 'X'` for a package that records changes - and neither adds
  a message to the answer.
- Rebuilt the native binary for `win32-x64` from this core.

## [1.1.6] - 2026-12-21

### Added

- `server.json` plus the `mcpName` field in `package.json`, and a manual `mcp-registry` workflow that
  publishes this package to the official MCP registry.
- README badges for the published version, CI, CodeQL, the supported platforms and the licence, in
  both languages.

### Changed

- The tools whose requirement depends on a value now say so where a client keeps it, because a
  top-level JSON Schema `anyOf`/`allOf` is dropped before a model sees the tool: `adt_object_create`
  (`packageName`, or `group` for a container-scoped type), `adt_object_write` (`transportRequest`
  unless the package is `$TMP`), `adt_object_patch` (a line range or a `find`), `adt_object_delete`,
  `adt_edit_review` (`editId`) and `adt_inactive_list` (`uris`).
- `adt_help tool=<name>` now answers the rule the schema cannot spell, lists what every action
  refuses to run without, and names the default action where `action` may be omitted.
- A missing argument answers `E_ARGUMENTS` with a `nextAction` that names the call supplying it, and
  `adt_object_patch` reads its edit shape before contacting the system.
- Write and delete split tools require an `action` and no longer inherit the read tool's default.
- Section 0.3 of `docs/CAPABILITY.md` and `docs/CAPABILITY.zh-CN.md` now describes `actionArguments`,
  the rules carried by the tool descriptions and `adt_help`, and why no schema carries a top-level
  combinator.
- Licence moved to the PolyForm Noncommercial License 1.0.0: `LICENSE`, `package.json`,
  `CONTRIBUTING.md` and section 8 of both READMEs.
- `adt_object_delete action=check` is a read answered before the write gates: the schema no longer
  requires `confirm` for it, and the per-action requirement is published in `actionArguments`
  (`delete` needs `confirm`, `check` none).
- `adt_data_sql` keeps the DDIC route's refusal when both preview routes refuse, and a select-list
  name the dictionary already proved missing leads the message (`X is not a column of <entity>`,
  also in `details.unknown`) instead of the release's name-character sentence alone.
- `adt_transport list` reads the `E070` catalogue through the shared freestyle → DDIC preview
  fallback, so 7.50 lists requests instead of reporting `the data preview answered 400`.
- `adt_where_used` carries the system's `resultDescription` in its note when no usage row is
  reported, so a release that does not support the position says so.
- Dependencies: `@modelcontextprotocol/server` 2.4.0 -> 2.6.0, `@types/node` 26.6.12,
  `eslint` 10.17.0 with `typescript-eslint` 8.76.0, `typescript` 6.0.3 (the Dependabot branch
  proposed 7.1.2, which typescript-eslint 8.76 refuses to parse), `prettier` 3.10.3, `tsx` 4.23.16,
  and `sigstore/cosign-installer` v4.1.4 in the MCP registry workflow.
- Rebuilt the native binary `win32-x64/atlas-server.single.exe` from the updated core.

## [1.1.5] - 2026-12-19

### Added

- Expanded the ADT-backed capability surface since 1.1.4: package settings, package interfaces and
  use-access checks, package contents/tree; repository vocabularies (release states, executable
  object types, ABAP language versions), structured repository search, object relation
  components/network, object classification, repository object properties, favorites and usage
  scope; DDIC parser/SQLScript validation, full-name element information, lock-object ADT reads,
  code-completion insertion; CDS/DCL validation and helpers (annotation definitions, element-mapping
  strategies, migration reads, related objects, behavior-definition tooling, service-binding
  discovery, BAdI validation/custom-logic registration); BOPF helper services; package/transport
  helpers (batch transport check, unified diff, hard release, facets, Solution Manager
  capabilities/check/config/approval); batch object deletion/check; full dynamic-logpoint lifecycle;
  and data-preview metadata/colcount/associations plus CDS preview by DDL source name.
- Added the complete `adt_logpoint` read/write surface (create, update, deactivate, logs reset,
  logs list/get/delete) with official defaults, `expiresAt` mapped to `activation@activeUntil`, and
  read-back verification.

### Changed

- Aligned the HTTP/ADT layer with the official client: CSRF refusal detection from the
  `x-csrf-token` header, `sap-adt-saplb` session affinity, ICM no-session handling, stateless
  requests for check/activation/inactive/unit/ATC reads, activation preaudit parameters, lock
  Accept negotiation, transport error identity, XML parsing strictness on safety-critical answers,
  and fewer bridge fallbacks.
- Fixed release-specific routing: DDIC self-healing and alternative collections on 7.50, table
  update/delete through the served collection, lock-object reads on 8.16, CDS view-name mapping,
  data-preview entity requests via POST plus the 7.50 DDIC statement fallback, and `E_NOT_ADVERTISED`
  instead of raw 404s where a release publishes no resource.
- Fixed reported lifecycle and quality defects: logpoint serializer/default values, SmartForm/Smart
  Style raw-XML save, ATC result ordering and finding lookup, search-help deletion, transport
  request/task release and deletion diagnostics, and batch deletion fallback per object.
- Synchronized `docs/CAPABILITY.md` / `docs/CAPABILITY.zh-CN.md` (contiguous capability numbering)
  and both READMEs with the reduced capability surface.
- Rebuilt the native binaries from the updated core for `win32-x64`, `darwin-arm64`,
  `darwin-x64` and `linux-x64`.

### Removed

- Removed the interactive debugger surface (`adt_debugger`, `adt_debugger_write`), plus
  `adt_crosstrace`, `adt_sql_monitor`, `adt_performance_trace`, `adt_keyword_doc` and
  `adt_validate_name`; the full catalogue now carries 93 tools.
- Removed actions neither measured release could serve usefully: `adt_versions
  action=modifications_get`, `adt_atc action=cancel`, `adt_performance_trace action=directory_put`
  and `adt_transport action=objectkeys`.

## [1.1.4] - 2026-12-18

### Changed

- Container-scoped `FUGR/FF` and `FUGR/I` calls now resolve a missing `group` for every
  existing-object tool (read, write, patch, delete, check, activate and batch `objects` entries)
  from the repository quick search. An explicit `group` still wins, the resolved value is echoed as
  `group` with `groupResolved: true`, multiple exact-name groups are reported as candidates without
  guessing, and creation still requires `group` explicitly.
- A write into another user's transport request is refused with `E_TRANSPORT_CONSENT` (owner named,
  both ways forward) until `confirmForeignRequest: true` is passed.
- Documentation corrected to match the runtime: `adt_object_delete` does not require an explicit
  `system` (omitting it addresses the primary system like every other tool); conditional writes
  (`If-Match` / `E_STALE_WRITE`) and metadata/source caches are not implemented in this build, and
  `metadataTtlMs` / `sourceTtlMs` are documented as accepted/reported compatibility keys rather than
  active caches.
- Native binaries were rebuilt from the updated core for `win32-x64`, `darwin-arm64`, `darwin-x64`
  and `linux-x64`.

## [1.1.3] - 2026-12-17

### Changed

- DDIC name self-healing now completes inside the same tool call: `adt_object_read`,
  `adt_object_meta`, `adt_object_bundle`, `adt_outline` and `adt_versions` consult the repository
  quick search when a release serves a DDIC type through an alternative collection (7.50 serves
  tables under `/ddic/structures`), retry with the accurate type and name, and report
  `requestedType`, `resolvedType`, `resolvedTypeLabel` and a `typeNote`. When no candidate works,
  the answer is the requested type's own `E_NOT_FOUND`, not a sentence about a type the caller did
  not ask for.
- DDIC views (`VIEW/DV`) are read through the generic workbench properties document instead of
  `/sap/bc/adt/ddic/views/{name}`, which answers a 500 HTML page for a view and dumped the request
  path. An ordinary view is returned as its properties document with a note that ADT serves no DDL
  source for it and where its rows and fields can be read.
- CDS SQL-view-name mapping now works on both 8.16 (`CDSVIEWS`) and 7.50
  (`RSODPABAPCDSVIEW`), read through the DDIC preview route with a full SELECT in the body. A name
  such as `DEMO_CDS_PRJCTN2` resolves to its CDS view `DEMO_CDS_SPFLI_CLIENT_2` (`DDLS`), and
  `ITRBUSTRSTATUSTX` to `I_TREASURYBUSTRANSSTATUSTEXT`, in one call.
- Filtered previews on 7.50 fall back from the freestyle route (which refuses non-aggregating
  statements there) to the DDIC statement route with the same read-only SELECT, so
  `adt_data_preview` with `filter` and `adt_data_sql` with `WHERE` return rows instead of
  `E_SQL_REFUSED`.
- Native binaries were rebuilt from the updated core for `win32-x64`, `darwin-arm64`, `darwin-x64`
  and `linux-x64`.
- A build that cannot overwrite a running `atlas-server.full` binary now writes the new copy
  beside it as `<name>.pending`; the host swaps that copy in on the next start, or launches it
  directly while the outgoing process still holds the image, so refreshing `dist` no longer needs
  the MCP server stopped.

## [1.1.2] - 2026-12-17

### Changed

- A refusal whose answer carries structured details now also carries the error envelope in
  `structuredContent`: an unknown column names the entity and the columns it offers, and a freestyle
  refusal lists the entity's columns, so the caller reads them instead of probing. Plain refusals keep
  their text-only shape.
- `adt_data_sql` refuses a statement that writes `TOP n` (`TOP (n)`, `SELECT DISTINCT TOP n`) with
  `E_ARGUMENTS` before any request and names `rowNumber` as the row cap; the tool's own schema says
  the same, and `docs/CAPABILITY.md` in both languages records the rule.
- `adt_object_read` resolves the function group of a `FUGR/FF` itself when the caller names no
  `group`: the group comes from the repository search and the read proceeds; only a name that search
  cannot place is refused with `E_ARGUMENTS` naming `group`.
- The bridge probe reports the real reason a module answered nothing — a SOAP fault or a status
  sentence, and a generation mismatch names both versions — instead of `got no answer`.
- The bridge install no longer fails on a single read-back while a first import is still landing:
  the generation probe is repeated within a bounded wait (12 asks, 5 s apart), and only for the
  outcomes that mean the activation is still running — another generation, an empty `EV_RESULT`, or
  an expired deadline. A SOAP fault or a status the release sent is answered at once with its own
  reason, so a permanent refusal costs no wait.
- Native binaries were rebuilt from the updated core for `win32-x64`, `darwin-arm64`, `darwin-x64`
  and `linux-x64`.

## [1.1.1] - 2026-12-17

### Added

- SMW0 MIME object support through the in-system bridge: `adt_smw0` (`info`, `download`),
  `adt_smw0_write` (`upload`) and `adt_smw0_delete` (`delete`) read, replace and remove SMW0
  templates and attachments with metadata, base64 or `localPath` transfer, package and transport
  validation, and the repeated confirmation delete requires. The capability matrix records it as
  `L7` (12.5) and the published restricted build keeps it closed.

### Changed

- The CLI rejects help, version and unknown commands with `abap-atlas: unsupported command: ...`
  instead of falling through to `serve`; there is no public usage command to explore.
- Delete backups are kept for 90 days (was 30).
- Records, secrets and configuration discovery use one platform data folder:
  `%LOCALAPPDATA%\abap-atlas` on Windows and `~/.abap-atlas` elsewhere; `--config` and
  `ABAP_ATLAS_CONFIG` expand `~`.
- Native binaries were rebuilt from the updated core for `win32-x64`, `darwin-arm64`, `darwin-x64`
  and `linux-x64`.
- Error guidance names the missing argument or unsupported operation more directly: FUGR/FF
  `group` requirements in `adt_where_used`, table aliases in `adt_data_sql`, `adt_keyword_doc`
  arguments, POST-only program and class run routes, and `adt_help tool=<name>` suggestions.

## [1.1.0] - 2026-12-17

### Added

- Two-channel tool answers: a concise answer puts a self-contained summary in `content[].text` and
  the full JSON document in `structuredContent` while that document stays within 16,000 bytes. Read
  tools accept `responseFormat: "concise" | "detailed"` (default `concise`); `detailed`, and every
  write tool by default, puts the full document in `content[].text` and omits the duplicate
  `structuredContent`. `server.output.maxBytes` (default 96000) bounds one answer, and a bounded
  answer reports `truncated` plus a `nextAction` naming the narrowing arguments.
- A typed error envelope: an `isError` answer carries `{ ok: false, code, message, nextAction,
  details? }`, where `code` is one of the server's families (`E_ARGUMENTS`, `E_AUTH_REJECTED`,
  `E_POLICY`, and so on), `nextAction` is the producer's own remedy when it has one, and
  `details.expected` names the argument, its type, the action's required keys or the keys the tool
  takes.
- Read/write split tools: mixed tools keep their read-only actions on the base name and expose write
  and delete actions on `<tool>_write` / `<tool>_delete` (for example `adt_package`,
  `adt_package_write` and `adt_package_delete`; DDIC, CDS, enhancement, UI, logpoint and workspace
  tools likewise). A read tool's schema no longer declares write-only arguments.
- `adt_catalog_search` rows carry `arguments`, `required` and `rule`, so a first call can be exact
  before the tool is inspected; `adt_help tool=<name> action=<name>` narrows the schema to that one
  action and its own required keys.
- The Streamable HTTP listener answers `GET /.well-known/oauth-protected-resource` with RFC 9728
  metadata, and a 401 carries `resource_metadata` in `WWW-Authenticate`.
- The native server handles requests concurrently: one worker per request, at most 32 in flight,
  answers correlated by `id` and allowed to arrive out of order. Calls that touch no system and
  calls to different systems run side by side; calls to one system take turns on that system's
  session.

### Changed

- `tools/list` carries 23 visible tools (the `CORE` set plus `adt_invoke`); every other tool is
  reached through `adt_invoke` and its catalogue row names `callWith: "adt_invoke"`. A direct call
  of a folded tool is refused, naming the wrapper and the discovery calls instead.
- Write and delete actions of a mixed tool have moved from the base tool to `<tool>_write` /
  `<tool>_delete`: a call that sends a write action to the base tool now answers `E_ARGUMENTS`
  listing the read-only actions, and the action's catalogue row names the split tool.
- Tool descriptions are shorter and shared argument descriptions have one source; `tools/list` stays
  within 35 KB, the `adt_help` index within 12 KB and the default `adt_catalog_search` page within
  30 KB. Tool schemas no longer carry a redundant `additionalProperties: true`.
- `adt_http_log` keeps 512 characters of a body (was 2 KB) and its default `maxResults` is 20, the
  value its schema states (was 5). Previews, journal records and failure sentences mask credentials,
  tokens and signed `/auth/` URLs; a signed sign-in URL is masked in `content[].text`.
- The host forwards every typed content block the native server returns (text, image, audio,
  resource link, resource) and any JSON `structuredContent`, and forwards the native `instructions`
  in the MCP handshake. The three list capabilities declare `listChanged: false`, because this
  process emits no list notification.
- The native server targets MCP protocol 2025-06-18 with 2025-03-26 and 2024-11-05 fallbacks; later
  per-request `_meta`, `resultType`, `ttlMs` and `cacheScope` features are not claimed.

### Fixed

- An HTTP request body over 16 MB is answered 413 before any handler or authentication runs, whether
  the size comes from `Content-Length` or from the stream.
- A `forwardBearer` deployment no longer keeps one idle native process per token: at most 16 idle
  per-token servers are cached, the oldest idle one is retired, and a server with a request in
  flight is never retired.
- A call whose argument is missing, of the wrong type or moved to a split tool names what the call
  should have carried instead of answering a policy refusal.
- A handler that re-enters the same system's session from the same thread is refused with
  `E_SESSION_BUSY` rather than waiting on a lock it already holds.
- The one-time sign-in form accepts up to 16 KB and answers 413 beyond it, masks its token in the
  answer text and compares the token without an early exit.
- The restricted (`single`) profile omits the names of full-only capabilities from its descriptions
  as well as from its tool table, and its catalogue is verified against the packaged binary.

### Security

- An unauthenticated caller cannot spend process memory through the HTTP transport: the 16 MB body
  cap is enforced before authentication, and the sign-in form is capped at 16 KB and answers with
  `no-store`, `nosniff`, `X-Frame-Options: DENY` and `default-src 'none'`.
- Per-system journals are an index, not a copy: source, payloads and secrets are replaced at every
  depth, and trace previews, query values and failure sentences apply the same masking before they
  are stored or answered.

## [1.0.1] - 2026-12-15

### Added

- `adt_data_preview` and `adt_data_sql` answers carry the service's `totalRows` and
  `queryExecutionTime` when it reports them.
- `preview.timeoutMs` sets the per-request deadline of the data preview tools.
- A bare `SELECT <columns> FROM <entity>` runs through the DDIC entity preview route and is
  projected to the requested columns here, including `*` and the same dictionary select-list
  repair.

### Changed

- Removed the Web Dynpro compatibility rewrites: no automatic `GROUP BY`, `*` expansion or alias
  workarounds. SQL self-healing remains for select-list names and bracket repairs, and the
  freestyle 255-character limit is checked before sending.
- Entity-route preview answers are truncated to the requested `rowNumber`; its wording now says the
  cap limits returned rows, not rows scanned.

### Removed

- `preview.allowGroupByRewrite` and the `allowGroupByRewrite` argument; the Web Dynpro group-by
  rewrite and its `E_SQL_REWRITE` refusal are gone.

## [1.0.0] - 2026-12-15

### Added

- The native server for `win32-x64`, `darwin-arm64`, `darwin-x64` and `linux-x64`, carried inside the
  package and started by `dist/index.js`.
- The thin Node host: stdio and Streamable HTTP transports, configuration discovery, inbound API-key
  auth and the doctor command.
- The documentation set: configuration reference, architecture, diagrams, development guide and
  release profile.

### Changed

- The capability matrix is `docs/CAPABILITY.md`, and the offline suite runs beside the code that
  builds the native server.
