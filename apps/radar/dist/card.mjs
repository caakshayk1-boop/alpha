// Generate and share locally. The image includes only the data shown in Today.
export async function makeCard(card){
 const canvas=document.createElement('canvas')
 canvas.width=1080;canvas.height=1350
 await document.fonts.ready
 const c=canvas.getContext('2d'),white='#eef5f1',mint='#57e6c5',dim='#a7b6ae'
 const color=value=>value.startsWith('−')?'#ff7687':mint
 const font=(size,face='Inter Tight')=>'600 '+size+'px "'+face+'", sans-serif'
 function put(s,x,y,size,col=white,align='left',face='Inter Tight',max=932){
  c.textAlign=align;c.font=font(size,face);c.fillStyle=col;c.fillText(s,x,y,max)
 }
 c.fillStyle='#0c1210';c.fillRect(0,0,1080,1350)
 c.fillStyle='#14221e';c.beginPath();c.roundRect(40,145,1000,315,32);c.fill()
 put('Radar',72,100,68,mint,'left','Bricolage Grotesque')
 put(card.day,1008,93,28,dim,'right')
 put('NIFTY 50',76,218,30)
 put(card.level,72,313,82,white,'left','Bricolage Grotesque',475)
 put(card.diff,76,380,44,color(card.diff))
 put(card.when,76,427,24,dim)
 const a=card.line,low=Math.min(...a),span=Math.max(...a)-low
 if(a.length>1){
  c.lineWidth=5;c.strokeStyle=mint;c.beginPath()
  a.forEach((v,j)=>c.lineTo(585+415*j/(a.length-1),355-145*(v-low)/(span||1)))
  c.stroke()
 }
 put(card.caption,1000,427,24,dim,'right')
 c.font=font(34)
 let y=536,line=''
 for(const w of card.brief.split(' ')){
  if(c.measureText(line+' '+w).width>925){put(line,72,y,34);line='';y+=44}
  line=(line+' '+w).trim()
 }
 put(line,72,y,34)
 put(card.personal?'Your movers':'Market movers',72,778,44,white,'left','Bricolage Grotesque')
 put(card.source,1008,778,26,dim,'right')
 card.rows.forEach(([s,p,d],j)=>{
  const y=856+j*76
  c.fillStyle='#25312c';c.fillRect(72,y-51,936,2)
  put(s,72,y,32,white,'left','Inter Tight',395);put(p,750,y,32,white,'right','Jet',270);put(d,1008,y,32,color(d),'right','Jet',235)
 })
 put('radar.askakshay.com',72,1290,28,mint);put('Paper research only. Not advice.',1008,1290,26,dim,'right')
 const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'))
 if(!blob)throw Error('Image export unavailable')
 return new File([blob],'Radar-Today.png',{type:'image/png'})
}
