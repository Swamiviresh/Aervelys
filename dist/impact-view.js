import * as T from './three.module.min.js'
import {clamp} from './flight.js'

// Clone only the struck aircraft's visible geometry. Shared fleet assets,
// traffic, hangar previews and restarted flights must remain undamaged.
function deform(plane,c,a){
 const saved=[]
 plane.updateWorldMatrix(true,true)
 const inv=plane.matrixWorld.clone().invert(),v=new T.Vector3()
 const span=a.span?a.span/2:a.jet?40:5
 const side=c.side||1,wing=c.hit.part.includes('wing')
 const crush=c.severe||c.hit.solid&&c.initial>8
 if(!crush&&!wing)return ()=>{}
 plane.traverseVisible(m=>{
  if(!m.isMesh||m.isInstancedMesh||!m.geometry.attributes.position)return
  const toBody=new T.Matrix4().multiplyMatrices(inv,m.matrixWorld)
  if(Math.abs(toBody.determinant())<1e-8)return
  const local=toBody.clone().invert()
  const old=m.geometry,g=old.clone(),pos=g.attributes.position
  let changed=false
  for(let i=0;i<pos.count;i++){
   v.fromBufferAttribute(pos,i).applyMatrix4(toBody)
   const tip=Math.max(0,(side*v.x/span-.48)/.52)
   const nose=Math.max(0,-v.z/a.nose-.6)
   const tail=Math.max(0,v.z/(a.tail||a.nose)-.64)
   if(tip>0&&(wing||c.severe&&c.side)){
    const bend=tip*tip*span*c.energy
    v.y+=bend*.32;v.x-=side*bend*.31;v.z+=bend*.28
   }else if(crush&&c.hit.part==='Fin'&&v.y>a.eye*.55&&v.z>0){
    const fold=v.y-a.eye*.55
    v.x+=fold*side*.8;v.y-=fold*.78
   }else if(crush&&c.hit.part==='Tail'&&tail>0){
    v.z-=tail*a.nose*.44;v.y+=tail*a.eye
   }else if(crush&&nose>0&&!wing&&c.hit.part!=='Tail'){
    v.z+=a.nose*nose*.66*c.energy;v.y+=nose*(a.eye*.7-v.y)*1.25
   }else continue
   changed=true;v.applyMatrix4(local);pos.setXYZ(i,v.x,v.y,v.z)
  }
  if(!changed){g.dispose();return}
  g.computeBoundingSphere();g.computeBoundingBox()
  saved.push([m,old]);m.geometry=g
 })
 return ()=>{for(const [m,geo] of saved){m.geometry.dispose();m.geometry=geo}}
}

