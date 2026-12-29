/* Radar — original drills: spot conflicts, estimate distances and directions on a radar
 * grid, decide priority and route. Trains the abilities behind FEAST attention/radar tasks;
 * NOT FEAST items. The priority/route rules are this app's own and are shown in the drill.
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
  function svgEl(viewBox, inner, cls) {
    var s = document.createElement("div");
    s.className = cls || "svgbox";
    s.innerHTML = '<svg viewBox="' + viewBox + '" aria-hidden="true">' + inner + "</svg>";
    return s;
  }
  var COMPASS = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"];
  var COMPASS_LONG = ["north", "north-east", "east", "south-east", "south", "south-west", "west", "north-west"];

  /* =====================================================================
     1. Spot the conflict
     ===================================================================== */
  // 8 directions as lattice steps; index 0 = east, counter-clockwise on screen (y grows down)
  var DIRS = [[1, 0], [1, -1], [0, -1], [-1, -1], [-1, 0], [-1, 1], [0, 1], [1, 1]];
  var COLS = 7, ROWS = 6;
  var AXES = [
    { id: "h", label: "horizontal", dirs: [0, 4] },
    { id: "v", label: "vertical", dirs: [2, 6] },
    { id: "d", label: "diagonal", dirs: [1, 3, 5, 7] },
  ];
  function axesFor(level) { return AXES.slice(0, level); }

  /** All conflicts: pairs pointing straight at each other along an allowed axis, nothing between. */
  function findConflicts(tris, axes) {
    var at = {};
    tris.forEach(function (t, i) { at[t.x + ":" + t.y] = i; });
    var allowed = {};
    axes.forEach(function (a) { a.dirs.forEach(function (d) { allowed[d] = true; }); });
    var out = [];
    tris.forEach(function (a, i) {
      if (!allowed[a.d]) return;
      var st = DIRS[a.d];
      var x = a.x + st[0], y = a.y + st[1];
      while (x >= 0 && y >= 0 && x < COLS && y < ROWS) {
        var j = at[x + ":" + y];
        if (j !== undefined) {
          if (tris[j].d === (a.d + 4) % 8 && i < j) out.push([i, j]);
          break; // the first triangle on the line blocks anything behind it
        }
        x += st[0];
        y += st[1];
      }
    });
    return out;
  }

  function conflictField(level) {
    var n = [10, 13, 16][level - 1];
    var axes = axesFor(level);
    var want = Math.random() < 0.5;
    for (var attempt = 0; attempt < 200; attempt++) {
      var cells = shuffle(Array.apply(null, Array(COLS * ROWS)).map(function (_, i) { return i; })).slice(0, n);
      var tris = cells.map(function (c) { return { x: c % COLS, y: Math.floor(c / COLS), d: ri(0, 7) }; });
      if (want) {
        // force one conflict on an allowed axis
        var a = pick(tris), ax = pick(axes), d = pick(ax.dirs), st = DIRS[d];
        var x = a.x + st[0], y = a.y + st[1], b = null;
        while (x >= 0 && y >= 0 && x < COLS && y < ROWS) {
          b = tris.filter(function (t) { return t.x === x && t.y === y; })[0];
          if (b) break;
          x += st[0];
          y += st[1];
        }
        if (!b) continue;
        a.d = d;
        b.d = (d + 4) % 8;
      } else {
        for (var k = 0; k < 30 && findConflicts(tris, axes).length; k++) {
          findConflicts(tris, axes).forEach(function (p) { tris[p[0]].d = ri(0, 7); });
        }
      }
      var cf = findConflicts(tris, axes);
      if (want ? cf.length === 1 : cf.length === 0) return { tris: tris, conflicts: cf, axes: axes };
    }
    return conflictField(level);
  }

  var CELL = 48;
  function triMarkup(t, hot) {
    var cx = t.x * CELL + CELL / 2, cy = t.y * CELL + CELL / 2;
    var ang = (-t.d * 45).toFixed(0); // our d=0 points east; y-down screen → negative rotation
    return '<path d="M11 0L-8 -7L-8 7Z" transform="translate(' + cx + " " + cy + ") rotate(" + ang + ')" fill="' + (hot ? "#f26b1d" : "#2f6fde") + '"/>';
  }
  function fieldEl(f, showConflict) {
    var hot = {};
    var lines = "";
    if (showConflict) f.conflicts.forEach(function (p) {
      hot[p[0]] = hot[p[1]] = true;
      var a = f.tris[p[0]], b = f.tris[p[1]];
      lines += '<path d="M' + (a.x * CELL + CELL / 2) + " " + (a.y * CELL + CELL / 2) + "L" + (b.x * CELL + CELL / 2) + " " + (b.y * CELL + CELL / 2) + '" stroke="#f26b1d" stroke-width="2" stroke-dasharray="5 4"/>';
    });
    var body = lines + f.tris.map(function (t, i) { return triMarkup(t, hot[i]); }).join("");
    return svgEl("0 0 " + COLS * CELL + " " + ROWS * CELL, '<rect width="100%" height="100%" fill="#fff"/>' + body, "vis-field radar-light");
  }

  function genConflict(level) {
    var f = conflictField(level);
    var has = f.conflicts.length > 0;
    var axesText = f.axes.map(function (a) { return a.label; }).join(", ").replace(/, ([^,]*)$/, " or $1");
    return {
      visual: function () { return fieldEl(f, false); },
      reveal: function () { return fieldEl(f, true); },
      text: "Any conflict? (" + axesText + ")",
      reviewText: "Conflict check, " + axesText + " — " + f.tris.length + " aircraft",
      kind: "choice",
      options: ["yes", "no"],
      optionLabel: function (o) { return o === "yes" ? "Conflict" : "No conflict"; },
      answer: has ? "yes" : "no",
      display: has ? "Conflict" : "No conflict",
      explain: has
        ? "Two triangles point straight at each other with nothing between them (marked orange)."
        : "No pair points straight at each other along a " + axesText + " line with a clear path. Triangles that merely look close, are off-axis or are blocked don't count.",
    };
  }

  /* =====================================================================
     2. Distances & directions on a radar grid
     ===================================================================== */
  var NM = 25; // 5 × 5 cells of 5 NM
  var PX = 12; // px per NM in the drawing
  var PHON = ["Alfa", "Bravo", "Delta", "Echo", "Foxtrot", "Hotel", "India", "Lima", "Mike", "Oscar", "Papa", "Romeo", "Sierra", "Tango", "Uniform", "Whiskey", "Yankee", "Zulu"];
  function callsign() {
    var L = "ABCDEFGHJKLMNPRSTUVWXYZ";
    return L[ri(0, L.length - 1)] + L[ri(0, L.length - 1)] + ri(100, 989);
  }
  function dist(a, b) { return Math.sqrt((a.x - b.x) * (a.x - b.x) + (a.y - b.y) * (a.y - b.y)); }
  /** Compass bearing from a to b in degrees (0 = north; map y grows south). */
  function bearing(a, b) { return ((Math.atan2(b.x - a.x, a.y - b.y) * 180) / Math.PI + 360) % 360; }
  function square(p) { return "ABCDE"[Math.min(4, Math.floor(p.x / 5))] + (Math.min(4, Math.floor(p.y / 5)) + 1); }

  function newMap(level) {
    var nb = level === 1 ? 3 : 4, na = level === 1 ? 3 : 4;
    var pts = [];
    function place() {
      for (var t = 0; t < 200; t++) {
        var p = { x: ri(1, NM - 1), y: ri(1, NM - 1) };
        if (pts.every(function (q) { return dist(p, q) >= 4; })) return p;
      }
      return { x: ri(1, NM - 1), y: ri(1, NM - 1) };
    }
    var names = shuffle(PHON);
    var objs = [];
    for (var i = 0; i < nb; i++) { var p = place(); pts.push(p); objs.push({ kind: "beacon", name: names[i], x: p.x, y: p.y }); }
    for (var j = 0; j < na; j++) { var q = place(); pts.push(q); objs.push({ kind: "aircraft", name: callsign(), x: q.x, y: q.y, hdg: ri(0, 35) * 10 }); }
    return objs;
  }
  function mapMarkup(objs, hi) {
    var W = NM * PX;
    var g = '<rect width="' + W + '" height="' + W + '" rx="6" fill="#0d2748"/>';
    for (var i = 1; i < 5; i++) {
      g += '<path d="M' + i * 5 * PX + " 0V" + W + "M0 " + i * 5 * PX + "H" + W + '" stroke="#3f6aa8" stroke-width="1" stroke-dasharray="5 5"/>';
    }
    var labels = "";
    for (var k = 0; k < 5; k++) {
      labels += '<text x="' + (k * 5 + 2.5) * PX + '" y="-6" text-anchor="middle" font-size="12" fill="#4a5b73">' + "ABCDE"[k] + "</text>";
      labels += '<text x="-8" y="' + ((k * 5 + 2.5) * PX + 4) + '" text-anchor="middle" font-size="12" fill="#4a5b73">' + (k + 1) + "</text>";
    }
    // scale bar: one cell = 5 NM
    labels += '<path d="M' + 20 * PX + " " + (W + 10) + "H" + W + '" stroke="#4a5b73" stroke-width="1.5"/><text x="' + 22.5 * PX + '" y="' + (W + 24) + '" text-anchor="middle" font-size="11" fill="#4a5b73">5 NM</text>';
    var o = objs
      .map(function (b, i) {
        var x = b.x * PX, y = b.y * PX;
        var col = hi && hi.indexOf(i) >= 0 ? "#ffc72c" : null;
        if (b.kind === "beacon") {
          return '<path d="M' + x + " " + (y - 7) + "L" + (x + 7) + " " + (y + 6) + "L" + (x - 7) + " " + (y + 6) + 'Z" fill="' + (col || "#8fd3ff") + '"/><text x="' + x + '" y="' + (y - 11) + '" text-anchor="middle" font-size="14" fill="' + (col || "#8fd3ff") + '">' + b.name + "</text>";
        }
        var a = (b.hdg * Math.PI) / 180;
        return '<path d="M' + x + " " + y + "L" + (x + 16 * Math.sin(a)).toFixed(1) + " " + (y - 16 * Math.cos(a)).toFixed(1) + '" stroke="' + (col || "#6ee07a") + '" stroke-width="2"/><rect x="' + (x - 5) + '" y="' + (y - 5) + '" width="10" height="10" fill="' + (col || "#6ee07a") + '"/><text x="' + x + '" y="' + (y + 20) + '" text-anchor="middle" font-size="13" fill="' + (col || "#6ee07a") + '">' + b.name + "</text>";
      })
      .join("");
    return '<g transform="translate(18 18)">' + g + o + "</g>" + '<g transform="translate(18 18)">' + labels + "</g>";
  }
  function mapEl(objs, hi) { var W = NM * PX + 36; return svgEl("0 0 " + W + " " + (W + 14), mapMarkup(objs, hi), "vis-map"); }

  function mapQuestion(objs, level, used) {
    var kinds = level === 1 ? ["dist", "dir", "square"] : ["dist", "dir", "square", "closest"];
    for (var t = 0; t < 300; t++) {
      var kind = pick(kinds);
      var a = ri(0, objs.length - 1), b = ri(0, objs.length - 1);
      if (a === b) continue;
      var A = objs[a], B = objs[b];
      if (kind === "dist") {
        var d = dist(A, B);
        var r5 = Math.round(d / 5) * 5;
        if (r5 < 5 || Math.abs(d - r5) > 1) continue;
        var step = level === 1 ? 10 : 5;
        var opts = shuffle([r5, r5 + step, r5 - step, r5 + 2 * step, r5 - 2 * step].filter(function (v) { return v > 0; })).slice(0, 3);
        if (opts.indexOf(r5) < 0) opts[0] = r5;
        return { key: kind + a + b, hi: [a, b], text: "Distance " + A.name + " → " + B.name + "?", options: shuffle(opts).map(String), answer: String(r5), optionLabel: function (o) { return o + " NM"; }, display: r5 + " NM", explain: "About " + d.toFixed(1) + " NM — one grid square is 5 NM across." };
      }
      if (kind === "dir") {
        var br = bearing(A, B);
        var sector = Math.round(br / 45) % 8;
        if (Math.abs(((br - sector * 45 + 540) % 360) - 180) > 12) continue; // only clear-cut directions
        var dOpts = shuffle([sector, (sector + 1) % 8, (sector + 7) % 8, (sector + 4) % 8]);
        return { key: kind + a + b, hi: [a, b], text: B.name + " is … of " + A.name + "?", options: dOpts.map(function (s) { return COMPASS[s]; }), answer: COMPASS[sector], optionLabel: function (o) { return COMPASS_LONG[COMPASS.indexOf(o)]; }, display: COMPASS_LONG[sector], explain: "Bearing from " + A.name + " to " + B.name + " ≈ " + Math.round(br) + "° (north is up)." };
      }
      if (kind === "square") {
        var fx = A.x % 5, fy = A.y % 5;
        if (fx < 0.8 || fx > 4.2 || fy < 0.8 || fy > 4.2) continue; // too close to a grid line
        var sq = square(A);
        var c = "ABCDE".indexOf(sq[0]), r = Number(sq[1]);
        var cands = [[c + 1, r], [c - 1, r], [c, r + 1], [c, r - 1], [c + 1, r + 1], [c - 1, r - 1]].filter(function (p) { return p[0] >= 0 && p[0] < 5 && p[1] >= 1 && p[1] <= 5; }).map(function (p) { return "ABCDE"[p[0]] + p[1]; });
        return { key: kind + a, hi: [a], text: "Which square is " + A.name + " in?", options: shuffle([sq].concat(shuffle(cands).slice(0, 3))), answer: sq, display: sq, explain: A.name + " is in column " + sq[0] + ", row " + sq[1] + "." };
      }
      if (kind === "closest") {
        var others = objs.map(function (o, i) { return { i: i, d: dist(A, o) }; }).filter(function (x) { return x.i !== a; }).sort(function (p, q) { return p.d - q.d; });
        if (others[1].d - others[0].d < 2.5) continue; // must be clearly closest
        var four = shuffle(others.slice(0, 4));
        return { key: kind + a, hi: [a], text: "What is closest to " + A.name + "?", options: four.map(function (x) { return objs[x.i].name; }), answer: objs[others[0].i].name, display: objs[others[0].i].name, explain: objs[others[0].i].name + " at about " + others[0].d.toFixed(0) + " NM; next is " + objs[others[1].i].name + " at " + others[1].d.toFixed(0) + " NM." };
      }
    }
    return null;
  }

  function genMap(level, ctx) {
    if (!ctx.map || ctx.left <= 0) {
      ctx.map = newMap(level);
      ctx.left = 3; // three questions per picture
      ctx.used = {};
    }
    var mq = null;
    for (var t = 0; t < 20 && !mq; t++) {
      mq = mapQuestion(ctx.map, level, ctx.used);
      if (mq && ctx.used[mq.key]) mq = null;
    }
    if (!mq) {
      ctx.map = null;
      return genMap(level, ctx);
    }
    ctx.used[mq.key] = true;
    ctx.left--;
    var objs = ctx.map;
    return {
      visual: function () { return mapEl(objs); },
      reveal: function () { return mapEl(objs, mq.hi); },
      text: mq.text,
      reviewText: mq.text,
      kind: "choice",
      options: mq.options,
      optionLabel: mq.optionLabel,
      answer: mq.answer,
      display: mq.display,
      explain: mq.explain,
    };
  }

  /* =====================================================================
     3. Priority & route (this app's own rules)
     ===================================================================== */
  var RULES = [
    "Each aircraft flies to X along the airways (lines), using the route with the fewest legs.",
    "Priority: fewer legs to X goes first. Same number of legs → the lower flight level goes first.",
  ];
  var LETTERS = "PQRSTUVWY";

  function newNet() {
    // 9 nodes on a jittered 3×3 lattice; X is the centre
    var nodes = [];
    for (var r = 0; r < 3; r++) for (var c = 0; c < 3; c++) {
      nodes.push({ x: 50 + c * 110 + ri(-18, 18), y: 50 + r * 100 + ri(-14, 14) });
    }
    var letters = shuffle(LETTERS.split(""));
    nodes.forEach(function (n, i) { n.name = i === 4 ? "X" : letters.pop(); });
    // candidate airways: lattice neighbours and diagonals; keep a random connected subset
    var cand = [];
    for (var i = 0; i < 9; i++) for (var j = i + 1; j < 9; j++) {
      var dx = Math.abs((i % 3) - (j % 3)), dy = Math.abs(Math.floor(i / 3) - Math.floor(j / 3));
      if (dx <= 1 && dy <= 1) cand.push([i, j]);
    }
    for (var t = 0; t < 100; t++) {
      var edges = cand.filter(function () { return Math.random() < 0.45; });
      if (connected(9, edges)) return { nodes: nodes, edges: edges };
    }
    return newNet();
  }
  function adj(n, edges) {
    var a = [];
    for (var i = 0; i < n; i++) a.push([]);
    edges.forEach(function (e) { a[e[0]].push(e[1]); a[e[1]].push(e[0]); });
    return a;
  }
  function connected(n, edges) {
    var a = adj(n, edges), seen = [0], q = [0];
    while (q.length) a[q.shift()].forEach(function (k) { if (seen.indexOf(k) < 0) { seen.push(k); q.push(k); } });
    return seen.length === n;
  }
  /** Shortest routes (lists of nodes after the start, ending at target). */
  function shortestRoutes(a, from, to) {
    var dist = {}, ways = {};
    dist[from] = 0;
    var q = [from];
    var paths = {};
    paths[from] = [[]];
    while (q.length) {
      var u = q.shift();
      a[u].forEach(function (v) {
        if (dist[v] === undefined) {
          dist[v] = dist[u] + 1;
          paths[v] = [];
          q.push(v);
        }
        if (dist[v] === dist[u] + 1) paths[u].forEach(function (p) { paths[v].push(p.concat([v])); });
      });
    }
    return paths[to] || [];
  }

  function genRoute(level) {
    for (var attempt = 0; attempt < 300; attempt++) {
      var net = newNet();
      var a = adj(9, net.edges);
      var nAc = level === 3 ? 3 : 2;
      var starts = shuffle([0, 1, 2, 3, 5, 6, 7, 8]).slice(0, nAc);
      var acs = starts.map(function (s) { return { start: s, id: String(ri(10, 99)), fl: ri(20, 39) * 10, routes: shortestRoutes(a, s, 4) }; });
      if (acs.some(function (x) { return x.routes.length !== 1; })) continue; // unambiguous routes only
      if (acs.some(function (x, i) { return acs.some(function (y, j) { return i !== j && (y.id === x.id || y.fl === x.fl); }); })) continue;
      var legs = acs.map(function (x) { return x.routes[0].length; });
      var minL = Math.min.apply(null, legs);
      var tied = acs.filter(function (x) { return x.routes[0].length === minL; });
      // level 1: legs decide; level 2+: sometimes a tie decided by flight level
      if (level === 1 && tied.length > 1) continue;
      if (level >= 2 && Math.random() < 0.5 && tied.length < 2) continue;
      var win = tied.sort(function (p, q) { return p.fl - q.fl; })[0];
      var routeName = function (r) { return r.map(function (k) { return net.nodes[k].name; }).join(" → "); };
      var right = win.id + "|" + routeName(win.routes[0]);
      var opts = [right];
      acs.forEach(function (x) { if (x !== win) opts.push(x.id + "|" + routeName(x.routes[0])); });
      // the winner with a longer or impossible route
      var longer = [];
      a[win.start].forEach(function (n1) {
        shortestRoutes(a, n1, 4).forEach(function (r) { if (r.length + 1 > win.routes[0].length && n1 !== 4 && r.indexOf(win.start) < 0) longer.push([n1].concat(r)); });
      });
      if (longer.length) opts.push(win.id + "|" + routeName(pick(longer)));
      var direct = win.id + "|X";
      if (win.routes[0].length > 1 && opts.indexOf(direct) < 0) opts.push(direct);
      opts = opts.filter(function (o, i) { return opts.indexOf(o) === i; }).slice(0, 4);
      if (opts.length < 3) continue;
      var others = acs.filter(function (x) { return x !== win; });
      return {
        net: net,
        acs: acs,
        options: shuffle(opts),
        answer: right,
        explain:
          acs.map(function (x) { return x.id + " (FL" + x.fl + "): " + x.routes[0].length + " leg" + (x.routes[0].length > 1 ? "s" : ""); }).join(" · ") +
          (tied.length > 1 ? " — tie, lower level goes first." : " — fewest legs goes first."),
        others: others,
      };
    }
    return null;
  }

  function routeMarkup(p) {
    var n = p.net.nodes;
    var s = '<rect width="380" height="320" rx="6" fill="#0d2748"/>';
    p.net.edges.forEach(function (e) {
      s += '<path d="M' + n[e[0]].x + " " + n[e[0]].y + "L" + n[e[1]].x + " " + n[e[1]].y + '" stroke="#3f6aa8" stroke-width="2"/>';
    });
    n.forEach(function (b) {
      if (b.name === "X") {
        s += '<rect x="' + (b.x - 4) + '" y="' + (b.y - 16) + '" width="8" height="32" fill="#c8d2e0" transform="rotate(35 ' + b.x + " " + b.y + ')"/><text x="' + (b.x + 12) + '" y="' + (b.y - 10) + '" font-size="18" font-weight="700" fill="#ffc72c">X</text>';
      } else {
        s += '<path d="M' + b.x + " " + (b.y - 7) + "L" + (b.x + 7) + " " + (b.y + 6) + "L" + (b.x - 7) + " " + (b.y + 6) + 'Z" fill="#8fd3ff"/><text x="' + (b.x - 12) + '" y="' + (b.y - 8) + '" font-size="16" font-weight="700" text-anchor="end" fill="#8fd3ff">' + b.name + "</text>";
      }
    });
    p.acs.forEach(function (ac) {
      var b = n[ac.start];
      var x = b.x + 12, y = b.y + 10;
      s += '<g transform="translate(' + x + " " + y + ')"><path d="M0 -8L2 -2L9 1V3L2 1L1 6L4 8V9L0 8L-4 9V8L-1 6L-2 1L-9 3V1L-2 -2Z" fill="#6ee07a"/><text x="12" y="-1" font-size="15" font-weight="700" fill="#6ee07a">' + ac.id + '</text><text x="12" y="13" font-size="15" fill="#6ee07a">' + ac.fl + "</text></g>";
    });
    return s;
  }

  function genRouteQ(level) {
    var p = null;
    while (!p) p = genRoute(level);
    var label = function (o) { var q = o.split("|"); return q[0] + " via " + q[1]; };
    return {
      banner: h("div.rule-panel", null, h("div.rule-head", null, h("span", null, "Rules"), h("small", null, "this app's own")), RULES.map(function (r, i) { return h("div.rule-row", null, h("b", null, String(i + 1)), r); })),
      visual: function () { return svgEl("0 0 380 320", routeMarkup(p), "vis-map route"); },
      text: "Which aircraft goes first, and by which route?",
      reviewText: "Priority & route — " + p.acs.map(function (x) { return x.id + " FL" + x.fl; }).join(", "),
      kind: "choice",
      options: p.options,
      optionLabel: label,
      optionNode: function (o) { var q = o.split("|"); return h("span.route-opt", null, h("b", null, q[0]), h("span", null, q[1])); },
      answer: p.answer,
      display: label(p.answer),
      explain: p.explain,
    };
  }

  /* =====================================================================
     4. Landing sequence (rules as a precedence stack; this app's own rules)
     ===================================================================== */
  var PRIMARY = [
    { id: "pts", text: "Fewest checkpoints to the runway lands first", key: function (a) { return a.pts; } },
    { id: "fast", text: "Faster aircraft land first", key: function (a) { return -a.spd; } },
  ];
  var TIEBREAK = [
    { id: "fast", text: "Tie → the faster one first", key: function (a) { return -a.spd; } },
    { id: "slow", text: "Tie → the slower one first", key: function (a) { return a.spd; } },
    { id: "pts", text: "Tie → fewer checkpoints first", key: function (a) { return a.pts; } },
  ];
  function newLandingRules(level) {
    var primary = pick(PRIMARY);
    var tb = pick(TIEBREAK.filter(function (t) { return t.id !== primary.id && !(primary.id === "fast" && t.id === "slow"); }));
    var r = { primary: primary, tie: tb, minSpd: null, emergency: false };
    if (level >= 2) r.minSpd = pick([180, 200, 220]);
    if (level >= 3) r.emergency = true;
    return r;
  }
  function landingRuleRows(r) {
    var rows = [];
    if (r.minSpd) rows.push("Slower than " + r.minSpd + " kt → cannot land");
    if (r.emergency) rows.push("EMERGENCY lands before everyone");
    rows.push(r.primary.text);
    rows.push(r.tie.text);
    return rows;
  }
  function landingOrder(r, acs) {
    var able = acs.filter(function (a) { return !r.minSpd || a.spd >= r.minSpd; });
    return able.slice().sort(function (a, b) {
      if (r.emergency && a.emg !== b.emg) return a.emg ? -1 : 1;
      var d = r.primary.key(a) - r.primary.key(b);
      if (d) return d;
      return r.tie.key(a) - r.tie.key(b);
    });
  }
  function orderIsStrict(r, order) {
    for (var i = 1; i < order.length; i++) {
      var a = order[i - 1], b = order[i];
      if ((!r.emergency || a.emg === b.emg) && r.primary.key(a) === r.primary.key(b) && r.tie.key(a) === r.tie.key(b)) return false;
    }
    return true;
  }
  var TRACKS = [[-165, -12], [-120, -140], [0, -175], [120, -140], [165, -12]];
  function cpF(c) { return 0.2 + 0.18 * c; } // checkpoint c sits at this fraction of the track

  function genLanding(level, ctx) {
    var fresh = false;
    if (!ctx.rules || ctx.left <= 0) {
      ctx.rules = newLandingRules(level);
      ctx.left = 4;
      fresh = true;
    }
    ctx.left--;
    var r = ctx.rules;
    for (var attempt = 0; attempt < 400; attempt++) {
      var n = [3, 4, 5][level - 1];
      var tracks = shuffle([0, 1, 2, 3, 4]).slice(0, n);
      var acs = tracks.map(function (t) {
        return { id: "ABCDEFGHJKLMNPRSTUVWXYZ"[ri(0, 22)] + "ABCDEFGHJKLMNPRSTUVWXYZ"[ri(0, 22)] + ri(10, 99), track: t, pts: ri(1, 4), spd: ri(14, 30) * 10, emg: false };
      });
      if (r.emergency && Math.random() < 0.7) pick(acs).emg = true;
      if (r.minSpd && Math.random() < 0.7) pick(acs).spd = r.minSpd - ri(1, 6) * 10;
      if (acs.some(function (a, i) { return acs.some(function (b, j) { return i !== j && a.id === b.id; }); })) continue;
      var order = landingOrder(r, acs);
      if (order.length < 2 || !orderIsStrict(r, order)) continue;
      // make the tie-break matter sometimes
      var usesTie = order.some(function (a, i) { return i && r.primary.key(order[i - 1]) === r.primary.key(a); });
      if (level >= 2 && !usesTie && Math.random() < 0.5) continue;
      var qk = level === 1 ? "first" : level === 2 ? pick(["first", "second", "last"]) : pick(["second", "order", "order"]);
      var ans, opts, text;
      if (qk === "order") {
        ans = order.map(function (a) { return a.id; }).join(" → ");
        var alt = [];
        for (var k = 0; k < 30 && alt.length < 3; k++) {
          var sh = shuffle(order).map(function (a) { return a.id; }).join(" → ");
          if (sh !== ans && alt.indexOf(sh) < 0) alt.push(sh);
        }
        // a classic trap: including an aircraft that cannot land
        var blocked = acs.filter(function (a) { return order.indexOf(a) < 0; });
        if (blocked.length && alt.length) alt[0] = order.slice(0, -1).concat([blocked[0]]).map(function (a) { return a.id; }).join(" → ");
        alt = alt.filter(function (x, i) { return x !== ans && alt.indexOf(x) === i; });
        if (alt.length < 2) continue;
        opts = shuffle([ans].concat(alt));
        text = "Landing order?";
      } else {
        var target = qk === "first" ? order[0] : qk === "second" ? order[1] : order[order.length - 1];
        ans = target.id;
        opts = shuffle(acs.map(function (a) { return a.id; })).slice(0, 4);
        if (opts.indexOf(ans) < 0) opts[0] = ans;
        opts = shuffle(opts);
        text = "Which aircraft lands " + qk + "?";
      }
      var rows = landingRuleRows(r);
      var markup = function () {
        var g = '<rect width="380" height="250" rx="6" fill="#0d2748"/><g transform="translate(190 220)">';
        g += '<rect x="-40" y="-6" width="80" height="12" fill="#c8d2e0"/><text y="26" text-anchor="middle" font-size="12" fill="#8fa6c8">RUNWAY</text>';
        TRACKS.forEach(function (t) {
          g += '<path d="M0 0L' + t[0] + " " + t[1] + '" stroke="#3f6aa8" stroke-width="2" stroke-dasharray="4 5"/>';
          for (var c = 1; c <= 4; c++) g += '<circle cx="' + t[0] * cpF(c) + '" cy="' + t[1] * cpF(c) + '" r="3.5" fill="#8fd3ff"/>';
        });
        acs.forEach(function (a) {
          var t = TRACKS[a.track];
          var f = cpF(a.pts + 0.5);
          var x = t[0] * f, y = t[1] * f;
          var col = a.emg ? "#ff6b5e" : "#6ee07a";
          g += '<rect x="' + (x - 6) + '" y="' + (y - 6) + '" width="12" height="12" fill="' + col + '"/>';
          // labels point away from the neighbouring track: tracks 0–2 to the left, 3–4 to the right
          var leftSide = a.track <= 2;
          var lx = x + (leftSide ? -10 : 10), anchor = leftSide ? "end" : "start";
          if (a.track === 0) { lx = x + 10; anchor = "start"; }
          g += '<text x="' + lx + '" y="' + (y - 10) + '" font-size="13" font-weight="700" text-anchor="' + anchor + '" fill="' + col + '">' + a.id + (a.emg ? " EMG" : "") + '</text><text x="' + lx + '" y="' + (y + 18) + '" font-size="12" text-anchor="' + anchor + '" fill="' + col + '">' + a.spd + " kt</text>";
        });
        return g + "</g>";
      };
      var expl = "Order: " + order.map(function (a) { return a.id + " (" + a.pts + " pt, " + a.spd + " kt" + (a.emg ? ", EMG" : "") + ")"; }).join(" → ");
      var excluded = acs.filter(function (a) { return order.indexOf(a) < 0; });
      if (excluded.length) expl += ". Can't land: " + excluded.map(function (a) { return a.id + " (" + a.spd + " kt)"; }).join(", ");
      return {
        banner: h("div.rule-panel", null, h("div.rule-head", null, h("span", null, fresh ? "New rules" : "Rules"), h("small", null, "top rule overrides the ones below")), rows.map(function (t, i) { return h("div.rule-row", null, h("b", null, String(i + 1)), t); })),
        bannerFresh: fresh,
        visual: function () { return svgEl("0 0 380 250", markup(), "vis-map"); },
        text: text,
        reviewText: text + " — rules: " + rows.join("; "),
        kind: "choice",
        options: opts,
        answer: ans,
        display: ans,
        explain: expl + ". Checkpoints = blue dots between the aircraft and the runway.",
      };
    }
    ctx.rules = null;
    return genLanding(level, ctx);
  }

  /* =====================================================================
     5. Heading & turn on the grid
     ===================================================================== */
  function hdg3(d) { d = ((Math.round(d) % 360) + 360) % 360 || 360; return ("00" + d).slice(-3); }
  function genHeading(level) {
    for (var t = 0; t < 500; t++) {
      var objs = newMap(level === 1 ? 1 : 2);
      var acs = objs.filter(function (o) { return o.kind === "aircraft"; });
      var bcs = objs.filter(function (o) { return o.kind === "beacon"; });
      var A = pick(acs), B = pick(bcs);
      var br = bearing(A, B);
      var r10 = Math.round(br / 10) * 10;
      if (Math.abs(br - r10) > 2.5 || dist(A, B) < 6) continue;
      var kind = level === 1 ? "hdg" : pick(["hdg", "turn", "turn"]);
      var ia = objs.indexOf(A), ib = objs.indexOf(B);
      if (kind === "hdg") {
        var opts = [r10, r10 + 30, r10 - 30, r10 + 180].map(hdg3);
        if (level >= 2) opts[1] = hdg3(r10 + 20);
        return {
          visual: function () { return mapEl(objs); },
          reveal: function () { return mapEl(objs, [ia, ib]); },
          text: "Heading for " + A.name + " to fly direct to " + B.name + "?",
          reviewText: "Heading " + A.name + " → " + B.name,
          kind: "choice",
          options: shuffle(opts),
          optionLabel: function (o) { return o + "°"; },
          answer: hdg3(r10),
          display: hdg3(r10) + "°",
          explain: "Measure clockwise from north (up): about " + Math.round(br) + "°. Its reciprocal " + hdg3(r10 + 180) + "° is the classic trap.",
        };
      }
      var d = ((r10 - A.hdg) % 360 + 360) % 360;
      if (d === 0 || d === 180) continue;
      var right = d < 180;
      var amt = right ? d : 360 - d;
      var fmt = function (dir, a) { return dir + " " + a + "°"; };
      var ans = fmt(right ? "Right" : "Left", amt);
      var tOpts = [ans, fmt(right ? "Left" : "Right", amt), fmt(right ? "Right" : "Left", 360 - amt), fmt(right ? "Left" : "Right", 360 - amt)];
      if (amt === 360 - amt) continue;
      return {
        visual: function () { return mapEl(objs); },
        reveal: function () { return mapEl(objs, [ia, ib]); },
        text: A.name + " is heading " + hdg3(A.hdg) + "°. Shortest turn to fly direct to " + B.name + "?",
        reviewText: A.name + " heading " + hdg3(A.hdg) + "° → " + B.name,
        kind: "choice",
        options: shuffle(tOpts),
        answer: ans,
        display: ans,
        explain: "Course to " + B.name + " ≈ " + hdg3(r10) + "°. (" + hdg3(r10) + " − " + hdg3(A.hdg) + ") mod 360 = " + d + "° → " + (right ? "under 180, turn right " + amt : "over 180, turn left " + amt) + "°.",
      };
    }
    return genHeading(level);
  }

  var GEN = { conflict: genConflict, map: genMap, heading: genHeading, landing: genLanding, route: genRouteQ };
  var TYPES = [
    { id: "conflict", label: "Spot the conflict", desc: "Do two triangles point straight at each other with nothing in between? Only the axes named in the question count." },
    { id: "map", label: "Distances & directions", desc: "A radar grid of 5 NM squares: estimate distances, directions, squares and the nearest object. Three questions per picture." },
    { id: "heading", label: "Heading & turn", desc: "Heading to fly direct to a beacon, and the shortest turn from the current heading. North is up; no protractor." },
    { id: "landing", label: "Landing sequence", desc: "Who lands first, next, last — apply the rule stack top-down: can't-land rules, emergencies, then the order and tie-break rules." },
    { id: "route", label: "Priority & route", desc: "Who goes first, and the shortest airway route to X — using the rules shown on screen." },
  ];

  FP.radar = { landingOrder: landingOrder, newLandingRules: newLandingRules, hdg3: hdg3, DIRS: DIRS, findConflicts: findConflicts, conflictField: conflictField, axesFor: axesFor, bearing: bearing, dist: dist, square: square, genRoute: genRoute, shortestRoutes: shortestRoutes, adj: adj, GEN: GEN };

  FP.engine.register({
    id: "radar",
    code: "RAD",
    name: "Radar",
    sub: "Conflicts, distances, headings, landing order, priority",
    color: "#0e7490",
    intro: "Read a traffic picture: spot conflicts, judge distance and direction, decide who goes first.",
    types: TYPES,
    defaults: { types: TYPES.map(function (t) { return t.id; }), level: 1, mode: "count", length: 15, answer: "choice" },
    answerModes: false,
    generate: function (cfg, ctx) {
      var type = ctx.cur === "map" && ctx.map && ctx.map.left > 0 && cfg.types.indexOf("map") >= 0 ? "map" : pick(cfg.types);
      ctx.cur = type;
      ctx[type] = ctx[type] || {};
      var q = GEN[type](cfg.level, ctx[type]);
      q.type = type;
      return q;
    },
  });
})();
