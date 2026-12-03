# Changelog

Notable changes to this package, newest first. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and the version numbers follow
[Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [1.0.0] - 2026-12-09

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
