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

  /* 4 Grafiken in den Kacheln (Funktionen) */
  var tiles = document.querySelectorAll('.bento .tile');
  var K = de ? {
    m1: 'Prägung „420-13T“', m1s: 'abgelesen', m2: '13 Zähne, Kettenprofil', m2s: 'gezählt', m3: 'Innendurchmesser', m3s: 'mit Messschieber prüfen', conf: 'Sicherheit', cap: 'max. 95 %',
    srch: 'Ritzel, Lager, O-Ring …', l1: 'Ritzel 420-13T', l1s: 'Antrieb · 13 Zähne', l1t: 'geprüft', l2: 'Kugellager', l2s: 'Notiz: Lüfter Halle 2', l2t: 'Notiz', l3: 'O-Ring', l3s: 'Ø von Hand korrigiert', l3t: 'korrigiert',
    rep: 'Prüfbericht', part: 'Ritzel 420-13T',
    dev: 'Auf deinem Gerät', d1: 'Scan-Verlauf', d2: 'Bekannte Teile', d3: 'Projekte', n1: 'Kein Konto', n2: 'Keine Cloud', n3: 'Kein Tracking'
  } : {
    m1: 'Marking “420-13T”', m1s: 'read', m2: '13 teeth, chain profile', m2s: 'counted', m3: 'Inner diameter', m3s: 'check with calipers', conf: 'Confidence', cap: 'max. 95 %',
    srch: 'Sprocket, bearing, O-ring …', l1: 'Sprocket 420-13T', l1s: 'Drive · 13 teeth', l1t: 'verified', l2: 'Ball bearing', l2s: 'Note: fan, hall 2', l2t: 'note', l3: 'O-ring', l3s: 'Ø corrected by hand', l3t: 'corrected',
    rep: 'Inspection report', part: 'Sprocket 420-13T',
    dev: 'On your device', d1: 'Scan history', d2: 'Known parts', d3: 'Projects', n1: 'No account', n2: 'No cloud', n3: 'No tracking'
  };
  var ico = {
    ok: '<svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
    q: '<svg viewBox="0 0 24 24"><path d="M3 12h4M17 12h4M7 8v8M17 8v8M7 12h10"/></svg>',
    search: '<svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/></svg>',
    note: '<svg viewBox="0 0 24 24"><path d="M5 19l1-4L16 5l3 3L9 18z"/></svg>',
    fix: '<svg viewBox="0 0 24 24"><path d="M4 12a8 8 0 1 0 2.5-5.8"/><path d="M4 4v5h5"/></svg>',
    bear: '<svg viewBox="0 0 40 40"><circle cx="20" cy="20" r="16"/><circle cx="20" cy="20" r="7"/><g class="balls"><circle cx="20" cy="8.5" r="2.6"/><circle cx="31.5" cy="20" r="2.6"/><circle cx="20" cy="31.5" r="2.6"/><circle cx="8.5" cy="20" r="2.6"/><circle cx="28.1" cy="11.9" r="2.6"/><circle cx="28.1" cy="28.1" r="2.6"/><circle cx="11.9" cy="28.1" r="2.6"/><circle cx="11.9" cy="11.9" r="2.6"/></g></svg>',
    oring: '<svg viewBox="0 0 40 40"><circle cx="20" cy="20" r="12.5" class="thick"/></svg>',
    lock: '<svg viewBox="0 0 24 24"><rect x="4.5" y="10.5" width="15" height="10" rx="2.5"/><path d="M8 10.5V7.5a4 4 0 0 1 8 0v3"/></svg>',
    user: '<svg viewBox="0 0 24 24"><circle cx="12" cy="8.5" r="3.8"/><path d="M4.5 20c1.2-3.8 4-5.5 7.5-5.5s6.3 1.7 7.5 5.5"/></svg>',
    cloud: '<svg viewBox="0 0 24 24"><path d="M7 18.5h10.5a4 4 0 0 0 .6-7.95A6 6 0 0 0 6.6 9.6 4.5 4.5 0 0 0 7 18.5z"/></svg>',
    eye: '<svg viewBox="0 0 24 24"><path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="3"/></svg>'
  };
  var vis = [
    '<div class="ev"><figure class="ev-ph"><img src="' + src + '" alt=""><span class="pin p1">1</span><span class="pin p2">2</span><span class="pin p3">?</span><span class="ev-scan"></span></figure>' +
      '<ol class="ev-l"><li><b>1</b><span>' + K.m1 + '<small>' + K.m1s + '</small></span><i>' + ico.ok + '</i></li>' +
      '<li><b>2</b><span>' + K.m2 + '<small>' + K.m2s + '</small></span><i>' + ico.ok + '</i></li>' +
      '<li class="q"><b>?</b><span>' + K.m3 + '<small>' + K.m3s + '</small></span><i>' + ico.q + '</i></li></ol>' +
      '<div class="ev-g"><svg viewBox="0 0 120 120"><circle class="bg" cx="60" cy="60" r="52"/><circle class="fg" cx="60" cy="60" r="52"/><circle class="cap" cx="60" cy="60" r="52"/></svg><strong><span class="ev-n">85</span><small>%</small></strong><em>' + K.conf + '</em></div></div>',
    '<div class="lib2"><div class="lib-s">' + ico.search + '<span>' + K.srch + '</span><kbd>3</kbd></div><ul>' +
      '<li><span class="th"><img src="' + src + '" alt=""></span><span class="nm">' + K.l1 + '<small>' + K.l1s + '</small></span><em class="st ok">' + ico.ok + K.l1t + '</em></li>' +
      '<li><span class="th">' + ico.bear + '</span><span class="nm">' + K.l2 + '<small>' + K.l2s + '</small></span><em class="st note">' + ico.note + K.l2t + '</em></li>' +
      '<li><span class="th">' + ico.oring + '</span><span class="nm">' + K.l3 + '<small>' + K.l3s + '</small></span><em class="st fix">' + ico.fix + K.l3t + '</em></li></ul></div>',
    '<div class="rep2"><div class="doc d-csv"><span class="tag">CSV</span><i class="cg"></i></div>' +
      '<div class="doc d-json"><span class="tag">JSON</span><code>{<br>&nbsp;"part": "' + K.part.split(' ')[0] + '",<br>&nbsp;"conf": 0.85<br>}</code></div>' +
      '<div class="doc d-pdf"><div class="dh"><i></i>' + K.rep + '</div><img src="' + src + '" alt=""><b>' + K.part + '</b><div class="dl"><i></i><i></i><i></i></div><div class="dc"><span></span>85 %</div><span class="tag">PDF</span></div></div>',
    '<div class="loc2"><div class="ph2"><span class="ph-n"></span><small>' + K.dev + '</small><div class="ph-r"><i></i>' + K.d1 + '</div><div class="ph-r"><i></i>' + K.d2 + '</div><div class="ph-r"><i></i>' + K.d3 + '</div><span class="shield">' + ico.lock + '</span></div>' +
      '<ul class="no2"><li><span class="ic">' + ico.user + '</span>' + K.n1 + '</li><li><span class="ic">' + ico.cloud + '</span>' + K.n2 + '</li><li><span class="ic">' + ico.eye + '</span>' + K.n3 + '</li></ul></div>'
  ];
  [].forEach.call(tiles, function (t, i) { var h = t.querySelector('h3'); if (h && vis[i]) { t.classList.add('has-vis', 'v' + (i + 1)); h.insertAdjacentHTML('afterend', '<div class="vis" aria-hidden="true">' + vis[i] + '</div>'); } });
  /* Sicherheit zählt hoch, wenn die Kachel erscheint */
  var evn = document.querySelector('.ev-n');
  if (evn && !reduce && !shot && 'MutationObserver' in window) {
    var t1 = evn.closest('.tile'); evn.textContent = '0';
    new MutationObserver(function (ms, ob) { if (!t1.classList.contains('t-in')) return; ob.disconnect();
      var t0 = performance.now() + 500; (function st(n) { var k = Math.max(0, Math.min((n - t0) / 1400, 1)), e = 1 - Math.pow(1 - k, 3); evn.textContent = Math.round(85 * e); if (k < 1) requestAnimationFrame(st); })(t0);
    }).observe(t1, { attributes: true, attributeFilter: ['class'] });
  }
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
