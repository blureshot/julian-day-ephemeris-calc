(function () {
  "use strict";
  var A = window.Astro;
  var F = ["year", "month", "day", "hour", "minute", "second", "longitude", "latitude", "calendar"];
  var J2000 = { year: "2000", month: "1", day: "1", hour: "12", minute: "0", second: "0", longitude: "0", latitude: "51.4769", calendar: "auto" };
  var $ = function (id) { return document.getElementById(id); };
  var last = null;

  function read() {
    var raw = {};
    F.forEach(function (k) { raw[k] = $(k).value; });
    return raw;
  }

  function write(raw) {
    F.forEach(function (k) { if (raw[k] !== undefined) $(k).value = raw[k]; });
  }

  function status(msg) {
    $("status").textContent = msg;
    if (msg) setTimeout(function () { if ($("status").textContent === msg) $("status").textContent = ""; }, 2500);
  }

  function render() {
    var raw = read();
    var c = A.compute(raw);
    var errs = $("errors");
    errs.textContent = "";
    ["copy", "md"].forEach(function (id) { $(id).disabled = !c.ok; });
    if (!c.ok) {
      last = null;
      c.errors.forEach(function (e) { var li = document.createElement("li"); li.textContent = e; errs.appendChild(li); });
      ["jd", "mjd", "gmst", "lst"].forEach(function (id) { $(id).textContent = "-"; });
      $("table").textContent = "";
      return;
    }
    last = c;
    var r = c.result;
    $("jd").textContent = r.jd.toFixed(6);
    $("mjd").textContent = r.mjd.toFixed(6);
    $("gmst").textContent = A.hms(r.gmstDeg, 2);
    $("lst").textContent = A.hms(r.lstDeg, 2);
    var t = $("table");
    t.textContent = "";
    A.rows(c).forEach(function (row) {
      var d = document.createElement("div");
      d.className = "row";
      var a = document.createElement("span"); a.textContent = row[0];
      var b = document.createElement("span"); b.textContent = row[1];
      d.appendChild(a); d.appendChild(b); t.appendChild(d);
    });
    if (history.replaceState) history.replaceState(null, "", A.toHash(raw));
  }

  function inverse() {
    var v = A.num($("jdIn").value);
    var out = $("inverse");
    if ($("jdIn").value.trim() === "") { out.textContent = ""; return; }
    if (Number.isNaN(v)) { out.textContent = "Enter a number."; return; }
    var jd = $("jdKind").value === "mjd" ? A.jdFromMjd(v) : v;
    if (jd < 0) { out.textContent = "JD must be 0 or more."; return; }
    var cal = $("calendar").value;
    var d = A.calendarDate(jd, cal);
    var pad = function (n) { return (n < 10 ? "0" : "") + n; };
    out.textContent = d.year + "-" + pad(d.month) + "-" + pad(d.day) + " " + pad(d.hour) + ":" + pad(d.minute) + ":" +
      (d.second < 10 ? "0" : "") + d.second.toFixed(3) + " UT, " + A.WEEKDAYS[A.weekday(jd)] + ", " +
      (d.calendar === "gregorian" ? "Gregorian" : "Julian") + " calendar";
  }

  function download(name, text) {
    var blob = new Blob([text], { type: "text/markdown" });
    var a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = name;
    document.body.appendChild(a);
    a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 0);
  }

  $("form").addEventListener("input", render);
  $("form").addEventListener("change", function () { render(); inverse(); });
  $("jdIn").addEventListener("input", inverse);
  $("jdKind").addEventListener("change", inverse);
  $("now").addEventListener("click", function () {
    var p = A.fromDate(new Date());
    write({ year: p.year, month: p.month, day: p.day, hour: p.hour, minute: p.minute, second: p.second });
    render();
  });
  $("reset").addEventListener("click", function () { write(J2000); render(); });
  $("copy").addEventListener("click", function () {
    if (!last) return;
    var text = A.toText(last);
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () { status("Copied."); }, function () { status("Copy was blocked by the browser."); });
    } else status("Copy is not available in this browser.");
  });
  $("md").addEventListener("click", function () {
    if (!last) return;
    var p = last.input;
    download("julian-day-" + p.year + "-" + p.month + "-" + p.day + ".md", A.toMarkdown(last));
  });

  var fromUrl = A.fromHash(location.hash);
  write(J2000);
  if (Object.keys(fromUrl).length) write(fromUrl);
  render();
})();
