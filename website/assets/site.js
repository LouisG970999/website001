// TechSpec Scanner website. Mobile menu + motion. No tracking, no external requests.
(function () {
  var button = document.querySelector(".nav-toggle");
  var nav = document.getElementById("site-nav");
  if (button && nav) {
    button.addEventListener("click", function () {
      var open = nav.classList.toggle("open");
      button.setAttribute("aria-expanded", open ? "true" : "false");
    });
  }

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

  // 3. Phone mockup: scan, then show result and count confidence up. Loops calmly.
  var phone = document.querySelector(".phone");
  if (!phone) return;
  var status = phone.querySelector(".status");
  var count = phone.querySelector("[data-count]");
  var target = count ? Number(count.getAttribute("data-count")) : 0;
  function countUp() {
    if (!count) return;
    var start = null;
    function step(t) {
      if (start === null) start = t;
      var k = Math.min(1, (t - start) / 1200);
      count.textContent = Math.round(target * (1 - Math.pow(1 - k, 3)));
      if (k < 1) requestAnimationFrame(step);
    }
    requestAnimationFrame(step);
  }
  function cycle() {
    phone.setAttribute("data-state", "scan");
    if (status) status.textContent = "Analysing photo …";
    if (count) count.textContent = "0";
    setTimeout(function () {
      phone.setAttribute("data-state", "done");
      if (status) status.textContent = "Result ready · verify width";
      countUp();
    }, 2400);
  }
  cycle();
  setInterval(cycle, 9000);
})();
