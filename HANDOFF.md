# Handoff

## State (15 December 2026, after the UI/UX polish pass)
Polish pass:
- study heatmap colours and card;
- sparkle icons replaced;
- Focus "Motion: on/off" chip with tooltip;
- cabin sofa and throw;
- gentle generated interaction sounds plus haptics (`study/feedback.js`);
- seated pose and bench routine, a wave pose, greetings (`characters/greetings.js`) and desynchronised blinking;
- side-view outfits;
- WebGL living backgrounds (`scenes/livingGL.js`, motion maps from the art pipeline) with a reduced-motion override (`scenes/motionPolicy.js`).

See the top section of `CHANGES.md`. Tests: `tools/testing/e2e_polish.py`.

## Previous state (14 December 2026, after the refinement pass)
Refinement pass: Growth World crash and movement fixed (continuous paths, obstacle footprints, avatar switching without remount), landing header, Focus layout for short screens, lighting, measured contrast fixes, Subjects page redesign, new tree/foliage painter (`tools/art/foliage.py`), session endpoint, upload error codes, merging preference saves. See the top section of `CHANGES.md`.

## Earlier state
Final quality pass done: official logo, living backgrounds on every page, light "morning meadow" and dark "moonlit" themes, four rigged companions (Haru, Ren, Yuki, Aiko), Bloom Garden and Mountain Journey with click-to-walk movement, seven full-screen Focus environments, an optional calm sound system, and a full test pass on a real MongoDB. See `CHANGES.md` for what changed and `TEST_REPORT.md` for results.

## Where things live
- Backgrounds: `client/src/scenes/LivingScene.js` (WebGL compositor `livingGL.js`, image-layer fallback), `particles.js`, `art-manifest.json`, `motionPolicy.js`; page mapping in `components/AmbientBackground.js`. Art and per-scene `motion.webp` maps (R foliage, G water, B foreground/room plants) are in `client/public/art/`, and the generators in `tools/art/` (interiors: `scene_interiors.py`, which exports room + outdoor view).
- Interaction feedback: `client/src/study/feedback.js` (one global click listener; opt out with `data-feedback="off"`).
- Characters: `client/src/characters/designs.js` (outfits), `Rig.js` (SVG parts, front/side/back views), `Character.js` (animator: walk cycle, blink, eyes, head, breathing, expressions, poses, spring hair/cape).
- Worlds: `client/src/worlds/WorldStage.js` (movement, path planning around `obstacles`, choreography; walks are `walkPath([...points])`), `GardenWorld.js`, `MountainWorld.js`; page `pages/Growth.js`. Server: `server/controllers/growthController.js`, `server/utils/growth.js`.
- Focus: `client/src/focus/scenes.js` (scene list), `FocusScene.js` (effects), `pages/FocusTimer.js`.
- Sound: `client/src/study/audio.js` (Web Audio engine), `study/StudyRoom.js` (preferences + sound dock), files in `client/public/audio/`, generator `tools/audio/gen_audio.py`.

## Rules to keep
- Never key a world component by the character id: switching companions must only remount `<Character>`.
- Give every new walk-blocking prop a footprint in `OBSTACLES` (GardenWorld) and keep object click areas the size of what is drawn.
- Run `tools/testing/contrast_audit.py` after changing colours or scenes.
- Never edit `client/public/brand/xenova-logo-original.png`.
- Seated and waving poses blend through `sitW` / `waveW` in `Character.js`; the bench seat position is `BENCH_SEAT` in `GardenWorld.js` (tied to the bench sprite's seat height).
- Characters move only on user input. Rewards come only from server-verified focus sessions (`TimerRun`).
- Run `tools/art/manifest.py` after changing art.
- Run the integration and browser tests against a database whose name contains `test`.

## Not started (by request)
Aqua, Cosmic and Dream Island worlds.

## Suggested next steps
- Upgrade Mongoose 8 → 9 to pick up the MongoDB driver security fix (breaking major; needs a regression pass) and React Router 6 → 7.
- Art polish listed in `CHANGES.md` → Known limitations.
