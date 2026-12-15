# Xenova – UI/UX polish, character animation and living backgrounds (15 December 2026)

Worked on a separate copy of the previous delivery. No feature, page or database model was removed and no dependency was added. The user database and the Xenova logo are untouched. The only server change: the preferences endpoint now also accepts a `haptics` true/false switch. Everything below was tested at **1265×590 CSS px with 150 % device scaling** (1080p at 150 % Windows scaling), in light and dark themes.

## 1. Study activity heatmap ("GitHub bar") – dots visible in light theme
*Cause:* empty days were drawn at 18 % opacity directly on the page background, which is almost white in the light theme (about 1.05:1 contrast).
*Fix* (`components/StudyHeatmap.js`, `index.css`):
- The heatmap now sits on the same glass card as the other dashboard panels.
- Each theme has its own five-step green colour ramp (`--hm-0` … `--hm-4`).
- A small *Less → More* legend was added, and the selected day shows a thin ring.
- The year picker uses the standard input style (it was hard-coded black).
Grid size, cell size and alignment are unchanged. *Measured from screenshots:*

| Theme | Empty days vs. card | Study days vs. card |
|---|---|---|
| Light | 1.20:1 | 2.24:1 |
| Dark | 1.24:1 | 3.23:1 |

## 2. Sparkle icons removed
The "Moon glow" chip and every other Focus scene chip now carry a plain icon for their own effect: lamp, flower, flame, snowflake, rain cloud, moon or sun. The sparkle icon was also replaced on the Growth checkpoint buttons (flag) and on the "Other" activity type (shapes). No sparkle icons remain anywhere in the app.

## 3. The green round control in the Focus toolbar
*What it was (from the code):* a "Pause motion" toggle (`prefs.animate`). Green meant motion was **paused**. Your screenshot shows it pressed, so your scenes were frozen, which also explains why the backgrounds looked static. It freezes the scene animation, particles and effects; the timer, sound and walking are not affected.
*Change:* the behaviour is the same, but the chip now always shows a visible label, **Motion: on / Motion: off**. Green now means *on*, matching the other chips. Hovering or keyboard-focusing it shows a short explanation. In Settings it is the **Scene motion** switch.

## 4. Forest Cabin sofa and blanket
- The cabin room was redrawn with the same palette: the fireplace moved left, a sofa was added to the right of the timer, plus a log basket, side table and lantern.
- **Sofa:**
  - Sage tufted loveseat with rolled arms, piping, two seat cushions with front faces, legs and a contact shadow.
  - One row of tufting buttons with soft pleats.
  - A single soft seam between the cushions (it previously read as a dark cord).
  - Firelight warms the side that faces the hearth.
- **Cushions:** mustard and cream scatter cushions with stitched edges.
- **Blanket:** a cable-knit throw draped over the arm, with knit texture, folds, highlights and a fringe.
- Day and night versions were both checked at full size.

## 5. Interaction sounds and haptics
- **Sounds** (`study/feedback.js`): tiny sounds generated in the browser (no files, no loading delay): tap, select, switch on/off, open, saved, and a hello chime with a slightly different pitch per companion.
- **When they play:**
  - Only when sound is allowed, *Gentle interaction sounds* is on and nothing is muted.
  - One voice at a time: a new sound softly cuts the previous one, and taps less than 70 ms apart are dropped, so rapid clicking never stacks up.
  - Sliders and animations make no sound.
  - Levels are low: peaks about −22 dBFS at the default volume.
- **Haptics:**
  - A light vibration (5–10 ms), only where a touch screen is the main pointer and the browser supports vibration (for example Chrome on Android).
  - iPhones and desktop computers have no vibration API, so nothing happens there. The new Settings switch **Haptic feedback** says so on those devices.

## 6. Sitting on the bench
- **Front-facing pose:**
  - The thighs foreshorten toward the viewer and knee caps appear.
  - The skirt or tunic folds into a lap.
  - The body lowers by exactly the length the legs lose, so the feet stay planted.
  - Hands rest in the lap, and the torso stays upright.
