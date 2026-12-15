**English** · [简体中文](DIAGRAMS.zh-CN.md)

# Diagrams

The structure and the sequences [ARCHITECTURE.md](ARCHITECTURE.md) states in prose, drawn once. Each
diagram names the section it draws, and that section stays the record: a diagram that disagrees with
its section is a defect in the diagram. Mermaid renders on GitHub, in VS Code and in the editor's
preview.

| Section | Diagram | Drawn from |
| --- | --- | --- |
| 1 | Layers and the import direction | `ARCHITECTURE.md` section 1 |
| 2 | One write, from the gate to the read-back | `ARCHITECTURE.md` sections 2 and 7.1 |
| 3 | Activation, confirmed against the inactive list | `ARCHITECTURE.md` section 2, rules 2 and 3 |
| 4 | Routing: ADT first, the bridge last | `ARCHITECTURE.md` section 3 |
| 5 | The bridge, installed and repaired | `ARCHITECTURE.md` sections 4.1 and 4.4 |
| 6 | One bridge call on the wire | `ARCHITECTURE.md` section 4.2 |
| 7 | Policy evaluation, layer by layer | `ARCHITECTURE.md` section 9 |
| 8 | The session, its token and its retries | `ARCHITECTURE.md` section 7.2 |
| 9 | A draft, its tag and the activation | `ARCHITECTURE.md` section 7.3 |
| 10 | The request a write carries | `ARCHITECTURE.md` section 7.4 |
| 11 | Proving a delete | `ARCHITECTURE.md` section 7.8 |
| 12 | The request a write is booked into | `ARCHITECTURE.md` section 7.4 |
| 13 | The lock an object keeps | `ARCHITECTURE.md` section 7.5 |
| 14 | The shipped build: one development system | `RELEASE-PROFILE.md` section 1 |

## 1. Layers and the import direction

The host has three parts and one direction: `cli` wires `mcp` and `core`, both use `kernel`, and
`kernel` imports nothing else. The native core is a separate executable the host spawns; an arrow
inside the host is an import, the arrow to the core is a pipe. `npm run arch:gate` asserts the import
graph.

```mermaid
flowchart TB
  CLI["index.ts / cli.ts<br/>serve, doctor, secret"]
  MCP["mcp/<br/>MCP adapter: tools,<br/>resources, prompts"]
  CORE["core/<br/>config discovery,<br/>inbound auth, HTTP server"]
  KERN["kernel/<br/>errors, outbound HTTP,<br/>log, version, IPC"]
  NATIVE["native/&lt;platform&gt;/<br/>the native server: catalogue, ADT, policy, execution"]

  CLI --> MCP
  CLI --> CORE
  CLI --> KERN
  MCP --> KERN
  CORE --> KERN
  CLI -.->|JSON lines| NATIVE

  classDef surface fill:#eaf1fa,stroke:#2f6fa8,stroke-width:1.5px,color:#12314f
  classDef state fill:#f6f1fb,stroke:#6a4c93,stroke-width:1.5px,color:#2c1c44
  classDef wire fill:#fdf6e3,stroke:#a5712f,stroke-width:1.5px,color:#4a3210
  classDef base fill:#f2f2f2,stroke:#5f5f5f,stroke-width:1.5px,color:#1f1f1f

  class CLI,MCP surface
  class CORE state
  class KERN base
  class NATIVE wire
```

## 2. One write, from the gate to the read-back

A write holds the SAP lock first; the handle comes only from the LOCK answer and is persisted at
once. The written version is then read back and compared by normalized hash. A difference is a
failure, never a warning.

```mermaid
sequenceDiagram
  autonumber
  actor A as Agent
  participant G as Call gate
  participant O as Object view
  participant S as SAP system

  A->>G: adt_object_write
  G->>G: capability, mode, package, object name
  alt a layer refuses
    G-->>A: the refusal code, nothing sent
  else every layer allows
    G->>O: write request
    O->>S: LOCK object
    S-->>O: lock handle
    O->>O: persist the handle at once
    O->>S: PUT source
    S-->>O: answer
    O->>S: GET the written version
    S-->>O: source
    O->>O: compare the normalized hash
    alt hashes differ
      O-->>A: failure, never a completion
    else hashes equal
      O-->>A: written, with the tag the system now holds
    end
  end
```

