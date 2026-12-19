/**
 * Chandra Yatra VR - Meta Quest WebXR Controls, Haptic Vibrations & Helper Components
 * Left Joystick / WASD  : Walk comfortably on the lunar surface (Scene 5)
 * Right Joystick        : 45-degree snap turn (motion-sickness friendly)
 * Trigger / Click       : Select & inspect landmarks/buttons
 * Grip                  : Bring active educational card closer / restore
 * Haptics               : Real Meta Quest Touch controller vibration pulses during
 *                         countdown, rocket ignition, lunar descent, touchdown,
 *                         return launch, reentry & UI interactions!
 */
window.CYControls = (function () {
  const keys = {};
  let moveEnabled = false;
  let lastSnapDir = 0;
  let rumbleInterval = null;

  window.addEventListener("keydown", (e) => {
    keys[e.code] = true;
  });
  window.addEventListener("keyup", (e) => {
    keys[e.code] = false;
  });

  function setExplorationMovement(enabled) {
    moveEnabled = !!enabled;
  }

  /**
   * Sends a physical haptic vibration pulse to Meta Quest VR controllers
   * (supports both WebXR hapticActuators & dual-rumble vibrationActuator, plus navigator.vibrate fallback).
   */
  function pulseHaptics(intensity = 0.5, durationMs = 120, hand = "both") {
    const str = Math.max(0, Math.min(1, intensity));
    const dur = Math.max(10, Math.round(durationMs));
    let hitController = false;

    try {
      const sceneEl = document.getElementById("cy-scene");
      const xrSession = sceneEl && sceneEl.renderer && sceneEl.renderer.xr
        ? sceneEl.renderer.xr.getSession()
        : null;

      if (xrSession && xrSession.inputSources) {
        for (const source of xrSession.inputSources) {
          if (hand !== "both" && source.handedness !== hand) continue;
          const gp = source.gamepad;
          if (!gp) continue;
          if (gp.hapticActuators && gp.hapticActuators.length > 0) {
            gp.hapticActuators[0].pulse(str, dur);
            hitController = true;
          } else if (gp.vibrationActuator && gp.vibrationActuator.playEffect) {
            gp.vibrationActuator.playEffect("dual-rumble", {
              startDelay: 0,
              duration: dur,
              weakMagnitude: str * 0.85,
              strongMagnitude: str,
            }).catch(() => {});
            hitController = true;
          }
        }
      }
    } catch (e) {}

    // Fallback for supported mobile browsers (note: laptops have no vibration motor)
    if (!hitController && navigator && navigator.vibrate) {
      try {
        navigator.vibrate(Math.min(250, Math.round(dur * str)));
      } catch (e) {}
    }
  }

  function startRumble(intensity = 0.65) {
    stopRumble();
    pulseHaptics(intensity, 180, "both");
    rumbleInterval = setInterval(() => {
      pulseHaptics(intensity * (0.8 + Math.random() * 0.2), 160, "both");
    }, 145);
  }

  function setRumbleIntensity(intensity) {
    if (intensity <= 0.02) {
      stopRumble();
      return;
    }
    if (!rumbleInterval) {
      startRumble(intensity);
    } else {
      pulseHaptics(intensity, 150, "both");
    }
  }

  function stopRumble() {
    if (rumbleInterval) {
      clearInterval(rumbleInterval);
      rumbleInterval = null;
    }
  }

  function registerComponents() {
    if (!window.AFRAME) return;

    /**
     * Automatically normalizes any GLB model so its largest dimension matches targetSize,
     * centers it horizontally, and optionally grounds its bottom flush to y = 0.
     */
    AFRAME.registerComponent("cy-fit-model", {
      schema: {
        size: { type: "number", default: 2.0 },
        ground: { type: "boolean", default: true },
        spin: { type: "number", default: 0 },
      },
      init() {
        this.el.addEventListener("model-loaded", () => this.fit());
      },
      fit() {
        const obj = this.el.getObject3D("mesh");
        if (!obj) return;
        obj.scale.set(1, 1, 1);
        obj.position.set(0, 0, 0);
        obj.updateMatrixWorld(true);

        const box = new THREE.Box3().setFromObject(obj);
        if (box.isEmpty()) return;
        const size = new THREE.Vector3();
        const center = new THREE.Vector3();
        box.getSize(size);
        box.getCenter(center);

        const maxDim = Math.max(size.x, size.y, size.z, 0.0001);
        const s = this.data.size / maxDim;
        obj.scale.setScalar(s);
        obj.position.set(
          -center.x * s,
          this.data.ground ? -box.min.y * s : -center.y * s,
          -center.z * s
        );

        obj.traverse((child) => {
          if (child.isMesh) {
            child.castShadow = false;
            child.receiveShadow = false;
            if (child.material && child.material.map) {
              child.material.map.anisotropy = 4;
            }
          }
        });
      },
      tick(t, dt) {
        if (this.data.spin !== 0) {
          this.el.object3D.rotation.y += (this.data.spin * Math.min(dt, 60)) / 1000;
        }
      },
    });

    /**
     * Keeps PM Narendra Modi in a dignified, calm standing pose (NO Mixamo dance clip!),
     * lowering his arms naturally slightly if the rest pose is wide, with gentle breathing.
     */
    AFRAME.registerComponent("cy-calm-stand", {
      init() {
        this.spine = null;
        this.head = null;
        this.baseSpineRotX = 0;
        this.baseHeadRotX = 0;
        this.el.addEventListener("model-loaded", () => {
          const mesh = this.el.getObject3D("mesh");
          if (!mesh) return;
          mesh.traverse((node) => {
            const nm = node.name || "";
            if (nm.includes("Spine1")) {
              this.spine = node;
              this.baseSpineRotX = node.rotation.x;
            }
            if (nm.includes("Head_06") || nm === "mixamorig:Head") {
              this.head = node;
              this.baseHeadRotX = node.rotation.x;
            }
            // Gently lower arms closer to sides for a calm, dignified statesman posture
            if (nm.includes("LeftArm_011") || nm === "mixamorig:LeftArm") {
              node.rotation.z += 0.92;
              node.rotation.x += 0.08;
            }
            if (nm.includes("RightArm_035") || nm === "mixamorig:RightArm") {
              node.rotation.z -= 0.92;
              node.rotation.x += 0.08;
            }
          });
        });
      },
      tick(t) {
        if (!this.el.object3D.visible) return;
        // Very subtle dignified breathing & slight attentive head motion
        if (this.spine) {
          this.spine.rotation.x = this.baseSpineRotX + Math.sin(t * 0.0016) * 0.014;
        }
        if (this.head) {
          this.head.rotation.x = this.baseHeadRotX + Math.sin(t * 0.0012 + 0.8) * 0.022;
        }
      },
    });

    /**
     * Keeps floating signage smoothly facing the camera around Y axis only.
     */
    AFRAME.registerComponent("cy-billboard-y", {
      init() {
        this._camPos = new THREE.Vector3();
        this._myPos = new THREE.Vector3();
      },
      tick() {
        const sceneEl = this.el.sceneEl;
        if (!sceneEl || !sceneEl.camera || !this.el.object3D.visible) return;
        sceneEl.camera.getWorldPosition(this._camPos);
        this.el.object3D.getWorldPosition(this._myPos);
        this.el.object3D.rotation.y = Math.atan2(
          this._camPos.x - this._myPos.x,
          this._camPos.z - this._myPos.z
        );
      },
    });

    /**
     * Quest-optimized single draw-call starfield using THREE.Points.
     */
    AFRAME.registerComponent("cy-starfield", {
      schema: {
        count: { type: "int", default: 1600 },
        radius: { type: "number", default: 160 },
      },
      init() {
        const { count, radius } = this.data;
        const positions = new Float32Array(count * 3);
        const colors = new Float32Array(count * 3);
        const color = new THREE.Color();
        for (let i = 0; i < count; i++) {
          const u = Math.random();
          const v = Math.random();
          const theta = u * 2.0 * Math.PI;
          const phi = Math.acos(2.0 * v - 1.0);
          const r = radius * (0.85 + Math.random() * 0.25);
          positions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
          positions[i * 3 + 1] = r * Math.sin(phi) * Math.sin(theta);
          positions[i * 3 + 2] = r * Math.cos(phi);

          const tint = Math.random();
          if (tint < 0.2) color.setHex(0xbad7ff);
          else if (tint < 0.35) color.setHex(0xffe7c2);
          else color.setHex(0xffffff);
          const br = 0.65 + Math.random() * 0.35;
          colors[i * 3] = color.r * br;
          colors[i * 3 + 1] = color.g * br;
          colors[i * 3 + 2] = color.b * br;
        }
        const geo = new THREE.BufferGeometry();
        geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
        geo.setAttribute("color", new THREE.BufferAttribute(colors, 3));
        const mat = new THREE.PointsMaterial({
          size: 0.72,
          vertexColors: true,
          transparent: true,
          opacity: 0.92,
          sizeAttenuation: true,
          depthWrite: false,
        });
        this.points = new THREE.Points(geo, mat);
        this.el.setObject3D("cy-stars", this.points);
      },
    });

    /**
     * VR Rig Locomotion Component (Left joystick walk, Right joystick snap-turn, WASD fallback).
     */
    AFRAME.registerComponent("cy-locomotion", {
      schema: {
        speed: { type: "number", default: 3.4 },
        snapAngle: { type: "number", default: 45 },
        maxRadius: { type: "number", default: 38 },
      },
      init() {
        this.leftAxis = { x: 0, y: 0 };
        this.rightAxis = { x: 0, y: 0 };
        this._fwd = new THREE.Vector3();
        this._right = new THREE.Vector3();
        this._up = new THREE.Vector3(0, 1, 0);

        const leftHand = document.getElementById("left-hand");
        const rightHand = document.getElementById("right-hand");

        if (leftHand) {
          leftHand.addEventListener("thumbstickmoved", (e) => {
            this.leftAxis.x = e.detail.x;
            this.leftAxis.y = e.detail.y;
          });
          leftHand.addEventListener("axismove", (e) => {
            if (e.detail.axis && e.detail.axis.length >= 2) {
              this.leftAxis.x = e.detail.axis[e.detail.axis.length - 2] || 0;
              this.leftAxis.y = e.detail.axis[e.detail.axis.length - 1] || 0;
            }
          });
          leftHand.addEventListener("gripdown", () => {
            pulseHaptics(0.35, 50, "left");
            if (window.CYApp && window.CYApp.toggleCardZoom) window.CYApp.toggleCardZoom();
          });
        }
        if (rightHand) {
          rightHand.addEventListener("thumbstickmoved", (e) => {
            this.rightAxis.x = e.detail.x;
            this.rightAxis.y = e.detail.y;
          });
          rightHand.addEventListener("gripdown", () => {
            pulseHaptics(0.35, 50, "right");
            if (window.CYApp && window.CYApp.toggleCardZoom) window.CYApp.toggleCardZoom();
          });
        }
      },
      tick(t, dt) {
        if (!moveEnabled) return;
        const delta = Math.min(dt, 50) / 1000;
        const rig = this.el.object3D;
        const cam = this.el.sceneEl.camera;
        if (!cam) return;

        // Right joystick snap turn (comfortable VR turning)
        if (Math.abs(this.rightAxis.x) > 0.65) {
          const dir = this.rightAxis.x > 0 ? -1 : 1;
          if (lastSnapDir !== dir) {
            rig.rotation.y += THREE.MathUtils.degToRad(this.data.snapAngle * dir);
            pulseHaptics(0.22, 30, "right");
            lastSnapDir = dir;
          }
        } else if (Math.abs(this.rightAxis.x) < 0.25) {
          lastSnapDir = 0;
        }

        let ix = Math.abs(this.leftAxis.x) > 0.14 ? this.leftAxis.x : 0;
        let iy = Math.abs(this.leftAxis.y) > 0.14 ? this.leftAxis.y : 0;

        if (keys["KeyW"] || keys["ArrowUp"]) iy -= 1;
        if (keys["KeyS"] || keys["ArrowDown"]) iy += 1;
        if (keys["KeyA"] || keys["ArrowLeft"]) ix -= 1;
        if (keys["KeyD"] || keys["ArrowRight"]) ix += 1;

        if (ix === 0 && iy === 0) return;

        cam.getWorldDirection(this._fwd);
        this._fwd.y = 0;
        if (this._fwd.lengthSq() < 0.0001) this._fwd.set(0, 0, -1);
        this._fwd.normalize();
        this._right.crossVectors(this._fwd, this._up).normalize();

        const moveX = (-this._fwd.x * iy + this._right.x * ix);
        const moveZ = (-this._fwd.z * iy + this._right.z * ix);
        const len = Math.hypot(moveX, moveZ) || 1;
        const mag = Math.min(1, Math.hypot(ix, iy));

        rig.position.x += (moveX / len) * mag * this.data.speed * delta;
        rig.position.z += (moveZ / len) * mag * this.data.speed * delta;

        const dist = Math.hypot(rig.position.x, rig.position.z);
        if (dist > this.data.maxRadius) {
          const s = this.data.maxRadius / dist;
          rig.position.x *= s;
          rig.position.z *= s;
        }
        if (window.CYModels && window.CYModels.getTerrainHeight) {
          rig.position.y = window.CYModels.getTerrainHeight(rig.position.x, rig.position.z);
        } else {
          rig.position.y = 0;
        }
      },
    });
  }

  return {
    registerComponents,
    setExplorationMovement,
    pulseHaptics,
    startRumble,
    setRumbleIntensity,
    stopRumble,
  };
})();
