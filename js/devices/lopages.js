/* LibreOffice Writer documents on the laptop screens. The text flows from page to page, and a page breaks when it is full,
   as in Writer's default text flow: a paragraph is split at the end of a line and keeps at least two lines on each page
   (orphan and widow control), a heading stays on the page of the paragraph after it, a numbered list continues its
   numbering on the next page, and a table repeats its heading row. The source of the document is one continuous flow; the
   pages are laid out again whenever the page width changes, and the status bar gives the page count. A generated index,
   such as the bibliography, breaks between its entries, with its title kept on the page of its first entry. */
(function () {
  "use strict";

  var MIN_LINES = 2;
  var slice = Array.prototype.slice;

  function isHeading(el) {
    return /^H[1-6]$/.test(el.tagName) || el.classList.contains("lo-h") || el.classList.contains("lo-title") ||
      el.classList.contains("lo-index-h");
  }

  /* the bottom of the page's text area, at its bottom margin */
  function limitOf(page) {
    var r = page.getBoundingClientRect(), cs = getComputedStyle(page);
    return r.bottom - parseFloat(cs.paddingBottom) - parseFloat(cs.borderBottomWidth);
  }

  function fits(page) {
    var last = page.lastElementChild;
    return !last || last.getBoundingClientRect().bottom <= limitOf(page) + 0.5;
  }

  function lineHeight(el) {
    var cs = getComputedStyle(el), lh = parseFloat(cs.lineHeight);
    return isNaN(lh) ? parseFloat(cs.fontSize) * 1.15 : lh;
  }

  /* the start of every word in a block, as [text node, offset] */
  function words(el) {
    var out = [], walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT), n, m, re = /\S+/g;
    while ((n = walker.nextNode())) {
      re.lastIndex = 0;
      while ((m = re.exec(n.data))) out.push([n, m.index]);
    }
    return out;
  }

  /* the words that begin a new line of a block placed on the page, in order, the first line left out */
  function lineStarts(el) {
    var out = [], r = document.createRange(), prev = null, half = lineHeight(el) / 2;
    words(el).forEach(function (w) {
      r.setStart(w[0], w[1]);
      r.setEnd(w[0], w[1] + 1);
      var rc = r.getClientRects()[0];
      if (!rc) return;
      if (prev !== null && rc.top > prev + half) out.push(w);
      prev = rc.top;
    });
    return out;
  }

  /* two copies of a block: its text before a word, and its text from that word on */
  function cut(el, w) {
    var r = document.createRange(), a = el.cloneNode(false), b = el.cloneNode(false);
    r.setStart(el, 0);
    r.setEnd(w[0], w[1]);
    a.appendChild(r.cloneContents());
    r.setStart(w[0], w[1]);
    r.setEnd(el, el.childNodes.length);
    b.appendChild(r.cloneContents());
    b.classList.add("lo-cont");
    return [a, b];
  }

  /* a paragraph or list item split at the end of the last line that fits, or null when it cannot keep two lines on
     each side */
  function splitText(el, page, parent) {
    parent.appendChild(el);
    var starts = lineStarts(el);
    parent.removeChild(el);
    var total = starts.length + 1;
    if (total < 2 * MIN_LINES) return null;
    var best = 0, lo = MIN_LINES, hi = total - MIN_LINES;
    while (lo <= hi) {
      var k = (lo + hi) >> 1, pair = cut(el, starts[k - 1]);
      parent.appendChild(pair[0]);
      var ok = fits(page);
      parent.removeChild(pair[0]);
      if (ok) { best = k; lo = k + 1; } else hi = k - 1;
    }
    return best ? cut(el, starts[best - 1]) : null;
  }

  function splitList(el, page) {
    var items = slice.call(el.children), head = el.cloneNode(false), i, sp;
    var start = el.tagName === "OL" ? parseInt(el.getAttribute("start") || "1", 10) : 1;
    page.appendChild(head);
    for (i = 0; i < items.length; i++) {
      var li = items[i].cloneNode(true);
      head.appendChild(li);
      if (fits(page)) continue;
      head.removeChild(li);
      sp = splitText(items[i].cloneNode(true), page, head);
      break;
    }
    page.removeChild(head);
    if (i === items.length) return [head, null];
    if (i === 0 && !sp) return null;
    if (i === 1 && !sp && isHeading(items[0])) return null;    /* an index title never stays alone at the foot of a page */
    var tail = el.cloneNode(false);
    if (sp) { head.appendChild(sp[0]); tail.appendChild(sp[1]); } else tail.appendChild(items[i].cloneNode(true));
    items.slice(i + 1).forEach(function (x) { tail.appendChild(x.cloneNode(true)); });
    if (el.tagName === "OL") tail.setAttribute("start", String(start + i));
    return [head, tail];
  }

  function tableShell(el, body) {
    var t = el.cloneNode(false), b = body.cloneNode(false);
    slice.call(el.children).forEach(function (c) { t.appendChild(c === body ? b : c.cloneNode(true)); });
    return [t, b];
  }

  function splitTable(el, page) {
    var body = el.tBodies[0];
    if (!body) return null;
    var rows = slice.call(body.rows), head = tableShell(el, body), i;
    page.appendChild(head[0]);
    for (i = 0; i < rows.length; i++) {
      var tr = rows[i].cloneNode(true);
      head[1].appendChild(tr);
      if (fits(page)) continue;
      head[1].removeChild(tr);
      break;
    }
    page.removeChild(head[0]);
    if (i === 0) return null;
    if (i === rows.length) return [head[0], null];
    var tail = tableShell(el, body);
    rows.slice(i).forEach(function (r) { tail[1].appendChild(r.cloneNode(true)); });
    return [head[0], tail[0]];
  }

  function split(el, page) {
    /* a list breaks between items, and so does a generated index, such as the bibliography, between its entries */
    if (el.tagName === "OL" || el.tagName === "UL" || el.classList.contains("lo-index")) return splitList(el, page);
    if (el.tagName === "TABLE") return splitTable(el, page);
    if (isHeading(el) || el.querySelector("p, div, ol, ul, table")) return null;
    return splitText(el, page, page);
  }

  function setStatus(canvas, n) {
    var app = canvas.closest(".lo"), s = app && app.querySelector(".lo-status > span");
    if (!s) return;
    if (!s.dataset.pageAt) {
      var m = /Page (\d+) of (\d+)/.exec(s.textContent);
      if (!m) return;
      s.dataset.pageAt = m[1] === m[2] ? "last" : m[1];
    }
    var at = s.dataset.pageAt === "last" ? n : Math.min(n, parseInt(s.dataset.pageAt, 10));
    s.textContent = "Page " + at + " of " + n;
  }

  function paginate(canvas) {
    var old = slice.call(canvas.children).filter(function (c) { return c.classList.contains("lo-page"); });
    if (!old.length) return;
    if (!canvas._loSource) canvas._loSource = old.map(function (p) { return p.cloneNode(true); });
    var queue = [];
    canvas._loSource.forEach(function (p) { slice.call(p.children).forEach(function (c) { queue.push(c.cloneNode(true)); }); });
    var blank = canvas._loSource[0].cloneNode(false), anchor = old[old.length - 1].nextSibling, pages = [];
    old.forEach(function (p) { canvas.removeChild(p); });
    canvas.classList.add("lo-paged");
    function newPage() {
      var p = blank.cloneNode(false);
      canvas.insertBefore(p, anchor);
      pages.push(p);
      return p;
    }
    var page = newPage();
    while (queue.length) {
      var b = queue.shift();
      page.appendChild(b);
      if (fits(page)) continue;
      page.removeChild(b);
      var sp = split(b, page);
      if (sp) {
        page.appendChild(sp[0]);
        if (sp[1]) queue.unshift(sp[1]);
      } else if (!page.children.length) {
        page.appendChild(b);    /* taller than a whole page: it runs into the bottom margin */
      } else {
        queue.unshift(b);
      }
      while (page.children.length > 1 && isHeading(page.lastElementChild)) queue.unshift(page.removeChild(page.lastElementChild));
      if (queue.length) page = newPage();
    }
    setStatus(canvas, pages.length);
  }

  /* a screen that is closed is not laid out, so its pages wait until it opens */
  function shown(canvas) {
    return canvas.checkVisibility ? canvas.checkVisibility() : canvas.offsetParent !== null;
  }

  /* a document far from the window is paginated when it comes near: measuring it earlier would lay out a section the
     browser skips (content-visibility) and slow the page's load */
  var near = window.IntersectionObserver ? new Set() : null;
  function layout(canvas) {
    if (near && !near.has(canvas)) return;
    var w = canvas.clientWidth;
    if (!w || !shown(canvas) || canvas._loWidth === w) return;
    canvas._loWidth = w;
    paginate(canvas);
  }

  var canvases = slice.call(document.querySelectorAll(".lo-canvas"));
  var pending = new Set(), timer = 0;
  function schedule(c) {
    pending.add(c);
    if (timer) return;
    timer = setTimeout(function () {
      timer = 0;
      var list = Array.from(pending);
      pending.clear();
      list.forEach(layout);
    }, 0);
  }
  if (window.ResizeObserver) {
    var ro = new ResizeObserver(function (entries) { entries.forEach(function (e) { schedule(e.target); }); });
    canvases.forEach(function (c) { ro.observe(c); });
  }
  window.addEventListener("resize", function () { canvases.forEach(schedule); });
  document.addEventListener("toggle", function (e) {
    if (e.target.open) slice.call(e.target.querySelectorAll(".lo-canvas")).forEach(schedule);
  }, true);
  if (near) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) { near.add(e.target); schedule(e.target); } else near.delete(e.target);
      });
    }, { rootMargin: "150% 0px" });
    canvases.forEach(function (c) { io.observe(c); });
  } else canvases.forEach(schedule);
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(function () { canvases.forEach(function (c) { c._loWidth = 0; schedule(c); }); });
  }
})();
