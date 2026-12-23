**English** · [简体中文](CAPABILITY.zh-CN.md)

# Capability matrix

This document is the capability list of abap-atlas: for every capability it names the object it works
on, the tools that provide it, and the measured result on ABAP 7.50 and 8.16.

It describes the one build this package ships. Every chapter below is in it.

Chapters follow the official functional domains. One chapter is one `group` of `adt_catalog_search`,
and inside a chapter one section holds every capability of one object.

## 0. Conventions

### 0.1 Identifiers

Each capability carries one identifier: a capital letter and a number inside the chapter. The letter is
the chapter's letter and the number is the position in it, so `C7` is the seventh capability of group C
and the tenth is written `C10`.

- One letter per chapter, counted from `1` without a ceiling (`C10`, `C11` and so on). No gap inside a
  letter; a duplicate or a shape other than `<letter><number>` is refused by the documentation gate.
- The identifier is the reference key: a review, an issue or a pull request points at a row by `H1`.
  Reordering a chapter renumbers it, and the references move in the same edit; an old number is not
  kept.
- One capability takes one row. When the object types of one capability have their own resources and
  behaviour, each type takes a row: `E1` and `E3` are the table and the structure.

### 0.2 Layers

| Value | Meaning |
| --- | --- |
| `ADT` | an ADT REST collection of SAP, called over HTTP; the path and the media type come from that system's discovery document |
| `MCP` | a layer of this server: tools are advertised by `tools/list` (the core set) and `adt_help`, and executed by `tools/call` and `adt_invoke`. A concise answer carries a self-contained summary in `content[].text` and the full JSON document in `structuredContent` while it stays within 16,000 bytes; a read tool accepts `responseFormat: concise|detailed`, and `detailed` (the default for writes) puts the full document in `content[].text`; resource templates (discovery, object document, source, outline) and prompts (review, implement from a requirement, explain) are registered as well |
| `Bridge` | ABAP in the `$TMP` function group `ZBC_ATLAS_BRIDGE`, called over `/sap/bc/soap/rfc`, for what ADT publishes no resource for. A row whose layer is only `Bridge` has no ADT resource on any release (dynpro, CUA, SmartForm, transaction code), so its release cells read `ADT ➖ / Bridge ✅`. A bridge create keeps the object directory the way SE11's save does: the `TADIR` row is inserted once through `TR_TADIR_INTERFACE` when it is missing. A bridge delete sets that row the way SE11's delete does - removed for a local package, flagged `DELFLAG = 'X'` for a package that records changes. Neither call puts a message in the answer |
| `ADT+Bridge` | the capability is reached over ADT where the release publishes the resource and over the bridge where it does not, so one row carries both layers and the release cells say which one answered |
| `ADT+MCP` | both layers: ADT performs the operation and the server adds the check, the projection or the policy |

### 0.3 Columns

| Column | Content |
| --- | --- |
| `ID` | the stable identifier of 0.1 |
| `Collection` | the ADT collection the row actually reaches (`activation`, `cts/transportrequests`, `enhancements/enhsxs`), written as the literal the layer's code carries; a row that is not an ADT resource names the module of this repository that implements it (`core/policy`, `sap/http`, `features/bridge/dispatch`); `{objectType}` marks the part that follows the object type; `-` when no ADT collection exists (E8 has no search-help collection on either release) |
| `Capability` | what the row does, written as `name (type key)` such as "table (`TABL/DT`)". The operations are not listed here: the bullet and the release columns say which actions exist |
| `Layer` | the layer that provides the capability, as defined in 0.2 |
| `7.50`, `8.16` | the operations of that release, one per line, marked as in 0.4 |
| bullet | under the table: the tool, its actions and the remarks. It states what the capability can do, which parameters it takes and what it answers; a refusal is recorded as the T100 identity (`SADT_RESOURCE 001`) and the condition that triggers it. No measurement history and no implementation detail: no function module name, class name, internal table name or source line |

A capability's underlying resource is not a column. ADT paths are read from the discovery document at
call time, bridge operations are named by `adt_catalog_search`, and `adt_system_capabilities` lists what a
system advertises.

A family tool (one tool with several actions) declares its input per action: a merged schema would make
every field optional and turn one action's requirement into another action's duty, so each action's
required fields are published beside the tool as `actionArguments` (in its schema, and as one row per
action in `adt_help tool=<name>`). Two key names for one thing (`name` and `packageName`) are answered by
the handler, which names the one it read. No schema carries a top-level JSON Schema combinator:
clients drop `anyOf`, `oneOf`, `allOf`, `not`, `if`, `then` and `else` at the top level before a model
sees the tool, so a rule written there would not reach the caller. The rule lives where it is read and
where it is enforced: a requirement that depends on a value is stated in the tool description
(`packageName`, or `group` for a container-scoped type; `transportRequest` unless the package is
`$TMP`; a line range or a `find`), the tool-level conditions travel with the catalogue and `adt_help` as
its rule, and argument validation or the handler refuses a missing field and names it.

This holds for every tool that takes an `action`: the four actions of `adt_codeintel` require
`type`+`name`+`line`+`column`, `content_get`/`diff_get` of `adt_versions` require `version`,
`files_list`/`read` of `adt_aff` require `type`. The one shape the schema cannot express is
`specification_get` of `adt_aff`, which accepts `path` instead of `type`, so its handler answers the hint.

An action name is `<entity>[_<part>]_<verb>` with the verb last:
`<entity>[_<part>]_<get|list|create|update|save|set|delete|run|check|apply|read|publish|unpublish>`,
such as `lock_object_get`, `message_class_save`, `table_settings_get`. When the tool already names the
entity (`adt_package`, `adt_workspace`) the action is the bare verb: `list`, `get`, `create`, `delete`.
One verb per operation across all tools; no noun-only name such as `dtel_info` and no verb-first name
such as `show_diff`.

Every tool input is a **strict** object: an undeclared key is refused before the handler runs and is
named, never dropped. The same holds for nested records: an entry in `objects[]`, `fields[]`,
`functions[]`, `helpParameters[]` or `messages[]` is strict too, so `lenght` for `length` is refused and
named. A refusal carries the facts needed to locate the cause (lock holder, the columns the entity
actually has, parent request state); the wording rules are in chapter 14.

### 0.4 Marks

| Mark | Meaning |
| ---- | --- |
| ✅ | the call succeeded and the answer matches what the capability promises |
| ➖ | the call was made and did not succeed: the release does not provide the resource, or this deployment switched it off (feature off, missing authorization, system prohibition, GUI-only step). The reason is in the bullet |

How a release cell is written:

| Form | Reads as |
| --- | --- |
| `read ADT ✅` | available natively over ADT; the bridge is not involved, so it is not named |
| `read ADT ✅ / Bridge ✅` | both layers can do it, and different operations in the row use different layers |
| `read ADT ➖ / Bridge ✅` | ADT does not support it and the bridge does it |
| `read ADT ➖ / Bridge ➖` | neither layer can do it, so it is a real gap |
| `read MCP ✅` | the server itself does it, independent of ADT and the bridge |

- One operation per line inside a cell, separated by `<br>`, so the cell renders as several lines. The
  columns are right-aligned and every line starts with the operation, then gives the layer verdicts.
- Only the layers that were measured are named. `ADT ➖ / Bridge ✅` means ADT cannot and the bridge
  does; when ADT gains the resource, that one line becomes `ADT ✅` and neither the row nor the
  operation name moves.

### 0.5 Chapters and `group`

`adt_catalog_search` and this document share one taxonomy: one chapter per `group`, ordered by
dependency (platform and governance first, then the object domains, then runtime and bridge). A row that
also uses a tool of another domain (creating a table goes through `adt_object_create`, for instance)
stays in the chapter of its own object, so a `group` can be listed under several chapters.

| `group` | Chapters |
| ------- | -------- |
| `platform` | 1, 2, 3, 4, 5, 6 |
| `lifecycle` | 2, 5, 12 |
| `repository` | 3 |
| `source` | 3, 4, 9 |
| `ddic` | 2, 5, 6 |
| `cds` | 6 |
| `enhancement` | 7 |
| `transport` | 1, 8 |
| `quality` | 9 |
| `runtime` | 10 |
| `data` | 1, 11 |
| `bridge` | 12 |
| `cloud` | 13 |

## 1. Platform and governance

### 1.1 Server surface

| ID | Collection          | Capability                    | Layer | 7.50                       | 8.16                       |
| -- | ------------------- | ----------------------------- | ----- | -------------------------: | -------------------------: |
| A1 | `core/config`       | Server configuration          | MCP   | read ADT ✅                | read ADT ✅                |
| A2 | `discovery`         | System ADT capabilities       | ADT   | read ADT ✅                | read ADT ✅                |
| A3 | `core/systems`      | Session state                 | MCP   | read ADT ✅<br>reset ADT ✅ | read ADT ✅<br>reset ADT ✅ |
| A4 | `sap/http`          | Call any advertised collection | ADT   | read ADT ✅<br>reject ADT ✅ | read ADT ✅<br>reject ADT ✅ |
| A5 | `sap/http`          | Request log                   | MCP   | read ADT ✅                | read ADT ✅                |
| A6 | `mcp/catalog-data`  | Catalogue search              | MCP   | read ADT ✅                | read ADT ✅                |
| A7 | `discovery`         | Server introspection          | MCP   | read ADT ✅<br>cleanup ADT ✅ | read ADT ✅<br>cleanup ADT ✅ |
| A8 | `system/components` | System environment            | ADT   | read ADT ✅                | read ADT ✅                |
| A9 | `system/components` | Runtime and security facts    | ADT   | read ADT ✅                | read ADT ✅                |

- **A1** (`adt_system_list`): without `system` it answers `systemIds`; with `system` it answers the shared defaults (`policy`, `server`, `http`, `cache`, `exclude`) and that system's endpoints, mode and merged policy. Credentials are never echoed; a host name is redacted to `<host>`.
- **A2** (`adt_system_capabilities`): `filter` matches path, title, media types, category and template relations case-insensitively; `withTemplates` adds the URI templates with their parameter names; `offset` and `maxResults` page (100 per page, cached 10 minutes). An out-of-range value or a non-boolean `withTemplates` is refused with the argument's name.
- **A3** (`adt_system_info`, `adt_session_reset`): `adt_system_info` contacts nothing and reports `opened`, `cookies` (names only), `csrf`, `csrfSource`, `blocked`, `cooldownMs`, `reachable` and `lastFailure`; `locks` stays empty because every write locks and unlocks inside one call. `adt_session_reset` drops the cookies and the token cache, answers `dropped` and takes a new token.
- **A4** (`adt_call`): calls a published collection by `path` and `query`; `accept`, `maxBytes` and `raw` control the parsing; an unadvertised path is refused before the request with `E_NOT_ADVERTISED`, naming the closest published paths; the body answers as `bodyJson`, as object references or as text.
- **A5** (`adt_http_log`): the last 5000 exchanges of one system, newest first, each with `seq`, method, path (query included), status, duration and byte count; `offset` and `maxResults` page; a body keeps its first 512 characters.
- **A6** (`adt_catalog_search`): `query` (its words are ANDed), `group` and `kind` filter, `offset` and `maxResults` page, and each entry carries `support`; an action row carries its parent and a folded tool's row carries `callWith: "adt_invoke"`. When no entry matches every word, the entries matching some answer with `relaxed: true` and a note naming the dropped words.
- **A7** (`adt_manage` `action=object_types_list`, `action=discovery_raw_get`, `action=cache_clear`, `action=feature_probe`): `object_types_list` answers this server's object types; `discovery_raw_get` reads one window of the discovery document (`offset`, `maxBytes` default 60000, answers `nextOffset`); `cache_clear` empties the discovery cache; `feature_probe` lists the advertised collection paths (`filter` case-insensitive, `maxResults` default 100).
- **A8** (`adt_system_facts` `action=information_get`, `action=components_list`, `action=clients_list`, `action=users_list`, `action=servers_list`): those five actions; `filter` narrows, `offset` and `maxResults` page, `total` gives the full count.
- **A9** (`adt_system_facts` `action=package_settings_get`, `action=reentrancy_ticket_get`, `action=abap_release_get`): `package_settings_get` gives the system-wide check settings (`showPackageCheckErrors`, `ignoreReleasedObjects`); `reentrancy_ticket_get` the length and redacted value of this connection's ticket; `abap_release_get` the ABAP release and the `SAP_BASIS` support package.

### 1.2 Session and transport

| ID | Collection | Capability | Layer | 7.50 | 8.16 |
| -- | ---------- | ---------- | ----- | ---: | ---: |
| A10 | `core/auth` | Password authentication | MCP | authenticate ADT ✅ | authenticate ADT ✅ |
| A11 | `core/auth` | OAuth2 and bearer authentication | MCP | authenticate ADT ✅ | authenticate ADT ✅ |
| A12 | `core/auth` | JWT forwarding | MCP | authenticate ADT ✅ | authenticate ADT ✅ |
| A13 | `sap/session` | Cookie and CSRF maintenance | ADT | authenticate ADT ✅ | authenticate ADT ✅ |
| A14 | `sap/http` | Timeouts, retries and rate limit | MCP | guard ADT ✅ | guard ADT ✅ |
| A15 | `core/http-server` | Inbound validation and CORS | MCP | guard ADT ✅ | guard ADT ✅ |
| A16 | `core/http-server` | MCP transport | MCP | run ADT ✅ | run ADT ✅ |

