// De zaal en wie er zit. licht = hoe sterk zaallicht, voetlicht en doek meetellen, en de belichting van het beeld.
export const ZALEN = [
  { id: 'loges', naam: 'De loges', licht: { zaal: 1, voet: 4.2, doek: 1.1, belichting: 1.2, tint: [1.02, 1, .95], plooien: .4 } }
];
// plek = [rij, stoel]
export const VRIENDEN = [['Puck', 6], ['Milan', 7], ['Jip', 9], ['Roos', 10], ['Fenna', 12], ['Omar', 4]].map(([naam, i]) => ({ naam, plek: [3, i] }));
