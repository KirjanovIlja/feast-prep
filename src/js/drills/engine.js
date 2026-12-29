/* Drill engine shared by every skill module: setup → run → results.
 *
 * A module registers with FP.engine.register({
 *   id, name, color, glyph, sub, intro,
 *   types: [{ id, label, desc, answers?: ["type","choice"] }],
 *   defaults: { types, level, mode, length, answer },
 *   answerModes: true | false        // offer "Type it / Multiple choice"
 *   generate(cfg, ctx) → question,    // ctx persists for one session
 *   check?(q, given) → bool
 * })
 *
 * Question: { type, text?, visual?() → Node, flashMs?, mask?() → Node, kind: "num" | "choice",
 *             answer, display, explain, options?, optionLabel?(o), optionNode?(o), unit?, digits?, clock?,
 *             banner? (shown above the card, e.g. the current rule) }
 */
(function () {
  "use strict";
  var FP = window.FP;
  var h = FP.h;
  var ui = FP.ui;

  var MODULES = {};
  var LEVELS = [
    { value: 1, label: "Easy" },
    { value: 2, label: "Medium" },
    { value: 3, label: "Hard" },
  ];

  function register(mod) {
    MODULES[mod.id] = mod;
  }
  function typeMeta(mod, id) {
    return mod.types.filter(function (t) { return t.id === id; })[0] || { label: id };
  }
  function cfgKey(mod, c) {
    return [mod.id, c.types.slice().sort().join("+"), c.level, c.mode, c.length, c.answer].join(":") + (c.itemLimit && c.style !== "learn" ? ":t" + c.itemLimit : "") + (c.style === "learn" ? ":learn" : "");
  }
  function cfgLabel(mod, c) {
    var t = c.types.length === mod.types.length ? "Mixed" : c.types.length > 2 ? c.types.length + " drills" : c.types.map(function (id) { return typeMeta(mod, id).label; }).join(", ");
    if (c.style === "learn") return t + " · " + LEVELS[c.level - 1].label + " · " + c.length + " questions · learn";
    var len = c.mode === "sprint" ? (c.length >= 60 ? c.length / 60 + " min" : c.length + " s") : c.length + " questions";
    return t + " · " + LEVELS[c.level - 1].label + " · " + len + (mod.answerModes && c.answer === "choice" ? " · choice" : "") + (c.itemLimit ? " · " + c.itemLimit / 1000 + " s/item" : "");
  }
  function defaultCheck(q, given) {
    if (given == null) return false;
    var g = String(given).trim();
    if (g === "") return false;
    if (q.exact) return g === String(q.answer);
    if (q.clock) return g.replace(/\D/g, "").padStart(4, "0") === q.answer;
    if (/^\d+$/.test(String(q.answer)) && /^\d+$/.test(g)) return Number(g) === Number(q.answer);
    return g === String(q.answer);
  }
  function checkFor(mod) {
    return mod.check || defaultCheck;
  }

  /* ====================================================================
     Setup
     ==================================================================== */
  function setupScreen(params) {
    var mod = MODULES[params.id];
    if (!mod) {
      setTimeout(function () { FP.router.replace("#/"); }, 0);
      return h("div");
    }
    var cfg = Object.assign({}, mod.defaults, FP.store.lastSetup(mod.id, mod.defaults));
    cfg.types = (cfg.types || []).filter(function (t) { return mod.types.some(function (x) { return x.id === t; }); });
    if (!cfg.types.length) cfg.types = mod.defaults.types.slice();
    if (mod.single) cfg.types = cfg.types.slice(0, 1);
    if (mod.live) cfg.mode = "sprint";
    cfg.style = cfg.style || "test";
    var bestLine = h("span");
    var lenBox = h("div");

    function save() {
      FP.store.saveSetup(mod.id, cfg);
      var b = FP.store.best(cfgKey(mod, cfg));
      bestLine.textContent = b ? "Best " + b.rate.toFixed(1) + "/min" : "No best yet";
    }
    function drawLength() {
      lenBox.innerHTML = "";
      var opts = cfg.mode === "sprint"
        ? [{ label: "1 min", value: 60 }, { label: "2 min", value: 120 }, { label: "3 min", value: 180 }, { label: "5 min", value: 300 }]
        : [{ label: "10", value: 10 }, { label: "20", value: 20 }, { label: "30", value: 30 }, { label: "50", value: 50 }];
      if (!opts.some(function (o) { return o.value === cfg.length; })) cfg.length = opts[0].value;
      lenBox.appendChild(ui.segmented(opts, cfg.length, function (v) { cfg.length = v; save(); }));
    }

    var tags = h(
      "div.tag-grid",
      null,
      mod.types.map(function (t) {
        var b = h(
          "button",
          {
            type: "button",
            class: "tag",
            "aria-pressed": cfg.types.indexOf(t.id) >= 0 ? "true" : "false",
            onClick: function () {
              var i = cfg.types.indexOf(t.id);
              if (mod.single) {
                cfg.types = [t.id];
                Array.prototype.forEach.call(tags.children, function (x) { x.setAttribute("aria-pressed", x === b ? "true" : "false"); });
                FP.feedback("tap", 5);
                save();
                return;
              }
              if (i >= 0) {
                if (cfg.types.length === 1) { ui.toast("Keep at least one drill"); return; }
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
    var help = h("div.type-help", null, mod.types.map(function (t) { return h("div.th-row", null, h("b", null, t.label), h("span", null, t.desc)); }));

    var formatPanel = h(
      "div.panel",
      null,
      h("div.opt-title", null, mod.live ? "Length" : "Format"),
      mod.live ? null : ui.segmented([{ label: "Sprint", value: "sprint" }, { label: "Fixed set", value: "count" }], cfg.mode, function (v) { cfg.mode = v; drawLength(); save(); }),
      h("div", { style: mod.live ? "" : "margin-top:12px" }, lenBox)
    );
    var timePanel = mod.live
      ? h("div")
      : h(
          "div.panel",
          null,
          h("div.opt-title", null, "Time per item"),
          h("p.opt-desc", null, "Like the real tests: answer before the bar runs out, or the item counts as missed."),
          ui.segmented([{ label: "Off", value: 0 }, { label: "5 s", value: 5000 }, { label: "3 s", value: 3000 }, { label: "2 s", value: 2000 }], cfg.itemLimit || 0, function (v) { cfg.itemLimit = v; save(); })
        );
    function syncStyle() {
      var learnMode = cfg.style === "learn";
      if (learnMode && cfg.mode !== "count") { cfg.mode = "count"; drawLength(); }
      var seg = formatPanel.querySelector(".segmented");
      if (seg && !mod.live) seg.style.display = learnMode ? "none" : "";
      timePanel.style.display = learnMode || mod.live ? "none" : "";
    }
    drawLength();
    syncStyle();
    save();
    return ui.screen({
      topbar: ui.topbar({ left: ui.backButton("#/"), title: mod.name }),
      body: h(
        "div",
        { style: "--sc:" + mod.color },
        h("div.head", null, h("div.sign-row", null, h("span.loc-sign", null, mod.code), h("span.dir-sign", null, "Skill")), h("h1.page-title", null, mod.name), h("p.page-sub", null, mod.intro)),
        h("div.block", null, h("div.block-title", null, h("span", null, "Drills")), h("div.panel", null, tags, help)),
        h(
          "div.block",
          null,
          h("div.block-title", null, h("span", null, "Session"), bestLine),
          mod.live
            ? null
            : h(
                "div.panel",
                null,
                h("div.opt-title", null, "Style"),
                h("p.opt-desc", null, "Test: timed, like the real thing (pause any time). Learn: no clock — after every answer you see why, then go on when ready."),
                ui.segmented([{ label: "Test", value: "test" }, { label: "Learn", value: "learn" }], cfg.style, function (v) { cfg.style = v; syncStyle(); save(); })
              ),
          h("div.panel", null, h("div.opt-title", null, "Difficulty"), ui.segmented(LEVELS, cfg.level, function (v) { cfg.level = v; save(); })),
          formatPanel,
          timePanel,
          mod.answerModes
            ? h(
                "div.panel",
                null,
                h("div.opt-title", null, "Answer"),
                h("p.opt-desc", null, mod.answerHint || "Typing is harder and builds real speed. Multiple choice is closer to how many test items are answered."),
                ui.segmented([{ label: "Type it", value: "type" }, { label: "Multiple choice", value: "choice" }], cfg.answer, function (v) { cfg.answer = v; save(); })
              )
            : null
        )
      ),
      footer: ui.button("Start", { variant: "primary", size: "lg", block: true, icon: "play", onClick: function () { if (mod.live) mod.start(cfg); else start(mod.id, cfg); } }),
    });
  }

  /* ====================================================================
     Run
     ==================================================================== */
  var session = null; // in memory only — an unfinished drill is discarded
  var lastResult = null;

  function start(id, cfg) {
    session = { id: id, cfg: JSON.parse(JSON.stringify(cfg)), startedAt: Date.now(), items: [], ctx: {} };
    FP.router.go("#/run/" + id);
  }

  /** Speak a text with the device voice (works offline on iOS/macOS); calls done when finished. */
  function speak(text, done) {
    var called = false;
    var finish = function () { if (!called) { called = true; done(); } };
    // fallback in case the voice never reports the end (or there is no voice)
    var fallback = setTimeout(finish, 900 + text.split(/\s+/).length * 420);
    try {
      if (!window.speechSynthesis || !window.SpeechSynthesisUtterance) return;
      speechSynthesis.cancel();
      var u = new SpeechSynthesisUtterance(text);
      u.lang = "en-GB";
      u.rate = 0.95;
      u.onend = function () { clearTimeout(fallback); setTimeout(finish, 250); };
      speechSynthesis.speak(u);
    } catch (e) {}
  }

  function runScreen(params) {
    var mod = MODULES[params.id];
    if (!session || !mod || session.id !== mod.id) {
      setTimeout(function () { FP.router.replace("#/skill/" + params.id); }, 0);
      return h("div");
    }
    var cfg = session.cfg;
    var learn = cfg.style === "learn";
    if (learn) {
      cfg.mode = "count";
      cfg.itemLimit = 0;
    }
    var s = FP.store.settings();
    var check = checkFor(mod);
    var endAt = cfg.mode === "sprint" ? session.startedAt + cfg.length * 1000 : null;
    var q = null;
    var typed = "";
    var shownAt = 0;
    var locked = false;
    var finished = false;
    var paused = false;
    var pausedAt = 0;
    var waitingNext = false; // learn mode: waiting for "Next"
    var answeredCurrent = false;
    // timers that a pause can freeze: { id, end, fn }
    var T = { flash: null, item: null, next: null };
    var held = {};
    function setT(name, fn, ms) {
      clearT(name);
      T[name] = { id: setTimeout(function () { T[name] = null; fn(); }, ms), end: Date.now() + ms, fn: fn };
    }
    function clearT(name) {
      if (T[name]) clearTimeout(T[name].id);
      T[name] = null;
    }
    var itemBar = h("i.item-bar");

    var timeEl = h("div.run-time");
    var scoreEl = h("div.run-score");
    var barFill = h("i");
    var bannerEl = h("div.q-banner");
    var typeEl = h("div.q-type");
    var visualEl = h("div.q-visual");
    var textEl = h("div.q-text");
    var inputEl = h("div.q-input");
    var fixEl = h("div.q-fix");
    var explainEl = h("div.q-explain");
    var card = h("div.q-card", { "aria-live": "polite" }, itemBar, typeEl, visualEl, textEl, inputEl, fixEl, explainEl);
    var controls = h("div.q-controls");
    var pausePanel = h("div.pause-panel");
    pausePanel.style.display = "none";

    function correctCount() {
      return session.items.filter(function (x) { return x.ok; }).length;
    }
    function updateHead() {
      if (paused) return;
      scoreEl.innerHTML = "";
      scoreEl.appendChild(h("b", null, String(correctCount())));
      scoreEl.appendChild(document.createTextNode(cfg.mode === "count" ? " / " + session.items.length : " correct"));
      if (cfg.mode === "sprint") {
        var left = Math.max(0, (endAt - Date.now()) / 1000);
        timeEl.textContent = FP.fmtTime(left);
        timeEl.classList.toggle("low", left <= 10);
        barFill.style.width = (left / cfg.length) * 100 + "%";
        if (left <= 0 && !waitingNext) finish();
      } else {
        var n = Math.min(session.items.length + (answeredCurrent ? 0 : 1), cfg.length);
        timeEl.textContent = n + "/" + cfg.length;
        barFill.style.width = (session.items.length / cfg.length) * 100 + "%";
      }
    }

    function drawInput() {
      inputEl.innerHTML = "";
      if (!q || q.kind !== "num" || q.flashing) {
        inputEl.style.display = "none";
        return;
      }
      inputEl.style.display = "";
      var slots, i;
      if (q.clock) {
        slots = (typed + "____").slice(0, 4);
        [0, 1, -1, 2, 3].forEach(function (k) {
          if (k === -1) inputEl.appendChild(h("span", null, ":"));
          else inputEl.appendChild(h("span", { class: slots[k] === "_" ? "ph" : "" }, slots[k] === "_" ? "–" : slots[k]));
        });
      } else if (q.digits === 3) {
        slots = (typed + "___").slice(0, 3);
        for (i = 0; i < 3; i++) inputEl.appendChild(h("span", { class: slots[i] === "_" ? "ph" : "" }, slots[i] === "_" ? "–" : slots[i]));
        inputEl.appendChild(h("span.unit", null, "°"));
      } else {
        inputEl.appendChild(typed ? h("span", null, typed) : h("span.ph", null, "?"));
        if (q.unit) inputEl.appendChild(h("span.unit", null, q.unit));
      }
    }

    function showQuestion() {
      typeEl.textContent = typeMeta(mod, q.type).label;
      bannerEl.innerHTML = "";
      if (q.banner) {
        bannerEl.appendChild(typeof q.banner === "string" ? document.createTextNode(q.banner) : q.banner);
        bannerEl.classList.toggle("fresh", !!q.bannerFresh);
        bannerEl.style.display = "";
      } else bannerEl.style.display = "none";
      visualEl.innerHTML = "";
      if (q.visual) visualEl.appendChild(q.visual());
      visualEl.style.display = q.visual ? "" : "none";
      textEl.textContent = q.text || "";
      textEl.style.display = q.text ? "" : "none";
      textEl.classList.toggle("small", !!q.visual);
    }

    function ask() {
      // end of the flash / audio phase: hide the picture and ask
      if (finished) return;
      q.flashing = false;
      q.text = q.askText;
      var vis = q.visual;
      q.visual = q.mask || null;
      showQuestion();
      q.visual = vis;
      locked = false;
      shownAt = Date.now();
      drawInput();
      drawControls();
      startItemClock();
    }

    function next() {
      q = mod.generate(cfg, session.ctx);
      typed = "";
      locked = false;
      waitingNext = false;
      answeredCurrent = false;
      card.classList.remove("ok", "bad");
      fixEl.textContent = "";
      explainEl.innerHTML = "";
      explainEl.style.display = "none";
      if (q.flashMs || q.speak) {
        q.flashing = true;
        q.askText = q.text;
        q.text = q.flashText || (q.speak ? "Listen…" : "Remember…");
        var vis = q.visual;
        if (q.speak) q.visual = null;
        showQuestion();
        q.visual = vis;
        drawInput();
        controls.innerHTML = "";
        controls.appendChild(h("div.flash-wait", null, q.speak ? "Listen carefully" : "Look carefully"));
        locked = true;
        if (q.speak) speak(q.speak, function () { if (!finished) setT("flash", ask, 400); });
        else setT("flash", ask, q.flashMs);
      } else {
        showQuestion();
        shownAt = Date.now();
        drawInput();
        drawControls();
        startItemClock();
      }
      updateHead();
    }

    function startItemClock() {
      clearT("item");
      itemBar.style.animation = "none";
      if (!cfg.itemLimit) { itemBar.style.display = "none"; return; }
      itemBar.style.display = "";
      void itemBar.offsetWidth; // restart the CSS animation
      itemBar.style.animation = "item-bar " + cfg.itemLimit + "ms linear forwards";
      setT("item", function () { answer(null, "missed", true); }, cfg.itemLimit);
    }

    function showSolution(ok) {
      fixEl.innerHTML = "";
      fixEl.appendChild(document.createTextNode(ok ? "Correct: " : "Answer: "));
      fixEl.appendChild(h("b", null, q.display));
      if (q.reveal) {
        // redraw the picture with the answer marked (e.g. the conflicting pair)
        visualEl.innerHTML = "";
        visualEl.appendChild(q.reveal());
        visualEl.style.display = "";
      } else if (q.mask && q.visual) {
        visualEl.innerHTML = "";
        visualEl.appendChild(q.visual());
        visualEl.style.display = "";
      }
      if (q.speak) {
        explainEl.innerHTML = "";
        explainEl.appendChild(h("div.heard", null, "You heard: “" + q.speak + "”"));
      }
    }
    function showExplain() {
      if (!q.explain) return;
      explainEl.appendChild(h("div", null, q.explain));
      explainEl.style.display = "";
    }

    function proceed() {
      if (finished) return;
      if (cfg.mode === "count" && session.items.length >= cfg.length) finish();
      else if (cfg.mode === "sprint" && Date.now() >= endAt) finish();
      else next();
    }

    function waitForNext() {
      waitingNext = true;
      controls.innerHTML = "";
      controls.appendChild(ui.button(cfg.mode === "count" && session.items.length >= cfg.length ? "See results" : "Next", { variant: "primary", size: "lg", block: true, icon: "arrow", onClick: proceed }));
    }

    function answer(given, label, missed) {
      if (locked || finished || paused || !q) return;
      locked = true;
      answeredCurrent = true;
      clearT("item");
      itemBar.style.animationPlayState = "paused";
      var ok = !missed && check(q, given);
      var ms = Date.now() - shownAt;
      session.items.push({ type: q.type, group: q.group, text: q.reviewText || q.text, answer: q.display, given: label != null ? label : given, ok: ok, missed: !!missed, ms: ms, explain: q.explain });
      FP.feedback(ok ? "correct" : "wrong", ok ? 8 : 25);
      card.classList.add(ok ? "ok" : "bad");
      Array.prototype.forEach.call(controls.querySelectorAll("[data-opt]"), function (b) {
        var v = b.getAttribute("data-opt");
        if (v === String(given)) b.classList.add(ok ? "ok" : "bad");
        if (!ok && (s.showAnswer || learn) && check(q, v)) b.classList.add("ok");
      });
      updateHead();
      if (learn) {
        // learn mode: always stop, show why, continue when ready
        showSolution(ok);
        showExplain();
        waitForNext();
        return;
      }
      var delay = 170;
      if (!ok && s.showAnswer) {
        showSolution(false);
        delay = q.reveal ? 2200 : q.visual ? 1500 : 1100;
      }
      setT("next", proceed, delay);
    }

    /* ---------- pause: freeze every clock, optionally study the item ---------- */
    function pause() {
      if (finished || paused || waitingNext) return;
      if (q && q.speak && q.flashing) { ui.toast("Wait for the audio to finish"); return; }
      paused = true;
      pausedAt = Date.now();
      Object.keys(T).forEach(function (k) {
        if (T[k]) {
          held[k] = { left: Math.max(0, T[k].end - pausedAt), fn: T[k].fn };
          clearTimeout(T[k].id);
          T[k] = null;
        }
      });
      itemBar.style.animationPlayState = "paused";
      timeEl.classList.add("frozen");
      drawPausePanel(false);
      FP.feedback("tap", 5);
    }
    function resume(skipToNext) {
      if (!paused) return;
      var delta = Date.now() - pausedAt;
      paused = false;
      if (endAt) endAt += delta;
      shownAt += delta;
      pausePanel.style.display = "none";
      timeEl.classList.remove("frozen");
      var h2 = held;
      held = {};
      if (skipToNext) {
        proceed();
        return;
      }
      Object.keys(h2).forEach(function (k) { setT(k, h2[k].fn, h2[k].left); });
      if (!locked) itemBar.style.animationPlayState = "running";
      updateHead();
    }
    function study() {
      // show the full solution; an unanswered item is set aside (not scored)
      var unanswered = !answeredCurrent;
      if (unanswered) {
        session.studied = (session.studied || 0) + 1;
        locked = true;
        answeredCurrent = true;
        held = {}; // its timers no longer matter
        if (q.flashing) { q.flashing = false; q.text = q.askText; showQuestion(); }
        Array.prototype.forEach.call(controls.querySelectorAll("[data-opt]"), function (b) {
          if (check(q, b.getAttribute("data-opt"))) b.classList.add("ok");
        });
      }
      explainEl.innerHTML = "";
      showSolution(true);
      showExplain();
      drawPausePanel(true);
    }
    function drawPausePanel(studied) {
      pausePanel.innerHTML = "";
      pausePanel.appendChild(
        h(
          "div.pp-inner",
          null,
          h("div.pp-head", null, FP.icon("pause"), h("b", null, "Paused"), h("span", null, "the clock is stopped")),
          studied
            ? h("p.pp-note", null, "Take your time with the solution. This item isn't scored.")
            : h("p.pp-note", null, "Look at the problem as long as you like. “Show solution” sets this item aside — it won't count."),
          h(
            "div.pp-btns",
            null,
            studied ? null : ui.button("Show solution", { variant: "secondary", icon: "eye", onClick: study }),
            ui.button(studied ? "Next item" : "Resume", { variant: "primary", icon: studied ? "arrow" : "play", onClick: function () { resume(studied); } })
          )
        )
      );
      pausePanel.style.display = "";
    }

    function press(k) {
      if (locked || paused || !q || q.kind !== "num") return;
      if (k === "del") typed = typed.slice(0, -1);
      else if (k === "ok") {
        if (typed) answer(typed);
        return;
      } else {
        var max = q.clock ? 4 : q.digits || 6;
        if (typed.length >= max) return;
        typed += k;
      }
      drawInput();
      if (s.autoSubmit && k !== "del") {
        var need = q.clock ? 4 : q.digits || String(q.answer).length;
        if (typed.length >= need) answer(typed);
      }
    }

    function drawControls() {
      controls.innerHTML = "";
      if (q.kind === "choice") {
        var label = q.optionLabel || function (o) { return o; };
        var two = q.options.length === 2;
        controls.appendChild(
          h(
            "div",
            { class: "choices n" + q.options.length + (q.optionNode ? " visual" : "") },
            q.options.map(function (o, i) {
              return h(
                "button",
                { type: "button", "data-opt": String(o), onClick: function () { answer(String(o), label(o)); } },
                q.keys ? (q.keys[i] ? h("small", null, q.keys[i]) : null) : h("small", null, two ? (i ? "→" : "←") : "ABCD"[i]),
                q.optionNode ? q.optionNode(o) : label(o)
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
                    if (e.detail === 0) press(k); // keyboard activation
                  },
                },
                k === "del" ? FP.icon("back") : k === "ok" ? "OK" : k
              );
            })
          )
        );
      }
      controls.appendChild(ui.button("Skip", { variant: "ghost", size: "sm", className: "skip", sound: false, onClick: function () { answer(null, "skipped"); } }));
    }

    function onKey(e) {
      if (e.metaKey || e.ctrlKey || e.altKey || !q) return;
      if (e.key === "p" || e.key === "P" || e.key === "Escape") {
        e.preventDefault();
        if (paused) resume(false); else pause();
        return;
      }
      if (paused) return;
      if (waitingNext) {
        if (e.key === "Enter" || e.key === " ") { e.preventDefault(); proceed(); }
        return;
      }
      if (q.kind === "choice") {
        var idx = "1234".indexOf(e.key);
        if (idx < 0) idx = "abcd".indexOf(e.key.toLowerCase());
        if (q.options.length === 2) {
          if (e.key === "ArrowLeft") idx = 0;
          if (e.key === "ArrowRight") idx = 1;
        }
        if (idx >= 0 && q.options[idx] != null) {
          e.preventDefault();
          var o = q.options[idx];
          answer(String(o), q.optionLabel ? q.optionLabel(o) : o);
        }
        return;
      }
      if (/^[0-9]$/.test(e.key)) { e.preventDefault(); press(e.key); }
      else if (e.key === "Backspace") { e.preventDefault(); press("del"); }
      else if (e.key === "Enter") { e.preventDefault(); press("ok"); }
    }

    function stopTimers() {
      clearInterval(iv);
      Object.keys(T).forEach(clearT);
      held = {};
      try { if (window.speechSynthesis) speechSynthesis.cancel(); } catch (e) {}
    }

    function finish() {
      if (finished) return;
      finished = true;
      stopTimers();
      FP.router.clearGuard();
      var items = session.items;
      var n = items.length;
      var ok = correctCount();
      var durationMs = cfg.mode === "sprint" ? cfg.length * 1000 : Date.now() - session.startedAt;
      var byType = {};
      items.forEach(function (x) {
        var b = (byType[x.type] = byType[x.type] || { n: 0, ok: 0, ms: 0, missed: 0 });
        b.n++;
        if (x.ok) b.ok++;
        if (x.missed) b.missed++;
        b.ms += x.ms;
      });
      var rec = {
        id: FP.uid(),
        skill: mod.id,
        key: cfgKey(mod, cfg),
        label: cfgLabel(mod, cfg),
        cfg: cfg,
        at: Date.now(),
        durationMs: durationMs,
        n: n,
        correct: ok,
        accuracy: n ? Math.round((ok / n) * 100) : 0,
        missed: items.filter(function (x) { return x.missed; }).length,
        studied: session.studied || 0,
        rate: Math.round((ok / (durationMs / 60000)) * 10) / 10,
        avgMs: n ? Math.round(items.reduce(function (a, x) { return a + x.ms; }, 0) / n) : 0,
        byType: byType,
        mistakes: items.filter(function (x) { return !x.ok; }).slice(0, 40),
        counted: n >= 5 && !learn && !session.studied, // learn runs and studied runs don't set bests
      };
      lastResult = n ? FP.store.addSession(rec) : { record: rec, isBest: false, prevBest: null };
      session = null;
      FP.feedback("end", 30);
      FP.router.replace("#/results/" + mod.id);
    }

    var iv = setInterval(updateHead, 200);
    document.addEventListener("keydown", onKey);
    FP.router.setGuard(function () {
      if (finished) return true;
      return ui.confirm({ title: "End this drill?", text: "Answers from this drill won't be saved.", ok: "End drill", cancel: "Keep going" }).then(function (yes) {
        if (yes) {
          finished = true;
          session = null;
          stopTimers();
        }
        return yes;
      });
    });

    next();

    return ui.screen({
      className: "run-screen",
      topbar: ui.topbar({
        left: ui.iconButton("close", "End drill", function () { FP.router.go("#/skill/" + mod.id); }),
        title: learn ? mod.name + " · learn" : mod.name,
        titleAlways: true,
        right: learn ? null : ui.iconButton("pause", "Pause", function () { if (paused) resume(false); else pause(); }),
      }),
      body: h("div.run", { style: "--sc:" + mod.color }, h("div.run-head", null, timeEl, scoreEl), h("div.run-bar", null, barFill), pausePanel, bannerEl, card, controls),
      onCleanup: function () {
        stopTimers();
        document.removeEventListener("keydown", onKey);
      },
    });
  }

  /* ====================================================================
     Results
     ==================================================================== */
  function resultsScreen(params) {
    var mod = MODULES[params.id];
    if (!lastResult || !mod || lastResult.record.skill !== mod.id) {
      setTimeout(function () { FP.router.replace("#/skill/" + params.id); }, 0);
      return h("div");
    }
    var r = lastResult.record;
    var cfg = r.cfg;
    var prev = lastResult.prevBest;
    var order = mod.types.map(function (t) { return t.id; });
    var keys = Object.keys(r.byType).sort(function (a, b) { return order.indexOf(a) - order.indexOf(b); });
    var rows = keys.map(function (k) {
      var t = { label: (mod.streamLabels && mod.streamLabels[k]) || typeMeta(mod, k).label };
      var b = r.byType[k];
      var missed = b.missed || 0;
      return h("tr", null, h("td", null, t.label), h("td.num", null, b.ok + " / " + b.n), h("td.num", null, String(b.n - b.ok - missed)), h("td.num", null, String(missed)), h("td.num", null, (b.ms / b.n / 1000).toFixed(1) + " s"));
    });
    var advice = null;
    if (r.n >= 8) {
      if (r.accuracy >= 90 && r.avgMs < 6000 && cfg.level < 3) advice = "Accurate and quick — try " + LEVELS[cfg.level].label + ".";
      else if (r.accuracy < 70) advice = "Slow down a little: accuracy first, speed follows.";
    }
    return ui.screen({
      topbar: ui.topbar({ left: ui.backButton("#/skill/" + mod.id), title: "Results", titleAlways: true }),
      body: h(
        "div",
        { style: "--sc:" + mod.color },
        h(
          "div.res-hero",
          null,
          h("div.eyebrow", null, mod.name + " · " + r.label),
          h("div.res-big", null, String(r.correct), h("small", null, " correct")),
          h(
            "div.res-stats",
            null,
            h("div", null, h("b", null, r.accuracy + "%"), h("span", null, "accuracy")),
            h("div", null, h("b", null, r.rate.toFixed(1)), h("span", null, "per minute")),
            h("div", null, h("b", null, (r.avgMs / 1000).toFixed(1) + "s"), h("span", null, "per answer"))
          ),
          h("div.res-split", null, h("span.good", null, r.correct + " correct"), h("span.bad", null, r.n - r.correct - (r.missed || 0) + " incorrect"), h("span.miss", null, (r.missed || 0) + " missed"), r.studied ? h("span.miss", null, r.studied + " studied") : null),
          lastResult.isBest
            ? h("div.best-badge", null, FP.icon("trophy"), prev ? "New best (was " + prev.rate.toFixed(1) + "/min)" : "First best for this setup")
            : prev
            ? h("div.res-sub", null, "Best for this setup: " + prev.rate.toFixed(1) + "/min")
            : null,
          advice ? h("p.res-sub", null, advice) : null
        ),
        rows.length
          ? h("div.block", null, h("div.block-title", null, h("span", null, "By drill")), h("div.panel", null, h("table.table", null, h("thead", null, h("tr", null, h("th", null, "Drill"), h("th.num", null, "Correct"), h("th.num", null, "Wrong"), h("th.num", null, "Missed"), h("th.num", null, "Avg"))), h("tbody", null, rows))))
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
                    m.explain ? h("div.m-x", null, m.explain) : null
                  );
                })
              )
            )
          : null
      ),
      footer: h(
        "div.btn-row",
        null,
        ui.button("Change", { variant: "secondary", size: "lg", onClick: function () { FP.router.go("#/skill/" + mod.id); } }),
        ui.button("Again", { variant: "primary", size: "lg", icon: "refresh", onClick: function () { if (mod.live) mod.start(cfg); else start(mod.id, cfg); } })
      ),
    });
  }

  /** Live modules (real-time tasks) hand over a finished record here. */
  function showResults(rec) {
    lastResult = rec.n ? FP.store.addSession(rec) : { record: rec, isBest: false, prevBest: null };
    FP.router.replace("#/results/" + rec.skill);
  }

  FP.engine = {
    showResults: showResults,
    cfgKey: cfgKey,
    cfgLabel: cfgLabel,
    speak: speak,
    LEVELS: LEVELS,
    modules: MODULES,
    register: register,
    start: start,
    typeMeta: typeMeta,
    defaultCheck: defaultCheck,
    screens: { setup: setupScreen, run: runScreen, results: resultsScreen },
  };
})();
