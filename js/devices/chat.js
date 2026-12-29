/* Chat cards: pressing the ticks under a message Andrew sent opens its details, when it was sent, delivered and read,
   as a messaging app shows them. Pressing the ticks again, pressing Escape or pressing anywhere else closes them, and
   only one stays open at a time. */
(function () {
  "use strict";
  function close(btn) {
    var pop = document.getElementById(btn.getAttribute("aria-controls"));
    btn.setAttribute("aria-expanded", "false");
    if (pop) pop.hidden = true;
  }
  function closeAll(except) {
    document.querySelectorAll('.ch-rd[aria-expanded="true"]').forEach(function (b) { if (b !== except) close(b); });
  }
  document.addEventListener("click", function (e) {
    var btn = e.target.closest && e.target.closest(".ch-rd");
    if (!btn) {
      if (!(e.target.closest && e.target.closest(".ch-pop"))) closeAll(null);
      return;
    }
    var pop = document.getElementById(btn.getAttribute("aria-controls"));
    if (!pop) return;
    var open = btn.getAttribute("aria-expanded") === "true";
    closeAll(btn);
    btn.setAttribute("aria-expanded", open ? "false" : "true");
    pop.hidden = open;
  });
  document.addEventListener("keydown", function (e) {
    if (e.key !== "Escape") return;
    var openBtn = document.querySelector('.ch-rd[aria-expanded="true"]');
    if (!openBtn) return;
    close(openBtn);
    openBtn.focus();
  });
})();
