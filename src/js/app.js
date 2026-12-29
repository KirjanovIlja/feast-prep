/* Boot: load storage, apply settings, register routes, start the router. */
(function () {
  "use strict";
  var FP = window.FP;

  FP.applySettings = function () {
    var s = FP.store.settings();
    var root = document.documentElement;
    root.classList.toggle("motion-off", s.motion === "off");
    root.classList.toggle("motion-force", s.motion === "on");
  };

  function boot() {
    FP.persist.init().then(function () {
      FP.applySettings();
      var R = FP.router;
      R.add("/", FP.screens.home);
      R.add("/skill/:id", FP.engine.screens.setup);
      R.add("/run/:id", FP.engine.screens.run);
      R.add("/results/:id", FP.engine.screens.results);
      R.add("/live/attention", FP.attention.screen);
      R.add("/math", function () { setTimeout(function () { R.replace("#/skill/math"); }, 0); return FP.h("div"); });
      R.add("/progress", FP.screens.progress);
      R.add("/settings", FP.screens.settings);
      R.start();
      var splash = document.getElementById("splash");
      if (splash) {
        splash.classList.add("gone");
        setTimeout(function () { splash.remove(); }, 400);
      }
    });
  }

  window.addEventListener("error", function (e) {
    console.error(e.error || e.message);
  });

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
