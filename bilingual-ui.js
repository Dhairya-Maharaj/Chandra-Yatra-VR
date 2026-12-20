/**
 * Chandra Yatra VR - High-DPI Canvas-to-Texture Bilingual 3D VR UI System
 * Renders crisp Devanagari Hindi + English onto Three.js CanvasTextures
 * so every single VR sign, panel, button, HUD, and subtitle displays perfectly
 * in Meta Quest Browser without relying on ASCII-only A-Frame SDF fonts.
 */
window.CYUI = (function () {
  // Supersampling factor for every Canvas texture (2 = 4x the pixels, much sharper text)
  const Q = 2;
  const FONT_STACK = "'Noto Sans Devanagari', 'Noto Sans', 'Nirmala UI', 'Kohinoor Devanagari', 'Mangal', system-ui, sans-serif";

  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function wrapLines(ctx, text, maxWidth) {
    if (!text) return [];
    const words = text.split(/\s+/);
    const lines = [];
    let current = "";
    for (let i = 0; i < words.length; i++) {
      const test = current ? current + " " + words[i] : words[i];
      if (ctx.measureText(test).width > maxWidth && current) {
        lines.push(current);
        current = words[i];
      } else {
        current = test;
      }
    }
    if (current) lines.push(current);
    return lines;
  }

  function applyCanvasTexture(mesh, canvas) {
    if (!mesh) return null;
    const prev = mesh.material && mesh.material.map;
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace || "srgb";
    let maxAniso = 8;
    try {
      const sc = document.getElementById("cy-scene");
      if (sc && sc.renderer) maxAniso = Math.min(16, sc.renderer.capabilities.getMaxAnisotropy());
    } catch (e) {}
    tex.anisotropy = maxAniso;
    tex.generateMipmaps = true;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.needsUpdate = true;
    mesh.material = new THREE.MeshBasicMaterial({
      map: tex,
      transparent: true,
      side: THREE.DoubleSide,
      depthWrite: true,
    });
    if (prev && prev.dispose) prev.dispose();
    return tex;
  }

  function drawSignCanvas(titleEn, titleHi, subEn, subHi, accent = "#ff9933") {
    const canvas = document.createElement("canvas");
    canvas.width = (1024) * Q;
    canvas.height = (320) * Q;
    const c = canvas.getContext("2d");
    c.scale(Q, Q);

    c.clearRect(0, 0, canvas.width, canvas.height);

    // Background dark glass
    const grad = c.createLinearGradient(0, 0, 1024, 320);
    grad.addColorStop(0, "rgba(8, 16, 36, 0.94)");
    grad.addColorStop(1, "rgba(14, 24, 52, 0.92)");
    roundRect(c, 12, 12, 1000, 296, 32);
    c.fillStyle = grad;
    c.fill();

    // Accent border & top stripe
    c.lineWidth = 6;
    c.strokeStyle = accent;
    c.stroke();

    roundRect(c, 48, 30, 928, 10, 5);
    c.fillStyle = accent;
    c.fill();

    c.textAlign = "center";
    c.textBaseline = "middle";

    // English title
    c.fillStyle = "#ffffff";
    c.font = `700 54px ${FONT_STACK}`;
    c.fillText(titleEn, 512, 98, 920);

    // Hindi title
    c.fillStyle = "#ffd9a0";
    c.font = `700 52px ${FONT_STACK}`;
    c.fillText(titleHi, 512, 168, 920);

    // Optional subtitle
    if (subEn || subHi) {
      c.fillStyle = "#cbd5e1";
      c.font = `500 30px ${FONT_STACK}`;
      const line = [subEn, subHi].filter(Boolean).join("  |  ");
      c.fillText(line, 512, 242, 920);
    }

    return canvas;
  }

  function drawButtonCanvas(labelEn, labelHi, accent = "#ff9933", active = false) {
    const canvas = document.createElement("canvas");
    canvas.width = (640) * Q;
    canvas.height = (180) * Q;
    const c = canvas.getContext("2d");
    c.scale(Q, Q);

    c.clearRect(0, 0, 640, 180);
    roundRect(c, 8, 8, 624, 164, 28);
    c.fillStyle = active ? accent : "rgba(11, 22, 46, 0.94)";
    c.fill();
    c.lineWidth = 6;
    c.strokeStyle = active ? "#ffffff" : accent;
    c.stroke();

    c.textAlign = "center";
    c.textBaseline = "middle";
    c.fillStyle = active ? "#081020" : "#ffffff";
    c.font = `700 38px ${FONT_STACK}`;
    c.fillText(labelEn, 320, 66, 560);
    c.fillStyle = active ? "#111827" : "#ffd9a0";
    c.font = `700 36px ${FONT_STACK}`;
    c.fillText(labelHi, 320, 120, 560);
    return canvas;
  }

  function drawInfoCardCanvas(item) {
    const W = 1280, H = 980;
    const canvas = document.createElement("canvas");
    canvas.width = (W) * Q;
    canvas.height = (H) * Q;
    const c = canvas.getContext("2d");
    c.scale(Q, Q);
    const accent = item.accent || "#ff9933";

    c.clearRect(0, 0, W, H);

    // Outer glass panel
    const grad = c.createLinearGradient(0, 0, 0, H);
    grad.addColorStop(0, "rgba(7, 13, 30, 0.97)");
    grad.addColorStop(1, "rgba(12, 20, 44, 0.97)");
    roundRect(c, 16, 16, W - 32, H - 32, 34);
    c.fillStyle = grad;
    c.fill();
    c.lineWidth = 6;
    c.strokeStyle = accent;
    c.stroke();

    // Tricolour top bar
    const barW = (W - 96) / 3;
    c.fillStyle = "#FF9933"; c.fillRect(48, 34, barW, 10);
    c.fillStyle = "#FFFFFF"; c.fillRect(48 + barW, 34, barW, 10);
    c.fillStyle = "#138808"; c.fillRect(48 + barW * 2, 34, barW, 10);

    // Title
    c.textAlign = "left";
    c.textBaseline = "top";
    c.fillStyle = "#ffffff";
    c.font = `800 50px ${FONT_STACK}`;
    c.fillText(item.titleEn, 60, 62, W - 120);

    c.fillStyle = "#ffd9a0";
    c.font = `700 46px ${FONT_STACK}`;
    c.fillText(item.titleHi, 60, 124, W - 120);

    // Tag pill
    const tagStr = `${item.tagEn}  •  ${item.tagHi}`;
    c.fillStyle = accent;
    c.font = `700 26px ${FONT_STACK}`;
    c.fillText(tagStr, 60, 190, W - 120);

    // Divider
    c.strokeStyle = "rgba(255,255,255,0.18)";
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(60, 232);
    c.lineTo(W - 60, 232);
    c.stroke();

    // English section
    let y = 252;
    c.fillStyle = "#7dd3fc";
    c.font = `700 24px ${FONT_STACK}`;
    c.fillText("ENGLISH", 60, y);
    y += 34;

    c.fillStyle = "#f1f5f9";
    c.font = `500 27px ${FONT_STACK}`;
    (item.bodyEn || []).forEach((bullet) => {
      const lines = wrapLines(c, "• " + bullet, W - 130);
      lines.forEach((ln) => {
        c.fillText(ln, 64, y);
        y += 34;
      });
      y += 6;
    });

    // Divider
    y = Math.max(y + 8, 520);
    c.strokeStyle = "rgba(255,255,255,0.14)";
    c.beginPath();
    c.moveTo(60, y);
    c.lineTo(W - 60, y);
    c.stroke();
    y += 16;

    // Hindi section
    c.fillStyle = "#fdba74";
    c.font = `700 26px ${FONT_STACK}`;
    c.fillText("हिन्दी", 60, y);
    y += 38;

    c.fillStyle = "#fff7ed";
    c.font = `500 28px ${FONT_STACK}`;
    (item.bodyHi || []).forEach((bullet) => {
      const lines = wrapLines(c, "• " + bullet, W - 130);
      lines.forEach((ln) => {
        c.fillText(ln, 64, y);
        y += 38;
      });
      y += 6;
    });

    // Highlighted Key Fact strip at bottom
    if (item.factEn || item.factHi) {
      const boxY = H - 150;
      roundRect(c, 50, boxY, W - 100, 108, 18);
      c.fillStyle = "rgba(255, 153, 51, 0.14)";
      c.fill();
      c.lineWidth = 2;
      c.strokeStyle = accent;
      c.stroke();

      c.fillStyle = "#e2e8f0";
      c.font = `600 23px ${FONT_STACK}`;
      c.fillText(item.factEn || "", 72, boxY + 18, W - 144);
      c.fillStyle = "#fde68a";
      c.font = `600 24px ${FONT_STACK}`;
      c.fillText(item.factHi || "", 72, boxY + 56, W - 144);
    }

    return canvas;
  }

  function drawControlsBoardCanvas() {
    const W = 1024, H = 640;
    const canvas = document.createElement("canvas");
    canvas.width = (W) * Q;
    canvas.height = (H) * Q;
    const c = canvas.getContext("2d");
    c.scale(Q, Q);
    const d = window.CY_DATA.scenes.explore;

    roundRect(c, 12, 12, W - 24, H - 24, 30);
    c.fillStyle = "rgba(8, 16, 36, 0.94)";
    c.fill();
    c.lineWidth = 5;
    c.strokeStyle = "#38bdf8";
    c.stroke();

    c.textAlign = "center";
    c.textBaseline = "top";
    c.fillStyle = "#ffffff";
    c.font = `800 44px ${FONT_STACK}`;
    c.fillText(`${d.controlsTitleEn}  |  ${d.controlsTitleHi}`, W / 2, 46, W - 80);

    c.strokeStyle = "rgba(56,189,248,0.4)";
    c.lineWidth = 3;
    c.beginPath();
    c.moveTo(60, 114);
    c.lineTo(W - 60, 114);
    c.stroke();

    c.textAlign = "left";
    let y = 148;
    d.controlsLines.forEach((line, idx) => {
      roundRect(c, 54, y - 10, W - 108, 96, 16);
      c.fillStyle = idx % 2 === 0 ? "rgba(56,189,248,0.12)" : "rgba(255,153,51,0.10)";
      c.fill();
      c.fillStyle = "#f8fafc";
      c.font = `700 30px ${FONT_STACK}`;
      c.fillText(line.en, 82, y + 2, W - 164);
      c.fillStyle = "#fde68a";
      c.font = `600 30px ${FONT_STACK}`;
      c.fillText(line.hi, 82, y + 42, W - 164);
      y += 112;
    });

    return canvas;
  }

  function drawCockpitScreenCanvas(phaseEn, phaseHi, altKm, velKms, countdownText, subEn, subHi) {
    const W = 1024, H = 512;
    const canvas = document.createElement("canvas");
    canvas.width = (W) * Q;
    canvas.height = (H) * Q;
    const c = canvas.getContext("2d");
    c.scale(Q, Q);

    roundRect(c, 8, 8, W - 16, H - 16, 24);
    c.fillStyle = "rgba(4, 14, 28, 0.96)";
    c.fill();
    c.lineWidth = 6;
    c.strokeStyle = "#38bdf8";
    c.stroke();

    // Header
    c.fillStyle = "#38bdf8";
    c.font = `700 28px ${FONT_STACK}`;
    c.textAlign = "left";
    c.textBaseline = "top";
    c.fillText("ISRO LVM3 TELEMETRY  |  इसरो एलवीएम3 टेलीमेट्री", 38, 28, W - 76);

    // Phase
    c.fillStyle = "#ffffff";
    c.font = `800 34px ${FONT_STACK}`;
    c.fillText(`${phaseEn}  •  ${phaseHi}`, 38, 76, W - 76);

    // Telemetry boxes
    roundRect(c, 38, 138, 456, 128, 16);
    c.fillStyle = "rgba(14,165,233,0.16)"; c.fill();
    c.fillStyle = "#7dd3fc"; c.font = `700 24px ${FONT_STACK}`;
    c.fillText("ALTITUDE | ऊँचाई", 60, 152);
    c.fillStyle = "#e0f2fe"; c.font = `800 50px ${FONT_STACK}`;
    c.fillText(`${altKm} km`, 60, 192);

    roundRect(c, 530, 138, 456, 128, 16);
    c.fillStyle = "rgba(249,115,22,0.16)"; c.fill();
    c.fillStyle = "#fdba74"; c.font = `700 24px ${FONT_STACK}`;
    c.fillText("VELOCITY | गति", 552, 152);
    c.fillStyle = "#ffedd5"; c.font = `800 50px ${FONT_STACK}`;
    c.fillText(`${velKms} km/s`, 552, 192);

    // Countdown / status strip
    roundRect(c, 38, 290, W - 76, 180, 18);
    c.fillStyle = "rgba(255, 255, 255, 0.06)"; c.fill();
    c.textAlign = "center";
    if (countdownText) {
      c.fillStyle = "#ff9933";
      c.font = `900 54px ${FONT_STACK}`;
      c.fillText(countdownText, W / 2, 304, W - 110);
    }
    c.fillStyle = "#ffffff";
    c.font = `700 28px ${FONT_STACK}`;
    c.fillText(subEn || "", W / 2, countdownText ? 378 : 326, W - 110);
    c.fillStyle = "#fde68a";
    c.font = `700 29px ${FONT_STACK}`;
    c.fillText(subHi || "", W / 2, countdownText ? 418 : 378, W - 110);

    return canvas;
  }

  function drawSubtitleCanvas(enText, hiText, speaker = "") {
    const W = 1280, H = 260;
    const canvas = document.createElement("canvas");
    canvas.width = (W) * Q;
    canvas.height = (H) * Q;
    const c = canvas.getContext("2d");
    c.scale(Q, Q);

    c.clearRect(0, 0, W, H);
    roundRect(c, 16, 16, W - 32, H - 32, 26);
    c.fillStyle = "rgba(5, 10, 24, 0.90)";
    c.fill();
    c.lineWidth = 4;
    c.strokeStyle = "rgba(255, 153, 51, 0.85)";
    c.stroke();

    c.textAlign = "center";
    c.textBaseline = "middle";

    let yHi = 96;
    let yEn = 168;
    if (speaker) {
      c.fillStyle = "#7dd3fc";
      c.font = `700 24px ${FONT_STACK}`;
      c.fillText(speaker, W / 2, 52, W - 100);
      yHi = 114;
      yEn = 180;
    }

    c.fillStyle = "#ffe082";
    c.font = `700 40px ${FONT_STACK}`;
    c.fillText(hiText || "", W / 2, yHi, W - 100);

    c.fillStyle = "#f8fafc";
    c.font = `600 34px ${FONT_STACK}`;
    c.fillText(enText || "", W / 2, yEn, W - 100);

    return canvas;
  }

  function drawQuoteBannerCanvas() {
    const W = 1400, H = 400;
    const canvas = document.createElement("canvas");
    canvas.width = (W) * Q;
    canvas.height = (H) * Q;
    const c = canvas.getContext("2d");
    c.scale(Q, Q);

    roundRect(c, 14, 14, W - 28, H - 28, 36);
    const grad = c.createLinearGradient(0, 0, 1400, 400);
    grad.addColorStop(0, "rgba(10, 16, 38, 0.92)");
    grad.addColorStop(1, "rgba(18, 24, 52, 0.92)");
    c.fillStyle = grad;
    c.fill();
    c.lineWidth = 6;
    c.strokeStyle = "#FF9933";
    c.stroke();

    // Tricolour underline strip
    const sw = (W - 220) / 3;
    c.fillStyle = "#FF9933"; c.fillRect(110, 342, sw, 10);
    c.fillStyle = "#FFFFFF"; c.fillRect(110 + sw, 342, sw, 10);
    c.fillStyle = "#138808"; c.fillRect(110 + sw * 2, 342, sw, 10);

    c.textAlign = "center";
    c.textBaseline = "middle";
    c.fillStyle = "#93c5fd";
    c.font = `700 28px ${FONT_STACK}`;
    c.fillText("CHANDRA YATRA VR  |  चंद्र यात्रा वीआर", W / 2, 70, W - 100);

    c.fillStyle = "#ffdd88";
    c.font = `800 68px ${FONT_STACK}`;
    c.fillText('“चंदा मामा दूर के नहीं, टूर के हैं!”', W / 2, 162, W - 100);

    c.fillStyle = "#ffffff";
    c.font = `700 44px ${FONT_STACK}`;
    c.fillText("“The Moon isn't far away; it's a destination to visit!”", W / 2, 246, W - 100);

    c.fillStyle = "#94a3b8";
    c.font = `500 24px ${FONT_STACK}`;
    c.fillText("Artistic VR presentation (not archival footage)  |  कलात्मक वीआर प्रस्तुति (वास्तविक रिकॉर्डिंग नहीं)", W / 2, 304, W - 100);
    return canvas;
  }

  function registerComponents() {
    if (!window.AFRAME) return;

    AFRAME.registerComponent("cy-bil-sign", {
      schema: {
        titleEn: { type: "string", default: "" },
        titleHi: { type: "string", default: "" },
        subEn: { type: "string", default: "" },
        subHi: { type: "string", default: "" },
        accent: { type: "string", default: "#ff9933" },
        width: { type: "number", default: 2.6 },
        height: { type: "number", default: 0.82 },
      },
      init() {
        this.renderSign();
        if (document.fonts && document.fonts.ready) {
          document.fonts.ready.then(() => this.renderSign());
        }
      },
      update() {
        this.renderSign();
      },
      renderSign() {
        const d = this.data;
        const canvas = drawSignCanvas(d.titleEn, d.titleHi, d.subEn, d.subHi, d.accent);
        if (!this.planeMesh) {
          const geo = new THREE.PlaneGeometry(d.width, d.height);
          this.planeMesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ transparent: true, side: THREE.DoubleSide }));
          this.el.setObject3D("cy-sign", this.planeMesh);
        }
        applyCanvasTexture(this.planeMesh, canvas);
      },
    });

    AFRAME.registerComponent("cy-bil-button", {
      schema: {
        labelEn: { type: "string", default: "BUTTON" },
        labelHi: { type: "string", default: "बटन" },
        accent: { type: "string", default: "#ff9933" },
        width: { type: "number", default: 1.5 },
        height: { type: "number", default: 0.42 },
      },
      init() {
        this.isHover = false;
        this.el.classList.add("interactable");
        this.el.setAttribute("geometry", `primitive: plane; width: ${this.data.width}; height: ${this.data.height}`);
        this.el.setAttribute("material", "shader: flat; transparent: true; side: double; opacity: 0.01");
        this.renderBtn(false);
        if (document.fonts && document.fonts.ready) {
          document.fonts.ready.then(() => this.renderBtn(this.isHover));
        }
        this.el.addEventListener("mouseenter", () => {
          this.isHover = true;
          this.renderBtn(true);
          window.CYAudio.playHover();
        });
        this.el.addEventListener("mouseleave", () => {
          this.isHover = false;
          this.renderBtn(false);
        });
        this.el.addEventListener("click", () => {
          window.CYAudio.playClick();
        });
      },
      renderBtn(active) {
        const d = this.data;
        const canvas = drawButtonCanvas(d.labelEn, d.labelHi, d.accent, active);
        if (!this.btnMesh) {
          const geo = new THREE.PlaneGeometry(d.width, d.height);
          this.btnMesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ transparent: true, side: THREE.DoubleSide }));
          this.el.setObject3D("cy-btn", this.btnMesh);
        }
        applyCanvasTexture(this.btnMesh, canvas);
      },
    });

    AFRAME.registerComponent("cy-bil-controls-board", {
      init() {
        const draw = () => {
          const canvas = drawControlsBoardCanvas();
          if (!this.mesh) {
            this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(2.8, 1.75), new THREE.MeshBasicMaterial({ transparent: true, side: THREE.DoubleSide }));
            this.el.setObject3D("cy-controls", this.mesh);
          }
          applyCanvasTexture(this.mesh, canvas);
        };
        draw();
        if (document.fonts && document.fonts.ready) document.fonts.ready.then(draw);
      },
    });

    AFRAME.registerComponent("cy-quote-banner", {
      init() {
        const draw = () => {
          const canvas = drawQuoteBannerCanvas();
          if (!this.mesh) {
            this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(6.8, 1.95), new THREE.MeshBasicMaterial({ transparent: true, side: THREE.DoubleSide }));
            this.el.setObject3D("cy-quote", this.mesh);
          }
          applyCanvasTexture(this.mesh, canvas);
        };
        draw();
        if (document.fonts && document.fonts.ready) document.fonts.ready.then(draw);
      },
    });
  }

  return {
    FONT_STACK,
    applyCanvasTexture,
    drawSignCanvas,
    drawButtonCanvas,
    drawInfoCardCanvas,
    drawControlsBoardCanvas,
    drawCockpitScreenCanvas,
    drawSubtitleCanvas,
    drawQuoteBannerCanvas,
    registerComponents,
  };
})();
