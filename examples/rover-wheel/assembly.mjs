// Illustrative rover fixture. Coordinates and dimensions are in metres, not fabrication data.
const part = (name, material, purpose) => Object.freeze({name, material, purpose});
export const catalog = Object.freeze({
  TIRE: part('Treaded tire', 'Rubber', 'Provides the surface that touches the floor.'),
  RIM: part('Wheel rim', 'Aluminum', 'Supports the tire and connects it to the hub.'),
  HUB: part('Wheel hub', 'Coated steel', 'Locates the wheel on the axle side of the assembly.'),
  BOLT: part('Hex bolt', 'Steel', 'Clamps the rim to the hub in this illustrative layout.'),
});
const instance = (id, key, installed, travel) => Object.freeze({
  id, key, installed: Object.freeze(installed), travel: Object.freeze(travel),
});
export const assembly = Object.freeze([
  instance('tire-01', 'TIRE', [0, 0, 0], [0, 0, -0.26]),
  instance('rim-01', 'RIM', [0, 0, 0], [0, 0, 0]),
  instance('hub-01', 'HUB', [0, 0, -0.041], [0, 0, -0.14]),
  ...Array.from({length: 5}, (_, i) => {
    const a = Math.PI / 2 + i * 2 * Math.PI / 5;
    const x = Math.cos(a), y = Math.sin(a);
    return instance('bolt-0' + (i + 1), 'BOLT', [x * 0.039, y * 0.039, 0.033],
      [x * 0.027, y * 0.027, 0.19 + i * 0.024]);
  }),
]);

// Recompute from the installed pose rather than accumulating movement.
export function positionAt(instance, fraction) {
  if (!Number.isFinite(fraction) || fraction < 0 || fraction > 1) throw new RangeError('Expected 0–1');
  return fraction === 0 ? [...instance.installed] :
    instance.installed.map((v, axis) => v + fraction * instance.travel[axis]);
}

export function billOfMaterials(instances = assembly) {
  const groups = new Map();
  for (const {id, key} of instances) {
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(id);
  }
  return [...groups].map(([key, ids]) => ({key, ids, quantity: ids.length, ...catalog[key]}));
}
