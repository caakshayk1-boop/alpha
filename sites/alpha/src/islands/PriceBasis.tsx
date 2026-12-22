const time = new Intl.DateTimeFormat('en-GB', {timeZone:'Asia/Kolkata', hour:'2-digit', minute:'2-digit', second:'2-digit', hourCycle:'h23'});
type Props = { close:boolean; change:(next:boolean)=>void; checkedAt?:number };

export function PriceBasis({ close, change, checkedAt }: Props) {
  return <div className="price-basis" role="group" aria-label="Screener prices">
    <div className="basis-switch">
      <button type="button" aria-pressed={!close} onClick={()=>change(false)}>Current</button>
      <button type="button" aria-pressed={close} onClick={()=>change(true)}>Last close</button>
    </div>
    {!close && <>
      <button type="button" className="check-quotes" onClick={()=>window.dispatchEvent(new Event('askakshay:refresh-prices'))}>
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M20 10a8 8 0 1 0-1.3 6M20 4v6h-6" />
        </svg>Refresh
      </button>
      {!!checkedAt && <small title="Time of the last price check. Each company shows its own price date.">Checked {time.format(checkedAt)} IST</small>}
    </>}
  </div>;
}
