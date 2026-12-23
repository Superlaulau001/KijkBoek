// Lange lijsten (honderden of duizenden films) in blokken: alleen de blokken rond het scherm staan echt in de pagina.
// Een blok ver buiten beeld wordt een lege plek van precies dezelfde hoogte (er verspringt niets), en onderaan komen
// blokken erbij zodra je in de buurt komt. Zo blijft opnieuw tekenen snel en het geheugen klein, ook met 10.000 films,
// en er staan nooit duizenden posters tegelijk in de pagina.
// Een scherm vraagt alleen de HTML: vensterHtml(id, items, teken, {tag, cls}). Scrollen, wisselen van tab, terug in
// een sheet en een andere schermbreedte gaan vanzelf. Uit te zetten met flags.venster (dan alles in één keer, zoals vroeger).
import { flags } from '../flags.js';
import { esc } from './format.js';

/** blok: items per blok. Een veelvoud van 3, 4, 6 en 8: zoveel posters staan er op een telefoon, tablet en laptop naast elkaar, en zo blijft elke
 *  rij heel (met 32 stond er na elke 32 films een gat in de rijen van drie). marge: zoveel schermhoogtes boven en onder
 *  het scherm staan de blokken klaar. perKeer: zoveel nieuwe blokken per keer onderaan (de rest het volgende beeld). */
export const VENSTER = { blok: 24, marge: 1.5, perKeer: 2 };

const SCROLLERS = '#scroller,#panel';
const MAX_STATEN = 30;
const staten = new Map();      // id → staat (ook als het scherm even weg is: terug in een sheet landt dan op dezelfde plek)
const gekoppeld = new WeakSet();
let gepland = false, beeld = 0;

function staat(id) {
  let st = staten.get(id);
  if (st) staten.delete(id);   // achteraan = laatst gebruikt
  else st = { id, items: [], teken: null, tag: 'div', cls: '', tot: 1, hoog: [], levend: new Set([0]), breedte: 0, box: null };
  staten.set(id, st);
  if (staten.size > MAX_STATEN) staten.delete(staten.keys().next().value);
  return st;
}

export const aantalBlokken = n => Math.max(1, Math.ceil(n / VENSTER.blok));

function inhoud(st, i) {
  let h = '';
  for (let j = i * VENSTER.blok, end = Math.min(st.items.length, j + VENSTER.blok); j < end; j++) h += st.teken(st.items[j], j);
  return h;
}
const blokHtml = (st, i) => `<${st.tag} class="${st.cls} vblok" data-vb="${i}">${inhoud(st, i)}</${st.tag}>`;
const leegHtml = (st, i) => `<${st.tag} class="${st.cls} vblok vleeg" data-vb="${i}" style="height:${st.hoog[i]}px" aria-hidden="true"></${st.tag}>`;

/**
 * HTML voor een lange lijst. id: vaste naam per scherm (bijv. 'cijfers-films'); items: alles wat erin hoort;
 * teken(item, i) → HTML van één item; tag/cls: het omhulsel van elk blok (bijv. 'div' + 'g4grid', of 'ul' + 'list').
 * De blokken die vorige keer in beeld waren, worden weer getekend; de rest blijft een lege plek met de oude hoogte.
 */
export function vensterHtml(id, items, teken, { tag = 'div', cls = '' } = {}) {
  if (!flags.venster) return `<${tag} class="${cls}">${items.map(teken).join('')}</${tag}>`;
  const st = staat(id);
  Object.assign(st, { items, teken, tag, cls });
  st.tot = Math.min(Math.max(st.tot, 1), aantalBlokken(items.length));
  for (const i of st.levend) if (i >= st.tot) st.levend.delete(i);
  let html = '';
  for (let i = 0; i < st.tot; i++) {
    if (!st.levend.has(i) && st.hoog[i] > 0) { html += leegHtml(st, i); continue }
    st.levend.add(i); html += blokHtml(st, i);
  }
  nakijken();
  return `<div class="venster" data-venster="${esc(id)}">${html}</div>`;
}

/**
 * Wat moet er gebeuren? geo: per blok in de pagina {top, h} (in pixels, vanaf de bovenkant van de lijst);
 * levend: blokken met inhoud; van/tot: het gebied dat klaar moet staan (scherm + marge).
 * Geeft {laden, legen, erbij}: blokken om te tekenen, blokken om leeg te maken, en of er onderaan blokken bij moeten.
 */
export function beslis(geo, levend, van, tot) {
  const laden = [], legen = [];
  geo.forEach((g, i) => {
    const binnen = g.top + g.h > van && g.top < tot;
    if (binnen && !levend.has(i)) laden.push(i);
    else if (!binnen && levend.has(i)) legen.push(i);
  });
  const laatste = geo[geo.length - 1];
  return { laden, legen, erbij: !laatste || laatste.top + laatste.h < tot };
}

