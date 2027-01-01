**English** · [简体中文](CONFIGURATION.zh-CN.md)

# Configuration

`abap-atlas` reads one commented JSON file. It is looked up in this order:

1. The path passed with `--config <path>`.
2. The path in `ABAP_ATLAS_CONFIG`.
3. `abap-atlas.config.jsonc` in the working directory, then `abap-atlas.config.json`.
4. `~/.abap-atlas/config.jsonc`.

`--system <id>` selects the process primary system (it becomes the single entry of `startSystems`). The
id is validated at startup, so a misspelling fails instead of silently running against the first
system.

The file accepts comments and trailing commas. It is never committed: it holds real hosts and
credential references. Start from [`abap-atlas.config.example.jsonc`](../abap-atlas.config.example.jsonc).

```bash
cp abap-atlas.config.example.jsonc abap-atlas.config.jsonc
abap-atlas doctor          # connect to every system and print its effective policy
```

`doctor` is the fastest check of the file: it resolves the credentials, connects, prints the
configuration path, the primary system, the merged policy of each system, its journal and backup
roots and a connectivity line, and exits non-zero when any system fails. A capability missing from a
line was removed by the merge or by the mode.

## 1. Top-level keys

| Key | Type | Default | Meaning |
| --- | --- | --- | --- |
| `startSystems` | string[] | `[]` (every system) | Ids of the systems this process **starts**, in order; the first one is the primary system a call that omits `system` addresses, and `[]` starts every configured system. Every entry is a `systems[].id`; no tool, including `adt_object_delete`, requires `system` explicitly |
| `systems` | array | required | One entry per SAP client |
| `policy` | object | see below | Defaults every system inherits |
| `http` | object | see below | Transport timeouts and concurrency |
| `server` | object | stdio, loopback, no inbound auth | Transport, listener and inbound authentication |
| `store` | object | platform data directory | Where the per-system journal and delete backups live: `root` names the base directory |
| `exclude` | string[] | `[]` | Tools this deployment does not provide: a match is never registered and never appears in `tools/list` |
| `cache` | object | see below | Lifetime of the discovery cache (the metadata and source TTL keys are accepted for compatibility) |
| `wire` | object | the live system | Where the bytes of an exchange come from: `replay` answers every request from a directory and opens no socket, `record` writes every exchange into one. Both are for offline work; `--record` and `--replay` on the command line override the block |

Unknown keys are ignored rather than rejected, so an upgraded deployment does not fail to start on a
setting that no longer exists. `startSystems` is the one key that decides what runs, and a call that
omits `system` addresses the primary system: the first id in the list (the exception is
`adt_system_list` itself, which lists the available ids when `system` is omitted).

## 2. `systems[]`

| Key | Type | Meaning |
| --- | --- | --- |
| `id` | string | Stable name; this is the value tools take as `system` |
| `label` | string | Free text for a human reader |
| `sid` | string | Optional three-character system id; `adt_system_facts` and the startup line report it, and it is read from the system when absent |
| `mode` | `dev` \| `qas` \| `prd` | Hard ceiling on what this system may do |
| `endpoint.url` | string | ADT base URL, no trailing slash |
| `endpoint.client` | string | SAP client |
| `endpoint.language` | string | The logon language of this session, as one character (`E`, `D`, `1`) or the two-letter ISO code (`EN`, `DE`, `ZH`) - SAP resolves either against `T002`, and it is folded to upper case here. **Omit it** to send no `sap-language` at all, so the session runs in the signed-in user's own language. Every request of this client goes through it, so it decides what a read answers in and what a write records as the object's master language |
| `endpoint.systemType` | `onprem` \| `cloud` | Label reported by `adt_system_info`. It also decides whether `oauth2` is accepted: a client-credentials token identifies the application, while an on-premise system signs a person in, so `oauth2` on an `onprem` entry is refused at load and `basic` is what belongs there |
| `endpoint.limits` | object | Per-system override of `http.rateLimit`: `requestsPerSecond`, `burst`, `maxConcurrency` |
| `auth.type` | `basic` \| `oauth2` \| `bearer` | How the server signs in; default `basic` |
| `auth` | omitted | The same as `{ "type": "basic" }` |
| `auth.tokenUrl` / `auth.scope` | string | `oauth2` only: the token endpoint and the scope. The client id and secret are asked for by the sign-in form like any other credential |
| `policy` | object | Overrides the top-level defaults |
| `preview.repairSelectList` | boolean | `true`: a select-list column the preview rejects is repaired and the statement re-run, replacing a column that is more than 80 percent similar (`fixedFields`) and removing one that is not (`removedFields`); `false` reports the SAP refusal as it came |
| `preview.timeoutMs` | number | `120000`: per-request deadline for the data preview tools. A non-positive value keeps the session's long budget (`http.longTimeoutMs`) |
| `include` / `exclude` | string[] | Per-system tool filter |

An unknown `mode` is treated as `prd`, so a typo can only make a system stricter.

## 3. Modes

`mode` is a whitelist, not a hint. A capability the mode does not list is refused even when the
configuration enables it.

| Capability | `dev` | `qas` | `prd` |
| --- | --- | --- | --- |
| `read` | yes | yes | yes |
| `write` | yes | no | no |
| `activate` | yes | yes | no |
| `data_preview` | yes | yes | yes |
| `sql` | yes | yes | no |
| `bridge` | yes | yes | yes |

`sql` is on by default because the switch alone cannot write: which DML/DDL words a statement may use
is decided by `policy.sqlKeywords`, which starts empty in every mode. The check strips literals and
comments first and then compares word by word, so a standalone `DELETE` is refused before the request
leaves the process and the answer names it, while a column called `delete_flag` is data. `data_preview`
is not a substitute for `sql`: without it the preview takes a table or view name plus a row count, or
a `filter` on that one entity, with no join and no aggregate.

