/* Scrolling boxes within keyboard reach. A screen or table wider than the column scrolls inside its own box, and the
   arrow keys move it only once the box has the focus. So a box that scrolls and holds nothing focusable joins the Tab
   order while it scrolls, and leaves it when a wider window lets it fit. A box that joins is named for screen readers
   after its screen's caption, unless it already has a name.

   The boxes are found from the stylesheets (rules that set overflow to auto or scroll, and inline styles), and each is
   checked only while it is near the window: reading the style or size of a box in a section far from the window would
   make the browser lay out that section. */
(function (K) {
  "use strict";

  var FOCUSABLE = "a[href], button, input, select, textarea, summary, [tabindex], [contenteditable=\"true\"]";
  var boxes = [], seen = new Set(), sels = ["[style*='overflow']"];

  function walk(rules) {
    Array.prototype.forEach.call(rules, function (r) {
      if (r.cssRules && !r.selectorText) { walk(r.cssRules); return; }
      if (r.selectorText && r.style &&
          /auto|scroll/.test(r.style.overflow + " " + r.style.overflowX + " " + r.style.overflowY)) sels.push(r.selectorText);
    });
  }
  Array.prototype.forEach.call(document.styleSheets, function (sh) { try { walk(sh.cssRules); } catch (e) {} });
  function take(list) {
    Array.prototype.forEach.call(list, function (el) {
      if (seen.has(el)) return;
      seen.add(el);
      boxes.push(el);
    });
  }
  sels.forEach(function (sel) {
    try { take(document.body.querySelectorAll(sel)); }
    catch (e) { sel.split(",").forEach(function (one) { try { take(document.body.querySelectorAll(one)); } catch (e2) {} }); }
  });
  if (!boxes.length) return;

  function text(el) { return el ? el.textContent.replace(/\s+/g, " ").trim() : ""; }
  function nameFor(box) {
    var own = box.closest("[aria-label]");
    if (own) return own.getAttribute("aria-label");
    var app = box.closest("details");
    var cap = app && app.querySelector(":scope > summary");
    if (text(cap)) return text(cap);
    var by = box.querySelector("[aria-labelledby]");
    if (by) {
      var t = document.getElementById(by.getAttribute("aria-labelledby").split(" ")[0]);
      if (text(t)) return text(t);
    }
    var inner = box.querySelector("[aria-label]");
    if (inner) return inner.getAttribute("aria-label");
    return "Scrolling area";
  }

  function canScroll(el) {
    var cs = getComputedStyle(el);
    return /auto|scroll/.test(cs.overflowX + cs.overflowY);
  }
  function scrolls(el) {
    return el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 1;
  }
  function holdsFocus(el) {
    return Array.prototype.some.call(el.querySelectorAll(FOCUSABLE), function (f) {
      return !f.hasAttribute("data-scroll-focus") && f.getAttribute("tabindex") !== "-1";
    });
  }

  /* the boxes near the window; without an IntersectionObserver every box counts */
  var near = window.IntersectionObserver ? new Set() : new Set(boxes);

  function update() {
    near.forEach(function (box) {
      var added = box.hasAttribute("data-scroll-focus");
      var own = !added && (box.matches(FOCUSABLE) || holdsFocus(box));
      var want = !own && box.offsetParent !== null && canScroll(box) && scrolls(box);
      if (want && !added) {
        box.setAttribute("data-scroll-focus", "");
        box.setAttribute("tabindex", "0");
        if (!box.hasAttribute("role")) {
          box.setAttribute("role", "group");
          box.setAttribute("data-scroll-role", "");
        }
        if (!box.hasAttribute("aria-label") && !box.hasAttribute("aria-labelledby")) {
          box.setAttribute("aria-label", nameFor(box));
          box.setAttribute("data-scroll-name", "");
        }
      } else if (!want && added) {
        box.removeAttribute("data-scroll-focus");
        box.removeAttribute("tabindex");
        if (box.hasAttribute("data-scroll-role")) box.removeAttribute("role");
        if (box.hasAttribute("data-scroll-name")) box.removeAttribute("aria-label");
        box.removeAttribute("data-scroll-role");
        box.removeAttribute("data-scroll-name");
      }
    });
  }

  var timer = null;
  function later() { clearTimeout(timer); timer = setTimeout(update, 150); }
  window.addEventListener("resize", later);
  /* a screen near the window is fitted to the column by laptop.js after it comes near, which changes what scrolls
     without resizing the box; a check once scrolling stops catches it (the near boxes are few) */
  window.addEventListener("scroll", later, { passive: true });
  /* screens unfold and fold, grow with a transition, fonts arrive and
     settings change sizes */
  document.addEventListener("toggle", later, true);
  document.addEventListener("transitionend", later, true);
  if (window.IntersectionObserver) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) { if (e.isIntersecting) near.add(e.target); else near.delete(e.target); });
      later();
    }, { rootMargin: "100% 0px" });
    boxes.forEach(function (box) { io.observe(box); });
  }
  if (window.ResizeObserver) {
    var watch = new ResizeObserver(function (entries) {
      if (entries.some(function (e) { return near.has(e.target); })) later();
    });
    boxes.forEach(function (box) { watch.observe(box); });
  }
  K.body.addEventListener("click", later);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(later);
  if (!window.IntersectionObserver) update();
})(window.KeepTheLife);
