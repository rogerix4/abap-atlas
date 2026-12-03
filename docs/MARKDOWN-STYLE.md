# Markdown style

The format every Markdown file in this repository follows. `npm run md` enforces the rules marked
"gate"; the rest are review criteria.

## 0. File classes

| Class | Files | Job |
| --- | --- | --- |
| Entry | `README.md` | what it is, how to install and connect, what it can and cannot do |
| Reference | `docs/CONFIGURATION.md`, `docs/CAPABILITY.md`, `docs/ARCHITECTURE.md`, `docs/DEVELOPMENT.md`, `docs/MARKDOWN-STYLE.md` | one question each, answered by lookup |
| Policy | `SECURITY.md`, `CODE_OF_CONDUCT.md`, `CONTRIBUTING.md` | what a person may expect and must do |

A document states what exists and what does not. It does not describe intent, rationale, options that
were rejected, or the order in which the code was written.

## 1. Rules that do not bend

1. Every statement is checkable against the code, the configuration schema or a measured answer. An
   unmeasured claim is written as unmeasured or left out.
2. One fact lives in one place. Other documents link to it instead of repeating it.
3. A refusal, a limit and a missing capability are documented the same way a capability is: with the
   code it answers and the condition that triggers it.
4. No credentials, host names, system identifiers, user names, client numbers, request numbers or
   customer object names. Use `s4-dev`, `ecc-prd`, `T000`, `ZATLAS_PROG`.
5. English only. The source, the fixtures and the configuration are English. A translation of a
   document sits beside it with `.zh-CN.md` appended to the same name, opens with the language
   switch of 3.13 and links back to the English original.

## 2. Skeleton

### 2.1 `README.md`

```text
## 1. What it guarantees       one subsection per guarantee
### 1.1 <guarantee>
## 2. Quick start             install, configuration, doctor output
### 2.1 Install
### 2.2 Configure
### 2.3 Verify
### 2.4 Connect a client      one <details> per client
## 3. What it can do          task table (task / tools)
## 4. What it does not do     the negative list, with the reason per row
## 5. Security model          mode matrix and one jsonc block
## 6. Development             the commands that work
## 7. Documents               one line per document
## 8. Licence                 one paragraph, and whether it is OSI-approved
```

### 2.2 `docs/<topic>.md`

Sections are ordered by the reader's questions, not by the code layout. First section: what the file
answers. Last section: where the related facts live.

### 2.3 `CONTRIBUTING.md`

`Set up`, `What to send`, `Rules the code follows`, `Tests`, `Documentation`, `Code style`, `Licence`.

## 3. Typography

### 3.1 Headings

- Gate: a level-2 heading reads `## N. Title`, a level-3 heading `### N.M Title`, starting at 1 and
  never skipping a level.
- One level-1 heading per file, the file title. No heading ends with a period.
- A heading names the content, not the activity: `## 3. Transports`, not `## 3. Working with transports`.

### 3.2 Paragraphs

One idea per paragraph. A sentence longer than about 30 words is split. No em dash in prose; use a
comma, a colon or a new sentence.

### 3.3 Lists

- A list item starts with a capital letter and ends without a period unless it is a full sentence.
- A list of more than seven items with a label per item is a table.
- Nested lists are limited to two levels.

### 3.4 Tables

- Gate: a table has a header row and a separator row; the capability matrix is right-aligned in its
  release columns.
- Column count is identical in every row.
- A cell holds one fact. A second fact goes into a second column or into the prose below.
- Padding is produced by `npm run md:align`, which changes spaces only.

### 3.5 Comments state facts, not the experiment

Write what the code does and which condition makes it refuse. Do not write the order in which the
behaviour was discovered; the measurement belongs in the capability row, not in a comment.

### 3.6 Code fences

- Gate: every fence carries a language (`bash`, `json`, `jsonc`, `text`, `abap`, `typescript`, `xml`).
- A command that changes the repository states what it changes, one line above the fence.
- Output is shown as `text`, and is a real answer, not a paraphrase.

### 3.7 Callouts

`> [!IMPORTANT]` marks a condition the reader must satisfy before the commands work. `> [!NOTE]`
marks a fact that would otherwise be misread. No other callout types.

### 3.8 Details

`<details><summary><strong>Title</strong></summary>` holds content a reader opens on demand: one block
per client, one block per question in a FAQ. The title is short and names the content.

### 3.9 Links

