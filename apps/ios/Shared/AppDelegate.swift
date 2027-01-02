import UIKit
import UserNotifications

@main
final class AppDelegate: UIResponder, UIApplicationDelegate, UNUserNotificationCenterDelegate {
    func application(_ application: UIApplication, didFinishLaunchingWithOptions options: [UIApplication.LaunchOptionsKey: Any]?) -> Bool {
        if Site.hasAlerts {
            AlertWatch.register()
            UNUserNotificationCenter.current().delegate = self
        }
        return true
    }

    func userNotificationCenter(_ center: UNUserNotificationCenter, didReceive response: UNNotificationResponse) async {
        guard let sym = response.notification.request.content.userInfo["sym"] as? String,
              let path = sym.addingPercentEncoding(withAllowedCharacters: .alphanumerics) else { return }
        await MainActor.run { SceneDelegate.open(path: "company/\(path)") }
    }

    func userNotificationCenter(_ center: UNUserNotificationCenter, willPresent notification: UNNotification) async -> UNNotificationPresentationOptions { [.banner, .sound] }
}

final class SceneDelegate: UIResponder, UIWindowSceneDelegate {
    var window: UIWindow?
    private static var pending: String?

    static func open(path: String) {
        let screen = UIApplication.shared.connectedScenes.compactMap { ($0.delegate as? SceneDelegate)?.window?.rootViewController as? WebViewController }.first
        if let screen { screen.open(path: path) } else { pending = path }
    }

    func scene(_ scene: UIScene, willConnectTo session: UISceneSession, options: UIScene.ConnectionOptions) {
        guard let scene = scene as? UIWindowScene else { return }
        let window = UIWindow(windowScene: scene)
        window.rootViewController = WebViewController(start: Self.pending)
        Self.pending = nil
        window.makeKeyAndVisible()
        self.window = window
    }

    func sceneDidEnterBackground(_ scene: UIScene) { if Site.hasAlerts { AlertWatch.schedule() } }
    func sceneWillEnterForeground(_ scene: UIScene) { (window?.rootViewController as? WebViewController)?.returned() }
}
