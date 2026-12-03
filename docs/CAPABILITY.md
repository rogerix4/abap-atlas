**English** · [简体中文](CAPABILITY.zh-CN.md)

# Capability matrix

This document is the capability list of abap-atlas: for every capability it names the object it works
on, the tools that provide it, and the measured result on ABAP 7.50 and 8.16.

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
| `MCP` | a layer of this server: tools are advertised by `tools/list` and executed by `tools/call`, `content` is the answer body, an `md` deployment adds `structuredContent` with the same document, a `json` deployment answers that document as the body; resource templates (discovery, object document, source, outline) and prompts (review, implement from a requirement, explain) are registered as well |
| `Bridge` | ABAP in the `$TMP` function group `ZBC_ATLAS_BRIDGE`, called over `/sap/bc/soap/rfc`, for what ADT publishes no resource for. A row whose layer is only `Bridge` has no ADT resource on any release (dynpro, CUA, SmartForm, transaction code), so its release cells read `ADT ➖ / Bridge ✅` |
| `ADT+Bridge` | the capability is reached over ADT where the release publishes the resource and over the bridge where it does not, so one row carries both layers and the release cells say which one answered |
| `ADT+MCP` | both layers: ADT performs the operation and the server adds the check, the projection or the policy |

### 0.3 Columns

| Column | Content |
| --- | --- |
| `ID` | the stable identifier of 0.1 |
| `Collection` | the ADT collection the row actually reaches (`activation`, `cts/transportrequests`, `enhancements/enhsxs`), written as the literal the layer's code carries; a row that is not an ADT resource names the module of this repository that implements it (`core/policy`, `sap/http`, `features/bridge/dispatch`); `-` when the collection follows the object type |
| `Capability` | what the row does, written as `name (type key)` such as "table (`TABL/DT`)". The operations are not listed here: the bullet and the release columns say which actions exist |
| `Layer` | the layer that provides the capability, as defined in 0.2 |
| `7.50`, `7.54`, `8.16` | the operations of that release, one per line, marked as in 0.4. `7.54` was not measured and stays empty |
| bullet | under the table: the tool, its actions and the remarks. It states what the capability can do, which parameters it takes and what it answers; a refusal is recorded as the T100 identity (`SADT_RESOURCE 001`) and the condition that triggers it. No measurement history and no implementation detail: no function module name, class name, internal table name or source line |

A capability's underlying resource is not a column. ADT paths are read from the discovery document at
call time, bridge operations are named by `adt_catalog_search`, and `adt_system_capabilities` lists what a
system advertises.

A family tool (one tool with several actions) declares its input per action: a merged schema would make
every field optional and turn one action's requirement into another action's duty, so each action's
required fields are written into `tools/list` as JSON Schema `allOf` + `if/then`
(`if action=lock_object_create then required ["packageName", "primaryTable"]`). Two key names for one
thing (`name` and `packageName`) are declared as `anyOf`. A missing field is refused by argument
validation before the handler runs, naming the field.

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
named. A refusal carries the facts needed to locate the cause (lock holder, nearest column name, parent
request state); the wording rules are in chapter 14.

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

| ID | Collection          | Capability                    | Layer | 7.50                       | 7.54 | 8.16                       |
| -- | ------------------- | ----------------------------- | ----- | -------------------------: | ---: | -------------------------: |
| A1 | `core/config`       | Server configuration          | MCP   | read ADT ✅                |      | read ADT ✅                |
| A2 | `discovery`         | System ADT capabilities       | ADT   | read ADT ✅                |      | read ADT ✅                |
| A3 | `core/systems`      | Session state                 | MCP   | read ADT ✅<br>reset ADT ✅ |      | read ADT ✅<br>reset ADT ✅ |
| A4 | `sap/http`          | Call any advertised collection | ADT   | read ADT ✅<br>reject ADT ✅ |      | read ADT ✅<br>reject ADT ✅ |
| A5 | `sap/http`          | Request log                   | MCP   | read ADT ✅                |      | read ADT ✅                |
| A6 | `mcp/catalog-data`  | Catalogue search              | MCP   | read ADT ✅                |      | read ADT ✅                |
| A7 | `discovery`         | Server introspection          | MCP   | read ADT ✅<br>cleanup ADT ✅ |      | read ADT ✅<br>cleanup ADT ✅ |
| A8 | `system/components` | System environment            | ADT   | read ADT ✅                |      | read ADT ✅                |
| A9 | `system/components` | Runtime and security facts    | ADT   | read ADT ✅                |      | read ADT ✅                |

- **A1** (`adt_system_list`): answers the shared defaults (`defaultSystem`, `policy`, `server`, `http`, `cache`, `exclude`) and, for the selected system, its endpoints, mode and merged policy; without `system` it answers the default system. Credentials are never echoed and a host name is redacted to `<host>`.
- **A2** (`adt_system_capabilities`): `filter` narrows by path substring, `withTemplates` adds URI templates with their parameter names, and the result is cached for 10 minutes.
- **A3** (`adt_system_info`, `adt_session_reset`): `adt_system_info` reports `reachable`, `cookies` (names only), `csrf`, `locks` and `blocked`; `adt_session_reset` drops cookies and the token cache, answers `dropped` and fetches a new token.
- **A4** (`adt_call`): calls a published collection by `path` and `query`; `accept`, `maxBytes` and `raw` control parsing; an unadvertised path is refused before the request with `E_NOT_ADVERTISED`, naming the system's ABAP release and the nearest published paths; the body is answered as JSON, a tree or a fragment by media type.
- **A5** (`adt_http_log`): the last 5000 exchanges, each with `seq`, method, path and query, status, duration and byte count; `maxResults` and `offset` page it, a body keeps its first 2 KB and an unparseable body is given as a text fragment.
- **A6** (`adt_catalog_search`): filters by `query`, `group` and `kind`, matching words rather than substrings (`atc` reaches `adt_atc` and its actions), pages with `offset` and `maxResults`, and gives a `support` status per entry.
- **A7** (`adt_manage` `action=object_types_list`, `action=discovery_raw_get`, `action=cache_clear`, `action=feature_probe`): `object_types_list` answers this server's own registry (independent of the system release), `discovery_raw_get` requires `maxBytes` and reads a middle page with `offset`, `cache_clear` empties the cache, `feature_probe` requires `maxResults`.
- **A8** (`adt_system_facts` `action=information_get`, `action=components_list`, `action=clients_list`, `action=users_list`, `action=servers_list`): those five actions; `filter` narrows, `offset` and `maxResults` page and `total` gives the full count.
- **A9** (`adt_system_facts` `action=package_settings_get`, `action=reentrancy_ticket_get`, `action=abap_release_get`): `package_settings_get` gives a package's check settings (`showPackageCheckErrors`, `ignoreReleasedObjects`); `reentrancy_ticket_get` gives the length and redacted value of this connection's ticket; `abap_release_get` gives the ABAP release and the `SAP_BASIS` support package.

### 1.2 Session and transport

| ID | Collection | Capability | Layer | 7.50 | 7.54 | 8.16 |
| -- | ---------- | ---------- | ----- | ---: | ---: | ---: |
| A10 | `core/auth` | Password authentication | MCP | authenticate ADT ✅ | | authenticate ADT ✅ |
| A11 | `core/auth` | OAuth2 and bearer authentication | MCP | authenticate ADT ✅ | | authenticate ADT ✅ |
| A12 | `core/auth` | JWT forwarding | MCP | authenticate ADT ✅ | | authenticate ADT ✅ |
| A13 | `sap/session` | Cookie and CSRF maintenance | ADT | authenticate ADT ✅ | | authenticate ADT ✅ |
| A14 | `sap/http` | Timeouts, retries and rate limit | MCP | guard ADT ✅ | | guard ADT ✅ |
| A15 | `core/http-server` | Inbound validation and CORS | MCP | guard ADT ✅ | | guard ADT ✅ |
| A16 | `core/http-server` | MCP transport | MCP | run ADT ✅ | | run ADT ✅ |

