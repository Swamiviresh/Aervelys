// Match successive waveform overlaps so a pace change preserves vocal pitch.
// The original mono cues have a short silent guard at both ends.
export function paced(ctx,buffer,start,length,speed){
 const rate=buffer.sampleRate
 const from=Math.round(rate*start)
 const src=buffer.getChannelData(0).subarray(from,from+Math.round(length*rate))
 const result=ctx.createBuffer(1,Math.round(src.length/speed),rate)
 const dest=result.getChannelData(0)
 const hop=Math.round(rate*.024),cross=Math.round(rate*.012),radius=Math.round(rate*.007)
 const stride=Math.max(1,Math.round(rate/10000))
 for(let i=0;i<dest.length;i+=hop){
  const center=Math.round(i*speed)
  let match=center,best=-2
  if(i&&i+cross<=dest.length&&center+radius+cross<src.length){
   for(let pos=center-radius;pos<=center+radius;pos+=stride){
    let dot=0,power=1e-10
    for(let j=0;j<cross;j+=stride){
     const x=dest[i+j],y=src[pos+j]
     dot+=x*y
     power+=x*x+y*y
    }
    const score=2*dot/power-.04*Math.abs(pos-center)/radius
    if(score>best){match=pos;best=score}
   }
  }
  const count=Math.min(hop+cross,src.length-match,dest.length-i)
  for(let j=0;j<count;j++){
   const mix=i&&j<cross?j/cross:1
   dest[i+j]+=(src[match+j]-dest[i+j])*mix
  }
 }
 return result
}
