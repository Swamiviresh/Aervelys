import {fleet as specs} from './fleet.js'
import {imported} from './imported.js'
import {bravo,stands} from './operations.js'
import {alpha,exits} from './ground.js'
import {taxiway,connectorAt} from './taxiway.js'
import {height,landscape,islandHeight} from './terrain.js'
export {height} from './terrain.js'
import {populate,lighting,visibility,drive} from './scenery.js'
import {enhance} from './graphics.js'
let resolution=1
import {airbus} from './a380.js'
import {hinge} from './landing.js'
import {tractor} from './ramp.js'
import {airframe} from './airframes.js'
import {ports} from './routes.js'
import * as T from './three.module.min.js'
import {mergeGeometries} from './merge.js'
export const scene=new T.Scene(),camera=new T.PerspectiveCamera(52,1,.52,38000),plane=new T.Group(),renderer=createRenderer()
function createRenderer(){
 try{return new T.WebGLRenderer({antialias:true})}
 catch(error){
  document.body.innerHTML='<main class="unsupported"><div class="eyebrow">AERVELYS</div><h1>WebGL 2 is unavailable</h1><p>Enable graphics acceleration in your browser and restart it, or try another browser that supports WebGL 2.</p><button onclick="location.reload()">Try again</button></main>'
  throw error
 }
}
document.body.prepend(renderer.domElement)
onresize=()=>{renderer.setPixelRatio(Math.min(devicePixelRatio,resolution));renderer.setSize(innerWidth,innerHeight);camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix()}
onresize()
scene.fog=new T.FogExp2(0xc1e3f4,.000107)
const fill=new T.HemisphereLight(0xfffaff,0x9db5d0,1.7);scene.add(plane,fill)
let sun=new T.DirectionalLight(0xffedd4,2.15);sun.position.set(-7,9,-4);scene.add(sun)
let seed=128,rand=()=> (seed=seed*16807%2147483647)/2147483647
const sky=new T.Mesh(new T.SphereGeometry(28000,40,32),new T.MeshBasicMaterial())
scene.add(sky)
export function draw(){sky.position.copy(camera.position);renderer.render(scene,camera)}
let root=scene,white=0xfafaf5,blue=0x11395a,red=0xff4618,black=0x172332
function mesh(g,c,x,y,z){let m=new T.Mesh(g,new T.MeshStandardMaterial({color:c,flatShading:true}));m.position.set(x,y,z);root.add(m);return m}
function box(c,x,y,z,w,h,d){return mesh(new T.BoxGeometry(w,h,d),c,x,y,z)}
function ball(c,x,y,z,w,h,d,n=10){let m=mesh(new T.SphereGeometry(1,n,8),c,x,y,z);m.scale.set(w,h,d);return m}
function rod(c,a,b,r){let u=new T.Vector3(...a),v=new T.Vector3(...b),m=mesh(new T.CylinderGeometry(r,r,u.distanceTo(v),10),c,...u.clone().lerp(v,.5).toArray());m.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),v.sub(u).normalize());return m}
// Camera-centred ocean with metre-scale cells nearby and progressively wider
// cells toward the horizon. Wave coordinates stay anchored to the world.
const waterGrid=new T.PlaneGeometry(2,2,128,128)
const gridPosition=waterGrid.attributes.position
function spacing(t){return Math.sign(t)*10*(Math.pow(2048,Math.abs(t))-1)}
for(let i=0;i<gridPosition.count;i++)gridPosition.setXY(i,spacing(gridPosition.getX(i)),spacing(gridPosition.getY(i)))
const sea=mesh(waterGrid,0x149ebe,0,-4,0);sea.rotation.x=-Math.PI/2
sea.material=new T.MeshBasicMaterial()
const islands=[],baseObjects=new Set(scene.children)
landscape(scene)
box(0x414955,0,.03,-950,52,.1,1900)
taxiway(box,mesh)
for(let s of [-1,1]){
box(white,s*24,.11,-950,.6,.04,1900)
for(let z=0;z<1900;z+=50)if(s<0||!connectorAt(-z))box(white,s*26,.35,-z,.7,.6,.7)
for(let i=0;i<6;i++)for(let z of [-22,-1878])box(white,s*(3+i*3.6),.11,z,2.4,.05,32)
for(let z of [-275,-1625])box(white,s*12,.11,z,7,.05,44)}
for(let z=145;z<1790;z+=56)box(white,0,.11,-z,1.5,.05,29)
for(let [z,num] of [[-82,'09'],[-1818,'27']]){
let el=document.createElement('canvas');el.width=256;el.height=256;let c=el.getContext('2d');c.fillStyle='white';c.font='bold 190px Cabinet Grotesk';c.textAlign='center';c.fillText(num,128,190)
let m=mesh(new T.PlaneGeometry(28,45),white,0,.16,z);m.rotation.x=-Math.PI/2;if(num==='27')m.rotateZ(Math.PI);m.material.map=new T.CanvasTexture(el);m.material.transparent=true}
function batch(parent){
let groups=new Map()
for(let m of [...parent.children])if(m.isMesh&&m.material.isMeshStandardMaterial&&!m.material.map&&!m.material.vertexColors){
m.updateMatrix();let key=m.material.color.getHex();if(!groups.has(key))groups.set(key,[])
groups.get(key).push(m.geometry.clone().applyMatrix4(m.matrix));parent.remove(m)}
for(let [c,gs] of groups)parent.add(new T.Mesh(mergeGeometries(gs),new T.MeshStandardMaterial({color:c,flatShading:true})))
}
batch(scene)
const base=new T.Group()
for(let obj of [...scene.children])if(!baseObjects.has(obj))base.add(obj)
const lights=[]
for(let i=0;i<ports.length;i++){
 let land=base.clone();islands.push(land);scene.add(land);root=land
 const {sx,sy,sz}=ports[i]
 for(const m of land.children)if(m.material?.userData.terrain){
  m.scale.set(sx,sy,sz);m.position.z=950*(sz-1)
 }
 populate(land,i)
 const points=[]
 for(let z=0;z<=1900;z+=38)for(let x of [-25,25])if(x<0||!connectorAt(-z))points.push(x,.72,-z)
 for(let x=-22;x<=22;x+=4)points.push(x,.72,0,x,.72,-1900)
 const lamps=new T.Points(new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(points,3)),new T.PointsMaterial({size:2.2,sizeAttenuation:false,color:0xffedbb,transparent:true,fog:true}))
 land.add(lamps);lights.push(lamps)
 const edge=[],apron=[],center=[]
 for(let z=-15;z>=-1900;z-=22){
  for(const x of [alpha,bravo]){
   if(!connectorAt(z))for(const side of [-1,1]){
    if(x===bravo&&side===1&&stands.some(a=>Math.abs(a.z-z)<38))continue
    edge.push(x+side*14,.32,z)
   }
   center.push(x,.22,z)
  }
 }
 for(let z of exits)for(let x=35;x<bravo;x+=15)center.push(x,.23,z)
 for(const a of stands){
  apron.push(351,20,a.z-49)
  for(let j=-8;j<=8;j++)apron.push(379,13,a.z+j*6)
 }
 for(const [arr,color,size] of [[edge,0x499aff,2.25],[center,0x3affae,1.72],[apron,0xffdaa5,2.6]]){
  const pts=new T.Points(new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(arr,3)),new T.PointsMaterial({color,size,transparent:true,sizeAttenuation:false}))
  land.add(pts);lights.push(pts)
 }
}
root=plane
// Loft elliptical body sections from spinner to tail.
function loft(sections,c){
 // Interpolate radii along the fuselage with continuous tangents.
 const rings=[],pts=[],ix=[],count=48
 for(let i=0;i<sections.length-1;i++){
  const a=sections[Math.max(0,i-1)],b=sections[i],d=sections[i+1],e=sections[Math.min(i+2,sections.length-1)]
  for(let t=0;t<1;t+=.25){
   const dz=d[0]-b[0],u=1-t
   rings.push(b.map((value,k)=>{
     const m=(d[k]-a[k])*dz/(d[0]-a[0]),n=(e[k]-b[k])*dz/(e[0]-b[0])
     return value*u*u*(1+2*t)+d[k]*t*t*(3-2*t)+m*t*u*u-n*t*t*u
   }))
  }
 }
 rings.push(sections.at(-1))
 rings.forEach(([z,y,w,h],i)=>{
 for(let j=0;j<count;j++){
 let a=j*Math.PI*2/count
 pts.push(w*Math.cos(a),y+h*Math.sin(a),z)
 if(i){let k=i*count+j,b=i*count+(j+1)%count;ix.push(k-count,b-count,k,k,b-count,b)}
 }})
 let g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pts,3));g.setIndex(ix);g.computeVertexNormals()
 let m=mesh(g,c,0,0,0);m.material.flatShading=false;return m
}
loft([[-2.63,0,.13,.14],[-2.49,-.01,.43,.34],[-2.15,0,.53,.41],[-1.45,-.025,.61,.49],[-.86,-.02,.69,.60],[.18,0,.68,.62],[.8,.05,.57,.53],[1.46,.1,.43,.39],[3.66,.21,.108,.17],[3.83,.23,.01,.045]],white)
const glass=loft([[-1.68,.25,.32,.1],[-1.18,.37,.585,.37],[-.84,.39,.655,.46],[.18,.36,.661,.47],[.65,.35,.55,.34],[1.23,.32,.29,.12]],0x153756)
glass.material.roughness=.09
for(let side of [-1,1]){
 for(let x of [-.84,.16,.55])rod(white,[side*(x===.55?.55:.666),.24,x],[side*.49,.809,x-.09],.031)
 for(let [a,b] of [[.15,.8],[.8,1.46],[1.46,3.6]]){
 const radius=v=>v===.15?.685:v===.8?.573:v===1.46?.438:.13
 rod(blue,[side*radius(a),.055,a],[side*radius(b),.055,b],.046)
 rod(red,[side*radius(a),-.022,a],[side*radius(b),-.022,b],.017)
 }
}
rod(white,[0,.49,.95],[0,1.17,1.37],.012)
function wheel(x,y,z,r){
 const tire=mesh(new T.TorusGeometry(r*.72,r*.28,12,36),0x1c1e20,x,y,z)
 tire.rotation.y=Math.PI/2;tire.material.flatShading=false
 const rim=mesh(new T.CylinderGeometry(r*.48,r*.48,r*.48,28),0x9aa5ae,x,y,z)
 rim.rotation.z=Math.PI/2
 const cap=mesh(new T.CylinderGeometry(r*.23,r*.23,r*.55,24),0x465261,x,y,z)
 cap.rotation.z=Math.PI/2
}
function stabilizer(s,c,start,end){
 const geo=new T.BoxGeometry(1,1,1,8,1,12),pos=geo.attributes.position
 for(let i=0;i<pos.count;i++){
  let x=start+(end-start)*(pos.getX(i)+.5),u=pos.getZ(i)+.5
  let arc=Math.max(0,x-1.82)/.23
  let chord=1.08-.21*x-.28*arc*arc
  pos.setXYZ(i,s*x,.25+pos.getY(i)*(.018+.10*Math.sqrt(4*u*(1-u)))*(1-.54*arc),3.69-.11*arc*arc-(1-u)*chord)
 }
 geo.computeVertexNormals()
 let m=mesh(geo,c,0,0,0);m.material.flatShading=false;m.material.side=T.DoubleSide
}
function foil(s,x0,x1,c){
 const g=new T.BoxGeometry(1,1,1,12,2,24),p=g.attributes.position
 for(let i=0;i<p.count;i++){
 let x=x0+(x1-x0)*(p.getX(i)+.5),d=p.getZ(i)+.5
 let w=1.62-.38*Math.max(0,x-2.8)/2.9-.14*Math.pow(Math.max(0,x-5.31)/.39,2)
 let h=.019+.171*Math.sqrt(Math.max(0,4*d*(1-d)))*(1.32-d)
 p.setXYZ(i,s*x,.8+x*.024+p.getY(i)*h,.28-w*(1-d))
 }
 g.computeVertexNormals();let m=mesh(g,c,0,0,0);m.material.side=T.DoubleSide;m.material.flatShading=false
}
const trainerGear=[]
for(let s of [-1,1]){
foil(s,0,4.89,white);foil(s,4.89,5.02,blue);foil(s,5.02,5.18,white);foil(s,5.18,5.7,red)
for(let i=0;i<5;i++)rod(0x98a4ae,[s*(1+i),.86+i*.024,-1.12+i*.043],[s*(1+i),.855+i*.024,.235],.006)
stabilizer(s,white,0,1.82);stabilizer(s,red,1.82,2.05)
rod(white,[s*.44,-.35,-.27],[s*3.7,.84,-.36],.045)
root=new T.Group()
rod(blue,[s*.38,-.29,.12],[s*1.04,-1.15,.12],.057)
wheel(s*1.04,-1.15,.12,.265)
ball(red,s*1.04,-1.035,.1,.153,.162,.395,20)
for(let i=0;i<4;i++)box(black,s*(1.04+.033*i),-1.12,.12,.014,.06,.14)
trainerGear.push(hinge(plane,root,[s*.38,-.29,.12],'z',-s*1.2,.67,.08));root=plane
 rod(0x72828a,[s*.6,-.24,-.34],[s*.78,-.61,-.24],.025)
 box(0x465261,s*.79,-.61,-.24,.19,.032,.36)
 rod(0xccd4d5,[s*.69,.206,-.31],[s*.69,.206,-.16],.015)

ball(s===1?0x61ffcc:0xff3030,s*5.69,.93,-.86,.07,.07,.13)}
root=new T.Group()
rod(black,[0,-.38,-1.82],[0,-1.17,-1.82],.06);wheel(0,-1.19,-1.82,.22)
trainerGear.push(hinge(plane,root,[0,-.38,-1.82],'x',-1.55,.46));root=plane
let fin=new T.Shape();fin.moveTo(2.16,.25);fin.lineTo(3.45,1.93);fin.lineTo(3.94,1.93);fin.lineTo(3.78,.11)
let f=mesh(new T.ExtrudeGeometry(fin,{depth:.095,bevelEnabled:false}),red,.048,0,0);f.rotation.y=-Math.PI/2
box(white,0,1.46,3.48,.11,.14,.84)
box(blue,0,1.32,3.42,.11,.066,.91)
const beacon=ball(0xff4332,0,1.94,3.76,.046,.042,.052);beacon.material.emissive.setHex(0xff2306)
const decal=document.createElement('canvas');decal.width=384;decal.height=96
let ink=decal.getContext('2d');ink.fillStyle='#133252';ink.font='bold italic 75px Cabinet Grotesk';ink.fillText('AS-021',12,75)
for(let s of [-1,1]){
 const id=mesh(new T.PlaneGeometry(1.05,.265),white,s*.37,.243,1.84)
 id.rotation.y=s*1.42;id.material=new T.MeshBasicMaterial({map:new T.CanvasTexture(decal),transparent:true,polygonOffset:true,polygonOffsetFactor:-1})
}
let shadeMap
export const shadow=meshShadow()
function meshShadow(){
 if(!shadeMap){
  const data=new Uint8Array(64*64*4)
  for(let i=0;i<4096;i++){
   const r2=((i%64-31.5)**2+((i>>6)-31.5)**2)/1024
   data.set([255,255,255,Math.round(255*Math.max(0,1-r2)**3)],i*4)
  }
  shadeMap=new T.DataTexture(data,64,64)
  shadeMap.magFilter=T.LinearFilter;shadeMap.needsUpdate=true
 }
 const m=new T.Mesh(new T.PlaneGeometry(2,2),new T.MeshBasicMaterial({color:0x132331,map:shadeMap,transparent:true,depthWrite:false,opacity:.35}))
 m.rotation.x=-Math.PI/2;m.scale.set(5,2,1);scene.add(m);return m
}

