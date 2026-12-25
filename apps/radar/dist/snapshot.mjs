
function paintBrief(c,m){
 c.width=1080;c.height=1440
 const g=c.getContext('2d'),text='#effaf8',lime='#5cc8ff',soft='#a9c4c9',orange='#ffc857',neg='#ff7a90',dim='#21434e'
 const bg=g.createLinearGradient(0,0,1080,1250)
 bg.addColorStop(0,'#0f3a45');bg.addColorStop(.55,'#06151a');bg.addColorStop(1,'#0a2229')
 g.fillStyle=bg;g.fillRect(0,0,1080,1440)
 const tone=n=>n>0?lime:n<0?neg:text
 function rect(x,y,w,h,color){g.fillStyle=color;g.fillRect(x,y,w,h)}
 function label(str,x,y,size,color=text,max=976,align='left',face='Inter Tight',weight=580){
  g.textAlign=align;g.fillStyle=color;g.font=weight+' '+size+'px "'+face+'", sans-serif'
  g.fillText(String(str??'—'),x,y,max)
 }
 function mono(str,x,y,size=26,col=soft,max=966,align='left'){label(str,x,y,size,col,max,align,'Jet',500)}
 function title(str,x,y,size,max,align='left',color=text){label(str,x,y,size,color,max,align,'Bricolage Grotesque',600)}
 function paragraph(str,x,y,width){
  g.font='550 33px "Inter Tight", sans-serif'
  const words=str.split(' '),line=[]
  while(words.length&&g.measureText([...line,words[0]].join(' ')).width<=width)line.push(words.shift())
  label(line.join(' '),x,words.length?y-16:y+4,33,text,width,'left','Inter Tight',550)
  if(words.length)label(words.join(' '),x,y+22,33,text,width,'left','Inter Tight',550)
 }
 const rule=y=>rect(52,y,976,2,dim)
 for(let i=0;i<3;i++){g.fillStyle=lime;g.beginPath();g.moveTo(52,52+i*13);g.lineTo(81,35+13*i);g.lineTo(104,43+13*i);g.lineTo(75,60+13*i);g.fill()}
 title('Radar',119,85,53,177)
 mono(m.type==='list'?'NSE  /  SHORTLIST':'NSE  /  STOCK BRIEF',1028,58,25,lime,566,'right')
 mono(m.asOf,1028,91,24,soft,730,'right')
 rule(117)
 if(m.type==='stock'){
  title(m.title,52,212,80,535)
  title(m.price,1028,210,69,435,'right')
  label(m.name+'  ·  '+m.sector,52,259,31,soft,710)
  mono(m.move+' DAY',1028,257,32,tone(m.change),249,'right')
  rect(52,300,976,405,'#0c2129')
  rect(52,300,7,405,lime)
  title(m.heading,87,365,51,m.focus?670:899)
  if(m.focus)mono(m.focus.toUpperCase(),989,360,29,lime,200,'right')
  rect(87,393,903,2,'#21434e')
  m.lines.forEach(([key,value],i)=>{
   const y=445+i*98
   mono(key.toUpperCase(),88,y,28,[lime,orange,'#bcd4ff'][i],187)
   paragraph(value,297,y,694)
  })
  if(m.range){
   const {low,high,pos,label:gap}=m.range
   mono('52W',52,766,26,soft)
   label(low,137,769,33,text,228)
   mono(gap,540,767,26,text,344,'center')
   label(high,1028,769,33,text,279,'right')
   const w=976*Math.max(0,Math.min(1,pos))
   rect(52,801,976,9,dim);rect(52,801,w,9,lime)
   for(let i=0;i<=40;i++)rect(52+976*i/40,812,2,i%5?6:15,dim)
   rect(46+w,789,12,33,text)
  }else mono('52-WEEK RANGE UNAVAILABLE',52,796)
  m.levels.forEach(([period,price,move,n],i)=>{
   const x=52+i*333
   mono(period+' AVERAGE',x,881,26)
   label(price,x,929,38,text,189)
   mono(move,x+304,927,26,tone(n),111,'right')
  })
  rule(960)
  m.readings.forEach(([k,v],i)=>{
   const x=52+i*333
   mono(k.toUpperCase(),x,1009,26)
   label(v,x,1057,40,text,300)
  })
  rule(1085)
  ;[...m.returns,['1M VS SECTOR',m.relative,m.peer.delta]].forEach(([k,v,n],i)=>{
   const x=52+i*238
   mono(k,x,1136,26)
   label(v,x,1184,39,tone(n),255)
  })
  rule(1213)
  label(m.focus?m.focus+'  ·  '+m.fit+'/100 fit':m.candidates,52,1261,30,m.focus?lime:soft,514)
  label('Tripwire gate  '+m.gateText,1028,1261,30,text,411,'right')
  mono('Close data  '+m.reference,52,1302,24,soft,514)
  mono(m.gateDate,1028,1302,24,soft,437,'right')
 }else{
  title(m.title,52,211,76,973)
  label(m.filters,52,262,32,soft,976)
  rect(52,304,976,142,'#0c2129')
  m.stats.forEach(([k,v],i)=>{
   mono(k.toUpperCase(),81+324*i,354,27)
   title(v,81+324*i,415,50,280,'left',i===0?lime:text)
  })
  label('First '+m.list.length+'  ·  Sorted by '+({Size:'market cap',Rise:'biggest rise',Fall:'biggest fall'})[m.sort],52,512,34,text,705)
  mono('PRICE  /  INR',1028,509,25,lime,240,'right')
  const x=[52,391,513,634,783,879,1028],width=[178,152,107,105,134,82,134]
  m.labels.forEach((name,i)=>mono(name.toUpperCase(),x[i],580,24,soft,width[i],i?'right':'left'))
  m.list.forEach((r,i)=>{
   const y=646+68*i
   rule(y-45)
   r.forEach(([v,n],j)=>label(v,x[j],y,j?30:31,tone(n),width[j],j?'right':'left',j?'Jet':'Inter Tight',j?500:720))
  })
  if(!m.list.length)label('No matches for this screen.',52,702,39,soft)
  rule(1156)
  label('Vs sector     1M return minus sector median, in percentage points.',52,1207,30,text,976)
  label('Above          Number of 20D, 50D and 200D averages below price.',52,1251,30,text,976)
  mono('Close data  '+m.reference+'  /  Volume vs 20D average',52,1305,24,soft)
 }
 rule(1338)
 title('radar.askakshay.com',52,1401,35,430,'left',lime)
 label('Paper research only',1028,1399,28,soft,498,'right')
}

