"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const A = require("../astro.js");

const near = (a, b, eps, msg) => assert.ok(Math.abs(a - b) <= eps, `${msg || ""} ${a} != ${b} (eps ${eps})`);

// Reference values from Meeus, "Astronomical Algorithms", 2nd ed., chapter 7 table and examples.
const MEEUS_JD = [
  [2000, 1, 1.5, 2451545.0],
  [1999, 1, 1.0, 2451179.5],
  [1987, 1, 27.0, 2446822.5],
  [1987, 6, 19.5, 2446966.0],
  [1988, 1, 27.0, 2447187.5],
  [1988, 6, 19.5, 2447332.0],
  [1900, 1, 1.0, 2415020.5],
  [1600, 1, 1.0, 2305447.5],
  [1600, 12, 31.0, 2305812.5],
  [837, 4, 10.3, 2026871.8],
  [-123, 12, 31.0, 1676496.5],
  [-122, 1, 1.0, 1676497.5],
  [-1000, 7, 12.5, 1356001.0],
  [-1000, 2, 29.0, 1355866.5],
  [-1001, 8, 17.9, 1355671.4],
  [-4712, 1, 1.5, 0.0]
];

test("julianDay matches the Meeus chapter 7 table", () => {
  for (const [y, m, d, jd] of MEEUS_JD) near(A.julianDay(y, m, d), jd, 1e-6, `${y}-${m}-${d}`);
});

test("Meeus example 7.a: launch of Sputnik 1, 1957 October 4.81", () => {
  near(A.julianDay(1957, 10, 4.81), 2436116.31, 1e-6);
});

test("Meeus example 7.b: 333 January 27.5 in the Julian calendar", () => {
  near(A.julianDay(333, 1, 27.5), 1842713.0, 1e-6);
});

test("calendar reform: 1582 October 4 (Julian) is followed by October 15 (Gregorian)", () => {
  near(A.julianDay(1582, 10, 15) - A.julianDay(1582, 10, 4), 1, 1e-9);
  near(A.julianDay(1582, 10, 15), 2299160.5, 1e-9);
});

test("proleptic Gregorian and Julian calendar options", () => {
  near(A.julianDay(1582, 10, 5, "gregorian"), 2299150.5, 1e-9);
  near(A.julianDay(2000, 1, 1.5, "julian"), 2451545.0 + 13, 1e-9);
});

test("calendarDate inverts julianDay (Meeus examples 7.c and 7.d)", () => {
  const a = A.calendarDate(2436116.31);
  assert.deepEqual([a.year, a.month, a.day], [1957, 10, 4]);
  near(a.dayFraction, 4.81, 1e-6);
  const b = A.calendarDate(1842713.0);
  assert.deepEqual([b.year, b.month, b.day, b.hour, b.calendar], [333, 1, 27, 12, "julian"]);
  const c = A.calendarDate(1507900.13);
  assert.deepEqual([c.year, c.month, c.day], [-584, 5, 28]);
});

test("calendarDate round trip over many dates", () => {
  for (const [y, m, d] of MEEUS_JD) {
    const r = A.calendarDate(A.julianDay(y, m, d));
    assert.deepEqual([r.year, r.month], [y, m]);
    near(r.dayFraction, d, 1e-6);
  }
  for (let jd = 2299160.5 - 400; jd < 2299160.5 + 400; jd += 37.25) {
    const r = A.calendarDate(jd);
    near(A.julianDay(r.year, r.month, r.dayFraction), jd, 1e-6, "jd " + jd);
  }
  assert.throws(() => A.calendarDate(-1), RangeError);
});

test("MJD is JD minus 2400000.5", () => {
  near(A.mjd(2451545.0), 51544.5, 1e-9);
  near(A.mjd(A.julianDay(1858, 11, 17)), 0, 1e-9);
  near(A.jdFromMjd(60000), 2460000.5, 1e-9);
});

test("weekday and day of year (Meeus examples 7.e and 7.f)", () => {
  assert.equal(A.WEEKDAYS[A.weekday(A.julianDay(1954, 6, 30))], "Wednesday");
  assert.equal(A.WEEKDAYS[A.weekday(2451545.0)], "Saturday");
  assert.equal(A.dayOfYear(1978, 11, 14), 318);
  assert.equal(A.dayOfYear(1988, 4, 22), 113);
});

test("leap years in both calendars", () => {
  assert.equal(A.isLeapYear(1900), false);
  assert.equal(A.isLeapYear(2000), true);
  assert.equal(A.isLeapYear(1500), true);
  assert.equal(A.isLeapYear(1900, "julian"), true);
  assert.equal(A.isLeapYear(1500, "gregorian"), false);
});

test("GMST at 0h UT, Meeus example 12.a: 1987 April 10", () => {
  const g = A.gmst(2446895.5);
  near(g, 197.693195, 1e-5);
  assert.equal(A.hms(g, 4), "13h 10m 46.3668s");
});

test("GMST at any instant, Meeus example 12.b: 1987 April 10 19:21:00 UT", () => {
  const jd = A.julianDayFromParts({ year: 1987, month: 4, day: 10, hour: 19, minute: 21, second: 0 });
  near(A.gmst(jd), 128.7378734, 1e-5);
  assert.equal(A.hms(A.gmst(jd), 4), "08h 34m 57.0896s");
});

test("GMST advances about 3m 56.56s per solar day", () => {
  const step = A.norm360(A.gmst(2451546.0) - A.gmst(2451545.0));
  near(step * 240, 236.555, 0.01);
});

