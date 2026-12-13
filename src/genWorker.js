// Background chunk generation worker (inlined by Vite so it also works from a single index.html)
import { createGenerator } from './dimensions.js';

const gens = new Map();
self.onmessage = (e) => {
  const { dim, seed, opts, cx, cz } = e.data;
  const key = dim + '|' + seed + '|' + JSON.stringify(opts || {});
  let g = gens.get(key);
  if (!g) {
    g = createGenerator(dim, seed, opts || {});
    gens.set(key, g);
    if (gens.size > 6) gens.delete(gens.keys().next().value);
  }
  const r = g.genChunk(cx, cz);
  self.postMessage({ dim, seed, cx, cz, data: r.data, biomes: r.biomes, extras: r.extras }, [r.data.buffer, r.biomes.buffer]);
};
