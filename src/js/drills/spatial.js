/* Spatial — original drills: fold a cube net, compare line figures, left/right from a
 * figure's own viewpoint. Trains the abilities behind FEAST I spatial tasks; NOT FEAST items.
 */
(function () {
  "use strict";
  var FP = window.FP;
  var h = FP.h;

  function ri(a, b) { return a + Math.floor(Math.random() * (b - a + 1)); }
  function pick(arr) { return arr[Math.floor(Math.random() * arr.length)]; }
  function shuffle(a) {
    a = a.slice();
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }
  function svgBox(viewBox, inner, cls) {
    var s = document.createElement("span");
    s.className = cls || "svgbox";
    s.innerHTML = '<svg viewBox="' + viewBox + '" aria-hidden="true">' + inner + "</svg>";
    return s;
  }

  /* =====================================================================
     1. Fold the cube
     ===================================================================== */
  // All 11 cube nets ("X" = face). Rows go down the screen.
  var NETS = [
    ["X...", "XXXX", "X..."], ["X...", "XXXX", ".X.."], ["X...", "XXXX", "..X."], ["X...", "XXXX", "...X"],
    [".X..", "XXXX", ".X.."], [".X..", "XXXX", "..X."],
    ["XX..", ".XXX", ".X.."], ["XX..", ".XXX", "..X."], ["XX..", ".XXX", "...X"],
    ["XX..", ".XX.", "..XX"],
    ["XXX..", "..XXX"],
  ];
  var CROSS = [4, 5]; // the classic cross-shaped nets, used at level 1

  function neg(v) { return [-v[0], -v[1], -v[2]]; }
  function vkey(v) { return v.join(","); }

  /** Fold a net: returns [{r, c, n}] where n is the outward normal of each face. */
  function fold(net) {
    var cells = [];
    net.forEach(function (row, r) { row.split("").forEach(function (ch, c) { if (ch === "X") cells.push([r, c]); }); });
    var at = {};
    cells.forEach(function (rc) { at[rc[0] + ":" + rc[1]] = true; });
    var out = {};
    var start = cells[0];
    var queue = [{ r: start[0], c: start[1], n: [0, 0, 1], up: [0, 1, 0], right: [1, 0, 0] }];
    out[start[0] + ":" + start[1]] = queue[0];
    while (queue.length) {
      var s = queue.shift();
      var moves = [
        { dr: 0, dc: 1, n: s.right, up: s.up, right: neg(s.n) },
        { dr: 0, dc: -1, n: neg(s.right), up: s.up, right: s.n },
        { dr: -1, dc: 0, n: s.up, up: neg(s.n), right: s.right },
        { dr: 1, dc: 0, n: neg(s.up), up: s.n, right: s.right },
      ];
      moves.forEach(function (m) {
        var k = s.r + m.dr + ":" + (s.c + m.dc);
        if (!at[k] || out[k]) return;
        var t = { r: s.r + m.dr, c: s.c + m.dc, n: m.n, up: m.up, right: m.right };
        out[k] = t;
        queue.push(t);
      });
    }
    return Object.keys(out).map(function (k) { return out[k]; });
  }

  // Face artwork: plain colours or a white face with a symmetric mark (so a face reads the
  // same at any rotation — the drill is about which faces meet, not about turning symbols).
  var FILL = { Y: "#f2b705", G: "#22a55a", B: "#2f6fde", R: "#d62828", W: "#ffffff" };
  var FACESETS = [
    ["Y", "G", "B", "R", "W:circle", "W:plus"],
    ["Y", "G", "B", "W:circle", "W", "W"],
    ["Y", "G", "R", "W:circle", "W:plus", "W"],
  ];
  function faceArt(f) {
    var p = f.split(":");
    var fill = FILL[p[0]];
    var s = '<rect x="0" y="0" width="1" height="1" fill="' + fill + '" stroke="#0b2a55" stroke-width="0.04"/>';
    if (p[1] === "circle") s += '<circle cx=".5" cy=".5" r=".3" fill="#f2b705" stroke="#0b2a55" stroke-width=".03"/>';
    if (p[1] === "plus") s += '<path d="M.5 .2V.8M.2 .5H.8" stroke="#2f6fde" stroke-width=".14"/>';
    return s;
  }
  function faceName(f) {
    var p = f.split(":");
    var col = { Y: "yellow", G: "green", B: "blue", R: "red", W: "white" }[p[0]];
    return p[1] ? col + " with " + p[1] : col;
  }

  // isometric slots: [origin, e1, e2] mapping the unit square onto each visible face
  var SLOTS = {
    top: [[-0.866, -0.5], [0.866, -0.5], [0.866, 0.5]],
    left: [[-0.866, -0.5], [0.866, 0.5], [0, 1]],
    right: [[0, 0], [0.866, -0.5], [0, 1]],
  };
  function cubeMarkup(view) {
    return ["top", "left", "right"]
      .map(function (slot) {
        var m = SLOTS[slot];
        return '<g transform="matrix(' + [m[1][0], m[1][1], m[2][0], m[2][1], m[0][0], m[0][1]].join(" ") + ')">' + faceArt(view[slot]) + "</g>";
      })
      .join("");
  }
  function cubeEl(view, cls) { return svgBox("-1.05 -1.1 2.1 2.2", cubeMarkup(view), "cube " + (cls || "")); }

  function det(a, b, c) {
    return a[0] * (b[1] * c[2] - b[2] * c[1]) - a[1] * (b[0] * c[2] - b[2] * c[0]) + a[2] * (b[0] * c[1] - b[1] * c[0]);
  }
  /** Every corner view (top, right, left) a real cube can show. */
  function validViews(faceByNormal) {
    var res = [];
    [-1, 1].forEach(function (sx) {
      [-1, 1].forEach(function (sy) {
        [-1, 1].forEach(function (sz) {
          var trio = [[sx, 0, 0], [0, sy, 0], [0, 0, sz]];
          [[0, 1, 2], [0, 2, 1], [1, 0, 2], [1, 2, 0], [2, 0, 1], [2, 1, 0]].forEach(function (p) {
            var t = trio[p[0]], r = trio[p[1]], l = trio[p[2]];
            // camera at a corner: top, right, left faces always have det = -1
            if (det(t, r, l) === -1) res.push({ top: faceByNormal[vkey(t)], right: faceByNormal[vkey(r)], left: faceByNormal[vkey(l)] });
          });
        });
      });
    });
    return res;
  }
  function viewKey(v) { return v.top + "/" + v.right + "/" + v.left; }

  function genCube(level) {
    var net = NETS[level === 1 ? pick(CROSS) : ri(0, NETS.length - 1)];
    var cells = fold(net);
    var faces = shuffle(FACESETS[level - 1]);
    var faceByNormal = {};
    cells.forEach(function (c, i) {
      c.face = faces[i];
      faceByNormal[vkey(c.n)] = faces[i];
    });
    var valid = validViews(faceByNormal);
    var validKeys = {};
    valid.forEach(function (v) { validKeys[viewKey(v)] = true; });
    var opposite = {};
    cells.forEach(function (c) { opposite[c.face] = faceByNormal[vkey(neg(c.n))]; });

    var right = pick(valid);
    var nOpt = level === 3 ? 4 : 3;
    var opts = [right];
    var seen = {};
    seen[viewKey(right)] = true;
    for (var t = 0; t < 400 && opts.length < nOpt; t++) {
      var base = pick(valid);
      var cand;
      var kind = ri(0, 2);
      if (kind === 0) cand = { top: base.top, right: base.left, left: base.right }; // mirror image
      else if (kind === 1) {
        cand = { top: base.top, right: base.right, left: base.left };
        var slot = pick(["top", "right", "left"]);
        cand[slot] = opposite[cand[slot]]; // a face that is really on the far side
      } else {
        var f3 = shuffle(faces).slice(0, 3);
        cand = { top: f3[0], right: f3[1], left: f3[2] };
      }
      var k = viewKey(cand);
      if (validKeys[k] || seen[k] || cand.top === cand.left && cand.left === cand.right) continue;
      seen[k] = true;
      opts.push(cand);
    }
    opts = shuffle(opts);
    var rows = net.length, cols = net[0].length;
    var netMarkup = cells
      .map(function (c) { return '<g transform="translate(' + c.c + " " + c.r + ')">' + faceArt(c.face) + "</g>"; })
      .join("");
    return {
      visual: function () { return h("div.vis-net", null, svgBox("-0.1 -0.1 " + (cols + 0.2) + " " + (rows + 0.2), netMarkup, "net")); },
      text: "Which cube can be folded from this net?",
      reviewText: "Fold the net — which cube is possible?",
      kind: "choice",
      options: opts.map(viewKey),
      optionNode: function (o) {
        var p = o.split("/");
        return cubeEl({ top: p[0], right: p[1], left: p[2] }, "opt");
      },
      optionLabel: function (o) {
        var p = o.split("/");
        return "top " + faceName(p[0]) + ", left " + faceName(p[2]) + ", right " + faceName(p[1]);
      },
      answer: viewKey(right),
      display: "top " + faceName(right.top) + ", left " + faceName(right.left) + ", right " + faceName(right.right),
      explain: "Faces that are opposite in the net can never be seen together, and the three faces round a corner keep their order (a mirror image is impossible). The reverse of the net is blank.",
      _check: { validKeys: validKeys },
    };
  }

  /* =====================================================================
     2. Equal or unequal (line figures)
     ===================================================================== */
  var SEGS = (function () {
    var s = [];
    for (var y = 0; y < 3; y++) for (var x = 0; x < 3; x++) {
      if (x < 2) s.push([x, y, x + 1, y]);
      if (y < 2) s.push([x, y, x, y + 1]);
      if (x < 2 && y < 2) { s.push([x, y, x + 1, y + 1]); s.push([x + 1, y, x, y + 1]); }
    }
    return s;
  })();
  function lineFig(set, rot) {
    var paths = set.map(function (i) { var g = SEGS[i]; return "M" + g[0] + " " + g[1] + "L" + g[2] + " " + g[3]; }).join("");
    var tr = rot ? ' transform="rotate(45 1 1)"' : "";
    return '<g' + tr + '><path d="' + paths + '" fill="none" stroke="#0b2a55" stroke-width=".11" stroke-linecap="round" stroke-linejoin="round"/></g>';
  }
  function figBox(set, rot, cls) { return svgBox(rot ? "-0.55 -0.55 3.1 3.1" : "-0.3 -0.3 2.6 2.6", lineFig(set, rot), "linefig " + (cls || "")); }
  function setKey(set) { return set.slice().sort(function (a, b) { return a - b; }).join(","); }

  function randSet(k) { return shuffle(SEGS.map(function (_, i) { return i; })).slice(0, k); }
  function mutate(set) {
    var out = set.slice();
    var free = SEGS.map(function (_, i) { return i; }).filter(function (i) { return out.indexOf(i) < 0; });
    var kind = ri(0, 2);
    if (kind === 0 && free.length) out.push(pick(free)); // one extra line
    else if (kind === 1 && out.length > 3) out.splice(ri(0, out.length - 1), 1); // one line missing
    else { out.splice(ri(0, out.length - 1), 1); out.push(pick(free)); } // one line moved
    return out;
  }

  function genEqual(level) {
    var k = [6, 9, 10][level - 1];
    var rot = level >= 2 && Math.random() < 0.5;
    var tops = [randSet(k)];
    if (level === 3) tops.push(randSet(k));
    var equal = Math.random() < 0.5;
    var src = pick(tops);
    var lower = equal ? src.slice() : mutate(src);
    var isEq = tops.some(function (t) { return setKey(t) === setKey(lower); });
    return {
      visual: function () {
        return h(
          "div.vis-eq",
          null,
          h("div.eq-top", null, tops.map(function (t) { return figBox(t, rot); })),
          h("div.eq-low", null, figBox(lower, rot, "low"))
        );
      },
      text: level === 3 ? "Is the lower figure identical to one on top?" : "Is the lower figure identical?",
      reviewText: "Lower figure vs " + (tops.length > 1 ? "the two on top" : "the figure on top"),
      kind: "choice",
      options: ["eq", "neq"],
      optionLabel: function (o) { return o === "eq" ? "Equal" : "Unequal"; },
      answer: isEq ? "eq" : "neq",
      display: isEq ? "Equal" : "Unequal",
      explain: isEq ? "Every line matches." : "One line is added, missing or moved — scan line by line, not the overall shape.",
    };
  }

  /* =====================================================================
     3. Left or right (from the figure's point of view)
     ===================================================================== */
  var HELD = {
    ball: '<circle r="9" fill="#d62828"/>',
    box: '<rect x="-8" y="-8" width="16" height="16" fill="#2f6fde"/>',
    flag: '<path d="M-2 -12V12M-2 -12L12 -6L-2 0" fill="#f2b705" stroke="#0b2a55" stroke-width="2.5" stroke-linejoin="round"/>',
  };
  var HELD_NAME = { ball: "red ball", box: "blue box", flag: "yellow flag" };
  function person(front, drawnLeft, drawnRight, upside) {
    // body drawn facing the viewer (front) or seen from behind (back)
    var s = "";
    s += '<path d="M-24 4 L-46 -6 M24 4 L46 -6" stroke="#0b2a55" stroke-width="7" stroke-linecap="round"/>';
    s += '<path d="M-14 50 L-12 88 M14 50 L12 88" stroke="#0b2a55" stroke-width="8" stroke-linecap="round"/>';
    s += '<rect x="-24" y="-8" width="48" height="62" rx="12" fill="' + (front ? "#1e5aa8" : "#163f78") + '"/>';
    if (front) s += '<path d="M0 -6 L-6 6 L0 32 L6 6Z" fill="#f2b705"/>';
    else s += '<path d="M-14 6 H14 M-14 18 H14" stroke="#0e2f5c" stroke-width="3"/>';
    s += '<circle cy="-28" r="18" fill="' + (front ? "#f4c9a4" : "#3b2a20") + '"/>';
    if (front) s += '<path d="M-14 -36 Q0 -52 14 -36 Q14 -46 0 -48 Q-14 -46 -14 -36Z" fill="#3b2a20"/><circle cx="-6" cy="-29" r="2.4" fill="#0b2a55"/><circle cx="6" cy="-29" r="2.4" fill="#0b2a55"/><path d="M-6 -19 Q0 -14 6 -19" stroke="#0b2a55" stroke-width="2" fill="none" stroke-linecap="round"/>';
    if (drawnLeft) s += '<g transform="translate(-52 -12)">' + HELD[drawnLeft] + "</g>";
    if (drawnRight) s += '<g transform="translate(52 -12)">' + HELD[drawnRight] + "</g>";
    return '<g transform="' + (upside ? "rotate(180 0 30)" : "") + '">' + s + "</g>";
  }

  function genSide(level) {
    var front = Math.random() < 0.5;
    var upside = level >= 2 && Math.random() < 0.45;
    var objs = shuffle(Object.keys(HELD));
    var empty = level === 3 && Math.random() < 0.3 ? pick(["L", "R"]) : null; // one hand empty
    var inLeftHand = empty === "L" ? null : objs[0];
    var inRightHand = empty === "R" ? null : objs[1];
    // drawn upright first: facing you, its right hand is on your left. The upside-down
    // rotation is applied to the whole drawing, so the hands turn with the body.
    var screenLeft = front ? inRightHand : inLeftHand;
    var screenRight = front ? inLeftHand : inRightHand;
    var askEmpty = empty && Math.random() < 0.5;
    var target = askEmpty ? null : pick([inLeftHand, inRightHand].filter(Boolean));
    var ans = askEmpty ? (empty === "L" ? "left" : "right") : target === inLeftHand ? "left" : "right";
    var how = (front ? "facing you" : "seen from behind") + (upside ? ", upside down" : "");
    return {
      visual: function () { return svgBox("-70 -70 140 180", person(front, screenLeft, screenRight, upside), "person"); },
      text: askEmpty ? "Which of its hands is empty?" : "Which hand holds the " + HELD_NAME[target] + "?",
      reviewText: (askEmpty ? "Empty hand" : HELD_NAME[target]) + " — figure " + how,
      kind: "choice",
      options: ["left", "right"],
      optionLabel: function (o) { return o === "left" ? "Left" : "Right"; },
      answer: ans,
      display: ans === "left" ? "Left" : "Right",
      explain: "The figure is " + how + ". " + (front ? "Facing you, its right is on your left" : "From behind, its right is on your right") + (upside ? " — then upside down swaps it again." : "."),
    };
  }

  var GEN = { cube: genCube, equal: genEqual, side: genSide };
  var TYPES = [
    { id: "cube", label: "Fold the cube", desc: "Which folded cube can be made from the net? Opposite faces never meet; mirror images are impossible. The back of the net is blank." },
    { id: "equal", label: "Equal or unequal", desc: "Is the lower line figure exactly the same? One added, missing or moved line makes it unequal." },
    { id: "side", label: "Left or right", desc: "Which hand — from the figure's own point of view? It may face you, turn away or be upside down." },
  ];

  FP.spatial = { NETS: NETS, fold: fold, validViews: validViews, viewKey: viewKey, GEN: GEN, SEGS: SEGS, setKey: setKey };

  FP.engine.register({
    id: "spatial",
    code: "SPA",
    name: "Spatial",
    sub: "Fold cubes, equal figures, left–right",
    color: "#7b4bc4",
    intro: "Turn things round in your head: fold a net into a cube, spot a single changed line, take another's point of view.",
    types: TYPES,
    defaults: { types: TYPES.map(function (t) { return t.id; }), level: 1, mode: "count", length: 20, answer: "choice" },
    answerModes: false,
    generate: function (cfg) {
      var type = pick(cfg.types);
      var q = GEN[type](cfg.level);
      q.type = type;
      return q;
    },
  });
})();