The in-system bridge is the one surface where a read still needs a write capability: a surface with no
ADT resource is served by an ABAP module in the `$TMP` function group, so the bridge has to be
installed before it can answer. That install needs `write` or `activate`, and a mode that allows one of
them, so it works on `dev` and `qas` and is refused on `prd` before any request is sent.

Releasing a transport request has its own switch, `policy.capabilities.allowReleaseTransport`, and it
is off in every mode including `dev`. `adt_transport action=release` refuses before it reads the
request while the switch is off, so a release only ever happens in a configuration that turned it on.

Three more switches name the other irreversible actions, and they start off the same way:

| Switch | Default | What it allows |
| --- | --- | --- |
| `allowReleaseTransport` | `false` | `adt_transport action=release` |
| `allowDeleteTransport` | `false` | `adt_transport action=delete` (the `adt_transport_delete` tool) |
| `allowDeletePackage` | `false` | `adt_package action=delete` (the `adt_package_delete` tool) |
| `allowTadirDelete` | `false` | removing a `TADIR` row that is not a local `$TMP` one (`adt_tadir_sweep` with `dryRun=false`, `adt_object_delete` with `purgeOrphan`) |

`allowTadirDelete` follows the split SAP itself makes. A `$TMP` row goes with its object, and a row
of a package that records changes is retained until the release of the request that owns it settles
it - usually, and measured on 8.16, only marked deleted with `DELFLAG = 'X'`; on 7.50 some delete
paths (measured: ADT object delete and package delete) can leave the row with a blank `DELFLAG`.
With the switch on the sweep and the purge try such a row too, but the organiser's own interface
still refuses to delete it (`TR 024` - the row belongs to a package that records changes), so the
row stays (flagged or blank as SAP left it) and the answer says so.
Neither path removes a row whose object still exists: the sweep and the
purge ask the object's own storage, and the answer says so when the object is still there. A sweep
that removes rows also asks for a second confirmation, `confirm` repeating `namePattern`; nothing
is sent without it.

Every check passes two gates in this order, and either can refuse on its own:

1. `capabilities` (the switch is off).
2. `mode` (the mode does not allow the capability).

The bridge has its own switch, `capabilities.bridge`, on by default and turned off only by an explicit
`false`. It answers whether this deployment may install generated ABAP at all, while the other two
answer what the client may do to its own objects. A refusal names `E_CAPABILITY_DISABLED` with
`details.capability: "bridge"`.

A refusal is a typed error naming the system and the key to change: `E_CAPABILITY_DISABLED`,
`E_MODE_FORBIDDEN`.

## 4. Capabilities

The switches are checked at the tool entry, before any request is sent.

| Switch | What it enables |
| --- | --- |
| `read` | Every read-only tool: search, object metadata, source, bundle, outline, element info, where-used, diff, navigate, format, completion, the repository information system, the inactive list, locks, dumps, the package tree, API release state, cloud readiness, and the read side of the intent tools. A handler that checks or deactivates also needs it. |
| `write` | Every change: create, write, patch, delete, activating a saved change, `adt_any_object` set, and edit-review undo. Reading a request needs no capability. |
| `activate` | `adt_object_activate` |
| `data_preview` | `adt_data_preview`: the first rows of a table or view, by name |
| `sql` | `adt_data_sql`: one read-only `SELECT` through the freestyle preview, the only way to filter, join or aggregate while reading data |

These five switches decide what the client may do. The bridge switch and the irreversible-action
switches in section 3 gate narrower surfaces, and a finer capability (writing SmartForm layout XML,
publishing a service binding) is a *tool*. A deployment that does not want a tool does not provide it
(`exclude`). `exclude` decides what this server can do; `capabilities` decides what this *client* can
do.

A system with no `policy` block gets `read` and `sql` and nothing else: `write`, `activate` and
`data_preview` are off, and `writePackages` is `["$TMP", "Z*", "Y*"]`. `sql` can be on because the
switch does not let a statement write on its own; `data_preview` stays off because it reads business
data with no keyword list in front of it.

## 5. SQL

`policy.sqlKeywords` is the list of **DML/DDL** keywords a statement may use on that system, upper case.
Reading is not a configuration question: `SELECT`, `JOIN`, `UNION`, `WITH`, ordering, aggregation and
paging are always allowed. The operator decides whether a statement that changes data or schema may run.

The check runs word by word on a statement whose literals and comments are already stripped, so a
column called `delete_flag` is data and a standalone `DELETE` is refused and named in the answer.

| Value | Meaning |
| --- | --- |
| omitted | nothing is allowed, so the system is read-only; this is the default in every mode |
| `[]` | the same, written out |
| `["*"]` | the ceiling of the mode: every DML/DDL keyword on `dev`, nothing on `qas` and `prd` |
| a list | exactly those keywords, checked against the mode's ceiling |

A keyword the mode does not allow is a configuration error, refused at load with the word named: a
`["DELETE"]` on a `prd` system cannot work. A read word in the list is refused as well, because its
presence means the operator expects reads to be managed here.

`["*"]` expands to the mode ceiling:

| Mode | Ceiling |
| --- | --- |
| `dev` | all 28 keywords: `INSERT UPDATE DELETE MODIFY UPSERT MERGE INTO SET VALUES`, `CREATE DROP ALTER TRUNCATE RENAME`, `GRANT REVOKE`, `COMMIT ROLLBACK SAVEPOINT`, `CALL EXEC EXECUTE`, `LOCK UNLOCK FOR IMPORT EXPORT SUBMIT` |
| `qas` | none: read-only, and the mode refuses any statement verb at load |
| `prd` | none: read-only, and `sql` is not a `prd` capability |

