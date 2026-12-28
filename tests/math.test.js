/* Mental math: generators, answer checking, and a full drill through the UI. */
(function () {
  var T = window.T;
  var M = function () { return FP.math; };

  T.test("math: every generator gives answerable questions at every level", function () {
    var types = M().TYPES.map(function (t) { return t.id; });
    types.forEach(function (type) {
      [1, 2, 3].forEach(function (level) {
        for (var i = 0; i < 300; i++) {
          var q = M().generate([type], level, false);
          T.ok(q.text && q.answer !== undefined && q.answer !== "", type + " L" + level + " has text and answer");
          T.ok(q.explain, type + " has an explanation");
          if (q.kind === "num") {
            T.ok(/^\d+$/.test(q.answer), type + " numeric answer is a non-negative integer: " + q.answer + " (" + q.text + ")");
            T.ok(M().check(q, q.answer), type + " accepts its own answer");
            T.ok(!M().check(q, String(Number(q.answer) + 1)), type + " rejects a wrong answer");
          } else {
            T.ok(q.options.indexOf(q.answer) >= 0, "choice contains the answer");
            T.ok(M().check(q, q.answer), "choice accepts answer");
          }
        }
      });
    });
  });

  T.test("math: multiple-choice options are 4 distinct values including the answer", function () {
    var types = M().TYPES.map(function (t) { return t.id; });
    for (var i = 0; i < 800; i++) {
      var q = M().generate(types, 1 + (i % 3), true);
      T.eq(q.kind, "choice");
      var uniq = q.options.filter(function (v, j, a) { return a.indexOf(v) === j; });
      T.eq(uniq.length, q.options.length, "distinct options for " + q.text + " → " + q.options.join(","));
      T.ok(q.options.length >= 3, "at least 3 options: " + q.text);
      T.ok(q.options.indexOf(q.answer) >= 0, "answer among options: " + q.text);
      var right = q.options.filter(function (o) { return M().check(q, o); });
      T.eq(right.length, 1, "exactly one correct option for " + q.text + " → " + q.options.join(","));
    }
  });

  T.test("math: heading arithmetic is correct", function () {
    var G = M()._gen;
    for (var i = 0; i < 500; i++) {
      var q = G.heading(3);
      var m = q.text.match(/^Heading (\d{3})°, turn (left|right) (\d+)°$/);
      if (m) {
        var h = Number(m[1]), by = Number(m[3]);
        var r = (((m[2] === "right" ? h + by : h - by) % 360) + 360) % 360 || 360;
        T.eq(Number(q.answer), r, q.text);
        T.ok(r >= 1 && r <= 360, "heading in 001–360");
      }
      m = q.text.match(/^Reciprocal of (\d{3})°$/);
      if (m) T.eq(Number(q.answer), ((Number(m[1]) + 180) % 360) || 360, q.text);
    }
    T.eq(M().hdg(0), "360");
    T.eq(M().hdg(-10), "350");
    T.eq(M().hdg(45), "045");
  });

  T.test("math: clock answers accept HHMM and wrap past midnight", function () {
    T.eq(M().clock(23 * 60 + 50 + 20), "00:10");
    T.eq(M().clock(-15), "23:45");
    var q = { clock: true, kind: "num", answer: "0905" };
    T.ok(M().check(q, "0905"));
    T.ok(M().check(q, "905"), "leading zero optional");
    T.ok(!M().check(q, "0950"));
  });

  T.test("math: speed/time/distance results are whole numbers and consistent", function () {
    for (var i = 0; i < 600; i++) {
      var q = M()._gen.tsd(1 + (i % 3));
      var m = q.text.match(/^(\d+) kt for (\d+) min/);
      if (m) T.eq(Number(q.answer), (Number(m[1]) * Number(m[2])) / 60, q.text);
      m = q.text.match(/^(\d+) NM at (\d+) kt/);
      if (m) T.eq(Number(q.answer), (Number(m[1]) * 60) / Number(m[2]), q.text);
    }
  });

  T.test("math UI: setup → sprint with keypad answers → results saved", async function () {
    await T.go("#/skill/math");
    T.ok(T.has("Start"), "setup screen");
    await T.click("Start");
    T.eq(T.phase(), "#/run/math");
    // answer 3 questions correctly using the on-screen keypad
    for (var k = 0; k < 3; k++) {
      var text = document.querySelector(".q-text").textContent;
      var q = null;
      // read the current question from the generator's last output via the DOM: solve it ourselves
      var ans = T.solve(text);
      T.ok(ans != null, "can solve: " + text);
      if (document.querySelector(".choices")) break;
      String(ans).split("").forEach(function (d) {
        var btn = Array.prototype.filter.call(document.querySelectorAll(".keypad button"), function (b) { return b.textContent === d; })[0];
        btn.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true }));
      });
      var okBtn = document.querySelector(".keypad .k-ok");
      if (document.querySelector(".q-text").textContent === text) okBtn.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true }));
      await T.sleep(400);
    }
    T.ok(document.querySelector(".run-score b").textContent === "3", "three correct: " + document.querySelector(".run-score").textContent);
    // a wrong answer via skip
    await T.click("Skip", 1300);
    // leave early through the guard → confirm ends without saving
    document.querySelector('[aria-label="End drill"]').click();
    await T.sleep(150);
    await T.click("End drill");
    await T.sleep(200);
    T.eq(T.phase(), "#/skill/math");
    T.eq(FP.store.history().length, 0, "abandoned drill not saved");
  });

  T.test("math UI: fixed set with multiple choice finishes and stores a best", async function () {
    FP.store.saveSetup("math", { types: ["arith"], level: 1, mode: "count", length: 10, answer: "choice" });
    await T.go("#/skill/math");
    await T.click("Start");
    for (var i = 0; i < 10; i++) {
      var text = document.querySelector(".q-text").textContent;
      var ans = String(T.solve(text));
      var btn = Array.prototype.filter.call(document.querySelectorAll(".choices button"), function (b) { return b.getAttribute("data-opt") === ans; })[0];
      T.ok(btn, "option for " + text + " = " + ans);
      btn.click();
      await T.sleep(300);
    }
    await T.sleep(300);
    T.eq(T.phase(), "#/results/math");
    T.ok(T.text().indexOf("10 correct") >= 0 || T.text().indexOf("10\ncorrect") >= 0 || /10\s*correct/.test(T.text()), "10 correct shown");
    T.ok(T.has("Again"));
    var hist = FP.store.history();
    T.eq(hist.length, 1);
    T.eq(hist[0].accuracy, 100);
    T.ok(FP.store.best(hist[0].key), "personal best stored");
    T.ok(/New best|First best/i.test(T.text()), "best badge shown");
  });

  /* Tiny solver for the arithmetic text used in UI tests. */
  T.solve = function (text) {
    var m = text.match(/^(\d+) ([+−×÷]) (\d+)$/);
    if (m) {
      var a = Number(m[1]), b = Number(m[3]);
      return m[2] === "+" ? a + b : m[2] === "−" ? a - b : m[2] === "×" ? a * b : a / b;
    }
    m = text.match(/^Reciprocal of (\d{3})°$/);
    if (m) return ("00" + (((Number(m[1]) + 180) % 360) || 360)).slice(-3);
    m = text.match(/^Heading (\d{3})°, turn (left|right) (\d+)°$/);
    if (m) {
      var h = Number(m[1]), by = Number(m[3]);
      return ("00" + ((((m[2] === "right" ? h + by : h - by) % 360) + 360) % 360 || 360)).slice(-3);
    }
    m = text.match(/^(\d+) kt for (\d+) min/);
    if (m) return (Number(m[1]) * Number(m[2])) / 60;
    m = text.match(/^(\d+) NM at (\d+) kt/);
    if (m) return (Number(m[1]) * 60) / Number(m[2]);
    m = text.match(/^(\d+) NM in (\d+) min/);
    if (m) return (Number(m[1]) * 60) / Number(m[2]);
    m = text.match(/^(\d+) kt = \? NM per minute$/);
    if (m) return Number(m[1]) / 60;
    m = text.match(/^(\d\d):(\d\d) ([+−]) (\d+) min$/);
    if (m) {
      var t = Number(m[1]) * 60 + Number(m[2]) + (m[3] === "+" ? 1 : -1) * Number(m[4]);
      return FP.math.clock(t).replace(":", "");
    }
    m = text.match(/^From (\d\d):(\d\d) to (\d\d):(\d\d)/);
    if (m) {
      var d = Number(m[3]) * 60 + Number(m[4]) - (Number(m[1]) * 60 + Number(m[2]));
      return (d + 1440) % 1440;
    }
    return null;
  };
})();
