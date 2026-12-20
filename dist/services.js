import {tractor} from './ramp.js'
import * as T from './three.module.min.js'
import {stands,stand,worldPoint} from './operations.js'
import {fleet} from './fleet.js'
const cube=new T.BoxGeometry(),materials=new Map()
function block(root,c,x,y,z,w,h,d){
 if(!materials.has(c))materials.set(c,new T.MeshStandardMaterial({color:c,roughness:.55}))
 const m=new T.Mesh(cube,materials.get(c))
 m.scale.set(w,h,d);m.position.set(x,y,z);m.castShadow=m.receiveShadow=true;root.add(m)
 return m
}
const ivory=0xf5f4eb,glass=0x254454,rubber=0x202731,steel=0x82969d,amber=0xffa913
function jetway(root,z){
 const tube=new T.Group()
 tube.position.set(371,6.6,z-20);root.add(tube)
 block(tube,ivory,.5,0,0,1,3.6,3.55)
 block(tube,glass,.5,.3,0,1,1.6,3.61)
 block(tube,steel,.5,-1.83,0,1,.47,3.7)
 for(let i=1;i<=6;i++)block(tube,ivory,i/7,0,0,.009,3.5,3.74)
 const cab=new T.Group()
 root.add(cab)
 block(cab,ivory,0,0,0,4,3.6,4)
 block(cab,glass,0,.45,0,4.1,1.63,4.1)
 block(cab,rubber,0,0,2.4,3.3,3.54,.96)
 for(const s of [-1,1]){
  block(cab,steel,s*1.87,.11,1.95,.09,3.42,.19)
  block(cab,amber,s*1.76,-1.42,2.04,.12,.62,.12)
  for(let i=0;i<6;i++)block(cab,0x48515b,0,0,2.05+i*.16,3.49,3.64,.044)
  for(let i=0;i<8;i++)block(tube,steel,(i+.5)/8,-.84,s*1.849,.11,.08,.05)
 }
 block(cab,ivory,0,1.89,0,4.18,.18,4.2)
 block(cab,steel,.4,2.12,-.4,1.98,.28,1.31)
 const leg=block(cab,steel,0,-3,0,1.7,4,1.7)
 const bogie=block(cab,steel,0,-5,0,2.81,.62,1.3)
 for(const s of [-1,1]){
  const wheel=new T.Mesh(new T.CylinderGeometry(.59,.59,.6,16),materials.get(rubber))
  wheel.geometry.rotateZ(Math.PI/2);wheel.geometry.scale(1/2.81,1/.62,1/1.3)
  wheel.position.x=s*.47;bogie.add(wheel)
 }
 return (t,x,y,doorZ)=>{
  cab.position.set(357+(x-357)*t,6.6+(y-6.6)*t,z-20+(20-doorZ-2.85)*t)
  const d=cab.position.clone().sub(tube.position)
  tube.scale.x=d.length()
  tube.quaternion.setFromUnitVectors(new T.Vector3(1,0,0),d.normalize())
  bogie.position.y=.7-cab.position.y
  leg.scale.y=cab.position.y-2.4;leg.position.y=-1.7-leg.scale.y/2
 }
}
function glow(){
 const canvas=document.createElement('canvas');canvas.width=canvas.height=96
 const c=canvas.getContext('2d'),grad=c.createRadialGradient(48,48,0,48,48,48)
 if(grad){for(const [pos,a] of [[0,1],[.15,.98],[.31,.37],[.6,.1],[1,0]])grad.addColorStop(pos,'rgba(255,255,255,'+a+')');c.fillStyle=grad}
 c.fillRect(0,0,96,96)
 return new T.CanvasTexture(canvas)
}
const tips=[[5.72,.93,-.86],[5.72,.93,-.86],[17.42,1.36,4.6],[17.42,1.36,4.6],[4.14,-.11,-.46],[39.9,.32,14]]
// Tail position lights attach to the fuselage end, not the furthest
// vertex (often a swept fin, elevator or tail skid).
const landingMounts={
 leap:[2.24,-1.51,-4.67],pratt:[2.24,-1.51,-4.67],a333:[3.52,-1.54,-5.24],
 b738:[3.91,-1.04,-3.5],c172:[.26,-.1,-1.94]
}
const tailLights={
 c172:[.98,5.82],neo:[.86,21.52],qatar:[1.42,35.5],b738:[1,21.2],leap:[.68,21.5],pratt:[.68,21.5],jumbo:[1.8,34.24],
 b748:[2.02,37.41],b77w:[1.94,38.2],a359:[1.56,34.47],b789:[1.08,32.99],
 a333:[2.04,32.72],atr:[.89,15.54],otter:[1.44,9.42],g650:[4.79,16.6],
 emirates:[1.85,36.94],f16:[.24,6.95],extra:[.08,5.29],sst:[1.53,29.06]
}
export function serviceScene(scene,plane){
 // A fixed pool of warm apron light at the assigned stand.
 const flood=new T.PointLight(0xffeac6,0,130,2)
 scene.add(flood)
 const ramp=new T.Group(),{root:tug,bar,light}=tractor(),lights=new T.Group()
 const bridges=stands.filter(s=>s.bridge).map(s=>jetway(ramp,s.z))

 const texture=glow()
 function lamp(color){
  const m=new T.Sprite(new T.SpriteMaterial({map:texture,color,depthWrite:false,toneMapped:false,blending:T.AdditiveBlending}))
  lights.add(m);return m
 }
 // Four approach lamps sit beside the runway at the aiming point.
 const papi=Array.from({length:4},()=>{
  const sprite=lamp(0xffffff);scene.add(sprite);return sprite
 })
 const red=lamp(0xff1510),green=lamp(0x00ff66),tail=lamp(0xffffff),beacon=lamp(0xff2508)
 const strobes=[lamp(0xffffff),lamp(0xffffff)],beams=[lamp(0xfff3de),lamp(0xfff3de)]
 const pool=new T.Mesh(new T.PlaneGeometry(1,1),new T.MeshBasicMaterial({color:0xfff4dc,transparent:true,map:texture,depthWrite:false,blending:T.AdditiveBlending}))
 pool.rotation.order='YXZ';pool.rotation.x=-Math.PI/2
 scene.add(ramp,tug,pool);plane.add(lights)
 return (p,r,arrival,mode,progress,setting,wx,time)=>{
  ramp.visible=tug.visible=lights.visible=pool.visible=false
  flood.intensity=0
  for(const m of papi)m.visible=false
  if(!mode)return
  if(mode==='arrival'&&p.z+r.length>0&&p.z+r.length<6100){
   const slope=Math.atan2(p.y,p.z+r.length+70)*180/Math.PI
   papi.forEach((m,i)=>{
    m.visible=true
    m.position.set(r.x-38-i*8,1.6,-r.length-94)
    m.scale.setScalar(Math.min(14,2+(p.z+r.length)*.003))
    m.material.color.set(slope>[3.5,3.16,2.83,2.5][i]?0xffffff:0xff1807)
   })
  }
  const a=p.spec,heavy=a.wheelbase>25
  const [rx,rz]=worldPoint(r,0,0,arrival)
  if(Math.hypot(rx-p.x,rz-p.z)<3200){
   ramp.visible=true;ramp.position.set(rx,0,rz);ramp.rotation.y=r.sign>0?0:Math.PI
   const t=mode==='gate'||mode==='parked'?1:mode==='connect'?1-progress:mode==='docking'?progress:0
   const selected=stand(r)
   const [fx,fz]=worldPoint(r,352,selected.z-49,arrival)
   flood.position.set(fx,24,fz)
   flood.intensity=Math.max(0,.7-wx.day)*5600
   bridges.forEach((update,i)=>{
    const dock=selected.id===i+1&&a.jet&&!a.remote&&t>0
    // Follow the actual door, including any small parking offset.
    const h=p.heading*r.sign-Math.PI/2
    const x=(p.x-(arrival?r.x:0))*r.sign,z=(p.z-rz)*r.sign
    const forward=a.nose-(heavy?8:5),side=heavy?3.15:1.76
    update(dock?t:0,x+forward*Math.cos(h)+side*Math.sin(h),a.eye+(a.asset==="b748"?.68:.44),selected.z-z-forward*Math.sin(h)+side*Math.cos(h))
   })
  }
  if(['connect','release','push','secure','disconnect'].includes(mode)){
   const off=mode==='connect'?1-progress:mode==='disconnect'?progress:0
   const scale=a.jet?(heavy?1.25:.96):a.asset==='atr'?.86:.55
   tug.scale.setScalar(scale)
   tug.visible=true;bar.visible=off<.07
   light.material.emissiveIntensity=.35+3.8*Math.max(0,Math.sin(9*time))**6
   const h=p.heading+p.steer*.72,w=a.wheelbase-a.axle,dist=4.76*scale+off*11
   tug.position.set(p.x+Math.sin(p.heading)*w+Math.sin(h)*dist+Math.cos(h)*off*10,.095,p.z-Math.cos(p.heading)*w-Math.cos(h)*dist+Math.sin(h)*off*10)
   tug.rotation.y=-h
  }
  if(setting==='Off')return
  lights.visible=true
  const [span,y,z]=a.tip||tips[fleet.indexOf(a)],size=Math.max(.82,a.zoom*.64)
  function place(m,x,y,z,s=1){m.visible=s>0;m.position.set(x,y,z);m.scale.setScalar(size*s)}
  place(red,-span,y,z);place(green,span,y,z)
  const mount=tailLights[a.asset||'jumbo']
  if(a.asset||a===fleet[5])place(tail,0,mount[0],mount[1]+.035,.77)
  else place(tail,0,.24,a.nose*.97,.77)
  const runway=!p.ground||mode==='departure'||mode==='landing'||mode==='lineup'
  const blink=setting==='All'||runway
  const strobe=blink&&((time%1.23)<.055||time%1.23>.14&&time%1.23<.19)
  place(beacon,0,(a.asset?({b748:4.85,b77w:3.4,b789:3.15,a359:3.3,a333:3,emirates:4.5,c172:.8,extra:.68,neo:2,qatar:3.25,f16:.72,g650:1.28,atr:1.64,otter:1.59,sst:1.58})[a.asset]||2.15:heavy?4.4:a.jet?2.15:1.16),0,(p.power||mode==='push')&&time%1.12<.16?1.26:0)
  const on=setting==='All'||p.power&&p.y<950&&mode!=='parked'
  for(let i=0;i<2;i++){
   const s=i?1:-1
   place(strobes[i],s*span,y,z+.38,strobe?2.35:0)
   const mount=landingMounts[a.asset]
   // Nose-gear lamps retract with the strut where wing lamps are absent.
   const [lx,ly,lz]=mount||[.18,-a.eye*.7,a.axle-a.wheelbase-.2]
   place(beams[i],s*lx,ly,lz,on&&(mount||p.gear>.97)?.8:0)
  }
  if(on&&p.y<24&&wx.day<.82){
   const d=runway?51:25
   pool.visible=true;pool.rotation.y=-p.heading
   pool.position.set(p.x+Math.sin(p.heading)*(a.nose+d),.207,p.z-Math.cos(p.heading)*(a.nose+d))
   pool.scale.set(d*1.32,d*2.9,1);pool.material.opacity=(1-wx.day)*(1-p.y/24)*.85
  }
 }
}
