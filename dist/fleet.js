import {dimensions} from './fleet/dimensions.js'
// Speeds and handling are tuned for short island sectors. Units are m, s, rad.
export const fleet=[
 {name:'Cessna 172 Skyhawk',wheelbase:1.94,axle:0.12,nose:2.8,type:'High-wing trainer',power:4,ref:34,rotate:28,cruise:46,roll:1.85,pitch:.84,eye:1.58,zoom:1},
 {name:'Meridian Twin',wheelbase:2.1,axle:0.12,nose:2.8,type:'Twin-engine touring',gearTime:4,power:4.65,ref:37,rotate:31,cruise:54,roll:1.68,pitch:.79,eye:1.58,zoom:1},
 {name:'Boeing 737-800',wheelbase:16.23,axle:2.8,nose:19,type:'Twinjet · Split winglets',power:5.2,ref:69,rotate:65,cruise:116,roll:.69,pitch:.41,eye:3.95,zoom:3.65,jet:true,gearTime:6},
 {name:'Airbus A320neo',wheelbase:16.23,axle:2.8,nose:18.3,type:'Twinjet · Sharklets',power:5.45,ref:67,rotate:63,cruise:112,roll:.73,pitch:.43,eye:4.05,zoom:3.5,jet:true,gearTime:6},
 {name:'Kestrel S-2',wheelbase:3.3,axle:0,nose:3.6,type:'Aerobatic sport plane',power:7,ref:33,rotate:27,cruise:71,roll:3.24,pitch:1.47,eye:1.4,zoom:.89},
 {name:'Airbus A380',wheelbase:32.6,axle:1.05,nose:36.7,type:'Four-engine double-decker',power:4.9,ref:73,rotate:70,cruise:123,roll:.54,pitch:.34,eye:6.6,zoom:7.25,jet:true,gearTime:8,deck:[0,.69,-33]}
]
export const knots=v=>Math.round(v*1.944)

// Retain profile indices 0–5 for pilots with existing saves.
function fit(id,asset,wheelbase,axle,deck,type){
 const a=fleet[id],d=dimensions[asset]
 Object.assign(a,d,{asset,wheelbase,axle,deck:[0,...deck],type,
  zoom:Math.max(d.span*.088,d.length*.094,.89)})
}
fit(0,'c172',1.64,.26,[.28,-.3],'Skyhawk · High wing')
fit(2,'b738',15.84,1.92,[1,-15.5],'737 Next Generation')
fit(3,'leap',12.52,1.57,[.65,-13.78],'CFM LEAP-1A')
fleet[3].name='Airbus A320neo · LEAP'
function add(name,asset,type,template,wb,axle,deck,rotate,ref,cruise,power,roll,pitch,time,options={}){
 const id=fleet.length
 fleet.push({...fleet[template],name,rotate,ref,cruise,power,roll,pitch,gearTime:time,...options})
 fit(id,asset,wb,axle,deck,type)
}
add('Airbus A320neo · PW','pratt','Pratt & Whitney PW1100G',3,12.52,1.57,[.65,-13.78],63,67,113,5.36,.73,.43,6)
add('Boeing 747-8i','b748','Intercontinental · Four engines',5,32,3,[2.55,-31.6],69,73,124,5.05,.56,.35,8)
add('Boeing 777-300ER','b77w','Long-range twinjet',5,30.71,2.2,[.79,-31.5],69,72,125,5.23,.6,.38,8)
add('Airbus A350-900','a359','Long-range twinjet',5,28.8,2.46,[.87,-28.3],68,71,126,5.16,.61,.37,7)
add('Boeing 787-9','b789','Dreamliner',5,25.97,2.13,[.8,-26.57],67,70,124,5.33,.64,.4,7)
add('Airbus A330-300','a333','Wide-body twinjet',5,24.54,2.34,[1.09,-26.7],68,71,119,5.15,.63,.4,7)
add('ATR 72-600','atr','Regional turboprop',1,10.97,1.27,[.61,-9.6],52,57,88,4.95,1.04,.54,5)
add('DHC-6 Twin Otter','otter','Island transport',0,3.33,.49,[.67,-3.18],34,38,59,4.68,1.49,.71,0)
add('Gulfstream G650','g650','Business jet',2,13.36,2.42,[.57,-11.34],59,63,119,5.95,.88,.48,5,{remote:true})
add('Airbus A380 · Emirates','emirates','Double deck · Recreated finish',5,30.72,1.84,[.82,-30],70,73,123,4.9,.54,.34,8)
add('F-16 Fighting Falcon','f16','Single-engine sport flight',2,3.87,1.34,[.85,-3.7],63,68,143,9.3,3.1,1.31,4,{remote:true,agile:true})
add('Extra 330SC','extra','Competition aerobatics',4,2.5,0,[.65,.68],28,34,74,7.7,3.45,1.56,0)
add('Concorde','sst','Delta wing · Four engines',5,17.5,4.36,[1.25,-24.9],76,79,140,6.05,.71,.48,7,{remote:true})

add('Airbus A320neo · Airbus','neo','Factory demonstrator',3,12.52,1.57,[.65,-13.78],63,67,112,5.45,.73,.43,6)
add('Airbus A350 · Qatar','qatar','Qatar Airways',9,28.8,2.46,[.87,-28.3],68,71,126,5.16,.61,.37,7)
