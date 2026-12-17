import * as T from 'three'
import {random,height,road,distance,clamp,surface,size} from './sim.js'
const rand=random(324),{sin,cos,abs,min,max,PI}=Math
function fir(){
 const canvas=document.createElement('canvas');canvas.width=384;canvas.height=1024
 const c=canvas.getContext('2d')
 function branch(x,y,dx,dy,w,depth){
 c.strokeStyle=depth>1?'#554133':['#344230','#475138','#26362d','#5e6645'][Math.floor(rand()*4)]
 c.lineWidth=w;c.beginPath();c.moveTo(x,y);c.lineTo(x+dx,y+dy);c.stroke()
 if(depth)for(let k=0;k<12;k++){
 let t=rand(),len=(1-t*.7)*(.3+rand()*.45)
 branch(x+t*dx,y+t*dy,dx*len*(.3+rand()),(rand()-.34)*abs(dx)*.76,w*.56,depth-1)
 }
 }
 c.fillStyle='#473324';c.fillRect(188,63,8,961)
 for(let i=0;i<320;i++){
 let t=i/320;branch(192,32+t*826,(rand()<.5?-1:1)*(19+114*t)*(.3+rand()*.72),-9+rand()*36*t,3,2)
 }
 const t=new T.CanvasTexture(canvas);t.colorSpace=T.SRGBColorSpace;t.anisotropy=2;return t
}
export async function alps(scene,sim){
 const loader=new T.TextureLoader()
 const [trail,grass,rock,normal,grassN,rockN,sky]=await Promise.all(['rocky_trail-Diffuse','forest_ground_04-Diffuse','rocky_terrain_02-Diffuse','rocky_trail-nor_gl','forest_ground_04-nor_gl','rocky_terrain_02-nor_gl','sky'].map(async name=>{
 const tex=await loader.loadAsync('./'+name+'.jpg')
 if(!name.includes('nor_gl'))tex.colorSpace=T.SRGBColorSpace
 tex.anisotropy=4;tex.wrapS=tex.wrapT=T.RepeatWrapping;return tex
 }))
 sky.mapping=T.EquirectangularReflectionMapping;scene.background=scene.environment=sky;scene.environmentIntensity=.59;scene.backgroundIntensity=1.76
 scene.fog=new T.FogExp2(0xb6c4ce,.00238)
 const light=new T.DirectionalLight(0xffdeac,3.32)
 scene.add(light,light.target,new T.HemisphereLight(0xdbebff,0xa98b6f,1.07))
 light.castShadow=true;light.shadow.mapSize.set(1024,1024)
 Object.assign(light.shadow.camera,{left:-22,right:22,top:22,bottom:-22,near:.5,far:120})
 light.shadow.normalBias=.036;light.shadow.bias=-.00022
 function grid(span,steps,sample,material){
 const geo=new T.PlaneGeometry(span,span,steps,steps);geo.rotateX(-PI/2)
 const {position,uv}=geo.attributes,colors=[]
 for(let i=0;i<position.count;i++){
 let x=position.getX(i),z=position.getZ(i)
 const [y,color]=sample(x,z)
 position.setY(i,y);uv.setXY(i,x/6,z/6);colors.push(color.r,color.g,color.b)
 }
 geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));geo.computeVertexNormals()
 const mesh=new T.Mesh(geo,material);mesh.receiveShadow=true;scene.add(mesh)
 }
 const underTank={value:new T.Vector4()}
 const land=new T.MeshStandardMaterial({vertexColors:true,map:trail,normalMap:normal,normalScale:new T.Vector2(.65,.65)})
 land.onBeforeCompile=s=>{
 s.uniforms.tank=underTank;s.uniforms.grass={value:grass};s.uniforms.grassNormal={value:grassN}
 s.fragmentShader='uniform vec4 tank;uniform sampler2D grass,grassNormal;\n'+s.fragmentShader.replace('#include <map_fragment>',`
 float blend=smoothstep(.04,.94,vColor.r);
 vec4 soil=texture2D(map,vMapUv);
 vec4 field=texture2D(grass,vMapUv*.72);
 diffuseColor=vec4(mix(soil.rgb*vec3(.73,.65,.56),field.rgb*vec3(.52,.75,.43),blend)*vColor.g,1.);
 vec2 footprint=abs(mat2(tank.z,tank.w,-tank.w,tank.z)*(vMapUv*6.-tank.xy));
 float contact=length(max(footprint-vec2(1.47,2.6),vec2(0.)));
 diffuseColor.rgb*=mix(.16,1.,smoothstep(.0,.84,contact));
 diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.56,.68,.73)*(.45+field.g),vColor.b);
 
 `).replace('#include <color_fragment>','').replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor=mix(.92,.17,vColor.b);').replace('#include <normal_fragment_maps>',T.ShaderChunk.normal_fragment_maps.replace('texture2D( normalMap, vNormalMapUv )','mix(texture2D(normalMap,vNormalMapUv),texture2D(grassNormal,vNormalMapUv*.72),blend)'))
 }
 grid(480,240,(x,z)=>{
 const d=distance(x,z),g=surface(x,z)
 return [height(x,z),new T.Color(clamp((d-3.1+sin(z*2)*.24)*1.24,0,1),(g==='mud'?.33:.87)+rand()*.18-.36*Math.exp(-((d-1.5)**2)/.4),g==='ice'?.86:0)]
 },land)
 function noise(x,z){
 const a=Math.floor(x),b=Math.floor(z),u=x-a,v=z-b
 const hash=(i,j)=>{const h=sin(i*54.3+j*97.6)*18971;return h-Math.floor(h)}
 return (hash(a,b)*(1-u)+hash(a+1,b)*u)*(1-v)+(hash(a,b+1)*(1-u)+hash(a+1,b+1)*u)*v
 }
 const ridge=new T.MeshStandardMaterial({map:rock,normalMap:rockN,vertexColors:true,roughness:.92})
 ridge.onBeforeCompile=s=>{s.fragmentShader=s.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
 vec3 face=normalize(vNormal);
 float detail=texture2D(map,vMapUv*.28).g;
 float snow=smoothstep(.99,1.16,(vec4(face,0.)*viewMatrix).y+vColor.r*.38+detail*.39);
 snow*=smoothstep(.0,.17,vColor.r+.025);
 diffuseColor.rgb=mix(diffuseColor.rgb*vec3(.6,.78,1.05),vec3(.7,.78,.85)*(.72+detail),snow);`).replace('#include <color_fragment>','')}
 grid(1400,210,(x,z)=>{
 let d=Math.hypot(x,z),f=0
 for(let k=1;k<64;k*=2)f+=(1-abs(noise(x*k/142,z*k/142)*2-1))/k**.86
 let y=clamp((d-169)/220,0,1)*(18+f*62+32*cos(x*.021+z*.013))-29
 return [y,new T.Color(clamp((y-60)/120,0,1),1,1)]
 },ridge)
 const o=new T.Object3D()
 function batch(geo,material,items,cast=false){
 const mesh=new T.InstancedMesh(geo,material,items.length)
 items.forEach(([x,y,z,w,h,d,a,col],i)=>{
 o.position.set(x,y,z);o.scale.set(w,h,d);o.rotation.set(0,a,0);o.updateMatrix();mesh.setMatrixAt(i,o.matrix);mesh.setColorAt(i,new T.Color(col))
 })
 mesh.castShadow=cast;mesh.receiveShadow=true;scene.add(mesh);return mesh
 }
 const trees=[],stones=[],posts=[],blades=[]
 for(let i=0;i<1470;i++){
 const x=(rand()-.5)*474,z=(rand()-.5)*474,h=5+rand()*12,y=height(x,z)
 if(distance(x,z)<9||Math.hypot(x,z)<17||noise(x/26,z/26)<.4)continue
 const tint=.69+rand()*.59
 for(let j=0;j<3;j++)trees.push([x,y+h*.425,z,h*.74,h,1,j*PI/3,new T.Color(tint,tint,tint)])
 sim.obstacle(x,y+h*.26,z,.22,h*.37,.22)
 }
 const pineMat=new T.MeshLambertMaterial({map:fir(),alphaTest:.37,side:T.DoubleSide})
 const pines=batch(new T.PlaneGeometry(),pineMat,trees,true)
 for(let i=0;i<880;i++){
 const x=(rand()-.5)*430,z=(rand()-.5)*430,w=.28+rand()**3*3
 if(distance(x,z)<5+w)continue
 stones.push([x,height(x,z)-.12,z,w,w*.71,w*.9,rand()*6,0xb4aea6])
 if(w>1)sim.obstacle(x,height(x,z),z,w*.66,w*.46,w*.65)
 }
 batch(new T.DodecahedronGeometry(1,0),new T.MeshStandardMaterial({map:rock,flatShading:true}),stones,true)
 for(let z=-216;z<220;z+=18)for(let s of [-1,1]){
 const x=road(z)+s*4.6,y=height(x,z)
 posts.push([x,y+.32,z,.17,1,.17,0,0xbfb8a4],[x,y+.64,z,.18,.193,.18,0,0x35312b])
 }
 batch(new T.BoxGeometry(),new T.MeshStandardMaterial(),posts,true)
 const tuft=[],colors=[]
 for(let i=0;i<8;i++){
 const x=rand()-.5,z=rand()-.5,h=.14+rand()*.26
 tuft.push(x-.024,0,z,x+.024,0,z,x+rand()*.26,h,z+.1)
 colors.push(.07,.07,.02,.1,.11,.04,.38,.35,.15)
 }
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(tuft,3));g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
 for(let i=0;i<6400;i++){
 const x=(rand()-.5)*86,z=(rand()-.5)*136
 if(distance(x,z)<3.7||surface(x,z)==='ice')continue
 blades.push([x,height(x,z)-.084,z,1,.6+rand(),1,rand()*PI,0xffffff])
 }
 const grassMesh=batch(g,new T.MeshBasicMaterial({side:T.DoubleSide,vertexColors:true}),blades)
 return {light,pines,grassMesh,underTank}
}
