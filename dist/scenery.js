import {vehicles} from './ramp.js'
import * as T from './three.module.min.js'
import {mergeGeometries} from './merge.js'
import {islandHeight} from './terrain.js'
import {stands} from './operations.js'
import {ports} from './routes.js'

let seed=883
const rnd=()=> (seed=seed*16807%2147483647)/2147483647
const pick=arr=>arr[Math.floor(rnd()*arr.length)]
const v=new T.Object3D()
const brick=new T.BoxGeometry(),round=new T.CylinderGeometry(1,1,1,16)
function instances(root){
 const groups=new Map()
 function add(geom,mat,x,y,z,w,h,d,color,yaw=0){
  let batch=groups.get(mat)
  if(!batch)groups.set(mat,batch={geom,mat,list:[]})
  v.position.set(x,y,z);v.rotation.set(0,yaw,0);v.scale.set(w,h,d);v.updateMatrix()
  batch.list.push([v.matrix.clone(),new T.Color(color)])
 }
 const plain=new T.MeshStandardMaterial({roughness:.86}),metal=new T.MeshStandardMaterial({roughness:.42,metalness:.31})
 const box=(color,x,y,z,w,h,d,yaw=0)=>add(brick,plain,x,y,z,w,h,d,color,yaw)
 const drum=(color,x,y,z,r,h)=>add(round,metal,x,y,z,r,h,r,color)
 function finish(){
  for(const {geom,mat,list} of groups.values()){
    const batch=new T.InstancedMesh(geom,mat,list.length)
    list.forEach(([matrix,color],i)=>{batch.setMatrixAt(i,matrix);batch.setColorAt(i,color)})
    batch.computeBoundingSphere();root.add(batch)
  }
 }
 return {box,drum,add,finish}
}
function facade(style){
 const cv=document.createElement('canvas');cv.width=cv.height=512
 const g=cv.getContext('2d')
 const base=['#c6c3b9','#809399','#c9baa6','#ede1d1'][style]
 g.fillStyle=base;g.fillRect(0,0,512,512)
 for(let y=0;y<512;y+=32){
  g.fillStyle='#17242e5c';g.fillRect(0,y,512,3)
  for(let x=0;x<512;x+=24){
   const w=style===1?23:17,h=style===1?27:19
   g.fillStyle=pick(['#415763','#283a46','#46575d','#60767c','#384b56','#4c5d61'])
   g.fillRect(x+1,y+4,w,h)
   g.fillStyle='#152128bb';g.fillRect(x+1,y+4,w,3)
   if(rnd()>.69){g.fillStyle='#d4dbc870';g.fillRect(x+2,y+6,w-1,4+13*rnd())}
   g.fillStyle='#abb8b9bb';g.fillRect(x+10,y+4,1,h)
   g.fillStyle='#dae1d9';g.fillRect(x,y+h+4,w+2,1)
  }
 }
 const map=new T.CanvasTexture(cv);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4
 map.wrapT=map.wrapS=T.RepeatWrapping
 return new T.MeshStandardMaterial({map,roughness:.57,metalness:.12})
}
const walls=[0,1,2,3].map(facade)
const windowLights=[],roadTraffic=[],detail=[]
const vehicleColors=[0xe5e5dd,0x253343,0xa9aeb5,0x9f4740,0x466f81,0xddd0b9]
function serviceRoad(root,index){
 const cars=vehicleColors.map(()=>[])
 const lanes=index===1?4:1
 for(let j=0;j<lanes;j++)for(let k=0;k<34;k++){
  const s=k%2?1:-1,x=index===1?-173.5-65*j+s*3:504+s*3
  cars[(j+k)%cars.length].push([x,.2,-(k*47+j*144)%1580-170,s<0?0:Math.PI])
 }
 const node=new T.Group();root.add(node)
 for(const [i,list] of cars.entries()){
  const mesh=vehicles(node,vehicleColors[i],list)
  mesh.frustumCulled=false
  roadTraffic.push({list,mesh,root,speed:9.2})
 }
 detail.push({node,root,x:index===1?-277:504})
}
export function drive(time){
 const dummy=new T.Object3D()
 for(const {list,mesh,speed,root} of roadTraffic){
  if(!root.visible||!mesh.parent.visible)continue
  list.forEach(([x,y,z,yaw],i)=>{
   const s=yaw===0?-1:1
   dummy.position.set(x,y,-1750+((z+1750+s*speed*time)%1580+1580)%1580)
   dummy.rotation.y=yaw;dummy.updateMatrix()
   mesh.setMatrixAt(i,dummy.matrix)
  })
  mesh.instanceMatrix.needsUpdate=true
 }
}

