// Real-time synthesis. Turbine RPM, blade passage, airflow and wheel noise
// run on separate buses, so wind remains audible after an engine shutdown.
export function aircraftSound(ctx){
 const master=ctx.createGain(),cabin=ctx.createBiquadFilter()
 master.gain.value=0;master.connect(ctx.destination)
 cabin.type='lowpass';cabin.Q.value=.5;cabin.connect(master)
 const source=ctx.createBuffer(1,ctx.sampleRate*4,ctx.sampleRate)
 const data=source.getChannelData(0)
 for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1
 const tune=(param,x,t=.09)=>param.setTargetAtTime(x,ctx.currentTime,t)
 function voice(kind,pan=0,q=.65){
  const level=ctx.createGain(),panner=ctx.createStereoPanner()
  level.gain.value=0;panner.pan.value=pan
  level.connect(panner);panner.connect(cabin)
  let pitch
  if(kind==='lowpass'||kind==='bandpass'){
   const src=ctx.createBufferSource(),filter=ctx.createBiquadFilter()
   src.buffer=source;src.loop=true;filter.type=kind;filter.Q.value=q
   pitch=filter.frequency;src.connect(filter);filter.connect(level)
   src.start(0,Math.random()*3.9)
  }else{
   const src=ctx.createOscillator()
   if(Array.isArray(kind)){
    const real=new Float32Array(kind.length)
    src.setPeriodicWave(ctx.createPeriodicWave(real,new Float32Array(kind)))
   }else src.type=kind
   pitch=src.frequency;src.connect(level);src.start()
  }
  return (hz,volume,lag)=>{tune(pitch,hz,lag);tune(level.gain,volume,lag)}
 }
 const motors=[-1,1].map(s=>({
  core:voice([0,.76,1,.37,.45,.2,.08,.1],s*.34),
  fan:voice([0,.85,.38,.16,.075],s*.45),
  blade:voice([0,1,.13,.53,.24,.48,.13,.08,.2,.09,.06,.01,.08],s*.38),
  rumble:voice('lowpass',s*.48),rush:voice('bandpass',s*.58,.52)
 }))
 const wind=voice('bandpass'),tire=voice('lowpass'),buffet=voice('bandpass',-.15),
  hydraulics=voice('sine'),gear=voice('bandpass',.24),tug=voice([0,1,.75,.21,.54,.1,.32]),
  scrape=voice('bandpass',0,.67),pass=voice('bandpass',0,.67)
 let previousCrash,previousContact
 let last,ground,extension,wasMoving=false,spool=0,previous=-1
 function impact(frequency,volume,seconds){
  const n=ctx.createBufferSource(),f=ctx.createBiquadFilter(),g=ctx.createGain(),now=ctx.currentTime
  n.buffer=source;f.type='lowpass';f.frequency.value=frequency
  g.gain.setValueAtTime(volume,now);g.gain.exponentialRampToValueAtTime(.0001,now+seconds)
  n.connect(f);f.connect(g);g.connect(cabin);n.start();n.stop(now+seconds)
 }
 return {
  mute(){tune(master.gain,0,.035)},
  frame(p,mode,inside,distance,traffic,radio,time,enabled,crash=null){
   if(!enabled){this.mute();last=null;return}
   const a=p.spec,jet=a.jet,prop=['atr','otter'].includes(a.asset),heavy=a.wheelbase>25
   const multi=jet&&!a.agile||prop||a.name==='Meridian Twin'
   const dt=Math.max(0,Math.min(.25,time-previous))
   const init=last!==p||time<previous
   if(init){last=p;ground=p.ground;extension=p.gear;spool=p.power?.27+.73*p.throttle:0;wasMoving=false}
   previous=time
   const power=p.power?.27+.73*p.throttle:0
   spool+=(power-spool)*(1-Math.exp(-dt/(jet?(power>spool?1.65:2.15):.42)))
   const n=spool,air=Math.min(1.5,p.v/a.cruise),rpm=jet?(a.agile?142:heavy?78:98):prop?22:46
   const atten=inside?.66:Math.min(1,Math.sqrt(19*a.zoom/Math.max(distance,1)))
   tune(master.gain,(radio?.32:.73)*atten,.06)
   tune(cabin.frequency,inside?1650:9700,.22)
   for(let i=0;i<2;i++){
    const m=motors[i],v=(i&&!multi?0:n**.66)*(multi?.71:1)
    const f=rpm*(.18+.82*n)*(i?1.013:1)*(1+.0022*Math.sin(time*3+i))
    m.core(f*(jet?1:2),v*(jet?.038:.105))
    m.fan(jet?183+f*8.7:240+f*16,v*(jet?.019:.005))
    m.blade(f*(jet?3:prop?(a.asset==='atr'?6:3):2.02),v*(jet?.01:.076))
    m.rumble(110+n*(jet?490:210),v*(jet?.44:.28))
    m.rush(360+1700*n,v*(jet?.103:.027))
   }
   const moving=p.gear>0&&p.gear<1&&extension!==p.gear
   if(crash&&(previousCrash!==crash||previousContact!==crash.contact)){
    const force=.24+crash.energy
    impact(205,1.12*force,.86)
    impact(crash.hit.water?1640:4100,.46*force,crash.hit.water?2.2:.64)
    previousContact=crash.contact
   }
   previousCrash=crash
   const drag=crash&&!crash.airborne?Math.min(1,p.v/32):0
   scrape(crash?.hit.water?1130:crash?.collapse?1760:340,drag*(.19+.065*Math.sin(time*42)))
   if(!crash&&!ground&&p.ground){impact(194,.72,.68);impact(3150,.2,.42)}
   if(!moving&&wasMoving)impact(380,.37,.4)
   hydraulics(385+55*p.gear,moving?.012:0);gear(570,moving?.068:0)
   wind(540+air*860,(inside?.057:.086)*air**1.5)
   buffet(140+air*64,(p.stall?.32:.13)*(p.gear*.75+(p.flaps?.6:0))*air)
   tire(60+Math.min(p.v,75)*3,!crash&&p.ground?.48*Math.min(1,p.v/55):0)
   tug(44+5*p.v,['push','connect','disconnect'].includes(mode)?.046:0)
   let nearest=Infinity
   for(const a of traffic){
    if(a.jet)nearest=Math.min(nearest,Math.hypot(p.x-a.x,p.y-a.y,p.z-a.z))
    if(a.surfaceJet&&!a.parked){
     const distance=Math.hypot(p.x-a.x,p.y-a.y,p.z-a.z)
     const weight=a.state==='roll'?1.5:a.y>0?.9:.2
     nearest=Math.min(nearest,180+distance/weight)
    }
   }
   pass(420+Math.min(nearest,1800)*.19,.19*Math.max(0,1-nearest/1450)**2)
   ground=p.ground;extension=p.gear;wasMoving=moving
  }
 }
}
