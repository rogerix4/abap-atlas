# AGENTS.md

`abap-atlas` is an MCP server for SAP ABAP. It speaks the ADT REST API and exposes tools that find,
read, create, change, check, activate, delete and transport ABAP objects, and that read the system's
runtime data. One process serves several SAP systems; session, policy, locks and caches are per
system. Node.js 22 or newer, TypeScript ESM, MCP SDK v2, stdio by default, Streamable HTTP optional.

Every other agent file in this repository points here.

## Start here

1. Configure the systems: copy `abap-atlas.config.example.jsonc` to `abap-atlas.config.jsonc` and fill in
   hosts, clients and auth modes (`basic`, `oauth2`, `bearer`). Inbound `server.auth.apiKey` uses
   references (`env:`, `file:`). `npm run doctor` prints the effective policy of each configured
   system.
2. Connect the client: `node dist/index.js` for stdio, `--http` for Streamable HTTP.
3. Ask `adt_system_list` for the system key every other call takes.
4. Find a tool by word with `adt_catalog_search`; ask `adt_system_capabilities` what the release
   publishes. Never guess a tool, an action or an argument name.

The tool list a client receives carries the core set. A tool this guide or the catalogue names that
is not in that list is called through `adt_invoke`, after `adt_help tool=<name>` has answered its
arguments; `adt_help` without a name lists every tool the build serves.

## The loop every change follows

read -> write -> check -> activate -> read back.

- Read first: `adt_object_bundle` (metadata, source, outline and inactive state in one call) or
  `adt_object_read`. Write into `$TMP` first.
- Write: `adt_object_create`, `adt_object_write` (full source) or `adt_object_patch` (range or
  replace). A transportable object takes `transportRequest` on every write.
- Check, then activate: `adt_object_check`, then `adt_object_activate`. `ok` from a check is not an
  activation.
- Read back: `adt_object_read` with `version=active`, and `adt_inactive_list` without the object.
  The answer carries the evidence; quote it.

## Pick a tool by intent

| I want to | Call |
| --- | --- |
| find a tool, action or argument | `adt_catalog_search`, `adt_help` |
| read source, metadata or an outline | `adt_object_bundle`, `adt_object_read`, `adt_outline` |
| create, change, delete an object | `adt_object_create`, `adt_object_write`, `adt_object_patch`, `adt_object_delete` |
| search repository objects or source text | `adt_search`, `adt_text_search` |
| inspect the dictionary or CDS | `adt_ddic`, `adt_cds` |
| query data | `adt_data_preview`, `adt_data_sql` |
| what changed in this session | `adt_edit_review` |

Run `adt_catalog_search` before inventing a call; the catalogue is generated from what the server
publishes.

## When a call is refused

An `AtlasError` carries `code`, `message` and `nextAction`: read `nextAction` and do what it says,
because retrying the same call unchanged repeats the refusal. `E_CAPABILITY_MISSING`,
`E_CAPABILITY_DISABLED`, `E_MODE_FORBIDDEN`, `E_PACKAGE_FORBIDDEN`, `E_OBJECT_FORBIDDEN`,
`E_TRANSPORT_REQUIRED` and `E_VERIFY_MISMATCH` each name the system, the key and the call that would
work.

## Boundaries

- It does not add authority. Every call runs as the configured SAP user; a missing authorization is
  answered, never bypassed.
- It does not claim an unverified success. A write is verified by a read-back, an activation by the
  inactive list, a deletion by a follow-up existence check; where the protocol offers no proof, the
  answer says what it proves.
- It does not automate Eclipse or the SAP GUI. The only in-system fallback is the bridge - a `$TMP`
  function group with one remote-enabled entry module and the class that holds its code, installed on
  request - and only for releases where ADT publishes no resource.
- `policy` decides what is allowed: a disabled capability, a read-only `mode`, a package outside
  `writePackages` or an object outside `writeObjects` is refused at the tool entry. A refusal is the
  answer, not an obstacle to route around.
- Ask before releasing a transport request, deleting objects you did not create, or widening a
  capability.

## Hard rules

1. A write is not done until it is read back; an activation until the inactive list is clear; a
   delete until an existence check says it is gone.
2. Never turn an unverified answer into `ok`: return the evidence and say what it proves.
3. Enforce policy at the tool entry; a second path around the gate is a defect.
4. Never weaken a default: `write`, `activate` and `data_preview` stay off until a system enables
   them; `policy.sqlKeywords` starts empty; `mode` is a ceiling.
5. Credentials are references, never literals, and never reach a log, an answer or a commit.
6. Errors are `AtlasError(code, message, nextAction)` and name the argument that would work.
7. The journal is an index: no source text, token or credential in a line; delete backups go to the
   per-system store under `store.root`.

## Commands

| Command | What it does |
| --- | --- |
| `npm run build` | compile `src/` to `dist/` and copy the `native` asset tree |
| `npm run check` | typecheck `src/` and `gates/` |
| `npm run gates` | static gates: arch and md |
| `npm run verify` | check + gates |
| `npm run lint` / `format:check` | ESLint / Prettier |
| `npm run doctor` | print each configured system's effective policy |

Development conventions, the module layout and the rules for adding a tool live in
[docs/DEVELOPMENT.md](docs/DEVELOPMENT.md).

## Documents

| File | Answers |
| --- | --- |
| `README.md` | what it is, how to install and connect, what it can and cannot do |
| `docs/CONFIGURATION.md` | which key changes the behaviour |
| `docs/ARCHITECTURE.md` | which module answers a call and which invariant it holds |
| `docs/DIAGRAMS.md` | the same structure and sequences, drawn |
| `docs/RELEASE-PROFILE.md` | what the shipped build offers and what it leaves out |
| `docs/DEVELOPMENT.md` | layout, adding a capability, the checks |
| `docs/MARKDOWN-STYLE.md` | the format of every Markdown file |
| `README.zh-CN.md`, `docs/*.zh-CN.md` | the Simplified Chinese versions of the README, the configuration reference, the architecture page and the diagrams |
| `CONTRIBUTING.md` | how to send a change |
| `SECURITY.md` | supported versions, reporting, threat model |