- **Bench routine:** the companion walks up, turns round, steps back onto the seat and sits. After a rest they stand and step off again.
- **Transitions:** sitting down and standing up blend smoothly both ways (previously poses snapped back).
- **Interrupting:** clicking elsewhere while seated makes the companion stand before walking away.
- **Measured in the app:** the hips land between the seat top and its front edge, the feet stay on the grass, and there is no snapping. The profile sitting pose, which bent the knees backwards, was fixed too.

## 7. Greetings
- Clicking or tapping a companion (in the world, on the dashboard, or on a companion card) shows a speech bubble and a wave. Keyboard: focus the companion and press Enter.
- The first click is an introduction in your suggested wording; later clicks cycle through three more short lines in each character's personality.
- **Haru:** warm and encouraging. **Ren:** calm and upbeat. **Yuki:** gentle. **Aiko:** bubbly.
- The bubble sits above the head and floats above the scenery, and it never covers the character.
- Clicks while a bubble is showing are ignored, so it never restarts.
- A seated or busy companion greets without getting up.
- Only the drawn character responds to clicks; the empty box around it still lets you walk there.

## 8. Blinking
- Each companion starts blinking at a random moment and keeps its own rhythm (every 2.4–6.4 s, with occasional double blinks), so companions never blink in step.
- A blink is a quick close, a short hold and a softer opening.
- It works while standing, walking, sitting and greeting.

## 9. Side-facing outfits
All of these are redrawn vector parts in `Rig.js` (no CSS hiding):
- **Side view, all four characters:** proper profile garments.
  - **Tunic (Haru, Ren):** reaches mid-thigh, with trim, collar, belt, buckle and pouch; Ren also wears a vest.
  - **Skirts:** tiered with snowflakes and lace for Yuki; an open overskirt with trim for Aiko.
  - **Bodices:** corset lacing and lace.
- **Capes in profile:** Ren's cloak with lining; Haru's and Aiko's capelets with hood; Yuki's fur-trimmed capelet with bow.
- **Legs:** the far leg and arm are offset and shaded.
- **Yuki from behind:** her long hair now tapers at the waist, so the skirt, lace and snowflakes show.
- Identities, hairstyles and colours are unchanged.

## Living backgrounds (additional requirement)
- **How it works:**
  - A WebGL compositor (`scenes/livingGL.js`) animates the existing paintings, guided by motion maps the art pipeline now exports for every scene.
  - Interiors were split into room and outdoor view, so the scenery behind a window can move.
  - Capped at 30 fps and 1.5× pixel density.
  - Pauses when Motion is off, when the tab is hidden and when the scene is scrolled out of view.
  - Falls back to the painted image layers where WebGL is unavailable.
- **What moves, by scene:**
  - Trees, leaves and grass sway in gusts.
  - Clouds drift.
  - Ponds, lakes and the sea ripple and glint.
  - Mist and sunlight breathe.
  - **Japanese Garden:** the pond moves and the bridge stays still.
  - **Forest Cabin:** clouds and pines move outside the window; the fire flickers and embers rise from the logs.
  - **Rainy Window, Study Room:** the outdoor view moves.
- Every page background (dashboard, subjects, calendar, finance, activities, growth) uses the same system.
- **Reduced motion:** devices that ask for it still get still scenes by default. A new Settings switch, *Animate even with reduced motion*, lets you choose otherwise; it is stored on this device.

## Known limitations (honest notes)
- **Sound:** the cues were checked numerically (level, length, no clipping) and their on/off rules in the browser, but no person listened to them here.
- **Haptics:** tested with an emulated phone whose vibrate call was recorded. Not tried on a physical phone.
- **Browsers:** tested in Chrome on Linux with software WebGL. Not tested in Firefox or Safari, or on a real GPU. Motion should be lighter there, not heavier.
- **Minor visual notes:**
  - Ren's long cloak hangs over the front of the bench while he sits. That is plausible for a cloak, but it hides the bench edge.
  - On companion cards, the hello bubble briefly covers the "Walking with you" badge for about 3 seconds.

# Xenova – refinement, bug-fix and testing pass (14 December 2026)

