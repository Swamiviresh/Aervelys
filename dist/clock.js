// Both frame callbacks and background timers feed a single monotonic clock.
// Hidden tabs do not need to paint, and timer throttling must not lose time.
const step=1/120, maxBatch=2400
export function simulationClock(game,host=window){
 const now=()=>host.performance.now()
 let previous=now(),pending=0,blurred=false,away=false,timer=null
 const blocked=()=>!game.ready()||away&&!game.background()
 function reset(){previous=now();pending=0}
 function advance(){
  const t=now(),elapsed=Math.max(0,(t-previous)*.001)
  previous=t
  if(blocked()){pending=0;return}
  if(!game.running()){
   pending=0
   game.idle(elapsed)
   return
  }
  pending+=elapsed
  // Bound the work per callback when the browser resumes a suspended tab.
  // Leave the remainder for the next tick, including fractional steps.
  const count=Math.min(maxBatch,Math.floor(pending/step+1e-8))
  for(let i=0;i<count;i++){
   game.update(step)
   if(!game.running()||blocked()){pending=0;break}
   pending-=step
  }
 }
 function visibility(){
  const next=blurred||!!host.document.hidden
  if(next===away)return
  advance()
  away=next
  if(away){
   game.release()
   if(!game.background()&&game.running()&&game.ready())game.pause()
   if(game.background()&&game.running()&&game.ready()){
    timer=host.setInterval(()=>{
     advance()
     if(!game.running()||blocked())stopTimer()
    },250)
   }
  }else stopTimer()
 }
 function stopTimer(){
  if(timer!==null)host.clearInterval(timer)
  timer=null
 }
 host.addEventListener('blur',()=>{blurred=true;visibility()})
 host.addEventListener('focus',()=>{blurred=false;visibility()})
 host.document.addEventListener?.('visibilitychange',visibility)
 host.addEventListener('pageshow',()=>{blurred=host.document.hasFocus?.()===false;visibility()})
 visibility()
 return {advance,reset,get away(){return away},get catchingUp(){return pending>.25}}
}
