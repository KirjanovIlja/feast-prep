/* New task types, pause/study, learn mode, live attention tasks. */
(function () {
  var T = window.T;
  var E = function () { return FP.engine; };

  T.test("landing sequence: the order obeys the rule stack", function () {
    var R = FP.radar;
    for (var i = 0; i < 400; i++) {
      var level = 1 + (i % 3);
      var r = R.newLandingRules(level);
      var acs = [];
      for (var k = 0; k < 5; k++) acs.push({ id: "A" + k, pts: 1 + Math.floor(Math.random() * 4), spd: 140 + 10 * Math.floor(Math.random() * 17), emg: Math.random() < 0.2 });
      var order = R.landingOrder(r, acs);
      // nobody below the minimum speed lands
      if (r.minSpd) acs.forEach(function (a) { if (a.spd < r.minSpd) T.ok(order.indexOf(a) < 0, "slow aircraft excluded"); });
      for (var j = 1; j < order.length; j++) {
        var a = order[j - 1], b = order[j];
        if (r.emergency && a.emg !== b.emg) { T.ok(a.emg, "emergency before non-emergency"); continue; }
        var pa = r.primary.id === "pts" ? a.pts : -a.spd, pb = r.primary.id === "pts" ? b.pts : -b.spd;
        T.ok(pa <= pb, "primary rule respected");
        if (pa === pb) {
          var ta = r.tie.id === "pts" ? a.pts : r.tie.id === "fast" ? -a.spd : a.spd;
          var tb = r.tie.id === "pts" ? b.pts : r.tie.id === "fast" ? -b.spd : b.spd;
          T.ok(ta <= tb, "tie-break respected");
        }
      }
    }
  });

  T.test("heading & turn: the shortest turn is consistent with the heading text", function () {
    for (var i = 0; i < 200; i++) {
      var q = FP.radar.GEN.heading(2 + (i % 2));
      var m = q.text.match(/heading (\d{3})°/);
      var a = q.answer.match(/^(Right|Left) (\d+)°$/);
      if (m && a) {
        T.ok(Number(a[2]) < 180, "shortest turn under 180: " + q.answer);
        var course = Number(q.explain.match(/≈ (\d{3})°/)[1]);
        var got = ((Number(m[1]) + (a[1] === "Right" ? 1 : -1) * Number(a[2])) % 360 + 360) % 360 || 360;
        T.eq(got, course, q.text + " → " + q.answer);
      }
    }
  });

  T.test("spoken numbers: the asked number is in the spoken message", function () {
    var words = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine"];
    for (var i = 0; i < 200; i++) {
      var q = FP.memory.GEN.spoken(1 + (i % 3));
      var spoken = q.answer.split("").map(function (c) { return c === "." ? "decimal" : words[Number(c)]; }).join(" ");
      T.ok(q.speak.indexOf(spoken) >= 0, q.answer + " in “" + q.speak + "”");
    }
  });

  T.test("pause freezes the sprint clock; study sets the item aside", async function () {
    FP.store.saveSetup("math", { types: ["arith"], level: 1, mode: "sprint", length: 60, answer: "choice", style: "test", itemLimit: 0 });
    await T.go("#/");
    await T.go("#/skill/math");
    await T.click("Start");
    await T.sleep(1000);
    var before = document.querySelector(".run-time").textContent;
    document.querySelector('[aria-label="Pause"]').click();
    await T.sleep(6000);
    T.ok(/paused/i.test(T.text()), "pause panel shown");
    T.eq(document.querySelector(".run-time").textContent, before, "clock frozen while paused");
    await T.click("Show solution");
    T.ok(/Answer|Correct/.test(document.querySelector(".q-fix").textContent), "solution shown");
    await T.click("Next item");
    await T.sleep(500);
    var t = document.querySelector(".run-time").textContent;
    T.ok(t === "0:58" || t === "0:59", "clock resumed where it stopped: " + t);
    T.ok(/0 correct/.test(document.querySelector(".run-score").textContent), "studied item not scored");
    FP.router.clearGuard();
    await T.go("#/");
  });

  T.test("learn mode: no clock, explanation after every answer, waits for Next", async function () {
    FP.store.saveSetup("radar", { types: ["landing"], level: 2, mode: "count", length: 10, answer: "choice", style: "learn" });
    await T.go("#/");
    await T.go("#/skill/radar");
    await T.click("Start");
    T.ok(!document.querySelector('[aria-label="Pause"]'), "no pause needed in learn mode");
    document.querySelector(".choices button").click();
    await T.sleep(3000);
    T.ok(T.has("Next"), "waits for Next");
    T.ok(document.querySelector(".q-explain").textContent.length > 10, "explanation shown");
    T.ok(/1\/10/.test(document.querySelector(".run-time").textContent), "still on item 1");
    await T.click("Next");
    T.ok(/2\/10/.test(document.querySelector(".run-time").textContent), "moved on");
    FP.router.clearGuard();
    await T.go("#/");
  });

  async function live(type, seconds, act) {
    FP.attention.start({ types: [type], level: 2, mode: "sprint", length: seconds, answer: "choice" });
    await T.sleep(300);
    T.eq(T.phase(), "#/live/attention");
    await T.click("Go");
    if (act) await act();
    for (var w = 0; w < 200 && T.phase() !== "#/results/attention"; w++) await T.sleep(500);
    T.eq(T.phase(), "#/results/attention");
    return FP.store.history().filter(function (r) { return r.skill === "attention"; }).slice(-1)[0];
  }

  T.test("vigilance: false alarms and misses are scored", async function () {
    var r = await live("vigil", 25, async function () {
      for (var i = 0; i < 3; i++) { await T.sleep(2000); document.dispatchEvent(new KeyboardEvent("keydown", { key: " " })); }
    });
    T.ok(r.byType.vigil, "vigil stream recorded");
    T.ok(r.byType.vigil.n >= 3, "events: " + JSON.stringify(r.byType.vigil));
  });

  T.test("divided attention: contacts happen and unreported ones are misses", async function () {
    var r = await live("divided", 40);
    T.ok(r.byType.divided && r.byType.divided.missed >= 1, "missed contacts: " + JSON.stringify(r.byType.divided));
    T.eq(r.byType.divided.ok, 0, "no hits without taps");
  });

  T.test("multi-attention: three streams; pause freezes and explains", async function () {
    var r = await live("multi", 20, async function () {
      await T.sleep(1500);
      document.querySelector('[aria-label="Pause"]').click();
      await T.sleep(4000);
      T.ok(/Shapes:/.test(T.text()) && /Sum:/.test(T.text()), "pause explains the current state");
      await T.click("Resume");
    });
    T.ok(r.byType.sums && r.byType.sums.missed >= 2, "unanswered sums are misses");
    T.ok(r.durationMs === 20000, "duration excludes the pause");
  });
})();
