import React, {useEffect, useState} from 'react';
import {Card} from '@astryxdesign/core/Card';
import {Text, Heading} from '@astryxdesign/core/Text';
import {HStack, VStack} from '@astryxdesign/core/Stack';
import {ArrowUpRight, ArrowDown, MagnifyingGlass, X, LinkedinLogo, InstagramLogo, EnvelopeSimple, WhatsappLogo, Moon, Sun, Wallet, ChartBar, Calculator, ShieldCheck, FileXls, ArrowRight, ArrowUp, BookOpen, ArrowSquareOut} from '@phosphor-icons/react';
import {projects,tools,essays,books,services,groups,catalogCount} from './data.js';

const icons={wallet:Wallet,chart:ChartBar,calculator:Calculator,shield:ShieldCheck,sheet:FileXls};
const T=({children,className='',...props})=><Text type="inherit" display={props.as==='p'?'block':'inline'} className={className} {...props}>{children}</Text>;
const Ext=({children,href,className='',...props})=><a href={href} className={className} {...props}>{children}<ArrowUpRight size={16} aria-hidden="true"/></a>;
const categories=['All','Research','Wellbeing','Life admin'];

function Profile(){
 const [dark,setDark]=useState(false);
 useEffect(()=>{try{const saved=localStorage.getItem('akk:theme');if(saved==='dark'){setDark(true);document.documentElement.dataset.appearance='dark';}}catch{}},[]);
 function toggle(){const next=!dark;setDark(next);document.documentElement.dataset.appearance=next?'dark':'light';try{localStorage.setItem('akk:theme',next?'dark':'light')}catch{}}
 return <aside className="profile" aria-label="About Akshay">
   <a href="/" className="monogram" aria-label="Akshay home">ak<T className="monogram-period">.</T></a>
   <Heading level={1}>Akshay K Kothari</Heading>
   <T as="p" className="identity">CA. Finance operator. App builder.</T>
   <T as="p" className="bio">I work with numbers for a living.<br/>I build things to make them useful.</T>
   <T as="p" className="bio">10 years in FP&A. Now turning real problems into <strong>tools, apps, and ideas you can use.</strong></T>
   <a className="primary explore" href="#projects">Explore my projects <ArrowDown size={16} aria-hidden="true"/></a>
   <section className="newsletter" aria-labelledby="newsletter-title">
     <Heading level={2} id="newsletter-title">A note from my desk.</Heading>
     <T as="p">Finance that makes sense. Read <a href="https://marginnotes.beehiiv.com/">Margin Notes</a>.</T>
     <form action="https://marginnotes.beehiiv.com/subscribe" method="get" className="subscribe">
       <label className="sr-only" htmlFor="email">Email address for Margin Notes</label>
       <input id="email" name="email" type="email" autoComplete="email" placeholder="you@example.com" required maxLength={254}/>
       <button type="submit">Subscribe</button>
     </form>
     <T as="p" className="form-note">Finish signing up on Beehiiv.</T>
   </section>
   <nav className="socials" aria-label="Find Akshay online">
    <a href="https://linkedin.com/in/akkothari" aria-label="Akshay on LinkedIn"><LinkedinLogo size={20}/></a>
    <a href="https://instagram.com/askakshayfinance" aria-label="Ask Akshay on Instagram"><InstagramLogo size={20}/></a>
    <a href="mailto:ca.akkothari@gmail.com" aria-label="Email Akshay"><EnvelopeSimple size={20}/></a>
    <a href="https://wa.me/919836665840" aria-label="Message Akshay on WhatsApp"><WhatsappLogo size={20}/></a>
    <button onClick={toggle} type="button" aria-label={dark?'Switch to light theme':'Switch to dark theme'} aria-pressed={dark}>{dark?<Sun size={20}/>:<Moon size={20}/>}</button>
   </nav>
   <nav className="page-nav" aria-label="On this page">
    <a href="#projects">Projects</a><a href="#trackers">Trackers</a><a href="#tools">Tools</a><a href="#writing">Writing</a><a href="#books">Books</a><a href="#work">Work with me</a>
   </nav>
   <a href="https://askakshay.com/" className="original-site">The original Ask Akshay <ArrowUpRight size={14} aria-hidden="true"/></a>
 </aside>
}
function Overview({onCategory}){
 return <section className="overview" aria-labelledby="overview-title">
  <header className="overview-header"><Heading level={2} id="overview-title"><strong>{catalogCount}</strong> things I’ve built</Heading><T className="quiet">One curious mind.</T></header>
  <T as="p" className="overview-intro">Finance, wellbeing, and a little less life admin.</T>
  <figure className="catalog-chart" aria-label={`Project collection: ${groups.map(g=>g.count+' '+g.name).join(', ')}`}>
   <ol>{groups.map(g=><li key={g.name}><a href={g.target} onClick={()=>g.filter&&onCategory(g.filter)} className="chart-link"><T className="bar-value">{g.count}</T><i className="bar" style={{'--bar-fraction':g.count/Math.max(...groups.map(group=>group.count))}} aria-hidden="true"/><T className="bar-label">{g.name}</T></a></li>)}</ol>
   <figcaption>Apps, tools, and books in this collection <T>Explore a category</T></figcaption>
  </figure>
 </section>
}
function ProjectCard({project:p}){
 return <article className={'project project-'+p.id}>
  <Card padding={0} elevation="none" className="project-card">
   <a href={p.url} className="project-link" aria-label={`Open ${p.name}: ${p.description}`}>
    <HStack gap={3} vAlign="center" className="project-title">
      {p.icon?<img src={p.icon} width="32" height="32" alt="" className="project-icon"/>:<T className={'project-symbol symbol-'+p.id} aria-hidden="true">{p.symbol}</T>}
      <Heading level={3}>{p.name}</Heading><ArrowUpRight className="project-arrow" size={18} aria-hidden="true"/>
    </HStack>
    <T as="p" className="project-description">{p.description}</T>
    <footer className="project-meta"><T>{p.category}</T><T className="project-status">{p.label}</T></footer>
   </a>
  </Card>
 </article>
}
function Directory({category,setCategory}){
 const [query,setQuery]=useState('');
 useEffect(()=>{
  const restore=()=>{const p=new URLSearchParams(location.search);setCategory(categories.includes(p.get('category'))?p.get('category'):'All');setQuery(p.get('q')||'')};restore();window.addEventListener('popstate',restore);return()=>window.removeEventListener('popstate',restore);
 },[setCategory]);
 function updateUrl(nextCategory,nextQuery){const u=new URL(location.href);if(nextCategory==='All')u.searchParams.delete('category');else u.searchParams.set('category',nextCategory);if(nextQuery)u.searchParams.set('q',nextQuery);else u.searchParams.delete('q');history.replaceState({},'',u)}
 const results=projects.filter(p=>(category==='All'||p.category===category)&&`${p.name} ${p.description} ${p.detail} ${p.category}`.toLowerCase().includes(query.trim().toLowerCase()));
 return <section id="projects" className="directory" aria-labelledby="projects-title">
  <header className="section-header"><Heading level={2} id="projects-title">My projects</Heading><T className="section-count" role="status" aria-live="polite">{results.length} of {projects.length}</T></header>
  <noscript><p className="section-note">All projects are shown. Search and category filters need JavaScript.</p></noscript>
  <section className="directory-controls" aria-label="Find a project">
   <nav className="filters" aria-label="Filter projects">{categories.map(c=><button type="button" key={c} aria-pressed={category===c} onClick={()=>{setCategory(c);updateUrl(c,query)}}>{c}</button>)}</nav>
   <label className="search"><MagnifyingGlass size={17} aria-hidden="true"/><T className="sr-only">Search projects</T><input type="search" value={query} onChange={e=>{setQuery(e.target.value);updateUrl(category,e.target.value)}} placeholder="Find a project…"/>{query&&<button type="button" aria-label="Clear search" onClick={()=>{setQuery('');updateUrl(category,'')}}><X size={14}/></button>}</label>
  </section>
  <section className="projects-grid" aria-label="Project results">{results.map(p=><ProjectCard key={p.id} project={p}/>)}</section>
  {!results.length&&<section className="empty" role="status"><MagnifyingGlass size={28} aria-hidden="true"/><Heading level={3}>No projects found</Heading><T as="p">Try a name like Tempo, or reset your filters.</T><button className="quiet-button" type="button" onClick={()=>{setQuery('');setCategory('All');updateUrl('All','')}}>Show all projects</button></section>}
  <T as="p" className="section-note">Built to be used. Web previews are works in progress.</T>
 </section>
}
function Trackers(){
 const trackers=[['cashflow','Cash flow','What’s coming in. What’s going out.','https://askakshay.com/cashflow.html',Wallet],['renewals','Renewals','Bills, subscriptions, and important dates.','https://renewly.askakshay.com/app/',Calculator],['wellbeing','Daily wellbeing','Sleep, mood, meals, and small wins.','https://daywell.askakshay.com/',Sun],['research','Research record','Dated observations and paper outcomes.','https://tripwire.askakshay.com/#/glass',ChartBar]];
 return <section id="trackers" aria-labelledby="trackers-title"><header className="section-header"><Heading level={2} id="trackers-title">Keep track of what matters</Heading><T className="quiet">Your everyday tools</T></header><section className="tracker-grid" aria-label="Tracker shortcuts">{trackers.map(([id,name,desc,url,Icon])=><a className="tracker" href={url} key={id}><Icon size={22} weight="regular" aria-hidden="true"/><Heading level={3}>{name}</Heading><T as="p">{desc}</T><ArrowUpRight size={16} className="tracker-arrow" aria-hidden="true"/></a>)}</section><T as="p" className="section-note">Open each tracker where your records live. Personal data stays there.</T></section>
}
function Tools(){return <section id="tools" aria-labelledby="tools-title"><header className="section-header"><Heading level={2} id="tools-title">Tools for the numbers</Heading><T className="quiet">Free to use</T></header><ul className="tool-list">{tools.map(t=>{const Icon=icons[t.icon];return <li key={t.id}><a href={t.url} className="tool-row"><Icon size={22} aria-hidden="true"/><VStack gap={1} className="tool-copy"><Heading level={3}>{t.name}</Heading><T as="p">{t.description}</T></VStack><T className="tool-type">{t.type}</T><ArrowUpRight size={16} aria-hidden="true"/></a></li>})}</ul></section>}
function Writing(){const [all,setAll]=useState(false);return <section id="writing" aria-labelledby="writing-title"><header className="section-header"><Heading level={2} id="writing-title">Notes on making better decisions</Heading><Ext href="https://askakshay.com/essays.html" className="section-action">All essays</Ext></header><ul className="essay-list">{essays.slice(0,all?12:4).map(([n,title,cat,time])=><li key={n}><a href={`https://askakshay.com/essay-${n}.html`}><T className="essay-number">{n}</T><VStack gap={1}><Heading level={3}>{title}</Heading><T className="essay-meta">{cat} <T>{time}</T></T></VStack><ArrowUpRight size={16} aria-hidden="true"/></a></li>)}</ul><button className="more-button" type="button" aria-expanded={all} onClick={()=>setAll(!all)}>{all?'Show fewer essays':`Show all ${essays.length} essays`}{all?<ArrowUp size={15}/>:<ArrowDown size={15}/>}</button><section className="cases" aria-label="Business case studies"><T>Or take a business apart:</T><a href="https://askakshay.com/case-zepto.html">Zepto</a><a href="https://askakshay.com/case-dmart.html">DMart</a><a href="https://askakshay.com/case-nykaa.html">Nykaa</a><Ext href="https://askakshay.com/cases.html">All cases</Ext></section></section>}
function Books(){return <section id="books" aria-labelledby="books-title"><header className="section-header"><Heading level={2} id="books-title">A few ideas, bound together</Heading><Ext href="https://askakshay.com/store.html#sampler" className="section-action">Read a free sample</Ext></header><section className="book-grid" aria-label="Books">{books.map(b=><a href={b.url} key={b.id} className={'book book-'+b.id}><section className="book-cover" aria-label={b.name}><BookOpen size={21} aria-hidden="true"/><T className="book-cover-title">{b.short}</T><T className="book-author">Akshay K Kothari</T></section><section className="book-description"><Heading level={3}>{b.name}</Heading><T as="p">{b.description}</T><T className="book-meta">Digital guide <T>{b.meta}</T><ArrowUpRight size={16} aria-hidden="true"/></T></section></a>)}</section></section>}
function Work(){return <section id="work" className="work" aria-labelledby="work-title"><Heading level={2} id="work-title">Good questions.<br/>Better numbers.</Heading><T as="p">Have a business decision on your desk? Let’s work through it.</T><ul className="services">{services.map(s=><li key={s}><Ext href={`https://wa.me/919836665840?text=${encodeURIComponent(`Hi Akshay, I’d like to discuss ${s.toLowerCase()}.`)}`}>{s}</Ext></li>)}</ul><a className="primary contact" href="https://wa.me/919836665840?text=Hi%20Akshay%2C%20I%27d%20like%20to%20discuss%20a%20business%20case%20review">Let’s talk <WhatsappLogo size={19} aria-hidden="true"/></a><a className="network-link" href="https://askakshay.com/network.html">Meet the CA & FP&A network <ArrowUpRight size={15} aria-hidden="true"/></a></section>}
export default function App(){const [category,setCategory]=useState('All');function pickCategory(c){setCategory(c);const u=new URL(location.href);u.searchParams.set('category',c);u.searchParams.delete('q');history.pushState({},'',u);window.dispatchEvent(new PopStateEvent('popstate'))}
return <><a className="skip-link" href="#main">Skip to content</a><section className="page-shell"><Profile/><main id="main" tabIndex={-1}><Overview onCategory={pickCategory}/><Directory category={category} setCategory={setCategory}/><Trackers/><Tools/><Writing/><Books/><Work/><footer className="site-footer"><T>© {new Date().getFullYear()} Akshay K Kothari</T><nav aria-label="Legal"><a href="/privacy/">Privacy</a><a href="/terms/">Terms</a><a href="#main" aria-label="Back to top"><ArrowUp size={16}/></a></nav><T as="p">Finance tools and research are educational. Verify the numbers before acting.</T><T as="p" className="inspiration">Inspired by <a href="https://marclou.com/">Marc Lou</a>. Made for Ask Akshay.</T></footer></main></section></>}
