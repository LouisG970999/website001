// Bewegung und Grafiken (17.12.2026): Scan-Ablauf im Handy, Prüfhinweis, Bilder zu den vier Schritten,
// Mini-Grafiken in den Kacheln, Lesefortschritt. Texte DE/EN in T.
(function () {
  var reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var shot = location.hash === '#shot';
  var de = (document.documentElement.lang || '').indexOf('de') === 0;
  var img = document.querySelector('.shot img');
  var src = img ? img.getAttribute('src') : '/assets/img/scan-sprocket-420-13t.jpg?v=3';
  var T = de ? {
    tipT: 'Prüfhinweis', tipB: 'Bohrung ist verzahnt.', tipI: 'Innendurchmesser mit dem Messschieber prüfen, bevor du bestellst.',
    s0: 'Foto wird geprüft …', s1: 'Foto wird analysiert …', s2: 'Ergebnis fertig · 2 Prüfungen offen',
    slots: 'Geführte Fotoplätze', of4: ' von 4 Fotos', ov: 'Übersicht', lab: 'Beschriftung', side: 'Seitenansicht', scale: 'Maßstab',
    ctx: 'Kontext ergänzen', opt: 'optional', use: 'Wofür ist das Teil?', useT: 'Kettenantrieb vorne, Kette 420', dims: 'Bekannte Maße', dimsT: 'Zähne: 13', go: 'Analysieren',
    ev: 'Begründung · Ritzel', open: '2 Prüfungen offen', e1: 'Prägung „420-13T“ gelesen', e1s: 'Prägung „420-13T“', e2: '13 Zähne, Kettenprofil', e3: 'Bohrung, Innendurchmesser', vis: 'sichtbar', chk: 'nachmessen', conf: 'Sicherheit',
    rep: 'Bericht · Ritzel 420-13T', loc: 'lokal', part: 'Ritzel', pdf: 'Prüfbericht', json: 'Rohdaten', csv: 'Tabelle', zip: 'Sicherung',
    lib: ['Ritzel 420-13T', 'geprüft', 'Kugellager', 'mit Notiz', 'O-Ring', 'korrigiert'], lock: ['Konto', 'Cloud-Synchronisierung', 'Tracking'],
    how: '/de/ablauf.html', join: '/de/beta.html'
  } : {
    tipT: 'Check hint', tipB: 'The bore is splined.', tipI: 'Measure the inner diameter with calipers before you order.',
    s0: 'Checking photo …', s1: 'Analysing photo …', s2: 'Result ready · 2 checks open',
    slots: 'Guided photo slots', of4: ' of 4 photos', ov: 'Overview', lab: 'Marking', side: 'Side view', scale: 'Scale',
    ctx: 'Add context', opt: 'optional', use: 'What is the part for?', useT: 'Front chain drive, 420 chain', dims: 'Known dimensions', dimsT: 'Teeth: 13', go: 'Analyse',
    ev: 'Evidence · Sprocket', open: '2 checks open', e1: 'Marking “420-13T” read', e1s: 'Marking “420-13T”', e2: '13 teeth, chain profile', e3: 'Bore, inner diameter', vis: 'visible', chk: 'measure', conf: 'Confidence',
    rep: 'Report · Sprocket 420-13T', loc: 'local', part: 'Sprocket', pdf: 'Inspection report', json: 'Raw data', csv: 'Table', zip: 'Backup',
    lib: ['Sprocket 420-13T', 'verified', 'Ball bearing', 'with note', 'O-ring', 'corrected'], lock: ['Account', 'Cloud sync', 'Tracking'],
    how: '/how-it-works.html', join: '/beta.html'
  };
  /* alte Sprungmarken der Startseite (#how, #join) auf die neuen Unterseiten leiten */
  if (location.hash === '#how' && !document.getElementById('how')) location.replace(T.how);
  if (location.hash === '#join' && !document.getElementById('join')) location.replace(T.join);
  var sleep = function (ms) { return new Promise(function (r) { setTimeout(r, shot ? 0 : ms); }); };

  /* Fortschrittslinie */
  var bar = document.createElement('div'); bar.className = 'read-prog'; document.body.appendChild(bar);
  function prog() { var h = document.documentElement.scrollHeight - innerHeight; bar.style.transform = 'scaleX(' + (h > 0 ? Math.min(1, scrollY / h) : 0) + ')'; }
  addEventListener('scroll', prog, { passive: true }); prog();

  /* 2 Prüfhinweis-Kärtchen (Text wie ihn die App als Prüfanleitung ausgibt) */
  var fig = document.querySelector('.phone-fig');
  if (fig) {
    fig.insertAdjacentHTML('beforeend', '<div class="chip c-c" aria-hidden="true">' + T.tipT + '<b>' + T.tipB + '</b><i>' + T.tipI + '</i></div>');
  }

  /* 1 Scan-Ablauf: Ecken rasten ein, Strahl, Sicherheit zählt hoch, Felder erscheinen, dann Kärtchen */
  var phone = document.querySelector('.phone');
  if (phone && fig && !reduce && !shot) {
    var status = phone.querySelector('.status');
    var badge = phone.querySelector('.badge b');
    var fields = [].slice.call(phone.querySelectorAll('.fields div'));
    var chips = [].slice.call(fig.querySelectorAll('.chip'));
    var order = [fig.querySelector('.c-a'), fig.querySelector('.c-c'), fig.querySelector('.c-b')].filter(Boolean);
    var runs = 0, running = false;
    var count = function (to) { var t0 = performance.now(); (function st(n) { var k = Math.min((n - t0) / 1200, 1), e = 1 - Math.pow(1 - k, 4); badge.textContent = Math.round(to * e) + '%'; if (k < 1) requestAnimationFrame(st); })(t0); };
    var play = async function () {
      if (running || runs >= 3) return; running = true; runs++;
      fig.classList.add('seq'); chips.forEach(function (c) { c.classList.remove('on'); });
      phone.className = 'phone sq'; fields.forEach(function (f) { f.classList.remove('on'); }); badge.textContent = '0%';
      status.textContent = T.s0;
      await sleep(400); phone.classList.add('s1');
      await sleep(800); phone.classList.add('s2'); status.textContent = T.s1;
      await sleep(1500); phone.classList.add('s3'); count(85); status.textContent = T.s2;
      for (var i = 0; i < fields.length; i++) { await sleep(150); fields[i].classList.add('on'); }
      for (var j = 0; j < order.length; j++) { await sleep(450); order[j].classList.add('on'); }
      running = false;
    };
    // Startzustand fertig lassen, falls JS spät lädt; Ablauf nur, wenn das Handy sichtbar ist (max. 3 Mal)
    var io = new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) play(); }); }, { threshold: .5 });
    io.observe(phone);
    setInterval(function () { var r = phone.getBoundingClientRect(); if (r.top < innerHeight && r.bottom > 0 && !document.hidden) play(); }, 14000);
  }

  /* 3 Bilder zu den vier Schritten (nur PC/Tablet quer) */
  var steps = document.querySelector('.steps');
  if (steps) {
    var wrap = document.createElement('div'); wrap.className = 'steps-wrap';
    steps.parentNode.insertBefore(wrap, steps); wrap.appendChild(steps);
    var viz = document.createElement('div'); viz.className = 'steps-viz'; viz.setAttribute('aria-hidden', 'true');
    viz.innerHTML =
      '<div class="sv on"><div class="sv-h"><span>' + T.slots + '</span><b class="cnt">0' + T.of4 + '</b></div><div class="slots">' +
        '<div class="slot"><img src="' + src + '" alt=""><span>' + T.ov + '</span>+</div>' +
        '<div class="slot"><img src="' + src + '" alt="" style="transform-origin:50% 40%;object-position:50% 35%;scale:2"><span>' + T.lab + '</span>+</div>' +
        '<div class="slot"><span>' + T.side + '</span>+</div><div class="slot"><span>' + T.scale + '</span>+</div></div></div>' +
      '<div class="sv"><div class="sv-h"><span>' + T.ctx + '</span><b>' + T.opt + '</b></div>' +
        '<div class="inp"><small>' + T.use + '</small><div class="ty" data-t="' + T.useT + '"></div></div>' +
        '<div class="inp"><small>' + T.dims + '</small><div class="ty" data-t="' + T.dimsT + '"></div></div>' +
        '<div class="go"><span class="btnx">' + T.go + '</span><span class="bar"><i></i></span></div></div>' +
      '<div class="sv"><div class="sv-h"><span>' + T.ev + '</span><b>' + T.open + '</b></div><ul class="evl">' +
        '<li><span class="k">✓</span>' + T.e1 + '<em>' + T.vis + '</em></li>' +
        '<li><span class="k">✓</span>' + T.e2 + '<em>' + T.vis + '</em></li>' +
        '<li><span class="k q">?</span>' + T.e3 + '<em>' + T.chk + '</em></li></ul>' +
        '<div class="confl"><span>' + T.conf + '</span><span class="tr"><i></i></span><b>85%</b></div></div>' +
      '<div class="sv"><div class="sv-h"><span>' + T.rep + '</span><b>' + T.loc + '</b></div>' +
        '<div class="paper"><img src="' + src + '" alt=""><b>' + T.part + '</b><i></i><i style="width:70%"></i><i style="width:85%"></i></div>' +
        '<div class="xl"><div><span>PDF</span>' + T.pdf + '</div><div><span>JSON</span>' + T.json + '</div><div><span>CSV</span>' + T.csv + '</div><div><span>ZIP</span>' + T.zip + '</div></div></div>';
    wrap.appendChild(viz);
    var svs = [].slice.call(viz.querySelectorAll('.sv')), stepEls = [].slice.call(steps.querySelectorAll('.step')), cur = -1, tok = 0;
    var slots = [].slice.call(viz.querySelectorAll('.slot'));
    var run = async function (i) {
      var t = ++tok, alive = function () { return t === tok; };
      if (i === 0) { slots.forEach(function (s) { s.classList.remove('f'); }); for (var k = 0; k < 2; k++) { await sleep(350); if (!alive()) return; slots[k].classList.add('f'); viz.querySelector('.cnt').textContent = (k + 1) + T.of4; } }
      if (i === 1) { var tys = [].slice.call(viz.querySelectorAll('.ty')); tys.forEach(function (e) { e.textContent = ''; });
        for (var a = 0; a < tys.length; a++) { var s = tys[a].getAttribute('data-t'); for (var c = 1; c <= s.length; c++) { if (!alive()) return; tys[a].innerHTML = s.slice(0, c).replace(/</g, '&lt;') + '<span class="car"></span>'; await sleep(28); } tys[a].textContent = s; } }
    };
    var pick = function () {
      if (getComputedStyle(viz).display === 'none') return;
      var best = stepEls.findIndex(function (s) { return s.classList.contains('on'); }); if (best < 0) best = 0;
      if (best === cur) return; var prev = cur; cur = best;
      svs.forEach(function (v, k) { v.classList.toggle('on', k === cur); v.classList.toggle('out', k === prev); });
      setTimeout(function () { svs.forEach(function (v, k) { if (k !== cur) v.classList.remove('out'); }); }, 850);
      run(cur);
    };
    addEventListener('scroll', function () { requestAnimationFrame(pick); }, { passive: true }); addEventListener('resize', pick); setTimeout(pick, 50);
  }

  /* 4 Mini-Grafiken in den Kacheln */
  var tiles = document.querySelectorAll('.bento .tile');
  var vis = [
    '<div class="vrows"><div><i>✓</i>' + T.e1s + '<em>' + T.vis + '</em></div><div><i>✓</i>' + T.e2 + '<em>' + T.vis + '</em></div><div><i>?</i>' + T.e3 + '<em>' + T.chk + '</em></div></div><div class="vconf"><span>' + T.conf + '</span><span class="tr"><i></i></span><span>85%</span></div>',
    '<div class="vlib"><div>' + T.lib[0] + '<em>' + T.lib[1] + '</em></div><div>' + T.lib[2] + '<em>' + T.lib[3] + '</em></div><div>' + T.lib[4] + '<em>' + T.lib[5] + '</em></div></div>',
    '<div class="vfiles"><span style="--r:-6deg"><b>PDF</b></span><span><b>JSON</b></span><span style="--r:6deg"><b>CSV</b></span></div>',
    '<div class="vlock"><span class="lk"><svg viewBox="0 0 24 24" fill="none" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="10" width="16" height="11" rx="2.5"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/></svg></span><ul><li>' + T.lock[0] + '</li><li>' + T.lock[1] + '</li><li>' + T.lock[2] + '</li></ul></div>'
  ];
  [].forEach.call(tiles, function (t, i) { var h = t.querySelector('h3'); if (h && vis[i]) h.insertAdjacentHTML('afterend', '<div class="vis" aria-hidden="true">' + vis[i] + '</div>'); });
  if (shot || reduce) { [].forEach.call(tiles, function (t) { t.classList.add('t-in'); }); }
})();

