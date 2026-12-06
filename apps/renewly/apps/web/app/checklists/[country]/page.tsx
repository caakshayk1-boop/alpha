import Link from 'next/link';
import { notFound } from 'next/navigation';
import { countryPacks } from '@renewly/domain';
export function generateStaticParams(){ return Object.keys(countryPacks).map(country=>({country})); }
export default async function Checklist({params}:{params:Promise<{country:string}>}){
  const {country}=await params;
  const pack=Object.values(countryPacks).find(p=>p.country===country);
  if(!pack) notFound();
  return <main className="document"><div className="doc-nav"><Link className="wordmark" href="/">renewly.</Link><Link href="/">← All countries</Link></div><p className="eyebrow">{pack.country} / START WITH WHAT MATTERS</p><h1>A little less<br/>to remember.</h1><p>Starter ideas for {pack.country}, displayed in {pack.defaultCurrency}. These are prompts to find your own dates—not a list of legal requirements or official renewal durations.</p>{pack.starterItems.map(item=><article className="checklist-item" key={item.key}><h3>{item.label}</h3><p>Suggested reminder windows: {item.offsets.join(', ')} days ahead. Confirm the actual expiry and recurrence from your document.</p></article>)}<Link className="primary" href="/preview">Try the local app <span>↗</span></Link></main>;
}
