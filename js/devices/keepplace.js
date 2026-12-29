/* Ten in the Boat: the page keeps the reader where they are when its layout changes, after a setting (sizes, the
   least ratio, translations, wrap, fonts, the theme row) and while the window is resized. The block at the top of
   the reading column is noted, with its distance from the top of the window, whenever the reader stops scrolling;
   when the layout changes, the page is scrolled so that block is back at the same distance. A resize observer on
   the story does the correcting: it runs after layout and before paint, only when the story's height changes, so
   nothing is measured while the page stands still. The hold ends once the layout has been quiet for half a second,
   or as soon as the reader scrolls. "Keep my place" in the settings turns this off; Go to bookmark is left out,
   since it moves the reader on purpose. */
(function () {
  "use strict";
  var story = document.querySelector("main.story") || document.querySelector("main");
  if (!story || !window.ResizeObserver) return;
  var root = document.documentElement, body = document.body;
  var BLOCKS = ".ln, .scene, summary, .scr, .sgroup, .chat li, h1, h2, h3, p, li, tr, figure";
  var mark = null, holding = false, quiet = 0, ours = 0;

  function on() { return body.classList.contains("keep-place"); }

  function note() {
    var pad = parseFloat(getComputedStyle(root).scrollPaddingTop) || 0;
    var box = story.getBoundingClientRect();
    var x = Math.max(box.left + 4, Math.min(box.left + box.width / 2, window.innerWidth - 4));
    for (var y = pad + 8; y < window.innerHeight; y += 24) {
      var hits = document.elementsFromPoint(x, y);
      for (var i = 0; i < hits.length; i++) {
        if (!story.contains(hits[i])) continue;
        var el = hits[i].closest(BLOCKS) || hits[i];
        if (story.contains(el) && el.getClientRects().length) return { el: el, top: el.getBoundingClientRect().top };
      }
    }
    return null;
  }

  function correct() {
    if (!holding || !mark || !mark.el.isConnected || !mark.el.getClientRects().length) return;
    var d = mark.el.getBoundingClientRect().top - mark.top;
    if (Math.abs(d) >= 1) {
      ours = performance.now();
      window.scrollBy({ top: d, behavior: "instant" });
    }
  }

  function release() {
    holding = false;
    root.style.overflowAnchor = "";
  }

  // a hold lasts while the layout keeps changing, and half a second more
  function hold() {
    if (!on() || !mark) return;
    holding = true;
    root.style.overflowAnchor = "none";
    clearTimeout(quiet);
    quiet = setTimeout(function () { correct(); release(); }, 500);
  }

  new ResizeObserver(function () {
    if (!holding) return;
    correct();
    hold();
  }).observe(story);

  // the place is noted when the reader stops scrolling, not on every scroll event. During a hold the scroll events
  // are the page's own (its corrections, the browser clamping after a resize), so only the reader's own hand on the
  // wheel, the screen, the keys or the scroll bar ends it
  var settle = 0;
  window.addEventListener("scroll", function () {
    if (holding || performance.now() - ours < 100) return;
    clearTimeout(settle);
    settle = setTimeout(function () { if (on() && !holding) mark = note(); }, 150);
  }, { passive: true });
  ["wheel", "touchstart", "keydown", "pointerdown"].forEach(function (type) {
    window.addEventListener(type, function () {
      if (!holding) return;
      clearTimeout(quiet);
      release();
    }, { passive: true, capture: true });
  });
  window.addEventListener("load", function () { if (on() && !holding) mark = note(); });
  setTimeout(function () { if (on() && !mark) mark = note(); }, 300);

  // a setting: the place is noted just before the setting's own click handler runs
  document.addEventListener("click", function (e) {
    var btn = e.target.closest && e.target.closest(".tool, .tool-group button");
    if (!btn || btn.id === "t-bm" || btn.disabled || btn.getAttribute("data-toggle") === "keep-place" || !on()) return;
    if (!holding) mark = note();
    hold();
    requestAnimationFrame(correct);
  }, true);

  // a resize: the place noted before it began holds through it
  window.addEventListener("resize", function () {
    if (!on()) return;
    if (!mark) mark = note();
    hold();
    correct();
  });
})();
