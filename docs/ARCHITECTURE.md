**English** · [简体中文](ARCHITECTURE.zh-CN.md)

# Architecture

Which module answers a call, which rule each module enforces, and how the in-system bridge is built and
deployed. Behaviour a user configures is in [CONFIGURATION.md](CONFIGURATION.md); the workflow is in
[DEVELOPMENT.md](DEVELOPMENT.md). The same structure, drawn, is in [DIAGRAMS.md](DIAGRAMS.md).

## 1. Layers

The package has two parts. A thin Node host carries the process, the MCP transport and the
configuration; a native core carries the tool catalogue, the ADT protocol, policy and execution.

```text
MCP adapter    mcp/: binds tools, resources and prompts to the native server
Host state     core/: configuration discovery, inbound JWT auth, HTTP server
Primitives     kernel/: errors, outbound HTTP/HTTPS, log, version, process bridge
Native core    native/<platform>/: the native server: catalogue, ADT, policy, execution
```

The host keeps one direction: `mcp` and `core` use `kernel`, `cli` wires them together, and `kernel`
imports nothing else from this repository. `npm run arch:gate` asserts this on the static import
graph: `kernel` stays at the bottom and the graph has no cycle. The native core imports nothing from
the host; the host spawns the binary and the two exchange JSON lines over stdin and stdout, so the
binary behind the adapter can be replaced on its own.

`src/` below is the host's source layout. A published package carries the compiled tree `dist/`,
which mirrors it one to one with `.js` in place of `.ts`; `native/<platform>/` inside either tree
holds that platform's executable, and nothing else is needed at run time.

