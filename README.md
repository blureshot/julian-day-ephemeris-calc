# julian-day-ephemeris-calc

[![Open in StackBlitz](https://developer.stackblitz.com/img/open_in_stackblitz.svg)](https://stackblitz.com/github/blureshot/julian-day-ephemeris-calc)

A calculator for astronomical time. Enter a date and time in UTC and a longitude and latitude; it returns:

- Julian Day (JD) and Modified Julian Day (MJD)
- JD at 0h UT, Julian centuries from J2000.0, day of week, day of year
- Greenwich Mean Sidereal Time (GMST) and Local Sidereal Time (LST)
- the Sun's apparent longitude, right ascension, declination, distance and the obliquity of the ecliptic
- the Sun's hour angle, altitude and azimuth for the observer

It also converts a JD or MJD back to a calendar date.

**Open it:** https://blureshot.github.io/julian-day-ephemeris-calc/

One HTML page, plain JavaScript, no dependencies, no tracking, nothing sent to a server. The inputs are kept in the page URL, so a link reproduces the same result. Results can be copied as text or downloaded as a Markdown table.

## Formulas

All formulas follow Jean Meeus, *Astronomical Algorithms*, 2nd edition.

| Quantity | Method |
|---|---|
| JD | Chapter 7. Julian calendar before 1582 October 15, Gregorian after. Proleptic Gregorian and pure Julian are options |
| MJD | JD - 2400000.5 |
| Calendar date from JD | Chapter 7, inverse algorithm, valid for JD 0 and later |
| GMST | Formula 12.4, mean sidereal time for any instant of UT |
| LST | GMST + longitude, east positive |
| Sun | Chapter 25, low accuracy method (about 0.01 degree), apparent coordinates |
| Altitude, azimuth | Chapter 13, geometric, no refraction, azimuth measured from north |

```
JD   = INT(365.25 (Y + 4716)) + INT(30.6001 (M + 1)) + D + B - 1524.5
T    = (JD - 2451545.0) / 36525
GMST = 280.46061837 + 360.98564736629 (JD - 2451545.0) + 0.000387933 T² - T³ / 38710000
LST  = GMST + longitude
sin δ = sin ε sin λ
```

Notes on accuracy:

- GMST is mean sidereal time. Apparent sidereal time differs by the equation of the equinoxes, under 1.2 seconds of time.
- The Sun formulas are written for dynamical time (TD). The page uses UT for them. In recent centuries TD - UT is around a minute, which moves the Sun by a small fraction of the method's 0.01 degree accuracy. Far from the present, TD - UT grows to hours and the solar position becomes approximate.
- Years use astronomical numbering: year 0 is 1 BC.

## Checked against the book

The test suite reproduces the worked examples:

| Example | Input | Expected |
|---|---|---|
| 7.a | 1957 October 4.81 | JD 2436116.31 |
| 7.b | 333 January 27.5 (Julian) | JD 1842713.0 |
| 7.c, 7.d | JD 2436116.31, 1842713.0, 1507900.13 | 1957 Oct 4.81, 333 Jan 27.5, -584 May 28.63 |
| 7.e | 1954 June 30 | Wednesday |
| 12.a | 1987 April 10, 0h UT | GMST 13h 10m 46.3668s |
| 12.b | 1987 April 10, 19h 21m 00s UT | GMST 8h 34m 57.0896s |
| 25.a | 1992 October 13.0 | λ 199.90895°, δ -7.78507°, α 198.38083° |

plus the full JD table of chapter 7, from -4712 to 2000.

## Use it from code

`astro.js` has no DOM code and works in Node:

```js
const A = require("./astro.js");
const jd = A.julianDayFromParts({ year: 1987, month: 4, day: 10, hour: 19, minute: 21, second: 0 });
console.log(jd, A.mjd(jd));                 // 2446896.30625 46895.8062499...
console.log(A.hms(A.gmst(jd), 4));          // 08h 34m 57.0896s
console.log(A.hms(A.lst(jd, -77.0656), 4)); // local sidereal time at 77.0656° W
console.log(A.sun(jd).declination);
```

## Command line

Node 18 or newer, no dependencies. Install with Homebrew:

```sh
brew install blureshot/tap/julian-day-ephemeris-calc
julian-day 2000-01-01T12:00
julian-day 1957-10-04T19:26:24 --lon -77.0 --lat 38.9 --md
julian-day --jd 2451545
julian-day now --lon 30.5
```

Or run it from a clone:

```sh
git clone https://github.com/blureshot/julian-day-ephemeris-calc
cd julian-day-ephemeris-calc
node bin/julian-day.js --help
```

`julian-day --help` lists every option.

## Tests

```
node --test test/*.test.js
```

## Related

If you work with birth charts, [NatalChat](https://natalchat.com/?utm_source=github&utm_campaign=julian-day-calc) builds a natal chart from a birth date, time and place and answers questions about it in a chat.

## License

MIT
