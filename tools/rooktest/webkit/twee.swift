// Twee tabbladen in WebKit (de motor van Safari): twee WKWebViews met samen één opslag. Stappen: [[wie, naam, code], ...], om de beurt.
// Hoort bij draai.mjs, dat dit bestand bouwt en start.
import Cocoa
import WebKit

let a = CommandLine.arguments, url = URL(string: a[1])!
let initJS = try! String(contentsOfFile: a[2], encoding: .utf8)
let stappen = try! JSONSerialization.jsonObject(with: Data(contentsOf: URL(fileURLWithPath: a[3]))) as! [[String]]
let opslag = WKWebsiteDataStore.nonPersistent()
func zeg(_ o: [String: Any]) { print(String(data: try! JSONSerialization.data(withJSONObject: o, options: [.sortedKeys]), encoding: .utf8)!); fflush(stdout) }
func zetBool(_ o: NSObject, _ sel: String, _ v: Bool) {
  let s = NSSelectorFromString(sel); guard o.responds(to: s), let m = class_getInstanceMethod(type(of: o), s) else { return }
  typealias F = @convention(c) (AnyObject, Selector, Bool) -> Void
  unsafeBitCast(method_getImplementation(m), to: F.self)(o, s, v)
}
/// Een map op capacitor://localhost, zoals Capacitor dat in de iOS-app doet: een pad zonder extensie is de app zelf. Voor app.mjs.
final class AppMap: NSObject, WKURLSchemeHandler, WKScriptMessageHandler {
  let map: URL; init(_ pad: String) { map = URL(fileURLWithPath: pad) }
  static let soort = ["html": "text/html", "js": "text/javascript", "css": "text/css", "json": "application/json", "svg": "image/svg+xml", "png": "image/png", "webp": "image/webp", "woff2": "font/woff2"]
  func webView(_ w: WKWebView, start t: WKURLSchemeTask) {
    let u = t.request.url!, f = u.pathExtension.isEmpty ? map.appendingPathComponent("index.html") : map.appendingPathComponent(u.path), d = try? Data(contentsOf: f)
    if d == nil { zeg(["ontbreekt": u.path]) }
    t.didReceive(HTTPURLResponse(url: u, statusCode: d == nil ? 404 : 200, httpVersion: nil, headerFields: ["Content-Type": AppMap.soort[f.pathExtension] ?? "application/octet-stream"])!); t.didReceive(d ?? Data()); t.didFinish()
  }
  func webView(_ w: WKWebView, stop t: WKURLSchemeTask) {}
  func userContentController(_ c: WKUserContentController, didReceive m: WKScriptMessage) {}   // de native kant antwoordt niet
}
let appMap = url.scheme == "capacitor" ? AppMap(a[4]) : nil
var vensters: [NSWindow] = []
@MainActor func tabblad(_ x: CGFloat) -> WKWebView {
  let cfg = WKWebViewConfiguration()
  cfg.userContentController.addUserScript(WKUserScript(source: initJS, injectionTime: .atDocumentStart, forMainFrameOnly: true))
  if let m = appMap { cfg.setURLSchemeHandler(m, forURLScheme: "capacitor"); cfg.userContentController.add(m, name: "bridge") }
  cfg.websiteDataStore = opslag; cfg.preferences.inactiveSchedulingPolicy = .none
  for k in ["_setHiddenPageDOMTimerThrottlingEnabled:", "_setHiddenPageDOMTimerThrottlingAutoIncreases:", "_setPageVisibilityBasedProcessSuppressionEnabled:"] { zetBool(cfg.preferences, k, false) }
  let wv = WKWebView(frame: NSRect(x: 0, y: 0, width: 390, height: 844), configuration: cfg); zetBool(wv, "_setWindowOcclusionDetectionEnabled:", false)
  let v = NSWindow(contentRect: NSRect(x: x, y: 0, width: 390, height: 844), styleMask: [.borderless], backing: .buffered, defer: false)
  v.contentView = wv; v.orderFrontRegardless(); vensters.append(v); return wv
}
@MainActor func klaar(_ w: WKWebView) async {
  for _ in 0..<200 {
    try? await Task.sleep(nanoseconds: 60_000_000)
    if let r = try? await w.callAsyncJavaScript("return document.readyState === 'complete' && (window.__kb ? __kb.store.status().opslag !== 'dicht' : \(appMap != nil) && !!document.querySelector('#tabs') && !document.querySelector('#intro'))", arguments: [:], contentWorld: .page) as? Bool, r { break }
  }
  try? await Task.sleep(nanoseconds: 400_000_000)
}
let app = NSApplication.shared; app.setActivationPolicy(.accessory)
Task { @MainActor in
  let A = tabblad(-2000), B = tabblad(-2500)
  A.load(URLRequest(url: url)); await klaar(A)
  for s in stappen {
    let w = s[0] == "A" ? A : B
    if s[2] == "laad" || s[2].hasPrefix("laad ") { w.load(URLRequest(url: URL(string: s[2] == "laad" ? a[1] : String(s[2].dropFirst(5)), relativeTo: url)!)); try? await Task.sleep(nanoseconds: 200_000_000); await klaar(w); continue }
    if s[2] == "herlaad" { w.reload(); try? await Task.sleep(nanoseconds: 200_000_000); await klaar(w); continue }
    if s[2] == "wacht" { try? await Task.sleep(nanoseconds: 700_000_000); await klaar(w); continue }   // de app laadt zichzelf opnieuw
    if s[2] == "terug" || s[2] == "vooruit" { _ = s[2] == "terug" ? w.goBack() : w.goForward(); try? await Task.sleep(nanoseconds: 200_000_000); await klaar(w); continue }
    do { zeg([s[1]: try await w.callAsyncJavaScript(s[2], arguments: [:], contentWorld: .page) ?? NSNull()]) } catch { zeg([s[1]: "FOUT: \((error as NSError).userInfo["WKJavaScriptExceptionMessage"] ?? error)"]) }
  }
  exit(0)
}
DispatchQueue.main.asyncAfter(deadline: .now() + 60) { print("{\"fout\":\"TIMEOUT\"}"); exit(1) }
app.run()
