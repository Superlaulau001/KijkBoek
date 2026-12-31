/** Een <video> van Safari, zonder browser: onthoudt wat de speler ermee doet. */
export class Film extends EventTarget {
  paused = true; muted = false; currentTime = 0; src = ''; gespeeld = 0;
  canPlayType() { return 'maybe' }
  play() { this.gespeeld++; if (this.weiger) return Promise.reject(Object.assign(new Error('eerst klikken'), { name: 'NotAllowedError' })); this.paused = false; return Promise.resolve() }
  load() { this.geladen = (this.geladen ?? 0) + 1 }
  removeAttribute(naam) { if (naam === 'src') this.src = '' }
  pause() { this.paused = true }
  webkitDisplayingFullscreen = false;   // de speler van Apple op een iPhone
  webkitEnterFullscreen() { this.webkitDisplayingFullscreen = true }
  webkitExitFullscreen() { this.webkitDisplayingFullscreen = false }
  meld(naam) { this.dispatchEvent(new Event(naam)) }
}
