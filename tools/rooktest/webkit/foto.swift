// Foto's in WebKit (Safari en de iOS-app). Zie foto.mjs. foto <url> <init.js> <stappen.json> <breed> <hoog>
// stappen = [[javascript, bestand.png], …]; zonder bestand alleen uitvoeren; 'herlaad' = de pagina opnieuw laden.
import Cocoa
import WebKit
let a = CommandLine.arguments, breed = Double(a[4])!, hoog = Double(a[5])!
let stappen = try! JSONSerialization.jsonObject(with: Data(contentsOf: URL(fileURLWithPath: a[3]))) as! [[String]]
class Run: NSObject, WKNavigationDelegate {
  var klaar: CheckedContinuation<Void, Never>?
  func webView(_ w: WKWebView, didFinish n: WKNavigation!) { klaar?.resume(); klaar = nil }
  @MainActor func laad(_ w: WKWebView, _ doe: () -> Void) async { await withCheckedContinuation { c in klaar = c; doe() }; try? await Task.sleep(nanoseconds: 1_500_000_000) }
  @MainActor func alles(_ w: WKWebView) async {
    await laad(w) { w.load(URLRequest(url: URL(string: a[1])!)) }
    for s in stappen {
      if s[0] == "herlaad" { await laad(w) { w.reload() }; continue }
      do { _ = try await w.callAsyncJavaScript(s[0], arguments: [:], contentWorld: .page) } catch { print("MIS \(s.count > 1 ? s[1] : "stap"): \((error as NSError).userInfo["WKJavaScriptExceptionMessage"] ?? error)") }
      if s.count < 2 { continue }
      let c = WKSnapshotConfiguration(); c.afterScreenUpdates = true
      if let img = try? await w.takeSnapshot(configuration: c), let t = img.tiffRepresentation, let r = NSBitmapImageRep(data: t) { try? r.representation(using: .png, properties: [:])!.write(to: URL(fileURLWithPath: s[1])) }
    }
    exit(0)
  }
}
func zetBool(_ o: NSObject, _ sel: String, _ v: Bool) {
  let s = NSSelectorFromString(sel); guard o.responds(to: s), let m = class_getInstanceMethod(type(of: o), s) else { return }
  typealias F = @convention(c) (AnyObject, Selector, Bool) -> Void; unsafeBitCast(method_getImplementation(m), to: F.self)(o, s, v)
}
let app = NSApplication.shared; app.setActivationPolicy(.accessory)
let cfg = WKWebViewConfiguration(); cfg.websiteDataStore = .nonPersistent()
cfg.userContentController.addUserScript(WKUserScript(source: try! String(contentsOfFile: a[2], encoding: .utf8), injectionTime: .atDocumentStart, forMainFrameOnly: true))
// het venster staat buiten beeld: dan niet afremmen, anders lopen timers en bewegingen niet door
if #available(macOS 14.0, *) { cfg.preferences.inactiveSchedulingPolicy = .none }
for k in ["_setHiddenPageDOMTimerThrottlingEnabled:", "_setHiddenPageDOMTimerThrottlingAutoIncreases:", "_setPageVisibilityBasedProcessSuppressionEnabled:"] { zetBool(cfg.preferences, k, false) }
let vak = NSRect(x: 0, y: 0, width: breed, height: hoog), wv = WKWebView(frame: vak, configuration: cfg)
zetBool(wv, "_setWindowOcclusionDetectionEnabled:", false)
let venster = NSWindow(contentRect: NSRect(x: -6000, y: 0, width: breed, height: hoog), styleMask: [.borderless], backing: .buffered, defer: false)
venster.contentView = wv; venster.orderFrontRegardless()
let r = Run(); wv.navigationDelegate = r; Task { @MainActor in await r.alles(wv) }
DispatchQueue.main.asyncAfter(deadline: .now() + 170) { print("TIMEOUT"); exit(1) }
app.run()