## 3. Activation, confirmed against the inactive list

An activation that answers `2xx` is not activated. The inactive list is read again, and only a
missing entry is a verdict.

```mermaid
flowchart TD
  A["adt_object_activate<br/>one or more objects"] --> B["one activation request"]
  B --> C{"2xx from the system?"}
  C -->|"no"| R["the system's answer,<br/>reported as it came"]
  C -->|"yes"| D["read adt_inactive_list again"]
  D --> E{"the object is gone<br/>from the list?"}
  E -->|"no"| F["not activated, a failure"]
  E -->|"yes"| G(["activated"])

  classDef step fill:#eaf1fa,stroke:#2f6fa8,stroke-width:1.5px,color:#12314f
  classDef ask fill:#fdf6e3,stroke:#a5712f,stroke-width:1.5px,color:#4a3210
  classDef stop fill:#fdecea,stroke:#b03a2e,stroke-width:1.5px,color:#5c1a13
  classDef ok fill:#e8f5e9,stroke:#2e7d32,stroke-width:1.5px,color:#14361a

  class A,B,D step
  class C,E ask
  class R,F stop
  class G ok
```

## 4. Routing: ADT first, the bridge last

The bridge is the fallback, never the first choice. ADT is retried where the protocol allows it, and
the bridge answers only when ADT says the endpoint does not exist. A validation error, an
authorization answer or a `404` on a write is the system's verdict on that request.

```mermaid
flowchart TD
  OP["operation"] --> P{"does the release<br/>publish the collection?"}
  P -->|"no"| BR["bridge call over SOAP-RFC"]
  P -->|"yes"| ADT["ADT request"]
  ADT --> RT{"a retry is allowed<br/>by the protocol?"}
  RT -->|"stale lock, delivery class,<br/>dead lock handle"| ADT
  RT -->|"no"| ANS{"the answer"}
  ANS -->|"2xx"| DONE(["done"])
  ANS -->|"405, 501, uriMappingError,<br/>ExceptionActionNotSupported"| BR
  ANS -->|"validation error, authorization,<br/>404 on a write"| V["the system's verdict,<br/>reported as it came"]
  BR --> BOK(["done, or E_SAP<br/>with a pointer to ST22"])

  classDef step fill:#eaf1fa,stroke:#2f6fa8,stroke-width:1.5px,color:#12314f
  classDef ask fill:#fdf6e3,stroke:#a5712f,stroke-width:1.5px,color:#4a3210
  classDef fallback fill:#f6f1fb,stroke:#6a4c93,stroke-width:1.5px,color:#2c1c44
  classDef stop fill:#fdecea,stroke:#b03a2e,stroke-width:1.5px,color:#5c1a13
  classDef ok fill:#e8f5e9,stroke:#2e7d32,stroke-width:1.5px,color:#14361a

  class OP,ADT step
  class P,RT,ANS ask
  class BR,BOK fallback
  class V stop
  class DONE ok
```

## 5. The bridge, installed and repaired

Only the areas an operation needs are deployed, and only on first use. A SOAP fault and a version
mismatch take the same repair path, and a fault after the repair is `E_SAP` with the fault text.

```mermaid
sequenceDiagram
  autonumber
  participant C as Client
  participant E as SOAP-RFC endpoint

  C->>E: the operation, or the module version
  alt no module, or RFC not enabled
    E-->>C: SOAP fault
  else the module answers
    E-->>C: status, result, version
  end
  opt a fault arrived, or the version differs
    C->>C: ensure the group, write the include,<br/>create or overwrite the module, set the RFC flag
    C->>C: activate group, include and module<br/>in one request
    C->>E: retry once
    alt the fault repeats
      E-->>C: E_SAP with the fault text, ST22 for that user
    end
  end
```

## 6. One bridge call on the wire

