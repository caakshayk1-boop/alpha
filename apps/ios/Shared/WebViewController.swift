import SafariServices
import UIKit
import WebKit

/// The site, full screen, with what a browser would otherwise supply: a launch cover, an offline page with Retry, haptics,
/// the share sheet for saved files, a status bar that follows the page, and links that leave the app opened outside it.
final class WebViewController: UIViewController {
    private let start: String?
    private var web: WKWebView!
    private let cover = UIView(), mark = UIImageView(image: UIImage(named: "LaunchMark"))
    private let problem = UIStackView()
    private var tint: NSKeyValueObservation?
    private var bar: UIStatusBarStyle = .default { didSet { setNeedsStatusBarAppearanceUpdate() } }
    private var failed: URL?
    private var saved: [ObjectIdentifier: URL] = [:]

    init(start: String?) { self.start = start; super.init(nibName: nil, bundle: nil) }
    required init?(coder: NSCoder) { fatalError("Not used") }
    override var preferredStatusBarStyle: UIStatusBarStyle { bar }

    override func viewDidLoad() {
        super.viewDidLoad()
        view.backgroundColor = UIColor(named: "Launch")
        buildWeb(); buildCover(); buildProblem()
        load(start.map { Site.home.appendingPathComponent($0) } ?? Site.home)
    }

