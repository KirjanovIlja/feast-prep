/* App state on top of FP.persist: settings, practice history and personal bests.
 * Everything lives on the device (IndexedDB + localStorage); nothing is sent anywhere. */
(function () {
  "use strict";
  var FP = window.FP;
  var P = FP.persist;

  var DEFAULT_SETTINGS = {
    sound: true,
    haptics: true,
    motion: "auto",
    autoSubmit: true,
    showAnswer: true,
  };
  var HISTORY_CAP = 600;

  function settings() {
    return Object.assign({}, DEFAULT_SETTINGS, P.get("settings", {}) || {});
  }
  function setSetting(k, v) {
    var s = settings();
    s[k] = v;
    P.set("settings", s);
  }

  function history() {
    return P.get("history", []) || [];
  }
  /** Save a finished session; returns { record, isBest, prevBest }. */
  function addSession(rec) {
    var list = history();
    list.push(rec);
    if (list.length > HISTORY_CAP) list = list.slice(list.length - HISTORY_CAP);
    P.set("history", list);
    var bests = P.get("bests", {}) || {};
    var prev = bests[rec.key] || null;
    var isBest = rec.counted && rec.correct > 0 && (!prev || rec.rate > prev.rate);
    if (isBest) {
      bests[rec.key] = { rate: rec.rate, accuracy: rec.accuracy, at: rec.at };
      P.set("bests", bests);
    }
    return { record: rec, isBest: isBest, prevBest: prev };
  }
  function best(key) {
    return (P.get("bests", {}) || {})[key] || null;
  }

  function lastSetup(skill, fallback) {
    return P.get("setup:" + skill, null) || fallback;
  }
  function saveSetup(skill, cfg) {
    P.set("setup:" + skill, cfg);
  }

  function dayKey(ts) {
    var d = new Date(ts);
    return d.getFullYear() + "-" + (d.getMonth() + 1) + "-" + d.getDate();
  }

  /** Consecutive days (ending today or yesterday) with at least one session. */
  function streak() {
    var days = {};
    history().forEach(function (r) {
      days[dayKey(r.at)] = true;
    });
    var n = 0;
    var t = Date.now();
    if (!days[dayKey(t)]) t -= 86400000; // streak still alive if you practised yesterday
    while (days[dayKey(t)]) {
      n++;
      t -= 86400000;
    }
    return n;
  }

  function weekStats() {
    var since = Date.now() - 7 * 86400000;
    var list = history().filter(function (r) {
      return r.at >= since;
    });
    return {
      sessions: list.length,
      minutes: Math.round(
        list.reduce(function (a, r) {
          return a + r.durationMs;
        }, 0) / 60000
      ),
      answered: list.reduce(function (a, r) {
        return a + r.n;
      }, 0),
    };
  }

  function exportData() {
    return JSON.stringify({ app: "feast-prep", v: 1, at: Date.now(), data: P.dump() });
  }
  function importData(text) {
    var o = JSON.parse(text);
    if (!o || o.app !== "feast-prep" || !o.data) throw new Error("Not a FEAST Prep backup");
    return P.restore(o.data);
  }
  function resetProgress() {
    P.remove("history");
    P.remove("bests");
  }

  FP.store = {
    settings: settings,
    setSetting: setSetting,
    history: history,
    addSession: addSession,
    best: best,
    lastSetup: lastSetup,
    saveSetup: saveSetup,
    streak: streak,
    weekStats: weekStats,
    exportData: exportData,
    importData: importData,
    resetProgress: resetProgress,
  };
})();
