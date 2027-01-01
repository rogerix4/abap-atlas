import test from "node:test";
import assert from "node:assert/strict";
import { Logger, notificationLevel } from "../src/kernel/log.js";
import { captureStderr } from "./helpers/temp.js";

test("Logger filters by level, formats fields and writes warn/error to stderr", () => {
  const logger = new Logger();
  const seen: Array<{ level: string; text: string }> = [];
  logger.attachSink((level, text) => seen.push({ level, text }));
  const emit = (run: () => void): string => {
    seen.length = 0;
    return captureStderr(run).output;
  };
  logger.setLevel("error");
  assert.equal(
    emit(() => {
      logger.error("e1");
      logger.warn("w1");
      logger.info("i1");
      logger.debug("d1");
    }),
    'abap-atlas error: e1 {"level":"error"}\n',
  );
  assert.deepEqual(seen, [{ level: "error", text: 'e1 {"level":"error"}' }]);
  logger.setLevel("warn");
  const warnOut = emit(() => {
    logger.error("e2");
    logger.warn("w2");
    logger.info("i2");
    logger.debug("d2");
  });
  assert.deepEqual(
    seen.map((entry) => entry.level),
    ["error", "warn"],
  );
  assert.equal(
    warnOut,
    'abap-atlas error: e2 {"level":"error"}\nabap-atlas warn: w2 {"level":"warn"}\n',
  );
  logger.setLevel("INFO");
  emit(() => {
    logger.error("e3");
    logger.warn("w3");
    logger.info("i3");
    logger.debug("d3");
  });
  assert.deepEqual(
    seen.map((entry) => entry.level),
    ["error", "warn", "info"],
  );
  logger.setLevel("bogus");
  logger.setLevel(undefined);
  logger.setLevel("debug");
  const debugOut = emit(() => {
    logger.info("m1", { a: 1 });
    logger.debug("m2", { b: 2 });
    logger.warn("w4", { a: 2 });
    logger.error("e6", { level: "override", a: 3 });
  });
  assert.deepEqual(seen, [
    { level: "info", text: 'm1 {"a":1}' },
    { level: "debug", text: 'm2 {"b":2}' },
    { level: "warn", text: 'w4 {"level":"warn","a":2}' },
    { level: "error", text: 'e6 {"level":"override","a":3}' },
  ]);
  assert.equal(
    debugOut,
    'abap-atlas warn: w4 {"level":"warn","a":2}\n' +
      'abap-atlas error: e6 {"level":"override","a":3}\n',
  );
});

test("Logger buffers pre-sink lines with a cap, replays them and maps notification levels", () => {
  assert.equal(notificationLevel("warn"), "warning");
  assert.equal(notificationLevel("info"), "info");
  const logger = new Logger();
  assert.equal(logger.notificationLevel("error"), "error");
  logger.setLevel("info");
  for (let index = 0; index < 105; index += 1) logger.info(`m${index}`);
  const replayed: Array<{ level: string; text: string }> = [];
  logger.attachSink((level, text) => replayed.push({ level, text }));
  assert.equal(replayed.length, 100);
  assert.equal(replayed[0]?.text, "m5");
  assert.equal(replayed[99]?.text, "m104");
  logger.info("after");
  assert.equal(replayed.at(-1)?.text, "after");
  const again: string[] = [];
  logger.attachSink((_level, text) => again.push(text));
  assert.deepEqual(again, []);
});