```text
src/
  index.ts             entry: serve / doctor / secret
  cli.ts               CLI dispatch, stdio/HTTP setup, host bridge wiring
  mcp/                 MCP adapter: server assembly, request forwarding
  core/                config discovery, inbound JWT auth, HTTP server
  kernel/              errors, outbound HTTP/HTTPS, log, version, RustServer IPC
  native/<platform>/   the native server and its manifest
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
10. Outbound credentials live in the pure-Rust encrypted file store (`adt_auth_login` / `secret set`),
    inbound shared keys are references (`env:`, `file:`), never literals.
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

Some object types have no ADT resource: search helps, screens, CUA documents, SmartForm, Smart Style,
transaction codes, enhancement spots and BAdI implementations. For those, the server installs one
function group in `$TMP` and calls it over SOAP-RFC.

### 4.1 Installation

The group, its top include and one remote-enabled module per area are created and activated in one
request; activating either half alone fails, because the group generates `SAPL<group>`. RFC enablement
is one `PUT` on the module document, so the installer stays on ADT with one set of credentials. A
cancelled activation still answers `200`, so the answer body decides, not the status. Only the areas
an operation needs are deployed, and only on first use.

### 4.2 One call

The module takes an operation name and a JSON payload, and answers a status, a JSON result and a
version. The result is read by component name, so a new component never shifts an existing one. A
bridge call is stateless and carries no session cookie.

A verdict never trusts the activator's own return code. A dictionary or workbench activation is
confirmed by the object leaving the inactive list; an operation route reads `active` from its answer.
A delete is confirmed the same way: SmartForm reads `deleted`, an enhancement its `gone` probe, a
transaction `subrc`, a dictionary its final `delete` step.

### 4.3 Syntax floor

Bridge code is copied into customer systems, so it must compile on the oldest kernel ADT supports (ABAP
7.31). A syntax gate in the packaging build rejects newer syntax (`VALUE`/`CONV`/`COND`, inline
declarations, `lines( )`, `strlen( )`, string templates, `&&`, `WITH EMPTY KEY`) and names the statement
to use instead.

### 4.4 Repair

A module answers `VERSION` with a constant the installer computes from the module source and the
shared include. A SOAP fault and a version mismatch take the same path: ensure the group, write the
include, create or overwrite the module, set the RFC flag, activate the three objects in one request,
retry once. A fault after a repair means the module is installed and the operation failed inside the
system: the answer is `E_SAP` with the fault text, pointing at ST22 for that user.

## 5. Tool surface

One tool per noun or verb; an `action` enum groups the verbs of one noun.

| Shape | When |
| --- | --- |
| one noun plus `action` | several verbs share the object, the value helps, the error mapping and the answer shape |
| one tool per verb | each verb carries a different document, and one merged schema would branch everywhere |
| separated by mechanism | a standalone read-only check rather than a change to an object |

Every tool and every action has exactly one record in the catalogue the native core builds, with
`kind`, `group`, `summary` and `status`. The catalogue answers `adt_catalog_search`, and the core
refuses a call that names a tool or action it does not carry.

The catalogue and the listing are two different sets. `tools/list` carries the core set (the tools a
session reaches for on nearly every call, `adt_help`, `adt_invoke` and `adt_catalog_search` among
them) because a listed schema is paid for on every request; every other tool
keeps its catalogue record, its restrictions and its validation, is documented on demand by
`adt_help`, and is called through `adt_invoke`. A call that names a folded tool by its own name is
refused with `E_UNKNOWN`, which names `adt_invoke` and the discovery calls.

Tools declare `annotations` (`readOnlyHint`, `destructiveHint`, `idempotentHint`, `openWorldHint`) and
an `outputSchema`. Every answer carries `structuredContent`, an object matching that schema, because a
strict MCP host rejects a result for such a tool without it. A concise answer keeps `content[].text` as
a compact, self-contained summary while `structuredContent` is the full JSON document (bounded to half
of `output.maxBytes`); a read tool accepts `responseFormat: "concise" | "detailed"` (default
`concise`), and `detailed` (the default for writes) also puts the full document in `content[].text`.
`server.output.format` decides whether the text is JSON or Markdown, and `server.output.maxBytes`
(default 96000) bounds each channel with `truncated` and a `nextAction`; an `isError` answer carries
the error envelope as `structuredContent`. No tool accepts a `format` argument.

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
| Cache what cannot change between two calls | discovery 10 minutes; object metadata and source reads are not cached yet (`metadataTtlMs` and `sourceTtlMs` are accepted and reported, but this build takes no conditional source read) |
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

Every request carries a unique `sap-adt-request-id` header (the official client generates one per
request); a request that names its own id keeps it, and a media-type retry of the same request reuses
the id.

### 7.3 Writes and read-back

`adt_object_write` locks the object, stores the source, releases the lock and reads the stored version
back. The answer carries `verified`, `sha256Sent` and `sha256Read`; a mismatch carries
`firstDivergence` rather than reporting success. Conditional writes (`If-Match` / `E_STALE_WRITE`) are
not implemented in this build: a caller that must guard against a concurrent edit reads the object
first and decides whether its version is the one to change, then writes and verifies the read-back.

### 7.4 Transport

An object in a transportable package needs a request bound to it, and the write boundary revalidates
that binding; a write without one answers `E_TRANSPORT_REQUIRED`. The server never picks a request.

### 7.5 Network

Connect, ordinary and long timeouts are separate; activation, ATC, ABAP Unit and generated reports use
the long one. Only GET and HEAD are retried twice on `502`, `503`, `504` and a connection reset. A write
is never replayed. Write context (object URI, lock handle, request number, deadline) is built by the
server and never assembled from call arguments.

### 7.6 Errors

A refusal is `{ok: false, code, message, nextAction?, details?}`. `message` is one line and the remedy
belongs in `nextAction`; a handler that knows none leaves it to the table that holds one per code.

The code is decided where the condition is checked, never read out of the sentence afterwards: SAP's
text arrives in the client's logon language. The answer boundary takes the leading `E_...` code a
producer wrote, whatever it is; a code named later in a sentence is read only when the boundary's
closed list contains it, and text that names no code answers `E_TOOL_ERROR`. The host's own failures
are declared in the closed union in `src/kernel/errors.ts`; the codes a native answer can carry are
the strings its handlers write.

The table groups the codes the current source writes by where they are decided; it is a map, not the
definition of the vocabulary. The complete lists are the `ErrorCode` union in `src/kernel/errors.ts`
and, in the private core repository, `KNOWN_CODES` and the `ErrorCode` variants in
`crates/atlas-server/src/serve.rs` together with the handler literals under `crates/atlas-server/src/`
and `crates/atlas-core/src/`. A code declared in a list that no handler writes today cannot be the
`code` of an answer: the host union still names codes no host path constructs (for example
`E_CAPABILITY_MISSING`, `E_TRANSPORT_FORBIDDEN`, `E_VERIFY_MISMATCH` and `E_BRIDGE_STALE`), and `KNOWN_CODES` recognises
tokens no handler writes today (`E_TRANSPORT_LOCKED`, `E_TRANSPORT_ORPHAN`, `E_DUMP_NOT_FOUND`,
`E_INVALID_KEY`, `E_UNKNOWN_OPERATION`); the bridge's dump and unknown-operation paths translate
`E_DUMP_NOT_FOUND`, `E_INVALID_KEY` and `E_UNKNOWN_OPERATION` to `E_NOT_FOUND` and `E_BRIDGE` before
the answer is built.

| where the code is decided | codes |
| --- | --- |
| the call's own shape | `E_ARGUMENTS`, `E_INVALID_ARGUMENT`, `E_CONFIRMATION`, `E_UNKNOWN_SYSTEM`, `E_UNKNOWN` |
| the call's lifecycle or this server's own state | `E_CANCELLED`, `E_SESSION_BUSY`, `E_IO` |
| this deployment's policy | `E_POLICY`, `E_CAPABILITY_DISABLED`, `E_MODE_FORBIDDEN`, `E_OBJECT_FORBIDDEN`, `E_PACKAGE_FORBIDDEN`, `E_NAMESPACE_FORBIDDEN`, `E_DESTINATION_FORBIDDEN` |
| the object lock | `E_LOCKED` |
| the transport organiser | `E_TRANSPORT_REQUIRED`, `E_TRANSPORT_CONSENT`, `E_TRANSPORT_RELEASED`, `E_TRANSPORT_TASK`, `E_TRANSPORT_CHECK`, `E_SOLMAN` |
| the ABAP system's answer | `E_SAP`, `E_REMOTE`, `E_AUTH`, `E_AUTH_NEEDED`, `E_AUTH_REJECTED`, `E_NOT_FOUND`, `E_NOT_ADVERTISED`, `E_SQL_REFUSED`, `E_SQL_UNSUPPORTED`, `E_PAYLOAD`, `E_BRIDGE`, `E_ACTIVATION`, `E_UNSUPPORTED`, `E_NOT_EDITABLE`, `E_SESSION`, `E_CSRF`, `E_RATE_LIMITED` |
| the outbound transport | `E_NETWORK`, `E_TIMEOUT` |
| loading the configuration | `E_CONFIG`, `E_NOT_FOUND`, `E_UNKNOWN_SYSTEM`, `E_INVALID_ARGUMENT`, `E_AUTH` |
| the answer boundary | `E_TOOL_ERROR`, `E_INTERNAL` |

`E_SAP` means the ABAP system answered an error, and SAP's own text and message number stay verbatim in
`message` and `details`. A refusal the release itself answered is coded by its status: `401` and `403`
answer `E_AUTH`, `423` answers `E_LOCKED`, every other status answers `E_REMOTE`. An argument refusal
carries `details.expected`; a policy refusal carries `details.gate` with the key that decided it. A
message that quotes another refusal keeps only the quoted sentence's first line, so the outer remedy is
what ends the text. `E_TOOL_ERROR` is the boundary's fallback and means a refusal whose producer named
no code. A release or optional component that lacks the advertised collection, capability or template
answers `E_NOT_ADVERTISED` before sending; `E_CAPABILITY_MISSING` is historical and no handler produces
it for a missing capability.

`E_INTERNAL` means a defect in this server, not a system answer: the host assigns it to a plain
JavaScript error that escaped the tool boundary, and the native server to an internal answer that did
not have the shape its own caller expected. A bare `throw new Error` is allowed only where the
boundary converts it, with an `// internal-invariant: <why>` line above it.

