import './price-basis.css';

export function PriceBasis({ close, change }: { close:boolean; change:(next:boolean)=>void }) {
  return <div className="price-basis" role="group" aria-label="Screener prices">
    <button type="button" aria-pressed={!close} onClick={()=>change(false)}>Current</button>
    <button type="button" aria-pressed={close} onClick={()=>change(true)}>Last close</button>
    {!close && <button type="button" className="check-quotes" onClick={()=>window.dispatchEvent(new Event('askakshay:refresh-prices'))}>Refresh</button>}
  </div>;
}
