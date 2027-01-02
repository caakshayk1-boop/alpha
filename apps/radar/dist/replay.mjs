// The replay chart: closes up to the current day on a canvas, the days ahead left blank. The line eases to each new day and the
// scale eases with it. Only g.rows[0..i] is read, so a later price can never show early.
export function mountReplay(canvas,{still}){
 const ctx=canvas.getContext('2d'),css=n=>getComputedStyle(canvas).getPropertyValue(n).trim()
 let g=null,label=String,pos=null,lo=0,hi=1,raf=0,last=0
 const ro=new ResizeObserver(()=>paint());ro.observe(canvas)
 function frame(t){
  if(!canvas.isConnected){ro.disconnect();raf=0;return}
  const dt=Math.min(64,t-last||16);last=t
  const k=1-Math.exp(-dt/90),[a,b]=range();pos+=(g.i-pos)*k;lo+=(a-lo)*k;hi+=(b-hi)*k
  const moving=Math.abs(g.i-pos)>.004||Math.abs(a-lo)>(b-a)*.002||Math.abs(b-hi)>(b-a)*.002
  if(!moving){pos=g.i;lo=a;hi=b}
  paint();raf=moving?requestAnimationFrame(frame):0
 }
 function range(){const v=g.rows.slice(0,g.i+1).map(r=>r[1]),a=Math.min(...v),b=Math.max(...v),p=(b-a||b*.02)*.14;return [a-p,b+p]}
 function draw(next,fmt){
  const first=!g;g=next;label=fmt
  if(first||still()){pos=g.i;[lo,hi]=range();return paint()}
  if(!raf){last=0;raf=requestAnimationFrame(frame)}
 }
 function paint(){
  if(!g)return
  const w=canvas.clientWidth,h=canvas.clientHeight,d=Math.min(3,devicePixelRatio||1);if(!w||!h)return
  if(canvas.width!==Math.round(w*d)||canvas.height!==Math.round(h*d)){canvas.width=Math.round(w*d);canvas.height=Math.round(h*d)}
  ctx.setTransform(d,0,0,d,0,0);ctx.clearRect(0,0,w,h)
  const n=g.rows.length-1,x=i=>10+(w-24)*i/n,y=p=>h-22-(h-44)*(p-lo)/(hi-lo||1),whole=Math.floor(pos),part=pos-whole,at=i=>g.rows[Math.min(i,g.i)][1]
  const tip=at(whole)+(at(whole+1)-at(whole))*part,tx=x(pos),ty=y(tip),from=at(g.first),tone=css(tip>=from?'--up':'--down'),line=css('--line'),ink=css('--ink-2')
  ctx.font='500 12px "Inter Tight",Arial';ctx.textBaseline='bottom'
  ctx.strokeStyle=line;ctx.lineWidth=1;ctx.fillStyle=ink
   // Days still to come.
  ctx.fillStyle=css('--surface-2');ctx.globalAlpha=.55;ctx.fillRect(tx,0,Math.max(0,w-10-tx),h-20);ctx.globalAlpha=1;ctx.fillStyle=ink
  for(const f of [.12,.5,.88]){const p=lo+(hi-lo)*f,yy=Math.round(y(p))+.5;ctx.beginPath();ctx.moveTo(10,yy);ctx.lineTo(w-10,yy);ctx.stroke();ctx.textAlign='right';ctx.fillText(label(p),w-12,yy-3);ctx.textAlign='left'}
 const sx=Math.round(x(g.first))+.5;ctx.setLineDash([3,4]);ctx.beginPath();ctx.moveTo(sx,8);ctx.lineTo(sx,h-20);ctx.stroke();ctx.setLineDash([])
  ctx.fillStyle=ink;ctx.textAlign=sx>w*.6?'right':'left';ctx.fillText('You start here',sx+(sx>w*.6?-6:6),h-4);ctx.textAlign='left'
  const path=new Path2D();path.moveTo(x(0),y(at(0)));for(let i=1;i<=whole;i++)path.lineTo(x(i),y(at(i)));path.lineTo(tx,ty)
  const area=new Path2D(path);area.lineTo(tx,h-20);area.lineTo(x(0),h-20);area.closePath()
  const fill=ctx.createLinearGradient(0,0,0,h);fill.addColorStop(0,tone+'38');fill.addColorStop(1,tone+'00');ctx.fillStyle=/^#\w{6}$/.test(tone)?fill:'transparent';ctx.fill(area)
  ctx.strokeStyle=tone;ctx.lineWidth=2.2;ctx.lineJoin='round';ctx.lineCap='round';ctx.stroke(path)
  if(g.qty){const e=Math.round(y(g.cost))+.5;ctx.strokeStyle=css('--accent');ctx.lineWidth=1.3;ctx.setLineDash([5,4]);ctx.beginPath();ctx.moveTo(x(g.trades.at(-1).i),e);ctx.lineTo(w-10,e);ctx.stroke();ctx.setLineDash([])}
  for(const t of g.trades){const buy=t.kind==='buy',cx=x(t.i),cy=y(t.px)+(buy?15:-15),s=buy?1:-1;ctx.fillStyle=css('--accent');ctx.beginPath();ctx.moveTo(cx,cy-8*s);ctx.lineTo(cx+6.5,cy+4*s);ctx.lineTo(cx-6.5,cy+4*s);ctx.closePath();if(buy)ctx.fill();else{ctx.strokeStyle=css('--accent');ctx.lineWidth=2;ctx.stroke()}}
  ctx.fillStyle=tone;ctx.globalAlpha=.22;ctx.beginPath();ctx.arc(tx,ty,10,0,7);ctx.fill();ctx.globalAlpha=1;ctx.beginPath();ctx.arc(tx,ty,4.5,0,7);ctx.fill()
 }
 return {draw}
}
