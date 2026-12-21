import {lessons} from './tutorial.js'
import {analysis} from './debrief.js'
import {voiceSettings,stopPreview} from './radio.js'
import {fleet,knots} from './fleet.js'
import {plan} from './routes.js'
import {missions,aircraft,pilot,rank,load,save,missionPlan,record} from './career.js'
import {levels} from './graphics.js'
const $=s=>document.getElementById(s)
const time=s=>Math.floor(s/60)+':'+String(s%60).padStart(2,'0')
export function lobby({start,teach,trafficLog,paint,quality,reset}){
 const home=$('home'),sheet=$('sheet')
 const state=load('pilots',{list:[{...pilot('Pilot 01'),model:5}],active:0})
 let background=load('background',true)
 const graphics=load('graphics',{q:1,rt:false,fps:false})
 const user=()=>state.list[state.active]
 function persist(){if(!save('pilots',state))$('storageNote').textContent='Storage unavailable · Session only'}
 function apply(){
  quality(graphics.q,graphics.rt)
  $('fps').hidden=!graphics.fps
  if($('gfxLabel'))$('gfxLabel').textContent=levels[graphics.q][0]+(graphics.rt&&graphics.q!==3?' + RT':!graphics.rt&&graphics.q===3?' · RT off':'')
 }
 function refresh(){
  const u=user()
  $('pilotName').textContent=u.name
  $('rank').textContent=rank(u.xp)+' · '+u.xp+' XP'
  $('model').textContent=aircraft[u.model]
  $('progress').textContent=(u.lessons?.length||0)+' / '+lessons.length
  paint(u.model,u.tint)
 }
 function open(title,html){
  stopPreview()
  $('sheetTitle').textContent=title;$('content').innerHTML=html
  $('backSheet').hidden=title==='Menu'
  sheet.scrollTop=0
  if(!sheet.open)sheet.showModal()
  $('closeSheet').focus?.({preventScroll:true})
 }
 function settings(){
  open('Graphics',`<p>Changes apply immediately.</p><div class="choices">`+levels.map(([name,ratio,res],i)=>`<button id="level${i}" aria-pressed="${graphics.q===i}"><span>${name}</span><small>${ratio}× · ${res?res+' px shadows':'No shadows'}</small></button>`).join('')+`</div>
  <label class=line>Ray-traced ocean reflections<input type=checkbox id=rt></label>
  <p>Traces reflections against the island terrain. Switch off for smoother flight.</p>
  <label class=line>Frame rate counter<input type=checkbox id=counter></label>
  <button id=done class=primary>Done</button>`)
  levels.forEach((l,i)=>$('level'+i).onclick=()=>{graphics.q=i;graphics.rt=!!l[3];apply();save('graphics',graphics);settings()})
  for(const [id,k] of [['rt','rt'],['counter','fps']]){
    $(id).checked=graphics[k];$(id).onchange=()=>{graphics[k]=$(id).checked;apply();save('graphics',graphics)}
  }
  $('done').onclick=()=>sheet.close()
 }
 function profiles(){
  open('Pilot profiles',`<p>Progress is saved in this browser. Select a pilot or create another.</p><div id=pilotList></div><form id=newPilot><input id=nickname placeholder="Pilot name" maxlength=24 required><button class=primary>Create pilot</button></form>`)
  state.list.forEach((p,i)=>{
   let b=document.createElement('button');b.textContent=(i===state.active?'✓  ':'')+p.name+' · '+p.xp+' XP'
   b.onclick=()=>{state.active=i;persist();refresh();sheet.close()};$('pilotList').append(b)
  })
  $('newPilot').onsubmit=e=>{e.preventDefault();let n=$('nickname').value.trim();if(!n)return;state.active=state.list.push(pilot(n))-1;persist();refresh();sheet.close()}
 }
 function hangar(){
  const offset=sheet.scrollTop
  let u=user()
  const custom=!['f16','qatar','neo','g650','emirates','atr'].includes(fleet[u.model].asset)
  open('Hangar',`<p>${fleet.length} aircraft and variants · Select a model to preview it.</p>`+aircraft.map((a,i)=>`<button id="air${i}" aria-pressed="${u.model===i}"><span>${a}<small>${fleet[i].type} · ${fleet[i].gearTime?'Retractable':'Fixed'} gear · ${knots(fleet[i].cruise)} kt</small></span></button>`).join('')+`<div class=swatches style="display:${custom?'flex':'none'}">`+['#ea481d','#1464bd','#079e79','#efb330','#201e28'].map((col,i)=>`<button title="${['Vermilion','Ocean','Jade','Gold','Graphite'][i]}" id="color${i}" style="background:${col}">${u.tint===col?'✓':''}</button>`).join('')+`</div><button id=returnHangar class=primary>Use aircraft</button><details><summary>Model credits</summary><p>ATR 72-600 by <a href='https://sketchfab.com/3d-models/atr-72-600-1e1a7186f7444d288675262fcee44744' target='_blank' rel='noopener'>Oyan3D</a> and Extra 330SC by <a href='https://sketchfab.com/3d-models/extra-330sc-aerobatic-aircraft-bf7133064c934c3fa38834f22dbdbf96' target='_blank' rel='noopener'>PODSHOOT</a>. Both are <a href='https://creativecommons.org/licenses/by/4.0/' target='_blank' rel='noopener'>CC BY 4.0</a>. Adaptations include scale, geometry optimisation, animation and materials.</p><p>A320neo demonstrator by <a href="https://sketchfab.com/3d-models/a320neo-b14863d4091e41e6abe25832a0af3b00">pranav27</a> and Qatar A350 by <a href="https://sketchfab.com/3d-models/airbus-a350-cfa2836ead8c4278a199a7d34a87f02e">jhag</a> · <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>. Scale, gear and material changes.</p><p><a href="https://sketchfab.com/3d-models/f-16-fighting-falcon-fighter-jet-free-f0b00989e5634764848ef2c235c64db5">F-16 Fighting Falcon</a> by bohmerang. The adapted model, with optimised textures, scale and animated gear, is shared under <a href="https://creativecommons.org/licenses/by-nc-sa/4.0/">CC BY-NC-SA 4.0</a>.</p><p>The remaining models use the supplied aircraft files, including Open Skies and Zuujis meshes, or the original AERVELYS models. Missing finishes and some assemblies were recreated.</p></details>`)
  aircraft.forEach((_,i)=>$('air'+i).onclick=()=>{u.model=i;persist();refresh();hangar()})
  ;['#ea481d','#1464bd','#079e79','#efb330','#201e28'].forEach((c,i)=>$('color'+i).onclick=()=>{u.tint=c;persist();refresh();hangar()})
  $('returnHangar').onclick=()=>sheet.close()
  if(offset)sheet.scrollTop=offset
 }
 function completeLesson(id){
  const u=user()
  u.lessons??=[]
  if(!u.lessons.includes(id)){u.lessons.push(id);persist()}
  $('progress').textContent=u.lessons.length+' / '+lessons.length
 }
 function tutorials(){
  const seen=user().lessons??[],next=lessons.findIndex((_,i)=>!seen.includes(i))
  open('Tutorials','<button id=resumeCourse class=primary>'+(next<0?'Replay course':next?'Continue · '+lessons[next][0]:'Start training')+'</button>'+
   lessons.map(([name,info],i)=>'<button class=assignment id=lesson'+i+'><b>'+(seen.includes(i)?'✓':i+1)+'</b><span>'+name+'<small>'+info+'</small></span></button>').join('')+
   '<button id=challenges>Flight challenges · Earn XP</button><details><summary>Flight handbook &amp; controller</summary>'+$('guide').innerHTML+'</details>')
  const launch=i=>()=>{sheet.close();teach(i)}
  $('resumeCourse').onclick=launch(Math.max(0,next))
  lessons.forEach((_,i)=>$('lesson'+i).onclick=launch(i))
  $('challenges').onclick=challenges
 }
 function challenges(){
  const u=user()
  open('Flight challenges',`<p>${rank(u.xp)} · ${u.xp} XP. Complete each assignment with ATC clearance to unlock the next.</p>`+missions.map(([name,info],i)=>`<button class=assignment id="mission${i}" ${i&&!u.completed.includes(i-1)?'disabled':''}><b>${u.completed.includes(i)?'✓':'0'+(i+1)}</b><span>${name}<small>${info}</small></span></button>`).join(''))
  missions.forEach((_,i)=>$('mission'+i).onclick=()=>{sheet.close();start(...missionPlan(i))})
 }
 function log(){
  const u=user()
  open('Flight log',`<p>${u.flights} ${u.flights===1?'flight':'flights'} · ${rank(u.xp)} · ${u.xp} XP</p>`+(u.history.map(e=>`<article><div class=line><b>${e.route}</b><strong>${e.score}/100</strong></div>${e.result} · ${time(e.seconds)} · +${e.xp} XP<small>${e.date} · ${e.aircraft} · ${e.assisted?'Assisted':'Manual'}</small>${analysis(e,true)}</article>`).join('')||'<p>Finish your first flight to see the results here.</p>'))
 }
 function finish(f,training=false){
   const e=record(training?structuredClone(user()):user(),f);if(!training){persist();refresh()}else e.xp=0
   $('report').innerHTML=`<div class=line><b>${e.route} · ${time(e.seconds)}</b><strong>${e.score}/100</strong></div>
   ${analysis(e)}
   <p>${e.mission>=0?(e.passed?'Mission complete':'Mission incomplete')+' · ':''}${e.assisted?'Assisted':'Manual'} · +${e.xp} XP</p>`
 }
 function controls(){open('Controls',$('guide').innerHTML)}
 function drawer(){
  const flying=home.hidden
  const navigation=flying?
   [['resume','Resume flight','Esc'],['dispatch','Traffic & ATC',''],['ap','Autopilot','R'],['audio','Engine & radio sound',''],['voice','ATC radio',''],['lights','Exterior lights','L'],['switch','Change camera','C'],['camera','Free camera','V'],['gear','Landing gear','G'],['controls','Controls',''],['plan','Flight plan','P'],['settings','Graphics','Shift G'],['main','Main menu','']]:
   [['plan','Plan a flight','P'],['planes','Hangar',''],['jobs','Tutorials',''],['history','Flight log',''],['pilot','Pilot profiles',''],['voice','ATC radio',''],['settings','Graphics','Shift G'],['controls','Controls','']]
  const links=navigation.map(([key,title,shortcut])=>'<button class=menuItem id="nav'+key+'"><span>'+title+'</span><small>'+(shortcut||'')+'</small></button>').join('')
  open('Menu','<label class="line backgroundChoice">Run in background<input type="checkbox" id="backgroundFlight"></label>'+
   '<small class="backgroundNote">Keep this tab open to continue flying while you switch apps. Press Esc in flight to pause.</small>'+
   '<small class=sectionLabel>ASTERIA ISLANDS</small>'+links+'<p id=gfxLabel></p>')
  const toggle=$('backgroundFlight')
  toggle.checked=background
  toggle.onchange=()=>{background=toggle.checked;save('background',background)}
  apply()
  const closeThen=id=>()=>{sheet.close();$(id).click()}
  const pages={dispatch:()=>open('Traffic & ATC',trafficLog()),voice:()=>voiceSettings(open),lights:closeThen('lights'),settings,planes:hangar,jobs:tutorials,history:log,pilot:profiles,plan:closeThen('routeButton'),resume:()=>sheet.close(),controls,camera:closeThen('exitFree'),gear:closeThen('gear'),switch:closeThen('view'),audio:closeThen('sound'),ap:closeThen('autoPilot'),main:closeThen('toHome')}
  for(const [key] of navigation)$('nav'+key).onclick=pages[key]
 }
 sheet.addEventListener?.('close',stopPreview)
 $('closeSheet').onclick=()=>sheet.close()
 $('backSheet').onclick=drawer
 $('hamburger').onclick=$('inMenu').onclick=drawer
 $('pauseGraphics').onclick=settings
 for(const id of ['sheet','planner','menu'])$(id).addEventListener?.('click',e=>{
  if(e.target===$(id)&&e.clientX>$(id).getBoundingClientRect().right&&id!=='menu')$(id).close()
 })
 const cycle=d=>()=>{const u=user();u.model=(u.model+d+fleet.length)%fleet.length;persist();refresh()}
 $('prevAir').onclick=cycle(-1);$('nextAir').onclick=cycle(1)
 $('stunts').onclick=()=>start({...plan(1,1),stunt:true},'Clear',15,false,true)
 $('profile').onclick=profiles;$('hangar').onclick=hangar;$('tutorials').onclick=tutorials;$('log').onclick=log
 $('quick').onclick=()=>start(...missionPlan(0).slice(0,5))
 $('free').onclick=()=>$('routeButton').click()
 $('toHome').onclick=()=>{reset();home.hidden=false;document.body.classList.add('lounge');refresh()}
 refresh();apply()
 return {completeLesson,tutorials,finish,settings,drawer,controls,user,leave(){home.hidden=true;document.body.classList.remove('lounge')},get background(){return background},get home(){return !home.hidden},get paused(){return sheet.open||!home.hidden}}
}
