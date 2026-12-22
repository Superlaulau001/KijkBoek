import SwiftUI
import Capacitor
import WebKit

public struct CapacitorView: UIViewControllerRepresentable {
    public func makeUIViewController(context: Context) -> CAPBridgeViewController {
        OpeningViewController()
    }

    public func updateUIViewController(_ vc: CAPBridgeViewController, context: Context) {}
}

/// Openen zonder sprong. Bij je tik op het icoon laat iOS het opstartscherm zien (LaunchScreen.storyboard: blauw met de spoel).
/// Daarna duurt het nog even voordat de webpagina iets getekend heeft: dan was het scherm leeg, en sprong de spoel er ineens in.
/// Daarom ligt hetzelfde opstartscherm hier over de pagina, tot die haar eigen spoel op dezelfde plek heeft staan en dat meldt
/// (meldSpoel in src/core/opening.js). De overgang naar de app zelf doet de webpagina.
/// Zo gaat het elke keer dat de pagina laadt: ook als iOS haar op de achtergrond gestopt had, en na het kiezen van een andere taal.
final class OpeningViewController: CAPBridgeViewController, WKScriptMessageHandler {
    private var opstartscherm: UIView?
    private var laden: NSKeyValueObservation?

    override func viewDidLoad() {
        webView?.configuration.userContentController.add(self, name: "opening")
        houdVast(zacht: false)   // het opstartscherm van iOS staat er al: precies hetzelfde, dus meteen
        super.viewDidLoad()      // begint met laden
        laden = webView?.observe(\.isLoading, options: [.new]) { [weak self] _, stand in
            if stand.newValue == true { self?.houdVast(zacht: true) }
        }
    }

    private func houdVast(zacht: Bool) {
        guard opstartscherm == nil, let webView,
              let scherm = UIStoryboard(name: "LaunchScreen", bundle: .main).instantiateInitialViewController()?.view else { return }
        scherm.frame = webView.bounds
        scherm.autoresizingMask = [.flexibleWidth, .flexibleHeight]
        scherm.isUserInteractionEnabled = false
        scherm.alpha = zacht ? 0 : 1
        webView.addSubview(scherm)
        opstartscherm = scherm
        if zacht { UIView.animate(withDuration: 0.15) { scherm.alpha = 1 } }
        // vangnet: meldt de pagina zich nooit, dan mag dit scherm de app niet blijven bedekken
        DispatchQueue.main.asyncAfter(deadline: .now() + 10) { [weak self, weak scherm] in
            if let scherm, scherm === self?.opstartscherm { self?.laatLos() }
        }
    }

    func userContentController(_ userContentController: WKUserContentController, didReceive message: WKScriptMessage) {
        laatLos()
    }

    private func laatLos() {
        guard let scherm = opstartscherm else { return }
        opstartscherm = nil
        UIView.animate(withDuration: 0.15, animations: { scherm.alpha = 0 }, completion: { _ in scherm.removeFromSuperview() })
    }
}
