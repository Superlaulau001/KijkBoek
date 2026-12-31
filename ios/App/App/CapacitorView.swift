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
    private var vangnet: DispatchWorkItem?
    private let startklok = Startklok()

    override func viewDidLoad() {
        webView?.configuration.userContentController.add(self, name: "opening")
        houdVast(zacht: false)   // het opstartscherm van iOS staat er al: precies hetzelfde, dus meteen
        super.viewDidLoad()      // begint met laden
        NotificationCenter.default.addObserver(self, selector: #selector(weerVoor), name: UIApplication.didBecomeActiveNotification, object: nil)
        laden = webView?.observe(\.isLoading, options: [.new]) { [weak self] _, stand in
            if stand.newValue == true { self?.houdVast(zacht: true) }
        }
        webView?.scrollView.delegate = self
        for naam in [UIResponder.keyboardWillShowNotification, UIResponder.keyboardWillChangeFrameNotification, UIResponder.keyboardWillHideNotification] {
            NotificationCenter.default.addObserver(self, selector: #selector(toetsenbord), name: naam, object: nil)
        }
    }

    /// Het toetsenbord gaat bewegen. Dat vertellen we de pagina, dan schuift ze er precies gelijk mee op (src/core/toetsenbord.js). In twee keer:
    /// - meteen als iOS het aankondigt: hoe hoog het wordt. Dan zet de pagina alles alvast klaar, want iOS zelf is daarna even druk met het toetsenbord.
    /// - zodra het vertrekt: hoe laat dat was. Hoelang dat na de aankondiging is verschilt, en zelf ziet de pagina het niet. Daarom laten we een onzichtbaar
    ///   laagje tegelijk vertrekken, en van dat laagje horen we de starttijd.
    @objc private func toetsenbord(_ melding: Notification) {
        guard let webView, let eind = melding.userInfo?[UIResponder.keyboardFrameEndUserInfoKey] as? CGRect else { return }
        let weg = melding.name == UIResponder.keyboardWillHideNotification || eind.isEmpty
        let hoog = weg ? 0 : max(0, webView.bounds.maxY - webView.convert(eind, from: nil).minY)
        let duur = melding.userInfo?[UIResponder.keyboardAnimationDurationUserInfoKey] as? Double ?? 0
        vertel(hoog: hoog, duur: duur, begin: 0)
        startklok.meet(in: view.layer) { [weak self] vertrok in
            self?.vertel(hoog: hoog, duur: duur, begin: (Date().timeIntervalSince1970 - (CACurrentMediaTime() - vertrok)) * 1000)
        }
    }

    private func vertel(hoog: CGFloat, duur: Double, begin: Double) {
        webView?.evaluateJavaScript("dispatchEvent(new CustomEvent('toetsenbord',{detail:{hoog:\(hoog),duur:\(duur),begin:\(begin)}}))")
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
        startVangnet()
    }

    /// Vangnet: meldt de pagina zich nooit, dan mag dit scherm de app niet blijven bedekken. Telt alleen als de app voor staat: op de
    /// achtergrond laadt de pagina niet, en dan was dit scherm bij het terugkomen al weg terwijl er nog niets getekend was.
    private func startVangnet() {
        vangnet?.cancel()
        let werk = DispatchWorkItem { [weak self] in
            if UIApplication.shared.applicationState == .active { self?.laatLos() }
        }
        vangnet = werk
        DispatchQueue.main.asyncAfter(deadline: .now() + 10, execute: werk)
    }

    @objc private func weerVoor() {
        if opstartscherm != nil { startVangnet() }
    }

    func userContentController(_ userContentController: WKUserContentController, didReceive message: WKScriptMessage) {
        laatLos()
    }

    private func laatLos() {
        guard let scherm = opstartscherm else { return }
        opstartscherm = nil
        vangnet?.cancel()
        UIView.animate(withDuration: 0.15, animations: { scherm.alpha = 0 }, completion: { _ in scherm.removeFromSuperview() })
    }
}

/// De pagina blijft staan. Tik je in een tekstvak, dan schuift iOS zelf de hele pagina omhoog, met de kop erbij. Fillem maakt zelf ruimte voor het
/// toetsenbord, dus dat zetten we meteen terug: dan zie je er niets van. (De pagina als geheel rolt nooit, alleen de vakken erin.)
extension OpeningViewController: UIScrollViewDelegate {
    func scrollViewDidScroll(_ scrollView: UIScrollView) {
        if scrollView.contentOffset != .zero { scrollView.contentOffset = .zero }
    }

    /// Niet inzoomen met twee vingers. Dit deed Capacitor; dat luistert niet meer nu wij dat doen.
    func scrollViewWillBeginZooming(_ scrollView: UIScrollView, with view: UIView?) {
        scrollView.pinchGestureRecognizer?.isEnabled = false
    }
}

/// Vertelt wanneer een beweging die nu begint echt vertrekt.
private final class Startklok: NSObject, CAAnimationDelegate {
    private let laag = CALayer()
    private var wachten: [(CFTimeInterval) -> Void] = []

    func meet(in vak: CALayer, _ klaar: @escaping (CFTimeInterval) -> Void) {
        if laag.superlayer == nil { vak.addSublayer(laag) }
        wachten.append(klaar)
        let beweging = CABasicAnimation(keyPath: "opacity")
        beweging.fromValue = 0
        beweging.toValue = 0
        beweging.delegate = self
        laag.add(beweging, forKey: "start")
    }

    func animationDidStart(_ beweging: CAAnimation) {
        let vertrok = beweging.beginTime > 0 ? beweging.beginTime : CACurrentMediaTime(), klaar = wachten
        wachten = []
        klaar.forEach { $0(vertrok) }
    }
}