export function paintReport(c,model){
 if(model.type==='stock'||model.type==='list')return paintBrief(c,model)
 const g=c.getContext('2d'),ice='#5cc8ff',dim='#a9c4c9',white='#effaf8',line='#21434e'
 c.width=1080;c.height=1440
 const bg=g.createLinearGradient(0,0,1020,1440)
 bg.addColorStop(0,'#0f3a45');bg.addColorStop(.4,'#0a2229');bg.addColorStop(1,'#06151a')
 g.fillStyle=bg;g.fillRect(0,0,1080,1440)
 function write(str,x,y,size,color=white,width=955,bold=550,mono=false){
 g.fillStyle=color;g.font=`${bold} ${size}px ${mono?'Jet,monospace':'"Bricolage Grotesque",sans-serif'}`
 g.fillText(str,x,y,width)
 }
 const rule=y=>{g.fillStyle=line;g.fillRect(60,y,960,2)}
 const tone=n=>n>0?'#5cc8ff':n<0?'#ff8586':white
 for(let i=0;i<3;i++){g.fillStyle=ice;g.beginPath();g.moveTo(60,76+12*i);g.lineTo(89,59+12*i);g.lineTo(110,67+12*i);g.lineTo(81,84+12*i);g.fill()}
 write('Radar',130,99,47,white,300,720);write(model.tag,632,94,24,ice,380,500,true)
 rule(142)
 write(model.title,60,254,82,white,955,700)
 write(model.subtitle,60,308,31,dim)
 if(model.rows){
 write(model.count,60,384,30,ice)
 const cols=[60,373,610,805]
 ;['SYMBOL','PRICE ₹','DAY','MONTH'].forEach((t,i)=>write(t,cols[i],462,24,dim,200,500,true))
 model.rows.forEach((r,i)=>{
 const y=531+94*i;rule(y-45)
 r.forEach(([v,n],j)=>write(v,cols[j],y,32,tone(n),[285,210,167,205][j],560,!!j))
 })
 }else{
 write(model.price,60,431,79);write(model.move,640,418,48,tone(model.change),370,600,true)
 write(model.caption,60,492,26,dim)
 const {low,high,px}=model
 if(high>low&&low>0&&px>0){
 g.fillStyle=line;g.fillRect(60,545,950,10)
 g.fillStyle=ice;g.fillRect(60,545,Math.min(950,Math.max(0,950*(px-low)/(high-low))),10)
 }
 write(model.bounds,60,602,28,white)
 model.fields.forEach(([key,value,n],i)=>{
 const x=60+(i%3)*327,y=690+Math.floor(i/3)*127
 if(!(i%3))rule(y-49)
 write(key,x,y,26,dim,306);write(value,x,y+56,38,tone(n),300,580,true)
 })
 write(model.match,60,1198,28,ice)
 }
 rule(1240);write(model.time,60,1294,26,dim)
 write('radar.askakshay.com',60,1374,32,ice)
 write('Paper. Not a recommendation.',565,1374,24,dim,450,500,true)
}