Worked on a separate copy of the previous delivery. No feature was removed, no database model changed, no new dependency added. Everything below was tested at **1265×590 CSS px (a 1920×1080 laptop at 150 % scaling, the size of the reported screenshots)** as well as at phone, tablet and 1440×900 sizes.

## Issues fixed

### 1. Growth World crash – "Cannot read properties of null (reading 'getBoundingClientRect')"
*Cause.* Clicking a companion card changed the world's React `key` (`g-haru` → `g-ren`), so the whole world unmounted and remounted. React clears the element ref during the commit, but `WorldStage`'s ResizeObserver was disconnected only later in a deferred `useEffect` cleanup. The browser reports a removed element's final size, and the callback ran `box.current.getBoundingClientRect()` on the now-null ref. The movement loop had the same unguarded read.
*Fix* (`worlds/WorldStage.js`, `pages/Growth.js`):
- The observer is created in a `useLayoutEffect`, whose cleanup runs in the same commit that removes the element, so it is disconnected before the browser can report.
- The callback reads the size from the observer entry, ignores disconnected targets and never touches a ref.
- The movement loop uses the cached size and returns early if the character is gone.
- Pending walk promises are settled on unmount.
- Worlds are no longer keyed by character: switching companions remounts only the character (`<Character key={id}>`). The position and any walk in progress are kept, which also removes the jump back to an older saved position.

*Tested:* 12 rapid avatar switches in Bloom Garden, 6 on the mountain, switching worlds back and forth and switching mid-walk, with no runtime errors and no position change.

### 2. Inconsistent movement
- **One continuous path.** Garden routes through the gate and mountain trail walks are now a single path with rounded corners. Previously the character stopped and restarted at every bend.
- **Even pace.** The perspective effect on speed is softened, so walking into the distance no longer crawls; the ease-out at the destination was shortened to a natural last step. Measured cruise speed is 64–75 px/s in every direction (horizontal, up, down, diagonal).
- **Walks around objects.** Footprints for the oak, bench, signpost, the four plant beds, fountain, blossom tree, flower bed and lanterns are routed around with a body-width clearance. A destination inside a footprint is moved just outside it.
- **Facing.** A turn-around now passes briefly through the front view instead of mirroring the drawing in place. The facing direction matches the travel direction in every sampled frame.
- **No camera drift.** The locked Blossom tree's invisible click area was 49 % of the world wide and hung 14 % past its edge. That made the garden scrollable, so the camera kept panning while the character walked (the scrollbar and dark band in the screenshot), and any click in that area meant "go to the Blossom tree". The area now matches the sapling, the world clips its contents, and the camera only follows while walking (and only on screens narrower than the world).
- **Locked grove.** A locked destination behind the grove fence now makes the character wait in front of the gate instead of pressing against the fence or standing inside the arch.
- **Repeated clicks.** The last click always wins; earlier walks are cancelled cleanly.

### 3. Landing page header
The logo plate was stretched across the full width by its flex container. The page now has a compact header row (logo 78 px wide, *Log in*, pause-motion and theme buttons), a vertically centred hero with fluid type and a soft shade behind it for readability over bright sky, and the feature cards at the bottom. The cards' descriptions hide on very short screens. The floating *Pause motion* button no longer covers a card.

### 4. Focus layout on short screens
The stage is now a three-row grid (toolbar / timer / scene dock), so nothing can overlap.
- The timer compacts in steps according to the stage's real height (container queries, which also work in fullscreen).
- Secondary toolbar buttons become icons with labels and tooltips below 1380 px, so the toolbar stays on one row.
- The scene dock leaves room for the Sound button.
- "History and stats" moved under the scene name.

### 5. Lighting
- **Forest Cabin:** a smaller, weaker fireplace glow in the art and a calmer flicker; the flames are tapered tongues rather than blobs.
- **Garden:** a softer night lantern glow, and soft-edged pools of light and shade on the lawn instead of flat discs.
- **Fireflies:** smaller and dimmer everywhere.
- Changes were made per scene; there is no global brightness filter.

