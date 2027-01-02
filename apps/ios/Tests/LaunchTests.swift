import XCTest

/// Opens the app on a simulator, checks the page is really there, and keeps pictures of each tab.
final class LaunchTests: XCTestCase {
    private func picture(_ name: String) {
        let shot = XCTAttachment(screenshot: XCUIScreen.main.screenshot())
        shot.name = name; shot.lifetime = .keepAlways
        add(shot)
    }
    func testOpensAndTabsWork() {
        let app = XCUIApplication()
        app.launch()
        let page = app.webViews.firstMatch
        XCTAssertTrue(page.waitForExistence(timeout: 30))
        XCTAssertTrue(page.links.firstMatch.waitForExistence(timeout: 60), "The page did not render")
        XCTAssertFalse(app.buttons["Try again"].exists)
        sleep(4); picture("1-first")
        let skip = page.buttons["Skip"]
        if skip.exists { skip.tap(); sleep(1); picture("2-home") }
        for tab in ["Markets", "Watchlist", "News", "Books", "Selections", "Book", "Calls", "Record", "Practice"] {
            let link = page.links[tab]
            guard link.exists, link.isHittable else { continue }
            link.tap(); sleep(3); picture("tab-\(tab)")
        }
        XCTAssertEqual(app.state, .runningForeground)
    }
}