// Moving surfaces and running gear
const surfaces=[]
for(const s of [-1,1]){
 const flap=box(white,s*1.65,.86,.32,1.98,.06,.4)
 const aileron=box(red,s*4.1,.92,.3,2.35,.055,.29)
 surfaces.push({s,flap,aileron})
 rod(white,[s*.49,.06,-1.12],[s*.45,.88,-.83],.041)
 rod(white,[s*.53,.06,.23],[s*.5,.83,.18],.041)
 rod(blue,[s*.68,.055,-.66],[s*.3,.13,2.47],.037)
}
const elevator=box(blue,0,.26,3.74,3.6,.07,.18)
const prop=new T.Group();plane.add(prop);prop.position.z=-2.64
root=prop
ball(blue,0,0,0,.17,.17,.28)
for(let i=0;i<3;i++){let a=i*Math.PI*2/3
 const blade=ball(black,.61*Math.cos(a),.61*Math.sin(a),0,.55,.072,.031,16)
 blade.rotation.set(.3,0,a,'ZXY')
 ball(0xffdd88,1.11*Math.cos(a),1.11*Math.sin(a),0,.065,.041,.02,12).rotation.z=a}
const engines=new T.Group();plane.add(engines);root=engines
const rotors=[]
for(let s of [-1,1]){
 ball(white,s*2.15,.52,-.99,.37,.44,1.34,20)
 ball(blue,s*2.15,.52,-1.97,.38,.41,.44,20)
 let motor=prop.clone();motor.position.set(s*2.15,.52,-2.4);engines.add(motor);rotors.push(motor)
}
engines.visible=false
const paint=[]
plane.traverse(m=>{if(m.material?.color.getHex()===red)paint.push(m.material)})
const fleet=[]
for(const tint of [0xffbd18,0x5733c4]){
 const other=plane.clone()
 other.scale.setScalar(1.25)
 other.traverse(m=>{if(m.material?.color.getHex()===red){m.material=m.material.clone();m.material.color.setHex(tint)}})
 fleet.push(other);scene.add(other)
}
// Reuse geometry across flights, with a separate pose and livery per jet.
const liners=['#f29026','#3a91b2','#3a568f'].map((paint,i)=>{
 const model=airframe(i===1?3:2)
 model.paint(paint);scene.add(model.body)
 const lights=new T.Group()
 for(const side of [-1,1]){
  const lamp=new T.Mesh(new T.SphereGeometry(.34,6,4),new T.MeshBasicMaterial({color:0xffffed,toneMapped:false}))
  lamp.position.set(side*17.35,1.27,4.78);lights.add(lamp)
 }
 model.body.add(lights)
 return {model,lights}
})
const trainer=new T.Group()
for(const child of [...plane.children])trainer.add(child)
plane.add(trainer)
const jumbo=airbus()
const fallback=[null,null,airframe(2),airframe(3),airframe(4),jumbo]
const models=specs.map((spec,i)=>spec.asset?imported(spec):fallback[i])
const bodies=[...new Set([...models,...fallback].filter(Boolean))]
for(const item of bodies){item.body.visible=false;plane.add(item.body)}
let activeModel=null,selected=-1
function reveal(model,id,tint){
 activeModel=model
 trainer.visible=!model
 for(const item of bodies)item.body.visible=item===model
 model?.paint(tint)
 engines.visible=id===1;prop.visible=id===0
 for(const m of paint)m.color.set(tint)
}
let sequence=0
export function customize(id,tint){
 const item=models[id],spec=specs[id],ticket=++sequence
 const status=document.getElementById('modelStatus')
 status.hidden=true
 const size=spec.span?spec.span*.43:id===5?34:5
 shadow.scale.set(size,size*.46,1)
 selected=id
 if(item?.load&&!item.ready){
  status.hidden=false;status.textContent='Loading '+spec.name+'…'
  status.onclick=null
  reveal(fallback[id]??item,id,tint)
  item.load().then(()=>{
   if(selected!==id||ticket!==sequence)return
   reveal(item,id,tint);status.hidden=true
  }).catch(error=>{
   if(ticket!==sequence)return
   console.error(error)
   status.textContent='Could not load '+spec.name+' · Retry'
   status.onclick=()=>customize(id,tint)
  })
 }else reveal(item,id,tint)
}
// Keep a bounded visual pool. A flight keeps its slot, paint and steering
// through touchdown, taxi and turnaround.
const apronModels=[]
function surfaceModel(slot){
 const model=airframe(slot%2?3:2)
 model.paint(['#337ab9','#b03c2f','#189b8d','#594899','#4680a6','#d17924','#2f8676','#be4269'][slot])
 const root=model.body
 root.traverse(m=>{if(m.isMesh)m.castShadow=m.receiveShadow=true})
 scene.add(root)
 const pool=meshShadow()
 pool.scale.set(16.6,6.3,1)
 const light=(color,x,y,z,size)=>{
  const m=new T.Mesh(new T.SphereGeometry(size,6,5),new T.MeshBasicMaterial({color,toneMapped:false}))
  m.position.set(x,y,z);root.add(m);return m
 }
 const beacon=light(0xff3322,0,2.08,-.65,.2)
 const lamps=[-1,1].map(s=>light(0xfffada,s*2.7,-1.13,-4.65,.23))
 for(const s of [-1,1])light(s<0?0xff3633:0x51ffa6,s*17.39,1.29,4.7,.15)
 return {model,root,pool,beacon,lamps}
}
const rampTug=tractor()
scene.add(rampTug.root)
rampTug.root.scale.setScalar(.96)
function drawApron(traffic,t){
 rampTug.root.visible=false
 for(const m of apronModels)if(m)m.root.visible=m.pool.visible=false
 for(const a of traffic){
  if(!a.surfaceJet||Math.hypot(camera.position.x-a.x,camera.position.z-a.z)>8500)continue
  const {model,root,pool,beacon,lamps}=apronModels[a.slot]??=surfaceModel(a.slot)
  root.visible=true
  root.position.set(a.x,a.y+4.05+(a.slot%2)*.1+Math.sin(a.pitch)*2.8,a.z)
  root.rotation.set(a.pitch,-a.heading,0,'YXZ')
  if(a.state==='push'||a.state==='restart'){
   const h=a.heading+.72*a.steer
   const off=a.state==='restart'?Math.min(1,a.release/7):0
   const d=4.76*.96+off*10
   rampTug.root.visible=true;rampTug.bar.visible=off<.07
   rampTug.root.position.set(a.x+13.43*Math.sin(a.heading)+d*Math.sin(h)+off*8*Math.cos(h),.095,
    a.z-13.43*Math.cos(a.heading)-d*Math.cos(h)+off*8*Math.sin(h))
   rampTug.root.rotation.y=-h
   rampTug.light.material.emissiveIntensity=.35+3.8*Math.max(0,Math.sin(9*t))**6
  }
  pool.visible=!renderer.shadowMap.enabled&&a.y<18
  pool.rotation.z=a.heading;pool.position.set(a.x,.215,a.z)
  pool.material.opacity=.26*(1-Math.min(1,a.y/18))
  beacon.visible=!a.parked&&(t+.19*a.slot)%1.4<.18
  for(const lamp of lamps)lamp.visible=!a.parked&&!a.stopped&&a.y<260
  model.update({...a,power:a.parked?0:1,flaps:a.blocking||a.state==='approach'},t,0)
 }
}

