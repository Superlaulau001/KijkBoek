// De film van de proef. Dit is de enige plek met zijn adres: de beveiligingsregels van de pagina (filmCsp in tools/pwa-plugin.js) lezen het hier ook.
// Tears of Steel (2012) is een open film van de Blender Foundation, met licentie CC BY 3.0: je mag hem laten zien als erbij staat van wie hij is.
// Hij komt van een testserver van Unified Streaming. Die is niet van ons, dus het adres kan zomaar verdwijnen.
export const TESTFILM = {
  src: 'https://demo.unified-streaming.com/k8s/features/stable/video/tears-of-steel/tears-of-steel-multiple-subtitles.ism/.m3u8',
  titel: 'Tears of Steel',
  maker: 'Ian Hubert',
  jaar: 2012,
  minuten: 12,
  duur: 734,   // seconden: zo weet de klok wanneer hij afgelopen is
  van: 'Blender Foundation',
  site: 'https://mango.blender.org/',
  licentie: 'CC BY 3.0',
  licentieSite: 'https://creativecommons.org/licenses/by/3.0/'
};
