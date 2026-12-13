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

// Feinschliff Dez. 2026: Maus-Licht, Handy-Neigung, Kärtchen, Wort-Einblendung, aktiver Schritt, Kachel-Einblendung
(function(){
 var reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
 var hero=document.querySelector('.navy.has-bg');
 if(hero){var s=document.createElement('div');s.className='hero-spot';hero.prepend(s);
  hero.addEventListener('pointermove',function(e){var r=hero.getBoundingClientRect();hero.style.setProperty('--mx',(e.clientX-r.left)+'px');hero.style.setProperty('--my',(e.clientY-r.top)+'px');
   var ph=document.querySelector('.phone');if(ph&&!reduce){var x=(e.clientX/innerWidth-.5),y=(e.clientY/innerHeight-.5);ph.style.setProperty('--ry',(x*16-4)+'deg');ph.style.setProperty('--rx',(-y*10)+'deg');}});}
 var fig=document.querySelector('.phone-fig');
 if(fig){var de=(document.documentElement.lang||'').indexOf('de')===0;fig.insertAdjacentHTML('beforeend',de?'<div class="chip c-a" aria-hidden="true">Erkannt<b>Kettenritzel</b><i>420 · 13 Zähne</i></div><div class="chip c-b" aria-hidden="true">Nächster Schritt<b>Seitenansicht</b><i>dann nachmessen</i></div>':'<div class="chip c-a" aria-hidden="true">Detected<b>Chain sprocket</b><i>420 · 13 teeth</i></div><div class="chip c-b" aria-hidden="true">Next step<b>Side view</b><i>then measure</i></div>');}
 document.querySelectorAll('.tile').forEach(function(t){var g=document.createElement('span');g.className='glow';t.prepend(g);
  t.addEventListener('pointermove',function(e){var r=t.getBoundingClientRect();t.style.setProperty('--tx',(e.clientX-r.left)+'px');t.style.setProperty('--ty',(e.clientY-r.top)+'px');});});
 document.querySelectorAll('.sec-head h2, .cta h2').forEach(function(h){
  var i=0;h.innerHTML=h.textContent.split(' ').map(function(w){return '<span class="w" style="transition-delay:'+(i++*70)+'ms">'+w+'</span>';}).join(' ');
  new IntersectionObserver(function(es,o){es.forEach(function(e){if(e.isIntersecting){h.classList.add('is-words');o.disconnect();}});},{threshold:.4}).observe(h);});
 var steps=[].slice.call(document.querySelectorAll('.step'));
 function upd(){var mid=innerHeight*.55,best=null,bd=1e9;steps.forEach(function(s){var r=s.getBoundingClientRect(),d=Math.abs(r.top+r.height/2-mid);if(d<bd){bd=d;best=s;}});steps.forEach(function(s){s.classList.toggle('on',s===best);});}
 addEventListener('scroll',upd,{passive:true});upd();
})();

(function(){
 var tiles=[].slice.call(document.querySelectorAll('.bento .tile'));
 if(!('IntersectionObserver' in window)){tiles.forEach(function(t){t.classList.add('t-in');});return;}
 tiles.forEach(function(t,i){t.style.setProperty('--td',((i%2)*120)+'ms');});
 var io=new IntersectionObserver(function(es){es.forEach(function(e){if(e.isIntersecting){e.target.classList.add('t-in');io.unobserve(e.target);}});},{threshold:.25,rootMargin:'0px 0px -8% 0px'});
 tiles.forEach(function(t){io.observe(t);});
})();

