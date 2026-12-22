# intelligent-home-decor-assistant

Android app (React Native + Expo) that scans a real room into a measured 3D model, places furniture at true scale with AR preview, and exports a carpenter sheet in Urdu and English.

HCI & Computer Graphics semester project, NUST SEECS.

## Live deployment

The [production viewer](https://decor-assistant-nust.vercel.app) uses the Decor Assistant Supabase project. The deployment was uploaded from the workspace. Pushing commits alone does not update it.

On Android, open a room and choose **Share** to upload the current design. Share again to publish later edits at the same address. Use **Refresh** to fetch new pins. Turn sharing off to revoke access. Existing copies or screenshots cannot be revoked. Anonymous ownership belongs to the installation, so keep its app data if you need to manage links.

On a fresh install, **Share** connects to the production viewer automatically. Use **Sharing settings** to change the viewer. Only connect to a trusted viewer. The app reads its public settings from `/api/config`. In offline link mode the design travels in the fragment, pins remain local to the browser and the link cannot be revoked.

## Implementation status

| Part | Checked how |
| --- | --- |
| Shared logic (rooms, scan clean-up, clearance, suggestions, links) | Unit tests |
| AR model (GLB) and carpenter sheet generators | Unit tests; GLB parsed back with three.js; sheet checked in a browser |
| Web viewer, `/sheet`, `/api/ar` | Run in a browser on this PC |
| Phone app | Typechecks, bundles, and the Android debug APK builds. **Not yet run on a phone** |
| ARCore scanning | AR planes, tapped corners and experimental door/window estimates. Needs physical validation |
| Supabase sharing and comments | Verified anonymous sign-in, upload, pinned comment sync and revocation against production with a disposable room |
| Scene Viewer AR | Production HTTPS endpoint returned a GLB for a shared room. Physical placement needs a phone |

- **Room scanning with ARCore:** walk round the room and tap each corner on the floor. Live coaching (too dark, moving too fast, aim at the floor) with a short vibration when something goes wrong. If the room is close to rectangular it is squared up, then you add doors and windows. Typing the sizes still works.
- **Tape-measure correction:** enter one length to move a corner while preserving all other lengths. This can change angles. Enable **Resize linked walls** for rectangles and confirm the changes. Door and window widths stay real.
- **3D editor on the phone:** orbit, pinch zoom, two-finger pan, top view. Tap a piece to select it, then drag it across the floor; it snaps flush to nearby walls. Rotate, delete, swap wood, fabric, wall paint and floor. Undo and redo.
- **Predictive help:** live red, amber and green footprint zones with text warnings for overlaps, pieces through walls, blocked doors, pieces in front of windows, and walkways under 90 cm. Measurement lines to the walls. Suggested spots (blue) when adding a piece.
- **Adaptive help:** styles and finishes you pick most move to the front, and scan tips get shorter after a couple of scans. Can be turned off or reset on the home screen.
- **English and Urdu** throughout, including the carpenter sheet.
- **Sharing (Share tab):**
  - With Supabase set up: the link is `/s/<token>`, can be turned off from the app, and clients' pinned comments come back to the designer (numbered pins in the 3D view). Deleting a project deletes its shared copy and comments.
  - Without Supabase: the whole design travels in the link's `#fragment` and comments stay in the client's browser.
- **Carpenter sheet:** A4 PDF with the room plan (wall lengths, door swing, windows, numbered pieces), a cut list, and front, side and top drawings of every piece, in cm and feet-inches, English and Urdu. Phone: Share tab → Carpenter sheet. Web: link in the viewer.
- **AR preview:** the furniture is exported as a GLB at true scale and opened in Google Scene Viewer, which places it in the real room.

## Layout

```
packages/scene     Shared logic, no rendering: room model, scan clean-up, catalogue, clearance
                   rules, suggestions, preferences, undo, links, en/ur strings. Unit-tested.
packages/render3d  Three.js scene shared by phone and web: walls with cut-out openings,
                   procedural furniture, custom GLSL footprint shader, camera, picking,
                   GLB writer (AR) and carpenter sheet (HTML + SVG drawings).
packages/cloud     Supabase calls shared by phone and web.
apps/mobile        Expo SDK 58 app (expo-gl + Three.js). modules/room-capture is the
                   ARCore scanner (Kotlin, Expo module).
apps/web           Next.js 16: share viewer with pinned comments, /sheet, /api/ar.
supabase           Database tables, row-level security and share functions.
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

### On the phone (Samsung Galaxy S20 FE)

Everything except scanning works in **Expo Go**. Scanning uses ARCore, so it needs a development build. Plug the phone in with USB debugging on, then:

```powershell
$env:ANDROID_HOME='D:\Android\Sdk'; $env:ANDROID_USER_HOME='D:\Android\user'; $env:GRADLE_USER_HOME='D:\gradle'; $env:TEMP='D:\tmp'; $env:TMP='D:\tmp'
cd apps/mobile
npx expo run:android
```

The Android SDK, emulator images and Gradle cache live on D: (`D:\Android`, `D:\gradle`). The first build takes about 50 minutes (it downloads tools and compiles C++); later builds reuse the cache. A debug APK ends up in `apps/mobile/android/app/build/outputs/apk/debug/`.

### Sharing, comments and AR (optional setup)

1. Deploy `apps/web` (Vercel's free plan works). AR needs this, because Scene Viewer only loads models over https.
2. For a separate installation, create a free Supabase project. In **SQL editor**, run all files in `supabase/migrations` in filename order. Do not repeat them on the existing production database. In **Authentication → Sign In / Providers**, turn on **Anonymous sign-ins**.
3. Copy `apps/mobile/.env.example` to `apps/mobile/.env` and `apps/web/.env.example` to `apps/web/.env.local`, and fill in the site URL and the Supabase URL and anon key (also add them to the Vercel project's environment variables).

For a viewer without a backend, use **Share offline copy**. Comments on these links stay in the browser.

What is stored: room outline, doors and windows, furniture and finishes. Camera images from scanning never leave the phone. When AR preview is used without Supabase, the design is sent to your own site in the model link to build the 3D model.

## Photo tools and verification

Open `/photo` on the updated viewer, or use **Segment photo or generate 3D** on the phone. Pair the phone with your deployment. Rebuild the Android app after installing dependencies because the safe-area and scanner changes include native code.

- **Segment photo** runs [SegFormer B0 ADE20K](https://huggingface.co/Xenova/segformer-b0-finetuned-ade-512-512) in the browser with ONNX Runtime Web. The first use downloads weights. The photo stays local. The overlay shows selected classes and their share of image pixels. It does not determine dimensions or replace ARCore. Check model terms before commercial use.
- **Generate textured GLB** submits a single furniture photo through the server to [Meshy](https://docs.meshy.ai/en/api/image-to-3d) after confirmation. Set server-only `MESHY_API_KEY` and a random private `MODEL_ACCESS_CODE` of at least 20 characters. Only give the code to trusted operators who may spend credits. Save the resulting file before its URL expires. Geometry and scale are inferred. This is a separate model download, independent of the editor's catalogue matching.
- **Cloud** requires all migrations. Revoking rotates the token. Active clients poll every five seconds. Existing downloaded copies and local fragment links cannot be recalled. Verify with two browsers and the phone, including commenting, revocation and re-sharing. Run `supabase/tests/revoke.sql` in an isolated database with a test user.
- **Checks** include `npm test`, `npm run typecheck`, `npm run build --workspace web`, and `node apps/web/test/model.test.mjs` on Node 24+ (simulated provider). Test TalkBack, large fonts, Urdu, gesture and three-button navigation, and preference reset on a real phone.
- **Scan validation** requires a rebuilt APK. Place two marks 30.48 cm apart on the same textured floor. Move slowly to map it, then hold still at each mark. Record five independent measurements and repeat at 1 m and 3 m. Choose floor or ceiling at the start of a scan. Ceiling mode assumes a flat ceiling with matching floor outline. Enter the height separately and add openings manually. The yellow centre means at least five of the last six samples agree, including the newest one. The scanner labels estimated points up to 35 cm past a tracked boundary. If the dot stays inactive, move closer and map more floor. Verify dimensions with a tape before fabrication.

## Testing on a phone (for teammates)

You need an Android phone that supports ARCore (the Samsung Galaxy S20 FE does). Pick **one** way to get the app on it.

### Option A: install an APK (easiest, no computer needed)

Once the workflow is on the default branch, open **Actions → Build and release Android APK → Run workflow**, select `main` and run it. Each successful run publishes `home-decor-assistant.apk` under [Releases](https://github.com/MuazzamShafiq/intelligent-home-decor-assistant/releases). Pushes alone do not trigger a build.

Download the APK from the release assets. It includes the app bundle and uses Expo’s test signing key. Use **Share** to create a cloud link with synced comments.

#### Local build alternative

Someone with the project set up builds the APK once and sends it to you:

```powershell
cd apps/mobile
npx expo prebuild --platform android
cd android
.\gradlew assembleRelease
```

The file is `apps/mobile/android/app/build/outputs/apk/release/app-release.apk` (about 50 MB). Send it by USB, Google Drive or WhatsApp (as a document). Don't commit it to git.

On the phone: open the APK, allow **Install unknown apps** for the app you opened it from, and install. Play Protect may warn that the app is unknown. Choose **Install anyway**; it's signed with a test key, not a Play Store key.

### Option B: run it from your own computer

Needs Node 20+, Git, and [Android Studio](https://developer.android.com/studio) (for the Android SDK and Java).

1. On the phone: **Settings → About phone → Software information**, tap **Build number** 7 times. Then **Settings → Developer options → USB debugging** on.
2. On the computer:

   ```powershell
   git clone https://github.com/MuazzamShafiq/intelligent-home-decor-assistant.git
   cd intelligent-home-decor-assistant
   npm install
   cd apps/mobile
   npx expo run:android
   ```

3. Plug the phone in by USB and tap **Allow** on the "Allow USB debugging?" prompt. The first build takes 30–60 minutes; later ones are much faster. The app opens on the phone by itself.

Quick look without building: install **Expo Go** from the Play Store, run `npm run mobile` instead, and scan the QR code. Everything works except room scanning.

### What to test

Go through these and note anything that fails, looks wrong or is confusing (a screenshot or screen recording helps a lot). Try some of it with the language switched to **Urdu**.

**Scanning a room** (APK or Option B only)
1. Home → **Scan a room**. Allow the camera.
2. Point at the floor and move slowly until the floor is found. Check the tips make sense (try a dark corner, and moving fast) and the phone vibrates when there's a problem.
3. Stand back, aim the centre dot at each floor corner in turn, and tap **Add corner**. Check the live distance in cm looks right. Try **Undo**.
4. Tap **Finish**, give the room a name and height, and save.
5. Measure one wall with a tape and compare it with the app's length (Measure tab). **Write down both numbers**; this is our accuracy result.
6. Doors & windows tab: add a door and a window, move them, delete one.

**Designing**
1. Add furniture from the Furniture tab. Try the suggested blue spots.
2. Drag pieces, rotate them, change wood and fabric, wall paint and floor. Undo and redo.
3. Put a piece in front of the door, overlapping another piece, or too close to a wall. You should get red or amber warnings that explain the problem.
4. Close the app completely and reopen it: the room should still be there.

**Sharing, carpenter sheet and AR** (Share tab)
1. **Share** (only works on other devices once the website is deployed and `EXPO_PUBLIC_WEB_URL` was set when the app was built; otherwise the link points to `localhost`): send the link to yourself and open it on another device. The 3D room should load. Click it to pin a comment. (Comments only reach the designer once Supabase is set up; see above.)
2. **Carpenter sheet**: a PDF should open with the room plan and drawings, in English and Urdu. Check the Urdu text reads correctly and the sizes match the room.
3. **AR preview**: only works once the website is deployed on https. It should open Google's AR viewer and place the furniture at real size.

**Also note**
- Phone model and Android version.
- Anything slow, laggy or hard to tap.
- Crashes: what you did just before.
