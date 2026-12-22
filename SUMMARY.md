# Project summary

Intelligent Home Décor Assistant · HCI & Computer Graphics, NUST SEECS
Abdul Hanan, Muhammad Muazzam Shafiq, Muhammad Ahmad
## Mobile comment sync

Uncommitted on main alongside the separate APK workflow. SharePanel and cloud.ts now connect fresh installs to the viewer on Share. Offline copies remain separate. EditorScreen refreshes on resume. Mobile typecheck passed. With native controls and storage simulated, Share created a live /s/ link and Refresh rendered the pin posted in the web browser. Test room removed. Next verify on Android with a rebuilt APK. Original link type unknown. Old /view# comments remain browser-local.

## Android releases

Uncommitted on main. The manual workflow in `.github/workflows/android-apk.yml` builds a standalone test-signed APK, checks the signature and bundled JavaScript, then publishes a numbered GitHub Release. See README Option A. Actionlint 1.7.12, clean offline npm ci and Expo Android prebuild passed on D:. After approval, push to main and run **Build and release Android APK** to verify Gradle, the release upload and installation on a phone.

## Deployment update, 22 December 2026

The [web viewer](https://decor-assistant-nust.vercel.app) is live and linked to Supabase. A disposable room verified anonymous ownership, browser RPCs, comment sync, server-side GLB generation and link revocation. The local Android and web environment files contain public client configuration and are ignored by Git.

Main 5681d9f merged the updated editor and sharing changes. Production redeployed and verified all four new dressing tables and lamps in a shared room. Vercel upload uses apps/web as root with packages/* copied inside it and declared as npm workspaces in the uploaded web manifest. npm test passed 32 tests and npm run typecheck passed. A live website pin previously reached the creator through SharePanel’s listComments call. Next build the APK from main, use Settings → Sharing settings → Connect viewer and check Share → Refresh on Android. No phone attached.

The local catalogue now has 104 entries including parametric variants. The editor includes search, low-power rendering, lighting presets, RTL layout, simple mode, a preference summary and photo-to-catalogue matching. Scanning uses AR planes and a small per-frame statistical model. Opening estimates require review. This is not a pretrained semantic network. Device performance, physical accuracy and user studies remain unverified.

## Historical notes from 14 December 2026

The sections below describe the earlier build. Refer to the README for current sharing instructions.

## In short

- **The idea:** scan a real room with a phone, place furniture at its true size, and give the carpenter a sheet to build from.
- **Where it stands:** a first version of most proposal features is written, and it compiles. The website side works in a browser. **The phone app has never been run on a phone.**
- **Biggest gaps against the proposal:** the on-phone model that recognises walls and doors, the size of the furniture library (14 of about 100), right-to-left Urdu layout in the app, and all the work with real users.
- **Next step:** install the app on the Galaxy S20 FE and find out what breaks. Everything else depends on that.

## 1. What the product is

An Android app with a companion website.

| User | What they do with it |
| --- | --- |
| Homeowner or renter | Checks whether furniture fits and how it looks before buying |
| Interior designer | Measures a client's room, designs it in 3D, sends a link, gets comments back |
| Carpenter | Reads a printed sheet with the plan, drawings and sizes in Urdu and English |

The flow: **scan or type the room → correct it with a tape measure → place furniture → share, view in AR, or print the carpenter sheet.**

What sets it apart from "photo to new room" apps is that everything has real measurements, so the design can actually be built.

## 2. What has been built

"Tested" below means exactly what it says. Nothing has been tested on a phone yet.

| Feature | State | How far it is tested |
| --- | --- | --- |
| Room from typed sizes, tape-measure correction | Written | Room maths unit-tested |
| Room scan: tap each floor corner with ARCore, with live tips and vibration | Written | Corner clean-up unit-tested; scanner only compiled |
| Doors and windows, added by hand after the scan | Written | Unit-tested |
| 3D editor: drag, rotate, snap to walls, materials, undo and redo | Written | Placement logic unit-tested; touch controls not tried |
| Warnings: blocked door, overlap, walkway under 90 cm | Written | Unit-tested; display seen in the browser |
| Suggested spots for the next piece | Written | Unit-tested |
| Learning: favourite styles and finishes move to the front | Written | Ranking unit-tested |
| Furniture library: 14 pieces, 20 finishes, built from simple shapes | Partly done | Seen in the browser |
| Web viewer with pinned comments | Working | Used in a browser |
| Carpenter sheet: plan, piece list, front/side/top drawings, Urdu and English | Working on the web | Seen in a browser; phone PDF not tried |
| AR preview through Google Scene Viewer | Written | The 3D model file loads correctly; AR itself not tried |
| Cloud sharing: link that can be turned off, comments back to the designer | Written | Never run against a real Supabase project |

Checks that pass today: 29 unit tests and the typecheck of all five packages. The website build and the Android debug build also passed when last run (10 December).

**How it is organised:** one TypeScript repository. `packages/scene` holds the room and furniture rules, `packages/render3d` the Three.js graphics, and both the phone app and website use them. The scanner is a small Kotlin module. Setup steps are in [README.md](README.md).

### Already covered for the courses

- **Computer graphics:** building the room mesh with cut-out openings, touch picking and dragging, overlap and clearance checks, lights and shadows, a custom GLSL shader for the coloured floor zones, orthographic drawings, and our own GLB model exporter.
- **HCI:** warnings with icon and text (not only colour), undo and redo, 48 dp buttons, main text colours at 4.5:1 contrast or better, screen-reader labels, encouraging scan tips, and a switch to turn learning off or reset it.

## 3. What is left for the university project

### A. Must do, in this order

1. **Run it on the S20 FE and fix what breaks.** The test checklist is in the README. The riskiest parts are 3D drawing speed (goal: about 30 frames per second), touch controls and the scanner.
2. **Deploy the website on https (for example Vercel) and set its address in the app.** Until then, phone share links point to `localhost` and open nowhere else, and AR preview refuses to start.
3. **Create the Supabase project** and try the full loop: share, comment, see the comment in the app, turn the link off.
4. **Measure scan accuracy** in 5 rooms against a tape. The goal is within about 2 cm per wall. We do not know yet whether corner tapping reaches that.
5. **Do the user work the proposal promises.** None of it is in this repository yet:
   - interviews with at least 8 people, with consent forms
   - personas, tasks, and Figma low- and high-fidelity prototypes
   - tests with 8–10 users: task time, errors and SUS score
   - the small study: does AR or the 3D view help people understand a design better?
   - users rating the suggestions (goal: 70% useful)

   Start recruiting now, since this depends on other people's time.

### B. Promised in the proposal and still missing

| Promise | Today | What to do |
| --- | --- | --- |
| Small on-phone model marks wall, floor, door, window | Browser photo segmentation implemented with SegFormer ONNX | Test on phone. Live camera coaching still uses ARCore |
| Doors and windows found by scanning | Added by hand | Use the model above, or tap the door's edges while scanning |
| About 100 furniture models in local styles | 14 simple models | Add free GLB models plus Blender pieces. 40 good ones would beat 100 weak ones |
| Urdu with right-to-left layout | Text is translated and the website sidebar is right-to-left; the app layout is not. A few labels are still English only | Mirror the app layout; have a native reader check the Urdu |
| Realistic materials | Plain colours with shine | Add wood, fabric and marble textures |
| Scan help by sound | Text and vibration only | Add spoken or sound cues |
| Simple mode for non-designers | Missing | Hide advanced tabs until switched on |
| Suggestions match the user's style and improve with use | They use position rules only | Add a style score from the saved preferences |
| Users can see what the app learned | They can turn it off or reset it | Show a short "You often pick…" list |
| Lighter 3D models for budget phones | Not started (shapes are light already) | Needed once detailed models are added |

If time runs short, change the scope openly in the report and explain why, rather than leaving a promise unmentioned.

### C. Polish that will help the demo

- Morning and evening lighting. It is cheap to build and looks good.
- Let the designer mark a comment as done or delete it. The database allows it; the app has no button.
- Make the carpenter's list a true cut list, with the size of each board. Today it gives only the overall size of each piece.
- A two-minute backup video of a full scan, in case ARCore struggles in the demo room.
- Pictures in the furniture list instead of icons only.

### Suggested split

| Person | Focus |
| --- | --- |
| 1 | Phone testing, scanner, accuracy study, segmentation model |
| 2 | Furniture models, textures, lighting, frame rate |
| 3 | Interviews, prototypes, user tests, website and Supabase setup |

Everyone should join at least two interviews. Leave the last two weeks for user tests and the report, and add no new features then.

## 4. From project to startup

These are ideas to test, not proven facts. The detail is in our Product & Technical Plan.

**The bet:** interior designers pay monthly because it saves them time, homeowners use it free and become their clients, and furniture sellers later pay to list real products.

**Prove demand first.** The class interviews can do this too. Ask designers to walk through their last project step by step, without pitching. The strongest sign is 5–10 designers using the app weekly on real jobs, then a few paying even a small amount. The plan's price of PKR 3,000–5,000 a month is a guess.

| Stage | Build | Move on when |
| --- | --- | --- |
| Pilot | Real accounts, cloud backup, project dashboard, crash reports | Designers come back every week |
| Paid | Cost estimate in PKR, two-layout comparison, branded links, payments | The first 10 designers pay |
| Growth | Photo to 3D furniture, find-a-designer, seller catalogue, iPhone | Homeowner leads become paid work |

**What can stay:** the shared room and furniture logic, the one 3D engine for phone and web, and the database access rules.

**What must change before real customers:**

- **Accounts.** Sign-in is anonymous, so reinstalling the app loses access to shared projects.
- **Backup.** Projects live only on the phone unless shared.
- **Furniture catalogue.** It is written into the code. It should move to the database with real product models.
- **Scan accuracy.** It must be proven on many phones, because a wrong size means wasted wood and a lost customer.
- **Abuse and privacy.** Share links need rate limits, and the product needs a privacy policy.
- **Release process.** Automatic checks on every push, a proper signing key and a Play Store listing.

**Main risks:** designers staying with SketchUp and WhatsApp, scans not being accurate enough, and building too much before anyone uses it.

## 5. Next seven days

1. Build a release APK and test it on the S20 FE.
2. Deploy the website and create the Supabase project, then build the APK again with those addresses in it.
3. Scan one room and compare every wall with a tape.
4. Book the first three interviews.
5. Validate the photo segmentation overlay on representative rooms.
