// Ten in the Boat, inspired from R-174: phone screens can be read in a desktop view, where the phone widens
// to the page and its screen grows to its content. One button on each phone toggles every phone. Two phones
// shown side by side (.duo) share one button in their bar, and in the desktop view each widens to the middle.
(function () {
  "use strict";
  var phones = document.querySelectorAll(".scr-frame > .phone, .duo-phones > .phone");
  if (!phones.length) return;
  var buttons = [];
  // below 600 px the wide phone is an unfolded phone, so the button names it Fold view
  var narrow = window.matchMedia("(max-width: 599px)");

  function set(wide) {
    Array.prototype.forEach.call(phones, function (phone) {
      phone.classList.toggle("phone-wide", wide);
    });
    buttons.forEach(function (btn) {
      btn.setAttribute("aria-pressed", String(wide));
      // a foldable is already a fold, so on a narrow screen its button offers the wide view
      var fold = btn.nextElementSibling && btn.nextElementSibling.classList.contains("ilph");
      btn.textContent = wide ? "Phone view" : narrow.matches ? (fold ? "Wide view" : "Fold view") : "Desktop view";
    });
    // the screens changed width, so their lines are wrapped again
    if (window.KeepTheLife && window.KeepTheLife.schedulePretty) window.KeepTheLife.schedulePretty();
  }

  function current() {
    return phones[0].classList.contains("phone-wide");
  }

  function makeButton() {
    var btn = document.createElement("button");
    btn.type = "button";
    btn.className = "tool phone-view";
    btn.addEventListener("click", function () {
      var top = btn.getBoundingClientRect().top;
      set(!current());
      // keep the pressed button where it was, since every phone above it changed height
      window.scrollBy(0, btn.getBoundingClientRect().top - top);
    });
    buttons.push(btn);
    return btn;
  }

  Array.prototype.forEach.call(document.querySelectorAll(".scr-frame > .phone"), function (phone) {
    phone.parentNode.insertBefore(makeButton(), phone);
  });
  Array.prototype.forEach.call(document.querySelectorAll(".duo-bar"), function (bar) {
    bar.appendChild(makeButton());
  });

  set(false);
  narrow.addEventListener("change", function () {
    set(current());
  });
})();

// The list of translations under a shared screen can be hidden; its button hides or shows every such list at once.
(function () {
  "use strict";
  var buttons = document.querySelectorAll(".scr-gl-btn");
  if (!buttons.length) return;
  var root = document.documentElement;

  function set(hidden) {
    root.classList.toggle("scr-gl-off", hidden);
    Array.prototype.forEach.call(buttons, function (btn) {
      btn.setAttribute("aria-pressed", String(hidden));
      btn.textContent = hidden ? "Show" : "Hide";
    });
  }

  Array.prototype.forEach.call(buttons, function (btn) {
    btn.addEventListener("click", function () {
      var top = btn.getBoundingClientRect().top;
      set(!root.classList.contains("scr-gl-off"));
      window.scrollBy(0, btn.getBoundingClientRect().top - top);
    });
  });
  set(false);
})();

// Rafflesia's "private searches" chip opens a popdown inside the phone that lists the searches it ran;
// it closes again on a second press, a press outside it, or Escape
(function () {
  "use strict";
  Array.prototype.forEach.call(document.querySelectorAll(".rf-chip-priv[aria-controls]"), function (btn) {
    var pop = document.getElementById(btn.getAttribute("aria-controls"));
    if (!pop) return;
    function set(open) {
      btn.setAttribute("aria-expanded", String(open));
      pop.hidden = !open;
    }
    btn.addEventListener("click", function (e) {
      e.stopPropagation();
      set(pop.hidden);
    });
    pop.addEventListener("click", function (e) { e.stopPropagation(); });
    document.addEventListener("click", function () { if (!pop.hidden) set(false); });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && !pop.hidden) { set(false); btn.focus(); }
    });
  });
})();
