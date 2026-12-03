**English** · [简体中文](ARCHITECTURE.zh-CN.md)

# Architecture

Which module answers a call, which rule each module enforces, and how the in-system bridge is built and
deployed. Behaviour a user configures is in [CONFIGURATION.md](CONFIGURATION.md); the workflow is in
[DEVELOPMENT.md](DEVELOPMENT.md). The same structure, drawn, is in [DIAGRAMS.md](DIAGRAMS.md).

## 1. Layers

```text
MCP surface     mcp/: server assembly, catalogue, field schemas and answers, call gate,
                resources, prompts
Feature         features/<domain>/: one folder per chapter of docs/CAPABILITY.md; the ADT or
                bridge resource and its tool registration live side by side
Wire            sap/: session (cookie and CSRF), discovery, URI registry, XML, refusals,
                SOAP, passport, contract documents
Server state    core/: configuration, policy, locks, workspace, feature switches, inbound HTTP
Object view     domain/: read-back verification, transport arming, bridge provisioning,
                journal, delete backups
Primitives      kernel/: errors, text, HTML, log, version, rate limit
```

Dependencies run one way: `mcp -> features -> sap -> kernel`. `features` and `sap` may use `core`,
`domain` and `kernel`; the reverse import does not exist. `npm run arch:gate` asserts this on the static
import graph: `kernel` imports nothing above it, a protocol module never imports `mcp/`, and the graph
has no cycle. A `() => import(...)` thunk is not an edge.

```text
src/
  index.ts             entry: serve or doctor
  mcp/                 server.ts, catalog-data.ts, shared.ts, gate.ts, journaling.ts,
                       intent.ts, resources.ts
  features/            one folder per chapter of docs/CAPABILITY.md
    object/            lifecycle: read, write, activate, delete, AFF, lock, packages, RAP
    ddic/ cds/ enhancement/ transport/ quality/ runtime/ data/ cloud/ repository/ source/ bridge/
      <area>.ts        the ADT or bridge resource itself
      tools/<area>.ts  the tool registration for that resource
  sap/                 http, session, discovery, uri, xml, messages, refusal, soap, passport,
                       contract, typeregistry, officialresources
  core/                config, systems, policy, lock, workspace, features, http-server, auth, scheme
  domain/              read-back verification, transport arming, bridge provisioning, journal,
                       delete backups, object views
  kernel/              errors, text, html, log, version, ratelimit
  abap/                the ABAP the bridge installs, one file per object
```

## 2. Invariants

These are enforced in code and covered by offline tests. Breaking one is a defect, not a trade-off.

1. A write holds the SAP lock first; the handle comes only from the LOCK answer and is persisted at once.
2. The written version is read back and compared. A difference is a failure, never a warning.
3. An activation that returns `2xx` is not activated until the inactive list has been read again.
4. A check sees only the saved version; source in a request body is not checked.
5. The object document is read before the source: reading the source of a deleted object dumps instead
   of answering `404`.
6. A text-pool language key is one character (`1` is Chinese in the classic pool).
7. A transportable object keeps its `TADIR` row after a delete; only a `$TMP` row disappears.
8. `$TMP` needs no transport request. Objects this server creates for its own work always live there.
9. Policy is enforced at the tool entry; there is no second code path around the gate.
10. Credentials are references (`env:`, `file:`, `keychain:`), never literals.
11. A verdict is read from an identity, not from a sentence: the exception `type id`
    (`uriMappingError`, `ExceptionResourceNotFound`), the T100 `msgid`/`msgno`, the dump's error kind.
    Message text changes with the logon language, so no result is derived from its wording.

## 3. Routing

Everything ADT cannot reach runs as ABAP in one function group, called over a SOAP-RFC endpoint. The
bridge is the fallback, never the first choice. An operation is routed in this order:

1. ADT, when the release publishes the collection. This is the default for every object type.
2. ADT itself retried where the protocol allows it (taking over a stale lock, re-sending the delivery
   class, refreshing a dead lock handle).
3. The bridge, only when ADT answers that the endpoint does not exist: `405`, `501`, or an exception
   `type id` of `uriMappingError` / `ExceptionActionNotSupported`.

A validation error, an authorization answer or a `404` on a write is the system's verdict on that
request and is reported as it came.

## 4. Bridge

### 4.1 Objects

