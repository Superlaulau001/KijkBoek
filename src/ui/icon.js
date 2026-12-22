// Iconen op naam: svg('zoek'), plus de ster voor cijfers.
export const STAR_P='M12 2.6l2.8 5.7 6.3.9-4.55 4.43 1.07 6.27L12 16.95l-5.62 2.95 1.07-6.27L2.9 9.2l6.3-.9z';
export const starI=`<svg class="si" viewBox="0 0 24 24" aria-hidden="true"><path d="${STAR_P}"/></svg>`;
export const ICON={
gear:'<circle cx="12" cy="12" r="3.2"/><path d="M12 2.8l1.3 2.6 2.9-.5 .9 2.8 2.8.9-.5 2.9 2.6 1.3-2.6 1.3.5 2.9-2.8.9-.9 2.8-2.9-.5L12 21.8l-1.3-2.6-2.9.5-.9-2.8-2.8-.9.5-2.9L2 11.8l2.6-1.3-.5-2.9 2.8-.9.9-2.8 2.9.5z"/>',
cal:'<rect x="3.5" y="5" width="17" height="15.5" rx="2.5"/><path d="M3.5 10h17M8 3v4M16 3v4"/>',
  zoek:'<path d="M4 11 12 4.5 20 11v8.5a1 1 0 0 1-1 1h-4.5v-6h-5v6H5a1 1 0 0 1-1-1z"/>',
  browse:'<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',chev:'<path d="m9 6 6 6-6 6"/>',
  log:'<rect x="4" y="3.5" width="16" height="17" rx="2.5"/><path d="M8 8.5h8M8 12.5h8M8 16.5h5"/>',
  kijk:'<path d="M6.5 3.5h11a1 1 0 0 1 1 1v16l-6.5-4-6.5 4v-16a1 1 0 0 1 1-1z"/>',
  profiel:'<circle cx="12" cy="8" r="4"/><path d="M4.5 20.5a7.5 7.5 0 0 1 15 0"/>',
  stats:'<path d="M5 20V11M10 20V5M15 20v-7M20 20V8"/>',
  clips:'<rect x="6" y="2.5" width="12" height="19" rx="3"/><path d="M10.5 9.5v5l4-2.5z"/>',
  quote:'<path d="M4 5h16v11H9l-5 4z"/><path d="M8.5 9.5h7M8.5 12.5h4.5"/>',
  expand:'<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>',
  shrink:'<path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5"/>',
  rotate:'<rect x="7" y="3" width="10" height="18" rx="2"/><path d="M11 18h2"/>',
  vol:'<path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z"/><path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11"/>',
  mute:'<path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z"/><path d="m16 9.5 5 5M21 9.5l-5 5"/>',
  sociaal:'<circle cx="9" cy="8.5" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><path d="M16 5.2a3.5 3.5 0 0 1 0 6.6M18 14.2a6.5 6.5 0 0 1 3.5 5.8"/>',
  ontdek:'<circle cx="12" cy="12" r="9"/><path d="m15.6 8.4-2.2 5-5 2.2 2.2-5z"/>',
  spark:'<path d="M12 3.5l2.4 5.2 5.6.6-4.2 3.8 1.2 5.5L12 15.8 7 18.6l1.2-5.5L4 9.3l5.6-.6z"/>',
  plus:'<path d="M12 5v14M5 12h14"/>',min:'<path d="M5 12h14"/>',x:'<path d="m7 7 10 10M17 7 7 17"/>',
  heart:'<path d="M12 20s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7.2a4.3 4.3 0 0 1 7.5 2.6C19.5 15.4 12 20 12 20z"/>',
  lists:'<path d="M4 6h11M4 12h11M4 18h7M18 14v6M15 17h6"/>',
  share:'<path d="M12 3.5v11M7.5 8 12 3.5 16.5 8"/><path d="M5 13v5.5A2.5 2.5 0 0 0 7.5 21h9a2.5 2.5 0 0 0 2.5-2.5V13"/>',
  play:'<circle cx="12" cy="12" r="9"/><path d="M10 8.5v7l6-3.5z"/>',
  cards:'<rect x="8" y="3.5" width="12" height="16" rx="2.5"/><path d="M5 7.5v11A2.5 2.5 0 0 0 7.5 21H15"/>',
  undo:'<path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/>',
  dice:'<rect x="4" y="4" width="16" height="16" rx="3.5"/><circle cx="9" cy="9" r=".9"/><circle cx="15" cy="15" r=".9"/><circle cx="15" cy="9" r=".9"/><circle cx="9" cy="15" r=".9"/>',
  back:'<path d="m15 5-7 7 7 7"/>',
  rw:'<path d="M4 12a8 8 0 0 1 13.7-5.6L20 9M20 4v5h-5M20 12a8 8 0 0 1-13.7 5.6L4 15M4 20v-5h5"/>',
  check:'<path d="m5 12.5 4.5 4.5L19 7.5"/>',up:'<path d="m6 15 6-6 6 6"/>',down:'<path d="m6 9 6 6 6-6"/>',tv:'<rect x="3" y="5" width="18" height="12" rx="2"/><path d="M8 21h8"/>',
  punten:'<circle cx="5" cy="12" r="1.3"/><circle cx="12" cy="12" r="1.3"/><circle cx="19" cy="12" r="1.3"/>',
  pen:'<path d="M4 20l1-4.5L16.5 4 20 7.5 8.5 19z"/><path d="m14 6.5 3.5 3.5"/>',
  filmplus:'<rect x="4" y="3.5" width="16" height="17" rx="2.5"/><path d="M12 8.5v7M8.5 12h7"/>',
  stuur:'<path d="M12 19.5V5M5.5 11 12 4.5 18.5 11"/>',
  groepplus:'<circle cx="9" cy="8.5" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><path d="M19 8v7M15.5 11.5h7"/>',
  ikplus:'<circle cx="10" cy="8" r="4"/><path d="M2.5 20.5a7.5 7.5 0 0 1 13.5-4.5"/><path d="M19 15v7M15.5 18.5h7"/>',
  schuiven:'<path d="M4 8h9M19 8h1M4 16h1M11 16h9"/><circle cx="16" cy="8" r="2.6"/><circle cx="8" cy="16" r="2.6"/>'
};
// Gevulde symbolen (tabbalk en balk bovenaan). Start = affiche met een strook papier eroverheen, Ontdek = zaklamp van de ouvreuse.
const VOL={
  zoek:'<path d="M6.5 1.5h15v12.8h-15z"/><path d="M1.5 16.2h17l-1.3 6H1.5z"/>',
  ontdek:'<path d="M2 17.5 9.2 9l5.8 5.8L6.5 22q-2 1.2-3.5-.4T2 17.5z"/><path d="m10.3 7.8 2.9-3.7 6.7 6.7-3.7 2.9z"/><path d="M15.5 2.5 17 1l1.2 3-1.2.9zM20 6.8l3-1-.3 2.3-2 .3zM18.3 4.6 21.3 2l.7.7-2.6 3z"/>',
  browse:'<path fill-rule="evenodd" d="M10.2 1.8a8.4 8.4 0 1 0 4.9 15.2l5 5 2.4-2.4-5-5a8.4 8.4 0 0 0-7.3-12.8zm0 3.6a4.8 4.8 0 1 1 0 9.6 4.8 4.8 0 0 1 0-9.6z"/>',
  sociaal:'<circle cx="6.9" cy="6.2" r="3.9"/><circle cx="17.1" cy="6.2" r="3.9"/><path d="M1.6 22V15.5q0-3.9 3.9-3.9h2.8q3 0 3 3V22zM12.7 22v-7.4q0-3 3-3h2.8q3.9 0 3.9 3.9V22z"/>',
  profiel:'<circle cx="12" cy="6.3" r="4.5"/><path d="M3.8 22v-5.6q0-4.3 4.3-4.3h7.8q4.3 0 4.3 4.3V22z"/>'
};
/** Gevuld symbool, of '' als dat er niet is. */
export const vol=k=>VOL[k]?`<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">${VOL[k]}</svg>`:'';
export const svg=(k,w=1.9,fill='none')=>`<svg viewBox="0 0 24 24" fill="${fill}" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON[k]}</svg>`;