let rotorTime=0
export function animateFlight(p,keys,traffic,clock){
 if(!activeModel)trainerGear.forEach((leg,i)=>leg(p.spec.gearTime?p.gear:1,i===2?p.steer:0))
 activeModel?.update(p,clock,Number(keys.has('KeyA'))-Number(keys.has('KeyD')),Number(keys.has('KeyW'))-Number(keys.has('KeyS')))
 const dt=Math.min(.1,Math.max(0,clock-rotorTime));rotorTime=clock
 if(p.power)prop.rotation.z=(prop.rotation.z+dt*(30+p.throttle*110))%(2*Math.PI)
 for(const r of rotors)r.rotation.z=prop.rotation.z
 for(let {s,flap,aileron} of surfaces){
 flap.rotation.x=p.flaps?.35:0;flap.position.y=(p.flaps?.78:.86)
 aileron.rotation.x=s*.31*(Number(keys.has('KeyA'))-Number(keys.has('KeyD')))
 }
 elevator.rotation.x=.32*(Number(keys.has('KeyW'))-Number(keys.has('KeyS')))
 const jets=['AS17','VL30','NV'].map(id=>traffic.find(a=>a.jet&&a.id.startsWith(id)))
 for(let i=0;i<liners.length;i++){
  const {model,lights}=liners[i],a=jets[i]
  model.body.visible=!!a&&Math.hypot(camera.position.x-a.x,camera.position.z-a.z)<12500
  if(!model.body.visible)continue
  model.body.position.set(a.x,a.y,a.z)
  model.body.rotation.set(Math.atan2(a.vy,110),-a.heading,0,'YXZ')
  lights.visible=(clock+i*.23)%1.25<.12
  model.update({gear:0,steer:0,power:1,throttle:.46},clock,0)
 }
 drawApron(traffic,clock)
 for(let [i,id] of ['VX8','AR6'].entries()){
 let m=fleet[i],a=traffic.find(o=>o.id===id);m.visible=!!a
 if(a){m.position.set(a.x,a.y+1.45*m.scale.x,a.z);m.rotation.set(0,-a.heading,-a.bank,'YXZ');m.children.at(-2).rotation.z=clock*65}
 }
}
let current
export function locate(route){
 current=route
 islands.forEach((g,i)=>{
 g.rotation.y=route.sign<0?Math.PI:0
 g.position.x=(ports[route.from].north-ports[i].north)*route.sign
 g.position.z=-(ports[i].east-ports[route.from].east)*route.sign+(route.sign<0?-1900:0)
 })
}
export function surface(p,obstacles=true){
 let high=-4
 for(let [idx,g] of islands.entries()){
 let x=(p.x-g.position.x)*current.sign,z=(p.z-g.position.z)*current.sign
 if(Math.abs(x)>8200||Math.abs(z+950)>7700)continue
 if(obstacles&&Math.abs(x)<2600&&z>=-4700&&z<=500){
 let floor=islandHeight(x,z,ports[idx])
 if(floor>=0&&Math.abs(x)>130)floor+=16
 if(floor>=0&&x< -180&&x> -490&&z< -135&&z> -1800)floor+=idx===1?91:16
 if(x>297&&x<323&&Math.abs(z+333)<14)floor=64
 if(x>372&&x<485&&z< -430&&z> -1390)floor=26
 high=Math.max(high,floor)
 }
 high=Math.max(high,islandHeight(x,z,ports[idx]))
 }
 return high
}
const effects=enhance({scene,renderer,sun,sea,sky,islands,plane,camera,groundHeight:height})
let preset=1
export function quality(level,rt){preset=level;resolution=effects.configure(level,rt);onresize()}

