const KEY = 'xenova-atmosphere';
export const readAtmosphere = () => {
  try { return { atmosphere: 'natural', animate: true, ...JSON.parse(localStorage.getItem(KEY)) }; } catch { return { atmosphere: 'natural', animate: true }; }
};
export const saveAtmosphere = ({ atmosphere, animate }) => {
  try { localStorage.setItem(KEY, JSON.stringify({ atmosphere, animate })); } catch { /* blocked */ }
  // let every signed-out background on the page follow the change
  window.dispatchEvent(new CustomEvent(EVENT, { detail: { atmosphere, animate } }));
};
export const EVENT = 'xenova:atmosphere';
