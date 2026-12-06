/* Belivune birth-date numerology v1. Pure, versioned rules; no network or AI. */
(function(root){
'use strict';
const VERSION='birth-date-1.0';
const sum=n=>String(n).replace(/\D/g,'').split('').reduce((a,b)=>a+Number(b),0);
function reduce(n,masters=false){const steps=[n];while(n>9&&!(masters&&[11,22,33].includes(n))){n=sum(n);steps.push(n)}return {value:n,steps}}
function parseDate(s){if(!/^\d{4}-\d{2}-\d{2}$/.test(s))throw Error('Enter a complete birth date.');const [y,m,d]=s.split('-').map(Number);const date=new Date(0);date.setUTCHours(0,0,0,0);date.setUTCFullYear(y,m-1,d);if(y<1900||date.getUTCFullYear()!==y||date.getUTCMonth()!==m-1||date.getUTCDate()!==d)throw Error('Use a valid date from 1900 onward.');return {y,m,d}}
function calculate(birth,today){const b=parseDate(birth),t=parseDate(today);if(birth>today)throw Error('Your birth date cannot be in the future.');const life=reduce(sum(birth),true),birthday=reduce(b.d,true),year=reduce(sum(b.m)+sum(b.d)+sum(t.y)),month=reduce(year.value+t.m),day=reduce(month.value+t.d);return {version:VERSION,birth,today,life,birthday,year,month,day}}
const content={
1:{title:'Make a beginning',quality:'Initiative',line:'Let one small choice be yours today.',prompt:'What can you begin without waiting to feel completely ready?',action:'Spend two minutes on the first step of something that matters.',practice:'courage'},
2:{title:'Make room for connection',quality:'Cooperation',line:'Listen for what a quieter moment can offer.',prompt:'Where could listening help you understand someone better?',action:'Ask one thoughtful question and give the answer your full attention.',practice:'kindness'},
3:{title:'Give something a voice',quality:'Expression',line:'Your words can make a little room for possibility.',prompt:'What would you like to express with more honesty or playfulness?',action:'Write three sentences you have been meaning to say.',practice:'hope'},
4:{title:'Care for your foundations',quality:'Steadiness',line:'Small, repeatable acts can support what matters.',prompt:'What simple structure would make your day feel more manageable?',action:'Clear one small space or keep one realistic promise.',practice:'trust'},
5:{title:'Try a different angle',quality:'Curiosity',line:'A gentle change can invite a new perspective.',prompt:'Where might curiosity be more useful than a quick conclusion?',action:'Explore one new idea for five minutes, without needing an answer.',practice:'hope'},
6:{title:'Let care become visible',quality:'Care',line:'Include yourself in the kindness you offer.',prompt:'Who could use a little care, and what can you realistically give?',action:'Offer one specific kindness while respecting your own limits.',practice:'kindness'},
7:{title:'Leave space to notice',quality:'Reflection',line:'You can pause without having everything figured out.',prompt:'What have you noticed but not yet given yourself time to consider?',action:'Take a quiet minute and write down one honest observation.',practice:'purpose'},
8:{title:'Use your influence with care',quality:'Responsibility',line:'Focus on a choice that is within your control.',prompt:'Where can you bring more fairness or intention to your actions?',action:'Follow through on one small responsibility that reflects your values.',practice:'courage'},
9:{title:'Appreciate, then release',quality:'Perspective',line:'Make room for what you want to carry forward.',prompt:'What deserves appreciation, and what are you ready to set aside?',action:'Name one thing you are grateful for and one task you can finish.',practice:'gratitude'},
11:{quality:'Sensitivity',line:'A symbolic invitation to notice carefully and stay grounded.'},
22:{quality:'Purposeful building',line:'A symbolic invitation to turn a large intention into a small useful act.'},
33:{quality:'Compassion',line:'A symbolic invitation to care with clear, sustainable boundaries.'}
};
const api={VERSION,sum,reduce,parseDate,calculate,content};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.BelivuneNumbers=api;
})(globalThis);
