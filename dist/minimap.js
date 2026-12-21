import {ports,track} from './routes.js'
import {alpha,exits,holdX} from './ground.js'
import {bravo,stands,stand,taxiGuide} from './operations.js'
import {islandHeight} from './terrain.js'
const mint='#93ffda',gold='#ffd37b',frost='#ecf8fd'
let last=-1,layer,previous
// Pre-render the actual island relief once. Ground charts use survey metres.
function relief(){
 const canvas=document.createElement('canvas')
 canvas.width=192;canvas.height=224
 const ctx=canvas.getContext('2d')
 for(let y=0;y<224;y++)for(let x=0;x<192;x++){
  const h=islandHeight((y-112)*64,(-x+96)*64-950,ports[1])
  if(h< -3.9)continue
  ctx.fillStyle=h<3?'#4c807c':h<70?'#365e59':h<280?'#3c6c62':h<700?'#50786a':h<1150?'#678174':'#92a399'
  ctx.fillRect(x,y,1,1)
 }
 return canvas
}
export function minimap(canvas,p,traffic,r,mode,large,inbound,trafficId=''){
 const t=performance.now(),state=mode+large+r.from+r.to+!!p.circuit
 if(previous===state&&t-last<66)return
 previous=state;last=t
 const w=large?540:224,h=large?395:178
 if(canvas.width!==w*2){canvas.width=w*2;canvas.height=h*2}
 const c=canvas.getContext('2d')
 c.setTransform(2,0,0,2,0,0)
 c.fillStyle='#092537';c.fillRect(0,0,w,h)
 const start=ports[r.from],port=ports[inbound?r.to:r.from],s=r.sign
 const ground=p.ground,circuit=!ground&&p.circuit
 const span=circuit?Math.max(20200,Math.abs(p.z+r.length+1000)*2.4,Math.abs(p.x-r.x+4100)*3.4):ground?(large?2300:635):(large?Math.max(15500,r.length*1.26,Math.abs(r.x)*1.7):Math.min(28000,Math.max(12300,p.y*12)))
 const scale=w/span
 const threshold=start.east+(s<0?1900:0)
 const east=threshold-s*p.z,south=-start.north+s*p.x
 const cx=circuit?threshold+s*(r.length+1000):large?(ground?port.east+950:r.length?threshold+s*r.length/2:east):east
 const cy=circuit?-start.north+s*(r.x-4100):large?(ground?-port.north+125:r.length?-start.north+s*r.x/2:south):south
 const X=x=>w/2+(x-cx)*scale,Y=y=>h/2+(y-cy)*scale
 const point=(x,z)=>[X(threshold-s*z),Y(-start.north+s*x)]
 function label(text,x,y,color=frost,size=11,align='center'){
  c.textAlign=align;c.font='600 '+size+'px Cabinet Grotesk'
  c.lineWidth=3;c.strokeStyle='#062131';c.strokeText(text,x,y);c.fillStyle=color;c.fillText(text,x,y)
 }
 function line(points,color,width=1){
  c.strokeStyle=color;c.lineWidth=width;c.beginPath()
  points.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.stroke()
 }
 function disc(x,y,r,color){c.fillStyle=color;c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fill()}
 if(ground){
  const local=([x,z])=>[X(port.east-z),Y(-port.north+x)]
  const lane=(x,z,a,b,width,color)=>line([local([x,z]),local([a,b])],color,Math.max(width*scale,.95))
  c.fillStyle='#1a403f';c.fillRect(0,0,w,h)
  lane(268,-388,268,-1440,268,'#53626c')
  lane(407,-450,407,-1385,56,'#91a7b6')
  lane(0,0,0,-1900,53,'#a5b8c7')
  lane(0,0,0,-1900,46,'#293844')
  c.setLineDash([5,4]);lane(0,0,0,-1900,1,'#d6eaf4');c.setLineDash([])
  for(const x of [alpha,bravo]){
   lane(x,50,x,-1950,31,'#53626c');lane(x,35,x,-1935,1,'#aebbc2')
  }
  for(const z of [40,...exits,-1940]){
   lane(25,z,bravo,z,29,'#53626c');lane(25,z,bravo,z,1,'#afbfc4')
   if(exits.includes(z)){
    lane(holdX,z-19,holdX,z+19,5,'#ff7566')
    const pin=local([96,z+33])
    if(!large&&pin[1]>27&&pin[1]<h-18)label('A'+(exits.indexOf(z)+1),...pin,frost,10)
   }
  }
  for(const a of stands){
   const selected=a.id===stand(r).id
   lane(bravo,a.z,344,a.z,selected?4:1,selected?gold:'#a2b2bd')
   lane(344,a.z+14,344,a.z-14,3,selected?gold:'#a2b2bd')
   if(!large||selected)label('A'+a.id,...local([385,a.z]),selected?gold:frost,11)
  }
  if(['taxiOut','lineup','taxiIn','landing','ready','push','disconnect'].includes(mode)){
   const guide=taxiGuide(p,r,mode).map(local)
   line(guide,gold,2.5);disc(...guide.at(-1),4,gold)
  }
  for(const [z,id] of [[-35,'09'],[-1865,'27']])label(id,...local([10,z]),frost,11)
  const mid=large?-950:Math.max(-1740,Math.min(-150,p.z*s+(inbound?s*r.length:0)-(s<0?1900:0)-145))
  label('A',...local([alpha+9,mid]),gold,10);label('B',...local([bravo+9,mid]),gold,10)
 }else{
  layer??=relief()
  for(const a of ports){
   const x=X(a.east+950),y=Y(-a.north)
   const width=192*64*a.sz*scale,height=224*64*a.sx*scale
   if(x< -width||x>w+width||y< -height||y>h+height)continue
   c.drawImage(layer,x-width/2,y-height/2,width,height)
   line([[X(a.east),y],[X(a.east+1900),y]],frost,3)
   if(!large||a===start||a===ports[r.to])label(a.code,x,y-10,frost)
  }
  if(circuit){
   const {points,index}=circuit
   const path=points.map(f=>point(f.x,f.z))
   line([point(r.x,-r.length),...path], '#78949d',1)
   line([point(p.x,p.z),...path.slice(index),point(r.x,-r.length)],mint,2)
   disc(...path[index],3,gold)
   const [x,y]=path[index]
   label(points[index].leg,x,y+14,gold,10)
  }else{
   const nav=[]
   if(r.length)for(let i=0;i<=120;i++){const d=i*r.length/120;nav.push(point(track(r,d),-d))}
   else nav.push(point(0,5100),point(0,0))
   line(nav,mint,2)
   for(const fix of r.fixes.slice(1,-1)){
    const [x,y]=point(fix.x,-fix.s)
    disc(x,y,3,gold)
    if(large&&span<58000||!large&&fix.s> -p.z&&fix.s+p.z<.45*span)label(fix.id,x,y+14,gold,10)
   }
  }
 }
 const labels=[]
 for(const a of traffic){
  const priority=a.id===trafficId
  if(ground&&a.y>100&&!priority)continue
  const [x,y]=point(a.x,a.z)
  if(x<0||x>w||y<0||y>h)continue
  if(a.surfaceJet&&ground){
   const tint=priority||a.blocking?'#ffbb67':a.parked?'#90a2ac':a.stopped?'#ffdc86':'#b9e0f6'
   const az=a.heading+s*Math.PI/2
   c.save();c.translate(x,y);c.rotate(az)
   c.scale(large?.79:1,large?.79:1)
   c.beginPath()
   for(const [u,v] of [[0,-8],[1.4,-6],[1.4,-2],[8,1.7],[8,3],[1.4,1],[1,5],[3.5,6.7],[3.5,7.5],[0,7],[-3.5,7.5],[-3.5,6.7],[-1,5],[-1.4,1],[-8,3],[-8,1.7],[-1.4,-2],[-1.4,-6]])c.lineTo(u,v)
   c.closePath();c.strokeStyle='#122b38';c.lineWidth=1.6;c.stroke();c.fillStyle=tint;c.fill();c.restore()
   if(!a.parked&&(priority||large||a.blocking||a.stopped)){
    const info=a.state==='goAround'?' · GO AROUND':a.state==='roll'?' · TAKEOFF':a.state==='lineup'?' · LINE UP':a.blocking?' · RWY':a.stopped?' · HOLD':''
    labels.push({x,y,text:a.id+info,tint,priority:priority?3:a.blocking?2:a.stopped?1:0})
   }
   continue
  }
  if(!priority&&a.surfaceJet&&(a.parked||a.y<1&&!a.blocking))continue
  const tint=priority||a.alert?'#ffb35d':'#a9cfdf'
  const az=a.heading+s*Math.PI/2
  const dx=Math.sin(az),dy=-Math.cos(az)
  line([[x,y],[x+dx*11,y+dy*11]],tint,1.4)
  if(priority||a.alert){
   c.beginPath();c.arc(x,y,7,0,2*Math.PI);c.strokeStyle=tint;c.stroke()
  }
  disc(x,y,3,tint)
  if(priority||large||a.alert){
   const d=Math.round((a.y-p.y)*.03281)
   const info=ground?'':' '+(d>=0?'+':'−')+String(Math.abs(d)).padStart(2,'0')+(a.vy<0?'↓':'')
   label(a.id+(a.state==='goAround'?' · GA':'')+info,Math.min(w-34,Math.max(34,x)),y<38?y+18:y-11,tint,11)
  }
 }
 // Stagger labels along the queue, with the runway occupant first.
 const taken=[]
 for(const l of labels.sort((a,b)=>b.priority-a.priority)){
  const tx=Math.min(w-36,Math.max(36,l.x))
  for(const dy of [-13,19,-30,36,-47]){
   const ty=l.y+dy
   if(ty<21||ty>h-21||taken.some(([x,y])=>Math.abs(x-tx)<69&&Math.abs(y-ty)<15))continue
   if(Math.abs(dy)>22)line([[l.x,l.y+Math.sign(dy)*7],[tx,ty-Math.sign(dy)*8]],l.tint,1)
   label(l.text,tx,ty,l.tint,10)
   taken.push([tx,ty])
   break
  }
 }
 const [x,y]=point(p.x,p.z)
 c.save();c.translate(x,y);c.rotate((s>0?Math.PI/2:-Math.PI/2)+p.heading)
 c.beginPath()
 for(const [a,b] of [[0,-12],[2,-8],[2,-3],[11,2],[11,4],[2,2],[1.5,7],[5,9],[5,10],[0,9],[-5,10],[-5,9],[-1.5,7],[-2,2],[-11,4],[-11,2],[-2,-3],[-2,-8]])c.lineTo(a,b)
 c.closePath();c.strokeStyle='#0b2032';c.lineWidth=2;c.stroke();c.fillStyle=mint;c.fill();c.restore()
 label('N ↑',w-9,17,mint,11,'right')
 label(ground?port.code+' · GND':circuit?'GO AROUND':'NAV',10,17,frost,11,'left')
 const dist=ground?(large?250:100):1852*Math.max(1,Math.round(span/1852/5))
 line([[10,h-12],[10+dist*scale,h-12]],frost,2)
 label(ground?dist+' m':dist/1852+' NM',10,h-18,frost,10,'left')
 label(large?'M  −':'M  +',w-9,h-10,mint,11,'right')
}
