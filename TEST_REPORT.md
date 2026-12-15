# Test report – 15 December 2026 (UI/UX polish pass)

**Environment**
- **Software:** Linux, Node 22.23, MongoDB 8.3.18 (local, isolated database `xenova_test_isolated`), Google Chrome driven by Playwright.
- **Rendering:** headless Chrome with **software WebGL** (no GPU). It is far slower than a real laptop: the Growth page runs at about 6 fps here. Several older tests used fixed waits that assumed a faster browser; they now wait for the actual event (see "Test fixes" below).
- **Viewport:** **1265×590 CSS px at 150 % scaling** (1080p at 150 % Windows scaling), light and dark themes.
- **Data safety:** only throwaway test accounts were used. The test account `explorer@test.local` has its preferences restored after each run.

## Results (final run, after the last code change)

| Suite | Command | Result |
|---|---|---|
| Server unit tests | `cd server && node --test test/*.test.js` | **8 / 8 passed** (1 new: `haptics` preference) |
| API integration (real MongoDB) | `MONGO_URI=…/xenova_test_isolated node --test tools/testing/api.integration.test.js` | **8 / 8 passed** |
| API extended (real MongoDB) | `MONGO_URI=…/xenova_test_isolated node --test tools/testing/api.extended.test.js` | **8 / 8 passed** |
| Browser regression | `python3 tools/testing/e2e_browser.py` | **49 / 49 passed** |
| Browser full check at 1265×590 | `python3 tools/testing/e2e_full.py` | **46 / 46 passed** |
| Growth movement | `python3 tools/testing/e2e_growth_movement.py` | **26 / 26 passed** (final clean run; see the note on load below) |
| **Polish pass (new)** | `python3 tools/testing/e2e_polish.py` | **47 / 47 passed** |
| Contrast audit, light | `python3 tools/testing/contrast_audit.py 1265 590 light / /login /dashboard /subjects /focus:study /settings /growth` | 8 items flagged of 768, all the two known artefacts below |
| Contrast audit, dark | same, `dark` | 24 items flagged of 768, all the same two artefacts |
| Production build | `CI=true npx react-scripts build` (warnings fail the build) | **compiled successfully**, no warnings, JS 265 kB gzip (was 255 kB) |
| Clean install from the ZIP | `npm install` in a fresh copy, then build | **passed**: the ZIP unpacked to a new folder, `npm ci` in the root and `client/`, strict build OK; the API started from it on a spare port, connected to MongoDB, `/api/auth/session` 200, login 200 |

## What the new polish suite checks (47 checks)
- **Heatmap, light and dark** (contrast measured from screenshot pixels):
  - empty days visible: 1.20:1 light, 1.24:1 dark (the old version was about 1.05:1);
  - study days: 2.24:1 light, 3.23:1 dark;
  - the five-step legend is present.
- **Focus toolbar:**
  - no sparkle icons in any of the 7 scenes, on Growth or on Activities;
  - "Moon glow" shows a moon icon;
  - the motion chip shows "Motion: on" at 1265 px, explains itself on keyboard focus, and green (pressed) means on.
- **Living backgrounds:**
  - Each of the 7 Focus scenes is drawn by the WebGL compositor and visibly moves: pixels compared 2.5 s apart. Results: study 2.3 %, japanese 12.9 %, cabin 0.8 %, mountain 16.5 %, rain 6.1 %, night 4.7 %, ocean 13.9 % of the screen.
  - The cabin was also checked by region: about 10 % of the window area (clouds, grass) and 36 % of the fireplace (flames, glow, embers) change.
  - "Motion: off" freezes the scene completely.
  - A device's reduced-motion setting keeps scenes still, and the Settings override makes them move.
  - Without WebGL the painted image layers still show.
- **Sounds and haptics:**
  - No interaction sounds with sound off, with *Gentle interaction sounds* off, or when muted; sounds play when all three allow it.
  - Ten clicks in the same instant produce one cue.
  - Emulated phone: 5 ms vibrations on taps, none when the Haptic feedback switch is off.
  - Desktop: no vibration attempted.
- **Greetings:**
  - Ren's introduction appears above his head and does not cover him.
  - Clicks while he is talking never restart the bubble, and hello cues are at least 3 s apart.
  - Keyboard Enter works.
  - Clicking the empty area beside a character still walks there.
  - Choosing a companion card makes them say hello.
- **Bench, measured in the real Garden world:**
  - the character really sits, facing the viewer;
  - hips land between the seat top and its front edge;
  - feet are on the ground in front of the bench;
  - body movement is gradual (no snapping), and the character stands up afterwards.
- **Blinking:** all four companion portraits blink every few seconds, at different moments.
- No JavaScript errors during the run.

## Visual checks done by looking at screenshots
- **Heatmap:** both themes.
- **Focus toolbar and tooltip:** both themes.
- **Forest Cabin:**
  - the sofa, cushions and cable-knit throw at full size, day and night;
  - fire and embers inside the hearth;
  - the sofa visible beside the timer at 1265×590.
- **All four characters:**
  - front, side and back while walking;
  - seated front and side;
  - seated on the real Garden bench.
