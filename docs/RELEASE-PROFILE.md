**English** · [简体中文](RELEASE-PROFILE.zh-CN.md)

# What this release offers

The native server is built for `win32-x64`, `darwin-arm64`, `darwin-x64` and `linux-x64` and ships
under `native/<platform>/`, one directory per platform, each with its `manifest.json`. `dist/index.js`
starts the binary that matches the running platform and verifies it against that manifest before it is
spawned; a platform the package does not carry answers `E_UNSUPPORTED` and names what it looked for,
rather than failing at start-up. No source ships with the package.

## 1. One system, development only

Only `defaultSystem` runs. The other entries of `systems` are dropped at start-up, so their
credentials are never resolved and no tool can address them. The system that runs must be a
development client: `mode: "dev"`.

QAS and PRD clients are not supported. The mode is a declaration, not a proof - the real boundary is
the SAP user's authorisations, so use a technical user with none outside the development client.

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

Everything else is available, the whole DDIC chapter included. A write still takes an explicit
`corrNr`, and the server still reads the request to check its owner; what is closed is the request
*entry point*, not the ability to write into a transportable package. Transport work stays in
SE09/SE10, packages in SE21/SE80, enhancements in SE18/SE19/SE24, GUI statuses in SE41, SmartForms in
SMARTFORMS and transaction codes in SE93.

The closed chapters are absent from `tools/list`, and a call that names one is refused before
anything is sent - by tool name, by the object type (`DDLS`, `DCLS`, `DEVC`, `CUAD`, `SSFO`, `SSST`,
`TRAN`, `DDLX`, `SRVD`, `BDEF`, `DDLA`, `SRVB`, `ENHS`, `ENHO`) or by the ADT collection the request
would enter. So `tools/list` is the complete statement of what this release can do. The restrictions
are compiled into the server the package carries: no argument, environment variable or configuration
key widens them.

## 3. Credentials

`auth` says **how** a system signs in - `{ "type": "basic" }` - and nothing else. The user, the
password and, on an OAuth2 system, the client pair are asked for once by the sign-in form
(`adt_auth_login`) and kept in this machine's credential store, one entry per person and client.

A host without a browser can write the same entry from a terminal, which reads the secret from stdin:

```bash
printf '%s' 'the-secret' | node dist/index.js secret set s4-dev DEVELOPER
node dist/index.js secret list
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
