/* Shapes, colours & numbers — original drills for rule-based sorting, fast comparison,
 * short visual memory, visual search and colour interference. They train the abilities
 * behind several FEAST I attention/memory tasks; they are NOT FEAST items.
 */
(function () {
  "use strict";
  var FP = window.FP;
  var h = FP.h;

  /* ---------------- vocabulary ---------------- */
  var COLORS = [
    { id: "red", name: "Red", hex: "#d62828" },
    { id: "blue", name: "Blue", hex: "#1d4ed8" },
    { id: "green", name: "Green", hex: "#15803d" },
    { id: "yellow", name: "Yellow", hex: "#f2b705" },
    { id: "black", name: "Black", hex: "#1f2430" },
  ];
  var SHAPES = [
    { id: "circle", name: "circle", plural: "Circles", sides: 0 },
    { id: "triangle", name: "triangle", plural: "Triangles", sides: 3 },
    { id: "square", name: "square", plural: "Squares", sides: 4 },
    { id: "pentagon", name: "pentagon", plural: "Pentagons", sides: 5 },
    { id: "hexagon", name: "hexagon", plural: "Hexagons", sides: 6 },
  ];
  var C = {};
  COLORS.forEach(function (c) { C[c.id] = c; });
  var S = {};
  SHAPES.forEach(function (s) { S[s.id] = s; });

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
  function cap(s) { return s.charAt(0).toUpperCase() + s.slice(1); }

  /* ---------------- drawing ---------------- */
  function poly(n, r, rot) {
    var pts = [];
    for (var i = 0; i < n; i++) {
      var a = ((rot - 90 + (360 / n) * i) * Math.PI) / 180;
      pts.push((r * Math.cos(a)).toFixed(1) + "," + (r * Math.sin(a)).toFixed(1));
    }
    return pts.join(" ");
  }
  /** SVG markup for one figure, centred on 0,0 within a 100×100 box. */
  function figMarkup(o) {
    var col = C[o.color].hex;
    var rot = o.rot || 0;
    var stroke = o.color === "yellow" ? ' stroke="#8a6a00" stroke-width="2.5"' : "";
    var body;
    if (o.shape === "circle") body = '<circle r="40" fill="' + col + '"' + stroke + "/>";
    else body = '<polygon points="' + poly(S[o.shape].sides, o.shape === "triangle" ? 50 : o.shape === "square" ? 46 : 44, rot + (o.shape === "square" ? 45 : 0)) + '" fill="' + col + '"' + stroke + ' stroke-linejoin="round"/>';
    var num = "";
    if (o.num != null) {
      var ty = o.shape === "triangle" && !rot ? 14 : 10;
      num = '<text y="' + ty + '" text-anchor="middle" font-size="30" font-weight="700" fill="' + (o.color === "yellow" ? "#111" : "#fff") + '">' + o.num + "</text>";
    }
    return body + num;
  }
  function figEl(o, cls) {
    var s = document.createElement("span");
    s.className = "fig" + (cls ? " " + cls : "");
    s.innerHTML = '<svg viewBox="-52 -52 104 104" aria-hidden="true">' + figMarkup(o) + "</svg>";
    return s;
  }
  function describe(o) {
    return C[o.color].name + " " + S[o.shape].name + (o.num != null ? " " + o.num : "");
  }
  function key(o) { return o.shape + "|" + o.color + "|" + (o.num == null ? "" : o.num); }
  function unkey(k) {
    var p = k.split("|");
    return { shape: p[0], color: p[1], num: p[2] === "" ? null : Number(p[2]) };
  }
  function randFig(withNum) {
    return { shape: pick(SHAPES).id, color: pick(COLORS).id, num: withNum ? ri(1, 9) : null };
  }
  function swatch(cid) {
    return h("span.swatch-opt", null, h("i", { style: "background:" + C[cid].hex }), C[cid].name);
  }

  /* ---------------- 1. Sorting rules ---------------- */
  var CONDS = [
    function () { var c = pick(COLORS); return { k: "color", v: c.id, text: c.name + " shapes", test: function (o) { return o.color === c.id; } }; },
    function () { var s = pick(SHAPES); return { k: "shape", v: s.id, text: s.plural, test: function (o) { return o.shape === s.id; } }; },
    function () { return { k: "even", text: "Even numbers", test: function (o) { return o.num % 2 === 0; } }; },
    function () { return { k: "odd", text: "Odd numbers", test: function (o) { return o.num % 2 === 1; } }; },
    function () { var t = ri(4, 6); return { k: "gt", text: "Numbers above " + t, test: function (o) { return o.num > t; } }; },
    function () { return { k: "corners", text: "Shapes with 4+ corners", test: function (o) { return S[o.shape].sides >= 4; } }; },
  ];
  function newCond(avoidKinds) {
    for (var i = 0; i < 40; i++) {
      var c = pick(CONDS)();
      var clash = avoidKinds.indexOf(c.k) >= 0 || (c.k === "even" && avoidKinds.indexOf("odd") >= 0) || (c.k === "odd" && avoidKinds.indexOf("even") >= 0);
      if (!clash) return c;
    }
    return CONDS[0]();
  }
  function newRule(level) {
    var c1 = newCond([]);
    var clauses = [{ cond: c1, cat: 1 }];
    if (level >= 2) clauses.push({ cond: newCond([c1.k]), cat: 2 });
    return { clauses: clauses, otherwise: clauses.length + 1 };
  }
  function applyRule(rule, o) {
    for (var i = 0; i < rule.clauses.length; i++) if (rule.clauses[i].cond.test(o)) return { cat: rule.clauses[i].cat, why: rule.clauses[i].cond.text };
    return { cat: rule.otherwise, why: "nothing matched → " + rule.otherwise };
  }
  function ruleBanner(rule, fresh) {
    return h(
      "div.rule-panel",
      null,
      h("div.rule-head", null, h("span", null, fresh ? "New rule" : "Rule"), h("small", null, "first match wins")),
      rule.clauses.map(function (c) { return h("div.rule-row", null, h("b", null, String(c.cat)), c.cond.text); }),
      h("div.rule-row", null, h("b", null, String(rule.otherwise)), "Anything else")
    );
  }
  function ruleText(rule) {
    return rule.clauses.map(function (c) { return c.cat + " " + c.cond.text; }).join("; ") + "; " + rule.otherwise + " else";
  }

  function genRules(level, ctx) {
    var fresh = false;
    if (!ctx.rule || ctx.left <= 0) {
      ctx.rule = newRule(level);
      ctx.left = [10, 8, 6][level - 1];
      fresh = true;
    }
    ctx.left--;
    var rule = ctx.rule;
    var cats = [];
    for (var c = 1; c <= rule.otherwise; c++) cats.push(c);
    // balance categories: aim for a random category, then sample until it fits
    var want = pick(cats);
    var item = randFig(true);
    for (var t = 0; t < 60 && applyRule(rule, item).cat !== want; t++) item = randFig(true);
    var res = applyRule(rule, item);
    var override = null;
    if (level === 3 && Math.random() < 0.35) {
      var oc = newCond(rule.clauses.map(function (x) { return x.cond.k; }));
      var ocat = pick(cats.filter(function (x) { return x !== res.cat; }));
      if (Math.random() < 0.65) {
        for (var u = 0; u < 60 && !oc.test(item); u++) item = randFig(true);
        res = applyRule(rule, item);
        ocat = pick(cats.filter(function (x) { return x !== res.cat; }));
      }
      override = { cond: oc, cat: ocat };
      if (oc.test(item)) res = { cat: ocat, why: "this-item rule: " + oc.text + " → " + ocat };
    }
    var it = item;
    return {
      type: "rules",
      banner: ruleBanner(rule, fresh),
      bannerFresh: fresh,
      visual: function () { return h("div.vis-one", null, figEl(it, "big")); },
      text: override ? "This item only: " + override.cond.text + " → " + override.cat : "Which category?",
      reviewText: describe(it) + " — rule: " + ruleText(rule) + (override ? "; this item: " + override.cond.text + " → " + override.cat : ""),
      kind: "choice",
      options: cats.map(String),
      keys: cats.map(function () { return ""; }),
      answer: String(res.cat),
      display: String(res.cat),
      explain: describe(it) + ": " + res.why,
    };
  }

  /* ---------------- 2. Same or different ---------------- */
  function genPairs(level) {
    var withNum = level >= 2;
    var a = randFig(withNum);
    var b = { shape: a.shape, color: a.color, num: a.num };
    var same = Math.random() < 0.5;
    var diff = "";
    if (!same) {
      var attrs = ["shape", "color"].concat(withNum ? ["num"] : []);
      var at = pick(attrs);
      if (at === "shape") { b.shape = pick(SHAPES.filter(function (s) { return s.id !== a.shape; })).id; diff = "shape: " + S[a.shape].name + " vs " + S[b.shape].name; }
      if (at === "color") { b.color = pick(COLORS.filter(function (c) { return c.id !== a.color; })).id; diff = "colour: " + C[a.color].name + " vs " + C[b.color].name; }
      if (at === "num") { do { b.num = ri(1, 9); } while (b.num === a.num); diff = "number: " + a.num + " vs " + b.num; }
    }
    if (level === 3) {
      a.rot = pick([0, 0, 15, 30, 45, 60, 90, 180]);
      b.rot = pick([0, 15, 30, 45, 60, 90, 180]);
    }
    return {
      type: "pairs",
      visual: function () { return h("div.vis-pair", null, figEl(a, "mid"), h("span.vs", null, "vs"), figEl(b, "mid")); },
      text: level === 3 ? "Same figure? (rotation doesn't count)" : "Same figure?",
      reviewText: describe(a) + " vs " + describe(b),
      kind: "choice",
      options: ["same", "diff"],
      optionLabel: function (o) { return o === "same" ? "Same" : "Different"; },
      answer: same ? "same" : "diff",
      display: same ? "Same" : "Different",
      explain: same ? "Shape, colour" + (withNum ? " and number" : "") + " all match" : "Different " + diff,
    };
  }

  /* ---------------- 3. Flash memory ---------------- */
  function genFlash(level) {
    var n = [3, 4, 6][level - 1];
    var shapes = shuffle(SHAPES.map(function (s) { return s.id; }));
    var nums = shuffle([1, 2, 3, 4, 5, 6, 7, 8, 9]);
    var grid = [];
    for (var i = 0; i < n; i++) grid.push({ shape: shapes[i % shapes.length], color: pick(COLORS).id, num: nums[i] });
    var counts = {};
    grid.forEach(function (g) { counts[g.shape] = (counts[g.shape] || 0) + 1; });
    var uniqueIdx = grid.map(function (g, i) { return counts[g.shape] === 1 ? i : -1; }).filter(function (i) { return i >= 0; });

    var kinds = level === 1 ? ["color", "count", "where"] : ["color", "number", "count", "where"];
    var kind = pick(kinds);
    var q = { type: "flash", flashMs: [2600, 2600, 3200][level - 1], flashText: "Remember the shapes…" };
    var gridView = function (hole) {
      return h(
        "div",
        { class: "vis-grid n" + n },
        grid.map(function (g, i) {
          if (hole === undefined) return figEl(g, "cell");
          return h("span", { class: "fig cell blank" + (i === hole ? " hole" : "") }, i === hole ? "?" : "");
        })
      );
    };
    q.visual = function () { return gridView(); };
    q.mask = function () { return gridView(-1); };
    var seen = grid.map(describe).join(", ");

    if (kind === "color") {
      var g = grid[pick(uniqueIdx)];
      var opts = shuffle([g.color].concat(shuffle(COLORS.map(function (c) { return c.id; }).filter(function (c) { return c !== g.color; })).slice(0, 3)));
      q.text = "What colour was the " + S[g.shape].name + "?";
      q.kind = "choice";
      q.options = opts;
      q.optionNode = function (o) { return swatch(o); };
      q.optionLabel = function (o) { return C[o].name; };
      q.answer = g.color;
      q.display = C[g.color].name;
    } else if (kind === "number") {
      var g2 = grid[pick(uniqueIdx)];
      q.text = "Number on the " + C[g2.color].name.toLowerCase() + " " + S[g2.shape].name + "?";
      q.kind = "num";
      q.digits = 1;
      q.answer = String(g2.num);
      q.display = String(g2.num);
    } else if (kind === "count") {
      var col = Math.random() < 0.15 ? pick(COLORS).id : pick(grid).color;
      var k = grid.filter(function (x) { return x.color === col; }).length;
      q.text = "How many " + C[col].name.toLowerCase() + " shapes?";
      q.kind = "num";
      q.digits = 1;
      q.answer = String(k);
      q.display = String(k);
    } else {
      var idx = ri(0, n - 1);
      var target = grid[idx];
      var others = grid.filter(function (x, i) { return i !== idx; });
      var pool = shuffle(others).slice(0, 3);
      while (pool.length < 3) {
        var extra = randFig(true);
        if (!grid.concat(pool).some(function (x) { return key(x) === key(extra); })) pool.push(extra);
      }
      q.text = "Which one was here?";
      q.mask = function () { return gridView(idx); };
      q.kind = "choice";
      q.options = shuffle([target].concat(pool)).map(key);
      q.optionNode = function (o) { return figEl(unkey(o), "opt"); };
      q.optionLabel = function (o) { return describe(unkey(o)); };
      q.answer = key(target);
      q.display = describe(target);
    }
    q.reviewText = kind === "where" ? "Which one was in the marked spot?" : q.text;
    q.explain = "You saw: " + seen;
    return q;
  }

  /* ---------------- 4. Count fast ---------------- */
  function genCount(level) {
    var total = [10, 16, 24][level - 1];
    var mode = level === 1 ? pick(["color", "shape"]) : "both";
    var tc = pick(COLORS).id;
    var ts = pick(SHAPES).id;
    var isT = function (o) {
      if (mode === "color") return o.color === tc;
      if (mode === "shape") return o.shape === ts;
      return o.color === tc && o.shape === ts;
    };
    var k = ri(1, [5, 6, 8][level - 1]);
    var items = [];
    for (var i = 0; i < k; i++) items.push({ shape: mode === "color" ? pick(SHAPES).id : ts, color: mode === "shape" ? pick(COLORS).id : tc });
    while (items.length < total) {
      var o = randFig(false);
      // conjunction distractors: share one attribute with the target more often
      if (mode === "both" && Math.random() < 0.5) {
        if (Math.random() < 0.5) o.color = tc; else o.shape = ts;
      }
      if (!isT(o)) items.push(o);
    }
    items = shuffle(items);
    var cols = 6, rows = Math.ceil(total / cols) + 1;
    var cells = shuffle(Array.apply(null, Array(cols * rows)).map(function (_, i) { return i; })).slice(0, total);
    var W = cols * 56, H = rows * 56;
    var svg = items
      .map(function (o, i) {
        var cx = (cells[i] % cols) * 56 + 28 + ri(-6, 6);
        var cy = Math.floor(cells[i] / cols) * 56 + 28 + ri(-6, 6);
        o.rot = level === 3 ? ri(0, 359) : 0;
        return '<g transform="translate(' + cx + " " + cy + ') scale(0.42)">' + figMarkup(o) + "</g>";
      })
      .join("");
    var what = mode === "color" ? C[tc].name.toLowerCase() + " shapes" : mode === "shape" ? S[ts].plural.toLowerCase() : C[tc].name.toLowerCase() + " " + S[ts].plural.toLowerCase();
    return {
      type: "count",
      visual: function () {
        var box = h("div.vis-field");
        box.innerHTML = '<svg viewBox="0 0 ' + W + " " + H + '" aria-hidden="true">' + svg + "</svg>";
        return box;
      },
      text: "How many " + what + "?",
      reviewText: "How many " + what + " among " + total + " shapes?",
      kind: "num",
      digits: 1,
      answer: String(k),
      display: String(k),
      explain: k + " " + what + " among " + total + " shapes",
    };
  }

  /* ---------------- 5. Colour clash (Stroop) ---------------- */
  var WORD_COLORS = ["red", "blue", "green", "yellow"];
  function genStroop(level) {
    var word = pick(WORD_COLORS);
    var ink = Math.random() < 0.2 ? word : pick(WORD_COLORS.filter(function (c) { return c !== word; }));
    var ask = level === 3 ? pick(["ink", "word"]) : "ink";
    var answer = ask === "ink" ? ink : word;
    var inks = shuffle(WORD_COLORS);
    var optNode =
      level === 1
        ? function (o) { return swatch(o); }
        : level === 2
        ? function (o) { return h("span.word-opt", null, C[o].name.toUpperCase()); }
        : function (o, i) {
            var other = WORD_COLORS.filter(function (c) { return c !== o; });
            return h("span.word-opt", { style: "color:" + C[other[WORD_COLORS.indexOf(o) % 3]].hex }, C[o].name.toUpperCase());
          };
    return {
      type: "stroop",
      visual: function () { return h("div.vis-word", { class: "vis-word ink-" + ink }, h("span", { style: "color:" + C[ink].hex }, C[word].name.toUpperCase())); },
      text: ask === "ink" ? "Colour of the ink?" : "What does the word say?",
      reviewText: "“" + C[word].name.toUpperCase() + "” in " + C[ink].name.toLowerCase() + " ink — asked: " + (ask === "ink" ? "ink" : "word"),
      kind: "choice",
      options: inks,
      optionNode: optNode,
      optionLabel: function (o) { return C[o].name; },
      answer: answer,
      display: C[answer].name,
      explain: ask === "ink" ? "Ignore the word, name the ink: " + C[ink].name : "Ignore the ink, read the word: " + C[word].name,
    };
  }

  /* ---------------- 6. Pair or colour (shape / number / colour rules) ---------------- */
  var PC_COLORS = ["blue", "yellow", "red"];
  var PC_SHAPES = ["circle", "triangle", "square", "hexagon"];
  var PC_BY = { pcshape: "shape", pcnumber: "number", pccolour: "colour" };
  function attr(o, by) { return by === "shape" ? o.shape : by === "number" ? o.num : o.color; }
  function genPairColour(level, ctx, root, type) {
    var by = PC_BY[type];
    // which figure's colour to give when it is not a pair: changes in blocks from Medium up
    if (!ctx.side || ctx.left <= 0) {
      ctx.side = level === 1 ? "item" : pick(["item", "pair item"]);
      ctx.left = [99, 8, 5][level - 1];
    }
    ctx.left--;
    var nums = level === 1 ? [1, 2, 3] : [1, 2, 3, 4, 5, 6];
    var mk = function () { return { shape: pick(PC_SHAPES), color: pick(PC_COLORS), num: pick(nums) }; };
    var a = mk(), b = mk();
    var wantPair = Math.random() < 0.35;
    for (var t = 0; t < 50 && (attr(a, by) === attr(b, by)) !== wantPair; t++) b = mk();
    // near-misses: other features often match, so only the asked feature decides
    if (level >= 2 && Math.random() < 0.5) {
      var other = pick(["shape", "number", "colour"].filter(function (x) { return x !== by; }));
      if (other === "shape") b.shape = a.shape; else if (other === "number") b.num = a.num; else b.color = a.color;
    }
    var isPair = attr(a, by) === attr(b, by);
    var colourOf = ctx.side === "item" ? a : b;
    var ans = isPair ? "pair" : colourOf.color;
    var ruleKey = by + "/" + ctx.side;
    var fresh = root.lastPcRule !== ruleKey;
    root.lastPcRule = ruleKey;
    var banner = h(
      "div.rule-panel",
      null,
      h("div.rule-head", null, h("span", null, fresh ? "New rule" : "Rule"), h("small", null, by + " item")),
      h("div.rule-row", null, h("b", null, "1"), "Same " + by + " → PAIR"),
      h("div.rule-row", null, h("b", null, "2"), "Otherwise → colour of the " + ctx.side.toUpperCase())
    );
    return {
      banner: banner,
      bannerFresh: fresh,
      visual: function () {
        return h("div.vis-pc", null, h("div", null, h("small", null, "Item"), figEl(a, "mid")), h("div", null, h("small", null, "Pair item"), figEl(b, "mid")));
      },
      text: "",
      reviewText: describe(a) + " / " + describe(b) + " — same " + by + " → pair, else colour of the " + ctx.side,
      kind: "choice",
      options: ["pair"].concat(PC_COLORS),
      keys: ["", "", "", ""],
      optionNode: function (o) { return o === "pair" ? h("span.word-opt", null, "Pair") : h("span.blob", { style: "background:" + C[o].hex }); },
      optionLabel: function (o) { return o === "pair" ? "Pair" : C[o].name; },
      answer: ans,
      display: ans === "pair" ? "Pair" : C[ans].name,
      explain: isPair ? "Same " + by + " → Pair (ignore the other features)" : "Different " + by + " → colour of the " + ctx.side + ": " + C[colourOf.color].name,
    };
  }

  var pc = function (type) { return function (level, ctx, root) { return genPairColour(level, ctx, root, type); }; };
  var GEN = { pcshape: pc("pcshape"), pcnumber: pc("pcnumber"), pccolour: pc("pccolour"), rules: genRules, pairs: genPairs, flash: genFlash, count: genCount, stroop: genStroop };
  var TYPES = [
    { id: "rules", label: "Sorting rules", desc: "Put each figure in a category. The first rule that matches wins; rules change as you go." },
    { id: "pairs", label: "Same or different", desc: "Compare two figures fast — shape, colour, number." },
    { id: "flash", label: "Flash memory", desc: "Shapes flash for 3 seconds, then one question about what you saw." },
    { id: "count", label: "Count fast", desc: "Find and count the targets in a busy field." },
    { id: "pcshape", label: "Pair: shape", desc: "PAIR if both figures have the same shape — otherwise tap the colour the rule names. Ignore numbers and colours when judging." },
    { id: "pcnumber", label: "Pair: number", desc: "PAIR if both show the same number — otherwise the colour the rule names." },
    { id: "pccolour", label: "Pair: colour", desc: "PAIR if both are the same colour — otherwise the colour the rule names." },
    { id: "stroop", label: "Colour clash", desc: "The word says one colour, the ink shows another — answer what's asked." },
  ];

  FP.visual = { COLORS: COLORS, SHAPES: SHAPES, TYPES: TYPES, GEN: GEN, applyRule: applyRule, describe: describe, key: key, unkey: unkey, figEl: figEl };

  FP.engine.register({
    id: "visual",
    code: "SCN",
    name: "Shapes & colours",
    short: "Shapes, colours & numbers",
    sub: "Pair (shape · number · colour), rules, compare, flash, count, clash",
    color: "var(--orange)",
    intro: "Quick visual decisions under time pressure: apply the rule, compare, remember, count.",
    types: TYPES,
    defaults: { types: TYPES.map(function (t) { return t.id; }), level: 1, mode: "sprint", length: 60, answer: "choice" },
    answerModes: false,
    generate: function (cfg, ctx) {
      var type = pick(cfg.types);
      ctx[type] = ctx[type] || {};
      var q = GEN[type](cfg.level, ctx[type], ctx);
      q.type = type;
      return q;
    },
  });
})();
