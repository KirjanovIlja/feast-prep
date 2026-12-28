/* Minimal async test runner that runs inside the built app (headless Chrome).
 * Results are written to <pre id="test-results"> as JSON for tools/test.py. */
(function () {
  "use strict";
  var tests = [];
  var T = (window.T = {});

  T.test = function (name, fn) {
    tests.push({ name: name, fn: fn });
  };

  function fail(msg) {
    throw new Error(msg);
  }
  T.ok = function (v, msg) {
    if (!v) fail(msg || "expected truthy");
  };
  T.eq = function (a, b, msg) {
    var sa = JSON.stringify(a),
      sb = JSON.stringify(b);
    if (sa !== sb) fail((msg ? msg + ": " : "") + "expected " + sb + ", got " + sa);
  };

  T.sleep = function (ms) {
    return new Promise(function (r) {
      setTimeout(r, ms);
    });
  };

  function visible(el) {
    return !!(el.offsetWidth || el.offsetHeight || el.getClientRects().length);
  }

  /** Find a visible, enabled button whose text contains `text`. Modals take priority. */
  T.button = function (text) {
    var scopes = Array.prototype.slice.call(document.querySelectorAll(".overlay:not(.closing)")).reverse();
    scopes.push(document);
    for (var s = 0; s < scopes.length; s++) {
      var btns = scopes[s].querySelectorAll("button");
      for (var i = 0; i < btns.length; i++) {
        var b = btns[i];
        if (!b.disabled && visible(b) && (b.textContent.trim().indexOf(text) >= 0 || b.getAttribute("aria-label") === text)) return b;
      }
      if (scopes[s] !== document && scopes[s].querySelector("button")) {
        // a modal is open: only its buttons are reachable
        return null;
      }
    }
    return null;
  };

  T.click = async function (text, wait) {
    var b = T.button(text);
    if (!b) fail("button not found: «" + text + "» on " + location.hash + " / " + T.phase());
    b.click();
    await T.sleep(wait == null ? 60 : wait);
  };

  T.has = function (text) {
    return !!T.button(text);
  };

  T.text = function () {
    return document.getElementById("app").innerText;
  };

  T.phase = function () {
    return location.hash || "#/";
  };

  T.go = async function (hash) {
    FP.router.clearGuard();
    FP.ui.closeAllModals();
    if (location.hash === hash) FP.router.refresh();
    else location.hash = hash;
    await T.sleep(120);
  };

  /** Click the first enabled player tile (not the "none" tile), optionally filtered. */
  T.pick = async function (filter) {
    var already = document.querySelector(".pick:not(.none)[aria-pressed=true]");
    if (already && (!filter || filter(already.querySelector(".nm").firstChild.textContent))) return already.querySelector(".nm").firstChild.textContent;
    var picks = document.querySelectorAll(".pick:not(.none)");
    for (var i = 0; i < picks.length; i++) {
      if (!picks[i].disabled && (!filter || filter(picks[i].querySelector(".nm").firstChild.textContent))) {
        picks[i].click();
        await T.sleep(40);
        return picks[i].querySelector(".nm").firstChild.textContent;
      }
    }
    fail("no pickable player");
  };

  T.run = async function () {
    var results = [];
    for (var i = 0; i < tests.length; i++) {
      var t = tests[i];
      var started = Date.now();
      try {
        await t.fn();
        results.push({ name: t.name, ok: true });
      } catch (e) {
        results.push({ name: t.name, ok: false, error: String(e && e.message ? e.message : e), at: location.hash + " · " + T.phase(), screen: T.text().replace(/\s+/g, " ").slice(0, 300) });
      }
      FP.router.clearGuard();
      FP.ui.closeAllModals();
      await T.sleep(20);
      results[results.length - 1].ms = Date.now() - started;
    }
    var pre = document.createElement("pre");
    pre.id = "test-results";
    pre.textContent = JSON.stringify(results);
    document.body.appendChild(pre);
  };

  window.addEventListener("error", function (e) {
    (window.__errors = window.__errors || []).push(String(e.message));
  });
})();
