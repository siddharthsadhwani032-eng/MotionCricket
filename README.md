# MOTION CRICKET 3D

**Made by Siddharth Sadhwani**

An immersive, first-person 3D cricket batting game built with **Three.js**, **Node.js**, **Express**, **Socket.IO**, **Web Audio API**, and smartphone **DeviceMotion / DeviceOrientation** APIs. Open the game on a Smart TV or desktop browser, scan the QR code on your smartphone, and use your phone as a live 360° motion-controlled cricket bat.

---

## Project Structure

```
motion-cricket-3d/
├── package.json
├── server.js
├── render.yaml
├── README.md
└── public/
    ├── index.html          # Smart TV 3D game & menus
    ├── phone.html          # Smartphone motion controller & touch fallback
    ├── game.js             # Core Three.js engine, AI bowling, shot recognition, replays
    ├── tv.js               # TV UI, QR pairing, Socket.IO client, IPL-style scoreboard
    ├── css/
    │   ├── styles.css      # Broadcast TV theme + top-right neon creator badge
    │   └── phone.css       # Mobile controller theme
    └── js/
        ├── constants.js    # 15 fast + 9 spin deliveries, 27 shots, field presets, graphics profiles
        ├── audio.js        # Procedural Web Audio API stadium ambience & cricket SFX
        ├── textures.js     # Procedural PBR canvas textures (grass, pitch, SIDDHARTH willow bat)
        ├── physics.js      # Ball physics (swing, seam, spin, bounce, LBW, 4/6 boundaries)
        ├── stadium.js      # 3D stadium, floodlights, instanced animated crowd, stumps & bails
        ├── characters.js   # Articulated bowler, 11 AI fielders, first-person gloves & bat rig
        └── phone-controller.js # Sensor permissions, calibration, 360° streaming, touch fallback
```

---

## Quick Start (Local)

1. Install dependencies:
   ```bash
   npm install
   ```
2. Start the server:
   ```bash
   npm start
   ```
3. Open `http://localhost:3000` in your Smart TV or desktop browser.
4. Click **PAIR PHONE (QR)** and scan the QR code with your phone (or open `http://<YOUR-LAN-IP>:3000/phone.html?room=<CODE>`).

> **Note on HTTPS for Motion Sensors:** Modern iOS Safari and Android Chrome require **HTTPS** to expose `DeviceMotionEvent` / `DeviceOrientationEvent` sensors. When deployed on Render (below), HTTPS is enabled automatically! On local HTTP, the **Touchscreen Swipe Pad** and **TV Keyboard Controls** work out of the box.

---

## QR Code Connection Instructions

1. Launch **Motion Cricket 3D** on your TV or computer.
2. Click **PAIR PHONE (QR)** on the main menu.
3. Point your smartphone camera at the QR code and tap the link.
4. Your phone automatically connects to your unique 6-character room ID.
5. On the TV, the status pill turns green: **Phone Connected ✓**.

---

## Motion Calibration Instructions

1. On your phone controller, tap **Enable Motion Sensors (Gyro + Accel)**.
   - On iOS, tap **Allow** when Safari asks for motion & orientation access.
2. Hold your phone vertically/naturally like holding a cricket bat handle.
3. Tap **Calibrate Neutral Stance** and hold steady for 2 seconds.
4. Perform **2 practice swings** so the controller locks your natural movement range.
5. Once **Calibration Successful! Ready to Bat.** appears, click **PLAY MATCH** on the TV.
6. You can tap **Recalibrate** on the TV or phone at any time.

---

## Android Phone GitHub Upload Guide

1. Extract `motion-cricket-3d.zip` on your Android phone using **Files** or **ZArchiver**.
2. Open [github.com](https://github.com) in Chrome on your phone and sign in.
3. Tap **+** → **New repository**. Name it `motion-cricket-3d`, choose **Public**, and tap **Create repository**.
4. Tap **uploading an existing file**.
5. Make sure `package.json`, `server.js`, `render.yaml`, `README.md`, and the `public/` folder are placed at the **repository root** (do not put `package.json` inside `public/`).
   - *Tip:* If mobile Chrome makes uploading subfolders tricky, use the **GitHub** Android app or **Termux**:
     ```bash
     git init
     git add .
     git commit -m "Initial Motion Cricket 3D commit"
     git branch -M main
     git remote add origin https://github.com/<YOUR-USERNAME>/motion-cricket-3d.git
     git push -u origin main
     ```

---

## Render Deployment Guide (Free HTTPS Hosting)

1. Go to [render.com](https://render.com) and sign in with your GitHub account.
2. Click **New +** → **Web Service** (or **Blueprint** to auto-read `render.yaml`).
3. Select your `motion-cricket-3d` repository.
4. Verify these settings:
   - **Environment:** `Node`
   - **Build Command:** `npm install`
   - **Start Command:** `npm start`
   - **Health Check Path:** `/api/health`
5. Click **Create Web Service**.
6. Wait ~2 minutes for Render to build and deploy. Open your live `https://motion-cricket-3d.onrender.com` URL on your Smart TV!
7. Scan the QR code with your phone — full gyroscope & accelerometer motion batting works immediately over HTTPS.

---

## QA Test Checklist & Verification Status

### Verified in Build Sandbox (Static / Syntax Checks)
- [x] Folder structure verified (`package.json`, `server.js`, `render.yaml`, `README.md` at root; `public/` assets cleanly organized).
- [x] Node.js syntax check (`node --check`) passed for `server.js`, `public/game.js`, `public/tv.js`, and all `public/js/*.js` modules.
- [x] Authoritative scoring engine, room creation, legal ball / extras / overs / match-end logic implemented cleanly.
- [x] Zero missing local asset references (textures and audio are procedurally synthesized via Canvas & Web Audio API).

### Requires Live Network / Physical Device Testing (Not Tested in Offline Sandbox)
- [ ] `npm install` & live Render deployment (`npm install` and outbound internet are disabled in the build VM).
- [ ] Live WebGL rendering frame rate on target Smart TV hardware (Low / Medium / High / Ultra presets included).
- [ ] Real iOS Safari & Android Chrome `DeviceMotionEvent` / `DeviceOrientationEvent` permission prompts and physical swing calibration.
- [ ] Live QR scan & Socket.IO latency over home Wi-Fi / mobile data.
