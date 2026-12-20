import {fleet,knots} from './fleet.js'
import {ports,plan} from './routes.js'
export const missions=[
 ['First arrival','Nova Bay · Clear · Land with clearance',1,1,'Clear',13,0],
 ['Dawn delivery','Vela to Nova Bay · Score 65+',0,1,'Clear',6.3,65],
 ['Island express','Nova Bay to Koralis · Changing weather · 70+',1,2,'Auto',15,70],
 ['Rain crossing','Koralis to Vela · Rain · 70+',2,0,'Rain',11,70],
 ['Night mail','Vela to Koralis · Night · 75+',0,2,'Clear',23,75],
 ['Checkride','Nova Bay to Vela · Mist · Manual only · 75+',1,0,'Mist',9,75],
 ['Glide home','Koralis · Engine out · Manual only · 60+',2,2,'Clear',16,60]
]
export const aircraft=fleet.map(a=>a.name)
const prefix='aervelys1.'
export function load(key,init){
 try{
  let raw=localStorage.getItem(prefix+key)
  if(raw==null){
   // Recover older profiles on the same origin without deleting the original.
   raw=localStorage.getItem('aeris1.'+key)
   if(raw!=null){
    const value=JSON.parse(raw)
    save(key,value)
    return value??init
   }
  }
  return JSON.parse(raw)??init
 }catch{return init}
}
export function save(key,value){
 try{localStorage.setItem(prefix+key,JSON.stringify(value));return true}catch{return false}
}
export function pilot(name){return {name,xp:0,completed:[],history:[],model:0,tint:'#ea481d',flights:0}}
export function rank(xp){return xp>=1200?'Captain':xp>=600?'First officer':xp>=200?'Private pilot':'Student pilot'}
export function missionPlan(i){
 const [, ,a,b,weather,hour]=missions[i]
 return [plan(a,b),weather,hour,false,a===b,i]
}
export function record(user,flight){
 const {touch,route,seconds,mission,assisted,authorized,result,stopped}=flight
 const atc=authorized&&stopped
 const points=touch?[
  touch.hard?0:Math.round(35*Math.max(0,1-Math.max(0,-touch.sink-.8)/3.3)),
  Math.round(25*Math.max(0,1-Math.abs(touch.x)/24)),
  Math.round(20*Math.max(0,1-Math.abs(touch.speed-knots(fleet[user.model].ref))/27)),
  authorized?20:0]:[0,0,0,0]
 const score=points.reduce((a,b)=>a+b,0)
 const passed=mission>=0&&atc&&score>=missions[mission][6]&&!(mission>=5&&assisted)
 const first=passed&&!user.completed.includes(mission)
 const xp=(atc?Math.round(score*(assisted?.65:1)):0)+(first?100:0)
 if(first)user.completed.push(mission)
 user.xp+=xp;user.flights++
 const entry={date:new Date().toLocaleDateString(),route:route.length?ports[route.from].code+' → '+ports[route.to].code:ports[route.to].code+' · Local',aircraft:aircraft[user.model],seconds:Math.round(seconds),result,points,score,xp,assisted,passed,mission,touch,incident:flight.incident}
 user.history.unshift(entry);user.history.length=Math.min(100,user.history.length)
 return entry
}
