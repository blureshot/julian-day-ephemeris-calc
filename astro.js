/* Time and Sun position math after Jean Meeus, "Astronomical Algorithms" (2nd ed.).
 * No DOM, no dependencies. Works in the browser (window.Astro) and in Node (require("./astro.js")).
 * Angles are in degrees unless a name says otherwise. */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.Astro = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  var J2000 = 2451545.0;
  var MJD_OFFSET = 2400000.5;
  var RAD = Math.PI / 180;
  var WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

  function norm360(x) {
    var r = x % 360;
    return r < 0 ? r + 360 : r;
  }

  function norm180(x) {
    var r = norm360(x);
    return r > 180 ? r - 360 : r;
  }

  /* Calendar reform: 1582 October 4 (Julian) was followed by 1582 October 15 (Gregorian).
   * calendar: "auto" (Meeus convention: Julian before the reform, Gregorian after),
   * "gregorian" (proleptic Gregorian for all dates) or "julian". */
  function isGregorian(year, month, day, calendar) {
    if (calendar === "gregorian") return true;
    if (calendar === "julian") return false;
    if (year !== 1582) return year > 1582;
    if (month !== 10) return month > 10;
    return day >= 15;
  }

  function isLeapYear(year, calendar) {
    var greg = calendar === "gregorian" || (calendar !== "julian" && year > 1582);
    if (!greg) return year % 4 === 0;
    return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
  }

  /* Meeus chapter 7. day may carry a fraction (4.81 = 4th day, 19:26:24). */
  function julianDay(year, month, day, calendar) {
    var y = year, m = month;
    if (m <= 2) { y -= 1; m += 12; }
    var b = 0;
    if (isGregorian(year, month, Math.floor(day), calendar || "auto")) {
      var a = Math.floor(y / 100);
      b = 2 - a + Math.floor(a / 4);
    }
    return Math.floor(365.25 * (y + 4716)) + Math.floor(30.6001 * (m + 1)) + day + b - 1524.5;
  }

  function dayFraction(hour, minute, second) {
    return ((hour || 0) + (minute || 0) / 60 + (second || 0) / 3600) / 24;
  }

  function julianDayFromParts(p) {
    return julianDay(p.year, p.month, p.day + dayFraction(p.hour, p.minute, p.second), p.calendar);
  }

  /* Meeus chapter 7, inverse. Valid for JD >= 0.
   * calendar "auto" uses Julian before JD 2299160.5 (1582 October 15), like Meeus. */
  function calendarDate(jd, calendar) {
    if (!(jd >= 0)) throw new RangeError("JD must be 0 or more");
    var x = jd + 0.5;
    var z = Math.floor(x);
    var f = x - z;
    var a = z;
    var greg = calendar === "gregorian" || (calendar !== "julian" && z >= 2299161);
    if (greg) {
      var alpha = Math.floor((z - 1867216.25) / 36524.25);
      a = z + 1 + alpha - Math.floor(alpha / 4);
    }
    var b = a + 1524;
    var c = Math.floor((b - 122.1) / 365.25);
    var d = Math.floor(365.25 * c);
    var e = Math.floor((b - d) / 30.6001);
    var dayF = b - d - Math.floor(30.6001 * e) + f;
    var month = e < 14 ? e - 1 : e - 13;
    var year = month > 2 ? c - 4716 : c - 4715;
    var day = Math.floor(dayF);
    var secs = Math.round((dayF - day) * 86400 * 1000) / 1000;
    if (secs >= 86400) secs = 86399.999;
    var hour = Math.floor(secs / 3600);
    var minute = Math.floor((secs - hour * 3600) / 60);
    var second = Math.round((secs - hour * 3600 - minute * 60) * 1000) / 1000;
    return { year: year, month: month, day: day, dayFraction: dayF, hour: hour, minute: minute, second: second, calendar: greg ? "gregorian" : "julian" };
  }

  function mjd(jd) { return jd - MJD_OFFSET; }
  function jdFromMjd(m) { return m + MJD_OFFSET; }

  /* 0 = Sunday. Meeus chapter 7. */
  function weekday(jd) {
    var n = Math.floor(jd + 1.5) % 7;
    return n < 0 ? n + 7 : n;
  }

  function dayOfYear(year, month, day, calendar) {
    var k = isLeapYear(year, calendar) ? 1 : 2;
    return Math.floor(275 * month / 9) - k * Math.floor((month + 9) / 12) + day - 30;
  }

  function centuries(jd) { return (jd - J2000) / 36525; }

  /* Greenwich mean sidereal time in degrees for any instant, Meeus formula 12.4. jd is UT. */
  function gmst(jdUT) {
    var t = centuries(jdUT);
    return norm360(280.46061837 + 360.98564736629 * (jdUT - J2000) + 0.000387933 * t * t - t * t * t / 38710000);
  }

  /* Local mean sidereal time, longitude positive east of Greenwich. */
  function lst(jdUT, longitudeEast) {
    return norm360(gmst(jdUT) + longitudeEast);
  }

  /* Apparent position of the Sun, low accuracy method of Meeus chapter 25 (about 0.01 degree).
   * The formulas expect dynamical time; with UT the difference is a few seconds of time
   * in recent centuries, far below this accuracy. */
  function sun(jd) {
    var t = centuries(jd);
    var l0 = norm360(280.46646 + 36000.76983 * t + 0.0003032 * t * t);
    var m = norm360(357.52911 + 35999.05029 * t - 0.0001537 * t * t);
    var e = 0.016708634 - 0.000042037 * t - 0.0000001267 * t * t;
    var mr = m * RAD;
    var c = (1.914602 - 0.004817 * t - 0.000014 * t * t) * Math.sin(mr) +
      (0.019993 - 0.000101 * t) * Math.sin(2 * mr) + 0.000289 * Math.sin(3 * mr);
    var trueLong = l0 + c;
    var v = m + c;
    var r = 1.000001018 * (1 - e * e) / (1 + e * Math.cos(v * RAD));
    var omega = 125.04 - 1934.136 * t;
    var lambda = trueLong - 0.00569 - 0.00478 * Math.sin(omega * RAD);
    var eps0 = 23 + 26 / 60 + 21.448 / 3600 - (46.815 * t + 0.00059 * t * t - 0.001813 * t * t * t) / 3600;
    var eps = eps0 + 0.00256 * Math.cos(omega * RAD);
    var lr = lambda * RAD, er = eps * RAD;
    var ra = norm360(Math.atan2(Math.cos(er) * Math.sin(lr), Math.cos(lr)) / RAD);
    var dec = Math.asin(Math.sin(er) * Math.sin(lr)) / RAD;
    return { meanLongitude: l0, meanAnomaly: m, trueLongitude: norm360(trueLong), apparentLongitude: norm360(lambda),
      obliquity: eps, rightAscension: ra, declination: dec, distanceAU: r };
  }

  /* Altitude and azimuth of the Sun for an observer. Azimuth from north, clockwise. No refraction. */
  function sunHorizontal(jdUT, latitude, longitudeEast) {
    var s = sun(jdUT);
    var h = norm180(lst(jdUT, longitudeEast) - s.rightAscension);
    var hr = h * RAD, pr = latitude * RAD, dr = s.declination * RAD;
    var alt = Math.asin(Math.sin(pr) * Math.sin(dr) + Math.cos(pr) * Math.cos(dr) * Math.cos(hr)) / RAD;
    var az = norm360(Math.atan2(Math.sin(hr), Math.cos(hr) * Math.sin(pr) - Math.tan(dr) * Math.cos(pr)) / RAD + 180);
    return { hourAngle: h, altitude: alt, azimuth: az };
  }

  /* Formatting helpers. */
  function pad(n, w) {
    var s = String(n);
    while (s.length < w) s = "0" + s;
    return s;
  }

  function hms(deg, decimals) {
    var dp = decimals == null ? 2 : decimals;
    var scale = Math.pow(10, dp);
    var total = Math.round(norm360(deg) / 15 * 3600 * scale) / scale;
    if (total >= 86400) total -= 86400;
    var h = Math.floor(total / 3600);
    var m = Math.floor((total - h * 3600) / 60);
    var s = total - h * 3600 - m * 60;
    var sStr = s.toFixed(dp);
    if (dp > 0 ? s < 10 : s < 9.5) sStr = "0" + sStr;
    return pad(h, 2) + "h " + pad(m, 2) + "m " + sStr + "s";
  }

  function dms(deg, decimals) {
    var dp = decimals == null ? 1 : decimals;
    var sign = deg < 0 ? "-" : "+";
    var scale = Math.pow(10, dp);
    var total = Math.round(Math.abs(deg) * 3600 * scale) / scale;
    var d = Math.floor(total / 3600);
    var m = Math.floor((total - d * 3600) / 60);
    var s = total - d * 3600 - m * 60;
    var sStr = s.toFixed(dp);
    if (s < 10) sStr = "0" + sStr;
    return sign + d + "\u00b0 " + pad(m, 2) + "' " + sStr + "\"";
  }

  function num(v) {
    if (v === null || v === undefined) return NaN;
    var s = String(v).trim().replace(/\u2212/g, "-").replace(/,/g, ".");
    if (s === "" || !/^[-+]?(\d+\.?\d*|\.\d+)(e[-+]?\d+)?$/i.test(s)) return NaN;
    return Number(s);
  }

  /* Validate raw input (strings from a form) and compute everything. Returns { ok, errors, input, result }. */
  function compute(raw) {
    var errors = [];
    var p = {
      year: num(raw.year), month: num(raw.month), day: num(raw.day),
      hour: num(raw.hour === "" || raw.hour == null ? 0 : raw.hour),
      minute: num(raw.minute === "" || raw.minute == null ? 0 : raw.minute),
      second: num(raw.second === "" || raw.second == null ? 0 : raw.second),
      longitude: num(raw.longitude === "" || raw.longitude == null ? 0 : raw.longitude),
      latitude: num(raw.latitude === "" || raw.latitude == null ? 0 : raw.latitude),
      calendar: raw.calendar === "gregorian" || raw.calendar === "julian" ? raw.calendar : "auto"
    };
    if (!Number.isInteger(p.year) || p.year < -4712 || p.year > 9999) errors.push("Year must be a whole number from -4712 to 9999 (astronomical numbering: 0 = 1 BC).");
    if (!Number.isInteger(p.month) || p.month < 1 || p.month > 12) errors.push("Month must be 1 to 12.");
    var maxDay = 31;
    if (Number.isInteger(p.month) && p.month >= 1 && p.month <= 12) {
      maxDay = [31, isLeapYear(p.year, p.calendar === "auto" ? (p.year > 1582 ? "gregorian" : "julian") : p.calendar) ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][p.month - 1];
    }
    if (!Number.isInteger(p.day) || p.day < 1 || p.day > maxDay) errors.push("Day must be 1 to " + maxDay + " for this month.");
    if (p.calendar === "auto" && p.year === 1582 && p.month === 10 && p.day > 4 && p.day < 15) errors.push("1582 October 5 to 14 do not exist in the default calendar: the Gregorian reform skipped them.");
    if (!Number.isInteger(p.hour) || p.hour < 0 || p.hour > 23) errors.push("Hour must be 0 to 23.");
    if (!Number.isInteger(p.minute) || p.minute < 0 || p.minute > 59) errors.push("Minute must be 0 to 59.");
    if (!(p.second >= 0 && p.second < 60)) errors.push("Second must be from 0 up to (not including) 60.");
    if (!(p.longitude >= -180 && p.longitude <= 180)) errors.push("Longitude must be -180 to 180 (east positive).");
    if (!(p.latitude >= -90 && p.latitude <= 90)) errors.push("Latitude must be -90 to 90 (north positive).");
    if (errors.length) return { ok: false, errors: errors, input: p };

    var jd = julianDayFromParts(p);
    if (jd < 0) return { ok: false, errors: ["The date is before JD 0 (-4712 January 1, 12:00)."], input: p };
    var g = gmst(jd);
    var l = lst(jd, p.longitude);
    var s = sun(jd);
    var hz = sunHorizontal(jd, p.latitude, p.longitude);
    return {
      ok: true, errors: [], input: p,
      result: {
        jd: jd, mjd: mjd(jd), jd0h: Math.floor(jd - 0.5) + 0.5, t: centuries(jd),
        weekday: WEEKDAYS[weekday(jd)], dayOfYear: dayOfYear(p.year, p.month, p.day, p.calendar === "auto" ? (p.year > 1582 ? "gregorian" : "julian") : p.calendar),
        gmstDeg: g, gmstHours: g / 15, lstDeg: l, lstHours: l / 15,
        sun: s, sunHorizontal: hz
      }
    };
  }

  function rows(c) {
    var r = c.result, p = c.input;
    var date = (p.year < 0 ? "-" + pad(-p.year, 4) : pad(p.year, 4)) + "-" + pad(p.month, 2) + "-" + pad(p.day, 2) +
      " " + pad(p.hour, 2) + ":" + pad(p.minute, 2) + ":" + (p.second < 10 ? "0" : "") + String(Math.round(p.second * 1000) / 1000) + " UT";
    return [
      ["Date and time", date],
      ["Longitude, latitude", p.longitude + ", " + p.latitude],
      ["Julian Day (JD)", r.jd.toFixed(6)],
      ["Modified Julian Day (MJD)", r.mjd.toFixed(6)],
      ["JD at 0h UT", r.jd0h.toFixed(1)],
      ["Julian centuries from J2000.0 (T)", r.t.toFixed(10)],
      ["Day of week", r.weekday],
      ["Day of year", String(r.dayOfYear)],
      ["GMST", hms(r.gmstDeg, 4) + " (" + r.gmstDeg.toFixed(6) + "\u00b0)"],
      ["LST", hms(r.lstDeg, 4) + " (" + r.lstDeg.toFixed(6) + "\u00b0)"],
      ["Sun apparent longitude", r.sun.apparentLongitude.toFixed(5) + "\u00b0"],
      ["Sun right ascension", hms(r.sun.rightAscension, 2) + " (" + r.sun.rightAscension.toFixed(5) + "\u00b0)"],
      ["Sun declination", dms(r.sun.declination, 1) + " (" + r.sun.declination.toFixed(5) + "\u00b0)"],
      ["Sun distance", r.sun.distanceAU.toFixed(6) + " AU"],
      ["Obliquity of the ecliptic", r.sun.obliquity.toFixed(6) + "\u00b0"],
      ["Sun hour angle", r.sunHorizontal.hourAngle.toFixed(4) + "\u00b0"],
      ["Sun altitude (no refraction)", r.sunHorizontal.altitude.toFixed(4) + "\u00b0"],
      ["Sun azimuth (from north)", r.sunHorizontal.azimuth.toFixed(4) + "\u00b0"]
    ];
  }

  function toText(c) {
    return rows(c).map(function (x) { return x[0] + ": " + x[1]; }).join("\n") + "\n";
  }

  function toMarkdown(c) {
    var out = ["| Quantity | Value |", "|---|---|"];
    rows(c).forEach(function (x) { out.push("| " + x[0] + " | " + x[1].replace(/\|/g, "\\|") + " |"); });
    return out.join("\n") + "\n";
  }

  var KEYS = ["year", "month", "day", "hour", "minute", "second", "longitude", "latitude", "calendar"];

  function toHash(raw) {
    return "#" + KEYS.filter(function (k) { return raw[k] !== undefined && raw[k] !== null && String(raw[k]) !== ""; })
      .map(function (k) { return k + "=" + encodeURIComponent(String(raw[k])); }).join("&");
  }

  function fromHash(hash) {
    var out = {};
    String(hash || "").replace(/^#/, "").split("&").forEach(function (pair) {
      var kv = pair.split("=");
      if (kv.length === 2 && KEYS.indexOf(kv[0]) >= 0) {
        try { out[kv[0]] = decodeURIComponent(kv[1]); } catch (e) { /* ignore bad escapes */ }
      }
    });
    return out;
  }

  function fromDate(d) {
    return { year: d.getUTCFullYear(), month: d.getUTCMonth() + 1, day: d.getUTCDate(),
      hour: d.getUTCHours(), minute: d.getUTCMinutes(), second: d.getUTCSeconds() };
  }

  return {
    J2000: J2000, MJD_OFFSET: MJD_OFFSET, WEEKDAYS: WEEKDAYS,
    norm360: norm360, norm180: norm180, isGregorian: isGregorian, isLeapYear: isLeapYear,
    julianDay: julianDay, dayFraction: dayFraction, julianDayFromParts: julianDayFromParts,
    calendarDate: calendarDate, mjd: mjd, jdFromMjd: jdFromMjd, weekday: weekday, dayOfYear: dayOfYear,
    centuries: centuries, gmst: gmst, lst: lst, sun: sun, sunHorizontal: sunHorizontal,
    hms: hms, dms: dms, num: num, compute: compute, rows: rows, toText: toText, toMarkdown: toMarkdown,
    toHash: toHash, fromHash: fromHash, fromDate: fromDate
  };
});
