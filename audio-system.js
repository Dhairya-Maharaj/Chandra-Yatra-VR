/**
 * Chandra Yatra VR - Procedural Web Audio + Bilingual Speech Synthesis Engine
 * Zero external MP3 dependencies; works reliably offline and on Meta Quest.
 */
window.CYAudio = (function () {
  let ctx = null;
  let masterGain = null;
  let ambientNodes = [];
  let ambientGain = null;
  let rocketNodes = [];
  let rocketGain = null;
  let muted = false;
  let unlocked = false;
  let activeScene = null;
  let noiseBuffer = null;

  function ensureContext() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
      masterGain = ctx.createGain();
      masterGain.gain.value = muted ? 0 : 0.72;
      masterGain.connect(ctx.destination);

      ambientGain = ctx.createGain();
      ambientGain.gain.value = 0.0;
      ambientGain.connect(masterGain);

      rocketGain = ctx.createGain();
      rocketGain.gain.value = 0.0;
      rocketGain.connect(masterGain);

      // Pre-build 2s pink-ish noise buffer
      const sr = ctx.sampleRate;
      noiseBuffer = ctx.createBuffer(1, sr * 2, sr);
      const data = noiseBuffer.getChannelData(0);
      let b0 = 0, b1 = 0, b2 = 0;
      for (let i = 0; i < data.length; i++) {
        const white = Math.random() * 2 - 1;
        b0 = 0.997 * b0 + white * 0.029;
        b1 = 0.985 * b1 + white * 0.032;
        b2 = 0.950 * b2 + white * 0.048;
        data[i] = Math.max(-1, Math.min(1, (b0 + b1 + b2 + white * 0.18) * 1.4));
      }
    }
    if (ctx.state === "suspended") {
      ctx.resume().catch(() => {});
    }
    unlocked = true;
    return ctx;
  }

  function stopList(list) {
    list.forEach((item) => {
      try {
        if (item.interval) clearInterval(item.interval);
        if (item.stop) item.stop();
        if (item.disconnect) item.disconnect();
      } catch (e) {}
    });
    list.length = 0;
  }

  function stopAmbient() {
    if (!ctx) return;
    const now = ctx.currentTime;
    try {
      ambientGain.gain.cancelScheduledValues(now);
      ambientGain.gain.setTargetAtTime(0, now, 0.25);
    } catch (e) {}
    const toStop = ambientNodes.slice();
    ambientNodes.length = 0;
    setTimeout(() => stopList(toStop), 700);
  }

  function stopRocket() {
    if (!ctx) return;
    const now = ctx.currentTime;
    try {
      rocketGain.gain.cancelScheduledValues(now);
      rocketGain.gain.setTargetAtTime(0, now, 0.35);
    } catch (e) {}
    const toStop = rocketNodes.slice();
    rocketNodes.length = 0;
    setTimeout(() => stopList(toStop), 900);
  }

  function makePad(freqs, targetGain, type = "sine", cutoff = 700) {
    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = cutoff;
    filter.connect(targetGain);
    ambientNodes.push(filter);

    freqs.forEach((f, idx) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = idx % 2 === 0 ? type : "triangle";
      osc.frequency.value = f;
      g.gain.value = 0.08 / Math.max(1, freqs.length * 0.55);
      osc.connect(g);
      g.connect(filter);
      osc.start();
      ambientNodes.push(osc, g);
    });
  }

  function playNote(freq, duration = 1.6, vol = 0.09, type = "sine", delay = 0) {
    const c = ensureContext();
    if (!c || muted) return;
    const t = c.currentTime + delay;
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.04);
    g.gain.exponentialRampToValueAtTime(0.0001, t + duration);
    osc.connect(g);
    g.connect(masterGain);
    osc.start(t);
    osc.stop(t + duration + 0.05);
  }

  function startSceneAmbient(sceneId) {
    const c = ensureContext();
    if (!c) return;
    if (activeScene === sceneId) return;
    activeScene = sceneId;
    stopAmbient();
    stopRocket();

    const now = c.currentTime;
    ambientGain.gain.cancelScheduledValues(now);
    ambientGain.gain.setValueAtTime(0.001, now);

    if (sceneId === "intro") {
      // Inspiring Indian-inspired tanpura drone + warm shimmering chord (Sa - Pa - Sa - Ga)
      makePad([130.81, 196.0, 261.63, 329.63, 392.0], ambientGain, "sawtooth", 520);
      ambientGain.gain.setTargetAtTime(0.45, now, 1.2);

      const notes = [261.63, 293.66, 329.63, 392.0, 523.25, 392.0, 329.63];
      let ni = 0;
      const iv = setInterval(() => {
        if (activeScene !== "intro") return;
        playNote(notes[ni % notes.length], 2.4, 0.055, "triangle");
        ni++;
      }, 2200);
      ambientNodes.push({ interval: iv });
    } else if (sceneId === "dream") {
      // Peaceful nighttime lullaby + soft breeze noise
      makePad([146.83, 220.0, 293.66], ambientGain, "sine", 420);
      const src = c.createBufferSource();
      src.buffer = noiseBuffer;
      src.loop = true;
      const bp = c.createBiquadFilter();
      bp.type = "bandpass";
      bp.frequency.value = 380;
      bp.Q.value = 0.8;
      const ng = c.createGain();
      ng.gain.value = 0.04;
      src.connect(bp);
      bp.connect(ng);
      ng.connect(ambientGain);
      src.start();
      ambientNodes.push(src, bp, ng);
      ambientGain.gain.setTargetAtTime(0.38, now, 1.0);

      // Gentle night cricket pulse
      const cricketIv = setInterval(() => {
        if (activeScene !== "dream" || muted) return;
        for (let k = 0; k < 3; k++) {
          playNote(3950 + Math.random() * 120, 0.06, 0.008, "sine", k * 0.09);
        }
      }, 2900);
      // Soft music-box lullaby
      const lullaby = [587.33, 523.25, 440.0, 523.25, 659.25, 587.33, 440.0, 392.0];
      let li = 0;
      const lulIv = setInterval(() => {
        if (activeScene !== "dream") return;
        playNote(lullaby[li % lullaby.length], 1.8, 0.032, "sine");
        li++;
      }, 1700);
      ambientNodes.push({ interval: cricketIv }, { interval: lulIv });
    } else if (sceneId === "launch") {
      // Subtle cockpit hum
      makePad([65.41, 130.81, 196.0], ambientGain, "sine", 260);
      ambientGain.gain.setTargetAtTime(0.26, now, 0.6);
    } else if (sceneId === "arrival") {
      // Deep orbital space hum
      makePad([55.0, 82.41, 110.0, 164.81], ambientGain, "sine", 300);
      ambientGain.gain.setTargetAtTime(0.32, now, 0.9);
    } else if (sceneId === "explore") {
      // Serene, vast lunar exploration ambience
      makePad([73.42, 110.0, 146.83, 220.0, 277.18], ambientGain, "sine", 380);
      ambientGain.gain.setTargetAtTime(0.26, now, 1.5);
    }
  }

  function startRocketThrust(intensity = 1.0) {
    const c = ensureContext();
    if (!c) return;
    if (rocketNodes.length === 0) {
      const src = c.createBufferSource();
      src.buffer = noiseBuffer;
      src.loop = true;

      const lp = c.createBiquadFilter();
      lp.type = "lowpass";
      lp.frequency.value = 340;
      lp.Q.value = 1.4;

      const sub = c.createOscillator();
      sub.type = "sawtooth";
      sub.frequency.value = 46;
      const subLp = c.createBiquadFilter();
      subLp.type = "lowpass";
      subLp.frequency.value = 120;
      const subG = c.createGain();
      subG.gain.value = 0.25;

      src.connect(lp);
      lp.connect(rocketGain);
      sub.connect(subLp);
      subLp.connect(subG);
      subG.connect(rocketGain);

      src.start();
      sub.start();
      rocketNodes.push(src, lp, sub, subLp, subG);
    }
    const now = c.currentTime;
    rocketGain.gain.cancelScheduledValues(now);
    rocketGain.gain.setTargetAtTime(Math.max(0.0, Math.min(0.85, intensity * 0.55)), now, 0.35);
  }

  function setRocketIntensity(intensity) {
    if (!ctx || rocketNodes.length === 0) return;
    const now = ctx.currentTime;
    rocketGain.gain.setTargetAtTime(Math.max(0, Math.min(0.85, intensity * 0.55)), now, 0.25);
  }

  function playCountdownBeep(isZero = false) {
    if (isZero) {
      playNote(880, 0.65, 0.14, "triangle", 0);
      playNote(1320, 0.55, 0.09, "sine", 0.08);
    } else {
      playNote(660, 0.14, 0.11, "sine", 0);
    }
  }

  function playDreamShimmer() {
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5];
    notes.forEach((n, i) => playNote(n, 1.4, 0.045, "sine", i * 0.12));
  }

  function playTouchdown() {
    const c = ensureContext();
    if (!c || muted) return;
    // Soft deep thump + triumphant chord
    const t = c.currentTime;
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(110, t);
    osc.frequency.exponentialRampToValueAtTime(34, t + 0.55);
    g.gain.setValueAtTime(0.32, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.6);
    osc.connect(g);
    g.connect(masterGain);
    osc.start(t);
    osc.stop(t + 0.62);

    [261.63, 329.63, 392.0, 523.25, 659.25].forEach((f, idx) => {
      playNote(f, 2.2, 0.06, "triangle", 0.3 + idx * 0.11);
    });
  }

  function playClick() {
    playNote(740, 0.09, 0.08, "sine", 0);
    playNote(980, 0.11, 0.05, "sine", 0.04);
  }

  function playHover() {
    playNote(540, 0.05, 0.03, "sine", 0);
  }

  function playPanelOpen() {
    playNote(440, 0.14, 0.05, "sine", 0);
    playNote(660, 0.18, 0.06, "sine", 0.07);
    playNote(880, 0.25, 0.045, "triangle", 0.14);
  }

  function playTransition() {
    playNote(293.66, 0.7, 0.05, "sine", 0);
    playNote(440.0, 0.8, 0.055, "sine", 0.15);
    playNote(587.33, 1.0, 0.06, "triangle", 0.3);
  }

  // ---------------------------------------------------------------------------
  // Narration: pre-recorded voice files (window.CY_VOICE, built by make_voice.py)
  // play through ONE shared <audio> element that is "primed" on the first tap.
  // speechSynthesis is only a fallback (desktop) because Meta Quest Browser has
  // no working / no Hindi speech voices.
  // ---------------------------------------------------------------------------
  const SILENT_WAV =
    "data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAESsAACJWAAACABAAZGF0YQAAAAA=";
  let voiceEl = null;
  let voicePrimed = false;
  let voiceToken = 0;
  let voiceResolve = null;
  let voicePreloaded = false;

  function getVoiceEl() {
    if (!voiceEl) {
      voiceEl = new Audio();
      voiceEl.preload = "auto";
    }
    return voiceEl;
  }

  function primeVoice() {
    if (voicePrimed) return;
    voicePrimed = true;
    try {
      const a = getVoiceEl();
      a.src = SILENT_WAV;
      const p = a.play();
      if (p && p.catch) p.catch(() => { voicePrimed = false; });
    } catch (e) {
      voicePrimed = false;
    }
    preloadVoiceFiles();
  }

  function preloadVoiceFiles() {
    if (voicePreloaded) return;
    voicePreloaded = true;
    const map = window.CY_VOICE || {};
    Object.keys(map).forEach((k) => {
      try {
        const warm = new Audio();
        warm.preload = "auto";
        warm.src = map[k];
        warm.load();
      } catch (e) {}
    });
  }

  function unlockAll() {
    const c = ensureContext();
    primeVoice();
    return c;
  }

  function playVoiceFile(src, token) {
    return new Promise((resolve, reject) => {
      if (token !== voiceToken) return resolve();
      const a = getVoiceEl();
      let done = false;
      const finish = (err) => {
        if (done) return;
        done = true;
        clearTimeout(timer);
        a.onended = null;
        a.onerror = null;
        voiceResolve = null;
        if (err) reject(err); else resolve();
      };
      const timer = setTimeout(() => finish(new Error("voice timeout")), 30000);
      voiceResolve = () => finish();
      a.onended = () => finish();
      a.onerror = () => finish(new Error("voice load failed"));
      a.src = src;
      a.volume = 1.0;
      const p = a.play();
      if (p && p.catch) p.catch((e) => finish(e));
    });
  }

  function speakTTS(text, lang) {
    if (!("speechSynthesis" in window)) return;
    try {
      const u = new SpeechSynthesisUtterance(text);
      u.lang = lang;
      const voices = window.speechSynthesis.getVoices() || [];
      const prefix = lang.slice(0, 2).toLowerCase();
      const v =
        voices.find((x) => x.lang.toLowerCase() === lang.toLowerCase()) ||
        voices.find((x) => x.lang.toLowerCase().startsWith(prefix));
      if (v) u.voice = v;
      u.rate = 0.93;
      u.pitch = 0.95;
      u.volume = 0.85;
      window.speechSynthesis.speak(u);
    } catch (e) {}
  }

  async function speakBilingual(hiText, enText) {
    if (muted) return;
    cancelSpeech();
    const token = ++voiceToken;
    const map = window.CY_VOICE || {};
    const items = [
      [hiText, "hi-IN"],
      [enText, "en-IN"],
    ].filter((x) => x[0]);

    for (const [text, lang] of items) {
      if (token !== voiceToken || muted) return;
      if (map[text]) {
        try {
          await playVoiceFile(map[text], token);
          continue;
        } catch (e) {
          // fall through to speech synthesis
        }
      }
      if (token !== voiceToken) return;
      speakTTS(text, lang);
    }
  }

  function cancelSpeech() {
    voiceToken++;
    try {
      if (voiceEl) voiceEl.pause();
    } catch (e) {}
    if (voiceResolve) {
      try { voiceResolve(); } catch (e) {}
    }
    try {
      if ("speechSynthesis" in window) window.speechSynthesis.cancel();
    } catch (e) {}
  }

  function setMuted(val) {
    muted = !!val;
    if (masterGain && ctx) {
      masterGain.gain.setTargetAtTime(muted ? 0 : 0.72, ctx.currentTime, 0.08);
    }
    if (muted) cancelSpeech();
    return muted;
  }

  return {
    unlock: unlockAll,
    startSceneAmbient,
    stopAmbient,
    startRocketThrust,
    setRocketIntensity,
    stopRocket,
    playCountdownBeep,
    playDreamShimmer,
    playTouchdown,
    playClick,
    playHover,
    playPanelOpen,
    playTransition,
    speakBilingual,
    cancelSpeech,
    setMuted,
    isMuted: () => muted,
    isUnlocked: () => unlocked,
  };
})();
