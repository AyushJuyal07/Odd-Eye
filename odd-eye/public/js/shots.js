// Loads the 3D code once, in the background, and hands out pictures of rooms.
let world = null;
export const ready = import('./world/world.js').then(async (m) => { await document.fonts.load('40px "Titan One"').catch(() => {}); if (m.supported()) world = m; return world; }).catch(() => null);
export const world3d = () => world;
// Resolves to { key: image url }, or null when the device cannot draw 3D.
export async function pictures(id, view, keys, w, h) { const m = await ready; if (!m) return null; await new Promise((r) => setTimeout(r, 30)); try { return m.album(id, view, keys, w, h); } catch { return null; } }
