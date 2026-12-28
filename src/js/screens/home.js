/* Home, progress and settings screens. */
(function () {
  "use strict";
  var FP = window.FP;
  var h = FP.h;
  var ui = FP.ui;

  /* Modules still to build — shown on the board as "soon". */
  FP.SOON = [
    { code: "SPA", name: "Spatial", sub: "Cubes, rotation, left–right" },
    { code: "MEM", name: "Memory", sub: "Instruments, pictograms, numbers" },
    { code: "MLT", name: "Multitasking", sub: "Several streams at once" },
    { code: "RAD", name: "Radar", sub: "Conflicts, levels, priorities" },
  ];

  function disclaimer() {
    return h(
      "p.disclaimer",
      null,
      "Unofficial practice app with original exercises. Not affiliated with or endorsed by EUROCONTROL. For the real test format use the official FEAST training platform."
    );
  }

  function moduleBest(id) {
    var list = FP.store.history().filter(function (r) { return r.skill === id && r.counted; });
    if (!list.length) return null;
    return list.reduce(function (a, r) { return r.rate > a ? r.rate : a; }, 0);
  }

  FP.screens.home = function () {
    var w = FP.store.weekStats();
    var streak = FP.store.streak();
    var mods = Object.keys(FP.engine.modules).map(function (k) { return FP.engine.modules[k]; });

    var strips = h(
      "div.strips",
      null,
      mods.map(function (m) {
        var best = moduleBest(m.id);
        return h(
          "button",
          {
            type: "button",
            class: "strip pressable",
            style: "--sc:" + m.color,
            onClick: function () {
              FP.feedback("tap");
              FP.router.go("#/skill/" + m.id);
            },
          },
          h("span.loc-sign", null, m.code),
          h("span.strip-main", null, h("b", null, m.name), h("small", null, m.sub)),
          h("span.strip-side", null, best ? h("b", null, best.toFixed(1)) : h("b", null, "—"), h("small", null, best ? "best/min" : "no runs"))
        );
      }),
      FP.SOON.map(function (m) {
        return h(
          "div",
          { class: "strip soon", "aria-label": m.name + " — coming soon" },
          h("span.loc-sign.off", null, m.code),
          h("span.strip-main", null, h("b", null, m.name), h("small", null, m.sub)),
          h("span.strip-side", null, h("span.status", null, "Soon"))
        );
      })
    );

    function quick(m, cfg, title, sub) {
      return h(
        "button",
        {
          type: "button",
          class: "quick pressable",
          onClick: function () {
            FP.feedback("tap");
            FP.engine.start(m, cfg);
          },
        },
        h("span.q-arrow", null, FP.icon("play")),
        h("span", null, h("b", null, title), h("small", null, sub))
      );
    }

    return ui.screen({
      className: "home-screen",
      topbar: ui.topbar({
        title: "FEAST Prep",
        left: ui.iconButton("history", "Progress", function () { FP.router.go("#/progress"); }),
        right: ui.iconButton("gear", "Settings", function () { FP.router.go("#/settings"); }),
      }),
      body: h(
        "div",
        null,
        h(
          "div.board",
          null,
          h("div.sign-row", null, h("span.loc-sign", null, "ATC"), h("span.dir-sign", null, "Aptitude training ", FP.icon("arrow"))),
          h("h1.board-title", null, "FEAST Prep"),
          h("p.board-sub", null, "Short daily drills for the abilities behind ATC selection tests."),
          h(
            "div.readouts",
            null,
            h("div", null, h("b", null, String(streak)), h("span", null, streak === 1 ? "day streak" : "days streak")),
            h("div", null, h("b", null, String(w.minutes)), h("span", null, "min this week")),
            h("div", null, h("b", null, String(w.answered)), h("span", null, "answers"))
          )
        ),
        h(
          "div.quick-row",
          null,
          quick("math", { types: ["arith", "heading", "tsd", "clock"], level: 2, mode: "sprint", length: 120, answer: "type" }, "Math sprint", "2 min · mixed"),
          quick("visual", { types: ["rules", "pairs", "flash", "count", "stroop"], level: 2, mode: "sprint", length: 120, answer: "choice" }, "Shapes sprint", "2 min · mixed")
        ),
        h("div.block", null, h("div.block-title", null, h("span", null, "Skills"), h("span", null, mods.length + " of " + (mods.length + FP.SOON.length) + " open")), strips),
        disclaimer()
      ),
    });
  };

  /* ---------------- Progress ---------------- */
  function sparkline(points) {
    var W = 340, H = 120, pad = 18;
    var max = Math.max.apply(null, points.map(function (p) { return p; }).concat([1]));
    var min = 0;
    var n = points.length;
    var x = function (i) { return pad + (n === 1 ? (W - 2 * pad) / 2 : (i * (W - 2 * pad)) / (n - 1)); };
    var y = function (v) { return H - pad - ((v - min) / (max - min || 1)) * (H - 2 * pad); };
    var d = points.map(function (v, i) { return (i ? "L" : "M") + x(i).toFixed(1) + " " + y(v).toFixed(1); }).join(" ");
    var area = d + " L" + x(n - 1).toFixed(1) + " " + (H - pad) + " L" + x(0).toFixed(1) + " " + (H - pad) + " Z";
    var svg =
      '<svg class="spark" viewBox="0 0 ' + W + " " + H + '" preserveAspectRatio="none" role="img" aria-label="Correct answers per minute, recent sessions">' +
      '<line class="grid" x1="' + pad + '" x2="' + (W - pad) + '" y1="' + y(max) + '" y2="' + y(max) + '"/>' +
      '<line class="grid" x1="' + pad + '" x2="' + (W - pad) + '" y1="' + (H - pad) + '" y2="' + (H - pad) + '"/>' +
      '<text x="' + pad + '" y="' + (y(max) - 4) + '">' + max.toFixed(1) + "/min</text>" +
      '<path class="area" d="' + area + '"/><path class="line" d="' + d + '"/>' +
      points.map(function (v, i) { return '<circle class="dot" r="3" cx="' + x(i).toFixed(1) + '" cy="' + y(v).toFixed(1) + '"/>'; }).join("") +
      "</svg>";
    var box = h("div");
    box.innerHTML = svg;
    return box;
  }

  var progressSkill = null;
  FP.screens.progress = function () {
    var all = FP.store.history();
    var mods = Object.keys(FP.engine.modules).map(function (k) { return FP.engine.modules[k]; });
    var withData = mods.filter(function (m) { return all.some(function (r) { return r.skill === m.id; }); });
    if (!progressSkill || !withData.some(function (m) { return m.id === progressSkill; })) progressSkill = withData.length ? withData[withData.length - 1].id : null;
    var mod = FP.engine.modules[progressSkill];
    var list = all.filter(function (r) { return r.skill === progressSkill; });
    var picker = withData.length > 1
      ? h("div.block", null, ui.segmented(withData.map(function (m) { return { label: m.name, value: m.id }; }), progressSkill, function (v) { progressSkill = v; FP.router.refresh(); }))
      : null;
    var body;
    if (!list.length) {
      body = h("div.empty", null, h("p", null, "No sessions yet."), h("div", { style: "margin-top:16px" }, ui.button("Start a drill", { variant: "primary", onClick: function () { FP.router.go("#/"); } })));
    } else {
      var recent = list.slice(-30);
      var byType = {};
      list.slice(-200).forEach(function (r) {
        Object.keys(r.byType || {}).forEach(function (t) {
          var b = (byType[t] = byType[t] || { n: 0, ok: 0, ms: 0 });
          b.n += r.byType[t].n;
          b.ok += r.byType[t].ok;
          b.ms += r.byType[t].ms;
        });
      });
      var rows = mod.types.filter(function (t) { return byType[t.id]; }).map(function (t) {
        var b = byType[t.id];
        return h("tr", null, h("td", null, t.label), h("td.num", null, String(b.n)), h("td.num", null, Math.round((b.ok / b.n) * 100) + "%"), h("td.num", null, (b.ms / b.n / 1000).toFixed(1) + " s"));
      });
      body = h(
        "div",
        null,
        picker,
        h("div.block", null, h("div.block-title", null, h("span", null, "Speed"), h("span", null, "correct per minute")), h("div.panel", null, sparkline(recent.map(function (r) { return r.rate; })))),
        h(
          "div.block",
          null,
          h("div.block-title", null, h("span", null, "By drill"), h("span", null, "last 200 sessions")),
          h("div.panel", null, h("table.table", null, h("thead", null, h("tr", null, h("th", null, "Drill"), h("th.num", null, "Answers"), h("th.num", null, "Accuracy"), h("th.num", null, "Avg time"))), h("tbody", null, rows)))
        ),
        h(
          "div.block",
          null,
          h("div.block-title", null, h("span", null, "Recent sessions")),
          h(
            "div.list",
            null,
            list.slice(-12).reverse().map(function (r) {
              return ui.row({
                title: r.correct + " correct · " + r.accuracy + "%",
                sub: r.label + " · " + FP.relTime(r.at),
                right: h("span.muted.small", null, r.rate.toFixed(1) + "/min"),
              });
            })
          )
        )
      );
    }
    return ui.screen({
      topbar: ui.topbar({ left: ui.backButton("#/"), title: "Progress", titleAlways: true }),
      body: h("div", null, h("div.head", null, h("h1.page-title", null, "Progress"), h("p.page-sub", null, "Saved on this device only.")), body),
    });
  };

  /* ---------------- Settings ---------------- */
  FP.screens.settings = function () {
    var s = FP.store.settings();
    function toggleRow(key, title, sub) {
      return ui.row({
        title: title,
        sub: sub,
        right: ui.toggle(!!s[key], function (v) { FP.store.setSetting(key, v); FP.applySettings(); }, title),
      });
    }
    var fileInput = h("input", { type: "file", accept: "application/json,.json", style: "display:none" });
    fileInput.addEventListener("change", function () {
      var f = fileInput.files && fileInput.files[0];
      if (!f) return;
      f.text().then(function (t) {
        try {
          FP.store.importData(t);
          ui.toast("Backup restored");
          FP.router.refresh();
        } catch (e) {
          ui.toast("That file is not a FEAST Prep backup");
        }
      });
    });
    return ui.screen({
      topbar: ui.topbar({ left: ui.backButton("#/"), title: "Settings", titleAlways: true }),
      body: h(
        "div",
        null,
        h("div.head", null, h("h1.page-title", null, "Settings")),
        h("div.block", null, h("div.block-title", null, h("span", null, "Feedback")), h("div.list", null, toggleRow("sound", "Sound"), toggleRow("haptics", "Vibration", "Where the device supports it"))),
        h(
          "div.block",
          null,
          h("div.block-title", null, h("span", null, "Drills")),
          h(
            "div.list",
            null,
            toggleRow("autoSubmit", "Auto-submit", "Check the answer as soon as enough digits are typed"),
            toggleRow("showAnswer", "Show correct answer", "Briefly show the right answer after a mistake")
          )
        ),
        h(
          "div.block",
          null,
          h("div.block-title", null, h("span", null, "Your data")),
          h(
            "div.list",
            null,
            ui.row({
              icon: "download",
              title: "Export backup",
              sub: "Save progress to a file",
              onClick: function () {
                var blob = new Blob([FP.store.exportData()], { type: "application/json" });
                var a = h("a", { href: URL.createObjectURL(blob), download: "feast-prep-backup.json" });
                document.body.appendChild(a);
                a.click();
                a.remove();
              },
            }),
            ui.row({ icon: "upload", title: "Import backup", sub: "Restore from a file", onClick: function () { fileInput.click(); } }),
            ui.row({
              icon: "trash",
              title: "Reset progress",
              danger: true,
              onClick: function () {
                ui.confirm({ title: "Reset progress?", text: "All sessions and personal bests on this device will be deleted.", ok: "Reset", danger: true }).then(function (ok) {
                  if (ok) {
                    FP.store.resetProgress();
                    ui.toast("Progress reset");
                  }
                });
              },
            })
          ),
          fileInput
        ),
        h(
          "div.block",
          null,
          h("div.block-title", null, h("span", null, "About")),
          h(
            "div.panel.prose-sm",
            null,
            h("p", null, "FEAST Prep trains the abilities that ATC selection tests measure — mental arithmetic, spatial reasoning, memory, attention, planning and multitasking — with original exercises."),
            h("p", null, "It does not reproduce FEAST test items and is not affiliated with EUROCONTROL. Use the official FEAST training platform for the real test format."),
            h("p", null, "Works offline. Your progress stays on this device.")
          )
        )
      ),
    });
  };
})();
