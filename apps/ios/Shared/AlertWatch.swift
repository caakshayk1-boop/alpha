import BackgroundTasks
import UserNotifications
import os

/// Keeps a copy of the reader's alerts, checks prices when iOS allows, and raises a notification on the phone itself.
enum AlertWatch {
    static let task = "com.askakshay.radar.alerts"
    private static let store = UserDefaults.standard, log = Logger(subsystem: "com.askakshay.radar", category: "alerts")

    static var alerts: [PriceAlert] {
        get { store.data(forKey: "alerts").flatMap { try? JSONDecoder().decode([PriceAlert].self, from: $0) } ?? [] }
        set { store.set(try? JSONEncoder().encode(newValue), forKey: "alerts") }
    }
    /// Alerts reached in the background, waiting to be shown as reached in the page.
    static var hits: [AlertHit] {
        get { store.data(forKey: "hits").flatMap { try? JSONDecoder().decode([AlertHit].self, from: $0) } ?? [] }
        set { store.set(try? JSONEncoder().encode(newValue), forKey: "hits") }
    }

    static func register() {
        BGTaskScheduler.shared.register(forTaskWithIdentifier: task, using: nil) { task in
            let work = Task { await check(); schedule(); task.setTaskCompleted(success: !Task.isCancelled) }
            task.expirationHandler = { work.cancel() }
        }
    }

    static func schedule() {
        guard !alerts.isEmpty else { BGTaskScheduler.shared.cancel(taskRequestWithIdentifier: task); return }
        let request = BGAppRefreshTaskRequest(identifier: task)
        request.earliestBeginDate = AlertRule.nextCheck(after: Date())
        do { try BGTaskScheduler.shared.submit(request) } catch { log.error("schedule failed: \(error.localizedDescription)") }
    }

    /// Called with the page's full list each time it changes. Permission is asked for with the first alert, never at launch.
    static func sync(_ items: [PriceAlert]) {
        alerts = items.filter { alert in !hits.contains { $0.id == alert.id } }
        guard !alerts.isEmpty else { return schedule() }
        UNUserNotificationCenter.current().requestAuthorization(options: [.alert, .sound]) { _, _ in }
        schedule()
    }

    private struct Session: Decodable { let quotes: [String: [Double]] }

    static func check(now: Date = Date()) async {
        guard !alerts.isEmpty, AlertRule.inHours(now) else { return }
        var request = URLRequest(url: URL(string: "https://\(Site.host)/api/session")!, timeoutInterval: 20)
        request.cachePolicy = .reloadIgnoringLocalCacheData
        guard let (data, response) = try? await URLSession.shared.data(for: request),
              (response as? HTTPURLResponse)?.statusCode == 200,
              let session = try? JSONDecoder().decode(Session.self, from: data) else { return }
        for hit in AlertRule.hits(alerts, quotes: session.quotes, now: now) {
            let content = UNMutableNotificationContent()
            content.title = "\(hit.sym) reached ₹\(hit.px.formatted(.number.precision(.fractionLength(0...2)).locale(Locale(identifier: "en_IN"))))"
            content.body = "A delayed price. Open Radar to see the company."
            content.sound = .default
            content.userInfo = ["sym": hit.sym]
            try? await UNUserNotificationCenter.current().add(UNNotificationRequest(identifier: hit.id, content: content, trigger: nil))
            hits.append(hit)
            alerts.removeAll { $0.id == hit.id }
        }
    }
}
