# Development

How the repository is laid out, how a tool is added, and what a test must look like. The rules a
change has to satisfy are in `CONTRIBUTING.md`; the commands are in `AGENTS.md`. Neither is published
until the source is released.

## 1. Layout

```text
src/
  index.ts            entry: serve / doctor, --config, --system, --stdio / --http
  mcp/                the MCP layer: server assembly, catalogue, shared schemas and answers,
                      call gate, journaling, intent registrars, resources and prompts
  features/<domain>/  one folder per chapter of docs/CAPABILITY.md: the ADT or bridge resource
                      and, under tools/, its tool registration
  sap/                the wire: http, session, discovery, uri, xml, refusals, soap, contract
  core/               server state: config, systems, policy, lock, workspace, features, http-server
  domain/             read-back verification, transport arming, bridge provisioning, journal, backups
  kernel/             zero-dependency primitives: errors, text, html, log, version, ratelimit
  abap/               the ABAP the bridge installs, one file per object
test/                 offline unit tests and the static fixtures they read
gates/                the static checks: lang, naming, abap, arch, coverage, unused, surface, markdown
scripts/              build tooling and the table re-padder
docs/                 public reference
```

| Path | Content | Published |
| --- | --- | --- |
| `test/` | the offline suite (`npm test`) | yes |
| `gates/` | `lang-gate`, `naming-gate`, `abap-gate`, `arch-gate`, `coverage-gate`, `unused-scan`, `surface-gate`, `md-check` | yes |
| `scripts/` | `build.mjs`, `md-align.ts` | yes |

The split is deliberate: the checks in `gates/` describe a release and run through `npm run gates`
(and `prepublishOnly`), so an ordinary edit only has to keep `npm run check` and `npm test` green.

## 2. Machine-local material

Some working copies keep reference material outside version control under `.local/`. It is
gitignored, listed in `.ignore` so `rg` and glob skip it, and excluded from editor search. A clone has
none of it: never require it, never link to it as documentation, and do not read it during ordinary
work.

## 3. Adding a tool or an action

1. Add the entry to `src/mcp/catalog-data.ts`. Every tool and every action enum member needs one
   entry with `kind`, `group`, `summary` and `status`.
2. Register it: `server.registerTool(...)` for a plain tool, `registerActionTool(...)` or an `action:`
   enum for a family. Give it `annotations` (`readOnlyHint`, `destructiveHint`, `idempotentHint`,
   `openWorldHint`).
3. Run `npm run build` and `npm test`. The catalog is what `adt_catalog_search` answers, so a tool or
   action without an entry is invisible to an agent, and an entry without code advertises a
   capability that does not exist.
4. Add one row to `docs/CAPABILITY.md` when the capability is new: the next free identifier, the type,
   the layer, the tool with its action, and the three release cells. `npm run md` fails when a catalog
   tool has no row, when a row names an action of another tool, or when the group index in section
   0.5 no longer matches the rows.
5. Record what the release answered in the cells of that row after a verification run. An empty cell
   means unmeasured; absence is the record.

## 4. Test conventions

- Add parser, payload and policy cases to the files under `test/`.
- The suite is offline and deterministic. No test may need an SAP system.
- A fixture that is a file is written to a temporary directory the test creates; a fixture that is a
  string lives beside the test that reads it.
- An object name in a fixture is spelled the way a system would accept it and carries a word:
  `ZCL_ATLAS_DEMO`, `ZATLAS_PROG`, `ZIF_ATLAS_BADI`, `ZPKG`, `ZENH`. A type prefix plus a letter
  (`ZCL_X`, `ZCL_A`) or a name without a word (`ZP`, `ZX`, `ZZZ`) is refused by
  `test/conventions.test.ts`, because a placeholder hides what the case is about. A delivered object
  (`T000`, `CL_ABAP_TYPEDESCR`) is a name.
- Live behaviour is verified by the contributor against their own development client and described in
  the pull request: the release, what was called, what came back, what changed. The durable answer
  goes into the release cells of that row in `docs/CAPABILITY.md`.

## 5. Agent files in this repository

| File | Used by |
| --- | --- |
| `AGENTS.md` | Codex, Cursor, Zed, Jules and any tool that reads the AGENTS convention |
| `CLAUDE.md` | Claude Code |
| `GEMINI.md` | Gemini CLI |
| `.github/copilot-instructions.md` | GitHub Copilot in VS Code |
| `.github/instructions/abap-atlas.instructions.md` | VS Code Copilot custom instructions |
| `.cursor/rules/abap-atlas.mdc` | Cursor project rules |
| `.windsurfrules` | Windsurf |
| `.clinerules/abap-atlas.md` | Cline |
| `CONVENTIONS.md` | Aider |

## 6. Writing documentation

[docs/MARKDOWN-STYLE.md](MARKDOWN-STYLE.md) is the format standard: structure, headings, tables, code
fences, links, terminology and privacy. Write to that standard first, then write the content. Every
document states what the server does and does not do; it does not describe intent, rationale or
history.
