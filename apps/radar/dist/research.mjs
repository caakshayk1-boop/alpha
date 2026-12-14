
export const questions={
 peers:'How does this company compare with sector peers on valuation and return on capital?',
 trend:'How strong is the price trend versus its sector and longer-term average?',
 risk:'Where are the valuation, drawdown and price momentum risks?'
}
export function evidence(x,rows){
 const peers=rows.filter(y=>y.sym!==x.sym&&x.sector&&y.sector===x.sector)
 const lines=[],finite=Number.isFinite
 const fmt=n=>n.toFixed(2)
 for(const [k,name,unit] of [['r1d','Daily move','%'],['r1m','Monthly return','%'],['r1y','Annual return','%'],['roce','Return on capital','%'],['pe','P/E valuation','×'],['rsi','RSI momentum','']]){
 const series=peers.map(y=>y[k]).filter(n=>finite(n)&&(k!=='pe'||n>0)).sort((a,b)=>a-b)
 if(!finite(x[k])||series.length<3||k==='pe'&&x[k]<=0)continue
 const i=Math.floor(series.length/2),med=series.length%2?series[i]:(series[i]+series[i-1])/2
 lines.push(`${name} was ${fmt(x[k])}${unit}, ${x[k]>med?'above':x[k]<med?'below':'equal to'} the ${x.sector} peer median of ${fmt(med)}${unit} (${series.length} peers).`)
 }
 if(x.price>0)for(const [k,t] of [['high52','52-week high'],['low52','52-week low'],['sma200','200-day trend average']]){
 if(x[k]>0)lines.push(`The close was ${fmt(Math.abs(x.price/x[k]-1)*100)}% ${x.price>=x[k]?'above':'below'} the ${t} of ₹${fmt(x[k])}.`)
 }
 return lines
}