Omitting the key and `[]` allow no DML/DDL keyword in any mode, `dev` included. `qas` and `prd` cannot
list a verb at all: the configuration is refused at load with the word named.

The vocabulary, by group:

| Group | Keywords |
| --- | --- |
| Data | `INSERT UPDATE DELETE MODIFY UPSERT MERGE INTO SET VALUES` |
| Schema | `CREATE DROP ALTER TRUNCATE RENAME` |
| Authorization | `GRANT REVOKE` |
| Transactions | `COMMIT ROLLBACK SAVEPOINT` |
| Calls | `CALL EXEC EXECUTE` |
| Everything else | `LOCK UNLOCK FOR IMPORT EXPORT SUBMIT` |

Two more rules apply above the list. A statement must be single, and it must start with a read (`SELECT`
or `WITH`) or with a verb this system enables; anything else is refused even when it uses no forbidden
word. A `;` **at the end** is not a second statement: it is removed before the check, together with the
statement's own `INTO` target and an `UP TO n ROWS`, because the preview supplies those itself; see
`CAPABILITY.md` chapter 14.

Policy decides what may be attempted; the release decides what it can answer. The freestyle preview
runs one `SELECT`, so a join, a `WITH` clause or a leading comment is answered `400` by the system even
when the row allows it.

| Statement | Answer |
| --- | --- |
| `SELECT mandt, mtext FROM t000 WHERE mandt = '100' ORDER BY mandt` | rows |
| `select mandt from t000` (lower case) | rows |
| `SELECT ';' AS x FROM t000` | rows: a literal is data, not syntax |
| `SELECT ... UNION ALL SELECT ...` | rows |
| `SELECT a FROM t000 INNER JOIN t001 ON ...` | `400`, the engine takes one `SELECT` statement |
| `WITH x AS ( ... ) SELECT ...` | `400`, the engine takes a plain `SELECT` |
| `/* comment */ SELECT ...` or a leading `-- comment` | `400`, the engine takes a plain `SELECT` |
| `SELECT 1 AS x` (no `FROM`) | `500`, an ABAP short dump (`E_SAP_DUMP`) |

On ABAP 7.50 the freestyle node is the Web Dynpro data preview (exception namespace
`http://www.sap.com/adt/wda/dataPreview`, type `ExceptionDataPreviewGeneral`). It executes only
aggregating statements whose select list is made of field names and answers a plain `SELECT` with a
name error. abap-atlas no longer rewrites a statement for that backend (no added `GROUP BY`, no `*`
expansion): `adt_data_preview` without `filter` and a bare `adt_data_sql` SELECT read rows through
the DDIC or CDS entity route, and a statement that freestyle refuses on a single entity is retried as
one complete `SELECT` on `POST /datapreview/ddic` (`route: ddic-statement`).
The node also embeds every line in an ABAP text literal of at most 255 characters; a statement wider
than that is refused with its length (`E_SQL_UNSUPPORTED`) instead of being sent cut. `GET` on that
node answers `405`.

```jsonc
"policy": {
  // A dev system that may read anything and write nothing. This is the default.
  "sqlKeywords": []
}
```

```jsonc
"policy": {
  // The explicit way to open a dev system all the way up: every DML/DDL keyword.
  "sqlKeywords": ["*"]
}
```

```jsonc
"policy": {
  // One verb, one system: exactly what is listed may run.
  "sqlKeywords": ["MODIFY"]
}
```

## 6. Write scope

These keys decide *where* an allowed write may land and *what it may be called*.

