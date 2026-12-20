import {paced} from './pace.js'
import {load,save} from './career.js'
import {clips} from './radio/cues.js?v=aervelys-1'

// One recording bank for the controller, ground crew and readbacks.
// Invalidate pending downloads as well as scheduled clips on mute or restart.
export const digits=value=>Array.from(value,d=>'d'+d)
let generation=0,bank,previewContext,previewDone
// Reuse the complete “hold position” phrase without its runway-specific suffix.
const cues={...clips,holdPosition:[clips.standby[0],1.69]}
const sources=new Set()
export const onAir=()=>sources.size>0
let level=Number(load('radioLevel',.85))
if(!(level>=.1&&level<=1))level=.85
let speed=Number(load('radioPace',load('atcVoice',{})?.speed))
if(![.86,1,1.13].includes(speed))speed=1
let bus,ducked=false
const volume=()=>level*(ducked?.22:1)
export function duckRadio(active){
 if(ducked===active)return
 ducked=active
 if(bus)bus.gain.setTargetAtTime(volume(),bus.context.currentTime,.035)
}
export function stopRadio(){
 generation++
 for(const source of sources){try{source.stop()}catch{}}
 sources.clear()
 bus?.disconnect()
 bus=null
 const done=previewDone
 previewDone=null
 done?.()
}
async function loadAudio(ctx){
 const res=await fetch(new URL('./radio/tower.mp3?v=aervelys-1',import.meta.url))
 if(!res.ok)throw Error('Radio download failed')
 // Decode once at the source rate, even on a 96 kHz output device.
 const decoder=typeof OfflineAudioContext==='function'?new OfflineAudioContext(1,1,24000):ctx
 return await decoder.decodeAudioData(await res.arrayBuffer())
}
function schedule(ctx,buffer,start,offset,length){
 const node=ctx.createBufferSource()
 node.buffer=buffer
 node.connect(bus)
 node.start(start,offset,length)
 sources.add(node)
 node.onended=()=>sources.delete(node)
 return node
}
function click(ctx,at){
 const noise=ctx.createBuffer(1,Math.floor(ctx.sampleRate*.065),ctx.sampleRate)
 const data=noise.getChannelData(0)
 let prev=0
 for(let i=0;i<data.length;i++){
  prev=prev*.65+(Math.random()-.5)*.064
  data[i]=prev*(1-i/data.length)**2
 }
 return schedule(ctx,noise,at,0,noise.duration)
}
export async function transmit(keys,ctx,done){
 stopRadio()
 const ticket=generation
 previewDone=done
 try{
  if(!keys.length||keys.some(k=>!cues[k]))throw Error('Incomplete radio phrase')
  if(ctx.state!=='running')await ctx.resume()
  if(ticket!==generation)return
  const buffer=await (bank??=loadAudio(ctx).catch(e=>{bank=null;throw e}))
  if(ticket!==generation)return
  bus=ctx.createGain()
  bus.gain.value=volume()
  bus.connect(ctx.destination)
  let t=ctx.currentTime+.015
  click(ctx,t)
  t+=.045
  for(const key of keys){
   const [offset,duration]=cues[key]
   if(speed===1)schedule(ctx,buffer,t,offset,duration)
   else{
    const adjusted=paced(ctx,buffer,offset,duration,speed)
    schedule(ctx,adjusted,t,0,adjusted.duration)
   }
   t+=(duration+(/^d\d$/.test(key)?.01:.045))/speed
  }
  click(ctx,t).onended=()=>{if(ticket===generation)stopRadio()}
 }catch(error){
  if(ticket!==generation)return
  previewDone=null
  stopRadio()
  done?.(error)
  console.warn('ATC audio unavailable. Captions are still active.',error)
 }
}
export function voiceSettings(open){
 open('ATC radio',`<p class="radioIntro">One controller voice for ground, tower and approach.</p>
  <label for="pace">Radio pace</label>
  <select id="pace"><option value="0.86">Slow</option><option value="1">Standard</option><option value="1.13">Fast</option></select>
  <label class="line" for="radioLevel">Radio volume <output id="radioPercent"></output></label>
  <input type="range" min="10" max="100" id="radioLevel" step="5">
  <label for="example">Sample transmission</label>
  <select id="example"><option value="takeoff">Takeoff clearance</option><option value="traffic">Traffic crossing</option></select>
  <button id="testVoice" class="primary">Play preview</button>
  <p id="voiceNote" role="status">ATC calls automatically. Press T to reply. The speaker toggles all flight audio.</p>`)
 const el=id=>document.getElementById(id)
 const slider=el('radioLevel'),test=el('testVoice'),note=el('voiceNote')
 const display=()=>el('radioPercent').textContent=Math.round(level*100)+'%'
 const pace=el('pace')
 pace.value=String(speed)
 pace.onchange=()=>{stopPreview();speed=+pace.value;save('radioPace',speed)}
 slider.value=Math.round(level*100)
 display()
 slider.oninput=()=>{
  level=+slider.value/100
  if(bus)bus.gain.setTargetAtTime(volume(),bus.context.currentTime,.015)
  save('radioLevel',level)
  display()
 }
 const example=el('example')
 example.onchange=()=>{stopPreview();note.textContent='ATC calls automatically. Press T to reply.'}
 let playing=false
 test.onclick=()=>{
  if(playing){stopRadio();return}
  try{previewContext??=new AudioContext()}catch{note.textContent='Audio playback is unavailable.';return}
  playing=true
  test.textContent='Stop preview'
  const crossing=example.value==='traffic'
  note.textContent=crossing?'Aervelys 21, climb and maintain 5,000 feet. Traffic crossing left to right, descending.':'Aervelys 21, wind calm. Runway 09, cleared for takeoff.'
  transmit(crossing?['up','level5','crossLeft']:['wind0','takeoff09'],previewContext,error=>{
   playing=false
   test.textContent='Play preview'
   if(error)note.textContent='Could not load the radio. Try again.'
  })
 }
}
export function stopPreview(){if(previewDone)stopRadio()}