test("LST adds east longitude and wraps to 0..360", () => {
  const jd = 2446895.5;
  near(A.lst(jd, 0), A.gmst(jd), 1e-12);
  near(A.lst(jd, -77.0656), A.norm360(197.693195 - 77.0656), 1e-5);
  near(A.lst(jd, 170), A.norm360(197.693195 + 170), 1e-5);
  const l = A.lst(jd, 180);
  assert.ok(l >= 0 && l < 360);
});

test("Sun position, Meeus example 25.a: 1992 October 13.0", () => {
  const s = A.sun(2448908.5);
  near(s.meanLongitude, 201.80720, 1e-4);
  near(s.meanAnomaly, 278.99397, 1e-4);
  near(s.trueLongitude, 199.90988, 1e-4);
  near(s.apparentLongitude, 199.90895, 1e-4);
  near(s.distanceAU, 0.99766, 1e-5);
  near(s.declination, -7.78507, 1e-4);
  near(s.rightAscension, 198.38083, 1e-4);
});

test("solar declination at solstices and equinoxes stays near the expected values", () => {
  const sol = A.sun(A.julianDayFromParts({ year: 2024, month: 6, day: 20, hour: 20, minute: 51 }));
  near(sol.declination, sol.obliquity, 0.01);
  const win = A.sun(A.julianDayFromParts({ year: 2024, month: 12, day: 21, hour: 9, minute: 20 }));
  near(win.declination, -win.obliquity, 0.01);
  const eq = A.sun(A.julianDayFromParts({ year: 2024, month: 3, day: 20, hour: 3, minute: 6 }));
  near(eq.declination, 0, 0.02);
});

test("Sun altitude: zenith distance equals |latitude - declination| at local noon", () => {
  const jd = A.julianDayFromParts({ year: 2024, month: 6, day: 21, hour: 12 });
  const s = A.sun(jd);
  // longitude where the Sun is on the meridian: LST = RA
  const lon = A.norm180(s.rightAscension - A.gmst(jd));
  const h = A.sunHorizontal(jd, 40, lon);
  near(h.hourAngle, 0, 1e-9);
  near(h.altitude, 90 - Math.abs(40 - s.declination), 1e-6);
  near(h.azimuth, 180, 1e-6);
  const night = A.sunHorizontal(jd, 40, A.norm180(lon + 180));
  assert.ok(night.altitude < 0);
});

test("hms and dms formatting", () => {
  assert.equal(A.hms(0), "00h 00m 00.00s");
  assert.equal(A.hms(359.99999999, 2), "00h 00m 00.00s");
  assert.equal(A.hms(-15), "23h 00m 00.00s");
  assert.equal(A.dms(-7.78507, 1), "-7\u00b0 47' 06.3\"");
  assert.equal(A.dms(23.5, 0), "+23\u00b0 30' 00\"");
});

test("num parses form input strictly", () => {
  assert.equal(A.num(" 12.5 "), 12.5);
  assert.equal(A.num("-77,0365"), -77.0365);
  assert.equal(A.num("\u221245"), -45);
  assert.ok(Number.isNaN(A.num("")));
  assert.ok(Number.isNaN(A.num("12abc")));
  assert.ok(Number.isNaN(A.num(null)));
});

test("compute validates the input", () => {
  assert.equal(A.compute({ year: 2023, month: 2, day: 29 }).ok, false);
  assert.equal(A.compute({ year: 2024, month: 2, day: 29 }).ok, true);
  assert.equal(A.compute({ year: 1900, month: 2, day: 29 }).ok, false);
  assert.equal(A.compute({ year: 1582, month: 10, day: 10 }).ok, false);
  assert.equal(A.compute({ year: 1582, month: 10, day: 10, calendar: "gregorian" }).ok, true);
  const bad = A.compute({ year: 2024, month: 13, day: 1, hour: 24, longitude: 200, latitude: 91 });
  assert.equal(bad.ok, false);
  assert.equal(bad.errors.length, 4);
  assert.equal(A.compute({ year: 2024.5, month: 1, day: 1 }).ok, false);
});

test("compute returns all quantities and exports", () => {
  const c = A.compute({ year: "1987", month: "4", day: "10", hour: "19", minute: "21", second: "0", longitude: "-77.0656", latitude: "38.9213" });
  assert.equal(c.ok, true);
  near(c.result.jd, 2446896.30625, 1e-6);
  near(c.result.mjd, 46895.80625, 1e-6);
  near(c.result.jd0h, 2446895.5, 1e-9);
  near(c.result.gmstDeg, 128.7378734, 1e-5);
  near(c.result.lstDeg, 128.7378734 - 77.0656, 1e-5);
  assert.equal(c.result.weekday, "Friday");
  assert.equal(c.result.dayOfYear, 100);
  const md = A.toMarkdown(c);
  assert.match(md, /^\| Quantity \| Value \|/);
  assert.match(md, /\| Julian Day \(JD\) \| 2446896\.306250 \|/);
  assert.equal(A.rows(c).length, md.trim().split("\n").length - 2);
  assert.match(A.toText(c), /MJD\): 46895\.806250/);
  assert.doesNotMatch(md + A.toText(c), /\u2014|\u2013/);
});

test("URL hash round trip and Date conversion", () => {
  const raw = { year: "-500", month: "3", day: "1", hour: "6", minute: "", longitude: "23.7", calendar: "julian" };
  const back = A.fromHash(A.toHash(raw));
  assert.deepEqual(back, { year: "-500", month: "3", day: "1", hour: "6", longitude: "23.7", calendar: "julian" });
  assert.deepEqual(A.fromHash("#year=2024&bogus=1&month=%E0%A4%A"), { year: "2024" });
  const p = A.fromDate(new Date(Date.UTC(2026, 11, 27, 18, 5, 9)));
  assert.deepEqual(p, { year: 2026, month: 12, day: 27, hour: 18, minute: 5, second: 9 });
});