| Object | Lifetime | Content |
| --- | --- | --- |
| `ZBC_ATLAS_BRIDGE` | one per system | the `$TMP` function group holding the two objects below |
| `LZBC_ATLAS_BRIDGETOP` | generated per handler | top include: `lcl_json`, the request types, one local class per ported area |
| `ZBC_ATLAS_BRIDGE_<AREA>` | one per area | remote-enabled module: answers `VERSION`, reads the request, dispatches on `IV_OPERATION` |

ABAP compiles every include of a function group into one function pool, so the local classes in the top
include are visible to every module.

Installation is constrained in three ways:

- The group, its include and the module are activated in one request: the group generates `SAPL<group>`,
  and activating either half alone fails (`A class already exists`, `Type ... is unknown`).
- RFC enablement is a document attribute (`fmodule:processingType="rfc"`), set by one `PUT`; no
  `RPY_FUNCTIONMODULE_INSERT` is needed, so the installer stays on ADT with one set of credentials.
- A cancelled activation still answers `200`, so the answer body decides, not the status.

### 4.2 Protocol

```text
IMPORTING  iv_operation TYPE string        'SCREEN.READ'
           iv_payload   TYPE string        '{"program":"SAPLSPO1","screen":"0100"}'
EXPORTING  ev_status    TYPE string        'OK' | 'E_PAYLOAD' | 'E_UNKNOWN_OPERATION'
           ev_result    TYPE string        '{"readSubrc":0,"header":{...},"fields":[...]}'
           ev_version   TYPE string        '<16 hex>'
```

- `iv_payload` is a JSON object deserialised into the request type the area declares. A positional array
  is refused before the call, because it would reach the ABAP structure as empty fields.
- `ev_result` is the JSON of one typed structure per operation, read by component name. A value may hold
  any character, and a new component does not shift the others.
- `ev_version` accompanies every answer, so "is this the code the client wrote" costs no extra round trip.

### 4.3 Syntax floor

Bridge code is copied into customer systems, so it must compile on the oldest kernel ADT supports (ABAP
7.31). `npm run abap:gate` rejects newer syntax (`VALUE`/`CONV`/`COND`, inline declarations, `lines( )`,
`strlen( )`, string templates, `&&`, `WITH EMPTY KEY`) and names the statement to use instead.

Two Unicode-kernel constraints apply: `DESCRIBE FIELD ... LENGTH` needs the mode addition and
`IN CHARACTER MODE` is refused for a `string`, so character length goes through
`lcl_json=>text_length`; `dref->*` is a general expression only from 7.40, so a module assigns it to a
field symbol first.

### 4.4 Version

A module answers `VERSION` with a constant the installer computes:

```text
version = sha256( <module source as uploaded> + <top include hash> )[:16]
```

The file keeps a `@VERSION@` placeholder that the installer replaces, so the file on disk stays stable
while the hash has no fixed point. A change to the shared include expires every module, which is the
intended meaning: `lcl_json` and the request types are behaviour every module uses.

A SOAP fault (no module, RFC not enabled) and a version mismatch take the same repair path: ensure the
group, write the include, create or overwrite the module, set the RFC flag, activate the three objects
in one request, retry once. A fault after a repair means the module is installed and the operation
failed inside the system: the answer is `E_SAP` with the fault text, pointing at ST22 for that user.

Only the areas an operation needs are deployed, and only on first use. A process that reads screens
holds one module; a warm process pays no `VERSION` probe because a verified generation is remembered.

### 4.5 Source of truth

`src/abap/function/<module>.func.abap` is the source of that module. Every area is ported except
`TABLE.DUMP`, whose `SELECT` names columns that exist only at run time, so that area stays generated. A
ported area's handler has an empty body: the file is its only ABAP copy.
`test/bridge-catalog.test.ts` aligns the list with the `op:` literals of every module and asserts that a
ported area carries no body.

The registry is lazy: `src/features/bridge/bridgecatalog.ts` stores a `() => import(...)` per operation,
so `ops( )`, routing, the capability gates and the name checks answer from a static list without
evaluating a handler module.

A bridge call is stateless and carries no session: `callSoap` sends no cookie. The cookie jar holds the
ADT session's `sap-contextid`, and joining that context answers from a program buffer loaded before
activation, so a rewritten module would return its old `c_version` until the process ends.

| Source | Request shape | ABAP shape |
| --- | --- | --- |
| Ported | a JSON object of the area's request type | a local class in the top include; the module is one `FUNCTION` block |
| Generated | positional `string_table` fields | one `FORM` per operation, generated per release |