### 6. Readability (measured, not eyeballed)
A pixel-based WCAG audit (`tools/testing/contrast_audit.py`) screenshots each page with and without text and measures the real background, scenery included. It first flagged 101 of 1,080 text items in light mode. Fixes:
- Darker light-theme muted text, status colours and button fill (each at least 4.5:1 on ivory and on pale glass).
- A slightly stronger haze at the top of app pages and a soft halo on page subtitles.
- Solid glass on chips that sat directly on scenery (Activities streak and filters).
- An opaque fill for pressed toolbar chips, a more opaque timer panel in light mode, and stronger locked trail labels.
- **Dropdown options:** the theme now sets `color-scheme`, and every `<select>` option uses the theme's surface and ink colours. The Subjects page had hard-coded `text-black` options, which caused the dark-on-dark list in the screenshot. The lowest option contrast is now 9:1.

### 7. Subjects page
Rebuilt with the design system, with the same data logic:
- The add/edit form sits in a glass panel.
- Each subject card shows priority and exam badges (with days left), study-time and topics progress bars, target and log-study rows, and topic rows with coloured status pills.
- Deleting uses the app's confirmation dialog instead of the browser's.

### 8. Garden trees and foliage
New `tools/art/foliage.py`: trees grow from a branching skeleton and carry thousands of individually lit leaves in clusters along the limbs.
- The crowns have ragged, lobed outlines and gaps where branches show through.
- Each leaf is lit from a 3D crown volume (sun side, shaded far side, occluded interior), over a soft shaded underlayer so the canopy reads as foliage masses.
- Back leaves are drawn behind the branches and front leaves over them.

Used for:
- **Bloom Garden:** the background trees, cherry blossoms, the old oak and the hedge.
- **Blossom tree sprite:** regenerated.
- **Japanese Garden:** the maple, the sakura, the cloud-pruned pine pads and the shrubs.

### 9. Backend and console fixes found by the new tests
- `GET /api/auth/session` (new, public) answers `{ user: null }` when signed out. The app uses it on load, so a signed-out visit no longer logs two red "401 Unauthorized" errors.
- Uploading a disallowed certificate type returned **500**; it now returns **400** with the message, and an oversized file returns **413**.
- Saving preferences replaced the whole object, so a partial update could wipe other settings. It now merges field by field.
- React Router's future-flag warnings are resolved by opting in to the v7 behaviour.

## Files changed in this pass
- **Client:** `App.js`, `characters/Character.js`, `components/AmbientBackground.js`, `components/PrivateLayout.js`, `components/Sidebar.js`, `components/ui.js`, `context/AuthContext.js`, `index.css`, `pages/Activities.js`, `pages/FocusTimer.js`, `pages/Growth.js`, `pages/Landing.js`, `pages/Subjects.js`, `scenes/particles.js`, `services/api.js`, `study/atmosphereStore.js`, `worlds/GardenWorld.js`, `worlds/MountainWorld.js`, `worlds/WorldStage.js` (all under `client/src/`).
- **Server:** `controllers/authController.js`, `controllers/preferenceController.js`, `middleware/errorMiddleware.js`, `routes/authRoutes.js`, `routes/productivityRoutes.js` (under `server/`).
- **Art tools:** `tools/art/foliage.py` (new), `scene_garden.py`, `scene_interiors.py`, `scene_japanese.py`, `sprites.py`.
- **Art regenerated:** `client/public/art/garden/*` (including `sprites/sakura.webp`), `client/public/art/japanese/*`, `client/public/art/cabin/*`.
- **Tests (new):** `tools/testing/api.extended.test.js`, `e2e_full.py`, `e2e_growth_movement.py`, `contrast_audit.py`.
- **Docs:** `README.md`, `CHANGES.md`, `TEST_REPORT.md`, `HANDOFF.md`, `ASSET_CREDITS.md`.

