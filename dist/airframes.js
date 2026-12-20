import {hinge} from './landing.js'
import * as T from './three.module.min.js'
import {mergeGeometries} from './merge.js'
// Local axes: nose -Z, starboard +X. Dimensions in metres. Original
// airframes built from cross sections, swept airfoils and engine rings.
export function airframe(model){
 const neo=model===3,sport=model===4
 const body=new T.Group(),legs=[],moving=[],rotors=[],batches=new Map()
 const paint=0xea481d,white=0xf4f3ee,navy=0x142b41,rubber=0x161d26,glass=0x172e42,alloy=0x94a3ae
 const finColor=new T.MeshStandardMaterial({color:paint,roughness:.29})
 function mat(c){return c===paint?finColor:new T.MeshStandardMaterial({color:c,metalness:c===alloy?.69:.08,roughness:c===glass?.085:.4})}
 function place(g,c,x=0,y=0,z=0,rx=0,ry=0,rz=0,parent){
  const m=new T.Mesh(g,parent?mat(c):finColor)
  m.position.set(x,y,z);m.rotation.set(rx,ry,rz)
  if(parent){parent.add(m);return m}
  m.updateMatrix();g.applyMatrix4(m.matrix)
  if(g.index)g=g.toNonIndexed()
  g.deleteAttribute('uv')
  if(!batches.has(c))batches.set(c,[])
  batches.get(c).push(g)
 }
 const box=(c,x,y,z,a,b,d,rx=0,ry=0,rz=0,parent)=>place(new T.BoxGeometry(a,b,d),c,x,y,z,rx,ry,rz,parent)
 const oval=(c,x,y,z,a,b,d,parent)=>place(new T.SphereGeometry(1,16,12).scale(a,b,d),c,x,y,z,0,0,0,parent)
 function loft(c,x,y,z,sections){
  const vertices=[],idx=[],n=48
  sections.forEach(([offset,ry,rx,dy=0],i)=>{
   for(let j=0;j<n;j++){
    let u=j*Math.PI*2/n,k=i*n+j,l=i*n+(j+1)%n
    vertices.push(rx*Math.cos(u),dy+ry*Math.sin(u),offset)
    if(i)idx.push(k-n,l-n,k,k,l-n,l)
   }
  })
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(vertices,3));g.setIndex(idx);g.computeVertexNormals()
  place(g,c,x,y,z)
 }
 function wing(s,c,stations){
  const g=new T.BoxGeometry(1,1,1,stations.length-1,1,20),p=g.attributes.position
  for(let k=0;k<p.count;k++){
   const [span,front,back,y,depth]=stations[Math.round((p.getX(k)+.5)*(stations.length-1))]
   const t=p.getZ(k)+.5
   p.setXYZ(k,s*span,y+p.getY(k)*depth*(.08+Math.sqrt(4*t*(1-t))*(1.4-t)),front+t*(back-front))
  }
  if(s<0){
   // Mirroring positions also reverses the triangle winding.
   const ix=g.index.array
   for(let j=0;j<ix.length;j+=3)[ix[j+1],ix[j+2]]=[ix[j+2],ix[j+1]]
  }
  g.computeVertexNormals();place(g,c)
 }
 function tail(c,outline,thick){
  const poly=new T.Shape()
  outline.forEach(([z,y],i)=>i?poly.lineTo(z,y):poly.moveTo(z,y));poly.closePath()
  place(new T.ExtrudeGeometry(poly,{depth:thick,bevelEnabled:true,bevelSegments:3,bevelThickness:thick*.15,bevelSize:thick*.16}),c,thick/2,0,0,0,-Math.PI/2)
 }
 function wheels(x,y,z,r,dual){
  const gear=new T.Group()
  if(sport)box(alloy,x*.66,y*.64,z,.085,1.05,.158,0,0,Math.sign(x)*.76,gear)
  else box(alloy,x,y/2,z,r*.38,-y,r*.4,0,0,0,gear)
  for(const side of dual?[-1,1]:[0]){
   const xx=x+side*r*.47
   place(new T.TorusGeometry(r*.69,r*.31,10,22),rubber,xx,y,z,0,Math.PI/2,0,gear)
   place(new T.CylinderGeometry(r*.43,r*.43,r*.57,18),alloy,xx,y,z,0,0,Math.PI/2,gear)
  }
  const nose=x===0
  legs.push({nose,move:hinge(body,gear,[x,-.82,z],nose?'x':'z',nose?1.54:-Math.sign(x)*1.53,1.16,nose?0:.07)})
 }
 function rotor(x,y,z,r,n){
  const m=new T.Group();m.position.set(x,y,z);body.add(m);rotors.push(m)
  for(let j=0;j<n;j++){
   const a=j*2*Math.PI/n
   box(n===3?rubber:0x495968,.54*r*Math.cos(a),.54*r*Math.sin(a),0,r*.88,.08*r,.05*r,0,.16,a,m)
  }
 }
 if(!sport){
  const radius=neo?1.98:1.88,shift=neo?-.72:0
  loft(white,0,0,0,[[-19-shift,.035,.035,-.45],[-18.65-shift,.56,.66,-.42],[-18.1-shift,.92,1.07,-.34],[-17.35-shift,1.18,1.47,-.25],[-16.4-shift,1.42,1.73,-.08],[-15.7-shift,1.74,1.83],[-14.35-shift,radius,radius],[10,radius,radius],[12,1.83,1.82,.08],[14,1.42,1.44,.4],[16,1,1.1,.72],[18,.51,.56,.99],[19+shift,.17,.18,1.1],[19.1+shift,.04,.04,1.1]])
  tail(neo?navy:paint,[[8.8,1.37],[12.3,2.36],[neo?15.7:16.25,7.95],[18.65,7.95],[18.22,1.1]],.32)
  if(neo){
   tail(paint,[[11.7,2.17],[14.1,2.2],[18.52,5.35],[18.61,7.45],[15.35,4.22]],.36)
   tail(white,[[12.9,2.56],[13.43,3.55],[15.79,4.84],[18.56,7.62],[18.55,6.98],[15.89,4.46]],.37)
  }else{
  tail(white,[[13.15,3.1],[13.9,4.46],[18.55,6.72],[18.52,5.8]],.35)
  tail(navy,[[13.5,2.95],[13.72,3.36],[18.54,5.45],[18.54,5.12]],.36)
  }
  for(const s of [-1,1]){
   // Framed flight deck glazing and individual passenger windows.
   for(const [x,y,z,ang,w] of [[.51,1.12,-16.61,.45,1.03],[1.29,1.08,-15.86,1.01,1.16],[1.65,1.02,-14.82,1.36,.91]])
    box(glass,s*x,y,z-shift,w,.58,.13,.48,-s*ang,s*.14)
   for(let i=0;i<(neo?38:41);i++){
    const z=-12.43+i*(neo?.61:.58)
    if(Math.abs(z-1.15)<.56||Math.abs(z+11.48)<.5)continue
    oval(glass,s*(radius-.044),.43,z,.077,.208,.143)
   }
   for(let z of [-11.46,1.14,10.93]){
    box(alloy,s*(radius-.013),-.04,z,.055,1.84,.87)
    box(white,s*(radius+.02),-.04,z,.029,1.76,.79)
    oval(glass,s*(radius+.047),.44,z,.036,.154,.108)
   }
   box(neo?navy:paint,s*(radius-.021),-.38,-1,.067,neo?.4:.29,24.2)
   box(neo?paint:navy,s*(radius-.076),-.618,-1,.065,.076,24.15)
   wing(s,white,[[.05,-5,3.75,-.84,.91],[3.1,-4.46,4.1,-.9,.81],[6.5,-2.7,4.45,-.39,.57],[13,1.44,5.7,.42,.31],[17.22,4.24,6.1,1.15,.18]])
   wing(s,paint,[[17.2,4.24,6.1,1.15,.18],[17.72,4.7,6.18,1.51,.16],[18,5.7,6.37,neo?3.73:3.19,.12]])
   if(!neo)wing(s,navy,[[17.24,4.33,6.1,1.15,.17],[17.99,5.52,6.2,-.27,.09]])
   wing(s,white,[[0,11.73,16.2,1.32,.45],[6.7,15.53,17.46,2.22,.16]])
   for(let j=0;j<4;j++)oval(0xd4dce0,s*(4.53+j*2.37),-1.04+j*.32,4.01+j*.47,.18,.19,1.31)
   for(const [span,z,y,w] of [[5.7,4.25,-.57,5.1],[10.35,5.05,.06,4.19],[14.65,5.72,.7,3.8]]){
    const flap=box(0xcdd5de,s*span,y,z,w,.126,.73,0,-s*.16,s*.12,body)
    moving.push({flap,s,outer:span>12})
   }
   const x=s*(neo?5.9:5.4),y=neo?-2.04:-1.95,z=-2.44,rr=neo?1.26:1.11
   box(alloy,x,-1.1,-1.71,.52,1.6,4.43,.19)
   loft(neo?navy:paint,x,y,z,[[-2.04,rr*.96,rr],[-1.28,rr,rr*1.04],[.71,rr*.96,rr],[1.65,rr*.81,rr*.84]])
   if(neo)loft(paint,x,y,z,[[-1.29,rr*1.01,rr*1.05],[-.91,rr*1.005,rr*1.045]])
   loft(alloy,x,y,z,[[-2.02,rr*.96,rr],[-2.23,rr*.94,rr*.98],[-2.23,rr*.83,rr*.86],[-1.98,rr*.82,rr*.85]])
   loft(0x313d48,x,y,z,[[1.44,rr*.84,rr*.87],[1.9,rr*.78,rr*.8],[2.54,.55,.55]])
   oval(rubber,x,y,z-2,rr*.88,rr*.85,.15);oval(rubber,x,y,z+2.54,.53,.53,.09)
   oval(alloy,x,y,z+2.6,.24,.24,.57);rotor(x,y,z-2.142,rr*.8,16);oval(alloy,x,y,z-2.19,.18,.18,.27)
   wheels(s*3.6,-(neo?3.5:3.4),2.8,.54,true)
   oval(s>0?0x87ffbc:0xff4433,s*17.37,1.28,4.79,.1,.1,.17)
  }
  wheels(0,neo?-3.65:-3.55,-13.43,.4,true)
  oval(0xf4483c,0,2.03,-.65,.13,.11,.13)
 }else{
  const stations=[[-3.04,.36,.37],[-2.92,.46,.5],[-2.62,.49,.52],[-1.9,.54,.57],[-1.1,.55,.59],[-.35,.57,.58],[.62,.53,.48,.02],[1.21,.44,.41,.06],[2.3,.27,.26,.13],[3.4,.126,.12,.19],[3.63,.03,.05,.2]]
  loft(white,0,0,0,stations)
  // Conformal stripes follow each station of the tapered body.
  function stripe(col,start,end){
   const v=[],ix=[]
   stations.forEach(([z,ry,rx,dy=0],i)=>{
    for(let j=0;j<=6;j++){
     const angle=start+(end-start)*j/6+.084*z
     for(const s of [-1,1])v.push(s*(rx+.005)*Math.cos(angle),dy+(ry+.005)*Math.sin(angle),z)
     if(i&&j)for(const s of [0,1]){
      const n=14*i+2*j+s;ix.push(n-16,n-14,n-2,n-2,n-14,n)
     }
    }
   })
   const g=new T.BufferGeometry()
   g.setAttribute('position',new T.Float32BufferAttribute(v,3));g.setIndex(ix);g.computeVertexNormals();place(g,col)
  }
  stripe(paint,-.22,.1);stripe(0xd84932,.155,.216)
  loft(glass,0,0,0,[[-1.32,.035,.15,.49],[-1.14,.14,.31,.53],[-.83,.29,.4,.57],[-.45,.36,.43,.6],[.04,.375,.44,.61],[.48,.32,.4,.59],[.91,.19,.31,.54],[1.31,.034,.14,.48]])
  loft(navy,0,0,0,[[-.55,.36,.438,.60],[-.49,.369,.442,.60]])
  loft(paint,0,0,0,[[-3.07,.36,.37],[-2.925,.472,.513],[-2.64,.50,.53]])
  for(const s of [-1,1])oval(rubber,.206*s,-.056,-3.045,.107,.106,.046)
  box(alloy,0,.02,3.2,.069,.38,.08,.46)
  place(new T.TorusGeometry(.105,.042,8,18),rubber,0,-.174,3.31,0,Math.PI/2)
  for(const s of [-1,1]){
   wing(s,white,[[0,-1.27,.78,-.23,.25],[3.26,-.88,.42,-.16,.14]])
   wing(s,paint,[[3.25,-.88,.42,-.16,.14],[4.13,-.76,.32,-.13,.1]])
   wing(s,navy,[[0,2.01,3.44,.14,.12],[1.54,2.53,3.36,.21,.05]])
   wing(s,navy,[[2.94,-.926,.47,-.165,.17],[3.15,-.902,.449,-.16,.165]])
   box(alloy,s*.49,-.16,-2.36,.06,.1,.48,.02,-s*.15)
   oval(0xd84932,s*3.64,-.14,-.32,.21,.074,.28)
   oval(paint,.92*s,-1.11,0,.135,.181,.421)
   wheels(.92*s,-1.16,0,.23,false)
   moving.push({flap:box(navy,s*2.5,-.15,.55,2.62,.066,.33,0,s*.086,0,body),s,outer:true})
  }
  tail(paint,[[1.86,.28],[2.41,.62],[2.98,1.32],[3.12,1.42],[3.52,1.42],[3.62,1.3],[3.65,.13]],.109)
  tail(white,[[2.53,.72],[2.78,1.01],[3.63,.75],[3.63,.59]],.12)
  tail(0xd84932,[[2.79,1.02],[2.855,1.1],[3.63,.82],[3.63,.76]],.121)
  rotor(0,0,-3.12,1.16,3)
  loft(alloy,0,0,0,[[-3.6,.008,.008],[-3.53,.107,.107],[-3.39,.179,.179],[-3.15,.247,.247],[-3.05,.254,.254]])
 }
 for(const [c,parts] of batches){
  const material=mat(c);material.side=T.DoubleSide
  body.add(new T.Mesh(mergeGeometries(parts),material))
 }
 let lastRotor=0
 return {body,paint:tint=>finColor.color.set(tint),update(p,t,bank){
  for(const leg of legs)leg.move(sport?1:p.gear,leg.nose?p.steer:0)
  const dt=Math.min(.1,Math.max(0,t-lastRotor));lastRotor=t
   if(p.power)for(const fan of rotors)fan.rotation.z=(fan.rotation.z+dt*(22+100*p.throttle))%(2*Math.PI)
  for(const {flap,s,outer} of moving)flap.rotation.x=outer?bank*s*.33:p.flaps?.38:0
 }}
}
