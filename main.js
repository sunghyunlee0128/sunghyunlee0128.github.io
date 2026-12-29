/* Opening Night: scroll-played film and the visitor's spotlight. No dependencies. */
(function () {
  "use strict";

  var reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var finePointer = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
  var smallScreen = window.matchMedia("(max-width: 860px), (hover: none) and (pointer: coarse)").matches;

  /* ---------- 1. The journey: scroll position plays the film ---------- */
  var journey = document.querySelector("[data-journey]");
  var video = journey && journey.querySelector(".journey__video");

  if (journey && video && !reduceMotion) {
    var source = smallScreen ? video.dataset.mobile : video.dataset.desktop;
    var duration = 0;
    var target = 0;
    var current = 0;
    var ready = false;
    var rafId = 0;

    var DOOR = 0.05;
    var filmTime = function (progress) {
      return progress * (duration - 0.05);
    };

    var progressOf = function () {
      var rect = journey.getBoundingClientRect();
      var distance = rect.height - window.innerHeight;
      if (distance <= 0) return 0;
      return Math.min(1, Math.max(0, -rect.top / distance));
    };

    var tick = function () {
      rafId = 0;
      var progress = progressOf();
      journey.style.setProperty("--progress", progress.toFixed(4));
      // the first stretch of scroll lifts the darkness around the spotlight
      var door = Math.min(1, progress / DOOR);
      if (!ready) door = Math.min(door, 0.999);
      journey.style.setProperty("--door", door.toFixed(4));
      journey.classList.toggle("is-open", door >= 1 && journey.classList.contains("is-playing"));
      if (!ready) return;
      target = filmTime(progress);
      // ease toward the target so wheel steps feel like a dolly, not a jump
      current += (target - current) * 0.22;
      if (Math.abs(target - current) < 0.004) current = target;
      if (!video.seeking && Math.abs(video.currentTime - current) > 0.02) {
        video.currentTime = current;
      }
      if (current !== target) request();
    };

    var request = function () {
      if (!rafId) rafId = window.requestAnimationFrame(tick);
    };

    var start = function () {
      duration = video.duration || 15;
      ready = true;
      current = filmTime(progressOf());
      video.currentTime = current;
      request();
    };

    video.addEventListener("loadedmetadata", start, { once: true });
    video.addEventListener("seeked", function () {
      journey.classList.add("is-playing");
      request();
    });

    // Fetch the whole clip first so every seek is instant; fall back to a plain src.
    var useDirect = function () {
      video.preload = "auto";
      video.src = source;
      video.load();
    };
    if (window.fetch && location.protocol !== "file:") {
      fetch(source)
        .then(function (response) {
          if (!response.ok) throw new Error("film unavailable");
          return response.blob();
        })
        .then(function (blob) {
          video.src = URL.createObjectURL(blob);
          video.load();
        })
        .catch(useDirect);
    } else {
      useDirect();
    }

    // iOS only decodes frames for seeking after a user gesture has touched the video.
    var prime = function () {
      window.removeEventListener("touchstart", prime);
      var attempt = video.play();
      if (attempt && attempt.then) {
        attempt
          .then(function () {
            video.pause();
            request();
          })
          .catch(function () {});
      }
    };
    window.addEventListener("touchstart", prime, { passive: true });

    window.addEventListener("scroll", request, { passive: true });
    window.addEventListener("resize", request);
    request();
  }

  /* ---------- 2. The visitor's spotlight ---------- */
  var beam = document.querySelector(".torch");
  var works = Array.prototype.slice.call(document.querySelectorAll("[data-work]"));

  if (beam && works.length && !reduceMotion) {
    var root = document.documentElement;
    root.dataset.torch = finePointer ? "cursor" : "scroll";

    var x = window.innerWidth / 2;
    var y = window.innerHeight * 0.45;
    var frame = 0;
    var reach = finePointer ? 280 : 220;

    var paint = function () {
      frame = 0;
      if (finePointer) {
        beam.style.transform = "translate3d(" + x + "px," + y + "px,0)";
      } else {
        x = window.innerWidth / 2;
        y = window.innerHeight * 0.45;
      }
      for (var i = 0; i < works.length; i++) {
        var work = works[i];
        var rect = work.getBoundingClientRect();
        if (rect.bottom < -300 || rect.top > window.innerHeight + 300) continue;
        var dx = x - (rect.left + rect.width / 2);
        var dy = y - (rect.top + rect.height / 2);
        var outsideX = Math.max(Math.abs(dx) - rect.width / 2, 0);
        var outsideY = Math.max(Math.abs(dy) - rect.height / 2, 0);
        var distance = Math.hypot(outsideX, finePointer ? outsideY : outsideY * 1.4);
        var lit = Math.max(0, 1 - distance / reach);
        work.style.setProperty("--lit", lit.toFixed(3));
        if (finePointer) {
          var nx = Math.max(-0.6, Math.min(0.6, dx / rect.width));
          var ny = Math.max(-0.6, Math.min(0.6, dy / rect.height));
          work.style.setProperty("--rx", (-ny * 5 * lit).toFixed(2) + "deg");
          work.style.setProperty("--ry", (nx * 6 * lit).toFixed(2) + "deg");
          work.style.setProperty("--gx", ((nx + 0.5) * 100).toFixed(1) + "%");
          work.style.setProperty("--gy", ((ny + 0.5) * 100).toFixed(1) + "%");
        }
      }
    };

    var requestPaint = function () {
      if (!frame) frame = window.requestAnimationFrame(paint);
    };

    window.addEventListener(
      "pointermove",
      function (event) {
        if (event.pointerType === "touch") return;
        x = event.clientX;
        y = event.clientY;
        requestPaint();
      },
      { passive: true }
    );
    window.addEventListener("scroll", requestPaint, { passive: true });
    window.addEventListener("resize", requestPaint);
    requestPaint();
  }
})();
