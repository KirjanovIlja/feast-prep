/* Mental math — question generators (no DOM).
 *
 * Original practice exercises for the arithmetic that ATC aptitude tasks rely on
 * (no pen, no calculator). They are NOT FEAST items.
 *
 * A question: { type, text, answer (string), display (pretty answer), kind: "num" | "choice",
 *               options? (strings, for choice), explain, unit? }
 */
(function () {
  "use strict";
  var FP = window.FP;

  function ri(a, b) {
    return a + FP.rng.int(b - a + 1);
  }
  function pick(arr) {
    return FP.rng.pick(arr);
  }

  /* ---------------- Headings ---------------- */
  function norm360(h) {
    h = ((h % 360) + 360) % 360;
    return h === 0 ? 360 : h;
  }
  function hdg(h) {
    return ("00" + norm360(h)).slice(-3);
  }
  function randHeading(level) {
    var step = level === 1 ? 10 : level === 2 ? 5 : 1;
    return ri(1, 360 / step) * step;
  }

  /* ---------------- Clock ---------------- */
  function clock(min) {
    min = ((min % 1440) + 1440) % 1440;
    var h = Math.floor(min / 60);
    var m = min % 60;
    return ("0" + h).slice(-2) + ":" + ("0" + m).slice(-2);
  }

  /* ---------------- Distractors for multiple choice ---------------- */
  function numericOptions(answer, gen) {
    var a = Number(answer);
    var set = {};
    set[answer] = true;
    var out = [answer];
    var cands = gen ? gen(a) : [];
    var base = [a + 1, a - 1, a + 10, a - 10, a + 2, a - 2, Math.round(a * 1.1), Math.round(a * 0.9), a + 5, a - 5];
    // digit swap of last two digits is a classic slip
    var s = String(a);
    if (s.length >= 2) base.push(Number(s.slice(0, -2) + s.slice(-1) + s.slice(-2, -1)));
    cands = cands.concat(FP.rng.shuffle(base));
    for (var i = 0; i < cands.length && out.length < 4; i++) {
      var c = cands[i];
      if (typeof c === "number") {
        if (!isFinite(c) || c < 0 || c === a) continue;
        c = String(Math.round(c));
      }
      if (!set[c]) {
        set[c] = true;
        out.push(c);
      }
    }
    return FP.rng.shuffle(out);
  }

  /* ====================================================================
     Generators. level: 1 easy, 2 medium, 3 hard
     ==================================================================== */
  var GEN = {};

  GEN.arith = function (level) {
    var op = pick(level === 1 ? ["+", "−", "×", "÷"] : ["+", "−", "×", "÷", "×"]);
    var a, b, r;
    if (op === "+") {
      if (level === 1) { a = ri(11, 89); b = ri(11, 89); }
      else if (level === 2) { a = ri(45, 480); b = ri(25, 390); }
      else { a = ri(250, 1900); b = ri(180, 1700); }
      r = a + b;
    } else if (op === "−") {
      if (level === 1) { a = ri(30, 99); b = ri(11, a - 5); }
      else if (level === 2) { a = ri(120, 600); b = ri(35, a - 20); }
      else { a = ri(600, 2400); b = ri(170, a - 50); }
      r = a - b;
    } else if (op === "×") {
      if (level === 1) { a = ri(2, 10); b = ri(2, 10); }
      else if (level === 2) { a = ri(12, 49); b = ri(3, 9); }
      else { a = ri(12, 35); b = ri(11, 25); }
      r = a * b;
    } else {
      if (level === 1) { b = ri(2, 10); r = ri(2, 10); }
      else if (level === 2) { b = ri(3, 9); r = ri(12, 45); }
      else { b = ri(6, 19); r = ri(14, 60); }
      a = b * r;
    }
    var text = a + " " + op + " " + b;
    return { text: text, answer: String(r), display: String(r), kind: "num", explain: text + " = " + r };
  };

  GEN.heading = function (level) {
    var h = randHeading(level);
    var variant = pick(level === 1 ? ["recip", "turn"] : ["recip", "turn", "turn", "shortest"]);
    if (variant === "recip") {
      var r = norm360(h + 180);
      return {
        text: "Reciprocal of " + hdg(h) + "°",
        answer: String(r),
        display: hdg(r) + "°",
        kind: "num",
        digits: 3,
        explain: hdg(h) + (h > 180 ? " − 180 = " : " + 180 = ") + hdg(r),
      };
    }
    if (variant === "turn") {
      var step = level === 1 ? 10 : 5;
      var by = level === 3 ? ri(5, 175) : ri(1, Math.floor(170 / step)) * step;
      var dir = pick(["left", "right"]);
      var res = norm360(dir === "right" ? h + by : h - by);
      return {
        text: "Heading " + hdg(h) + "°, turn " + dir + " " + by + "°",
        answer: String(res),
        display: hdg(res) + "°",
        kind: "num",
        digits: 3,
        explain:
          hdg(h) + (dir === "right" ? " + " : " − ") + by + " = " + (dir === "right" ? h + by : h - by) +
          (res !== (dir === "right" ? h + by : h - by) ? " → " + hdg(res) : ""),
        distract: function () {
          return [norm360(dir === "right" ? h - by : h + by), norm360(res + 10), norm360(res - 10), norm360(res + 180)];
        },
      };
    }
    // shortest turn from A to B → choice "N° left/right"
    var to = randHeading(level);
    while (to === h) to = randHeading(level);
    var diff = ((to - h) % 360 + 360) % 360; // degrees to the right
    var ans = diff <= 180 ? diff + "° right" : 360 - diff + "° left";
    if (diff === 180) ans = "180° either way";
    var wrongDir = diff <= 180 ? diff + "° left" : 360 - diff + "° right";
    var longWay = diff <= 180 ? 360 - diff + "° left" : diff + "° right";
    var near = diff <= 180 ? Math.max(1, diff - 10) + "° right" : 360 - diff + 10 + "° left";
    var opts = FP.rng.shuffle([ans, wrongDir, longWay, near].filter(function (v, i, a) { return a.indexOf(v) === i; }));
    return {
      text: "Shortest turn from " + hdg(h) + "° to " + hdg(to) + "°",
      answer: ans,
      display: ans,
      kind: "choice",
      options: opts,
      explain: "Right turn = " + hdg(to) + " − " + hdg(h) + " = " + diff + "°" + (diff > 180 ? " (> 180, so turn left " + (360 - diff) + "°)" : ""),
    };
  };

  /* Time / speed / distance with ATC-style numbers (kt, NM, minutes). */
  GEN.tsd = function (level) {
    var speeds = level === 1 ? [60, 120, 180, 240, 300, 360, 420, 480] : level === 2 ? [90, 150, 210, 240, 270, 300, 330, 360, 420, 450, 480, 540] : [140, 160, 210, 250, 270, 320, 350, 390, 440, 450, 510, 570];
    var sp = pick(speeds);
    var variant = pick(level === 1 ? ["dist", "dist", "permin"] : ["dist", "time", "speed", "permin"]);
    if (variant === "permin") {
      // speed per minute (integers only)
      var nice = speeds.filter(function (s) { return s % 60 === 0; });
      var s = nice.length ? pick(nice) : 240;
      return { text: s + " kt = ? NM per minute", answer: String(s / 60), display: s / 60 + " NM/min", kind: "num", unit: "NM/min", explain: s + " ÷ 60 = " + s / 60 };
    }
    // choose minutes so that the distance is a whole number
    var mins = [];
    for (var m = 1; m <= (level === 3 ? 50 : 40); m++) if ((sp * m) % 60 === 0) mins.push(m);
    if (level === 1) mins = mins.filter(function (x) { return x % 5 === 0 || x <= 10; });
    var t = pick(mins.length ? mins : [30]);
    var d = (sp * t) / 60;
    if (variant === "dist") {
      return { text: sp + " kt for " + t + " min → distance?", answer: String(d), display: d + " NM", kind: "num", unit: "NM", explain: sp + " × " + t + " ÷ 60 = " + d + " NM" };
    }
    if (variant === "time") {
      return { text: d + " NM at " + sp + " kt → time?", answer: String(t), display: t + " min", kind: "num", unit: "min", explain: d + " ÷ " + sp + " × 60 = " + t + " min" };
    }
    return { text: d + " NM in " + t + " min → speed?", answer: String(sp), display: sp + " kt", kind: "num", unit: "kt", explain: d + " ÷ " + t + " × 60 = " + sp + " kt" };
  };

  /* Clock arithmetic for estimates (24 h). Answers typed as 4 digits (HHMM) or minutes. */
  GEN.clock = function (level) {
    var variant = pick(level === 1 ? ["add", "add", "between"] : ["add", "sub", "between"]);
    var start = level === 1 ? ri(6, 21) * 60 + ri(0, 11) * 5 : ri(0, 23) * 60 + ri(0, 59);
    var maxD = level === 1 ? 60 : level === 2 ? 95 : 190;
    var dmin = level === 1 ? ri(1, 11) * 5 : ri(7, maxD);
    if (variant === "between") {
      var end = start + dmin;
      return { text: "From " + clock(start) + " to " + clock(end) + " → minutes?", answer: String(dmin), display: dmin + " min", kind: "num", unit: "min", explain: clock(end) + " − " + clock(start) + " = " + dmin + " min" };
    }
    var res = variant === "add" ? start + dmin : start - dmin;
    var r = clock(res);
    return {
      text: clock(start) + (variant === "add" ? " + " : " − ") + dmin + " min",
      answer: r.replace(":", ""),
      display: r,
      kind: "num",
      digits: 4,
      clock: true,
      explain: clock(start) + (variant === "add" ? " + " : " − ") + dmin + " min = " + r,
      distract: function () {
        // classic slip: treating minutes as base 100
        var slip = Number(clock(start).replace(":", "")) + (variant === "add" ? dmin : -dmin);
        return [clock(res + 10), clock(res - 10), clock(res + 60), slip > 0 && slip < 2400 ? ("000" + slip).slice(-4).replace(/(\d\d)(\d\d)/, "$1:$2") : clock(res + 5)].map(function (x) { return x.replace(":", ""); });
      },
    };
  };

  var TYPES = [
    { id: "arith", label: "Arithmetic", short: "+ − × ÷", desc: "Speed with the four operations, no paper." },
    { id: "heading", label: "Headings", short: "Compass", desc: "Reciprocals, turns and the shortest way round the compass." },
    { id: "tsd", label: "Speed · time · distance", short: "kt · NM · min", desc: "Ground speed in knots, distance in nautical miles, time in minutes." },
    { id: "clock", label: "Clock times", short: "HH:MM", desc: "Adding, subtracting and comparing times — the core of estimates." },
  ];

  function generate(types, level, choice) {
    var type = pick(types);
    var q = GEN[type](level);
    q.type = type;
    if (choice && q.kind === "num") {
      var d = q.distract ? q.distract() : null;
      if (q.digits === 3) {
        q.options = numericOptions(q.answer, function () { return (d || []).map(String); }).map(function (o) { return o; });
      } else {
        q.options = numericOptions(q.answer, d ? function () { return d; } : null);
      }
      q.kind = "choice";
      q.optionLabel = function (o) {
        if (q.digits === 3) return hdg(Number(o)) + "°";
        if (q.clock) return o.slice(0, 2) + ":" + o.slice(2);
        return o + (q.unit ? " " + q.unit : "");
      };
    }
    return q;
  }

  /** Does the typed string answer the question? Accepts 40 for 040 and 0905 for 09:05. */
  function check(q, given) {
    if (given == null) return false;
    var g = String(given).trim();
    if (q.kind === "choice" && q.options && !q.digits && !q.clock && isNaN(Number(q.answer))) return g === q.answer;
    if (q.clock) return g.replace(/\D/g, "").padStart(4, "0") === q.answer;
    return Number(g) === Number(q.answer) && g !== "";
  }

  FP.math = { TYPES: TYPES, generate: generate, check: check, hdg: hdg, clock: clock, _gen: GEN };

  FP.engine.register({
    id: "math",
    code: "MTH",
    name: "Mental math",
    sub: "Arithmetic, headings, speed–time–distance, clock",
    color: "var(--blue)",
    intro: "No paper, no calculator — like the real tests. Speed comes from accuracy first.",
    types: TYPES,
    defaults: { types: TYPES.map(function (t) { return t.id; }), level: 1, mode: "sprint", length: 60, answer: "type" },
    answerModes: true,
    generate: function (cfg) { return generate(cfg.types, cfg.level, cfg.answer === "choice"); },
    check: check,
  });
})();
