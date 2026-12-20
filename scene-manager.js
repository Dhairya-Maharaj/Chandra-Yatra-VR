/**
 * Chandra Yatra VR - Scene Progression, Transitions, Animations & Interactions Manager
 * Scenes:
 *  1. intro   - PM Narendra Modi presentation + Moon + Bilingual Quote
 *  2. dream   - Peaceful bedroom, sleeping character, Moon window & dream sequence
 *  3. launch  - LVM3-class cockpit, countdown, ignition, ascent, Earth receding & transit
 *  4. arrival - Lunar south-pole powered descent, touchdown & exit to surface
 *  5. explore - Open free lunar exploration around Shiv Shakti Point (NO forced rails!)
 */
window.CYApp = (function () {
  const ORDER = ["intro", "dream", "launch", "arrival", "explore", "return"];
  let currentScene = null;
  let started = false;
  let timers = [];
  let rafId = null;
  let activeCardId = null;
  let cardZoomed = false;
  let transitionBusy = false;

  const $ = (id) => document.getElementById(id);

  // ---------------------------------------------------------------------------
  // XR-safe frame loop.
  // window.requestAnimationFrame STOPS firing while a WebXR (Meta Quest) session
  // is active, which froze the launch / landing / return animations in VR.
  // This queue is driven by an A-Frame system tick, which runs both on desktop
  // and inside VR. It has the same one-shot semantics as requestAnimationFrame.
  // ---------------------------------------------------------------------------
  const frameQueue = [];
  function frameLoop(cb) {
    frameQueue.push(cb);
    return cb;
  }
  function cancelFrame(cb) {
    const i = frameQueue.indexOf(cb);
    if (i >= 0) frameQueue.splice(i, 1);
  }
  function runFrameQueue() {
    if (frameQueue.length === 0) return;
    const batch = frameQueue.splice(0, frameQueue.length);
    const now = performance.now();
    for (let i = 0; i < batch.length; i++) {
      try {
        batch[i](now);
      } catch (e) {
        console.error("[CY] animation frame error", e);
        // keep the animation alive: it is time-based, so it will still finish
        frameQueue.push(batch[i]);
      }
    }
  }
  let lastSystemTickAt = performance.now();
  if (window.AFRAME && !(AFRAME.systems && AFRAME.systems["cy-frame-driver"])) {
    AFRAME.registerSystem("cy-frame-driver", {
      tick: function () {
        lastSystemTickAt = performance.now();
        runFrameQueue();
      },
    });
  }
  // Backup pump: if the A-Frame render loop is not ticking for any reason (headset
  // quirks, paused loop), keep the time-based flight animations moving anyway.
  setInterval(() => {
    if (frameQueue.length > 0 && performance.now() - lastSystemTickAt > 160) {
      runFrameQueue();
    }
  }, 50);
  window.CY_BUILD = "2026-12-20-vr-fix-3";
  console.log("[CY] scene-manager build", window.CY_BUILD);

  // Cockpit screen throttling state (see updateCockpitScreen)
  let cockpitLastAt = 0;
  let cockpitLastSig = "";
  let cockpitPendingArgs = null;
  let cockpitFlushTimer = null;
  const COCKPIT_MIN_INTERVAL_MS = 110;

  function clearTimers() {
    timers.forEach((t) => clearTimeout(t));
    timers = [];
    if (rafId) {
      cancelFrame(rafId);
      rafId = null;
    }
    if (cockpitFlushTimer) {
      clearTimeout(cockpitFlushTimer);
      cockpitFlushTimer = null;
    }
    cockpitPendingArgs = null;
    cockpitLastSig = "";
  }

  function later(ms, fn) {
    const t = setTimeout(fn, ms);
    timers.push(t);
    return t;
  }

  function updateSubtitle(en, hi, speaker = "") {
    // 1. HTML overlay (great for desktop / non-VR)
    const box = $("hud-subtitle");
    const hiEl = $("sub-hi");
    const enEl = $("sub-en");
    const spEl = $("sub-speaker");
    if (box && hiEl && enEl) {
      if (en || hi) {
        hiEl.textContent = hi || "";
        enEl.textContent = en || "";
        if (spEl) {
          spEl.textContent = speaker || "";
          spEl.style.display = speaker ? "block" : "none";
        }
        box.classList.add("visible");
      } else {
        box.classList.remove("visible");
      }
    }

    // 2. 3D VR subtitle panel attached gently to rig front (visible inside Meta Quest headset!)
    const vrSub = $("vr-subtitle-plane");
    if (vrSub) {
      if ((en || hi) && currentScene !== "explore") {
        vrSub.setAttribute("visible", "true");
        let mesh = vrSub.getObject3D("cy-sub-mesh");
        if (!mesh) {
          mesh = new THREE.Mesh(
            new THREE.PlaneGeometry(2.3, 0.46),
            new THREE.MeshBasicMaterial({ transparent: true, side: THREE.DoubleSide })
          );
          vrSub.setObject3D("cy-sub-mesh", mesh);
        }
        const cv = window.CYUI.drawSubtitleCanvas(en, hi, speaker);
        window.CYUI.applyCanvasTexture(mesh, cv);
      } else {
        vrSub.setAttribute("visible", "false");
      }
    }
  }

  function drawCockpitNow(args) {
    try {
      const screen = $("cockpit-screen");
      if (!screen) return;
      let mesh = screen.getObject3D("cy-screen-mesh");
      if (!mesh) {
        mesh = new THREE.Mesh(
          new THREE.PlaneGeometry(1.75, 0.88),
          new THREE.MeshBasicMaterial({ transparent: true, side: THREE.DoubleSide })
        );
        screen.setObject3D("cy-screen-mesh", mesh);
      }
      const cv = window.CYUI.drawCockpitScreenCanvas.apply(null, args);
      // third argument = dynamic texture: re-use the same GPU texture, no mipmaps
      window.CYUI.applyCanvasTexture(mesh, cv, true);
    } catch (e) {
      console.error("[CY] cockpit screen error", e);
    }
  }

  // Called every frame by the flight loops, so it is throttled (~9 updates/second)
  // and the newest values are always drawn (trailing flush).
  function updateCockpitScreen(phaseEn, phaseHi, altKm, velKms, countdownText, subEn, subHi) {
    const args = [phaseEn, phaseHi, altKm, velKms, countdownText, subEn, subHi];
    const sig = args.join("|");
    if (sig === cockpitLastSig) {
      cockpitPendingArgs = null;
      return;
    }
    const nowMs = performance.now();
    const wait = COCKPIT_MIN_INTERVAL_MS - (nowMs - cockpitLastAt);
    if (wait <= 0) {
      if (cockpitFlushTimer) {
        clearTimeout(cockpitFlushTimer);
        cockpitFlushTimer = null;
      }
      cockpitPendingArgs = null;
      cockpitLastAt = nowMs;
      cockpitLastSig = sig;
      drawCockpitNow(args);
    } else {
      cockpitPendingArgs = args;
      if (!cockpitFlushTimer) {
        cockpitFlushTimer = setTimeout(() => {
          cockpitFlushTimer = null;
          const pending = cockpitPendingArgs;
          cockpitPendingArgs = null;
          if (pending) {
            cockpitLastAt = performance.now();
            cockpitLastSig = pending.join("|");
            drawCockpitNow(pending);
          }
        }, wait);
      }
    }
  }

  function updateHudActiveScene(sceneId) {
    document.querySelectorAll("[data-scene-btn]").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.sceneBtn === sceneId);
    });
    const label = $("hud-scene-label");
    if (label && window.CY_DATA.scenes[sceneId]) {
      const s = window.CY_DATA.scenes[sceneId];
      label.textContent = `${s.labelEn}  |  ${s.labelHi}`;
    }
  }

  function resetRig(pos = "0 0 0", rot = "0 0 0") {
    const rig = $("rig");
    if (!rig) return;
    rig.setAttribute("position", pos);
    rig.setAttribute("rotation", rot);
  }

  let lastSkyHex = null;
  function setSkyColor(hex) {
    if (hex === lastSkyHex) return;
    const sky = $("main-sky");
    if (sky) {
      sky.setAttribute("color", hex);
      lastSkyHex = hex;
    }
  }

  let lastStarsVisible = null;
  function setStarsVisible(val) {
    const v = !!val;
    if (v === lastStarsVisible) return;
    const stars = $("global-stars");
    if (stars) {
      stars.setAttribute("visible", v ? "true" : "false");
      lastStarsVisible = v;
    }
  }

  function showOnlyScene(sceneId) {
    ORDER.forEach((id) => {
      const el = $(`scene-${id}`);
      if (el) el.setAttribute("visible", id === sceneId ? "true" : "false");
    });
    const rigCockpit = $("shared-cockpit");
    if (rigCockpit) {
      rigCockpit.setAttribute("visible", sceneId === "launch" || sceneId === "arrival" || sceneId === "return" ? "true" : "false");
      rigCockpit.setAttribute("position", "0 0 0");
    }
    const vrNav = $("vr-scene-nav");
    if (vrNav) {
      vrNav.setAttribute("visible", sceneId === "explore" ? "true" : "false");
    }
  }

  function fadeAndSwitch(targetId) {
    if (transitionBusy) return;
    transitionBusy = true;
    clearTimers();
    window.CYAudio.cancelSpeech();
    window.CYAudio.stopRocket();
    window.CYControls.stopRumble();
    window.CYAudio.playTransition();
    closeInfoCard();

    const veil = $("hud-fade");
    const vrVeil = $("vr-fade-sphere");
    if (veil) veil.classList.add("show");
    if (vrVeil) {
      vrVeil.setAttribute("visible", "true");
      vrVeil.setAttribute("animation", "property: material.opacity; from: 0; to: 1; dur: 520; easing: easeInQuad");
    }

    setTimeout(() => {
      enterScene(targetId);
      setTimeout(() => {
        if (veil) veil.classList.remove("show");
        if (vrVeil) {
          vrVeil.setAttribute("animation", "property: material.opacity; from: 1; to: 0; dur: 650; easing: easeOutQuad");
          setTimeout(() => vrVeil.setAttribute("visible", "false"), 700);
        }
        transitionBusy = false;
      }, 220);
    }, 560);
  }

  function enterScene(sceneId) {
    currentScene = sceneId;
    window.CYControls.setExplorationMovement(sceneId === "explore");
    showOnlyScene(sceneId);
    updateHudActiveScene(sceneId);
    window.CYAudio.startSceneAmbient(sceneId);

    const D = window.CY_DATA.scenes;

    if (sceneId === "intro") {
      setSkyColor("#020617");
      setStarsVisible(true);
      resetRig("0 0 0", "0 0 0");
      updateSubtitle(D.intro.quoteEn, D.intro.quoteHi, `${D.intro.speakerEn} | ${D.intro.speakerHi}`);

      later(1100, () => {
        if (currentScene === "intro" && started) {
          window.CYAudio.speakBilingual(D.intro.quoteHi, D.intro.quoteEn);
        }
      });
      later(7200, () => {
        if (currentScene === "intro") {
          updateSubtitle(D.intro.subEn, D.intro.subHi);
        }
      });
      later(12800, () => {
        if (currentScene === "intro") fadeAndSwitch("dream");
      });
    } else if (sceneId === "dream") {
      setSkyColor("#040b24");
      setStarsVisible(true);
      resetRig("0.35 0 1.25", "0 0 0");

      const dreamBubbles = $("dream-sequence");
      if (dreamBubbles) {
        dreamBubbles.setAttribute("visible", "false");
        dreamBubbles.setAttribute("position", "-2.25 1.15 -1.9");
        dreamBubbles.setAttribute("scale", "0.2 0.2 0.2");
      }
      updateSubtitle(D.dream.captionEn, D.dream.captionHi);

      later(3600, () => {
        if (currentScene !== "dream") return;
        window.CYAudio.playDreamShimmer();
        if (dreamBubbles) {
          dreamBubbles.setAttribute("visible", "true");
          dreamBubbles.setAttribute(
            "animation__rise",
            "property: position; from: -2.25 1.2 -1.9; to: 0.0 2.05 -3.1; dur: 5200; easing: easeInOutQuad"
          );
          dreamBubbles.setAttribute(
            "animation__grow",
            "property: scale; from: 0.2 0.2 0.2; to: 1.0 1.0 1.0; dur: 4500; easing: easeOutCubic"
          );
        }
        updateSubtitle(D.dream.dreamEn, D.dream.dreamHi);
      });
      later(10800, () => {
        if (currentScene === "dream") fadeAndSwitch("launch");
      });
    } else if (sceneId === "launch") {
      runLaunchSequence();
    } else if (sceneId === "arrival") {
      runArrivalSequence();
    } else if (sceneId === "explore") {
      setSkyColor("#000000");
      setStarsVisible(true);
      resetRig("0 0 5.4", "0 0 0");
      updateSubtitle(D.explore.welcomeEn, D.explore.welcomeHi);
      later(7500, () => {
        if (currentScene === "explore") updateSubtitle("", "");
      });
    } else if (sceneId === "return") {
      runReturnSequence();
    }
  }

  function runLaunchSequence() {
    const D = window.CY_DATA.scenes.launch;
    setSkyColor("#0c2d57");
    setStarsVisible(false);
    resetRig("0 0 0", "0 0 0");

    const earth = $("launch-earth");
    const moon = $("launch-moon");
    const clouds = $("launch-clouds");
    const exhaust = $("launch-exhaust");
    const solarParade = $("launch-solar-parade");
    const cockpit = $("shared-cockpit");

    if (earth) {
      earth.setAttribute("visible", "true");
      earth.setAttribute("position", "0 -15.5 -10.5");
      earth.setAttribute("scale", "14 14 14");
    }
    if (moon) {
      moon.setAttribute("visible", "true");
      moon.setAttribute("position", "4.5 9.5 -78");
      moon.setAttribute("scale", "1.4 1.4 1.4");
    }
    if (clouds) {
      clouds.setAttribute("visible", "true");
      clouds.setAttribute("position", "0 -1.5 -10");
    }
    if (exhaust) exhaust.setAttribute("visible", "false");
    if (solarParade) {
      solarParade.setAttribute("visible", "false");
      solarParade.setAttribute("position", "0 0.8 -62");
    }

    updateCockpitScreen(D.phases.ready.en, D.phases.ready.hi, "0", "0.00", "", D.preLaunchEn, D.preLaunchHi);
    updateSubtitle(D.preLaunchEn, D.preLaunchHi);

    // Countdown T-5 to T-0 (brisk & exciting for VR attention span!)
    let count = 5;
    function stepCountdown() {
      if (currentScene !== "launch") return;
      if (count > 0) {
        const hiNum = window.CY_DATA.hindiDigits[count] || String(count);
        window.CYAudio.playCountdownBeep(false);
        window.CYControls.pulseHaptics(0.32, 95, "both");
        updateCockpitScreen(
          D.phases.count.en,
          D.phases.count.hi,
          "0",
          "0.00",
          `T-${count}  |  ${hiNum}`,
          D.preLaunchEn,
          D.preLaunchHi
        );
        updateSubtitle(`${D.countdownPrefixEn} ${count}...`, `${D.countdownPrefixHi} ${hiNum}...`);
        count--;
        later(950, stepCountdown);
      } else {
        // LIFTOFF!
        window.CYAudio.playCountdownBeep(true);
        window.CYAudio.startRocketThrust(1.0);
        window.CYControls.startRumble(0.92);
        window.CYAudio.speakBilingual("प्रक्षेपण! चंद्रमा की ओर!", "Liftoff! Heading to the Moon!");
        if (exhaust) exhaust.setAttribute("visible", "true");
        updateSubtitle(D.liftoffEn, D.liftoffHi);
        animateAscentAndTransit();
      }
    }
    later(1800, stepCountdown);

    function animateAscentAndTransit() {
      const startTime = performance.now();
      const totalDur = 19500; // 19.5s dramatic launch + atmosphere + space + transit!
      // Safety net: always continue to the Moon even if the frame loop stalls
      later(totalDur + 3000, () => {
        if (currentScene === "launch") fadeAndSwitch("arrival");
      });

      const skyStart = new THREE.Color("#0c2d57");
      const skyMid = new THREE.Color("#061333");
      const skySpace = new THREE.Color("#000005");
      const tmp = new THREE.Color();

      let solarNoteShown = false;

      function tick(now) {
        if (currentScene !== "launch") return;
        const p = Math.min(1, (now - startTime) / totalDur);

        // Controlled micro-vibration (VR comfortable!)
        if (cockpit) {
          const vibAmp = p < 0.48 ? 0.022 * (1 - p * 0.6) : 0.004;
          cockpit.object3D.position.set(
            (Math.random() - 0.5) * vibAmp,
            (Math.random() - 0.5) * vibAmp,
            0
          );
        }

        // Sky transitions blue -> sapphire -> black outer space
        if (p < 0.45) {
          const k = p / 0.45;
          tmp.copy(skyStart).lerp(skyMid, k);
          setSkyColor("#" + tmp.getHexString());
          if (p > 0.28) setStarsVisible(true);
        } else if (p < 0.62) {
          const k = (p - 0.45) / 0.17;
          tmp.copy(skyMid).lerp(skySpace, k);
          setSkyColor("#" + tmp.getHexString());
          setStarsVisible(true);
        } else {
          setSkyColor("#000000");
          setStarsVisible(true);
        }

        // Clouds rush downward past viewport
        if (clouds) {
          if (p < 0.35) {
            clouds.object3D.position.y = -1.5 - p * 48;
          } else {
            clouds.setAttribute("visible", "false");
          }
        }

        // Earth drops away and shrinks gracefully!
        if (earth) {
          const ey = -15.5 + p * 14.5;
          const ez = -10.5 - p * 42;
          const es = Math.max(2.2, 14 - p * 11.8);
          earth.object3D.position.set(-p * 6.5, ey, ez);
          earth.object3D.scale.setScalar(es);
          earth.object3D.rotation.y += 0.003;
        }

        // Outer space solar system corridor flies past!
        if (solarParade) {
          if (p > 0.42 && p < 0.92) {
            solarParade.setAttribute("visible", "true");
            const sp = (p - 0.42) / 0.5;
            solarParade.object3D.position.set(0, 0.8, -58 + sp * 74);
            if (!solarNoteShown) {
              solarNoteShown = true;
              updateSubtitle(D.solarNoteEn, D.solarNoteHi);
            }
          } else {
            solarParade.setAttribute("visible", "false");
          }
        }

        // Moon grows dramatically ahead (outer wrapper scale in real meters!)
        if (moon) {
          const mp = Math.max(0, (p - 0.25) / 0.75);
          const ms = 1.4 + Math.pow(mp, 2.0) * 18.0;
          moon.object3D.position.set(4.5 * (1 - mp), 9.5 * (1 - mp * 0.85), -78 + mp * 44);
          moon.object3D.scale.setScalar(ms);
        }

        // Engine sound + VR controller haptic rumble fade to serene outer space hum
        if (p < 0.48) {
          window.CYAudio.setRocketIntensity(1.0);
          window.CYControls.setRumbleIntensity(0.88 - p * 0.4);
        } else if (p < 0.68) {
          const fade = Math.max(0.0, 1.0 - (p - 0.48) * 5.0);
          window.CYAudio.setRocketIntensity(Math.max(0.08, fade));
          window.CYControls.setRumbleIntensity(fade * 0.45);
        } else {
          window.CYAudio.setRocketIntensity(0.08);
          window.CYControls.stopRumble();
        }

        // Exhaust glow dims in vacuum
        if (exhaust && p > 0.52) exhaust.setAttribute("visible", "false");

        // Telemetry readout
        const alt = p < 0.5 ? Math.round(Math.pow(p / 0.5, 1.8) * 220) : Math.round(220 + (p - 0.5) * 760000);
        const vel = (Math.min(11.1, p * 22.0)).toFixed(2);
        let phase = D.phases.ignition;
        if (p >= 0.14 && p < 0.42) phase = D.phases.ascent;
        else if (p >= 0.42 && p < 0.62) {
          phase = D.phases.orbit;
          if (!solarNoteShown) updateSubtitle(D.spaceEn, D.spaceHi);
        } else if (p >= 0.62) {
          phase = D.phases.transit;
        }
        updateCockpitScreen(phase.en, phase.hi, alt.toLocaleString("en-IN"), vel, p < 0.12 ? "LIFTOFF! | प्रक्षेपण!" : "", phase.en, phase.hi);

        if (p < 1) {
          rafId = frameLoop(tick);
        } else {
          if (cockpit) cockpit.object3D.position.set(0, 0, 0);
          window.CYControls.stopRumble();
          fadeAndSwitch("arrival");
        }
      }
      rafId = frameLoop(tick);
    }
  }

  function runArrivalSequence() {
    const D = window.CY_DATA.scenes.arrival;
    setSkyColor("#000000");
    setStarsVisible(true);
    resetRig("0 0 0", "0 0 0");

    const surface = $("arrival-surface");
    const earth = $("arrival-earth");
    const dust = $("arrival-dust");
    const cockpit = $("shared-cockpit");

    if (surface) surface.setAttribute("position", "0 -14 -12");
    if (earth) earth.setAttribute("visible", "true");
    if (dust) dust.setAttribute("visible", "false");

    window.CYAudio.startRocketThrust(0.55);
    window.CYControls.startRumble(0.42);
    updateSubtitle(D.approachEn, D.approachHi);
    updateCockpitScreen("POWERED DESCENT", "संचालित अवतरण", "18.5", "0.42", "", D.approachEn, D.approachHi);

    const startTime = performance.now();
    const dur = 10500;
    let brakingShown = false;
    // Safety net: always continue to the surface even if the frame loop stalls
    later(dur + 7500, () => {
      if (currentScene === "arrival") fadeAndSwitch("explore");
    });

    function tick(now) {
      if (currentScene !== "arrival") return;
      const p = Math.min(1, (now - startTime) / dur);
      const ease = 1 - Math.pow(1 - p, 2.2);

      if (surface) {
        surface.object3D.position.set(0, -14 + ease * 13.4, -12 + ease * 7.5);
      }
      if (cockpit) {
        const vib = (1 - p) * 0.014;
        cockpit.object3D.position.set((Math.random() - 0.5) * vib, (Math.random() - 0.5) * vib, 0);
      }

      const altM = Math.max(0, Math.round((1 - ease) * 1850));
      const vel = Math.max(0.01, (1 - ease) * 0.42).toFixed(2);
      if (p > 0.48 && !brakingShown) {
        brakingShown = true;
        updateSubtitle(D.brakingEn, D.brakingHi);
      }
      updateCockpitScreen(
        p > 0.5 ? "VERTICAL LANDING" : "POWERED DESCENT",
        p > 0.5 ? "ऊर्ध्वाधर लैंडिंग" : "संचालित अवतरण",
        (altM / 1000).toFixed(2),
        vel,
        `${altM} m`,
        brakingShown ? D.brakingEn : D.approachEn,
        brakingShown ? D.brakingHi : D.approachHi
      );

      if (p < 1) {
        rafId = frameLoop(tick);
      } else {
        // TOUCHDOWN!
        if (cockpit) cockpit.object3D.position.set(0, 0, 0);
        window.CYAudio.stopRocket();
        window.CYControls.stopRumble();
        window.CYAudio.playTouchdown();
        window.CYControls.pulseHaptics(0.95, 420, "both");
        if (dust) {
          dust.setAttribute("visible", "true");
          dust.setAttribute("animation", "property: scale; from: 0.4 0.4 0.4; to: 5.5 1.4 5.5; dur: 2200; easing: easeOutQuad");
        }
        updateCockpitScreen("TOUCHDOWN!", "सफल लैंडिंग!", "0.00", "0.00", "0 m", D.touchdownEn, D.touchdownHi);
        updateSubtitle(D.touchdownEn, D.touchdownHi);
        window.CYAudio.speakBilingual("चंद्रमा पर सफल लैंडिंग!", "Touchdown confirmed! Welcome to the Moon.");

        later(3200, () => {
          if (currentScene === "arrival") updateSubtitle(D.exitEn, D.exitHi);
        });
        later(5400, () => {
          if (currentScene === "arrival") fadeAndSwitch("explore");
        });
      }
    }
    rafId = frameLoop(tick);
  }

  function runReturnSequence() {
    const D = window.CY_DATA.scenes.return;
    setSkyColor("#000000");
    setStarsVisible(true);
    resetRig("0 0 0", "0 0 0");

    const surface = $("return-surface");
    const earth = $("return-earth");
    const moon = $("return-moon");
    const reentryGlow = $("return-reentry-glow");
    const homeBtns = $("return-home-buttons");
    const cockpit = $("shared-cockpit");

    if (surface) {
      surface.setAttribute("visible", "true");
      surface.setAttribute("position", "0 -0.6 -4.5");
    }
    if (earth) {
      earth.setAttribute("visible", "true");
      earth.setAttribute("position", "2.5 4.2 -68");
      earth.setAttribute("scale", "2.2 2.2 2.2");
    }
    if (moon) {
      moon.setAttribute("visible", "false");
      moon.setAttribute("position", "0 -10 -14");
      moon.setAttribute("scale", "8 8 8");
    }
    if (reentryGlow) reentryGlow.setAttribute("visible", "false");
    if (homeBtns) homeBtns.setAttribute("visible", "false");

    window.CYAudio.startSceneAmbient("launch");
    updateCockpitScreen(D.phases.prep.en, D.phases.prep.hi, "0", "0.00", "", D.prepEn, D.prepHi);
    updateSubtitle(D.prepEn, D.prepHi);

    let count = 3;
    function tickCount() {
      if (currentScene !== "return") return;
      if (count > 0) {
        const hiNum = window.CY_DATA.hindiDigits[count] || String(count);
        window.CYAudio.playCountdownBeep(false);
        window.CYControls.pulseHaptics(0.35, 95, "both");
        updateCockpitScreen(D.phases.prep.en, D.phases.prep.hi, "0", "0.00", `T-${count}  |  ${hiNum}`, D.prepEn, D.prepHi);
        updateSubtitle(`T-MINUS ${count}...`, `टी-माइनस ${hiNum}...`);
        count--;
        later(900, tickCount);
      } else {
        window.CYAudio.playCountdownBeep(true);
        window.CYAudio.startRocketThrust(0.85);
        window.CYControls.startRumble(0.75);
        window.CYAudio.speakBilingual("चंद्रमा से प्रक्षेपण! हम पृथ्वी लौट रहे हैं!", "Liftoff from the Moon! Returning home to Earth.");
        updateSubtitle(D.liftoffEn, D.liftoffHi);
        animateReturnFlight();
      }
    }
    later(1600, tickCount);

    function animateReturnFlight() {
      const startTime = performance.now();
      const totalDur = 15500;
      const skySpace = new THREE.Color("#000004");
      const skyReentry = new THREE.Color("#6b280e");
      const skyEarth = new THREE.Color("#1e6fb8");
      const tmp = new THREE.Color();
      let transitShown = false;
      let reentryShown = false;

      function tick(now) {
        if (currentScene !== "return") return;
        const p = Math.min(1, (now - startTime) / totalDur);

        // Vibration & rumble (strong on liftoff and reentry, calm in deep space)
        let vib = 0.004;
        if (p < 0.28) {
          vib = 0.018;
          window.CYControls.setRumbleIntensity(0.72);
          window.CYAudio.setRocketIntensity(0.8);
        } else if (p < 0.65) {
          vib = 0.003;
          window.CYControls.stopRumble();
          window.CYAudio.setRocketIntensity(0.1);
        } else if (p < 0.94) {
          vib = 0.020 * Math.sin(((p - 0.65) / 0.29) * Math.PI);
          window.CYControls.setRumbleIntensity(0.62 * Math.sin(((p - 0.65) / 0.29) * Math.PI));
          window.CYAudio.setRocketIntensity(0.68);
        } else {
          vib = 0.0;
          window.CYControls.stopRumble();
        }
        if (cockpit) {
          cockpit.object3D.position.set((Math.random() - 0.5) * vib, (Math.random() - 0.5) * vib, 0);
        }

        // Lunar surface drops away
        if (surface) {
          if (p < 0.34) {
            surface.object3D.position.set(0, -0.6 - (p / 0.34) * 28, -4.5 - (p / 0.34) * 26);
          } else {
            surface.setAttribute("visible", "false");
          }
        }

        // Earth grows dramatically ahead!
        if (earth) {
          const ep = Math.min(1, p / 0.90);
          const es = 2.2 + Math.pow(ep, 2.2) * 24.0;
          earth.object3D.position.set(2.5 * (1 - ep), 4.2 * (1 - ep) - Math.pow(ep, 2) * 14, -68 + ep * 50);
          earth.object3D.scale.setScalar(es);
          earth.object3D.rotation.y += 0.004;
        }

        // Sky & plasma reentry glow
        if (p < 0.65) {
          setSkyColor("#000000");
          setStarsVisible(true);
          if (reentryGlow) reentryGlow.setAttribute("visible", "false");
          if (p > 0.26 && !transitShown) {
            transitShown = true;
            updateSubtitle(D.transitEn, D.transitHi);
          }
        } else if (p < 0.85) {
          const k = (p - 0.65) / 0.20;
          tmp.copy(skySpace).lerp(skyReentry, Math.sin(k * Math.PI));
          setSkyColor("#" + tmp.getHexString());
          if (reentryGlow) reentryGlow.setAttribute("visible", "true");
          if (!reentryShown) {
            reentryShown = true;
            updateSubtitle(D.reentryEn, D.reentryHi);
          }
        } else {
          const k = (p - 0.85) / 0.15;
          tmp.copy(skyReentry).lerp(skyEarth, k);
          setSkyColor("#" + tmp.getHexString());
          setStarsVisible(false);
          if (reentryGlow) reentryGlow.setAttribute("visible", k < 0.45);
        }

        // Telemetry
        const altKm = Math.max(0, Math.round((1 - p) * 384400));
        const vel = (p < 0.65 ? 2.4 + p * 12 : Math.max(0.02, (1 - p) * 26)).toFixed(2);
        let ph = D.phases.liftoff;
        if (p >= 0.26 && p < 0.65) ph = D.phases.transit;
        else if (p >= 0.65 && p < 0.94) ph = D.phases.reentry;
        else if (p >= 0.94) ph = D.phases.landed;
        updateCockpitScreen(ph.en, ph.hi, altKm.toLocaleString("en-IN"), vel, "", ph.en, ph.hi);

        if (p < 1) {
          rafId = frameLoop(tick);
        } else {
          if (cockpit) cockpit.object3D.position.set(0, 0, 0);
          window.CYAudio.stopRocket();
          window.CYControls.stopRumble();
          window.CYAudio.playTouchdown();
          window.CYControls.pulseHaptics(0.85, 340, "both");
          updateCockpitScreen(D.phases.landed.en, D.phases.landed.hi, "0", "0.00", "HOME!", D.homeEn, D.homeHi);
          updateSubtitle(D.homeEn, D.homeHi);
          window.CYAudio.speakBilingual("पृथ्वी पर सुरक्षित वापसी! घर पर आपका स्वागत है।", "Safe landing on Earth! Welcome home.");
          if (homeBtns) homeBtns.setAttribute("visible", "true");
        }
      }
      rafId = frameLoop(tick);
    }
  }

  function showInfoCard(landmarkId) {
    const item = window.CY_DATA.landmarks[landmarkId];
    if (!item) return;
    activeCardId = landmarkId;
    cardZoomed = false;
    window.CYAudio.playPanelOpen();

    const holder = $("vr-info-card-holder");
    const cardPlane = $("vr-info-card-plane");
    if (!holder || !cardPlane) return;

    // Position the info card comfortably in front of the user's current view
    const sceneEl = $("cy-scene");
    if (sceneEl && sceneEl.camera) {
      const cam = sceneEl.camera;
      const pos = new THREE.Vector3();
      const dir = new THREE.Vector3();
      cam.getWorldPosition(pos);
      cam.getWorldDirection(dir);
      dir.y = 0;
      if (dir.lengthSq() < 0.001) dir.set(0, 0, -1);
      dir.normalize();
      holder.object3D.position.set(pos.x + dir.x * 2.55, Math.max(pos.y - 0.08, 1.55), pos.z + dir.z * 2.55);
      holder.object3D.rotation.y = Math.atan2(-dir.x, -dir.z);
    }

    let mesh = cardPlane.getObject3D("cy-card-mesh");
    if (!mesh) {
      mesh = new THREE.Mesh(
        new THREE.PlaneGeometry(2.55, 1.95),
        new THREE.MeshBasicMaterial({ transparent: true, side: THREE.DoubleSide })
      );
      cardPlane.setObject3D("cy-card-mesh", mesh);
    }
    const cv = window.CYUI.drawInfoCardCanvas(item);
    window.CYUI.applyCanvasTexture(mesh, cv);
    holder.setAttribute("visible", "true");
    holder.object3D.scale.set(1, 1, 1);

    // Also update compact bottom HTML readout for desktop readers
    updateSubtitle(`${item.titleEn} — ${item.tagEn}`, `${item.titleHi} — ${item.tagHi}`);
  }

  function closeInfoCard() {
    activeCardId = null;
    cardZoomed = false;
    const holder = $("vr-info-card-holder");
    if (holder) holder.setAttribute("visible", "false");
    if (currentScene === "explore") updateSubtitle("", "");
  }

  function toggleCardZoom() {
    if (!activeCardId) return;
    const holder = $("vr-info-card-holder");
    if (!holder) return;
    cardZoomed = !cardZoomed;
    holder.object3D.scale.setScalar(cardZoomed ? 1.32 : 1.0);
    window.CYAudio.playClick();
  }

  function bindHotspots() {
    document.querySelectorAll("[data-landmark]").forEach((el) => {
      el.classList.add("interactable");
      el.addEventListener("click", () => {
        window.CYControls.pulseHaptics(0.35, 55, "both");
        showInfoCard(el.getAttribute("data-landmark"));
      });
      el.addEventListener("mouseenter", () => {
        window.CYAudio.playHover();
        window.CYControls.pulseHaptics(0.12, 25, "both");
        el.setAttribute("scale", "1.12 1.12 1.12");
      });
      el.addEventListener("mouseleave", () => {
        el.setAttribute("scale", "1 1 1");
      });
    });

    document.querySelectorAll("[data-go-scene]").forEach((el) => {
      el.classList.add("interactable");
      el.addEventListener("click", () => {
        window.CYControls.pulseHaptics(0.4, 65, "both");
        fadeAndSwitch(el.getAttribute("data-go-scene"));
      });
    });

    const closeBtn = $("vr-info-close-btn");
    if (closeBtn) {
      closeBtn.addEventListener("click", () => closeInfoCard());
    }

    const introNext = $("intro-next-btn");
    if (introNext) introNext.addEventListener("click", () => fadeAndSwitch("dream"));
    const introExplore = $("intro-explore-btn");
    if (introExplore) introExplore.addEventListener("click", () => fadeAndSwitch("explore"));

    const vrReplay = $("vr-nav-replay");
    if (vrReplay) vrReplay.addEventListener("click", () => fadeAndSwitch("intro"));
    const vrLaunch = $("vr-nav-launch");
    if (vrLaunch) vrLaunch.addEventListener("click", () => fadeAndSwitch("launch"));
    const vrReturn = $("vr-nav-return");
    if (vrReturn) vrReturn.addEventListener("click", () => fadeAndSwitch("return"));
    const vrControlsBtn = $("vr-nav-controls");
    if (vrControlsBtn) {
      vrControlsBtn.addEventListener("click", () => {
        const board = $("explore-controls-kiosk");
        if (board) {
          const vis = board.getAttribute("visible") === "true" || board.getAttribute("visible") === true;
          board.setAttribute("visible", vis ? "false" : "true");
        }
      });
    }
  }

  function startExperience(enterVr = false) {
    started = true;
    window.CYAudio.unlock();
    const splash = $("splash-overlay");
    if (splash) splash.classList.add("hidden");
    const hud = $("hud-topbar");
    if (hud) hud.classList.add("visible");

    if (enterVr) {
      const sceneEl = $("cy-scene");
      if (sceneEl && sceneEl.enterVR) {
        try { sceneEl.enterVR(); } catch (e) {}
      }
    }
    enterScene("intro");
  }

  function init() {
    window.CYUI.registerComponents();
    window.CYControls.registerComponents();
    window.CYModels.registerComponents();

    const sceneEl = $("cy-scene");
    if (!sceneEl) return;

    const onReady = () => {
      bindHotspots();
      // Wire splash buttons
      const startBtn = $("btn-start");
      const vrBtn = $("btn-enter-vr");
      const muteBtn = $("btn-mute");
      const nextBtn = $("btn-next-scene");

      if (startBtn) startBtn.addEventListener("click", () => startExperience(false));
      if (vrBtn) vrBtn.addEventListener("click", () => startExperience(true));
      if (muteBtn) {
        muteBtn.addEventListener("click", () => {
          const m = window.CYAudio.setMuted(!window.CYAudio.isMuted());
          muteBtn.textContent = m ? "🔇 Muted | मौन" : "🔊 Audio | ध्वनि";
        });
      }
      if (nextBtn) {
        nextBtn.addEventListener("click", () => {
          const idx = ORDER.indexOf(currentScene || "intro");
          fadeAndSwitch(ORDER[(idx + 1) % ORDER.length]);
        });
      }

      document.querySelectorAll("[data-scene-btn]").forEach((btn) => {
        btn.addEventListener("click", () => {
          if (!started) {
            started = true;
            window.CYAudio.unlock();
            $("splash-overlay").classList.add("hidden");
            $("hud-topbar").classList.add("visible");
          }
          fadeAndSwitch(btn.dataset.sceneBtn);
        });
      });

      // META QUEST FIX: the splash buttons are flat HTML and cannot be clicked inside the
      // headset. If the person enters VR with A-Frame's own goggles button (or the browser's
      // "Enter VR"), the story must still start, so start it from the enter-vr event.
      sceneEl.addEventListener("enter-vr", () => {
        if (!started) {
          startExperience(false);
        } else {
          window.CYAudio.unlock();
        }
      });

      // Prepare Scene 1 visually behind splash overlay
      showOnlyScene("intro");
      setSkyColor("#020617");
      setStarsVisible(true);
    };

    if (sceneEl.hasLoaded) onReady();
    else sceneEl.addEventListener("loaded", onReady);
  }

  document.addEventListener("DOMContentLoaded", init);

  return {
    goToScene: fadeAndSwitch,
    showInfoCard,
    closeInfoCard,
    toggleCardZoom,
    getCurrentScene: () => currentScene,
  };
})();
