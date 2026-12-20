import * as T from './three.module.min.js'
const metal=0xb2c0ce,black=0x212933,white=0xe5ecf2
export function complete(a,body,group,paint){
 function add(parent,geo,color,x,y,z){
  const mat=color==='paint'?paint:new T.MeshStandardMaterial({color,roughness:.45,metalness:color===metal?.42:.1})
  const m=new T.Mesh(geo,mat);m.position.set(x,y,z);m.castShadow=m.receiveShadow=true;parent.add(m);return m
 }
 function rod(parent,p,q,r,col){
  const u=new T.Vector3(...p),v=new T.Vector3(...q)
  const m=add(parent,new T.CylinderGeometry(r,r,u.distanceTo(v),14),col,...u.clone().lerp(v,.5).toArray())
  m.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),v.sub(u).normalize())
 }
 function gear(x,z,r,axles,twin){
  const top=-a.eye*.32,y=r-a.eye
  const leg=group(x===0?'nose':x<0?'mainL':'mainR')
  rod(leg,[x,top,z],[x,y,z],r*.27,metal)
  rod(leg,[x*.62,top,z-1.32*r],[x,y+r*.5,z],r*.15,metal)
  if(['neo','qatar'].includes(a.asset)){
   rod(leg,[x,y+.55*r,z],[x,y+1.64*r,z],r*.34,white)
   rod(leg,[x,y+.88*r,z],[x,y+1.28*r,z+.43*r],.069*r,metal)
   rod(leg,[x,y+.14*r,z],[x,y+1.28*r,z+.43*r],.069*r,metal)
   if(x)rod(leg,[x*.42,top,z+.77*r],[x,y+.9*r,z],.152*r,white)
  }
  for(let i=0;i<axles;i++){
   const b=z+(i-(axles-1)/2)*r*2.4
   if(axles>1)rod(leg,[x,y,z],[x,y,b],.27*r,metal)
   rod(leg,[x-.7*r,y,b],[x+.7*r,y,b],r*.21,black)
   for(const s of twin?[-1,1]:[0]){
    const t=x+s*.52*r
    add(leg,new T.CylinderGeometry(r,r,.63*r,22),black,t,y,b).rotation.z=Math.PI/2
    add(leg,new T.CylinderGeometry(.51*r,.51*r,.66*r,16),metal,t,y,b).rotation.z=Math.PI/2
    add(leg,new T.CylinderGeometry(.27*r,.27*r,.72*r,16),0x495360,t,y,b).rotation.z=Math.PI/2
   }
  }
 }
 function engine(x,y,z,r,cowl=true){
  if(cowl){
   const sections=[[.81,.3],[.87,0],[.97,.035],[1,.19],[.987,1.5],[.88,2],[.73,2.22],[.71,2.13]]
   const geo=new T.LatheGeometry(sections.map(([x,z])=>new T.Vector2(x*r,z*r)),36)
   const shell=add(body,geo,'paint',x,y,z)
   shell.rotation.x=Math.PI/2
   add(body,new T.TorusGeometry(.922*r,.075*r,10,44),metal,x,y,z+.06*r)
   add(body,new T.CylinderGeometry(.48*r,.76*r,1.66*r,32),0x586575,x,y,z+2.11*r).rotation.x=Math.PI/2
   add(body,new T.CylinderGeometry(.34*r,.43*r,.45*r,32),black,x,y,z+3*r).rotation.x=Math.PI/2
  }
  // Fair the engine mount into the leading edge of the wing.
  const profile=new T.Shape()
  const top=a.asset==='a333'?1.42:a.asset==='emirates'?1.65:1.52
  profile.moveTo(.62*r,.84*r)
  profile.quadraticCurveTo(1.12*r,1.1*r,2.46*r,top*r)
  profile.lineTo(3.94*r,(top-.13)*r)
  profile.lineTo(2.13*r,.58*r)
  profile.lineTo(.62*r,.84*r)
  add(body,new T.ExtrudeGeometry(profile,{depth:.245*r,bevelThickness:.035*r,bevelSize:.04*r,bevelSegments:3}),white,x+.122*r,y,z).rotation.y=-Math.PI/2
  add(body,new T.CylinderGeometry(.86*r,.86*r,.12*r,40),black,x,y,z+r*.38).rotation.x=Math.PI/2
  const fan=group('spin'+x)
  for(let i=0;i<20;i++){
   const theta=i*Math.PI/10
   const m=add(fan,new T.BoxGeometry(.13*r,.64*r,.07*r),0x465161,x+.47*r*Math.sin(theta),y+.47*r*Math.cos(theta),z+.24*r)
   m.rotation.set(0,.38,-theta,'ZXY')
  }
  add(fan,new T.ConeGeometry(.22*r,.44*r,20),metal,x,y,z+.08*r).rotation.x=-Math.PI/2
 }
 if(a.asset==='neo'||a.asset==='qatar'){
  const wide=a.asset==='qatar'
  gear(0,a.axle-a.wheelbase,wide?.5:.38,1,true)
  for(const s of [-1,1])gear(s*(wide?5.32:3.78),a.axle,wide?.65:.58,wide?2:1,true)
 }
 if(a.asset==='b748')gear(0,-29,.52,1,true)
 if(a.asset==='otter')gear(0,-2.84,.29,1,false)
 for(const s of [-1,1]){
  if(a.asset==='b748'){gear(s*5.78,1.48,.68,2,true);gear(s*1.87,4.92,.68,2,true)}
  if(a.asset==='otter'){
   gear(s*1.82,.49,.42,1,false)
   rod(group(s<0?'mainL':'mainR'),[s*.62,-.6,.53],[s*1.82,-1.54,.49],.155,metal)
  }
  if(a.asset==='b789')engine(s*9.32,-2.77,-10.72,1.83)
  if(a.asset==='a333')engine(s*9.71,-2.85,-10.26,1.72)
  if(a.asset==='emirates'){
   engine(s*13,-3.37,-14.55,1.82,false)
   engine(s*25.3,-2.37,-6.55,1.82,false)
   const stab=add(body,new T.BoxGeometry(15.6,.53,5.41),white,7.58*s,3.52,32.8)
   const attr=stab.geometry.attributes.position
   for(let i=0;i<attr.count;i++){
    const u=attr.getX(i)*s/15.6+.5
    attr.setZ(i,attr.getZ(i)*(1.5-u)+6.7*(u-.5))
    attr.setY(i,attr.getY(i)+1.75*u)
   }
   stab.geometry.computeVertexNormals()
  }
 }
}
