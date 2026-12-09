/* The AOTP-Clean Wave 1 kit, proven in Chromium (DESIGN.md §13): the eyebrow voice, the
   ruled-row group, the hero ring's geometry and settle, the once-only reveal (fires once;
   visible with no JS, no IntersectionObserver and reduced motion), the header gaining
   ground without its box ever moving, anchor glides, and CLS < 0.01 across the run.
   The fixture is assembled from the real kit files — tokens, playbook, base, the component
   CSS and motion.mjs — and its markup mirrors the components' rendered output (the unit
   tests pin the component sources themselves).
   Run from sites/:  node packages/ui/test/aotp-kit.browser.cjs
   Screenshots land in AOTP_SHOTS (default ~/workspace/your_files/aotp-wave1-shots-2026-12-06). */
const assert = require('node:assert/strict');
const { readFileSync, mkdirSync } = require('node:fs');
const { join, resolve } = require('node:path');
const { chromium } = require('playwright');

const ui = resolve(__dirname, '..');
const shots = process.env.AOTP_SHOTS ?? require('node:path').join(require('node:os').tmpdir(), 'aotp-wave1-shots-2026-12-06');
mkdirSync(shots, { recursive: true });
const read = (p) => readFileSync(join(ui, p), 'utf8');

/* base.css with its @imports stripped — the layers it would pull are inlined here in order. */
const baseCss = read('src/base.css').replace(/@import[^;]+;\n?/g, '');
const css = [
  read('src/tokens.css'),
  read('src/playbook.css'),
  baseCss,
  read('src/components/section-head.css'),
  read('src/components/ruled-rows.css'),
  read('src/components/hero-shapes.css'),
  read('src/components/freshness-badge.css'),
  read('src/components/motion.css'),
].join('\n');
const motionJs = read('src/motion.mjs');

/* Ring geometry for fraction 0.466, mirroring hero-shapes.mjs (unit tests pin the module). */
const C = Math.round(2 * Math.PI * 54 * 1000) / 1000;
const ARC = Math.round(0.466 * 2 * Math.PI * 54 * 1000) / 1000;

const fixture = `<!doctype html>
<html lang="en" data-glides>
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>AOTP kit fixture</title><style>${css}</style></head>
<body>
<header class="hdr" data-header-gain><div class="hdr-in"><span>Kit fixture</span></div></header>
<main>
  <div class="cover" data-hero style="padding:24px 16px">
    <div class="sec-head" data-form="cover">
      <p class="sec-eyebrow">Markets · Breadth</p>
      <h1 class="t-page">The market at a glance</h1>
    </div>
    <a class="hero-ring" href="#rows" aria-label="Breadth — 46.6% of stocks above their 200-day average">
      <svg class="hr-svg" viewBox="0 0 120 120" aria-hidden="true" focusable="false">
        <circle class="hr-track" cx="60" cy="60" r="54" fill="none" stroke-width="6.818"></circle>
        <circle class="hr-arc" cx="60" cy="60" r="54" fill="none" stroke-width="6.818"
          stroke-dasharray="${ARC} ${C}" transform="rotate(-90 60 60)" data-settle></circle>
      </svg>
      <span class="hr-sheen" data-sheen aria-hidden="true"></span>
      <span class="hr-centre"><b>46.6%</b><span>above 200-DMA</span></span>
    </a>
    <ul class="hero-legend" role="list" aria-label="What the ring encodes">
      <li class="hl-item"><span class="hl-swatch" data-mark="dot" data-tone="hue" aria-hidden="true"></span><span class="hl-label">Above 200-DMA</span><b class="hl-figure">46.6%</b></li>
      <li class="hl-item"><span class="hl-swatch" data-mark="dot" data-tone="line" aria-hidden="true"></span><span class="hl-label">Below</span><b class="hl-figure">53.4%</b></li>
    </ul>
  </div>
  <div class="hero-strip" data-hero-strip role="region" aria-label="Market breadth, live core state">
    <span class="hs-lead">Breadth</span>
    <ul class="hs-items" role="list">
      <li class="hs-item"><a class="hs-link" href="#rows"><b class="hs-figure">46.6%</b><span class="hs-label">above 200-DMA</span></a></li>
      <li class="hs-item"><a class="hs-link" href="#rows"><b class="hs-figure">6</b><span class="hs-label">at 52w high</span></a></li>
      <li class="hs-item"><a class="hs-link" href="#rows"><b class="hs-figure">0</b><span class="hs-label">at 52w low</span></a></li>
    </ul>
    <span class="hs-fresh">4 Dec close</span>
  </div>
  <section data-reveal id="inview"><h2>In view at load</h2><p>This section must never animate.</p></section>
  <div style="height:900px"></div>
  <section data-reveal id="below1"><h2>Below the fold one</h2><p>Reveals once.</p></section>
  <div style="height:900px"></div>
  <section data-reveal id="below2"><h2>Below the fold two</h2><p>Reveals once.</p></section>
  <div class="sec-head" style="margin-top:48px">
    <p class="sec-eyebrow">01 · Queue · Close of 4 Dec</p>
    <h2 class="t-section">The queue</h2>
  </div>
  <ul class="ruled-rows" role="list" aria-label="Queue rows" data-ground="recessed" data-hit id="rows">
    <li><a href="#rows">Row one — the whole width is the target</a></li>
    <li><a href="#rows">Row two</a></li>
    <li><a href="#rows">Row three</a></li>
  </ul>
  <div style="height:600px"></div>
</main>
<script type="module">
  import { initReveal, initScrollDriver } from '/motion.mjs';
  window.__armed = initReveal(document);
  initScrollDriver({ header: document.querySelector('.hdr'), cover: document.querySelector('.cover'), scope: document });
</script>
</body></html>`;

