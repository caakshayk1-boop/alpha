// Data helpers for Today and Watchlist. Keep the original screen and local order intact.
export function leaders(rows, saved) {
 const personal=saved.size>=3
 const list=rows.filter(x=>Number.isFinite(x.r1d)&&x.price>0&&(!personal||saved.has(x.sym)))
   .sort((a,b)=>Math.abs(b.r1d)-Math.abs(a.r1d)||a.sym.localeCompare(b.sym)).slice(0,5)
 return {personal,list}
}
export function reorder(items,symbol,before) {
 const result=Array.from(items),from=result.indexOf(symbol),to=result.indexOf(before)
 if(from!==-1&&to!==-1&&from!==to)result.splice(to,0,...result.splice(from,1))
 return result
}
export function dayChange(list) {
 if(!list.length||list.some(p=>!p.mark||!Number.isFinite(p.x?.r1d)||p.x.r1d<=-100))return null
 return list.reduce((sum,p)=>sum+p.mark*p.x.r1d/(100+p.x.r1d),0)
}
const fold=s=>String(s||'').toLowerCase().replace(/[^a-z0-9]/g,'')
function rank(x,q) {
 const ticker=fold(x.sym),name=fold(x.name)
 if(ticker===q)return 0
 if(ticker.startsWith(q))return 1
 if(name.startsWith(q))return 2
 if(ticker.includes(q)||name.includes(q))return 3
 if(q.length<3)return 99
 for(const word of [ticker,name]){
  let i=0
  for(const c of word)if(c===q[i]&&++i===q.length)return word===ticker?4:6
  if(q.length>=4&&Math.abs(word.length-q.length)<=1){
   let a=0,b=0,n=0
   while(a<q.length&&b<word.length){
    if(q[a]===word[b]){a++;b++;continue}
    if(++n>1)break
    if(q.length>=word.length)a++
    if(q.length<=word.length)b++
   }
   if(n+q.length-a+word.length-b<=1)return 5
  }
 }
 return 99
}
export function search(rows,query,saved,recent) {
 const q=fold(query)
 return Array.from(rows,x=>({x,n:q?rank(x,q):0,r:recent.indexOf(x.sym)}))
   .filter(z=>z.n<99).sort((a,b)=>a.n-b.n||Number(saved.has(b.x.sym))-Number(saved.has(a.x.sym))||
     (a.r<0?999:a.r)-(b.r<0?999:b.r)||(b.x.mcap_cr||0)-(a.x.mcap_cr||0))
   .slice(0,20).map(z=>z.x)
}
export function clusters(stories,now=Date.now()) {
 const groups=new Map(),seen=new Map()
 for(const item of stories){
  const age=now-Date.parse(item.date)
  if(item.archived||!item.title||!(age>=0&&age<=86400000))continue
  const key=fold(item.title.replace(/\s+[-–|]\s+[^-–|]+$/,''))
  const topic=seen.get(key)||item.syms?.[0]||item.category||'Markets'
  seen.set(key,topic)
  if(!groups.has(topic))groups.set(topic,[])
  const list=groups.get(topic)
  if(!list.some(x=>x.url===item.url))list.push(item)
 }
 return [...groups]
}
export const terms={
 cap:['Market cap','The quoted price multiplied by the number of shares outstanding.','One crore shares at ₹50 each give a market value of ₹50 crore.'],
 pe:['P/E','How much the market pays for each rupee of earnings per share.','At ₹200 per share and ₹10 in earnings per share, P/E is 20.'],
 range:['52-week range','The lowest and highest prices reported over the past year.','A ₹90 to ₹150 range puts ₹120 at the midpoint.'],
 volume:['Volume vs 20 days','Trading volume divided by the average volume of the past 20 trading days.','A reading of 1.5× means 50% more shares traded than usual.'],
 average:['200-day average','The mean closing price over 200 trading sessions.','An average of ₹90 means a ₹99 close is 10% above it.'],
 roce:['Return on capital','Operating profit as a percentage of capital employed.','₹15 in operating profit on ₹100 of capital gives 15%.'],
 rsi:['RSI','A momentum measure from 0 to 100 that compares recent gains and losses.','Equal average gains and losses give a reading of 50.'],
 gate:['Swing market gate','New Swing setups are recorded only when every market check passes.','When one check fails, new entries pause. Existing records can still close.'],
 risk:['Risk units (R)','One R is the original amount at risk in a paper position.','If one R is ₹100, a gain of ₹50 is +0.5 R before costs.'],
 pnl:['Paper P&L','The gain or loss on a simulated position.','A ₹500 paper holding marked at ₹540 is up ₹40 before costs.'],
 median:['Sector median','The middle percentage change when the companies in a sector are sorted by performance.','For −1%, +2% and +6%, the median is +2%.'],
 breadth:['Breadth','The count of shares that rose, fell or closed unchanged.','Of 100 shares, 55 up and 40 down leaves 5 unchanged.']
}
export const sections={home:'/',markets:'/markets',watch:'/watch',news:'/news',strategies:'/books'}
export function sectionAt(path,hash=''){
 return Object.hasOwn(sections,hash.slice(1))?hash.slice(1):Object.keys(sections).find(k=>sections[k]===path.replace(/\/$/,''))||'home'
}
