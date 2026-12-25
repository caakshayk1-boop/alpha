// A stack of beveled superellipses. Orthographic projection in a camera-facing frame.
// Surfaces are painted back to front. The specular band follows each plate's twist.
export function printFold(node,phase,pointer=0){
 const ctx=node.getContext('2d')
 if(!ctx)return
 const {sin,cos,PI,pow,abs,sign}=Math
 const shape=x=>sign(x)*pow(abs(x),.47)
 ctx.setTransform(node.width/500,0,0,node.height/500,0,0)
 ctx.clearRect(0,0,500,500)
 ctx.save()
 ctx.translate(248,252);ctx.rotate(-.61+.055*pointer)
 const layers=37
 for(let j=layers-1;j>=0;j--){
 const u=j/(layers-1),z=(u-.5)*333
 const a=.5+u*3.42+.32*sin(phase-.83*u)+.38*pointer
 const radius=114+17*sin(PI*u)+7*cos(phase+u*3)
 const path=new Path2D()
 const cx=z,cy=17*sin(u*6.28+phase*.51)
 for(let h=0;h<=72;h++){
 const phi=h*PI/36,x=radius*shape(cos(phi)),y=radius*.94*shape(sin(phi))
 const xx=.47*(x*cos(a)-y*sin(a)),yy=y*cos(a)+x*sin(a)
 if(!h)path.moveTo(cx+xx,cy+yy)
 else path.lineTo(cx+xx,cy+yy)
 }
 path.closePath()
 const spec=cos(a*2+phase*.4),shade=.45+.23*spec
 const fill=ctx.createLinearGradient(cx-75,cy-100,cx+60,cy+105)
 fill.addColorStop(0,'#40473d');fill.addColorStop(.22,'#141914');fill.addColorStop(shade,'#070907')
 fill.addColorStop(.87,'#222821');fill.addColorStop(1,'#0a0c09')
 ctx.fillStyle=fill;ctx.fill(path)
 const edge=ctx.createLinearGradient(cx-52,cy-153,cx+73,cy+148)
 edge.addColorStop(0,'#f8ffc6')
 edge.addColorStop(.13,'#809066')
 edge.addColorStop(shade-.08,'#374039')
 edge.addColorStop(shade,'#ebeede')
 edge.addColorStop(shade+.1,'#83917e')
 edge.addColorStop(.81,'#222924')
 edge.addColorStop(1,'#d7ff80')
 ctx.lineWidth=3.4;ctx.strokeStyle=edge;ctx.stroke(path)
 ctx.lineWidth=.9;ctx.strokeStyle='#030503';ctx.stroke(path)
 if(!j){
 ctx.save();ctx.clip(path)
 const film=ctx.createLinearGradient(cx-68,cy-91,cx+56,cy+111)
 ;['#252d19','#676d61','#1c211d','#111410','#0b0e0c','#343932','#0e130c'].forEach((c,i)=>film.addColorStop(i/6,c))
 ctx.fillStyle=film;ctx.fillRect(cx-100,cy-180,220,370);ctx.restore()
 }
 }
 ctx.restore()
}