- **A10**: `auth.type=basic`: credentials come from `adt_auth_login` or `abap-atlas secret set` in the encrypted store, and a literal in the configuration is refused at load. A write carries `X-CSRF-Token` automatically; neither a cookie name nor a token value is echoed. With no usable record, one sign-in form per system opens and the call waits for it; a second call reuses the form, a submitted form runs the call, Cancel ends it at once, and a window closed untouched answers that no sign-in was made. The record name is `<SID>_<CLIENT>_<USERNAME>`. `adt_auth_login` and the tools that contact no system (`adt_system_list`, `adt_system_info`, `adt_http_log`, `adt_manage`, `adt_navigate`, `adt_catalog_search`) are not gated.
- **A11**: `auth.type=oauth2` runs the client credentials grant and refreshes the token before it expires; `auth.type=bearer` sends the given token as `Authorization: Bearer`. Both apply to stdio and HTTP alike.
- **A12**: off by default; enabling it needs `server.forwardBearer=true`, the HTTP transport, an inbound JWT issuer (`server.auth.mode=jwt` with `jwksUrl`, optional `issuer`, `audience` and `requiredScopes`) and a SAP OAuth client. Each caller then gets its own session: cookies, CSRF and locks are not shared.
- **A13**: session state is kept per system: cookies and CSRF tokens survive between calls, one token per session kind. `adt_session_reset` answers the dropped cookie names and token cache in `dropped` and takes a new token; a rejected token is refreshed once and the call retried.
- **A14**: one token bucket per system (`http.rateLimit` or that system's `limits`); beyond the concurrency ceiling the remaining requests queue; a transport failure is retried per `http.retries` and a `429` pauses that system's bucket for its `Retry-After` (seconds or an HTTP date). A `corrNr` is trimmed and cut to 20 characters, a task number is replaced by its parent request, and a save or delete refused as already recorded in request `R` is retried once with `R`. A `POST` is never replayed. Writing into somebody else's request needs `confirmForeignRequest: true`, otherwise the object tools refuse it with `E_TRANSPORT_CONSENT`.
- **A15**: with `auth.mode` of `apiKey` or `jwt` the inbound credential is checked (401 when missing, 403 when wrong) and `cors.allowedOrigins` checks `Origin` (403 when not listed); a 401 carries `WWW-Authenticate: Bearer realm="abap-atlas", resource_metadata="<origin>/.well-known/oauth-protected-resource"`, and that endpoint serves RFC 9728 metadata. Answers carry `nosniff`, `X-Frame-Options: DENY` and a CSP; with `auth.mode=none` the `Host` header is checked as well (loopback only).
- **A16**: stdio carries tool calls; with `--http`, `/health` is a liveness probe and `/mcp` completes initialize (SSE). `transport=http` with `auth.mode=none` accepts a loopback bind only.

### 1.3 Policy and governance

| ID | Collection | Capability | Layer | 7.50 | 8.16 |
| -- | ---------- | ---------- | ----- | ---: | ---: |
| A17 | `core/features` | Capability switches | MCP | guard ADT ✅ | guard ADT ✅ |
| A18 | `core/policy` | Deployment mode limits | MCP | guard ADT ✅ | guard ADT ✅ |
| A19 | `core/policy` | Writable package and object allowlists | MCP | guard ADT ✅ | guard ADT ✅ |
| A20 | `core/policy` | SQL keyword allowlist | MCP | validate ADT ✅ | validate ADT ✅ |
| A21 | `cts/transportrequests` | Transport binding | MCP | guard ADT ✅ | guard ADT ✅ |
| A22 | `core/workspace` | Write audit and undo | MCP | read ADT ✅<br>update ADT ✅ | read ADT ✅<br>update ADT ✅ |
| A23 | `core/workspace` | Source baseline | MCP | create ADT ✅<br>read ADT ✅<br>delete ADT ✅ | create ADT ✅<br>read ADT ✅<br>delete ADT ✅ |
| A24 | `domain/journal` | Local journal and backups | MCP | update ADT ✅<br>delete ADT ✅ | update ADT ✅<br>delete ADT ✅ |
| A25 | `mcp/shared` | Answer format and log | MCP | read ADT ✅ | read ADT ✅ |
| A26 | `mcp/surface` | Read/write split tools | MCP | read ADT ✅ | read ADT ✅ |
| A27 | `mcp/protocol` | Protocol revision and redacted previews | MCP | read ADT ✅ | read ADT ✅ |

- **A17**: five switches decide what is possible here: `read` (objects and source), `write` (including transport and ATC fixes), `activate` (activation without a write), `data_preview` (business data) and `sql` (the free-form face, bounded by `sqlKeywords`). A system with no `policy` defaults to read and SQL on, write, activate and data preview off. A missing switch is named, and the refusal happens before any connection to SAP.
- **A18**: on top of the switches, the system mode limits once more: `dev` opens read, write, activate, data preview and SQL; `qas` opens read, data preview, activate and SQL while write stays closed; `prd` allows read and data preview. The switches are evaluated before the mode: `adt_system_list` echoes the configured switches, and the mode limit takes effect at call time.
- **A19**: `writePackages` limits the package an object lives in, `writeObjects` limits its name, both apply independently, and an undeterminable package is refused as well. A violation answers `E_PACKAGE_FORBIDDEN` or `E_OBJECT_FORBIDDEN` and `details.gate` names the gate. Reading and activating are not limited by the two lists. `policy.blockedDataSources` is the read-side counterpart: a source it names is refused with `E_POLICY` before a request is composed, on the preview `entity` and on the table a statement names; the list is empty by default and matching ignores case. `server.denyActions` refuses a whole tool or one `tool.action` for every caller with `E_POLICY` and sends nothing; the denied action is pruned from `action.enum` in `tools/list`, and a tool whose every action is denied is not listed at all. For a write to an existing object the object's own document answers the authoritative package (one read before the lock): an object whose package is outside `writePackages` is refused; a create that writes its own source names the package itself, so no document is read for it. Nothing else about a `$` name is decided here: an object name with `$`, a `$` package created through `adt_package`, and a local package named for an object that lives in a transportable one are all sent when the two lists allow them, and the system's own rules answer (measured: `$ZTESTAI` as an object name reached the system and its transport check refused it).
- **A20** (`adt_data_sql`): one read statement is allowed: `;` is refused, as is anything not starting with `SELECT` or `WITH`, plus any write verb or table alias `policy.sqlKeywords` does not enable. A refusal answers the error envelope (`ok:false`, code, message, nextAction). The statement is repaired only where that is provable: a pasted Open SQL shape, brackets, and a select-list name the dictionary can place or that has to be dropped; the system's own sentence travels with the refusal. A refusal carries `details` (`gate` for a policy path, `rule` for a statement rule) beside `code` and `nextAction`. It also names the system's own limit (one line of at most 255 characters) and the entity's columns, carries the SAP identity (`[MSGID msgno]`) behind the sentence, and an authorisation refusal (`ADT_DATAPREVIEW_MSG 019`) says to ask for `S_TABU_NAM`/`S_TABU_DIS` instead of editing the statement.
- **A21** (`adt_transport` `action=check`, `adt_transport_write` `action=arm`, `action=create`): `action=arm` binds an object to a request for `ttlSeconds` (30-3600, default 300) and a write or delete inside that window carries it; `action=check` answers `needsRequest`, `packageOfObject`, `holdingTotal` and `requestsTotal`, with the two lists capped at 20; `action=create` accepts `type`/`name` to look for an existing recording first, and only `force: true` creates a second request for an object already recorded. A package whose change is recorded without a request answers `E_TRANSPORT_REQUIRED`; a different request number answers `E_TRANSPORT_LOCKED` naming the request the object already has.
- **A22** (`adt_edit_review` `action=list`, `action=keep`, `action=undo`, `action=diff_get`): every write through `adt_object_write` first records the source it replaced, per system, with an `id` carrying system, type, name and timestamp. `list` gives the records and their state; `diff_get` compares the recorded source with the object's current working area line by line; `undo` writes the recorded source back and activates by default (`activate: false` leaves a draft); `keep` only marks the record and does not touch the object.
- **A23** (`adt_workspace` `action=status_get`, `action=diff_get`, `action=list`, `adt_workspace_write` `action=pin`, `adt_workspace_delete` `action=drop`): `pin` stores a snapshot of the active source, `status_get` compares it with the working area and answers `changed`, `diff_get` gives a line diff, `list` and `drop` manage the local snapshots; a difference in blank lines or layout alone answers `changed: false`.
- **A24** (backups written by `adt_object_delete`; every changing tool appends a record): each call appends one line to the per-system JSONL journal (session, requestId, system, operator, tool, result, code, object, redacted parameters); source is not recorded, only `{omitted, bytes}`. A delete stores an AFF backup first. Backups are flat; a legacy backup tree is migrated once, the files are moved into the flat store, and the old empty tree is removed. `backup.status` reports what the copy contains: `complete` (the object document and its source parts), `dictionary` (a release that serves no document for the kind, such as 7.50 domains; the copy is the `DICTIONARY.READ` definition the dictionary route deletes from), `absent` (neither source answered a definition, so there was nothing to copy), `skipped` or `error`.
- **A25**: `server.output.format` decides how the answer text is rendered (`md` as markdown, `json` as pretty JSON); a concise answer is a self-contained summary in `content[].text` plus the full JSON document in `structuredContent` while that document stays within 16,000 bytes; read tools accept `responseFormat: concise|detailed` (default concise), and `detailed` (the default for writes) puts the full document in `content[].text` and omits `structuredContent`; `server.output.maxBytes` (default 96000) bounds one answer with `truncated` and `nextAction`; no tool accepts `format`; `server.logLevel` decides the log lines. A refusal whose answer carries structured details also carries that envelope in `structuredContent`, so an error naming missing or available columns (or the entity's own columns) is machine-readable without parsing the text.
- **A26** (read/write split): mixed tools keep read-only actions on their base name and expose write/delete actions through `<tool>_write` / `<tool>_delete` split tools (for example `adt_package` read + `adt_package_write` create + `adt_package_delete` delete; DDIC/CDS/enhancement likewise). Split schemas narrow `action.enum` and inherit the base `actionArguments` filtered to those actions, so a read tool's schema declares no write-only argument; a write action sent to the base tool answers `E_ARGUMENTS` listing the read-only actions, and the action's own catalogue row is under the split tool. Base handlers still accept the full action set internally for compatibility.
- **A27** (protocol and observability): the server targets MCP **2025-06-18** (fallbacks 2025-03-26 and 2024-11-05) and does not claim later per-request `_meta`, `resultType`, `ttlMs` or `cacheScope` features; `tools/list`, `resources/list` and `prompts/list` declare `listChanged: false` because this process emits no list notifications. `adt_http_log` body previews are redacted by key/pattern (password, secret, token, CSRF, authorization, client secret, bearer values and signed loopback `/auth/` tokens) before clipping, and every entry carries `requestId`: the `sap-adt-request-id` that exchange sent, so a line in the ring matches the header the system logged. A signed sign-in URL token is masked in `content[].text`; the full URL remains only in the structured answer for a controlled user path, and when no browser could be opened automation must use `abap-atlas secret set` (risk limitation documented).

### 1.4 Deleting without a deletion service

| ID | Collection | Capability | Layer | 7.50 | 8.16 |
| -- | ---------- | ---------- | ----- | ---: | ---: |
| A28 | `deletion/delete` | Removing a DDIC object where no deletion service exists | ADT | delete ADT ✅ | delete ADT ✅ |

- **A28** (`adt_object_delete`): backup first, then delete, then confirm 404; a release with a deletion service uses it, one without goes through the dictionary. The answer separates three facts: `deleted` (this call stored a deletion), `gone` (the object no longer exists) and `residual` (what the system still keeps, such as an inactive-list entry). Whether an object is gone rests on more than one witness. A document that answers 404 while the source still reads describes a **live** object; measured on 8.16 on a program that a document-only check reported as gone. A class or an interface is confirmed at its source only: the class document raises an uncaught `CLASS_NOT_EXISTING` for a deleted object, and every such read leaves a short dump in the system. A dependency refusal answers `E_DEPENDENCY` with `dependents` (listed from where-used, consumers first); `cascade: true` deletes them in that order and then the target, bounded to 10 dependents per object and 3 levels, each one passing the same package, request and validation rules. A release that answers 409 `no package ... cannot create
object R3TR <TYPE> <NAME>` for a deletion it will not book is not a failed delete: when the object
document then answers 404, the object was already gone, and the answer carries `alreadyGone: true` with
the system's own sentence in `answer` and `deleted: false, gone: true`; the refusal is the release
saying it had nothing to delete. The object document still answering keeps it a failure.

### 1.5 Packages (DEVC/K)

| ID | Collection | Capability | Layer | 7.50 | 8.16 |
| -- | ---------- | ---------- | ----- | ---: | ---: |
| A29 | `packages` | Package metadata (`DEVC/K`) | ADT+Bridge | read ADT ➖ / Bridge ✅ | read ADT ✅ |
| A30 | `packages` | Package conventions and creation constraints (`DEVC/K`) | ADT+Bridge | read ADT ➖ / Bridge ✅<br>validate ADT ➖<br>translation ADT ➖ | read ADT ✅<br>validate ADT ✅<br>translation ADT ✅ |
| A31 | `packages/validation` | Package creation check, writes nothing (`DEVC/K`) | ADT+Bridge | check ADT ➖ / Bridge ✅ | check ADT ✅ |
| A32 | `packages` | Creating a package inside a transport request (`DEVC/K`) | ADT+Bridge | create ADT ➖ / Bridge ✅<br>read ADT ➖ / Bridge ✅<br>delete ADT ➖ / Bridge ✅ | create ADT ✅<br>read ADT ✅<br>delete ADT ✅ |
| A33 | `packages` | Package contents and package tree (`DEVC/K`) | ADT+Bridge | read ADT ✅ | read ADT ✅ |
| A34 | `packages` | Package settings (`DEVC/K`) | ADT | read ADT ✅<br>update ADT ✅ | read ADT ✅<br>update ADT ✅ |
| A35 | `packages` | Package interfaces and use-access check (`DEVC/K`) | ADT | read ADT ✅<br>check ADT ✅<br>create ADT ✅ | read ADT ✅<br>check ADT ✅<br>create ADT ✅ |

- **A29** (`adt_package` `action=get`): `get` answers the type, software component, transport layer and super package; 8.16 adds `owner`, `packageType`, `isEncapsulated` and `recordChanges`, 7.50 adds `responsible` and `objectExists`. `$TMP` answers `LOCAL` with `recordChanges: false`. On 7.50 the read comes from the bridge through the in-system API and answers `E_CAPABILITY_DISABLED` (`service-inactive`) when the bridge is off; the bridge class must compile and be active. **7.50 basis**: no resource: the 7.50 discovery declares no `packages`.
- **A30** (`adt_package` `action=conventions_get`, `action=constraints_get`): `conventions_get` reads the five package value helps; the `pairs`/`housePair` view of the `Z*` packages is a bridge route and is empty when that route is unavailable. `constraints_get` gives the name and component constraints of a creation. The 8.16 `packages` collection publishes five value helps by templateLink (`transportlayers`, `softwarecomponents`, `applicationcomponents`, `translationrelevances`, `abaplanguageversions`). `conventions_get` reads them directly; when a release answers 406, the named-items media type falls back to XML and then to `*/*`; `translation_relevances_list` asks with a positive `maxItemCount=1000` because `maxItemCount=-1` answers an HTML 500 on 8.16 (measured: five named items); `constraints_get` goes through ADT and requires `softwareComponent`. 7.50 has neither the collection nor a templateLink, so `conventions_get` reads ➖ and comes from the bridge through the in-system API, while `constraints_get` answers `E_UNSUPPORTED`. **7.50 basis**: no resource: the 7.50 discovery declares no `packages`.
- **A31** (`adt_package` `action=check`): a check before creation that writes nothing. 7.50 publishes no `/sap/bc/adt/packages`, so the check uses the package API through the bridge. `CREATE_NEW_PACKAGE` does not persist before `SAVE_GENERIC`, the rules are the ones creation uses, and the answer carries `usable` with the refusal reason: already exists, invalid layer or missing component; after a passing check the package still does not exist. 8.16 accepts a name in `HOME/ZDEV`, answers `SEVERITY=OK` and writes every derived value into `defaults` (software component from the house convention, `recordChanges` from the non-editable `$constraints` value, layer from the caller). **7.50 basis**: no resource: the 7.50 discovery declares no `packages/validation`.
- **A32** (`adt_package_write` `action=create`, `adt_package_delete` `action=delete`): `create` builds a package in the layer named by `transportLayer` (ADT on 8.16, the package API on 7.50) and `delete` removes it and confirms it is gone. **Whether changes are recorded is decided by the client's `$constraints`**: a component layer such as `HOME` has `changeRecording: true` and it is not editable, so a `Z` package always records; `LOCAL` has `false` and is not editable, but its package name must start with `$` or `TEST` (`TR414`) which falls outside `policy.writePackages` (`Z*`, `Y*`, `$TMP`), so no non-recording package is reachable under this policy; a release that does not serve `$constraints` answers `cancelled_in_corr` for any package, so the flag is treated as true and refused **before** sending, with the basis in the answer. The read-back decides the result: `pak:superPackage` is not adopted (it reads back empty and the super package comes from the request route), `verified` and the read-back fields are the answer. Before the create the validation resource is asked once, and its answer is judged by two facts only: `SEVERITY` is the verdict, and the identity is the `(CLASS NUMBER)` token SAP appends to the short text (measured on 8.16: the short text ends with `(TR460)`). A refused check stops the create unless its identity is the known false alarm `TR 414` (`Package &1 does not exist`, which is exactly the state a create is in); when the create goes ahead despite the check, the answer carries `preCheck`. The words around the token are never read, because they arrive in the client's logon language. **An empty tree is not a deletable package.** An object deleted inside an unreleased request leaves a `TADIR` row (`DELFLAG='X'`, with `DEVCLASS` still pointing at the package). The system counts that row as "still contains development objects" and refuses with 400, so the request has to be released (or the row swept) before the package can be deleted. `delete` therefore reads the package's catalogue rows first: while a row other than the package's own is filed under it, the call answers `E_POLICY` naming the rows (and which of them a delete already flagged) and sends nothing, with `nextAction` pointing at `adt_tadir_sweep` (one `objectType` at a time, `dryRun` first); a row an open request holds stays until that request is released (`TR 022`). On 7.50 both creation and deletion come from the bridge through the in-system API; on 8.16 both go through ADT: `create` hands back `ZDEMO_PKG10` and reads back `HOME`/`SAP`/`recordChanges`, and `delete` with the same request is removed by `/sap/bc/adt/packages` (`via: adt`). A refused delete names the unreleased request holding the name as `E_TRANSPORT_LOCKED`. `adt_object_delete type=DEVC` reaches the same effect. `action=delete` is off until the configuration turns `policy.capabilities.allowDeletePackage` on, the way a release needs `allowReleaseTransport`. **7.50 basis**: no resource: the 7.50 discovery declares no `packages`.
- **A33** (`adt_package` `action=tree_get`): `tree_get` answers the tree of `$TMP` as `nodes`, a `types` count map and a `groups` array (one entry per type with its member nodes); the number of nodes follows the current content. A local package is scoped by user, and `user` is the official client's `user_name`. On both releases the tree is read over ADT through `repository/nodestructure` (measured on 7.50: `$TMP` answered 122 nodes); only the package's own metadata (`action=get`) and conventions still need the bridge on 7.50 because that release declares no `packages` collection. Optional `descriptions` enrichment uses the repository quick search.
- **A34** (`adt_package` `action=settings_get`, `adt_package_write` `action=settings_set`; `adt_system_facts` `action=package_settings_get`): `settings_get` reads package settings through the packages V1/V2 settings template or the `/sap/bc/adt/packages/settings` fallback, with the official media negotiation and parsing of the settings attributes; `settings_set` posts `pkcs:settings` (or explicit `settingsXml`) and reports the AS status. Measured in N19: `settings_get` answered on both releases, `adt_system_facts package_settings_get` answered on 8.16; `settings_set` was not called because no package was changed.
- **A35** (`adt_package` `action=use_access_check`, `action=interface_get`, `adt_package_write` `action=interface_create`): `use_access_check` expands the `devck` `checkuseaccess` template with `packagename`/`packageinterfacename` and `errsever`; `interface_get` reads the package interface document and `interface_create` writes the `pinf:packageInterface` document (with `corrNr` when transportable). No package interface was created in N19.

### 1.6 Business objects

| ID | Collection | Capability | Layer | 7.50 | 8.16 |
| -- | ---------- | ---------- | ----- | ---: | ---: |
| A36 | `bopf/businessobjects` | BOPF business object | ADT | read ADT ✅ | read ADT ✅ |
| A37 | `bopf` | BOPF helper services | ADT | validate ADT ✅<br>read ADT ✅ | validate ADT ✅<br>read ADT ✅ |

- **A36** (`adt_bopf` `action=model_get`, `action=document_get`): `model_get` reads the model of a business object (nodes, persistence, elements, associations, actions, validations and queries); `document_get` answers the raw XML, cutting on a tag boundary and giving `offset`/`nextOffset` for the next window.
- **A37** (`adt_bopf` `action=validation_check`, `action=structure_fields_get`, `action=constants_get`, `action=contentassist_check`, `action=class_search`): the helper services expand the discovery Validation, StructureFields, Constants, ContentAssist and ClassSearch templates and parse the official status/objectReference documents. None was run against the live systems in N19.

## 2. Lifecycle: check, activate, lock

### 2.1 Writing and lifecycle

| ID | Collection | Capability | Layer | 7.50 | 8.16 |
| -- | ---------- | ---------- | ----- | ---: | ---: |
| B1 | `textelements/programs` | Text elements (`PROG/P`) | ADT+Bridge | read ADT ➖ / Bridge ✅<br>update ADT ➖ / Bridge ✅<br>delete ADT ➖ / Bridge ✅ | read ADT ✅<br>update ADT ✅<br>delete ADT ✅ |
| B2 | `{objectType}` | Repository object creation, verified by read-back | ADT | create ADT ✅ | create ADT ✅ |
| B3 | `{objectType}` | Source content under a lock, verified by read-back | ADT | update ADT ✅ | update ADT ✅ |
| B4 | `{objectType}` | Editing by line range, character range or text occurrence | ADT+MCP | update ADT ✅ | update ADT ✅ |
| B5 | `checkruns` | Syntax and consistency check, reporter selectable | ADT | check ADT ✅ | check ADT ✅ |
| B6 | `activation` | Activation, optionally forced | ADT | activate ADT ✅ | activate ADT ✅ |
| B7 | `activation/inactiveobjects` | Saved but inactive objects | ADT | read ADT ✅ | read ADT ✅ |
| B8 | `deletion/delete` | Removing a repository object through the deletion service, and proving it | ADT | delete ADT ✅ | delete ADT ✅ |
| B9 | `core/lock` | Object lock | ADT+MCP | read ADT ✅<br>release ADT ✅ | read ADT ✅<br>release ADT ✅ |
| B10 | `deletion/delete` | Batch object deletion and deletion check | ADT | check ADT ✅<br>delete ADT ✅ | check ADT ✅<br>delete ADT ✅ |

- **B1** (`adt_ddic` `action=text_elements_get`, `adt_ddic_write` `action=text_elements_set`; `adt_object_delete`): reads and writes the three text element parts `symbols`, `selections` and `headings`; `type` selects `PROG`, `CLAS` or `FUGR`, `language` is sent to the text element resource as `sap-language` (measured on 8.16: three languages of one object read back the same pool, the resource keeps one copy), and an over-long text gets `@MaxLength` added. The result is the read-back. The write carries the request the aggregate's LOCK answer names (`CORRNR`), so a transportable object is written without the caller naming one (measured on 8.16: the PUT without it answers `400 Parameter corrNr could not be found.`); a part whose own grammar refuses the keys is answered `changed: false, verified: false` with a note (headings use `listHeader=`/`columnHeader_1=`, not a numeric key, measured on 8.16). 7.50 publishes no text element resource, so all three go through the in-system API (an empty body empties that part) and answer `E_CAPABILITY_DISABLED` (`service-inactive`) when the bridge is off. **7.50 basis**: no resource: the 7.50 discovery declares no `textelements/programs`.
- **B2** (`adt_object_create`): creates an object and reads its source back: `written.sha256Sent` equal to `written.sha256Read` means the content matches (both over the comparable form of the text, so a release that stores CRLF still answers the pair as equal), and `written.verified` is the same verdict. On 7.50 `transportRequest` must be a request number; an existing name answers `created: false`. A source-carrying object must be given `writeSource`; `DDLS`, `DDLX`, `DCLS`, `SRVD`, `BDEF` and `CLAS` all refuse an empty source. The exception is `CLAS` with `classCategory=behaviorPool` or `behaviorImplementation`: there the server writes the class definition from the root entity and adds `final` and `testclasses` as the official wizard does, and `final` or `testClasses` override that. The create's own source write carries no request from the caller: the lock answer names the request the new object is booked in and the save uses it (measured on both releases: a program source PUT without one answers `Parameter corrNr ... not found`). An undeclared argument is refused before the handler runs, with its name in the answer. A `spec` key that the object's family does not publish is refused the same way, including a row key inside `fields` or `fixedValues`. Measured on 2026-12-14: before that check, `spec: {"bogus": 1}` answered `created: true`, and a table whose field row said `type` instead of `dataType` was created with the client field only.
- **B3** (`adt_object_write`): writes and reads back; `activate` activates in the same call, `check` runs a syntax check first (a failed check keeps the stored text and activates nothing), and no lock survives the write. `objects` writes several objects in one call: each entry takes the single-write path, the order is the caller's, and a refusal is named in `failed` beside the `written` names so a partial success cannot read as a whole one. `plan: true` answers what a write would store (type, name, bytes, lines, version, `wouldActivate`) after the policy gates and sends nothing - not even the package read - and needs no `confirm`; a batch needs `confirm: "WRITE"` when the system requires confirmation (the one object's own name for a batch of one). The answer carries `sha256Sent` and `sha256Read`, both over the comparable form of the text, so the pair is equal exactly when the read-back matched. An undeclared argument is refused before the handler runs and named.<br>Transport request: a number the caller names is the one used, after the policy's allowlist has been checked against it; with none, the request **armed** for the object (`adt_transport action=arm`) applies; With neither, the request named in the LOCK answer (`CORRNR`) is sent **with the save itself** and the answer reports `transportFromLock`. 7.50 refuses a program source PUT without a number, and the lock is the only place that names the object's booking before the save. That name is empty for a `$TMP` object and for one whose requests are all released. A save that is refused anyway is reported with SAP's own sentence; the sentence is in the logon language, so no second attempt is inferred from its words and the parameter is never dropped from one. When the organiser names a number the object must be booked in, the write is retried once with it and answers `transportCorrectedTo`. A refusal the organiser makes itself (for instance an object it holds in another open request) is reported with its own message; SAP may also accept a second open request for the same object, which is the organiser's rule and not a client decision.
- **B4** (`adt_object_patch`): replaces by `fromLine`/`toLine`, by character range or by `find` (`regex`, `occurrence`), and answers `replacements`, `changedLines` and the hash read back after the write. **An edit that brings the source back to the active version is not written**: the patched text is compared with the active text before the PUT, and a match answers `changed: false` with `patchedOn: "inactive"` and a note saying nothing was written. Measured on 2026-12-24, after a comment-only round trip left an inactive version equal to the active one — a state no later activation clears.
- **B5** (`adt_object_check`): runs a syntax and consistency check; `reporter` selects the reporter and `listReporters: true` lists the available ones with the types each accepts. A message carries line and column taken from its own `#start=` fragment (`[line 9, col 17]`). A reporter that is not published, or does not cover the object type, is refused before the request with `E_INVALID_ARGUMENT` listing the types it accepts, so `errors: 0` means the check really ran.
- **B6** (`adt_object_activate`): submits objects and activates them: `preaudit` runs the pre-audit first, `forced` activates despite errors, and `objects` is sent leaf-first. Besides the ADT types it knows `DYNP` (given as `program/0100`), `CUAD` (given a program name), `SSFO` and `SSST`; `SHLP` is not a modelled object type here, so a search help is written and read through `adt_ddic` (E8). The verdict is that the object holds no inactive version after the call, with no error message: the object's own source is read at `?version=inactive` and compared with `?version=active`, and `witness` says which read concluded (`object`). The inactive **list** is read only when the object cannot answer about itself or answers "still inactive"; it is the document that names the parts below an object and, measured on 7.50, 312 KB and about a second per read; `witness: "inactive-list"` says that read is what the verdict rests on. A SmartForm stored inactive has no activatable version, and the answer says so. `preaudit` only skips the client-side pre-check; SAP's own activation is one transaction per batch. One syntax error therefore leaves the whole batch inactive, and it is listed in `remainingInactive` (the inactive list's own rows for the object and its parts, or the requested object when that list cannot be read); `forced` is the workbench's "activate anyway" and answers `active: true` with `forced: true`, keeping the messages the activator reported. A program's text elements are a separate inactive object (`PROG/PX`); while it holds an inactive version (read at `/sap/bc/adt/textelements/programs/<name>?version=inactive`) it travels in the same activation request, because SAP answers `activationExecuted="false"` with no message for the program alone (measured on 8.16). **An activation that executed nothing says so, and compares the two versions**: when the activator answers `activationExecuted="false"`, the answer carries `activeSha` and `inactiveSha` (and `inactiveIdenticalToActive: true` when they are equal) with a note — equal hashes mean the write brought no change, which is not the same as an activation that silently did nothing (measured on 2026-12-24).
- **B7** (`adt_inactive_list`): lists saved but inactive objects (name, type, uri, user, request) and `filter` narrows by name substring. The list is given in full, as SAP GUI shows it; one account can be shared, so another user's entries appear beside ours. An entry this run created, wrote, deleted or activated carries `changedByUs` (`operations`, `at`). That mark lives in this process only and is cleared by a restart, so a later change by another user is never counted as ours. `ours` concludes from the marked entries only, and `filter` affects the display, not that conclusion.
- **B8** (`adt_object_delete`): backs the object up to the system temporary directory before deleting, then confirms 404 through the object document and the source; `action=check` only asks whether it can be deleted and what refers to it (7.50 publishes no such resource); it is a read answered before the write gates, so the schema carries no top-level `required` and the per-action requirement travels in `actionArguments` (`delete` needs `confirm`, `check` takes none). `cascade` deletes the dependents first, with a bounded scope. `purgeOrphan` removes the dangling `TADIR` row of an object that is provably gone (`TADIR.PURGE` through the bridge). The answer carries `purged` and `remaining`, because a return code of 0 with the row still present is not a removal. Measured on 8.16: six `DELFLAG='X'` rows of objects that no longer existed blocked the deletion of their package, and none of them carried a `KORRNUM` or an `E071` row, so no release would have cleared them. `witness` names what the verdict rests on. On 7.50 a package delete answers `via: package-bridge`. `deleted` reports what **this call** removed and `gone` the end state: an object that was already absent answers `deleted: false, gone: true, alreadyGone: true` with a note, so the two cases stay distinguishable. A release that serves no generic deletion service (7.50) says so by name instead of passing the resource's own 404 on. `purgeOrphan` removes a leftover `TADIR` row only for an object proven gone, and by default only a local `$TMP` row: a row of a package that records changes stays as SAP's own delete leaves it (flagged `DELFLAG = 'X'`); `policy.capabilities.allowTadirDelete` lets the sweep and the purge attempt such a row too, and the organiser's interface still refuses its delete (`TR 024`), so the row stays flagged and the answer says so. `adt_tadir_sweep` follows the same rule, and a sweep that removes rows needs `confirm` repeating `namePattern`.
- **B9** (`adt_lock` `action=list`, `action=gc_run`, `action=probe`): `list` gives the locks this server holds, `gc_run` releases them (with `uri` only that one) and `probe` says whether an object is locked and by whom. When the request behind a lock entry no longer exists (`TK 117`) the answer is `locked: true` with `kind: "lock-orphan"` and that request number, and `nextAction` points at `TLOCK` instead of reporting "not locked". A lock result carries `modificationSupport` with the two booleans the official lock result derives from it (`modificationSupportSet`, `modificationSupportLoggedOnly`): `NoModification` means no special support is needed, not that the object cannot be written.
- **B10** (`adt_object_delete` `objects`): batch `check` returns one verdict per object in one request; batch `delete` locks each object once, sends one deletion-service request and returns per-object `deleted`/`gone`/`messages`/`lockReleased`, falling back to the per-URI route when the service is absent. `cascade` is refused before sending, for one object and for a list, and points at `adt_where_used` plus explicit `objects`. In N19, single deletion was measured on both releases for six disposable objects; the batch check answered on 8.16. On 8.16 the deletion service still returned its `already being edited` message while `gone: true` and the follow-up search, inactive list and object read proved the deletion; on 7.50 the class and program deletion was clean, and the table went through the dictionary route (`verifiedBy: TADIR holds no row for it`).

## 3. Repository, search and context

### 3.1 Search

| ID | Collection | Capability | Layer | 7.50 | 8.16 |
| -- | ---------- | ---------- | ----- | ---: | ---: |
| C1 | `repository/informationsystem/search` | Repository quick search | ADT | read ADT ✅<br>structured ADT ✅ | read ADT ✅<br>structured ADT ✅ |
| C2 | `features/repository/textsearch` | Local source text search | MCP | read ADT ✅ | read ADT ✅ |

- **C1** (`adt_search`): searches by name pattern (`*`, `?`) and answers name, type key, object URI and package; `type`, `packageName` and `user` narrow the scope, `maxResults` sets the count, and one call is capped at about 200 entries. `searchMode=structured` uses the generic RIS read (`GET` the search collection with `RIS_REQUEST_TYPE=SEARCH_GENERIC`, `GENERIC_QUERY` and `RIS_MAX_RESULT`) and filters `type`/`packages` locally, because the legacy XML `SEARCH_SINGLE` POST answered a server-side 500 on both 8.16 and 7.50 (measured); the answer carries `searchMode: structured` and the local filters are applied to the hits.
- **C2** (`adt_text_search`): reads each candidate source and matches `query` locally, answering line numbers with context lines; `nameQuery`, `type` and `packageName` select the candidates, `group` selects one function group's **includes and function modules** (no name search lists either, so the group's own element list — the one `adt_function action=include_list` answers — is read instead; inside a group `type` answers only `FUGR/I` or `FUGR/FF`, and any other type is refused with `E_ARGUMENTS` naming them), `contextLines`, `maxMatches` and `maxObjects` bound the work, and reaching a bound is reported as `stoppedAtLimit` and `truncated`. A group-scoped scan needs no search capability, `group` and `packageName` together are refused, and a truncated group scan reports how many elements the group really holds beside the one page scanned, naming only a narrowing that scope can take. Measured on a dev release: a group-scoped scan of 13 elements hit both an include and a module.

### 3.2 Repository registry and addressing

| ID | Collection | Capability | Layer | 7.50 | 8.16 |
| -- | ---------- | ---------- | ----- | ---: | ---: |
| C3 | `sap/discovery` | System object type registry | ADT | read ADT ✅ | read ADT ✅ |
| C4 | `repository/informationsystem` | Repository facets and virtual folders | ADT | read ADT ✅ | read ADT ✅ |
| C5 | `repository/informationsystem` | Repository vocabularies | ADT | release states ADT ✅<br>executable object types ADT ✅<br>language versions ADT ➖<br>transport properties ADT ➖<br>generators ADT ➖ | release states ADT ✅<br>executable object types ADT ✅<br>language versions ADT ✅<br>transport properties ADT ✅<br>generators ADT ✅ |
| C6 | `sap/uri` | Object URI and link | ADT+MCP | read ADT ✅ | read ADT ✅ |
| C7 | `repository/informationsystem/fullnamemapping` | Repository identity from an object URI (package, type, name) | ADT | read ADT ✅ | read ADT ✅ |
| C8 | `repository/nodepath` | Position of one object in the repository tree | ADT | read ADT ✅ | read ADT ✅ |

- **C3** (`adt_navigate` `action=object_types_list`): answers type key, labels, category, URI template and name limit; `filter`, `capability` and `authorization` narrow it, the answer adds `capabilities` and `authorizations` histograms, and a missing field is named in `absentFields`.
- **C4** (`adt_repository` `action=facets_get`, `action=property_values_get`, `action=virtual_folders_list`): `facets_get` lists the grouping dimensions, `property_values_get` gives the values of one, and `virtual_folders_list` groups by `query` and gives object counts. Using a facet with a `preCondition` wrongly is refused with 422; 7.50 publishes no such collection.
- **C5** (`adt_repository` `action=release_states_list`, `action=abap_language_versions_list`, `action=executable_object_types_list`, `action=transport_properties_get`, `action=generators_list`): four vocabularies: `release_states_list`, `abap_language_versions_list`, `executable_object_types_list` and `generators_list`; 7.50 answers `release_states_list` and `executable_object_types_list`, refuses `abap_language_versions_list` and `transport_properties_get` by name (not advertised there), and answers `E_CAPABILITY_MISSING` for `generators_list`. `transport_properties_get` is not a vocabulary: it needs `uri` and answers that object's transport state, with an empty document meaning nothing is recorded. `executable_object_types_list` carries a `note` saying that this build has no tool that runs an object: the list names the types the release can execute, and code runs here only through `adt_quality` (ABAP Unit, ATC) - a runtime check is a SE38 run or a background job whose log `adt_application_log` reads.
- **C6** (`adt_object_uri`): answers the ADT URI and the `adt://<system>/<path>` link, then reads the object document to answer `exists` and a short description. When the type's primary collection is not advertised, the probe uses an advertised alternative (measured on 7.50: `/sap/bc/adt/ddic/tables` is absent while `/sap/bc/adt/ddic/structures` serves tables); a `404` is a verdict only where the release serves the collection the type is addressed in. Where it serves none (7.50 search answers tables at `/vit/wb/object_type/tabldt/...`), `exists` answers `null` with `reason: collection-not-served` and a note pointing at `adt_search`, which answers the object's own URI. A DDIC view (`VIEW/DV`) is probed through `/sap/bc/adt/vit/wb/object_type/viewdv/object_name/{name}`, the generic workbench properties document. Measured: the previous behaviour reported `exists: false` for a table that the search had listed a second earlier.
- **C7** (`adt_repository` `action=full_name_get`): maps an object URI back to the four TADIR fields and the workbench type key, or takes `type`+`name`+`group`; `fullName` and `scope` are left out of the answer with a note when the service leaves them empty, and an unmappable URI answers `mapped: false`.
- **C8** (`adt_repository` `action=nodepath_get`): answers the object's levels in the repository tree, each with URI, type, name, parent URI and category.

### 3.3 Relations

| ID | Collection | Capability | Layer | 7.50 | 8.16 |
| -- | ---------- | ---------- | ----- | ---: | ---: |
| C9 | `objectrelations/components` | Object relation components | ADT | read ADT ➖ | read ADT ✅ |
| C10 | `objectrelations/network` | Relation network around an object | ADT | read ADT ➖ | read ADT ✅ |

- **C9** (`adt_context` `action=relations_components_list`): sends a relation request for the object URI and answers `componentsResponse`, listing the components per relation kind (an empty list for `DDLS`); 7.50 has no such collection (404).
- **C10** (`adt_context` `action=relations_network_get`): answers the context list (`ENV` by default, each marked with `supportsComponents`/`supportsReferences`) and that object's nodes and edges; 7.50 has no such collection (404).

### 3.5 Classification

| ID | Collection | Capability | Layer | 7.50 | 8.16 |
| -- | ---------- | ---------- | ----- | ---: | ---: |
| C11 | `classifications` | Object classification, including release state | ADT | read ADT ✅ | read ADT ✅ |

- **C11** (`adt_context` `action=classification_get`): answers the `classifications` document (an empty list when there is none) and carries the raw `body`.

### 3.6 ABAP Doc and KTD

| ID | Collection | Capability | Layer | 7.50 | 8.16 |
| -- | ---------- | ---------- | ----- | ---: | ---: |
| C12 | `documentation/ktd/documents` | ABAP Doc and KTD text of an object | ADT | read ADT ✅ | read ADT ✅ |

- **C12** (`adt_context` `action=documentation_get`): answers `via` and the text: `via: abap-doc-comments` is the ABAP Doc assembled from the `"!` comments of the source, `via: ktd` is the object's long text, and `via: none` means neither exists (the answer then points at the ordinary comments in the source).

### 3.7 Authorization objects

| ID | Collection | Capability | Layer | 7.50 | 8.16 |
| -- | ---------- | ---------- | ----- | ---: | ---: |
| C13 | `aps/iam` | Authorization objects, fields and SU24/SU22 defaults | ADT | read ADT ✅ | read ADT ✅ |

- **C13** (`adt_context` `action=authorization_get`): `kind` selects one of four answers. `object` gives the fields and activity codes of an authorization object; `field` gives that field's domain, check table and output length; `default` gives the object that a SU24 default needs; `external` gives the activities and check indicators of SU22; 7.50 has no such collection (`E_CAPABILITY_MISSING`).

### 3.8 Repository properties, favorites and usage scope

| ID | Collection | Capability | Layer | 7.50 | 8.16 |
| -- | ---------- | ---------- | ----- | ---: | ---: |
| C14 | `repository/informationsystem/objectproperties` | Repository object properties (`uri`/`facet`) | ADT | read ADT ➖ | read ADT ✅ |
| C15 | `repository/virtualfolders` | Repository favorites and usage scope | ADT | read ADT ✅ | read ADT ✅ |

- **C14** (`adt_repository` `action=object_properties_get`): expands the discovery `objectProperties` template with `uri` and repeated `facet`, reads the official object-properties media and parses the property rows. Measured in N19: on 8.16 a disposable program answered 17 facets (`SOURCETYPE`, `PACKAGE`, `OWNER`, `VERSION`, ...); on 7.50 the release publishes no objectProperties service and the call answers `E_NOT_ADVERTISED`.
- **C15** (`adt_repository` `action=favorites_get`, `action=usage_scope_get`): `favorites_get` reads the `virtualfolders` `objectFavorites` member and parses the favorites document; `usage_scope_get` posts either the official usage-scope request built from `uri` or explicit `scopeXml` and answers the scope response.

## 4. Source objects

### 4.1 Reading

| ID | Collection | Capability | Layer | 7.50 | 8.16 |
| -- | ---------- | ---------- | ----- | ---: | ---: |
| D1 | `domain/object` | Repository object document | ADT | read ADT ✅ | read ADT ✅ |
| D2 | `domain/object` | Metadata, source, outline and inactive state in one answer | ADT+MCP | read ADT ✅ | read ADT ✅ |
| D3 | `domain/object` | One version of an object's source | ADT | read ADT ✅ | read ADT ✅ |
| D4 | `domain/object` | Symbol list, optionally from the official structure document | ADT+MCP | read ADT ✅ | read ADT ✅ |
| D5 | `abapsource/typehierarchy` | Type hierarchy | ADT | read ADT ✅ | read ADT ✅ |
| D6 | `ddic/elementinfo` | Element information by position or full name | ADT | fullName ADT ✅<br>position ADT ✅ | fullName ADT ✅<br>position ADT ✅ |
| D7 | `domain/object` | Where-used references, optionally with code snippets | ADT | read ADT ✅ | read ADT ✅ |
| D8 | `domain/object` | Version history and line diff | ADT | read ADT ✅ | read ADT ✅ |
| D9 | `domain/object` | The files the workbench sees, under their official AFF names | ADT | read ADT ✅ | read ADT ✅ |
| D10 | `domain/object` | One AFF file, read in pages | ADT | read ADT ✅ | read ADT ✅ |
| D11 | `domain/object` | JSON schema and form configuration of a server-driven object | ADT | read ADT ✅ | read ADT ✅ |
| D12 | `domain/object` | Any registered object type | ADT | resolve ADT ✅<br>read ADT ✅<br>update ADT ✅<br>delete ADT ✅ | resolve ADT ✅<br>read ADT ✅<br>update ADT ✅<br>delete ADT ✅ |

- **D1** (`adt_object_meta`): answers name, type key, description, language, owner, package, creation and modification time and user, version state and relation links; a missing object answers `E_NOT_FOUND` with the URI it built.
- **D2** (`adt_object_bundle`): fetches metadata, source and outline in one call, with `lineCount`, `sha256` and `inactive`; `includeSource` and `includeOutline` decide whether the last two are read. `inactive` is decided by name **plus type** (the same name of another type does not count); when the inactive list cannot be read it is `null` with a note in the answer, never reported as active. `FUGR/I` and `FUGR/FF` take `group` beside `name`; an omitted `group` is resolved from the repository quick search for an existing object, and the answer carries the resolved `group` with `groupResolved: true`.
- **D3** (`adt_object_read`): reads source by `version` (`active`, `inactive`, `workingArea`), `member` narrows to one method and `include` reads a class include; `offset`/`maxLines` page it, and exceeding the byte budget is an error rather than a silent truncation. `FUGR/I` and `FUGR/FF` take `group` beside `name`; an explicit value wins, and an omitted value is resolved from the repository quick search for an existing object (same shared resolver as wire/patch/delete/check/activate and the other object tools), with the result echoed as `group` and `groupResolved: true`. A name the search cannot place is refused with `E_ARGUMENTS` naming `group`; multiple exact-name groups are reported as candidates instead of guessed (a 404 for `SAPL<group>` or `L<group>…` still names the reading that works: `FUGR/I` with `group`, `adt_function action=include_list`). Creation of a container-scoped object always names `group` explicitly. Every object-type `type` description names where its keys are listed (`adt_navigate action=object_types_list`), and an unknown type names the nearest keys and the tool that owns the object.
- **D4** (`adt_outline`): lists the symbols of the source with line numbers; `structure: true` uses the official object structure resource instead (nested, with visibility and descriptions). The local parser reads declarations statement by statement: every item of a chained `TYPES:`/`DATA:` is a symbol, components between `BEGIN OF` and `END OF` are not, and `DATA(...)` is recorded under the bracketed name.
- **D5** (`adt_codeintel` `action=type_hierarchy_get`): reads the type hierarchy at `type`+`name`+`line`+`column`; `direction` selects full/super/sub and `depth` bounds the levels; 7.50 ignores the last two and answers the whole tree.
- **D6** (`adt_element_info`): reads an element's type and properties by `fullName` or by position (data type, length, data element, the four labels, documentation and links); a table field is written `table.field`, and the position form takes `type`+`name` (or `uri`) with `line`/`column`. Method parameters and the table a DDIC field belongs to are grouped in `members`, each group with its own name, type and properties, never mixed into the element's own. A position the release describes nothing at (a keyword, whitespace) answers `empty: true` with a note; both releases answer an empty `elementInfo` document there, which is a verdict, not a parse failure. **7.50 basis**: the official dictionary element-info resource `/sap/bc/adt/ddic/elementinfo{?path,uri}{&type*}` answers the name form on both releases; 7.50 requires `type` when the name is a table or structure field (`T000.MANDT` with `TABL/DTF`), which the tool supplies automatically. The code-completion resource `/sap/bc/adt/abapsource/codecompletion/elementinfo` still answers only the position form on 7.50 (`?fullname=` answers `400 ExceptionParameterNotFound`), so the name form uses the dictionary resource first and the code-completion resource only as a fallback.
- **D7** (`adt_where_used`): lists reference positions and `maxResults` bounds them (the service truncates too, and the answer says `capped`), each with URI, package and usage; `snippets: true` fetches code snippets bounded by `maxSnippets`; a service that offers no snippet is reported as `snippetNote`; when no usage row is reported and the release sent a `resultDescription` (measured on 7.50 with a DDLS: "where-used is not supported at this position"), that sentence travels in the answer's `note` beside the zero count.
- **D8** (`adt_versions` `action=list`, `action=content_get`, `action=diff_get`, `adt_diff`): `list` gives the versions of one `part`. `content_get` reads one version's text; `maxLines` defaults to 400, and a truncated answer carries a `nextAction` that names the line count which reads it whole. `diff_get` compares `version` with `against`, and with the **active** version when `against` is omitted; `adt_diff` compares active and inactive with both hashes and a line diff. `part` accepts only the parts the object publishes, and any other value is refused with the list. A version's text is answered in the stored shape of that part, which may differ from the normalised `source/main` view of `adt_object_read` in case and blank lines without being a content change. Version numbers are given as the list gives them and **cannot be read as older or newer**; only `updatedAt` orders them, and the number is not `VRSD-VERSNO`.
- **D9** (`adt_aff` `action=files_list`): lists the AFF file set (`affName`, main file, readability, language-scoped files). One request asks whether the **object** exists and answers `exists`/`existsVia`, because `readable` says which files this server can read, not that the object is there; `probe: true` adds `exists` and an HTTP status per file.
- **D10** (`adt_aff` `action=read`): reads one AFF file and answers `lineRange`/`totalLines`/`truncated`, the byte count and a hash; a short name is accepted, and an undeclared name is refused with `E_INVALID_ARGUMENT` listing every AFF name.
- **D11** (`adt_aff` `action=specification_get`): answers the JSON schema and form configuration of a server-driven object; an ordinary object answers `jsonSchema: null` with existence and media type per file.
- **D12** (`adt_any_object` `action=resolve`, `action=get`, `adt_any_object_write` `action=set`, `adt_any_object_delete` `action=delete`): `resolve` gives labels, addressing, URI template, media types and the name limit; `get` gives the document; `set` writes **the object document** (the XML the type's own PUT takes, not source text) and activates, and requires `packageName` because `policy.writePackages` is checked against it; `delete` goes through the generic deletion service and confirms the object is gone through both the document and the source, so a release that serves no such service (7.50) refuses by name and points at `adt_object_delete`. A `vit` address answers only for some types (the rest answer `uriMappingError`), so it is not evidence of existence.
- **DDIC name resolution (D1–D4, D8)**: a name shared by `TABL`, `STRU`, `TTYP`, `VIEW` and `DDLS` is resolved inside the same call. The tool asks the repository quick search for the exact name, retries itself with the accurate type (and with the CDS view name when a SQL view name maps to one), and adds `requestedType`, `resolvedType`, `resolvedTypeLabel`, `requestedName`/`resolvedName` where the name changed, and a `typeNote` naming the resolved kind. A read whose type is addressed through an alternative collection runs that search preflight before reading (measured on 7.50: `/ddic/tables` is not advertised; `/ddic/structures` serves tables and generated DDIC views). A generated DDIC view (`VIEW/DV`) has no DDL source over ADT: `/sap/bc/adt/ddic/views/{name}` answers a 500 HTML page and is never asked; `adt_object_read` returns the generic properties document from `/vit/wb/object_type/viewdv/object_name/{name}` with a note that no DDL source exists and where rows and fields can be read, while `adt_object_meta`, `adt_object_bundle`, `adt_outline` and `adt_object_uri` use that same document. A CDS view name, or the SQL view name from `@AbapCatalog.sqlViewName`, is mapped to `DDLS` through `CDSVIEWS` (8.16) or `RSODPABAPCDSVIEW` (7.50), read through `POST /datapreview/ddic` with a complete `SELECT` in the body. When no candidate can be read, the answer is the requested type's own `E_NOT_FOUND`, never a sentence about a type the caller did not ask for.

### 4.2 Refactoring and code navigation

| ID | Collection | Capability | Layer | 7.50 | 8.16 |
| -- | ---------- | ---------- | ----- | ---: | ---: |
| D13 | `refactorings` | Symbol rename across every affected object, verified per range | ADT | update ADT ✅ | update ADT ✅ |
| D14 | `refactorings` | Package move | ADT | update ADT ✅ | update ADT ✅ |
| D15 | `abapsource/occurencemarkers` | Every occurrence of a symbol at a source position | ADT | read ADT ✅ | read ADT ✅ |
| D16 | `abapsource/codecompletion/proposal` | Completion proposals at a cursor position | ADT | read ADT ✅ | read ADT ✅ |
| D17 | `navigation/target` | Jump target at a source position | ADT | read ADT ✅ | read ADT ✅ |
| D18 | `abapsource/codecompletion/insertion` | Code completion insertion and language-service availability | ADT | read ADT ✅ | read ADT ✅ |

- **D13** (`adt_refactor` `action=rename`): renames with `newName` at `type`+`name`+`line`+`column`; `preview` answers the plan only, and an executed rename is verified by reading every affected range back. The refactoring document names the request the change is recorded in: the caller's or armed one, else the one the object's own LOCK answer names (`CORRNR`), read without writing; 7.50 refuses the document with an empty `transport` element (`500 refactoringError`) and without the element (`400 ... expects the element transport`).
- **D14** (`adt_refactor` `action=move`): moves an object to another package; `evaluate`/`preview` answer the change document, executing needs `transportRequest` (except `$TMP`), and the landing point is verified through the object's `packageRef`.
- **D15** (`adt_codeintel` `action=occurrences_get`): answers every occurrence of a symbol (declaration, read, write) with its line and column range; the column is converted from a 0 base.
- **D16** (`adt_codeintel` `action=completion_get`): answers the completion candidates at a cursor position with their kind and visibility.
- **D17** (`adt_codeintel` `action=definition_get`): answers the target object and source position of a reference; 7.50 answers the bare `adtcore:objectReference` as the root element (no wrapper) and that is read too; a position the service resolves to nothing answers `E_NOT_FOUND`.
- **D18** (`adt_codeintel` `action=insertion_get`): posts the official `/sap/bc/adt/abapsource/codecompletion/insertion` request with `uri`/`patternKey` and keeps the `patternKey` fallback on 500; the four language services gate on cached discovery and answer `E_NOT_ADVERTISED` when the release advertises none. Not run against the live systems in N19.

### 4.3 Includes and methods

| ID | Collection | Capability | Layer | 7.50 | 8.16 |
| -- | ---------- | ---------- | ----- | ---: | ---: |
| D19 | `oo/classes` | ABAP class includes (`CLAS/OC`) | ADT | read ADT ✅<br>update ADT ✅ | read ADT ✅<br>update ADT ✅ |
| D20 | `oo/classes` | ABAP class method declarations (`CLAS/OC`) | ADT | create ADT ✅<br>read ADT ✅<br>update ADT ✅<br>delete ADT ✅ | create ADT ✅<br>read ADT ✅<br>update ADT ✅<br>delete ADT ✅ |

- **D19** (`adt_object_read`, `adt_object_write`): read and write the class includes `definitions`, `implementations`, `macros`, `testclasses` and `localtypes`; an undeclared include name is refused by name with the full list of that object's includes.
- **D20** (`adt_class_method` `action=list`, `action=create`, `action=update`, `action=delete`): `list` gives method names, sections, signatures and line numbers; `create` declares the method and appends an implementation stub; `update` replaces the signature; `delete` removes declaration and implementation together.

### 4.4 Function groups and function modules

| ID | Collection | Capability | Layer | 7.50 | 8.16 |
| -- | ---------- | ---------- | ----- | ---: | ---: |
| D21 | `functions/groups` | Function group and function module source (`FUGR/F`) | ADT | create ADT ✅<br>read ADT ✅<br>update ADT ✅<br>delete ADT ✅ | create ADT ✅<br>read ADT ✅<br>update ADT ✅<br>delete ADT ✅ |

- **D21** (`adt_function` `action=group_get`, `action=module_get`, `action=include_list`; `adt_object_create`, `adt_object_write`, `adt_object_delete`): `group_get`, `module_get` and `include_list` read the group and its modules, and creation, change and deletion go through `adt_object_create`, `adt_object_write` and `adt_object_delete`; creation names `group` explicitly, while an existing module's omitted `group` is resolved from the repository search and echoed as `group` / `groupResolved: true`; a module source must carry the ADT inline signature, and a comment-block Local Interface is refused. The workbench reflows that signature into its own stored shape, with `IMPORTING` and `EXPORTING` on their own lines. A create or write that carried the original therefore answers `verified: false` with `firstDivergence`, although the read-back shows the same function. That is the release's normalisation, not a lost write; measured on both releases.

## 5. Dictionary

### 5.1 Tables (TABL/DT)

| ID | Collection | Capability | Layer | 7.50 | 8.16 |
| -- | ---------- | ---------- | ----- | ---: | ---: |
| E1 | `ddic/tables` | Table (`TABL/DT`) | ADT+Bridge | create ADT ➖ / Bridge ✅<br>read ADT ✅<br>update ADT ✅<br>delete ADT ➖ / Bridge ✅ | create ADT ✅<br>read ADT ✅<br>update ADT ✅<br>delete ADT ✅ |
| E2 | `ddic/db/settings` | Table technical settings (`TABL/DT`) | ADT+Bridge | read ADT ➖ / Bridge ✅ | read ADT ✅ |

- **E1** (`adt_ddic` `action=table_fields_get`; `adt_object_create`, `adt_object_write`, `adt_object_delete`): `table_fields_get` gives the fields and their key flags; when the name is not a table or a structure the answer says what it actually is instead of only "not found". `adt_object_create`, `adt_object_write` and `adt_object_delete` create, change and delete tables. On a release that serves `ddic/tables`, the POST creates a skeleton (`key client : abap.clnt not null`). A create that names `fields` writes their DDL into that skeleton and activates it in the same call, so one call produces the table the caller described. Measured on 8.16: `fields` read back as `mandt`, `id` and `text` after the create, without a second write. `dataClass`/`sizeCategory` are the dictionary route's inputs; on 8.16 the technical settings stay the release's own and E2 reads them. 7.50 has no `ddic/tables` collection: creation and deletion go through the dictionary, but its `/ddic/structures` collection serves an existing table's DDL, so `adt_object_write` and activation address the table there (`/ddic/structures/<name>/source/main`) and update works over ADT (measured on 7.50 with a disposable table: changed and activated on the structures path). Where neither collection is served, the dictionary change path remains the fallback. The write is verified field by field against the inactive version, comparing length and decimals only where the DDL names them, and activated when `activate` is true. A missing name is refused before anything is written. Deletion uses the deletion service when the release has one and `RS_DD_DELETE_OBJ` otherwise; a `directory` step that answers 1 does not deny a deletion whose `delete` step answered `DELETED = 'X'`; a transportable package keeps its `TADIR` row until the request is released. **7.50 basis**: no resource for create/delete: the 7.50 discovery declares no `ddic/tables` (and official table-editor discovery also requires the `tabldt` term, which 7.50 lacks); read/update use the `/ddic/structures` alternative that 7.50 advertises.
- **E2** (`adt_ddic` `action=table_settings_get`): reads the data class, size category and logging flag; read-only, no write is offered. 7.50 publishes no table settings collection. The read then goes to `DD09L` through the dictionary and is answered in the shape of the ADT document: `dataClassCategory`/`dataClass` are `DD09L-TABART`, `sizeCategory` is `DD09L-TABKAT`, `storageType` is `DD09L-SPEICHPUFF` and `loggingEnabled` is `DD09L-PROTOKOLL = 'X'`. (`SPEICHPUFF` is the buffering's storage flag, not the size category; reading it as one answered an empty size category for every table whose real category is 0: `T000`, measured on 7.50.) A name the dictionary does not hold is refused as "does not exist", not answered with empty settings. **7.50 basis**: no resource: the 7.50 discovery declares no `ddic/db/settings`.

### 5.2 Structures (TABL/DS)

| ID | Collection | Capability | Layer | 7.50 | 8.16 |
| -- | ---------- | ---------- | ----- | ---: | ---: |
| E3 | `ddic/structures` | Structure (`TABL/DS`) | ADT | create ADT ✅<br>read ADT ✅<br>update ADT ✅<br>delete ADT ✅ | create ADT ✅<br>read ADT ✅<br>update ADT ✅<br>delete ADT ✅ |

- **E3** (`adt_ddic` `action=structure_fields_get`; `adt_object_create`, `adt_object_write`, `adt_object_delete`): `structure_fields_get` gives the fields and their key flags; Creation uses `STRU`, and the skeleton is read before it is written, because its keyword differs per release: `define type` on 7.50 and `define structure` on 8.16. The skeleton's annotations are kept: 7.50 refuses a source written without `@AbapCatalog.enhancementCategory` with 405 "no save because of a source error" (measured). The write activates in the same call when asked, and the field list is the proof: measured on both releases, a written structure read back its declared fields and keys.

### 5.3 Data elements (DTEL/DE)

| ID | Collection | Capability | Layer | 7.50 | 8.16 |
| -- | ---------- | ---------- | ----- | ---: | ---: |
| E4 | `ddic/dataelements` | Data element (`DTEL/DE`) | ADT | create ADT ✅<br>read ADT ✅<br>update ADT ✅<br>delete ADT ✅ | create ADT ✅<br>read ADT ✅<br>update ADT ✅<br>delete ADT ✅ |

- **E4** (`adt_ddic` `action=dtel_get`; `adt_object_create`, `adt_object_write`, `adt_object_delete`): `dtel_get` gives the type, length and the four labels (measured on 8.16: `MANDT` answered `shortLabel`/`mediumLabel`/`longLabel`/`headingLabel`). Creation takes an XML document, and DDL text is refused with 400. On a release that serves `ddic/dataelements` the create makes a skeleton whose type is empty, and the write that follows is what stores the type and labels; the document has to be the release's own shape (`adt_object_read` returns it), because a document written in another release's shape has its unknown elements dropped; measured on 8.16, where a 7.50-shaped document stored the type and length and no labels. The document must also carry `adtcore:masterLanguage` and `adtcore:language`: a document without them has its labels stored under another language key, so the read in the session language answers `null` for all four labels (measured on 8.16; the document a read returns carries both).

### 5.4 Domains (DOMA/DD)

| ID | Collection | Capability | Layer | 7.50 | 8.16 |
| -- | ---------- | ---------- | ----- | ---: | ---: |
| E5 | `ddic/domains` | Domain (`DOMA/DD`) | ADT+Bridge | create ADT ➖ / Bridge ✅<br>read ADT ➖ / Bridge ✅<br>update ADT ➖ / Bridge ✅<br>delete ADT ➖ / Bridge ✅ | create ADT ✅<br>read ADT ✅<br>update ADT ✅<br>delete ADT ✅ |

- **E5** (`adt_ddic` `action=domain_get`; `adt_object_create`, `adt_object_write`, `adt_object_delete`): `domain_get` gives the data type, length and fixed values; creation and the change write follow the skeleton and activate (8.16 `via: adt`, 7.50 `via: bridge`). 7.50 publishes no domain collection, so read, create and delete go through the dictionary. A create writes the definition and activates it in one call; measured on 7.50, `domain_get` answered `CHAR` with length 5 and the fixed value immediately after the create, and the create's `steps` carry the activation. A change write takes the domain document, stores it with `DDIF_DOMA_PUT`, verifies type, length, value table and fixed values, and activates when asked; measured, length 5 became 6, one fixed value became two, and the answer carried `verified: true`. A name the dictionary does not hold is refused as "does not exist". On 8.16 the fixed values live under `<doma:content><doma:valueInformation><doma:fixValues>`, so the document to write is the one `adt_object_read` returns; a root-level `<doma:fixValues>` is dropped in silence (measured). **7.50 basis**: no resource: the 7.50 discovery declares no `ddic/domains`.

### 5.5 Table types (TTYP/DA)

| ID | Collection | Capability | Layer | 7.50 | 8.16 |
| -- | ---------- | ---------- | ----- | ---: | ---: |
| E6 | `ddic/tabletypes` | Table type (`TTYP/DA`) | ADT+Bridge | create ADT ➖ / Bridge ✅<br>read ADT ➖ / Bridge ✅<br>delete ADT ➖ / Bridge ✅ | create ADT ✅<br>read ADT ✅<br>delete ADT ✅ |

- **E6** (`adt_ddic` `action=table_type_get`; `adt_object_create`, `adt_object_delete`): `table_type_get` gives the row type, access mode and key definition; `accessType` is written with the creation document. On 8.16 the POST stores only a skeleton; measured, a document naming `CHAR(20)`, sorted and unique read back `CHAR(1)`, standard and nonUnique. A create that carries a row type therefore writes the same document once and activates it, and one call produces the table type that was asked for. Measured after the fix: sorted, unique and length 20 read back. 7.50 has no table type collection, so read, create and delete go through the dictionary and the create activates at once. `keyKind: "unique"` over a standard table is the system's own rule, not a refusal of this server: the activator answers `DO 832` ("primary key kind changed to non-unique") and the definition is active with that remark. A name neither release holds is refused as "does not exist". **7.50 basis**: no resource: the 7.50 discovery declares no `ddic/tabletypes`.

### 5.6 Lock objects (ENQU/DL)

| ID | Collection | Capability | Layer | 7.50 | 8.16 |
| -- | ---------- | ---------- | ----- | ---: | ---: |
| E7 | `ddic/lockobjects/sources` | Lock object (`ENQU/DL`) | ADT+Bridge | create ADT ➖ / Bridge ✅<br>read ADT ➖ / Bridge ✅<br>delete ADT ➖ / Bridge ✅ | create ADT ➖ / Bridge ✅<br>read ADT ✅<br>delete ADT ➖ / Bridge ✅ |

- **E7** (`adt_ddic` `action=lock_object_get`, `action=lock_object_modes_list`, `adt_ddic_write` `action=lock_object_create`, `adt_ddic_delete` `action=lock_object_delete`): `lock_object_get` reads the header and the lock parameters, `lock_object_create` only creates (`primaryTable`, `lockMode`, `parameters`, `secondaryTables`, `allowRfc`), `lock_object_delete` deletes, and `lock_object_modes_list` gives the 11 mode values. The key fields of the primary table are the default lock parameters; a SAP table cannot be a primary table and is refused. A delete always checks authorization, so `authorizationChecked` is always `true`. 7.50 publishes no lock object collection, so all three go through the dictionary. The read is `LOCKOBJECT.READ`, and a name the dictionary does not hold is refused as "does not exist" (measured). The create registers, writes, activates (`DDIF_ENQU_ACTIVATE`) and verifies by read-back in one call. The delete is `RS_DD_DELETE_OBJ` (measured, `DELETED = 'X'`). On 8.16 the ADT document read is used for `read` and answers the active `<enqu:lockobject>` document; create and delete stay on the dictionary API on both releases (`LOCKOBJECT.SAVE` / `LOCKOBJECT.DELETE`, that is `DDIF_ENQU_PUT` / `RS_DD_DELETE_OBJ`), which is also the route abapGit takes for an ENQU: `zcl_abapgit_object_enqu` knows only those. A create on that route answers in about a second and reads its parameters back from `DD27P`. A delete takes its copy from the dictionary (`backup.status: "dictionary"`, not the document) and reads back 404 when it is done. `lock_object_modes_list` answers the 11 `ENQMODE` values on both releases (from the named-items resource where it exists, through the domain otherwise). A lock object name has to begin with `E`. `TR_TADIR_INTERFACE` refuses a `Z`-named `ENQU` with `TO 131` ("test object cannot be created in a foreign namespace"), and the object it leaves behind is neither transportable nor deletable through `RS_DD_DELETE_OBJ`; measured on 7.50, that call then asks for the developer key. **This tool offers no update**: `lock_object_create` refuses an existing name with `E_UNSUPPORTED` (probed through the `DD25L` header), so a change means delete and recreate, or `adt_object_write type=ENQU`. A write cannot be verified by read-back: for an object this server created, the document `GET` and `LOCK` do not answer on 8.16, while objects other users created in the same collection read normally, so no `PUT` is offered. **7.50 basis**: no resource: the 7.50 discovery declares no `ddic/lockobjects/sources`.

### 5.7 Search helps

| ID | Collection | Capability | Layer | 7.50 | 8.16 |
| -- | ---------- | ---------- | ----- | ---: | ---: |
| E8 | - | Search help | ADT+Bridge | create ADT ➖ / Bridge ✅<br>read ADT ➖ / Bridge ✅<br>update ADT ➖ / Bridge ✅<br>delete ADT ➖ / Bridge ✅ | create ADT ➖ / Bridge ✅<br>read ADT ➖ / Bridge ✅<br>update ADT ➖ / Bridge ✅<br>delete ADT ➖ / Bridge ✅ |

- **E8** (`adt_ddic` `action=search_help_get`, `adt_ddic_write` `action=search_help_save`, `adt_ddic_delete` `action=search_help_delete`): `search_help_get` reads the header, texts, parameters and included helps; `search_help_save` creates or changes one (`selectionMethod`, `helpParameters`, `textTable`, `exitFunction`, `hotkey`, and `create` decides whether it is registered anew); `search_help_delete` deletes one. Parameters of type `CLNT` and `LANG` cannot be written. The save writes the definition and asks the activator (`DDIF_SHLP_ACTIVATE`) in the same call unless `activate: false`; **On both releases the activator answers code 0 and leaves no active variant.** The read-back answers `state: "N"` and `DD 109` (not active), and `DD30L` holds only the `AS4LOCAL = 'N'` row. A search help can therefore be created, read and deleted, and promoting it to the active version is a known gap (BLOCKED in the acceptance log). Create, change and delete were measured on both releases: the parameter list, the selection method and a changed hotkey read back as sent, and the delete answers `DELETED = 'X'` and a read that finds no variant. The read comes from the bridge through the in-system API on both releases (`DD30L`/`DD32P`/`DD33V`/`DD31V` are read in-system; neither release serves a search-help collection). **7.50 basis**: no resource: neither 7.50 nor 8.16 has a search help collection, so a definition only goes through DDIF.

### 5.8 Message classes (MSAG/N)

| ID | Collection | Capability | Layer | 7.50 | 8.16 |
| -- | ---------- | ---------- | ----- | ---: | ---: |
| E9 | `messageclass` | Message class (`MSAG/N`) | ADT | create ADT ✅<br>read ADT ✅<br>update ADT ✅<br>delete ADT ✅ | create ADT ✅<br>read ADT ✅<br>update ADT ✅<br>delete ADT ✅ |
| E10 | `ddic` | DDIC parser info and SQLScript validation | ADT | read ADT ✅ | read ADT ✅ |

- **E9** (`adt_ddic` `action=message_class_get`, `action=message_class_longtext_get`, `adt_ddic_write` `action=message_class_save`, `adt_ddic_delete` `action=message_class_delete`; `adt_object_create`): `message_class_get`, `message_class_save` and `message_class_delete` read and write a message class, `messages` upserts by number, `deletedMessages` removes numbers and `message_class_longtext_get` reads one long text. `adt_object_create` creates the class (status 201) but leaves a skeleton a `message_class_save` does not fill: the PUT answers 200 and the class keeps what it had (measured on both releases, also after one activation). The working one-call route is `message_class_save createIfMissing: true`, which creates, writes and verifies (`verified: true`, measured on both releases); a class created that way is read back with its messages and deletes with the deletion service.
- **E10** (`adt_ddic` `action=drul_parser_info_get`, `action=sqlscript_validation_run`): `drul_parser_info_get` reads the DDIC parser info media from the discovery `drul/parser/info` resource; `sqlscript_validation_run` posts the official `objtype=SQSC/DU` request to the DDIC validation member (with the legacy path fallback) and parses the StatusMessage diagnostics.

## 6. CDS, RAP and services

### 6.1 Data definitions (DDLS/DF)

| ID | Collection | Capability | Layer | 7.50 | 8.16 |
| -- | ---------- | ---------- | ----- | ---: | ---: |
| F1 | `ddic/ddl/sources` | Data definition (`DDLS/DF`) | ADT | create ADT ✅<br>read ADT ✅<br>update ADT ✅<br>delete ADT ✅ | create ADT ✅<br>read ADT ✅<br>update ADT ✅<br>delete ADT ✅ |
| F2 | `ddic/ddl/dependencies` | CDS dependency graph (`DDLS/DF`) | ADT | create ADT ✅<br>read ADT ✅<br>update ADT ✅<br>delete ADT ✅ | create ADT ✅<br>read ADT ✅<br>update ADT ✅<br>delete ADT ✅ |
| F3 | `ddic/ddl/elementinfo` | CDS field information (`DDLS/DF`) | ADT | create ADT ✅<br>read ADT ✅<br>update ADT ✅<br>delete ADT ✅ | create ADT ✅<br>read ADT ✅<br>update ADT ✅<br>delete ADT ✅ |
| F4 | `ddic/ddl/validation` | Data definition validation (`DDLS/DF`) | ADT | validate ADT ✅<br>check ADT ✅ | validate ADT ✅<br>check ADT ✅ |
| F5 | `aunit/dbtestdoubles/cds` | CDS test doubles (`DDLS/DF`) | ADT | dependencies ADT ➖<br>fields ADT ➖<br>validate ADT ➖<br>cases ADT ➖ | dependencies ADT ✅<br>fields ADT ✅<br>validate ADT ✅<br>cases ADT ✅ |

- **F1** (`adt_object_create`, `adt_object_read`, `adt_object_write`, `adt_object_delete`; `adt_ddic` `action=ddl_create_statements_get`): `adt_object_create`, `read`, `write` and `delete` cover the whole DDL source lifecycle; `adt_ddic action=ddl_create_statements_get` generates the view-creating SQL from a source (8.16 adds `statementType`, 7.50 gives `type: VIEW/DV`). An entity name may differ from the DDL source name, and a DCL uses the entity name.
- **F2** (`adt_cds` `action=dependencies_get`): reads the dependency graph, each entry with its `depth` (1 is an entity the view reads directly) and the answer adds a `direct` count; `withAssociations` follows associations and `dependencyLevel` sets the depth; 8.16 adds `dbExists` and `acState`, and the nodes of its `RELATED_OBJECTS_TREE` section carry no `RELATION`, so they are not dependencies and do not appear in the list.
- **F3** (`adt_cds` `action=element_get`): reads type, length and the four labels by `VIEW.FIELD`; a field that is not exposed answers `found: false`, an expression field has no `ddicDataElement`, and nested components (the table a field belongs to, for instance) are given separately in `members`.
- **F4** (`adt_cds` `action=ddl_validation_check`, `action=migration_check`): `ddl_validation_check` requires `packageName` and `description` (a missing `packageName` is refused before the request, with a note that `$TMP` needs no request) and answers whether the name is usable (`usable`, `severity`); `migration_check` asks whether a DDIC view can become a view entity (7.50 has no such service). 7.50 declares the same `ddic/ddl/validation` collection and answers `ddl_validation_check` (measured on 7.50: a disposable `$TMP` name answered `severity: OK`, `usable: true`). **7.50 basis**: 7.50 has the DDLS validation resource and no `ddic/ddl/migration/*`, so `migration_check` has no service to call there.
- **F5** (`adt_cds` `action=test_dependencies_get`, `action=test_fields_get`, `action=test_validation_check`, `action=test_cases_list`): these four give a test double's dependencies, fields and suggested cases; `test_fields_get` separates associations (`type=NODE`, or a name starting with a dot) from columns, `count` counts columns only and associations are in `associations`; `keyFlag` comes from the service's own `KEYFIELD`, not from a DDIC key. Measured on 8.16 with a view over `T000`: `dependencies` answers the tree with the `FROM` node, `dependencies/info` answers 17 columns, `validation` answers `OK` for the view, and `testcases` suggests `test_cds_view`. **7.50 basis**: no resource: the 7.50 discovery declares no `aunit/dbtestdoubles/cds`, the two dependency members answer 404 (`Ressource /sap/bc/adt/aunit/dbtestdoubles/cds/dependencies existiert nicht`, measured) and `validation`/`testcases` are refused before any request.

### 6.2 Access control definitions (DCLS/DL)

| ID | Collection | Capability | Layer | 7.50 | 8.16 |
| -- | ---------- | ---------- | ----- | ---: | ---: |
| F6 | `acm/dcl/sources` | Access control definition (`DCLS/DL`) | ADT | create ADT ✅<br>read ADT ✅<br>update ADT ✅<br>delete ADT ✅ | create ADT ✅<br>read ADT ✅<br>update ADT ✅<br>delete ADT ✅ |

- **F6** (`adt_cds` `action=dcl_get`; `adt_object_create`, `adt_object_read`, `adt_object_write`, `adt_object_delete`): `dcl_get` reads the source and `adt_object_create`, `read`, `write` and `delete` cover the whole lifecycle. Measured on 8.16: `@MappingRole: true define role <name> { grant select on <entity>; }` creates and activates. Measured on 7.50: the same source is refused at activation (`MAPPINGROLE wird nur in Kombination mit ASPECT PFCG_AUTH unterstützt`). The role there needs `where ( <EntityField> ) = aspect pfcg_auth( <AuthObj>, <AuthObjField>, ACTVT = '03' )` **with the bare field name**, because the bare name is resolved inside the authorization object, so the entity field must carry the name of one of that object's fields. The `AuthObjField = <EntityField>` form is read as a constant mapping and fails with `Anzahl d.Entitätsfelder u.Berechtigungsobjektsfelder stimmt nicht überein`. `@MappingRole: true` alone is sufficient on 8.16, and never on 7.50.

### 6.3 Metadata extensions (DDLX/EX)

| ID | Collection | Capability | Layer | 7.50 | 8.16 |
| -- | ---------- | ---------- | ----- | ---: | ---: |
| F7 | `ddic/ddlx/sources` | CDS metadata extension (`DDLX/EX`) | ADT | create ADT ➖<br>read ADT ➖<br>update ADT ➖<br>delete ADT ➖ | create ADT ✅<br>read ADT ✅<br>update ADT ✅<br>delete ADT ✅ |

- **F7** (`adt_cds` `action=ddlx_get`; `adt_object_create`, `adt_object_read`, `adt_object_write`, `adt_object_delete`): `ddlx_get` reads the source and the four write actions cover the lifecycle; the base view needs `@Metadata.allowExtensions: true` and an extension needs at least one annotation (`SDDIC_ADT_DDLX 014`/`065`). **7.50 basis**: no resource: the 7.50 discovery declares no `ddic/ddlx/sources`.

### 6.4 Service definitions (SRVD/SRV)

| ID | Collection | Capability | Layer | 7.50 | 8.16 |
| -- | ---------- | ---------- | ----- | ---: | ---: |
| F8 | `ddic/srvd/sources` | Service definition (`SRVD/SRV`) | ADT | create ADT ➖<br>read ADT ➖<br>update ADT ➖<br>delete ADT ➖ | create ADT ✅<br>read ADT ✅<br>update ADT ✅<br>delete ADT ✅ |

- **F8** (`adt_cds` `action=srvd_get`; `adt_object_create`, `adt_object_read`, `adt_object_write`, `adt_object_delete`): `srvd_get` reads the source and the four write actions cover the lifecycle; exposing the same entity twice warns `SDDIC_ADT_SRVD 010` and an extension (DDLX) cannot be an exposed object (`004`). The creation document has to carry a type: without one, 8.16 answers 400 `Service Definition type '' does not exist` and stores nothing, so `adt_object_create` names `srvdSourceType="S"` on its own and `sourceType: "X"` is how an extension asks for the other kind (measured). `expose` needs a CDS entity that exists and is active; an SRVD over a view entity whose activation was cancelled answers `Entity '<name>' does not exist` (`SDDIC_ADT_SRVD 004`). **7.50 basis**: no resource: the 7.50 discovery declares no `ddic/srvd/sources`, and the create is refused with no dictionary route for it.

### 6.5 Behavior definitions (BDEF/BDO)

| ID | Collection | Capability | Layer | 7.50 | 8.16 |
| -- | ---------- | ---------- | ----- | ---: | ---: |
| F9 | `bo/behaviordefinitions` | Behavior definition (`BDEF/BDO`) | ADT | create ADT ➖<br>read ADT ➖<br>update ADT ➖<br>delete ADT ➖<br>validate ADT ➖ | create ADT ✅<br>read ADT ✅<br>update ADT ✅<br>delete ADT ✅<br>validate ADT ✅ |
| F10 | `bo/behaviordefinitions` | RAP handler skeleton for the behavior pool (`BDEF/BDO`) | ADT+MCP | create ADT ➖<br>read ADT ➖<br>update ADT ➖<br>delete ADT ➖ | create ADT ✅<br>read ADT ✅<br>update ADT ✅<br>delete ADT ✅ |

- **F9** (`adt_cds` `action=rap_bo_structure_get`, `action=bdef_validation_check`; `adt_object_create`, `adt_object_write`, `adt_object_delete`): `rap_bo_structure_get` reads the entities and the allowed operations, and the three write actions create, change and delete; `bdef_validation_check` posts the stored source to `bo/behaviordefinitions/validation` and reports the answer. A BDEF name must equal the root view entity name, and the `managed` block needs `persistent table` and `lock master`. `operations` lists only the enabled standard operations (`create`, `update`, `delete`, `read`, `lock`, `authorization`). Measured on 8.16 over a root view entity on a `$TMP` table: the create wrote the source and activated it with warnings only (the pool class did not exist yet, the key field should be readonly, `TRDIR-SUBC`). `rap_bo_structure_get` answered the entity with its five operations, and `bdef_validation_check` answered an empty message list on 200. A root view entity must not expose the client field (`Client field is not allowed in the entity view`, `SDDL_PARSER_MSG 427`, measured); the same rule that makes a RAP root view start below `MANDT`. **7.50 basis**: no resource and no bridge path: the 7.50 discovery declares no `bo/behaviordefinitions`, and a behaviour definition is an object type that release's kernel does not have, so there is nothing in-system to call either.
- **F10** (`adt_cds_write` `action=rap_handler_skeleton_create`; `adt_object_create`): `adt_object_create classCategory=behaviorPool behaviorDefinition=<BDEF>` writes `CLASS <name> DEFINITION PUBLIC ABSTRACT FINAL FOR BEHAVIOR OF <bdef>.` (the skeleton Eclipse writes) and activates it; `rap_handler_skeleton_create` then generates the `lhc_*` handlers and activates the pool. `pool`, `dryRun` and `transportRequest` are adjustable, and without `pool` the implementation class the BDEF names is used, which may carry a namespace. A class created as a behaviour pool without `behaviorDefinition` keeps the plain `CLASS <name> DEFINITION PUBLIC.` skeleton, and the generator then answers 404 `Resource CLASS_INCLUDE <name> does not exist` (measured on 8.16); `dryRun: true` answers the handler source without writing it. **7.50 basis**: no resource and no bridge path: the 7.50 discovery declares no `bo/behaviordefinitions`, and a behaviour definition is an object type that release's kernel does not have, so there is nothing in-system to call either.

### 6.6 Annotation definitions (DDLA/ADF)

| ID | Collection | Capability | Layer | 7.50 | 8.16 |
| -- | ---------- | ---------- | ----- | ---: | ---: |
| F11 | `ddic/ddla/sources` | CDS annotation definition (`DDLA/ADF`) | ADT | read ADT ➖ | read ADT ✅ |

- **F11** (`adt_ddic` `action=annotation_definition_get`): reads the definition source, the description and the runtime elements generated by `DDLA_RT_HEADER`. Measured on 8.16: `ABAPCATALOG` answers its description, three languages, 506 lines of source and its runtime element list. **No write and no delete**: the ADT create resource requires `S_DDLACRUD` and the DDIC persistence class no longer exists on 8.16, so no path is available to every user; create the definition in Eclipse. **7.50 basis**: no resource: annotation definitions arrive with ABAP 7.53, so the 7.50 discovery declares no `ddic/ddla/sources`; the refusal names that (`annotation definitions arrive with ABAP 7.53`).

### 6.7 Service bindings (SRVB/SVB)

| ID | Collection | Capability | Layer | 7.50 | 8.16 |
| -- | ---------- | ---------- | ----- | ---: | ---: |
| F12 | `businessservices/bindings` | Service binding type (`SRVB/SVB`) | ADT | read ADT ➖ | read ADT ✅ |
| F13 | `businessservices` | Service binding publish (`SRVB/SVB`) | ADT | create ADT ➖<br>read ADT ➖<br>delete ADT ➖ | create ADT ✅<br>read ADT ✅<br>delete ADT ✅ |
| F14 | `bo/behaviordefinitions` | Behavior definition tooling helpers | ADT | read ADT ➖ | read ADT ✅ |
| F15 | `businessservices/bindings` | Service binding discovery and service info | ADT | read ADT ➖ | read ADT ✅ |
| F16 | `acm/dcl/sources` | DCL validation and related-object reads | ADT | read ADT ✅ | read ADT ✅ |
| F17 | `ddic/ddl/sources` | CDS annotation, element-mapping and migration reads | ADT | element mapping strategies ADT ✅<br>annotation definitions ADT ➖<br>migration ADT ➖ | element mapping strategies ADT ✅<br>annotation definitions ADT ✅<br>migration ADT ✅ |

- **F12** (`adt_cds` `action=srvb_types_list`): reads `srvb_types_list` and answers the binding types; 8.16 answers six rows: `INA`, OData V2 (`ODATA`/`0` and `1`), OData V4 (`ODATA`/`0` and `1`) and `SQL`/`1`. 7.50 publishes no such collection, answers 404 (`Ressource /sap/bc/adt/businessservices/bindings/bindingtypes existiert nicht`, measured) and has no `SRV*` type in its object type registry, so no publish chain can be built there. **7.50 basis**: no resource: the 7.50 discovery declares no `businessservices/bindings`.
- **F13** (`adt_release_service` `action=publish`, `action=unpublish`, `action=cleanup`; `adt_object_create`, `adt_object_read`, `adt_object_delete`): publishes and unpublishes a binding: `bindingType` selects OData V2 or V4 and `serviceName`/`serviceVersion` override the service name; deleting a binding unpublishes first and clears the `IWSG`/`IWOM` rows. A publish that failed in the endpoint activation can leave a gateway registration behind. Measured on 8.16: `IWMO` and `IWSV` rows for `ZDEMO_F8_SRVD 0001` survived the binding and the service definition. No ADT resource deletes those rows, so `action=cleanup` runs the same in-system sweep as `/IWFND/MAINT_SERVICE`. It is addressed by the **service group** and its version, taken from the `IWSG`/`IWSV` `TADIR` row name (padded spelling accepted), and answers `rowsAfter` with the module's step codes (`delete_rc`, `registry_rc`, `group_rc`, `model_rc`, `purge_rc`); `ok` is true when no row of the group remains. Deleting one of those rows runs the same sweep: `adt_any_object action=delete type=IWMO|IWSV|IWSG|IWOM|OA2S name=<TADIR row name>` reads the group and version from the row name (three spellings) and answers `group`, `version`, `rowsAfter` and the step codes. Measured on 8.16: `rowsBefore: 2` to `rowsAfter: 0` for `ZDEMO_F8_SRVD 0001` (an `IWMO` and an `IWSV` row), and a second call answered `no gateway registration carries this group` with `rowsAfter: 0`. The read answers the binding document itself, with `srvb:published`, `srvb:bindingCreated` and `srvb:allowedAction` (measured on 8.16: `published="false"`, `allowedAction="PUBLISH"` right after the create). A created binding has to be **active** before either job runs; before that they answer `Service Binding <name> does not exist`, so `adt_object_create type=SRVB` activates the binding itself (measured on 8.16). Measured on 8.16 in a Customizing client: OData V4 answers `(Un-)Publishing of SRVB <name> in Customizing Client not allowed` beside a 200 with `severity: ERROR`, for publish and unpublish alike. Its unpublish job also needs an `objectReferences` body; without one it answers 400 `the system expects the element {http://www.sap.com/adt/core}objectReferences`; The OData V2 unpublish answers `OK` (`service <name> with version 0001 un-published locally`). The V2 publish is refused by the endpoint activation: `Activating Local Service Endpoint of service <name> with version 0001 failed`, with the long text `metadata not loaded - see /IWBEP/ERROR_LOG - Service Definition is not available`. The `localhost` gateway model is a customizing question of the system, not of the call: the same job, binding and service definition are what Eclipse sends. **7.50 basis**: no resource: the 7.50 discovery declares no `businessservices`, and both jobs answer 404.

- **F14** (`adt_cds` `action=bdef_parserinfo`, `action=bdef_formatter`, `action=bdef_codecompletion`, `action=bdef_elementinfo`, `action=bdef_implementationtypevalues`, `action=bdef_interfaces`): BDEF tooling follows the discovery `wbobj/raps` `bdef` collection and relation templates, using the official parserinfo, formatter, codecompletion and elementinfo media and accepting `source`/`uri` or `path`/`type`.
- **F15** (`adt_cds` `action=srvb_services_list`, `action=srvb_service_info_get`): reads a binding's services, OData V2/V4 info URIs and versions, and the OData service metadata (`serviceUrl`, `entitySets`, `navigations`), refusing an unpublished V4 service explicitly; `srvb_types_list` is F12.
- **F16** (`adt_cds` `action=dcl_validation_check`, `action=related_objects_get`): `dcl_validation_check` posts the DCL validation and reports `SEVERITY`/`SHORT_TEXT`/`LONG_TEXT`; `related_objects_get` reads the related-object list from the CDS document.
- **F17** (`adt_cds` `action=annotation_definitions_get`, `action=element_mappings_get`, `action=migration_search`, `action=migration_bgruns_get`, `action=migration_logs_get`): expands the discovery scheme/term and relation templates, keeps the official XML, and answers `E_NOT_ADVERTISED` where the release publishes none. 7.50 advertises the two `ddic/ddl/elementmappings` collections without templates; `element_mappings_get kind=strategies` reads `/sap/bc/adt/ddic/ddl/elementmappings/strategies` directly, as the official `DdlElementMappingService` does (measured: three strategies on 7.50). 7.50 advertises no annotation-definition or migration collection, so those actions stay `E_NOT_ADVERTISED`.

## 7. Enhancement

This chapter records the enhancement collections the ADT discovery publishes, one collection per
capability. Whether a collection is available on a release is written in the capability's own release
cells and bullet.

### 7.1 Enhancement spots (ENHS)

| ID | Collection | Capability | Layer | 7.50 | 8.16 |
| -- | ---------- | ---------- | ----- | ---: | ---: |
| G1 | `enhancements/enhsxsb` | BAdI definition (`ENHS`) | ADT+Bridge | create ADT ➖ / Bridge ✅<br>read ADT ✅<br>update ADT ➖ / Bridge ✅<br>delete ADT ➖ / Bridge ✅ | create ADT ➖ / Bridge ✅<br>read ADT ✅<br>update ADT ➖ / Bridge ✅<br>delete ADT ➖ / Bridge ✅ |
| G2 | `enhancements/enhsxs` | Enhancement spot (`ENHS`) | ADT+Bridge | create ADT ➖ / Bridge ✅<br>read ADT ✅<br>update ADT ✅<br>delete ADT ➖ / Bridge ✅ | create ADT ➖ / Bridge ✅<br>read ADT ✅<br>update ADT ✅<br>delete ADT ➖ / Bridge ✅ |
| G3 | `enhancements/enhsxs` | Content guard of an enhancement spot (`ENHS`) | ADT+Bridge | delete ADT ➖ / Bridge ✅ | delete ADT ➖ / Bridge ✅ |

- **G1** (`adt_enhancement` `action=badi_definition_list`, `adt_enhancement_write` `action=badi_definition_create`, `action=badi_definition_update`, `adt_enhancement_delete` `action=badi_definition_delete`): `badi_definition_list` lists the BAdI definitions of an enhancement spot, and `badi_definition_create`, `badi_definition_update` and `badi_definition_delete` create, change and delete a definition with `name`, `spot`, `interface`, `singleUse` and `defaultClass`. An interface with `EXPORTING` or `RETURNING` must be single-use. The delete order is implementation first, then definition, then spot; when it cannot be done the answer carries the system's own words. **A change is a delete followed by a create**: the framework offers no change for a definition. `ADD_BADI_DEF` opens a new definition and answers `add` subrc 1 for a name the spot already holds (measured on 7.50). `badi_definition_update` therefore removes the definition and adds it again with the values it was given, and the answer reports the removal as `removedFirst`. The definition list is the witness after the add, and on 8.16 the inactive list is read as a second witness: a newly added definition stays out of `GET_BADI_DEFS( 'A' )` until `SAVE` (measured: the add answered 0 and the active list held no row). A definition the spot already knew keeps its previous header text unless the short text is written through the tool's document interface (measured: the re-add answered 0 while the list still showed the previous text); `badi_definition_update` reports the new one. A BAdI definition is read over ADT. Creation, change and delete go through the enhancement framework bridge on both releases, and the interface must include `IF_BADI_INTERFACE`: measured, `IF_SERIALIZABLE_OBJECT` is accepted by the framework but not listed by the spot, while `IF_EX_ME_PROCESS_PO_CUST` works. Both writes verify themselves: `badi_definition_create` and `badi_definition_update` read the spot's definition list back and answer `verified` with the `definitions` they found. Measured on 7.50: the spot document still answered `<enhs:badiDefinitions/>` while the framework's own `GET_BADI_DEFS( 'A' )` held the definition, so `badi_definition_list` falls back to that list (`via: bridge`) when the document carries none. `enhsxsb/validation` exists in the discovery with 0 GET and 0 POST, so there is no validation action to call. A classic SE19 BAdI implementation has no ADT collection and no entry in the official client, so this chapter does not cover it. **7.50 basis**: no resource: the 7.50 discovery declares no `enhancements/enhsxsb`, so create, change and delete go through the enhancement framework and the list is read from the spot document or, when that lags, from the framework.
- **G2** (`adt_enhancement` `action=spot_list`, `action=spot_get`, `adt_enhancement_write` `action=spot_create`, `action=spot_update`, `adt_enhancement_delete` `action=spot_delete`): those five actions with `name`, `packageName`, `shortText` and `transportRequest`; a spot in a transportable package needs a request (sent as `?corrNr=`), and a delete only applies to a spot with no content. `spot_create` is proved by the spot document it has to leave (`verified`), and a delete answer carries `via` and `deleted`. `spot_list` only lists `ENHS/XSB` that ADT can serve; a `name` that matches nothing is refused with `E_NOT_FOUND`. `spot_create` and `spot_delete` go through the enhancement framework bridge on both releases; `spot_get` and `spot_update` use the ADT document. Creation activates at once; measured with `ZDEMO_SPOT1`, create, short text, save, activate and unlock each answered 0. A delete applies to an empty spot only. `spot_list` answers 404 (`Ressource /sap/bc/adt/enhancements/enhsxsb/search existiert nicht`, measured), and `spot_get` on a HOOK_DEF-like spot is refused with 500 by the 7.50 backend, which does not support that technique. `enhsxs/validation` is a path with no callable operation either (0 GET, 0 POST), and `enhsxsb/search` is 0/0 as well: it is the path `spot_list` uses and is not exposed as an action. **7.50 basis**: 7.50 discovery declares `enhancements/enhsxs` (and its validation path) without a template, and a document POST there trips an assertion in `CL_ENH_ADT_ENHS_OBJ_PERSIST`, so create and delete go through the framework; the collection's presence is not a usable create route.
- **G3** (`adt_enhancement_delete` `action=spot_delete`, `action=implementation_delete`): A spot delete first reads the definitions the spot holds, through the same list `badi_definition_list` builds: the document plus the framework's own list. While a definition is inside, the call is refused with `enhancement spot <name> still holds N BAdI definition(s) [<names>]: delete them first with action=badi_definition_delete`, and **nothing is sent**. The framework deletes a spot together with its content; measured on 7.50, a spot holding a definition answered every step with 0 and the definition was gone with it. Once the spot is empty the delete runs and proves itself; the answer carries `deleted` and the module's own `data`. A delete that leaves a `TADIR` row reports it in the module's words, and the row is purged afterwards. Both the implementation delete and the spot delete answer through the bridge's `ENHANCEMENT.DELETE` route on both releases; the read-back uses the ADT reader. Deleting the only BAdI definition of a BAdI-definition spot also removes the spot itself; measured on 8.16 with `ZDEMO_G1_BADI10`, the next `spot_get` answered `E_NOT_FOUND`. A caller that deletes that definition therefore needs no separate spot delete.

### 7.2 Enhancement implementations (ENHO)

| ID | Collection | Capability | Layer | 7.50 | 8.16 |
| -- | ---------- | ---------- | ----- | ---: | ---: |
| G4 | `enhancements/enhoxh` | BAdI implementation (`ENHO`) | ADT+Bridge | create ADT ➖ / Bridge ✅<br>read ADT ✅<br>update ADT ➖ / Bridge ✅<br>delete ADT ➖ / Bridge ✅ | create ADT ➖ / Bridge ✅<br>read ADT ✅<br>update ADT ➖ / Bridge ✅<br>delete ADT ➖ / Bridge ✅ |
| G5 | `enhancements/enhoxhh` | Implicit enhancement hook (`ENHO`) | ADT+Bridge | create ADT ➖ / Bridge ✅<br>read ADT ➖ / Bridge ✅<br>update ADT ➖ / Bridge ✅<br>delete ADT ➖ / Bridge ✅ | create ADT ➖ / Bridge ✅<br>read ADT ✅ / Bridge ✅<br>update ADT ➖ / Bridge ✅<br>delete ADT ➖ / Bridge ✅ |
| G6 | `enhancements/enhsxsb` | BAdI validation and custom-logic registration | ADT | validate ADT ✅<br>register ADT ✅<br>deregister ADT ✅ | validate ADT ✅<br>register ADT ✅<br>deregister ADT ✅ |

- **G4** (`adt_enhancement` `action=implementation_list`, `action=implementation_get`, `adt_enhancement_write` `action=implementation_create`, `action=implementation_update`, `adt_enhancement_delete` `action=implementation_delete`): `implementation_create` creates the implementation and generates its class, `implementation_list` and `implementation_get` read it, `implementation_update` changes `active` and the bound class, and `implementation_delete` deletes it; 8.16 uses `enhoxhb` and 7.50 uses `enhoxh`. The read of an implementation goes through ADT. The collection moved between releases: on 7.50 a BAdI implementation lives in `enhoxh`, from 8.16 in `enhoxhb`. The `validation` path of both collections answers 0 GET and 0 POST, so there is no separate validation action. On 8.16 the read is ADT and the three writes answer `via: bridge`; measured with `ZDEMO_G4_IMPL10`, created together with its implementing class. On 7.50 creation goes through the enhancement framework. `ZDEMO_IMPL2` generated `ZCL_IM_ATLAS_IMPL2` with 13 methods and answered `via: framework`; the run was repeated with `ZDEMO_GI_IMPL`, where every step answered subrc 0 and the object was readable in `enhoxh` immediately afterwards. Change and delete answer `via: bridge` on both releases. Measured in this run with `ZDEMO_G4_IMPL10`: the change is a delete plus an add, and the `active` switch holds only when the activate step is skipped for `active: false`; 7.50 answered 0 and the document still read `isActive="true"` because the unconditional activate re-activated the element, while with the skip it reads `isActive="false"` and `version="inactive"`. `implementation_delete` decides from the module's own verdict, where `exists` 0 means the object is gone. Measured on 7.50: the next document read still answered while the object had already been removed, and the quick search keeps an `ENHO/XH` hit for the directory row; the answer carries that row under `directory` and says so. **7.50 basis**: 7.50 declares `enhancements/enhoxh` without a template (the `enhoxhb` collection is 8.16's), and a document POST on `enho` there trips an assertion in `CL_ENH_ADT_ENHO_OBJ_PERSIST`, so creation goes through the framework.
- **G5** (`adt_enhancement` `action=hook_options_list`, `action=source_get`, `adt_enhancement_write` `action=source_save`): `hook_options` lists the enhancement positions, `implementation_create` creates one (`program`, `option`, `source`), `source_get` and `source_save` read and write the body (`hookId`), and `implementation_delete` deletes. 7.50 publishes no implicit enhancement option list; measured, `hook_options_list` on `RSPARAM` answers 404, and the tool says to name the position as `\PR:<program>\IC:<include>\SE:END\EI`. Create, read and change go through the enhancement framework: `implementation_create` (`ZDEMO_HOOK2`, with create, short text, original, add, save, activate and unlock all at 0, `via: framework`; re-measured with `ZDEMO_GH_HOOK` and an explicit `\PR:ZDEMO_GP_PROG\FO:F\SE:END\EI`, `verified: true`), `source_get` (lists hook 1 with its body) and `source_save` (load, modify, save, activate and unlock all at 0). The next `source_get` answered the body that was written, and `verified` holds once the body is compared with the read-back that SE84 shows inside `ENHANCEMENT <id>`. ... ENDENHANCEMENT.`; counting lines against that wrapper reported landed writes as unverified on 8.16 until body lines were compared instead, measured with `ZDEMO_G5_HOOK10`), while delete answers through the bridge (`via: bridge`, measured with `ZDEMO_G5_HOOK10`); on 8.16 `hook_options` and `source_get` go through ADT. `enhoxhh/validation` is 0 GET and 0 POST as well, so there is no separate validation action. On both releases `implementation_create` and `source_save` use the framework bridge, `source_get` uses the ADT document where the release serves it, and `implementation_delete` uses the bridge. Measured: `implementation_create` returned `ZDEMO_HOOK1` with every step at subrc 0; `source_save` rewrote the body with the same result; `hook_options_list` on a `$TMP` report answered three positions (`Form F, Start`, `Form F, End`, `Include ..., End`), and the option taken from that list is what `implementation_create` then wrote. The document root must be `{http://www.sap.com/adt/enhancements/enho}enhancement`: `scpObject` from the official EMF model is refused with 400 ("the system expects the element ...enhancement"). **7.50 basis**: no resource: `enhoxhh` does not exist on 7.50 and a document POST on `enho` trips an assertion in `enhoxh`, so create and change go through the framework. A class-based BAdI implementation has no body of its own: `source_get` and `source_save` answer `E_NOT_FOUND`, name the class that holds the code and point at `adt_object_read type=CLAS`.

- **G6** (`adt_enhancement` `action=badi_validation_check`, `action=custom_logic_check`, `action=custom_logic_register`, `action=custom_logic_deregister`): `badi_validation_check` posts the BAdI validation and parses checkMessage/AS status; the custom-logic actions follow the BAdI document's `badiCustomLogicCheck`/`badiCustomLogicRegistration` links, with the register/deregister writes requiring write policy and a transport. The writes were not run live.

## 8. Transport requests

### 8.1 Transport requests

| ID | Collection | Capability | Layer | 7.50 | 8.16 |
| -- | ---------- | ---------- | ----- | ---: | ---: |
| H1 | `cts/transportrequests` | Transport requests and tasks | ADT | read ADT ✅ | read ADT ✅ |
| H2 | `cts/transportrequests` | Creating a transport request, its attributes and targets | ADT+Bridge | create ADT ✅<br>read ADT ➖ / Bridge ✅ | create ADT ✅<br>read ADT ✅ |
| H3 | `cts/transportrequests` | Transport request | ADT | read ADT ✅<br>check ADT ✅ | read ADT ✅<br>check ADT ✅ |
| H4 | `cts/transportrequests` | Releasing a transport request | ADT+Bridge | release ADT ➖ / Bridge ✅<br>delete ADT ✅ | release ADT ✅<br>delete ADT ✅ |
| H5 | `cts/facets` | Transport facets | ADT | facets ADT ✅ | facets ADT ✅ |
| H6 | `cts/transportrequests` | Batch transport check, unified diff and hard release | ADT | batch ADT ✅<br>diff ADT ✅<br>release ADT ✅ | batch ADT ✅<br>diff ADT ✅<br>release ADT ✅ |
| H7 | `cts/solman` | Solution Manager integration | ADT | capabilities ADT ✅<br>check ADT ✅<br>config ADT ✅<br>approval ADT ✅ | capabilities ADT ✅<br>check ADT ✅<br>config ADT ✅<br>approval ADT ✅ |

- **H1** (`adt_transport` `action=list`, `action=get`): `list` filters by `query`, `user`, date and `requestStatus`, and `action=get` gives one request's tasks and objects. `requestStatus` takes the official values (`D` modifiable, `P` waiting for release, `O` being released, `R` released) and filters on **each row's own** status: a modifiable request may hold released tasks, which are not listed; a task under someone else's request carries `parent`, and `parentStatus` is added when that request is not in the result. When the release declares no transport search template the list is read from the organiser tree, and an empty tree or unmatched `query` reads the catalogue `E070` through the shared preview fallback (freestyle first, the DDIC entity route when 7.50's freestyle refuses the `WHERE`), so 7.50 answers instead of reporting `the data preview answered 400`.
- **H2** (`adt_transport_write` `action=create`, `adt_transport` `action=attributes_get`, `action=targets_list`, `action=projects_list`): `create` creates a request (`description`, `requestType`, `target`, `transportLayer`, `packageName`, `user`) and reads its task back, using the package's transport layer when none is given; `attributes`, `targets` and `projects` are the value helps for attributes, targets and projects. 7.50 publishes none of those templates, so the same values come from the ADT DDIC preview reading the organiser's own tables (`TMSCSYS` targets, attributes used in `E070A`, `CTSPROJECT` projects); the attribute list holds only the used ones because that release has no registry table, and the answer carries `notes` saying so. A created request must read its task back, and a failure to do so answers `E_CHECK_FAILED` and withdraws the empty request instead of reporting success. `SCTS_ADT_MSG 009` (request locked) drops this session and resends once, and the answer carries `sessionDropped`. **7.50 basis**: no resource: `cts/transportrequests` exists but 7.50 declares no attribute value help template (only `{?targets}`).
- **H3** (`adt_transport` `action=diff_get`, `action=check`): `diff_get` compares each object of the request with the current working area and answers `changed`; `check` decides whether an object needs a request (`needsRequest`, `result`, `packageOfObject`).
- **H4** (`adt_transport_write` `action=release`, `adt_transport_delete` `action=delete`): `release` releases a request (`releaseTasks` decides whether the tasks go first) and `delete` deletes one; both drop this session afterwards, otherwise the next `create` answers that the request is locked (`SCTS_ADT_MSG 009`). A task under an open request is released first when the request refuses on it (`referenced task <id> is not released`, measured on 8.16) and the answer names them under `tasksReleasedFirst`; a refusal beside a 2xx reports through `reports` and still reaches the fallbacks: `relwithignlock` for an object lock, the in-system release where the release resource is a GUI navigation. `SCTS_ADT_MSG 009` drops this session and resends once, and when the enqueue belongs to another connection the answer stays `ok: false` with the system's own sentence rather than a retry loop: the entry has to be cleared in SM12. A refused ADT release is also asked once through the in-system release, and that answer is reported as `bridgeMessage`. Measured on 8.16: the job answered `SCTS_ADT_MSG 009`, while `TRINT_RELEASE_REQUEST` named the real cause, `TP 608` with the detail `CPIC-CALL: 'ThSAPCMRCV' no data received`. The first sentence alone would send a caller looking for a lock that SM12 does not hold. The decision is taken from the T100 identity the envelope carries (`msgid`/`msgno`) and never from that sentence, which is the copy in the logon language; the number is compared without leading zeros (`9` == `009`), and `delete` reads the same identity. A request that already carries object rows cannot be deleted and has to be released. The export after a release can fail on its own: `ok: true` and `exportError` in one answer mean the request was released and the export did not finish. The 7.50 release resource only answers a SAP GUI navigation, and it answers `E_OBJECT_NOT_READY` when the bridge is off; delete works on 7.50. `action=delete` is off until the configuration turns `policy.capabilities.allowDeleteTransport` on; `action=release` needs `allowReleaseTransport`. **7.50 basis**: no resource: 7.50 has no release template, so a release answers the SAP GUI navigation `/sap/bc/adt/vit/tm/releasejobs/...?tmNavigationId=...`, and its discovery declares no `tm/*` collection at all.

- **H5** (`adt_transport` `action=facets`): `facets` reads the CTS facets from the discovery `cts/facets` resource (official coreFacets fallback) and parses the facets document. Measured: `facets` answered on both releases. The request `objectkeys` action was removed after both measured releases failed to serve it usefully (8.16 answered 400 `I::000`; 7.50 answered an empty/truncated document).
- **H6** (`adt_transport` `action=check` `objects`, `action=diff_get`; hard release fields): `check` accepts `checkObjects` and returns per-object verdicts with `okCount`/`recordingCount`; `diff_get` outputs `unifiedDiff`/`hunks` with `cursor`/`pageSize` and real byte clipping; the release action carries `worklistId`, `releaseTimestamp` and `releaseObjLock`. Measured in N19: the batch check answered on 8.16 (single check on both in H3); the unified diff, paging and hard-release request were not run and no request was created or released.
- **H7** (`adt_transport` `action=solman_capabilities_get`, `action=solman_check_run`, `action=solman_config_get`, `adt_transport_write` `action=solman_approval_request`): checks the Solution Manager capabilities, posts `cts.solman.checkobjects.v1+xml` for the object check and parses conflicts/issues/approvable objects, reads the feature configurations, and posts `cts.solman.approvals.v1+xml` after write-policy and transport checks. Measured: `solman_capabilities_get` answered on both releases; the other three were not run live.

## 9. Quality

### 9.1 ABAP Test Cockpit

| ID | Collection | Capability | Layer | 7.50 | 8.16 |
| -- | ---------- | ---------- | ----- | ---: | ---: |
| I1 | `atc/worklists` | ABAP Test Cockpit | ADT | run ADT ✅<br>read ADT ✅ | run ADT ✅<br>read ADT ✅ |
| I2 | `atc/autoqf/worklist` | ATC quick fixes | ADT | read ADT ➖ | read ADT ✅ |
| I3 | `quickfixes/evaluation` | Persistent quick fixes | ADT | read ADT ✅ | read ADT ✅ |

- **I1** (`adt_atc` `action=run`, `action=result_get`, `action=finding_get`, `action=variants_list`): `run` executes a check variant (`objects`, `checkVariant`), `result` gives priority counts, `finding` gives one finding, `quickfixes` asks which findings can be fixed automatically and `variants_list` lists the variants; the verdict is read from `checkId`/`messageId`. Measured: `variants_list` answers 191 variants on 7.50 and 221 on 8.16, each with `total` beside the page of names it returns. A run's `aggregates` are only taken from a result whose `title` names one of the objects the call checked: the user's result list is a history, and taking its newest row made a run answer another object's aggregate (measured on 8.16).
- **I2** (`adt_atc` `action=quickfixes_list`): for a check that offers no automatic fix, `autoQuickfixProposal` answers an empty document (every `quickfixFlags` of the finding is false), which is a normal answer; a proposal document is answered by `checkMessages` (the check messages) and `selections` (`id`, `title`, the `findingUri` of the owning finding), with the raw document in `raw`; 7.50 answers 404 on that collection (`E_CAPABILITY_MISSING`).
`findings` is required for `quickfixes_list` and declares `minItems: 1`: a proposal needs a finding, so an
empty list is refused before anything is sent rather than after a round trip. **7.50 basis**: no resource: the 7.50 discovery declares no `atc/autoqf/worklist` (ATC itself has `atc/runs`, `atc/results` and `atc/worklists`, the quick fix worklist does not exist).
- **I3** (`adt_atc` `action=quickfix_get`, `action=quickfix_apply`): `quickfix_get` asks which quick fixes this client offers on an object and requires `markerIds` (the finding's `quickfixInfo`) and `markerUri` (the finding's `location`, with `#start=line,col`, from which the server builds its scan result; a missing one is refused with `OBJECTS_OBJREF_NOT_ASSIGNED`); each candidate answers its own `uri`, `type`, `name`, `description`, an optional `userContent` and the `affectedObjects`; `markerIdIsFilter` defaults to `false`, `filter` is a server-side text filter and `maxResults` truncates the list. `quickfix_apply` asks for a proposal with a candidate's `uri`, the same source and the same `markerUri` and answers `deltas` (each with a `uri` carrying `#start=...;end=...`, a `type`, a `name` and the new `content`) and `messages`; neither action writes any object. Measured on 7.50 with `ZDEMO_QF1`, one `SELECT *` and one finding from the `PERFORMANCE_DB` variant. `quickfixes/evaluation` accepted the evaluation document (`documentAccepted: true`) and produced no candidate for the finding (`count: 0`). The batch proposal endpoint answered 404 "no suitable resource found" for the same finding. That 404 reports that no proposal exists, not that a resource is missing, so `quickfix_apply` has nothing to write there.

### 9.2 ABAP Unit and coverage

| ID | Collection | Capability | Layer | 7.50 | 8.16 |
| -- | ---------- | ---------- | ----- | ---: | ---: |
| I4 | `abapunit/testruns` | ABAP Unit | ADT | run ADT ✅ | run ADT ✅ |
| I5 | `abapunit/testruns` | Statement coverage of an ABAP Unit run | ADT | coverage ADT ✅ | coverage ADT ✅ |

- **I4** (`adt_quality` `action=unit_run`): runs tests and answers `methods`/`passed`/`failed` with the assertion values and the source lines; `riskLevels` selects the risk levels and `objects` runs several at once, each entry carrying its own type; a call that names its work in `objects` needs no top-level `type`, one that uses `name` needs both. An accepted run that selected nothing is `empty: true` with a `note` that names the three measured causes (no `testclasses` include, no local class declared `FOR TESTING`, every test outside `riskLevels`), not a failure. Measured on 7.50: the run is accepted and answers `empty: true`. The cause there is the system setting, not the include: the same class with an active `testclasses` include still selects no test, while `coverage_run` answers "Execution of unit tests is prohibited by the system settings". A class receives its `testclasses` include only at creation (`adt_object_create` `testClasses: true`), and an include that is written but not activated is a second measured cause. On 8.16 the client setup answers `clientMaxRiskLevel: harmless`, and the note states that dangerous and critical tests were skipped.
- **I5** (`adt_quality` `action=coverage_run`): runs the same tests and takes the measurements, answering statement, branch and procedure counters per include; `statements.executed`/`total` and `statementCoverage` are the headline. When execution is switched off on the release, the collection still answers a measurement. Measured on 7.50: `alerts` carries "Execution of unit tests is prohibited by the system settings", and every counter is `executed: 0` (5,428 statements, 2,165 branches and 155 procedures of the bridge class). That is a real coverage document of a run that executed nothing, not a missing feature.

### 9.3 Cleanup and formatting

| ID | Collection | Capability | Layer | 7.50 | 8.16 |
| -- | ---------- | ---------- | ----- | ---: | ---: |
| I6 | `abapsource/cleanup/source` | ABAP source cleanup | ADT | cleanup ADT ✅ | cleanup ADT ✅ |
| I7 | `abapsource/prettyprinter` | ABAP pretty printer on source | ADT | format ADT ✅ | format ADT ✅ |

- **I6** (`adt_quality` `action=cleanup_run`): reads the working area (the draft when an inactive draft exists) and removes the unused variables of the source (statically declared ones; an inline `DATA(...)` is not one of them); on `changed: true` the line counts go into `inputLines`/`outputLines`, and `readFrom` says which version was read. Nothing is stored (`note` points at `adt_object_write` to write it back). Measured on the 12.5 k-line bridge class: 7.50 answers `changed: false` (it found nothing to remove) and 8.16 `changed: true`, in about five seconds on either release, with `readFrom: workingArea` when a draft is there.
- **I7** (`adt_format`): returns the formatted source from `/sap/bc/adt/abapsource/prettyprinter`; the verdict is that the service really answered a formatted result (`changed: true`), while line breaks and case style differ per release and `outputLines` is the number of lines answered. `type` + `name` formats an object's stored **active** source (`path` names what was read), `source` formats the text the caller holds, and `sourceFile` is refused because the server cannot read the caller's disk. `maxBytes` has a floor of 1,000: a smaller value is refused before the request, and an answer that hit the ceiling carries `nextAction` with the size the whole result needs. Measured on both releases with the 12.5 k-line bridge class: `changed: true`, about 12,550 lines back; the same class came back with upper-case keywords on 7.50 and lower-case ones on 8.16, which is the pretty printer's own setting and not a difference in the service.

## 10. Runtime diagnostics

### 10.1 Dumps

| ID | Collection | Capability | Layer | 7.50 | 8.16 |
| -- | ---------- | ---------- | ----- | ---: | ---: |
| J1 | `runtime/traces/abaptraces` | Short dump (ST22) | ADT+Bridge | read ADT ✅ / Bridge ✅ | read ADT ✅ |

- **J1** (`adt_dump` `action=list`, `action=get`): `list` gives dumps (`user`, `error`, `program`, `maxResults`) and `get` gives the kind, the program and the failing position; `list` reads the Atom feed of `/runtime/dumps`, a single document exists only on 8.16, and 7.50 reads the same kind of information through a SNAP helper. The feed answers one page per call. `from` and `to` are the feed's own paging bounds, and the answer carries `page` (`first` or `complete`) with `nextTo`, the `to` of the next page. `total` counts that page and not the whole table, `to` is inclusive, and the boundary row appears again as the first row of the next page. Measured: 7.50 answers `TIME_OUT` and `SAPSQL_DATA_LOSS` dumps, 8.16 three dumps of kind `GEN_COMPILE_TASK_FAILED` with their `published` timestamps.

### 10.2 Traces

| ID | Collection | Capability | Layer | 7.50 | 8.16 |
| -- | ---------- | ---------- | ----- | ---: | ---: |
| J2 | `runtime/traces/abaptraces` | ABAP trace (ST12) | ADT | read ADT ✅ | read ADT ✅ |

- **J2** (`adt_trace` `action=list`, `action=hitlist_get`): `list` gives the trace files (`user`, `maxResults`) and `hitlist` ranks calls, methods and their share by `gross`, `net`, `procedural` or `count`. Measured: `list` answers `total` beside the page (8 on 8.16, 3 of which it returns) and each row carries `abapMs`, `databaseMs` and the `hitList` uri the second action reads.

### 10.3 Dynamic logpoints (DLP)

| ID | Collection | Capability | Layer | 7.50 | 8.16 |
| -- | ---------- | ---------- | ----- | ---: | ---: |
| J3 | `dlp/logpoints` | Dynamic logpoint (DLP) | ADT | read ADT ➖<br>write ADT ➖<br>logs ADT ➖ | read ADT ✅<br>write ADT ✅<br>logs ADT ✅ |

- **J3** (`adt_logpoint` `action=list`, `action=get`, `action=check`, `action=servers_list`, `action=logs_list`, `action=logs_get`; `adt_logpoint_write` `action=create`, `action=update`, `action=deactivate`, `action=logs_reset`; `adt_logpoint_delete` `action=delete`, `action=logs_delete`): `list` reads the logpoints the client holds (`adtUri`, `user`, `usageType`, `forceRtmUpdate` filter it, and without a filter it reads the full document), `get` reads one document with its ETag and `check` asks whether a source position accepts a logpoint; `create` reads the created logpoint back from the `Location` it answered. `update` reads, changes, writes and reads back; `delete` confirms 404; `deactivate` writes `activation@state` as `D`, as the official client does; `servers_list` makes the application servers refresh their log buffer. `create` fills the official defaults (`retentionTimeInDays=7`, `rollareaCounter=100`, usage code `D`) and an `activate: true` activation defaults `activeUntil` to one day ahead; `expiresAt` maps to `activation@activeUntil`, never to `definition@expiresAt`, because sending the latter on create answers a server `Comparison error` (measured on 8.16). `logs_list`/`logs_get` read the recorded log keys and fields when the logpoint publishes its `http://www.sap.com/adt/relations/dlp/logkeys` link; a fresh inactive or never-triggered logpoint carries no such link and is refused with `E_NOT_ADVERTISED` (measured). `logs_reset` creates a new logpoint and deletes the old one (measured on 8.16); `logs_delete` removes the recorded logs after repeating the logpoint name. The contract comes from `logpoint.xsd` and `IAdtLogpointService` of `com.sap.adt.logpoint`: namespace `.../categories/dynamiclogpoints`, media types `dlp.logpoint+xml`, `dlp.logpointlist+xml`, `dlp.logpointlistfull+xml`, `dlp.locationcheck+xml` and `dlp.logservers+xml`. 7.50 publishes no `/sap/bc/adt/dlp` collection at all, so every action needs a release that publishes it; `list` and `get` answer `E_NOT_ADVERTISED` there. Recorded logs are modelled through `logs_list`, `logs_get` and `logs_delete`; live verification on 8.16 exercised create/update/deactivate/logs_reset/delete and list/get. `logs_list`/`logs_get` need the `http://www.sap.com/adt/relations/dlp/logkeys` link the document publishes, which a fresh inactive or never-triggered logpoint does not carry: the call answers `E_NOT_ADVERTISED` and sends nothing (measured). Measured: a client that never created a logpoint answers `count: 0` on 8.16 through ADT with `via: adt`; 7.50 answers `E_NOT_ADVERTISED` because the release publishes no DLP collection. **7.50 basis**: no resource: the 7.50 discovery declares no `dlp/logpoints`.

### 10.4 Application logs

| ID | Collection | Capability | Layer | 7.50 | 8.16 |
| -- | ---------- | ---------- | ----- | ---: | ---: |
| J4 | `datapreview` | Application log (SLG1) | ADT+Bridge | objects ADT ✅<br>logs ADT ✅<br>messages ADT ➖ / Bridge ✅ | objects ADT ✅<br>logs ADT ✅<br>messages ADT ➖ / Bridge ✅ |

- **J4** (`adt_application_log` `action=logs_list`, `action=messages_list`, `action=objects_list`): `objects_list` reads the SLG0 catalogue as two plain tables (`BALOBJ` objects, `BALSUB` subobjects) through the DDIC preview route, so a pattern is applied by the server; 8.16 answers five catalogue rows, 7.50 the same list. `logs_list` reads the header table `BALHDR` over the freestyle preview where the release serves it and otherwise over the ADT DDIC preview (`ddic-statement`), sorting the fetched rows by date/time and applying `maxResults` here; `messages_list` reads one log's messages through the released log API (`BAL_DB_LOAD`, then `BAL_LOG_READ` with `i_read_texts = abap_true`) in the `BUSINESSLOG.MESSAGES` module, because `BALDAT` is a cluster table that SQL and the preview cannot open. The filters are `object`, `subobject`, `externalNumber`, `user`, `fromDate`, `toDate`, `onlyWithErrors` and `maxResults`, and `logHandle` names the log whose messages are read. All three actions require `data_preview`.

## 11. Data

### 11.1 Data preview

| ID | Collection | Capability | Layer | 7.50 | 8.16 |
| -- | ---------- | ---------- | ----- | ---: | ---: |
| K1 | `datapreview` | Data preview | ADT | read ADT ✅<br>colmetadata ADT ✅<br>colcount ADT ➖<br>associations ADT ✅ | read ADT ✅<br>colmetadata ADT ✅<br>colcount ADT ✅<br>associations ADT ✅ |
| K2 | `datapreview/freestyle` | Free-form data preview | ADT | read ADT ✅ | read ADT ✅ |
| K3 | `datapreview` | Previewing CDS view data by DDL source name | ADT | read ADT ✅ | read ADT ✅ |

- **K1** (`adt_data_preview`): with `source=ddic` it answers columns and rows by entity name through `POST /datapreview/ddic` with `SELECT * FROM <entity>` in the request body even when the discovery publishes the `metadata` template; a plain GET of that template answers `400 table/view not found` with a blank entity on both releases (measured), matching the official `DPQueryExecutor`, which always POSTs the query. `rowNumber` is the caller's ceiling, the service answers one row more and the server truncates the rows to the ceiling. The extra actions `colmetadata`, `colcount` and `associations` use the discovery relation templates; measured on 8.16, `colmetadata`/`colcount`/`associations` answer, and on 7.50 `colmetadata`/`associations` answer while `colcount` is refused by that release with its name-validation message (`名称只能由字符 ...`, also measured on `T000`).<br>With `filter` the call takes the free-form route, and the statement is `SELECT <columns> FROM <entity> WHERE <filter>`. A refusal from the freestyle route is retried on `POST /datapreview/ddic` with the same complete `SELECT` in the body (measured on 7.50, where freestyle serves only aggregating statements); that fallback answers `route: ddic-statement` with a note, and the original freestyle refusal travels back only when the retry is refused too. Naming `columns` without a filter stays on the entity route: the answer is projected to those columns here, and a missing column is refused with the entity's columns. An answer that needed a repair carries `rewritten` and `note`, and the composed statement under `statement`. When the answer carries them, `totalRows` and `queryExecutionTime` are returned as the service reported them; `rowNumber` caps returned rows, not rows scanned. Every preview request uses `preview.timeoutMs` (default 120 s). `source=cds` reads the same row document by DDL source name.
- **K2** (`adt_data_sql`): executes one read-only `SELECT`; a write statement is refused by `policy.sqlKeywords` before the request. The statement is normalised first: a trailing `;`, the caller's own `INTO` target and an `UP TO n ROWS` are removed before it is sent, and the number becomes the effective cap. A statement that writes `TOP n` (also `TOP (n)` and `SELECT DISTINCT TOP n`) is refused before any request with `E_ARGUMENTS`: ABAP Open SQL has no `TOP`, and the row cap is the `rowNumber` argument, which the refusal names. The answer carries `rewritten` (the repairs applied, in order: `semicolon`, `into`, `up-to`, `paren`, `select-list`, `select-list-entity`) and a `note` that says what changed; neither appears when the statement that travelled is the one that was sent. When more than one candidate was tried it carries `attempts` (candidate and status) and `rowNumber` is the cap actually used; a statement that release cannot run at all (an aggregate, `WITH`, or one wider than the line it embeds) is answered with `E_SQL_UNSUPPORTED`. Statement length, column names and bracket style are covered in chapter 14. A bare `SELECT <columns> FROM <entity>` (nothing after the entity; `*` allowed) travels through `POST /datapreview/ddic` as `route: ddic`: that route executes plain SQL on every release, including 7.50 where freestyle only executes `GROUP BY`, and its answer is projected to the requested columns here with the same dictionary select-list repair. A statement with a clause goes to freestyle: measured, 8.16 answers it unchanged (`route: freestyle`, no `rewritten`) and honours `rowNumber` (`UP TO n ROWS` in the `executedQuery`); when freestyle refuses a statement that names one entity, the same read-only `SELECT` is retried on `POST /datapreview/ddic` (`route: ddic-statement`, with a note). If that retry is refused too, the two refusals travel together - the DDIC route's sentence first, the freestyle sentence after it - except that a select-list name the dictionary already proved missing (`X is not a column of <entity>`, carried as `details.unknown` beside `details.columns`) and this client's own refusals (a statement wider than the preview line) stay as they are: measured on 7.50, a `WHERE` statement is refused by freestyle with the release's name-character sentence, which names no column, so it must not outrank a missing column or the DDIC refusal. A refusal that names a column the entity does not have carries `details.suggestions`: the three nearest columns per name, each with its DDIC description, and the message names the nearest one. A column the dictionary matches to 80% or better is corrected in the statement itself (also in a `WHERE` clause) and the statement runs again: `rewritten` carries `column` and the note names the pair. Below that the refusal carries `details.retrySql`, the statement with the nearest column written in, so the caller sends it as it is.
- **K3** (`adt_data_preview` `source=cds`): reads a DDL source through `POST /datapreview/cds` (parameter `ddlSourceName`) and answers columns and rows, with the route field `route: cds`.

## 12. Bridge (RFC)

### 12.1 Classic screens (dynpro)

| ID | Collection | Capability | Layer | 7.50 | 8.16 |
| -- | ---------- | ---------- | ----- | ---: | ---: |
| L1 | `features/bridge/dispatch` | Classic screen (dynpro) | Bridge | read ADT ➖ / Bridge ✅<br>create ADT ➖ / Bridge ✅<br>update ADT ➖ / Bridge ✅<br>delete ADT ➖ / Bridge ✅ | read ADT ➖ / Bridge ✅<br>create ADT ➖ / Bridge ✅<br>update ADT ➖ / Bridge ✅<br>delete ADT ➖ / Bridge ✅ |

- **L1** (`adt_screen` `action=list`, `action=read`, `adt_screen_write` `action=create`, `action=update`, `adt_screen_delete` `action=delete`): reading and writing classic screens: `create` builds a screen on a program (number, type, size, fields and flow logic) and reads it back; `read` gives fields and flow logic; `update` reads the current state and writes the whole screen from the fields, flow, size and description the caller gives, keeping the current value of anything omitted; `delete` deletes a screen and `list` gives the remaining ones. A field's `type` is the painter's own kind, the domain `SCRNTYPE`: `TEXT`, `TEMPLATE`, `RADIO`, `CHECK`, `FRAME`, `FRAME_TMPL`, `PUSH`, `PUSH_TMPL`, `INFOBUTTON` and `OKCODE`. Any other value is refused before the request, with those ten names, because the painter answers `XI 111` and subrc 6 and names only the value it disliked; measured on 7.50 with `INPUT`. A row of kind `OKCODE` is dropped: the painter writes its own ok-code field, and `action=read` reports that field nameless, so a model that travelled through `read` still round-trips. `create` and `update` activate at once when they succeed; an inactive screen stays in the inactive list and can be activated on its own with `adt_object_activate type=DYNP` (given as `program/0100`). On 7.50 even the screen list needs the in-system API, and the whole row is unavailable when the bridge is off; on 8.16 the list comes from the data preview while reading, writing, creating and deleting use the in-system API (`service-inactive`). **No action takes a `transportRequest`**: a dynpro is transported with its program, so the program's request carries it. Measured on both releases: a screen with a TEXT, a TEMPLATE and a PUSH field is created, read back with four rows (the painter's ok-code row is the fourth), renamed by an `update` that mentions only the description, listed and deleted in under a second per call. A write answers `version`, the system's own `VERSION` facet (`ACTIVE` or `INACTIVE`). It is read from `/sap/bc/adt/repository/informationsystem/objectproperties/values{?uri}` where the release serves it (8.16), and from `/sap/bc/adt/activation/inactiveobjects` where it does not (7.50). The answer also carries `inactive`, with a `nextAction` when the object is not active. A screen write answered `version: ACTIVE` on both releases, because `RPY_DYNPRO_INSERT` activates the dynpro itself.

### 12.2 GUI statuses and titles (CUA)

| ID | Collection | Capability | Layer | 7.50 | 8.16 |
| -- | ---------- | ---------- | ----- | ---: | ---: |
| L2 | `features/bridge/dispatch` | GUI status (CUA) | Bridge | read ADT ➖ / Bridge ✅<br>create ADT ➖ / Bridge ✅<br>update ADT ➖ / Bridge ✅<br>copy ADT ➖ / Bridge ✅<br>delete ADT ➖ / Bridge ✅ | read ADT ➖ / Bridge ✅<br>create ADT ➖ / Bridge ✅<br>update ADT ➖ / Bridge ✅<br>copy ADT ➖ / Bridge ✅<br>delete ADT ➖ / Bridge ✅ |
| L3 | `features/bridge/dispatch` | GUI title (CUA) | Bridge | read ADT ➖ / Bridge ✅<br>create ADT ➖ / Bridge ✅<br>update ADT ➖ / Bridge ✅<br>delete ADT ➖ / Bridge ✅ | read ADT ➖ / Bridge ✅<br>create ADT ➖ / Bridge ✅<br>update ADT ➖ / Bridge ✅<br>delete ADT ➖ / Bridge ✅ |

- **L2** (`adt_gui_status` `action=list`, `action=read`, `action=function_read`, `adt_gui_status_write` `action=create`, `action=update`, `action=copy`, `adt_gui_status_delete` `action=delete`, `action=function_delete`): reading, writing, copying and deleting GUI statuses: `list` and `read` give the description, the modal flag and the function codes; `function_read` follows one function code through every row that carries it (assignment, toolbar node, hotkey, texts) and `function_delete` removes that chain; `create`, `update` and `delete` change the whole CUA and activate it; `update` keeps the current description and modal flag for anything omitted and `removeFunctions` removes function codes; `copy` copies a status inside one program or into another and can add function codes; `status` names the source status and `targetStatus` the name the copy takes (`program` is the program that receives it). **What a copy means, measured on both releases.** Inside one program a copy **adds** a status to the document that is already there and leaves every other status alone. S1 to S2 to S3 gives three statuses, each with its own assignments, and all three share the source's toolbar and function-key documents as SE41 does; into another program the whole document travels, because the toolbar rows, functions and assignments the status uses have to exist there too, and whatever the target held is replaced. A same-name copy inside one program is refused (`a copy inside one program needs a targetStatus of its own`), and so is a whole-document copy onto itself. A status the source does not carry answers subrc 9, `the source carries no GUI status of that name`, rather than a success that wrote nothing. Every write answers `version` (the system's `VERSION` facet, `ACTIVE` or `INACTIVE`) and `inactive`. Measured on both releases, a status write leaves the program **`INACTIVE`**: the CUA is stored and its load generated, and the program still has to be activated with `adt_object_activate type=PROG` before the runtime draws it. Reads do not ask the system, so they cost no second round trip. For `create` and `update`, `counts.buttons` is the number of toolbar buttons and `readBack.appToolbar` gives each button's position, function code and text number. `adt_object_activate type=CUAD` (given a program name) activates on its own. Both releases use the in-system API (CUA read and write) and answer `E_CAPABILITY_DISABLED` (`service-inactive`) when the bridge is off. **Basis**: no ADT resource: a GUI status has no ADT collection on any release, so this is a Bridge row and is not part of the ADT measurement.
- **L3** (`adt_gui_title` `action=list`, `action=read`, `adt_gui_title_write` `action=create`, `action=update`, `adt_gui_title_delete` `action=delete`): reading and writing GUI titles: `list` and `read` give the title code and text, and `create`, `update` and `delete` share the CUA read-write module of the statuses; `update` keeps the current text when none is given. A title lives in the CUA document beside the statuses and is activated the same way through `WORKBENCH.ACTIVATE` (`adt_object_activate type=CUAD`). Measured on both releases: `create` writes the title, `read` returns code and text, and `delete` removes it; a title that is not there answers subrc 4 with `the GUI title does not exist`, which is a clean answer rather than an error. Both releases use the in-system API (CUA read and write) and answer `E_CAPABILITY_DISABLED` (`service-inactive`) when the bridge is off. **Basis**: no ADT resource: a GUI title has no ADT collection on any release, so this is a Bridge row and is not part of the ADT measurement.

