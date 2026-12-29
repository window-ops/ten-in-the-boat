/* Ten in the Boat: translations on the laptop's websites, a setting of their own. Three modes, like the story's
   translation setting and independent of it: the page's own language with its translations (the normal mode), the
   page's language alone, or the translations alone, in the look of the words they replace. */
(function (K) {
  "use strict";
  var btn = document.getElementById("t-webgloss");
  if (!btn) return;
  var MODES = ["both", "original", "translation"];
  var LABEL = { both: "Website translations: shown", original: "Website translations: hidden", translation: "Website translations only" };
  function set(mode, store) {
    document.body.classList.toggle("web-original", mode === "original");
    document.body.classList.toggle("web-translation", mode === "translation");
    btn.textContent = LABEL[mode];
    btn.setAttribute("data-mode", mode);
    if (store && K && K.save) K.save("webgloss", mode);
    if (K && K.schedulePretty) K.schedulePretty();
  }
  var saved = K && K.load ? K.load("webgloss") : null;
  set(MODES.indexOf(saved) >= 0 ? saved : "both", false);
  btn.addEventListener("click", function () {
    set(MODES[(MODES.indexOf(btn.getAttribute("data-mode")) + 1) % MODES.length], true);
  });
})(window.KeepTheLife);
