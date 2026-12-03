**English** · [简体中文](CONFIGURATION.zh-CN.md)

# Configuration

`abap-atlas` reads one commented JSON file. It is looked up in this order:

1. The path passed with `--config <path>`.
2. The path in `ABAP_ATLAS_CONFIG`.
3. `adt-mcp.config.jsonc` in the working directory, then `adt-mcp.config.json`,
   `abap-atlas.config.jsonc` and `abap-atlas.config.json`.
4. `~/.abap-atlas/config.jsonc`.

`--system <id>` selects the process default system. The id is validated at startup, so a misspelling
fails instead of silently running against the first system.

The file accepts comments and trailing commas. It is never committed: it holds real hosts and
credential references. Start from [`adt-mcp.config.example.jsonc`](../adt-mcp.config.example.jsonc).

```bash
cp adt-mcp.config.example.jsonc adt-mcp.config.jsonc
node dist/index.js doctor          # connect to every system and print its effective policy
```

`doctor` is the fastest check of the file: it resolves the credentials, connects, prints the merged
policy of each system, and names the journal and backup roots. A capability missing from a line was
removed by the merge or by the mode.

## 1. Top-level keys

| Key | Type | Default | Meaning |
| --- | --- | --- | --- |
| `defaultSystem` | string | first system | System used when a call omits `system`; `adt_object_delete` always requires it |
| `systems` | array | required | One entry per SAP client |
| `policy` | object | see below | Defaults every system inherits |
| `http` | object | see below | Transport timeouts and concurrency |
| `server` | object | stdio, loopback, no inbound auth | Transport, listener and inbound authentication |
| `exclude` | string[] | `[]` | Tools this deployment does not provide: a match is never registered and never appears in `tools/list` |
| `cache` | object | see below | Lifetime of the source, metadata and discovery caches |

Unknown keys are ignored rather than rejected, so an upgraded deployment does not fail to start on a
setting that no longer exists.

## 2. `systems[]`

| Key | Type | Meaning |
| --- | --- | --- |
| `id` | string | Stable name; this is the value tools take as `system` |
| `label` | string | Free text for a human reader |
| `sid` | string | Optional three-character system id; `adt_system_facts` and the startup line report it, and it is read from the system when absent |
| `mode` | `dev` \| `qas` \| `prd` | Hard ceiling on what this system may do |
| `endpoint.url` | string | ADT base URL, no trailing slash |
| `endpoint.client` | string | SAP client |
| `endpoint.language` | string | Two-letter logon language |
| `endpoint.systemType` | `onprem` \| `cloud` | Label reported by `adt_system_info`; both values behave the same |
| `endpoint.limits` | object | Per-system override of `http.rateLimit`: `requestsPerSecond`, `burst`, `maxConcurrency` |
| `auth.type` | `basic` \| `oauth2` \| `bearer` | How the server authenticates; default `basic` |
| `auth.username` / `auth.password` | credential reference | `basic`: the technical user |
| `auth.tokenUrl` / `auth.clientId` / `auth.clientSecret` / `auth.scope` | string / credential reference | `oauth2`: client-credentials grant (XSUAA, IAS, Entra, Keycloak) |
| `auth.token` | credential reference | `bearer`: a token used as it is |
| `policy` | object | Overrides the top-level defaults |
| `preview.repairSelectList` | boolean | `true`: a select-list column the preview rejects is repaired and the statement re-run, replacing a column that is more than 80 percent similar (`fixedFields`) and removing one that is not (`removedFields`); `false` reports the SAP refusal as it came |
| `include` / `exclude` | string[] | Per-system tool filter |

An unknown `mode` is treated as `prd`, so a typo can only make a system stricter.

The binary personal trial edition loads and connects only `defaultSystem` and requires `mode: "dev"`
on that entry; the other entries are ignored. See [RELEASE-PROFILE.md](RELEASE-PROFILE.md) section 1.
A repository build keeps all three modes and any number of systems.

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
is not a substitute: it takes a table or view name plus a row count, with no `WHERE`, no join and no
aggregate.

The in-system bridge is the one surface where a read still needs a write capability: a surface with no
ADT resource is served by an ABAP module in the `$TMP` function group, so the bridge has to be
installed before it can answer. That install needs `write` or `activate`, and a mode that allows one of
them, so it works on `dev` and `qas` and is refused on `prd` before any request is sent.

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
| `write` | Every change: create, write, patch, delete, activating a saved change, `adt_any_object` set, service publish and unpublish, edit-review undo, and the transport actions that change content (`adt_transport` `create`, `delete`, `release`). Reading, diffing and arming a request need no capability. |
| `activate` | `adt_object_activate` |
| `data_preview` | `adt_data_preview`: the first rows of a table or view, by name |
| `sql` | `adt_data_sql`: one read-only `SELECT` through the freestyle preview, the only way to filter, join or aggregate while reading data |