- Gate: a relative link resolves, and no local absolute path appears.
- A link text names the target (`docs/CONFIGURATION.md`), never "here".
- A link to a section uses the generated anchor (`#3-what-it-can-do`).

### 3.10 Badges and contents

A badge carries a fact that changes with a release (tool count, licence class). A contents line lists
at most six sections, in document order.

### 3.11 Diagrams

A diagram is ASCII inside a `text` fence, or Mermaid inside a `mermaid` fence. A diagram shows
structure or a sequence; it does not decorate.

### 3.12 Capability matrix

Defined in section 7.

### 3.13 Language switch

A document that has a translation opens with exactly one switch line, as the first line and outside
any HTML block:

```text
**English** · [简体中文](README.zh-CN.md)
```

- The current language is bold and is not a link; the other language is a link to its file.
- The translation sits beside the original with `.zh-CN.md` appended, so `README.md` pairs with
  `README.zh-CN.md` at the repository root and `docs/CONFIGURATION.md` with
  `docs/CONFIGURATION.zh-CN.md`. Clicking the switch opens that file; the two pages are never mixed
  on one page.
- A translated page links its siblings by their translated name (`CONFIGURATION.zh-CN.md`) and
  links a document that has no translation by its own name. Each page links back to the English
  original with the same rule.
- The switch is a line of text, not a badge row, and it never sits inside the centred hero.
- Both pages keep the same section numbers, the same subsections and the same order.

## 4. Wording

- Verbs in the present tense, third person: "the tool answers", "the server refuses".
- The subject is named: "the server reads discovery", not "discovery is read".
- No marketing adjectives (`powerful`, `seamless`, `robust`), no hedges (`should`, `might`), no
  conversational openers (`Note that`, `As you can see`, `Let's`).
- A number is stated with its unit and its source, or not stated.
- Terms, one spelling each: capability, tool, action, layer, release, transport request, bridge,
  journal, backup, policy, mode.

## 5. Change flow

1. Change the code or the configuration schema.
2. Change the fact where it lives: README for behaviour a user sees, `docs/CONFIGURATION.md` for a key,
   `docs/CAPABILITY.md` for a capability row.
3. Run `npm run md`. It must report 0 problems.
4. Run `npm run md:align` after editing a table.
5. When a document has a `.zh-CN.md` translation, change both files in the same change.

## 6. Checklist

- [ ] Every claim is checkable against the code or a measured answer.
- [ ] No credential, host, system identifier, user or request number.
- [ ] Headings numbered, levels not skipped.
- [ ] Tables have a separator row and a constant column count.
- [ ] Every code fence has a language.
- [ ] Relative links resolve.
- [ ] A translated document opens with the language switch line.
- [ ] `npm run md` reports 0 problems.

## 7. `docs/CAPABILITY.md`

- One row per capability: `| ID | Collection | Capability | Layer | 7.50 | 7.54 | 8.16 |`.
- `ID` is `<letter><number>`, one letter per chapter, numbered from 1 without gaps (`C10` is valid).
- `Collection` is the ADT collection the row reaches, or the module under `src/` that implements it,
  or `-` when it follows the object type.
- `Capability` carries the workbench type key as `name (KEY)`, such as `table (TABL/DT)`.
- `Layer` is `ADT`, `MCP`, `Bridge`, `ADT+MCP` or `ADT+Bridge`; the last one means ADT answers on the
  release that publishes the resource and the bridge on the release that does not.
- A release cell lists one operation per line, separated by `<br>`, written as
  `<verb> ADT <state>` with an optional ` / Bridge <state>`; states are the check and cross marks the
  document defines in section 0.4.
- The bullet under the table names the tool and its actions in backticks; the gate checks that every
  named action belongs to that tool.
- A row whose release cell is negative for a measured reason states that reason in the bullet.
- `docs/CAPABILITY.zh-CN.md` carries the same identifiers, layers and cells; a change to one matrix
  is a change to both.

## 8. Gate

`npm run md` rejects: a level-2 heading without `## N.`, a level-3 heading without `### N.M`, an em
dash in prose, a code fence without a language, a skipped heading level, a local absolute path, a
broken relative link, a tool or action the catalogue does not declare, tool and action counts that
disagree with `src/mcp/catalog-data.ts`, and a capability row whose identifier, layer or action does
not hold. A status symbol outside `docs/CAPABILITY.md` is rejected as well.
