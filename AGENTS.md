# AGENTS.md

`abap-atlas` is an MCP server for SAP ABAP. It speaks the ADT REST API and exposes tools that find,
read, create, change, check, activate, delete and transport ABAP objects, and read the system's
runtime data. One process serves several SAP systems; session, policy, locks and caches are per
system. Node.js 22 or newer, TypeScript ESM, MCP SDK v2, stdio by default, Streamable HTTP optional.

This is the repository's only agent instruction file. For the ABAP working method, red lines and task
cards, use the `abap-atlas-skill` skill.

## Run and discover

Configuration and connection live in `README.md` and `docs/CONFIGURATION.md`; `npm run doctor` prints
each configured system's effective policy. Call `adt_system_list` for the configured system ids;
every other call takes `system` (omitting it means the primary, rarely the target of a change).
Discover before you guess: `adt_catalog_search` finds the tool, `adt_help` answers shared arguments and
each action's keys, `adt_navigate action=object_types_list` lists repository type keys, and
`adt_system_capabilities` says what the release publishes. Schemas are closed: a key the list does not
name is refused; a tool outside `tools/list` is called as `adt_invoke {tool: "<name>", arguments: {...}}`.

The loop every change follows is `read -> write -> check -> activate -> read back`: read with
`adt_object_bundle` or `adt_object_read`, page with `offset`/`maxLines`; write into `$TMP` first,
with `transportRequest` on every write of a transportable object; check with `adt_object_check`, then
`adt_object_activate`; read back with `version=active` and a clear `adt_inactive_list`. `ok` from a
check is not an activation. A refusal is `{ok: false, code, message, nextAction}` (sometimes
`details`): read `code` first, then do what `nextAction` says, and never guess a cause or retry
unchanged. Nothing is sent for an argument, policy, confirmation, capability or mode refusal.

## Boundaries

- It does not add authority. Every call runs as the configured SAP user; a missing authorization is
  answered, never bypassed.
- It does not claim an unverified success. A write is verified by a read-back, an activation by the
  inactive list, a deletion by a follow-up existence check; where the protocol offers no proof, the
  answer says what it proves.
- `policy` decides what is allowed: a disabled capability, a read-only `mode`, a package outside
  `writePackages` or an object outside `writeObjects` is refused at the tool entry. A refusal is the
  answer, not an obstacle to route around.
- Ask before releasing a transport, deleting objects you did not create, or widening a capability.

It does not automate Eclipse or the SAP GUI; the bridge exists only where ADT publishes no resource.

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

## Maintenance rules (maintainer bot and its workers)

Before a change, check each item and keep the evidence:

1. **Performance**: measure it. Name the command and the before and after numbers.
2. **Regression risk**: old tests keep passing, and changed behaviour gets a test that fails without
   the change; use a parity check where an existing path has to keep its answer. A change introduces
   no new bug.
3. **Token cost**: tool text, error messages and documents stay as short as the fact allows; the
   same fact is written once.
4. **Extensibility and maintainability**: the change fits the existing layers and leaves one home
   for one fact.
5. **Uncertain facts**: read the authoritative source and cite it in the comment or the answer.

Documentation weights function over description: a document states what exists, what it refuses and
what it proves. Formatting and privacy checks run in the maintenance pipeline, not in this
repository, and do not block a merge or a release here.

A behaviour change adds or adjusts tests and never weakens an old test. Version, `CHANGELOG.md`,
commit and push belong to the maintenance pipeline; a write to a remote needs owner approval. Do not
write private facts (host, system id, user, credential).

## Commands

| Command | What it does |
| --- | --- |
| `npm run build` | compile `src/` to `dist/` and copy the `native` asset tree |
| `npm run check` | typecheck `src/` and `gates/` |
| `npm run gates` | static gate: `arch:gate` (the import graph) |
| `npm run verify` | `check` + `gates` |
| `npm run lint` | ESLint |
| `npm run doctor` | print each configured system's effective policy |

## Documents

| File | Answers |
| --- | --- |
| `README.md` | what it is, how to install and connect, what it can and cannot do |
| `docs/CONFIGURATION.md` | which key changes the behaviour |
| `docs/ARCHITECTURE.md` | which module answers a call and which invariant it holds |
| `docs/DIAGRAMS.md` | the same structure and sequences, drawn |
| `docs/DEVELOPMENT.md` | layout, adding a capability, the checks |
| `README.zh-CN.md`, `docs/*.zh-CN.md` | the Simplified Chinese versions |
| `CONTRIBUTING.md` | how to send a change |
| `SECURITY.md` | supported versions, reporting, threat model |