### 4.6 Constraints the design accepts

| Fact | Consequence |
| --- | --- |
| Only a remote-enabled module is callable over SOAP-RFC | the installer sets `processingType="rfc"` |
| A module name is 30 characters and the group prefix takes 17 | an area name is at most 13 characters (`bridgeAreaOf` refuses longer) |
| The function group needs its own activation | include, module and group are activated in one request |
| An RFC `RESPONSE` is a flat list of strings | records travel as `tag~a~b` strings in a JSON array |
| The top include is shared by every module | a local class in one area can break every other area, so it must compile on the oldest release |
| An RFC answer is XML-escaped text | the client decodes the entities before parsing the record array |

### 4.7 Bridge types

Some object types have no ADT resource at all: search helps, screens, CUA documents, SmartForm, Smart
Style, transaction codes, enhancement spots and BAdI implementations. `/sap/bc/adt/activation` locates
an object from the release's URI map, and for these types there is no address to locate.

`domain/bridgetypes.ts` is the single table of that knowledge, one row per type:

| Member | Meaning |
| --- | --- |
| `type` | the object shape a tool sees; `collection` is empty when there is no ADT resource |
| `verbs` | the verbs that are honest in the generic tools: `create`, `read`, `write`, `delete`, `activate` |
| `identify` | name to identity; a screen is `[program 40][screen 4]`, not a repository name |
| `activate` | `dictionary` (`DDIF_*_ACTIVATE`), `workbench` (`RS_WORKING_OBJECTS_ACTIVATE`) or `operation` |
| `read` | a bridge operation that answers the document (Form Builder XML, style asXML) |
| `remove` | a bridge operation, its payload and its proof |

Three paths read the table, each asking one question: `activateObjects` asks `activationRouteOf`,
`deleteObject` and `adt_object_delete` ask `bridgeDeleteRouteOf`, `readSource` asks
`bridgeReadRouteOf`; the generic identity entry `objectIdentity` asks `bridgeType`. A verb and a route
must both exist, so a row cannot declare a verb it cannot perform; `test/bridgetypes.test.ts` pins it.

A verdict does not trust the activator's return code: a dictionary and a workbench route require the
object to leave the inactive list (`DWINACTIV`), an `operation` route reads `active` from its answer. A
delete verdict is written into the row: SmartForm reads `deleted`, enhancement reads its own `gone`
probe, a transaction reads `subrc`, a dictionary reads the final `delete`/`delete2` step (`2` means it
was already gone).

## 5. Tool surface

One tool per noun or verb; an `action` enum groups the verbs of one noun.

| Shape | When |
| --- | --- |
| one noun plus `action` | several verbs share the object, the value helps, the error mapping and the answer shape |
| one tool per verb | each verb carries a different document, and one merged schema would branch everywhere |
| separated by mechanism | a standalone read-only check rather than a change to an object |

Every tool and every action has exactly one record in `src/mcp/catalog-data.ts` with `kind`, `group`,
`summary` and `status`. The catalogue answers `adt_catalog_search` and is what the documentation gate
compares against: an entry without code and code without an entry both fail.

Tools declare `annotations` (`readOnlyHint`, `destructiveHint`, `idempotentHint`, `openWorldHint`). No
tool declares `outputSchema`: every tool answers Markdown or JSON according to `server.output.format`,
and that document is the answer body. One answer carries one representation. No tool accepts a `format`
argument; the deployment decides once.

### 5.1 Resources and prompts

```text
adt-atlas://{system}/discovery
adt-atlas://{system}/{type}/{name}
adt-atlas://{system}/{type}/{name}/source
adt-atlas://{system}/{type}/{name}/outline
```

The scheme is `adt-atlas`, not `adt`: SAP's own ADT server uses `adt://` for its virtual file system, and
a client allows one provider per scheme. An `adt://` link in an answer comes from SAP.

Three prompts are built in: `adt_review`, `adt_implement_from_fs`, `adt_explain`.

## 6. Round trips

| Rule | Implementation |
| --- | --- |
| One call answers one task, not one endpoint | an orchestration tool fetches metadata, source, outline and state, then merges them into one answer |
| Batch on the server where ADT has no batch endpoint | check and activate take an object array and submit each inside the call |
| Answer only what was asked | `maxBytes`, `maxResults`, `offset`, `limit` |
| Cache what cannot change between two calls | discovery 10 minutes, object metadata 60 seconds, source by conditional GET with the stored ETag |
| Never fetch one object twice in one answer | an in-flight GET is shared |
| Protect the context | every answer is capped; fewer entries is preferred over truncated text |
| Pace the system | one concurrency ceiling and one token bucket per system; a `429` pauses that system for its `Retry-After` |