// Collision footprints follow the generated buildings. Open space between
// blocks and the apron should never act like a solid wall.
function town(root,index){
 const height=(x,z)=>islandHeight(x,z,ports[index])
 const {add,box,drum,finish}=instances(root),bulbs=[]
 const cladding=[0xc7c5b9,0xa7b6bb,0xe2daca,0x939ca2,0xc2ae96]
 function building(x,z,w,d,h,kind){
  const y=height(x,z)
  if(y<-.1)return
  const top=y+h
  root.userData.blocks.push([x,z,w/2+1,d/2+1,top+(h>24?5:2)])
  box(0x747a7d,x,y-2.2,z,w+2,6,d+2)
  // Ground-floor shopfronts, recessed doorways and projecting awnings.
  box(0x344853,x,y+2.05,z,w+.25,3.7,d+.28)
  box(0xc8c6be,x,y+4,z,w+1.8,.36,d+1.8)
  for(const side of [-1,1]){
   box(0x233b49,x+side*(w/2+.82),y+3.35,z,2.4,.24,7.2)
   box(0x88a2ae,x+side*(w/2+.18),y+1.57,z,.15,3.09,3.18)
   for(const dz of [-2.65,2.65])box(0xe1dfd9,x+side*(w/2+.89),y+1.73,z+dz,.21,3.4,.22)
  }
  if(kind===3)for(let level=7;level<h-1;level+=3.4){
   box(0xd8d0bc,x+w*.5,y+level,z,3,.29,d*.77)
   box(0x69838d,x+w*.5+1.4,y+level+.55,z,.13,1,d*.77)
  }
  const g=new T.BoxGeometry(w,h,d),uv=g.attributes.uv
  for(let j=0;j<uv.count;j++)uv.setXY(j,uv.getX(j)*(j<8?d:w)/51,uv.getY(j)*h/54)
  g.translate(x,y+h/2,z);facades[kind].push(g)
  const tint=pick(cladding)
  box(tint,x,top+.3,z,w+1.4,1.1,d+1.4)
  box(0x6c7478,x,top+.87,z,w-1,.1,d-1)
  for(const s of [-1,1]){
   box(tint,x+s*w/2,top+.9,z,.38,.9,d)
   box(tint,x,top+.9,z+s*d/2,w,.9,.38)
   if(kind!==1)box(tint,x+s*(w/2-.65),y+h/2,z,1.4,h,d+.6)
  }
  if(h>24){
   box(tint,x-w*.12,top+2.8,z,w*.45,4.2,d*.55)
   box(0x697078,x-w*.12,top+5,z,w*.46,.42,d*.56)
   for(let j=-1;j<=1;j++)box(0xd1d5ce,x+w*.28,top+1.8,z+j*4,3.2,2,3)
   if(h>62){
    drum(0x575f64,x,top+10,z,.27,14)
    bulbs.push(x,top+17,z)
    for(let j=15;j<h;j+=22)box(tint,x,y+j,z,w+1,.75,d+1)
   }
  }else{box(0xbbbcba,x,top+1.7,z,3,1.6,4)}
  for(let l=3;l<h;l+=3.4)for(let u=-w*.4;u<w*.4;u+=3.6)if(rnd()>.63)bulbs.push(x+u,y+l,z+d*.5+.13,x+w*.5+.15,y+l,z+u*d/w)
 }
 const facades=[[],[],[],[]]
 // Low blocks by the waterfront, taller stepped roofs in the downtown core.
 if(index===1){
 for(let row=0;row<23;row++){
  const z=-174-row*72
  for(let col=0;col<5;col++){
   let x=-206-col*65
   if(rnd()<.15)continue
   let core=Math.exp(-(((row-9)/5)**2+((col-2)/2.4)**2))
   const floors=Math.floor(3+rnd()*5+core*(8+22*rnd()))
   const w=21+rnd()*19,d=24+rnd()*18
   building(x,z,w,d,3.4*floors,Math.floor(rnd()*4))
   if(floors>16)building(x+20,z-16,13,18,floors*1.6,1)
  }
  if(row%2===1)box(0x565c5e,-273,.14,z+36,256,.12,11)
 }
 for(let j=0;j<4;j++){
  let x=-173.5-j*65
  box(0x545a5a,x,.11,-978,13,.16,1710)
  for(let k=0;k<100;k++)box(0xb5b4a9,x,.2,-145-16.9*k,.21,.03,6)
  for(const s of [-1,1])box(0xb4b3a9,x+8*s,.17,-978,3,.31,1710)
  for(let k=0;k<21;k++){
   const z=-170-k*77
   drum(0x596266,x+7,4.12,z,.115,8.1)
   box(0x797f80,x+6,8.19,z,2,.14,.15)
   box(0xeae2c9,x+5,8.12,z,.85,.17,.47)
  }
 }
 }else{
  for(let i=0;i<78;i++){
   let x=-210-i%6*48,z=-190-Math.floor(i/6)*107
   building(x,z,23+rnd()*8,25+rnd()*8,[2,4,5,7].includes(index)?11+rnd()*19:6+rnd()*6,[2,4,5,7].includes(index)?3:2)
  }
  if(index===0)for(let i=0;i<6;i++){
   const z=-180-175*i,x=-614,y=height(x,z)
   drum(0xe6e5de,x,y+35,z,1.8,72)
   for(let k=0;k<3;k++){
    const a=k*2.094+i*.37
    let blade=new T.Mesh(new T.BoxGeometry(.88,31,1.8),new T.MeshStandardMaterial({color:0xf6f8ee}))
    blade.position.set(x+2,y+70+Math.cos(a)*15.5,z+Math.sin(a)*15.5);blade.rotation.x=a;root.add(blade)
   }
  }
 }
 for(let i=0;i<4;i++)if(facades[i].length)root.add(new T.Mesh(mergeGeometries(facades[i]),walls[i]))
 const lamps=new T.Points(new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(bulbs,3)),new T.PointsMaterial({size:2.3,color:0xffd79a,transparent:true,depthWrite:false}))
 windowLights.push(lamps);root.add(lamps)
 finish()
}
function airport(root,index){
 const parked=[],buses=[],carts=[]
 const accents=[0x427e90,0x186d83,0xc16e38,0x667394,0x34596d,0x448682,0xa4523b,0x576d83,0x367071]
 const accent=accents[index]
 const {box,drum,finish}=instances(root)
 // Control tower with tapered observation cab, mullions, catwalk and antenna mast.
 drum(0xa7a6a0,310,3,-333,11,6);drum(0xdbd7c8,310,23,-333,5.1,43)
 for(let y=5;y<44;y+=4)drum(0x61686c,310,y,-333,5.2,.32)
 for(let [y,r,h,c] of [[44,8,3,0xb6bbb7],[46,11,.8,0x434d51],[49,9.2,5.6,0x204457],[52,11.4,1.1,0xf3f0e8],[53,8,.6,0x55646b],[58,.38,11,0xd7d8cf],[64,.64,1.4,0xe94326]])drum(c,310,y,-333,r,h)
 for(let i=0;i<16;i++){
  let a=i*Math.PI/8
  box(0xcbcbc1,310+9.1*Math.sin(a),49,-333+9.1*Math.cos(a),.38,6,.5,a)
 }
 // Access boulevard, marked loading bays and canopy facing the car park.
 box(0x53595c,528,.07,-935,90,.16,1584)
 for(const s of [-1,1])box(0xc4c7c0,504+s*7,.17,-935,.27,.08,1582)
 for(let i=0;i<149;i++)box(0xe0e3d8,504,.166,-175-10.5*i,.17,.034,4.6)
 for(let i=0;i<88;i++){
  const z=-462-8*i
  box(0xe3e4dc,532,.17,z,7,.034,.16)
  if(i%5)parked.push([532,.18,z+3.8,Math.PI/2])
 }
 box(0xf3f4f2,488,7.5,-800,18,.65,240)
 for(let i=0;i<12;i++)drum(0x8c9597,493,3.8,-690-i*20,.46,7.5)
 // Terminal, concourse curtain wall, projecting roof ribs and service lane.
 box(0x254659,415,9,-800,68,18,700)
 box(0x345567,453,13,-805,63,26,231)
 // Raised departure hall with a clerestory, skylights and equipment wells.
 for(let y of [6,13,19.8,25.8])box(0xc6ced0,453,y,-805,64,.7,232)
 for(let i=0;i<19;i++){
  const z=-697-i*12
  box(0xe4e6df,453,26.35,z,69,.62,11.9)
  for(const side of [-1,1]){
   box(0x869497,453+side*32,15,z+5.9,.82,23,.53)
   box(0x7296a1,453+side*8,26.72,z,12,.55,10.7)
   for(let j=-1;j<=1;j++)box(0xc3ced2,453+side*8,27.05,z+4*j,12.3,.18,.21)
  }
  if(i%3===1){
   box(0x75848c,471,27.3,z,7,1.5,8)
   for(const offset of [-2,2])drum(0x34434b,471,28.1,z+offset,1.8,.32)
  }
 }
 for(let y of [1,6,14,18])box(0xd9dddb,411,y,-800,66,1.1,705)
 for(let i=0;i<117;i++){
  const z=-452-i*6
  box(0x8fa5ac,380,10,z,.88,18,.29)
  const glass=[0x446779,0x304f60,0x527382,0x294c62][(i*37+index)%4]
  box(glass,380.73,10,z-3,.36,7.46,5.68)
  box(0xa4bbc3,380.43,10,z-3,.18,7.58,.12)
  box(0xa2b7c1,380.39,11.92,z-3,.2,.15,5.86)
  box(0x1b3647,380.44,3.28,z-3,.31,4.53,5.95)
  box(accent,377.8,5.64,z-3,1.12,.52,5.96)
  if(i%2===0){
   box(0xc2d0d2,380.54,15.78,z-3,.35,2.49,5.7)
   box(0x61717a,379.82,2.54,z-3,.14,4.34,4.86)
   for(let k=0;k<9;k++)box(0x93a2a9,379.7,.6+k*.48,z-3,.14,.082,4.92)
  }
  if(i%4===0){
   box(0xc0cbce,410,19,z,81,.8,23.45)
   box(0xecefe9,410,19.44,z-11.7,81,.4,.59)
   box(0x6d818b,411,20,z,13,1.4,8)
   for(const dx of [-4,0,4])drum(0x263e48,411+dx,20.8,z,1.69,.33)
   for(const n of [-1,1]){
    box(0xe4e7e3,374,15.8,z+n*8,.81,7.1,.81)
    box(0x344f5e,371,18.36,z+n*8,5.55,.84,1.18)
   }
  }
 }
 for(const {z,bridge} of stands){
  if(bridge){
   drum(0xb2c0bf,371,4.4,z-20,3.7,8.8)
   box(0xe4e6de,376,6.6,z-20,11,4,5)
   box(0x3d5964,376,6.7,z-17.4,10,1.5,.3)
  }else{
   box(0xbac5cb,407,8,z,52,16,101)
   box(0x456171,380.5,7,z,1,14,90)
   for(let j=-4;j<=4;j++)box(0x92a6b0,380,6.9,z+j*10,1,13.5,9.6)
   box(0xebeddf,405,16.7,z,59,1.4,103)
  }
  for(let j=0;j<4;j++)carts.push([345-j*4,.1,z+42,Math.PI/2])
  buses.push([362.7,.1,z+23,Math.PI])
  parked.push([355,.1,z+33,0],[356,.1,z-30,Math.PI])
  drum(0x83909a,352,10,z-49,.25,20)
  box(0x464c53,352,20,z-49,1.5,1.35,7)
  box(0xfff6db,351.2,20,z-49,.35,1,6.6)
 }
 const node=new T.Group()
 root.add(node);detail.push({root,node,x:370})
 vehicles(node,'bus',buses);vehicles(node,'cart',carts)
 for(let i=0;i<vehicleColors.length;i++)vehicles(node,vehicleColors[i],parked.filter((_,j)=>j%vehicleColors.length===i))
 serviceRoad(root,index)
 for(let sign of [-1,1]){
  const z0=sign===1?0:-1900
  for(let i=3;i<=7;i++){
    let z=z0+sign*i*26
    box(0xd35132,0,.7,z,i===4?23:5,.22,.22)
    for(let j=-2;j<=2;j++)box(0xfff3d4,j*1.1,1,z,.62,.41,.36)
  }
 }
 finish()
}
export function lighting(day){
 for(let m of windowLights){m.material.opacity=Math.max(0,1-day*1.55);m.visible=day<.65}
}
// Render many fine leaf clusters per crown onto three intersecting branch planes.
// Different tree species share the same batched geometry, with per-tree tint and scale.
function canopy(type){
 const cv=document.createElement('canvas');cv.width=256;cv.height=384
 const g=cv.getContext('2d')
 const trunk=(x,y,X,Y,w)=>{g.lineWidth=w;g.strokeStyle='#534b39';g.beginPath();g.moveTo(x,y);g.lineTo(X,Y);g.stroke()}
 trunk(128,384,128,36,6)
 const tuft=(x,y,w,h,brightness)=>{
   for(let k=0;k<56;k++){
    const a=rnd()*6.283,r=Math.sqrt(rnd()),vy=r*Math.sin(a)
    const d=(.31+rnd()*.72)*brightness*(1-vy*.31)
    g.fillStyle='rgb('+[105,134,74].map(n=>Math.round(n*d)).join(',')+')'
    g.beginPath();g.ellipse(x+w*r*Math.cos(a),y+h*vy,2+rnd()*w*.34,2+rnd()*h*.36,rnd(),0,6.283);g.fill()
   }
 }
 if(type===0){
  for(let y=312;y>=28;y-=6){
   for(let s of [-1,1]){
    const w=(14+y*.29)*(.48+.52*rnd())
    trunk(128,y-20,128+w*s,y+9,2)
    for(let k=0;k<6;k++)tuft(128+w*s*k/6,y+k*3-14,7+w*.10,9,.76+(312-y)/750)
   }
  }
 }else if(type===1){
  for(let i=0;i<95;i++){
   let a=rnd()*Math.PI*2,r=Math.sqrt(rnd()),x=128+87*r*Math.cos(a),y=165+115*r*Math.sin(a)
   trunk(128,258,x,y,3);tuft(x,y,26,31,1.45-y*.0024)
  }
 }else{
   trunk(128,380,139,123,8)
   for(let i=0;i<14;i++){
    let a=rnd()*6.283
    for(let k=0;k<17;k++){
      let r=6.8*k,x=139+Math.cos(a)*r,y=123-4.7*k+.36*k*k+Math.sin(a)*r*.68
      tuft(x,y,4,9,1.18+Math.sin(a)*.35)
    }
   }
 }
 const tex=new T.CanvasTexture(cv);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4
 return new T.MeshBasicMaterial({map:tex,alphaTest:.43,side:T.DoubleSide,fog:true,alphaToCoverage:true})
}
const treeMaterials=[0,1,2].map(canopy),groves=[],blades=[]
for(let i=0;i<3;i++){
 const g=new T.PlaneGeometry(1,1,1,2);g.translate(0,.5,0);g.rotateY(i*Math.PI/3);blades.push(g)
}
const trees=mergeGeometries(blades)
// Two staggered rows above the lagoon, in island-local metres. The coast
// bends away from the runway. Each pair sits on dry, gently sloping ground.
const villas=[
 [-155,1070,1020],[-208,1085,1035],[-261,1115,1065],[-314,1115,980],
 [-367,1130,1080],[-420,1155,990],[-473,1255,1205],[-526,1275,1110],
 [-579,1255,1160],[-632,1360,1310],[-685,1300,1250],[-738,1440,1355],
 [-791,1470,1420],[-844,1495,1445]
].flatMap(([z,front,back])=>[[front,z],[back,z]])
function wood(root,index){
 const height=(x,z)=>islandHeight(x,z,ports[index])
 const grove=new T.Group()
 const bunch=[[],[],[]]
 function plant(x,z,scale,kind){
  let y=height(x,z)
  if(y<-.35||y>760||Math.abs(height(x+6,z)-y)>5)return
  const size=scale*(.6+rnd()*.55)
  v.position.set(x,y-size*.095,z);v.scale.set(size*(kind===0?.52:.81),size,size*.72);v.rotation.set(0,rnd()*6.28,0);v.updateMatrix()
  bunch[kind].push([v.matrix.clone(),new T.Color().setRGB(.74+rnd()*.46,.78+rnd()*.38,.83+rnd()*.47)])
 }
 for(let c=0;c<(index<3?378:204);c++){
   let a=rnd()*3900-1950,b=220-rnd()*4470
   const type=[2,4,5,7].includes(index)?pick([1,1,2]):pick([0,0,1])
   for(let j=0;j<41;j++){
     const x=a+(rnd()+rnd()-1)*135,z=b+(rnd()+rnd()-1)*143
     if(Math.abs(x)<520&&z>-2010&&z<100)continue
     if(Math.abs(x)<180)continue
     plant(x,z,12+rnd()*12,type)
   }
 }
 for(let i=0;i<240;i++){
   let x=pick([-146,-132,516,546]),z=-150-rnd()*1740
   plant(x+rnd()*13,z,7+rnd()*7,[2,4,5,7].includes(index)?2:1)
 }
 bunch.forEach((list,i)=>{
   if(!list.length)return
   // Cull after generation so the random sequence for other islands stays unchanged.
   if(index===5)list=list.filter(([matrix])=>{
    const x=matrix.elements[12],z=matrix.elements[14]
    return !villas.some(([vx,vz])=>Math.abs(x-vx)<28&&Math.abs(z-vz)<24)
   })
   let m=new T.InstancedMesh(trees,treeMaterials[i],list.length)
   list.forEach(([matrix,color],j)=>{m.setMatrixAt(j,matrix);m.setColorAt(j,color)})
   m.computeBoundingSphere();grove.add(m)
 })
 root.add(grove);groves.push(grove)
}
export function populate(root,index){
 root.userData.blocks=[
  [310,-333,11,11,54],[415,-800,35,350,19],[453,-805,32,116,28],
  ...stands.filter(s=>!s.bridge).map(s=>[407,s.z,27,51,17])
 ]
 airport(root,index);town(root,index);wood(root,index);landmarks(root,index)
}
export function visibility(day,camera,quality){
 for(const {node,root,x} of detail){
  const s=root.rotation.y===0?1:-1
  node.visible=Math.hypot(camera.position.x-root.position.x-s*x,camera.position.z-root.position.z+s*930,camera.position.y)<(quality?2300:1200)
 }
 const scale=.1+.9*day
 for(const mat of treeMaterials)mat.color.setRGB(scale,scale,scale)
 groves.forEach(g=>{g.visible=Math.hypot(camera.position.z-g.parent.position.z,camera.position.x-g.parent.position.x)<(quality===0?4000:7800)})
}

