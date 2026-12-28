/* Mental math: setup → run → results. */
(function () {
  "use strict";
  var FP = window.FP;
  var h = FP.h;
  var ui = FP.ui;
  var M = FP.math;

  var LEVELS = [
    { value: 1, label: "Easy" },
    { value: 2, label: "Medium" },
    { value: 3, label: "Hard" },
  ];
  var DEFAULT = { types: ["arith", "heading", "tsd", "clock"], level: 1, mode: "sprint", length: 60, answer: "type" };

  function cfgKey(c) {
    return ["math", c.types.slice().sort().join("+"), c.level, c.mode, c.length, c.answer].join(":");
  }
  function cfgLabel(c) {
    var t = c.types.length === M.TYPES.length ? "Mixed" : c.types.map(function (id) { return M.TYPES.filter(function (x) { return x.id === id; })[0].label; }).join(", ");
    var lvl = LEVELS[c.level - 1].label;
    var len = c.mode === "sprint" ? (c.length >= 60 ? c.length / 60 + " min" : c.length + " s") : c.length + " questions";
    return t + " · " + lvl + " · " + len + (c.answer === "choice" ? " · choice" : "");
  }

  /* ====================================================================
     Setup
     ==================================================================== */
  FP.screens.math = function () {
    var cfg = Object.assign({}, DEFAULT, FP.store.lastSetup("math", DEFAULT));
    cfg.types = cfg.types.filter(function (t) { return M.TYPES.some(function (x) { return x.id === t; }); });
    if (!cfg.types.length) cfg.types = DEFAULT.types.slice();
    var bestLine = h("span");
    var lenBox = h("div");

    function save() {
      FP.store.saveSetup("math", cfg);
      var b = FP.store.best(cfgKey(cfg));
      bestLine.textContent = b ? "Best: " + b.rate.toFixed(1) + " correct/min" : "No best yet";
    }

    function drawLength() {
      lenBox.innerHTML = "";
      var opts = cfg.mode === "sprint"
        ? [{ label: "1 min", value: 60 }, { label: "2 min", value: 120 }, { label: "3 min", value: 180 }, { label: "5 min", value: 300 }]
        : [{ label: "10", value: 10 }, { label: "20", value: 20 }, { label: "30", value: 30 }, { label: "50", value: 50 }];
      if (!opts.some(function (o) { return o.value === cfg.length; })) cfg.length = opts[0].value;
      lenBox.appendChild(ui.segmented(opts, cfg.length, function (v) { cfg.length = v; save(); }));
    }

    var typeTags = h(
      "div.tag-grid",
      null,
      M.TYPES.map(function (t) {
        var b = h(
          "button",
          {
            type: "button",
            class: "tag",
            "aria-pressed": cfg.types.indexOf(t.id) >= 0 ? "true" : "false",
            onClick: function () {
              var i = cfg.types.indexOf(t.id);
              if (i >= 0) {
                if (cfg.types.length === 1) { ui.toast("Keep at least one topic"); return; }
                cfg.types.splice(i, 1);
              } else cfg.types.push(t.id);
              b.setAttribute("aria-pressed", i >= 0 ? "false" : "true");
              FP.feedback("tap", 5);
              save();
            },
          },
          t.label
        );
        return b;
      })
    );

    var topicHelp = h("div.prose-sm", { style: "margin-top:12px" }, M.TYPES.map(function (t) { return h("p", null, h("b", { style: "color:var(--text)" }, t.label + ": "), t.desc); }));

    drawLength();
    save();
    return ui.screen({
      topbar: ui.topbar({ left: ui.backButton("#/"), title: "Mental math" }),
      body: h(
        "div",
        null,
        h("div.head", null, h("div.eyebrow", { style: "color:var(--c-math)" }, "Skill"), h("h1.page-title", null, "Mental math"), h("p.page-sub", null, "No paper, no calculator — like the real tests. Speed comes from accuracy first.")),
        h("div.block", null, h("div.block-title", null, h("span", null, "Topics")), h("div.panel", null, typeTags, topicHelp)),
        h(
          "div.block",
          null,
          h("div.block-title", null, h("span", null, "Session"), bestLine),
          h("div.panel", null, h("div.opt-title", null, "Difficulty"), ui.segmented(LEVELS, cfg.level, function (v) { cfg.level = v; save(); })),
          h(
            "div.panel",
            null,
            h("div.opt-title", null, "Format"),
            ui.segmented([{ label: "Sprint", value: "sprint" }, { label: "Fixed set", value: "count" }], cfg.mode, function (v) { cfg.mode = v; drawLength(); save(); }),
            h("div", { style: "margin-top:12px" }, lenBox)
          ),
          h(
            "div.panel",
            null,
            h("div.opt-title", null, "Answer"),
            h("p.opt-desc", null, "Typing is harder and builds real speed. Multiple choice is closer to how many test items are answered."),
            ui.segmented([{ label: "Type it", value: "type" }, { label: "Multiple choice", value: "choice" }], cfg.answer, function (v) { cfg.answer = v; save(); })
          )
        )
      ),
      footer: ui.button("Start", { variant: "primary", size: "lg", block: true, icon: "play", onClick: function () { FP.mathRun.start(cfg); } }),
    });
  };

  /* ====================================================================
     Run
     ==================================================================== */
  var session = null; // in memory only — an unfinished drill is simply discarded
  var lastResult = null;

  FP.mathRun = {
    start: function (cfg) {
      session = { cfg: JSON.parse(JSON.stringify(cfg)), startedAt: Date.now(), items: [] };
      FP.router.go("#/math/run");
    },
  };

  FP.screens.mathRun = function () {
    if (!session) {
      setTimeout(function () { FP.router.replace("#/math"); }, 0);
      return h("div");
    }
    var cfg = session.cfg;
    var s = FP.store.settings();
    var choice = cfg.answer === "choice";
    var endAt = cfg.mode === "sprint" ? session.startedAt + cfg.length * 1000 : null;
    var q = null;
    var typed = "";
    var shownAt = 0;
    var locked = false;
    var finished = false;

    var timeEl = h("div.run-time");
    var scoreEl = h("div.run-score");
    var barFill = h("i");
    var typeEl = h("div.q-type");
    var textEl = h("div.q-text");
    var inputEl = h("div.q-input");
    var fixEl = h("div.q-fix");
    var card = h("div.q-card", { "aria-live": "polite" }, typeEl, textEl, inputEl, fixEl);
    var controls = h("div");

    function correctCount() {
      return session.items.filter(function (x) { return x.ok; }).length;
    }

    function updateHead() {
      var ok = correctCount();
      scoreEl.innerHTML = "";
      scoreEl.appendChild(h("b", null, String(ok)));
      scoreEl.appendChild(document.createTextNode(cfg.mode === "count" ? " / " + session.items.length + " correct" : " correct"));
      if (cfg.mode === "sprint") {
        var left = Math.max(0, (endAt - Date.now()) / 1000);
        timeEl.textContent = FP.fmtTime(left);
        timeEl.classList.toggle("low", left <= 10);
        barFill.style.width = (left / cfg.length) * 100 + "%";
        if (left <= 0) finish();
      } else {
        timeEl.textContent = session.items.length + 1 > cfg.length ? cfg.length + " / " + cfg.length : session.items.length + 1 + " / " + cfg.length;
        barFill.style.width = (session.items.length / cfg.length) * 100 + "%";
      }
    }

    function drawInput() {
      inputEl.innerHTML = "";
      if (!q || q.kind !== "num") {
        inputEl.style.display = "none";
        return;
      }
      inputEl.style.display = "";
      if (q.clock) {
        var d = (typed + "____").slice(0, 4);
        [0, 1, -1, 2, 3].forEach(function (i) {
          if (i === -1) inputEl.appendChild(h("span", null, ":"));
          else inputEl.appendChild(h("span", { class: d[i] === "_" ? "ph" : "" }, d[i] === "_" ? "–" : d[i]));
        });
      } else if (q.digits === 3) {
        var e = (typed + "___").slice(0, 3);
        for (var i = 0; i < 3; i++) inputEl.appendChild(h("span", { class: e[i] === "_" ? "ph" : "" }, e[i] === "_" ? "–" : e[i]));
        inputEl.appendChild(h("span.unit", null, "°"));
      } else {
        inputEl.appendChild(typed ? h("span", null, typed) : h("span.ph", null, "?"));
        if (q.unit) inputEl.appendChild(h("span.unit", null, q.unit));
      }
    }

    function next() {
      q = M.generate(cfg.types, cfg.level, choice);
      typed = "";
      shownAt = Date.now();
      locked = false;
      card.classList.remove("ok", "bad");
      fixEl.textContent = "";
      typeEl.textContent = M.TYPES.filter(function (t) { return t.id === q.type; })[0].label;
      textEl.textContent = q.text;
      drawInput();
      drawControls();
      updateHead();
    }

    function answer(given, label) {
      if (locked || finished || !q) return;
      locked = true;
      var ok = M.check(q, given);
      var ms = Date.now() - shownAt;
      session.items.push({ type: q.type, text: q.text, answer: q.display, given: label != null ? label : given, ok: ok, ms: ms, explain: q.explain });
      FP.feedback(ok ? "correct" : "wrong", ok ? 8 : 25);
      card.classList.add(ok ? "ok" : "bad");
      markChoice(given, ok);
      var delay = 160;
      if (!ok && s.showAnswer) {
        fixEl.innerHTML = "";
        fixEl.appendChild(document.createTextNode("Answer: "));
        fixEl.appendChild(h("b", null, q.display));
        delay = 1100;
      }
      updateHead();
      if (cfg.mode === "count" && session.items.length >= cfg.length) {
        setTimeout(finish, delay);
        return;
      }
      setTimeout(function () {
        if (!finished) next();
      }, delay);
    }

    function markChoice(given, ok) {
      if (!choice && q.kind !== "choice") return;
      Array.prototype.forEach.call(controls.querySelectorAll("[data-opt]"), function (b) {
        var v = b.getAttribute("data-opt");
        if (v === given) b.classList.add(ok ? "ok" : "bad");
        if (!ok && s.showAnswer && M.check(q, v)) b.classList.add("ok");
      });
    }

    function press(k) {
      if (locked || !q || q.kind !== "num") return;
      if (k === "del") typed = typed.slice(0, -1);
      else if (k === "ok") {
        if (!typed) return;
        answer(typed);
        return;
      } else {
        var max = q.clock ? 4 : q.digits || 6;
        if (typed.length >= max) return;
        typed += k;
      }
      drawInput();
      if (s.autoSubmit && k !== "del") {
        var need = q.clock ? 4 : q.digits || q.answer.length;
        if (typed.length >= need) answer(typed);
      }
    }

    function drawControls() {
      controls.innerHTML = "";
      if (q.kind === "choice") {
        var label = q.optionLabel || function (o) { return o; };
        controls.appendChild(
          h(
            "div.choices",
            null,
            q.options.map(function (o, i) {
              return h(
                "button",
                { type: "button", "data-opt": o, onClick: function () { answer(o, label(o)); } },
                h("small", null, "ABCD"[i]),
                label(o)
              );
            })
          )
        );
      } else {
        var keys = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "del", "0", "ok"];
        controls.appendChild(
          h(
            "div.keypad",
            null,
            keys.map(function (k) {
              var content = k === "del" ? FP.icon("back") : k === "ok" ? "OK" : k;
              return h(
                "button",
                {
                  type: "button",
                  class: k === "ok" ? "k-ok" : k === "del" ? "k-fn" : "",
                  "aria-label": k === "del" ? "Delete" : k === "ok" ? "Submit" : k,
                  onPointerdown: function (e) {
                    e.preventDefault();
                    press(k);
                  },
                  onClick: function (e) {
                    // keyboard activation (Enter/Space on a focused key) — pointer already handled
                    if (e.detail === 0) press(k);
                  },
                },
                content
              );
            })
          )
        );
      }
      controls.appendChild(
        ui.button("Skip", {
          variant: "ghost",
          size: "sm",
          className: "skip",
          sound: false,
          onClick: function () { answer(null, "skipped"); },
        })
      );
    }

    function onKey(e) {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (q && q.kind === "choice") {
        var idx = "1234".indexOf(e.key);
        if (idx < 0) idx = "abcd".indexOf(e.key.toLowerCase());
        if (idx >= 0 && q.options[idx] != null) {
          e.preventDefault();
          var lbl = q.optionLabel ? q.optionLabel(q.options[idx]) : q.options[idx];
          answer(q.options[idx], lbl);
        }
        return;
      }
      if (/^[0-9]$/.test(e.key)) { e.preventDefault(); press(e.key); }
      else if (e.key === "Backspace") { e.preventDefault(); press("del"); }
      else if (e.key === "Enter") { e.preventDefault(); press("ok"); }
    }

    function finish() {
      if (finished) return;
      finished = true;
      clearInterval(iv);
      FP.router.clearGuard();
      var items = session.items;
      var n = items.length;
      var ok = correctCount();
      var durationMs = cfg.mode === "sprint" ? cfg.length * 1000 : Date.now() - session.startedAt;
      var byType = {};
      items.forEach(function (x) {
        var b = (byType[x.type] = byType[x.type] || { n: 0, ok: 0, ms: 0 });
        b.n++;
        if (x.ok) b.ok++;
        b.ms += x.ms;
      });
      var rec = {
        id: FP.uid(),
        skill: "math",
        key: cfgKey(cfg),
        label: cfgLabel(cfg),
        cfg: cfg,
        at: Date.now(),
        durationMs: durationMs,
        n: n,
        correct: ok,
        accuracy: n ? Math.round((ok / n) * 100) : 0,
        rate: Math.round((ok / (durationMs / 60000)) * 10) / 10,
        avgMs: n ? Math.round(items.reduce(function (a, x) { return a + x.ms; }, 0) / n) : 0,
        byType: byType,
        mistakes: items.filter(function (x) { return !x.ok; }).slice(0, 40),
        counted: n >= 5,
      };
      var saved = n ? FP.store.addSession(rec) : { record: rec, isBest: false, prevBest: null };
      lastResult = saved;
      session = null;
      FP.feedback("end", 30);
      FP.router.replace("#/math/results");
    }

    var iv = setInterval(updateHead, 200);
    document.addEventListener("keydown", onKey);
    FP.router.setGuard(function () {
      if (finished) return true;
      return ui.confirm({ title: "End this drill?", text: "Answers from this drill won't be saved.", ok: "End drill", cancel: "Keep going" }).then(function (yes) {
        if (yes) {
          finished = true;
          session = null;
          clearInterval(iv);
        }
        return yes;
      });
    });

    next();

    return ui.screen({
      className: "run-screen",
      topbar: ui.topbar({ left: ui.iconButton("close", "End drill", function () { FP.router.go("#/math"); }), title: cfg.mode === "sprint" ? "Sprint" : "Fixed set", titleAlways: true }),
      body: h("div.run", null, h("div.run-head", null, timeEl, scoreEl), h("div.run-bar", null, barFill), card, controls),
      onCleanup: function () {
        clearInterval(iv);
        document.removeEventListener("keydown", onKey);
      },
    });
  };

  /* ====================================================================
     Results
     ==================================================================== */
  FP.screens.mathResults = function () {
    if (!lastResult) {
      setTimeout(function () { FP.router.replace("#/math"); }, 0);
      return h("div");
    }
    var r = lastResult.record;
    var cfg = r.cfg;
    var prev = lastResult.prevBest;
    var rows = M.TYPES.filter(function (t) { return r.byType[t.id]; }).map(function (t) {
      var b = r.byType[t.id];
      return h("tr", null, h("td", null, t.label), h("td.num", null, b.ok + " / " + b.n), h("td.num", null, (b.ms / b.n / 1000).toFixed(1) + " s"));
    });
    var advice = null;
    if (r.n >= 8) {
      if (r.accuracy >= 90 && r.avgMs < 6000 && cfg.level < 3) advice = "Accurate and quick — try " + LEVELS[cfg.level].label + ".";
      else if (r.accuracy < 70) advice = "Slow down a little: accuracy first, speed follows.";
    }
    return ui.screen({
      topbar: ui.topbar({ left: ui.backButton("#/math"), title: "Results", titleAlways: true }),
      body: h(
        "div",
        null,
        h(
          "div.res-hero",
          null,
          h("div.eyebrow", null, r.label),
          h("div.res-big", { style: "margin-top:14px" }, String(r.correct), h("small", null, " correct")),
          h("div.res-sub", null, r.accuracy + "% accuracy · " + r.rate.toFixed(1) + " per minute · " + (r.avgMs / 1000).toFixed(1) + " s per answer"),
          lastResult.isBest
            ? h("div.best-badge", null, FP.icon("trophy"), prev ? "New best (was " + prev.rate.toFixed(1) + "/min)" : "First best for this setup")
            : prev
            ? h("div.res-sub", { style: "font-size:var(--fs-sm)" }, "Best for this setup: " + prev.rate.toFixed(1) + "/min")
            : null,
          advice ? h("p.res-sub", { style: "margin-top:12px" }, advice) : null
        ),
        rows.length
          ? h("div.block", null, h("div.block-title", null, h("span", null, "By topic")), h("div.panel", null, h("table.table", null, h("thead", null, h("tr", null, h("th", null, "Topic"), h("th.num", null, "Correct"), h("th.num", null, "Avg time"))), h("tbody", null, rows))))
          : h("p.empty", null, "No answers in this drill."),
        r.mistakes.length
          ? h(
              "div.block",
              null,
              h("div.block-title", null, h("span", null, "Review mistakes"), h("span", null, String(r.mistakes.length))),
              h(
                "div.panel",
                null,
                r.mistakes.map(function (m) {
                  return h(
                    "div.mistake",
                    null,
                    h("div.m-q", null, m.text),
                    h("div.m-a", null, h("span.bad", null, String(m.given == null ? "—" : m.given)), "  →  ", h("span.good", null, m.answer)),
                    h("div.m-x", null, m.explain)
                  );
                })
              )
            )
          : null
      ),
      footer: h(
        "div.btn-row",
        null,
        ui.button("Change", { variant: "secondary", size: "lg", onClick: function () { FP.router.go("#/math"); } }),
        ui.button("Again", { variant: "primary", size: "lg", icon: "refresh", onClick: function () { FP.mathRun.start(cfg); } })
      ),
    });
  };
})();