- **A10**: `auth.type=basic`: the user and password are given as `keychain:`, `env:` or `file:` references and a literal is refused at load. A write request carries `X-CSRF-Token` automatically; neither a cookie name nor a token value is echoed.
- **A11**: `auth.type=oauth2` runs the client credentials grant and refreshes the token before it expires; `auth.type=bearer` sends the given token as `Authorization: Bearer`. Both authorize outbound and are independent of the transport, so stdio and HTTP both use them; a `basic` system does not take this path.
- **A12**: off by default. Enabling it needs `server.forwardBearer=true`, the HTTP transport, an inbound JWT issuer (`server.auth.mode=jwt` with `jwksUrl`, optional `issuer`, `audience` and `requiredScopes`) and a SAP OAuth client to exchange the token. Each caller then gets its own `Atlas`: cookies, CSRF and locks are not shared.
- **A13**: session state is kept per system: cookies and CSRF tokens survive between calls and each of the two session kinds holds its own token. `adt_session_reset` snapshots before resetting, answers the dropped cookie names and token cache in `dropped` and fetches a token at once; with no session yet, `dropped` is empty. A rejected token is refreshed once and the call retried.
- **A14**: one token bucket per system (`http.rateLimit` or that system's own `limits`); beyond the concurrency ceiling the remaining requests queue. A transport failure is retried per `http.retries`, and a `429` pauses that system's bucket for its `Retry-After` (seconds or an HTTP date). **Transport numbers are handled here for every module**: a `corrNr` is trimmed, uppercased and clipped to `TRKORR`'s 20 characters; a number that the organiser answers as a **task** is replaced by its parent request before the send (a save carrying a task id is refused `CTS_WBO_API 020`); and a save or a delete refused as *already recorded in request R* is retried once with `R`, which is the only number that can carry the object. A `POST` is never replayed - a refused create has nothing to book yet, and a replay could create a second object. Whether it is *allowed* to write into somebody else's request is a human answer: the object tools refuse it with `E_TRANSPORT_CONSENT` (naming the owner and both ways forward) until `confirmForeignRequest: true` is passed.
- **A15**: with `auth.mode` of `apiKey` or `jwt` the inbound credential is checked (401 when missing, 403 when wrong), `cors.allowedOrigins` checks `Origin` (403 when not listed); answers carry `nosniff`, `X-Frame-Options: DENY` and a CSP; with `auth.mode=none` the `Host` header is checked as well (loopback only).
- **A16**: stdio carries tool calls; with `--http`, `/health` is a liveness probe and `/mcp` completes initialize (SSE). With `transport=http` and `auth.mode=none` only a loopback bind is accepted, and any other `server.host` is refused at load.

### 1.3 Policy and governance

| ID | Collection | Capability | Layer | 7.50 | 7.54 | 8.16 |
| -- | ---------- | ---------- | ----- | ---: | ---: | ---: |
| A17 | `core/features` | Capability switches | MCP | guard ADT ✅ | | guard ADT ✅ |
| A18 | `core/policy` | Deployment mode limits | MCP | guard ADT ✅ | | guard ADT ✅ |
| A19 | `core/policy` | Writable package and object allowlists | MCP | guard ADT ✅ | | guard ADT ✅ |
| A20 | `core/policy` | SQL keyword allowlist | MCP | validate ADT ✅ | | validate ADT ✅ |
| A21 | `cts/transportrequests` | Transport binding | MCP | guard ADT ✅ | | guard ADT ✅ |
| A22 | `core/workspace` | Write audit and undo | MCP | read ADT ✅<br>update ADT ✅ | | read ADT ✅<br>update ADT ✅ |
| A23 | `core/workspace` | Source baseline | MCP | create ADT ✅<br>read ADT ✅<br>delete ADT ✅ | | create ADT ✅<br>read ADT ✅<br>delete ADT ✅ |
| A24 | `domain/journal` | Local journal and backups | MCP | update ADT ✅<br>delete ADT ✅ | | update ADT ✅<br>delete ADT ✅ |
| A25 | `mcp/shared` | Answer format and log | MCP | read ADT ✅ | | read ADT ✅ |

- **A17**: five switches decide what is possible here: `read` (objects and source), `write` (including transport and ATC fixes), `activate` (activation without a write), `data_preview` (business data) and `sql` (the free-form face, bounded by `sqlKeywords`). A system with no `policy` defaults to read and SQL on, write, activate and data preview off. A missing switch is named, and the refusal happens before any connection to SAP.
- **A18**: on top of the switches, the system mode limits once more: `dev` opens read, write, activate, data preview and SQL; `qas` opens read, data preview, activate and SQL while write stays closed; `prd` allows read and data preview. The switches are evaluated before the mode: `adt_system_list` echoes the configured switches, and the mode limit takes effect at call time.
- **A19**: `writePackages` limits the package an object lives in, `writeObjects` limits its name, both apply independently, and an undeterminable package is refused as well. A violation answers `E_PACKAGE_FORBIDDEN` or `E_OBJECT_FORBIDDEN` and `details.gate` names the gate. Reading and activating are not limited by the two lists.
- **A20** (`adt_data_sql`): one read statement is allowed: `;` is refused, as is anything not starting with `SELECT` or `WITH`, plus any write verb or table alias `policy.sqlKeywords` does not enable; `details.rule` names the rule that refused.
- **A21** (`adt_transport` `action=arm`, `action=check`, `action=create`): `action=arm` binds an object to a request for `ttlSeconds` (30-3600, default 300) and a write or delete inside that window carries it; `action=check` answers `needsRequest` and `packageOfObject`; `action=create` accepts `type`/`name` to look for an existing recording first, and only `force: true` creates a second request for an object already recorded. A package whose change is recorded without a request answers `E_TRANSPORT_REQUIRED`; a different request number answers `E_TRANSPORT_LOCKED` naming the request the object already has.
- **A22** (`adt_edit_review` `action=list`, `action=keep`, `action=undo`, `action=diff_get`): every write through `adt_object_write` first records the source it replaced, per system, with an `id` carrying system, type, name and timestamp. `list` gives the records and their state; `diff_get` compares the recorded source with the object's current working area line by line; `undo` writes the recorded source back and activates by default (`activate: false` leaves a draft); `keep` only marks the record and does not touch the object.
- **A23** (`adt_workspace` `action=pin`, `action=status_get`, `action=diff_get`, `action=list`, `action=drop`): `pin` stores a snapshot of the active source, `status_get` compares it with the working area and answers `changed`, `diff_get` gives a line diff, `list` and `drop` manage the local snapshots; a difference in blank lines or layout alone answers `changed: false`.
- **A24** (backups written by `adt_object_delete`; every changing tool appends a record): each changing call appends one line to the local JSONL journal (session, system, operator, tool, result, object, redacted parameters); source is not recorded, only `{omitted, bytes}`. A delete stores an AFF backup first.
- **A25**: `server.output.format` decides every tool's answer (`md` adds `structuredContent`, `json` answers the document as the body) and no tool accepts `format`; `server.logLevel` decides the log lines.

### 1.4 Deleting without a deletion service

| ID | Collection | Capability | Layer | 7.50 | 7.54 | 8.16 |
| -- | ---------- | ---------- | ----- | ---: | ---: | ---: |
| A26 | `deletion/delete` | Removing a DDIC object where no deletion service exists | ADT | delete ADT ✅ | | delete ADT ✅ |

- **A26** (`adt_object_delete`): backup first, then delete, then confirm 404; a release with a deletion service uses it, one without goes through the dictionary. The answer separates three facts: `deleted` (this call stored a deletion), `gone` (the object is not there any more) and `residual` (what the system still keeps, e.g. an `inactive-list entry`). Presence is decided by witnesses, not by the document alone: a document that answers 404 while the source still reads is a **live** object (measured on 8.16 for a program, which a document-only check reported as gone), and a class or an interface is confirmed at its source only, because the class document raises an uncaught `CLASS_NOT_EXISTING` for an object that is gone and every such read left a short dump in the system. A dependency refusal answers `E_DEPENDENCY` with `dependents` (listed from where-used, consumers first); `cascade: true` deletes them in that order and then the target, bounded to 10 dependents per object and 3 levels, each one passing the same package, request and validation rules.

### 1.5 Packages (DEVC/K)

| ID | Collection | Capability | Layer | 7.50 | 7.54 | 8.16 |
| -- | ---------- | ---------- | ----- | ---: | ---: | ---: |
| A27 | `packages` | Package metadata (`DEVC/K`) | ADT+Bridge | read ADT ➖ / Bridge ✅ | | read ADT ✅ |
| A28 | `packages` | Package conventions and creation constraints (`DEVC/K`) | ADT+Bridge | read ADT ➖ / Bridge ✅ | | read ADT ✅<br>validate ADT ✅ |
| A29 | `packages/validation` | Package creation check, writes nothing (`DEVC/K`) | ADT+Bridge | check ADT ➖ / Bridge ✅ | | check ADT ✅ |
| A30 | `packages` | Creating a package inside a transport request (`DEVC/K`) | ADT+Bridge | create ADT ➖ / Bridge ✅<br>read ADT ➖ / Bridge ✅<br>delete ADT ➖ / Bridge ✅ | | create ADT ✅<br>read ADT ✅<br>delete ADT ✅ |
| A31 | `packages` | Package contents and package tree (`DEVC/K`) | ADT+Bridge | read ADT ➖ / Bridge ✅ | | read ADT ✅ |

- **A27** (`adt_package` `action=get`): `get` answers the type, software component, transport layer, super package and owner; 8.16 adds `packageType`, `isEncapsulated` and `recordChanges`, 7.50 adds `responsible` and `objectExists`. `$TMP` answers `LOCAL` with `recordChanges: false`. On 7.50 the read comes from the bridge through the in-system API and answers `E_CAPABILITY_DISABLED` (`service-inactive`) when the bridge is off. **7.50 basis** - no resource: the 7.50 discovery declares no `packages`.
- **A28** (`adt_package` `action=conventions_get`, `action=constraints_get`): `conventions_get` summarises the software component and transport layer used by the `Z*` packages and `constraints_get` gives the name and component constraints of a creation. The 8.16 `packages` collection publishes five value helps by templateLink (`transportlayers`, `softwarecomponents`, `applicationcomponents`, `translationrelevances`, `abaplanguageversions`), which `conventions_get` reads directly, and `constraints_get` goes through ADT as well. 7.50 has neither the collection nor a templateLink, so `conventions_get` reads ➖ and comes from the bridge through the in-system API, while `constraints_get` answers `E_UNSUPPORTED`. **7.50 basis** - no resource: the 7.50 discovery declares no `packages`.
- **A29** (`adt_package` `action=check`): a check before creation that writes nothing. 7.50 publishes no `/sap/bc/adt/packages`, so the check goes to the package API through the bridge: `CREATE_NEW_PACKAGE` does not persist before `SAVE_GENERIC`, the rules are the ones creation uses, and it answers `usable` with the refusal reason (already exists, invalid layer, missing component); after a passing check the package still does not exist. 8.16 accepts a name in `HOME/ZDEV`, answers `SEVERITY=OK` and writes every derived value into `defaults` (software component from the house convention, `recordChanges` from the non-editable `$constraints` value, layer from the caller). **7.50 basis** - no resource: the 7.50 discovery declares no `packages/validation`.
- **A30** (`adt_package` `action=create`, `action=delete`): `create` builds a package in the layer named by `transportLayer` (ADT on 8.16, the package API on 7.50) and `delete` removes it and confirms it is gone. **Whether changes are recorded is decided by the client's `$constraints`**: a component layer such as `HOME` has `changeRecording: true` and it is not editable, so a `Z` package always records; `LOCAL` has `false` and is not editable, but its package name must start with `$` or `TEST` (`TR414`) which falls outside `policy.writePackages` (`Z*`, `Y*`, `$TMP`), so no non-recording package is reachable under this policy; a release that does not serve `$constraints` answers `cancelled_in_corr` for any package, so the flag is treated as true and refused **before** sending, with the basis in the answer. The read-back decides the result: `pak:superPackage` is not adopted (it reads back empty and the super package comes from the request route), `verified` and the read-back fields are the answer. **An empty tree is not a deletable package**: an object deleted inside an unreleased request leaves a `TADIR` row (`DELFLAG='X'`, `DEVCLASS` still pointing at the package), the system counts it as "still contains development objects" and refuses with 400, so the request has to be released before the package is deleted. On 7.50 both creation and deletion come from the bridge through the in-system API; on 8.16 both go through ADT: `create` hands back `ZATLAS_PKG10` and reads back `HOME`/`SAP`/`recordChanges`, and `delete` with the same request is removed by `/sap/bc/adt/packages` (`via: adt`). A refused delete names the unreleased request holding the name as `E_TRANSPORT_LOCKED`. `adt_object_delete type=DEVC` reaches the same effect. **7.50 basis** - no resource: the 7.50 discovery declares no `packages`.
- **A31** (`adt_package` `action=tree_get`): `tree_get` groups the tree of `$TMP` by object type, each node with its name, type and count, and the number of nodes follows the current content. A local package is scoped by user, and `user` is the official client's `user_name`. On 7.50 the tree comes from the bridge through the in-system API and answers `E_CAPABILITY_DISABLED` (`service-inactive`) when the bridge is off. **7.50 basis** - no resource: the 7.50 discovery declares no `packages`.

### 1.6 Business objects

| ID | Collection | Capability | Layer | 7.50 | 7.54 | 8.16 |
| -- | ---------- | ---------- | ----- | ---: | ---: | ---: |
| A32 | `bopf/businessobjects` | BOPF business object | ADT | read ADT ✅ | | read ADT ✅ |

- **A32** (`adt_bopf` `action=model_get`, `action=document_get`): `model_get` reads the model of a business object (nodes, persistence, elements, associations, actions, validations and queries) and `document_get` answers the raw XML.

## 2. Lifecycle: check, activate, lock

### 2.1 Writing and lifecycle

| ID | Collection | Capability | Layer | 7.50 | 7.54 | 8.16 |
| -- | ---------- | ---------- | ----- | ---: | ---: | ---: |
| B1 | - | Name validation before creation | ADT | validate ADT ✅ | | validate ADT ✅ |
| B2 | `textelements/programs` | Text elements (`PROG/P`) | ADT+Bridge | read ADT ➖ / Bridge ✅<br>update ADT ➖ / Bridge ✅<br>delete ADT ➖ / Bridge ✅ | | read ADT ✅<br>update ADT ✅<br>delete ADT ✅ |
| B3 | - | Repository object creation, verified by read-back | ADT | create ADT ✅ | | create ADT ✅ |
| B4 | - | Source content under a lock, verified by read-back | ADT | update ADT ✅ | | update ADT ✅ |
| B5 | - | Editing by line range, character range or text occurrence | ADT+MCP | update ADT ✅ | | update ADT ✅ |
| B6 | `checkruns` | Syntax and consistency check, reporter selectable | ADT | check ADT ✅ | | check ADT ✅ |
| B7 | `activation` | Activation, optionally forced | ADT | activate ADT ✅ | | activate ADT ✅ |
| B8 | `activation/inactiveobjects` | Saved but inactive objects | ADT | read ADT ✅ | | read ADT ✅ |
| B9 | `deletion/delete` | Removing a repository object through the deletion service, and proving it | ADT | delete ADT ✅ | | delete ADT ✅ |
| B10 | `core/lock` | Object lock | ADT+MCP | read ADT ✅<br>release ADT ✅ | | read ADT ✅<br>release ADT ✅ |

- **B1** (`adt_validate_name`): judges whether a name is available here and creates nothing; a class also gets a syntax and existence check. An illegal name, an existing one or a namespace restriction is answered by naming the kind of problem. A release without a creation validation resource (8.16's `/oo/classes/validation`) answers `validatedBy: "existence"`, so it does not claim a syntax check it never ran.
- **B2** (`adt_ddic` `action=text_elements_get`, `action=text_elements_set`; `adt_object_delete`): reads and writes the three text element parts `symbols`, `selections` and `headings`; `type` selects `PROG`, `CLAS` or `FUGR`, `language` is sent to the text element resource as `sap-language` (measured on 8.16: three languages of one object read back the same pool, the resource keeps one copy), and an over-long text gets `@MaxLength` added. The result is the read-back. 7.50 publishes no text element resource, so all three go through the in-system API (an empty body empties that part) and answer `E_CAPABILITY_DISABLED` (`service-inactive`) when the bridge is off. **7.50 basis** - no resource: the 7.50 discovery declares no `textelements/programs`.
- **B3** (`adt_object_create`): creates an object and reads its source back: `written.sha256Sent` equal to `sha256Read` means the content matches. On 7.50 `transportRequest` must be a request number; an existing name answers `created: false`. A source-carrying object must be given `writeSource` (`DDLS`, `DDLX`, `DCLS`, `SRVD`, `BDEF` and `CLAS` all refuse an empty source), except `CLAS` with `classCategory=behaviorPool` or `behaviorImplementation`, where the server writes the class definition from the root entity and adds `final` and `testclasses` as the official wizard does (`final` and `testClasses` override it). An undeclared argument is refused before the handler runs and named.
- **B4** (`adt_object_write`): writes and reads back; `activate` activates in the same call, `check` runs a syntax check first, and no lock survives the write. An object without source (created without `writeSource`) answers 400 on its document; a write must name `packageName` explicitly or answer `E_OBJECT_NOT_READY`. An undeclared argument is refused before the handler runs and named.<br>Transport request: an object already recorded in an open request accepts only that request (a different number answers `E_TRANSPORT_LOCKED` naming it); a package whose change is recorded without a request answers `E_TRANSPORT_REQUIRED` and lists the choices. After a successful write the request is **bound to that object** for this session (the answer carries `armedTransport`), so `adt_object_patch`, `adt_object_create`, `adt_object_delete`, `adt_class_method`, `adt_any_object set`, `adt_ddic` (`text_elements_set`, `message_class_save`, `rap_handler_skeleton`), `adt_refactor change_package` and `adt_edit_review undo` use it when no number is given. The binding is kept per `system/type:name`, so a newly created object does not inherit the previous object's number, and it is revalidated against the transport organiser on every use.
- **B5** (`adt_object_patch`): replaces by `fromLine`/`toLine`, by character range or by `find` (`regex`, `occurrence`), and answers `replacements`, `changedLines` and the hash read back after the write.
- **B6** (`adt_object_check`): runs a syntax and consistency check; `reporter` selects the reporter and `listReporters: true` lists the available ones with the types each accepts. A message carries line and column taken from its own `#start=` fragment (`[line 9, col 17]`). A reporter that is not published, or does not cover the object type, is refused before the request with `E_INVALID_ARGUMENT` listing the types it accepts, so `errors: 0` means the check really ran.
- **B7** (`adt_object_activate`): submits objects and activates them: `preaudit` runs the pre-audit first, `forced` activates despite errors, and `objects` is sent leaf-first. Besides the ADT types it knows `SHLP`, `DYNP` (given as `program/0100`), `CUAD` (given a program name), `SSFO` and `SSST`. The verdict is that the object left the inactive list with no error message; a SmartForm stored inactive has no activatable version, and the answer says so. `preaudit` only skips the client-side pre-check, and SAP's own activation is one transaction per batch: one syntax error leaves the whole batch inactive and lists all of it in `remainingInactive` (measured on 8.16); `forced` is the workbench's "activate anyway" and answers `activated: true` with `forcedWithErrors: true`, keeping the errors the activator reported.
- **B8** (`adt_inactive_list`): lists saved but inactive objects (name, type, uri, user, request) and `filter` narrows by name substring. The list is given in full, as SAP GUI shows it (one account can be shared, so another user's entries appear side by side), and an entry this run created, wrote, deleted or activated carries `changedByUs` (`operations`, `at`): that mark lives in this process only and is cleared by a restart, so a later change by someone else is not counted as ours. `ours` concludes from the marked entries only, and `filter` affects the display, not that conclusion.
- **B9** (`adt_object_delete`): backs the object up to the system temporary directory before deleting, then confirms 404 through the object document and the source; `action=check` only asks whether it can be deleted and what refers to it (7.50 publishes no such resource). `cascade` deletes the dependents first, with a bounded scope. `purgeOrphan` removes the dangling `TADIR` row of an object that is provably gone (`TADIR.PURGE` through the bridge), and the answer carries `purged` and `remaining` because a return code of 0 with the row still there is not a removal - measured on 8.16, six `DELFLAG='X'` rows whose objects no longer existed kept a package from being deleted, and no release would ever have cleared them (empty `KORRNUM`, no `E071` row). `witness` in the answer says what the verdict rests on. On 7.50 a package delete answers `via: package-bridge`.
- **B10** (`adt_lock` `action=list`, `action=gc_run`, `action=probe`): `list` gives the locks this server holds, `gc_run` releases them (with `uri` only that one) and `probe` says whether an object is locked and by whom. When the request behind a lock entry no longer exists (`TK 117`) the answer is `locked: true` with `kind: "lock-orphan"` and that request number, and `nextAction` points at `TLOCK` instead of reporting "not locked".

## 3. Repository, search and context

### 3.1 Search

| ID | Collection | Capability | Layer | 7.50 | 7.54 | 8.16 |
| -- | ---------- | ---------- | ----- | ---: | ---: | ---: |
| C1 | `repository/informationsystem/search` | Repository quick search | ADT | read ADT ✅ | | read ADT ✅ |
| C2 | `features/repository/textsearch` | Local source text search | MCP | read ADT ✅ | | read ADT ✅ |

- **C1** (`adt_search`): searches by name pattern (`*`, `?`) and answers name, type key, object URI and package; `type`, `packageName` and `user` narrow the scope, `maxResults` sets the count, and one call is capped at about 200 entries.
- **C2** (`adt_text_search`): reads each candidate source and matches `query` locally, answering line numbers with context lines; `nameQuery`, `type` and `packageName` select the candidates, `contextLines`, `maxMatches` and `maxObjects` bound the work, and reaching a bound is reported as `stoppedAtLimit` and `truncated`.

### 3.2 Repository registry and addressing

| ID | Collection | Capability | Layer | 7.50 | 7.54 | 8.16 |
| -- | ---------- | ---------- | ----- | ---: | ---: | ---: |
| C3 | `sap/discovery` | System object type registry | ADT | read ADT ✅ | | read ADT ✅ |
| C4 | `repository/informationsystem` | Repository facets and virtual folders | ADT | read ADT ✅ | | read ADT ✅ |
| C5 | `repository/informationsystem` | Repository vocabularies | ADT | read ADT ✅ | | read ADT ✅ |
| C6 | `sap/uri` | Object URI and link | ADT+MCP | read ADT ✅ | | read ADT ✅ |
| C7 | `repository/informationsystem/fullnamemapping` | Repository identity from an object URI (package, type, name) | ADT | read ADT ✅ | | read ADT ✅ |
| C8 | `repository/nodepath` | Position of one object in the repository tree | ADT | read ADT ✅ | | read ADT ✅ |

- **C3** (`adt_navigate` `action=object_types_list`): answers type key, labels, category, URI template and name limit; `filter`, `capability` and `authorization` narrow it, the answer adds `capabilities` and `authorizations` histograms, and a missing field is named in `absentFields`.
- **C4** (`adt_repository` `action=facets_get`, `action=property_values_get`, `action=virtual_folders_list`): `facets_get` lists the grouping dimensions, `property_values_get` gives the values of one, and `virtual_folders_list` groups by `query` and gives object counts. Using a facet with a `preCondition` wrongly is refused with 422; 7.50 publishes no such collection.
- **C5** (`adt_repository` `action=release_states_list`, `action=abap_language_versions_list`, `action=executable_object_types_list`, `action=transport_properties_get`, `action=generators_list`): four vocabularies: `release_states_list`, `abap_language_versions_list`, `executable_object_types_list` and `generators_list`; 7.50 answers the first three and `generators_list` answers `E_CAPABILITY_MISSING`. `transport_properties_get` is not a vocabulary: it needs `uri` and answers that object's transport state, with an empty document meaning nothing is recorded.
- **C6** (`adt_object_uri`): answers the ADT URI and the `adt://<system>/<path>` link, then reads the object document to answer `exists` and a short description.
- **C7** (`adt_repository` `action=full_name_get`): maps an object URI back to the four TADIR fields and the workbench type key, or takes `type`+`name`+`group`; `fullName` and `scope` are left out of the answer with a note when the service leaves them empty, and an unmappable URI answers `mapped: false`.
- **C8** (`adt_repository` `action=nodepath_get`): answers the object's levels in the repository tree, each with URI, type, name, parent URI and category.

### 3.3 Keyword documentation

| ID | Collection | Capability | Layer | 7.50 | 7.54 | 8.16 |
| -- | ---------- | ---------- | ----- | ---: | ---: | ---: |
| C9 | `docu/abap/langu` | ABAP keyword documentation (F1) and the CDS/DCL language help | ADT | read ADT ✅ | | read ADT ✅ |

- **C9** (`adt_keyword_doc`): answers the title and text of a documentation page. `query` selects a statement or keyword, and the search parameter differs per family (`abap` uses `query`, `dcl` uses `dclLanguageHelpId`, `ddl`/`ddla`/`ddlx` use `<family>SearchWord` plus `<family>StatementName`, which the tool builds per family); `topic` reads an entry a previous answer listed; `language` follows the session when omitted. `docuLanguage` selects the family: `abap` (default), `dcl` and `ddl` go to `docu/<family>/langu` on both releases, while `ddla`, `ddlx` and `dras` exist only from 8.16 and answer 404 on 7.50. A documentation service that is not active on the release is reported as ➖ with `reason: service-inactive`.

### 3.4 Relations

| ID | Collection | Capability | Layer | 7.50 | 7.54 | 8.16 |
| -- | ---------- | ---------- | ----- | ---: | ---: | ---: |
| C10 | - | Object relation components | ADT | read ADT ✅ | | read ADT ✅ |
| C11 | - | Relation network around an object | ADT | read ADT ✅ | | read ADT ✅ |

- **C10** (`adt_context` `action=relations_components_list`): sends a relation request for the object URI and answers `componentsResponse`, listing the components per relation kind (an empty list for `DDLS`); 7.50 has no such collection (404).
- **C11** (`adt_context` `action=relations_network_get`): answers the context list (`ENV` by default, each marked with `supportsComponents`/`supportsReferences`) and that object's nodes and edges; 7.50 has no such collection (404).

### 3.5 Classification

| ID | Collection | Capability | Layer | 7.50 | 7.54 | 8.16 |
| -- | ---------- | ---------- | ----- | ---: | ---: | ---: |
| C12 | - | Object classification, including release state | ADT | read ADT ✅ | | read ADT ✅ |

- **C12** (`adt_context` `action=classification_get`): answers the `classifications` document (an empty list when there is none) and carries the raw `body`.

### 3.6 ABAP Doc and KTD

| ID | Collection | Capability | Layer | 7.50 | 7.54 | 8.16 |
| -- | ---------- | ---------- | ----- | ---: | ---: | ---: |
| C13 | `documentation/ktd/documents` | ABAP Doc and KTD text of an object | ADT | read ADT ✅ | | read ADT ✅ |

- **C13** (`adt_context` `action=documentation_get`): answers `via` and the text: `via: abap-doc-comments` is the ABAP Doc assembled from the `"!` comments of the source, `via: ktd` is the object's long text, and `via: none` means neither exists (the answer then points at the ordinary comments in the source).

### 3.7 Authorization objects

| ID | Collection | Capability | Layer | 7.50 | 7.54 | 8.16 |
| -- | ---------- | ---------- | ----- | ---: | ---: | ---: |
| C14 | `aps/iam` | Authorization objects, fields and SU24/SU22 defaults | ADT | read ADT ✅ | | read ADT ✅ |

- **C14** (`adt_context` `action=authorization_get`): `kind` selects `object`, `field`, `default` or `external`: `object` gives the fields and activity codes of an authorization object, `field` gives that field's domain, check table and output length, `default` gives the object a SU24 default needs, `external` gives the activities and check indicators of SU22; 7.50 has no such collection (`E_CAPABILITY_MISSING`).

## 4. Source objects

### 4.1 Reading

| ID | Collection | Capability | Layer | 7.50 | 7.54 | 8.16 |
| -- | ---------- | ---------- | ----- | ---: | ---: | ---: |
| D1 | `domain/object` | Repository object document | ADT | read ADT ✅ | | read ADT ✅ |
| D2 | `domain/object` | Metadata, source, outline and inactive state in one answer | ADT+MCP | read ADT ✅ | | read ADT ✅ |
| D3 | `domain/object` | One version of an object's source | ADT | read ADT ✅ | | read ADT ✅ |
| D4 | `domain/object` | Symbol list, optionally from the official structure document | ADT+MCP | read ADT ✅ | | read ADT ✅ |
| D5 | - | Type hierarchy | ADT | read ADT ✅ | | read ADT ✅ |
| D6 | `domain/object` | Element information by position or full name | ADT | read ADT ✅ | | read ADT ✅ |
| D7 | `domain/object` | Where-used references, optionally with code snippets | ADT | read ADT ✅ | | read ADT ✅ |
| D8 | `domain/object` | Version history and line diff | ADT | read ADT ✅ | | read ADT ✅ |
| D9 | `domain/object` | The files the workbench sees, under their official AFF names | ADT | read ADT ✅ | | read ADT ✅ |
| D10 | `domain/object` | One AFF file, read in pages | ADT | read ADT ✅ | | read ADT ✅ |
| D11 | `domain/object` | JSON schema and form configuration of a server-driven object | ADT | read ADT ✅ | | read ADT ✅ |
| D12 | `domain/object` | Any registered object type | ADT | resolve ADT ✅<br>read ADT ✅<br>update ADT ✅<br>delete ADT ✅ | | resolve ADT ✅<br>read ADT ✅<br>update ADT ✅<br>delete ADT ✅ |

- **D1** (`adt_object_meta`): answers name, type key, description, language, owner, package, creation and modification time and user, version state and relation links; a missing object answers `E_NOT_FOUND` with the URI it built.
- **D2** (`adt_object_bundle`): fetches metadata, source and outline in one call, with `lineCount`, `sha256` and `inactive`; `includeSource` and `includeOutline` decide whether the last two are read. `inactive` is decided by name **plus type** (the same name of another type does not count); when the inactive list cannot be read it is `null` with a note in the answer, never reported as active.
- **D3** (`adt_object_read`): reads source by `version` (`active`, `inactive`, `workingArea`), `member` narrows to one method and `include` reads a class include; `offset`/`limit` page it, and exceeding the byte budget is an error rather than a silent truncation.
- **D4** (`adt_outline`): lists the symbols of the source with line numbers; `structure: true` uses the official object structure resource instead (nested, with visibility and descriptions) and `maxSymbols` bounds it. The local parser reads declarations statement by statement: every item of a chained `TYPES:`/`DATA:` is a symbol, components between `BEGIN OF` and `END OF` are not, and `DATA(...)` is recorded under the bracketed name.
- **D5** (`adt_codeintel` `action=type_hierarchy_get`): reads the type hierarchy at `type`+`name`+`line`+`column`; `direction` selects full/super/sub and `depth` bounds the levels; 7.50 ignores the last two and answers the whole tree.
- **D6** (`adt_element_info`): reads an element's type and properties by `fullName` or by position (data type, length, data element, the four labels, documentation and links); a table field is written `table.field`. Method parameters and the table a DDIC field belongs to are grouped in `members`, each group with its own name, type and properties, never mixed into the element's own.
- **D7** (`adt_where_used`): lists reference positions and `maxResults` bounds them (the service truncates too, and the answer says `capped`), each with URI, package and usage; `snippets: true` fetches code snippets bounded by `maxSnippets`; a service that offers no snippet is reported as `snippetNote`.
- **D8** (`adt_versions` `action=list`, `action=content_get`, `action=diff_get`, `adt_diff`): `list` gives the versions of one `part`, `content_get` reads one version's text (`maxLines`, 400 by default, and a truncation carries a `nextAction` saying how many lines read it whole), `diff_get` compares `version` with `against` and compares against the **active** version when `against` is omitted; `adt_diff` compares active and inactive with both hashes and a line diff. `part` accepts only the parts the object publishes, and any other value is refused with the list. A version's text is answered in the stored shape of that part, which may differ from the normalised `source/main` view of `adt_object_read` in case and blank lines without being a content change. Version numbers are given as the list gives them and **cannot be read as older or newer**; only `updatedAt` orders them, and the number is not `VRSD-VERSNO`.
- **D9** (`adt_aff` `action=files_list`): lists the AFF file set (`affName`, main file, readability, language-scoped files). One request asks whether the **object** exists and answers `exists`/`existsVia`, because `readable` says which files this server can read, not that the object is there; `probe: true` adds `exists` and an HTTP status per file.
- **D10** (`adt_aff` `action=read`): reads one AFF file and answers `lineRange`/`totalLines`/`truncated`, the byte count and a hash; a short name is accepted, and an undeclared name is refused with `E_INVALID_ARGUMENT` listing every AFF name.
- **D11** (`adt_aff` `action=specification_get`): answers the JSON schema and form configuration of a server-driven object; an ordinary object answers `jsonSchema: null` with existence and media type per file.
- **D12** (`adt_any_object` `action=resolve`, `action=get`, `action=set`, `action=delete`): `resolve` gives labels, addressing, URI template, media types and the name limit; `get` gives the document; `set` writes and activates, and requires `packageName` because `policy.writePackages` is checked against it; `delete` confirms the object is gone through both the document and the source. A `vit` address answers only for some types (the rest answer `uriMappingError`), so it is not evidence of existence.

### 4.2 Refactoring and code navigation

| ID | Collection | Capability | Layer | 7.50 | 7.54 | 8.16 |
| -- | ---------- | ---------- | ----- | ---: | ---: | ---: |
| D13 | `refactorings` | Symbol rename across every affected object, verified per range | ADT | update ADT ✅ | | update ADT ✅ |
| D14 | `refactorings` | Package move | ADT | update ADT ✅ | | update ADT ✅ |
| D15 | `abapsource/occurencemarkers` | Every occurrence of a symbol at a source position | ADT | read ADT ✅ | | read ADT ✅ |
| D16 | `abapsource/codecompletion/proposal` | Completion proposals at a cursor position | ADT | read ADT ✅ | | read ADT ✅ |
| D17 | `navigation/target` | Jump target at a source position | ADT | read ADT ✅ | | read ADT ✅ |

- **D13** (`adt_refactor` `action=rename`): renames with `newName` at `type`+`name`+`line`+`column`; `preview` answers the plan only, and an executed rename is verified by reading every affected range back.
- **D14** (`adt_refactor` `action=move`): moves an object to another package; `evaluate`/`preview` answer the change document, executing needs `transportRequest` (except `$TMP`), and the landing point is verified through the object's `packageRef`.
- **D15** (`adt_codeintel` `action=occurrences_get`): answers every occurrence of a symbol (declaration, read, write) with its line and column range; the column is converted from a 0 base.
- **D16** (`adt_codeintel` `action=completion_get`): answers the completion candidates at a cursor position with their kind and visibility.
- **D17** (`adt_codeintel` `action=definition_get`): answers the target object and source position of a reference; no target answers `E_NOT_FOUND`.

### 4.3 Includes and methods

| ID | Collection | Capability | Layer | 7.50 | 7.54 | 8.16 |
| -- | ---------- | ---------- | ----- | ---: | ---: | ---: |
| D18 | `oo/classes` | ABAP class includes (`CLAS/OC`) | ADT | read ADT ✅<br>update ADT ✅ | | read ADT ✅<br>update ADT ✅ |
| D19 | `oo/classes` | ABAP class method declarations (`CLAS/OC`) | ADT | create ADT ✅<br>read ADT ✅<br>update ADT ✅<br>delete ADT ✅ | | create ADT ✅<br>read ADT ✅<br>update ADT ✅<br>delete ADT ✅ |

- **D18** (`adt_object_read`, `adt_object_write`): read and write the class includes `definitions`, `implementations`, `macros`, `testclasses` and `localtypes`; an undeclared include name is refused by name with the full list of that object's includes.
- **D19** (`adt_class_method` `action=list`, `action=create`, `action=update`, `action=delete`): `list` gives method names, sections, signatures and line numbers; `create` declares the method and appends an implementation stub; `update` replaces the signature; `delete` removes declaration and implementation together.

### 4.4 Function groups and function modules

| ID | Collection | Capability | Layer | 7.50 | 7.54 | 8.16 |
| -- | ---------- | ---------- | ----- | ---: | ---: | ---: |
| D20 | `functions/groups` | Function group and function module source (`FUGR/F`) | ADT | create ADT ✅<br>read ADT ✅<br>update ADT ✅<br>delete ADT ✅ | | create ADT ✅<br>read ADT ✅<br>update ADT ✅<br>delete ADT ✅ |

- **D20** (`adt_function` `action=group_get`, `action=module_get`, `action=include_list`; `adt_object_create`, `adt_object_write`, `adt_object_delete`): `group_get`, `module_get` and `include_list` read the group and its modules, and creation, change and deletion go through `adt_object_create`, `adt_object_write` and `adt_object_delete`; a module source must carry the ADT inline signature, and a comment-block Local Interface is refused.

## 5. Dictionary

### 5.1 Tables (TABL/DT)

| ID | Collection | Capability | Layer | 7.50 | 7.54 | 8.16 |
| -- | ---------- | ---------- | ----- | ---: | ---: | ---: |
| E1 | `ddic/tables` | Table (`TABL/DT`) | ADT+Bridge | create ADT ➖ / Bridge ✅<br>read ADT ✅<br>update ADT ➖ / Bridge ✅<br>delete ADT ✅ | | create ADT ✅<br>read ADT ✅<br>update ADT ✅<br>delete ADT ✅ |
| E2 | `ddic/db/settings` | Table technical settings (`TABL/DT`) | ADT+Bridge | read ADT ➖ / Bridge ✅ | | read ADT ✅ |

- **E1** (`adt_ddic` `action=table_fields_get`; `adt_object_create`, `adt_object_write`, `adt_object_delete`): `table_fields_get` gives the fields and their key flags; when the name is not a table or a structure the answer says what it actually is instead of only "not found". `adt_object_create`, `adt_object_write` and `adt_object_delete` create, change and delete tables; on 8.16 the annotation the skeleton advertises has to be completed with `not null` before the write activates. 7.50 has no table object collection: creation and the change write go through the dictionary, a table created that way is active at once, and deletion uses the deletion service. **7.50 basis** - no resource: the 7.50 discovery declares no `ddic/tables`.
- **E2** (`adt_ddic` `action=table_settings_get`): reads the data class, size category and logging flag; read-only, no write is offered. 7.50 has no table settings collection, and the read comes from `DD09L` and `DD02L`. **7.50 basis** - no resource: the 7.50 discovery declares no `ddic/db/settings`.

### 5.2 Structures (TABL/DS)

| ID | Collection | Capability | Layer | 7.50 | 7.54 | 8.16 |
| -- | ---------- | ---------- | ----- | ---: | ---: | ---: |
| E3 | `ddic/structures` | Structure (`TABL/DS`) | ADT | create ADT ✅<br>read ADT ✅<br>update ADT ✅<br>delete ADT ✅ | | create ADT ✅<br>read ADT ✅<br>update ADT ✅<br>delete ADT ✅ |

- **E3** (`adt_ddic` `action=structure_fields_get`; `adt_object_create`, `adt_object_write`, `adt_object_delete`): `structure_fields_get` gives the fields and their key flags; creation uses `STRU`, and the skeleton is read before it is written (the skeleton keyword differs per release).

### 5.3 Data elements (DTEL/DE)

| ID | Collection | Capability | Layer | 7.50 | 7.54 | 8.16 |
| -- | ---------- | ---------- | ----- | ---: | ---: | ---: |
| E4 | `ddic/dataelements` | Data element (`DTEL/DE`) | ADT | create ADT ✅<br>read ADT ✅<br>update ADT ✅<br>delete ADT ✅ | | create ADT ✅<br>read ADT ✅<br>update ADT ✅<br>delete ADT ✅ |

- **E4** (`adt_ddic` `action=dtel_get`; `adt_object_create`, `adt_object_write`, `adt_object_delete`): `dtel_get` gives the type, length and the four labels; creation takes an XML document, and DDL text is refused with 400.

### 5.4 Domains (DOMA/DD)

| ID | Collection | Capability | Layer | 7.50 | 7.54 | 8.16 |
| -- | ---------- | ---------- | ----- | ---: | ---: | ---: |
| E5 | `ddic/domains` | Domain (`DOMA/DD`) | ADT+Bridge | create ADT ➖ / Bridge ✅<br>read ADT ➖ / Bridge ✅<br>delete ADT ➖ / Bridge ✅ | | create ADT ✅<br>read ADT ✅<br>update ADT ✅<br>delete ADT ✅ |

- **E5** (`adt_ddic` `action=domain_get`; `adt_object_create`, `adt_object_write`, `adt_object_delete`): `domain_get` gives the data type, length and fixed values; creation and the change write follow the skeleton and activate (8.16 `via: adt`, 7.50 `via: bridge`). 7.50 has no domain collection, so read, create and delete go through the dictionary: a created object only has an inactive version and needs one `adt_object_activate` before it can be read (measured: `domain_get` answers `E_NOT_FOUND` right after creation and gives the fixed values after activation). **7.50 basis** - no resource: the 7.50 discovery declares no `ddic/domains`.

### 5.5 Table types (TTYP/DA)

| ID | Collection | Capability | Layer | 7.50 | 7.54 | 8.16 |
| -- | ---------- | ---------- | ----- | ---: | ---: | ---: |
| E6 | `ddic/tabletypes` | Table type (`TTYP/DA`) | ADT+Bridge | create ADT ➖ / Bridge ✅<br>read ADT ➖ / Bridge ✅<br>delete ADT ➖ / Bridge ✅ | | create ADT ✅<br>read ADT ✅<br>delete ADT ✅ |

- **E6** (`adt_ddic` `action=table_type_get`; `adt_object_create`, `adt_object_delete`): `table_type_get` gives the row type, access mode and key definition; `accessType` is written with the creation document. 8.16 activates at creation; 7.50 has no table type collection, so read, create and delete go through the dictionary and a created object is inactive until one `adt_object_activate`. **7.50 basis** - no resource: the 7.50 discovery declares no `ddic/tabletypes`.

### 5.6 Lock objects (ENQU/DL)

| ID | Collection | Capability | Layer | 7.50 | 7.54 | 8.16 |
| -- | ---------- | ---------- | ----- | ---: | ---: | ---: |
| E7 | `ddic/lockobjects/sources` | Lock object (`ENQU/DL`) | ADT+Bridge | create ADT ➖ / Bridge ✅<br>read ADT ➖ / Bridge ✅<br>delete ADT ➖ / Bridge ✅ | | create ADT ✅<br>read ADT ✅<br>delete ADT ✅ |

- **E7** (`adt_ddic` `action=lock_object_get`, `action=lock_object_create`, `action=lock_object_delete`, `action=lock_object_modes_list`): `lock_object_get` reads the header and the lock parameters, `lock_object_create` only creates (`primaryTable`, `lockMode`, `parameters`, `secondaryTables`, `allowRfc`), `lock_object_delete` deletes, and `lock_object_modes_list` gives the 11 mode values. The key fields of the primary table are the default lock parameters; a SAP table cannot be a primary table and is refused. A delete always checks authorization, so `authorizationChecked` is always `true`. 7.50 has no lock object collection, so all three go through the dictionary and a created lock object is usable at once. On 8.16 creation uses the release's own resource (around several minutes, the ENQU generator runs inside the request); `via: "dictionary"` uses `DDIF_ENQU_PUT` plus ADT activation instead, about two seconds measured, and hands over the same readable definition. Read and delete go through ADT: the document of a standard lock object answers within a second, the document `GET` of an object this server created does not answer on 8.16 and the read falls back to `DDIF_ENQU_GET` after 8 seconds; `DELETE` reads back 404 once done. **This tool offers no update**: `lock_object_create` refuses an existing name with `E_UNSUPPORTED` (probed through the `DD25L` header), so a change means delete and recreate, or `adt_object_write type=ENQU`. A write cannot be verified by read-back: for an object this server created, the document `GET` and `LOCK` do not answer on 8.16, while objects other users created in the same collection read normally, so no `PUT` is offered. **7.50 basis** - no resource: the 7.50 discovery declares no `ddic/lockobjects/sources`.

### 5.7 Search helps

| ID | Collection | Capability | Layer | 7.50 | 7.54 | 8.16 |
| -- | ---------- | ---------- | ----- | ---: | ---: | ---: |
| E8 | - | Search help | ADT+Bridge | create ADT ➖ / Bridge ✅<br>read ADT ➖ / Bridge ✅<br>update ADT ➖ / Bridge ✅ | | create ADT ➖ / Bridge ✅<br>read ADT ✅<br>update ADT ➖ / Bridge ✅ |

- **E8** (`adt_ddic` `action=search_help_get`, `action=search_help_save`, `action=search_help_delete`; `adt_object_activate`): `search_help_get` reads the header, texts, parameters and included helps; `search_help_save` creates or changes one (`selectionMethod`, `helpParameters`, `textTable`, `exitFunction`, `hotkey`, and `create` decides whether it is registered anew) and activates in the same call by default, while `activate: false` leaves it to `adt_object_activate type=SHLP`; `search_help_delete` deletes one, and `adt_object_delete type=SHLP` is equivalent. Parameters of type `CLNT` and `LANG` cannot be written. After activation the read-back is the active version; with `activate: false` only the inactive one exists. The 7.50 read comes from the bridge through the in-system API; the 8.16 read goes through the data preview (`DD30L`/`DD32P`/`DD33V`/`DD31V`). The discovery advertises no `ddic/searchhelps` collection at all (filtering by `ddic/search` and by `shlp` gives 0 entries, only the APS/IAM `suso/searchhelp`), and the official ADT client has no search help editor, so create, change and delete have only the DDIF dictionary API and the bridge does them on both releases. **7.50 basis** - no resource: neither 7.50 nor 8.16 has a search help collection, so a definition only goes through DDIF.

### 5.8 Message classes (MSAG/N)

| ID | Collection | Capability | Layer | 7.50 | 7.54 | 8.16 |
| -- | ---------- | ---------- | ----- | ---: | ---: | ---: |
| E9 | `messageclass` | Message class (`MSAG/N`) | ADT | create ADT ✅<br>read ADT ✅<br>update ADT ✅<br>delete ADT ✅ | | create ADT ✅<br>read ADT ✅<br>update ADT ✅<br>delete ADT ✅ |

- **E9** (`adt_ddic` `action=message_class_get`, `action=message_class_save`, `action=message_class_delete`, `action=message_class_longtext_get`; `adt_object_create`): `message_class_get`, `message_class_save` and `message_class_delete` read and write a message class, `messages` upserts by number, `deletedMessages` removes numbers and `message_class_longtext_get` reads one long text.

## 6. CDS, RAP and services

### 6.1 Data definitions (DDLS/DF)

| ID | Collection | Capability | Layer | 7.50 | 7.54 | 8.16 |
| -- | ---------- | ---------- | ----- | ---: | ---: | ---: |
| F1 | `ddic/ddl/sources` | Data definition (`DDLS/DF`) | ADT | create ADT ✅<br>read ADT ✅<br>update ADT ✅<br>delete ADT ✅ | | create ADT ✅<br>read ADT ✅<br>update ADT ✅<br>delete ADT ✅ |
| F2 | `ddic/ddl/dependencies` | CDS dependency graph (`DDLS/DF`) | ADT | create ADT ✅<br>read ADT ✅<br>update ADT ✅<br>delete ADT ✅ | | create ADT ✅<br>read ADT ✅<br>update ADT ✅<br>delete ADT ✅ |
| F3 | `ddic/ddl/elementinfo` | CDS field information (`DDLS/DF`) | ADT | create ADT ✅<br>read ADT ✅<br>update ADT ✅<br>delete ADT ✅ | | create ADT ✅<br>read ADT ✅<br>update ADT ✅<br>delete ADT ✅ |
| F4 | `ddic/ddl/validation` | Data definition validation (`DDLS/DF`) | ADT | validate ADT ✅<br>check ADT ➖ | | validate ADT ✅<br>check ADT ✅ |
| F5 | `aunit/dbtestdoubles/cds` | CDS test doubles (`DDLS/DF`) | ADT | create ADT ➖<br>read ADT ➖<br>update ADT ➖<br>delete ADT ➖ | | create ADT ✅<br>read ADT ✅<br>update ADT ✅<br>delete ADT ✅ |

- **F1** (`adt_object_create`, `adt_object_read`, `adt_object_write`, `adt_object_delete`; `adt_ddic` `action=ddl_create_statements_get`): `adt_object_create`, `read`, `write` and `delete` cover the whole DDL source lifecycle; `adt_ddic action=ddl_create_statements_get` generates the view-creating SQL from a source (8.16 adds `statementType`, 7.50 gives `type: VIEW/DV`). An entity name may differ from the DDL source name, and a DCL uses the entity name.
- **F2** (`adt_cds` `action=dependencies_get`): reads the dependency graph, each entry with its `depth` (1 is an entity the view reads directly) and the answer adds a `direct` count; `withAssociations` follows associations and `dependencyLevel` sets the depth; 8.16 adds `dbExists` and `acState`, and the nodes of its `RELATED_OBJECTS_TREE` section carry no `RELATION`, so they are not dependencies and do not appear in the list.
- **F3** (`adt_cds` `action=element_get`): reads type, length and the four labels by `VIEW.FIELD`; a field that is not exposed answers `found: false`, an expression field has no `ddicDataElement`, and nested components (the table a field belongs to, for instance) are given separately in `members`.
- **F4** (`adt_cds` `action=ddl_validation_check`, `action=migration_check`): `ddl_validation_check` requires `packageName` and `description` (a missing `packageName` is refused before the request, with a note that `$TMP` needs no request) and answers whether the name is usable (`usable`, `severity`); `migration_check` asks whether a DDIC view can become a view entity (7.50 has no such service). **On 7.50 there is no bridge for the check**: the DDLS check and parse entry points live in `CL_DD_DDL_HANDLER` (`CHECK`, `GET_OBJDEF_FROM_SRC`) and `CL_DD_DDL_VIEW` (`CHECK`), and none of the 37 and 47 methods of those two classes is public, so the bridge cannot reach them inside the system either; the only public path is activation (`ACTIVATE`), which writes the object and so does not satisfy "check without writing". **7.50 basis** - no resource: 7.50 declares `ddic/ddl/validation` but no `ddic/ddl/migration/*`, so the migration check has no service to call, and the DDLS check has no public system entry.
- **F5** (`adt_cds` `action=test_dependencies_get`, `action=test_fields_get`, `action=test_validation_check`, `action=test_cases_list`): these four give a test double's dependencies, fields and suggested cases; `test_fields_get` separates associations (`type=NODE`, or a name starting with a dot) from columns, `count` counts columns only and associations are in `associations`; `keyFlag` comes from the service's own `KEYFIELD`, not from a DDIC key. **7.50 basis** - no resource: the 7.50 discovery declares no `aunit/dbtestdoubles/cds`.

### 6.2 Access control definitions (DCLS/DL)

| ID | Collection | Capability | Layer | 7.50 | 7.54 | 8.16 |
| -- | ---------- | ---------- | ----- | ---: | ---: | ---: |
| F6 | `acm/dcl/sources` | Access control definition (`DCLS/DL`) | ADT | create ADT ✅<br>read ADT ✅<br>update ADT ✅<br>delete ADT ✅ | | create ADT ✅<br>read ADT ✅<br>update ADT ✅<br>delete ADT ✅ |

- **F6** (`adt_cds` `action=dcl_get`; `adt_object_create`, `adt_object_read`, `adt_object_write`, `adt_object_delete`): `dcl_get` reads the source and `adt_object_create`, `read`, `write` and `delete` cover the whole lifecycle; the authorization object is the view entity name; on 7.50 `@MappingRole: true` must carry `aspect pfcg_auth(...)`.

### 6.3 Metadata extensions (DDLX/EX)

| ID | Collection | Capability | Layer | 7.50 | 7.54 | 8.16 |
| -- | ---------- | ---------- | ----- | ---: | ---: | ---: |
| F7 | `ddic/ddlx/sources` | CDS metadata extension (`DDLX/EX`) | ADT | create ADT ➖<br>read ADT ➖<br>update ADT ➖<br>delete ADT ➖ | | create ADT ✅<br>read ADT ✅<br>update ADT ✅<br>delete ADT ✅ |

- **F7** (`adt_cds` `action=ddlx_get`; `adt_object_create`, `adt_object_read`, `adt_object_write`, `adt_object_delete`): `ddlx_get` reads the source and the four write actions cover the lifecycle; the base view needs `@Metadata.allowExtensions: true` and an extension needs at least one annotation (`SDDIC_ADT_DDLX 014`/`065`). **7.50 basis** - no resource: the 7.50 discovery declares no `ddic/ddlx/sources`.

### 6.4 Service definitions (SRVD/SRV)

| ID | Collection | Capability | Layer | 7.50 | 7.54 | 8.16 |
| -- | ---------- | ---------- | ----- | ---: | ---: | ---: |
| F8 | `ddic/srvd/sources` | Service definition (`SRVD/SRV`) | ADT | create ADT ➖<br>read ADT ➖<br>update ADT ➖<br>delete ADT ➖ | | create ADT ✅<br>read ADT ✅<br>update ADT ✅<br>delete ADT ✅ |

- **F8** (`adt_cds` `action=srvd_get`; `adt_object_create`, `adt_object_read`, `adt_object_write`, `adt_object_delete`): `srvd_get` reads the source and the four write actions cover the lifecycle; exposing the same entity twice warns `SDDIC_ADT_SRVD 010` and an extension (DDLX) cannot be an exposed object (`004`). **7.50 basis** - no resource: the 7.50 discovery declares no `ddic/srvd/sources`.

### 6.5 Behavior definitions (BDEF/BDO)

| ID | Collection | Capability | Layer | 7.50 | 7.54 | 8.16 |
| -- | ---------- | ---------- | ----- | ---: | ---: | ---: |
| F9 | `bo/behaviordefinitions` | Behavior definition (`BDEF/BDO`) | ADT | create ADT ➖<br>read ADT ➖<br>update ADT ➖<br>delete ADT ➖<br>validate ADT ➖ | | create ADT ✅<br>read ADT ✅<br>update ADT ✅<br>delete ADT ✅<br>validate ADT ✅ |
| F10 | `bo/behaviordefinitions` | RAP handler skeleton for the behavior pool (`BDEF/BDO`) | ADT+MCP | create ADT ➖<br>read ADT ➖<br>update ADT ➖<br>delete ADT ➖ | | create ADT ✅<br>read ADT ✅<br>update ADT ✅<br>delete ADT ✅ |

- **F9** (`adt_cds` `action=rap_bo_structure_get`, `action=bdef_validation_check`; `adt_object_create`, `adt_object_write`, `adt_object_delete`): `rap_bo_structure_get` reads the entities and the allowed operations, and the three write actions create, change and delete; `bdef_validation_check` posts the stored source to `bo/behaviordefinitions/validation` and reports the answer, because the activation of a freshly created BDEF answers `Type "<its own name>" is unknown` whatever the source says; it needs a release that publishes that collection (7.50 answers `E_CAPABILITY_MISSING`). A BDEF name must equal the root view entity name, and the `managed` block needs `persistent table` and `lock master`. `operations` lists only the enabled standard operations (`create`, `update`, `delete`, `read`, `lock`, `authorization_get`). **7.50 basis** - no resource and no bridge path: the 7.50 discovery declares no `bo/behaviordefinitions`, and a behaviour definition is an object type that release's kernel does not have, so there is nothing in-system to call either.
- **F10** (`adt_cds` `action=rap_handler_skeleton_create`; `adt_object_create`): `adt_object_create classCategory=behaviorPool behaviorDefinition=<BDEF>` writes the `FOR BEHAVIOR OF` class and `rap_handler_skeleton_create` generates the `lhc_*` handlers and activates; `pool`, `dryRun` and `transportRequest` are adjustable, and without `pool` the implementation class the BDEF names is used, which may carry a namespace. **7.50 basis** - no resource and no bridge path: the 7.50 discovery declares no `bo/behaviordefinitions`, and a behaviour definition is an object type that release's kernel does not have, so there is nothing in-system to call either.

### 6.6 Annotation definitions (DDLA/ADF)

| ID | Collection | Capability | Layer | 7.50 | 7.54 | 8.16 |
| -- | ---------- | ---------- | ----- | ---: | ---: | ---: |
| F11 | `ddic/ddla/sources` | CDS annotation definition (`DDLA/ADF`) | ADT+Bridge | read ADT ➖ / Bridge ✅ | | read ADT ✅ |

- **F11** (`adt_ddic` `action=annotation_definition_get`): reads the definition source, the description and the runtime elements generated by `DDLA_RT_HEADER`. **No write and no delete**: the ADT create resource requires `S_DDLACRUD` and the DDIC persistence class no longer exists on 8.16, so no path is available to every user; create the definition in Eclipse. **7.50 basis** - no resource: the 7.50 discovery declares no `ddic/ddla/sources`.

### 6.7 Service bindings (SRVB/SVB)

| ID | Collection | Capability | Layer | 7.50 | 7.54 | 8.16 |
| -- | ---------- | ---------- | ----- | ---: | ---: | ---: |
| F12 | `businessservices/bindings` | Service binding type (`SRVB/SVB`) | ADT | read ADT ➖ | | read ADT ✅ |
| F13 | `businessservices` | Service binding publish (`SRVB/SVB`) | ADT | create ADT ➖<br>read ADT ➖<br>delete ADT ➖ | | create ADT ✅<br>read ADT ✅<br>delete ADT ✅ |

- **F12** (`adt_cds` `action=srvb_types_list`): reads `srvb_types_list` and answers the binding types (`INA`, OData V2/V4, `SQL`); 7.50 publishes no such collection, answers 404 and has no `SRV*` type in its object type registry, so no publish chain can be built there. **7.50 basis** - no resource: the 7.50 discovery declares no `businessservices/bindings`.
- **F13** (`adt_release_service` `action=publish`, `action=unpublish`): publishes and unpublishes a binding: `bindingType` selects OData V2 or V4 and `serviceName`/`serviceVersion` override the service name; deleting a binding unpublishes first and clears the `IWSG`/`IWOM` rows; in a client whose category is Customizing, OData V4 is refused by `RAP_SERVICES_ADT 021` (OData V2 is not affected). **7.50 basis** - no resource: the 7.50 discovery declares no `businessservices`.

## 7. Enhancement

This chapter records the enhancement collections the ADT discovery publishes, one collection per
capability. Whether a collection is available on a release is written in the capability's own release
cells and bullet; the `7.54` column was not measured and stays empty.

### 7.1 Enhancement spots (ENHS)

| ID | Collection | Capability | Layer | 7.50 | 7.54 | 8.16 |
| -- | ---------- | ---------- | ----- | ---: | ---: | ---: |
| G1 | `enhancements/enhsxsb` | BAdI definition (`ENHS`) | ADT+Bridge | create ADT ➖ / Bridge ✅<br>read ADT ✅ | | create ADT ✅<br>read ADT ✅<br>update ADT ✅<br>delete ADT ✅ |
| G2 | `enhancements/enhsxs` | Enhancement spot (`ENHS`) | ADT+Bridge | create ADT ➖ / Bridge ✅<br>read ADT ✅ | | create ADT ✅<br>read ADT ✅<br>delete ADT ✅ |
| G3 | `enhancements/enhsxs` | Content guard of an enhancement spot (`ENHS`) | ADT+Bridge | delete ADT ✅ / Bridge ✅ | | delete ADT ✅ |

- **G1** (`adt_enhancement` `action=badi_definition_list`, `action=badi_definition_create`, `action=badi_definition_update`, `action=badi_definition_delete`): `badi_definition_list` lists the BAdI definitions of an enhancement spot, and `badi_definition_create`, `badi_definition_update` and `badi_definition_delete` create, change and delete a definition with `name`, `spot`, `interface`, `singleUse` and `defaultClass`. An interface with `EXPORTING` or `RETURNING` must be single-use. The delete order is implementation first, then definition, then spot; when it cannot be done the answer carries the system's own words. A BAdI definition is read over ADT; 7.50 creation goes through the enhancement framework and the interface must include `IF_BADI_INTERFACE` (measured: the framework accepts `IF_SERIALIZABLE_OBJECT` but the spot does not list it, while `IF_EX_ME_PROCESS_PO_CUST` works). `enhsxsb/validation` exists in the discovery with 0 GET and 0 POST, so there is no validation action to call. A classic SE19 BAdI implementation has no ADT collection and no entry in the official client, so this chapter does not cover it. **7.50 basis** - no resource: the 7.50 discovery declares no `enhancements/enhsxsb`.
- **G2** (`adt_enhancement` `action=spot_list`, `action=spot_get`, `action=spot_create`, `action=spot_update`, `action=spot_delete`): those five actions with `name`, `packageName`, `shortText` and `transportRequest`; a spot in a transportable package needs a request (sent as `?corrNr=`), and a delete only applies to a spot with no content. Creation and deletion are decided by the read-back, and a delete answer carries `via` and `verifiedBy`. `spot_list` only lists `ENHS/XSB` that ADT can serve; a `name` that matches nothing is refused with `E_NOT_FOUND`. 7.50 has no enhancement spot collection, so create, change and delete go through the enhancement framework: creation activates at once (`ZATLAS_SPOT1` measured, create/shorttext/save/activate/unlock all 0), a delete only applies to an empty spot, and `spot_get` on a HOOK_DEF-like spot is refused with 500 by the 7.50 backend (the technique is not supported on that release). `enhsxs/validation` is a path with no callable operation either (0 GET, 0 POST), and `enhsxsb/search` is 0/0 as well: it is the path `spot_list` uses and is not exposed as an action. **7.50 basis** - no resource: the 7.50 discovery declares no `enhancements/enhsxs`, and a document POST there trips an assertion in `CL_ENH_ADT_ENHS_OBJ_PERSIST`, so create, change and delete go through the framework.
- **G3** (`adt_enhancement` `action=spot_delete`, `action=implementation_delete`): both first decide from the deletion service or the object document whether the content is empty: an object holding a BAdI definition or a plugin is refused with `E_UNSUPPORTED` and the answer says to delete the inner object first. On 8.16 both the implementation delete and the spot delete go through ADT (`implementation_delete`, `spot_delete` and `badi_definition_delete` share one document route); on 7.50 the implementation delete uses the ADT `enhoxh` document and the spot delete goes through the enhancement framework (`ZATLAS_SPOT1` measured, seven steps with subrc 0, `via: framework`).

### 7.2 Enhancement implementations (ENHO)

| ID | Collection | Capability | Layer | 7.50 | 7.54 | 8.16 |
| -- | ---------- | ---------- | ----- | ---: | ---: | ---: |
| G4 | `enhancements/enhoxh` | BAdI implementation (`ENHO`) | ADT+Bridge | create ADT ➖ / Bridge ✅<br>read ADT ✅<br>update ADT ✅<br>delete ADT ✅ | | create ADT ✅<br>read ADT ✅<br>update ADT ✅<br>delete ADT ✅ |
| G5 | `enhancements/enhoxhh` | Implicit enhancement hook (`ENHO`) | ADT+Bridge | create ADT ➖ / Bridge ✅<br>read ADT ➖ / Bridge ✅<br>update ADT ➖ / Bridge ✅<br>delete ADT ✅ | | create ADT ✅<br>read ADT ✅<br>update ADT ✅<br>delete ADT ✅ |

- **G4** (`adt_enhancement` `action=implementation_list`, `action=implementation_get`, `action=implementation_create`, `action=implementation_update`, `action=implementation_delete`): `implementation_create` creates the implementation and generates its class, `implementation_list` and `implementation_get` read it, `implementation_update` changes `active` and the bound class, and `implementation_delete` deletes it; 8.16 uses `enhoxhb` and 7.50 uses `enhoxh`. The read of an implementation goes through ADT. The collection of an implementation moved between releases: on 7.50 a BAdI implementation is in `enhoxh` and from 8.16 in `enhoxhb`; the `validation` of both collections is 0 GET and 0 POST, so there is no separate validation action. On 8.16 create, change and delete all go through ADT: `implementation_create` (`enhoxhb` plus the implementing class `ZCL_ATLAS_BADI1`), `implementation_update` (the `active` switch) and `implementation_delete` were all measured green; on 7.50 creation goes through the enhancement framework (`ZATLAS_IMPL2`, which generated `ZCL_IM_ATLAS_IMPL2` with 13 methods, `via: framework`) while change and delete use the `enhoxh` ADT document (`via: adt` for both the `active` switch and the delete). **7.50 basis** - no resource: the 7.50 discovery declares no `enhancements/enhoxhb`, and a document POST on `enho` there trips an assertion in `CL_ENH_ADT_ENHO_OBJ_PERSIST`, so creation goes through the framework.
- **G5** (`adt_enhancement` `action=hook_options_list`, `action=source_get`, `action=source_save`): `hook_options` lists the enhancement positions, `implementation_create` creates one (`program`, `option`, `source`), `source_get` and `source_save` read and write the body (`hookId`), and `implementation_delete` deletes. 7.50 has no implicit enhancement option list (`hook_options` answers `E_CAPABILITY_MISSING`, the option has to be given as `\PR:<program>\IC:<include>\SE:END\EI`), but create, read and change go through the enhancement framework: `implementation_create` (`ZATLAS_HOOK2`, create/shorttext/original/add/save/activate/unlock all 0, `via: framework`), `source_get` (lists hook 1 with the body) and `source_save` (load/modify/save/activate/unlock all 0), while delete uses the `enhoxh` ADT document; on 8.16 `hook_options` and `source_get` go through ADT. `enhoxhh/validation` is 0 GET and 0 POST as well, so there is no separate validation action. On 8.16 create, read, change and delete all go through ADT (measured): `implementation_create` handed back `ZATLAS_HOOK1` with `adt-create`, `adt-lock`, `adt-write` and `adt-activate` all at subrc 0 (`via: adt`), `source_save` rewrote the body with the same result, and `implementation_delete` deleted through `adt-check` and `adt-delete`. The document root must be `{http://www.sap.com/adt/enhancements/enho}enhancement`: `scpObject` from the official EMF model is refused with 400 ("the system expects the element ...enhancement"). **7.50 basis** - no resource: `enhoxhh` does not exist on 7.50 and a document POST on `enho` trips an assertion in `enhoxh`, so create and change go through the framework.

## 8. Transport requests

### 8.1 Transport requests

| ID | Collection | Capability | Layer | 7.50 | 7.54 | 8.16 |
| -- | ---------- | ---------- | ----- | ---: | ---: | ---: |
| H1 | `cts/transportrequests` | Transport requests and tasks | ADT | read ADT ✅ | | read ADT ✅ |
| H2 | `cts/transportrequests` | Creating a transport request, its attributes and targets | ADT+Bridge | create ADT ✅<br>read ADT ➖ / Bridge ✅ | | create ADT ✅<br>read ADT ✅<br>delete ADT ✅ |
| H3 | `cts/transportrequests` | Transport request | ADT | read ADT ✅<br>check ADT ✅ | | read ADT ✅<br>check ADT ✅ |
| H4 | `cts/transportrequests` | Releasing a transport request | ADT+Bridge | release ADT ➖ / Bridge ✅ | | release ADT ✅<br>delete ADT ✅ |

- **H1** (`adt_transport` `action=list`, `action=get`): `list` filters by `query`, `user`, date and `requestStatus`, and `action=get` gives one request's tasks and objects. `requestStatus` takes the official values (`D` modifiable, `P` waiting for release, `O` being released, `R` released) and filters on **each row's own** status: a modifiable request may hold released tasks, which are not listed; a task under someone else's request carries `parent`, and `parentStatus` is added when that request is not in the result.
- **H2** (`adt_transport` `action=create`, `action=attributes_get`, `action=targets_list`, `action=projects_list`): `create` creates a request (`description`, `requestType`, `target`, `transportLayer`, `packageName`, `user`) and reads its task back, using the package's transport layer when none is given; `attributes`, `targets` and `projects` are the value helps for attributes, targets and projects. 7.50 publishes none of those templates, so the same values come from the bridge reading the organiser's own tables (`TMSCSYS` targets, attributes used in `E070A`, `CTSPROJECT` projects); the attribute list holds only the used ones because that release has no registry table, and the answer carries `notes` saying so. A created request must read its task back, and a failure to do so answers `E_CHECK_FAILED` and withdraws the empty request instead of reporting success. `SCTS_ADT_MSG 009` (request locked) drops this session and resends once, and the answer carries `sessionDropped`. **7.50 basis** - no resource: `cts/transportrequests` exists but 7.50 declares no attribute value help template (only `{?targets}`).
- **H3** (`adt_transport` `action=diff_get`, `action=check`): `diff_get` compares each object of the request with the current working area and answers `changed`; `check` decides whether an object needs a request (`needsRequest`, `result`, `packageOfObject`).
- **H4** (`adt_transport` `action=release`, `action=delete`): `release` releases a request (`releaseTasks` decides whether the tasks go first) and `delete` deletes one; both drop this session afterwards, otherwise the next `create` answers that the request is locked (`SCTS_ADT_MSG 009`). A request that already carries object rows cannot be deleted and has to be released. The export after a release can fail on its own: `ok: true` and `exportError` in one answer mean the request was released and the export did not finish. The 7.50 release resource only answers a SAP GUI navigation, and it answers `E_OBJECT_NOT_READY` when the bridge is off; delete works on 7.50. **7.50 basis** - no resource: 7.50 has no release template, so a release answers the SAP GUI navigation `/sap/bc/adt/vit/tm/releasejobs/...?tmNavigationId=...`, and its discovery declares no `tm/*` collection at all.

## 9. Quality

### 9.1 ABAP Test Cockpit

| ID | Collection | Capability | Layer | 7.50 | 7.54 | 8.16 |
| -- | ---------- | ---------- | ----- | ---: | ---: | ---: |
| I1 | `atc/worklists` | ABAP Test Cockpit | ADT | run ADT ✅<br>read ADT ✅ | | run ADT ✅<br>read ADT ✅ |
| I2 | `atc/autoqf/worklist` | ATC quick fixes | ADT | read ADT ➖ | | read ADT ✅ |
| I3 | `quickfixes/evaluation` | Persistent quick fixes | ADT | read ADT ✅ | | read ADT ✅ |

- **I1** (`adt_atc` `action=run`, `action=result_get`, `action=finding_get`, `action=variants_list`): `run` executes a check variant (`objects`, `checkVariant`), `result` gives priority counts, `finding` gives one finding, `quickfixes` asks which findings can be fixed automatically and `variants_list` lists the variants; the verdict is read from `checkId`/`messageId`.
- **I2** (`adt_atc` `action=quickfixes_list`): for a check that offers no automatic fix, `autoQuickfixProposal` answers an empty document (every `quickfixFlags` of the finding is false), which is a normal answer; a proposal document is answered by `checkMessages` (the check messages) and `selections` (`id`, `title`, the `findingUri` of the owning finding), with the raw document in `raw`; 7.50 answers 404 on that collection (`E_CAPABILITY_MISSING`). **7.50 basis** - no resource: the 7.50 discovery declares no `atc/autoqf/worklist` (ATC itself has `atc/runs`, `atc/results` and `atc/worklists`, the quick fix worklist does not exist).
- **I3** (`adt_atc` `action=quickfix_get`, `action=quickfix_apply`): `quickfix_get` asks which quick fixes this client offers on an object and requires `markerIds` (the finding's `quickfixInfo`) and `markerUri` (the finding's `location`, with `#start=line,col`, from which the server builds its scan result; a missing one is refused with `OBJECTS_OBJREF_NOT_ASSIGNED`); each candidate answers its own `uri`, `type`, `name`, `description`, an optional `userContent` and the `affectedObjects`; `markerIdIsFilter` defaults to `false`, `filter` is a server-side text filter and `maxResults` truncates the list. `quickfix_apply` asks for a proposal with a candidate's `uri`, the same source and the same `markerUri` and answers `deltas` (each with a `uri` carrying `#start=...;end=...`, a `type`, a `name` and the new `content`) and `messages`; neither action writes any object. Measured on 7.50 (`ZATLAS_QF1` with one `SELECT *`, one finding from the `PERFORMANCE_DB` variant): the evaluation document of `quickfixes/evaluation` was accepted (`documentAccepted: true`) but that release produced no candidate for the finding (`count: 0`), and the batch proposal endpoint answered 404 "no suitable resource found" for the same finding, which means there is no proposal rather than a missing resource, so `quickfix_apply` has nothing to write there.

### 9.2 ABAP Unit and coverage

| ID | Collection | Capability | Layer | 7.50 | 7.54 | 8.16 |
| -- | ---------- | ---------- | ----- | ---: | ---: | ---: |
| I4 | `abapunit/testruns` | ABAP Unit | ADT | run ADT ➖ | | run ADT ✅ |
| I5 | `abapunit/testruns` | Statement coverage of an ABAP Unit run | ADT | coverage ADT ✅ | | coverage ADT ✅ |

- **I4** (`adt_quality` `action=unit_run`): runs tests and answers `methods`/`passed`/`failed` with the assertion values and the source lines; `riskLevels` selects the risk levels and `objects` runs several at once, each entry carrying its own type - a call that names its work in `objects` needs no top-level `type`, one that uses `name` needs both. 7.50 is switched off by `SAUNIT_CLIENT_SETUP` (`E_UNIT_PROHIBITED`). **7.50 basis** - a system switch: `abapunit/testruns` exists, and the refusal comes from the system setting that prohibits ABAP Unit (`SAUNIT_CLIENT_SETUP`, `E_UNIT_PROHIBITED`).
- **I5** (`adt_quality` `action=coverage_run`): runs the same tests and takes the measurements, answering statement and branch counters; when execution is switched off on the release the answer is ➖ with `reason: execution-prohibited`.

### 9.3 Cleanup and formatting

| ID | Collection | Capability | Layer | 7.50 | 7.54 | 8.16 |
| -- | ---------- | ---------- | ----- | ---: | ---: | ---: |
| I6 | `abapsource/cleanup/source` | ABAP source cleanup | ADT | cleanup ADT ✅ | | cleanup ADT ✅ |
| I7 | - | ABAP pretty printer on source | ADT | format ADT ✅ | | format ADT ✅ |

- **I6** (`adt_quality` `action=cleanup_run`): reads the working area (the draft when an inactive draft exists) and removes the unused variables of the source (statically declared ones; an inline `DATA(...)` is not one of them); on `changed: true` the line counts go into `inputLines`/`outputLines`, and `readFrom` says which version was read. Nothing is stored (`note` points at `adt_object_write` to write it back).
- **I7** (`adt_format`): returns the formatted source from `/sap/bc/adt/abapsource/prettyprinter`; the verdict is that the service really answered a formatted result (`changed: true`), while line breaks and case style differ per release and `outputLines` is the number of lines answered.

## 10. Runtime diagnostics

### 10.1 Dumps

| ID | Collection | Capability | Layer | 7.50 | 7.54 | 8.16 |
| -- | ---------- | ---------- | ----- | ---: | ---: | ---: |
| J1 | `runtime/traces/abaptraces` | Short dump (ST22) | ADT+Bridge | read ADT ✅ / Bridge ✅ | | read ADT ✅ |

- **J1** (`adt_dump` `action=list`, `action=get`): `list` gives dumps (`user`, `error`, `program`, `maxResults`) and `get` gives the kind, the program and the failing position; `list` reads the Atom feed of `/runtime/dumps`, a single document exists only on 8.16, and 7.50 reads the same kind of information through a SNAP helper. The feed answers one page per call: `from`/`to` are the feed's own paging bounds, the answer gives `page` (`first`/`complete`) and `nextTo` (the `to` of the next page), `total` is the count of that page rather than of the whole table, `to` is inclusive, and the boundary row appears again as the first row of the next page.

### 10.2 Traces

| ID | Collection | Capability | Layer | 7.50 | 7.54 | 8.16 |
| -- | ---------- | ---------- | ----- | ---: | ---: | ---: |
| J2 | - | ABAP trace (ST12) | ADT | read ADT ✅ | | read ADT ✅ |
| J3 | `crosstrace` | ABAP Cross Trace | ADT+Bridge | read ADT ➖ / Bridge ✅ | | read ADT ✅ |

- **J2** (`adt_trace` `action=list`, `action=hitlist_get`): `list` gives the trace files (`user`, `maxResults`) and `hitlist` ranks calls, methods and their share by `gross`, `net`, `procedural` or `count`.
- **J3** (`adt_crosstrace` `action=list`, `action=get`): `list` needs cross trace records in the system (with none it answers 0 and says to record and keep one in ST12); 7.50 publishes no `crosstrace` and answers `E_CAPABILITY_MISSING` listing system and term. **7.50 basis** - no resource: the 7.50 discovery declares no `crosstrace`.

### 10.3 SQL Monitor

| ID | Collection | Capability | Layer | 7.50 | 7.54 | 8.16 |
| -- | ---------- | ---------- | ----- | ---: | ---: | ---: |
| J4 | `sqlm` | SQL Monitor (SQLM) | ADT | read ADT ✅ | | read ADT ✅ |

- **J4** (`adt_sql_monitor` `action=snapshots_list`, `action=object_get`): reads the aggregate list of `/sap/bc/adt/sqlm/data`; with no snapshot it answers 0 and says to run SQLM and keep a snapshot first.

### 10.4 Dynamic logpoints (DLP)

| ID | Collection | Capability | Layer | 7.50 | 7.54 | 8.16 |
| -- | ---------- | ---------- | ----- | ---: | ---: | ---: |
| J5 | `dlp/logpoints` | Dynamic logpoint (DLP) | ADT+Bridge | read ADT ➖ / Bridge ✅ | | read ADT ✅ |

- **J5** (`adt_logpoint` `action=list`, `action=get`, `action=check`, `action=create`, `action=update`, `action=delete`, `action=deactivate`, `action=servers_list`): `list` reads the logpoints the client holds (`adtUri`, `user`, `usageType`, `forceRtmUpdate` filter it, and without a filter it reads the full document), `get` reads one document with its ETag and `check` asks whether a source position accepts a logpoint; `create` reads the created logpoint back from the `Location` it answered, `update` reads, changes, writes and reads back, `delete` confirms 404, `deactivate` writes `activation@state` as `D` the way the official client does, and `servers_list` makes the application servers refresh their log buffer. The contract comes from `logpoint.xsd` and `IAdtLogpointService` of `com.sap.adt.logpoint`: namespace `.../categories/dynamiclogpoints`, media types `dlp.logpoint+xml`, `dlp.logpointlist+xml`, `dlp.logpointlistfull+xml`, `dlp.locationcheck+xml` and `dlp.logservers+xml`. 7.50 publishes no `/sap/bc/adt/dlp` collection at all; the reading half comes from the bridge, which reads `DLP_LOGPOINTS`/`DLP_LOGPOINTS_XT` as the engine persists them (`list` and `get` take the bridge when the collection is absent and answer `via: bridge`), while `create`, `update`, `delete`, `deactivate`, `check` and `servers_list` still need a release that publishes the collection. The recorded log entries are not modelled: the media type exists, but neither the discovery document nor the official client names a resource that reads entries. **7.50 basis** - no resource: the 7.50 discovery declares no `dlp/logpoints`.

### 10.5 Application logs

| ID | Collection | Capability | Layer | 7.50 | 7.54 | 8.16 |
| -- | ---------- | ---------- | ----- | ---: | ---: | ---: |
| J6 | - | Application log (SLG1) | ADT+Bridge | read ADT ✅ / Bridge ✅ | | read ADT ✅ / Bridge ✅ |

- **J6** (`adt_application_log` `action=logs_list`, `action=messages_list`, `action=objects_list`): `objects_list` reads the SLG0 catalogue as two plain tables (`BALOBJ` objects, `BALSUB` subobjects) through the DDIC preview route, so a pattern is applied by the server; `logs_list` reads the header table `BALHDR` over the freestyle preview where the release serves it and over the bridge (`TABLE.DUMP`) where it does not (7.50 answers that route without reading the statement); `messages_list` reads one log's messages through the released log API (`BAL_DB_LOAD`, then `BAL_LOG_READ` with `i_read_texts = abap_true`) in the `BUSINESSLOG.MESSAGES` module, because `BALDAT` is a cluster table that SQL cannot open. The filters are `object`, `subobject`, `externalNumber`, `user`, `fromDate`, `toDate`, `onlyWithErrors` and `maxResults`, and `logHandle` names the log whose messages are read. All three actions require `data_preview`.

## 11. Data

### 11.1 Data preview

| ID | Collection | Capability | Layer | 7.50 | 7.54 | 8.16 |
| -- | ---------- | ---------- | ----- | ---: | ---: | ---: |
| K1 | `datapreview` | Data preview | ADT | read ADT ✅ | | read ADT ✅ |
| K2 | `datapreview/freestyle` | Free-form data preview | ADT | read ADT ✅ | | read ADT ✅ |
| K3 | `datapreview` | Previewing CDS view data by DDL source name | ADT | read ADT ✅ | | read ADT ✅ |

- **K1** (`adt_data_preview`): with `source=ddic` it answers columns and rows by entity name through `POST /datapreview/ddic`; `rowNumber` is the caller's ceiling, the service answers one row more and the answer is truncated to the ceiling.<br>With `filter` it takes the free-form route and the statement is `SELECT <columns> FROM <entity> WHERE <filter>`: `columns` defaults to `*`, and a release that only executes aggregate statements (7.50) needs the column list (see K2). `source=cds` reads the same row document by DDL source name.
- **K2** (`adt_data_sql`): executes one read-only `SELECT`; a write statement is refused by `policy.sqlKeywords` before the request. The answer carries `rewritten` (an array of `group-by` and `paren`) and a `note` that says what changed, and `rewritten` is absent when the statement that travels is the one that was sent; a statement retried after the Web Dynpro preview refused it carries `rewrittenNote` instead. Statement length, column names and parenthesis style are covered in chapter 14.
- **K3** (`adt_data_preview` `source=cds`): reads a DDL source through `POST /datapreview/cds` (parameter `ddlSourceName`) and answers columns and rows, with the route field `route: cds`.

## 12. Bridge (RFC)

### 12.1 Classic screens (dynpro)

| ID | Collection | Capability | Layer | 7.50 | 7.54 | 8.16 |
| -- | ---------- | ---------- | ----- | ---: | ---: | ---: |
| L1 | `features/bridge/dispatch` | Classic screen (dynpro) | Bridge | read ADT ➖ / Bridge ✅ | | read ADT ➖ / Bridge ✅ |

- **L1** (`adt_screen` `action=list`, `action=read`, `action=create`, `action=update`, `action=delete`): reading and writing classic screens: `create` builds a screen on a program (number, type, size, fields and flow logic) and reads it back; `read` gives fields and flow logic; `update` reads the current state and writes the whole screen from the fields, flow, size and description the caller gives, keeping the current value of anything omitted; `delete` deletes a screen and `list` gives the remaining ones. `create` and `update` activate at once when they succeed; an inactive screen stays in the inactive list and can be activated on its own with `adt_object_activate type=DYNP` (given as `program/0100`). On 7.50 even the screen list needs the in-system API, and the whole row is unavailable when the bridge is off; on 8.16 the list comes from the data preview while reading, writing, creating and deleting use the in-system API (`service-inactive`). **No action takes a `transportRequest`**: a dynpro is transported with its program, so the program's request carries it.

### 12.2 GUI statuses and titles (CUA)

| ID | Collection | Capability | Layer | 7.50 | 7.54 | 8.16 |
| -- | ---------- | ---------- | ----- | ---: | ---: | ---: |
| L2 | `features/bridge/dispatch` | GUI status (CUA) | Bridge | read ADT ➖ / Bridge ✅ | | read ADT ➖ / Bridge ✅ |
| L3 | `features/bridge/dispatch` | GUI title (CUA) | Bridge | read ADT ➖ / Bridge ✅ | | read ADT ➖ / Bridge ✅ |

- **L2** (`adt_gui_status` `action=list`, `action=read`, `action=create`, `action=update`, `action=delete`, `action=copy`, `action=function_read`, `action=function_delete`): reading, writing, copying and deleting GUI statuses: `list` and `read` give the description, the modal flag and the function codes; `function_read` follows one function code through every row that carries it (assignment, toolbar node, hotkey, texts) and `function_delete` removes that chain; `create`, `update` and `delete` change the whole CUA and activate it; `update` keeps the current description and modal flag for anything omitted and `removeFunctions` removes function codes; `copy` copies a status from another program and can add function codes. For `create` and `update`, `counts.buttons` is the number of toolbar buttons and `readBack.appToolbar` gives each button's position, function code and text number. `adt_object_activate type=CUAD` (given a program name) activates on its own. Both releases use the in-system API (CUA read and write) and answer `E_CAPABILITY_DISABLED` (`service-inactive`) when the bridge is off. **Basis** - no ADT resource: a GUI status has no ADT collection on any release, so this is a Bridge row and is not part of the ADT measurement.
- **L3** (`adt_gui_title` `action=list`, `action=read`, `action=create`, `action=update`, `action=delete`): reading and writing GUI titles: `list` and `read` give the title code and text, and `create`, `update` and `delete` share the CUA read-write module of the statuses; `update` keeps the current text when none is given. A title lives in the CUA document beside the statuses and is activated the same way through `WORKBENCH.ACTIVATE` (`adt_object_activate type=CUAD`). Both releases use the in-system API (CUA read and write) and answer `E_CAPABILITY_DISABLED` (`service-inactive`) when the bridge is off. **Basis** - no ADT resource: a GUI title has no ADT collection on any release, so this is a Bridge row and is not part of the ADT measurement.

### 12.3 SmartForm

| ID | Collection | Capability | Layer | 7.50 | 7.54 | 8.16 |
| -- | ---------- | ---------- | ----- | ---: | ---: | ---: |
| L4 | `features/bridge/dispatch` | SmartForm | Bridge | read ADT ➖ / Bridge ✅ | | read ADT ➖ / Bridge ✅ |
| L5 | `features/bridge/dispatch` | Smart Style | Bridge | read ADT ➖ / Bridge ✅ | | read ADT ➖ / Bridge ✅ |

- **L4** (`adt_smartform` `action=function_module_get`, `action=xml_get`, `action=activate`, `action=save`, `action=delete`; `adt_object_activate` `type=SSFO`): `function_module_get` gives the print function module name, `xml_get` fetches the Form Builder XML (`start`/`maxChars` page it), `save` builds a `$TMP` form from XML (`overwrite`, `activate`), `activate` generates the print function module on its own and `delete` removes the form and its directory entry. A form has no ADT activation resource: `adt_object_activate type=SSFO` and `action=activate` are the same thing, and a form stored inactive has no activatable version, which the answer says. `adt_object_read type=SSFO` answers the XML document and `adt_object_delete type=SSFO` equals `action=delete`. Both releases use the in-system API (SmartForm read and write) and answer `E_CAPABILITY_DISABLED` (`service-inactive`) when the bridge is off.
- **L5** (`adt_smartform` `action=style_get`, `action=style_save`, `action=style_activate`, `action=style_delete`): reading and writing styles: `style_get` gives the asXML of the four tables (header, paragraphs, strings and tab stops); `style_save` parses the same XML and writes it (inactive by default, `activate: true` activates after the write, and only `overwrite: true` replaces an existing `$TMP` style); `style_activate` activates an existing inactive style on its own; `style_delete` deletes the style and withdraws its directory entry. Both releases use the in-system API (Smart Style read and write) and answer `E_CAPABILITY_DISABLED` (`service-inactive`) when the bridge is off. **Basis** - no ADT resource: Smart Style has no ADT collection on any release, so this is a Bridge row and is not part of the ADT measurement.

### 12.4 Transaction codes (SE93)

| ID | Collection | Capability | Layer | 7.50 | 7.54 | 8.16 |
| -- | ---------- | ---------- | ----- | ---: | ---: | ---: |
| L6 | `features/bridge/dispatch` | Transaction code | Bridge | read ADT ➖ / Bridge ✅ | | read ADT ➖ / Bridge ✅ |

- **L6** (`adt_transaction` `action=list`, `action=read`, `action=create`, `action=update`, `action=delete`): parameters are `transaction`, `description`, `transactionType` (`R` report, `D` dialog, `P` parameter), `program`, `screen`, `calledTransaction`, `packageName`, `transportRequest`, `query` and `maxResults`. `list` gives the codes and texts by `query`; `read` gives type, program, screen, text and package; `create` and `update` build the three transaction kinds and keep the current program, screen, type, text and package for anything omitted; `delete` deletes and answers idempotent success when the code does not exist, and `adt_object_delete type=TRAN` takes the same delete. A `$TMP` write or delete needs no request, any other package needs `transportRequest`, and the answer carries `transportIgnored` when no number was given. Both releases use the in-system API (transaction read and write) and answer `E_CAPABILITY_DISABLED` (`service-inactive`) when the bridge is off. **Basis** - no ADT resource: a transaction code has no ADT collection on any release, so this is a Bridge row and is not part of the ADT measurement.

## 13. ABAP Cloud

### 13.1 ABAP Cloud contract

| ID | Collection | Capability | Layer | 7.50 | 7.54 | 8.16 |
| -- | ---------- | ---------- | ----- | ---: | ---: | ---: |
| M1 | `apireleases` | ABAP Cloud readiness and API release contract | ADT+Bridge | read ADT ➖ / Bridge ✅ | | read ADT ✅ |

- **M1** (`adt_cloud` `action=readiness_get`, `action=state_get`): `readiness` answers whether an object can be used in the Cloud (`type`, `name`, `runAtc`) with the blocking findings, and `state` gives the CRUD and `supportedcontracts` of the API release contract; 7.50 has no API release service and `state` falls back to the classification. **7.50 basis** - no resource: the 7.50 discovery declares no `apireleases`.

## 14. Topic: preview statement rules and rewriting

`adt_data_sql` and the `filter` route of `adt_data_preview` both end at `/sap/bc/adt/datapreview/freestyle`.
What may reach that endpoint is decided once, before the request; what the release does with it is the
rest of the chapter.

### 14.1 Backend differences

- The entity route (`POST /datapreview/ddic`) takes an entity name and no clause, and executes plain
  SQL: `adt_data_preview` without `filter` uses it for the first rows of a table or view.
- The freestyle route takes one statement. Some releases serve it with the Web Dynpro data preview,
  which executes only aggregating statements and reads a statement as a single line of at most 255
  characters (the official client's `ABAP_MAX_CHAR_COUNT`).
- `rowNumber` is a ceiling: the service answers one row more, and the answer is cut to the ceiling.

### 14.2 Rules the client applies

`assertReadOnlySelect` runs before anything is sent. `details.gate` is `abap-atlas:sql`, and
`details.rule` names the rule that refused:

| `rule` | Refused when |
| --- | --- |
| `empty` | no code is left once literals and comments are stripped |
| `single-statement` | `;` appears anywhere, including at the end |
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
refused.

| Rewrite | Applies when |
| --- | --- |
| `paren` | the preview's parser cannot read the parentheses as written; runs on every release |
| `group-by` | the release's preview is the Web Dynpro component, the statement carries no `GROUP BY`, and its shape is one `SELECT <columns> FROM <entity> [WHERE] [ORDER BY]` |

A grouping clause names the select list and nothing else, so an answer keeps exactly the columns that
were asked for. Not rewritten: `SELECT *` (expanded to the entity's own columns when they can be read,
refused otherwise), `DISTINCT`, a select list of aggregates only, an arithmetic expression, `CASE`, a
cast, `UP TO`, `INTO`, `HAVING`, a join, a subquery, `UNION`, `FOR ALL ENTRIES`. A grouping clause
that would push the statement past 255 characters is refused with `E_CAPABILITY_MISSING` and
`reason: group-by-too-long`.

### 14.4 Parentheses and whitespace

The preview's parser reads `(NAME` as a name error, so four repairs are applied and counted in the
note: a full-width parenthesis character is written as the ASCII pair, a blank is put before a `(`
that stood against a word, a blank is put after a `(` that stood against a name, and the blank after a
`(` is dropped when a quoted value follows it. No operator moves, so a repaired statement means what
the caller wrote.

### 14.5 The same rules elsewhere

- `rewritten` is present exactly when the statement that travels is not the one that was sent, and the
  note says in one sentence what changed. A statement retried after the Web Dynpro preview refused it
  carries the same text as `rewrittenNote`.
- The note also names the columns a `SELECT *` became, because the grouping clause has to name them.
- `adt_data_preview` with a `filter` composes `SELECT <columns> FROM <entity> WHERE <filter>` and posts
  it through the same preparation and the same gate, so a refusal there carries the same `rule` names.


## 15. Verification status

This chapter records what the acceptance run of 2026-12 actually exercised, so a reader can tell a
described capability from a measured one. It is a test record, not a promise: a row that is not
listed as exercised is described from the release's own resources and the bridge's own reads, and has
not been driven end to end on a live system.

**Exercised on ABAP 8.16** (objects created, activated, read back and deleted in one package and one
request): `adt_object_create`/`read`/`write`/`patch`/`check`/`activate`/`delete`/`uri`/`meta`/`bundle`
across `MSAG`, `PROG`, `CLAS`, `DDLS`, `TABL`, `DOMA`, `DTEL`, `TTYP`, `SHLP`, `ENQU`, `TRAN`, `DCLS`,
`SRVD`; screen create/read/list/delete and CUA status create/list/delete; text elements read and
write; `adt_ddic` (`dtel_get`, `domain_get`, `table_fields_get`, `table_type_get`,
`search_help_get`/`save`, `table_settings_get`, `annotation_definition_get`, `lock_object_modes_list`,
`message_class_get`); `adt_cds` (`dcl_get`, `srvd_get`, `dependencies_get`, `element_get`);
`adt_data_preview` (both routes), `adt_data_sql`
(select and the write refusal), `adt_atc` (`run`, `variants_list`), `adt_quality` (`unit_run`,
`cleanup_run`), `adt_format`, `adt_package` (`check`, `conventions_get`, `tree_get`), `adt_search`,
`adt_text_search`, `adt_navigate`, `adt_outline`, `adt_where_used`, `adt_element_info`,
`adt_keyword_doc`, `adt_versions` (list), `adt_aff` (files_list), `adt_context` (classification),
`adt_codeintel` (definition, occurrences), `adt_repository` (facets, full_name, nodepath),
`adt_transport` (create, check, attributes, targets, release attempt), `adt_dump` (list, get),
`adt_trace` (list, hitlist), `adt_crosstrace` (list), `adt_sql_monitor` (snapshots), `adt_application_log`
(objects_list), `adt_cloud` (readiness), `adt_bopf` (model), `adt_call`, `adt_http_log`, `adt_lock`,
`adt_inactive_list`, `adt_session_reset`, `adt_refactor` (rename preview, refused as designed),
`adt_system_facts`, `adt_system_info`, `adt_system_capabilities`, `adt_manage` (`object_types_list`),
`adt_enhancement` (`badi_definition_list`), `adt_object_check` (reporters).

**Exercised on ABAP 7.50**: `PROG` and `TABL` creation and activation, `DTEL` creation through the
bridge, `SHLP` through `DDIF_SHLP_PUT`, a transaction code, a screen, a CUA status, text elements, a
package created through the package API, a request created and released (`statusAfter: R`), the
cross-trace refusal (`E_CAPABILITY_MISSING`), `adt_data_sql` with its `group-by` rewrite, and the
package, transport, search, dump and system reads the two systems share.

**Not exercised end to end** (described from resources and bridge reads only): `adt_smartform` and the
Smart Style actions; `adt_gui_title`; `adt_release_service`; `adt_logpoint`; `adt_trace` beyond listing
and one hitlist; `adt_sql_monitor` `object_get` (the client keeps no aggregate); `adt_cds`
`ddl_validation_check`/`bdef_validation_check`, `test_validation_check`, `test_cases_list`,
`rap_bo_structure_get`, `rap_handler_skeleton_create`, `migration_check`, `test_fields_get`;
`adt_atc` `result_get`/`finding_get`/`quickfixes_list`/`quickfix_get`/`quickfix_apply`;
`adt_quality` `coverage_run`; `adt_enhancement` creation, update and deletion; `adt_ddic`
`message_class_save`/`delete`/`message_class_longtext_get`, `ddl_create_statements_get`,
`search_help_delete`, `lock_object_create`/`delete`; `adt_gui_status` `function_read`/`function_delete`;
`adt_versions` `content_get`/`diff_get`; `adt_diff`; `adt_aff` `read`/`specification_get`;
`adt_context` documentation, authorization and relations; `adt_codeintel` completion and type hierarchy;
`adt_repository` `property_values_get`, `virtual_folders_list`, `release_states_list`,
`abap_language_versions_list`, `executable_object_types_list`, `transport_properties_get`,
`generators_list`; `adt_transport` `list`/`diff_get`/`arm`/`projects_list`/`delete`; `adt_package`
`get`/`constraints_get`/`create`/`delete` (creation and deletion were exercised on 7.50 earlier);
`adt_cloud` `state_get`; `adt_bopf` `document_get`; `adt_object_check` with a named reporter;
`adt_refactor` `move`; `adt_call` beyond the search collection; `adt_manage` `feature_probe` and
`cache_clear`; `adt_system_facts` clients, users, servers, components, package settings and the
reentrancy ticket; `adt_application_log` `logs_list`/`messages_list`.

Actions listed here are still refused or served exactly as the rows above say - the difference is that
the refusal has not been provoked and the answer has not been compared with the system on a live call.
