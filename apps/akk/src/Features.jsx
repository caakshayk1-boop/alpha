import React,{useState,useRef} from 'react';
import {Text,Heading} from '@astryxdesign/core/Text';
import {VStack,HStack} from '@astryxdesign/core/Stack';
import {ArrowUpRight,ArrowRight,GithubLogo,LinkedinLogo,InstagramLogo,MagnifyingGlass,X,BookmarkSimple} from '@phosphor-icons/react';
import {essays} from './data.js';
import activity from './activity.json';
const T=({children,...props})=><Text type="inherit" display={props.as==='p'?'block':'inline'} {...props}>{children}</Text>;
const dateLabel=date=>new Date(date+'T12:00:00Z').toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'});

export function ProjectExtras({project,saved,onSave}){
 return <section className="project-extras" aria-label={`${project.name} details and shortcut`}>
  <details><summary>What’s inside</summary><T as="p">{project.detail}</T><a href={project.url}>Explore {project.name} <ArrowRight size={14} aria-hidden="true"/></a></details>
  <button className="save-project" type="button" aria-label={`${saved?'Unsave':'Save'} ${project.name}`} aria-pressed={saved} onClick={()=>onSave(project.id)}><BookmarkSimple size={16} weight={saved?'fill':'regular'} aria-hidden="true"/><T>{saved?'Saved':'Save'}</T></button>
 </section>
}
const recommendations=[
 ['cash','Keep an eye on my cash','90-day cash flow tracker','Map income, expenses, and the days that could leave you short.','https://askakshay.com/cashflow.html'],
 ['idea','Test a business idea','Business viability calculator','Check price, costs, and break even before committing.','https://askakshay.com/viability.html'],
 ['investment','Evaluate a project investment','NPV & investment calculator','Compare the upfront cost with future cash flows.','https://askakshay.com/npv.html'],
 ['company','Understand a company','Alpha research desk','Follow Indian companies and inspect the financial evidence.','https://alpha.askakshay.com/'],
 ['habits','Build a daily routine','Daywell','Keep sleep, meals, movement, and your planner together.','https://daywell.askakshay.com/'],
 ['bills','Remember my renewals','Renewly','Keep bills, subscriptions, and important dates in one place.','https://renewly.askakshay.com/app/'],
];
export function ToolFinder(){
 const [choice,setChoice]=useState('cash');const r=recommendations.find(r=>r[0]===choice);
 return <section className="tool-finder" aria-labelledby="finder-title"><HStack gap={3} vAlign="center" className="finder-heading"><Heading level={2} id="finder-title">Where should I start?</Heading><label><T className="sr-only">What would you like to do?</T><select value={choice} onChange={e=>setChoice(e.target.value)}>{recommendations.map(r=><option key={r[0]} value={r[0]}>{r[1]}</option>)}</select></label></HStack><section className="finder-result" aria-live="polite"><VStack gap={1}><a href={r[4]}>{r[2]} <ArrowRight size={16} aria-hidden="true"/></a><T as="p">{r[3]}</T></VStack></section></section>
}

export function Activity(){
 const [period,setPeriod]=useState('year');const [selected,setSelected]=useState(activity.days.at(-1).date);const cells=useRef(new Map());
 const days=period==='year'?activity.days:activity.days.slice(-91);
 const inspected=activity.days.find(d=>d.date===selected)||days.at(-1);
 const total=days.reduce((s,d)=>s+d.count,0);const active=days.filter(d=>d.count>0).length;
 const offset=new Date(days[0].date+'T12:00:00Z').getUTCDay();
 function changePeriod(value){setPeriod(value);if(value==='quarter'&&selected<activity.days.at(-91).date)setSelected(activity.days.at(-1).date)}
 function navigate(e,index){let next=index;switch(e.key){case 'ArrowRight':next+=7;break;case 'ArrowLeft':next-=7;break;case 'ArrowDown':next++;break;case 'ArrowUp':next--;break;case 'Home':next=0;break;case 'End':next=days.length-1;break;default:return}e.preventDefault();next=Math.max(0,Math.min(days.length-1,next));const date=days[next].date;setSelected(date);cells.current.get(date)?.focus();}
 return <section id="activity" aria-labelledby="activity-title"><header className="section-header"><Heading level={2} id="activity-title">A little work, almost every day.</Heading><a className="section-action" href={activity.source}><GithubLogo size={16} aria-hidden="true"/>GitHub <ArrowUpRight size={14} aria-hidden="true"/></a></header>
 <section className="activity-panel" aria-label="GitHub contribution calendar"><header className="activity-header"><T><strong>{total.toLocaleString('en-US')}</strong> contributions <T className="quiet">across {active} active days</T></T><nav className="filters" aria-label="Activity period"><button type="button" aria-pressed={period==='quarter'} onClick={()=>changePeriod('quarter')}>13 weeks</button><button type="button" aria-pressed={period==='year'} onClick={()=>changePeriod('year')}>1 year</button></nav></header>
 <figure className="activity-figure"><figcaption className="calendar-dates"><T>{dateLabel(days[0].date)}</T><T>{dateLabel(days.at(-1).date)}</T></figcaption><section className="calendar-scroll" aria-label="Daily contributions; use arrow keys to explore" tabIndex={0}><section className="contribution-grid" style={{'--calendar-weeks':Math.ceil((days.length+offset)/7)}}>{Array.from({length:offset},(_,i)=><i key={'pad'+i} aria-hidden="true"/>)}{days.map((d,index)=><button ref={node=>{if(node)cells.current.set(d.date,node);else cells.current.delete(d.date)}} className="contribution-day" data-level={d.level} key={d.date} type="button" aria-label={`${dateLabel(d.date)}: ${d.count} contributions`} aria-pressed={selected===d.date} tabIndex={selected===d.date?0:-1} onKeyDown={e=>navigate(e,index)} onClick={()=>setSelected(d.date)} title={`${dateLabel(d.date)}: ${d.count} contributions`}/>)}</section></section><footer className="calendar-footer"><T role="status" aria-live="polite">{dateLabel(inspected.date)} · <strong>{inspected.count}</strong> contributions</T><T className="calendar-legend">Less {[0,1,2,3,4].map(n=><i key={n} data-level={n} aria-hidden="true"/>)} More</T></footer></figure>
 <T as="p" className="section-note">Public GitHub activity · updated {dateLabel(activity.updatedAt.slice(0,10))}. Select a day to inspect it.</T></section></section>
}

