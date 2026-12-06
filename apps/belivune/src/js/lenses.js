/* Belivune v12 · Explore + lenses: birth chart, numerology, tarot, journeys, purpose. Engines are unchanged from v11. */
(function () {
  'use strict';
  const { $, $$, esc, t, icon } = BV;
  const G = Growth, N = BelivuneNumbers, D = NumerologyDepth, A = BelivuneAstro;
  const S = () => BV.state;
  let chartIn = { birth: '', time: '', known: true, zone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC', lat: '', lon: '', offset: '', place: '', cc: '' }, chartOut = null, chartErr = '';
  let numName = '', faqQ = '';
  BV.clearMemory = () => { chartIn = { ...chartIn, birth: '', time: '', lat: '', lon: '', place: '', offset: '' }; chartOut = null; numName = ''; numMem.birth = ''; exploreCard = null; };
  const back = () => `<button class="link" data-go="explore">${icon('back')} ${t('explore.title')}</button>`;

  /* ---------- line art ---------- */
  const ART = {
    astro: '<g class="spin"><circle cx="50" cy="50" r="40"/><circle cx="50" cy="50" r="28"/><ellipse cx="50" cy="50" rx="46" ry="14" transform="rotate(-30 50 50)"/></g><circle cx="50" cy="50" r="5" fill="currentColor"/>',
    num: '<circle cx="50" cy="50" r="40"/><text x="50" y="64" text-anchor="middle" font-size="40" font-family="Georgia" fill="currentColor" stroke="none">7</text>',
    tarot: '<rect x="28" y="16" width="44" height="68" rx="7" transform="rotate(-10 50 50)"/><rect x="28" y="16" width="44" height="68" rx="7" transform="rotate(8 50 50)"/><path d="M50 38l3 8 8 3-8 3-3 8-3-8-8-3 8-3z"/>',
    journeys: '<path d="M14 80c14-30 26-30 36-10s22 20 36-30"/><circle cx="14" cy="80" r="4"/><circle cx="50" cy="70" r="4"/><circle cx="86" cy="40" r="4"/>',
    purpose: '<circle cx="50" cy="50" r="38"/><path d="M50 12v8M50 80v8M12 50h8M80 50h8"/><path d="m62 38-6 18-18 6 6-18z"/>'
  };
  const art = k => `<svg class="lens-art" viewBox="0 0 100 100" aria-hidden="true">${ART[k]}</svg>`;

  /* ---------- EXPLORE ---------- */
  BV.pages.explore = () => {
    const lens = [['chart', 'astro', 'lens.astro', 'lens.astroSub', 'tint-lav'], ['numbers', 'num', 'lens.num', 'lens.numSub', 'tint-sky'], ['tarot', 'tarot', 'lens.tarot', 'lens.tarotSub', 'tint-peach'], ['journeys', 'journeys', 'lens.journeys', 'lens.journeysSub', 'tint-lime'], ['purpose', 'purpose', 'lens.purpose', 'lens.purposeSub', 'tint-rose']];
    return `<div class="greet"><p class="eyebrow">${t('nav.explore')}</p><h1 class="h-xl">${t('explore.title')}</h1><p class="lead">${t('explore.sub')}</p></div>
      <div class="lens section">${lens.map(([r, a, h, s, c]) => `<button class="card lens-card ${c}" data-go="${r}" data-reveal data-tilt><div><h3>${t(h)}</h3><p>${t(s)}</p><span class="link small">${icon('arrow').replace('<svg', '<svg style="width:16px;height:16px;stroke:currentColor;fill:none;stroke-width:2"')}</span></div>${art(a)}</button>`).join('')}</div>
      <article class="card solid section" data-reveal><p class="eyebrow">Sourced stories</p><h2 class="h-m" style="margin:6px 0">Meaning is personal</h2><p class="small muted">Documented accounts with links. No featured person endorses Belivune.</p>
        ${Inspiration.voices.map(v => `<details class="reveal"><summary>${esc(v.name)} · <span class="muted small">${esc(v.field)}</span><span class="plus">+</span></summary><div class="body">${v.quote ? `<p class="serif" style="font-size:1.15rem">“${esc(v.quote)}”</p>` : ''}<p class="small muted" style="margin:8px 0">${esc(v.context)}</p><p class="small"><b>Try:</b> ${esc(v.action)}</p><a class="link small" href="${esc(v.url)}" target="_blank" rel="noopener">${esc(v.source)} ↗</a></div></details>`).join('')}
      </article>
      <article class="card solid section faq" data-reveal><p class="eyebrow">${t('explore.faq')}</p>
        <input class="input" id="faqQ" type="search" placeholder="${t('explore.search')}" value="${esc(faqQ)}" style="margin:12px 0" aria-label="${t('explore.search')}">
        <div id="faqList"></div></article>`;
  };
  function drawFaq() {
    const q = faqQ.toLowerCase().trim(), items = BelivuneContent.faqs.filter(f => !q || (f.q + ' ' + f.a).toLowerCase().includes(q));
    $('#faqList').innerHTML = items.length ? items.map(f => `<details><summary>${esc(f.q)}<span aria-hidden="true">+</span></summary><p>${esc(f.a)}</p></details>`).join('') : `<p class="muted small">${t('explore.none')}</p>`;
  }
  BV.pages.explore.mount = root => { drawFaq(); $('#faqQ', root).oninput = e => { faqQ = e.target.value; drawFaq(); }; };

  /* ---------- BIRTH CHART ---------- */
  let places = null; // {mode, countries:[[cc,name]], rows:{cc:[...]}}
  const regionName = cc => { try { return new Intl.DisplayNames([I18N.lang], { type: 'region' }).of(cc) || cc; } catch { return cc; } };
  async function placeFetch(path) { const controller = new AbortController(), timer = setTimeout(() => controller.abort(), 8000); try { return await fetch(path, { signal: controller.signal }); } finally { clearTimeout(timer); } }
  async function loadPlaces() {
    if (places) return places;
    try {
      const m = await placeFetch('places/mode.json').then(x => x.ok ? x.json() : {}).catch(() => ({}));
      if (m.mode !== 'full') throw 0;
      const r = await placeFetch('places/countries.json'); if (!r.ok) throw 0;
      places = { mode: 'full', meta: m, countries: (await r.json()).map(c => [c[0], c[1]]), rows: {} };
    } catch {
      const ccs = [...new Set(PlacesLite.cities.map(c => c[1]))];
      places = { mode: 'lite', countries: ccs.map(c => [c, regionName(c)]).sort((a, b) => a[1].localeCompare(b[1])), rows: {} };
    }
    return places;
  }
  async function rowsFor(cc) {
    if (places.rows[cc]) return places.rows[cc];
    if (places.mode === 'full') { const r = await placeFetch('places/' + cc + '.json'); if (!r.ok) throw 0; places.rows[cc] = (await r.json()).map(x => [x[0], cc, x[2], x[3], x[4], x[1], x[6]]); }
    else places.rows[cc] = PlacesLite.cities.filter(c => c[1] === cc);
    return places.rows[cc];
  }
  /* Union of the browser's zone list and every zone our place data uses (Chromium lists Asia/Calcutta, data uses Asia/Kolkata). */
  let zones;
  const getZones = () => { if (zones) return zones; let z = []; try { z = Intl.supportedValuesOf('timeZone'); } catch { z = ['UTC']; }
    return zones = [...new Set([...z, ...PlacesLite.cities.map(c => c[4]), 'UTC'])].filter(x => { try { new Intl.DateTimeFormat('en', { timeZone: x }); return true; } catch { return false; } }).sort(); };
  function setZone(z) { const sel = $('#cZone'); if (!sel) return; if (![...sel.options].some(o => o.value === z)) sel.add(new Option(z, z)); sel.value = z; }
  BV.pages.chart = () => {
    if (!chartIn.birth) chartIn = { ...chartIn, ...(S().birthProfile || {}), birth: S().birthProfile?.birth || S().numerology.birth || '' };
    const c = chartIn;
    const form = `<form id="chartForm" class="card solid stack" ${chartOut ? 'hidden' : ''} data-reveal>
      <div class="grid-2"><label class="field"><span>Birth date</span><input class="input" type="date" id="cBirth" min="1900-01-01" max="${BV.today()}" required value="${esc(c.birth)}"></label>
      <label class="field"><span>Birth time (24-hour clock)</span><input class="input" type="text" inputmode="numeric" pattern="([01][0-9]|2[0-3]):[0-5][0-9]" placeholder="09:30" maxlength="5" aria-describedby="cTimeRead" id="cTime" value="${esc(c.time)}" ${c.known ? '' : 'disabled'}></label></div><p id="cTimeRead" class="small muted" aria-live="polite">Use HH:MM, from 00:00 to 23:59.</p>
      <label class="check"><input type="checkbox" id="cUnknown" ${c.known ? '' : 'checked'}> I don’t know my birth time</label>
      <div class="card tint-lav" style="padding:16px"><p class="eyebrow">Birthplace</p>
        <div class="grid-2" style="margin-top:8px"><label class="field"><span>Country or territory</span><select class="input" id="cCountry"><option value="">…</option></select></label>
        <label class="field"><span>City</span><input class="input" id="cCity" type="search" autocomplete="off" placeholder="Search city" disabled></label></div>
        <div class="place-list" id="cPlaces" role="group" aria-label="Cities"></div>
        <p class="small" id="cPicked" style="margin-top:8px;font-weight:600">${c.place ? '◉ ' + esc(c.place) + ' · ' + esc(c.zone) : ''}</p>
        <p class="note" id="cPlaceNote"></p></div>
      <details class="reveal" id="manualPlace" open><summary>Enter any birthplace · time zone & coordinates <span class="plus">+</span></summary><div class="body stack">
        <label class="field"><span>Birthplace time zone (IANA)</span><select class="input" id="cZone">${[...new Set([...getZones(), c.zone])].map(z => `<option ${z === c.zone ? 'selected' : ''}>${esc(z)}</option>`).join('')}</select></label>
        <div class="grid-2"><label class="field"><span>Latitude (north +)</span><input class="input" id="cLat" type="number" step="any" min="-90" max="90" value="${esc(c.lat)}"></label><label class="field"><span>Longitude (east +)</span><input class="input" id="cLon" type="number" step="any" min="-180" max="180" value="${esc(c.lon)}"></label></div>
        <label class="field"><span>Repeated clock time? UTC offset from the birth record (e.g. -04:00)</span><input class="input" id="cOff" value="${esc(c.offset)}"></label>
        <p class="note">Use the birthplace zone, not where you live now. Coordinates enable rising sign and whole-sign houses (below 66° latitude).</p></div></details>
      <label class="check"><input type="checkbox" id="cRemember" ${S().birthProfile ? 'checked' : ''}> Save one birth profile on this device for chart and daily numbers</label><p class="small" role="alert" id="cErr" style="color:var(--danger)">${esc(chartErr)}</p>
      <button class="btn primary block" type="submit">${t('chart.calc')}</button>
      <p class="note">Birth details stay in this tab unless you choose to save them on this device. Western tropical astrology, calculated with Astronomy Engine. Symbolic reflection, not prediction.</p>
    </form>`;
    return `${back()}<div class="greet"><p class="eyebrow">${t('lens.astro')}</p><h1 class="h-xl">${t('chart.title')}</h1><p class="lead">${t('lens.astroSub')}</p></div>${form}<div id="chartOut">${chartOut ? chartReport(chartOut) : ''}</div>`;
  };
  BV.pages.chart.mount = async root => {
    const f = $('#chartForm', root);
    if (chartOut) bindReport(root);
    const unk = $('#cUnknown', root), time = $('#cTime', root);
    const readTime = () => { const v = time.value; $('#cTimeRead', root).textContent = unk.checked ? 'Time unknown: rising sign, houses and exact aspects are withheld.' : /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(v) ? `${v} = ${Number(v.slice(0,2)) % 12 || 12}:${v.slice(3)} ${Number(v.slice(0,2)) < 12 ? 'AM' : 'PM'}` : 'Use HH:MM, from 00:00 to 23:59.'; };
    unk.onchange = () => { time.disabled = unk.checked; readTime(); }; time.oninput = readTime; readTime();
    const cs = $('#cCountry', root), city = $('#cCity', root), list = $('#cPlaces', root), note = $('#cPlaceNote', root);
    f.onsubmit = e => {
      e.preventDefault();
      if (!$('#cZone').value) { $('#cErr').textContent = 'Choose the birthplace time zone.'; return; }
      const input = { birth: $('#cBirth').value, time: $('#cTime').value, known: !unk.checked, zone: $('#cZone').value, lat: $('#cLat').value, lon: $('#cLon').value, offset: unk.checked ? '' : $('#cOff').value.trim(), place: chartIn.place };
      if (input.known && !input.time) { $('#cErr').textContent = 'Add a birth time, or tick “I don’t know my birth time”.'; return; }
      try { const result = A.chart(input), remember = $('#cRemember').checked;
        if (!BV.commit(s => { if (!remember && s.birthProfile) s.numerology.birth = ''; s.birthProfile = remember ? { ...input, cc: chartIn.cc } : null; if (remember) s.numerology.birth = input.birth; })) return;
        chartOut = result; chartIn = { ...chartIn, ...input }; chartErr = ''; BV.refresh(); setTimeout(() => $('#chartOut')?.scrollIntoView({ behavior: Motion.on() ? 'smooth' : 'instant' }), 60); }
      catch (err) { chartErr = err instanceof RangeError ? 'That time zone is not supported by this browser.' : String(err.message || err); $('#cErr').textContent = chartErr; }
    };
    note.textContent = 'Loading the city list. You can enter coordinates and calculate without it.';
    list.innerHTML = '<div class="skel" style="height:40px"></div>';
    await loadPlaces(); if (!f.isConnected) return;
    cs.innerHTML = `<option value="">—</option>` + places.countries.slice().sort((a,b)=>regionName(a[0]).localeCompare(regionName(b[0]),I18N.lang)).map(([cc, n]) => `<option value="${cc}" ${cc === chartIn.cc ? 'selected' : ''}>${esc(regionName(cc))}</option>`).join('');
    list.innerHTML = '';
    note.textContent = places.mode === 'full' ? `${places.meta.count.toLocaleString()} GeoNames places · updated ${places.meta.datasetDate} · CC BY 4.0. Approximate city centres. Enter exact coordinates below when needed.` : `${PlacesLite.cities.length} built-in city centres. Search within your selected country. If your birthplace is missing, enter its exact coordinates and time zone below.`;
    let rows = [];
    const show = () => {
      const q = PlacesLite.fold(city.value).trim().split(/\s+/).filter(Boolean);
      const found = rows.filter(r => q.every(w => PlacesLite.fold(r[0] + ' ' + (r[5] || '') + ' ' + (r[6] || '')).includes(w))).slice(0, 12);
      list.innerHTML = found.map((r, i) => `<button type="button" data-i="${i}">${esc(r[0])}<small>${esc(r[5] || regionName(r[1]))} · ${esc(r[4])}</small></button>`).join('') || (city.value ? `<p class="small muted">No match — try another spelling or use manual details.</p>` : '');
      $$('button', list).forEach(b => b.onclick = () => {
        const r = found[+b.dataset.i];
        chartIn.place = r[0] + ', ' + regionName(r[1]); chartIn.lat = String(r[2]); chartIn.lon = String(r[3]); chartIn.zone = r[4];
        $('#cLat').value = r[2]; $('#cLon').value = r[3]; setZone(r[4]); city.value = r[0]; list.innerHTML = '';
        $('#cPicked').textContent = '◉ ' + chartIn.place + ' · ' + r[4]; Motion.haptic();
      });
    };
    const pick = async () => { chartIn.cc = cs.value; city.disabled = true; rows = []; list.innerHTML = ''; if (!cs.value) return; list.innerHTML = '<div class="skel" style="height:40px"></div>'; try { rows = await rowsFor(cs.value); if (!f.isConnected) return; city.disabled = false; city.focus(); city.placeholder = 'Search city'; show(); } catch { list.innerHTML = '<p class="small muted">Could not load cities. Enter details manually.</p>'; } };
    cs.onchange = () => { chartIn.place=''; chartIn.lat=''; chartIn.lon=''; $('#cPicked',root).textContent=''; $('#cLat',root).value=''; $('#cLon',root).value=''; pick(); }; city.oninput = () => { chartIn.place = ''; $('#cPicked').textContent = ''; show(); };
    if (chartIn.cc) pick();

  };
  const GLYPH = { Sun: '☉', Moon: '☽', Mercury: '☿', Venus: '♀', Mars: '♂', Jupiter: '♃', Saturn: '♄', Uranus: '♅', Neptune: '♆', Pluto: '♇' };
  function wheel(r) {
    const xy = (deg, rad) => [180 + Math.cos((180 - deg) * Math.PI / 180) * rad, 180 - Math.sin((180 - deg) * Math.PI / 180) * rad];
    let s = `<svg class="wheel" viewBox="0 0 360 360" role="img" aria-label="Zodiac wheel; placements listed below"><circle class="ring draw" cx="180" cy="180" r="160"/><circle class="ring draw" cx="180" cy="180" r="118" style="animation-delay:.3s"/><circle class="ring" cx="180" cy="180" r="70" style="opacity:.12"/>`;
    for (let i = 0; i < 12; i++) { const [x1, y1] = xy(i * 30, 118), [x2, y2] = xy(i * 30, 160), [tx, ty] = xy(i * 30 + 15, 139); s += `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="currentColor" opacity=".25"/><text x="${tx}" y="${ty}" font-size="10" text-anchor="middle" dominant-baseline="middle" fill="currentColor" opacity=".8">${A.signs[i].slice(0, 3)}</text>`; }
    if (r.asc !== null) { const [ax, ay] = xy(r.asc, 165), [bx, by] = xy(r.asc + 180, 165); s += `<line x1="${ax}" y1="${ay}" x2="${bx}" y2="${by}" stroke="currentColor" stroke-dasharray="3 4" opacity=".5"/><text x="${xy(r.asc, 176)[0]}" y="${xy(r.asc, 176)[1]}" font-size="9" text-anchor="middle" fill="currentColor">ASC</text>`; }
    if (r.known) for (const a of r.aspects.slice(0, 8)) { const p = r.planets.find(x => x.body === a.a), q = r.planets.find(x => x.body === a.b), [x1, y1] = xy(p.longitude, 70), [x2, y2] = xy(q.longitude, 70); s += `<line class="draw" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke-dasharray="${['Square', 'Opposition'].includes(a.name) ? '5 3' : 'none'}" stroke="${['Square', 'Opposition'].includes(a.name) ? '#ff8a6b' : '#57b98a'}" opacity=".7" style="animation-delay:1.2s"/>`; }
    r.planets.forEach((p, i) => { const [x, y] = xy(p.longitude, 96 - (i % 2) * 14); s += `<g class="planet" style="--i:${i}"><circle cx="${x}" cy="${y}" r="10" fill="var(--surface)" stroke="currentColor" stroke-width=".8"/><text x="${x}" y="${y + 4}" font-size="11" text-anchor="middle" fill="currentColor">${GLYPH[p.body]}</text><title>${p.body}</title></g>`; });
    return s + '</svg>';
  }
  const place = (p, r) => r.known ? `${A.signs[p.sign]} ${(Math.floor(p.degree * 10) / 10).toFixed(1)}°${p.retrograde ? ' ℞' : ''}` : p.possible.map(i => A.signs[i]).join(' / ') + (p.possible.length > 1 ? ' · time-sensitive' : '');
  function chartReport(r) {
    const st = AstroStory.build(r), sun = r.planets[0], moon = r.planets[1];
    const card = (x, i) => `<div class="story-card" data-reveal><b>${String(i + 1).padStart(2, '0')} · ${esc(x.title)}</b><br><span class="basis">${esc(x.basis)}</span><p class="muted" style="margin-top:6px">${esc(x.text)}</p>${x.action ? `<p class="small" style="margin-top:6px"><b>Try:</b> ${esc(x.action)}.</p>` : ''}${x.do ? `<p class="small" style="margin-top:6px"><b>Try:</b> ${esc(x.do)}</p>` : ''}</div>`;
    return `<div class="stack section">
      <article class="card ink-card" data-reveal>${BV.stars(24)}<p class="eyebrow">Your chart · western tropical</p><h2 class="h-l serif" style="margin:8px 0">${esc(st.headline)}</h2>
        <p class="small">Symbolic reflection, not prediction or professional advice.</p><p class="small muted">${esc(r.input.birth)} · ${r.known ? esc(r.input.time) + ' · ' : 'time unknown · '}${esc(r.input.zone)}${r.input.place ? ' · ' + esc(r.input.place) : ''}</p>
        <details class="reveal" style="border-color:rgba(255,255,255,.15)"><summary>How these themes connect <span class="plus">+</span></summary><div class="body"><p>${esc(st.intro)}</p></div></details>
        <div class="row" style="margin-top:12px"><button class="btn sm soft" style="background:rgba(255,255,255,.14);color:#fff" data-act="editChart">Edit details</button>${BV.pro.is() ? `<button class="btn sm soft" style="background:rgba(255,255,255,.14);color:#fff" data-act="exportChart">Export</button><button class="btn sm soft" style="background:rgba(255,255,255,.14);color:#fff" data-act="printChart">Print / PDF</button>` : ''}</div></article>
      <div class="grid-2"><article class="card solid" data-reveal>${wheel(r)}</article>
        <article class="card solid stack" data-reveal>${[['Sun · identity', place(sun, r)], ['Moon · needs', place(moon, r)], ['Rising · first approach', r.asc === null ? 'Needs time + coordinates' : A.signs[Math.floor(r.asc / 30)] + ' ' + (r.asc % 30).toFixed(1) + '°']].map(([k, v]) => `<div><p class="eyebrow">${k}</p><p class="h-m serif" style="margin-top:4px">${esc(v)}</p></div>`).join('')}</article></div>
      <article class="card tint-lime" data-reveal><p class="eyebrow">Your reading in 30 seconds</p>
        <div class="grid-2" style="margin-top:10px"><div><p class="tiny muted">NOTICE</p><b>${esc(st.strengths[0]?.title || 'What is known')}</b><p class="small muted">${esc(st.strengths[0]?.action || '')}</p></div><div><p class="tiny muted">REFLECT ON</p><b>${esc(st.tensions[0]?.title || 'Your own experience')}</b><p class="small muted">${esc(st.tensions[0]?.do || 'Keep what is useful; question what is not.')}</p></div></div>
        <div class="step"><p class="eyebrow">Try today</p><h3 style="margin-top:6px">${esc(st.actions[0] || 'Name one value and one small action that reflects it.')}</h3></div>
        <button class="btn primary" data-act="chartAct" data-i="0">${t('insp.use')}</button></article>
      <article class="card solid" data-reveal><p class="eyebrow">01 · Strengths to explore</p>${st.strengths.slice(0, 3).map(card).join('')}${st.strengths.length > 3 ? `<details class="reveal"><summary>${st.strengths.length - 3} more <span class="plus">+</span></summary><div class="body">${st.strengths.slice(3).map((x, i) => card(x, i + 3)).join('')}</div></details>` : ''}</article>
      ${BV.pro.gate('chart.depth', `<article class="card solid" data-reveal><p class="eyebrow">02 · Patterns to reflect on</p>${st.tensions.length ? st.tensions.map(card).join('') : `<p class="muted small" style="margin-top:8px">${r.known ? 'No squares or oppositions within the declared orbs.' : 'Withheld: exact aspects need a birth time.'}</p>`}${st.supportive.length ? `<p class="eyebrow section">Connections to work with</p>${st.supportive.map(card).join('')}` : ''}</article>
      <div class="grid-2"><article class="card tint-sky" data-reveal><p class="eyebrow">Make room for</p>${st.actions.map((a, i) => `<div class="setting"><span class="small">${esc(a)}</span><button class="btn sm soft" data-act="chartAct" data-i="${i}">↗</button></div>`).join('')}</article>
        <article class="card tint-peach" data-reveal><p class="eyebrow">Pause before</p><ul class="small" style="padding-inline-start:18px;line-height:1.8">${st.avoid.map(a => `<li>${esc(a)}</li>`).join('')}</ul></article></div>`)}
      <article class="card solid" data-reveal><details class="reveal" style="border:0;margin:0;padding:0"><summary>All placements & method <span class="plus">+</span></summary><div class="body">
        ${r.planets.map(p => `<div class="setting"><b>${GLYPH[p.body]} ${p.body}</b><span class="small">${esc(place(p, r))}${p.house ? ' · house ' + p.house : ''}</span></div>`).join('')}
        <p class="note" style="margin-top:12px">Astronomy Engine 2.1.19 (MIT): apparent geocentric positions, true ecliptic of date, tropical zodiac. Whole-sign houses (not Placidus). Orbs 6° (4° sextile). Unknown time: 49 samples across the local day; degrees, aspects and houses withheld. Historical time zones come from your browser. Interpretations are original symbolic text — not predictions.</p></div></details></article>
    </div>`;
  }
  function bindReport() { /* actions are delegated */ }
  Object.assign(BV.actions, {
    printChart() { if (!BV.pro.is()) return BV.go('included'); window.print(); },
    editChart() { $('#chartForm').hidden = false; $('#chartForm').classList.add('in'); $('#chartForm').scrollIntoView({ behavior: Motion.on() ? 'smooth' : 'instant' }); },
    exportChart() { if (!BV.pro.is()) return BV.go('included'); if (!chartOut) return; const d = chartOut.known ? chartOut : { ...chartOut, aspects: [], asc: null, note: 'Time unknown: exact positions not exported.' }; BV.download('belivune-chart-' + chartOut.input.birth + '.json', JSON.stringify(d, null, 2)); },
    chartAct(el) { const st = AstroStory.build(chartOut); BV.useAction(st.actions[+el.dataset.i] || st.actions[0], t('chart.title')); }
  });

  /* ---------- NUMEROLOGY ---------- */
  BV.pages.numbers = () => {
    const s = S(); let res = null, err = '';
    const birth = s.birthProfile?.birth || s.numerology.birth || numMem.birth;
    if (birth) { try { res = N.calculate(birth, BV.today()); } catch (e) { err = e.message; } }
    let names = null; if (res && numName) { try { names = D.names(numName, res.life.value); } catch (e) { err = e.message; } }
    const labels = { life: 'Life path', birthday: 'Birthday', year: 'Personal year', month: 'Personal month', day: 'Personal day' };
    const deep = (label, n, ctx) => { const d = D.depth[n]; return `<details class="reveal"><summary><span><b class="serif" style="color:var(--violet);font-size:1.3rem">${n}</b> · ${esc(label)} — ${esc(d[0])}</span><span class="plus">+</span></summary><div class="body"><p class="note">${esc(ctx)}</p><p style="margin:8px 0">${esc(d[1])}</p><div class="grid-2"><div><b class="small">Qualities to explore</b><p class="small muted">${esc(d[2])}</p></div><div><b class="small">Watch for imbalance</b><p class="small muted">${esc(d[3])}</p></div></div><p class="small" style="margin-top:8px"><b>Relationships:</b> ${esc(d[4])}</p><p class="small"><b>Work & choices:</b> ${esc(d[5])}</p><p class="serif" style="margin-top:10px;font-size:1.1rem">“${esc(d[6])}”</p></div></details>`; };
    const results = res ? (() => {
      const c = N.content[res.day.value], cy = D.cycles(res.birth, res.today);
      return `<div class="stack section">
        <article class="card tint-lav" data-reveal data-tilt><p class="eyebrow">Your takeaway · personal day ${res.day.value}</p><h2 class="h-l" style="margin:8px 0">${esc(c.title)}</h2><p class="muted">${esc(c.line)}</p>
          <div class="step"><p class="eyebrow">Try today</p><h3 style="margin-top:6px">${esc(c.action)}</h3></div><button class="btn primary" data-act="numAct">${t('insp.use')}</button></article>
        <div class="number-tiles" data-reveal>${Object.entries(labels).map(([k, l]) => `<div class="ntile"><b data-count="${res[k].value}">0</b><span>${l}</span><br><span class="tiny">${esc(N.content[res[k].value].quality)}</span></div>`).join('')}</div>
        ${BV.pro.gate('numbers.depth', `<article class="card solid" data-reveal><p class="eyebrow">Go deeper</p>${Object.entries(labels).map(([k, l]) => deep(l, res[k].value, { life: 'From your whole birth date. Explore where it fits and where it does not.', birthday: 'From the day of birth only.', year: 'Calendar-year theme; changes on 1 January in this method.', month: 'A short-term journal lens.', day: 'A prompt for today; you can choose differently.' }[k])).join('')}
          ${names ? Object.entries({ expression: 'Expression · full name', soul: 'Soul urge · vowels', personality: 'Personality · consonants', maturity: 'Maturity' }).filter(([k]) => names[k]).map(([k, l]) => deep(l, names[k].value, 'Uses the exact spelling you entered; another spelling can change it.')).join('') : ''}</article>
        <article class="card solid" data-reveal><p class="eyebrow">Your 12-month map · ${res.today.slice(0, 4)}</p><div class="number-tiles" style="grid-template-columns:repeat(auto-fill,minmax(82px,1fr));margin-top:10px">${cy.months.map((n, i) => `<div class="ntile" style="padding:10px 6px"><span class="tiny">${esc(BV.fmtDate(new Date(2000, i, 15), { month: 'short' }))}</span><b style="font-size:1.8rem">${n}</b><span class="tiny">${esc(N.content[n].quality)}</span></div>`).join('')}</div><p class="note" style="margin-top:10px">Themes for reflection, not good or bad months.</p></article>`)}
        <article class="card solid" data-reveal><details class="reveal" style="border:0;margin:0;padding:0"><summary>How these are calculated <span class="plus">+</span></summary><div class="body small">
          <p><b>Life path:</b> ${esc(res.birth.replace(/-/g, '').split('').join(' + '))} = ${esc(res.life.steps.join(' → '))}</p><p><b>Birthday:</b> ${esc(res.birthday.steps.join(' → '))}</p><p><b>Personal year:</b> ${esc(res.year.steps.join(' → '))} · <b>month:</b> ${esc(res.month.steps.join(' → '))} · <b>day:</b> ${esc(res.day.steps.join(' → '))}</p>
          ${names ? `<p><b>Name mapping:</b> ${esc(names.mapping)}</p>` : ''}<p class="note">Method birth-date-1.0 · Pythagorean A–Z mapping, AEIOU vowels, Y consonant · 11/22/33 preserved. Other schools differ. Symbolic, not a measurement.</p></div></details></article>
      </div>`;
    })() : '';
    return `${back()}<div class="greet"><p class="eyebrow">${t('lens.num')}</p><h1 class="h-xl">${t('num.title')}</h1><p class="lead">${t('lens.numSub')}</p></div>
      <p class="note">Symbolic prompts, not predictions or professional advice. Your choices remain your own.</p><form id="numForm" class="card solid stack" data-reveal>
        <div class="grid-2"><label class="field"><span>Birth date</span><input class="input" type="date" id="nBirth" min="1900-01-01" max="${BV.today()}" required value="${esc(birth)}"></label>
        <label class="field"><span>Name (optional, A–Z)</span><input class="input" id="nName" maxlength="100" value="${esc(numName)}" autocomplete="off"></label></div>
        <label class="check"><input type="checkbox" id="nRemember" ${s.numerology.birth ? 'checked' : ''}> Remember my birth date on this device (for a daily number)</label>
        <p class="small" role="alert" style="color:var(--danger)">${esc(err)}</p>
        <div class="row"><button class="btn primary" type="submit">${t('num.calc')}</button>${birth ? `<button class="btn soft" type="button" data-act="numForget">Forget</button>` : ''}</div>
      </form>${results}`;
  };
  const numMem = { birth: '' };
  BV.pages.numbers.mount = root => {
    $$('[data-count]', root).forEach(el => Motion.countUp(el, +el.dataset.count, 700));
    $('#numForm', root).onsubmit = e => {
      e.preventDefault(); const b = $('#nBirth').value, n = $('#nName').value;
      try { const r = N.calculate(b, BV.today()); if (n.trim()) D.names(n, r.life.value); } catch (err) { BV.toast(err.message); return; }
      numMem.birth = b; numName = n;
      BV.commit(s => { s.numerology.birth = $('#nRemember').checked ? b : ''; if (s.birthProfile) { if ($('#nRemember').checked) s.birthProfile.birth = b; else s.birthProfile = null; } });
      chartIn.birth = b; chartOut = null;
      BV.refresh();
    };
  };
  Object.assign(BV.actions, {
    numAct() { const r = N.calculate(S().numerology.birth || numMem.birth, BV.today()); BV.useAction(N.content[r.day.value].action, t('num.day') + ' ' + r.day.value); },
    numForget() { numMem.birth = ''; numName = ''; chartIn.birth = ''; chartOut = null; BV.commit(s => { s.numerology.birth = ''; s.birthProfile = null; }); BV.refresh(); BV.toast('Birth date removed from this device.'); }
  });

  /* ---------- TAROT ---------- */
  const ROMAN = ['0', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII', 'XIII', 'XIV', 'XV', 'XVI', 'XVII', 'XVIII', 'XIX', 'XX', 'XXI'];
  function cardArt(i) {
    const rays = 6 + (i % 7) * 2; let s = '<svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="30"/><circle cx="50" cy="50" r="18"/>';
    for (let k = 0; k < rays; k++) { const a = k * 2 * Math.PI / rays; s += `<line x1="${50 + Math.cos(a) * 32}" y1="${50 + Math.sin(a) * 32}" x2="${50 + Math.cos(a) * (40 + (k % 2) * 6)}" y2="${50 + Math.sin(a) * (40 + (k % 2) * 6)}"/>`; }
    return s + `<path d="M50 ${38 - (i % 3) * 2}l3 9 9 3-9 3-3 9-3-9-9-3 9-3z"/></svg>`;
  }
  let exploreCard = null, justDrew = false;
  BV.pages.tarot = () => {
    if (exploreCard === null) exploreCard = S().growth.tarot?.index ?? 0;
    const tz = S().growth.tarot, has = tz && tz.day === BV.today(), c = has ? G.deck[tz.index] : null, ex = G.deck[exploreCard];
    const stage = has ? `<div class="tcard ${justDrew ? '' : 'flip'}" id="tcard"><div class="face front-b"></div><div class="face front"><span class="num">${ROMAN[tz.index]}</span>${cardArt(tz.index)}<span class="name">${esc(c[0])}</span><span class="tiny" style="letter-spacing:.2em">BELIVUNE</span></div></div>`
      : `<div><div class="deck" id="deck" role="button" tabindex="0" aria-label="${t('tarot.draw')}"><div class="back">✦</div><div class="back">✦</div><div class="back" style="font-size:2rem">✦</div></div><p class="muted small" style="text-align:center;margin-top:18px">${t('tarot.draw')}</p></div>`;
    return `${back()}<div class="greet"><p class="eyebrow">${t('lens.tarot')}</p><h1 class="h-xl">${has ? t('tarot.yours') : t('tarot.title')}</h1><p class="lead">${t('lens.tarotSub')}</p></div>
      <p class="note">A random card for reflection, not a prediction or a decision rule.</p><div class="grid-2 section"><div class="card ink-card tarot-stage" data-reveal>${BV.stars(20)}${stage}</div>
      <div class="stack">${has ? `
        <article class="card solid" data-reveal><p class="eyebrow">The insight</p><h2 class="h-l serif" style="margin:6px 0">${esc(c[1])}.</h2><p class="muted">${esc(c[2])}</p>
          <div class="step"><p class="eyebrow">One small action</p><h3 style="margin-top:6px">${esc(c[3])}</h3></div><button class="btn primary" data-act="tarotUse">${t('insp.use')}</button></article>
        <article class="card tint-lav" data-reveal><p class="eyebrow">A question to keep</p><p class="serif" style="font-size:1.25rem;margin:8px 0">${esc(c[4])}</p><button class="btn sm soft" data-act="tarotWrite">${t('quick.write')}</button></article>
        <button class="link small" data-act="tarotClear">Clear today’s card</button>`
      : `<article class="card solid" data-reveal><p class="eyebrow">No question to get right</p><h2 class="h-m" style="margin:6px 0">See what a symbol helps you notice.</h2><p class="muted small">22 Major Arcana, upright, original reflections. A fair cryptographic random draw that stays for today. Death, The Tower and The Devil are prompts about change, assumptions and habits — never warnings.</p></article>`}</div></div>
      <article class="card solid section" data-reveal><p class="eyebrow">${t('tarot.explore')} · does not change your draw</p>
        <select class="input" id="exCard" style="margin:10px 0" aria-label="${t('tarot.explore')}">${G.deck.map((x, i) => `<option value="${i}" ${i === exploreCard ? 'selected' : ''}>${ROMAN[i]} · ${esc(x[0])}</option>`).join('')}</select>
        <h3 class="h-m">${esc(ex[1])}.</h3><p class="muted small" style="margin:6px 0">${esc(ex[2])}</p><p class="small"><b>Try:</b> ${esc(ex[3])}</p></article>
      <p class="note section">A reflective exercise, not a forecast or advice for major decisions. No birth data or AI is used.</p>`;
  };
  BV.pages.tarot.mount = root => {
    $('#exCard', root).onchange = e => { exploreCard = +e.target.value; BV.refresh(); };
    if (justDrew) { justDrew = false; requestAnimationFrame(() => requestAnimationFrame(() => { $('#tcard')?.classList.add('flip'); Motion.haptic(18); })); }
    const deck = $('#deck', root); if (!deck) return;
    const draw = () => {
      if (deck.classList.contains('shuffle')) return;
      deck.classList.add('shuffle'); Motion.haptic(10);
      setTimeout(() => {
        let index; try { index = G.draw(crypto); } catch { BV.toast('Random selection unavailable in this browser.'); return; }
        if (BV.commit(s => { s.growth.tarot = { index, day: BV.today() }; })) { exploreCard = index; justDrew = Motion.on(); BV.refresh(); }
      }, Motion.on() ? 1300 : 0);
    };
    deck.onclick = draw; deck.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); draw(); } };
  };
  Object.assign(BV.actions, {
    tarotUse() { const c = G.deck[S().growth.tarot.index]; BV.useAction(c[3], c[0]); },
    tarotWrite() { BV.journalPrompt(G.deck[S().growth.tarot.index][4]); },
    tarotClear() { const prev = S().growth.tarot; if (BV.commit(s => { s.growth.tarot = null; })) { BV.refresh(); BV.toast('Card cleared', { label: t('undo'), run: () => { BV.commit(s => { s.growth.tarot = prev; }); BV.refresh(); } }); } }
  });

  /* ---------- JOURNEYS ---------- */
  BV.pages.journeys = () => `${back()}<div class="greet"><p class="eyebrow">${t('lens.journeys')}</p><h1 class="h-xl">${t('lens.journeys')}</h1><p class="lead">${t('lens.journeysSub')}</p></div>
    <div class="stack section">${G.journey.map((j, i) => { const lk = BV.pro.stepLock(i, G.journey); return lk !== null ? lk : `<article class="card solid" data-reveal data-tilt><div class="row" style="align-items:flex-start;flex-wrap:nowrap"><b class="serif" style="font-size:2.2rem;color:var(--violet);min-width:44px">${String(i + 1).padStart(2, '0')}</b><div style="flex:1"><p class="eyebrow">${esc(j[0])}</p><h2 class="h-m" style="margin:4px 0">${esc(j[1])}</h2><p class="muted small">${esc(j[2])}</p>
      <details class="reveal"><summary>Your small action <span class="plus">+</span></summary><div class="body"><p style="font-weight:600">${esc(j[3])}</p><button class="btn sm primary" style="margin-top:8px" data-act="journeyUse" data-i="${i}">${t('insp.use')}</button></div></details></div></div></article>`; }).join('')}</div>
    <p class="note section">Practice suggestions, not a programme with proven outcomes. No completion score.</p>`;
  BV.actions.journeyUse = el => +el.dataset.i >= BV.pro.FREE_STEPS && !BV.pro.is() ? BV.go('included') : BV.useAction(G.journey[+el.dataset.i][3], t('lens.journeys'));

  /* ---------- PURPOSE ---------- */
  BV.pages.purpose = () => {
    const p = S().growth.purpose;
    return `${back()}<div class="greet"><p class="eyebrow">${t('lens.purpose')}</p><h1 class="h-xl">What matters <span class="serif">to you?</span></h1><p class="lead">You don’t need one grand answer. Begin with today.</p></div>
      <form id="purForm" class="card solid stack section" data-reveal>
        ${[['pv', 'value', '01 · What would you like more of in your life?', 'patience, courage, connection…', 180], ['pc', 'care', '02 · Who or what would this help you care for?', 'being present with people I love…', 180], ['ps', 'step', '03 · One small way to live it today?', 'phone away for one conversation…', 240]].map(([id, k, l, ph, mx]) => `<label class="field"><span>${l}</span><textarea class="input" id="${id}" maxlength="${mx}" placeholder="${ph}" style="min-height:76px" required>${esc(p[k])}</textarea></label>`).join('')}
        <div class="row"><button class="btn primary" type="submit">${t('save')}</button>${p.value ? `<button class="btn soft" type="button" data-act="purClear">Clear</button>` : ''}</div>
        <p class="note">Your words, stored only on this device. Not a diagnosis or assigned life purpose.</p></form>
      ${p.step ? `<article class="card tint-lime section" data-reveal data-tilt><p class="eyebrow">Your direction</p><h2 class="h-l serif" style="margin:8px 0">${esc(p.value)}</h2><p class="muted">${esc(p.care)}</p><div class="step"><p class="eyebrow">Next step</p><h3 style="margin-top:6px">${esc(p.step)}</h3></div><button class="btn primary" data-act="purUse">${t('insp.use')}</button></article>` : ''}`;
  };
  BV.pages.purpose.mount = root => {
    $('#purForm', root).onsubmit = e => {
      e.preventDefault(); const v = { value: $('#pv').value.trim(), care: $('#pc').value.trim(), step: $('#ps').value.trim() };
      if (!v.value || !v.care || !v.step) return;
      if (BV.commit(s => { s.growth.purpose = { value: v.value.slice(0, 180), care: v.care.slice(0, 180), step: v.step.slice(0, 240) }; })) { Motion.burst(e.submitter || $('#purForm button')); BV.refresh(); }
    };
  };
  Object.assign(BV.actions, {
    purUse() { BV.useAction(S().growth.purpose.step, t('lens.purpose')); },
    purClear() { BV.commit(s => { s.growth.purpose = { value: '', care: '', step: '' }; }); BV.refresh(); }
  });
})();
