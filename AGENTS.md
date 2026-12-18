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
3. Call `adt_system_list` without `system` to get the configured system ids. Pass one of those ids
   as `system` to read that system's mode and the policy that decides what may be written. Every
   other call takes `system`; omitting it means the primary system, which is rarely the one a change
   is meant for.
4. Discover before you guess, in this order: `adt_catalog_search` (plain words) for the tool;
   `adt_help tool=<name>` for the arguments every action shares; `adt_help tool=<name>
   action=<action>` for the keys one action takes; `adt_navigate action=object_types_list` for a
   repository type key. A schema is closed (`additionalProperties: false`): a key the list does not
   name is refused, and the refusal repeats the keys it does take.
5. Ask `adt_system_capabilities` what the release publishes before relying on a resource. 7.50 and
   8.16 differ, and a missing resource is answered as `E_NOT_ADVERTISED`, never as an empty result.

A tool this client's list does not carry - a `full`-only capability behind a restricted build, or a
folded one - is called as `adt_invoke {tool: "<name>", arguments: {...}}`; `adt_help` answers the
same question for both shapes, and without a name it lists every tool the build serves.

## The loop every change follows

read -> write -> check -> activate -> read back.

- Read first: `adt_object_bundle` (metadata, source, outline and inactive state in one call) or
  `adt_object_read`. Page a long source with `offset`/`maxLines` rather than asking for all of it.
- Write into `$TMP` first. `adt_object_create`, `adt_object_write` (full source) or
  `adt_object_patch` (range or replace). A transportable object takes `transportRequest` on every
  write; `adt_transport action=list` prints the open ones, and `action=arm` binds an object to one
  for a window of calls.
- Check, then activate: `adt_object_check`, then `adt_object_activate`. `ok` from a check is not an
  activation: an object that is not active stays on `adt_inactive_list`.
- Read back: `adt_object_read` with `version=active`, and `adt_inactive_list` without the object.
  The answer carries the evidence; quote it rather than restating it as a claim.
- Deleting: `adt_object_delete` repeats the name in `confirm` and answers `deleted` for what this
  call removed and `gone` for the end state. A leftover catalogue row is `adt_tadir_sweep` (dry run
  first, one `objectType` at a time); a package is deleted only when nothing but its own row is
  filed under it, and `adt_package action=delete` says so before it sends.

## Pick a tool by intent

| I want to | Call |
| --- | --- |
| find a tool, action or argument | `adt_catalog_search`, `adt_help` |
| the systems, their mode and their policy | `adt_system_list`, `adt_system_info` |
| what the release publishes | `adt_system_capabilities` |
| read source, metadata or an outline | `adt_object_bundle`, `adt_object_read`, `adt_outline` |
| create, change, delete an object | `adt_object_create`, `adt_object_write`, `adt_object_patch`, `adt_object_delete` |
| search repository objects or source text | `adt_search`, `adt_text_search` |
| inspect the dictionary or CDS | `adt_ddic`, `adt_cds` |
| query data | `adt_data_preview`, `adt_data_sql` |
| packages and where a change is recorded | `adt_package`, `adt_transport` |
| enhancements, BAdIs and hooks | `adt_enhancement` |
| checks, unit tests and ATC | `adt_object_check`, `adt_quality`, `adt_atc` |
| what changed in this session | `adt_edit_review` |

Run `adt_catalog_search` before inventing a call; the catalogue is generated from what the server
publishes.

## When a call is refused

A refusal is `{ok: false, code, message, nextAction}` and sometimes `details`. Read `code` first, then
do what `nextAction` says; retrying the same call unchanged repeats the refusal. The code is decided
where the condition was checked, not read out of the sentence, so it does not change with the logon
language; `docs/ARCHITECTURE.md` 7.6 lists the families.

| code | what it is | what to do |
| --- | --- | --- |
| `E_ARGUMENTS`, `E_INVALID_ARGUMENT` | the call's own shape | `details.expected` names the argument, its declared type, the `enum` when it is short and, for a closed schema, the keys that action takes |
| `E_UNKNOWN`, `E_UNKNOWN_SYSTEM`, `E_NOT_ADVERTISED`, `E_CAPABILITY_MISSING` | not this build, not this configuration, not this release | read `nextAction`; `adt_system_capabilities` and `adt_navigate action=object_types_list` answer what exists |
| `E_POLICY`, `E_OBJECT_FORBIDDEN`, `E_PACKAGE_FORBIDDEN`, `E_NAMESPACE_FORBIDDEN`, `E_MODE_FORBIDDEN`, `E_CAPABILITY_DISABLED`, `E_TRANSPORT_REQUIRED`, `E_CONFIRMATION`, `E_LOCKED` | this deployment's rules, decided before anything was sent | `details.gate` names the key, `adt_system_list` prints the policy; pick a name, package or system that fits, or ask a person to widen it |
| `E_NOT_FOUND` | the name is not what the system holds | check the name and the type; a `list` action on the same family answers what exists |
| `E_AUTH`, `E_AUTH_NEEDED`, `E_AUTH_REJECTED` | the credential or the sign-in | `adt_auth_login` runs the one-time form; nothing else is retried blindly |
| `E_SESSION`, `E_CSRF`, `E_RATE_LIMITED`, `E_TIMEOUT`, `E_NETWORK`, `E_REMOTE`, `E_SAP`, `E_BRIDGE` | the conversation with the system | read the message and `nextAction`; a read is replayed once automatically, a write is not |
| `E_SQL_REFUSED`, `E_SQL_UNSUPPORTED` | the statement | fix it as the message says; this preview runs one read-only line of at most 255 characters |
| `E_TRANSPORT_CONSENT` | the request belongs to another person | pass `confirmForeignRequest: true` only after its owner agrees |
| `E_TOOL_ERROR` | a refusal this build has not typed yet | quote the message; do not guess a cause |

Nothing is sent for a refused call unless the message says something was: an argument, policy,
confirmation, capability or mode refusal is answered at the tool entry.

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
| `README.zh-CN.md`, `docs/*.zh-CN.md` | the Simplified Chinese versions of the README, the configuration reference, the architecture page, the diagrams, the capability matrix and the release profile |
| `CONTRIBUTING.md` | how to send a change |
| `SECURITY.md` | supported versions, reporting, threat model |
