"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const { spawnSync } = require("node:child_process");
const path = require("node:path");
const BIN = path.join(__dirname, "..", "bin", "julian-day.js");
const run = (...a) => spawnSync(process.execPath, [BIN, ...a], { encoding: "utf8" });

test("J2000.0 epoch is JD 2451545.0", () => {
  const r = run("2000-01-01T12:00");
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /Julian Day \(JD\): 2451545\.000000/);
  assert.match(r.stdout, /Day of week: Saturday/);
});

test("Meeus example 7.a: 1957 October 4.81 is JD 2436116.31", () => {
  const j = JSON.parse(run("1957-10-04T19:26:24", "--json").stdout);
  assert.ok(Math.abs(j.result.jd - 2436116.31) < 1e-6);
});

test("reverse: JD 2451545 is 2000-01-01 12:00 UT", () => {
  assert.match(run("--jd", "2451545").stdout, /= 2000-01-01 12:00:00 UT \(gregorian\)/);
  assert.match(run("--mjd", "51544.5").stdout, /= 2000-01-01 12:00:00 UT/);
});

test("bad input exits 2", () => {
  assert.equal(run("2000-13-01").status, 2);
  assert.equal(run("yesterday").status, 2);
});