- **Greeting bubbles:** in the world (light and dark), on a companion card, and on the dashboard.

## Test fixes in this pass (tests only, the app was correct)
- **`e2e_browser.py`:**
  - The scene check counted `<img>` layers. With WebGL the scene is one canvas, so it now accepts either renderer.
  - "Resume continues" allowed 1 s for the timer to tick; it now allows 2.2 s on the slow test browser.
  - The settings test uses the renamed *Scene motion* switch.
- **`e2e_full.py`:**
  - Same renderer-aware scene check.
  - The mountain persistence check waited a fixed 2.5 s and read the position while Haru was still walking. It now waits until he stops (progress is saved on arrival).
  - Chrome's "GPU stall due to ReadPixels" driver message is ignored. Headless Chrome without a GPU must read every WebGL frame back to show it, so this comes from the test machine, not the app.
- **`e2e_growth_movement.py`:**
  - Walks may take up to 40 s instead of 14 s before the test gives up; the loop still stops as soon as the character halts.
  - "Switching mid-walk" now waits for the walk to end instead of a fixed 7 s.
  - The stop detector needs 1.5 s without movement.
- **API suites:** they must be given the same database as the running server (as their usage line says). A first run with a different database failed two checks for that reason only.

## Contrast audit artefacts (unchanged from the previous report)
- **Chart axis labels (`<tspan>`):** median contrast is 14–16:1, but their measurement boxes include gridlines.
- **Focus history list below the timer:** the audit sometimes measures it at the wrong scroll offset. No change in this pass touched these elements. No new contrast issue was found on any page in either theme.

## Movement suite under load
- **Load contamination:** one run was made while `npm ci` and a production build were running on this two-core machine. The page froze for seconds at a time and the "has it stopped?" detector misread the freeze as an arrival. The detector now also needs 1.5 s of page time without movement.
- **One intermittent failure:** in one earlier run, the rapid re-click check reported the path brushing an object footprint. It did not repeat when the same scenario was run alone (no footprint entered), in the next full run, or in the final run.

## Not tested (external limits)
- **Haptics:** not tried on a physical phone; vibration was verified through an emulated phone that records `navigator.vibrate` calls.
- **Sound:** not judged by ear. Levels and lengths were measured numerically (peaks about −22 dBFS at default volume, no clipping, 60–800 ms).
- **Browsers:** Firefox, Safari and real GPUs were not available. Animation timings were judged at the low frame rate of this machine; they are frame-rate independent by design.
- **MongoDB Atlas:** not used; a local MongoDB 8 was used.

---

# Test report – 14 December 2026 (refinement pass)

**Environment**
- **Software:** Linux, Node 22.23, MongoDB 8.3.18 (local, isolated database `xenova_test_isolated`), Google Chrome 158 driven by Playwright.
- **Running app:** the CRA dev server plus a strict production build.
- **Viewport:** most UI checks ran at **1265×590 CSS px at 150 % scaling**, the size of the reported screenshots. Others ran at 390×844 (phone), 820×1180 (tablet), 1366×768 and 1440×900.
- **Data safety:** only throwaway test accounts were used; every test tool refuses a database whose name does not contain `test`.

## Results (final run, after the last code change)

| Suite | Command | Result |
|---|---|---|
| Server unit tests | `cd server && node --test test/*.test.js` | **7 / 7 passed** |
| API integration (real MongoDB) | `node --test tools/testing/api.integration.test.js` | **8 / 8 passed** |
| API extended (real MongoDB, new) | `node --test tools/testing/api.extended.test.js` | **8 / 8 passed** |
| Browser regression (1440×900) | `python3 tools/testing/e2e_browser.py` | **49 / 49 passed** |
| Browser full check at 1265×590 (new) | `python3 tools/testing/e2e_full.py` | **46 / 46 passed** |
| Growth movement (new) | `python3 tools/testing/e2e_growth_movement.py` | **26 / 26 passed** (two consecutive runs) |
| Persistence across restarts | API restarted, then MongoDB shut down and restarted | **identical data and session afterwards** |
| Responsive sweep | 10 routes × phone / tablet / laptop | **no horizontal overflow** |
| Production build | `CI=true npx react-scripts build` (warnings fail the build) | **compiled successfully**, JS 255 kB gzip |

## What the suites cover

### Backend and database (real HTTP against the running API, real MongoDB)
- **Auth:** validation, register, duplicate email, login, wrong password, logout clears the session, JWT cookie protects routes (401), `/auth/session` returns `null` signed out, ignores a forged token and never returns the password hash; password change needs the current password, after which the old one fails and the new one works.
- **Subjects:** name required (400), create, edit, topics add / status change / remove, delete.
- **Study logging:** a manual session adds its minutes to the subject; the same `clientId` is not counted twice; manual time earns no growth rewards.
- **Calendar:** blocks are added, edited, rescheduled, completed and deleted.
- **Finance:** create, filter, regex-safe search, update, delete and the summary maths.
- **Activities:** create with a real PNG certificate, which is stored and served (200, `image/png`); a shell script upload is refused with 400 and a clear message; status update; delete, which removes the file.
- **Preferences:** saved, junk dropped, old ids mapped, and partial updates merge.
- **Focus sessions:** sessions are verified by the server clock; unverified ones earn nothing.
- **Growth:** rewards, idempotent discoveries, locked places refused, retired characters refused and legacy ones shown as Haru without changing stored data.
- **User isolation:** a second user sees none of the first user's subjects, blocks, transactions, activities or focus history. Their attempts to edit or delete them (7 endpoints) are refused with 403/404, and logging time against the first user's subject is refused. The first user's data is unchanged afterwards, and growth state is per user.
- **Persistence:** after restarting the API, and then shutting down and restarting MongoDB, the same login cookie still works and subjects, topics, transactions, growth position, discoveries and preferences are identical.

