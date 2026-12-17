import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {random,clamp} from './sim.js'
const pi=Math.PI, rand=random(214), paint=0xb4ac8e,edge=0x81775e,iron=0x544d42,black=0x292823,steel=0x918a7e
function canvas(w,h,draw){
 const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'));const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=4;return t
}
function patina(){
 return canvas(1024,1024,c=>{
 c.fillStyle='#eee8db';c.fillRect(0,0,1024,1024)
 for(let i=0;i<9;i++){
 const x=rand()*1024,y=rand()*1024
 c.strokeStyle=i%2?'#896e54':'#747852';c.lineWidth=28+rand()*65;c.lineCap='round'
 for(let u=-1;u<=1;u++)for(let v=-1;v<=1;v++){
 c.beginPath();c.moveTo(x+1024*u,y+1024*v);c.bezierCurveTo(x-180+1024*u,y+1024*v,x+30+1024*u,y+190+1024*v,x-130+1024*u,y+290+1024*v);c.stroke()}
 }
 
 c.lineWidth=1;for(let i=0;i<550;i++){c.fillStyle=rand()<.5?'#18120d0d':'#fff4c009';c.beginPath();c.arc(rand()*1024,rand()*1024,rand()*60,0,pi*2);c.fill()}
 for(let i=0;i<45000;i++){
 c.fillStyle=rand()<.52?'#251d1320':'#fffde31c';c.fillRect(rand()*1024,rand()*1024,rand()*5,rand()*5)
 }
 c.lineWidth=1.35;for(let i=0;i<2700;i++){
 c.strokeStyle=rand()<.65?'#251d1370':'#fffde37a';const x=rand()*1024,y=rand()*1024;c.beginPath();c.moveTo(x,y);c.lineTo(x+rand()*9,y+rand()**5*40);c.stroke()
 }
 })
}
export function tiger(drive){
 const root=new T.Group(),turret=new T.Group();root.add(turret);turret.rotation.y=-.46;turret.position.set(0,.69,-.23)
 const map=patina(),mat=new T.MeshStandardMaterial({map,vertexColors:true,metalness:.19,roughness:.67,bumpMap:map,bumpScale:.0015})
 let parts=[]
 function put(g,col,x,y,z,rx=0,ry=0,rz=0){
 if(g.index)g=g.toNonIndexed()
 g.rotateX(rx);g.rotateY(ry);g.rotateZ(rz);g.translate(x,y,z)
 const p=g.attributes.position,n=g.attributes.normal,a=[],uv=[]
 for(let i=0;i<p.count;i++){
 let X=p.getX(i),Y=p.getY(i),Z=p.getZ(i)
 const c=new T.Color(col).multiplyScalar((.91+.08*Math.sin(13*Y+.4*Z))*(.54+.46*clamp((Y+.3)*1.6,0,1)))
 a.push(c.r,c.g,c.b)
 uv.push((Math.abs(n.getX(i))>.6?Z:X)/3.7,(Math.abs(n.getY(i))>.65?Z:Y)/3.7)
 }
 g.setAttribute('color',new T.Float32BufferAttribute(a,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));parts.push(g)
 }
 const box=(x,y,z,w,h,d,c=paint,rx=0,ry=0,rz=0)=>put(w>.18&&h>.1&&d>.15?new RoundedBoxGeometry(w,h,d,1,.022):new T.BoxGeometry(w,h,d),c,x,y,z,rx,ry,rz)
 const tube=(x,y,z,r,h,c=paint,axis='y',count=24,r2=r)=>put(new T.CylinderGeometry(r,r2,h,count),c,x,y,z,axis==='z'?pi/2:0,0,axis==='x'?pi/2:0)
 function plate(points,y,h,c){
 const shape=new T.Shape(points.map(([x,z])=>new T.Vector2(x,-z)))
 put(new T.ExtrudeGeometry(shape,{depth:h,bevelThickness:.018,bevelSize:.018,bevelSegments:2}),c,0,y,0,-pi/2)
 }
 function finish(parent,count){
 const geo=mergeGeometries(parts);parts=[];const m=count?new T.InstancedMesh(geo,mat,count):new T.Mesh(geo,mat)
 m.castShadow=m.receiveShadow=true;parent.add(m);if(count)m.frustumCulled=false;return m
 }
 box(0,-.17,0,2.52,.88,5.67,iron)
 box(0,.326,.02,3.54,.59,6.18)
 box(0,.12,-3.11,3.42,.24,.49,edge,.49)
 box(0,.55,-2.61,3.45,.29,.88,paint,.18)
 box(0,.65,-2.08,3.48,.24,.22)
 tube(0,.69,-.23,1.22,.16,iron,'y',48)
 for(let s of [-1,1]){
 for(let j=0;j<5;j++){
 const z=-2.44+j*1.225
 box(s*1.842,.111,z,.042,.41,1.21,j===3?edge:paint,0,0,s*.14)
 for(let k of [-.49,.49])tube(s*1.88,.245,z+k,.036,.048,steel,'x',6)
 }
 box(s*1.49,.036,0,.81,.065,6.53,edge)
 box(s*1.49,-.15,3.39,.8,.059,.61,paint,.63)
 box(s*1.49,-.13,-3.38,.8,.062,.61,paint,-.6)
 for(let j=0;j<2;j++){
 let z=1.63+j*.94;box(s*1.14,.646,z,1.01,.09,.84,black)
 for(let i=-6;i<=6;i++)box(s*1.14,.708,z+i*.06,.97,.055,.034,edge,-.4)
 for(let i=-1;i<=1;i++)box(s*1.14+i*.375,.735,z,.026,.032,.88)
 }
 tube(s*.68,.737,-1.69,.363,.075);box(s*.68,.81,-1.75,.28,.086,.14,iron)
 tube(s*.57,.32,3.22,.153,1,iron);tube(s*.57,.78,3.22,.196,.075,black)
 tube(s*.57,.13,3.24,.245,.78,edge)
 for(let i=0;i<6;i++)tube(s*.57+Math.sin(i*1.047)*.152,.871,3.22+Math.cos(i*1.047)*.152,.016,.15,iron,'y',6)
 tube(s*.57,.97,3.22,.19,.055,edge)
 box(s*1.04,-.24,2.98,.2,.39,.39,edge)
 put(new T.TorusGeometry(.117,.035,8,16),steel,s*1.05,-.36,3.19)
 tube(s*1.39,.78,-2.69,.13,.23,iron,'z')
 box(s*1.39,.795,-2.812,.18,.04,.019,steel)
 }
 box(0,.66,2.17,1.09,.12,1.55,edge)
 for(let i=0;i<8;i++)box(0,.74,1.65+i*.15,.74,.042,.04,iron)
 box(.72,.506,-3.083,.6,.15,.043,black)
 tube(-.83,.41,-3.16,.19,.21,edge,'z')
 tube(-.83,.41,-3.44,.038,.44,iron,'z')
 tube(1.43,1.84,1.57,.013,2.45,black,'y',7)
 for(let s of [-1,1]){
 for(let i=0;i<8;i++){
 const z=i*.68-2.36
 tube(s*1.783,.505,z,.024,.021,iron,'x',6)
 box(s*1.787,.328,z,.023,.03,.64,edge)
 }
 // Hull lifting eyes, tool brackets and tow cable.
 for(let z of [-2.32,2.38]){
 put(new T.TorusGeometry(.09,.022,6,12),iron,s*1.442,.667,z)
 box(s*1.53,.702,z,.32,.053,.08,steel)
 }
 tube(s*1.64,.717,.11,.029,4.87,iron,'z',8)
 for(let z of [-1.6,0,1.55])box(s*1.64,.725,z,.13,.076,.073,edge)
 }
 finish(root)
 const outline=[[-.88,-1.21],[.88,-1.21],[1.04,-.66]]
 for(let j=0;j<=32;j++)outline.push([1.055*Math.cos(j*pi/32),.15+1.12*Math.sin(j*pi/32)])
 outline.push([-1.04,-.66])
 plate(outline,.088,.916,paint);plate(outline,1.01,.046,edge)
 box(0,.57,-1.27,1.88,.81,.36)
 tube(0,.57,-1.51,.313,.37,edge,'z',32,.199)
 tube(0,.57,-1.98,.162,.77,paint,'z',32,.103)
 tube(0,.57,-3.44,.103,2.38,paint,'z',24,.076)
 tube(0,.57,-4.71,.135,.27,edge,'z')
 tube(0,.57,-4.98,.16,.29,iron,'z')
 box(0,.57,-4.98,.322,.133,.154,black)
 tube(0,.57,-5.151,.147,.086,edge,'z');tube(0,.57,-5.2,.095,.02,black,'z')
 box(0,.59,1.38,1.85,.665,.55,edge)
 box(0,.933,1.38,1.88,.064,.58)
 for(let s of [-1,1]){
 box(.68*s,.59,1.665,.063,.68,.058,iron)
 for(let j=0;j<4;j++)tube(s*.76,.31+j*.16,-1.46,.036,.046,steel,'z',6)
 for(let j=0;j<3;j++){
 box(s*1.072,.52,.07+j*.117,.084,.694,.092,iron)
 for(let k=-1;k<=1;k++)box(s*1.123,.51+k*.21,.07+j*.117,.044,.075,.104,steel)
 }
 }
 tube(-.44,1.132,.405,.421,.19)
 tube(-.44,1.251,.405,.4,.063,edge)
 for(let j=0;j<8;j++){
 let a=j*pi/4;box(-.44+.403*Math.sin(a),1.147,.405+.403*Math.cos(a),.154,.071,.032,black,0,a)
 }
 tube(.46,1.102,.22,.33,.072);box(.45,1.17,.23,.21,.076,.04,iron)
 tube(0,1.133,-.57,.178,.13,edge)
 finish(turret)
 const marking=canvas(512,256,c=>{
 c.font='900 222px sans-serif';c.lineWidth=13;c.strokeStyle='#eee6cd';c.fillStyle='#6d3224';c.textAlign='center';c.strokeText('214',256,209);c.fillText('214',256,209)})
 for(let s of [-1,1]){
 const m=new T.Mesh(new T.PlaneGeometry(.81,.409),new T.MeshStandardMaterial({map:marking,transparent:true,polygonOffset:true,polygonOffsetFactor:-2}))
 m.position.set(s*1.069,.608,-.425);m.rotation.y=s*pi/2;turret.add(m)
 }
 for(let s of [-1,1]){
 tube(s*.16,0,0,.385,.118,black,'x',18)
 tube(s*.16,0,0,.352,.15,edge,'x',18)
 tube(s*.16,0,0,.289,.173,iron,'x',18)
 tube(s*.16,0,0,.246,.184,edge,'x',16)
 tube(s*.16,0,0,.119,.242,steel,'x',12)
 for(let i=0;i<8;i++)tube(s*.258,.186*Math.sin(i*pi/4),.186*Math.cos(i*pi/4),.025,.03,iron,'x',6)
 }
 const wheels=finish(root,20)
 box(0,0,0,.715,.068,.137,iron);box(0,-.046,0,.731,.036,.044,steel)
 for(let s of [-1,1])box(s*.265,.044,0,.076,.061,.092,black)
 const links=finish(root,184),temp=new T.Object3D()
 function set(mesh,i,x,y,z,angle){
 temp.position.set(x,y,z);temp.rotation.x=angle;temp.updateMatrix();mesh.setMatrixAt(i,temp.matrix)
 }
 function update(){
 for(let side=0;side<2;side++){
 const s=side*2-1,t=drive.travel[side],row=drive.wheels.slice(side*8,side*8+8)
 row.forEach(({y,z},i)=>set(wheels,side*10+i,1.45*s+(i%2-.5)*.117,y,z,-t/.39))
 for(let i=0;i<2;i++)set(wheels,side*10+8+i,1.45*s,-.404,(i*2-1)*2.89,-t/.39)
 const points=[[-2.89,-.814],...row.map(w=>[w.z,w.y-.397]),[2.89,-.814]]
 for(let i=1;i<=12;i++)points.push([2.89+.41*Math.sin(i*pi/12),-.404-.41*Math.cos(i*pi/12)])
 points.push([0,-.044],[-2.89,.006])
 for(let i=1;i<=12;i++)points.push([-2.89-.41*Math.sin(i*pi/12),-.404+.41*Math.cos(i*pi/12)])
 let len=0
 const segments=points.slice(1).map(([z,y],i)=>{const [a,b]=points[i],dz=z-a,dy=y-b,l=Math.hypot(dz,dy);len+=l;return {a,b,dz,dy,l,end:len}})
 for(let i=0;i<92;i++){
 const u=((i/92+t/len)%1+1)%1*len,{a,b,dz,dy,l,end}=segments.find(v=>v.end>u)||segments.at(-1),k=1-(end-u)/l
 set(links,side*92+i,s*1.45,b+dy*k,a+dz*k,-Math.atan2(dy,dz))
 }
 }
 wheels.instanceMatrix.needsUpdate=links.instanceMatrix.needsUpdate=true
 }
 return {root,turret,update}
}