// Soft, irregular density field for smoke, spray and dust billboards.
function cloud(){
 const n=96,pixels=new Uint8Array(n*n*4)
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){
  const i=4*(x+y*n),dx=x/n-.5,dy=y/n-.5
  const r=Math.hypot(dx,dy)*2
  let f=.5
  for(let j=0;j<5;j++)f+=.34/(1+j)*Math.sin((dx+.37)*10*2**j)*Math.cos((dy-.18)*10*2**j)
  pixels.fill(255,i,i+3);pixels[i+3]=255*clamp((1-r)*Math.max(0,f+.34),0,1)
 }
 const t=new T.DataTexture(pixels,n,n);t.magFilter=T.LinearFilter;t.minFilter=T.LinearFilter;t.needsUpdate=true
 return t
}
export function impactView(scene,plane,camera,surface){
 const root=new T.Group(),v=new T.Vector3(),focus=new T.Vector3(),tex=cloud()
 scene.add(root);root.visible=false
 let undo,prior,last,particles=[],seed=213,trail,contact=-1
 const random=()=>((seed=seed*16807%2147483647)/2147483647)
 function clear(){
  undo?.();undo=prior=null;root.visible=false;contact=-1;particles=[]
  for(const m of root.children){if(!m.isSprite)m.geometry.dispose();m.material.dispose()}
  root.clear()
 }
 function puff(kind,x,y,z,scale,age=0){
  const spark=kind==='spark',chip=kind==='chip',spray=kind==='spray',foam=kind==='foam',smoke=kind==='smoke'
  const hot=kind==='hot'
  const color=spray||foam?0xe0f8ff:smoke?0x353b40:hot?0xff7021:spark?0xffbf69:chip?0x535a60:kind==='dust'?0xac9474:0xd1d2ce
  let m
  if(chip||spark){
   const geo=new T.BoxGeometry(1,1,1)
   m=new T.Mesh(geo,new T.MeshBasicMaterial({color,side:T.DoubleSide,transparent:true,depthWrite:false}))
  }else{
   m=new T.Sprite(new T.SpriteMaterial({map:tex,color,transparent:true,depthWrite:false,rotation:random()*6.28,blending:hot?T.AdditiveBlending:T.NormalBlending}))
  }
  const duration=foam?3.5:spark?.32:chip?2.6:hot?.53:spray?1.45:smoke?4.7:2.7
  const speed=(spray?6:spark||chip?9:1.25)*Math.sqrt(scale)
  const a=random()*Math.PI*2,s=speed*(.3+random())
  const max=duration*(.75+random()*.5)
  const vel=new T.Vector3(Math.sin(a)*s,speed*(.7+random())+(smoke?2:0),Math.cos(a)*s)
  if(spark||chip)vel.y*=.61
  m.position.set(x,y,z);root.add(m)
  particles.push({m,vel,scale,kind,age,max})
  return vel
 }
 function frame(c,p,dt,wet){
  const a=p.spec,size=Math.sqrt(a.zoom)
  if(c!==prior){
   clear();root.visible=true;prior=c;last=0
   undo=deform(plane,c,a)
   trail=new T.Vector3(p.x,p.y,p.z)
  }
  if(c.contact!==contact){
   contact=c.contact;last=0
   const h=c.hit
   trail.set(p.x,p.y,p.z)
   const count=6+Math.round(c.energy*27)
   for(let i=0;i<count;i++){
    const type=h.water?'spray':c.airborne||c.severe&&i%3===0?'chip':c.report.type==='soil'?'dust':'mist'
    puff(type,h.x,h.y+.22,h.z,(.55+random())*size)
   }
  }
  const delta=Math.max(0,c.elapsed-last);last=c.elapsed
  const level=surface(p,false),water=c.hit.water,soil=c.report.type==='soil'
  const fire=c.severe&&!water&&!c.airborne&&c.energy>.71
  if(delta>0){
   const origin=c.airborne?p.y+a.eye:level+.21
   const spacing=Math.max(.38,size*.8)
   const n=Math.min(13,Math.floor(Math.hypot(trail.x-p.x,trail.z-p.z)/spacing))
   for(let i=0;i<n;i++){
    const f=(i+1)/n,x=T.MathUtils.lerp(trail.x,p.x,f),z=T.MathUtils.lerp(trail.z,p.z,f)
    puff(c.airborne?'smoke':water?'spray':soil?'dust':'mist',x,origin,z,size*(.65+random()))
    if(!water&&!c.airborne&&!soil&&c.collapse&&p.v>8&&wet<.7){
     for(let j=0;j<3;j++)puff('spark',x,origin,z,size)
    }
    if(water){
     // Two diverging streaks of foam left behind by the hull.
     for(const side of [-1,1]){
      const r=side*size*(.7+random()*.45)
      const flow=puff('foam',x+r*Math.cos(c.travel),-3.75,z+r*Math.sin(c.travel),size)
      flow.set(r*1.7*Math.cos(c.travel),0,r*1.7*Math.sin(c.travel))
     }
    }
   }
   if(n)trail.set(p.x,p.y,p.z)
   if(fire&&c.elapsed<18){
    const hitSide=c.side||1,x=p.x+Math.cos(p.heading)*hitSide*size*2,z=p.z+Math.sin(p.heading)*hitSide*size*2
    if(Math.floor((c.elapsed-delta)*8)!==Math.floor(c.elapsed*8))puff('smoke',x,origin+size*1.5,z,size*2)
    if(Math.floor((c.elapsed-delta)*16)!==Math.floor(c.elapsed*16))puff('hot',x,origin+size*.67,z,size*(1.4+random()))
   }
  }
  for(let i=particles.length-1;i>=0;i--){
   const q=particles[i],{m,kind,vel,scale}=q
   const t=(q.age+=delta)/q.max
   if(t>=1){
    root.remove(m);if(!m.isSprite)m.geometry.dispose();m.material.dispose()
    particles.splice(i,1);continue
   }
   m.material.opacity=(1-t)**1.4
   m.position.addScaledVector(vel,delta)
   if(kind==='foam'){
    m.scale.set(scale*(3+4*t),scale*(.8+t),1);m.material.opacity*=.63
    vel.multiplyScalar(Math.exp(-delta*.55));continue
   }
   if(kind==='chip'||kind==='spark'||kind==='spray')vel.y-=delta*(kind==='spray'?16:9.81)
   else {m.position.x+=delta*2.3;vel.multiplyScalar(Math.exp(-delta*.31))}
   if(kind==='chip'||kind==='spark'){
    m.rotation.x+=delta*7;m.rotation.z+=delta*11
    const s=scale*(kind==='spark'?.037:.24)
    m.scale.set(s,s*.4,s*(kind==='spark'?8:2.2))
    if(m.position.y<level){m.position.y=level+.14;vel.y=Math.abs(vel.y)*.28;vel.x*=.5;vel.z*=.5}
   }else m.scale.setScalar(scale*(kind==='hot'?2.4:2.2+5*t))
  }
  // Stay level even if the damaged aircraft tumbles. Frame the aircraft on
  // the unobstructed side of the slope and ease out as the slide slows.
  const d=Math.max(15,14/camera.aspect)*a.zoom
  const angle=c.heading-(c.side||1)*(.69+.28*Math.min(1,c.elapsed/4))
  const kick=Math.exp(-5*c.elapsed)*c.energy*d*.023
  focus.copy(plane.position);focus.y=Math.max(level+a.eye*.5,focus.y)
  v.set(-Math.sin(angle)*d,.32*d+kick*Math.sin(c.elapsed*54),Math.cos(angle)*d).add(focus)
  v.y=Math.max(v.y,surface(v)+d*.14)
  if(!c.framed){camera.position.copy(v);c.framed=true}
  else camera.position.lerp(v,1-Math.exp(-dt*7))
  camera.position.y=Math.max(camera.position.y,surface(camera.position,false)+1.8)
  camera.lookAt(focus)
  camera.rotateZ(kick/d*Math.cos(c.elapsed*67))
 }
 return {frame,clear}
}
