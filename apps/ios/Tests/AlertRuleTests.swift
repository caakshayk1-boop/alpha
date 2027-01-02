import XCTest

final class AlertRuleTests: XCTestCase {
    // Monday 4 January 2027, 11:00 in India.
    private let now = Date(timeIntervalSince1970: 1_799_040_600)
    private func alert(_ side: String, _ target: Double, since: Double = 0) -> PriceAlert { PriceAlert(id: "1", sym: "TCS", side: side, target: target, since: since) }
    private func hits(_ alert: PriceAlert, _ quote: [Double], at time: Date? = nil) -> Int { AlertRule.hits([alert], quotes: ["TCS": quote], now: time ?? now).count }

    func testReachedLevels() {
        let t = now.timeIntervalSince1970 - 60
        XCTAssertEqual(hits(alert("Above", 100), [100, 99, t]), 1)
        XCTAssertEqual(hits(alert("Above", 101), [100, 99, t]), 0)
        XCTAssertEqual(hits(alert("Below", 100), [99, 99, t]), 1)
        XCTAssertEqual(hits(alert("Below", 98), [99, 99, t]), 0)
    }
    func testOldTradesNeverTrigger() {
        let t = now.timeIntervalSince1970
        XCTAssertEqual(hits(alert("Above", 1), [100, 99, t - 1201]), 0)
        XCTAssertEqual(hits(alert("Above", 1, since: (t - 30) * 1000), [100, 99, t - 60]), 0)
        XCTAssertEqual(hits(alert("Above", 1), [100, 99, t + 60]), 0)
    }
    func testClosedMarketAndBrokenQuotes() {
        let saturday = now.addingTimeInterval(-2 * 86_400), night = now.addingTimeInterval(10 * 3600)
        XCTAssertEqual(hits(alert("Above", 1), [100, 99, saturday.timeIntervalSince1970 - 5], at: saturday), 0)
        XCTAssertEqual(hits(alert("Above", 1), [100, 99, night.timeIntervalSince1970 - 5], at: night), 0)
        XCTAssertEqual(hits(alert("Above", 1), [100]), 0)
    }
    func testNextCheckWaitsForTheOpen() {
        XCTAssertEqual(AlertRule.nextCheck(after: now).timeIntervalSince(now), 900, accuracy: 1)
        let friday = Date(timeIntervalSince1970: 1_798_804_800) // Friday 1 January 2027, 17:30 in India
        XCTAssertEqual(AlertRule.nextCheck(after: friday), Date(timeIntervalSince1970: 1_799_034_600)) // Monday 09:20
    }
}
