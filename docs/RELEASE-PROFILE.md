**English** · [简体中文](RELEASE-PROFILE.zh-CN.md)

# What this release offers

The native server is built for `win32-x64`, `darwin-arm64`, `darwin-x64` and `linux-x64` and ships
under `native/<platform>/`, one directory per platform, each with its `manifest.json`. `dist/index.js`
starts the binary that matches the running platform and verifies it against that manifest before it is
spawned; a platform the package does not carry answers `E_UNSUPPORTED` and names what it looked for,
rather than failing at start-up. No source ships with the package.

## 1. Development systems only

What ships is the restricted build, and that is a release decision rather than the limit of what the
code can do: the full build of the same source starts every system `startSystems` names, in any mode,
and serves the whole catalogue - it is simply not published. What follows describes the published
build.

`startSystems` names the systems that run, and any number of them may run. With `[]` (every
configured system) the non-development entries are dropped at start-up; a list that names one is
refused before a credential is resolved. Either way no tool can address a system that did not start.

Every started entry must be a development client: `mode: "dev"`.

QAS and PRD clients are outside this release: the restricted build does not connect them by design,
and the full build does. The mode is a declaration, not a proof - the real boundary is the SAP user's
authorisations, so use a technical user with none outside the development client.

## 2. Restricted capabilities

The chapters below are not offered, for risk control: their effect reaches beyond the object being
changed, or the work is not something a trial build should start. The chapter numbers are the ones
`CAPABILITY.md` uses; chapter 6 appears twice because its data model (6.1-6.2) and its services
(6.3-6.7) are closed by different switches.

| Not offered | Chapter | What it would do |
| --- | --- | --- |
| Packages | 1.5 | create or delete a package |
| CDS and RAP data model | 6.1-6.2 | read, write, validate or delete a data definition (`DDLS`) or an access control definition (`DCLS`) |
| RAP and services | 6.3-6.7 | metadata extensions (`DDLX`), service definitions (`SRVD`), behavior definitions (`BDEF`), annotation definitions (`DDLA`), service bindings (`SRVB`) |
| Enhancements | 7.1-7.2 | create or delete enhancement spots and implementations, BAdI definitions |
| Transport requests | 8.1 | list, create, delete or release a request |
| GUI statuses and titles | 12.2 | read, write, copy or delete a GUI status or title (`CUAD`) |
| SmartForms and Smart Styles | 12.3 | read, write, activate or delete a SmartForm (`SSFO`) or a Smart Style (`SSST`) |
| Transaction codes | 12.4 | read, create, update or delete a transaction code (`TRAN`) |
| SMW0 MIME objects | 12.5 | read, upload or delete an SMW0 MIME object (`W3MI`) |

Everything else is available, the whole DDIC chapter included. A write still takes an explicit
`corrNr`, and the server still reads the request to check its owner; what is closed is the request
*entry point*, not the ability to write into a transportable package. Transport work stays in
SE09/SE10, packages in SE21/SE80, enhancements in SE18/SE19/SE24, GUI statuses in SE41, SmartForms in
SMARTFORMS, transaction codes in SE93 and SMW0 MIME objects in SMW0.

The closed chapters are absent from the catalogue, so they never appear in `tools/list` and
`adt_help` does not answer them; a call that names one is refused before anything is sent - by tool
name, by the object type (`DDLS`, `DCLS`, `DEVC`, `CUAD`, `SSFO`, `SSST`, `TRAN`, `DDLX`, `SRVD`,
`BDEF`, `DDLA`, `SRVB`, `ENHS`, `ENHO`) or by the ADT collection the request would enter. So the
catalogue the server serves - `tools/list` plus what `adt_help` answers - is the complete statement of
what this release can do. The restrictions are compiled into the server the package carries: no
argument, environment variable or configuration key widens them.

## 3. Credentials

`auth` says **how** a system signs in - `{ "type": "basic" }` - and nothing else. The user, the
password and, on an OAuth2 system, the client pair are asked for once by the sign-in form
(`adt_auth_login`) and kept in this machine's credential store, one entry per person and client.

A host without a browser can write the same entry from a terminal, which reads the secret from stdin:

```bash
printf '%s' 'the-secret' | abap-atlas secret set s4-dev DEVELOPER
abap-atlas secret list
```

When SAP stops accepting an entry (`401` or rejected OAuth client credentials), the refused record
is deleted and a local sign-in form is opened automatically so the user can provide updated
credentials and retry.

## 4. Checking an installation

`abap-atlas doctor` resolves the credentials, takes a CSRF token, reads discovery and prints the
effective policy of the running system:

```text
policy s4-dev (dev): read,write,activate,data_preview,sql | packages $TMP,Z*,Y*
```

A failing line names the system and the error code, and `doctor` exits non-zero when any system fails.