    private func buildWeb() {
        let setup = WKWebViewConfiguration()
        setup.applicationNameForUserAgent = "AskAkshayApp/1.0"
        // App-bound: service workers run, so the last edition opens offline.
        setup.limitsNavigationsToAppBoundDomains = Site.home.host == Site.host
        setup.allowsInlineMediaPlayback = true
        setup.userContentController.add(Relay(self), name: "family")
        // The family's web launcher has no place inside one app.
        let script = "(()=>{document.documentElement.classList.add('in-app');const s=new CSSStyleSheet();s.replaceSync('gitx-dock{display:none!important}button,a,summary,[role=button]{-webkit-touch-callout:none;-webkit-user-select:none;user-select:none}');document.adoptedStyleSheets=[...document.adoptedStyleSheets,s]})()"
        setup.userContentController.addUserScript(WKUserScript(source: script, injectionTime: .atDocumentStart, forMainFrameOnly: true))
        web = WKWebView(frame: view.bounds, configuration: setup)
        web.autoresizingMask = [.flexibleWidth, .flexibleHeight]
        web.navigationDelegate = self
        web.uiDelegate = self
        web.isOpaque = false
        web.backgroundColor = .clear
        web.scrollView.contentInsetAdjustmentBehavior = .never
        web.allowsBackForwardNavigationGestures = !Site.ownGestures
        web.allowsLinkPreview = false
        if !Site.ownGestures {
            let pull = UIRefreshControl()
            pull.addTarget(self, action: #selector(pulled), for: .valueChanged)
            web.scrollView.refreshControl = pull
        } else {
            web.scrollView.bounces = false
        }
        #if DEBUG
        web.isInspectable = true
        #endif
        view.addSubview(web)
        tint = web.observe(\.themeColor) { [weak self] web, _ in MainActor.assumeIsolated { self?.follow(web.themeColor) } }
    }

    private func buildCover() {
        cover.frame = view.bounds
        cover.autoresizingMask = [.flexibleWidth, .flexibleHeight]
        cover.backgroundColor = UIColor(named: "Launch")
        mark.translatesAutoresizingMaskIntoConstraints = false
        cover.addSubview(mark)
        NSLayoutConstraint.activate([mark.centerXAnchor.constraint(equalTo: cover.centerXAnchor), mark.centerYAnchor.constraint(equalTo: cover.centerYAnchor)])
        view.addSubview(cover)
    }

    private func buildProblem() {
        let title = UILabel(), text = UILabel()
        title.text = "\(Site.name) could not load"
        title.font = .preferredFont(forTextStyle: .title2).bold()
        text.text = "Check the connection and try again. Anything you saved is still on this phone."
        text.font = .preferredFont(forTextStyle: .body)
        text.textColor = .secondaryLabel
        for label in [title, text] { label.numberOfLines = 0; label.textAlignment = .center; label.adjustsFontForContentSizeCategory = true }
        var look = UIButton.Configuration.filled()
        look.title = "Try again"; look.cornerStyle = .large; look.buttonSize = .large
        let retry = UIButton(configuration: look, primaryAction: UIAction { [weak self] _ in self?.retry() })
        problem.axis = .vertical; problem.spacing = 14; problem.alignment = .center
        for item in [title, text, retry] { problem.addArrangedSubview(item) }
        problem.setCustomSpacing(26, after: text)
        problem.translatesAutoresizingMaskIntoConstraints = false
        problem.isHidden = true
        view.addSubview(problem)
        NSLayoutConstraint.activate([problem.centerYAnchor.constraint(equalTo: view.centerYAnchor), problem.leadingAnchor.constraint(equalTo: view.layoutMarginsGuide.leadingAnchor, constant: 12), problem.trailingAnchor.constraint(equalTo: view.layoutMarginsGuide.trailingAnchor, constant: -12)])
    }

    // MARK: Loading

    private func load(_ url: URL) { web.load(URLRequest(url: url, timeoutInterval: 25)) }
    func open(path: String) { load(Site.home.appendingPathComponent(path)) }
    @objc private func pulled() { web.reload() }
    private func retry() { problem.isHidden = true; cover.alpha = 1; mark.isHidden = false; load(failed ?? Site.home) }

    private func reveal() {
        web.scrollView.refreshControl?.endRefreshing()
        guard cover.alpha > 0 else { return }
        UIView.animate(withDuration: UIAccessibility.isReduceMotionEnabled ? 0 : 0.28, delay: 0.1) { self.cover.alpha = 0 }
    }

    private func show(error: Error, url: URL?) {
        web.scrollView.refreshControl?.endRefreshing()
        let code = (error as NSError).code
        // A cancelled load, or one handed to a download or another app, is not a failure.
        guard code != NSURLErrorCancelled, code != 102 else { return }
        failed = url
        // A page that is already up stays up; only an empty screen gets the message.
        guard web.url == nil || cover.alpha > 0 else { return }
        cover.alpha = 1; mark.isHidden = true; problem.isHidden = false
        UIAccessibility.post(notification: .screenChanged, argument: problem)
    }

    func returned() {
        if web.url == nil { return retry() }
        tell()
    }

    /// Hands alerts that fired in the background to the page, so it shows them as reached.
    private func tell() {
        guard Site.hasAlerts, !AlertWatch.hits.isEmpty, let data = try? JSONEncoder().encode(AlertWatch.hits), let json = String(data: data, encoding: .utf8) else { return }
        web.evaluateJavaScript("window.radarHits?.(\(json))===true") { done, _ in if done as? Bool == true { AlertWatch.hits = [] } }
    }

    private func follow(_ color: UIColor?) {
        guard let color else { return }
        var r: CGFloat = 0, g: CGFloat = 0, b: CGFloat = 0, a: CGFloat = 0
        color.getRed(&r, green: &g, blue: &b, alpha: &a)
        bar = 0.299 * r + 0.587 * g + 0.114 * b > 0.55 ? .darkContent : .lightContent
        view.backgroundColor = color
    }

    fileprivate func receive(_ body: Any) {
        guard let message = body as? [String: Any], let type = message["type"] as? String else { return }
        switch type {
        case "haptic":
            switch message["kind"] as? String {
            case "success": UINotificationFeedbackGenerator().notificationOccurred(.success)
            case "warning": UINotificationFeedbackGenerator().notificationOccurred(.warning)
            default: UIImpactFeedbackGenerator(style: .light).impactOccurred()
            }
        case "alerts" where Site.hasAlerts:
            guard let items = message["items"], JSONSerialization.isValidJSONObject(items), let data = try? JSONSerialization.data(withJSONObject: items), let alerts = try? JSONDecoder().decode([PriceAlert].self, from: data) else { return }
            AlertWatch.sync(alerts)
            tell()
        default: break
        }
    }

    private func leave(to url: URL) {
        if ["http", "https"].contains(url.scheme?.lowercased() ?? "") { present(SFSafariViewController(url: url), animated: true) }
        else if ["mailto", "tel"].contains(url.scheme?.lowercased() ?? "") { UIApplication.shared.open(url) }
    }
}

/// Keeps the web view from holding its controller alive.
private final class Relay: NSObject, WKScriptMessageHandler {
    weak var owner: WebViewController?
    init(_ owner: WebViewController) { self.owner = owner }
    func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage) {
        guard message.frameInfo.isMainFrame, message.frameInfo.securityOrigin.host == Site.home.host else { return }
        owner?.receive(message.body)
    }
}

