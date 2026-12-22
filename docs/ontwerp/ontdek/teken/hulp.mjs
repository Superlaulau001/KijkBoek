// hulp.mjs: kleine tekenhulpjes voor de nieuwe beelden van Ontdek.
export const rng = z => () => (z = (z * 16807) % 2147483647) / 2147483647;
export const n1 = x => +x.toFixed(1);
/** Filmkorrel over het hele beeld. */
export const korrel = (w, h, s = .16, id = 'k') => `<filter id="${id}" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="2" seed="7"/><feColorMatrix values="0 0 0 0 .5  0 0 0 0 .5  0 0 0 0 .5  0 0 0 1.4 -.45"/></filter><rect width="${w}" height="${h}" filter="url(#${id})" opacity="${s}" style="mix-blend-mode:overlay"/>`;
export const verloop = (id, st, o = 'x1="0" y1="0" x2="0" y2="1"') => `<linearGradient id="${id}" ${o}>${st.map(([p, k, a]) => `<stop offset="${p}" stop-color="${k}"${a != null ? ` stop-opacity="${a}"` : ''}/>`).join('')}</linearGradient>`;
export const gloed = (id, k, a = .8) => `<radialGradient id="${id}"><stop offset="0" stop-color="${k}" stop-opacity="${a}"/><stop offset=".45" stop-color="${k}" stop-opacity="${a * .35}"/><stop offset="1" stop-color="${k}" stop-opacity="0"/></radialGradient>`;
export const sterren = (n, w, h, z = 3, k = '#DCE6FF', y0 = 0) => { const r = rng(z); return Array.from({ length: n }, () => `<circle cx="${n1(r() * w)}" cy="${n1(y0 + r() * h)}" r="${n1(.5 + r() * 1.1)}" fill="${k}" opacity="${n1(.35 + r() * .6)}"/>`).join('') };
/** Stippenraster zoals bij zeefdruk. */
export const raster = (id, k, s = 5, r = 1.5, hoek = 30) => `<pattern id="${id}" width="${s}" height="${s}" patternUnits="userSpaceOnUse" patternTransform="rotate(${hoek})"><circle cx="${s / 2}" cy="${s / 2}" r="${r}" fill="${k}"/></pattern>`;
