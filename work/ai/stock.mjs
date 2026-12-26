// Prepares one of the game's own maps for a build, unchanged: node stock.mjs Breach [nolight]     then: tools\build-maker-map.ps1 -Name StkBreach
import { readFileSync, writeFileSync } from 'node:fs';
import * as G from '../../mapmaker/web/geometry.js';
const root = new URL('../../', import.meta.url), [name, light] = process.argv.slice(2);
const m = { ...JSON.parse(readFileSync(new URL(`mapmaker/web/stock/${name}.json`, root))), name: 'Stk' + name.slice(0, 6) }, n = m.items.filter(i => i.type === 'enemy').length, e = m.enemies;
const heavy = Math.floor(n / 6), medium = Math.floor(n / 4), counts = e.auto ? { light: n - heavy - medium, medium, heavy } : { light: e.light, medium: e.medium, heavy: e.heavy };
writeFileSync(new URL(`work/TDX_${m.name}.json`, root), JSON.stringify({ ...G.compile(m), counts, ...(light === 'nolight' ? { nolight: 1 } : {}) })); console.log(m.name, counts);