There are five switches and no others. A finer capability (writing SmartForm layout XML, publishing a
service binding) is a *tool*, and a deployment that does not want it does not provide it (`exclude`).
`exclude` decides what this server can do; `capabilities` decides what this *client* can do.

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

Two more rules apply above the list. A statement must be single (no semicolon), and it must start with
a read (`SELECT` or `WITH`) or with a verb this system enables; anything else is refused even when it
uses no forbidden word.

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
`http://www.sap.com/adt/wda/dataPreview`, type `ExceptionDataPreviewGeneral`). It executes the
statement but embeds every line in an ABAP text literal, and a literal ends at 255 characters, so a long
single-line statement comes back as `Unknown column name "DECI"` or `"GROU" is invalid here (due to
grammar)`: the *line* was cut, the SQL was not refused. The client folds the statement at 255
characters per line by whitespace (`QueryService.wrapQueryStringToAbapMaxLineLength`) and adds a space
after every comma outside quotes, so a long `IN (...)` list can be folded. A single token longer than
255 characters cannot be folded and is refused with its length instead of being sent cut. `GET` on that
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
| `writeObjects` | `["Z*", "Y*"]` | What a create, change or delete may be **named**, matched like `writePackages`. The package list answers where an object lives; this key answers what it is called, which matters when a tool changes an object it did not create (class methods, text elements, enhancements) and knows the name but cannot read the package. `["*"]` opens the dimension; an empty list allows nothing. A namespaced object (`/NS/CL_X`) does not start with `Z`, so a deployment that writes into a namespace lists its pattern (for example `/NS/*`). Reads and activation are never limited; the `$TMP` objects this server creates for its bridge are exempt by name. |
| `allowedDestinations` | `[]` | Which systems this policy may be used against, matched like `writePackages`. Empty means every system the configuration declares. |
| `allowedTransportRequests` | `["*"]` | Request ids a write may be recorded in, matched like `writePackages`. Checked when a call names a request and when a request is armed, so an unusable request is refused at `adt_transport action=arm` rather than failing at save. The default is the wildcard the official ADT MCP server fixes this dimension to (`ADTMCPServer.updateAllowlistConfig` writes `Set.of("*")`). |
| `allowedNamespaces` | `["*"]` | Namespaces (`/NS/`) an object name or a namespaced package may use. `*` allows all, an exact value allows that one, and a pattern works only when it contains `/*`. `[]` also means "any", so an existing configuration is unaffected. |
| `requireConfirm` | `false` | When true, a destructive call has to repeat its target in `confirm`: object delete, transport delete/release, screen delete, method delete and logpoint delete. A missing `confirm` is refused with `E_CONFIRM_REQUIRED` before anything is sent. A `confirm` that names something else is refused either way. Off by default so an existing caller that never passed the parameter keeps working. |

## 7. Journal and backups

No key switches the journal off: a session that changes something writes a line. The root is
`~/.abap-atlas/journal`, and `ABAP_ATLAS_JOURNAL_DIR` moves it.

```text
<root>/<session>/session.json
<root>/<session>/<system>.jsonl
```

`<session>` is `<UTC timestamp>-<8 hex digits>`. A session is one `Atlas`: a stdio process has one; an
HTTP server with a forwarded bearer creates one per caller, so files never mix identities.

Each JSONL line is one change; reads are not recorded. A delete that fails after its backup is
recorded with `"outcome":"error"`.

```json
{"version":1,"time":"2026-11-23T10:11:12.345Z","timezoneOffsetMinutes":480,"session":"20261123T101112Z-1a2b3c4d","system":"s4-dev","sid":"S4H","client":"400","operator":"AGENT","hostUser":"devuser","tool":"adt_object_write","kind":"update","object":{"type":"CLAS","name":"ZCL_X","uri":"/sap/bc/adt/classes/zcl_x","package":"$TMP"},"package":"$TMP","transport":"DEVK900001","request":{"type":"CLAS","name":"ZCL_X","source":{"omitted":"source","bytes":1234}},"result":{"ok":true,"written":true,"verified":true},"durationMs":412}
```

`request` is the call arguments with source bodies and tokens replaced by their size or dropped;
`result` is a small summary. `operator` is the SAP user under basic auth and `hostUser` the local
operating-system account. `adt_object_create`, `adt_object_write`, `adt_object_patch` and
`adt_object_delete` fill the object, package and request themselves; the other changing actions are
recorded by the call gate.

