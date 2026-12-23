// naam -> adres op het canvas (volgorde van uploaden)
export const PL = Object.fromEntries(`a-baan 76a7720cf39b5ffd48ce6ee88ebaf460
a-bus e45f488f9d43fb0eb54560dd1bf8c199
a-cactus 2813e8478677ddd03f6b08bc08f07a32
a-duif a1c286ca1f773c328b1eded2df6d7897
a-hond 07e1c1fb25a05aa3adc35a8d6cc84ed1
a-hotel 89d40290771b8d8ac37699ef74ab04a9
a-kaas b2eebbe46098758bd565c9c03c3e0173
a-kamer 91d6ae92fb7607eb7b67e54a09dcf2be
a-kermis 1218297ccfa05aa6621c56c8c1fc5cf9
a-lange 3352cc47a9437946cf1fadaa05bd9441
a-maan 50ed8bb99274ed3ca964472432ddbc12
a-okapi dae8c5cf97f905eeaad991693f3144f9
a-perron 46959be7d022b915fc0a69a279ea1d04
a-pim 66898590ec0e1ddc0c55f4003c925d0c
a-radio 8c17ccd34cee20774380c0bb53ba86a9
a-regen ccf7ac06ac0375c880f6d228c237f927
a-saturnus cf8cae15dad0c064aee07acd5442fdb5
a-tornado f59609ef1cff355610ec015e5e4a77b2
a-walvis 39791e3cf5b8c966eeb2915c9fff1aa8
a-zes a8c140eb660da204f4f26319bd436974
a-zuid ad1b23ff62a10ef4b297232a2a923939
b-baan 0662ff56d745a4343c9af8e6645b35e3
b-bus 020f578ef419ef64f72c1e66d598ade9
b-duif e74481261fe4b2c1c1a6759482f20b60
b-hond 43b7f46ff0ca43b984d446aeff4b1302
b-hotel 58ce72a3f8d2a95802e6e6ec198a4516
b-kermis 0f8f0282cacac87682e2558a4c6bf453
b-maan d16cb7ad29ef6826773112c3bebbf8a6
b-okapi d6b15f3ec3bad1bab53cddf68b752273
b-perron 84ab40fbcad975c23962405dff96b78b
b-radio e09ef36443fcfecee0590503c36bc384
b-walvis 53c2a19ac7633b28686d4092bc8cdb72
b-zuid 23d9cdd121794d64cc3a56a5266f8296
m-klapper-blij 8959feff7db38852889d89857d1e6001
m-klapper-denken ab5d1a4f959b01148563f50dd4e855c0
m-klapper-rust fe08c0742aebcd2aa4af8d12528e8965
m-klapper-slapen f8c33e9f28027a875082b7af89eb9e16
m-spoel-rust 6fb34040c28f337fda9813a373a54232
f-kop eb0f3a945eda100f3001ba828287b5d9
f-marquee 056cded3b3fe1fd0149a18f4c7325ca6
f-tekst4 313a0deaff1ca835e73a750d90b26698
f-tekst7 7eee89443eda33cfa20f4078fa1e4ea8
a-vos 3bf05e98d4e4a68731c0bbf078551745
a-lepels f71b9ef0939ce975070decbd8bf4891e
a-thee 056c6f7d5c274523e2bf13995d6a8b1e
a-wol 7f56c6374e06e68b942dafb963a091fd
a-meer 7367ac6ffb6d5c2f1bb55d93738dfb79
a-nonna 35d3a87d83c050f2667379d285ebdb65`.split('\n').map(r => r.split(' ')));
/* Nieuwe beelden voor Ontdek: het echte adres komt er na het uploaden in (nieuw.json); tot die tijd een nepadres voor de proef. */
import { existsSync, readFileSync, readdirSync } from 'node:fs';
const N = new URL('./nieuw.json', import.meta.url).pathname, echt = existsSync(N) ? JSON.parse(readFileSync(N)) : {};
const nieuwe = [];
for (const f of readdirSync(new URL('../beeld/', import.meta.url).pathname)) { const k = f.replace(/\.webp$/, ''); if (f.endsWith('.webp') && !PL[k]) { PL[k] = echt[k] || 'nog-' + k; nieuwe.push(k) } }
/** Alles uit beeld/ dat niet al in de oude lijst stond. */
export const NIEUW = nieuwe;