The module takes an operation name and a JSON payload, and answers a status, a result and a version.
A positional array is refused before the call; the result is read by component name.

```mermaid
sequenceDiagram
  participant C as Client
  participant E as SOAP-RFC endpoint
  participant M as One area module

  C->>E: operation, JSON payload
  E->>M: dispatch
  M-->>E: status, result, version
  E-->>C: text, decoded before parsing
  Note over C: the result is read by component name<br/>and the version answers whether this is my code
```

## 7. Policy evaluation, layer by layer

Policy belongs to the system. The checks run in one order, and any layer can refuse before a request
leaves the server. The refusal names the system and the key to change.

```mermaid
flowchart LR
  T["tool call"] --> C1{"capability switch on?"}
  C1 -->|"no"| E1["E_CAPABILITY_DISABLED"]
  C1 -->|"yes"| C2{"mode allows<br/>the operation?"}
  C2 -->|"no"| E2["E_MODE_FORBIDDEN"]
  C2 -->|"yes"| C3{"package on<br/>the allowlist?"}
  C3 -->|"no"| E3["E_PACKAGE_FORBIDDEN"]
  C3 -->|"yes"| C4{"object name on<br/>the allowlist?"}
  C4 -->|"no"| E4["E_OBJECT_FORBIDDEN"]
  C4 -->|"yes"| OK["the request leaves the server"]

  classDef step fill:#eaf1fa,stroke:#2f6fa8,stroke-width:1.5px,color:#12314f
  classDef ask fill:#fdf6e3,stroke:#a5712f,stroke-width:1.5px,color:#4a3210
  classDef stop fill:#fdecea,stroke:#b03a2e,stroke-width:1.5px,color:#5c1a13
  classDef ok fill:#e8f5e9,stroke:#2e7d32,stroke-width:1.5px,color:#14361a

  class T step
  class C1,C2,C3,C4 ask
  class E1,E2,E3,E4 stop
  class OK ok
```

## 8. The session, its token and its retries

One cookie jar and one CSRF token per system. A `403` with a new token triggers one refresh and one
retry; three consecutive `401` answers block the system until `adt_session_reset`, so a wrong
credential cannot lock the account. A token is accepted only in the session that issued it.

```mermaid
stateDiagram-v2
  [*] --> Cold
  Cold --> Calling: read discovery, take a token
  Calling --> Calling: 2xx, or the system's own answer
  Calling --> Refresh: 403 with a new token
  Refresh --> Calling: one retry
  Calling --> Blocked: three 401 answers in a row
  Blocked --> Cold: adt_session_reset
```

## 9. A draft, its tag and the activation

`adt_object_write` sends `If-Match` when the caller supplies an expected ETag. A write replaces the
inactive version, so the tag that matches is the inactive one. A `412` answers `E_STALE_WRITE` with
both versions instead of overwriting a draft nobody read.

```mermaid
stateDiagram-v2
  [*] --> Active: the object exists and is active
  Active --> Draft: write source
  Draft --> Active: activate, confirmed by the inactive list
  Draft --> Stale: a write with a tag another session replaced
  Stale --> Draft: E_STALE_WRITE, read one version, retry
```

## 10. The request a write carries

A write into a transportable package names its request, and the write boundary revalidates it. A
missing request answers `E_TRANSPORT_REQUIRED`; the server never picks a request. A `$TMP` object
needs none.

```mermaid
flowchart LR
  A["create, write, patch or delete"] --> V{"$TMP object?"}
  V -->|"yes"| GO(["write proceeds"])
  V -->|"no"| R{"a request named<br/>with the call?"}
  R -->|"no"| E["E_TRANSPORT_REQUIRED"]
  R -->|"yes"| W["write boundary<br/>revalidates it"]
  W --> GO

  classDef step fill:#eaf1fa,stroke:#2f6fa8,stroke-width:1.5px,color:#12314f
  classDef ask fill:#fdf6e3,stroke:#a5712f,stroke-width:1.5px,color:#4a3210
  classDef stop fill:#fdecea,stroke:#b03a2e,stroke-width:1.5px,color:#5c1a13
  classDef ok fill:#e8f5e9,stroke:#2e7d32,stroke-width:1.5px,color:#14361a

  class A,W step
  class V,R ask
  class E stop
  class GO ok
```