### 12.3 SmartForm

| ID | Collection | Capability | Layer | 7.50 | 8.16 |
| -- | ---------- | ---------- | ----- | ---: | ---: |
| L4 | `features/bridge/dispatch` | SmartForm | Bridge | read ADT ➖ / Bridge ✅<br>save ADT ➖ / Bridge ✅<br>activate ADT ➖ / Bridge ✅<br>delete ADT ➖ / Bridge ✅ | read ADT ➖ / Bridge ✅<br>save ADT ➖ / Bridge ✅<br>activate ADT ➖ / Bridge ✅<br>delete ADT ➖ / Bridge ✅ |
| L5 | `features/bridge/dispatch` | Smart Style | Bridge | read ADT ➖ / Bridge ✅<br>save ADT ➖ / Bridge ✅<br>activate ADT ➖ / Bridge ✅<br>delete ADT ➖ / Bridge ✅ | read ADT ➖ / Bridge ✅<br>save ADT ➖ / Bridge ✅<br>activate ADT ➖ / Bridge ✅<br>delete ADT ➖ / Bridge ✅ |

- **L4** (`adt_smartform` `action=function_module_get`, `action=xml_get`, `adt_smartform_write` `action=activate`, `action=save`, `adt_smartform_delete` `action=delete`; `adt_object_activate` `type=SSFO`): `function_module_get` gives the print function module name, and `xml_get` fetches the Form Builder XML, paged by `start` and `maxChars`. `save` builds a `$TMP` form from XML (`overwrite`, `activate`), `activate` generates the print function module on its own, and `delete` removes the form with its directory entry. `xml_get` answers the document the Form Builder holds, byte for byte. A text line carries its ITF markup in `STXFTXT-TDLINE` as it stands (`<H>Sales Reporting</>`, measured on `/BEV4/PL_ANSCHR`), so the document is not XML well-formed, and `save` escapes the content of every `TDLINE` before it parses. A save that parsed the document as it came was refused by `CL_IXML` with `unexpected symbol: '>'`. `save` records the **session's** language as the master language (`endpoint.language` resolved by the system: a `sap-language: ZH` session stores `MASTERLANG = '1'`), read once at entry because `xml_upload` switches the text environment to the document's; the answer reports `sessionLanguage` and `masterLanguage` so the two can be checked against each other. A form that is not there is a refusal, not an empty document. The read answers a document either way, with `xmlSubrc` 2 and `fmSubrc` 1 in its fields (measured on 7.50), and both actions turn that into `reading SmartForm … failed (xmlSubrc 2): the form does not exist on …, or the user cannot read it`. A form has no ADT activation resource: `adt_object_activate type=SSFO` and `action=activate` are the same thing, and a form stored inactive has no activatable version, which the answer says. `adt_object_read type=SSFO` answers the XML document and `adt_object_delete type=SSFO` equals `action=delete`. Both releases use the in-system API (SmartForm read and write) and answer `E_CAPABILITY_DISABLED` (`service-inactive`) when the bridge is off.
- **L5** (`adt_smartform` `action=style_get`, `adt_smartform_write` `action=style_save`, `action=style_activate`, `adt_smartform_delete` `action=style_delete`): reading and writing styles: `style_get` gives the asXML of the four tables (header, paragraphs, strings and tab stops); `style_save` parses the same XML and writes it (inactive by default, `activate: true` activates after the write, and only `overwrite: true` replaces an existing `$TMP` style); `style_activate` activates an existing inactive style on its own; `style_delete` deletes the style and withdraws its directory entry. Both releases use the in-system API (Smart Style read and write) and answer `E_CAPABILITY_DISABLED` (`service-inactive`) when the bridge is off. **Basis**: no ADT resource: Smart Style has no ADT collection on any release, so this is a Bridge row and is not part of the ADT measurement.