// Beta-Anmeldung: E-Mail (+ Gerät) an den Beta-Server, der sie ins private Google Sheet schreibt.
(function () {
  var form = document.getElementById('signup');
  if (!form) return;
  var de = (document.documentElement.lang || '').indexOf('de') === 0;
  var M = de ? {
    mail: 'Bitte gib eine gültige E-Mail-Adresse ein.', consent: 'Bitte setz das Häkchen, damit wir dich anschreiben dürfen.',
    busy: 'Wird gesendet …', ok: 'Danke! Du bist eingetragen. Wir melden uns per E-Mail mit dem Zugang.',
    fail: 'Das hat gerade nicht geklappt. Schreib uns bitte direkt an die Adresse unten.', many: 'Zu viele Versuche. Bitte später nochmal oder direkt per E-Mail.'
  } : {
    mail: 'Please enter a valid email address.', consent: 'Please tick the box so we may contact you.',
    busy: 'Sending …', ok: 'Thanks! You are signed up. We will email you with access.',
    fail: 'That did not work right now. Please write to the address below instead.', many: 'Too many attempts. Please try later or email us directly.'
  };
  var st = form.querySelector('.su-status'), btn = form.querySelector('button[type=submit]');
  var email = form.elements.email, consent = form.elements.consent;
  function say(t, cls) { st.textContent = t; st.className = 'su-status' + (cls ? ' ' + cls : ''); }
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var v = email.value.trim();
    var valid = v.length <= 160 && /^[^\s@<>()",;:]+@[^\s@<>()",;:]+\.[a-z]{2,}$/i.test(v);
    email.setAttribute('aria-invalid', valid ? 'false' : 'true');
    if (!valid) { say(M.mail, 'err'); email.focus(); return; }
    if (!consent.checked) { say(M.consent, 'err'); consent.focus(); return; }
    btn.disabled = true; say(M.busy);
    fetch(form.getAttribute('data-endpoint'), {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: v, device: form.elements.device.value.trim(), website: form.elements.website.value, consent: true, lang: de ? 'de' : 'en' })
    }).then(function (r) {
      if (r.ok) { form.classList.add('done'); say(M.ok, 'ok'); if (window.goatcounter && window.goatcounter.count) window.goatcounter.count({ path: 'beta-anmeldung', event: true }); return; }
      say(r.status === 429 ? M.many : M.fail, 'err'); btn.disabled = false;
    }).catch(function () { say(M.fail, 'err'); btn.disabled = false; });
  });
})();
