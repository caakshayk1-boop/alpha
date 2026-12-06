# Funnel analytics contract

Storage: tempo-launch-v1; maximum 500 local events; no remote analytics endpoint. Payload: name, UTC timestamp, mode (beta/sandbox) and a small event-specific payload. Detailed exercise/health answers, names and notes are not copied into diagnostic events. Pricing choice/cancel reason are local. Export explicitly through #funnel; clear through #privacy. These records are not a multiuser dashboard or measured revenue.

| Stage | Event | Payload / purpose |
| --- | --- | --- |
| Entry | onboarding_started | starts elapsed TTFV |
| Quick choices | quick_preferences_completed | no answers in event |
| First result | first_value_viewed | ttfv_ms; emitted once per flow |
| Continue | value_continue | explicit transition |
| Pricing | paywall_viewed, plan_selected | annual/monthly only on selection |
| Checkout | checkout_started, checkout_failed, checkout_cancelled | plan or simulated failure reason |
| Test success | test_purchase_succeeded | plan, charged_cents:0; never purchase revenue |
| Free choice | free_selected | public beta alternative |
| Restore | restore_started, restore_succeeded, restore_unavailable | local_test_receipt or legacy_beta only |
| Activation | day0_viewed, day0_action | action starts, not completion claims |
| Suitability | detailed_setup_started, detailed_setup_completed | no sensitive answers |
| Lesson | lesson_reviewed | user self-marked review |
| Training | workout_started, workout_saved, first_session_saved | saved history transition |
| Return intention | reminder_exported | calendar file requested; NOT confirmed import/delivery |
| Cancellation | cancellation_started, cancellation_completed | optional enumerated reason |
| Credits | credits_test_granted, credits_test_spent, credits_insufficient | demo units only |
| QA | sandbox_started; route_viewed events | exclude from real funnel cohorts |

All new launch routes also emit a route-name + _viewed event when entering a different route. First-value time is wall-clock time including pauses; do not present it as active interaction duration. For real analytics, add pseudonymous consent-aware session identifiers and cohort logic server-side, define attribution and duplicate handling, and keep raw fitness data out. No automatic 24-hour reminder was scheduled by this work.
