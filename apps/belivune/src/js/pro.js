/* Belivune Pro: tiers, locked-section teasers and the Free vs Pro page.
   The entitlement lives under its own storage key, never inside the journal state, so a restored or
   imported backup can never grant Pro. Real purchases go through BV.pro.provider (StoreKit, iOS only);
   until a provider is registered nothing can be bought and nothing is faked. */
(() => {
  'use strict';
  const { t, esc } = BV;
  const KEY = 'belivune-entitlement';
  const native = () => location.protocol === 'capacitor:';

  /* One place for every Pro surface. Free is everything not listed here. */
  const FEATURES = {
    'chart.depth': { title: 'Your full chart story', line: 'Patterns to reflect on, what to make room for, and what to pause before.' },
    'chart.export': { title: 'Export and print your chart', line: 'Save your chart as a file or a PDF.' },
    'numbers.depth': { title: 'Numerology in depth', line: 'Deeper meaning for each number, name numbers, and your 12-month map.' },
    'journeys.more': { title: 'Journeys 4 to 7', line: 'The rest of the seven-step journey: boundaries, follow-through and review.' }
  };
  /* Display fallback only. A StoreKit provider supplies the real localized price. */
  const PLANS = [
    { id: 'yearly', product: 'com.askakshay.belivune.pro.yearly', name: 'Yearly', price: '$29.99', per: 'year', note: '7-day free trial · about $2.50 a month', best: true },
    { id: 'monthly', product: 'com.askakshay.belivune.pro.monthly', name: 'Monthly', price: '$4.99', per: 'month', note: 'Cancel any time' }
  ];
  const FREE_STEPS = 3;

  function read() {
    try {
      const v = JSON.parse(localStorage.getItem(KEY) || 'null');
      if (v && v.tier === 'pro' && (v.source === 'storekit' || v.source === 'preview')) return v;
    } catch { /* Missing or blocked storage means Free. */ }
    return null;
  }
  function write(v) {
    try { v ? localStorage.setItem(KEY, JSON.stringify(v)) : localStorage.removeItem(KEY); return true; } catch { return false; }
  }
  /* A "preview" grant exists only on the web review build. The iOS app ignores it. */
  const is = () => { const v = read(); return !!v && (v.source === 'storekit' || !native()); };

  const lockCard = (id, extra = '') => {
    const f = FEATURES[id];
    return `<article class="card tint-lav pro-lock" data-reveal><p class="eyebrow">Pro</p><h3 class="h-m" style="margin:6px 0">${esc(f.title)}</h3><p class="small muted">${esc(f.line)}</p>${extra}<button class="btn sm primary" style="margin-top:12px" data-go="included">See what Pro includes</button></article>`;
  };
  const gate = (id, html) => (is() ? html : lockCard(id));
  const stepLock = (i, j) => {
    if (i < FREE_STEPS || is()) return null;
    if (i > FREE_STEPS) return '';
    const names = j.slice(FREE_STEPS).map(x => esc(x[0])).join(' · ');
    return lockCard('journeys.more', `<p class="small" style="margin-top:8px"><b>${names}</b></p>`);
  };

  const row = (ok, text) => `<li class="${ok ? 'yes' : 'no'}"><span aria-hidden="true">${ok ? '✓' : '✦'}</span><span>${esc(text)}</span></li>`;
  BV.pages.included = () => {
    const pro = is(), v = read(), web = !native();
    const status = pro
      ? `<article class="card tint-lime" data-reveal role="status"><p class="eyebrow">Your plan</p><h2 class="h-m" style="margin:6px 0">Pro is on${v.source === 'preview' ? ' (preview)' : ''}</h2><p class="small muted">${v.source === 'preview' ? 'This is a review preview on this device. Nothing was charged.' : 'Thank you for supporting Belivune.'}</p></article>`
      : `<article class="card solid" data-reveal><p class="eyebrow">Your plan</p><h2 class="h-m" style="margin:6px 0">Free</h2><p class="small muted">Everything for a daily reflection practice is included, with no account.</p></article>`;
    const plans = PLANS.map(p => `<article class="card solid" ${p.best ? 'style="border:2px solid var(--violet)"' : ''} data-reveal><p class="eyebrow">${esc(p.name)}${p.best ? ' · best value' : ''}</p><p style="margin:6px 0"><b class="serif" style="font-size:2rem">${esc(p.price)}</b> <span class="muted">/ ${esc(p.per)}</span></p><p class="small muted">${esc(p.note)}</p>${web ? '' : `<button class="btn ${p.best ? 'primary' : 'soft'} block" style="margin-top:12px" data-act="proBuy" data-plan="${p.id}" ${pro ? 'disabled' : ''}>${p.best ? 'Start free trial' : 'Choose monthly'}</button>`}</article>`).join('');
    const action = web
      ? `<article class="card solid" data-reveal><p class="eyebrow">Review build</p><h3 class="h-m" style="margin:6px 0">Subscriptions are sold in the iOS app</h3><p class="small muted">This website cannot take payments. To review the Pro screens, switch the preview on or off for this device.</p><button class="btn ${pro ? 'soft' : 'primary'}" style="margin-top:12px" data-act="proPreview">${pro ? 'Turn Pro preview off' : 'Preview Pro on this device'}</button></article>`
      : `<div class="row"><button class="btn soft" data-act="proRestore">Restore purchases</button></div>`;
    return `<button class="link" data-go="me">${t('back')}</button>
      <div class="greet"><p class="eyebrow">Plans</p><h1 class="h-xl">Free, with a deeper Pro</h1><p class="lead">The daily practice is free and stays free. Pro opens the deeper readings.</p></div>
      <div class="section">${status}</div>
      <div class="grid-2 section">
        <article class="card solid" data-reveal><h2 class="h-m">Free</h2><ul class="plan-list">${[
          'Today: mood, one small step, daily path', 'Journal: unlimited entries', 'Export, restore and delete your data, always',
          'Breathing and the daily tarot card', 'Purpose reflection', 'Birth chart: Sun, Moon, rising, wheel, placements and a 30-second reading', 'Numerology: your five core numbers and today’s takeaway',
          'Journeys: first three steps', 'All languages, reminders, dark mode and offline use'].map(x => row(true, x)).join('')}</ul></article>
        <article class="card tint-lav" data-reveal><h2 class="h-m">Pro</h2><ul class="plan-list">${[
          'Full chart story: patterns, what to make room for, what to pause before', 'Export and print your chart', 'Numerology in depth: deeper meanings, name numbers, 12-month map',
          'Journeys: all seven steps'].map(x => row(false, x)).join('')}</ul><p class="note">Pro adds depth. It never locks your own writing or data.</p></article>
      </div>
      <div class="grid-2 section">${plans}</div>
      <div class="section">${action}</div>
      <p class="note section">Subscriptions renew automatically unless cancelled at least 24 hours before the end of the current period. Manage or cancel in your Apple ID settings. Prices shown are examples and are replaced by your App Store price. Educational and reflective content, not advice or prediction. No ads, no analytics, no account.</p>`;
  };
  BV.pages.plans = BV.pages.included;

  const refresh = () => BV.refresh();
  Object.assign(BV.actions, {
    proPreview() {
      if (native()) return;
      if (is()) { write(null); BV.toast('Pro preview is off'); } else if (write({ tier: 'pro', source: 'preview', at: new Date().toISOString() })) BV.toast('Pro preview is on for this device');
      else BV.toast('Could not save the preview setting in this browser.');
      refresh();
    },
    async proBuy(el) {
      const p = BV.pro.provider;
      if (!p) return BV.toast('Purchases open once the App Store subscription is set up.');
      try {
        const plan = PLANS.find(x => x.id === el.dataset.plan);
        const r = await p.purchase(plan.product);
        if (r && r.active) { write({ tier: 'pro', source: 'storekit', at: new Date().toISOString() }); BV.toast('Pro is on. Thank you.'); refresh(); }
      } catch { BV.toast('The purchase did not complete. You were not charged.'); }
    },
    async proRestore() {
      const p = BV.pro.provider;
      if (!p) return BV.toast('Nothing to restore yet. Purchases are not connected in this build.');
      try { const r = await p.restore(); if (r && r.active) { write({ tier: 'pro', source: 'storekit', at: new Date().toISOString() }); BV.toast('Purchase restored'); } else BV.toast('No active Pro subscription found.'); refresh(); } catch { BV.toast('Restore did not complete. Try again.'); }
    }
  });
  BV.pro = { is, gate, lockCard, stepLock, FEATURES, PLANS, FREE_STEPS, provider: null };
})();
