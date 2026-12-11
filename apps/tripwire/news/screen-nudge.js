// The screen nudge: the same Cloudflare cron that nudges the news job also starts trading-dashboard's daily
// screen when GitHub's own cron has not. Every site in the family reads that screen, and the screen job's
// downstream dispatch (screen-published) starts the ledgers, editions and deploy.
//
// Why: GitHub starts scheduled runs late. The screen's 16:47 IST slot for 10 Dec 2026 started at 09:53 IST on
// 11 Dec, so all three sites showed the 9 Dec close for a whole extra day. The job itself has never failed.
//
// INERT until the owner sets the Worker secret SCREEN_DISPATCH_TOKEN (a fine-grained token limited to
// caakshayk1-boop/trading-dashboard with "Actions: read and write"). With no token it does nothing and says so.
// It sends nothing when the published screen already covers the latest finished session, when a screen run is
// queued or running, or when one started in the last hour. Pure apart from the injected `fetchImpl`.
import { istClock, isTradingDay, lastFinishedSession } from '../src/calendar.ts';

export const SCREEN_URL = 'https://raw.githubusercontent.com/caakshayk1-boop/trading-dashboard/main/docs/screen.json';
const WF = 'https://api.github.com/repos/caakshayk1-boop/trading-dashboard/actions/workflows/stock_screen.yml';
export const SCREEN_DISPATCH_URL = `${WF}/dispatches`;
export const SCREEN_RUNS_URL = `${WF}/runs?per_page=1`;
/** Not before the job's own first slot (16:47 IST) plus a few minutes, so a punctual GitHub run is never doubled. */
export const FIRST_NUDGE_MIN = 16 * 60 + 55;
export const RECENT_RUN_MIN = 60;

/** One tick. Returns { sent, why }. */
export async function screenNudge({ env, nowMs, fetchImpl }) {
  const token = env?.SCREEN_DISPATCH_TOKEN;
  if (!token) return { sent: false, why: 'no token is configured, so nothing is sent' };
  const { day, mins } = istClock(nowMs);
  const want = lastFinishedSession(nowMs);
  if (want === day && isTradingDay(day) && mins < FIRST_NUDGE_MIN) return { sent: false, why: `waiting for the job's own slot; nudges start at 16:55 IST` };
  const gh = { Authorization: `Bearer ${token}`, Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28', 'User-Agent': 'tripwire-worker' };
  try {
    const s = await fetchImpl(SCREEN_URL, { headers: { 'cache-control': 'no-cache' }, signal: AbortSignal.timeout(8000) });
    if (!s.ok) return { sent: false, why: `the screen could not be read (${s.status})` };
    const have = (await s.json())?.breadth?.as_of;
    if (typeof have !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(have)) return { sent: false, why: 'the screen has no session date' };
    if (have >= want) return { sent: false, why: `the screen already covers ${have}` };
    const r = await fetchImpl(SCREEN_RUNS_URL, { headers: gh, signal: AbortSignal.timeout(8000) });
    if (!r.ok) return { sent: false, why: `GitHub answered ${r.status} for the runs list` };
    const last = (await r.json())?.workflow_runs?.[0];
    if (last && last.status !== 'completed') return { sent: false, why: `a screen run is already ${last.status}` };
    if (last && nowMs - Date.parse(last.created_at) < RECENT_RUN_MIN * 60000) return { sent: false, why: 'a screen run started within the hour' };
    const d = await fetchImpl(SCREEN_DISPATCH_URL, { method: 'POST', headers: gh, body: JSON.stringify({ ref: 'main' }), signal: AbortSignal.timeout(8000) });
    return d.status === 204 ? { sent: true, why: `dispatched: the screen covers ${have}, wanted ${want}` } : { sent: false, why: `GitHub answered ${d.status}` };
  } catch { return { sent: false, why: 'GitHub did not answer' }; }
}