| Key | Default | Meaning |
| --- | --- | --- |
| `writePackages` | `["$TMP", "Z*", "Y*"]` | Shell-style allowlist. Reads are never limited by it. |
| `writeObjects` | `["Z*", "Y*"]` | What a create, change or delete may be **named**, matched like `writePackages`. The package list answers where an object lives; this key answers what it is called, which matters when a tool changes an object it did not create (class methods, text elements, enhancements) and knows the name but cannot read the package. `["*"]` opens the dimension; an empty list allows nothing. A namespaced object (`/NS/CL_X`) does not start with `Z`, so a deployment that writes into a namespace lists its pattern (for example `/NS/*`). Reads and activation are never limited; the `$TMP` objects this server creates for its bridge are exempt by name. A lock object (`ENQU`) is exempt from the `Z*`/`Y*` patterns only in the customer lock-object namespace `EY*`/`EZ*`: SAP requires a lock-object name to begin with `E`, and any other `E*` name (SAP's namespace, such as `EC*`) is refused with `E_OBJECT_FORBIDDEN` before sending. |
| `allowedDestinations` | `[]` | Which systems this policy may be used against, matched like `writePackages`. Empty means every system the configuration declares. |
| `allowedTransportRequests` | `["*"]` | Request ids a write may be recorded in, matched like `writePackages`. Checked when a call names a request, so an unusable request is refused before the save instead of failing halfway through. The default is the wildcard the official ADT MCP server fixes this dimension to (`ADTMCPServer.updateAllowlistConfig` writes `Set.of("*")`). |
| `allowedNamespaces` | `["*"]` | Namespaces (`/NS/`) an object name or a namespaced package may use. `*` allows all, an exact value allows that one, and a pattern works only when it contains `/*`. `[]` also means "any", so an existing configuration is unaffected. |
| `blockedDataSources` | `[]` | Shell-style blocklist for the source a row read addresses: the `entity` of a preview and the table a statement names. Matching ignores case, so a caller writing `kna1` is refused by `KNA1`. A match is refused with `E_POLICY` before a request is composed, so nothing is sent and no row is read. Empty by default: a configuration that says nothing blocks nothing. |
| `requireConfirm` | `false` | When true, a destructive call has to repeat its target in `confirm`: object delete, screen delete, method delete and logpoint delete. A missing `confirm` is refused with `E_CONFIRMATION` before anything is sent. A `confirm` that names something else is refused either way. Off by default so an existing caller that never passed the parameter keeps working. |

## 7. Journal and backups

No key switches the journal off: every tool call that changes something appends one line. The store
is one directory per system, and `store.root` is its base:

```text
<store.root>/<system>/
  journal.jsonl
  backups/
    20261209T221530123Z-CLAS-ZCL_X-7f3a.manifest.json
    20261209T221530123Z-CLAS-ZCL_X-7f3a.document.xml
    20261209T221530123Z-CLAS-ZCL_X-7f3a.main.abap
    20261209T221530123Z-CLAS-ZCL_X-7f3a.definitions.abap
```

`store.root` is the base; one directory per system is created below it. Absent, the platform data
directory is used: `%LOCALAPPDATA%\abap-atlas\systems` on Windows, `~/.abap-atlas/systems` elsewhere.
A leading `~` is expanded. The journal is a single append-only file; a session is a field, not a
directory, and no per-session directory exists.

Each line is one change; reads are not recorded. A delete that fails after its backup is recorded
with `"outcome":"error"`.

```json
{"time":"2026-12-09T14:30:00.123Z","session":"20261209T143000123Z-1a2b3c4d","requestId":"20261209T143000123Z-1a2b3c4d-1","system":"s4-dev","operator":"devuser","hostUser":"devuser","tool":"adt_object_write","outcome":"ok","code":null,"object":{"type":"CLAS","name":"ZCL_X"},"parameters":{"system":"s4-dev","type":"CLAS","name":"ZCL_X","source":{"omitted":true,"bytes":1234}},"durationMs":412}
```

`parameters` is the call arguments with source bodies, payloads and tokens replaced by their size;
`object` is filled when the call names a `type` and a `name`. `operator` and `hostUser` are the local
operating-system account. `requestId` names one changing call (the process session id and a per-call
counter), so an answer can be matched to its line; `code` is the failure code a refused call opened
with (`null` when the call succeeded).

### 7.1 Delete backups

Before `adt_object_delete` sends the delete, the object is copied into `backups/` under the same
system directory. The tree is flat on purpose: a backup is a group of files sharing one `backupId`
prefix (`<UTC stamp>-<TYPE>-<NAME>-<4 hex>`), written directly into `backups/` with no per-backup,
per-session or per-include directory. A working day of deletes creates no directory at all.

The backup is the object document plus the source files its type carries: `main.abap` and, for a
class, `definitions.abap`, `implementations.abap`, `macros.abap`, `testclasses.abap` and
`localtypes.abap`. A file the object does not have is recorded `absent`; a read that fails for another
reason is recorded under `failures` and the status becomes `partial`. The delete proceeds in both
cases: neither the journal nor a backup may turn a completed change into an error. Text elements and
inactive versions are not copied.

The manifest is written last and carries the SHA-256 of every file, so a backup whose manifest is
missing did not finish. Files older than 90 days are removed by the first store write of the process,
by reading the stamp out of the file name: one directory scan, no recursion.

## 8. Credentials

The configuration names a **kind**, never a credential: a credential key in the file is refused at
load, and the refusal points at the sign-in form. That is deliberate: a file copied between machines
carries no hint of who signs in or where the entry lives.

| `auth.type` | What is asked for, once | Where it goes |
| --- | --- | --- |
| `basic` (default) | SAP user and password | one record per person and client |
| `oauth2` | the OAuth client id and secret, and the SAP user SAP still signs in | the same record, both pairs |
| `bearer` | nothing from this server: the caller's own token is forwarded (HTTP listener only) | nowhere |

The record is named `<SID>_<CLIENT>_<USER>` (`S4D_100_DEVELOPER`), so one entry identifies the system,
the client and the person. Two users on one client are two entries; signing in again under another
name **replaces** the entry this system used before, and the old record is deleted rather than left
behind. Which name belongs to which system is kept on the machine that wrote it, one small file per
system:

```text
%LOCALAPPDATA%\abap-atlas\records\s4-dev      ~/.abap-atlas/records/s4-dev
S4D_100_DEVELOPER
```

The record itself lives in the pure-Rust encrypted file store: `%LOCALAPPDATA%\abap-atlas\secrets`
on Windows and `~/.abap-atlas/secrets` elsewhere (SHA-256 CTR + HMAC-SHA256 authenticated
encryption, with `0600` permissions on Unix and zero OS keychain dependencies). Nothing leaves the machine: the form posts to `127.0.0.1`, and the answer is
written and then dropped.

Ask for it once:

```bash
# in a browser: the server answers a one-time URL, the password never enters the conversation
adt_auth_login { "system": "s4-dev" }

# the form asks for the user and password; on an oauth2 system for the client pair as well
```

**The check comes before the call.** A tool that reaches a system first asks the store whether it
holds a usable record, and only then sends anything: a call made before the first sign-in would
otherwise cost a round trip, answer `401`, and leave the next call to open a second form behind it.
With no record the call opens **one** form and waits for it (for as long as that form is open, five
minutes by default), so the answer is the call that was asked for, and every call that arrives
meanwhile reuses that same form instead of opening another tab. The page records what the person did
and the waiting call answers with it: a submitted form lets the call run, **Cancel** ends it at once
with `E_AUTH ... cancelled, so nothing was sent`, a store that refuses is reported the same way, and a
form whose window closes untouched answers that it closed without a sign-in. When the page could not be
opened at all (a host without a browser, or the binary started directly), the call answers at once with
the address rather than blocking behind a form nobody was shown. `adt_auth_login` remains the explicit
way to ask for a form, and it is never gated by this. A signed `/auth/<token>` URL is masked in
`content[].text`; the full address stays in the structured answer for the browser path. In an
unattended host the URL is not a usable path: write the credential with `abap-atlas secret set`.

An unattended host (a container, a CI job) has no browser, so the same entry can be written from a
terminal. `set` reads the secret from stdin and refuses a terminal; `check` reports whether it
resolves and which store answered, without printing it:

```bash
printf '%s' 'the-secret' | abap-atlas secret set s4-dev DEVELOPER
printf '%s' 'client-secret' | abap-atlas secret set s4-cloud sb-abap-atlas --client
abap-atlas secret check s4-dev
abap-atlas secret list
abap-atlas secret delete s4-dev
```

When SAP stops accepting an entry the answer is `401` with `E_AUTH`, and the record is **deleted** at
that moment: the next call asks for the credential again instead of failing the same way forever. A
`403` keeps the record: SAP signed the user in and refused the operation, which is not a reason to
throw the password away.

`server.auth.apiKey` is a different thing and stays a reference: it is this server's own inbound key,
not an SAP account, and the process has to read it at start-up.

| Form | Resolves to |
| --- | --- |
| `env:NAME` | environment variable `NAME` |
| `file:/abs/path` | the first line of that file |

Three authentication forms exist:

| `auth.type` | When | Note |
| --- | --- | --- |
| `basic` | A local client with a technical user | The classic case |
| `oauth2` | The SAP system trusts an authorization server (XSUAA, IAS, Entra, Keycloak) | Client-credentials grant: the token identifies the *application*, and a cloud system accepts it as the call's credential. On an `onprem` system SAP still signs a person in, so `oauth2` there is refused at load with that sentence. |
| `bearer` | Something else already decided the user | The token is used as it is, so the issuer decides which user SAP sees. Only the HTTP listener has an inbound token to forward. |

```jsonc
"auth": {
  "type": "oauth2",
  "tokenUrl": "https://example.authentication.eu10.hana.ondemand.com/oauth/token",
  "scope": "abap.atlas"
}
```

A grant the authorization server refused surfaces as `E_AUTH` with the endpoint's own message.

## 9. `server`

| Key | Default | Meaning |
| --- | --- | --- |
| `name` | `abap-atlas` | Name reported in `serverInfo` |
| `logLevel` | `info` | `debug`, `info`, `warn`, `error` |
| `transport` | `stdio` | `stdio` or `http`; the `--http` / `--stdio` flags override it |
| `host` | `127.0.0.1` | Listener address in HTTP mode |
| `port` | `3000` | Listener port in HTTP mode |
| `auth.mode` | `none` | `none`, `apiKey` or `jwt`: how a caller proves identity |
| `auth.apiKey` | - | `apiKey`: the shared secret, as a reference |
| `auth.jwksUrl` | - | `jwt`: the issuer's JWKS URI |
| `auth.issuer` | - | `jwt`: the expected `iss` |
| `auth.audience` | - | `jwt`: the expected `aud` |
| `auth.requiredScopes` | `[]` | `jwt`: scopes the token must carry |
| `forwardBearer` | `false` | Use the caller's token as the SAP credential. Meaningful only on the HTTP listener: a stdio call has no inbound token, and `adt_system_list` reports `forwardBearer: false` with a `forwardBearerNote`. |
| `cors.allowedOrigins` | `[]` | Browser origins allowed to call the endpoint. Empty sends no CORS header at all. |
| `cors.allowCredentials` | `false` | Sends `Access-Control-Allow-Credentials`; refused together with `"*"` |
| `cors.maxAgeSeconds` | `600` | `Access-Control-Max-Age` on the preflight answer |
| `output.format` | `json` | Answer shape for every tool: `json` for the structured document, `md` for compact text. No tool accepts a `format` argument; one deployment has one shape. |
| `output.maxBytes` | `96000` | Byte budget for one tool answer (1000-2000000). A truncated answer carries `truncated` and a `nextAction` naming the narrowing arguments. |

stdio needs none of this: the operating system already decides who runs the process, and there is no
listener. HTTP mode is for a shared instance, and a shared instance holds SAP credentials:

| `auth.mode` | The caller sends | How it is checked |
| --- | --- | --- |
| `none` | nothing | not checked; for a loopback listener on your own machine |
| `apiKey` | `Authorization: Bearer <key>` or `x-api-key: <key>` | constant-time comparison with the configured secret |
| `jwt` | `Authorization: Bearer <RS256 JWT>` | signature against the issuer's JWKS, plus `exp`, `iss`, `aud` and the required scopes. The JWKS is cached and fetched once more when a token names an unknown `kid`. |

With `forwardBearer: true` the caller's token is handed to SAP, so each call runs with that user's SAP
authorizations instead of a shared technical user. The token comes from `auth.mode: jwt` (or from a
bearer on a `none` loopback listener); an `apiKey` caller authenticates with the shared secret and
has no token to forward. A forwarded token gets its own `Atlas`, because cookies, CSRF tokens and
locks belong to one identity. The per-token servers are cached and bounded: at most 16 idle ones are
kept, and when a refreshed token adds an entry the oldest idle server is retired; a server with a
request in flight is never retired.

Forwarding happens only on the HTTP listener. A stdio deployment that sets the switch is not an error
and has no effect: `adt_system_list` reports `forwardBearer: false`, `forwardBearerConfigured: true`
and a `forwardBearerNote`.

```jsonc
"server": {
  "transport": "http",
  "host": "0.0.0.0",
  "port": 3000,
  "auth": {
    "mode": "jwt",
    "jwksUrl": "https://example.authentication.eu10.hana.ondemand.com/token_keys",
    "issuer": "https://example.authentication.eu10.hana.ondemand.com/oauth/token",
    "audience": "abap-atlas",
    "requiredScopes": ["atlas.read"]
  },
  "forwardBearer": true
}
```

`GET /health` answers `{"ok":true,...}` without authentication, so a load balancer can probe the
listener. `GET /.well-known/oauth-protected-resource` serves RFC 9728 metadata for the listener; a
401 includes `WWW-Authenticate: Bearer realm="abap-atlas", resource_metadata="<origin>/.well-known/oauth-protected-resource"`. `apiKey` is not an OAuth flow: clients must be given the `Authorization: Bearer` / `x-api-key` header explicitly. Every other request goes through the MCP handler.

The server targets MCP protocol **2025-06-18** (with 2025-03-26 and 2024-11-05 fallbacks).
Per-request `_meta`, `resultType`, `ttlMs` and `cacheScope` from later protocol revisions are not
implemented, and the three list capabilities declare `listChanged: false`.

MCP logging notifications (`notifications/message`) are delivered on a stdio session. The HTTP
listener serves each request through a stateless transport, so a warning or an error line is also
written to stderr, and an informational line is not streamed to an HTTP client.

`output.format` decides how the answer text is rendered; no tool accepts a `format` argument and one
passed by a caller is ignored. Every answer carries `structuredContent`, an object matching the tool's
`outputSchema`, because a strict MCP host rejects a result that lacks it. A concise answer keeps
`content[].text` as a compact, self-contained summary and puts the full JSON document in
`structuredContent` (bounded to half of `output.maxBytes`). A read tool also accepts
`responseFormat: "concise" | "detailed"` (default `concise`); `detailed`, and every write tool by
default, also puts the full document in `content[].text`. `output.maxBytes` sets the per-answer budget
(default 96000); an answer over it is bounded and names `truncated: true` plus a `nextAction` with the
narrowing arguments. An `isError` answer carries the same error envelope in `structuredContent`.

```jsonc
"server": {
  "output": { "format": "json", "maxBytes": 96000 }
}
```

Every answer carries the hardening headers: `x-content-type-options: nosniff`,
`x-frame-options: DENY`, `content-security-policy` with `frame-ancestors 'none'`,
`referrer-policy: no-referrer`, `cache-control: no-store` and
`cross-origin-resource-policy: same-origin`. `no-store` is enforced on tool answers as well: the
transport marks its own answer `no-cache, no-transform`, and the two merge into
`no-store, no-cache, no-transform`. `strict-transport-security` is added when a browser reaches the
server over TLS, directly or through a proxy that declares `x-forwarded-proto: https`.

Three requests are refused before they reach a tool:

- **A browser request from an origin that is not allowed.** A browser sends `Origin` on a cross-origin
  `POST`, and a tool call changes the SAP system even when CORS stops the page from reading the answer.
  With no `cors.allowedOrigins`, any `Origin` is refused (403); with an allowlist, only the named
  origins pass. A request without `Origin` is a non-browser client and is unaffected, and an opaque
  `Origin: null` (sandboxed iframe, local file) is always refused.
- **A rebinding host when `auth.mode` is `none`.** That mode promises a loopback listener, and binding
  `127.0.0.1` does not keep a page on `evil.example` out: the page resolves its own name to `127.0.0.1`
  and the request arrives with `Host: evil.example`. In this mode `Host` must be `localhost` or a
  loopback address, otherwise the answer is 400. An authenticated deployment is exempt.
- **A request body larger than 16 MB.** The limit is checked from `Content-Length` before the first
  chunk and again while reading, because a header can lie or be absent; an oversized request answers
  413 and is never handed to the MCP handler. This happens before inbound authentication, so an
  unauthenticated caller cannot spend the process's memory.

CORS is off until an origin is named:

```jsonc
"server": {
  "transport": "http",
  "cors": { "allowedOrigins": ["https://app.example.com"], "allowCredentials": false }
}
```

A preflight from a named origin answers 204 with `Access-Control-Allow-Origin`, the methods
(`GET, POST, DELETE, OPTIONS`), the headers it asked for and `Access-Control-Max-Age`; any other origin
gets 403 without CORS headers. Any answer that depends on the origin carries `vary: origin`, so a shared
cache cannot hand one origin's decision to another. `"*"` with `allowCredentials: true` is refused at
load.

## 10. Excluding tools

`exclude` removes a tool from the deployment: a match is not registered, does not appear in
`tools/list` and cannot be called, directly or through `adt_invoke`. This is the only place that
decides what the server provides at all.

```jsonc
"exclude": ["adt_smartform", "adt_screen"]
```

A system's own `include` / `exclude` do the same per client and are checked at call time.

### 10.1 `server.denyActions`

`exclude` decides what this deployment provides; `server.denyActions` decides what a *caller* may
invoke. The denied action is pruned from `action.enum` in `tools/list`, and a tool whose every
action is denied is not listed at all: a listing that still offered the action would send the
caller into a refusal it could have read from the schema. An entry names either a whole tool or one
action of it:

```jsonc
"server": { "denyActions": ["adt_object_delete", "adt_transport.release"] }
```

A match is refused with `E_POLICY`, quotes the entry back and sends nothing. The comparison ignores
case, and a `tool.action` entry leaves the tool's other actions reachable. The list is empty by
default, and the refusal happens after the arguments are read, because a `tool.action` entry names
the action the call would take.

## 11. `http`

| Key | Default | Meaning |
| --- | --- | --- |
| `requestTimeoutMs` | 45000 | An ordinary ADT request |
| `longTimeoutMs` | 300000 | Activation, an ATC run, a generated report |
| `connectTimeoutMs` | 10000 | TCP connect |
| `retries` | 2 | Idempotent reads only; a timeout is not retried |
| `maxConcurrency` | 6 | In-flight requests per system; `rateLimit.maxConcurrency` overrides it |
| `rateLimit.requestsPerSecond` | 0 | Outbound requests per second per system; `0` is unlimited |
| `rateLimit.burst` | same as the rate | Requests that may be sent back to back before the limit applies |
| `traceSize` | 5000 | HTTP exchanges kept for `adt_http_log` |

Each trace record holds the method, path and query, status, duration, both media types and a preview of
the request and response bodies. It stores **no header**, so `Authorization`, `Cookie`, `x-csrf-token`
and `sap-passport` never enter the log. The query string and both previews pass a name-based redaction:
the values of `authorization`, `proxy-authorization`, `x-api-key`, `apikey`, `cookie`, `set-cookie`,
`x-csrf-token`, `sap-passport`, `password`, `passwd`, `pwd`, `client_secret`, `access_token`,
`refresh_token` and `id_token` are replaced wherever they appear (header line, JSON member, `name=value`
pair, XML element), and so are `SAP_SESSIONID*`, `MYSAPSSO2` and `sap-contextid`. The same redaction
applies to the `debug` log line of the same request.

The long timeout is for calls that are not a single read: an activation waits for the generated object,
an ATC run for its worklist, a generated report for the report. A timeout is a failure, not a retry:
`E_TIMEOUT` says the request did not answer within its budget, and resending a long request that may
still run in the system only doubles the wait.

The data preview has its own budget, `preview.timeoutMs` (default 120 s), and does not use the long
timeout.

**The ceiling for one tool call** is `ABAP_ATLAS_TOOL_TIMEOUT_MS`, default 360000 (6 minutes), `0`
disables it. A handler may send several requests, each with its own budget, so a per-request budget
alone gives no ceiling. At the ceiling the answer is `E_TIMEOUT` and says the request may still be
running: confirm a write by reading it back, narrow a read (smaller `maxResults`, a `filter`, fewer
objects), or raise the variable. A negative or non-numeric value falls back to the default.

`maxConcurrency` and `rateLimit` protect two different things. Concurrency keeps one server from taking
more worker processes than the client it talks to can spare. Rate keeps a loop over thousands of objects
from running back to back. Both are enforced inside the HTTP layer, so every request is limited,
including the ones a single tool sends in a loop.

```jsonc
"http": { "rateLimit": { "requestsPerSecond": 10, "burst": 20 } }
```

A system may override either value under its own endpoint:

```jsonc
{ "id": "qas", "endpoint": { "url": "https://qas.example.com:44300", "limits": { "requestsPerSecond": 2 } } }
```

Concurrency slots belong to the connection that holds them (`fork()` gives a second channel its own
slot), while the rate is a promise about the *landscape*: a forwarded bearer is another SAP identity
with its own cookies, CSRF token and locks, but it still talks to the same system, so both are limited
by one bucket **per system**.

`429` is evidence, not just an error: the bucket is drained and every session of that system pauses for
the `Retry-After` the answer named, at most 30 s; a later, shorter header never shortens an active
pause. An idempotent read is then replayed once after that wait, and a write is reported as
`E_RATE_LIMITED` without a replay.

## 12. `cache`

| Key | Default | Meaning |
| --- | --- | --- |
| `discoveryTtlMs` | 600000 | How long the capability map from `/sap/bc/adt/discovery` is reused |
| `metadataTtlMs` | 60000 | Accepted and reported by `adt_system_info`; object metadata caching is not implemented in this build yet |
| `sourceTtlMs` | 15000 | Accepted and reported by `adt_system_info`; conditional source reads are not implemented in this build yet |

Only the discovery map is cached in this build (`discoveryTtlMs`). Object metadata and source reads
are sent to the system each time; `metadataTtlMs` and `sourceTtlMs` are accepted for configuration
compatibility and shown by `adt_system_info`, but do not enable a cache here.

## 13. `bridge`

The bridge serves surfaces ADT does not provide on a release (screens, SmartForm, text pools,
application log messages, DDIC maintenance where the collection is missing) through one remote-enabled
function module per area, in the `$TMP` function group `ZBC_ATLAS_BRIDGE`, called over
`/sap/bc/soap/rfc`.

It has no configuration key. The function group, its top include and the module names are fixed by the
server, and a call creates nothing of that shape, so there is nothing to clean up or size.

## 14. Examples

### 14.1 One development system, writable, temporary objects only

```jsonc
{
  "startSystems": ["s4-dev"],
  "systems": [{
    "id": "s4-dev",
    "mode": "dev",
    "endpoint": { "url": "https://s4-dev.example.com:44300", "client": "100", "language": "EN", "systemType": "onprem" },
    "auth": { "type": "basic" },
    "policy": { "capabilities": { "write": true, "activate": true, "sql": true } }
  }],
  "policy": { "writePackages": ["$TMP", "Z*", "Y*"], "writeObjects": ["Z*", "Y*"] }
}
```

### 14.2 A landscape side by side

```jsonc
{
  "systems": [
    { "id": "s4-dev", "mode": "dev", "endpoint": { "url": "https://s4-dev.example.com:44300", "client": "100", "language": "EN", "systemType": "onprem" }, "auth": { "type": "basic" }, "policy": { "capabilities": { "write": true, "activate": true } } },
    { "id": "s4-qas", "mode": "qas", "endpoint": { "url": "https://s4-qas.example.com:44300", "client": "100", "language": "EN", "systemType": "onprem" }, "auth": { "type": "basic" }, "policy": { "capabilities": { "activate": true, "sql": true } } },
    { "id": "ecc-prd", "mode": "prd", "endpoint": { "url": "https://ecc-prd.example.com:44300", "client": "200", "language": "EN", "systemType": "onprem" }, "auth": { "type": "basic" } }
  ],
  "policy": { "capabilities": { "read": true, "data_preview": true }, "writePackages": ["$TMP", "Z*", "Y*"] }
}
```

`ecc-prd` has no policy block: `mode: "prd"` already limits it to `read` and `data_preview`, and no key
widens that.

### 14.3 A deliberately blunt agent

```jsonc
"policy": {
  "capabilities": { "write": false }
}
```

## 15. Troubleshooting

| Symptom | Cause |
| --- | --- |
| `E_CAPABILITY_DISABLED` | the switch is off |
| `E_MODE_FORBIDDEN` | the capability is not in the mode whitelist; target a `dev` system |
| `E_PACKAGE_FORBIDDEN` | the target package is outside `writePackages` |
| `E_OBJECT_FORBIDDEN` | the object **name** is outside `writeObjects`: a standard object cannot be created, changed or deleted here. A lock object (`ENQU`) must be in the customer namespace `EY*`/`EZ*`; any other `E*` name is refused here before sending |
| `E_DESTINATION_FORBIDDEN` | the system is outside `allowedDestinations` |
| `E_TRANSPORT_FORBIDDEN` | the named request is outside `allowedTransportRequests` |
| `E_TRANSPORT_ORPHAN` | the object is locked in `TLOCK` by a request that no longer exists (`TK 117`): another request number will not help, the lock row has to be removed in the system (SE16 table `TLOCK`, SAP note 999668). A function module inherits its group's lock, so every create or change under that group is refused this way |
| `E_NAMESPACE_FORBIDDEN` | the namespace of the object or package is outside `allowedNamespaces` |
| `E_NOT_ADVERTISED` | the path is not in this system's discovery document, or the release lacks the capability or template. No request is sent. A typo, the wrong system, or a release/optional component without the feature all answer this code; `details.reason` may say which: `collection-missing`, `index-inactive` (`sapCode` names it, e.g. `SRIS_SEARCH 006`), `index-refused`, `service-inactive`, `name-contract-missing` |
| `E_CAPABILITY_MISSING` | historical code retained in the host error union; it is not produced for a missing capability or template. A release that lacks one answers `E_NOT_ADVERTISED` |
| `E_LOCKED` | another session holds the object lock and the answer names the holder. `adt_lock action=probe` asks again; `action=gc_run` releases the locks this process holds |
| `E_TRANSPORT_REQUIRED` | the package records changes and no request was given; the answer lists the requests the package offers |
| `E_TRANSPORT_LOCKED` | the object is already recorded in an open request, and the organiser accepts it only there; the answer names that request |
| `E_TRANSPORT_CONSENT` | the request belongs to another user; ask its owner and pass `confirmForeignRequest: true`, or use a request of your own |
| `E_VERIFY_MISMATCH` | the read-back differed from what was written, so nothing is reported as done |
| `E_ACTIVATION_FAILED` | the object stayed in the inactive list with errors; the answer lists what the activator reported |
| `E_SESSION_EXPIRED` | three consecutive `401` answers blocked the system; run `adt_session_reset` |
| `E_NETWORK` | the connection failed or dropped; a read may be retried, a write is never replayed |
| `E_SAP_DUMP` | the request reached the system and ABAP failed inside it; read the dump id the error carries |
| `E_ARGUMENTS` | the arguments were wrong, not the system; `details.expected` names the argument, its declared type and, when short, the values it takes |
| `E_CONFIRMATION` | `policy.requireConfirm` is on and `confirm` did not repeat the object's name |
| `E_NOT_FOUND` | the system does not hold that name |
| `E_POLICY` | a policy refusal without a code of its own, such as an allowlist or a local safety rule |
| `E_REMOTE` | any other status the release answered; `message` carries its own sentence |
| `E_PAYLOAD` | the release answered a document this build cannot read |
| `E_BRIDGE` | the in-system bridge failed, or this deployment has none; the message says which |
| `E_ACTIVATION` | the write landed and the activation did not |
| `E_AUTH` | the logon or the authorisation refused the call |
| `E_TOOL_ERROR` | a refusal whose producer named no code: a handler this build has not typed yet |
| `E_INTERNAL` | a plain error escaped the tool boundary: a defect in this server, not an SAP answer |

Every refusal says which layer produced it. A policy gate starts its `message` with
`abap-atlas refused the statement before sending it`; a system answer starts with
`the ABAP data preview service refused the statement (HTTP 400)`. A malformed argument answers
`E_INVALID_ARGUMENT` and names the field. The table above covers the refusals that need a
configuration or state change; the codes a tool answer can carry are named where their condition is
checked and listed in [Architecture 7.6](ARCHITECTURE.md#76-errors), and the codes this host raises
itself are declared in `src/kernel/errors.ts`. `details.gate` carries the same fact:

| `details.gate` | Who refused | Meaning |
| --- | --- | --- |
| `abap-atlas:sql` | this server, before any request | `details.rule` names the rule: `empty`, `single-statement`, `sqlKeywords`, `statement-shape`, `order-desc`, `preview-write`, `entity-name` |
| `abap-backend:datapreview` | the SAP release | policy allowed it; the release's preview refused that statement (its freestyle route runs only what that release supports) |
| `policy.capabilities` / `mode` | this server | the capability switch or the system mode does not include it |

For all of these, run `abap-atlas doctor` first: it prints the effective policy, so a missing
capability is visible before reading any code.