## 11. Proving a delete

A delete is confirmed twice by two witnesses: the object document and a source read both report the
object gone, with the cache cleared between the rounds. A document without a package reference is not
an object. An object that survived the call is reported as still present and can be retried.

```mermaid
flowchart TD
  D["adt_object_delete"] --> B["back up the object first"]
  B --> X["DELETE in the system"]
  X --> W1{"object document gone,<br/>and no package reference?"}
  W1 -->|"no"| P["still present,<br/>reported as present"]
  W1 -->|"yes"| CL["clear the cache"]
  CL --> W2{"source read answers 404?"}
  W2 -->|"no"| P
  W2 -->|"yes"| G(["deleted"])

  classDef step fill:#eaf1fa,stroke:#2f6fa8,stroke-width:1.5px,color:#12314f
  classDef ask fill:#fdf6e3,stroke:#a5712f,stroke-width:1.5px,color:#4a3210
  classDef stop fill:#fdecea,stroke:#b03a2e,stroke-width:1.5px,color:#5c1a13
  classDef ok fill:#e8f5e9,stroke:#2e7d32,stroke-width:1.5px,color:#14361a

  class D,B,X,CL step
  class W1,W2 ask
  class P stop
  class G ok
```

## 12. The request a write is booked into

Every module that records a change sends `corrNr` as ADT's `?corrNr=`, and a module that got the
number wrong books the change in the wrong place, so both organiser rules are applied in the HTTP
client instead of in each caller. A number the organiser answers as a **task** is replaced by its
parent request before the send: a save carrying a task id answers `409 CTS_WBO_API 020` (measured on
8.16), while the same save with the request succeeds. A save or a delete refused as already recorded
in request `R` is retried once with `R`, because no other number can carry that object: the lock
silently re-targets, moving an object between tasks is refused and `moveobjects` is refused for the
type. A `POST` is never replayed, since a refused create has nothing to book yet. Whether it is
allowed to write into somebody else's request is a human answer, so the object tools refuse it with
`E_TRANSPORT_CONSENT` until `confirmForeignRequest: true` is passed.

```mermaid
flowchart TD
  A["create, write, patch or delete<br/>in a package that records changes"] --> B{"a request number?<br/>passed with the call"}
  B -->|"no"| C["E_TRANSPORT_REQUIRED<br/>with the requests the package offers"]
  C --> D["the caller picks one,<br/>or asks for a new one"]
  B -->|"yes"| E["domain guard: read the organiser document"]
  E --> F{"a task of a request?"}
  F -->|"yes"| G["send the parent request,<br/>and say which task was named"]
  F -->|"no"| H["send the number as given"]
  G --> I{"owner is this user?"}
  H --> I
  I -->|"no"| J["E_TRANSPORT_CONSENT<br/>owner named, two ways forward,<br/>nothing written"]
  I -->|"yes"| K["client: trim, uppercase,<br/>clip to TRKORR's 20 characters"]
  K --> L["send the write"]
  L --> M{"status below 400?"}
  M -->|"yes"| Z(["written, then read back"])
  M -->|"no"| N{"a POST?"}
  N -->|"yes"| R["report the refusal<br/>a create is never replayed"]
  N -->|"no"| Q{"the answer names<br/>another request R?"}
  Q -->|"no"| R
  Q -->|"yes"| S["adopt R, resend once"]
  S --> T{"still refused?"}
  T -->|"no"| Z
  T -->|"yes"| U["E_LOCKED with transportDecision:<br/>book into R, take a task under R,<br/>or release R and start a new one"]

  classDef step fill:#eaf1fa,stroke:#2f6fa8,stroke-width:1.5px,color:#12314f
  classDef ask fill:#fdf6e3,stroke:#a5712f,stroke-width:1.5px,color:#4a3210
  classDef stop fill:#fdecea,stroke:#b03a2e,stroke-width:1.5px,color:#5c1a13
  classDef ok fill:#e8f5e9,stroke:#2e7d32,stroke-width:1.5px,color:#14361a

  class A,C,D,E,G,H,K,L,S step
  class B,F,I,M,N,Q,T ask
  class J,R,U stop
  class Z ok
```

