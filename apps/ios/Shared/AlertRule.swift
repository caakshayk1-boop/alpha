import Foundation

/// One price alert as Radar's page sends it.
struct PriceAlert: Codable, Equatable {
    let id: String
    let sym: String
    let side: String
    let target: Double
    /// Milliseconds. Only trades after the alert was set can trigger it.
    let since: Double
}

struct AlertHit: Codable, Equatable { let id: String; let sym: String; let px: Double; let ts: Double }

/// The same rule the page uses (checkTargets in session.mjs): a fresh trade, from today's session, after the alert was set.
enum AlertRule {
    static let india = TimeZone(identifier: "Asia/Kolkata")!
    static let maxAge: TimeInterval = 1200
    static let open = 9 * 60 + 15, close = 15 * 60 + 30

    private static func parts(_ date: Date) -> DateComponents {
        var calendar = Calendar(identifier: .gregorian)
        calendar.timeZone = india
        return calendar.dateComponents([.year, .month, .day, .weekday, .hour, .minute], from: date)
    }

    static func inHours(_ date: Date) -> Bool {
        let p = parts(date), minutes = p.hour! * 60 + p.minute!
        return (2...6).contains(p.weekday!) && minutes >= open && minutes <= close
    }

    static func hits(_ alerts: [PriceAlert], quotes: [String: [Double]], now: Date) -> [AlertHit] {
        guard inHours(now) else { return [] }
        return alerts.compactMap { alert in
            guard let q = quotes[alert.sym], q.count == 3, q[0] > 0, q[2] * 1000 > alert.since else { return nil }
            let age = now.timeIntervalSince1970 - q[2]
            guard age >= 0, age <= maxAge, inHours(Date(timeIntervalSince1970: q[2])) else { return nil }
            let reached = alert.side == "Above" ? q[0] >= alert.target : q[0] <= alert.target
            return reached ? AlertHit(id: alert.id, sym: alert.sym, px: q[0], ts: q[2]) : nil
        }
    }

    /// The next moment worth asking iOS for: in 15 minutes while NSE is open, else the next weekday's open.
    static func nextCheck(after now: Date) -> Date {
        let soon = now.addingTimeInterval(15 * 60)
        if inHours(soon) { return soon }
        var calendar = Calendar(identifier: .gregorian)
        calendar.timeZone = india
        for ahead in 0...7 {
            let day = calendar.date(byAdding: .day, value: ahead, to: now)!
            let start = calendar.date(bySettingHour: 9, minute: 20, second: 0, of: day)!
            if start > now, inHours(start) { return start }
        }
        return soon
    }
}
