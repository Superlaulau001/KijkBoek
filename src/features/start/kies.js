// Welke films er op Start staan (puur, los te testen).
/** De eerste n populaire films die niet al ergens anders op Start staan. */
export function kiesPopulair(items, alGetoond, n = 8) { const ids = new Set(alGetoond.map(x => String(x.id))); return items.filter(x => !ids.has(String(x.id))).slice(0, n) }
