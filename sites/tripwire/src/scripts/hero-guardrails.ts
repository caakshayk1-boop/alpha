/* The hero's guardrails tile (DESIGN.md §13.7, AOTP-Clean Wave 2): the tile's figure is the
 * visitor's own state word, read from this device exactly as the Guardrail Board reads it —
 * the same facts the build printed into this page (#hero-guardrail-facts, from the same
 * bookFacts() the board uses) and the same deterministic evaluation (lib/guardrails.ts), so
 * the tile can never disagree with the board it summarises. Without the script — or before it
 * runs — the tile stands in its unset state ("No limits set"), which is the truth for a new
 * visitor. Nothing leaves the device. Navigation-aware, like the board's own script. */
import {
  SETTINGS_KEY, parseSettings, evaluateGuardrails, boardVerdict,
  type BookFacts,
} from '../lib/guardrails.ts';

const WORD = { unset: 'No limits set', within: 'Within limits', near: 'Near a limit', tripped: 'Breached' } as const;
const bound = new WeakSet<HTMLElement>();

function init() {
  const tile = document.querySelector<HTMLElement>('[data-hero-guardrails]');
  const factsEl = document.querySelector<HTMLScriptElement>('#hero-guardrail-facts');
  if (!tile || !factsEl || bound.has(tile)) return;
  bound.add(tile);
  let facts: BookFacts;
  try { facts = JSON.parse(factsEl.textContent ?? '{}') as BookFacts; } catch { return; }
  const read = (key: string): string | null => { try { return localStorage.getItem(key); } catch { return null; } };
  const settings = parseSettings(read(SETTINGS_KEY));
  const verdict = boardVerdict(evaluateGuardrails(settings, facts));
  const fig = tile.querySelector<HTMLElement>('.ht-figure');
  if (fig) fig.textContent = WORD[verdict];
  tile.dataset.state = verdict;
}

init();
document.addEventListener('astro:page-load', init);