## 13. The lock an object keeps

An object is locked the first time it is changed, and the lock survives everything except the release
of the change request that holds it. Releasing a **task** copies its entries into the parent request
and changes nothing about the lock, so a second request cannot take the object; releasing the
**request** is what makes the object importable and editable by others. The only move this server has
is therefore to book the change into the request that already holds the object, which is what the
guard and the adoption above do. The life of the lock, as SAP documents it:

```mermaid
stateDiagram-v2
  [*] --> Unlocked
  Unlocked --> InTask: first change, the lock is taken
  InTask --> InTask: further saves send the request number
  InTask --> InRequestStillLocked: the task is released<br/>entries are copied to the request
  InRequestStillLocked --> InRequestStillLocked: saves keep booking into the request
  InRequestStillLocked --> Releasable: every task of the request is released
  Releasable --> [*]: the request is released, the lock goes
  note right of InRequestStillLocked
    a second request cannot take the object,
    and there is no ADT verb that moves it
  end note
  note right of InTask
    a save into somebody else's request needs consent,
    SAP opens a task of the caller inside it
  end note
```

## 14. The shipped build: development systems only

The build the package carries is the restricted one: development systems only, and a shorter
catalogue. That is a release decision, not the limit of what this code can do - the full build of
the same source carries neither restriction and is simply not published (see
[RELEASE-PROFILE.md](RELEASE-PROFILE.md)).

The package carries a native server that narrows the run at load time, before a credential is
resolved. Every entry `startSystems` names is started - any number of development entries - and the
entries outside the list are dropped: their credentials are never read, no session is opened for
them, and no tool can address them. With `[]` every configured entry is considered and only the
non-development ones are dropped; a list that names one is refused at start-up. A restricted
capability is absent from the catalogue, so neither `tools/list` nor `adt_help` answers it, and a
call that reaches one anyway - by object type, class category or ADT collection - is refused by the
same server before the request is sent. The
TypeScript entry has no part in this and no switch for it.

```mermaid
flowchart TD
  CFG["abap-atlas.config.jsonc<br/>any number of entries"] --> P["native server<br/>loads the file"]
  P --> Q1{"startSystems names<br/>a configured entry?"}
  Q1 -->|"no"| X1["refused at start<br/>E_INVALID_ARGUMENT<br/>no session, no tool"]
  Q1 -->|"yes"| Q2{"every started entry<br/>runs mode dev?"}
  Q2 -->|"no"| X2["refused at start<br/>E_MODE_FORBIDDEN<br/>no session, no tool"]
  Q2 -->|"yes"| A["Atlas<br/>every started development entry"]
  A --> I["entries outside the list are dropped<br/>with [], the non-development ones"]
  A --> L["tools/list + adt_help<br/>only what this release offers"]
  A --> S["one ADT session<br/>per started system"]
  S --> N["a call naming no system<br/>runs on the first started entry"]
  S --> O["a call naming another entry"]
  O --> X3["E_INVALID_ARGUMENT<br/>the request is never sent"]
  S --> C["a path, type or category<br/>from a closed chapter"]
  C --> X4["E_CAPABILITY_DISABLED<br/>the request is never sent"]

  classDef step fill:#eaf1fa,stroke:#2f6fa8,stroke-width:1.5px,color:#12314f
  classDef ask fill:#fdf6e3,stroke:#a5712f,stroke-width:1.5px,color:#4a3210
  classDef stop fill:#fdecea,stroke:#b03a2e,stroke-width:1.5px,color:#5c1a13
  classDef ok fill:#e8f5e9,stroke:#2e7d32,stroke-width:1.5px,color:#14361a

  class CFG,P,A,I,L,S,N step
  class Q1,Q2,O ask
  class X1,X2,X3 stop
```

