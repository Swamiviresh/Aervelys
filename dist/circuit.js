// Left of the inbound course is negative x for both runway directions.
// Keep the downwind leg offshore, clear of the islands' mountain ridges.
export function leftCircuit(r){
 const points=[],width=8200,radius=1650,out=-6450,base=4400
 const fix=(x,z,leg,h)=>points.push({x:r.x+x,z:z-r.length,leg,h})
 function corner(x,z,angle,leg,h){
  for(let i=1;i<=16;i++){
   const a=angle+i*Math.PI/32
   fix(x+radius*Math.cos(a),z-radius*Math.sin(a),leg,h)
  }
 }
 fix(0,out,'Climb',520)
 corner(-radius,out,0,'Crosswind',520)
 fix(radius-width,out-radius,'Crosswind',520)
 corner(radius-width,out,Math.PI/2,'Downwind',520)
 fix(-width,base,'Downwind',520)
 corner(radius-width,base,Math.PI,'Base',440)
 fix(-radius,base+radius,'Base',355)
 corner(-radius,base,1.5*Math.PI,'Intercept',245)
 fix(0,3500,'Final',186)
 return {points,index:0}
}
export function circuitTarget(p){
 const c=p.circuit
 const distance=f=>Math.hypot(f.x-p.x,f.z-p.z)
 const lead=Math.max(220,5*p.v)
 while(c.index<c.points.length-1&&distance(c.points[c.index])<lead)c.index++
 return c.points[c.index]
}
export function rejoined(p,r){
 const left=p.z+r.length
 return left>=1000&&left<=4650&&p.y>=65&&Math.abs(p.x-r.x)<Math.min(160,left*.16)&&Math.cos(p.heading)>.975
}
