import { initEffects, drawCharts } from './effects.mjs'
// askakshay Pro shell v1.
// One motion and app-shell layer shared by Radar, Tripwire, Rulebook (LockedFree) and Alpha, so all four
// move and feel the same while each keeps its own colours. It only reads the site's markup through
// selectors and adds classes; it never touches data, figures or storage that the site owns.
// Nothing touches the page at import time, so the module is safe to import while a page renders on the server.
const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches || document.documentElement.dataset.motion === 'off' || document.body?.classList.contains('still')

// Parse a displayed figure ("₹1,00,57,251", "+0.24%", "25,728.55") into parts we can re-draw while counting.
export function parseFigure(text) {
  const m = /^([^\d−-]*)([−-]?)([\d,]+(?:\.\d+)?)(.*)$/.exec((text || '').trim())
  if (!m) return null
  const [, prefix, sign, digits, suffix] = m
  const value = Number(digits.replace(/,/g, ''))
  if (!Number.isFinite(value)) return null
  const dp = (digits.split('.')[1] || '').length
  const indian = /\d,\d\d,\d{3}/.test(digits) || (/^\d{1,2},\d{3}(\.|$)/.test(digits) && value >= 1e5)
  return { prefix, sign, value, dp, suffix, indian, grouped: digits.includes(',') }
}
export function drawFigure(p, v) {
  const fixed = v.toFixed(p.dp)
  let [int, dec] = fixed.split('.')
  if (p.grouped) {
    if (p.indian && int.length > 3) int = int.slice(0, -3).replace(/\B(?=(\d{2})+(?!\d))/g, ',') + ',' + int.slice(-3)
    else int = int.replace(/\B(?=(\d{3})+(?!\d))/g, ',')
  }
  return p.prefix + p.sign + int + (dec ? '.' + dec : '') + p.suffix
}

export const themeNow = () => document.documentElement.dataset.theme || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light')

