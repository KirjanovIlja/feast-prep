/* Synthesised, restrained sound effects (WebAudio — no audio files needed).
 * iOS only allows audio after a user gesture, so the context is created/resumed lazily
 * on the first touch and every play() call is a no-op until then. */
(function () {
  "use strict";
  var FP = window.FP;
  var ctx = null;
  var master = null;

  function ensure() {
    if (ctx) {
      if (ctx.state === "suspended") ctx.resume();
      return ctx;
    }
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    try {
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.22;
      master.connect(ctx.destination);
    } catch (e) {
      ctx = null;
    }
    return ctx;
  }

  function unlock() {
    var c = ensure();
    if (c) {
      // play a silent buffer: required by older iOS to fully unlock output
      try {
        var b = c.createBuffer(1, 1, 22050);
        var s = c.createBufferSource();
        s.buffer = b;
        s.connect(c.destination);
        s.start(0);
      } catch (e) {}
    }
  }
  ["touchend", "pointerup", "keydown"].forEach(function (ev) {
    window.addEventListener(ev, unlock, { passive: true });
  });

  function tone(freq, start, dur, type, vol, glideTo) {
    var o = ctx.createOscillator();
    var g = ctx.createGain();
    o.type = type || "sine";
    o.frequency.setValueAtTime(freq, start);
    if (glideTo) o.frequency.exponentialRampToValueAtTime(glideTo, start + dur);
    g.gain.setValueAtTime(0.0001, start);
    g.gain.exponentialRampToValueAtTime(vol || 0.6, start + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
    o.connect(g);
    g.connect(master);
    o.start(start);
    o.stop(start + dur + 0.02);
  }

  var PATCHES = {
    alert: function (t) {
      // the multi-attention warning tone: short, clear, unlike the feedback sounds
      tone(988, t, 0.16, "square", 0.35);
      tone(988, t + 0.22, 0.16, "square", 0.35);
    },
    tap: function (t) {
      tone(660, t, 0.06, "sine", 0.25);
    },
    reveal: function (t) {
      tone(392, t, 0.35, "sine", 0.35, 523);
      tone(784, t + 0.04, 0.4, "triangle", 0.12);
    },
    hide: function (t) {
      tone(523, t, 0.22, "sine", 0.28, 392);
    },
    correct: function (t) {
      tone(659, t, 0.16, "sine", 0.4);
      tone(988, t + 0.08, 0.26, "sine", 0.32);
    },
    wrong: function (t) {
      tone(220, t, 0.24, "triangle", 0.35, 180);
    },
    skip: function (t) {
      tone(440, t, 0.12, "sine", 0.25, 330);
    },
    tick: function (t) {
      tone(1200, t, 0.03, "square", 0.08);
    },
    warn: function (t) {
      tone(880, t, 0.1, "sine", 0.3);
    },
    end: function (t) {
      tone(523, t, 0.25, "sine", 0.4);
      tone(392, t + 0.18, 0.3, "sine", 0.35);
      tone(262, t + 0.36, 0.6, "sine", 0.35);
    },
    win: function (t) {
      [523, 659, 784, 1047].forEach(function (f, i) {
        tone(f, t + i * 0.09, 0.45, "sine", 0.3);
      });
    },
    night: function (t) {
      tone(196, t, 1.1, "sine", 0.3, 147);
      tone(294, t + 0.1, 1.0, "triangle", 0.08, 220);
    },
    day: function (t) {
      tone(330, t, 0.6, "sine", 0.25, 440);
      tone(495, t + 0.12, 0.7, "sine", 0.18, 660);
    },
  };

  FP.sound = {
    play: function (name) {
      if (!FP.store.settings().sound) return;
      var c = ensure();
      if (!c || !PATCHES[name]) return;
      try {
        PATCHES[name](c.currentTime + 0.005);
      } catch (e) {}
    },
  };

  FP.feedback = function (name, vib) {
    FP.sound.play(name);
    if (FP.store.settings().haptics) FP.haptic(vib || 8);
  };
})();
