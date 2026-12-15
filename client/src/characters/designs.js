// The four Xenova characters. Original designs: every outfit is drawn by
// Rig.js from these parameters (no traced or imported artwork).
export const DESIGNS = {
  haru: {
    name: 'Haru', about: 'Sunny explorer', gender: 'm',
    blurb: 'Leaf-green explorer tunic, hooded travel capelet and a trusty compass pouch.',
    skin: ['#ffe6d3', '#f3c7ab', '#e7a98b'],
    hair: ['#6e4127', '#9a5e37', '#d69a62'], style: 'messy',
    eye: ['#2f5a25', '#6fa443', '#c9e58a'],
    top: { kind: 'tunic', c: ['#8fb57a', '#5f8a52', '#456b3c'], trim: '#e1b54f', trim2: '#a5672f', collar: '#f3ead6' },
    cape: { kind: 'capelet', c: ['#9a6a45', '#6f472d', '#553521'], lining: '#d9b47c', clasp: '#e1b54f', hood: true },
    bottom: { kind: 'trousers', c: ['#efe4cb', '#d3c2a0', '#b6a27e'] },
    boots: ['#8a5a38', '#5f3c24', '#3f2716'], belt: ['#6b4229', '#e1b54f'], pouch: 'compass',
    arms: { kind: 'gloves', c: '#7d5236' }, accessory: 'leaf',
  },
  ren: {
    name: 'Ren', about: 'Quiet thinker', gender: 'm',
    blurb: 'Midnight scholar’s cloak with silver embroidery, leather arm guards and a book pouch.',
    skin: ['#ffe8d8', '#f1cbb3', '#e3ad93'],
    hair: ['#1b2343', '#2f3c6e', '#6f86c4'], style: 'sidebang',
    eye: ['#1e2f5c', '#4d6fb8', '#a9c3f2'],
    top: { kind: 'tunic', c: ['#4f5f9e', '#36447a', '#28335e'], trim: '#c9d3ea', trim2: '#8a97c4', collar: '#f4f2ee', vest: true },
    cape: { kind: 'cloak', c: ['#2b3560', '#1d2547', '#141a34'], lining: '#6c79b3', clasp: '#c9d3ea', hood: false },
    bottom: { kind: 'trousers', c: ['#3a3f58', '#2a2e42', '#1d2030'] },
    boots: ['#4a3a34', '#2f2420', '#1c1512'], belt: ['#3a2b26', '#c9d3ea'], pouch: 'book',
    arms: { kind: 'guards', c: '#6d4d3b' }, accessory: null,
  },
  yuki: {
    name: 'Yuki', about: 'Gentle bookworm', gender: 'f',
    blurb: 'Snow-white bodice, tiered ice-blue skirt with snowflake embroidery and a fur-trimmed capelet.',
    skin: ['#fff0e6', '#f6d4c2', '#eab7a1'],
    hair: ['#9fb2e0', '#c9d6f5', '#f4f7ff'], style: 'long',
    eye: ['#3a4f96', '#7c8fe0', '#cfd8ff'],
    top: { kind: 'bodice', c: ['#ffffff', '#e8ecf7', '#c9d0e6'], trim: '#8f9fe0', trim2: '#b9a7f2', lace: '#8f9fe0' },
    cape: { kind: 'capelet', c: ['#a9bdf0', '#7f95d6', '#6276b8'], lining: '#ffffff', clasp: '#b9a7f2', fur: '#ffffff', bow: '#b9a7f2' },
    bottom: { kind: 'skirt', c: ['#a9c0f2', '#7d97da', '#5f76bd'], under: ['#ffffff', '#dfe5f6'], trim: '#ffffff', motif: 'snow' },
    boots: ['#7f8fd0', '#5a68a8', '#414c84'], legs: '#ffffff', belt: ['#b9a7f2', '#ffffff'], pouch: 'charm',
    arms: { kind: 'sleeves', c: '#ffffff' }, accessory: 'snowflake',
  },
  aiko: {
    name: 'Aiko', about: 'Cheerful maker', gender: 'f',
    blurb: 'Peach puff-sleeve blouse, stitched mustard corset, layered rose skirt and a maker’s tool belt.',
    skin: ['#ffe9dc', '#f6cdb6', '#e9ad94'],
    hair: ['#d95f7d', '#f2899f', '#ffc4cf'], style: 'buns',
    eye: ['#7a2f4a', '#d9607e', '#ffc1cf'],
    top: { kind: 'blouse', c: ['#ffe1cf', '#f7c7ad', '#e6a98b'], trim: '#e0a33a', trim2: '#b86a3a', corset: ['#f0bf4a', '#d29a2c', '#a8761c'] },
    cape: { kind: 'shortcape', c: ['#ef8fa6', '#d36b86', '#b04f6b'], lining: '#ffe9ef', clasp: '#e0a33a', hood: true },
    bottom: { kind: 'skirt', c: ['#f2a0b4', '#de7896', '#c15c7b'], under: ['#fff6ee', '#f1dfcf'], trim: '#e0a33a', motif: 'stitch', open: true },
    boots: ['#9a5f3b', '#6d4026', '#4b2a18'], legs: '#fbe7e8', stripes: '#f2a0b4', belt: ['#7a4a2d', '#e0a33a'], pouch: 'tools',
    arms: { kind: 'sleeves', c: '#ffe1cf' }, accessory: 'bows',
  },
};

export const CHARACTER_IDS = ['haru', 'ren', 'yuki', 'aiko'];
export const characterOrDefault = (id) => (DESIGNS[id] ? id : 'haru');
