// node tools/import-fleet.mjs <directory containing the original uploads>
// Builds a small, independently loadable package for each aircraft.
import {read,bounds,filenames} from './geometry.mjs'
import {gzipSync} from 'node:zlib'
import {writeFileSync,mkdirSync} from 'node:fs'
import {BufferGeometry,Float32BufferAttribute} from '../dist/three.module.min.js'
const root=process.argv[2],out='dist/fleet'
mkdirSync(out,{recursive:true})
// Source groups, longitudinal reference, body centre height, distance to wheels.
const models={
 c172:[[5],.27,0,1.37],b738:[[1],.5,0,3.25],
 leap:[[2,3],-2.7,0,4.39],pratt:[[2,4],-2.7,0,4.39],
 b748:[[6],3,1.1,6.45],b77w:[[8],4.2,0,5.75],a359:[[9],31,1.4,6.3],
 b789:[[10],0,1.4,5.56],a333:[[11],3.5,.25,5.81],
 otter:[[12],-.38,.22,2],g650:[[13],.75,0,3.25],
 emirates:[[14,16,15],41,6.32,6.34],f16:[[17],0,0,2.3],sst:[[18],1,.25,4.33],
 atr:[[20],-3.57,.42,2.01],extra:[[21],-.05,0,1.34]
}
const colors={white:'f4f7fa',alloy:'a8b5bf',dark:'263240',rubber:'242630',glass:'19354a',flap:'ccd6de',metal:'61707e',accent:'ffffff',side:'ffffff',wing:'d6dfe4',navy:'17364f',fin:'ffffff',silver:'dae4ed',graphite:'364352'}
function classify(p){
 const n=p.name.toLowerCase(),f=p.file
 const is=r=>r.test(n)
 if(is(/hotspot|tiedown|placards|static-elements|^uld|^rat$|^ratspinner|interior|\.spot|\.flare|^wing-light|logo-light|^fuselage_in|cabinlighting|windows-bright|prop\.disk|cowlplugs|propeller\.fast|fanspinning|^flare|floatfairing|bluntnose|^seatmount|^sun_and|blocker|^strobe|flash|wingtipfence|flame|reheat|^wheelwell|^navlights|^shadow|^hullinside|^spoileractuator|^wingtext|^lightwing|^navglass/))return
 // Remove billboard quads that depend on additive textures in the source viewer.
 if(f===5&&is(/^(beaconoffx|landinglight|taxilight)$/))return
 if(f===12&&is(/lndlight|float\.fairing/))return
 if(f===9&&is(/^fan2_eng/))return
 if(f===21&&is(/pilote|siege/))return
 if(f===8&&is(/^[lr]brake|^rlight/))return ['fixed','wing']
 // Concorde's "Wheel" is a 40 m static bay liner shared by all legs.
 if(f===18&&n==='wheel')return ['fixed','wing']
 if(f===18&&is(/^tailram|^tailstrut|^tailwheel|^littledoor|^taildoorfront/))return ['tailGear',is(/wheel/)?'rubber':'alloy']
 if(f===10&&is(/kflap/))return ['fixed','wing']
 if(f===8&&is(/^windowfus|^taxil-on|^wheaters/))return
 const {mid:[x,y,z],size:[w,h,d]}=bounds(p.pos)
 const floatSide=x<0?'L':'R'
 let gear=is(/^gear~|nlg|mlg|^frt|tyre|wheel(?!well)|gear(?!bay)|strut|steercyl|^sidestay|^scissor|axle|^nosearm|scissor|^lgdoor|^hub|damper|lbrace|lockbrace|geardoor|^.{1}brake|^.{1}.[s]upport|^.{1}truck|^.{1}main|^.{1}actuating|^[lr]piston|^fram$|^fhub|^tailram|^tailstrut|^tailwheel|^linklower|^linkupper|^collar|^fdoor|^lfdoor|^rfdoor|^llight|^rlight|^lowerlink|^toplink|^bottomlink/)
 if(f===12||f===6||f===16)gear=false
 if(f===14&&Math.abs(x)>10)gear=false
 if(f===20)gear=is(/^cylinder\.02[0-3]|^circle\.027|^cube\.027/)
 if(f===14&&is(/bgdoor|wgdoor|^ng[lr]h/))gear=true
 if(f===9&&is(/\.main\.door|\.arm/))gear=true
 if(f===10&&is(/^..(f|ib|ob|nose)door/))gear=true
 if(f===18&&is(/^of|^o[lr]|^littledoor/))gear=true
 if(gear)return ['legs',is(/tyre|wheel(?!strut|brake)|~roda|~#212327/)?'rubber':is(/door/)?'silver':'alloy']
 if(f===21){
  if(is(/^pale/))return ['spin','dark']
  if(is(/~vitre/))return ['fixed','glass']
  if(is(/~roue/))return ['fixed','rubber']
  if(is(/~metal/))return ['fixed','metal']
  return [is(/aileron/)?'ail'+floatSide:is(/profondeur/)?'elev':'fixed',is(/~peinture/)?'white':is(/bleu|aile_plactic/)?'navy':'accent']
 }
 if(f===20){
  if(is(/^cylinder.024/))return ['props',p.color]
  return ['fixed',p.tex!=null?'tex'+p.tex:p.color]
 }
 if(p.color)return [is(/wing_control/)?'bank':is(/stabilator_control/)?'elev':'fixed',p.material===1&&f!==17?'accent':p.color]
 if(is(/^(l|r)prop\.[123]/))return ['spin'+floatSide,'graphite']
 if(is(/^propeller$/))return ['spin','graphite']
 if(is(/^fancowl/))return ['fixed','white']
 if(is(/^(fan|[lr]fan|blades_)/))return ['spin'+p.name,'graphite']
 if(is(/window(?!frame)|glass|^glas|windsh|^screen|^cabin$|^front_|^side$|^poly$|^cockpitshell/))return ['fixed','glass']
 if(is(/flap(?!mechanism|_compart)|aileron|ailaron|elevator/)&&!is(/apu|support|fairing/)){
  const id=is(/elevator/)?'elev':is(/aileron|ailaron/)?'ail'+floatSide:'flap'+floatSide
  return [id,'flap']
 }
 if(is(/stabilizer|hstab|wing|spoiler|slat|fairing|leading|trailing|^ftf|^cylinder/))return ['fixed',is(/winglet|^tip/)?'accent':'wing']
 if(is(/chrome|rim|intake|antenna|wiper|slat|stainless|pitot|actuator/))return ['fixed','alloy']
 if(is(/^fin$|vertstab|^tail$|^vstab|rudder|sharklet/))return ['fixed','fin']
 if(is(/exhaust|^back|^engineintake|^cone_eng|nozzle|\.inner|radiator|hole|noz|bypass/))return ['fixed','dark']
 if(is(/engines|nacelle|turbofan|^cowl|^engine(leap|pw)|^fancowl|engreverser|spinner|engine\.cowl/))return ['fixed','accent']
 if(is(/^fuselage|^hull$|^cargo|^nosecone|^door|^nose_|^longnose|^lfdoor|^rfdoor|^rrdoor|^lrdoor|^leftdoor|^rightdoor/))return ['fixed','side']
 return ['fixed','white']
}
const manifest={}
for(const [id,[sources,center,axis,eye]] of Object.entries(models)){
 const batches=new Map(),files=[],images={},rotors={},credits=[]
 const local=([x,y,z],f)=>{
  if(f===20)return [-(x+16.41)*4.875,(y-axis)*4.875,(center-z)*4.875]
  if(f===21)return [-x*.758,y*.8,(-z-center)*.8]
  if([1,13,17].includes(f))return [x,y-axis,z-center]
  return [-z,y-axis,x-center]
 }
 for(const f of sources){
  const input=read(f,root)
  if(input.credit)credits.push(input.credit)
  const placements=f===16?[[32.55,5.02,0]]:f===15?[[28,2.95,13],[28,2.95,-13],[36,3.95,25.3],[36,3.95,-25.3]]:[[0,0,0]]
  for(const shift of placements)for(const original of input){
   const p={...original,pos:original.pos.map(v=>local(v.map((x,i)=>x+shift[i]),f))}
   const result=classify(p)
   if(!result)continue
   const [motion,mat]=result
   if(p.image&&!images[mat]){
    images[mat]=id+'-'+p.tex+(p.image[0]===137?'.png':'.jpg')
    writeFileSync(out+'/'+images[mat],p.image)
   }
   for(const triangle of p.tri){
    const [a,b,c]=triangle.map(j=>p.pos[j])
    if(!a||!b||!c)throw Error('Invalid mesh '+p.name)
    const x=(a[0]+b[0]+c[0])/3,z=(a[2]+b[2]+c[2])/3
    let group=motion
    if(motion==='legs')group=z<-(id==='c172'?.6:id==='emirates'?14:1.35)?'nose':x<0?'mainL':'mainR'
    if(motion==='props')group=x<0?'spinL':'spinR'
    if(motion==='bank')group=x<0?'ailL':'ailR'
    // Independent hinges for separate inboard/outboard panels on swept wings.
    if(/^(flap|ail|elev)/.test(group)){
     const side=x<0?'L':'R'
     group=group.replace(/[LR]$/,'')+side+':'+p.name
    }
    const material=mat==='side'?'side'+(x<0?'L':'R'):mat
    const key=group+':'+material
    if(!batches.has(key))batches.set(key,{group,material,pos:[],uv:[],ix:[],lookup:new Map()})
    const batch=batches.get(key),ids=[]
    for(const i of triangle){
     const v=p.pos[i],uv=p.image?p.uv[i]:null
     const cell=f===21?.021:.00025
     const hash=v.map(u=>Math.round(u/cell)).join(',')+(uv?'|'+uv.join(','):'')
     if(!batch.lookup.has(hash)){
      batch.lookup.set(hash,batch.pos.length)
      batch.pos.push(v)
      if(uv)batch.uv.push(...uv)
     }
     ids.push(batch.lookup.get(hash))
    }
    if(new Set(ids).size===3)batch.ix.push(...ids)
   }
  }
  files.push(filenames[f])
 }
 const all=[],chunks=[],data=[]
 let triangles=0
 for(const b of batches.values()){
  if(!b.ix.length)continue
  const geo=new BufferGeometry()
  geo.setAttribute('position',new Float32BufferAttribute(b.pos.flat(),3));geo.setIndex(b.ix);geo.computeVertexNormals()
  const n=b.pos.length,norm=geo.attributes.normal.array
  const bytes=Buffer.alloc(n*9)
  for(let i=0;i<n;i++)for(let j=0;j<3;j++){
   bytes.writeInt16LE(Math.round(b.pos[i][j]*640),i*9+j*2)
   bytes.writeInt8(Math.round(norm[i*3+j]*127),i*9+6+j)
  }
  const Index=n>65535?Uint32Array:Uint16Array
  data.push(bytes,Buffer.from(new Index(b.ix).buffer))
  if(b.uv.length)data.push(Buffer.from(new Float32Array(b.uv).buffer))
  triangles+=b.ix.length/3
  chunks.push({group:b.group,mat:b.material,color:colors[b.material]||b.material,n,count:b.ix.length,uv:!!b.uv.length})
  all.push(...(n<50000?b.pos:[]))
  if(n>=50000)for(const v of b.pos)all.push(v)
 }
 const box=bounds(all),[span,height,length]=box.size
 const tips=bounds(all.filter(p=>p[0]>=box.hi[0]-span*.008))
 const round=x=>Number(x.toFixed(3))
 const meta={chunks,images,files,credits}
 const header=Buffer.from(JSON.stringify(meta)),size=Buffer.alloc(4);size.writeUInt32LE(header.length)
 const compressed=gzipSync(Buffer.concat([size,header,...data]),{level:9})
 writeFileSync(out+'/'+id+'.bin',compressed)
 manifest[id]={eye,nose:round(-box.lo[2]),span:round(span),length:round(length),tip:[box.hi[0],tips.mid[1],tips.mid[2]].map(round),tail:round(box.hi[2]),height:round(box.hi[1])}
 console.log(id,Math.round(compressed.length/1024)+'k',triangles,[span,box.lo[1],box.hi[1],box.lo[2],box.hi[2]].map(round).join(' '),manifest[id].tip.join(','))
 if(credits.length)console.log(credits)
}
writeFileSync(out+'/dimensions.js','export const dimensions='+JSON.stringify(manifest,null,1)+'\n')
