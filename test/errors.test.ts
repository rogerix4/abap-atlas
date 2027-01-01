import test from "node:test";
import assert from "node:assert/strict";
import { AtlasError, toErrorShape } from "../src/kernel/errors.js";

test("AtlasError.toShape normalizes double quotes and omits empty optional fields", () => {
  const error = new AtlasError(
    "E_INVALID_ARGUMENT",
    'He said "hi" and \u201chi\u201d and \u2018x\u2019',
    'Use "env:NAME" or \u201cfile:path\u201d',
  );
  assert.deepEqual(error.toShape(), {
    ok: false,
    code: "E_INVALID_ARGUMENT",
    message: "He said 'hi' and 'hi' and 'x'",
    nextAction: "Use 'env:NAME' or 'file:path'",
  });
  assert.equal(error.name, "AtlasError");
  assert.ok(error instanceof Error);
  assert.deepEqual(new AtlasError("E_AUTH", "it's fine").toShape(), {
    ok: false,
    code: "E_AUTH",
    message: "it's fine",
  });
  assert.deepEqual(new AtlasError("E_AUTH", "message", "").toShape(), {
    ok: false,
    code: "E_AUTH",
    message: "message",
  });
  const details = { field: "auth.type" };
  const detailed = new AtlasError(
    "E_INVALID_ARGUMENT",
    'bad "value"',
    'fix "it"',
    details,
  ).toShape();
  assert.deepEqual(detailed, {
    ok: false,
    code: "E_INVALID_ARGUMENT",
    message: "bad 'value'",
    nextAction: "fix 'it'",
    details,
  });
  assert.equal(detailed.details, details);
});

test("toErrorShape renders AtlasError and wraps plain failures as E_INTERNAL", () => {
  const error = new AtlasError("E_TIMEOUT", 'timed out "once"', "retry");
  assert.deepEqual(toErrorShape(error), error.toShape());
  const nextAction =
    "This is a defect in abap-atlas, not an SAP answer. Retry once; if it repeats, report the tool name and details.";
  const cases: Array<[unknown, string]> = [
    [new Error('bad "thing"\nsecond line'), "internal error: bad 'thing'\nsecond line"],
    ['boom "quoted"', "internal error: boom 'quoted'"],
    [42, "internal error: 42"],
    [null, "internal error: null"],
    [undefined, "internal error: undefined"],
  ];
  for (const [input, message] of cases) {
    assert.deepEqual(toErrorShape(input), { ok: false, code: "E_INTERNAL", message, nextAction });
  }
});
