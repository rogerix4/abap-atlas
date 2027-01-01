# Security policy

`abap-atlas` writes to SAP systems. A defect here can change source code, activate objects, release
transport requests or read business data, so a security report is handled at the highest priority.

## 1. Supported versions

| Version | Supported |
| ------- | --------- |
| `1.1.x` | yes       |

Only the latest release receives fixes. If you build from `main`, reproduce the issue on the latest
release first.

## 2. Reporting a vulnerability

Do not open a public issue, pull request or discussion for a security problem.

- Use GitHub private vulnerability reporting:
  <https://github.com/rogerix4/abap-atlas/security/advisories/new>
- When that channel is unavailable, open a minimal issue asking only for a private channel. Do not
  put details in the issue.

A useful report contains:

- The version or commit, the Node.js version and the operating system.
- The transport in use (stdio, or HTTP and where it is reachable from).
- The relevant part of the configuration, with every host, user, client and credential reference
  replaced by a placeholder. Keep the structure, remove the values.
- The exact tool name and arguments, with values redacted the same way.
- What you expected, what happened, and whether a system was modified.
- Logs or answers with credentials, cookies, host names and business data removed.

Never send passwords, bearer tokens, session cookies, keychain dumps, a complete
`abap-atlas.config.jsonc`, or traces that contain customer data. If a secret did leak, rotate it first
and say so in the report.

## 3. Expected response

| Stage                                | Target                                            |
| ------------------------------------ | ------------------------------------------------- |
| Acknowledgement of the report        | 5 business days                                   |
| Initial assessment and severity      | 10 business days                                  |
| Fix or documented mitigation         | 30 days for high and critical, otherwise next release |

You receive the reasoning, not only a verdict. Say how you want to be credited, or ask to stay
anonymous.

## 4. What counts as a vulnerability

- **Policy bypass**: a write, activation, deletion, transport release, SQL statement or data read
  succeeds although `capabilities`, the `mode` ceiling, `writePackages` or `writeObjects` forbid it.
- **False success**: a tool answers `ok` for a change that did not happen, or reports a read-back it
  did not perform.
- **Credential leak**: a secret or token reaches the request trace, `adt_http_log`, the journal, a
  backup manifest, an error message, a report file or an MCP answer.
- **Session confusion**: one HTTP client reaches another client's session, a request reaches a
  system other than the one the call named, or a forwarded bearer token is used for the wrong target.
- **Local file access**: path traversal through the workspace store, a pin or diff file, or a
  `file:` credential reference, reaching outside the configured directory.
- **Read-only escape**: a deployment with every write capability switched off still changes
  something.

## 5. Threat model

The trust boundary is the SAP user, not this server.

| Assumption                                          | Consequence |
| --------------------------------------------------- | ----------- |
| The MCP client and the operator are trusted         | A hostile client is out of scope; the operator can already call every enabled tool |
| The real limit is the configured user's SAP authorizations | The server adds no authority and cannot remove what SAP grants |
| The network between server and SAP may be untrusted | Use HTTPS, and keep the HTTP transport on loopback or behind an authenticating proxy |
| The ABAP it runs is not sandboxed                   | A class it creates can do whatever that user is authorised to do |

`abap-atlas` is not an SAP security control. It narrows the blast radius of an agent mistake through
the capability switches, mode ceiling and policy allowlists described in the README; it does not
protect a system from someone who is allowed to change it.

## 6. Defaults that limit the damage

- `write`, `activate` and `data_preview` are off unless a system enables them. `sql` is on by
  default, but `policy.sqlKeywords` starts empty, so no statement can change data.
- `mode` is a ceiling: a system configured as `qas` or `prd` refuses the write tools whatever the
  capability switches say.
- `writePackages` defaults to `$TMP`, `Z*` and `Y*`.
- `writeObjects` defaults to `Z*` and `Y*`, so create, change and delete address customer objects only
  even when a tool knows a name but cannot read its package. It is checked at the tool entry, at the
  write gate and at the write primitive; the `$TMP` objects this server creates for its bridge are
  exempt by name. A lock object (`ENQU`) is the exception to the `Z*`/`Y*` patterns: SAP requires an
  `E` prefix, so only the customer namespace `EY*`/`EZ*` is accepted and any other `E*` name is refused
  before sending.
- A deleted object is backed up as AFF files under the operating system's temporary directory and
  read once more afterwards, so an accidental remnant is reported as a remnant.
- Outbound credentials live in the encrypted local store (`adt_auth_login` / `secret set`), inbound
  `server.auth.apiKey` uses references (`env:`, `file:`); the request trace redacts them.
- The per-system journal is an index, not a copy: source, payloads and secrets are replaced by their
  size at every depth, including inside `spec` and arrays; trace previews, query values and failure
  sentences apply the same masking before they are stored or answered.
- The HTTP transport buffers at most 16 MB per request: a declared or streamed body over that is
  answered 413 before any handler runs, so an unauthenticated caller cannot spend process memory.
- The one-time sign-in form listens on `127.0.0.1` only, accepts requests up to 16 KB (413 beyond
  that), compares its token without an early exit, and answers with `no-store`, `nosniff`, `DENY`
  frame options and a `default-src 'none'` policy; the token dies with the first submission.

## 7. Hardening a deployment

1. Use a dedicated SAP user with the least authorization that does the job. Never `SAP_ALL`, never a
   personal dialog account.
2. Start on a development client that allows `$TMP` only, and enable `Z*` packages once the workflow
   is trusted, not before.
3. For a production client, switch every capability off and remove the write tools with the
   deployment-level `exclude` list. A read-only consumer needs no write capability at all.
4. Keep the HTTP transport on `127.0.0.1`, or terminate TLS in an authenticating proxy. An HTTP
   transport must have a bearer token in front of it; see [docs/CONFIGURATION.md](docs/CONFIGURATION.md).
5. Treat the per-system store under `store.root` as sensitive: the journal lists objects, systems,
   packages, requests and SAP users, and the backups contain object source. They are local files, the
   server never sends them, and files older than 30 days are removed by the next store write. Where
   the platform supports it, the directory and its files are created readable by their owner only.
6. Run `npm audit` and keep Node.js current. Only the latest release is supported.

## 8. Out of scope

- Issues that need an SAP account already holding the same authorization directly.
- Denial of service by an authenticated operator, such as deliberately running an expensive query.
- Findings from automated scanners without a reproducible path through this server.
- Vulnerabilities in SAP NetWeaver, the ADT framework or the ABAP runtime. Report those to SAP.

## 9. Related documents

- [docs/CONFIGURATION.md](docs/CONFIGURATION.md): every switch, the mode matrix and the credential
  forms.
- [README.md](README.md): the one-page security model.
