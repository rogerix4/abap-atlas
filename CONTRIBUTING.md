# Contributing

Every rule below follows from two invariants: a tool never reports an unverified success, and no
call changes anything outside the policy configured for that system. The remaining rules exist to
keep those two true.

## 1. Setup

```bash
npm install
npm run check      # typecheck src/ and gates/
npm run md         # documentation checks
```

None of these commands needs an SAP system. `npm run check` must pass on a clean checkout: it
typechecks the sources and the documentation tooling.

Console output is deliberately ASCII-only. Node writes UTF-8, while a Windows console decodes those
bytes with its own OEM code page unless UTF-8 is enabled, which renders non-ASCII text as garbage.
Every gate therefore prints ASCII.

To read symbols in your own tooling, switch the console to UTF-8 once:

```powershell
[Console]::OutputEncoding = [System.Text.UTF8Encoding]::new($false)
$OutputEncoding = [System.Text.UTF8Encoding]::new($false)
```

The first line decides how PowerShell decodes captured native output, so it is the one that matters
when the output is piped (`| Out-String`, `| Select-Object`); the second decides how PowerShell sends
text to native commands. Put both into `$PROFILE` to keep them, or enable the Windows option "Beta:
Use Unicode UTF-8 for worldwide language support", which sets the code page for every program.

To try the server against a real client you need your own `abap-atlas.config.jsonc` (see
[docs/CONFIGURATION.md](docs/CONFIGURATION.md)) and a development client that lets you create objects
in `$TMP`.

## 2. What to send

- **Bug report**: what you called, what came back, what the system actually did. A tool that answers
  `ok` while nothing changed is the most important defect class in this project: report it.
- **New tool or action**: open an issue naming the ADT resource, the media type the server answers,
  and one real request/response pair. A path that exists only in a design does not justify an
  implementation.
- **Fix**: one pull request, one change. If unrelated files were reformatted on the way, split them
  out.
- **Security problem**: no public issue. Use the channel in [SECURITY.md](SECURITY.md).

## 3. Rules the code follows

1. **A write is finished only when it has been read back.** After writing source, read it again and
   compare the normalized hash. After activating an object, check the inactive list. After deleting
   an object, require the next existence check to report it gone.
2. **Never turn an unverified answer into `ok`.** When the protocol offers no read-back, return the
   evidence you have and state what it proves and what it does not.
3. **No plain-text secrets.** Outbound credentials are managed through `adt_auth_login` or `secret set`
   in the encrypted file store; inbound `server.auth.apiKey` uses references (`env:`, `file:`), and
   the request trace is redacted.
4. **Policy is enforced at the tool entry.** A capability check hidden in a helper that a second
   code path can bypass is a defect.
5. **No comments that restate the code.** A comment explains a protocol, a workaround, or why a call
   that looks wrong is correct.

## 4. Verification

- Pure parsers, payload builders and policy gates are tested beside the code they cover in the build
  that produces the native server; the case stays offline and deterministic.
- Live behaviour: verify it on your own development client, then state in the pull request the
  release, what you called and what you observed. The durable fact goes into `docs/CAPABILITY.md`,
  which is the matrix a reader consults; the pull request keeps the run itself.
- A capability is recorded for a release only after it has actually run there. Until then it has no
  entry for that release. One-off probe scripts live in `%TEMP%` (`$TMPDIR`), never in the
  repository, and are deleted after the question is answered.

## 5. Documentation

- [docs/MARKDOWN-STYLE.md](docs/MARKDOWN-STYLE.md) is the format standard for every Markdown file in
  this repository: structure, headings, tables, code fences, links, terminology and privacy. Write to
  that standard first, then write the content.
- Source code, comments, fixtures and configuration are English only. Documentation is written in
  English; a translation sits beside the original with `.zh-CN.md` appended to the same name.
- `npm run md` is the gate. It rejects em dashes in prose, code fences without a language, heading
  levels that skip, local absolute paths, broken relative links and tables whose separator disagrees
  with the header. It must report zero problems.

## 6. Repository settings

`.github/settings.yml` records the values the Probot Settings app applies; the same values can be set
by hand under Settings. The security switches are not part of that schema and must be enabled in the
repository:

| Setting                             | Where                    | Why |
| ----------------------------------- | ------------------------ | --- |
| Dependabot alerts                   | Settings > Code security | the published dependency set can carry a known vulnerability |
| Secret scanning and push protection | Settings > Code security | a credential reference pasted into a commit must be stopped before it lands |
| Private vulnerability reporting     | Settings > Code security | the address `SECURITY.md` points at |
| Code scanning                       | Settings > Code security | the CodeQL workflow writes its results here |

`npm audit --omit=dev --audit-level=high`, ESLint, Prettier and CodeQL run in CI; they do not replace
the repository switches above.

## 7. Code style

TypeScript, no default exports, `node:` prefixed imports, and error messages that name the system and
the key to change. A refusal tells the reader how to fix it.

## 8. Licence

Contributions are published under the licence in [LICENSE](LICENSE): PolyForm Noncommercial License
1.0.0 (non-commercial use only).
