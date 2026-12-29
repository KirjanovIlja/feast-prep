/* Memory — original drills: instrument readings, symbols kept in mind through quick sums,
 * digit spans. Trains the abilities behind FEAST I memory tasks; NOT FEAST items.
 *
 * Instrument and symbol drills are short sequences: the first question shows the picture
 * for a few seconds, then several questions follow about that same picture.
 */
(function () {
  "use strict";
  var FP = window.FP;
  var h = FP.h;

  function ri(a, b) { return a + Math.floor(Math.random() * (b - a + 1)); }
  function pick(arr) { return arr[Math.floor(Math.random() * arr.length)]; }
  function shuffle(a) {
    a = a.slice();
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }
  function svgBox(viewBox, inner, cls) {
    var s = document.createElement("span");
    s.className = cls || "svgbox";
    s.innerHTML = '<svg viewBox="' + viewBox + '" aria-hidden="true">' + inner + "</svg>";
    return s;
  }
  /** n distinct options: the answer plus nearby wrong values from cands. */
  function optionsFrom(answer, cands, n) {
    var pool = shuffle(cands.filter(function (c) { return String(c) !== String(answer); }));
    var out = [String(answer)];
    for (var i = 0; i < pool.length && out.length < n; i++) if (out.indexOf(String(pool[i])) < 0) out.push(String(pool[i]));
    return shuffle(out);
  }

  /* =====================================================================
     1. Instrument readings
     ===================================================================== */
  var NAVY = "#0b2a55", BLUE = "#2f6fde";
  var INSTR = {
    gauge: {
      name: "pressure gauge",
      make: function (level) { return { v: level === 3 ? ri(0, 20) * 5 : ri(0, 10) * 10 }; },
      label: function (r) { return String(r.v); },
      draw: function (r) {
        var a = (Math.PI * (180 - (r.v / 100) * 180)) / 180;
        var x = 34 * Math.cos(a), y = -34 * Math.sin(a);
        var ticks = "";
        for (var t = 0; t <= 100; t += 10) {
          var b = (Math.PI * (180 - t * 1.8)) / 180;
          ticks += '<path d="M' + (40 * Math.cos(b)).toFixed(1) + " " + (-40 * Math.sin(b)).toFixed(1) + "L" + (46 * Math.cos(b)).toFixed(1) + " " + (-46 * Math.sin(b)).toFixed(1) + '" stroke="' + NAVY + '" stroke-width="' + (t % 50 ? 1.5 : 3) + '"/>';
        }
        return '<g transform="translate(60 62)"><path d="M-50 0A50 50 0 0 1 50 0Z" fill="#fff" stroke="' + NAVY + '" stroke-width="3"/>' + ticks +
          '<text x="-44" y="14" font-size="11" text-anchor="middle">0</text><text x="0" y="-52" font-size="11" text-anchor="middle">50</text><text x="44" y="14" font-size="11" text-anchor="middle">100</text>' +
          '<path d="M0 0L' + x.toFixed(1) + " " + y.toFixed(1) + '" stroke="' + BLUE + '" stroke-width="4" stroke-linecap="round"/><circle r="6" fill="' + NAVY + '"/></g>';
      },
      opts: function (r) { var c = []; for (var d = -30; d <= 30; d += r.v % 10 ? 5 : 10) if (d && r.v + d >= 0 && r.v + d <= 100) c.push(r.v + d); return c; },
    },
    thermo: {
      name: "thermometer",
      make: function (level) { return { v: level === 3 ? ri(-6, 12) * 5 : ri(-3, 6) * 10 }; },
      label: function (r) { return r.v + "°"; },
      draw: function (r) {
        var y = function (v) { return 100 - ((v + 30) / 90) * 84; };
        var ticks = "";
        for (var t = -30; t <= 60; t += 10) ticks += '<path d="M64 ' + y(t) + 'H72" stroke="' + NAVY + '" stroke-width="1.5"/><text x="76" y="' + (y(t) + 3.5) + '" font-size="9.5">' + t + "</text>";
        return '<rect x="44" y="6" width="16" height="104" rx="8" fill="#fff" stroke="' + NAVY + '" stroke-width="3"/><circle cx="52" cy="112" r="12" fill="' + BLUE + '" stroke="' + NAVY + '" stroke-width="3"/>' +
          '<rect x="48.5" y="' + y(r.v) + '" width="7" height="' + (112 - y(r.v)) + '" fill="' + BLUE + '"/>' + ticks;
      },
      opts: function (r) { var c = []; var st = r.v % 10 ? 5 : 10; for (var d = -3; d <= 3; d++) if (d && r.v + d * st >= -30 && r.v + d * st <= 60) c.push(r.v + d * st); return c.map(function (v) { return v + "°"; }); },
      optLabel: true,
    },
    battery: {
      name: "battery",
      make: function () { return { v: ri(0, 5) }; },
      label: function (r) { return r.v + "/5"; },
      draw: function (r) {
        var bars = "";
        for (var i = 0; i < 5; i++) bars += '<rect x="44" y="' + (98 - i * 17) + '" width="32" height="13" rx="2" fill="' + (i < r.v ? BLUE : "#e4eaf1") + '"/>';
        return '<rect x="50" y="4" width="20" height="8" rx="2" fill="' + NAVY + '"/><rect x="38" y="10" width="44" height="106" rx="8" fill="#fff" stroke="' + NAVY + '" stroke-width="4"/>' + bars;
      },
      opts: function () { return [0, 1, 2, 3, 4, 5].map(function (v) { return v + "/5"; }); },
    },
    clock: {
      name: "digital clock",
      make: function () { return { hh: ri(0, 23), mm: ri(0, 11) * 5 }; },
      label: function (r) { return ("0" + r.hh).slice(-2) + ":" + ("0" + r.mm).slice(-2); },
      draw: function (r) {
        return '<rect x="6" y="36" width="108" height="48" rx="10" fill="' + NAVY + '"/><text x="60" y="71" font-size="30" font-weight="700" text-anchor="middle" fill="#7fb2ff" letter-spacing="1">' + this.label(r) + "</text>";
      },
      opts: function (r) {
        var f = function (hh, mm) { return ("0" + ((hh + 24) % 24)).slice(-2) + ":" + ("0" + ((mm + 60) % 60)).slice(-2); };
        return [f(r.hh, r.mm + 5), f(r.hh, r.mm - 5), f(r.hh + 1, r.mm), f(r.hh - 1, r.mm), f(r.hh, r.mm + 10), f(r.mm % 24, r.hh % 60 - (r.hh % 60) % 5)];
      },
    },
    compass: {
      name: "compass",
      make: function () { return { v: ri(0, 7) }; },
      label: function (r) { return ["N", "NE", "E", "SE", "S", "SW", "W", "NW"][r.v]; },
      draw: function (r) {
        var ticks = "";
        for (var i = 0; i < 8; i++) ticks += '<path d="M0 -40V' + (i % 2 ? -35 : -32) + '" stroke="' + NAVY + '" stroke-width="2" transform="rotate(' + i * 45 + ')"/>';
        return '<g transform="translate(60 62)"><circle r="42" fill="#fff" stroke="' + NAVY + '" stroke-width="3"/>' + ticks +
          '<text y="-47" font-size="11" font-weight="700" text-anchor="middle">N</text><text x="51" y="4" font-size="11" font-weight="700" text-anchor="middle">E</text><text y="57" font-size="11" font-weight="700" text-anchor="middle">S</text><text x="-51" y="4" font-size="11" font-weight="700" text-anchor="middle">W</text>' +
          '<g transform="rotate(' + r.v * 45 + ')"><path d="M0 -30L7 0L-7 0Z" fill="' + BLUE + '"/><path d="M0 30L7 0L-7 0Z" fill="#c8d2e0"/></g><circle r="4" fill="' + NAVY + '"/></g>';
      },
      opts: function (r) { var n = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"]; return [n[(r.v + 1) % 8], n[(r.v + 7) % 8], n[(r.v + 4) % 8], n[(r.v + 2) % 8]]; },
    },
    speed: {
      name: "speed display",
      make: function () { return { v: ri(1, 9) * 10 + (Math.random() < 0.3 ? 5 : 0) }; },
      label: function (r) { return String(r.v); },
      draw: function (r) {
        return '<g transform="translate(60 60)"><circle r="44" fill="' + NAVY + '"/><circle r="34" fill="#fff"/><text y="12" font-size="34" font-weight="700" text-anchor="middle" fill="' + BLUE + '">' + r.v + "</text></g>";
      },
      opts: function (r) { return [r.v + 10, r.v - 10, r.v + 5, r.v - 5, Number(String(r.v).split("").reverse().join(""))].filter(function (v) { return v > 0 && v < 100; }); },
    },
  };
  var INSTR_IDS = Object.keys(INSTR);

  function instrEl(id, reading, cls) {
    return svgBox("0 0 120 124", INSTR[id].draw(reading), "instr " + (cls || ""));
  }

  function newInstrSet(level) {
    var n = [3, 4, 6][level - 1];
    var ids = shuffle(INSTR_IDS).slice(0, n);
    var set = ids.map(function (id) { return { id: id, r: INSTR[id].make(level) }; });
    return {
      set: set,
      order: shuffle(set.map(function (_, i) { return i; })),
      flashMs: [6000, 6000, 7000][level - 1],
    };
  }

  function genInstr(level, ctx) {
    var first = false;
    if (!ctx.seq || !ctx.seq.order.length) {
      ctx.seq = newInstrSet(level);
      first = true;
    }
    var seq = ctx.seq;
    var idx = seq.order.shift();
    var it = seq.set[idx];
    var I = INSTR[it.id];
    var ans = I.label(it.r);
    var view = function (hole) {
      return h(
        "div",
        { class: "vis-instr n" + seq.set.length },
        seq.set.map(function (x, i) {
          if (hole === undefined) return h("div.instr-cell", null, instrEl(x.id, x.r));
          return h("div", { class: "instr-cell blank" + (i === hole ? " hole" : "") }, h("span", null, i === hole ? "?" : ""), h("small", null, INSTR[x.id].name));
        })
      );
    };
    var q = {
      visual: function () { return view(); },
      mask: function () { return view(idx); },
      text: "What did the " + I.name + " show?",
      reviewText: "Reading of the " + I.name,
      kind: "choice",
      options: optionsFrom(ans, I.opts(it.r).map(String), 4),
      answer: ans,
      display: ans,
      explain: "Name each reading silently as you scan: “gauge 40, battery 3, clock 06:15…”.",
    };
    if (first) {
      q.flashMs = seq.flashMs;
      q.flashText = "Learn the readings";
    } else {
      q.visual = q.mask; // nothing new to see: the readings are gone
      q.mask = null;
    }
    q.reveal = function () { return h("div.vis-instr.one", null, h("div.instr-cell", null, instrEl(it.id, it.r))); };
    return q;
  }

  /* =====================================================================
     2. Symbols + sums
     ===================================================================== */
  var OUTER = ["circle", "square", "triangle", "diamond", "hexagon"];
  var INNER = ["dot", "cross", "bar", "ring", "x", "none"];
  function symMarkup(sym) {
    var p = sym.split("-");
    var o = {
      circle: '<circle r="30"/>',
      square: '<rect x="-27" y="-27" width="54" height="54"/>',
      triangle: '<path d="M0 -32L30 24H-30Z"/>',
      diamond: '<path d="M0 -33L33 0L0 33L-33 0Z"/>',
      hexagon: '<path d="M-30 0L-15 -26H15L30 0L15 26H-15Z"/>',
    }[p[0]];
    var i = {
      dot: '<circle r="7" fill="#0b2a55" stroke="none"/>',
      cross: '<path d="M0 -13V13M-13 0H13"/>',
      bar: '<path d="M-13 0H13"/>',
      ring: '<circle r="10"/>',
      x: '<path d="M-10 -10L10 10M10 -10L-10 10"/>',
      none: "",
    }[p[1]];
    var dy = p[0] === "triangle" ? 6 : 0;
    return '<g fill="none" stroke="#0b2a55" stroke-width="4.5" stroke-linejoin="round" stroke-linecap="round">' + o + '<g transform="translate(0 ' + dy + ')">' + i + "</g></g>";
  }
  function symEl(sym, cls) { return svgBox("-40 -40 80 80", symMarkup(sym), "sym " + (cls || "")); }

  function newSymbolSeq(level) {
    var n = [4, 5, 6][level - 1];
    var all = [];
    OUTER.forEach(function (o) { INNER.forEach(function (i) { all.push(o + "-" + i); }); });
    var seen = shuffle(all).slice(0, n);
    var steps = [];
    var sums = [2, 3, 4][level - 1];
    for (var s = 0; s < sums; s++) steps.push({ kind: "sum" });
    var asks = shuffle(seen).slice(0, 2);
    asks.forEach(function (sym) { steps.push({ kind: "recall", sym: sym }); });
    return { seen: seen, all: all, steps: steps, flashMs: [4000, 5000, 5000][level - 1], level: level };
  }
  function sumItem(level) {
    var a, b, r, op;
    if (level === 1) { a = ri(2, 9); b = ri(2, 9); op = pick(["+", "×"]); }
    else { a = ri(3, 12); b = ri(3, 9); op = pick(["+", "−", "×"]); if (op === "−" && b > a) { var t = a; a = b; b = t; } }
    r = op === "+" ? a + b : op === "−" ? a - b : a * b;
    var right = Math.random() < 0.5;
    var shown = right ? r : r + pick([-2, -1, 1, 2, 10, -10].filter(function (d) { return r + d >= 0; }));
    return { text: a + " " + op + " " + b + " = " + shown, right: right, r: r };
  }

  function genSymbols(level, ctx) {
    var first = false;
    if (!ctx.seq || !ctx.seq.steps.length) {
      ctx.seq = newSymbolSeq(level);
      first = true;
    }
    var seq = ctx.seq;
    var step = seq.steps.shift();
    var q;
    if (step.kind === "sum") {
      var s = sumItem(level);
      q = {
        text: s.text,
        reviewText: s.text + " (while holding the symbols)",
        kind: "choice",
        options: ["yes", "no"],
        optionLabel: function (o) { return o === "yes" ? "Correct" : "Wrong"; },
        answer: s.right ? "yes" : "no",
        display: s.right ? "Correct" : "Wrong — it's " + s.r,
        explain: "Keep the symbols in mind while you check.",
      };
    } else {
      // near-identical distractors: same outline or same inner mark, not shown before
      var sym = step.sym;
      var p = sym.split("-");
      var near = seq.all.filter(function (x) {
        var xp = x.split("-");
        return seq.seen.indexOf(x) < 0 && (xp[0] === p[0] || xp[1] === p[1]);
      });
      var opts = shuffle([sym].concat(shuffle(near).slice(0, 3)));
      q = {
        text: "Which one did you see?",
        reviewText: "Which symbol was in the set?",
        kind: "choice",
        options: opts,
        optionNode: function (o) { return symEl(o, "opt"); },
        optionLabel: function (o) { return o.replace("-", " with ").replace(" with none", ""); },
        answer: sym,
        display: sym.replace("-", " with ").replace(" with none", ""),
        explain: "Name them as you learn them: “circle-dot, square-cross…”.",
        reveal: function () { return h("div.vis-syms", null, seq.seen.map(function (x) { return symEl(x); })); },
      };
    }
    if (first) {
      q.flashMs = seq.flashMs;
      q.flashText = "Memorise the symbols";
      var seen = seq.seen;
      q.visual = function () { return h("div.vis-syms", null, seen.map(function (x) { return symEl(x); })); };
      q.mask = null;
    }
    return q;
  }

  /* =====================================================================
     3. Digit span
     ===================================================================== */
  function genDigits(level) {
    var n = [5, 7, 8][level - 1];
    var d = "";
    for (var i = 0; i < n; i++) {
      var x;
      do { x = String(ri(0, 9)); } while (d.slice(-1) === x);
      d += x;
    }
    var back = level === 3 && Math.random() < 0.4;
    var ans = back ? d.split("").reverse().join("") : d;
    return {
      flashMs: 600 * n,
      flashText: "Remember the digits",
      visual: function () { return h("div.vis-digits", null, d.replace(/(\d{3})(?=\d)/g, "$1 ")); },
      mask: function () { return h("div.vis-digits.masked", null, d.replace(/\d/g, "•").replace(/(•{3})(?=•)/g, "$1 ")); },
      text: back ? "Type them BACKWARDS" : "Type the digits",
      reviewText: (back ? "Backwards: " : "Digits: ") + d,
      kind: "num",
      digits: n,
      exact: true,
      answer: ans,
      display: ans,
      explain: "Chunk them in threes: " + d.replace(/(\d{3})(?=\d)/g, "$1 ") + (back ? " → read back " + ans : ""),
    };
  }

  /* =====================================================================
     4. Spoken numbers (device voice)
     ===================================================================== */
  var WORD = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine"];
  var ICAO = ["Alfa", "Bravo", "Charlie", "Delta", "Echo", "Foxtrot", "Golf", "Hotel", "India", "Kilo", "Lima", "Mike", "Oscar", "Papa", "Romeo", "Sierra", "Tango", "Victor", "Whiskey", "Zulu"];
  function digitsWords(str) { return str.split("").map(function (c) { return c === "." ? "decimal" : WORD[Number(c)]; }).join(" "); }
  function randDigits(n, first) {
    var d = first ? String(ri(1, 9)) : "";
    while (d.length < n) d += String(ri(0, 9));
    return d;
  }
  var ITEMS = {
    squawk: function () { var v = String(ri(1, 7)) + ri(0, 7) + ri(0, 7) + ri(0, 7); return { name: "squawk", v: v, say: "squawk " + digitsWords(v) }; },
    level: function () { var v = String(ri(10, 39) * 10); return { name: "flight level", v: v, say: "climb flight level " + digitsWords(v) }; },
    heading: function () { var v = ("00" + ri(1, 36) * 10).slice(-3); return { name: "heading", v: v, say: "turn heading " + digitsWords(v) }; },
    freq: function () { var v = "1" + ri(18, 35) + "." + pick(["05", "15", "25", "35", "45", "55", "65", "75", "85", "95"]); return { name: "frequency", v: v, say: "contact radar on " + digitsWords(v) }; },
    qnh: function () { var v = String(ri(985, 1035)); return { name: "QNH", v: v, say: "QNH " + digitsWords(v) }; },
  };
  function nearMisses(v) {
    var out = [];
    var digits = v.split("");
    for (var i = 0; i < digits.length - 1; i++) {
      if (digits[i] === "." || digits[i + 1] === "." || digits[i] === digits[i + 1]) continue;
      var d = digits.slice();
      var t = d[i]; d[i] = d[i + 1]; d[i + 1] = t; // transposed pair
      out.push(d.join(""));
    }
    for (var k = 0; k < 6; k++) {
      var e = digits.slice();
      var j = ri(0, e.length - 1);
      if (e[j] === ".") continue;
      e[j] = String((Number(e[j]) + pick([1, 9])) % 10); // one digit off
      if (!(j === 0 && e[j] === "0")) out.push(e.join(""));
    }
    return out;
  }
  function genSpoken(level) {
    var n = [1, 2, 3][level - 1];
    var kinds = shuffle(Object.keys(ITEMS)).slice(0, n);
    var parts = kinds.map(function (k) { return ITEMS[k](); });
    var call = pick(ICAO) + " " + digitsWords(String(ri(1, 9)) + String(ri(0, 9)));
    var sentence = call + ", " + parts.map(function (p) { return p.say; }).join(", ") + ".";
    var target = pick(parts);
    var pool = nearMisses(target.v);
    parts.forEach(function (p) { if (p !== target && p.v.length === target.v.length) pool.unshift(p.v); }); // another number from the same message
    var opts = [target.v];
    pool.forEach(function (o) { if (opts.length < 4 && opts.indexOf(o) < 0) opts.push(o); });
    while (opts.length < 4) {
      var extra = target.v.replace(/\d/g, function () { return String(ri(0, 9)); });
      if (opts.indexOf(extra) < 0) opts.push(extra);
    }
    return {
      speak: sentence,
      text: "Which was the " + target.name + "?",
      reviewText: "Heard: “" + sentence + "” — " + target.name + "?",
      kind: "choice",
      options: shuffle(opts),
      answer: target.v,
      display: target.v,
      explain: "Chunk while you listen: " + target.name + " " + target.v + ". Other numbers in the message are distractors.",
    };
  }

  var GEN = { instr: genInstr, symbols: genSymbols, digits: genDigits, spoken: genSpoken };
  var TYPES = [
    { id: "instr", label: "Instrument readings", desc: "Learn several instrument readings in a few seconds, then answer for each one." },
    { id: "symbols", label: "Symbols + sums", desc: "Memorise symbols, check a few sums, then pick the symbols you saw among look-alikes." },
    { id: "spoken", label: "Spoken numbers", desc: "A radio-style message is read aloud once (turn the sound on); then pick one number from it. Transposed digits are the trap." },
    { id: "digits", label: "Digit span", desc: "A row of digits flashes; type it back (on Hard, sometimes backwards)." },
  ];

  FP.memory = { INSTR: INSTR, GEN: GEN, TYPES: TYPES, newSymbolSeq: newSymbolSeq };

  FP.engine.register({
    id: "memory",
    code: "MEM",
    name: "Memory",
    sub: "Instruments, symbols with sums, spoken numbers, digit spans",
    color: "#138a4e",
    intro: "Short-term memory under interference: learn fast, hold it while doing something else, recall exactly.",
    types: TYPES,
    defaults: { types: TYPES.map(function (t) { return t.id; }), level: 1, mode: "count", length: 20, answer: "choice" },
    answerModes: false,
    generate: function (cfg, ctx) {
      // finish a running sequence before switching drill
      var type = ctx.cur && ctx[ctx.cur] && ctx[ctx.cur].seq && (ctx[ctx.cur].seq.order || ctx[ctx.cur].seq.steps).length ? ctx.cur : pick(cfg.types);
      ctx.cur = type;
      ctx[type] = ctx[type] || {};
      var q = GEN[type](cfg.level, ctx[type]);
      q.type = type;
      return q;
    },
  });
})();
