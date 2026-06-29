/* ============================================================
   SFX — Efectos MLG 100% sintetizados con Web Audio API.
   Sin archivos externos (cero copyright). Respeta MUTE.
   Se inicializa con el primer gesto del usuario (botón INICIAR).
   ============================================================ */
(function () {
  "use strict";

  var ctx = null;
  var master = null;
  var muted = false;

  function ensure() {
    if (ctx) return ctx;
    try {
      var AC = window.AudioContext || window.webkitAudioContext;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.5;
      master.connect(ctx.destination);
    } catch (e) {
      ctx = null;
    }
    return ctx;
  }

  function ready() {
    if (!ctx) ensure();
    if (ctx && ctx.state === "suspended") ctx.resume();
    return ctx && !muted;
  }

  // ---- helpers ----------------------------------------------------------
  function env(node, t0, dur, peak, atk, rel) {
    atk = atk == null ? 0.008 : atk;
    rel = rel == null ? Math.min(0.12, dur * 0.5) : rel;
    var g = node.gain;
    g.cancelScheduledValues(t0);
    g.setValueAtTime(0.0001, t0);
    g.exponentialRampToValueAtTime(Math.max(0.0002, peak), t0 + atk);
    g.setValueAtTime(Math.max(0.0002, peak), t0 + Math.max(atk, dur - rel));
    g.exponentialRampToValueAtTime(0.0001, t0 + dur);
  }

  function tone(opts) {
    if (!ctx) return;
    var o = ctx.createOscillator();
    var g = ctx.createGain();
    o.type = opts.type || "sawtooth";
    o.frequency.setValueAtTime(opts.f, opts.t0);
    if (opts.f2 != null) o.frequency.exponentialRampToValueAtTime(opts.f2, opts.t0 + opts.dur);
    if (opts.detune) o.detune.value = opts.detune;
    var dest = opts.dest || master;
    if (opts.lp) {
      var lp = ctx.createBiquadFilter();
      lp.type = "lowpass";
      lp.frequency.value = opts.lp;
      o.connect(g); g.connect(lp); lp.connect(dest);
    } else {
      o.connect(g); g.connect(dest);
    }
    env(g, opts.t0, opts.dur, opts.peak == null ? 0.4 : opts.peak, opts.atk, opts.rel);
    o.start(opts.t0);
    o.stop(opts.t0 + opts.dur + 0.05);
  }

  function noiseBurst(t0, dur, peak, lp) {
    if (!ctx) return;
    var n = Math.floor(ctx.sampleRate * dur);
    var buf = ctx.createBuffer(1, n, ctx.sampleRate);
    var d = buf.getChannelData(0);
    for (var i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
    var src = ctx.createBufferSource();
    src.buffer = buf;
    var g = ctx.createGain();
    g.gain.value = peak == null ? 0.3 : peak;
    if (lp) {
      var f = ctx.createBiquadFilter();
      f.type = "lowpass"; f.frequency.value = lp;
      src.connect(g); g.connect(f); f.connect(master);
    } else {
      src.connect(g); g.connect(master);
    }
    src.start(t0); src.stop(t0 + dur);
  }

  // The classic MLG airhorn: buzzy detuned saws + tremolo gate.
  function airhorn(t0, dur, baseFreq) {
    if (!ctx) return;
    baseFreq = baseFreq || 415;
    dur = dur || 0.55;
    var bus = ctx.createGain();
    bus.gain.value = 0.0001;
    var shaper = ctx.createWaveShaper();
    var curve = new Float32Array(257);
    for (var i = 0; i < 257; i++) { var x = (i / 128) - 1; curve[i] = Math.tanh(x * 2.2); }
    shaper.curve = curve;
    var lp = ctx.createBiquadFilter();
    lp.type = "lowpass"; lp.frequency.value = 3200;
    bus.connect(shaper); shaper.connect(lp); lp.connect(master);

    var freqs = [baseFreq, baseFreq * 1.003, baseFreq * 0.5, baseFreq * 1.5];
    freqs.forEach(function (f, k) {
      var o = ctx.createOscillator();
      o.type = "sawtooth";
      o.frequency.value = f;
      var og = ctx.createGain();
      og.gain.value = k < 2 ? 0.5 : 0.22;
      o.connect(og); og.connect(bus);
      o.start(t0); o.stop(t0 + dur + 0.05);
    });
    // tremolo "blare"
    var lfo = ctx.createOscillator();
    lfo.type = "square"; lfo.frequency.value = 11;
    var lfoG = ctx.createGain(); lfoG.gain.value = 0.12;
    lfo.connect(lfoG); lfoG.connect(bus.gain);
    lfo.start(t0); lfo.stop(t0 + dur + 0.05);
    // overall envelope
    var g = bus.gain;
    g.setValueAtTime(0.0001, t0);
    g.exponentialRampToValueAtTime(0.5, t0 + 0.03);
    g.setValueAtTime(0.5, t0 + dur - 0.08);
    g.exponentialRampToValueAtTime(0.0001, t0 + dur);
  }

  // ---- public sounds ----------------------------------------------------
  var SFX = {
    setMuted: function (m) { muted = !!m; },
    isMuted: function () { return muted; },
    unlock: function () { ensure(); ready(); },

    hitmarker: function () {
      if (!ready()) return;
      var t = ctx.currentTime;
      tone({ f: 2100, type: "square", t0: t, dur: 0.05, peak: 0.22, lp: 6000 });
      noiseBurst(t, 0.04, 0.18, 7000);
    },

    correct: function () {
      if (!ready()) return;
      var t = ctx.currentTime;
      airhorn(t, 0.4, 466);
      tone({ f: 988, f2: 1319, type: "triangle", t0: t, dur: 0.18, peak: 0.3, lp: 5000 });
    },

    wrong: function () {
      if (!ready()) return;
      var t = ctx.currentTime;
      // sad trombone: womp - womp - womp - waaahh
      var seq = [233, 207, 185];
      seq.forEach(function (f, i) {
        tone({ f: f, type: "sawtooth", t0: t + i * 0.17, dur: 0.16, peak: 0.32, lp: 1400 });
      });
      var t4 = t + 3 * 0.17;
      tone({ f: 175, f2: 110, type: "sawtooth", t0: t4, dur: 0.55, peak: 0.36, lp: 1200, rel: 0.3 });
    },

    streak: function (level) {
      if (!ready()) return;
      var t = ctx.currentTime;
      var n = Math.min(4, Math.max(1, Math.floor(level / 2)));
      for (var i = 0; i < n; i++) {
        airhorn(t + i * 0.12, 0.3, 415 + i * 60);
      }
    },

    fanfare: function () {
      if (!ready()) return;
      var t = ctx.currentTime;
      var notes = [523, 659, 784, 1047];
      notes.forEach(function (f, i) {
        tone({ f: f, type: "square", t0: t + i * 0.13, dur: 0.16, peak: 0.28, lp: 6000 });
        tone({ f: f, type: "triangle", t0: t + i * 0.13, dur: 0.16, peak: 0.18 });
      });
      var tEnd = t + 4 * 0.13;
      [523, 659, 784, 1047].forEach(function (f) {
        tone({ f: f, type: "triangle", t0: tEnd, dur: 0.7, peak: 0.18, rel: 0.4 });
      });
      airhorn(tEnd, 0.6, 622);
    },

    wasted: function () {
      if (!ready()) return;
      var t = ctx.currentTime;
      // mournful descending detuned drone
      tone({ f: 220, f2: 110, type: "sawtooth", t0: t, dur: 1.6, peak: 0.3, lp: 900, rel: 0.8 });
      tone({ f: 221.5, f2: 110.7, type: "sawtooth", t0: t, dur: 1.6, peak: 0.22, lp: 900, rel: 0.8 });
      tone({ f: 330, f2: 165, type: "sine", t0: t + 0.1, dur: 1.5, peak: 0.16, rel: 0.7 });
    },

    tick: function () {
      if (!ready()) return;
      var t = ctx.currentTime;
      tone({ f: 880, type: "square", t0: t, dur: 0.04, peak: 0.16, lp: 4000 });
    },

    timeup: function () {
      if (!ready()) return;
      var t = ctx.currentTime;
      airhorn(t, 0.9, 311);
    },

    welcome: function () {
      if (!ready()) return;
      var t = ctx.currentTime;
      airhorn(t, 0.7, 415);
      airhorn(t + 0.18, 0.6, 554);
    }
  };

  window.SFX = SFX;
})();
