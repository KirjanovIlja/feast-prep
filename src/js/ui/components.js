/* Reusable UI components. Each returns a DOM element. */
(function () {
  "use strict";
  var FP = window.FP;
  var h = FP.h;
  var ui = (FP.ui = {});

  /* ---------- Buttons ---------- */
  ui.button = function (label, opts) {
    opts = opts || {};
    var cls = "btn btn-" + (opts.variant || "primary");
    if (opts.size) cls += " btn-" + opts.size;
    if (opts.block) cls += " block";
    if (opts.className) cls += " " + opts.className;
    var b = h(
      "button",
      {
        type: "button",
        class: cls,
        disabled: opts.disabled,
        "aria-label": opts.ariaLabel,
        onClick: function (e) {
          if (opts.sound !== false) FP.feedback(opts.sound || "tap");
          opts.onClick && opts.onClick(e);
        },
      },
      opts.icon && !opts.iconRight ? FP.icon(opts.icon) : null,
      h("span", null, label),
      opts.icon && opts.iconRight ? FP.icon(opts.icon) : null
    );
    return b;
  };

  ui.iconButton = function (icon, label, onClick, plain) {
    return h(
      "button",
      {
        type: "button",
        class: "icon-btn" + (plain ? " plain" : ""),
        "aria-label": label,
        onClick: function (e) {
          FP.feedback("tap");
          onClick && onClick(e);
        },
      },
      FP.icon(icon)
    );
  };

  /* ---------- Top bar (fixed; becomes opaque on scroll) ---------- */
  ui.topbar = function (opts) {
    opts = opts || {};
    var bar = h(
      "header",
      { class: "topbar" + (opts.titleAlways ? " title-always" : "") },
      h("div.topbar-slot", null, opts.left || null),
      h("div.topbar-title", null, opts.title || ""),
      h("div.topbar-slot", null, opts.right || null)
    );
    function onScroll() {
      bar.classList.toggle("scrolled", window.scrollY > (opts.threshold || 8));
    }
    window.addEventListener("scroll", onScroll, { passive: true });
    bar._cleanup = function () {
      window.removeEventListener("scroll", onScroll);
    };
    onScroll();
    return bar;
  };

  ui.backButton = function (fallback) {
    return ui.iconButton("back", "Back", function () {
      FP.router.back(fallback || "#/");
    });
  };

  /** Build a screen root. `parts` = { topbar, footer, className, body: [] } */
  ui.screen = function (opts) {
    var cls = "screen" + (opts.className ? " " + opts.className : "");
    if (!opts.topbar) cls += " no-topbar";
    if (opts.footer) cls += " has-footer";
    var root = h("main", { class: cls }, opts.topbar || null, opts.body, opts.footer ? h("div.footer-bar", null, opts.footer) : null);
    var cleanups = [];
    if (opts.topbar && opts.topbar._cleanup) cleanups.push(opts.topbar._cleanup);
    if (opts.onCleanup) cleanups.push(opts.onCleanup);
    root._cleanup = function () {
      cleanups.forEach(function (f) {
        f();
      });
    };
    root._mounted = opts.onMount || null;
    return root;
  };

  /* ---------- Chips ---------- */
  ui.chip = function (icon, text, onArt) {
    return h("span", { class: "chip" + (onArt ? " on-art" : "") }, icon ? FP.icon(icon) : null, text);
  };

  /* ---------- Toggle ---------- */
  ui.toggle = function (checked, onChange, label) {
    var t = h("button", {
      type: "button",
      class: "toggle",
      role: "switch",
      "aria-checked": checked ? "true" : "false",
      "aria-label": label,
      onClick: function () {
        var v = t.getAttribute("aria-checked") !== "true";
        t.setAttribute("aria-checked", v ? "true" : "false");
        FP.haptic(6);
        onChange(v);
      },
    });
    return t;
  };

  /* ---------- Segmented control ---------- */
  ui.segmented = function (options, value, onChange) {
    var wrap = h("div.segmented", { role: "group" });
    options.forEach(function (o) {
      var b = h(
        "button",
        {
          type: "button",
          "aria-pressed": o.value === value ? "true" : "false",
          onClick: function () {
            Array.prototype.forEach.call(wrap.children, function (c) {
              c.setAttribute("aria-pressed", "false");
            });
            b.setAttribute("aria-pressed", "true");
            FP.feedback("tap", 5);
            onChange(o.value);
          },
        },
        o.label
      );
      wrap.appendChild(b);
    });
    return wrap;
  };

  /* ---------- Stepper ---------- */
  ui.stepper = function (value, min, max, onChange, step) {
    step = step || 1;
    var out = h("output", null, String(value));
    var minus, plus;
    function sync() {
      out.textContent = String(value);
      minus.disabled = value <= min;
      plus.disabled = value >= max;
    }
    minus = h("button", { type: "button", "aria-label": "Less", onClick: function () { set(value - step); } }, FP.icon("minus"));
    plus = h("button", { type: "button", "aria-label": "More", onClick: function () { set(value + step); } }, FP.icon("plus"));
    function set(v) {
      v = FP.clamp(v, min, max);
      if (v === value) return;
      value = v;
      FP.feedback("tap", 5);
      sync();
      onChange(value);
    }
    var el = h("div.stepper", null, minus, out, plus);
    sync();
    el.setValue = function (v) {
      value = v;
      sync();
    };
    return el;
  };

  /* ---------- List rows ---------- */
  ui.list = function (rows, caption) {
    return h("div", null, h("div.list", null, rows), caption ? h("p.list-caption", null, caption) : null);
  };
  ui.row = function (opts) {
    var tag = opts.onClick ? "button" : "div";
    return h(
      tag,
      {
        type: opts.onClick ? "button" : null,
        class: "list-row" + (opts.danger ? " danger" : ""),
        onClick: opts.onClick
          ? function (e) {
              FP.feedback("tap");
              opts.onClick(e);
            }
          : null,
      },
      opts.icon ? h("span.lr-icon", { style: opts.iconColor ? "color:" + opts.iconColor : null }, FP.icon(opts.icon)) : null,
      h("span.lr-body", null, h("div.lr-title", null, opts.title), opts.sub ? h("div.lr-sub", null, opts.sub) : null),
      opts.right || (opts.onClick && opts.chevron !== false ? FP.icon("chevron", "lr-chev") : null)
    );
  };

  /* ---------- Accordion ---------- */
  ui.accordion = function (num, title, bodyHtml, open) {
    var acc = h("div", { class: "acc" + (open ? " open" : "") });
    var head = h(
      "button",
      {
        type: "button",
        class: "acc-head",
        "aria-expanded": open ? "true" : "false",
        onClick: function () {
          var o = !acc.classList.contains("open");
          acc.classList.toggle("open", o);
          head.setAttribute("aria-expanded", o ? "true" : "false");
          FP.feedback("tap", 4);
        },
      },
      h("span.acc-num", null, String(num)),
      h("span", null, title),
      FP.icon("chevron", "acc-chev")
    );
    acc.appendChild(head);
    acc.appendChild(h("div.acc-body", null, h("div", null, h("div.prose", { html: bodyHtml }))));
    return acc;
  };

  ui.note = function (text, icon) {
    return h("div.note", null, FP.icon(icon || "info"), h("div", null, text));
  };

  /* ---------- Modal / confirm ---------- */
  var openModals = [];

  ui.modal = function (build, opts) {
    opts = opts || {};
    return new Promise(function (resolve) {
      var overlay = h("div.overlay", { role: "dialog", "aria-modal": "true" });
      var sheet = h("div.sheet");
      var closed = false;
      function close(result) {
        if (closed) return;
        closed = true;
        overlay.classList.add("closing");
        openModals = openModals.filter(function (m) {
          return m !== api;
        });
        setTimeout(function () {
          overlay.remove();
        }, 160);
        resolve(result);
      }
      var api = { close: close, el: overlay };
      overlay.addEventListener("click", function (e) {
        if (e.target === overlay && opts.dismissable !== false) close(undefined);
      });
      build(sheet, close);
      overlay.appendChild(sheet);
      document.body.appendChild(overlay);
      openModals.push(api);
      var first = sheet.querySelector("[data-autofocus]");
      if (first) setTimeout(function () { first.focus(); }, 50);
    });
  };

  ui.closeAllModals = function () {
    openModals.slice().forEach(function (m) {
      m.close(undefined);
    });
  };

  /**
   * confirm({ title, text, ok, cancel, danger }) → Promise<boolean>
   */
  ui.confirm = function (o) {
    return ui
      .modal(function (sheet, close) {
        sheet.appendChild(h("h2.sheet-title", null, o.title));
        if (o.text) sheet.appendChild(h("p.sheet-text", null, o.text));
        sheet.appendChild(
          h(
            "div.sheet-actions",
            null,
            ui.button(o.ok || "Confirm", {
              variant: o.danger ? "danger" : "primary",
              block: true,
              onClick: function () {
                close(true);
              },
            }),
            ui.button(o.cancel || "Cancel", {
              variant: "ghost",
              block: true,
              onClick: function () {
                close(false);
              },
            })
          )
        );
      })
      .then(function (r) {
        return r === true;
      });
  };

  /** choose({ title, text, options: [{label, value, variant}] }) → Promise<value|undefined> */
  ui.choose = function (o) {
    return ui.modal(function (sheet, close) {
      sheet.appendChild(h("h2.sheet-title", null, o.title));
      if (o.text) sheet.appendChild(h("p.sheet-text", null, o.text));
      sheet.appendChild(
        h(
          "div.sheet-actions",
          null,
          o.options.map(function (opt) {
            return ui.button(opt.label, {
              variant: opt.variant || "secondary",
              block: true,
              onClick: function () {
                close(opt.value);
              },
            });
          }),
          ui.button(o.cancel || "Cancel", { variant: "ghost", block: true, onClick: function () { close(undefined); } })
        )
      );
    });
  };

  /* ---------- Toast ---------- */
  var host = null;
  ui.toast = function (text, ms) {
    if (!host) {
      host = h("div.toast-host", { "aria-live": "polite" });
      document.body.appendChild(host);
    }
    var t = h("div.toast", null, text);
    host.appendChild(t);
    setTimeout(function () {
      t.classList.add("out");
      setTimeout(function () {
        t.remove();
      }, 280);
    }, ms || 2200);
  };

  /* ---------- Section heading ---------- */
  ui.sectionHead = function (title, right) {
    return h("div.section-head", null, h("h2.h2", null, title), right || null);
  };
})();
