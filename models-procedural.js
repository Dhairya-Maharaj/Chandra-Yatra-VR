/**
 * Chandra Yatra VR - Procedural Textures & High-Craft 3D Models
 * Quest-optimized geometry with crisp Canvas textures:
 *  - Authentic Chandrayaan-3 Pragyan Rover (6-wheel rocker-bogie, gold MLI, solar wing, LIBS/APXS, NavCams)
 *  - Chandrayaan-1 / Chandrayaan-2 Orbiter spacecraft models
 *  - Cratered Lunar South-Pole Terrain with height sampling & rover tracks
 *  - Indian Tricolour Monument (vacuum-appropriate rigid crossbar)
 *  - Peaceful Nighttime Bedroom with sleeping character
 *  - LVM3-class Rocket Cockpit Interior
 */
window.CYModels = (function () {
  // Deterministic crater list for exact terrain height matching
  const CRATERS = [
    { x: -16, z: -18, r: 9.5, d: 1.45 },
    { x: 22, z: -15, r: 8.0, d: 1.25 },
    { x: -24, z: 14, r: 10.5, d: 1.55 },
    { x: 19, z: 20, r: 7.2, d: 1.1 },
    { x: -9, z: 11, r: 3.4, d: 0.42 },
    { x: 11, z: -2, r: 2.8, d: 0.34 },
    { x: 5, z: -24, r: 6.5, d: 0.95 },
    { x: -32, z: -4, r: 12.0, d: 1.9 },
    { x: 34, z: 4, r: 11.0, d: 1.7 },
    { x: 0, z: -40, r: 15.0, d: 2.2 },
    { x: 12, z: 14, r: 2.6, d: 0.30 },
    { x: -6, z: -14, r: 2.2, d: 0.25 },
  ];

  function getTerrainHeight(x, z) {
    // Keep the immediate Shiv Shakti Point pad (center) flat for clean lander/rover placement
    const dCenter = Math.hypot(x, z + 3);
    const flatMask = Math.min(1, Math.max(0, (dCenter - 6.5) / 5.5));

    let h =
      Math.sin(x * 0.085) * Math.cos(z * 0.075) * 0.55 +
      Math.sin(x * 0.19 + z * 0.13) * 0.16;

    for (let i = 0; i < CRATERS.length; i++) {
      const c = CRATERS[i];
      const dx = x - c.x;
      const dz = z - c.z;
      const dist = Math.hypot(dx, dz) / c.r;
      if (dist < 1.35) {
        if (dist < 1.0) {
          // Smooth bowl
          h -= (1 - dist * dist) * c.d;
        }
        // Subtle raised crater rim
        const rim = Math.exp(-Math.pow((dist - 1.02) / 0.18, 2));
        h += rim * c.d * 0.32;
      }
    }

    // Gentle distant lunar horizon mountains around edge
    const r = Math.hypot(x, z);
    if (r > 36) {
      const rim = Math.min(1, (r - 36) / 36);
      h += rim * rim * (6.5 + Math.sin(Math.atan2(z, x) * 7) * 2.8 + Math.cos(Math.atan2(z, x) * 13) * 1.4);
    }

    return h * flatMask;
  }

  function makeGoldFoilTexture() {
    const cv = document.createElement("canvas");
    cv.width = 256;
    cv.height = 256;
    const c = cv.getContext("2d");
    const grad = c.createLinearGradient(0, 0, 256, 256);
    grad.addColorStop(0, "#d49b27");
    grad.addColorStop(0.5, "#f3c64f");
    grad.addColorStop(1, "#b87a14");
    c.fillStyle = grad;
    c.fillRect(0, 0, 256, 256);
    // Crinkled MLI foil facets
    for (let i = 0; i < 260; i++) {
      const x = Math.random() * 256;
      const y = Math.random() * 256;
      const s = 8 + Math.random() * 22;
      c.fillStyle = Math.random() > 0.5 ? "rgba(255,240,170,0.22)" : "rgba(120,70,5,0.22)";
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(x + s, y + (Math.random() - 0.5) * s);
      c.lineTo(x + (Math.random() - 0.5) * s, y + s);
      c.closePath();
      c.fill();
    }
    const tex = new THREE.CanvasTexture(cv);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.colorSpace = THREE.SRGBColorSpace || "srgb";
    return tex;
  }

  function makeSolarPanelTexture() {
    const cv = document.createElement("canvas");
    cv.width = 512;
    cv.height = 256;
    const c = cv.getContext("2d");
    c.fillStyle = "#0b1e48";
    c.fillRect(0, 0, 512, 256);
    const cols = 12, rows = 6;
    const cw = 512 / cols, ch = 256 / rows;
    for (let r = 0; r < rows; r++) {
      for (let k = 0; k < cols; k++) {
        c.fillStyle = (r + k) % 2 === 0 ? "#12347a" : "#0e2964";
        c.fillRect(k * cw + 3, r * ch + 3, cw - 6, ch - 6);
        // Subtle silver bus bars
        c.strokeStyle = "rgba(147,197,253,0.4)";
        c.lineWidth = 1.5;
        c.strokeRect(k * cw + 3, r * ch + 3, cw - 6, ch - 6);
      }
    }
    const tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = THREE.SRGBColorSpace || "srgb";
    return tex;
  }

  function makeTricolourTexture(withIsro = false) {
    const cv = document.createElement("canvas");
    cv.width = 512;
    cv.height = 340;
    const c = cv.getContext("2d");
    c.fillStyle = "#FF9933"; c.fillRect(0, 0, 512, 113);
    c.fillStyle = "#FFFFFF"; c.fillRect(0, 113, 512, 114);
    c.fillStyle = "#138808"; c.fillRect(0, 227, 512, 113);

    // Ashoka Chakra (24 spokes)
    const cx = 256, cy = 170, rad = 42;
    c.strokeStyle = "#000080";
    c.lineWidth = 5;
    c.beginPath();
    c.arc(cx, cy, rad, 0, Math.PI * 2);
    c.stroke();
    c.lineWidth = 2.5;
    for (let i = 0; i < 24; i++) {
      const a = (i * Math.PI) / 12;
      c.beginPath();
      c.moveTo(cx, cy);
      c.lineTo(cx + Math.cos(a) * rad, cy + Math.sin(a) * rad);
      c.stroke();
    }
    if (withIsro) {
      c.fillStyle = "#0f172a";
      c.font = "bold 24px sans-serif";
      c.textAlign = "right";
      c.fillText("ISRO | इसरो", 495, 320);
    }
    const tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = THREE.SRGBColorSpace || "srgb";
    return tex;
  }

  function makeLunarRegolithTexture() {
    const cv = document.createElement("canvas");
    cv.width = 512;
    cv.height = 512;
    const c = cv.getContext("2d");
    c.fillStyle = "#8a8e94";
    c.fillRect(0, 0, 512, 512);

    // Soft albedo patches
    for (let i = 0; i < 120; i++) {
      const x = Math.random() * 512;
      const y = Math.random() * 512;
      const r = 12 + Math.random() * 55;
      const g = c.createRadialGradient(x, y, 2, x, y, r);
      const bright = Math.random() > 0.5;
      g.addColorStop(0, bright ? "rgba(182,186,192,0.22)" : "rgba(74,78,84,0.26)");
      g.addColorStop(1, "rgba(138,142,148,0)");
      c.fillStyle = g;
      c.beginPath();
      c.arc(x, y, r, 0, Math.PI * 2);
      c.fill();
    }
    // Micro craters
    for (let i = 0; i < 85; i++) {
      const x = Math.random() * 512;
      const y = Math.random() * 512;
      const r = 2 + Math.random() * 11;
      c.fillStyle = "rgba(62,65,70,0.45)";
      c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill();
      c.strokeStyle = "rgba(210,214,220,0.35)";
      c.lineWidth = 1.4;
      c.beginPath(); c.arc(x - 1, y - 1, r, 0, Math.PI * 2); c.stroke();
    }
    // Dust speckles
    for (let i = 0; i < 2400; i++) {
      const v = Math.floor(90 + Math.random() * 100);
      c.fillStyle = `rgba(${v},${v},${v + 2},0.35)`;
      c.fillRect(Math.random() * 512, Math.random() * 512, 2, 2);
    }
    const tex = new THREE.CanvasTexture(cv);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(16, 16);
    tex.colorSpace = THREE.SRGBColorSpace || "srgb";
    return tex;
  }

  function makeRoverTrackTexture() {
    const cv = document.createElement("canvas");
    cv.width = 256;
    cv.height = 512;
    const c = cv.getContext("2d");
    c.clearRect(0, 0, 256, 512);
    // Two parallel wheel tracks with subtle imprinted bars
    [52, 204].forEach((tx) => {
      c.fillStyle = "rgba(55, 58, 64, 0.55)";
      c.fillRect(tx - 24, 0, 48, 512);
      c.fillStyle = "rgba(170, 174, 180, 0.30)";
      for (let y = 0; y < 512; y += 28) {
        c.fillRect(tx - 18, y, 36, 6);
      }
    });
    const tex = new THREE.CanvasTexture(cv);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(1, 3);
    tex.colorSpace = THREE.SRGBColorSpace || "srgb";
    return tex;
  }

  function makeWallPosterTexture() {
    const cv = document.createElement("canvas");
    cv.width = 512;
    cv.height = 720;
    const c = cv.getContext("2d");
    const grad = c.createLinearGradient(0, 0, 0, 720);
    grad.addColorStop(0, "#050b1f");
    grad.addColorStop(1, "#142758");
    c.fillStyle = grad;
    c.fillRect(0, 0, 512, 720);
    c.strokeStyle = "#ff9933";
    c.lineWidth = 10;
    c.strokeRect(18, 18, 476, 684);

    // Moon circle
    const mg = c.createRadialGradient(240, 240, 20, 256, 256, 120);
    mg.addColorStop(0, "#f8fafc");
    mg.addColorStop(1, "#94a3b8");
    c.fillStyle = mg;
    c.beginPath(); c.arc(256, 256, 118, 0, Math.PI * 2); c.fill();

    // Stylized rocket silhouette
    c.fillStyle = "#ffffff";
    c.beginPath();
    c.moveTo(256, 360);
    c.lineTo(286, 440);
    c.lineTo(286, 560);
    c.lineTo(226, 560);
    c.lineTo(226, 440);
    c.closePath();
    c.fill();
    c.fillStyle = "#ff9933";
    c.fillRect(244, 560, 24, 52);

    c.textAlign = "center";
    c.fillStyle = "#fde68a";
    c.font = "bold 40px sans-serif";
    c.fillText("MISSION MOON", 256, 92);
    c.fillStyle = "#ffffff";
    c.font = "bold 34px 'Noto Sans Devanagari', sans-serif";
    c.fillText("चंद्रयान • भारत", 256, 668);

    const tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = THREE.SRGBColorSpace || "srgb";
    return tex;
  }

  function registerComponents() {
    if (!window.AFRAME) return;

    const sharedGoldTex = makeGoldFoilTexture();
    const sharedSolarTex = makeSolarPanelTexture();
    const sharedFlagTex = makeTricolourTexture(false);
    const sharedSideFlagTex = makeTricolourTexture(true);
    const sharedRegolithTex = makeLunarRegolithTexture();

    /**
     * Cratered Lunar South-Pole Terrain
     */
    AFRAME.registerComponent("cy-lunar-terrain", {
      init() {
        const size = 150;
        const segs = 80;
        const geo = new THREE.PlaneGeometry(size, size, segs, segs);
        geo.rotateX(-Math.PI / 2);

        const pos = geo.attributes.position;
        const colors = new Float32Array(pos.count * 3);
        for (let i = 0; i < pos.count; i++) {
          const x = pos.getX(i);
          const z = pos.getZ(i);
          const y = getTerrainHeight(x, z);
          pos.setY(i, y);

          // Subtle ambient occlusion darkening inside craters
          const shade = Math.max(0.55, Math.min(1.08, 0.88 + y * 0.08));
          colors[i * 3] = shade;
          colors[i * 3 + 1] = shade;
          colors[i * 3 + 2] = shade * 1.02;
        }
        geo.setAttribute("color", new THREE.BufferAttribute(colors, 3));
        geo.computeVertexNormals();

        const mat = new THREE.MeshStandardMaterial({
          map: sharedRegolithTex,
          vertexColors: true,
          roughness: 0.96,
          metalness: 0.03,
        });
        const terrain = new THREE.Mesh(geo, mat);
        const group = new THREE.Group();
        group.add(terrain);

        // Add subtle scattered lunar rocks/boulders (low-poly for Quest)
        const rockMat = new THREE.MeshStandardMaterial({
          color: 0x777b82,
          roughness: 0.95,
          metalness: 0.04,
        });
        const rockGeo = new THREE.DodecahedronGeometry(1, 0);
        for (let i = 0; i < 42; i++) {
          const angle = i * 2.39996;
          const dist = 7.5 + (i % 7) * 4.8 + Math.random() * 2.5;
          const rx = Math.cos(angle) * dist;
          const rz = Math.sin(angle) * dist;
          // Keep walkways clear around Vikram & Pragyan
          if (Math.hypot(rx - 0, rz + 3) < 6.5) continue;
          const rock = new THREE.Mesh(rockGeo, rockMat);
          const s = 0.22 + (i % 5) * 0.14;
          rock.scale.set(s * 1.3, s * 0.72, s);
          rock.position.set(rx, getTerrainHeight(rx, rz) + s * 0.25, rz);
          rock.rotation.set(Math.random() * 2, Math.random() * 3, Math.random() * 2);
          group.add(rock);
        }

        // Rover tracks leading from Vikram ramp down to Pragyan rover position
        const trackGeo = new THREE.PlaneGeometry(1.1, 6.2);
        trackGeo.rotateX(-Math.PI / 2);
        const trackMat = new THREE.MeshBasicMaterial({
          map: makeRoverTrackTexture(),
          transparent: true,
          opacity: 0.75,
          depthWrite: false,
        });
        const track = new THREE.Mesh(trackGeo, trackMat);
        track.position.set(1.3, 0.03, -2.5);
        track.rotation.y = -0.35;
        group.add(track);

        // Vikram Deployment Ramp connecting Lander front door down to the regolith tracks
        const rampMat = new THREE.MeshStandardMaterial({ color: 0xdbeafe, roughness: 0.42, metalness: 0.78 });
        const rampRailMat = new THREE.MeshStandardMaterial({ color: 0xffd166, roughness: 0.38, metalness: 0.72 });
        const ramp = new THREE.Group();
        ramp.position.set(0.68, 0.44, -3.52);
        ramp.rotation.y = -0.45;
        ramp.rotation.x = 0.36;
        const deck = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.05, 2.2), rampMat);
        const railL = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.14, 2.2), rampRailMat);
        railL.position.set(-0.52, 0.06, 0);
        const railR = railL.clone();
        railR.position.x = 0.52;
        ramp.add(deck, railL, railR);
        group.add(ramp);

        // ChaSTE Thermal Probe deployed in lunar regolith beside Vikram
        const chasteGroup = new THREE.Group();
        chasteGroup.position.set(-1.75, 0, -4.15);
        const cBase = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 0.08, 12), rampRailMat);
        cBase.position.y = 0.04;
        const cRod = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.58, 10), rampMat);
        cRod.position.y = 0.33;
        const cHead = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.10, 0.16), rampRailMat);
        cHead.position.y = 0.62;
        chasteGroup.add(cBase, cRod, cHead);
        group.add(chasteGroup);

        this.el.setObject3D("cy-terrain", group);
      },
    });

    /**
     * Authentic Chandrayaan-3 Pragyan Rover
     */
    AFRAME.registerComponent("cy-pragyan-rover", {
      init() {
        const g = new THREE.Group();
        const goldMat = new THREE.MeshStandardMaterial({
          map: sharedGoldTex,
          roughness: 0.42,
          metalness: 0.65,
        });
        const darkMetal = new THREE.MeshStandardMaterial({
          color: 0x2a2f3a,
          roughness: 0.55,
          metalness: 0.75,
        });
        const silverMat = new THREE.MeshStandardMaterial({
          color: 0xd1d5db,
          roughness: 0.35,
          metalness: 0.85,
        });
        const solarMat = new THREE.MeshStandardMaterial({
          map: sharedSolarTex,
          roughness: 0.28,
          metalness: 0.45,
          emissive: 0x0a1c44,
          emissiveIntensity: 0.25,
        });
        const flagMat = new THREE.MeshStandardMaterial({
          map: sharedSideFlagTex,
          roughness: 0.5,
          metalness: 0.1,
        });

        // Main chassis (1.15x comfortable VR scale of 0.9 x 0.75 x 0.85m)
        const chassis = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.42, 1.08), goldMat);
        chassis.position.set(0, 0.60, 0);
        g.add(chassis);

        // Side Indian Flag & ISRO decal plates
        const plateGeo = new THREE.PlaneGeometry(0.68, 0.30);
        const plateR = new THREE.Mesh(plateGeo, flagMat);
        plateR.position.set(0.466, 0.60, 0);
        plateR.rotation.y = Math.PI / 2;
        g.add(plateR);
        const plateL = new THREE.Mesh(plateGeo, flagMat);
        plateL.position.set(-0.466, 0.60, 0);
        plateL.rotation.y = -Math.PI / 2;
        g.add(plateL);

        // Deployable tilted Solar Panel Wing
        const wingPivot = new THREE.Group();
        wingPivot.position.set(0.44, 0.84, 0);
        wingPivot.rotation.z = -0.58;
        const wingFrame = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.04, 0.98), silverMat);
        wingFrame.position.set(-0.56, 0, 0);
        const wingCells = new THREE.Mesh(new THREE.PlaneGeometry(1.06, 0.92), solarMat);
        wingCells.rotation.x = -Math.PI / 2;
        wingCells.position.set(-0.56, 0.025, 0);
        wingPivot.add(wingFrame, wingCells);
        g.add(wingPivot);

        // Front stereo NavCams (2 eyes looking forward +Z)
        const camBar = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.12, 0.16), darkMetal);
        camBar.position.set(0, 0.66, 0.56);
        g.add(camBar);
        const lensMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0ea5e9, emissiveIntensity: 0.45, roughness: 0.2, metalness: 0.9 });
        [-0.13, 0.13].forEach((lx) => {
          const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.08, 12), lensMat);
          lens.rotation.x = Math.PI / 2;
          lens.position.set(lx, 0.66, 0.65);
          g.add(lens);
        });

        // Rear APXS & LIBS instrument housings
        const apxs = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.16, 0.22), silverMat);
        apxs.position.set(-0.18, 0.48, -0.58);
        const libs = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.26, 12), darkMetal);
        libs.position.set(0.18, 0.46, -0.58);
        g.add(apxs, libs);

        // Communication antennas on top
        const antBase = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 0.08, 10), darkMetal);
        antBase.position.set(-0.28, 0.85, -0.32);
        const antRod = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.018, 0.55, 8), silverMat);
        antRod.position.set(-0.28, 1.14, -0.32);
        const ant2 = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.04, 0.18), silverMat);
        ant2.position.set(0.25, 0.84, -0.36);
        g.add(antBase, antRod, ant2);

        // 6-Wheel Rocker-Bogie Suspension
        const wheelGeo = new THREE.CylinderGeometry(0.16, 0.16, 0.12, 16);
        wheelGeo.rotateZ(Math.PI / 2);
        const hubGeo = new THREE.CylinderGeometry(0.06, 0.06, 0.14, 10);
        hubGeo.rotateZ(Math.PI / 2);

        [-0.58, 0.58].forEach((sideX) => {
          const zPositions = [0.46, 0.0, -0.46];
          // Main rocker strut
          const rail = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.05, 0.96), silverMat);
          rail.position.set(sideX * 0.9, 0.36, 0);
          g.add(rail);

          zPositions.forEach((wz) => {
            const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.28, 8), silverMat);
            leg.position.set(sideX * 0.92, 0.24, wz);
            g.add(leg);

            const wheel = new THREE.Mesh(wheelGeo, darkMetal);
            wheel.position.set(sideX, 0.16, wz);
            const hub = new THREE.Mesh(hubGeo, goldMat);
            hub.position.set(sideX, 0.16, wz);
            g.add(wheel, hub);
          });
          // Cross arm to chassis
          const arm = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.06, 0.06), silverMat);
          arm.position.set(sideX * 0.78, 0.50, 0.06);
          g.add(arm);
        });

        // Soft baked contact shadow blob (Quest-friendly fake shadow)
        const shadowMat = new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.48, depthWrite: false });
        const shadow = new THREE.Mesh(new THREE.CircleGeometry(0.95, 24), shadowMat);
        shadow.rotation.x = -Math.PI / 2;
        shadow.position.y = 0.02;
        g.add(shadow);

        this.el.setObject3D("cy-pragyan", g);
      },
    });

    /**
     * Chandrayaan Orbiter display model (for Chandrayaan-1 / Chandrayaan-2 kiosks)
     */
    AFRAME.registerComponent("cy-orbiter-model", {
      schema: {
        tint: { type: "string", default: "#f3c64f" },
      },
      init() {
        const g = new THREE.Group();
        const goldMat = new THREE.MeshStandardMaterial({ map: sharedGoldTex, color: this.data.tint, roughness: 0.35, metalness: 0.72 });
        const solarMat = new THREE.MeshStandardMaterial({ map: sharedSolarTex, roughness: 0.28, metalness: 0.4 });
        const whiteMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.4, metalness: 0.3 });

        const bus = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.62, 0.62), goldMat);
        g.add(bus);
        const wing1 = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.03, 0.52), solarMat);
        wing1.position.set(0.96, 0, 0);
        const wing2 = wing1.clone();
        wing2.position.set(-0.96, 0, 0);
        g.add(wing1, wing2);
        const dish = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.04, 0.14, 16), whiteMat);
        dish.rotation.x = Math.PI / 2;
        dish.position.set(0, 0.06, 0.38);
        g.add(dish);
        const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.10, 0.12, 0.22, 12), whiteMat);
        lens.position.set(0, -0.38, 0);
        g.add(lens);
        this.el.setObject3D("cy-orbiter", g);
      },
      tick(t, dt) {
        if (this.el.object3D.visible) {
          this.el.object3D.rotation.y += (0.45 * Math.min(dt, 50)) / 1000;
        }
      },
    });

    /**
     * Indian Tricolour Monument (vacuum-appropriate rigid frame)
     */
    AFRAME.registerComponent("cy-tricolour-flag", {
      init() {
        const g = new THREE.Group();
        const metal = new THREE.MeshStandardMaterial({ color: 0xdbeafe, roughness: 0.3, metalness: 0.85 });
        const baseMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.6, metalness: 0.7 });

        // Base plinth
        const plinth = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.68, 0.22, 8), baseMat);
        plinth.position.y = 0.11;
        g.add(plinth);
        const ring = new THREE.Mesh(new THREE.TorusGeometry(0.58, 0.035, 8, 24), new THREE.MeshBasicMaterial({ color: 0xff9933 }));
        ring.rotation.x = Math.PI / 2;
        ring.position.y = 0.22;
        g.add(ring);

        // Vertical pole + rigid horizontal crossbar (Moon has no wind!)
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.042, 3.6, 12), metal);
        pole.position.y = 1.85;
        const finial = new THREE.Mesh(new THREE.SphereGeometry(0.075, 12, 12), new THREE.MeshStandardMaterial({ color: 0xffd166, metalness: 0.85, roughness: 0.2 }));
        finial.position.y = 3.68;
        const crossbar = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 1.55, 8), metal);
        crossbar.rotation.z = Math.PI / 2;
        crossbar.position.set(0.79, 3.52, 0);
        g.add(pole, finial, crossbar);

        const flagGeo = new THREE.PlaneGeometry(1.5, 1.0);
        const flagMat = new THREE.MeshStandardMaterial({
          map: sharedFlagTex,
          side: THREE.DoubleSide,
          roughness: 0.65,
          metalness: 0.05,
        });
        const flag = new THREE.Mesh(flagGeo, flagMat);
        flag.position.set(0.78, 3.01, 0);
        g.add(flag);

        this.el.setObject3D("cy-flag", g);
      },
    });

    /**
     * Peaceful Nighttime Bedroom (Scene 2)
     */
    AFRAME.registerComponent("cy-bedroom", {
      init() {
        const g = new THREE.Group();
        const wallMat = new THREE.MeshStandardMaterial({ color: 0x1a2644, roughness: 0.92, metalness: 0.05 });
        const trimMat = new THREE.MeshStandardMaterial({ color: 0x2c3b5e, roughness: 0.75 });
        const floorMat = new THREE.MeshStandardMaterial({ color: 0x2a211d, roughness: 0.85 });
        const woodMat = new THREE.MeshStandardMaterial({ color: 0x5c3a21, roughness: 0.75 });
        const bedSheetMat = new THREE.MeshStandardMaterial({ color: 0x3b82f6, roughness: 0.92 });
        const blanketMat = new THREE.MeshStandardMaterial({ color: 0x1e40af, roughness: 0.94 });
        const pillowMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.9 });
        const skinMat = new THREE.MeshStandardMaterial({ color: 0xd99b72, roughness: 0.75 });
        const hairMat = new THREE.MeshStandardMaterial({ color: 0x1f1916, roughness: 0.85 });

        // Floor & rug
        const floor = new THREE.Mesh(new THREE.PlaneGeometry(9, 9), floorMat);
        floor.rotation.x = -Math.PI / 2;
        g.add(floor);
        const rug = new THREE.Mesh(new THREE.CircleGeometry(1.6, 28), new THREE.MeshStandardMaterial({ color: 0x7c2d12, roughness: 0.98 }));
        rug.rotation.x = -Math.PI / 2;
        rug.position.set(0, 0.015, -0.4);
        g.add(rug);

        // Ceiling
        const ceil = new THREE.Mesh(new THREE.PlaneGeometry(9, 9), wallMat);
        ceil.rotation.x = Math.PI / 2;
        ceil.position.y = 3.8;
        g.add(ceil);

        // Back wall split around a BIG open window framing the Moon (window: x in [-1.5, 1.5], y in [1.1, 3.0])
        const addWall = (w, h, x, y, z, ry = 0) => {
          const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.18), wallMat);
          m.position.set(x, y, z);
          m.rotation.y = ry;
          g.add(m);
        };
        addWall(3.0, 3.8, -3.0, 1.9, -3.8);   // Left of window
        addWall(3.0, 3.8, 3.0, 1.9, -3.8);    // Right of window
        addWall(3.0, 1.1, 0, 0.55, -3.8);     // Below window
        addWall(3.0, 0.8, 0, 3.4, -3.8);      // Above window
        addWall(8.0, 3.8, -4.4, 1.9, 0, Math.PI / 2); // Left wall
        addWall(8.0, 3.8, 4.4, 1.9, 0, Math.PI / 2);  // Right wall
        addWall(9.0, 3.8, 0, 1.9, 3.8);       // Behind user

        // Window frame & mullions
        const sill = new THREE.Mesh(new THREE.BoxGeometry(3.3, 0.12, 0.34), trimMat);
        sill.position.set(0, 1.08, -3.78);
        g.add(sill);
        const midBar = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.9, 0.1), trimMat);
        midBar.position.set(0, 2.05, -3.82);
        const hBar = new THREE.Mesh(new THREE.BoxGeometry(3.0, 0.05, 0.1), trimMat);
        hBar.position.set(0, 2.05, -3.82);
        g.add(midBar, hBar);

        // Curtains
        const curtMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.96, side: THREE.DoubleSide });
        [-1.65, 1.65].forEach((cx) => {
          const curt = new THREE.Mesh(new THREE.BoxGeometry(0.55, 2.4, 0.12), curtMat);
          curt.position.set(cx, 1.95, -3.6);
          g.add(curt);
        });

        // Space poster on left wall
        const poster = new THREE.Mesh(new THREE.PlaneGeometry(1.15, 1.62), new THREE.MeshStandardMaterial({ map: makeWallPosterTexture(), roughness: 0.6 }));
        poster.position.set(-4.28, 2.1, -1.5);
        poster.rotation.y = Math.PI / 2;
        g.add(poster);

        // Wooden Bed (on left-front side so user clearly sees sleeper AND window Moon!)
        const bedGroup = new THREE.Group();
        bedGroup.position.set(-2.25, 0, -1.9);
        const frame = new THREE.Mesh(new THREE.BoxGeometry(1.65, 0.36, 2.45), woodMat);
        frame.position.y = 0.28;
        const headboard = new THREE.Mesh(new THREE.BoxGeometry(1.75, 1.15, 0.14), woodMat);
        headboard.position.set(0, 0.62, -1.2);
        const mattress = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.26, 2.34), bedSheetMat);
        mattress.position.y = 0.56;
        const pillow = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.18, 0.50), pillowMat);
        pillow.position.set(0, 0.76, -0.82);

        // Sleeping main character (head + hair + gentle breathing blanket torso!)
        const head = new THREE.Mesh(new THREE.SphereGeometry(0.20, 18, 18), skinMat);
        head.position.set(0, 0.88, -0.68);
        const hair = new THREE.Mesh(new THREE.SphereGeometry(0.21, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.58), hairMat);
        hair.position.set(0, 0.90, -0.70);
        hair.rotation.x = -0.35;
        const blanket = new THREE.Mesh(new THREE.BoxGeometry(1.58, 0.30, 1.65), blanketMat);
        blanket.position.set(0, 0.77, 0.34);
        this.blanketMesh = blanket;

        bedGroup.add(frame, headboard, mattress, pillow, head, hair, blanket);
        g.add(bedGroup);

        // Bedside table + warm glowing lamp
        const table = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.62, 0.55), woodMat);
        table.position.set(-0.95, 0.31, -2.75);
        const lampBase = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.11, 0.24, 12), trimMat);
        lampBase.position.set(-0.95, 0.74, -2.75);
        const lampShade = new THREE.Mesh(
          new THREE.CylinderGeometry(0.11, 0.21, 0.26, 14),
          new THREE.MeshBasicMaterial({ color: 0xffd599 })
        );
        lampShade.position.set(-0.95, 0.96, -2.75);
        g.add(table, lampBase, lampShade);

        // Study desk on right side with a mini glowing globe & toy rocket
        const desk = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.08, 0.78), woodMat);
        desk.position.set(2.45, 0.82, -2.75);
        const legGeo = new THREE.BoxGeometry(0.08, 0.82, 0.08);
        [[1.76, -3.05], [3.14, -3.05], [1.76, -2.45], [3.14, -2.45]].forEach(([lx, lz]) => {
          const leg = new THREE.Mesh(legGeo, woodMat);
          leg.position.set(lx, 0.41, lz);
          g.add(leg);
        });
        // Mini toy rocket on desk
        const rBody = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.065, 0.34, 12), new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.4 }));
        rBody.position.set(2.15, 1.04, -2.75);
        const rNose = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.16, 12), new THREE.MeshStandardMaterial({ color: 0xff9933 }));
        rNose.position.set(2.15, 1.29, -2.75);
        g.add(desk, rBody, rNose);

        this.el.setObject3D("cy-bedroom", g);
      },
      tick(t) {
        if (this.blanketMesh && this.el.object3D.visible) {
          // Peaceful breathing animation
          const s = 1 + Math.sin(t * 0.0018) * 0.06;
          this.blanketMesh.scale.y = s;
        }
      },
    });

    /**
     * LVM3-Class Crewed Rocket Cockpit Interior (Scenes 3 & 4)
     */
    AFRAME.registerComponent("cy-rocket-cockpit", {
      init() {
        const g = new THREE.Group();
        const hullMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.52, metalness: 0.72, side: THREE.DoubleSide });
        const ribMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.4, metalness: 0.85 });
        const darkTrim = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.65, metalness: 0.6 });
        const glowOrange = new THREE.MeshBasicMaterial({ color: 0xff9933 });
        const glowCyan = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
        const glowGreen = new THREE.MeshBasicMaterial({ color: 0x22c55e });

        // Cockpit floor
        const floor = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 2.6, 0.12, 24), darkTrim);
        floor.position.y = -0.06;
        g.add(floor);

        // Rear & side capsule wall (leaves wide panoramic viewport in front: Z < 0)
        const wallArc = new THREE.Mesh(
          new THREE.CylinderGeometry(2.55, 2.75, 3.6, 24, 1, true, Math.PI * 0.30, Math.PI * 1.40),
          hullMat
        );
        wallArc.position.y = 1.75;
        g.add(wallArc);

        // Roof collar ring & overhead canopy arch
        const roof = new THREE.Mesh(new THREE.RingGeometry(0.6, 2.65, 24), darkTrim);
        roof.rotation.x = Math.PI / 2;
        roof.position.y = 3.55;
        g.add(roof);
        const topWindowFrame = new THREE.Mesh(new THREE.TorusGeometry(2.52, 0.09, 10, 28, Math.PI * 0.85), ribMat);
        topWindowFrame.position.set(0, 2.95, -0.15);
        topWindowFrame.rotation.x = Math.PI / 2 + 0.12;
        topWindowFrame.rotation.z = Math.PI * 0.075;
        g.add(topWindowFrame);

        // Structural viewport pillars framing Earth/Moon view cleanly
        [-1.95, -1.05, 1.05, 1.95].forEach((px, idx) => {
          const zOff = Math.abs(px) > 1.5 ? -1.4 : -2.15;
          const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.14, 3.5, 0.18), ribMat);
          pillar.position.set(px, 1.75, zOff);
          pillar.rotation.z = idx < 2 ? -0.08 : 0.08;
          g.add(pillar);
        });

        // Lower console dashboard arc
        const dash = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.85, 0.72), darkTrim);
        dash.position.set(0, 0.42, -1.95);
        g.add(dash);
        const dashTop = new THREE.Mesh(new THREE.BoxGeometry(3.5, 0.10, 0.86), ribMat);
        dashTop.position.set(0, 0.86, -1.90);
        dashTop.rotation.x = 0.25;
        g.add(dashTop);

        // Side indicator LED banks
        for (let i = 0; i < 6; i++) {
          const mat = i % 3 === 0 ? glowGreen : i % 3 === 1 ? glowCyan : glowOrange;
          const ledL = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.05, 0.03), mat);
          ledL.position.set(-1.35 + i * 0.14, 0.96, -1.78);
          const ledR = ledL.clone();
          ledR.position.x = 0.65 + i * 0.14;
          g.add(ledL, ledR);
        }

        // Grab handles inside viewport edges
        [-1.72, 1.72].forEach((hx) => {
          const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.65, 8), glowOrange);
          handle.position.set(hx, 1.75, -1.45);
          g.add(handle);
        });

        // Subtle overhead accent light strip
        const strip = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.04, 0.08), glowCyan);
        strip.position.set(0, 3.18, -1.0);
        g.add(strip);

        // Pilot seat backrest behind user for 360° realism
        const seatBack = new THREE.Mesh(new THREE.BoxGeometry(0.85, 1.35, 0.18), darkTrim);
        seatBack.position.set(0, 0.85, 0.82);
        const headrest = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.30, 0.18), ribMat);
        headrest.position.set(0, 1.68, 0.80);
        g.add(seatBack, headrest);

        this.el.setObject3D("cy-cockpit", g);
      },
    });

    /**
     * Parked Return Crew Capsule (Scene 5 — lets users walk up & fly home to Earth!)
     */
    AFRAME.registerComponent("cy-return-capsule", {
      init() {
        const g = new THREE.Group();
        const whiteMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.38, metalness: 0.25 });
        const darkMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.55, metalness: 0.75 });
        const goldMat = new THREE.MeshStandardMaterial({ map: sharedGoldTex, roughness: 0.4, metalness: 0.7 });
        const tricolourMat = new THREE.MeshStandardMaterial({ map: sharedSideFlagTex, roughness: 0.5 });

        // Base descent/launch pad ring
        const pad = new THREE.Mesh(new THREE.CylinderGeometry(1.65, 1.85, 0.16, 16), darkMat);
        pad.position.y = 0.08;
        g.add(pad);

        // 4 Landing legs
        for (let i = 0; i < 4; i++) {
          const a = (i * Math.PI) / 2 + Math.PI / 4;
          const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.075, 1.15, 8), goldMat);
          leg.position.set(Math.cos(a) * 1.15, 0.52, Math.sin(a) * 1.15);
          leg.rotation.z = Math.cos(a) * 0.42;
          leg.rotation.x = -Math.sin(a) * 0.42;
          g.add(leg);
        }

        // Gold service module skirt
        const skirt = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.05, 0.85, 18), goldMat);
        skirt.position.y = 1.05;
        g.add(skirt);

        // Crew capsule cone
        const cone = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.98, 1.45, 20), whiteMat);
        cone.position.y = 2.18;
        g.add(cone);

        // Nose docking cap
        const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.48, 0.25, 16), darkMat);
        cap.position.y = 3.02;
        g.add(cap);

        // Tricolour emblem plate
        const flagPlate = new THREE.Mesh(new THREE.PlaneGeometry(0.75, 0.42), tricolourMat);
        flagPlate.position.set(0, 2.05, 0.82);
        flagPlate.rotation.x = -0.32;
        g.add(flagPlate);

        // Glowing boarding viewport hatch
        const hatch = new THREE.Mesh(
          new THREE.CircleGeometry(0.24, 16),
          new THREE.MeshBasicMaterial({ color: 0x38bdf8 })
        );
        hatch.position.set(0, 1.05, 1.03);
        g.add(hatch);

        // Contact shadow
        const sh = new THREE.Mesh(
          new THREE.CircleGeometry(2.1, 24),
          new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.45, depthWrite: false })
        );
        sh.rotation.x = -Math.PI / 2;
        sh.position.y = 0.02;
        g.add(sh);

        this.el.setObject3D("cy-return-capsule", g);
      },
    });
  }

  return {
    getTerrainHeight,
    makeGoldFoilTexture,
    makeSolarPanelTexture,
    makeTricolourTexture,
    registerComponents,
  };
})();
