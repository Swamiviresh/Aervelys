export function contacts(t){
 const aircraft=[]
 for(const [id,r,speed,alt,phase] of [['VX8',1750,53,610,0.95],['AR6',2550,59,980,4.1]]){
 const h=phase+t*speed/r
 aircraft.push({id,x:r*Math.cos(h),z:-800-r*Math.sin(h),y:alt,heading:-h,bank:-Math.atan(speed*speed/(r*9.81))})
 }
 return aircraft
}
export function occupied(list){return list.some(a=>a.surfaceJet&&a.blocking)}

// Route coordinates: +X right of track, -Z forward. A crossing aircraft
// commits to an independent ground track; it never follows the player's turns.
export function airspace(route){
 let next=Math.max(3600,Math.min(22000,route.length*.31)),number=0,conflict=null
 const crossing=[]
 function step(p,time,cruising,ground){
  const remaining=route.length+p.z
  const out={planes:[],event:null}
  // Through traffic on the two offshore airways. Each flight has its
  // own position and speed even while the pilot waits on the ramp.
  if(route.length)for(const dir of [-1,1]){
   const flight=(time*(dir===1?112:94)+route.length*(dir>0?.34:.67))/(route.length+36000)
   const s=flight%1*(route.length+36000)-18000
   const z=dir>0?-s:s-route.length
   const x=(dir>0?Math.min(0,route.x)-2750:Math.max(0,route.x)+2950)
   out.planes.push({id:dir>0?'AS17':'VL30',cycle:Math.floor(flight),jet:true,x,z,y:dir>0?3640:4090,vy:0,heading:dir>0?0:Math.PI,bank:0})
  }
  const forward=Math.cos(p.heading)*p.v
  const along=-p.z
  // Leave room to descend after a traffic restriction, before manual final.
  const level=Math.ceil((Math.max(route.cruise,p.y)*3.281+380)/500)*500
  const target=level/3.281
  const reserve=Math.max(7400,5500+(target-250)/.16)
  const lead=Math.min(42,(remaining-reserve)/Math.max(35,forward))
  if(cruising&&!conflict&&along>=next&&p.y>=350&&target-p.y<325&&p.y<3450&&forward>26&&lead>23&&!p.stall){
   const sign=(number+route.from+route.to)%2?-1:1
   const meet=time+lead
   const x=p.x+Math.sin(p.heading)*p.v*lead
   const z=p.z-forward*lead
   const floor=target-315
   // Skip mountain crossings with insufficient terrain clearance.
   const speed=number%2?99:114
   let safe=true
   for(let j=-10;j<=10;j++)
    if(ground({x:x+speed*sign*lead*j/10,z})>floor-95)safe=false
   if(safe){
    conflict={id:'NV'+(42+number),meet,sign,x,z,target,level,speed,accepted:false,lead,reserve}
    crossing.push(conflict)
    number++
    out.event='climb'
    next=along+Math.max(22000,forward*195)
   }else next=along+1200
  }
  if(conflict&&(!cruising||time>conflict.meet+7||remaining<conflict.reserve-600)){
   if(cruising)out.event='clear'
   conflict=null
  }
  for(let i=crossing.length-1;i>=0;i--){
   const c=crossing[i],dt=time-c.meet
   if(dt>85){crossing.splice(i,1);continue}
   const x=c.x+c.sign*dt*c.speed,z=c.z
   const y=c.target-315+Math.max(0,-dt)*295/c.lead
   if(y<=ground({x,z})+30){crossing.splice(i,1);continue}
   out.planes.push({id:c.id,x,y,z,heading:c.sign*Math.PI/2,bank:0,
    vy:dt<0?-295/c.lead:0,alert:conflict===c,jet:true})
  }
  return out
 }
 return {step,get conflict(){return conflict}}
}
