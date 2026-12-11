// TechSpec Scanner website. Mobile menu + motion + anonymous visitor count (GoatCounter, no cookies).
(function () {
  // Anonymous page-view count via GoatCounter's pixel endpoint. No cookies, no IP stored.
  // Change GOATCOUNTER_CODE if the GoatCounter account uses a different code.
  var GOATCOUNTER_CODE = "techspecscanner";
  (function count() {
    var host = location.hostname;
    if (!GOATCOUNTER_CODE || host === "localhost" || host === "127.0.0.1" || location.protocol === "file:") return;
    if (navigator.doNotTrack === "1" || window.doNotTrack === "1") return;
    var ref = document.referrer && document.referrer.indexOf(location.origin) !== 0 ? document.referrer : "";
    var q = "p=" + encodeURIComponent(location.pathname) +
      "&t=" + encodeURIComponent(document.title.slice(0, 200)) +
      "&r=" + encodeURIComponent(ref) +
      "&s=" + encodeURIComponent(screen.width + "," + screen.height + "," + (window.devicePixelRatio || 1)) +
      "&rnd=" + Math.random().toString(36).slice(2);
    var img = new Image();
    img.referrerPolicy = "no-referrer-when-downgrade";
    img.src = "https://" + GOATCOUNTER_CODE + ".goatcounter.com/count?" + q;
  })();

  var button = document.querySelector(".nav-toggle");
  var nav = document.getElementById("site-nav");
  if (button && nav) {
    button.addEventListener("click", function () {
      var open = nav.classList.toggle("open");
      button.setAttribute("aria-expanded", open ? "true" : "false");
    });
    var close = function () { nav.classList.remove("open"); button.setAttribute("aria-expanded", "false"); };
    nav.addEventListener("click", function (e) { if (e.target.closest("a")) close(); });
    document.addEventListener("keydown", function (e) { if (e.key === "Escape" && nav.classList.contains("open")) { close(); button.focus(); } });
  }

  var header = document.querySelector(".site-header");
  if (header) {
    var onScroll = function () { header.classList.toggle("is-scrolled", window.scrollY > 8); };
    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();
  }

  // Copy contact address (works even if the system mail handler is broken).
  document.querySelectorAll("[data-copy]").forEach(function (btn) {
    btn.addEventListener("click", function () {
      var text = btn.getAttribute("data-copy");
      var out = btn.closest(".contact-box") && btn.closest(".contact-box").querySelector(".copy-status");
      var de = document.documentElement.lang === "de";
      var done = function (ok) { if (out) out.textContent = ok ? (de ? "Kopiert: " : "Copied: ") + text : (de ? "Adresse oben markieren und kopieren" : "Select the address above and copy it"); };
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(function () { done(true); }, function () { done(false); });
      } else { done(false); }
    });
  });

  var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (reduce) return;
  document.documentElement.classList.add("motion");

  // 1. Reveal sections once when they scroll into view.
  var items = document.querySelectorAll(".reveal");
  if ("IntersectionObserver" in window) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) { e.target.classList.add("is-in"); io.unobserve(e.target); }
      });
    }, { rootMargin: "0px 0px -10% 0px" });
    items.forEach(function (el) { io.observe(el); });
  } else {
    items.forEach(function (el) { el.classList.add("is-in"); });
  }

  // 2. Process line fills while scrolling through the steps.
  var steps = document.querySelector(".steps");
  if (steps) {
    var update = function () {
      var r = steps.getBoundingClientRect();
      var vh = window.innerHeight;
      var p = (vh * 0.7 - r.top) / r.height;
      steps.style.setProperty("--p", Math.max(0, Math.min(1, p)).toFixed(3));
    };
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    update();
  }

  // 3. Phone mockup: scan beam sweeps the photo, then rests. Loops calmly.
  var phone = document.querySelector(".phone");
  if (!phone) return;
  var status = phone.querySelector(".status");
  // Only the beam moves; the result stays fully readable at all times.
  function cycle() {
    phone.setAttribute("data-state", "scan");
    if (status) status.textContent = document.documentElement.lang === "de" ? "Foto wird analysiert …" : "Analysing photo …";
    setTimeout(function () {
      phone.setAttribute("data-state", "done");
      if (status) status.textContent = document.documentElement.lang === "de" ? "Ergebnis fertig · 2 Prüfungen offen" : "Result ready · 2 checks open";
    }, 2400);
  }
  cycle();
  setInterval(cycle, 9000);
})();
