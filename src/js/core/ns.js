/* Global namespace + tiny DOM helper.
 * Every source file is a classic script that registers itself into window.FP,
 * so the dev entry works from file:// and the build can concatenate files as-is. */
(function () {
  "use strict";
  var FP = (window.FP = window.FP || {});
  FP.VERSION = "0.2.0";

  /**
   * h("div.card.pad", { onClick, attrs }, child, [children], "text")
   * - selector shorthand: tag#id.class.class
   * - props: on* → listeners, class/className, style (string|object), html (innerHTML,
   *   trusted static SVG only), dataset, any other key → attribute (false/null skipped)
   */
  function h(sel, props) {
    var m = /^([a-z0-9-]+)?(?:#([\w-]+))?((?:\.[\w-]+)*)$/i.exec(sel) || [];
    var el = document.createElement(m[1] || "div");
    if (m[2]) el.id = m[2];
    if (m[3]) el.className = m[3].slice(1).split(".").join(" ");
    var start = 1;
    if (props && typeof props === "object" && !Array.isArray(props) && !(props instanceof Node)) {
      start = 2;
      for (var k in props) {
        var v = props[k];
        if (v == null || v === false) continue;
        if (k.slice(0, 2) === "on" && typeof v === "function") {
          el.addEventListener(k.slice(2).toLowerCase(), v);
        } else if (k === "class" || k === "className") {
          el.className = (el.className ? el.className + " " : "") + v;
        } else if (k === "style") {
          if (typeof v === "string") el.style.cssText = v;
          else for (var s in v) el.style.setProperty(s, v[s]);
        } else if (k === "html") {
          el.innerHTML = v;
        } else if (k === "dataset") {
          for (var d in v) el.dataset[d] = v[d];
        } else if (k === "value") {
          el.value = v;
        } else {
          el.setAttribute(k, v === true ? "" : v);
        }
      }
    }
    for (var i = start; i < arguments.length; i++) append(el, arguments[i]);
    return el;
  }

  function append(el, c) {
    if (c == null || c === false) return;
    if (Array.isArray(c)) {
      for (var i = 0; i < c.length; i++) append(el, c[i]);
    } else if (c instanceof Node) {
      el.appendChild(c);
    } else {
      el.appendChild(document.createTextNode(String(c)));
    }
  }

  FP.h = h;

  /** Parse a trusted static SVG string into an element. */
  FP.svg = function (str, cls) {
    var wrap = document.createElement("span");
    wrap.innerHTML = str.trim();
    var el = wrap.firstChild;
    if (cls) el.setAttribute("class", cls);
    return el;
  };

  FP.clamp = function (v, a, b) {
    return Math.max(a, Math.min(b, v));
  };

  FP.uid = function () {
    return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  };

  FP.clone = function (o) {
    return o == null ? o : JSON.parse(JSON.stringify(o));
  };

  /** English plural: plural(5, ["task", "tasks"]) → "tasks" */
  FP.plural = function (n, forms) {
    return Math.abs(n) === 1 ? forms[0] : forms[1];
  };

  FP.fmtTime = function (sec) {
    sec = Math.max(0, Math.ceil(sec));
    var m = Math.floor(sec / 60);
    var s = sec % 60;
    return m + ":" + (s < 10 ? "0" : "") + s;
  };

  FP.relTime = function (ts) {
    var d = (Date.now() - ts) / 1000;
    if (d < 60) return "just now";
    if (d < 3600) return Math.floor(d / 60) + " min ago";
    if (d < 86400) return Math.floor(d / 3600) + " h ago";
    var days = Math.floor(d / 86400);
    return days === 1 ? "yesterday" : days + " days ago";
  };

  FP.haptic = function (ms) {
    try {
      if (navigator.vibrate) navigator.vibrate(ms || 10);
    } catch (e) {}
  };
})();