### 12.4 Transaction codes (SE93)

| ID | Collection | Capability | Layer | 7.50 | 8.16 |
| -- | ---------- | ---------- | ----- | ---: | ---: |
| L6 | `features/bridge/dispatch` | Transaction code | Bridge | read ADT ➖ / Bridge ✅<br>create ADT ➖ / Bridge ✅<br>update ADT ➖ / Bridge ✅<br>delete ADT ➖ / Bridge ✅ | read ADT ➖ / Bridge ✅<br>create ADT ➖ / Bridge ✅<br>update ADT ➖ / Bridge ✅<br>delete ADT ➖ / Bridge ✅ |

- **L6** (`adt_transaction` `action=list`, `action=read`, `adt_transaction_write` `action=create`, `action=update`, `adt_transaction_delete` `action=delete`): parameters are `transaction`, `description`, `transactionType` (`R` report, `D` dialog, `P` parameter), `program`, `screen`, `calledTransaction`, `packageName`, `transportRequest`, `query` and `maxResults`. `list` gives the codes and texts by `query`; `read` gives type, program, screen, text and package; `create` and `update` build the three transaction kinds and keep the current program, screen, type, text and package for anything omitted. The current row is read before an update, because the module writes its own defaults (`$TMP`) for an omitted package, and a first measurement moved a code out of its package that way; `delete` deletes and answers idempotent success when the code does not exist, and `adt_object_delete type=TRAN` takes the same delete. A `$TMP` write or delete needs no request, any other package needs `transportRequest`, and the answer carries `transportIgnored` when no number was given. Measured on both releases: `create` writes `ZL1` as a report transaction, `read` returns type, program, screen and text, `update` that names only the description keeps the type and the program (the read-back shows the new text), and `delete` removes it. A write answers `version` (`ACTIVE`/`INACTIVE`, the system's `VERSION` facet where the release serves it and the inactive list otherwise); measured `ACTIVE` on both releases, because the module activates the code itself. Both releases use the in-system API (transaction read and write) and answer `E_CAPABILITY_DISABLED` (`service-inactive`) when the bridge is off. **Basis**: no ADT resource: a transaction code has no ADT collection on any release, so this is a Bridge row and is not part of the ADT measurement.

### 12.5 SMW0 MIME objects

| ID | Collection | Capability | Layer | 7.50 | 8.16 |
| -- | ---------- | ---------- | ----- | ---: | ---: |
| L7 | `features/bridge/dispatch` | SMW0 MIME object (`W3MI`) | Bridge | read ADT ➖ / Bridge ✅<br>update ADT ➖ / Bridge ✅<br>delete ADT ➖ / Bridge ✅ | read ADT ➖ / Bridge ✅<br>update ADT ➖ / Bridge ✅<br>delete ADT ➖ / Bridge ✅ |

- **L7** (`adt_smw0` `action=info`, `action=download`; `adt_smw0_write` `action=upload`; `adt_smw0_delete` `action=delete`): SMW0 MIME objects with `RELID` fixed to `MI`: `info` returns `objid`, `relid`, `filesize`, `mimetype`, `filename`, `extension`, `text`, `devclass` and `version`; `download` returns the raw bytes as base64 chunks or writes them to `localPath`; `upload` creates or replaces content and metadata from `contentBase64`, `contentChunks` or `localPath`, defaulting `filename` to `objid`, `packageName` to the existing package or `$TMP`, and requiring `transportRequest` for a transportable package; `delete` requires `confirm` equal to the `objid`. Any `relid` other than `MI` is refused before the bridge call. Policy write gates, `writeObjects`/`writePackages`, `requireConfirm` and the transport guard apply to writes. `delete` removes content and parameters; for a transportable object the `TADIR` row and `E071` entry remain until the request is released (SAP standard), and the answer says so. Measured on both releases via the bridge: metadata matches, download bytes equal the uploaded bytes, and upload/update/delete round-trip; there is no ADT resource for SMW0 MIME objects, so this is a Bridge row and is not part of the ADT measurement. `upload` books the object in the transport request **before** it writes the content: the booking is the step the organiser can refuse (another task holds the object), and a refusal after the content write left the new content stored while the answer said the upload failed (measured on 8.17: an SMW0 object had its content replaced and the booking refused, because the object sat in someone else's task). The tools answer `E_CAPABILITY_DISABLED` (`service-inactive`) when the bridge is off.

## 13. ABAP Cloud

### 13.1 ABAP Cloud contract

| ID | Collection | Capability | Layer | 7.50 | 8.16 |
| -- | ---------- | ---------- | ----- | ---: | ---: |
| M1 | `apireleases` | ABAP Cloud readiness and API release contract | ADT+Bridge | read ADT ➖ / Bridge ✅ | read ADT ✅ |

- **M1** (`adt_cloud` `action=readiness_get`, `action=state_get`): `readiness` answers whether an object can be used in the Cloud (`type`, `name`, `runAtc`) with the blocking findings, and `state` gives the CRUD and `supportedcontracts` of the API release contract; 7.50 has no API release service and `state` falls back to the classification. Measured on 8.16: the contract table answers 200 with 58 contracts and every C2 object of the system; on 7.50 it answers 404 with a note saying the system does not expose API release management, so `contractCount` is 0 and `object.via` is `classification`; the object's `releaseState` is then a classification value, not a contract. **7.50 basis**: no resource: the 7.50 discovery declares no `apireleases`.

## 14. Topic: preview statement rules and rewriting

`adt_data_sql` and the `filter` route of `adt_data_preview` both try `/sap/bc/adt/datapreview/freestyle` first.
What may reach that endpoint is decided once, before the request; a freestyle refusal is retried as one
complete `SELECT` on `POST /datapreview/ddic`; what the release does with either is the rest of the chapter.

### 14.1 Backend differences

- The entity route (`POST /datapreview/ddic`) takes an entity name and executes plain SQL; the client
  always sends a complete statement in the body. The official `DPQueryExecutor` always POSTs its
  query, and a GET of the template answers `400 table/view not found` with a blank entity on both
  releases (measured); `adt_data_preview` without `filter` sends `SELECT * FROM <entity>` for the
  first rows of a table or view, and `adt_data_sql` uses the same route for a bare
  `SELECT <columns> FROM <entity>`, projecting the requested columns here (with the same select-list
  dictionary repair). The complete-`SELECT` body is also the fallback for a freestyle refusal and
  answers `route: ddic-statement`; the 255-character freestyle line limit is the freestyle route's,
  not this one's.
- The freestyle route takes one statement. Some releases serve it with the Web Dynpro data preview,
  which executes only aggregating statements whose select list is made of field names, and which
  **ends the statement at a line break**; measured on 7.50, `OBJ_NAME` + break + `LIKE` arrives as
  `OBJ_NAMELIKE`, and a body of two lines answers with the second line's syntax. abap-atlas does not
  rewrite a statement for that backend: a bare `SELECT` goes through the entity route instead, and a
  statement with a clause is retried as one complete `SELECT` on that same entity route. A statement
  there is one line of at most 255 characters (`ABAP_MAX_CHAR_COUNT`), and a longer one cannot run at
  all: it is answered as `E_SQL_UNSUPPORTED`, not as a parse error.
- `rowNumber` is a ceiling: the service answers one row more, and the answer is cut to the ceiling.

### 14.2 Rules the client applies

`assertReadOnlySelect` runs before anything is sent. `details.gate` is `abap-atlas:sql`, and
`details.rule` names the rule that refused:

| `rule` | Refused when |
| --- | --- |
| `empty` | no code is left once literals and comments are stripped |
| `single-statement` | `;` appears anywhere except as the last thing in the statement (a trailing one is removed first) |
| `sqlKeywords` | a DML/DDL word the system does not enable appears as a whole word |
| `preview-write` | the same word appears on the preview route, which no configuration enables |
| `statement-shape` | the first word is neither `SELECT` nor `WITH`, nor an enabled DML/DDL verb |
| `order-desc` | `ORDER BY ... DESC`, which the preview parser rejects while pointing at the end of the statement |
| `table-alias` | `FROM` or `JOIN` gives a table an alias, which the gateway answers with "only one SELECT statement is allowed" |

Matching is literal-aware and word-bounded, so `SELECT ';' FROM T000` and a column named `created`
pass, while `delete_flag` is not read as a verb. A refusal names the rule, the word or fragment that
triggered it, and says that nothing was sent.

### 14.3 Boundaries

A statement is rewritten only where the rewrite is provable. Otherwise it travels as written, or it is
refused. The cheapest and most faithful repair runs first, and a candidate the release accepts ends
the search.

| Rewrite | Applies when |
| --- | --- |
| `semicolon` | one trailing `;` (with blanks or comments after it). A `;` anywhere else still trips `single-statement` |
| `into` | the caller's own `INTO` target: the service wraps the statement in `INTO TABLE @DATA(...)`, so a pasted Open SQL statement is refused without this. Before `FROM` the `INTO` and its target go and the `FROM` stays; after it, the rest of the statement is the target |
| `up-to` | an `UP TO n ROWS`. 7.50 reads `UP TO` as part of a name list (`... GROUP BY MANDT UP TO 5 ROWS` answers *"the elements in the GROUP BY list must be separated using commas"*), so the clause is removed and `n` becomes the effective `rowNumber`; it narrows the cap and never widens it |
| `paren` | the preview's lexer cannot read the brackets as written: a full-width bracket, a blank between a function name and its bracket, or a bracket touching a name. Runs on every release, and never changes a name |
| `select-list` / `select-list-entity` | a projection name the entity does not have is replaced by the dictionary's closest column (80% or closer), dropped, or the projection is filled from the entity's own columns when nothing exists |

Not rewritten, and answered with the system's own refusal or with `E_SQL_UNSUPPORTED`: an aggregate
(`COUNT`, `SUM`, `MIN`, `MAX`, `AVG`, ...), `WITH`, `ORDER BY ... DESC`, a table alias, a join, a
subquery, `UNION`, `FOR ALL ENTRIES`, `HAVING`, and any statement that does not fit the
255-character line the backend embeds.

`TOP n` is not rewritten either: ABAP Open SQL has no `TOP`, so a statement that writes one is
answered `E_ARGUMENTS` before the request, and the refusal names the `rowNumber` argument that
carries the row cap.

### 14.4 Parentheses and whitespace

Measured on 7.50's freestyle preview: `WHERE (MANDT = '100')` is refused (`')' is required`) while
`WHERE ( MANDT = '100')` runs, `COUNT(*)` runs while `COUNT (*)` is refused (`"(*)" is not allowed`),
and a full-width bracket is read as part of a name. The lexer therefore takes `(NAME` and `NAME (` as
one token each, and the repair is the smallest one that undoes that: a full-width bracket becomes the
ASCII pair, a blank is inserted after an opening bracket that touches a name, and the blank between a
function name and its bracket is removed. A keyword keeps its blank before a bracket, because `WHERE (`
is the form the caller wrote and the form that runs. No operator, name or blank inside a condition
moves, so a repaired statement means what the caller wrote.

### 14.5 The same rules elsewhere

- `rewritten` is present exactly when the statement that travels is not the one that was sent, and the
  note says what changed; the array names each repair in the order it was applied (`semicolon`, `into`,
  `up-to`, `paren`, `select-list`, `select-list-entity`). When more than one candidate was tried,
  `attempts` lists each one with the status the release answered (`original`, `select-list`, ...), and
  `rowNumber` is the cap actually used. A refusal lists the attempts in its own sentence.
- **`E_SQL_UNSUPPORTED`** is the refusal for a statement that release cannot run whatever its syntax:
  an aggregate, `WITH`, or a statement wider than the one line it embeds. It names the limit and the
  way out (read the table with `adt_data_preview` or narrow the columns).
- `adt_data_preview` with a `filter` composes `SELECT <columns> FROM <entity> WHERE <filter>` and goes
  through the same repairs and the same gate, so a refusal there carries the same `rule` names; its
  answer names the composed statement under `statement`, and a freestyle refusal falls back to
  `route: ddic-statement`. Naming `columns` without a filter stays on the entity route: the answer is
  projected to the requested columns here.