extension WebViewController: WKNavigationDelegate {
    func webView(_ web: WKWebView, decidePolicyFor action: WKNavigationAction, decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
        if action.shouldPerformDownload { return decisionHandler(.download) }
        guard let url = action.request.url, action.targetFrame?.isMainFrame != false else { return decisionHandler(.allow) }
        if Site.owns(url) || ["about", "blob", "data"].contains(url.scheme ?? "") { return decisionHandler(.allow) }
        decisionHandler(.cancel)
        leave(to: url)
    }

    func webView(_ web: WKWebView, decidePolicyFor response: WKNavigationResponse, decisionHandler: @escaping (WKNavigationResponsePolicy) -> Void) {
        decisionHandler(response.canShowMIMEType ? .allow : .download)
    }

    func webView(_ web: WKWebView, didFinish navigation: WKNavigation!) { reveal() }
    func webView(_ web: WKWebView, didFail navigation: WKNavigation!, withError error: Error) { show(error: error, url: web.url) }
    func webView(_ web: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!, withError error: Error) {
        show(error: error, url: (error as NSError).userInfo[NSURLErrorFailingURLErrorKey] as? URL)
    }
    func webViewWebContentProcessDidTerminate(_ web: WKWebView) { web.reload() }
    func webView(_ web: WKWebView, navigationAction: WKNavigationAction, didBecome download: WKDownload) { download.delegate = self }
    func webView(_ web: WKWebView, navigationResponse: WKNavigationResponse, didBecome download: WKDownload) { download.delegate = self }
}

extension WebViewController: WKDownloadDelegate {
    func download(_ download: WKDownload, decideDestinationUsing response: URLResponse, suggestedFilename name: String, completionHandler: @escaping (URL?) -> Void) {
        let folder = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString)
        try? FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
        let file = folder.appendingPathComponent((name as NSString).lastPathComponent)
        saved[ObjectIdentifier(download)] = file
        completionHandler(file)
    }
    func downloadDidFinish(_ download: WKDownload) {
        guard let file = saved.removeValue(forKey: ObjectIdentifier(download)) else { return }
        present(UIActivityViewController(activityItems: [file], applicationActivities: nil), animated: true)
    }
    func download(_ download: WKDownload, didFailWithError error: Error, resumeData: Data?) {
        saved[ObjectIdentifier(download)] = nil
        ask("The file could not be saved", cancel: false) { _ in }
    }
}

extension WebViewController: WKUIDelegate {
    func webView(_ web: WKWebView, createWebViewWith setup: WKWebViewConfiguration, for action: WKNavigationAction, windowFeatures: WKWindowFeatures) -> WKWebView? {
        if let url = action.request.url { if Site.owns(url) { load(url) } else { leave(to: url) } }
        return nil
    }
    private func ask(_ message: String, cancel: Bool, done: @escaping (Bool) -> Void) {
        let alert = UIAlertController(title: nil, message: message, preferredStyle: .alert)
        if cancel { alert.addAction(UIAlertAction(title: "Cancel", style: .cancel) { _ in done(false) }) }
        alert.addAction(UIAlertAction(title: "OK", style: .default) { _ in done(true) })
        guard presentedViewController == nil else { return done(false) }
        present(alert, animated: true)
    }
    func webView(_ web: WKWebView, runJavaScriptAlertPanelWithMessage message: String, initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping () -> Void) { ask(message, cancel: false) { _ in completionHandler() } }
    func webView(_ web: WKWebView, runJavaScriptConfirmPanelWithMessage message: String, initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping (Bool) -> Void) { ask(message, cancel: true, done: completionHandler) }
}

private extension UIFont {
    func bold() -> UIFont { fontDescriptor.withSymbolicTraits(.traitBold).map { UIFont(descriptor: $0, size: 0) } ?? self }
}