### Frontend (real browser, real API)
- **Pages:** every route in light and dark loads with no runtime errors, console errors or warnings, failed requests, broken images or horizontal overflow, and applies the right theme. The signed-out pages (landing, login, register) are clean in both themes, and the landing header is compact.
- **Navigation:** every sidebar link opens its page.
- **Subjects:**
  - Dropdown options are readable in dark mode (lowest 9:1).
  - Add, edit, add topic, cycle status, log study (the hours update) and remove topic all work.
  - Delete opens a confirmation dialog and removes the subject.
- **Activities:** adding one through the modal shows it in the list and saves it to the database.
- **Focus at 1265×590:**
  - Timer, toolbar and dock do not overlap and fit inside the stage; the toolbar is one row.
  - All 7 environments switch and load their art; modes give 05:00 / 15:00 / 25:00.
  - Start, pause (holds), resume and reset work.
  - Sound plays and pauses, volume is saved to the account, and mute toggles.
- **Growth World:**
  - **Walks:** horizontal, up, down, diagonal and around the bench and plots are all smooth, with no jumps. The view matches the direction, facing matches travel in every frame, the character never enters an object's footprint, stops at the destination and turns back to the viewer.
  - **Clicks and switching:** rapid re-clicks end at the last target. 12 avatar switches in the garden, 6 on the mountain, repeated world switches and a switch mid-walk all happen with no runtime errors, and the position is kept.
  - **Mountain:** the trail walk is continuous through the bends (38 moving samples, 0 stops), and the position persists after reload.
  - **Garden:** the garden has no horizontal scroll at 1265 px.
- **Leaks:** after 5 navigation cycles through six pages and forced garbage collection, DOM nodes stayed 320→320, event listeners 329→329, JS heap 12→13 MB.

### Contrast audit (pixel-based WCAG, `tools/testing/contrast_audit.py`)
**Light, 12 page/scene combinations:**
- Before this pass: 101 of 1,080 text items were below the WCAG minimum.
- After: everything passes except two kinds of artefact explained below, plus the sidebar email at exactly 4.5:1, which was then darkened slightly.

**Dark, 12 combinations:** all pass except the same artefacts.

The artefacts:
- Chart axis labels, whose median contrast is 14–15:1 but whose boxes include gridlines.
- The Focus history list, where the audit occasionally measures the wrong scroll offset. Measured directly at the real offset, the text is 13:1.

## Bugs found and fixed by these tests
1. Avatar click crashed Growth World (ResizeObserver read of a null ref after remount).
2. Character jumped back to an older position when switching avatars (world remount).
3. Locked Blossom tree's click area overflowed the world, causing a horizontal scroll and camera drift.
4. Character could walk through the bench, plant beds and other objects.
5. Stop-and-go at every bend of routes and the mountain trail; uneven speed with depth.
6. Landing logo plate stretched full width.
7. Focus timer overlapped the scene dock on short screens; toolbar wrapped; history link and Sound button overlapped the dock.
8. Dark-on-dark dropdown options (hard-coded `text-black` on Subjects options).
9. 101 low-contrast text items in light mode (page subtitles, status pills, chips, inactive tabs).
10. Two red 401 console errors on every signed-out visit.
11. Wrong-type certificate upload returned 500.
12. A partial preferences save wiped the other settings.
13. Subjects page overflowed by 59 px on phones; landing by 8 px.

## Security
- No new dependencies.
- Uploads: still limited to PDF, PNG, JPG and WEBP under 5 MB, now with correct 400/413 errors.
- The new session endpoint returns only the public user fields and treats invalid tokens as signed out.
- Remaining `npm audit` advisories are pre-existing and need major upgrades:
  - **Server:** 4 advisories (MongoDB driver via Mongoose 8; `qs` via Express 4).
  - **Client:** 70 advisories, almost all in the Create React App build toolchain, which is not shipped to users, plus React Router 6.

## Not tested (external limits)
- **MongoDB Atlas:** the workspace cannot reach external databases. The connection code is the same for Atlas and local MongoDB; run `api.integration.test.js` and `api.extended.test.js` once against a throwaway Atlas database.
- **Other browsers:** Firefox and Safari, and real Windows Edge (same engine as the Chrome used here; its native dropdown list is drawn by Windows).
- **Real phones:** emulated viewports only.
- **Listening:** audio quality on speakers.
