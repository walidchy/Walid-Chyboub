// Geometry for curved ribbons whose curve is evaluated in the vertex shader:
// u holds the position along the ribbon, the side and the width.
import {THREE} from './stage.mjs';
export const ribbonGeo = (list, seg, sizes) => {
  const n = list.length * (seg + 1) * 2, B = {}, idx = []; for (const k in sizes) B[k] = new Float32Array(n * sizes[k]);
  list.forEach((l, i) => { for (let s = 0; s <= seg; s++) for (let e = 0; e < 2; e++) { const o = (i * (seg + 1) + s) * 2 + e; for (const k in sizes) if (k !== 'u') B[k].set(l[k], o * sizes[k]); B.u.set([s / seg, e * 2 - 1, l.w], o * 3); if (s < seg && !e) idx.push(o, o + 2, o + 1, o + 1, o + 2, o + 3); } });
  const g = new THREE.BufferGeometry(); for (const k in sizes) g.setAttribute(k, new THREE.BufferAttribute(B[k], sizes[k])); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); g.setIndex(idx); return g;
};
