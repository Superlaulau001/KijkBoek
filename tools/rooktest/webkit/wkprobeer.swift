// WebKit-probeer: laadt een pagina in een echte WKWebView (zelfde engine als de iOS-app), met een init-script,
// en draait daarna JS-stappen (async functies) uit een bestand. Uitvoer: JSON per stap.
// swiftc wkprobeer.swift -o wkprobeer && ./wkprobeer <url> <init.js> <stappen.json> [<bestand-als-argument>]
import Cocoa
import WebKit

let a = CommandLine.arguments
let url = URL(string: a[1])!
let initJS = try! String(contentsOfFile: a[2], encoding: .utf8)
let stappen = try! JSONSerialization.jsonObject(with: Data(contentsOf: URL(fileURLWithPath: a[3]))) as! [[String]]
let extra = a.count > 4 ? try! String(contentsOfFile: a[4], encoding: .utf8) : ""

class Run: NSObject, WKNavigationDelegate, WKUIDelegate {
  let wv: WKWebView; var gestart = false
  init(_ wv: WKWebView) { self.wv = wv }
  func webView(_ w: WKWebView, didFinish n: WKNavigation!) {
    if gestart { return }; gestart = true
    Task { @MainActor in
      try? await Task.sleep(nanoseconds: 4_000_000_000)
      var uit: [String: Any] = [:]
      for s in stappen {
        do {
          let r = try await w.callAsyncJavaScript(s[1], arguments: ["extra": extra], contentWorld: .page)
          uit[s[0]] = r ?? NSNull()
          if let d = try? JSONSerialization.data(withJSONObject: [s[0]: r ?? NSNull()], options: [.sortedKeys]) { FileHandle.standardError.write(d); FileHandle.standardError.write("\n".data(using: .utf8)!) }
          if s[0].hasPrefix("herlaad") { w.reload(); try? await Task.sleep(nanoseconds: 9_000_000_000) }
        } catch { uit[s[0]] = "FOUT: \(error)" }
      }
      let d = try! JSONSerialization.data(withJSONObject: uit, options: [.prettyPrinted, .sortedKeys])
      print(String(data: d, encoding: .utf8)!)
      exit(0)
    }
  }
}

let app = NSApplication.shared
app.setActivationPolicy(.accessory)
let cfg = WKWebViewConfiguration()
cfg.userContentController.addUserScript(WKUserScript(source: initJS, injectionTime: .atDocumentStart, forMainFrameOnly: true))
cfg.websiteDataStore = .nonPersistent()
// Niet afremmen als het venster niet zichtbaar is (staat buiten beeld): anders lijken timers 1 s vast te zitten.
if #available(macOS 14.0, *) { cfg.preferences.inactiveSchedulingPolicy = .none }
func zetBool(_ o: NSObject, _ sel: String, _ v: Bool) {
  let s = NSSelectorFromString(sel)
  guard o.responds(to: s), let m = class_getInstanceMethod(type(of: o), s) else { FileHandle.standardError.write("geen \(sel)\n".data(using: .utf8)!); return }
  typealias F = @convention(c) (AnyObject, Selector, Bool) -> Void
  unsafeBitCast(method_getImplementation(m), to: F.self)(o, s, v)
}
for k in ["_setHiddenPageDOMTimerThrottlingEnabled:", "_setHiddenPageDOMTimerThrottlingAutoIncreases:", "_setPageVisibilityBasedProcessSuppressionEnabled:"] { zetBool(cfg.preferences, k, false) }
let wv = WKWebView(frame: NSRect(x: 0, y: 0, width: 390, height: 844), configuration: cfg)
zetBool(wv, "_setWindowOcclusionDetectionEnabled:", false)
wv.customUserAgent = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148"
let venster = NSWindow(contentRect: NSRect(x: -2000, y: 0, width: 390, height: 844), styleMask: [.borderless], backing: .buffered, defer: false)
venster.contentView = wv
venster.orderFrontRegardless()
let r = Run(wv); wv.navigationDelegate = r
wv.load(URLRequest(url: url))
let maxTijd = Double(ProcessInfo.processInfo.environment["WK_TIMEOUT"] ?? "280") ?? 280
DispatchQueue.main.asyncAfter(deadline: .now() + maxTijd) { print("{\"fout\":\"TIMEOUT\"}"); exit(1) }
app.run()