// Local points of interest, positioned on the terrain at the arrival end.
export function landmarks(root,index){
 if(index<3)return
 const {box,drum,finish}=instances(root),level=(x,z)=>islandHeight(x,z,ports[index])
 const chalk=0xf2f1df,steel=0x334a58,red=0xe94a29
 function dome(x,y,z,r){
  const m=new T.Mesh(new T.SphereGeometry(r,32,16,0,Math.PI*2,0,Math.PI/2),new T.MeshStandardMaterial({color:chalk,metalness:.28,roughness:.38}))
  m.position.set(x,y,z);root.add(m)
 }
 if(index===3){
  for(const [x,z,r] of [[-770,-350,28],[-880,-560,18],[-655,-505,16]]){
   const y=level(x,z);drum(chalk,x,y,z,r+2,66);drum(steel,x,y+31,z,r+3,6)
   dome(x,y+34,z,r);box(steel,x,y+34+r/2,z,4,r,r*1.3)
  }
 }
 if(index===4){
  box(0x6a737b,-440,-2,118,510,6,230)
  for(let i=0;i<4;i++){
   let x=-265-i*105
   for(const side of [-1,1])box(red,x+side*15,20,157,5,40,14)
   box(red,x,42,189,41,5,126);box(chalk,x,47,164,9,6,21)
   box(steel,x,30,235,1.5,22,1.5)
  }
  for(let i=0;i<160;i++)box(pick([0xdc5428,0x366787,0xb89353,0x586b5e]),-210-(i%32)*14,5,15+13*Math.floor(i/32),12,8,8)
 }
 if(index===5){
  for(const [x,z] of villas){
   // A stone plinth bridges the slope, with glazing and a pool facing the bay.
   const y=Math.max(...[-16,0,16].flatMap(dx=>[-13,0,13].map(dz=>level(x+dx,z+dz))))+.35
   root.userData.blocks?.push([x-5,z,11,12,y+7.8])
   box(0xc1b39b,x,y-2,z,34,4,28)
   box(chalk,x-5,y+3.6,z,20,7.2,22)
   box(0xc97548,x-5,y+7.4,z,22,.65,24)
   for(const floor of [0,3.6]){
    box(0x245b73,x+5,y+floor+1.7,z,.25,2.8,19)
    box(chalk,x+6,y+floor+.1,z,2.6,.28,22)
    for(const offset of [-9,-3,3,9])box(chalk,x+5.2,y+floor+1.7,z+offset,.36,3.4,.3)
   }
   box(chalk,x+12,y+.06,z,7,.12,17)
   box(0x3cccd7,x+12,y+.14,z,6,.08,16)
  }
 }
 if(index===6){
  for(let x of [980,1100,1220]){
   const z=-980,y=level(x,z)
   for(let i=0;i<11;i++)drum(i%2?chalk:red,x,y+i*11,z,4-i*.25,11)
   for(let j=0;j<4;j++)box(steel,x,y+62+14*j,z,16,1,3)
  }
 }
 if(index===7)for(let j=0;j<23;j++)for(let i=0;i<16;i++){
  const x=-210-i*17,z=-96-j*20,y=level(x,z)
  box(steel,x,y+2,z,2,4,2);box(0x193d62,x,y+4,z,16,.6,12)
  for(let k=-1;k<2;k++)box(0x597a88,x+k*5,y+4.4,z,.22,.18,12)
 }
 if(index===8){
  const x=415,z=108,y=level(x,z)
  for(let i=0;i<6;i++)drum(i%2?chalk:red,x,y+6+12*i,z,11-i,12)
  drum(steel,x,y+72,z,10,3);drum(0xffdc88,x,y+78,z,6,9);drum(red,x,y+84,z,9,3)
  for(let j=0;j<6;j++)box(chalk,x+33+j*19,y+4,z-30,16,10,25)
 }
 finish()
}