## Known issues remaining
- **MongoDB Atlas not tested from here.** The workspace cannot reach external databases. Everything was tested on a real local MongoDB 8.3 (isolated test database); Atlas uses the same driver and connection code. Before deploying, run the API tests once against a throwaway Atlas database.
- **Browser coverage.** Chrome 158 only; Edge on Windows uses the same engine, but the native `<select>` option list is drawn by the OS. Firefox and Safari were not tested.
- **Audio.** Playback, pause, mute, volume and saving are tested. Whether two ambiences ever overlap audibly is enforced in code (one source per channel with crossfades) but cannot be measured in a headless browser.
- **Contrast audit artefacts.** Chart axis labels and the Focus history list are flagged by the automated audit because of gridlines and scroll timing. Checked by eye and by direct pixel measurement: the history text is 13:1.
- **Pre-existing dependency advisories** that need major upgrades (Mongoose 9, React Router 7) are unchanged; see `TEST_REPORT.md`.

---

# Xenova – final quality transformation

Worked on a copy of the supplied project; nothing was rebuilt from scratch. No new routes, no database model changes, no chatbot. New runtime dependencies: three self-hosted font packages only.

## Summary of changes

**Brand.** The supplied logo is used exactly as delivered (master copy byte-identical; trimmed and resized copies only). Full logo on the sign-in screens, landing page and expanded sidebar; emblem crop in the collapsed sidebar and favicons. In dark mode the logo sits on a soft ivory plate so its dark wordmark stays readable. Old logo, mark and wordmark files removed.

**Look and themes.** New design tokens for a warm light theme ("morning meadow") and a deliberate dark theme ("moonlit"): different surfaces, brand greens, glass, shadows and night versions of every landscape, not a dark overlay. Display type in Shippori Mincho, UI type in Plus Jakarta Sans, timer in JetBrains Mono, all self-hosted.

**Living backgrounds.** Eleven original layered landscapes (sky, drifting clouds, terrain, moving mist, swaying foreground, light rays) in day and night versions, with canvas particles. Auth pages, Dashboard, Finance (calm lake), Calendar (grove), Growth and all other pages each have one. Pause motion, OS reduced-motion and hidden tabs freeze them.

**Characters.** Only Haru, Ren, Yuki and Aiko remain. Each is a layered SVG rig with front, side and back views and an original outfit (Haru: hooded explorer tunic and capelet, compass pouch; Ren: midnight cloak with silver embroidery, arm guards, book pouch; Yuki: snow-white bodice, tiered ice-blue skirt, fur-trimmed capelet; Aiko: peach puff-sleeve blouse, mustard corset, layered rose skirt, tool belt). Animation: walk cycle (legs, arms, bob, weight shift), turning between views, blinking, independent pupils, looking around, head turn and tilt, breathing, expressions, spring physics on hair, cape and hem, and poses (watering, cheering, reading, resting, sitting). Rosa, Ash and Celeste removed; saved accounts that used them show Haru without their stored data being changed.

**Growth worlds.** Bloom Garden and Mountain Journey rebuilt on a shared stage: the companion moves only when the user clicks or taps (or uses arrow keys), walks slowly at a constant pace, never teleports, stays in bounds, cannot enter locked areas (the grove gate, locked trail stops), stops at the destination and turns back to the user. Position is saved to the server. Interactions are choreographed (walk to the plant, face it, water it, react). Mountain Journey keeps the original trail data so saved positions stay valid. Study achievements and world exploration are separate panels; discoveries cannot be claimed twice. Aqua, Cosmic and Dream Island were not started.

**Focus.** Seven full-viewport environments: Cozy Study Room (lamp, curtains, steam), Japanese Garden (petals, pond ripples), Forest Cabin (fire, curtains), Mountain Retreat (snowfall), Rainy Window (rain running down the glass, optional distant thunder, curtains), Starry Night (moon glow, shooting stars), Ocean Sanctuary (sun glints). Glass timer, scene dock with thumbnails, browser fullscreen with an exit, Hide controls, controls dim when idle, mobile layout with a compact timer. Timer, modes, subjects, history and stats kept.

**Sound.** Generated, loudness-normalised loops (8 ambiences, 2 music beds, 6 soft interaction sounds). Off by default, nothing plays before the user presses Play, one track per channel with fades and crossfades, mute, volume, per-environment ambience, preferences saved to the account. The app works fully in silence.

