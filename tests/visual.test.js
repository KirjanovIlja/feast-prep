/* Shapes, colours & numbers: generator invariants and a full drill through the UI. */
(function () {
  var T = window.T;
  var V = function () { return FP.visual; };
  var mod = function () { return FP.engine.modules.visual; };

  function gen(type, level, ctx) {
    return mod().generate({ types: [type], level: level }, ctx || {});
  }

  T.test("visual: every drill gives a well-formed question at every level", function () {
    ["rules", "pairs", "flash", "count", "stroop"].forEach(function (type) {
      [1, 2, 3].forEach(function (level) {
        var ctx = {};
        for (var i = 0; i < 250; i++) {
          var q = gen(type, level, ctx);
          T.eq(q.type, type);
          T.ok(q.answer != null && q.answer !== "", type + " has an answer");
          T.ok(q.display && q.explain, type + " has display + explanation");
          T.ok(typeof q.visual === "function" && q.visual() instanceof Node, type + " renders a picture");
          if (q.kind === "choice") {
            var uniq = q.options.filter(function (v, j, a) { return a.indexOf(v) === j; });
            T.eq(uniq.length, q.options.length, type + " options distinct");
            T.ok(q.options.indexOf(q.answer) >= 0, type + " answer among options");
            T.eq(q.options.filter(function (o) { return FP.engine.defaultCheck(q, o); }).length, 1, type + " exactly one correct option");
          } else {
            T.ok(/^\d$/.test(q.answer), type + " numeric answer is one digit: " + q.answer);
            T.ok(FP.engine.defaultCheck(q, q.answer));
          }
        }
      });
    });
  });

  T.test("visual: sorting rule — first match wins, item rule overrides, rule rotates", function () {
    var rule = {
      clauses: [
        { cond: { text: "Red shapes", test: function (o) { return o.color === "red"; } }, cat: 1 },
        { cond: { text: "Even numbers", test: function (o) { return o.num % 2 === 0; } }, cat: 2 },
      ],
      otherwise: 3,
    };
    T.eq(V().applyRule(rule, { shape: "square", color: "red", num: 4 }).cat, 1, "red even → first clause");
    T.eq(V().applyRule(rule, { shape: "square", color: "blue", num: 4 }).cat, 2);
    T.eq(V().applyRule(rule, { shape: "square", color: "blue", num: 5 }).cat, 3);
    // the rule stays for a block, then changes (level 1: 10 items)
    var ctx = {}, fresh = 0;
    for (var i = 0; i < 30; i++) if (gen("rules", 1, ctx).bannerFresh) fresh++;
    T.eq(fresh, 3, "new rule every 10 items at level 1");
    // level 1 = 2 categories, level 2+ = 3
    T.eq(gen("rules", 1).options.length, 2);
    T.eq(gen("rules", 2).options.length, 3);
    // level 3 sometimes adds a this-item override
    var over = 0;
    for (var k = 0; k < 200; k++) if (/^This item only/.test(gen("rules", 3, {}).text)) over++;
    T.ok(over > 20 && over < 140, "overrides appear sometimes: " + over);
  });

  T.test("visual: count answers match the drawn field", function () {
    for (var i = 0; i < 200; i++) {
      var q = gen("count", 1 + (i % 3));
      var el = q.visual();
      var drawn = el.querySelectorAll("g").length;
      T.eq(drawn, [10, 16, 24][i % 3], "field size");
      T.ok(Number(q.answer) >= 1, "at least one target");
    }
  });

  T.test("visual: flash shows the picture, then hides it before asking", function () {
    for (var i = 0; i < 100; i++) {
      var q = gen("flash", 1 + (i % 3));
      T.ok(q.flashMs >= 2000, "flash time");
      T.ok(q.mask().querySelectorAll(".blank").length >= 3, "mask hides the figures");
      T.eq(q.mask().querySelectorAll("svg").length, 0, "no figures visible in the mask");
    }
  });

  T.test("visual UI: fixed set of sorting + compare finishes and is saved", async function () {
    FP.store.saveSetup("visual", { types: ["rules", "pairs", "stroop"], level: 2, mode: "count", length: 10, answer: "choice" });
    await T.go("#/skill/visual");
    T.ok(T.has("Start") && /Shapes/.test(T.text()), "setup screen");
    await T.click("Start");
    T.eq(T.phase(), "#/run/visual");
    for (var i = 0; i < 10; i++) {
      var btns = document.querySelectorAll(".choices button");
      T.ok(btns.length >= 2, "choices shown");
      btns[0].click(); // any answer
      await T.sleep(1700);
    }
    await T.sleep(300);
    T.eq(T.phase(), "#/results/visual");
    var hist = FP.store.history().filter(function (r) { return r.skill === "visual"; });
    T.eq(hist.length, 1);
    T.eq(hist[0].skill, "visual");
    T.eq(hist[0].n, 10);
  });

  T.test("visual UI: flash shows figures first, then hides them and asks", async function () {
    FP.store.saveSetup("visual", { types: ["flash"], level: 1, mode: "count", length: 10, answer: "choice" });
    await T.go("#/skill/visual");
    await T.click("Start");
    T.ok(document.querySelectorAll(".q-visual .fig svg").length >= 3, "figures visible during the flash");
    T.ok(!document.querySelector(".keypad") && !document.querySelector(".choices"), "no answering during the flash");
    await T.sleep(2900);
    T.eq(document.querySelectorAll(".q-visual .fig svg").length, 0, "figures hidden after the flash");
    T.ok(document.querySelector(".keypad") || document.querySelector(".choices"), "answer controls appear");
    FP.router.clearGuard();
  });

  T.test("home: board lists open modules and soon modules", async function () {
    await T.go("#/");
    T.ok(/Mental math/.test(T.text()) && /Shapes & colours/.test(T.text()), "both modules listed");
    T.eq(document.querySelectorAll(".strip.soon").length, FP.SOON.length);
  });
})();