## 7. Stability

### 7.1 Locks

One SAP lock per object, shared by several paths: a class's main source and its includes are the same
object. The lock is reference-counted, the unlock waits one second and re-checks the count, and a failed
write unlocks at once and waits for its answer. A lock held by another session answers `E_LOCKED` with
the action that clears it; a stale lock without a handle can only be cleared by session timeout or
`SM12`, and `adt_lock action=gc_run` says which case applies.

### 7.2 Sessions

One cookie jar and one CSRF token per system. A `403` with a new token triggers one refresh and one
retry. Three consecutive `401` answers block the system until `adt_session_reset`, so a wrong credential
cannot lock the account.

The token is fetched in the session type of the request that needs it: a token is accepted only in the
session that issued it. A stateless fetch drops `sap-contextid`, so once a stateful read has established
a context, a token fetched statelessly belongs to a different session and 8.16 answers `403` with a CSRF
failure on every write from a cold process. The preflight therefore sends the context.

### 7.3 Conditional writes

`adt_object_write` accepts an expected ETag and sends `If-Match`; a `412` answers `E_STALE_WRITE` instead
of overwriting a draft nobody read. A write replaces the inactive version, so the tag that matches is the
inactive one. The refusal lists both versions so a caller can tell a concurrent edit from an unread
draft. A successful write answers the tag the system now holds, so conditional writes chain without a
read in between.

### 7.4 Transport

An object in a transportable package needs a bound request. `adt_transport action=arm` binds one to an
object with a TTL, the write boundary revalidates it, and a missing request answers
`E_TRANSPORT_REQUIRED`. The server never picks a request.

### 7.5 Network

Connect, ordinary and long timeouts are separate; activation, ATC, ABAP Unit and generated reports use
the long one. Only GET and HEAD are retried twice on `502`, `503`, `504` and a connection reset. A write
is never replayed. Write context (object URI, lock handle, request number, deadline) is built by the
server and never assembled from call arguments.

### 7.6 Errors

Error codes are a closed union in `src/kernel/errors.ts`; a new failure is named there first. Every error
carries a `nextAction`. SAP's own text and message number are kept verbatim in `details` and never
translated or replaced by a guess.

`E_SAP` means the ABAP system answered an error. `E_INTERNAL` is the one code the server assigns itself:
a plain JavaScript error escaped the tool boundary, so it is a defect here, not a system answer. A bare
`throw new Error` is allowed only where the boundary converts it, with an `// internal-invariant: <why>`
line above it; the error-contract gate reports a missing marker.

### 7.7 Observability

`adt_http_log` answers this server's recent exchanges: method, redacted path and query, status, duration,
media types and a redacted body. It is the server's own request log, not an ABAP runtime trace. No header
is stored. A body is parsed by media type (XML as a tree, JSON as an object), only the first 2 KB is
kept, and a parseable fragment is noted as truncated; what cannot be parsed is returned as a text
fragment. The log is in memory, keeps the last 5000 exchanges (`http.traceSize`) and starts empty;
`ring` reports what it holds and why an answer is empty.

`doctor` prints the configuration path, the effective policy of each system, the journal and backup
roots and a connectivity summary, then releases the locks this process holds.

### 7.8 Proving a delete

A delete is an assertion about the system, confirmed twice by two witnesses: the object document and a
source read both report the object gone, with the cache cleared between the rounds. A document without a
package reference is not an object: the type registry answers a stub for a name the repository no longer
knows. A `404` is cached briefly so a burst of checks collapses, without letting "does not exist" stick.
The read-back runs before anything is reported as done, so an object that survived the call is reported
as still present and can be retried.

## 8. Journal and backups

Every change appends to a local journal. It is not a policy gate and no tool reads it back; it exists to
trace a change afterwards. The layout, the record fields, the backup file set and the retention rule are
in [CONFIGURATION.md section 7](CONFIGURATION.md#7-journal-and-backups).

## 9. Policy model

Policy belongs to the system, not to the server: in one process a development system can be writable
while a production system stays read-only. The root `policy` is a template and `systems[].policy` adds
differences; both are merged into that system's own copy at load. The mode matrix and the write-scope
keys are in [CONFIGURATION.md](CONFIGURATION.md).