**Fixes found during the audit.** Finance search regex injection (escaped and length-limited). Theme toggle loop ("Maximum update depth"). Broken path in the old Haru SVG. Interaction walks that did not save position. In-range security updates to both lockfiles.

## Feature status

I = implemented · T = covered by an automated or scripted test that passed · V = checked by eye in real browser screenshots

| Feature | I | T | V |
|---|---|---|---|
| Exact uploaded logo (master byte-identical; sized copies) | ✓ | ✓ hash check | ✓ light and dark |
| Light and dark themes | ✓ | ✓ e2e | ✓ |
| Living background on login/register | ✓ | ✓ e2e (renders) | ✓ |
| Living backgrounds on Dashboard, Finance, Calendar, Settings, Growth | ✓ | – | ✓ |
| Pause motion / reduced motion / hidden tab freeze | ✓ | ✓ Pause motion e2e | – |
| Only Haru, Ren, Yuki, Aiko; retired ids handled safely | ✓ | ✓ API | ✓ character selection |
| Detailed, distinct outfits | ✓ | – | ✓ |
| Movement only on click/tap, no wandering | ✓ | ✓ scripted (idle 5 s) | ✓ |
| Side-view walking, turning, stops at destination | ✓ | ✓ scripted (view + facing sampled) | ✓ frames |
| Walk cycle, blink, eyes, head, breathing, expressions, hair/cape physics | ✓ | – | ✓ still frames only |
| Locked areas respected | ✓ | ✓ scripted (mountain) + API | ✓ |
| Position persists across reload | ✓ | ✓ scripted (garden + mountain) | – |
| Watering choreography | ✓ | ✓ scripted | ✓ screenshot |
| Achievements vs exploration kept separate; no duplicate rewards | ✓ | ✓ API | ✓ |
| Unverified sessions earn nothing | ✓ (existing) | ✓ API | – |
| Seven Focus environments fill the viewport | ✓ | ✓ e2e (no bands, no overflow) | ✓ all 7, light and dark |
| Focus fullscreen and exit | ✓ | ✓ e2e | – |
| Focus timer, modes, real session saved | ✓ | ✓ e2e | ✓ |
| Sound off by default, play/pause | ✓ | ✓ e2e | – |
| Mute, volume, crossfades, per-scene ambience | ✓ | – (code paths only) | – |
| Calendar, Finance, Settings flows | ✓ | ✓ e2e + API | ✓ |
| Mobile and tablet layouts | ✓ | ✓ overflow audit | ✓ |

"V" for animation means the motion was checked on sampled frames and state readings, not watched as video.

## Known limitations
- **Reference images not received.** The brief mentioned an Ocean Sanctuary screenshot and male/female outfit references; only the ZIP and the logo arrived. Outfits and the ocean scene were designed from the written description.
- **Art is generated, not downloaded.** The workspace could not reach image sites, so every landscape, interior and sprite was painted by code in `tools/art/`. It is original and licence-clean, but stylised: interiors (study, cabin, rainy window) are simpler than the outdoor scenes, the ocean beach foreground is plain, the pine background is heavily fogged, and the waterfall's top ledge on the mountain looks detached.
- **Characters are SVG rigs**, not hand-drawn sprite sheets. Body parts animate independently, but the side profile is simpler than the front view and there are no frame-by-frame cloth folds.
- **Favicons and the collapsed sidebar use a crop of the emblem**, because the full logo with wordmark is unreadable at 16–40 px. The emblem pixels are unchanged.
- **Dark-mode logo plate.** The logo's dark wordmark needs a light plate on dark backgrounds; the logo itself is not recoloured.
- **Audio was measured, not listened to.** Loudness and seamless looping were verified with ffmpeg; nobody has listened on speakers yet. Thunder is deliberately very soft and off by default.
- **Testing scope.** Chrome only, emulated mobile viewports, no GPU in the test machine.
- **Remaining dependency advisories** need major upgrades (Mongoose 9, React Router 7) – see `TEST_REPORT.md`.
