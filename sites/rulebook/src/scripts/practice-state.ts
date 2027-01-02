// What this browser already holds, on the two practice cards: read only, and silent when there is nothing or it cannot be read.
function paint() {
  const say = (k: string, t: string) => { const e = document.querySelector<HTMLElement>(`[data-pr="${k}"]`); if (e && t) { e.textContent = t; e.hidden = false; } };
  try {
    const b = JSON.parse(localStorage.getItem('rulebook-book/1') ?? 'null');
    if (b?.rules) { const open = b.trades.filter((t: any) => !t.exit).length, done = b.trades.length - open, due = b.trades.filter((t: any) => t.exit && !t.review && !t.reviewSkipped).length;
      say('gate', b.trades.length ? `${open} open, ${done} closed${due ? `, ${due} to review` : ''}` : 'Rules set. No trades yet.'); }
    if (localStorage.getItem('rulebook-plan/1') && localStorage.getItem('rulebook-plan/1') !== 'null') say('plan', 'You have a saved plan.');
  } catch { /* nothing to show */ }
}
paint(); document.addEventListener('astro:page-load', paint);
