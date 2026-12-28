#!/usr/bin/env node
'use strict';
const A = require('../astro.js');

const USAGE = `julian-day: Julian Day, MJD, sidereal time and Sun position (Meeus)

Usage:
  julian-day <YYYY-MM-DD[THH:MM[:SS]]> [--lon 0] [--lat 0] [--calendar auto|gregorian|julian] [--md|--json]
  julian-day now [--lon 0] [--lat 0]
  julian-day --jd 2451545.0          calendar date (UT) for a Julian Day
  julian-day --mjd 60000             calendar date (UT) for a Modified Julian Day

Time is UT. Longitude east positive. Years use astronomical numbering (0 = 1 BC, -44 = 45 BC).`;

const fail = (m) => { console.error(m); process.exit(2); };
const args = process.argv.slice(2);
if (!args.length || args.includes('--help') || args.includes('-h')) { console.log(USAGE); process.exit(args.length ? 0 : 2); }
const opt = {}; const flags = new Set(); const pos = [];
for (let i = 0; i < args.length; i++) {
  const a = args[i];
  if (a === '--json' || a === '--md') flags.add(a);
  else if (a.startsWith('--')) { opt[a.slice(2)] = args[++i]; if (args[i] === undefined) fail(`Missing value for ${a}`); }
  else pos.push(a);
}
const pad = (x, w) => String(x).padStart(w, '0');

if (opt.jd !== undefined || opt.mjd !== undefined) {
  const jd = opt.jd !== undefined ? A.num(opt.jd) : A.jdFromMjd(A.num(opt.mjd));
  if (!(jd >= 0)) fail('Give a Julian Day of 0 or more.');
  const cal = opt.calendar === 'julian' || opt.calendar === 'gregorian' ? opt.calendar : undefined;
  const d = A.calendarDate(jd, cal);
  const sec = Math.round(d.second * 1000) / 1000;
  const y = d.year < 0 ? '-' + pad(-d.year, 4) : pad(d.year, 4);
  if (flags.has('--json')) console.log(JSON.stringify({ jd, mjd: A.mjd(jd), date: d }));
  else console.log(`JD ${jd.toFixed(6)} = ${y}-${pad(d.month, 2)}-${pad(d.day, 2)} ${pad(d.hour, 2)}:${pad(d.minute, 2)}:${sec < 10 ? '0' : ''}${sec} UT (${d.calendar}), MJD ${A.mjd(jd).toFixed(6)}`);
  process.exit(0);
}

let raw;
if (pos[0] === 'now') raw = A.fromDate(new Date());
else {
  const m = String(pos[0] || '').match(/^(-?\d{1,4})-(\d{1,2})-(\d{1,2})(?:[T ](\d{1,2}):(\d{2})(?::(\d{2}(?:\.\d+)?))?)?Z?$/);
  if (!m) fail('Give a date as YYYY-MM-DD or YYYY-MM-DDTHH:MM:SS (UT), or "now".');
  raw = { year: m[1], month: m[2], day: m[3], hour: m[4] || 0, minute: m[5] || 0, second: m[6] || 0 };
}
raw.longitude = opt.lon; raw.latitude = opt.lat; raw.calendar = opt.calendar;
const c = A.compute(raw);
if (!c.ok) fail(c.errors.join('\n'));
if (flags.has('--json')) console.log(JSON.stringify(c, null, 1));
else process.stdout.write(flags.has('--md') ? A.toMarkdown(c) : A.toText(c));
