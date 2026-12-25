export const decks={market:['story','chart','sectors','cash'],desk:['rank','watching','moving','booklet']}
export const names={story:'Brief',chart:'Chart',sectors:'Sectors',cash:'Flows',rank:'Signals',watching:'Watchlist',moving:'Movers',booklet:'Portfolio'}
export function firstCards(pins={},context={}){
 const {active,watched,positions,triggered}=context
 const smart={market:active?'chart':'story',desk:triggered||watched?'watching':positions?'booklet':'rank'}
 return Object.fromEntries(Object.keys(decks).map(k=>[k,decks[k].includes(pins[k])?pins[k]:smart[k]]))
}
export function ring(k,id,step){
 const cards=decks[k],index=cards.indexOf(id)
 return cards[(Math.max(0,index)+step%cards.length+cards.length)%cards.length]
}
const GENERIC=new Set('the and for with from after over amid into than that this its are was were has have will may says said rise rose gain fall fell drop slip jump surge climb tank sink share stock market point against today early trade trading session india indian top among about pose risk cent crore lakh'.split(' '))
const keyWords=t=>new Set((t.toLowerCase().replace(/\s+[-|–]\s+[^-–|]+$/,'').match(/[a-z][a-z0-9]{2,}/g)||[]).map(w=>w.length>4?w.replace(/s$/,''):w).filter(w=>!GENERIC.has(w)))
const figures=t=>new Set((t.match(/\d[\d,]*(?:\.\d+)?/g)||[]).map(n=>n.replace(/,/g,'')).filter(n=>n.replace('.','').length>=2))
function sameEvent(a,b){
 const t=Math.abs(Date.parse(a.date)-Date.parse(b.date))
 if(!(t<=64800000))return false
 const shared=[...a.words].filter(w=>b.words.has(w)).length
 if(shared<3)return false
 return [...a.figs].some(n=>b.figs.has(n))||shared>=.6*Math.min(a.words.size,b.words.size)
}
// One event from several outlets within 18h: 3+ subject words and a shared figure or 60% of the shorter title. Newest stays.
const merged=new WeakMap()
export const alsoReported=x=>merged.get(x)||0
export function uniqueWire(items){
 const urls=new Set(),out=[],bags=[],events=[]
 for(const x of items){
 let k
 try{const u=new URL(x.url);for(const p of [...u.searchParams.keys()])if(/^utm_|^(gclid|fbclid|ref)$/i.test(p))u.searchParams.delete(p)
 k=u.host+u.pathname+u.search}catch{continue}
 const tokens=new Set(x.title.toLowerCase().replace(/\s*[-|–]\s*[^-–|]+$/,'').match(/[a-z0-9]{3,}/g)||[])
 if(urls.has(k)||bags.some(t=>(tokens.size>=4&&t.size>=4&&[...tokens].filter(w=>t.has(w)).length>=.78*Math.max(tokens.size,t.size))||(tokens.size===t.size&&tokens.size>0&&[...tokens].every(w=>t.has(w)))))continue
 const ev={date:x.date,words:keyWords(x.title),figs:figures(x.title)}
 const twin=x.date?events.findIndex(e=>e.date&&sameEvent(ev,e)):-1
 if(twin>=0){const kept=out[twin];merged.set(kept,(merged.get(kept)||0)+1);urls.add(k);continue}
 urls.add(k);bags.push(tokens);events.push(ev);out.push(x)
 }
 return out
}
export function covers(rows){
 const used=new Set(),chosen=[]
 for(const r of rows)if(!r.archived&&!used.has(r.art)){
 used.add(r.art);chosen.push(r);if(chosen.length===3)break
 }
 return chosen
}
export function movement(summary,sectors,median,watched){
 const {up,down,n}=summary
 if(!n)return {title:'Market snapshot',copy:'Waiting for the next published prices.'}
 const lead=sectors[0],lag=sectors.at(-1)
 const mark=p=>(p>0?'+':p<0?'−':'')+Math.abs(p).toFixed(2)+'%'
 const leadShare=Math.round(100*Math.max(up,down)/n)
 const name=lead?.name.replace('Consumer Cyclical','Cyclicals').replace('Consumer Defensive','Staples').replace('Financial Services','Financials').replace('Communication Services','Telecom').replace('Basic Materials','Materials')
 if(watched?.n>=3&&Math.abs(watched.median-median)>=.75){
 const gap=watched.median-median
 return {title:gap>0?'Your list leads':'Your list trails',copy:'Your watchlist median is '+Math.abs(gap).toFixed(2)+' percentage points '+(gap>0?'above':'below')+' the market median of '+mark(median)+'.'}
 }
 if(lead&&lag&&lead!==lag){
 if(lead.median<0)return {title:'Every sector fell',copy:lead.name+' held up best at '+mark(lead.median)+'. '+lag.name+' fell the most at '+mark(lag.median)+'.'}
 if(lag.median>0)return {title:'Every sector rose',copy:lead.name+' led with a median gain of '+mark(lead.median)+'. The median across all stocks was '+mark(median)+'.'}
 const positives=sectors.filter(x=>x.median>0).length
 if(lead.median===0)return {title:'Gains are scarce',copy:lead.name+' was flat while '+lag.name+' had the weakest median at '+mark(lag.median)+'.'}
 return {title:name+(/s$/.test(name)?' lead':' leads'),copy:'The sector median is '+mark(lead.median)+'. '+(positives<=sectors.length/2?'Only ':'')+positives+' of '+sectors.length+' sectors are in positive territory.'}
 }
 return {title:leadShare>50?(up>down?'Buyers lead':'Sellers lead'):'A mixed session',copy:'The median stock move is '+mark(median)+'.'}
}
export function medianOf(rows){
 const p=rows.map(x=>x.r1d).filter(Number.isFinite).sort((a,b)=>a-b),i=Math.floor(p.length/2)
 return p.length?p.length%2?p[i]:(p[i]+p[i-1])/2:null
}