export function Reading(){
 const [query,setQuery]=useState('');const [topic,setTopic]=useState('All');const [expanded,setExpanded]=useState(false);
 const topics=['All',...new Set(essays.map(e=>e[2]))];const results=essays.filter(e=>(topic==='All'||e[2]===topic)&&`${e[1]} ${e[2]}`.toLowerCase().includes(query.trim().toLowerCase()));
 const visible=expanded||query||topic!=='All'?results:results.slice(0,4);
 return <section id="writing" aria-labelledby="writing-title"><header className="section-header"><Heading level={2} id="writing-title">Notes on making better decisions</Heading><T className="quiet" role="status">{results.length} essays</T></header>
 <HStack gap={3} className="reading-controls"><label className="search"><MagnifyingGlass size={17} aria-hidden="true"/><T className="sr-only">Search essays</T><input type="search" value={query} onChange={e=>setQuery(e.target.value)} placeholder="Find an idea…"/>{query&&<button type="button" aria-label="Clear essay search" onClick={()=>setQuery('')}><X size={14}/></button>}</label><label><T className="sr-only">Essay topic</T><select value={topic} onChange={e=>setTopic(e.target.value)}>{topics.map(t=><option key={t}>{t}</option>)}</select></label></HStack>
 <ul className="essay-list">{visible.map(([n,title,cat,time])=><li key={n}><a href={`https://askakshay.com/essay-${n}.html`}><T className="essay-number">{n}</T><VStack gap={1}><Heading level={3}>{title}</Heading><T className="essay-meta">{cat} <T>{time}</T></T></VStack><ArrowUpRight size={16} aria-hidden="true"/></a></li>)}</ul>
 {!results.length&&<section className="empty"><Heading level={3}>No matching essays</Heading><T as="p">Try cash flow, valuation, or another topic.</T><button className="quiet-button" type="button" onClick={()=>{setQuery('');setTopic('All')}}>Reset reading filters</button></section>}
 {!query&&topic==='All'&&<button className="more-button" type="button" aria-expanded={expanded} onClick={()=>setExpanded(!expanded)}>{expanded?'Show fewer essays':`Browse all ${essays.length} essays`}</button>}
 <p className="section-note"><a className="reading-archive" href="https://askakshay.com/essays.html">Read all {essays.length} essays on Ask Akshay <ArrowUpRight size={14} aria-hidden="true"/></a></p>
 <section className="cases" aria-label="Business case studies"><T>Take a business apart:</T>{['Zepto','DMart','Nykaa'].map(n=><a key={n} href={`https://askakshay.com/case-${n.toLowerCase()}.html`}>{n}</a>)}<a href="https://askakshay.com/cases.html">All cases <ArrowUpRight size={14} aria-hidden="true"/></a></section></section>
}

export function Newsletter(){return <section id="newsletter" className="newsletter-feature" aria-labelledby="notes-title"><header className="section-header"><Heading level={2} id="notes-title">Margin Notes</Heading><a className="section-action" href="https://marginnotes.beehiiv.com/">Newsletter archive <ArrowUpRight size={14} aria-hidden="true"/></a></header><T as="p" className="notes-intro">A business case. A framework. A chart.<br/>Something useful for your next decision.</T><T as="p" className="notes-description">Finance writing for founders and operators, from the Ask Akshay desk.</T><form action="https://marginnotes.beehiiv.com/subscribe" method="get" className="subscribe"><label className="sr-only" htmlFor="notes-email">Your email for Margin Notes</label><input id="notes-email" name="email" type="email" autoComplete="email" placeholder="you@example.com" required maxLength={254}/><button type="submit">Subscribe</button></form><T as="p" className="section-note">Continue to Beehiiv to confirm your subscription.</T><a className="newsletter-sponsor" href="https://askakshay.com/sponsor.html">Sponsor Margin Notes <ArrowUpRight size={14} aria-hidden="true"/></a></section>}

export function Elsewhere(){const links=[['LinkedIn','Finance, FP&A, and the work behind the numbers.','https://linkedin.com/in/akkothari',LinkedinLogo],['Instagram','Follow Ask Akshay Finance.','https://instagram.com/askakshayfinance',InstagramLogo],['GitHub','The public record of what I’m building.',activity.source,GithubLogo]];return <section id="elsewhere" aria-labelledby="elsewhere-title"><header className="section-header"><Heading level={2} id="elsewhere-title">The conversation continues</Heading><T className="quiet">Find me elsewhere</T></header><ul className="tool-list">{links.map(([title,desc,url,Icon])=><li key={title}><a className="tool-row" href={url}><Icon size={22} aria-hidden="true"/><VStack gap={1} className="tool-copy"><Heading level={3}>{title}</Heading><T as="p">{desc}</T></VStack><ArrowUpRight size={16} aria-hidden="true"/></a></li>)}</ul></section>}
