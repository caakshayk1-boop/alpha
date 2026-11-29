export const projects = [
  {id:'apexpro',name:'ApexPro',category:'Research',label:'Research workspace',url:'https://apexpro.askakshay.com/',description:'The market, the company, and your own point of view.',detail:'Indian equities · Watchlists · Research notes',icon:'/icons/apexpro.svg'},
  {id:'tripwire',name:'Tripwire',category:'Research',label:'Paper research',url:'https://tripwire.askakshay.com/',description:'A research diary that keeps the evidence. And the mistakes.',detail:'Dated observations · Public record',icon:'/icons/tripwire.svg'},
  {id:'alpha',name:'Alpha',category:'Research',label:'Research desk',url:'https://alpha.askakshay.com/',description:'Follow Indian companies. See what changed and why.',detail:'Company screens · Financial evidence',symbol:'α'},
  {id:'belivune',name:'Belivune',category:'Wellbeing',label:'Web preview',url:'https://belivune.askakshay.com/',description:'A little space to reflect, breathe, and find your next step.',detail:'Daily action · Mood · Private journal',icon:'/icons/belivune.svg'},
  {id:'daywell',name:'Daywell',category:'Wellbeing',label:'Web preview',url:'https://daywell.askakshay.com/',description:'Your everyday wellbeing, one small habit at a time.',detail:'Sleep · Meals · Movement · Planner',icon:'/icons/daywell.svg'},
  {id:'tempo',name:'Tempo',category:'Wellbeing',label:'Web preview',url:'https://tempo.askakshay.com/',description:'Make room for movement. Find a routine that fits.',detail:'Guided sessions · Routines · Reflections',icon:'/icons/tempo.svg'},
  {id:'renewly',name:'Renewly',category:'Life admin',label:'Web preview',url:'https://renewly.askakshay.com/',description:'Keep the dates that cost you money in one place.',detail:'Renewals · Bills · Local notebook',symbol:'r'},
];
export const tools = [
  {id:'cashflow',name:'90-day cash flow tracker',description:'Income, expenses, and the cash you’ll actually have.',url:'https://askakshay.com/cashflow.html',type:'Tracker',icon:'wallet'},
  {id:'viability',name:'Business viability calculator',description:'Break even, runway, and the economics of your idea.',url:'https://askakshay.com/viability.html',type:'Free tool',icon:'chart'},
  {id:'npv',name:'NPV & investment calculator',description:'Cash flows, IRR, and payback before you commit.',url:'https://askakshay.com/npv.html',type:'Free tool',icon:'calculator'},
  {id:'moat',name:'Moat scorecard',description:'Five lenses on a business’s competitive advantage.',url:'https://askakshay.com/moat.html',type:'Free tool',icon:'shield'},
  {id:'calculators',name:'Finance calculators',description:'Compounding, EMI, CAGR, inflation, and retirement.',url:'https://askakshay.com/calculators.html',type:'Free tool',icon:'calculator'},
  {id:'excel',name:'NPV & ROI Excel model',description:'The workbook: cash flows, scenarios, and sensitivity.',url:'https://askakshay.com/assets/AskAkshay_NPV_ROI_Calculator.xlsx',type:'Excel download',icon:'sheet'},
];
export const essays = [
  ['012','Why EBITDA lies, and what to look at instead.','Valuation','8 min'],
  ['011','Moats, decoded: the five kinds of durable advantage.','Business','11 min'],
  ['010','How to read an annual report in thirty minutes.','Literacy','9 min'],
  ['009','Evaluating a startup job offer: the equity math nobody teaches.','Decisions','10 min'],
  ['008','Budget vs forecast: the distinction that matters.','Forecasting','6 min'],
  ['007','Five financial mistakes that kill startups before Series A.','Startup finance','8 min'],
  ['006','Working capital: the number that decides if a business survives.','Operations','7 min'],
  ['005','How to read a cash flow statement.','Literacy','8 min'],
  ['004','Unit economics, explained.','Startup finance','9 min'],
  ['003','Gross margin is a business model.','Valuation','7 min'],
  ['002','The debt trap: why cheap capital can be expensive.','Capital','8 min'],
  ['001','The difference between profit and cash.','Foundations','6 min'],
];
export const books=[
  {id:'bluebook',name:'The App Builder’s Bluebook',short:'The app builder’s\nbluebook.',description:'From a daily problem to a useful app, in 55 practical capsules.',meta:'76 pages',url:'https://askakshay.com/store.html#bluebook'},
  {id:'roam',name:'The Roam Edit',short:'The roam\nedit.',description:'Turn travel taste into useful content and a real business.',meta:'91 pages',url:'https://askakshay.com/store.html#roam'},
];
export const services=['Business case review','Financial modelling','FP&A & budgeting','Startup advisory','Dashboards & reporting','Fractional CFO','AI FP&A automation'];
export const groups=[
  {name:'Research',count:projects.filter(p=>p.category==='Research').length,target:'#projects',filter:'Research'},
  {name:'Wellbeing',count:projects.filter(p=>p.category==='Wellbeing').length,target:'#projects',filter:'Wellbeing'},
  {name:'Life admin',count:projects.filter(p=>p.category==='Life admin').length,target:'#projects',filter:'Life admin'},
  {name:'Finance tools',count:tools.length,target:'#tools'},
  {name:'Books',count:books.length,target:'#books'},
];
export const catalogCount=projects.length+tools.length+books.length;
