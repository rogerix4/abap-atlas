**English** · [简体中文](README.zh-CN.md)

<div align="center">

# abap-atlas

### ABAP work for an agent: read, change, check, activate, test and transport ABAP objects

**No Eclipse, no GUI automation. The ADT REST API, with a read-back after every change.**

![version](https://img.shields.io/github/package-json/v/rogerix4/abap-atlas?style=flat-square)
![CI](https://github.com/rogerix4/abap-atlas/actions/workflows/ci.yml/badge.svg?branch=main)
![CodeQL](https://github.com/rogerix4/abap-atlas/actions/workflows/codeql.yml/badge.svg?branch=main)
![platforms](https://img.shields.io/badge/platforms-4-blue?style=flat-square)
![MCP tools](https://img.shields.io/badge/MCP_tools-94-blue?style=flat-square)
![ABAP](https://img.shields.io/badge/ABAP-7.50%20to%208.16-0a7aba?style=flat-square)
![Node](https://img.shields.io/badge/node-%3E%3D22-brightgreen?style=flat-square)
![License](https://img.shields.io/badge/license-PolyForm--Noncommercial--1.0.0-orange?style=flat-square)

**[Quick start](#2-quick-start) · [What it can do](#3-what-it-can-do) · [What it does not do](#4-what-it-does-not-do) · [Security model](#5-security-model) · [Documents](#7-documents)**

</div>

---

> [!IMPORTANT]
> **The published build is the restricted one: development systems only, and a shorter catalogue.**
>
> The package carries one server per platform (Windows, macOS and Linux) and starts the one that
> matches. Every tool it serves comes from that binary; no configuration selects it. Only the
> restricted build ships. The full build of the same source starts systems in any mode and serves the
> whole catalogue, and is not published.
>
> The restricted build starts the systems `startSystems` lists, each with `mode: "dev"`. With `[]`
> every configured development entry starts and the QAS and PRD entries are dropped at start-up; a
> list that names one is refused. That is a data safety trade (section 5), not a missing feature. A
> system that did not start is never loaded, connected or listed.
>
> The catalogue is cut for the same reason: `tools/list` carries the core set this release serves,
> and every other tool is reached through `adt_help` and `adt_invoke`, so a schema is an answer rather
> than a cost paid on every request. [docs/RELEASE-PROFILE.md](docs/RELEASE-PROFILE.md) says which
> chapters are left out and why.

> [!IMPORTANT]
> The target system must have ADT enabled, and the configured user must be allowed to use it.
> This server is a client of the ADT REST API, the same API Eclipse ABAP Development Tools uses.
> Eclipse itself is not needed.

## 1. What it guarantees

An ADT status code is not a conclusion. Four rules shape every tool.

1. **A write is proven by a read-back.** ADT answers `200` for an object that is not usable yet, so a
   write reads the source again and compares it with what was sent, an activation reads the inactive
   list again, and a delete asks once more whether the object exists. Any mismatch is a failure, not
   a completion.
2. **Policy belongs to the system, not to the process.** A capability switch, the mode, the package
   allowlist and the object-name allowlist are evaluated in that order; any layer can refuse.
3. **An answer without evidence is reported as such.** A resource that answers `200` with an empty
   body, or whose body means nothing without another field, is answered `E_CAPABILITY_MISSING` with
   the resource named; it is never counted as success.
4. **Capability is read from discovery.** Every session reads `/sap/bc/adt/discovery` once and
   validates every path against it. A misspelled path answers `E_CAPABILITY_MISSING` with the nearest
   published path, not a bare `404`.

### 1.1 Paired skill: abap-atlas-skill

[`abap-atlas-skill`](https://github.com/rogerix4/abap-atlas-skill) is a separate repository that
consumes this server: it owns workflow, judgement and ABAP knowledge, while this server owns the tool
surface and the facts behind it. The only shared contract is the self-describing surface a running
server answers (`tools/list`, `adt_help`, `adt_catalog_search`) plus the thin declaration below. The
same generated block lives in both repositories; `abap-atlas-skill`'s
`node tools/sync-contract.mjs` writes it and its contract test checks it against a running server,
with no SAP system needed.

On the skill side the package is a thin router over block maps and task cards plus a gotchas/reference
library: card routing is generated from each card's `description`; read/design and change/deliver use
different levels of freedom; ABAP language version and Clean Core extensibility are checked before
code is written; zero-exception rules live at the MCP entry and in scripts. Description, card or tool
surface changes run the trigger/behaviour evals and contract check.

<!-- abap-atlas:contract:begin -->
```mermaid
flowchart LR
  atlas["abap-atlas<br/>MCP server<br/>tools · policy · read-back"]
  skill["abap-atlas-skill<br/>workflows · platform gates · evidence"]
  atlas -->|"runtime: MCP self-description<br/>tools/list · adt_help · adt_catalog_search"| skill
  skill -.->|"dev: contract test<br/>tools/check.mjs"| atlas
  atlas -.->|"release: repository_dispatch"| skill
```

Contract: server `abap-atlas` · tool prefix `adt_` · compatible with `>=1.0.0 <2.0.0`
<!-- abap-atlas:contract:end -->

## 2. Quick start

```mermaid
flowchart TD
  A["Node.js 22 or newer"] --> B["Clone the repository or take the release tarball<br/>npm ci, npm run build, npm link"]
  B --> C["Copy abap-atlas.config.example.jsonc to<br/>abap-atlas.config.jsonc and fill in the systems"]
  C --> D["abap-atlas doctor<br/>prints the effective policy"]
  D --> E["Register the MCP server in the client<br/>server name: abap-atlas"]
  E --> F["Pair with abap-atlas-skill for workflow,<br/>task cards and ABAP knowledge"]
```

### 2.1 Install

The package is distributed through this repository rather than a registry: clone it, build it and
link the command.

```bash
git clone https://github.com/rogerix4/abap-atlas.git
cd abap-atlas
npm ci
npm run build
npm link            # puts `abap-atlas` on PATH; without it, `node dist/index.js` runs the same entry
```

Needs **Node 22 or newer**. Every release attaches the tarball it built: download
`abap-atlas-<version>.tgz` from [Releases](https://github.com/rogerix4/abap-atlas/releases), or build
one from the checkout with `npm pack`, and install it with `npm install -g ./abap-atlas-<version>.tgz`.

The package is self-contained: it carries the server for `win32-x64`, `darwin-arm64`, `darwin-x64` and
`linux-x64`. On start it picks the entry that matches the running platform, verifies it before
spawning it, and a platform it does not carry answers `E_UNSUPPORTED` with what it looked for.
Building from source is described in [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md).

### 2.2 Configure

The package ships `abap-atlas.config.example.jsonc`; copy it to the directory you start the server
from:

```bash
cp abap-atlas.config.example.jsonc abap-atlas.config.jsonc
```

Each started entry needs `endpoint.url`, `endpoint.client` and `"mode": "dev"`. `endpoint.language`
is optional: when omitted, no `sap-language` is sent and the session runs in the signed-in user's
language. `auth` says how the system signs in, defaults to `{ "type": "basic" }`, and carries
nothing else: the user and the password are asked for once by the sign-in form (`adt_auth_login`)
and kept in this machine's credential store. A host without a browser can write the same entry from
a terminal: `abap-atlas secret set <system> <username>` reads the secret from stdin. The file is
gitignored because it names real hosts. Every key is documented in
[docs/CONFIGURATION.md](docs/CONFIGURATION.md).

### 2.3 Verify

```bash
abap-atlas doctor --config ./abap-atlas.config.jsonc
```

`doctor` prints the configuration it loaded, then resolves the credentials, takes a CSRF token, reads
discovery and prints the effective policy of the running system:

```text
policy s4-dev (dev): read,write,activate,data_preview,sql | packages $TMP,Z*,Y*
```

A capability missing from that line was removed by the mode or by the merge. A failing line names the
system and the error code, and `doctor` exits non-zero when any system fails.

### 2.4 Connect a client

<details>
<summary><strong>VS Code</strong></summary>

Add it to `.vscode/mcp.json` or to the user-level MCP configuration:

```json
{
  "servers": {
    "abap-atlas": {
      "type": "stdio",
      "command": "abap-atlas",
      "args": ["--config", "<absolute path>/abap-atlas.config.jsonc"]
    }
  }
}
```

</details>

<details>
<summary><strong>Claude Code</strong></summary>

```bash
claude mcp add abap-atlas -- abap-atlas --config <absolute path>/abap-atlas.config.jsonc
```

</details>

<details>
<summary><strong>Any stdio client</strong></summary>

```json
{
  "command": "abap-atlas",
  "args": ["--config", "<absolute path>/abap-atlas.config.jsonc"]
}
```

</details>

Without `npm link`, a client names the entry itself: `"command": "node", "args": ["<absolute path>/dist/index.js",
"--config", "<absolute path>/abap-atlas.config.jsonc"]`.

Credentials are not environment variables of the client: the server reads them from this machine's
credential store, or from the `env:`/`file:` reference the configuration names for that system, so no
secret is written into a client payload.

`--system <id>` makes that system the process primary system: it becomes the single entry of
`startSystems` and is validated at startup. A call that omits `system` addresses the primary
system, the first id in `startSystems`; no tool, including `adt_object_delete`, requires `system`
explicitly.

## 3. What it can do

The full catalogue is **94 tools and 206 actions**; the published (restricted) build serves **68 tools
and 122 actions**. `tools/list` carries the core set in both (23 tools in the full build, 22 in the
published one), and every other tool is reached through `adt_invoke` after `adt_help tool=<name>`
documents its arguments. In the full catalogue 62 tools take an `action` parameter, which groups the
verbs under one noun; a mixed tool keeps its read-only actions on its own name and carries writes on
`<tool>_write` / `<tool>_delete`. A tool that takes `type` accepts the 29 repository object keys
(`adt_navigate action=object_types_list` prints the current list) and 8 further keys for objects ADT
publishes no resource for: `SHLP`, `DYNP`, `CUAD`, `SSFO`, `SSST`, `TRAN`, `ENHS`, `ENHO`. How far
each of those can be created, read, changed and deleted differs per release; an unsupported step is
refused before a request is sent, and the chapters [RELEASE-PROFILE.md](docs/RELEASE-PROFILE.md)
closes are refused as a whole, by tool name and by object type.

| Task | Tools |
| --- | --- |
| Find and read an object | `adt_search`, `adt_object_meta`, `adt_object_read`, `adt_object_bundle`, `adt_outline`, `adt_element_info` |
| Search source text | `adt_text_search` - quick search lists candidates, the server reads and matches them locally with real line numbers |
| Change source | `adt_object_write`, `adt_object_patch`, `adt_object_create`, `adt_object_delete` - lock, write, read back and compare; back up before a delete and confirm after |
| Change class methods | `adt_class_method` - `list` signatures, `create` a declaration with a stub, `update` the signature, `delete` both |
| Check and activate | `adt_object_check`, `adt_object_activate`, `adt_inactive_list`, `adt_lock` - activation is confirmed against the inactive list |
| System facts | `adt_system_facts` - release, components, clients, users, servers, package settings, reentrancy ticket |
| Quality | `adt_atc`, `adt_quality`, `adt_format` - ATC findings with position, priority and quickfix class; `unit_run` answers assertion text and source line |
| Data | `adt_data_preview`, `adt_data_sql` - the first rows of a table or view; one read-only `SELECT` |
| Diagnostics | `adt_dump`, `adt_application_log`, `adt_trace`, `adt_logpoint` |
| Screens and transactions | `adt_screen`, `adt_gui_status`, `adt_gui_title`, `adt_transaction` - dynpro, CUA status and title, transaction codes |
| Dictionary and CDS | `adt_ddic`, `adt_cds`, `adt_bopf` |
| ABAP Cloud | `adt_cloud` - a readiness verdict with a reason per check, and an object's API release contract |
| SmartForms | `adt_smartform` - print function module, form and style Form Builder XML, save and activate under `$TMP` |
| Everything else | `adt_call`, `adt_repository`, `adt_any_object`, `adt_catalog_search` |

Which action belongs to which tool is answered at run time by `adt_catalog_search`; the catalogue the
server publishes is the authority.

## 4. What it does not do

| Not provided | Why |
| --- | --- |
| An interactive debugger | It is a stateful session a tool call cannot hold; a breakpoint on a shared client stops someone else's work |
| Running arbitrary ABAP | ABAP has no sandbox, so a package allowlist cannot constrain what the code does at run time |
| Applying ATC quickfixes | `adt_atc` answers a candidate's deltas and writes no object; applying them is the editor's job |
| Writing message long texts | The long-text resource is read-only; writing it means an unverified insert into a classic table |
| Starting background jobs | Job scheduling belongs to the system's own administration interface |
| Editing dynpro, Web Dynpro, BSP or freestyle UI5 | These are not ADT resources; the SmartForm tools move a whole XML document and do not edit a layout |
| Client copies | A client copy is an administration transaction, not an ADT collection |

The server also cannot exceed the configured user's SAP authorizations, and it does not report a
success it did not verify.

## 5. Security model

Policy belongs to the system. In one process a development system can be writable while a production
system stays read-only; the root `policy` is a template and `systems[].policy` adds differences.

| Mode | read | write | activate | data preview | sql |
| ---- | ---- | ----- | -------- | ------------ | --- |
| `dev` | yes | yes | yes | yes | yes |
| `qas` | yes | no | yes | yes | yes |
| `prd` | yes | no | no | yes | no |

```jsonc
"systems": [
  {
    "id": "S4",
    "mode": "dev",
    "policy": {
      "capabilities": { "read": true, "write": true, "activate": true },
      "writePackages": ["$TMP", "Z*", "Y*"],
      "writeObjects": ["Z*", "Y*"]
    }
  },
  { "id": "ECC", "mode": "prd", "policy": { "capabilities": { "read": true } } }
],
"policy": { /* defaults for every system */ }
```

The checks run in order, and any layer can refuse:

1. Capability switch: `E_CAPABILITY_DISABLED`.
2. System mode: `E_MODE_FORBIDDEN`.
3. Package allowlist: `E_PACKAGE_FORBIDDEN`.
4. Object-name allowlist: `E_OBJECT_FORBIDDEN`, before any request leaves the server.

`sql` is bounded by `policy.sqlKeywords`, which starts empty, so every write verb is refused before
the statement is sent; only `dev` lets one through after the verb is listed explicitly, and `qas` and
`prd` stay read-only regardless. Credentials are references and are redacted in the request log.
`exclude` is the finer control: an excluded tool never reaches the agent's tool list.

A refusal names the system and the key to change; the codes and the recipes are in the troubleshooting
section of [docs/CONFIGURATION.md](docs/CONFIGURATION.md).

## 6. Development

```bash
npm install
npm run build      # compile src/ into dist/
npm run check      # typecheck src/ and gates/
npm run gates      # architecture gate and documentation checks
npm run doctor     # connect to every configured system and print its policy
```

`npm run gates` runs the static checks this repository still carries, `npm run verify` adds
`check`, and `prepublishOnly` runs the whole sequence in release order. The rules a change must satisfy are in
`CONTRIBUTING.md` (published with the source); the layout and the rules for adding a tool are in
[docs/DEVELOPMENT.md](docs/DEVELOPMENT.md).

## 7. Documents

- [docs/CONFIGURATION.md](docs/CONFIGURATION.md): every key, the mode matrix, the credential forms,
  operation recipes and troubleshooting.
- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md): the modules, the invariants, the bridge protocol and
  the storage paths.
- [docs/DIAGRAMS.md](docs/DIAGRAMS.md): the layers, the write round trip, routing, the bridge and the
  other sequences, drawn.
- [docs/CAPABILITY.md](docs/CAPABILITY.md): the capability matrix, tool by tool and release by
  release.
- [docs/RELEASE-PROFILE.md](docs/RELEASE-PROFILE.md): what the published build starts and which
  chapters it leaves out.
- [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md): layout, adding a capability, the checks.
- [docs/MARKDOWN-STYLE.md](docs/MARKDOWN-STYLE.md): the format of every Markdown file.
- Simplified Chinese versions: [README.zh-CN.md](README.zh-CN.md),
  [docs/CONFIGURATION.zh-CN.md](docs/CONFIGURATION.zh-CN.md),
  [docs/ARCHITECTURE.zh-CN.md](docs/ARCHITECTURE.zh-CN.md),
  [docs/DIAGRAMS.zh-CN.md](docs/DIAGRAMS.zh-CN.md),
  [docs/CAPABILITY.zh-CN.md](docs/CAPABILITY.zh-CN.md) and
  [docs/RELEASE-PROFILE.zh-CN.md](docs/RELEASE-PROFILE.zh-CN.md).
- `CONTRIBUTING.md` (published with the source): setup and the rules a change follows.
- [SECURITY.md](SECURITY.md): supported versions, how to report a vulnerability, the threat model.

## 8. Licence

[PolyForm Noncommercial License 1.0.0](https://polyformproject.org/licenses/noncommercial/1.0.0):
non-commercial use is the only permitted purpose. Personal use, research, teaching, charitable
organisations, public research organisations and government institutions are permitted purposes;
selling the work, shipping it inside a paid product or service, or using it in the business operations
of a company needs a separate licence from the copyright holder. The project is therefore
source-available, not OSI-approved open source, and hosting platforms may report it as a non-open
licence. The full text, with the Required Notice line, is in [LICENSE](LICENSE).