### 7.7 Observability

`adt_http_log` answers this server's recent exchanges: method, redacted path and query, status, duration,
media types and a redacted body. It is the server's own request log, not an ABAP runtime trace. No header
is stored. A body is parsed by media type (XML as a tree, JSON as an object), only the first 512 characters are
kept, and a parseable fragment is noted as truncated; what cannot be parsed is returned as a text
fragment. The log is in memory, keeps the last 5000 exchanges (`http.traceSize`) and starts empty;
`ring` reports what it holds and why an answer is empty.

`doctor` prints the configuration path, the primary system, the effective policy of each system, the
journal and backup roots of each system and a connectivity line (or the error code that failed it),
then releases the locks this process holds.

### 7.8 Proving a delete

A delete is an assertion about the system, confirmed twice by two witnesses: the object document and a
source read both report the object gone, with the cache cleared between the rounds. A document without a
package reference is not an object: the type registry answers a stub for a name the repository no longer
knows. A `404` is cached briefly so a burst of checks collapses, without letting "does not exist" stick.
The read-back runs before anything is reported as done, so an object that survived the call is reported
as still present and can be retried.

### 7.9 Concurrent requests, one exchange per system

The native server reads one JSON-RPC message at a time but hands each request to a worker thread, so
pipelined stdio frames or parallel HTTP requests sharing a host identity run side by side, with at
most 32 requests in flight. Every answer carries its own `id`, so a later request may answer first
and the caller still pairs them. Requests that touch no system (`tools/list`, `adt_help`,
`adt_system_list`) and requests to different systems run at the same time. Requests to the same
system take turns: its cookie jar and CSRF token sit behind one lock, so a second call waits for the
exchange in flight instead of spending the same token twice. A handler that reaches back into its own
system would wait on its own lock, so it is refused with `E_SESSION_BUSY` instead. A long wait (the
sign-in form is the longest) holds only that one system's lock, and the per-system `http.rateLimit`
and concurrency ceiling pace outbound SAP calls, not inbound requests. `xtask bench` measures those
local round trips so their cost is visible rather than guessed.

## 8. Journal and backups

Every change appends to a local journal. It is not a policy gate and no tool reads it back; it exists to
trace a change afterwards. The layout, the record fields, the backup file set and the retention rule are
in [CONFIGURATION.md section 7](CONFIGURATION.md#7-journal-and-backups).

## 9. Policy model

Policy belongs to the system, not to the server: in one process a development system can be writable
while a production system stays read-only. The root `policy` is a template and `systems[].policy` adds
differences; both are merged into that system's own copy at load. The mode matrix and the write-scope
keys are in [CONFIGURATION.md](CONFIGURATION.md).