let drops=new Float32Array(1500*3)
for(let i=0;i<drops.length;i++)drops[i]=rand()*90-45
let shower=new T.Points(new T.BufferGeometry().setAttribute('position',new T.BufferAttribute(drops,3)),new T.PointsMaterial({size:.105,color:0xd4f0ff,transparent:true,opacity:.6,depthWrite:false}))
scene.add(shower)
let last=0
export function atmosphere(w,t){
 let {day,wet,hour}=w
 sea.position.set(camera.position.x,-4,camera.position.z)
 for(const obj of [sky,sea]){
 obj.material.uniforms.day.value=day;obj.material.uniforms.wet.value=wet
 }
 sky.rotation.y=0

 sun.intensity=.07+day*(2.48-wet*1.72);fill.intensity=.22+day*1.02
 sun.color.setRGB(1,.57+.39*day,.36+.49*day)
 scene.fog.color.setRGB(.012+.52*day,.025+.74*day,.067+.84*day).lerp(new T.Color(.23,.32,.38),wet*day)
 scene.fog.density=w.mist?.00062:.000146+wet*.00029
 for(let lamp of lights)lamp.material.opacity=.99-.66*day+.22*wet
 lighting(day);visibility(day,camera,preset);drive(t);effects.frame(w,t,current.sign);shower.visible=wet>.65;shower.position.copy(camera.position)
 let dt=Math.max(0,t-last);last=t
 if(shower.visible){
 for(let i=1;i<drops.length;i+=3)drops[i]=((drops[i]+135-dt*29)%90)-45
 shower.geometry.attributes.position.needsUpdate=true
 }
}
