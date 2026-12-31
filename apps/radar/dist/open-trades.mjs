const finite=Number.isFinite,esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
// The open-trade strip over the chart (31 Dec 2026, owner: "if they are part of LockedFree and Tripwire, it should show across all
// the 4 apps"): the same words as packages/ui position.ts openTradesHtml, from the same rows. Empty when neither book holds the share.
const ppMon=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'],ppDay=d=>(+d.slice(8,10))+' '+ppMon[+d.slice(5,7)-1]
const ppRs=v=>'₹'+v.toLocaleString('en-IN',{minimumFractionDigits:2,maximumFractionDigits:2})
export function openTrades(list,x){
 const rows=(list||[]).filter(p=>p.state==='open'||p.state==='waiting').sort((a,b)=>(a.state==='open'?0:1)-(b.state==='open'?0:1)||String((b.entry?.day??b.signal)).localeCompare(a.entry?.day??a.signal))
 if(!rows.length)return ''
 return '<ul class="pp-ot" aria-label="Open paper trades in this share">'+rows.map(p=>{
  const label=p.book==='Rulebook'?'screen':'rule',ref=p.mark?.px??p.entry?.px
  const px=x?.price>0&&ref&&Math.abs(x.price/ref-1)<=0.25?x.price:p.mark?.px,move=p.state==='open'&&p.entry&&finite(px)?(px/p.entry.px-1)*100:null
  const passed=p.state==='waiting'&&/^\d{4}-\d{2}-\d{2}$/.test(p.enterOn||'')&&Date.now()>=Date.parse(p.enterOn+'T03:45:00Z')
  const head=p.state==='open'?'Open trade in '+p.book:passed?'Bought today by '+p.book:p.book+' buys next'
  const aim=(p.targets||[]).find(t=>!t.hit)
  const bits=p.state==='open'&&p.entry?['bought '+ppDay(p.entry.day)+' at '+ppRs(p.entry.px),finite(p.stop)?'stop '+ppRs(p.stop):'',aim?'target '+ppRs(aim.px):'']:[p.enterOn?'at the '+ppDay(p.enterOn)+' open':"at the next session's open",'picked at the '+ppDay(p.signal)+' close']
  const pct=finite(move)?`<b class="pp-ot-move ${move>0?'up':move<0?'down':''}">${(move>0?'+':move<0?'−':'')+Math.abs(move).toFixed(1)}%</b>`:''
  return `<li data-book="${esc(p.book)}" data-state="${esc(p.state)}"><i class="pp-ot-dot" aria-hidden="true"></i><span class="pp-ot-text"><b>${esc(head)}</b> · ${esc(p.rule)} ${label}<small>${esc(bits.filter(Boolean).join(' · '))}</small></span>${pct}</li>`}).join('')+'</ul>'
}
