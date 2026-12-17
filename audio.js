import {random} from './sim.js'
export function engineAudio(){
 let ctx,volume,voices,noise,rumble,clatter,enabled=true
 function unlock(){
 if(!enabled)return
 if(ctx){if(ctx.state!=='running')ctx.resume();return}
 ctx=new AudioContext()
 const gain=(n,dest)=>{const a=ctx.createGain();a.gain.value=n;a.connect(dest);return a}
 const compressor=ctx.createDynamicsCompressor();compressor.connect(ctx.destination)
 volume=gain(.44,compressor)
 const filter=ctx.createBiquadFilter();filter.frequency.value=290;filter.connect(volume)
 voices=[1,2,3,4,6,9].map((k,i)=>{
 const osc=ctx.createOscillator();osc.frequency.value=34*k;osc.type=i<2?'triangle':'sine'
 osc.connect(gain([.31,.2,.125,.11,.07,.07][i],filter));osc.start();return osc
 })
 const rng=random(),buffer=ctx.createBuffer(1,ctx.sampleRate*3,ctx.sampleRate),data=buffer.getChannelData(0)
 for(let i=0;i<data.length;i++)data[i]=rng()*2-1
 function band(hz,amp){
 const src=ctx.createBufferSource(),node=ctx.createBiquadFilter()
 src.buffer=buffer;src.loop=true;node.type='bandpass';node.frequency.value=hz;node.Q.value=.7
 src.connect(node);node.connect(amp);src.start()
 }
 noise=gain(.01,volume);rumble=gain(.2,volume);clatter=gain(.01,volume)
 band(160,rumble);band(1430,noise);band(800,clatter);band(390,gain(.047,volume))
 }
 let lastGear=1
 function update(sim,paused){
 if(!ctx)return
 const t=ctx.currentTime,rate=sim.rpm/20,load=sim.engine,speed=Math.abs(sim.speed)
 volume.gain.setTargetAtTime(enabled&&!paused?.45:0,t,.06)
 voices.forEach((v,i)=>v.frequency.setTargetAtTime(rate*[1,2.01,2.996,4,6.01,8.97][i]*(1+.008*Math.sin(t*21)),t,.048))
 rumble.gain.setTargetAtTime(.32+.45*load,t,.08)
 noise.gain.setTargetAtTime(.017+speed*.01,t,.06)
 if(lastGear!==sim.gear){lastGear=sim.gear;clatter.gain.setValueAtTime(.56,t)}
 clatter.gain.setTargetAtTime(Math.min(.27,speed*.08)*(.6+.4*Math.sin(sim.travel[0]*41)),t,.022)
 }
 return {unlock,update,toggle(){enabled=!enabled;if(enabled)unlock();else if(volume)volume.gain.value=0;return enabled}}
}
