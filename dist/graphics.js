import {ports} from './routes.js'
import {detailTiles} from './terrain.js'
import {ocean,oceanSlopes} from './ocean.js'
import {groundShader} from './groundshader.js'
import * as T from './three.module.min.js'
export const levels=[
 ['Low',.72,0,0],['Balanced',1,1024,0],['High',1.35,2048,0],['Ultra RT',1.55,2048,1]
]
const shared=`
uniform float day,wet,tick,detail;
uniform vec3 lightDir,haze;
uniform sampler2D grainTex;
float n(vec2 p){return texture2D(grainTex,p/256.).r;}
float fb(vec2 q){
 float f=.52*n(q);q=mat2(1.62,1.23,-1.23,1.62)*q;
 f+=.27*n(q);f+=.14*n(q*2.03);f+=.07*n(q*4.13);return f;
}
vec3 air(vec3 d){
 float y=clamp(d.y,0.,1.);
 float a=max(dot(d,lightDir),0.);
 float dusk=4.*day*(1.-day);
 vec3 c=mix(haze,mix(vec3(.025,.06,.15),vec3(.055,.33,.66),day),pow(smoothstep(0.,.78,y),.44));
 c+=dusk*vec3(.76,.27,.065)*exp(-y*6.)*(.25+.75*a);
 c+=vec3(1.,.72,.43)*(pow(a,22.)*.27+pow(a,430.)*.63+1.4*smoothstep(.99980,.99993,a))*day;
 return mix(c,vec3(.59,.66,.71)*(.19+.81*day),wet*.72);
}`
const skyFS=shared+`
varying vec3 ray;
void main(){
 vec3 d=normalize(ray);
 vec3 c=air(d);
 if(d.y>.018){
   vec2 p=d.xz/(d.y+.03)*3.8+vec2(17.+tick*.018,41.);
   float f=fb(p);
   if(detail>0.)f+=.06*(fb(p*10.)-.5);
   float cloud=smoothstep(.50-wet*.18,.67-wet*.18,f)*smoothstep(.025,.16,d.y);
   float b=clamp(.74+2.6*(f-fb(p+lightDir.xz*.23))-.5*(f-.5),.32,1.);
   vec3 white=mix(vec3(.43,.53,.65),vec3(1.,.985,.94),b)*(.14+.86*day);
   white+=vec3(.3,.095,.015)*(1.-abs(day*2.-1.));
   c=mix(c,white,cloud);
   vec2 star=floor(d.xz/(.65+d.y)*880.);
   c+=step(.9985,fract(sin(dot(star,vec2(33.6,69.5)))*8435.9))*(1.-day)*(1.-cloud)*.74;
 }
 gl_FragColor=vec4(c,1.);
}`
const waterFS=shared+ocean
function texture(bytes,size){
 const tex=new T.DataTexture(bytes,size,size,T.RedFormat)
 tex.magFilter=tex.minFilter=T.LinearFilter;tex.needsUpdate=true;return tex
}
export function enhance({scene,renderer,sun,sea,sky,islands,plane,camera,groundHeight}){
 const grain=texture(Uint8Array.from({length:65536},()=>Math.random()*256),256)
 grain.wrapS=grain.wrapT=T.RepeatWrapping
 grain.generateMipmaps=true;grain.minFilter=T.LinearMipMapLinearFilter
 const size=1024,bytes=new Uint8Array(size*size)
 for(let j=0;j<size;j++)for(let i=0;i<size;i++){
   const h=groundHeight(((i+.5)/size-.5)*16000,((j+.5)/size-.5)*16000-1950)
   bytes[j*size+i]=Math.min(255,Math.round(Math.sqrt(Math.max(0,h+96)/2500)*255))
 }
 const u={waves:oceanSlopes(),grainTex:grain,relief:texture(bytes,size),day:1,wet:0,tick:0,traceOn:0,detail:1,lightDir:new T.Vector3(),haze:new T.Color(),regionCount:0,regions:ports.map(()=>new T.Vector4()),peaks:ports.map(p=>p.sy),orient:1,density:.0001}
 const uniforms=Object.fromEntries(Object.entries(u).map(([k,value])=>[k,{value}]))
 sky.material=new T.ShaderMaterial({side:T.BackSide,uniforms,vertexShader:'varying vec3 ray;void main(){ray=mat3(modelMatrix)*position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:skyFS})
 sea.material=new T.ShaderMaterial({uniforms,vertexShader:'varying vec3 pos;void main(){pos=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(pos,1.);}',fragmentShader:waterFS})
 scene.add(sun.target)
 Object.assign(sun.shadow.camera,{near:2,far:1400,left:-160,right:160,top:160,bottom:-160})
 sun.shadow.camera.updateProjectionMatrix();sun.shadow.normalBias=.13;sun.shadow.bias=-.00015
 renderer.shadowMap.type=T.PCFSoftShadowMap
 for(const g of islands)g.traverse(m=>{
  if(!m.isMesh)return
  m.receiveShadow=true;m.castShadow=!m.material.vertexColors||m.isInstancedMesh===true
  if(m.material.userData.terrain){
   const mat=m.material
   mat.onBeforeCompile=s=>{
    s.uniforms.grainTex=uniforms.grainTex
    s.vertexShader="varying vec3 spot; varying vec3 rockNormal;\n"+s.vertexShader.replace("#include <begin_vertex>","#include <begin_vertex>\ntransformed.y=position.y<0.?position.y/modelMatrix[1].y:position.y;spot=position;rockNormal=normal;")
    s.fragmentShader=groundShader+"\n"+s.fragmentShader.replace("#include <color_fragment>","#include <color_fragment>\ndiffuseColor.rgb*=cover(spot,rockNormal);")
   };mat.customProgramCacheKey=()=>"alpine2"
  }else if(m.material.color.getHex()===0x414955){
   const mat=m.material,terrain=mat.vertexColors
   mat.onBeforeCompile=s=>{
    s.uniforms.grainTex=uniforms.grainTex
    s.vertexShader='varying vec3 spot;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nspot=position;')
    s.fragmentShader='uniform sampler2D grainTex; varying vec3 spot;\n'+s.fragmentShader.replace('#include <color_fragment>',`
    #include <color_fragment>
    float patches=texture2D(grainTex,spot.xz*.00015).r;
    float fine=texture2D(grainTex,spot.xz*.028).r;
    float mid=texture2D(grainTex,spot.xz*.002).r;
    diffuseColor.rgb*=.49+.5*patches+.21*fine+.23*mid;
    `+(terrain?`diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.14,.135,.11),smoothstep(.33,.76,1.-abs(normalize(cross(dFdx(spot),dFdy(spot))).y))*.72);`:`
    float line=abs(abs(spot.x)-2.4);
    float marks=exp(-line*line*.42)*smoothstep(.22,.82,texture2D(grainTex,spot.xz*vec2(.076,.0005)).r);
    diffuseColor.rgb*=1.-.54*marks;`))
   }
   mat.customProgramCacheKey=()=>terrain?'ground':'asphalt'
  }
 })
 plane.traverse(m=>{if(m.isMesh){m.castShadow=m.receiveShadow=true;m.material.roughness=.32;m.material.metalness=.17;if(m.geometry.type==='SphereGeometry')m.material.flatShading=false}})
 let quality=1
 function configure(q,rt){
   quality=q;let [,ratio,res]=levels[q]
   uniforms.detail.value=q;uniforms.traceOn.value=rt?1:0
   renderer.shadowMap.enabled=sun.castShadow=!!res
   if(sun.shadow.mapSize.x!==res&&res){
    sun.shadow.map?.dispose();sun.shadow.map=null;sun.shadow.mapSize.set(res,res)
   }
   return ratio
 }
 function frame(w,t,dir){
  const l=uniforms.lightDir.value.set(-.95,Math.max(.055,Math.sin((w.hour-6)*Math.PI/12)),Math.sin((w.hour-12)*Math.PI/12)*dir).normalize()
  sun.target.position.copy(plane.position);sun.position.copy(plane.position).addScaledVector(l,650)
  uniforms.tick.value=t;uniforms.orient.value=dir
  uniforms.haze.value.copy(scene.fog.color).convertLinearToSRGB()
  uniforms.density.value=scene.fog.density
  // Water rays travel at most 9.1 km from a patch within 9 km of
  // the camera. Include the island radius plus a margin for the relief.
  let count=0
  for(const [i,island] of islands.entries()){
   const {x,z}=island.position
   const range=Math.hypot(x-camera.position.x,z-camera.position.z)
   if(range<31000){
    const {sx,sz,sy}=ports[i]
    uniforms.regions.value[count].set(x,z,1/sx,1/sz)
    uniforms.peaks.value[count++]=sy
   }
   island.visible=range<(quality===0?11500:15800)
   if(island.visible)detailTiles(island,camera,dir,quality)
  }
  uniforms.regionCount.value=count
 }
 return {configure,frame}
}
