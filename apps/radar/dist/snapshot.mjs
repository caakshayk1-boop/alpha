
export function paintReport(c,model){
 const g=c.getContext('2d'),ice='#c0f655',dim='#98aec3',white='#f2f6fc',line='#263649'
 c.width=1080;c.height=1440
 const bg=g.createLinearGradient(0,0,1020,1440)
 bg.addColorStop(0,'#202d25');bg.addColorStop(.4,'#111c15');bg.addColorStop(1,'#0c1210')
 g.fillStyle=bg;g.fillRect(0,0,1080,1440)
 function write(str,x,y,size,color=white,width=955,bold=550,mono=false){
 g.fillStyle=color;g.font=`${bold} ${size}px ${mono?'Jet,monospace':'Clash Display,Tight,sans-serif'}`
 g.fillText(str,x,y,width)
 }
 const rule=y=>{g.fillStyle=line;g.fillRect(60,y,960,2)}
 const tone=n=>n>0?'#c0f655':n<0?'#ff8586':white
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
