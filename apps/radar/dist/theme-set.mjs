// Preview-only: set Radar's theme in this browser, then open a page, so a headless screenshot can show light mode.
const q=new URLSearchParams(location.search),t=q.get('t')==='Light'?'Light':'Dark',to=q.get('to')||'/'
localStorage.setItem('rd:theme',JSON.stringify(t))
location.replace(/^\/[a-z0-9/_-]*$/i.test(to)?to:'/')
