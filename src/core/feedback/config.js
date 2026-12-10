// Koppel hier per gebeurtenis een trilling, geluid en/of animatie. Leeg = niets.
//   haptic: 'licht' | 'middel' | 'zwaar' | 'selectie' | 'gelukt' | 'waarschuwing' | 'fout'
//   sound:  bestandsnaam in public/sounds/ (bijv. 'tik.mp3')
//   anim:   naam van een animatie die een feature registreert met onAnim()
export const FEEDBACK = {
  'film-beoordeeld': { haptic: 'gelukt' }, 'cijfer-bijgewerkt': { haptic: 'licht' },
  'toegevoegd-aan-kijklijst': { haptic: 'licht' },
  'van-kijklijst-gehaald': { haptic: 'licht' },
  'lijst-gewijzigd': { haptic: 'licht' },
  'ster-tik': { haptic: 'selectie' },        // alleen als het cijfer echt verandert
  'tab-wissel': {},                          // ontwerpfase: hier aanzetten als je wilt
  'sheet-open': {},
  'mijlpaal': { haptic: 'gelukt' },
  'gelukt': {},
  'fout': { haptic: 'fout' }
};