export function proShell(options = {}) {
  const cfg = {
    tabs: '[data-pro-tabs]',
    active: '[aria-current],[aria-selected="true"]',
    main: 'main',
    cards: '[data-pro-card]',
    figures: '[data-pro-figure]',
    watch: document.body,
    scroller: null,
    page: () => location.pathname,
    haptics: true,
    theme: false,
    ...options,
  }
  const doc = document.documentElement
  doc.classList.add('pro')
  initEffects()

  // Header state: a hairline and glass once the page scrolls, and a 0..1 progress for the large title.
  let queued = false, box = null
  const top = () => Math.max(0, box ? box.scrollTop : scrollY)
  const onScroll = () => {
    if (queued) return
    queued = true
    requestAnimationFrame(() => {
      queued = false
      const y = top()
      doc.classList.toggle('pro-scrolled', y > 6)
      doc.style.setProperty('--pro-collapse', Math.min(1, y / 56).toFixed(3))
    })
  }
  const bindScroll = () => {
    const next = cfg.scroller ? document.querySelector(cfg.scroller) : null
    if (next === box && box !== undefined) return
    box?.removeEventListener('scroll', onScroll)
    box = next
    ;(box || window).addEventListener('scroll', onScroll, { passive: true })
    onScroll()
  }
  addEventListener('scroll', onScroll, { passive: true })
  bindScroll()

  // Tab bar: one pill slides under the current tab. Sites that rebuild their bar on every render keep the
  // last position, so the pill still travels from the old tab to the new one.
  let last = null
  function placePill() {
    const bar = document.querySelector(cfg.tabs)
    if (!bar) return
    let pill = bar.querySelector(':scope > .pro-pill')
    if (!pill) {
      pill = document.createElement('i')
      pill.className = 'pro-pill'
      pill.setAttribute('aria-hidden', 'true')
      bar.prepend(pill)
    }
    const on = bar.querySelector(cfg.active)
    if (!on || !bar.offsetWidth) { pill.style.opacity = '0'; return }
    const b = bar.getBoundingClientRect(), r = on.getBoundingClientRect()
    const next = { x: r.left - b.left, w: r.width }
    if (!pill.dataset.placed) {
      pill.dataset.placed = '1'
      const from = last || next
      pill.style.transition = 'none'
      pill.style.width = from.w + 'px'
      pill.style.transform = `translateX(${from.x}px)`
      pill.getBoundingClientRect()
      pill.style.transition = ''
    }
    pill.style.opacity = '1'
    pill.style.width = next.w + 'px'
    pill.style.transform = `translateX(${next.x}px)`
    if (last && last.x !== next.x && !still()) {
      on.classList.remove('pro-pop'); void on.offsetWidth; on.classList.add('pro-pop')
    }
    last = next
  }
  addEventListener('resize', () => { last = null; document.querySelector(cfg.tabs)?.querySelector('.pro-pill')?.removeAttribute('data-placed'); placePill() }, { passive: true })

  // Cards rise in, staggered, when a new page opens. Cards below the fold rise as they scroll in.
  const later = 'IntersectionObserver' in window ? new IntersectionObserver(list => {
    for (const e of list) if (e.isIntersecting) { e.target.classList.add('pro-in'); e.target.classList.remove('pro-wait'); later.unobserve(e.target) }
  }, { rootMargin: '0px 0px -6% 0px' }) : null
  function rise() {
    if (still()) return
    const main = document.querySelector(cfg.main)
    if (!main) return
    main.classList.remove('pro-enter'); void main.offsetWidth; main.classList.add('pro-enter')
    let i = 0
    for (const el of main.querySelectorAll(cfg.cards)) {
      const top = el.getBoundingClientRect().top
      el.classList.remove('pro-in', 'pro-wait')
      if (top > innerHeight && later) { el.classList.add('pro-wait'); later.observe(el); continue }
      el.style.setProperty('--pro-i', String(Math.min(i++, 9)))
      void el.offsetWidth
      el.classList.add('pro-in')
    }
  }

  // Headline figures count up over 300 ms the first time a page shows them. Formats are kept exactly.
  function count() {
    if (still()) return
    for (const el of document.querySelectorAll(cfg.figures)) {
      if (el.dataset.proCounted || el.children.length) continue
      const p = parseFigure(el.textContent)
      if (!p || p.value === 0) continue
      el.dataset.proCounted = '1'
      const end = p.value, start = end * 0.92, t0 = performance.now(), final = el.textContent
      const step = now => {
        if (!el.isConnected) return
        const k = Math.min(1, (now - t0) / 300), e = 1 - Math.pow(1 - k, 3)
        el.textContent = k < 1 ? drawFigure(p, start + (end - start) * e) : final
        if (k < 1) requestAnimationFrame(step)
      }
      requestAnimationFrame(step)
    }
  }

  let lastPage = null
  function refresh() {
    if (cfg.scroller) bindScroll()
    const head = document.querySelector('.app-top, .hub-top')
    if (head?.offsetHeight) doc.style.setProperty('--pro-head-h', head.offsetHeight + 'px')
    if (cfg.theme) markTheme()
    placePill()
    drawCharts()
    const page = cfg.page()
    if (page !== lastPage) {
      const first = lastPage === null
      lastPage = page
      rise()
      count()
    }
  }

  // Re-check after the site paints. Renders that keep the same page do not replay any motion.
  let pending = false
  new MutationObserver(() => {
    if (pending) return
    pending = true
    requestAnimationFrame(() => { pending = false; refresh() })
  }).observe(cfg.watch, { childList: true, subtree: true })

  // Light and dark by hand, the way Radar has it: the choice is kept on this device and wins over the phone's own setting.
  if (cfg.theme) document.addEventListener('click', e => {
    const b = e.target.closest?.('[data-pro-theme]')
    if (!b) return
    const next = themeNow() === 'dark' ? 'light' : 'dark'
    doc.dataset.theme = next
    try { localStorage.setItem('pro:theme', next) } catch {}
    markTheme()
  })
  // Pages that swap documents in place (Astro's client router) copy the new page's <html> attributes: put the choice back.
  if (cfg.theme) document.addEventListener('astro:after-swap', () => {
    const d = document.documentElement
    try { const t = localStorage.getItem('pro:theme'); if (t === 'dark' || t === 'light') d.dataset.theme = t; else if (d.dataset.defaultTheme) d.dataset.theme = d.dataset.defaultTheme } catch {}
  })
  function markTheme() {
    const now = themeNow()
    for (const b of document.querySelectorAll('[data-pro-theme]')) b.setAttribute('aria-label', now === 'dark' ? 'Switch to light theme' : 'Switch to dark theme')
    const bg = getComputedStyle(document.body).backgroundColor
    if (bg) for (const m of document.querySelectorAll('meta[name="theme-color"]')) m.setAttribute('content', bg)
  }

  // A light tick on tab taps where the phone supports it.
  document.addEventListener('click', e => {
    if (!cfg.haptics || still()) return
    if (e.target.closest?.(cfg.tabs)) navigator.vibrate?.(6)
  }, { passive: true })

  refresh()
  return { refresh, placePill }
}

// "Since your last visit": what this device saw last time, read once per page load. The current figures are
// saved only when the page is hidden or closed, so a refresh during this visit never becomes the "last visit".
export function lastVisit(key) {
  let before = null, latest = null
  try { before = JSON.parse(localStorage.getItem(key) || 'null') } catch {}
  const keep = () => { if (latest) try { localStorage.setItem(key, JSON.stringify(latest)) } catch {} }
  addEventListener('pagehide', keep)
  document.addEventListener('visibilitychange', () => { if (document.hidden) keep() })
  return { before, note(now) { latest = { ...now, at: Date.now() } } }
}
