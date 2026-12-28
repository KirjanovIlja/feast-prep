/* Hash router. Works on file:// and keeps Safari's back/forward gestures meaningful.
 * Routes:  #/  #/catalog  #/game/<id>  #/play/<id>  #/settings
 * A "guard" (set by active game screens) may veto leaving the current route, which is
 * how exit confirmation works without relying on beforeunload. */
(function () {
  "use strict";
  var FP = window.FP;

  var routes = [];
  var current = null; // { hash, el }
  var stack = [];
  var guard = null;
  var suppress = false;

  function add(pattern, render) {
    var keys = [];
    var re = new RegExp(
      "^" +
        pattern.replace(/:(\w+)/g, function (_, k) {
          keys.push(k);
          return "([^/]+)";
        }) +
        "$"
    );
    routes.push({ re: re, keys: keys, render: render });
  }

  function parse(hash) {
    var path = (hash || "").replace(/^#/, "") || "/";
    for (var i = 0; i < routes.length; i++) {
      var m = routes[i].re.exec(path);
      if (m) {
        var params = {};
        routes[i].keys.forEach(function (k, j) {
          params[k] = decodeURIComponent(m[j + 1]);
        });
        return { route: routes[i], params: params, path: path };
      }
    }
    return null;
  }

  function render(hash, dir) {
    var match = parse(hash) || parse("#/");
    var app = document.getElementById("app");
    if (current && current.el && current.el._cleanup) {
      try {
        current.el._cleanup();
      } catch (e) {}
    }
    guard = null;
    FP.ui && FP.ui.closeAllModals && FP.ui.closeAllModals();
    var el = match.route.render(match.params) || FP.h("div");
    if (dir === "back") el.classList.add("back");
    if (dir === "none") el.style.animation = "none";
    app.innerHTML = "";
    app.appendChild(el);
    window.scrollTo(0, 0);
    current = { hash: "#" + match.path, el: el };
    if (el._mounted) el._mounted();
  }

  function onHashChange() {
    if (suppress) {
      suppress = false;
      return;
    }
    var next = location.hash || "#/";
    if (current && next === current.hash) return;
    var back = stack.length > 1 && stack[stack.length - 2] === next;
    if (guard) {
      var g = guard;
      // revert the URL while we ask
      suppress = true;
      history.replaceState(null, "", current.hash);
      Promise.resolve(g(next)).then(function (ok) {
        if (ok) {
          guard = null;
          go(next, back ? "back" : "fwd", true);
        }
      });
      return;
    }
    if (back) stack.pop();
    else stack.push(next);
    render(next, back ? "back" : "fwd");
  }

  function go(hash, dir, force) {
    if (!force && guard) {
      var g = guard;
      Promise.resolve(g(hash)).then(function (ok) {
        if (ok) {
          guard = null;
          go(hash, dir, true);
        }
      });
      return;
    }
    if (dir === "back" && stack.length > 1 && stack[stack.length - 2] === hash) {
      stack.pop();
    } else if (dir === "replace") {
      stack[stack.length - 1] = hash;
    } else {
      stack.push(hash);
    }
    suppress = location.hash !== hash;
    if (dir === "replace") history.replaceState(null, "", hash);
    else if (location.hash !== hash) history.pushState(null, "", hash);
    suppress = false;
    render(hash, dir === "back" ? "back" : "fwd");
  }

  FP.router = {
    add: add,
    start: function () {
      window.addEventListener("hashchange", onHashChange);
      window.addEventListener("popstate", function () {
        // pushState navigation does not fire hashchange on back; normalise via popstate
        if ((location.hash || "#/") !== (current && current.hash)) onHashChange();
      });
      var first = location.hash || "#/";
      stack = [first];
      render(first, "fwd");
    },
    go: function (hash) {
      go(hash, "fwd");
    },
    replace: function (hash) {
      go(hash, "replace");
    },
    /** Back to the previous screen in our stack, or to `fallback`. */
    back: function (fallback) {
      var prev = stack.length > 1 ? stack[stack.length - 2] : null;
      var target = prev || fallback || "#/";
      go(target, "back");
    },
    /** Re-render current route (e.g. after a settings change). */
    refresh: function () {
      if (current) {
        var y = window.scrollY;
        render(current.hash, "none");
        window.scrollTo(0, y);
      }
    },
    setGuard: function (fn) {
      guard = fn;
    },
    clearGuard: function () {
      guard = null;
    },
    current: function () {
      return current ? current.hash : "#/";
    },
  };
})();
