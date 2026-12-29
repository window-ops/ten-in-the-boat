/* Redacted documents: each hidden passage is drawn as a black bar as long as its own text. The button at the top of
   the document's first sheet shows the hidden text to the reader, in a color of its own that marks it as text no
   character can read, and hides it again. Without this script the passages stay black. */
(function () {
  "use strict";
  document.querySelectorAll(".foi-doc").forEach(function (doc) {
    var btn = doc.querySelector(".foi-redact-btn");
    if (!btn) return;
    btn.hidden = false;
    btn.addEventListener("click", function () {
      var on = !doc.classList.contains("foi-redact-on");
      doc.classList.toggle("foi-redact-on", on);
      btn.setAttribute("aria-pressed", on ? "true" : "false");
      btn.textContent = on ? "Hide the redacted text" : "Show the redacted text";
      doc.querySelectorAll(".foi-redact").forEach(function (r) {
        var t = r.querySelector(".foi-redact-t");
        if (t) t.setAttribute("aria-hidden", on ? "false" : "true");
        var base = r.getAttribute("data-label") || r.getAttribute("aria-label");
        r.setAttribute("data-label", base);
        r.setAttribute("aria-label", on ? base + ", in the document:" : base);
      });
    });
  });
})();
