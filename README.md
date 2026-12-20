# Chandra Yatra VR

All project files are kept together in one folder. Open `index.html` from this folder; no subfolders are required.
 | चंद्र यात्रा वीआर

An interactive, bilingual (**English + Hindi / हिन्दी**), story-driven **A-Frame WebXR** experience optimized for standalone **Meta Quest** headsets (and playable in desktop browsers).

## Scenes

1. **Scene 1 – The Introduction (`intro`)**: Artistic VR presentation featuring the supplied `narendra_modi.glb` model (animated), the prominent NASA LRO Moon, tricolour lighting, and the bilingual dialogue: *"चंदा मामा दूर के नहीं, टूर के हैं!" / "The Moon isn't far away; it's a destination to visit!"* (clearly labeled as an artistic VR presentation, not archival footage).
2. **Scene 2 – The Dream (`dream`)**: Peaceful nighttime bedroom with a sleeping character, glowing bedside lamp, study desk with mini rocket, space poster, open window framing the Moon, and a rising dream sequence using the supplied planet models.
3. **Scene 3 – The Rocket Launch (`launch`)**: LVM3-class cockpit interior with live bilingual telemetry HUD, countdown (`T-5` to `T-0`), ignition rumble, atmospheric ascent, Earth receding, artistic solar-system transit corridor (all supplied planet & asteroid GLBs), and Moon approaching.
4. **Scene 4 – Arrival on the Moon (`arrival`)**: Powered lunar south-pole descent inside the cockpit, touchdown dust plume, Earth hanging in the black lunar sky, and smooth transition onto the lunar surface.
5. **Scene 5 – Free Lunar Exploration (`explore`)**: Open, unscripted 360° lunar south-pole research site (**Shiv Shakti Point**) with **Vikram Lander**, **Pragyan Rover** (ISRO-spec 6-wheel rocker-bogie model + tracks), Indian Tricolour monument, **Chandrayaan-1 / 2 / 3** heritage kiosks, **India's Space Legacy** kiosk, **Solar System Gallery**, **Earth from the Moon** exhibit, bilingual **VR Controls Guide**, and **In-VR Scene Navigation**.

## Mandatory Bilingual Support

Standard A-Frame `<a-text>` SDF fonts cannot render Devanagari Hindi. Every 3D sign, info card, button, cockpit HUD, subtitle bar, and controls board in this project is rendered at high DPI via HTML5 `<canvas>` (`bilingual-ui.js`) using **`Noto Sans Devanagari` + `Noto Sans`** (with fallbacks to system Devanagari fonts) and applied as Three.js `CanvasTexture`s so Hindi conjuncts and matras remain razor-sharp inside VR.

## Meta Quest Controls

| Input | Action (EN) | कार्य (HI) |
| --- | --- | --- |
| **Left Joystick / WASD** | Walk around lunar surface (Scene 5) | चंद्र सतह पर चलें (दृश्य 5) |
| **Right Joystick / Mouse Drag** | 45° snap turn / Look around | 45° मुड़ें / चारों ओर देखें |
| **Trigger / Click** | Select & inspect landmarks/buttons | चिह्न चुनें और जानकारी देखें |
| **Grip** | Zoom active educational card closer | जानकारी कार्ड पास लाएँ / हटाएँ |

## Project Structure

- `index.html` — Main A-Frame 1.6.0 WebXR scene graph (all 5 scenes).
- `styles.css` — Bilingual splash screen, fade veil, top HUD bar, subtitle overlay.
- `data-bilingual.js` — Verified bilingual content database for all scenes and Chandrayaan landmarks.
- `audio-system.js` — Procedural Web Audio engine (music, ambience, rocket roar, countdown, touchdown, UI SFX) + Web Speech API bilingual narration.
- `bilingual-ui.js` — High-DPI Canvas-to-Texture Devanagari + English 3D VR UI components.
- `vr-controls.js` — Meta Quest controller locomotion, snap turning, GLB auto-scaling (`cy-fit-model`), Mixamo animation player, and starfield.
- `models-procedural.js` — ISRO-spec Pragyan Rover, Chandrayaan Orbiters, lunar south-pole terrain & tracks, Indian Tricolour monument, bedroom, and rocket cockpit.
- `scene-manager.js` — Scene progression, fade transitions, launch/descent animations, interactive landmark cards.

## Running Locally & on Meta Quest

WebXR requires serving over HTTP (`localhost`) or HTTPS:

```powershell
cd C:\Users\dhair_4wastb2\.gemini\antigravity\scratch\chandra-yatra-vr
python -m http.server 8080
```

- **Desktop browser:** Open `http://localhost:8080`
- **Meta Quest Browser (USB):** Forward port with `adb reverse tcp:8080 tcp:8080`, then open `http://localhost:8080` inside Quest Browser and click **ENTER VR**.

## Asset Credits & Notes

- User-supplied models: `asteroid.glb` (1999 RQ36), `earth.glb`, `mercury.glb`, `venus.glb`, `mars.glb`, `jupiter.glb`, `uranus.glb`, `neptune.glb`, `narendra_modi.glb` (materials converted from legacy `KHR_materials_pbrSpecularGlossiness` to standard `pbrMetallicRoughness` for A-Frame 1.6 / Three.js compatibility).
- `moon_nasa.glb`: **NASA Scientific Visualization Studio #14959** (Lunar Reconnaissance Orbiter data).
- `vikram.glb`: **"ISRO Chandrayyan-3 Mission Lander Module Vikram"** by **akareactor** (CC-BY-4.0, via Sketchfab / `ujesh2k/CrashGraph`).
- `sun.jpg`, `saturn.jpg`, `saturn-ring.png`: from open-source `manan30/chandrayaan-2` textures.
- **Pragyan Rover**, **Orbiters**, **Lunar Terrain**, **Tricolour Monument**, **Bedroom**, and **Rocket Cockpit**: built procedurally in `models-procedural.js` to ISRO published dimensions for fast Meta Quest performance.
