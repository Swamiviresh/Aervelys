import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {paced} from '../dist/pace.js'
import {plan,ports,guidance,handoff} from '../dist/routes.js'
import {transmit,digits,stopRadio} from '../dist/radio.js'
import {clips} from '../dist/radio/cues.js'

let vectors=0,last=0
for(const [name,[offset,duration]] of Object.entries(clips)){
 assert.ok(offset>=last&&duration>.09&&duration<9,name)
 last=offset+duration
}
const need=key=>assert.ok(clips[key],key)
for(const key of 'standby ready parkNow crossLeft crossRight up confirm tugOff rogerClimb trafficClear'.split(' '))need(key)
for(let n=1;n<=12;n++){need('level'+n);need('half'+n)}
for(const d of digits('0123456789'))need(d)
for(const {id:a} of ports){
 need('tower'+a);need('welcome'+a)
 for(const {id:b} of ports){
  if(a===b)continue
  for(const level of [0,1,2])for(const via of [-1,0,1]){
   const r=plan(a,b,1,via,level)
   const final=guidance({x:r.x,z:-r.length+handoff+1,v:80},r).next
   assert.equal(final.id,'FIN'+r.rwy)
   need(r.fixes[1].id)
   need('alt'+Math.round(r.cruise*3.281/10)*10)
   for(const f of r.fixes.slice(1,-1)){
    need('cross'+f.id)
    need('alt'+Math.round(f.h*3.281/10)*10)
    vectors++
   }
  }
 }
}
for(const runway of ['09','27']){
 for(const k of ['start','line','taxi','vacate','join','circuit','report','intercept','land','takeoff','readLand','readTakeoff','push'])need(k+runway)
}
for(let n=0;n<6;n++){need('wind'+n);if(n)need('wx'+n)}
for(let n=1;n<=8;n++)need('A'+n)
for(const key of 'push connect complete disconnect tug engine stand hold position traffic stunt park ground stop go bounce illegal noClear airborne hdg calm call'.split(' '))need(key)
// Check that both pace settings preserve the frequency of a sustained tone.
const rate=24000
const testCtx={createBuffer(_,n,sampleRate){
 const data=new Float32Array(n)
 return {sampleRate,getChannelData:()=>data}
}}
const tone=testCtx.createBuffer(1,rate,rate)
tone.getChannelData().forEach((_,i,data)=>data[i]=Math.sin(i*2*Math.PI*180/rate))
for(const speed of [.86,1.13]){
 const out=paced(testCtx,tone,0,1,speed).getChannelData(0)
 assert.equal(out.length,Math.round(rate/speed))
 assert.ok(out.every(Number.isFinite))
 const count=out.reduce((n,x,i)=>n+Number(x>0&&out[i-1]<=0),0)
 assert.ok(Math.abs(count*rate/out.length-180)<3)
}
let played=[],stopped=0
const audio={currentTime:0,sampleRate:24000,state:'running',destination:{},decodeAudioData:async b=>({duration:last}),
 createBuffer:(_,n,rate)=>({getChannelData:()=>new Float32Array(n),duration:n/rate}),
 createGain:()=>({connect(){},disconnect(){},gain:{}}),
 createBufferSource:()=>({connect(){},start(...x){played.push(x)},stop(){stopped++}})}
globalThis.fetch=async url=>new Response(readFileSync(url))
const old=transmit(['push'],audio)
await transmit(['wind0','takeoff27'],audio)
await old
assert.equal(played.length,4)
assert.equal(played[2][1],clips.takeoff27[0])
stopRadio()
assert.equal(stopped,4)
played=[]
await transmit(['holdPosition'],audio)
assert.equal(played.length,3)
assert.equal(played[1][1],clips.standby[0])
assert.ok(played[1][2]>1.5&&played[1][2]<clips.standby[1])
stopRadio()
console.log(Object.keys(clips).length,'cues,',vectors,'waypoint calls and interrupt/mute tests passed.')
