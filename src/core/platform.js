// Waar draait de app? In de iOS-app (Capacitor) zet de native kant `window.Capacitor` klaar vóór onze code start.
/** true in de iOS-app, false in de browser of als PWA. */
export const isNative = (g = globalThis) => !!g.Capacitor?.isNativePlatform?.();
