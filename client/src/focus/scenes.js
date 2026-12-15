// The seven Focus environments. `art` is the folder in public/art, `ambience`
// the calm sound that suits it, `toggle` the scene's own interaction (kept
// from earlier versions), `window` (percent) where curtains can close.
export const FOCUS_SCENES = {
  study: { name: 'Cozy Study Room', art: 'study', ambience: 'library', toggle: { id: 'lamp', label: 'Lamp' }, indoor: true,
    window: [24.5, 10.2, 65.1, 59.3], focal: [42, 60], particles: { day: [{ kind: 'dust' }], night: [{ kind: 'dust', amount: 0.5 }] }, steam: [74, 78] },
  japanese: { name: 'Japanese Garden', art: 'japanese', ambience: 'stream', toggle: { id: 'petals', label: 'Petals' },
    focal: [58, 60], particles: { day: [{ kind: 'petals', amount: 0.9 }], night: [{ kind: 'fireflies' }, { kind: 'petals', amount: 0.3 }] }, pond: 64 },
  cabin: { name: 'Forest Cabin', art: 'cabin', ambience: 'fire', toggle: { id: 'fire', label: 'Fireplace' }, indoor: true,
    window: [8.8, 13.9, 39.6, 57.4], focal: [66, 62], particles: { day: [{ kind: 'dust', amount: 0.6 }], night: [{ kind: 'dust', amount: 0.4 }] }, fire: [63.0, 81.5] },
  mountain: { name: 'Mountain Retreat', art: 'alpine', ambience: 'wind', toggle: { id: 'snow', label: 'Snowfall' },
    focal: [50, 45], particles: { day: [{ kind: 'pollen', amount: 0.3 }], night: [{ kind: 'twinkle', amount: 0.6 }] }, toggleParticles: [{ kind: 'snow', amount: 0.8 }] },
  rain: { name: 'Rainy Window', art: 'rainwin', ambience: 'rain', toggle: { id: 'rain', label: 'Rainfall' }, indoor: true,
    window: [12, 5.6, 88, 74.1], focal: [50, 42], particles: { day: [], night: [] }, glass: true, thunder: true },
  night: { name: 'Starry Night', art: 'starry', ambience: 'night', toggle: { id: 'moon', label: 'Moon glow' },
    focal: [50, 50], particles: { day: [{ kind: 'twinkle', amount: 0.5 }, { kind: 'fireflies', amount: 0.5 }], night: [{ kind: 'twinkle' }, { kind: 'fireflies', amount: 0.8 }] }, moon: [78, 15] },
  ocean: { name: 'Ocean Sanctuary', art: 'ocean', ambience: 'ocean', toggle: { id: 'waves', label: 'Sun glints' },
    focal: [62, 50], particles: { day: [], night: [] }, toggleParticles: [{ kind: 'glints', amount: 1, band: { x0: 0.6, x1: 0.82, y0: 0.52, y1: 0.92 } }] },
};
export const SCENE_IDS = Object.keys(FOCUS_SCENES);
