/* Attention — real-time tasks: vigilance (double jumps), divided attention (dot meets bar in
 * several windows), multi-attention (shapes + sums + tones at once). Original drills of the
 * task types behind FEAST attention tests; NOT FEAST items.
 *
 * Scoring per stream: hits, misses (target not answered), false alarms (pressed when there
 * was nothing), wrong (answered incorrectly). Pause freezes every clock and shows what is
 * happening on screen, for learning.
 */
(function () {
  "use strict";
  var FP = window.FP;
  var h = FP.h;
  var ui = FP.ui;

  function ri(a, b) { return a + Math.floor(Math.random() * (b - a + 1)); }
  function rf(a, b) { return a + Math.random() * (b - a); }
  function pick(arr) { return arr[Math.floor(Math.random() * arr.length)]; }
  var NS = "http://www.w3.org/2000/svg";
  function S(tag, attrs, parent) {
    var e = document.createElementNS(NS, tag);
    Object.keys(attrs || {}).forEach(function (k) { e.setAttribute(k, attrs[k]); });
    if (parent) parent.appendChild(e);
    return e;
  }
  function fmt(ms) { return FP.fmtTime(Math.max(0, ms / 1000)); }

  function Scorer(streams) {
    var st = {};
    streams.forEach(function (s) { st[s.id] = { id: s.id, label: s.label, hits: 0, misses: 0, fa: 0, wrong: 0, rt: 0 }; });
    var log = [];
    return {
      st: st,
      log: log,
      hit: function (id, rt) { st[id].hits++; st[id].rt += rt || 0; FP.feedback("correct", 6); },
      miss: function (id, t, what) { st[id].misses++; log.push({ t: t, kind: "missed", stream: id, what: what }); },
      fa: function (id, t, what) { st[id].fa++; log.push({ t: t, kind: "false alarm", stream: id, what: what }); FP.feedback("wrong", 18); },
      wrong: function (id, t, what) { st[id].wrong++; log.push({ t: t, kind: "wrong", stream: id, what: what }); FP.feedback("wrong", 18); },
    };
  }

  /* =====================================================================
     Task: vigilance
     ===================================================================== */
  function Vigil(level, sc) {
    var N = 24, R = 110;
    var stepMs = [900, 750, 600][level - 1];
    var pTarget = [0.06, 0.05, 0.04][level - 1];
    var pos = 0, prev = 0, nextStep = stepMs, lastWasTarget = false, open = null, lastKind = "normal";
    var svg = S("svg", { viewBox: "-140 -140 280 280", class: "live-svg" });
    S("circle", { r: R, fill: "none", stroke: "#d3dbe5", "stroke-width": 2 }, svg);
    for (var i = 0; i < N; i++) {
      var a = (i / N) * Math.PI * 2;
      if (level < 3 || i % 2 === 0) S("circle", { cx: (R * Math.sin(a)).toFixed(1), cy: (-R * Math.cos(a)).toFixed(1), r: 2.2, fill: "#8592a6" }, svg);
    }
    var ghost = S("circle", { r: 9, fill: "none", stroke: "#f26b1d", "stroke-width": 2, "stroke-dasharray": "3 3", opacity: 0 }, svg);
    var dot = S("circle", { r: 9, fill: "#1e5aa8" }, svg);
    function place(el, p) {
      var a = (p / N) * Math.PI * 2;
      el.setAttribute("cx", (R * Math.sin(a)).toFixed(1));
      el.setAttribute("cy", (-R * Math.cos(a)).toFixed(1));
    }
    place(dot, 0);
    var btn = ui.button("Double jump!", { variant: "primary", size: "lg", block: true, sound: false, onClick: function () { press(); } });
    var now = 0;
    function press() {
      if (open) { sc.hit("vigil", now - open.at); open = null; }
      else sc.fa("vigil", now, "pressed after a normal step");
    }
    return {
      el: h("div.live-vigil", null, h("div.live-stage", null, svg)),
      controls: h("div.live-controls", null, btn),
      hint: "Press only when the dot skips a position (a double jump). Normal single steps: do nothing.",
      key: function (k) { if (k === " " || k === "Enter") { press(); return true; } },
      update: function (t) {
        now = t;
        if (open && t > open.until) { sc.miss("vigil", open.at, "double jump not reported"); open = null; }
        while (t >= nextStep) {
          prev = pos;
          var target = !lastWasTarget && Math.random() < pTarget;
          pos = (pos + (target ? 2 : 1)) % N;
          lastWasTarget = target;
          lastKind = target ? "double" : "normal";
          if (target) {
            if (open) sc.miss("vigil", open.at, "double jump not reported");
            open = { at: nextStep, until: nextStep + stepMs * 2 };
          }
          nextStep += stepMs;
          place(dot, pos);
        }
      },
      pauseInfo: function () {
        place(ghost, prev);
        ghost.setAttribute("opacity", 1);
        return lastKind === "double"
          ? "The last step was a DOUBLE jump (dashed ring = where it came from)" + (open ? " — press now after resuming." : ".")
          : "The last step was a normal single step (dashed ring = previous spot). Nothing to press.";
      },
      resume: function () { ghost.setAttribute("opacity", 0); },
      end: function (t) { if (open) sc.miss("vigil", open.at, "double jump not reported"); },
    };
  }

  /* =====================================================================
     Task: divided attention (dot meets bar)
     ===================================================================== */
  function Divided(level, sc) {
    var nW = [2, 3, 4][level - 1];
    var speed = [42, 55, 68][level - 1];
    var W = 160, H = 120, RD = 6, BAR = 54;
    var wins = [];
    var grid = h("div", { class: "live-windows n" + nW });
    var now = 0;
    for (var i = 0; i < nW; i++) {
      var svg = S("svg", { viewBox: "0 0 " + W + " " + H, class: "live-win-svg" });
      S("rect", { width: W, height: H, rx: 8, fill: "#0d2748" }, svg);
      var bar = S("rect", { height: 6, width: BAR, rx: 3, fill: "#ffc72c" }, svg);
      var dot = S("circle", { r: RD, fill: "#8fd3ff" }, svg);
      var w = {
        i: i,
        bx: rf(10, W - BAR - 10), by: rf(30, H - 30), bv: pick([-1, 1]) * rf(10, 22),
        x: rf(20, W - 20), y: rf(20, H - 20), a: rf(0, Math.PI * 2),
        nextSteer: rf(800, 2500), touching: false, open: null, bar: bar, dot: dot,
      };
      var box = h("button", { type: "button", class: "live-win", "aria-label": "Window " + (i + 1) }, h("span.lw-num", null, String(i + 1)), svg);
      (function (w) {
        box.addEventListener("pointerdown", function (e) { e.preventDefault(); press(w); });
      })(w);
      w.box = box;
      grid.appendChild(box);
      wins.push(w);
    }
    function press(w) {
      if (w.open) { sc.hit("divided", now - w.open.at); w.open = null; w.box.classList.add("flash-ok"); setTimeout(function () { w.box.classList.remove("flash-ok"); }, 250); }
      else sc.fa("divided", now, "window " + (w.i + 1) + ": no contact");
    }
    function segDist(w) {
      var cx = Math.max(w.bx, Math.min(w.x, w.bx + BAR));
      var cy = w.by + 3;
      return Math.sqrt((w.x - cx) * (w.x - cx) + (w.y - cy) * (w.y - cy));
    }
    return {
      el: grid,
      controls: h("p.live-tip", null, "Tap the window (or press its number) the moment the dot touches the bar. Near misses don't count."),
      hint: "Tap a window only when its dot actually touches the yellow bar.",
      key: function (k) { var n = Number(k); if (n >= 1 && n <= nW) { press(wins[n - 1]); return true; } },
      update: function (t, dt) {
        now = t;
        var s = dt / 1000;
        wins.forEach(function (w) {
          // steer: half the time aim near the bar (hits and near misses), otherwise wander
          if (t >= w.nextSteer) {
            if (Math.random() < 0.55) {
              var tx = w.bx + rf(-25, BAR + 25), ty = w.by + 3;
              w.a = Math.atan2(ty - w.y, tx - w.x);
            } else w.a = rf(0, Math.PI * 2);
            w.nextSteer = t + rf(1500, 3500);
          }
          w.x += Math.cos(w.a) * speed * s;
          w.y += Math.sin(w.a) * speed * s;
          if (w.x < RD || w.x > W - RD) { w.a = Math.PI - w.a; w.x = Math.max(RD, Math.min(W - RD, w.x)); }
          if (w.y < RD || w.y > H - RD) { w.a = -w.a; w.y = Math.max(RD, Math.min(H - RD, w.y)); }
          w.bx += w.bv * s;
          if (w.bx < 6 || w.bx > W - BAR - 6) { w.bv = -w.bv; w.bx = Math.max(6, Math.min(W - BAR - 6, w.bx)); }
          var touch = segDist(w) <= RD + 3;
          if (touch && !w.touching) {
            if (w.open) sc.miss("divided", w.open.at, "window " + (w.i + 1) + ": contact not reported");
            w.open = { at: t, until: t + 1300 };
          }
          w.touching = touch;
          if (w.open && t > w.open.until) { sc.miss("divided", w.open.at, "window " + (w.i + 1) + ": contact not reported"); w.open = null; }
          w.dot.setAttribute("cx", w.x.toFixed(1));
          w.dot.setAttribute("cy", w.y.toFixed(1));
          w.bar.setAttribute("x", w.bx.toFixed(1));
          w.bar.setAttribute("y", w.by.toFixed(1));
        });
      },
      pauseInfo: function () {
        var openWins = wins.filter(function (w) { return w.open; }).map(function (w) { return w.i + 1; });
        wins.forEach(function (w) { w.box.classList.toggle("hot", !!w.open); });
        return openWins.length ? "A contact just happened in window " + openWins.join(", ") + " (orange) and isn't reported yet — tap it right after resuming." : "No contact right now. Look how close the dots are: a near miss is not a contact.";
      },
      resume: function () { wins.forEach(function (w) { w.box.classList.remove("hot"); }); },
      end: function () { wins.forEach(function (w) { if (w.open) sc.miss("divided", w.open.at, "window " + (w.i + 1) + ": contact not reported"); }); },
    };
  }

  /* =====================================================================
     Task: multi-attention (shapes + sums + tones)
     ===================================================================== */
  function Multi(level, sc) {
    var shapeMs = [3600, 3000, 2500][level - 1];
    var sumMs = [6000, 5000, 4200][level - 1];
    var now = 0;
    var pair = null, pairUntil = 0, pairPressed = false;
    var eq = null, eqUntil = 0, eqAnswered = false;
    var toneAt = rf(5000, 12000), toneOpen = null;
    var patA = h("div.dots3"), patB = h("div.dots3");
    var eqEl = h("div.live-eq");
    var toneEl = h("div.live-tone", null, "♪");
    var stage = h("div.live-multi", null, h("div.lm-panel", null, h("small", null, "Shapes"), h("div.lm-pair", null, patA, patB)), h("div.lm-panel", null, h("small", null, "Sum"), eqEl), toneEl);
    function drawPat(el, bits) {
      el.innerHTML = "";
      bits.forEach(function (b) { el.appendChild(h("i", { class: b ? "on" : "" })); });
    }
    function newPair(t) {
      if (pair && pair.same && !pairPressed) sc.miss("shapes", pairUntil - shapeMs, "identical pair not reported");
      var a = [];
      for (var i = 0; i < 9; i++) a.push(Math.random() < 0.45 ? 1 : 0);
      var same = Math.random() < 0.32;
      var b = a.slice();
      if (!same) {
        var flips = level === 3 ? 1 : ri(1, 2);
        for (var f = 0; f < flips; f++) { var k = ri(0, 8); b[k] = 1 - b[k]; }
        same = b.join("") === a.join("");
      }
      pair = { a: a, b: b, same: same };
      pairPressed = false;
      pairUntil = t + shapeMs;
      drawPat(patA, a);
      drawPat(patB, b);
    }
    function newEq(t) {
      if (eq && !eqAnswered) sc.miss("sums", eqUntil - sumMs, "sum not answered: " + eq.text);
      var a = ri(3, level === 1 ? 12 : 19), b = ri(2, 9), op = pick(level === 1 ? ["+", "−"] : ["+", "−", "×"]);
      if (op === "−" && b > a) { var tt = a; a = b; b = tt; }
      var r = op === "+" ? a + b : op === "−" ? a - b : a * b;
      var right = Math.random() < 0.5;
      var shown = right ? r : r + pick([-2, -1, 1, 2, 10]);
      if (shown < 0) { shown = r; right = true; }
      eq = { text: a + " " + op + " " + b + " = " + shown, right: right };
      eqAnswered = false;
      eqUntil = t + sumMs;
      eqEl.textContent = eq.text;
      eqEl.classList.remove("done");
    }
    function pressSame() {
      if (!pair) return;
      if (pairPressed) return;
      pairPressed = true;
      if (pair.same) sc.hit("shapes", now - (pairUntil - shapeMs));
      else sc.fa("shapes", now, "patterns were different");
    }
    function answerEq(yes) {
      if (!eq || eqAnswered) return;
      eqAnswered = true;
      eqEl.classList.add("done");
      if (yes === eq.right) sc.hit("sums", now - (eqUntil - sumMs));
      else sc.wrong("sums", now, eq.text + " is " + (eq.right ? "correct" : "wrong"));
    }
    function pressTone() {
      if (toneOpen) { sc.hit("tones", now - toneOpen.at); toneOpen = null; toneEl.classList.remove("on"); }
      else sc.fa("tones", now, "no tone");
    }
    var soundOn = FP.store.settings().sound;
    var controls = h(
      "div.live-controls.multi",
      null,
      ui.button("Same  S", { variant: "secondary", sound: false, onClick: pressSame }),
      ui.button("✓ Right  Y", { variant: "secondary", sound: false, onClick: function () { answerEq(true); } }),
      ui.button("✗ Wrong  N", { variant: "secondary", sound: false, onClick: function () { answerEq(false); } }),
      ui.button("Tone  ␣", { variant: "primary", sound: false, onClick: pressTone })
    );
    return {
      el: stage,
      controls: controls,
      hint: "Three jobs at once: SAME when the two dot patterns are identical, ✓/✗ for every sum, TONE when you hear the beep." + (soundOn ? "" : " Sound is off in Settings, so the tone is shown as a flashing note."),
      key: function (k) {
        k = k.toLowerCase();
        if (k === "s") { pressSame(); return true; }
        if (k === "y") { answerEq(true); return true; }
        if (k === "n") { answerEq(false); return true; }
        if (k === " ") { pressTone(); return true; }
      },
      update: function (t) {
        now = t;
        if (!pair || t >= pairUntil) newPair(t);
        if (!eq || t >= eqUntil) newEq(t);
        if (!toneOpen && t >= toneAt) {
          toneOpen = { at: t, until: t + 1600 };
          toneAt = t + rf(7000, 18000);
          if (soundOn) FP.sound.play("alert");
          else toneEl.classList.add("on");
        }
        if (toneOpen && t > toneOpen.until) { sc.miss("tones", toneOpen.at, "tone not reported"); toneOpen = null; toneEl.classList.remove("on"); }
      },
      pauseInfo: function () {
        return [
          "Shapes: " + (pair && pair.same ? "IDENTICAL — press Same" : "different — leave it") + (pairPressed ? " (answered)" : ""),
          "Sum: " + (eq ? eq.text + " is " + (eq.right ? "RIGHT" : "WRONG") : "—") + (eqAnswered ? " (answered)" : ""),
          toneOpen ? "A tone is waiting — press Tone." : "No tone pending.",
        ].join("\n");
      },
      resume: function () {},
      end: function (t) {
        if (pair && pair.same && !pairPressed) sc.miss("shapes", pairUntil - shapeMs, "identical pair not reported");
        if (toneOpen) sc.miss("tones", toneOpen.at, "tone not reported");
      },
    };
  }

  var TASKS = {
    vigil: { make: Vigil, streams: [{ id: "vigil", label: "Double jumps" }] },
    divided: { make: Divided, streams: [{ id: "divided", label: "Contacts" }] },
    multi: { make: Multi, streams: [{ id: "shapes", label: "Shapes" }, { id: "sums", label: "Sums" }, { id: "tones", label: "Tones" }] },
  };

  /* =====================================================================
     Live run screen
     ===================================================================== */
  var live = null;
  function start(cfg) {
    live = { cfg: JSON.parse(JSON.stringify(cfg)) };
    FP.router.go("#/live/attention");
  }

  function liveScreen() {
    var mod = FP.engine.modules.attention;
    if (!live) {
      setTimeout(function () { FP.router.replace("#/skill/attention"); }, 0);
      return h("div");
    }
    var cfg = live.cfg;
    var type = cfg.types[0];
    var task = TASKS[type];
    var sc = Scorer(task.streams);
    var run = task.make(cfg.level, sc);
    var total = cfg.length * 1000;
    var active = 0, last = null, paused = false, finished = false, raf = null, started = false;
    var timeEl = h("div.run-time");
    var scoreEl = h("div.run-score");
    var barFill = h("i");
    var pausePanel = h("div.pause-panel");
    pausePanel.style.display = "none";
    var intro = h(
      "div.live-intro",
      null,
      h("p", null, run.hint),
      ui.button("Go", { variant: "primary", size: "lg", block: true, icon: "play", onClick: function () { intro.remove(); started = true; loop(); } })
    );

    function head() {
      var hits = 0, errs = 0;
      Object.keys(sc.st).forEach(function (k) { hits += sc.st[k].hits; errs += sc.st[k].misses + sc.st[k].fa + sc.st[k].wrong; });
      timeEl.textContent = fmt(total - active);
      timeEl.classList.toggle("low", total - active <= 10000);
      barFill.style.width = ((total - active) / total) * 100 + "%";
      scoreEl.innerHTML = "";
      scoreEl.appendChild(h("b", null, String(hits)));
      scoreEl.appendChild(document.createTextNode(" hits · " + errs + " errors"));
    }
    // a steady 30 fps timer (animation frames are not delivered in every situation)
    function loop() {
      clearInterval(raf);
      last = performance.now();
      raf = setInterval(frame, 33);
    }
    function frame() {
      if (finished || paused) return;
      var ts = performance.now();
      var dt = Math.min(100, ts - last); // a hidden tab must not jump ahead
      last = ts;
      active += dt;
      run.update(active, dt);
      head();
      if (active >= total) finish();
    }
    function pause() {
      if (finished || paused || !started) return;
      paused = true;
      clearInterval(raf);
      timeEl.classList.add("frozen");
      var info = run.pauseInfo();
      pausePanel.innerHTML = "";
      pausePanel.appendChild(
        h(
          "div.pp-inner",
          null,
          h("div.pp-head", null, FP.icon("pause"), h("b", null, "Paused"), h("span", null, "everything is frozen")),
          h("p.pp-note.pre", null, info),
          h("div.pp-btns", null, ui.button("Resume", { variant: "primary", icon: "play", onClick: resume }))
        )
      );
      pausePanel.style.display = "";
    }
    function resume() {
      if (!paused) return;
      paused = false;
      pausePanel.style.display = "none";
      timeEl.classList.remove("frozen");
      run.resume();
      loop();
    }
    function onKey(e) {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === "p" || e.key === "P" || e.key === "Escape") { e.preventDefault(); if (paused) resume(); else pause(); return; }
      if (paused || !started || finished) return;
      if (run.key(e.key)) e.preventDefault();
    }
    function onHide() { if (document.visibilityState === "hidden") pause(); }

    function finish() {
      if (finished) return;
      finished = true;
      clearInterval(raf);
      run.end(active);
      FP.router.clearGuard();
      var byType = {}, n = 0, hits = 0, missed = 0, rtSum = 0;
      Object.keys(sc.st).forEach(function (k) {
        var x = sc.st[k];
        var nn = x.hits + x.misses + x.fa + x.wrong;
        byType[k] = { n: nn, ok: x.hits, missed: x.misses, ms: x.rt || 0 };
        n += nn;
        hits += x.hits;
        missed += x.misses;
        rtSum += x.rt;
      });
      var rec = {
        id: FP.uid(),
        skill: "attention",
        key: FP.engine.cfgKey(mod, cfg),
        label: FP.engine.cfgLabel(mod, cfg),
        cfg: cfg,
        at: Date.now(),
        durationMs: total,
        n: n,
        correct: hits,
        accuracy: n ? Math.round((hits / n) * 100) : 0,
        missed: missed,
        rate: Math.round((hits / (total / 60000)) * 10) / 10,
        avgMs: hits ? Math.round(rtSum / hits) : 0,
        byType: byType,
        mistakes: sc.log.slice(0, 40).map(function (m) {
          return {
            text: fmt(m.t) + " · " + (task.streams.filter(function (s) { return s.id === m.stream; })[0] || {}).label,
            given: m.kind === "missed" ? "no response" : m.kind === "false alarm" ? "pressed" : "answered",
            answer: m.kind === "missed" ? "respond" : m.kind === "false alarm" ? "no response" : "the other answer",
            explain: m.kind.charAt(0).toUpperCase() + m.kind.slice(1) + ": " + m.what,
          };
        }),
        counted: n >= 3,
      };
      live = null;
      FP.feedback("end", 30);
      FP.engine.showResults(rec);
    }

    FP.router.setGuard(function () {
      if (finished) return true;
      var wasPaused = paused;
      if (!wasPaused) pause();
      return ui.confirm({ title: "End this drill?", text: "This run won't be saved.", ok: "End drill", cancel: "Keep going" }).then(function (yes) {
        if (yes) { finished = true; clearInterval(raf); live = null; }
        return yes;
      });
    });
    document.addEventListener("keydown", onKey);
    document.addEventListener("visibilitychange", onHide);
    head();

    return ui.screen({
      className: "run-screen",
      topbar: ui.topbar({
        left: ui.iconButton("close", "End drill", function () { FP.router.go("#/skill/attention"); }),
        title: FP.engine.typeMeta(mod, type).label,
        titleAlways: true,
        right: ui.iconButton("pause", "Pause", function () { if (paused) resume(); else pause(); }),
      }),
      body: h("div.run.live", { style: "--sc:" + mod.color }, h("div.run-head", null, timeEl, scoreEl), h("div.run-bar", null, barFill), pausePanel, h("div.live-card", null, run.el, intro), run.controls),
      onCleanup: function () {
        clearInterval(raf);
        document.removeEventListener("keydown", onKey);
        document.removeEventListener("visibilitychange", onHide);
      },
    });
  }

  var TYPES = [
    { id: "vigil", label: "Vigilance", desc: "A dot steps round a circle. Press only when it skips a position — rare, easy to miss when bored, and false alarms count." },
    { id: "divided", label: "Divided attention", desc: "2–4 windows, each with a moving dot and bar. Tap the window when they touch; near misses don't count." },
    { id: "multi", label: "Multi-attention", desc: "Shapes, sums and tones at once: SAME for identical patterns, ✓/✗ for each sum, TONE for the beep. Turn the sound on." },
  ];

  FP.attention = { start: start, TASKS: TASKS, Vigil: Vigil, Divided: Divided, Multi: Multi, Scorer: Scorer, screen: liveScreen };

  FP.engine.register({
    id: "attention",
    code: "ATT",
    name: "Attention",
    sub: "Vigilance, divided attention, multi-attention",
    color: "#c2410c",
    intro: "Real-time monitoring: catch rare events, watch several places at once, juggle three jobs. Pause freezes everything if you want to study the moment.",
    types: TYPES,
    streamLabels: { vigil: "Double jumps", divided: "Contacts", shapes: "Shapes", sums: "Sums", tones: "Tones" },
    defaults: { types: ["vigil"], level: 1, mode: "sprint", length: 120, answer: "choice" },
    answerModes: false,
    live: true,
    single: true,
    start: start,
    generate: function () { return null; },
  });
})();
