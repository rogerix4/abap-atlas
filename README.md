**English** · [简体中文](README.zh-CN.md)

<div align="center">

# abap-atlas

### ABAP work for an agent: read, change, check, activate, test and transport ABAP objects

**No Eclipse, no GUI automation. The ADT REST API, with a read-back after every change.**

![MCP tools](https://img.shields.io/badge/MCP_tools-61-blue?style=flat-square)
![ABAP](https://img.shields.io/badge/ABAP-7.50%20to%208.16-0a7aba?style=flat-square)
![Node](https://img.shields.io/badge/node-%3E%3D22-brightgreen?style=flat-square)
![License](https://img.shields.io/badge/license-source--available-orange?style=flat-square)

**[Quick start](#2-quick-start) · [What it can do](#3-what-it-can-do) · [What it does not do](#4-what-it-does-not-do) · [Security model](#5-security-model) · [Documents](#7-documents)**

<code>node dist/index.js doctor</code>

</div>

---

> [!WARNING]
> **Binary personal trial: the default system only, development only.**
> This build is distributed as a binary only - no `src/`, no plaintext `dist/` and no source map.
> It is meant for personal trial, and publishing only the binary keeps it from being repackaged and
> used commercially by someone else. Only `defaultSystem` starts; every other entry in `systems` is
> ignored - not loaded, not connected, not listed. `defaultSystem` must name a development client.
> `mode` must be `dev`; QAS and PRD are not supported and must not be connected (data safety, see
> section 5). Chapters 1.5 (packages), 6.3-6.7 (RAP and services), 7.1-7.2 (enhancement) and 8.1
> (transport requests) are closed - why each one is, and what stays available, is in
> [docs/RELEASE-PROFILE.md](docs/RELEASE-PROFILE.md). The transport *entry point* is closed, not the
> ability to write: a change still takes an explicit `corrNr`, and the server still reads the
> organiser document to verify that request. The build profile decides: `npm run build` writes
> `FULL_PROFILE`, `npm run build:personal` writes `PERSONAL_PROFILE`; the entry and `dist/index.js`
> are the same in both builds.

> [!IMPORTANT]
> The target system must have ADT enabled, and the configured user must be allowed to use it.
> This server is a client of the ADT REST API - the same API Eclipse ABAP Development Tools uses.
> Eclipse itself is not needed.

## 1. What it guarantees

An ADT status code is not a conclusion. Four rules shape every tool.

1. **A write is proven by a read-back.** ADT answers `200` for an object that is not usable yet, so a
   write reads the source again and compares the normalized hash, an activation reads the inactive
   list again, and a delete asks once more whether the object exists. Any mismatch is a failure, not
   a completion.
2. **Policy belongs to the system, not to the process.** A capability switch, the mode, the package
   allowlist and the object-name allowlist are evaluated in that order; any layer can refuse.
3. **An answer without evidence is reported as such.** A resource that answers `200` with an empty
   body, or whose body means nothing without another field, is answered `E_CAPABILITY_MISSING` with
   the resource named - never counted as success.
4. **Capability is read from discovery.** Every session reads `/sap/bc/adt/discovery` once and
   validates every path against it. A misspelled path answers `E_CAPABILITY_MISSING` with the nearest
   published path, not a bare `404`.

## 2. Quick start

### 2.1 Install

Put the distributed `dist` folder in a directory of its own:

```bash
mkdir -p ~/abap-atlas
# copy the distributed dist/ here, so the layout is:
#   ~/abap-atlas/dist/index.js
```

`dist/index.js` is the entry in both builds: a normal build is the Node program, the personal build
is a small launcher for the compiled runtime the same folder carries. The command is the same
either way, and the folder carries no `src`, no plaintext module and no source map. Building from
source is described in [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md).

### 2.2 Configure

```bash
cp adt-mcp.config.example.jsonc adt-mcp.config.jsonc
```

The trial starts only `defaultSystem`, and that entry must be a development client; every other
entry in `systems` is ignored. It needs `endpoint.url`, `endpoint.client`, `endpoint.language`,
`auth` and `"mode": "dev"`. `auth` carries
references, never literals: `env:NAME`, `file:/abs/path` or `keychain:service/account`. Store a
`keychain:` entry with `node dist/index.js secret set keychain:service/account`. The file is gitignored
because it names real hosts. Every key is documented in [docs/CONFIGURATION.md](docs/CONFIGURATION.md).

### 2.3 Verify

```bash
node ./dist/index.js doctor --config ./adt-mcp.config.jsonc
```

`doctor` prints the edition first, then resolves the credentials, takes a CSRF token, reads discovery
and prints the effective policy of the running system:

```text
edition: personal-trial (binary, default system only, development only) | closed chapters: 1.5, 6.3, 6.4, 6.5, 6.6, 6.7, 7.1, 7.2, 8.1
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
      "command": "node",
      "args": ["<absolute path>/dist/index.js", "--config", "<absolute path>/adt-mcp.config.jsonc"]
    }
  }
}
```

</details>

<details>
<summary><strong>Claude Code</strong></summary>

```bash
claude mcp add abap-atlas -- node <absolute path>/dist/index.js --config <absolute path>/adt-mcp.config.jsonc
```

</details>

<details>
<summary><strong>Any stdio client</strong></summary>

```json
{
  "command": "node",
  "args": ["<absolute path>/dist/index.js", "--config", "<absolute path>/adt-mcp.config.jsonc"],
  "env": { "ABAP_S4_DEV_USER": "AGENT", "ABAP_S4_DEV_PASSWORD": "..." }
}
```

</details>

`--system <id>` sets the default system and validates it at startup. Every tool that reaches a system
requires `system` explicitly: no tool picks a system for the caller, so a delete or an activation
always addresses the client that was named.

## 3. What it can do

The surface is **61 tools and 164 actions**. The 34 tools with an `action` parameter group the verbs
under one noun. A tool that takes `type` accepts the 29 repository object keys (`adt_navigate
action=object_types_list` prints the current list) and 8 further keys for objects ADT publishes no
resource for: `SHLP`, `DYNP`, `CUAD`, `SSFO`, `SSST`, `TRAN`, `ENHS`, `ENHO`. How far each of those
can be created, read, changed and deleted differs per release; the row in
[docs/CAPABILITY.md](docs/CAPABILITY.md) states it, and an unsupported step is refused before a
request is sent.

| Task | Tools |
| --- | --- |
| Find and read an object | `adt_search`, `adt_object_meta`, `adt_object_read`, `adt_object_bundle`, `adt_outline`, `adt_element_info` |
| Search source text | `adt_text_search` - quick search lists candidates, the server reads and matches them locally with real line numbers |
| Change source | `adt_object_write`, `adt_object_patch`, `adt_object_create`, `adt_object_delete` - lock, write, read back, compare hashes; back up before a delete and confirm after |
| Change class methods | `adt_class_method` - `list` signatures, `create` a declaration with a stub, `update` the signature, `delete` both |
| Check and activate | `adt_object_check`, `adt_object_activate`, `adt_inactive_list`, `adt_lock` - activation is confirmed against the inactive list |
| System facts | `adt_system_facts` - release, components, clients, users, servers, package settings, reentrancy ticket |
| Quality | `adt_atc`, `adt_quality`, `adt_format` - ATC findings with position, priority and quickfix class; `unit_run` answers assertion text and source line |
| Transport | `adt_transport` - `list`, `get`, `create`, `diff`, `arm`, `check`, `release`, `delete` |
| Data | `adt_data_preview`, `adt_data_sql` - the first rows of a table or view; one read-only `SELECT` |
| Diagnostics | `adt_dump`, `adt_application_log`, `adt_trace`, `adt_crosstrace`, `adt_sql_monitor`, `adt_logpoint` |
| Screens and transactions | `adt_screen`, `adt_gui_status`, `adt_gui_title`, `adt_transaction` - dynpro, CUA status and title, transaction codes |
| Dictionary and CDS | `adt_ddic`, `adt_cds`, `adt_release_service`, `adt_bopf` |
| ABAP Cloud | `adt_cloud` - a readiness verdict with a reason per check, and an object's API release contract |
| SmartForms | `adt_smartform` - print function module, form and style Form Builder XML, save and activate under `$TMP` |
| Everything else | `adt_call`, `adt_repository`, `adt_any_object`, `adt_validate_name`, `adt_catalog_search` |

Which action belongs to which tool, and what each release answered, is in
[docs/CAPABILITY.md](docs/CAPABILITY.md).

## 4. What it does not do

| Not provided | Why |
| --- | --- |
| An interactive debugger | It is a stateful session a tool call cannot hold; a breakpoint on a shared client stops someone else's work |
| Running arbitrary ABAP | ABAP has no sandbox, so a package allowlist cannot constrain what the code does at run time |
| Applying ATC quickfixes | A proposal is computed in an Eclipse workspace refactoring; a headless server has no such workspace |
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
npm run check      # typecheck src/, test/, scripts/ and gates/
npm test           # offline unit tests, no SAP system needed
npm run gates      # lang, naming, abap, arch, coverage, unused, surface, md
npm run doctor     # connect to every configured system and print its policy
```

`npm run gates` runs every static check, `npm run verify` adds `check` and `test`, and
`prepublishOnly` runs the whole sequence in release order. The rules a change must satisfy are in
`CONTRIBUTING.md` (published with the source); the layout and the rules for adding a tool are in
[docs/DEVELOPMENT.md](docs/DEVELOPMENT.md).

## 7. Documents

- [docs/CONFIGURATION.md](docs/CONFIGURATION.md): every key, the mode matrix, the credential forms,
  operation recipes and troubleshooting.
- [docs/CAPABILITY.md](docs/CAPABILITY.md): the stable identifier, object type, tool and action of
  every capability, and what each release answered.
- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md): the modules, the invariants, the bridge protocol and
  the storage paths.
- [docs/DIAGRAMS.md](docs/DIAGRAMS.md): the layers, the write round trip, routing, the bridge and the
  other sequences, drawn.
- [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md): layout, adding a tool, test rules.
- [docs/MARKDOWN-STYLE.md](docs/MARKDOWN-STYLE.md): the format of every Markdown file.
- [README.zh-CN.md](README.zh-CN.md), [docs/CONFIGURATION.zh-CN.md](docs/CONFIGURATION.zh-CN.md),
  [docs/ARCHITECTURE.zh-CN.md](docs/ARCHITECTURE.zh-CN.md) and
  [docs/CAPABILITY.zh-CN.md](docs/CAPABILITY.zh-CN.md): the Simplified Chinese versions of those
  four pages.
- `CONTRIBUTING.md` (published with the source): setup, tests, the rules a change follows.
- [SECURITY.md](SECURITY.md): supported versions, how to report a vulnerability, the threat model.

## 8. Licence

Apache License 2.0 with an additional term: use, evaluation, teaching and non-commercial research are
permitted, and so is internal use inside a company; selling the work, or shipping it as part of a paid
product or service, needs a separate licence. The project is therefore source-available, not
OSI-approved open source, and hosting platforms may report it as a custom licence. The full text is in
[LICENSE](LICENSE).
