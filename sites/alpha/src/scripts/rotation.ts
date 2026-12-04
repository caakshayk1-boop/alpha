import { longDate } from '../lib/format.ts';
import { explainRotation, fits, ordered, phase, phaseKey, pp, pricePct, quickRotationGroup, rotationReading, sourceName, tone, trail, usable, xy, type Rotation, type RotationPoint } from '../lib/rotation.ts';

for (const root of document.querySelectorAll<HTMLElement>('[data-rotation-root]')) {
  let model: Rotation;
  try { model = JSON.parse(root.dataset.rotationModel ?? ''); } catch { continue; }
  if (!model.frames?.length || !model.groups?.length) continue;
  const get = <T extends HTMLElement>(s: string) => root.querySelector<T>(s);
  const week = get<HTMLSelectElement>('[data-rotation-week]'), group = get<HTMLSelectElement>('[data-rotation-group]');
  const filter = get<HTMLSelectElement>('[data-r-filter]'), sort = get<HTMLSelectElement>('[data-r-sort]');
  const phaseFilter = get<HTMLSelectElement>('[data-r-phase-filter]'), gap = get<HTMLSelectElement>('[data-r-gap]');
  const presets = root.querySelectorAll<HTMLButtonElement>('[data-r-preset]');
  const quick = root.querySelectorAll<HTMLButtonElement>('[data-r-focus-quick]');
  const quickView = (b: HTMLButtonElement) => b.dataset.rFocusQuick === 'mixed' ? 'mixed' : 'leader';
  const scale = get<HTMLSelectElement>('[data-rotation-scale]');
  const chart = get<HTMLDetailsElement>('[data-r-chart]');
  const focusHeading = get<HTMLHeadingElement>('[data-r-name]');
  const focusPanel = get('[id="rotation-focus"]');
  const inspect = root.querySelectorAll<HTMLButtonElement>('[data-r-inspect]');
  const body = get('[data-r-body]');
  if (!week || !group || !filter || !sort || !phaseFilter || !gap || !body) continue;
  for (const ctr of root.querySelectorAll<HTMLElement>('[data-rotation-controls]')) ctr.hidden = false;
  for (const name of root.querySelectorAll<HTMLElement>('[data-r-name-static]')) name.hidden=true;

  const text = (selector: string, value: string) => { const el = get(selector); if (el) el.textContent = value; };
  const writeReading=(element:ParentNode,reading:ReturnType<typeof rotationReading>)=>{
    const label=element.querySelector('[data-r-reading-label]'),clue=element.querySelector('[data-r-reading-clue]');
    if(label)label.textContent=reading.label;
    if(clue)clue.textContent=reading.clue;
  };
  const dots = root.querySelectorAll<SVGCircleElement>('[data-r-dot]');
  const steps = root.querySelectorAll<SVGCircleElement>('[data-r-step]');
  const ring = root.querySelector<SVGCircleElement>('[data-r-highlight]');
  const line = root.querySelector<SVGPolylineElement>('[data-r-trail]');
  const rowEls = new Map([...root.querySelectorAll<HTMLTableRowElement>('[data-r-row]')].map(row => [Number(row.dataset.rRow), row]));
  const axisPoint = (dot: SVGCircleElement, coords?: [number, number]) => {
    dot.setAttribute('visibility', coords ? 'visible' : 'hidden');
    if (coords) {
      dot.setAttribute('cx', String(coords[0]));
      dot.setAttribute('cy', String(coords[1]));
    }
  };
  const cell = (row: HTMLTableRowElement, key: '4' | '13', p: RotationPoint | null, index: 0 | 1) => {
    const wrapper = row.querySelector(`[data-r-value${key}]`);
    if (!wrapper?.firstChild || wrapper.firstChild.nodeType !== Node.TEXT_NODE) return;
    wrapper.firstChild.textContent = p ? pp(p[index]) : 'Not comparable';
    const side = wrapper.querySelector(`[data-r-price${key}]`);
    if (side) side.textContent = p ? `${pricePct(p[index + 2])} price` : '';
  };

  const update = (moved: boolean) => {
    const frameIndex = Math.max(0, model.frames.findIndex(f => f.date === week.value));
    const frame = model.frames[frameIndex];
    const id = Number(group.value), focused = model.groups[id], point = frame.points[id];
    if (!focused) return;
    const span = scale?.value === 'all' ? model.limit : model.coreLimit;
    const route = trail(model, frameIndex, id).reverse();
    const firstOutside = route.findIndex(r => !fits(r.point, span));
    const visibleRoute = (firstOutside < 0 ? route : route.slice(0, firstOutside)).reverse();
    const coords = visibleRoute.map(r => xy(r.point, span));
    const outside = frame.points.filter(p => p && !fits(p, span)).length;
    text('[data-r-scale-caption]', `Axes: ±${span} pp. ${outside ? `${outside} ${outside === 1 ? 'group outside' : 'groups outside'} this map scale; exact values stay in the table.` : 'All comparable groups fit this scale.'}`);
    for (const dot of dots) {
      const i = Number(dot.dataset.rDot), p = frame.points[i];
      axisPoint(dot, p && fits(p, span) ? xy(p, span) : undefined);
      dot.setAttribute('class', `r-point ${p ? tone(p) : 'flat'}`);
      const title = dot.querySelector('title');
      if (title) title.textContent = p ? `${model.groups[i].name}: ${pp(p[0])} over 4 weeks, ${pp(p[1])} over 13 weeks` : model.groups[i].name;
    }
    line?.setAttribute('points', coords.map(p => p.join(',')).join(' '));
    for (const step of steps) axisPoint(step, coords[Number(step.dataset.rStep)]);
    if (ring) axisPoint(ring, coords.at(-1));
    if (moved && chart?.open && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      for (const el of [ring, line]) el?.animate?.([{ opacity: .35 }, { opacity: 1 }], { duration: 220, easing: 'ease-out' });
    }
    text('[data-r-name]', focused.name);
    text('[data-r-source]', sourceName(focused));
    text('[data-r-rel4]', point ? pp(point[0]) : 'Not comparable');
    text('[data-r-rel13]', point ? pp(point[1]) : 'Not comparable');
    text('[data-r-phase]', point ? phase(point) : 'Not comparable for this week.');
    text('[data-r-explain]', explainRotation(point,frame.n4));
    if(focusPanel)writeReading(focusPanel,rotationReading(model,frameIndex,id));
    for(const button of inspect)button.setAttribute('aria-pressed',String(Number(button.dataset.rInspect)===id));
    for (const b of quick) b.disabled = quickRotationGroup(model,frame,quickView(b)) === null;
    text('[data-r-history]', point && !fits(point, span) ? 'Selected group is outside this map scale. Choose All values to plot it.' : visibleRoute.map(r => longDate(r.date)).join(' → '));
    text('[data-r-n4]', pricePct(frame.n4));
    text('[data-r-n13]', pricePct(frame.n13));
    text('[data-r-range4]', `${longDate(frame.from4)} to ${longDate(frame.date)}`);
    text('[data-r-range13]', `${longDate(frame.from13)} to ${longDate(frame.date)}`);
    const coverage = `${usable(frame.points)} of ${model.groups.length} groups comparable · week ending ${longDate(frame.date)}`;
    text('[data-rotation-coverage]', coverage);

    let shown = 0;
    for (const i of ordered(model, frame, sort.value)) {
      const row = rowEls.get(i), p = frame.points[i];
      if (!row) continue;
      const sourceOK = filter.value === 'all' || model.groups[i].source === filter.value;
      const phaseOK = phaseFilter.value === 'all' || (p ? phaseKey(p) : 'missing') === phaseFilter.value;
      const gapOK = gap.value === '0' || !!p && Math.abs(Math.round(p[0] * 10) / 10) >= Number(gap.value);
      row.hidden = !sourceOK || !phaseOK || !gapOK;
      if (!row.hidden) shown++;
      cell(row, '4', p, 0); cell(row, '13', p, 1);
      for (const reading of row.querySelectorAll('[data-r-reading]')) writeReading(reading,rotationReading(model,frameIndex,i));
      body.append(row);
    }
    text('[data-r-count]', shown ? `${shown} ${shown === 1 ? 'group' : 'groups'} shown. Groups without both date-aligned returns are marked Not comparable.` : 'No groups match these filters. Select All groups to reset.');
    const selectedBlurb = point ? `${pp(point[0])} over 4 weeks, ${pp(point[1])} over 13 weeks` : 'not comparable';
    text('[data-r-update]', `${focused.name}: ${selectedBlurb}. Week ending ${longDate(frame.date)}. ${shown} groups shown.`);
  };
  for(const b of quick) b.addEventListener('click', () => {
    const frame = model.frames.find(f => f.date === week.value);
    const id = quickRotationGroup(model,frame,quickView(b));
    if (id === null) return;
    group.value = String(id);
    const point = frame?.points[id];
    if(scale && point && !fits(point,model.coreLimit)) scale.value = 'all';
    update(true);
  });
  for(const button of inspect)button.addEventListener('click',()=>{
    group.value=button.dataset.rInspect??group.value;
    update(true);
    focusHeading?.focus();
  });
  scale?.addEventListener('change', () => update(true));
  for (const el of [week, group]) el.addEventListener('change', () => update(true));
  for (const el of [filter, sort, phaseFilter, gap]) el.addEventListener('change', () => {
    for (const b of presets) b.setAttribute('aria-pressed','false');
    update(false);
  });
  for (const b of presets) b.addEventListener('click', () => {
    const view = b.dataset.rPreset;
    filter.value = view === 'nse' ? 'nse' : 'all';
    phaseFilter.value = view === 'split' ? 'split' : 'all';
    gap.value = '0';
    sort.value = view === 'split' ? 'gap' : 'short';
    for (const option of presets) option.setAttribute('aria-pressed', String(option === b));
    update(false);
  });
}
