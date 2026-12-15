# Changelog

Notable changes to this package, newest first. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and the version numbers follow
[Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [1.0.1] - 2026-12-15

### Added

- `adt_data_preview` and `adt_data_sql` answers carry the service's `totalRows` and
  `queryExecutionTime` when it reports them.
- `preview.timeoutMs` sets the per-request deadline of the data preview tools.
- A bare `SELECT <columns> FROM <entity>` runs through the DDIC entity preview route and is
  projected to the requested columns here, including `*` and the same dictionary select-list
  repair.

### Changed

- Removed the Web Dynpro compatibility rewrites: no automatic `GROUP BY`, `*` expansion or alias
  workarounds. SQL self-healing remains for select-list names and bracket repairs, and the
  freestyle 255-character limit is checked before sending.
- Entity-route preview answers are truncated to the requested `rowNumber`; its wording now says the
  cap limits returned rows, not rows scanned.

### Removed

- `preview.allowGroupByRewrite` and the `allowGroupByRewrite` argument; the Web Dynpro group-by
  rewrite and its `E_SQL_REWRITE` refusal are gone.

## [1.0.0] - 2026-12-15

### Added

- The native server for `win32-x64`, `darwin-arm64`, `darwin-x64` and `linux-x64`, carried inside the
  package and started by `dist/index.js`.
- The thin Node host: stdio and Streamable HTTP transports, configuration discovery, inbound API-key
  auth and the doctor command.
- The documentation set: configuration reference, architecture, diagrams, development guide and
  release profile.

### Changed

- The capability matrix is `docs/CAPABILITY.md`, and the offline suite runs beside the code that
  builds the native server.
