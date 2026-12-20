import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {fleet} from '../dist/fleet.js'
import {spawn} from '../dist/flight.js'
import {plan} from '../dist/routes.js'
import {strike,beginImpact,advanceImpact,excursion} from '../dist/impact.js'
import {warningSystem} from '../dist/warnings.js'
import {alerts} from '../dist/radio/alerts.js'

const flat=()=>0,sea=()=>-4,r=plan(1,1)
const aircraft=(extra={},index=5)=>Object.assign(spawn(false,index),{z:-250,y:0,vy:-3},extra)
const collision=(p,terrain=flat,traffic=[])=>strike(p,p,terrain,traffic)
function run(p,terrain=flat,hit=collision(p,terrain),wet=0){
 assert.ok(hit&&!hit.landing)
 const c=beginImpact(p,hit,p,wet)
 let done=false
 for(let i=0;i<7200&&!done;i++){
  const before=p.v
  done=advanceImpact(c,p,1/120,terrain)
  assert.ok(p.v<=before&&Number.isFinite(p.x+p.y+p.z+p.roll))
  if(i<165)assert.ok(!done)
 }
 assert.ok(done&&p.v===0)
 return c
}
for(let i=0;i<fleet.length;i++){
 const p=aircraft({vy:-5.7},i)
 assert.equal(collision(p).landing,true,p.spec.name)
 assert.equal(collision({...p,ground:true}),null)
 assert.equal(collision({...p,vy:-10}).reason,'Landing gear collapse')
 for(const side of [-1,1]){
  const h=collision({...p,roll:side*1.12})
  assert.equal(h.part,side<0?'Left wing':'Right wing',p.spec.name)
 }
 const w=warningSystem(flat)
 p.y=400;p.roll=1.04
 assert.equal(w.check(p,r,'stunt',0,false),'bank')
 assert.equal(w.check(p,r,'stunt',1,false),undefined)
 p.stall=true
 assert.equal(w.check(p,r,'stunt',1.1,false),'stall')
 p.ground=true
 w.check(p,r,'landing',1.2,false)
 assert.equal(w.banner,'')
}
assert.equal(collision(aircraft({pitch:-.42})).part,'Nose')
assert.equal(collision(aircraft({pitch:.42})).part,'Tail')
const tower=(p,buildings=true)=>buildings&&p.z< -270?42:0
assert.equal(collision(aircraft({y:18}),tower).reason,'Building strike')
assert.equal(collision(aircraft({y:18,z:-202}),tower),null)
assert.equal(collision(aircraft({y:680}),()=>681).reason,'Terrain impact')
const belly=()=>aircraft({gear:0,gearDown:false,y:-3.2})
const skid=run(belly())
assert.ok(skid.report.distance>100&&skid.collapse&&!skid.severe)
assert.ok(run(belly(),flat,undefined,1).report.distance>skid.report.distance)
const p=aircraft({roll:Math.PI})
assert.ok(run(p).inverted&&Math.cos(p.roll)<0)
const seaPlane=aircraft({y:0})
assert.equal(collision(seaPlane,sea),null)
seaPlane.y=-4
const ditched=run(seaPlane,sea)
assert.ok(ditched.hit.water&&seaPlane.y< -4&&ditched.report.distance<skid.report.distance)
const air=aircraft({y:250})
const mid=run(air,sea,collision(air,sea,[{x:air.x,y:250,z:air.z,id:'VX8'}]))
assert.ok(mid.contact===1&&mid.hit.water&&mid.report.reason==='Aircraft collision')
const off=aircraft({z:-1911,ground:true,vy:0})
assert.ok(run(off,flat,excursion(off,off)).report.distance>50)

const wav=readFileSync(new URL('../dist/radio/alerts.wav',import.meta.url))
assert.equal(wav.toString('ascii',0,4),'RIFF')
assert.equal(wav.readUInt32LE(24),24000)
const data=wav.indexOf('data')+8
for(const [key,[start,length]] of Object.entries(alerts)){
 assert.ok(start>=0&&length>6000&&data+2*(start+length)<=wav.length,key)
 const pcm=new Int16Array(wav.buffer,wav.byteOffset+data+start*2,length)
 assert.ok(pcm.some(x=>Math.abs(x)>5000),key)
}
const called=new Set()
function check(w,p,t=0,weather={},mode='arrival'){
 const key=w.check(p,r,mode,t,true,weather)
 if(key)called.add(key)
 return key
}
function final(weather,throttle){
 const w=warningSystem(flat),p=aircraft({vy:-2,throttle})
 for(const [i,ft] of [540,498,301,299,198,99,49,39,29,19,9].entries()){
  p.y=ft/3.28084;p.z=p.y/.052-70
  check(w,p,i*2,weather)
 }
}
final({},0);final({mist:true},.35)
for(const [key,props] of Object.entries({
 bank:{y:500,roll:1},stall:{stall:true,y:180},speed:{v:211,y:140},
 gear:{gearDown:false,gear:0,y:81},glide:{z:1500,y:48},sink:{y:70,vy:-11},
 short:{z:-1690,y:18},pull:{y:9,vy:-18}
}))assert.equal(check(warningSystem(flat),aircraft(props)),key)
assert.equal(check(warningSystem(flat),aircraft({y:18,vy:0}),0,{},'stunt'),'low')
assert.equal(check(warningSystem(flat),aircraft({y:18,vy:-3}),0,{},'stunt'),'terrain')
const climb=warningSystem(flat)
check(climb,aircraft({ground:true}),0,{},'departure')
check(climb,aircraft({y:61,vy:5}),1,{},'cruise')
assert.equal(check(climb,aircraft({y:48,vy:-3}),2,{},'cruise'),'dont')
assert.deepEqual([...called].sort(),Object.keys(alerts).sort())
const audio=warningSystem(flat),scheduled=[]
let stopped=0
globalThis.fetch=async url=>new Response(readFileSync(url))
await audio.prepare({decodeAudioData:b=>b,createBufferSource:()=>({
 connect(){},start(t,a,b){scheduled.push([Math.round(a*24000),Math.round(b*24000)])},stop(){stopped++}
})})
check(audio,aircraft({y:500,roll:1}))
check(audio,aircraft({y:500,roll:1,stall:true}),.1)
check(audio,aircraft({y:5,vy:-12,stall:true}),.2)
assert.deepEqual(scheduled,[alerts.bank,alerts.stall,alerts.pull])
assert.equal(stopped,2);audio.reset();assert.ok(!audio.speaking&&stopped===3)
console.log(fleet.length,'aircraft passed impact, bank and stall tests. All',called.size,'audio cues reached. Priority, reset, slides, strikes and ditching passed.')
