import Foundation

/// What differs between the three apps, read from each target's Info.plist.
enum Site {
    private static func text(_ key: String) -> String { Bundle.main.object(forInfoDictionaryKey: key) as? String ?? "" }
    static let host = text("FamilyHost")
    static let hasAlerts = text("FamilyAlerts") == "YES"
    /// Radar draws its own swipe back. The other two are ordinary pages and use the system's.
    static let ownGestures = text("FamilyOwnGestures") == "YES"
    static let name = text("CFBundleDisplayName")
    static var home: URL {
        #if DEBUG
        // UI tests can point a debug build at a local copy. Release builds always open the live site.
        if let other = ProcessInfo.processInfo.environment["FAMILY_URL"], let url = URL(string: other) { return url }
        #endif
        return URL(string: "https://\(host)/")!
    }
    static func owns(_ url: URL) -> Bool { url.host == home.host }
}
