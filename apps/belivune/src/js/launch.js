/* Preview support surfaces; no pricing, signup or external data submission. */
(() => {
 const {t,esc}=BV;
 for(const [route,page] of Object.entries(BelivuneContent.pages)){
  BV.pages[route]=()=>`<div class="greet"><h1 class="h-xl">${esc(page.title)}</h1><p class="lead">${esc(page.description)}</p><p class="note">Updated ${BelivuneContent.date} · English preview copy</p></div><div class="stack section">${page.sections.map(([title,text])=>`<article class="card solid"><h2 class="h-m">${esc(title)}</h2><p class="muted">${esc(text)}</p></article>`).join('')}</div><div class="row section"><button class="btn primary" data-go="today">${t('launch.home')}</button><a class="btn soft" href="https://belivune.askakshay.com/${route}" target="_blank" rel="noopener">Open public page</a></div>`;
 }
 BV.pages.included=BV.pages.plans;
 BV.pages.notfound=()=>`<div class="greet"><h1 class="h-xl">${t('launch.notfound')}</h1><p class="lead">${t('launch.notfoundBody')}</p></div><div class="row section"><button class="btn primary" data-go="today">${t('launch.home')}</button><button class="btn soft" data-go="help">${t('launch.help')}</button></div>`;
 BV.profilePanel=()=>`<article class="card solid section"><h2 class="h-m">${t('launch.profile')}</h2><p class="muted">${t(BV.state.birthProfile?'launch.profileSaved':'launch.profileEmpty')}</p>${BV.state.birthProfile ? `<p>${esc(BV.state.birthProfile.birth)} · ${esc(BV.state.birthProfile.place || BV.state.birthProfile.zone)}</p>` : ''}<div class="row"><button class="btn soft" data-go="chart">${t('launch.editProfile')}</button>${BV.state.birthProfile?`<button class="btn soft" data-act="forgetBirth">${t('launch.forgetProfile')}</button>`:''}</div></article>`;
 BV.actions.forgetBirth=()=>{if(BV.commit(s=>{s.birthProfile=null;s.numerology.birth='';})){BV.clearMemory();BV.refresh();BV.toast(t('launch.forgetDone'));}};
 BV.actions.exportText=()=>{
  const text=['Belivune journal',`Exported ${new Date().toISOString()}`,'',...BV.state.entries.flatMap(e=>[new Date(e.at).toISOString(),e.text,''])].join('\n');
  BV.download(`belivune-journal-${Store.dayKey()}.txt`,text,'text/plain;charset=utf-8');
 };
})();
