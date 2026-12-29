/* Ten in the Boat: the laptop's screen keeps its resolution. With fixed
   sizes, a screen narrower than 720 CSS pixels is laid out at 720 pixels
   and scaled down to the column, as a picture of the screen would be; with
   Sizes: fit to content, a screen wider than the column is scaled down to it
   the same way, and it is never shorter than the laptop's 16:9 screen
   unless Least ratio 16:9 is off.
   A desktop narrower than 800 pixels is marked narrow, and the POLIS
   window then fills it. A pane marked data-at="bottom" shows its end, the
   way it was left after scrolling down. The tabs of a strip share one
   width, and a Kluis file list keeps its summary row at the bottom.

   Speed: the page holds tens of thousands of elements, so every measure
   forces a layout of all of it. A screen is fitted only when its own frame
   changes width or first opens (a resize observer on the frames tells which),
   and all the screens fitted together are done in three passes, every
   change first, then every measure, then every change again, so the page
   is laid out once per pass and never once per screen. Closed screens are
   left alone until they open, and screens far from the window until they
   come near. */
(function () {
  "use strict";
  var MIN = 720, NARROW = 800, SVG = "http://www.w3.org/2000/svg";
  var LAPTOP = ".scr-frame > .grub, .scr-frame > .tty, .scr-frame > .tui, .scr-frame > .xd";
  var frames = Array.prototype.slice.call(document.querySelectorAll(".scr-frame"));
  if (!frames.length || !window.ResizeObserver) return;
  var body = document.body;
  var each = function (list, fn) { Array.prototype.forEach.call(list, fn); };

  // how far down a screen's drawing reaches, in its own pixels: windows, notifications and menus are placed absolutely,
  // so with the least ratio off a desktop would otherwise shrink to its taskbar. Content scrolled inside a pane is
  // not counted, since the pane keeps its own height; the space under the lowest piece equals the space above the
  // highest placed piece, so a notification sits with the same gap above and below. A wallpaper or other backdrop
  // that covers its box is not drawing, nor is what lies inside an SVG picture; a desktop with nothing placed on it
  // has nothing to fit, so it keeps the 16:9 screen. Only reads: it runs in the measuring pass
  function reach(el) {
    var box = el.getBoundingClientRect();
    if (!box.width) return 0;
    var scale = box.width / el.offsetWidth || 1, bottom = 0, gap = Infinity;
    var area = el.querySelector(":scope > .spf-area, :scope > .xd-area"), inArea = 0, areaBottom = 0;
    var ar = area ? area.getBoundingClientRect() : null;
    (function walk(node) {
      var pr = node.getBoundingClientRect();
      for (var c = node.firstElementChild; c; c = c.nextElementSibling) {
        var cs = getComputedStyle(c);
        if (cs.display === "none" || cs.visibility === "hidden") continue;
        var r = c.getBoundingClientRect();
        var placed = cs.position === "absolute" || cs.position === "fixed";
        if (placed && r.width >= pr.width - 1 && r.height >= pr.height - 1) continue;
        if (r.height > 0) {
          if (area && area.contains(c)) {
            inArea++;
            areaBottom = Math.max(areaBottom, r.bottom - ar.top);
          } else bottom = Math.max(bottom, r.bottom - box.top);
          if (placed && c.offsetParent) {
            var top = r.top - c.offsetParent.getBoundingClientRect().top;
            if (top > 0) gap = Math.min(gap, top);
          }
        }
        if (c.namespaceURI !== SVG && !/auto|scroll/.test(cs.overflowY)) walk(c);
      }
    })(el);
    if (area && !inArea) return Math.round(el.offsetWidth * 9 / 16);
    if (gap === Infinity || gap > 32 * scale) gap = 0;
    // the desktop area grows by what its pieces need; the bars above and below it keep their height
    if (area) return Math.ceil(Math.max(bottom, box.height - ar.height + areaBottom + gap) / scale);
    return Math.ceil((bottom + gap) / scale);
  }

  function open(frame) {
    var d = frame.closest("details");
    return !d || d.open;
  }

  function fit(list) {
    // a closed screen is fitted when it opens: its width is forgotten, so the opening counts as a change
    list = list.filter(function (f) {
      if (open(f)) return true;
      widths.delete(f);
      return false;
    });
    if (!list.length) return;
    var fitSize = body.classList.contains("fit-size");
    var minRatio = !fitSize || body.classList.contains("min-ratio");
    var screens = [], vms = [], lists = [], panes = [];
    list.forEach(function (f) {
      var s = f.querySelector(":scope > .grub, :scope > .tty, :scope > .tui, :scope > .xd");
      if (s) screens.push(s);
      each(f.querySelectorAll(".spf"), function (v) { vms.push(v); });
      each(f.querySelectorAll(".kl-list"), function (k) { lists.push(k); });
      each(f.querySelectorAll('[data-at="bottom"]'), function (p) { panes.push(p); });
    });

    // pass 1, changes: every screen back to its own size, every measured part back to its natural size
    screens.forEach(function (el) { el.style.zoom = ""; el.style.width = ""; el.style.minHeight = ""; });
    vms.forEach(function (el) { el.style.minHeight = ""; });
    lists.forEach(function (k) { var g = k.querySelector("tr.kl-gap > td"); if (g) g.style.height = "0px"; });

    // pass 2, measures
    var m = screens.map(function (el) {
      return { w: el.parentElement.clientWidth, ow: el.offsetWidth, sw: el.scrollWidth };
    });

    // pass 3, changes
    screens.forEach(function (el, i) {
      var w = m[i].w;
      // the least height of a fitted screen, the desktop, the boot menu or a console: the laptop's 16:9 display
      if (fitSize && minRatio) el.style.minHeight = Math.round(m[i].ow * 9 / 16) + "px";
      if (!fitSize && w > 0 && w < MIN) {
        el.style.width = MIN + "px";
        el.style.zoom = String(w / MIN);
      } else if (fitSize && w > 0 && m[i].ow > w + 1) {
        // fitted to its content, a screen wider than the column is scaled down whole, never scrolled sideways
        el.style.width = m[i].sw + "px";
        if (minRatio) el.style.minHeight = Math.round(m[i].sw * 9 / 16) + "px";
        el.style.zoom = String(Math.floor((w - 1) / m[i].sw * 1000) / 1000);
      }
      if (el.classList.contains("xd")) {
        var layout = fitSize ? w : Math.max(w, MIN);
        el.classList.toggle("xd-narrow", w > 0 && layout < NARROW);
      }
    });

    // the least ratio off: as tall as the drawing reaches, never cut off. One more measuring pass, then the changes
    if (fitSize && !minRatio) {
      var grow = screens.concat(vms);
      var need = grow.map(function (el) { var n = reach(el); return n > el.offsetHeight ? n : 0; });
      grow.forEach(function (el, i) { if (need[i]) el.style.minHeight = need[i] + "px"; });
    }
    // a file list that runs to the bottom of the page keeps its summary row there: the empty row above it takes the
    // height left under the files. Measured last, once the screen has its least height and the list has grown to fill it
    var left = lists.map(function (k) {
      var t = k.querySelector("table");
      return t ? k.clientHeight - t.offsetHeight : 0;
    });
    lists.forEach(function (k, i) {
      var g = k.querySelector("tr.kl-gap > td");
      if (g && left[i] > 0) g.style.height = left[i] + "px";
    });
    var ends = panes.map(function (p) { return p.scrollHeight; });
    panes.forEach(function (p, i) { p.scrollTop = ends[i]; });
  }

  // a frame is fitted when its width changes or it first opens; a change of its height alone (its own fitting) is
  // not a reason to fit it again
  var widths = new WeakMap(), queue = new Set(), pending = 0;
  // only the frames near the window are fitted at once; the others wait until they come near, so a setting costs
  // the same on a page of one screen as on a page of a hundred
  var near = new Set(), stale = new Set();
  var io = window.IntersectionObserver ? new IntersectionObserver(function (entries) {
    entries.forEach(function (e) {
      if (e.isIntersecting) {
        near.add(e.target);
        if (stale.delete(e.target)) queue.add(e.target);
      } else near.delete(e.target);
    });
    if (queue.size && !pending) pending = requestAnimationFrame(flush);
  }, { rootMargin: "100% 0px 100% 0px" }) : null;
  function flush() {
    pending = 0;
    var list = Array.from(queue);
    queue.clear();
    if (io) list = list.filter(function (f) {
      if (near.has(f)) return true;
      stale.add(f);
      return false;
    });
    fit(list);
  }
  var ro = new ResizeObserver(function (entries) {
    entries.forEach(function (e) {
      var w = Math.round(e.contentRect.width);
      if (!w) { widths.delete(e.target); return; }
      if (widths.get(e.target) === w) return;
      widths.set(e.target, w);
      queue.add(e.target);
    });
    if (queue.size && !pending) pending = requestAnimationFrame(flush);
  });
  frames.forEach(function (f) { ro.observe(f); if (io) io.observe(f); });

  // a setting that changes how screens are sized refits every open screen; other changes of the body's classes
  // (the contents tucked, the theme) reach the frames through their widths, or not at all
  var SIZING = ["fit-size", "min-ratio"];
  var state = SIZING.map(function (c) { return body.classList.contains(c); }).join();
  new MutationObserver(function () {
    var now = SIZING.map(function (c) { return body.classList.contains(c); }).join();
    if (now === state) return;
    state = now;
    frames.forEach(function (f) { queue.add(f); });
    if (!pending) pending = requestAnimationFrame(flush);
  }).observe(body, { attributes: true, attributeFilter: ["class"] });

})();
