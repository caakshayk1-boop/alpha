
/* Pre-paint: apply theme/motion before first render to avoid a flash. */
(function(){try{var s=JSON.parse(localStorage.getItem('belivune-v3')||'null'),st=s&&s.settings||{},d=document.documentElement;
var dark=st.theme==='dark'||((!st.theme||st.theme==='system')&&matchMedia('(prefers-color-scheme: dark)').matches);
d.dataset.theme=dark?'dark':'light';if(st.motion)d.dataset.motion=st.motion;if(st.textScale)d.style.setProperty('--scale',st.textScale);
if(st.lang){d.lang=st.lang;d.dir=st.lang==='ar'?'rtl':'ltr'}}catch(e){}})();