/** Breng één lijst in orde met waar je nu bent. Alleen als hij echt in beeld kan zijn (niet in een verborgen tab). */
function bijwerken(st) {
  const box = st.box;
  if (!box || !box.isConnected || !box.offsetParent) return;
  const sc = box.closest(SCROLLERS); if (!sc) return;
  const blokken = box.children, H = sc.clientHeight || innerHeight;
  const boven = sc.getBoundingClientRect().top - box.getBoundingClientRect().top;   // bovenkant van het scherm, gezien vanaf de lijst
  const van = boven - H * VENSTER.marge, tot = boven + H * (1 + VENSTER.marge);
  if (st.breedte && box.clientWidth !== st.breedte) st.hoog = [];                     // andere breedte: oude hoogtes kloppen niet meer
  st.breedte = box.clientWidth;

  // 1. lezen (één keer opmaak berekenen)
  const geo = [];
  for (let i = 0; i < blokken.length; i++) geo.push({ top: blokken[i].offsetTop, h: blokken[i].offsetHeight });
  // net opnieuw getekend en een blok boven het scherm is hoger of lager geworden: zo meteen terugschuiven, zodat wat je ziet blijft staan
  let schuif = 0;
  for (const i of st.levend) if (geo[i] && st.hoog[i] > 0 && geo[i].top + geo[i].h <= boven + 1 && geo[i].h !== st.hoog[i]) schuif += geo[i].h - st.hoog[i];

  // 2. schrijven: verre blokken leeg (met hun precieze hoogte), nabije blokken tekenen
  const { laden, legen, erbij } = beslis(geo, st.levend, van, tot), nieuw = [];
  for (const i of legen) {
    const el = blokken[i]; st.hoog[i] = geo[i].h; st.levend.delete(i);
    el.innerHTML = ''; el.classList.add('vleeg'); el.style.height = geo[i].h + 'px'; el.setAttribute('aria-hidden', 'true');
  }
  for (const i of laden) {
    const el = blokken[i]; st.levend.add(i); nieuw.push(i);
    el.innerHTML = inhoud(st, i); el.classList.remove('vleeg'); el.style.height = ''; el.removeAttribute('aria-hidden');
  }
  let nogMeer = false;
  if (erbij && st.tot < aantalBlokken(st.items.length)) {
    const tot2 = Math.min(aantalBlokken(st.items.length), st.tot + VENSTER.perKeer);
    let html = '';
    for (let i = st.tot; i < tot2; i++) { st.levend.add(i); nieuw.push(i); html += blokHtml(st, i) }
    box.insertAdjacentHTML('beforeend', html); st.tot = tot2;
    nogMeer = st.tot < aantalBlokken(st.items.length);
  }

  // 3. hoogtes onthouden; een getekend blok boven het scherm dat anders uitvalt dan zijn lege plek: terugschuiven
  for (const i of st.levend) if (!nieuw.includes(i) && geo[i]) st.hoog[i] = geo[i].h;
  for (const i of nieuw) {
    const h = blokken[i].offsetHeight;
    if (geo[i] && geo[i].top + geo[i].h <= boven + 1) schuif += h - geo[i].h;
    st.hoog[i] = h;
  }
  if (schuif) sc.scrollTop += schuif;
  // nog niet genoeg onderaan (bijv. een heel hoog scherm): het volgende beeld verder
  if (nogMeer && !beeld) beeld = requestAnimationFrame(() => { beeld = 0; nakijken() });
}

/** Alle lijsten in beeld nakijken, na de huidige code (dus ook na een scrollTo of het wisselen van tab). */
export function nakijken() {
  if (gepland || typeof document === 'undefined') return;
  gepland = true;
  queueMicrotask(() => {
    gepland = false;
    for (const st of staten.values()) {
      const box = document.querySelector(`.venster[data-venster="${CSS.escape(st.id)}"]`);
      if (box) { st.box = box; koppelScroller(box.closest(SCROLLERS)) }
      bijwerken(st);
    }
  });
}

function koppelScroller(sc) {
  if (!sc || gekoppeld.has(sc)) return;
  gekoppeld.add(sc);
  sc.addEventListener('scroll', () => { for (const st of staten.values()) if (st.box && sc.contains(st.box)) bijwerken(st) }, { passive: true });
}

if (typeof addEventListener === 'function' && typeof document !== 'undefined') addEventListener('resize', nakijken);

/** Voor tests: alles vergeten. */
export const _staten = staten;
