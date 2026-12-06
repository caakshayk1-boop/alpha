// Proposed USD prices for review only. No checkout provider is connected.
const TEMPO_PRICING=Object.freeze({mode:'test',currency:'USD',annualCents:2999,monthlyCents:399,credits:{enabled:false,packUnits:10,packCents:199,unit:'test export token'},liveCheckout:false});
const TempoRules={savings(c){const yearly=c.monthlyCents*12;return {cents:yearly-c.annualCents,percent:Math.round((yearly-c.annualCents)/yearly*100)}},gate(f){return !f.legacy&&!f.unlocked},balance(ledger){return ledger.reduce((s,x)=>s+x.units,0)},debit(ledger,id){if(ledger.some(x=>x.id===id)||this.balance(ledger)<1)return false;ledger.push({id,units:-1});return true}};
if(typeof module!=='undefined')module.exports={TEMPO_PRICING,TempoRules};