const serve = async (page) => {
  await page.route('http://aotp.fixture/**', (route) => {
    const url = route.request().url();
    if (url.endsWith('/motion.mjs')) {
      return route.fulfill({ contentType: 'text/javascript', body: motionJs });
    }
    return route.fulfill({ contentType: 'text/html', body: fixture });
  });
};
const scrollToY = (page, y) => page.evaluate((v) => window.scrollTo({ top: v, behavior: 'instant' }), y);

(async () => {
  const browser = await chromium.launch(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {});

  /* ── Pass 1: motion allowed, 390px ── */
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const page = await ctx.newPage();
    await page.addInitScript(() => {
      window.__shifts = 0;
      new PerformanceObserver((list) => {
        for (const e of list.getEntries()) if (!e.hadRecentInput) window.__shifts += e.value;
      }).observe({ type: 'layout-shift', buffered: true });
    });
    await serve(page);
    await page.goto('http://aotp.fixture/', { waitUntil: 'load' });
    await page.waitForFunction(() => window.__armed !== undefined);

    /* The eyebrow voice: mono, uppercase, letter-spaced, --ink-3 at the label stop. */
    const eyebrow = await page.evaluate(() => {
      const cs = getComputedStyle(document.querySelector('.sec-eyebrow'));
      const probe = document.createElement('span');
      probe.style.color = 'var(--ink-3)';
      document.body.appendChild(probe);
      const ink3 = getComputedStyle(probe).color;
      probe.remove();
      return { family: cs.fontFamily, transform: cs.textTransform, spacing: parseFloat(cs.letterSpacing), size: cs.fontSize, color: cs.color, ink3 };
    });
    assert.match(eyebrow.family, /JetBrains Mono/, 'the eyebrow is set in the mono stack');
    assert.equal(eyebrow.transform, 'uppercase');
    assert.ok(Math.abs(eyebrow.spacing - 0.96) < 0.1, `letter-spacing is 0.08em at 12px (got ${eyebrow.spacing})`);
    assert.equal(eyebrow.size, '12px', 'the eyebrow sits at the --t-label stop');
    assert.equal(eyebrow.color, eyebrow.ink3, 'the eyebrow is coloured --ink-3, as the cascade resolves it');

    /* The numbered eyebrow form renders its parts joined. */
    const numbered = await page.evaluate(() => document.querySelectorAll('.sec-eyebrow')[1].textContent);
    assert.equal(numbered, '01 · Queue · Close of 4 Dec');

    /* The ring: the arc is the published fraction; the settle is armed. */
    const ring = await page.evaluate(() => {
      const arc = document.querySelector('.hr-arc');
      return { dash: arc.getAttribute('stroke-dasharray'), anim: getComputedStyle(arc).animationName, centre: document.querySelector('.hr-centre').textContent };
    });
    assert.equal(ring.dash, `${ARC} ${C}`, 'the dasharray is the fraction of the circumference');
    assert.equal(ring.anim, 'hr-draw', 'the settle animation is armed under motion-allowed');
    assert.match(ring.centre, /46\.6%/, 'the figure is real text at first paint');

    /* Ruled rows: hairlines between, nothing around; the whole width is the hit area. */
    const rows = await page.evaluate(() => {
      const lis = [...document.querySelectorAll('.ruled-rows > li')];
      const a = lis[0].querySelector('a');
      return {
        first: getComputedStyle(lis[0]).borderTopWidth,
        second: getComputedStyle(lis[1]).borderTopWidth,
        shadow: getComputedStyle(document.querySelector('.ruled-rows')).boxShadow,
        hit: a.getBoundingClientRect().height,
        hitWidth: Math.round(a.getBoundingClientRect().width),
        rowWidth: Math.round(lis[0].getBoundingClientRect().width),
      };
    });
    assert.equal(rows.first, '0px', 'no hairline above the first row');
    assert.equal(rows.second, '1px', 'a hairline separates the rows');
    assert.equal(rows.shadow, 'none', 'the group carries no shadow');
    assert.ok(rows.hit >= 44, `the hit area meets the 44px floor (got ${rows.hit})`);
    assert.ok(rows.hitWidth >= rows.rowWidth - 32, 'the link spans the row (inside the group’s inset padding)');

    /* The header gains ground: opacity layer only, the box never moves. */
    const hdrTop = await page.evaluate(() => {
      const h = document.querySelector('.hdr');
      return { gain: h.style.getPropertyValue('--hdr-gain'), after: getComputedStyle(h, '::after').opacity, height: h.getBoundingClientRect().height };
    });
    assert.equal(hdrTop.gain, '0', 'the gain starts at 0 over the cover');
    assert.equal(hdrTop.after, '0', 'the separated layer starts invisible');
    await page.screenshot({ path: join(shots, 'fixture-390-top.png') });

    /* The in-view section never arms; below-fold sections reveal exactly once. */
    assert.equal(await page.evaluate(() => window.__armed), 2, 'only the two below-fold sections arm');
    const inView = await page.evaluate(() => document.querySelector('#inview').hasAttribute('data-revealed'));
    assert.equal(inView, false, 'a section in view at load stays static');
    await scrollToY(page, 1000);
    await page.waitForFunction(() => document.querySelector('#below1').hasAttribute('data-revealed'), null, { timeout: 4000 });
    await page.waitForTimeout(600);
    await scrollToY(page, 0);
    await page.waitForTimeout(200);
    await scrollToY(page, 1000);
    await page.waitForTimeout(600);
    const replays = await page.evaluate(() => document.querySelector('#below1').getAnimations().length);
    assert.equal(replays, 0, 'scrolling away and back never replays the reveal');

    /* The gain completes as the cover leaves; the header’s height is unchanged. */
    await scrollToY(page, 700);
    await page.waitForTimeout(250);
    const hdrGone = await page.evaluate(() => {
      const h = document.querySelector('.hdr');
      return { gain: h.style.getPropertyValue('--hdr-gain'), after: getComputedStyle(h, '::after').opacity, height: h.getBoundingClientRect().height };
    });
    assert.equal(hdrGone.gain, '1', 'the gain is complete once the cover has scrolled away');
    assert.equal(hdrGone.after, '1');
    assert.equal(hdrGone.height, hdrTop.height, 'the header box never changes (CLS 0 on the header)');
    const sheen = await page.evaluate(() => document.querySelector('[data-sheen]').style.getPropertyValue('--sheen-angle'));
    assert.match(sheen, /^\d+(\.\d+)?deg$/, 'the sheen angle is scroll-written');

    /* The legend decodes the ring: swatches carry the encodings' own tones. */
    const legend = await page.evaluate(() => {
      const items = [...document.querySelectorAll('.hl-item')];
      return items.map((li) => ({ bg: getComputedStyle(li.querySelector('.hl-swatch')).backgroundColor, label: li.querySelector('.hl-label').textContent }));
    });
    assert.equal(legend.length, 2, 'the legend stands adjacent to the shape it decodes');
    assert.equal(legend[0].label, 'Above 200-DMA');
    assert.notEqual(legend[0].bg, legend[1].bg, 'the two encodings carry two tones');

    /* The persistent strip: 44px by construction, pins under the header, condenses by gain. */
    await scrollToY(page, 0);
    await page.waitForTimeout(250);
    const stripTop0 = await page.evaluate(() => {
      const strip = document.querySelector('.hero-strip');
      const hdr = document.querySelector('.hdr');
      strip.style.setProperty('--strip-top', `${hdr.getBoundingClientRect().height}px`);
      return { h: strip.getBoundingClientRect().height, gain: strip.style.getPropertyValue('--strip-gain') };
    });
    assert.equal(stripTop0.h, 44, 'the strip is one 44px line — its whole §13.5 claim');
    assert.equal(stripTop0.gain, '0', 'in flow, the strip is uncondensed');
    await scrollToY(page, 1400);
    await page.waitForTimeout(300);
    const pinned = await page.evaluate(() => {
      const strip = document.querySelector('.hero-strip');
      const hdr = document.querySelector('.hdr');
      return {
        top: strip.getBoundingClientRect().top,
        hdrH: hdr.getBoundingClientRect().height,
        gain: strip.style.getPropertyValue('--strip-gain'),
        before: getComputedStyle(strip, '::before').opacity,
        h: strip.getBoundingClientRect().height,
        thirdLabelW: document.querySelectorAll('.hs-item')[2].querySelector('.hs-label').getBoundingClientRect().width,
      };
    });
    assert.ok(Math.abs(pinned.top - pinned.hdrH) <= 1, `the strip pins directly under the header (top ${pinned.top} vs header ${pinned.hdrH})`);
    assert.equal(pinned.gain, '1', 'pinned, the condense gain is complete');
    assert.equal(pinned.before, '1', 'the separated ground + hairline have faded in');
    assert.equal(pinned.h, 44, 'the strip’s box never changes height (CLS 0)');
    assert.ok(pinned.thirdLabelW <= 1, 'on the phone the later items keep figures and drop labels (clipped to the accessibility tree — Wave 2)');
    await page.screenshot({ path: join(shots, 'fixture-390-pinned-strip.png') });

    /* Anchor glides are on under motion-allowed. */
    const glide = await page.evaluate(() => getComputedStyle(document.documentElement).scrollBehavior);
    assert.equal(glide, 'smooth', 'data-glides smooths anchor travel where motion is allowed');

    const cls = await page.evaluate(() => window.__shifts);
    assert.ok(cls < 0.01, `CLS across the run stays under 0.01 (got ${cls})`);
    await page.screenshot({ path: join(shots, 'fixture-390-scrolled.png') });
    await ctx.close();
  }

  /* ── Pass 2: desktop width screenshot ── */
  {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await ctx.newPage();
    await serve(page);
    await page.goto('http://aotp.fixture/', { waitUntil: 'load' });
    await page.waitForFunction(() => window.__armed !== undefined);
    await page.screenshot({ path: join(shots, 'fixture-1440-top.png') });
    await ctx.close();
  }

  /* ── Pass 3: reduced motion — everything static, everything visible ── */
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' });
    const page = await ctx.newPage();
    await serve(page);
    await page.goto('http://aotp.fixture/', { waitUntil: 'load' });
    await page.waitForFunction(() => window.__armed !== undefined);
    assert.equal(await page.evaluate(() => window.__armed), 0, 'reduced motion arms nothing');
    const settle = await page.evaluate(() => getComputedStyle(document.querySelector('.hr-arc')).animationName);
    assert.equal(settle, 'none', 'the settle does not run under reduced motion');
    const glide = await page.evaluate(() => getComputedStyle(document.documentElement).scrollBehavior);
    assert.equal(glide, 'auto', 'anchor travel is an instant jump under reduced motion');
    await scrollToY(page, 1000);
    await page.waitForTimeout(400);
    const state = await page.evaluate(() => ({
      revealed: document.querySelector('#below1').hasAttribute('data-revealed'),
      opacity: getComputedStyle(document.querySelector('#below1')).opacity,
      sheen: document.querySelector('[data-sheen]').style.getPropertyValue('--sheen-angle'),
    }));
    assert.equal(state.revealed, false, 'no reveal fires under reduced motion');
    assert.equal(state.opacity, '1', 'the section simply stands, fully visible');
    assert.equal(state.sheen, '', 'the sheen angle is never written — the gradient is static');
    await ctx.close();
  }

  /* ── Pass 4: no JavaScript — the page is complete without it ── */
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, javaScriptEnabled: false });
    const page = await ctx.newPage();
    await serve(page);
    await page.goto('http://aotp.fixture/', { waitUntil: 'load' });
    const state = await page.evaluate(() => ({
      centre: document.querySelector('.hr-centre').textContent.includes('46.6%'),
      below: getComputedStyle(document.querySelector('#below1')).opacity,
      dash: document.querySelector('.hr-arc').getAttribute('stroke-dasharray'),
    }));
    assert.equal(state.centre, true, 'the hero figure stands without JS');
    assert.equal(state.below, '1', 'below-fold sections are visible without JS');
    assert.equal(state.dash, `${ARC} ${C}`, 'the ring rests at its published proportion without JS');
    await ctx.close();
  }

  /* ── Pass 5: no IntersectionObserver — nothing arms, nothing hides ── */
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const page = await ctx.newPage();
    await page.addInitScript(() => { window.IntersectionObserver = undefined; });
    await serve(page);
    await page.goto('http://aotp.fixture/', { waitUntil: 'load' });
    await page.waitForFunction(() => window.__armed !== undefined);
    assert.equal(await page.evaluate(() => window.__armed), 0, 'without an observer nothing arms');
    await scrollToY(page, 1000);
    await page.waitForTimeout(300);
    const opacity = await page.evaluate(() => getComputedStyle(document.querySelector('#below1')).opacity);
    assert.equal(opacity, '1', 'the section stands fully visible');
    await ctx.close();
  }

  await browser.close();
  console.log('aotp-kit.browser: all passes green');
})().catch((err) => { console.error(err); process.exit(1); });
