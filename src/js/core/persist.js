/* Persistence layer.
 * Three tiers, all optional except memory:
 *   1. memory   — always works, source of truth while the page is open
 *   2. localStorage — synchronous, survives a reload the instant after a write
 *   3. IndexedDB    — asynchronous, larger and sometimes more durable on iOS
 * Every record is stored as { t: timestamp, v: value }. On start-up both durable tiers
 * are read and the newest record per key wins. Failures are swallowed: the game must
 * stay playable even when the browser refuses all storage (e.g. some file:// contexts). */
(function () {
  "use strict";
  var FP = window.FP;

  var PREFIX = "fp:";
  var DB_NAME = "feast-prep";
  var STORE = "kv";

  var mem = {};
  var ls = null;
  var db = null;
  var status = { local: false, idb: false, ready: false };

  function probeLocal() {
    try {
      var k = PREFIX + "__probe";
      window.localStorage.setItem(k, "1");
      window.localStorage.removeItem(k);
      ls = window.localStorage;
      status.local = true;
    } catch (e) {
      ls = null;
    }
  }

  function openIdb() {
    return new Promise(function (resolve) {
      var done = false;
      function finish(v) {
        if (!done) {
          done = true;
          resolve(v);
        }
      }
      // Some WebKit builds never fire any callback for file:// — don't hang start-up.
      setTimeout(function () {
        finish(null);
      }, 1500);
      try {
        if (!window.indexedDB) return finish(null);
        var req = window.indexedDB.open(DB_NAME, 1);
        req.onupgradeneeded = function () {
          req.result.createObjectStore(STORE);
        };
        req.onsuccess = function () {
          finish(req.result);
        };
        req.onerror = function () {
          finish(null);
        };
        req.onblocked = function () {
          finish(null);
        };
      } catch (e) {
        finish(null);
      }
    });
  }

  function idbReadAll() {
    return new Promise(function (resolve) {
      if (!db) return resolve({});
      try {
        var out = {};
        var tx = db.transaction(STORE, "readonly");
        var st = tx.objectStore(STORE);
        var req = st.openCursor();
        req.onsuccess = function () {
          var cur = req.result;
          if (cur) {
            out[cur.key] = cur.value;
            cur.continue();
          } else {
            resolve(out);
          }
        };
        req.onerror = function () {
          resolve({});
        };
      } catch (e) {
        resolve({});
      }
    });
  }

  function idbPut(key, rec) {
    if (!db) return;
    try {
      var tx = db.transaction(STORE, "readwrite");
      if (rec === undefined) tx.objectStore(STORE).delete(key);
      else tx.objectStore(STORE).put(rec, key);
      tx.onerror = function () {};
    } catch (e) {}
  }

  function lsReadAll() {
    var out = {};
    if (!ls) return out;
    try {
      for (var i = 0; i < ls.length; i++) {
        var k = ls.key(i);
        if (k && k.indexOf(PREFIX) === 0) {
          try {
            out[k.slice(PREFIX.length)] = JSON.parse(ls.getItem(k));
          } catch (e) {}
        }
      }
    } catch (e) {}
    return out;
  }

  function init() {
    probeLocal();
    var fromLs = lsReadAll();
    for (var k in fromLs) mem[k] = fromLs[k];
    return openIdb().then(function (handle) {
      db = handle;
      status.idb = !!db;
      return idbReadAll().then(function (fromIdb) {
        for (var key in fromIdb) {
          var a = mem[key];
          var b = fromIdb[key];
          if (b && (!a || (b.t || 0) > (a.t || 0))) mem[key] = b;
        }
        status.ready = true;
      });
    });
  }

  function get(key, fallback) {
    var rec = mem[key];
    return rec && rec.v !== undefined ? FP.clone(rec.v) : fallback;
  }

  function set(key, value) {
    var rec = { t: Date.now(), v: FP.clone(value) };
    mem[key] = rec;
    if (ls) {
      try {
        ls.setItem(PREFIX + key, JSON.stringify(rec));
      } catch (e) {
        // quota exceeded or storage revoked mid-session
        status.local = false;
      }
    }
    idbPut(key, rec);
  }

  function remove(key) {
    delete mem[key];
    if (ls) {
      try {
        ls.removeItem(PREFIX + key);
      } catch (e) {}
    }
    idbPut(key, undefined);
  }

  function keys() {
    return Object.keys(mem);
  }

  function dump() {
    var out = {};
    for (var k in mem) out[k] = mem[k];
    return FP.clone(out);
  }

  function restore(records) {
    for (var k in records) {
      var rec = records[k];
      if (rec && typeof rec === "object" && "v" in rec) {
        mem[k] = rec;
        if (ls) {
          try {
            ls.setItem(PREFIX + k, JSON.stringify(rec));
          } catch (e) {}
        }
        idbPut(k, rec);
      }
    }
  }

  FP.persist = {
    init: init,
    get: get,
    set: set,
    remove: remove,
    keys: keys,
    dump: dump,
    restore: restore,
    status: function () {
      return {
        local: status.local,
        idb: status.idb,
        ready: status.ready,
        durable: status.local || status.idb,
      };
    },
  };
})();