### 7.1 Delete backups

Before `adt_object_delete` sends the delete, the object is written to
`<os temp>/abap-atlas/backups/<session>/<system>/<date>/<time>-<type>-<name>/`
(`ABAP_ATLAS_BACKUP_DIR` moves the root). The backup is an AFF file set: main source, class includes,
object document, text elements, and the inactive source and includes the release holds.
`manifest.json` records the object document fields, the operator and the SHA-256 of every file.

Every delete gets a new directory. `sequence` in the manifest and the journal line counts earlier
backups of the same object that day; a second delete within one millisecond gets a `-2` suffix. When
the release publishes no AFF document for the type, the backup uses the same read path the tools use
and the manifest records `route: "bridge"` instead of `"aff"`. A file the object does not have is
recorded as `absent` and the backup is still `complete`; a read that fails for another reason is
recorded under `failures` and the status becomes `partial`. The delete proceeds in both cases: neither
the journal nor a backup may turn a completed change into an error.

The journal keeps one month. The first tool call of a session removes every session directory whose
name starts earlier than 30 days and leaves the rest alone; a directory that does not look like a
session is kept, and one that cannot be removed is reported instead of failing the call. Backups under
the operating system temporary directory are not swept.

## 8. Credentials

Every **secret** is a reference, never a literal: `auth.password`, `auth.clientSecret`, `auth.token`,
`server.auth.apiKey`.

| Form | Resolves to |
| --- | --- |
| `env:NAME` | environment variable `NAME` |
| `file:/abs/path` | the first line of that file |
| `keychain:service/account` | the operating-system store, served without a native module: a per-user DPAPI file on Windows, Keychain on macOS, libsecret or `pass` on Linux |

A literal password is refused at configuration load, so `abap-atlas doctor` and a server that never
reaches that system both catch it:
`auth.password must be a credential reference (env:NAME, file:path or keychain:service/account), not a literal`.
A scheme this version does not implement (`vault:...`, `aws:...`) is refused the same way instead of
being sent as a secret, and `keychain:` must be written `service/account`. Values are resolved on first
use, never logged, and redacted from the trace `adt_http_log` answers.

Store a `keychain:` entry without putting the secret in the shell history:

```bash
printf '%s' 'the-secret' | abap-atlas secret set keychain:abap-atlas/s4-dev
abap-atlas secret check keychain:abap-atlas/s4-dev
abap-atlas secret delete keychain:abap-atlas/s4-dev
```

`set` reads stdin and refuses a terminal; `check` reports whether the entry resolves without
printing it. The per-platform providers are listed in [RELEASE-PROFILE.md](RELEASE-PROFILE.md)
section 4. On Windows the provider is a per-user DPAPI file, so an entry written earlier through
Windows Credential Manager is not found by the trial build: store it again, or switch the
reference to `env:` or `file:`.

`auth.username` and `auth.clientId` are **facts, not secrets**, and may be written in clear: the
official client keeps both in clear target data and takes only the password from a volatile attribute
(`HttpBasicAuthHandler.getAuthenticationHeaders`). Either field still accepts a reference.

In a container or a CI job the environment form is the shortest:

```bash
export ABAP_S4_DEV_USER=AGENT
export ABAP_S4_DEV_PASSWORD=...
```

On a workstation, store the entry in the operating-system secret store and reference it:

```jsonc
"auth": { "type": "basic", "username": "keychain:abap-atlas/s4-dev", "password": "keychain:abap-atlas/s4-dev" }
```

Three authentication forms exist:

| `auth.type` | When | Note |
| --- | --- | --- |
| `basic` | A local client with a technical user | The classic case; the password is a reference |
| `oauth2` | The SAP system trusts an authorization server (XSUAA, IAS, Entra, Keycloak) | Client-credentials grant. The token is cached until 30 seconds before expiry; one refresh serves every concurrent caller. |
| `bearer` | Something else already decided the user | The token is used as it is, so the issuer decides which user SAP sees |

```jsonc
"auth": {
  "type": "oauth2",
  "tokenUrl": "https://example.authentication.eu10.hana.ondemand.com/oauth/token",
  "clientId": "sb-abap-atlas!t123",
  "clientSecret": "env:ABAP_ATLAS_CLIENT_SECRET",
  "scope": "abap.atlas"
}
```

An `oauth2` token SAP refused is not retried with a fresh grant inside the request: the refusal surfaces
as `E_AUTH` with the token endpoint's message.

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

stdio needs none of this: the operating system already decides who runs the process, and there is no
listener. HTTP mode is for a shared instance, and a shared instance holds SAP credentials:

| `auth.mode` | The caller sends | How it is checked |
| --- | --- | --- |
| `none` | nothing | not checked; for a loopback listener on your own machine |
| `apiKey` | `Authorization: Bearer <key>` or `x-api-key: <key>` | constant-time comparison with the configured secret |
| `jwt` | `Authorization: Bearer <RS256 JWT>` | signature against the issuer's JWKS, plus `exp`, `iss`, `aud` and the required scopes. The JWKS is cached and fetched once more when a token names an unknown `kid`. |

With `forwardBearer: true` the caller's token is handed to SAP, so each call runs with that user's SAP
authorizations instead of a shared technical user. A forwarded token gets its own `Atlas`, because
cookies, CSRF tokens and locks belong to one identity.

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
listener. Every other request goes through the MCP handler.

`output.format` is the only place that decides the answer shape; no tool accepts a `format` argument and
one passed by a caller is ignored.

```jsonc
"server": {
  "output": { "format": "json" }
}
```

Every answer carries the hardening headers: `x-content-type-options: nosniff`,
`x-frame-options: DENY`, `content-security-policy` with `frame-ancestors 'none'`,
`referrer-policy: no-referrer`, `cache-control: no-store` and
`cross-origin-resource-policy: same-origin`. `no-store` is enforced on tool answers as well: the
transport marks its own answer `no-cache, no-transform`, and the two merge into
`no-store, no-cache, no-transform`. `strict-transport-security` is added when a browser reaches the
server over TLS, directly or through a proxy that declares `x-forwarded-proto: https`.

Two requests are refused before they reach a tool:

- **A browser request from an origin that is not allowed.** A browser sends `Origin` on a cross-origin
  `POST`, and a tool call changes the SAP system even when CORS stops the page from reading the answer.
  With no `cors.allowedOrigins`, any `Origin` is refused (403); with an allowlist, only the named
  origins pass. A request without `Origin` is a non-browser client and is unaffected, and an opaque
  `Origin: null` (sandboxed iframe, local file) is always refused.
- **A rebinding host when `auth.mode` is `none`.** That mode promises a loopback listener, and binding
  `127.0.0.1` does not keep a page on `evil.example` out: the page resolves its own name to `127.0.0.1`
  and the request arrives with `Host: evil.example`. In this mode `Host` must be `localhost` or a
  loopback address, otherwise the answer is 400. An authenticated deployment is exempt.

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
`tools/list` and cannot be called. This is the only place that decides what the server provides at all.

```jsonc
"exclude": ["adt_smartform", "adt_screen"]
```

A system's own `include` / `exclude` do the same per client and are checked at call time.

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

The data preview has its own budget of 90 s and does not use the long timeout.

**The ceiling for one tool call** is `ABAP_ATLAS_TOOL_TIMEOUT_MS`, default 360000 (6 minutes), `0`
disables it. A handler may send several requests, each with its own budget, so a per-request budget
alone gives no ceiling. At the ceiling the answer is `E_TIMEOUT` and says the request may still be
running: confirm a write by reading it back, narrow a read (smaller `maxResults`, a `filter`, fewer
objects), or raise the variable.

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
| `metadataTtlMs` | 60000 | How long an object document is reused for existence, package and owner |
| `sourceTtlMs` | 15000 | How long a stored ETag is reused for a conditional source read (`If-None-Match`) |

Only the ETag is cached, never the source: a re-read revalidates against the system and a changed
object always answers new content. A write or an activation invalidates both the active and the
inactive entry.

## 13. `bridge`

The bridge serves surfaces ADT does not provide on a release (screens, SmartForm, text pools,
application log messages, DDIC maintenance where the collection is missing) through one remote-enabled
function module per area, in the `$TMP` function group `ZBC_ATLAS_BRIDGE`, called over
`/sap/bc/soap/rfc`.

It has no configuration key. The function group, its top include and the module names are fixed by the
server, and a call creates nothing of that shape, so there is nothing to clean up or size. A `bridge`
key in an older file is ignored.

## 14. Examples

### 14.1 One development system, writable, temporary objects only

```jsonc
{
  "defaultSystem": "s4-dev",
  "systems": [{
    "id": "s4-dev",
    "mode": "dev",
    "endpoint": { "url": "https://s4-dev.example.com:44300", "client": "100", "language": "EN", "systemType": "onprem" },
    "auth": { "username": "env:ABAP_USER", "password": "keychain:abap-atlas/s4-dev" },
    "policy": { "capabilities": { "write": true, "activate": true, "sql": true } }
  }],
  "policy": { "writePackages": ["$TMP", "Z*", "Y*"], "writeObjects": ["Z*", "Y*"] }
}
```

