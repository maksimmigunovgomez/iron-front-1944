import * as T from 'three'
import {Drive,ready,height,dt,clamp} from './sim.js'
import {tiger} from './tiger.js'
import {alps} from './alps.js'
import {controls} from './controls.js'
async function start(){
 await ready
 const sim=new Drive(),scene=new T.Scene(),camera=new T.PerspectiveCamera(46,1,.12,1330)
 const renderer=new T.WebGLRenderer({antialias:false,powerPreference:'high-performance'})
 document.body.prepend(renderer.domElement)
 renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.03
 renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap
 const tank=tiger(sim);scene.add(tank.root)
 const env=await alps(scene,sim)
 const pad=controls(sim),stats=window.telemetry={frames:0,fps:0,ms:0,scale:1}
 let ratio=Math.min(devicePixelRatio,1.35,Math.sqrt(1650000/(innerWidth*innerHeight)))
 function resize(){
 camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix()
 renderer.setPixelRatio(ratio);renderer.setSize(innerWidth,innerHeight)
 stats.scale=ratio
 }
pad.setRatio=value=>{ratio=value;resize();env.pines.castShadow=true;env.grassMesh.count=env.grassMesh.instanceMatrix.count}
 onresize=resize;resize()
 for(let i=0;i<90;i++)sim.step(0,0,true)
 let previous=0,acc=0,mark=0,n=0,elapsed=0
 const position=new T.Vector3(),offset=new T.Vector3(),focus=new T.Vector3(),heading=new T.Vector3()
 function frame(time){
 const real=previous?(time-previous)*.001:0;previous=time
 const delta=Math.min(real,.1667)
 if(!pad.paused){
 acc+=delta;elapsed+=delta
 while(acc>=dt){sim.step(pad.gas,pad.steer,pad.brake);acc-=dt}
 const b=sim.body
 position.lerpVectors(sim.prev,b.translation(),acc/dt)
 tank.root.position.copy(position)
 tank.root.quaternion.copy(sim.rot).slerp(new T.Quaternion().copy(b.rotation()),acc/dt)
 tank.update()
 heading.set(0,0,1).applyQuaternion(tank.root.quaternion)
 let yaw=Math.atan2(heading.x,heading.z)
 if(Math.abs(sim.speed)>.5&&!pad.looking)pad.angle*=Math.exp(-delta*.85)
 const angle=yaw+pad.angle
 offset.set(Math.sin(angle),Math.tan(pad.pitch),Math.cos(angle)).multiplyScalar(pad.zoom)
 focus.copy(position);focus.y+=.86
 camera.position.copy(focus).add(offset)
 camera.position.y=Math.max(camera.position.y,height(camera.position.x,camera.position.z)+.68)
 camera.lookAt(focus)
 env.underTank.value.set(position.x,position.z,Math.cos(yaw),Math.sin(yaw));const {light}=env
 light.target.position.copy(position);light.position.copy(position).add(offset.set(19,31,-48))
 renderer.render(scene,camera)
 stats.frames++;n++
 if(!stats.load){stats.load=performance.now();document.querySelector('#loading').remove();mark=time}
 if(time-mark>=1800){
 const ms=(time-mark)/n
 Object.assign(stats,{ms,fps:1000/ms,calls:renderer.info.render.calls,triangles:renderer.info.render.triangles,...renderer.info.memory})
 mark=time;n=0
 if(pad.auto&&ms>38&&elapsed>2&&ratio>.6){ratio=Math.max(.6,ratio-.16);resize()}
 if(pad.auto&&ms>44&&elapsed>2&&ratio<=.61){env.pines.castShadow=false;env.grassMesh.count=Math.min(4400,env.grassMesh.count)}
 }
 Object.assign(stats,{gas:pad.gas,pitch:pad.pitch,speed:sim.speed,gear:sim.gear,x:position.x,z:position.z,yaw,elapsed})
 pad.draw(stats,delta)
 }
 requestAnimationFrame(frame)
 }
 requestAnimationFrame(frame)
}
start().catch(e=>{document.querySelector('#loading').textContent='Error de carga · '+e.message;console.error(e)})
