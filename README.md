# intelligent-home-decor-assistant

Android app (React Native + Expo) that scans a real room into a measured 3D model, places furniture at true scale with AR preview, and exports a carpenter sheet in Urdu and English.

HCI & Computer Graphics semester project, NUST SEECS.

## What is built (slices 1–2)

Status: the shared logic is unit-tested, and the web viewer has been checked in a browser. The phone app typechecks and bundles but **has not been run on a phone yet**.

- **Rooms from typed dimensions** (width × length × height) with a door and a window. ARCore capture comes in slice 3.
- **Tape-measure correction:** type any wall's real length and the room stretches along that wall. Door and window widths stay real.
- **3D editor on the phone:** orbit, pinch zoom, two-finger pan, top view. Tap a piece to select it, then drag it across the floor; it snaps flush to nearby walls. Rotate, delete, swap wood, fabric, wall paint and floor. Undo and redo.
- **Predictive help:** live red, amber and green footprint zones with text warnings for overlaps, pieces through walls, blocked doors, pieces in front of windows, and walkways under 90 cm. Measurement lines to the walls. Suggested spots (blue) when adding a piece.
- **Adaptive help:** styles and finishes you pick most move to the front. Can be turned off or reset on the home screen.
- **English and Urdu** interface; projects are stored only on the phone.
- **Share link:** the whole design travels in the link's `#fragment` and is never sent to a server. The web viewer opens it in 3D with no install, and clients pin numbered comments on any piece or wall.
  - Comments are saved in the client's browser for now. Sending them back to the designer needs the Supabase backend (slice 4).

## Layout

```
packages/scene     Shared logic, no rendering: room model, catalogue, clearance rules,
                   suggestions, preferences, undo, share-link encoding, en/ur strings. Unit-tested.
packages/render3d  Three.js scene shared by phone and web: walls with cut-out openings,
                   procedural furniture, custom GLSL footprint shader, camera, picking.
apps/mobile        Expo SDK 58 app (expo-gl + Three.js).
apps/web           Next.js 16 share viewer with pinned comments.
```

## Running it

Needs Node 20+ and npm. On this machine C: is full, so install with the npm cache and temp folder on D:.

```powershell
$env:npm_config_cache='D:\npm-cache'; $env:TEMP='D:\tmp'; $env:TMP='D:\tmp'
npm install
npm test                 # shared logic tests
npm run web              # viewer on http://localhost:3000
npm run mobile           # Expo dev server; scan the QR code with Expo Go on the phone
```

The editor only uses modules that are built into **Expo Go**, so you can test it on the phone (Samsung Galaxy S20 FE) without Android Studio. The ARCore capture module (slice 3) will need a development build (`npx expo run:android`).

To make share links open from the phone, deploy `apps/web` (Vercel's free plan). Then set `EXPO_PUBLIC_WEB_URL=https://<your-site>` in `apps/mobile/.env`.

## Next slices

3. ARCore room capture (tap the corners first, depth-based walls later)
4. Supabase: synced projects, share tokens that can be turned off, comments back to the designer
5. Carpenter PDF (plan and elevations, Urdu and English)
6. AR preview by handing off to Google Scene Viewer