### 14.2 A landscape side by side

```jsonc
{
  "systems": [
    { "id": "s4-dev", "mode": "dev", "endpoint": { "url": "https://s4-dev.example.com:44300", "client": "100", "language": "EN", "systemType": "onprem" }, "auth": { "username": "env:DEV_USER", "password": "keychain:abap-atlas/s4-dev" }, "policy": { "capabilities": { "write": true, "activate": true } } },
    { "id": "s4-qas", "mode": "qas", "endpoint": { "url": "https://s4-qas.example.com:44300", "client": "100", "language": "EN", "systemType": "onprem" }, "auth": { "username": "env:QAS_USER", "password": "keychain:abap-atlas/s4-qas" }, "policy": { "capabilities": { "activate": true, "sql": true } } },
    { "id": "ecc-prd", "mode": "prd", "endpoint": { "url": "https://ecc-prd.example.com:44300", "client": "200", "language": "EN", "systemType": "onprem" }, "auth": { "username": "env:PRD_USER", "password": "keychain:abap-atlas/ecc-prd" } }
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
| `E_OBJECT_FORBIDDEN` | the object **name** is outside `writeObjects`: a standard object cannot be created, changed or deleted here |
| `E_DESTINATION_FORBIDDEN` | the system is outside `allowedDestinations` |
| `E_TRANSPORT_FORBIDDEN` | the named request is outside `allowedTransportRequests` |
| `E_TRANSPORT_ORPHAN` | the object is locked in `TLOCK` by a request that no longer exists (`TK 117`): another request number will not help, the lock row has to be removed in the system (SE16 table `TLOCK`, SAP note 999668). A function module inherits its group's lock, so every create or change under that group is refused this way |
| `E_NAMESPACE_FORBIDDEN` | the namespace of the object or package is outside `allowedNamespaces` |
| `E_CAPABILITY_MISSING` | the system does not advertise the ADT collection, or an optional component is not installed. `details.reason` says which: `collection-missing`, `index-inactive` (`sapCode` names it, e.g. `SRIS_SEARCH 006`), `index-refused`, `service-inactive`, `name-contract-missing` |
| `E_NOT_ADVERTISED` | the path is not in this system's discovery document: a typo, or the wrong system. A release that lacks the feature answers `E_CAPABILITY_MISSING` instead |
| `E_LOCKED` | another session holds the object lock and the answer names the holder. `adt_lock action=probe` asks again; `action=gc_run` releases the locks this process holds |
| `E_TRANSPORT_REQUIRED` | the package records changes and no request was given; `adt_transport action=check` answers whether one is needed |
| `E_TRANSPORT_LOCKED` | the object is already recorded in an open request, and the organiser accepts it only there; the answer names that request |
| `E_STALE_WRITE` | the `If-Match` tag no longer matches the inactive version: read the object, then write again |
| `E_VERIFY_MISMATCH` | the read-back differed from what was written, so nothing is reported as done |
| `E_ACTIVATION_FAILED` | the object stayed in the inactive list with errors; the answer lists what the activator reported |
| `E_SESSION_EXPIRED` | three consecutive `401` answers blocked the system; run `adt_session_reset` |
| `E_NETWORK` | the connection failed or dropped; a read may be retried, a write is never replayed |
| `E_SAP_DUMP` | the request reached the system and ABAP failed inside it; read the dump id the error carries |
| `E_INTERNAL` | a plain error escaped the tool boundary: a defect in this server, not an SAP answer |

Every refusal says which layer produced it. A policy gate starts its `message` with
`abap-atlas refused the statement before sending it`; a system answer starts with
`the ABAP data preview service refused the statement (HTTP 400)`. A malformed argument answers
`E_INVALID_ARGUMENT` and names the field, and the table above covers the refusals that need a
configuration or state change; every code the server can answer is declared in `src/kernel/errors.ts`.
`details.gate` carries the same fact:

| `details.gate` | Who refused | Meaning |
| --- | --- | --- |
| `abap-atlas:sql` | this server, before any request | `details.rule` names the rule: `empty`, `single-statement`, `sqlKeywords`, `statement-shape`, `order-desc`, `preview-write`, `entity-name` |
| `abap-backend:datapreview` | the SAP release | policy allowed it; the release's freestyle preview runs single-table SELECTs only |
| `policy.capabilities` / `mode` | this server | the capability switch or the system mode does not include it |

For all of these, run `node dist/index.js doctor` first: it prints the effective policy, so a missing
capability is visible before reading any code.
