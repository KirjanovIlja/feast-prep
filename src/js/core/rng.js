/* Randomness: crypto-backed integers, Fisher–Yates shuffle and serialisable decks.
 * A Deck never repeats an item until every item has been drawn once. */
(function () {
  "use strict";
  var FP = window.FP;

  var buf = new Uint32Array(1);
  function randInt(n) {
    // unbiased integer in [0, n)
    if (n <= 0) return 0;
    var c = window.crypto || window.msCrypto;
    if (!c || !c.getRandomValues) return Math.floor(Math.random() * n);
    var limit = Math.floor(0x100000000 / n) * n;
    do {
      c.getRandomValues(buf);
    } while (buf[0] >= limit);
    return buf[0] % n;
  }

  function shuffle(arr) {
    var a = arr.slice();
    for (var i = a.length - 1; i > 0; i--) {
      var j = randInt(i + 1);
      var t = a[i];
      a[i] = a[j];
      a[j] = t;
    }
    return a;
  }

  /**
   * Deck state is a plain object so it can live inside a saved session:
   *   { order: [ids...], pos: number, cycle: number }
   * `ids` are content ids; `used` history from previous sessions is pushed to the end
   * of the first cycle so fresh items come first.
   */
  function createDeck(ids, recentlyUsed) {
    var used = {};
    (recentlyUsed || []).forEach(function (id) {
      used[id] = true;
    });
    var fresh = [];
    var stale = [];
    ids.forEach(function (id) {
      (used[id] ? stale : fresh).push(id);
    });
    return { order: shuffle(fresh).concat(shuffle(stale)), pos: 0, cycle: 1, all: ids.slice() };
  }

  /** Draw next id; mutates deck. Reshuffles (new cycle) only when exhausted. */
  function draw(deck) {
    if (!deck.order.length) return null;
    if (deck.pos >= deck.order.length) {
      var last = deck.order[deck.order.length - 1];
      var next = shuffle(deck.all);
      // avoid the same item twice in a row across the cycle boundary
      if (next.length > 1 && next[0] === last) {
        next.push(next.shift());
      }
      deck.order = next;
      deck.pos = 0;
      deck.cycle++;
    }
    return deck.order[deck.pos++];
  }

  function remaining(deck) {
    return deck.order.length - deck.pos;
  }

  FP.rng = {
    int: randInt,
    shuffle: shuffle,
    pick: function (arr) {
      return arr[randInt(arr.length)];
    },
    createDeck: createDeck,
    draw: draw,
    remaining: remaining,
  };
})();
