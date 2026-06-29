/* ============================================================
   QUIZ ENGINE — RACP :: IDONEIDAD MLG EDITION
   ============================================================ */
(function () {
  "use strict";

  // ---- CONFIG ----------------------------------------------------------
  var CONFIG = {
    player: "Kamikaze940",     // se puede sobreescribir con ?name=...
    questionCount: 40,         // se muestran 40 de las 41 del banco
    passPct: 90,               // % para aprobar (modo HARDCORE)
    totalTimeSec: 12 * 60,     // timer GLOBAL
    feedbackDelayMs: 1150
  };
  // permitir personalizar por URL: ...?name=ElNombre
  try {
    var pn = new URLSearchParams(location.search).get("name");
    if (pn && pn.trim()) CONFIG.player = pn.trim().slice(0, 24);
  } catch (e) {}

  // ---- DOM -------------------------------------------------------------
  var $ = function (id) { return document.getElementById(id); };
  var screens = {
    splash: $("screen-splash"),
    quiz: $("screen-quiz"),
    results: $("screen-results")
  };

  // ---- STATE -----------------------------------------------------------
  var run = [], idx = 0, answers = [], ok = 0, bad = 0;
  var streak = 0, maxStreak = 0, locked = false, finished = false;
  var timer = null, timeLeft = 0;
  var lastPct = 0, lastPass = false, showAllReview = false;

  // ---- UTILS -----------------------------------------------------------
  function shuffle(a) {
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }
  function mmss(s) {
    s = Math.max(0, Math.floor(s));
    var m = Math.floor(s / 60), ss = s % 60;
    return m + ":" + (ss < 10 ? "0" : "") + ss;
  }
  function show(name) {
    Object.keys(screens).forEach(function (k) {
      screens[k].classList.toggle("active", k === name);
    });
    window.scrollTo(0, 0);
  }

  // ---- BUILD RUN -------------------------------------------------------
  function buildRun() {
    var pool = (window.QUESTIONS || []).slice();
    shuffle(pool);
    var picked = pool.slice(0, Math.min(CONFIG.questionCount, pool.length));
    return picked.map(function (q) {
      var opts = q.options.map(function (text, i) {
        return { text: text, correct: i === q.correctIndex };
      });
      shuffle(opts);
      var ci = opts.findIndex(function (o) { return o.correct; });
      return { n: q.n, q: q.q, opts: opts, correctIdx: ci };
    });
  }

  // ---- FX HELPERS ------------------------------------------------------
  function flash(color) {
    var f = $("flash");
    f.style.background = color;
    f.classList.remove("go");
    void f.offsetWidth;
    f.classList.add("go");
  }
  function ksName(s) {
    if (s >= 12) return "M-M-M-MONSTER KILL!!!";
    return ({
      2: "DOUBLE KILL", 3: "TRIPLE KILL", 4: "MULTI KILL", 5: "ULTRA KILL",
      6: "MEGA KILL", 7: "MONSTER KILL", 8: "UNSTOPPABLE", 9: "WICKED SICK",
      10: "GODLIKE", 11: "BEYOND GODLIKE"
    })[s] || null;
  }
  function killstreakCallout(s) {
    var name = ksName(s);
    if (!name) return;
    var el = $("killstreak"), t = $("ks-text");
    t.textContent = name;
    el.classList.remove("go");
    void el.offsetWidth;
    el.classList.add("go");
    flash("rgba(255,122,24,.5)");
    if (window.SFX) SFX.streak(s);
  }

  function spawnEmojis(n) {
    var field = $("emoji-field");
    if (!field) return;
    var set = ["🌮", "🥤", "😎", "🔥", "💀", "🎮", "💯", "👽", "🛩️", "✈️", "🍕", "🕹️"];
    var html = "";
    for (var i = 0; i < n; i++) {
      var e = set[Math.floor(Math.random() * set.length)];
      var left = Math.random() * 100;
      var size = 1.4 + Math.random() * 2.4;
      var dur = 9 + Math.random() * 12;
      var delay = -Math.random() * dur;
      html += "<span class='floatmoji' style='left:" + left + "vw;font-size:" + size +
        "rem;animation-duration:" + dur + "s;animation-delay:" + delay + "s'>" + e + "</span>";
    }
    field.innerHTML = html;
  }

  function confetti() {
    var c = $("confetti");
    var set = ["🌮", "🥤", "😎", "🔥", "💯", "🏆", "🎉", "⭐", "💚"];
    var html = "";
    for (var i = 0; i < 90; i++) {
      var e = set[Math.floor(Math.random() * set.length)];
      var left = Math.random() * 100;
      var dur = 2.2 + Math.random() * 2.8;
      var delay = Math.random() * 1.2;
      var size = 1.1 + Math.random() * 1.6;
      html += "<span class='confetto' style='left:" + left + "vw;font-size:" + size +
        "rem;animation-duration:" + dur + "s;animation-delay:" + delay + "s'>" + e + "</span>";
    }
    c.innerHTML = html;
    setTimeout(function () { c.innerHTML = ""; }, 6000);
  }

  // ---- RENDER QUESTION -------------------------------------------------
  function renderQuestion() {
    var cur = run[idx];
    $("q-progress").textContent = (idx + 1) + "/" + run.length;
    $("q-tag").textContent = "Q" + (idx + 1);
    $("q-text").textContent = cur.q;

    var box = $("options");
    box.classList.remove("options-locked");
    box.innerHTML = "";
    cur.opts.forEach(function (o, i) {
      var b = document.createElement("button");
      b.type = "button";
      b.className = "opt";
      b.setAttribute("data-i", i);
      b.innerHTML = "<span class='letter'>" + "ABC".charAt(i) + "</span><span class='otext'></span>";
      b.querySelector(".otext").textContent = o.text;
      b.addEventListener("click", function () { answer(i); });
      box.appendChild(b);
    });

    $("progressfill").style.width = (idx / run.length * 100) + "%";
    locked = false;

    // mini fade-in del panel
    var p = $("question-panel");
    p.style.animation = "none"; void p.offsetWidth; p.style.animation = "screenIn .35s ease both";
  }

  // ---- ANSWER ----------------------------------------------------------
  function answer(choice) {
    if (locked || finished) return;
    locked = true;
    var cur = run[idx];
    var box = $("options");
    box.classList.add("options-locked");
    if (window.SFX) SFX.hitmarker();

    var isCorrect = choice === cur.correctIdx;
    answers[idx] = { chosen: choice, correct: isCorrect };

    var btns = box.querySelectorAll(".opt");
    btns.forEach(function (b, i) {
      if (i === cur.correctIdx) b.classList.add("correct");
      else if (i === choice) b.classList.add("wrong");
      else b.classList.add("dim");
    });

    if (isCorrect) {
      ok++; streak++; if (streak > maxStreak) maxStreak = streak;
      flash("rgba(35,255,122,.45)");
      if (window.SFX) SFX.correct();
      killstreakCallout(streak);
    } else {
      bad++; streak = 0;
      flash("rgba(255,59,92,.5)");
      if (window.SFX) SFX.wrong();
      screens.quiz.classList.remove("shake-screen");
      void screens.quiz.offsetWidth;
      screens.quiz.classList.add("shake-screen");
    }
    updateHud();
    setTimeout(next, CONFIG.feedbackDelayMs);
  }

  function next() {
    idx++;
    if (idx >= run.length) finish();
    else renderQuestion();
  }

  function updateHud() {
    $("score-ok").textContent = "✅" + ok;
    $("score-bad").textContent = "❌" + bad;
    var badge = $("streak-badge");
    if (streak >= 2) {
      $("streak-num").textContent = streak;
      badge.classList.add("show");
    } else {
      badge.classList.remove("show");
    }
  }

  // ---- TIMER -----------------------------------------------------------
  function startTimer() {
    timeLeft = CONFIG.totalTimeSec;
    updateTimer();
    timer = setInterval(function () {
      timeLeft--;
      updateTimer();
      if (timeLeft <= 10 && timeLeft > 0 && window.SFX) SFX.tick();
      if (timeLeft <= 0) {
        clearInterval(timer); timer = null;
        if (window.SFX) SFX.timeup();
        finish(true);
      }
    }, 1000);
  }
  function updateTimer() {
    var t = $("timer");
    t.textContent = mmss(timeLeft);
    t.classList.toggle("warn", timeLeft <= 60);
  }

  // ---- FINISH / RESULTS ------------------------------------------------
  function finish(timedOut) {
    if (finished) return;
    finished = true;
    if (timer) { clearInterval(timer); timer = null; }
    $("progressfill").style.width = "100%";

    var total = run.length;
    var unanswered = total - ok - bad;
    var pct = Math.round((ok / total) * 100);
    var pass = pct >= CONFIG.passPct;
    var precision = (ok + bad) > 0 ? Math.round((ok / (ok + bad)) * 100) : 0;
    var usedSec = CONFIG.totalTimeSec - timeLeft;
    lastPct = pct; lastPass = pass;

    // banner
    var banner = $("result-banner"), sub = $("result-sub");
    var name = CONFIG.player;
    if (pass) {
      banner.textContent = pct >= 100 ? "FLAWLESS VICTORY" : "GG EZ — VICTORY ROYALE";
      banner.className = "result-banner win";
      sub.innerHTML = "🏆 <b>" + esc(name) + "</b> es un <b>360 NOSCOPER</b> de la aeronavegabilidad. La AAC tiembla. 😎🌮";
    } else {
      banner.textContent = timedOut ? "TIME'S UP — WASTED" : "WASTED";
      banner.className = "result-banner lose";
      sub.innerHTML = "💀 " + (timedOut ? "Se te acabó el tiempo, " : "Casi, ") + "<b>" + esc(name) + "</b>… <b>git gud</b> y reintentá. Necesitás " + CONFIG.passPct + "% para la idoneidad.";
    }

    // ring
    var ring = $("score-ring");
    ring.style.setProperty("--pct", pct);
    ring.style.setProperty("--ring-color", pass ? "#39ff14" : "#ff3b5c");
    $("result-pct").textContent = pct + "%";
    $("result-frac").textContent = ok + "/" + total;

    // stats
    $("stats").innerHTML = [
      stat("✅", ok, "ACIERTOS"),
      stat("❌", bad, "ERRORES"),
      stat("⌛", unanswered, "SIN RESP."),
      stat("🔥", maxStreak, "KILLSTREAK MÁX"),
      stat("⏱", mmss(usedSec), "TIEMPO"),
      stat("🎯", precision + "%", "PRECISIÓN")
    ].join("");

    renderReview();

    show("results");
    if (pass) { confetti(); spawnEmojis(40); if (window.SFX) SFX.fanfare(); }
    else { if (window.SFX) SFX.wasted(); }
  }

  function stat(emoji, val, label) {
    return "<div class='stat'><div class='sv'>" + emoji + " " + esc(String(val)) +
      "</div><div class='sl'>" + label + "</div></div>";
  }

  function renderReview() {
    var wrap = $("review");
    var html = "";
    run.forEach(function (cur, i) {
      var a = answers[i];
      var status = !a ? "skipped" : (a.correct ? "passed" : "failed");
      if (!showAllReview && status === "passed") return;
      var badge = status === "passed" ? "<span class='badge bok'>OK</span>"
        : status === "failed" ? "<span class='badge bno'>FALLO</span>"
        : "<span class='badge bsk'>SIN RESP.</span>";
      var correctText = cur.opts[cur.correctIdx].text;
      var lines = "";
      if (status === "failed") {
        lines += "<div class='rev-line you'><span class='mk'>🔴 Tu respuesta:</span><span>" + esc(cur.opts[a.chosen].text) + "</span></div>";
        lines += "<div class='rev-line right'><span class='mk'>🟢 Correcta:</span><span>" + esc(correctText) + "</span></div>";
      } else if (status === "skipped") {
        lines += "<div class='rev-line right'><span class='mk'>🟢 Correcta:</span><span>" + esc(correctText) + "</span></div>";
      } else {
        lines += "<div class='rev-line right'><span class='mk'>🟢</span><span>" + esc(correctText) + "</span></div>";
      }
      html += "<div class='rev-item " + status + "'><div class='rev-q'>" + badge +
        esc(cur.q) + "</div>" + lines + "</div>";
    });
    if (!html) html = "<div class='rev-item passed'><div class='rev-q'>🔥 PERFECTO — no fallaste ni una. Activá «Ver todas» para repasar todo.</div></div>";
    wrap.innerHTML = html;
  }

  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  // ---- SHARE -----------------------------------------------------------
  function doShare() {
    var url = location.href.split("#")[0].split("?")[0];
    var txt = "😎 Saqué " + lastPct + "% en el Examen RACP :: MLG EDITION " +
      (lastPass ? "— GG EZ APROBADO 🏆🌮" : "— WASTED 💀") + ". ¿Te animás a superarme? ";
    if (navigator.share) {
      navigator.share({ title: "RACP :: MLG EDITION", text: txt, url: url }).catch(function () {});
      return;
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(txt + url).then(function () {
        shareMsg("📋 ¡Resultado + link copiados! Pegalo donde quieras.");
      }, function () { shareMsg("Copiá este link: " + url); });
    } else {
      shareMsg("Copiá este link: " + url);
    }
  }
  function shareMsg(m) { $("share-msg").textContent = m; }

  // ---- START -----------------------------------------------------------
  function start() {
    run = buildRun();
    idx = 0; answers = []; ok = 0; bad = 0; streak = 0; maxStreak = 0;
    locked = false; finished = false;
    $("streak-badge").classList.remove("show");
    updateHud();
    show("quiz");
    startTimer();
    renderQuestion();
  }

  // ---- MUTE ------------------------------------------------------------
  function loadMute() {
    var m = false;
    try { m = localStorage.getItem("mlg_mute") === "1"; } catch (e) {}
    applyMute(m);
  }
  function applyMute(m) {
    if (window.SFX) SFX.setMuted(m);
    var b = $("muteBtn");
    b.textContent = m ? "🔇" : "🔊";
    b.classList.toggle("muted", m);
    try { localStorage.setItem("mlg_mute", m ? "1" : "0"); } catch (e) {}
  }

  // ---- INIT ------------------------------------------------------------
  function init() {
    // textos personalizados
    $("player-name").textContent = CONFIG.player;
    $("rule-count").textContent = CONFIG.questionCount;
    $("rule-pass").textContent = CONFIG.passPct + "%";
    $("rule-time").textContent = mmss(CONFIG.totalTimeSec);

    spawnEmojis(22);
    loadMute();

    $("startBtn").addEventListener("click", function () {
      if (window.SFX) { SFX.unlock(); SFX.welcome(); }
      start();
    });
    $("retryBtn").addEventListener("click", function () {
      showAllReview = false; $("toggleAll").textContent = "Ver todas";
      start();
    });
    $("shareBtn").addEventListener("click", doShare);
    $("toggleAll").addEventListener("click", function () {
      showAllReview = !showAllReview;
      this.textContent = showAllReview ? "Solo fallos" : "Ver todas";
      renderReview();
    });
    $("muteBtn").addEventListener("click", function () {
      var willMute = !(window.SFX && SFX.isMuted());
      if (window.SFX) SFX.unlock();
      applyMute(willMute);
    });

    // teclado
    document.addEventListener("keydown", function (e) {
      if (screens.splash.classList.contains("active")) {
        if (e.key === "Enter" || e.key === " ") { e.preventDefault(); $("startBtn").click(); }
        return;
      }
      if (screens.quiz.classList.contains("active") && !locked) {
        var k = e.key.toLowerCase();
        if (k === "1" || k === "a") answer(0);
        else if (k === "2" || k === "b") answer(1);
        else if (k === "3" || k === "c") answer(2);
        return;
      }
      if (screens.results.classList.contains("active")) {
        if (e.key === "Enter") $("retryBtn").click();
      }
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else { init(); }
})();
