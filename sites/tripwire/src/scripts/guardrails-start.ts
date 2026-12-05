/* Onboarding for the personal layer: every field saves to this device as it is entered (a verified
 * save — "Saved" is claimed only when the read-back confirms it), so the page is resumable by
 * construction: leave at any question, come back, and the fields stand as they were left. Empty
 * means not set; a value that is not a positive number is treated as not set, never corrected
 * into a number of the page's own. Percentages show their rupee equivalent live, from the
 * capital field, so a limit is never set blind. */
import { SETTINGS_KEY, parseSettings, type GuardrailSettings, type StopMode } from '../lib/guardrails.ts';
import { saveVerified, STORAGE_UNAVAILABLE_MESSAGE } from '@askakshay/ui/storage';

const inr = (v: number) => `₹${v.toLocaleString('en-IN', { maximumFractionDigits: 0 })}`;
const longDate = (iso: string) => new Date(`${iso.slice(0, 10)}T00:00:00Z`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
const num = (el: HTMLInputElement | null): number | null => {
  if (!el) return null;
  const v = Number.parseFloat(el.value);
  return Number.isFinite(v) && v > 0 ? v : null;
};

const bound = new WeakSet<HTMLFormElement>();

function init() {
  const form = document.querySelector<HTMLFormElement>('[data-gr-form]');
  if (!form || bound.has(form)) return;
  bound.add(form);
  const read = (): string | null => { try { return localStorage.getItem(SETTINGS_KEY); } catch { return null; } };
  let settings = parseSettings(read());
  const modes: Record<'dayStop' | 'weekStop', StopMode> = {
    dayStop: settings.dayStop?.mode ?? 'inr',
    weekStop: settings.weekStop?.mode ?? 'inr',
  };
  const field = (name: string) => form.querySelector<HTMLInputElement>(`[data-gr-field="${name}"]`);
  const equiv = (name: string) => form.querySelector<HTMLElement>(`[data-gr-equiv="${name}"]`);
  const states = [...document.querySelectorAll<HTMLElement>('[data-gr-form-state]')];
  const hadSettings = settings.capital != null || settings.riskPct != null || settings.maxOpen != null || settings.dayStop != null || settings.weekStop != null || settings.engines.length > 0;

  /* Populate from what is saved — the resume. */
  if (settings.capital != null) field('capital')!.value = String(settings.capital);
  if (settings.riskPct != null) field('riskPct')!.value = String(settings.riskPct);
  if (settings.maxOpen != null) field('maxOpen')!.value = String(settings.maxOpen);
  if (settings.dayStop) field('dayStop')!.value = String(settings.dayStop.value);
  if (settings.weekStop) field('weekStop')!.value = String(settings.weekStop.value);
  for (const box of form.querySelectorAll<HTMLInputElement>('[data-gr-engine]')) box.checked = settings.engines.includes(box.dataset.grEngine ?? '');
  paintModes();
  paintEquivs();
  paintState(hadSettings ? `Your saved limits are in the fields — editing any of them updates your board. Last saved ${settings.updatedAt ? longDate(settings.updatedAt) : 'on a day not recorded'}.` : 'Nothing saved on this device yet.');

  function paintModes() {
    for (const btn of form.querySelectorAll<HTMLButtonElement>('[data-gr-mode]')) {
      const [which, mode] = (btn.dataset.grMode ?? '').split(':') as ['dayStop' | 'weekStop', StopMode];
      btn.setAttribute('aria-pressed', String(modes[which] === mode));
    }
  }
  function paintEquivs() {
    const cap = num(field('capital'));
    const setEq = (name: string, text: string) => { const el = equiv(name); if (el) el.textContent = text; };
    setEq('capital', cap != null ? inr(cap) : '');
    const risk = num(field('riskPct'));
    setEq('riskPct', risk == null ? '' : cap != null ? `That is ${inr((cap * risk) / 100)} of risk in one position` : 'Add your capital above to see this in rupees');
    for (const which of ['dayStop', 'weekStop'] as const) {
      const v = num(field(which));
      setEq(which, v == null ? '' : modes[which] === 'inr' ? inr(v) : cap != null ? `That is ${inr((cap * v) / 100)} of your capital` : 'Add your capital above to see this in rupees');
    }
  }
  function paintState(text: string) { for (const el of states) el.textContent = text; }

  let timer: ReturnType<typeof setTimeout> | undefined;
  function save() {
    const cap = num(field('capital'));
    const day = num(field('dayStop'));
    const week = num(field('weekStop'));
    const maxOpenRaw = num(field('maxOpen'));
    settings = {
      capital: cap,
      riskPct: num(field('riskPct')),
      maxOpen: maxOpenRaw != null ? Math.floor(maxOpenRaw) : null,
      dayStop: day != null ? { mode: modes.dayStop, value: day } : null,
      weekStop: week != null ? { mode: modes.weekStop, value: week } : null,
      engines: [...form.querySelectorAll<HTMLInputElement>('[data-gr-engine]')].filter((b) => b.checked).map((b) => b.dataset.grEngine ?? '').filter(Boolean),
      updatedAt: new Date().toISOString().slice(0, 10),
    } satisfies GuardrailSettings;
    const ok = saveVerified(SETTINGS_KEY, JSON.stringify(settings));
    paintState(ok ? `Saved on this device · ${longDate(settings.updatedAt!)}` : STORAGE_UNAVAILABLE_MESSAGE);
    paintEquivs();
  }
  const saveSoon = () => { clearTimeout(timer); timer = setTimeout(save, 250); };

  form.addEventListener('input', saveSoon);
  form.addEventListener('change', saveSoon);
  form.addEventListener('submit', (e) => e.preventDefault());
  for (const btn of form.querySelectorAll<HTMLButtonElement>('[data-gr-mode]')) {
    btn.addEventListener('click', () => {
      const [which, mode] = (btn.dataset.grMode ?? '').split(':') as ['dayStop' | 'weekStop', StopMode];
      modes[which] = mode;
      paintModes();
      save();
    });
  }
}
init();
document.addEventListener('astro:page-load', init);
