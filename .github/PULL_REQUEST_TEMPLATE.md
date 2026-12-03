# Pull request

## What changed

Describe the change in one paragraph. Name the tool, action or document it touches.

## Evidence

- [ ] `npm run check` passes
- [ ] `npm test` passes
- [ ] `npm run lint` and `npm run format:check` pass
- [ ] `npm run md` reports 0 problems

For a change that needs a live system, state the release, what was called, what came back and what
changed. Do not paste credentials, customer object names or system identifiers.

## Documentation

- [ ] A tool or action change is recorded in `src/tools/catalog-data.ts`
- [ ] `README.md`, `docs/CAPABILITY.md` and the catalog are in step
- [ ] A capability verified on a release is recorded in `docs/CAPABILITY.md`

## Risk

State what a wrong answer here would cost: a false `ok`, an object left locked, a write in the wrong
package, or a leaked credential. Say which test or gate covers it.
