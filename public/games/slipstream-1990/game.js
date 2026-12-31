const T=THREE,$=id=>document.getElementById(id),R=new T.WebGLRenderer({canvas:document.querySelector('canvas'),antialias:true,alpha:true}),S=new T.Scene,C=new T.PerspectiveCamera(55,1,.08,460),rand=Math.random,clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),PI=Math.PI;
S.fog=new T.FogExp2(0xddd4c8,.0078)
S.add(new T.HemisphereLight(0xdde8ff,0x9b8f88,1.12))
let sun=new T.DirectionalLight(0xffe4bf,3.28);sun.position.set(-7,14,-33);S.add(sun,sun.target)
sun.castShadow=true;R.shadowMap.enabled=true;R.shadowMap.type=T.PCFSoftShadowMap
Object.assign(sun.shadow.camera,{left:-19,right:19,top:16,bottom:-16,near:.2,far:98})
sun.shadow.mapSize.set(2048,2048);sun.shadow.bias=-.00017;sun.shadow.normalBias=.027;sun.shadow.camera.updateProjectionMatrix()
const loader=new T.TextureLoader(),sky=loader.load('sky.jpg');sky.colorSpace=T.SRGBColorSpace;S.background=sky
const env=sky.clone();env.mapping=T.EquirectangularReflectionMapping;sky.onUpdate=()=>{env.image=sky.image;env.needsUpdate=true;sky.onUpdate=null}
function resize(){let w=innerWidth,h=innerHeight;C.aspect=w/h;C.updateProjectionMatrix();R.setPixelRatio(Math.min(devicePixelRatio,1.7,Math.sqrt(1450000/w/h)));R.setSize(w,h,false)}
resize();onresize=resize
function texture(w,h,draw){let a=document.createElement('canvas');a.width=w;a.height=h;draw(a.getContext('2d'),w,h);let t=new T.CanvasTexture(a);t.colorSpace=T.SRGBColorSpace;return t}
function mesh(g,m,parent=S,x=0,y=0,z=0){let o=new T.Mesh(g,m);parent.add(o);o.position.set(x,y,z);return o}
const cube=new T.BoxGeometry,plane=new T.PlaneGeometry,lit=(c,opts={})=>new T.MeshPhongMaterial({color:c,...opts}),flat=(c,opts={})=>new T.MeshBasicMaterial({color:c,...opts})
function box(p,m,x,y,z,w,h,d,rx=0,ry=0,rz=0){let o=mesh(cube,m,p,x,y,z);o.scale.set(w,h,d);o.rotation.set(rx,ry,rz);return o}
function ground(p,m,x,y,z,w,l){let o=mesh(plane,m,p,x,y,z);o.rotation.x=-PI/2;o.scale.set(w,l,1);return o}
function merge(p){let groups=new Map;for(let o of [...p.children]){if(!o.isMesh||o.material.transparent)continue
let a=groups.get(o.material)||[[],[],[]];groups.set(o.material,a);o.updateMatrix();let g=(o.geometry.index?o.geometry.toNonIndexed():o.geometry.clone()).applyMatrix4(o.matrix)
;['position','normal','uv'].forEach((k,i)=>{if(g.attributes[k])a[i].push(...g.attributes[k].array)});p.remove(o)}
groups.forEach((a,m)=>{let g=new T.BufferGeometry;['position','normal','uv'].forEach((k,i)=>{if(a[i].length)g.setAttribute(k,new T.Float32BufferAttribute(a[i],i==2?2:3))});mesh(g,m,p)})}
const asphalt=loader.load('pavement.jpg');asphalt.colorSpace=T.SRGBColorSpace
asphalt.wrapS=asphalt.wrapT=T.MirroredRepeatWrapping;asphalt.repeat.set(8,50);asphalt.anisotropy=8
const roadMat=lit(0xd7d5d1,{map:asphalt,shininess:21,specular:0x514f4d})
roadMat.onBeforeCompile=s=>{s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>',`
 vec3 world=inverseTransformDirection(normalize(vViewPosition),viewMatrix)*length(vViewPosition);
 float lane=cos(1.570796*(cameraPosition.x-world.x));
 float gravel=texture2D(map,vMapUv*4.0).g;
 outgoingLight*=(.89+.065*cos(lane*4.)+.47*gravel);
 #include <opaque_fragment>`)}
ground(S,roadMat,-8,0,-155,32,400).receiveShadow=true
let grass=texture(512,512,(c,w,h)=>{c.fillStyle='#807a45';c.fillRect(0,0,w,h);for(let i=0;i<65000;i++){c.fillStyle=rand()<.5?'#eed65547':'#16150962';c.fillRect(rand()*w,rand()*h,rand()*5,rand()*5)}})
grass.wrapS=grass.wrapT=T.RepeatWrapping;grass.repeat.set(17,25)
const bankMat=flat(0xb4b8a5,{map:grass})
bankMat.onBeforeCompile=s=>{s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>',`
float side=abs((vMapUv.x/17.-.5)*300.+6.5);
outgoingLight*=mix(1.,.20,smoothstep(15.,23.,side));
#include <opaque_fragment>`)}
ground(S,bankMat,0,-.08,-155,300,400)
const white=lit(0xc7c4b9),yellow=lit(0xe0a324),cement=lit(0xa59c8e),steel=lit(0x959594),black=lit(0x18191c),chrome=lit(0x999995,{envMap:env,reflectivity:.48}),rubber=lit(0x121214,{specular:0x080808}),glass=lit(0x121b24,{envMap:env,combine:T.MixOperation,reflectivity:.135}),red=flat(0xff2332),hot=flat(0xffbbb1)
let seg=new T.Group()
for(let j=0;j<5;j++)for(let x of [-17,-13,-4,0,4])ground(seg,white,x,.012,-j*12,.135,4)
for(let x of [-8,8,-9,-21])ground(seg,x===8||x===-21?white:yellow,x,.011,-30,.15,60)
box(seg,cement,-8.5,.44,-30,.54,.88,60);box(seg,cement,-8.5,.15,-30,.86,.3,60)
for(let i=0;i<15;i++){box(seg,steel,9,.44,-4*i,.13,.88,.14);box(seg,black,-8.222,.47,-4*i,.01,.79,.023);box(seg,white,8.92,.82,-4*i,.1,.1,.1)}
for(let y of [.48,.68])box(seg,steel,9,y,-30,.16,.18,60)
for(let x of [-9,10]){box(seg,steel,x,5,-18,.13,10,.13);box(seg,steel,x-Math.sign(x)*1.35,10,-18,2.9,.09,.11,0,0,-Math.sign(x)*.2);box(seg,black,x-Math.sign(x)*2.8,10.24,-18,.94,.12,.38)}
merge(seg);seg.children.forEach(a=>{a.castShadow=a.material!==white&&a.material!==yellow;a.receiveShadow=true});let segments=Array.from({length:6},()=>{let a=seg.clone();S.add(a);return a})
let sign=texture(1024,256,c=>{c.fillStyle='#146554';c.fillRect(0,0,1024,256);c.strokeStyle='white';c.lineWidth=8;c.strokeRect(7,7,1010,242);c.fillStyle='white';c.font='bold 78px Arial';c.textAlign='center';c.fillText('68 WEST     /     Cumberland',512,105);c.fillText('↓             ↓             ↓',512,210)})
let gate=new T.Group();S.add(gate);for(let x of [-8.6,9.3])box(gate,steel,x,4,0,.32,8,.32);for(let y of [6,7.6])box(gate,steel,0,y,0,19,.22,.25)
mesh(plane,flat(0xffffff,{map:sign}),gate,0,7,.25).scale.set(12,3,1)
gate.children.forEach(a=>a.castShadow=true)
const blob=texture(128,128,c=>{let g=c.createRadialGradient(64,64,20,64,64,64);g.addColorStop(0,'#140e0bed');g.addColorStop(1,'#140e0b00');c.fillStyle=g;c.fillRect(0,0,128,128)})
const shadow=flat(0xffffff,{map:blob,transparent:true,depthWrite:false})
function body(p,m,rows){let a=[],pts=rows.map(([z,w,b,t,r=.11])=>[[-w+r,b],[-w,b+r],[-w,t-r],[-w+r,t],[w-r,t],[w,t-r],[w,b+r],[w-r,b]].map(([x,y])=>[x,y,z]))
for(let i=1;i<pts.length;i++)for(let j=0;j<8;j++){let k=(j+1)%8,u=pts[i-1],v=pts[i];a.push(...u[j],...v[j],...v[k],...u[j],...v[k],...u[k])}
for(let r of [pts[0],pts.at(-1).slice().reverse()])for(let i=2;i<8;i++)a.push(...r[0],...r[i-1],...r[i])
let g=new T.BufferGeometry;g.setAttribute('position',new T.Float32BufferAttribute(a,3));g.computeVertexNormals();mesh(g,m,p)}
function car(color,type=0){
let p=new T.Group,m=lit(color,{envMap:env,reflectivity:.07,combine:T.MixOperation,shininess:75,specular:0x888888}),h=type===2?1.87:type?1.49:1.34,z=type===2?2.18:1.65
body(p,m,[[-2.4,.86,.22,.77],[-2.14,1,.18,.91],[-1.25,1.01,.18,1.01],[.2,.98,.19,1],[1.48,1.04,.18,1.04],[2.21,1,.21,1.02],[2.36,.93,.29,.95]])
body(p,glass,[[-1.37,.91,.84,1.01,.065],[-.49,.774,.88,h,.09],[type===2?1.88:.75,.79,.89,h,.09],[z,.91,.87,1.04,.065]])
box(p,m,0,h,.16+(type===2?.54:0),1.44,.048,type===2?2.36:1.22)
box(p,black,0,.735,2.365,1.84,.312,.048);box(p,black,0,.305,2.343,1.75,.175,.066)
box(p,white,0,.47,2.378,.45,.157,.025);box(p,black,0,.47,2.394,.32,.066,.009)
box(p,black,0,.55,-2.41,1.48,.29,.04)
if(!type)box(p,m,0,1.22,2.22,1.78,.071,.24,-.08)
for(let s of [-1,1]){
box(p,m,s*.829,(1+h)/2,(z+(type==2?1.88:.75))/2,.13,.069,Math.hypot(z-(type==2?1.88:.75),h-1),Math.atan2(h-1,z-(type==2?1.88:.75)))
box(p,black,s*.853,1.14,.09,.056,h-.92,.1,0,0,s*.22)
box(p,m,s*1.055,1.02,-.78,.245,.13,.22);box(p,glass,s*1.064,1.026,-.665,.194,.082,.012)
box(p,black,s*.99,.225,0,.12,.13,2.7)
if(!type){
 box(p,m,s*.71,1.105,2.22,.105,.24,.214)
 for(let k of [.43,.72])mesh(new T.CylinderGeometry(.103,.103,.056,10),red,p,k*s,.79,2.425).rotation.x=PI/2
 box(p,m,s*.6,.848,-2.1,.46,.235,.37)
}else{
 box(p,red,s*(type===2?.77:.637),.75,2.412,type===2?.18:.456,.119,.045)
 box(p,finishes.amber,s*.77,.85,2.414,.182,.068,.049)}
box(p,white,s*.617,.66,-2.44,.41,.129,.023)
for(let q of [-1.52,1.52]){for(let j=0;j<3;j++){let r=[.37,.265,.22][j];mesh(new T.CylinderGeometry(r,r,j?.025:.31,24),[rubber,chrome,black][j],p,s*(j?1.044+j*.012:.9),.37,q).rotation.z=PI/2}
for(let j=0;j<5;j++)box(p,steel,s*1.086,.37,q,.014,.48,.026,j*PI/5)}
}
merge(p);ground(p,shadow,0,.033,0,3.65,7);ground(p,shadow,1.05,.026,1.25,5,8)
return p}
let forest=loader.load('woods.webp');forest.anisotropy=8;forest.colorSpace=T.SRGBColorSpace
let banks=[]
for(let side of [-1,1])for(let i=0;i<11;i++){
let w=mesh(plane,flat(0xf5efe5,{map:forest,alphaTest:.47,side:T.DoubleSide}))
w.rotation.y=-side*PI/2;w.scale.set(35,7.5,1);w.position.set(side*(side===1?20:32),2.98,0);banks.push([w,i])
}
const brush=new T.InstancedMesh(plane,flat(0xd4cfb8,{map:forest,alphaTest:.65,side:T.DoubleSide}),112)
brush.material.onBeforeCompile=s=>{s.fragmentShader=s.fragmentShader.replace('#include <map_fragment>',`
#include <map_fragment>
diffuseColor.a*=smoothstep(.0,.085,min(vMapUv.x,1.-vMapUv.x))+.08*sin(vMapUv.y*75.);
diffuseColor.rgb*=.32+.68*smoothstep(.10,.46,vMapUv.y);`)}
brush.frustumCulled=false;S.add(brush)
const undergrowth=Array.from({length:112},(_,j)=>{let side=j%2?1:-1;return [(side>0?15.8:28)*side+side*rand()*4,Math.floor(j/2)*5.6+rand()*4,1.4+rand()*3.8,-side*(rand()*.74+.42)]})
function ad(brand,sub,base,accent){
 let map=texture(768,288,c=>{
 c.fillStyle=base;c.fillRect(0,0,768,288)
 c.fillStyle=accent;c.beginPath();c.arc(595,122,120,0,PI*2);c.fill()
 for(let j=0;j<9;j++){c.fillStyle=base;c.fillRect(458,123+j*14,280,2+j)}
 c.fillStyle='#fff9e8';c.font='italic 1000 104px Arial';c.shadowColor='#180d38';c.shadowOffsetX=6;c.shadowOffsetY=7;c.fillText(brand,38,149,675)
 c.fillStyle=accent;c.fillRect(38,179,370,6)
 c.font='bold 34px monospace';c.fillStyle='#fffcdb';c.fillText(sub,41,234,675)})
 let p=new T.Group();S.add(p);mesh(plane,flat(0xffffff,{map}),p,0,5,0).scale.set(8,3,1)
 for(let x of [-2.7,2.7])box(p,steel,x,1.77,0,.17,3.54,.17)
 p.rotation.y=-.54;p.position.x=13.1;return p
}
const boards=[ad('SIDE B','TAPES • CDs • VINYL','#282044','#ff5486'),ad('WAVE 90','STEREO   /   90.0 FM','#0b464d','#ffb03f'),ad('REWIND','VIDEO RENTALS    $1.99','#372373','#28cfbc')]
let trees=[],dummy=new T.Object3D
for(let i=0;i<4;i++){let map=loader.load('oak'+i+'.webp');map.colorSpace=T.SRGBColorSpace
let a=new T.InstancedMesh(plane,flat([0xa0ab93,0x908676,0x75705b,0xb4b39e][i],{map,alphaTest:.48,side:T.DoubleSide}),64);a.castShadow=i===0||i===3;a.frustumCulled=false;S.add(a)
let list=Array.from({length:64},(_,j)=>{let side=j%2?1:-1;return [side*((side>0?17:29)+rand()*21),rand()*345,8+rand()*11,side*(rand()*.6+.35)]});trees.push([a,list])}
function road(d){movement.value=d*.083;for(let [w,i] of banks)w.position.z=d%32-32*i
grass.offset.y=d%16/16;asphalt.offset.y=(d%16)/8
segments.forEach((a,i)=>a.position.z=(d%60)-60*i)
gate.position.z=(d+128)%350-310;boards.forEach((b,i)=>b.position.z=(d+315+i*124)%372-357)
undergrowth.forEach(([x,z,h,r],i)=>{dummy.position.set(x,h*.4-.22,(d+z)%313-291);dummy.rotation.y=r;dummy.scale.set(h*2.58,h,1);dummy.updateMatrix();brush.setMatrixAt(i,dummy.matrix)});brush.instanceMatrix.needsUpdate=true
for(let [a,list] of trees){list.forEach(([x,z,w,r],j)=>{let depth=(z+d)%345-320
dummy.position.set(x,w*.48-1,depth);dummy.scale.set(w,w,1);dummy.rotation.y=-r;dummy.updateMatrix();a.setMatrixAt(j,dummy.matrix)});a.instanceMatrix.needsUpdate=true}}
async function vehicles(){
const data=await (await fetch('fleet90.bin')).arrayBuffer(),view=new DataView(data)
let offset=0
function word(){let n=view.getUint32(offset,true);offset+=4;return n}
for(let j=0;j<4;j++){
 const group={},count=word()
 for(let i=0;i<count;i++){
 const key=new TextDecoder().decode(new Uint8Array(data,offset,16)).replaceAll('\0','');offset+=16
 const n=word(),k=word(),buf=new Int16Array(data,offset,n*6);offset+=n*12
 const pos=new Float32Array(n*3),norm=new Float32Array(n*3)
 for(let v=0;v<n;v++)for(let c=0;c<3;c++){pos[v*3+c]=buf[v*6+c]/8000;norm[v*3+c]=buf[v*6+c+3]/32760}
 let g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(pos,3));g.setAttribute('normal',new T.BufferAttribute(norm,3));g.setIndex(new T.BufferAttribute(new Uint16Array(data,offset,k),1));offset+=2*k;group[key]=g
 }
 chassis.push(group)
}
}
const chassis=[],reflection=loader.load('env.jpg'),movement={value:0}
reflection.colorSpace=T.SRGBColorSpace;reflection.wrapS=T.RepeatWrapping
function lacquer(color,intensity,gloss=65){
 let m=lit(color,{shininess:gloss,specular:0x393939,side:T.DoubleSide})
 m.onBeforeCompile=s=>{
 s.uniforms.street={value:reflection};s.uniforms.phase=movement;s.uniforms.polish={value:intensity}
 s.fragmentShader='uniform sampler2D street;uniform float polish,phase;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
 vec3 V=normalize(vViewPosition);
 vec3 refl=inverseTransformDirection(reflect(-V,normal),viewMatrix);
 float fres=pow(1.-max(dot(V,normal),0.),3.);
 float az=atan(refl.x,-refl.z)*.159155+.5;
 float alt=asin(clamp(refl.y,-1.,1.))*.31831+.5;
 vec3 scenery=texture2D(street,vec2(az+sin(phase+az*15.)*.024,alt)).rgb;
 float cosAngle=max(0.,dot(refl,normalize(vec3(-.20,.45,-1.))));
 vec3 spec=vec3(1.,.839,.65)*(pow(cosAngle,480.)*5.+pow(cosAngle,39.)*.32);
 outgoingLight=outgoingLight*(1.-fres*.4)+mix(scenery,vec3(dot(scenery,vec3(.25,.6,.15))),.63)*(polish+fres*.35)+spec*min(1.,polish*7.);
 #include <opaque_fragment>`)
 }
 return m
}
const finishes={amber:lit(0xff8504,{emissive:0x602000}),trim:lacquer(0x111319,.033),seam:flat(0x2a1214),glass:lacquer(0x050c15,.077,145),tire:lit(0x1b1d21,{specular:0x040405}),alloy:lacquer(0x858992,.39,150),disc:lit(0x464646),void:flat(0x080708),brake:lit(0xb51213),led:flat(0xe42a19),lens:lacquer(0x570108,.026,100),light:flat(0xfff6e3),plate:lit(0xdadada)}
function nameplate(p,txt){
let tex=texture(512,256,c=>{c.fillStyle='#e7e5db';c.fillRect(0,0,512,256);c.fillStyle='#1a2230';c.font='italic bold 50px Georgia';c.textAlign='center';c.fillText('Maryland',256,60);c.font='900 112px Arial';c.fillText(txt,256,178,452);c.fillStyle='#b11619';c.fillRect(5,207,502,15);c.fillStyle='#1f2334';c.fillRect(5,222,502,15);c.fillRect(55,18,15,15);c.fillRect(442,18,15,15)})
mesh(plane,lit(0xece7dc,{map:tex}),p,0,.526,2.453).scale.set(.35,.161,1)}
function makeCar(color,id,reg){
 let car=new T.Group(),m=lacquer(color,.093,92)
 for(const [k,g] of Object.entries(chassis[id])){
 const rim=k.endsWith('Rim')
 let a=mesh(g,k==='paint'?m:rim?finishes.alloy:finishes[k],car)
 if(rim){let z=k==='frontRim'?-1.48:1.48;if(!g.userData.centered){g.translate(0,-.356,-z);g.userData.centered=true}a.position.set(0,.356,z);a.name='rim'}
 if(k==='paint')a.name='paint';a.castShadow=['paint','glass','tire'].includes(k);a.receiveShadow=k==='paint'||k==='glass'
 }
 nameplate(car,reg)
 ground(car,shadow,0,.017,0,3.7,7.1)
 ground(car,shadow,0,.025,0,3.05,6.3)
 return car
}
const bloom=texture(128,128,c=>{let g=c.createRadialGradient(64,64,0,64,64,64);g.addColorStop(0,'#fff');g.addColorStop(.12,'#fff9');g.addColorStop(.34,'#fff3');g.addColorStop(1,'#fff0');c.fillStyle=g;c.fillRect(0,0,128,128)})
function glow(p,x,y,z,color,w,h,intensity){
 let o=new T.Sprite(new T.SpriteMaterial({map:bloom,color,opacity:intensity,blending:T.AdditiveBlending,transparent:true,depthWrite:false}))
 p.add(o);o.scale.set(w,h,1);o.position.set(x,y,z);return o
}
function truckModel(){
 const p=new T.Group(),van=lit(0xdad8d0),cab=lacquer(0xe4e3df,.06,66),dark=finishes.trim
 box(p,dark,0,.61,0,2.23,.32,7.75)
 box(p,van,0,2.215,.98,2.49,2.69,5.87)
 box(p,cab,0,1.18,-2.96,2.33,1.27,2.05)
 box(p,finishes.glass,0,2.11,-2.89,2.26,.89,1.87)
 box(p,cab,0,2.632,-2.86,2.34,.188,2)
 for(let side of [-1,1])for(let j=0;j<3;j++){
let stripe=lit([0x126162,0xdb5038,0xe99835][j])
box(p,stripe,side*1.26,1.46+j*.138,.98,.021,.124,5.84)
box(p,stripe,side*1.174,1.46+j*.138,-2.95,.021,.124,1.97)
box(p,stripe,0,1.46+j*.138,3.93,2.47,.124,.013)}
for(let j=-2;j<=2;j++)box(p,finishes.amber,j*.39,2.744,-3.73,.129,.068,.154)
 box(p,dark,0,1.12,-3.996,1.34,.77,.04)
 box(p,steel,0,.592,-4.03,2.31,.24,.147)
 for(let j=0;j<6;j++)box(p,steel,0,.88+j*.095,-4.022,1.29,.025,.032)
 for(let s of [-1,1]){
 box(p,cab,s*1.11,2.107,-3.812,.084,.99,.067)
 box(p,dark,s*1.26,1.96,-3.47,.52,.055,.04)
 box(p,dark,s*1.48,2.056,-3.47,.145,.36,.117)
 box(p,white,s*.91,1.055,-4.013,.4,.202,.044)
 box(p,steel,s*1.25,2.195,3.92,.075,2.82,.086)
 for(let h of [.9,3.56])box(p,steel,s*1.253,h,.97,.045,.099,6)
 for(let j=0;j<7;j++){
 box(p,steel,s*1.249,2.19,-1.924+.965*j,.005,2.57,.019)
 box(p,red,s*1.283,.9,-1.71+j*.89,.01,.058,.376)}
 for(let z of [-2.97,1.89,2.98]){
 for(let [r,x,m] of [[.482,1.039,rubber],[.29,1.227,steel],[.206,1.254,dark],[.118,1.27,steel]]){
 let a=mesh(new T.CylinderGeometry(r,r,x===1.039?.4:.057,24),m,p,s*x,.484,z);a.rotation.z=PI/2}
 box(p,dark,s*1.024,.342,z+.51,.419,.52,.039)}
 box(p,steel,s*.554,2.21,3.96,.044,2.49,.077)
 box(p,dark,s*.554,1.42,4.023,.318,.065,.058)
 for(let y of [1.16,2.14,3.21])box(p,steel,s*1.106,y,3.97,.255,.068,.063)
 box(p,red,s*.947,.734,3.954,.366,.143,.069)
 box(p,red,s*1.105,3.532,3.956,.122,.066,.048)
 box(p,dark,s*.719,.561,3.937,.087,.51,.072)}
 box(p,steel,0,.364,3.99,2.43,.15,.14)
 for(let j=-2;j<3;j++)box(p,red,j*.475,.367,4.067,.249,.074,.013)
 box(p,dark,0,2.21,3.92,.02,2.641,.01)
 merge(p);p.children.forEach(a=>{a.castShadow=true;a.receiveShadow=true})
 ground(p,shadow,0,.02,0,4.7,11)
 return p
}


const garageCars=[
 {label:'1990 • Apex GT',trait:'COUPE  /  Fast acceleration',id:0,plate:'7RK 681',accel:7.4,steer:8.6,brake:27,pitch:1,roof:1.36,lamp:[.53,.816]},
 {label:'1990 • Meridian LX',trait:'SEDAN  /  Quick steering',id:2,plate:'5SD 402',accel:6.4,steer:9.8,brake:29,pitch:1.16,roof:1.56,lamp:[.64,.85]},
 {label:'1990 • Ridge 4×4',trait:'SUV  /  Strong braking',id:3,plate:'2GX 318',accel:5.9,steer:8.1,brake:36,pitch:.86,roof:1.96,lamp:[.82,.9]}
]
const colorset=[['Crimson',0xc8050a],['Cobalt',0x1248de],['Pearl',0xf1efe8],['Onyx',0x171b23],['Amber',0xff9905],['Lagoon',0x039e96],['Plum',0x862568]]
let slot=0,paints=[0,1,2],current=garageCars[0]
try{const saved=JSON.parse(localStorage.slipGarage)
 if(garageCars[saved.slot]&&Array.isArray(saved.paints)&&saved.paints.length===3&&saved.paints.every(n=>Number.isInteger(n)&&colorset[n])){slot=saved.slot;paints=saved.paints}
}catch{}
function choose(step=0,paint){
 if(mode!=='menu'||!chassis[3])return
 slot=(slot+step+garageCars.length)%garageCars.length
 if(paint!==undefined)paints[slot]=paint
 current=garageCars[slot]
 if(player)S.remove(player)
 const [name,color]=colorset[paints[slot]]
 if(!current.mesh){
  current.mesh=makeCar(color,current.id,current.plate)
  current.lights=[-1,1].map(side=>glow(current.mesh,side*current.lamp[0],current.lamp[1],2.56,0xff1206,1.14,.45,.33))
  current.highlight=glow(current.mesh,-.24,current.roof,.22,0xffedd8,2.2,1.34,.7)
 }
 player=current.mesh;lamps=current.lights;glint=current.highlight
 player.children.find(a=>a.name==='paint').material.color.setHex(color)
 S.add(player)
 $('picker').hidden=false;$('carName').textContent=current.label;$('trait').textContent=current.trait
 $('paintName').textContent=name
 document.querySelectorAll('#paint button').forEach((b,i)=>b.setAttribute('aria-pressed',String(i===paints[slot])))
 try{localStorage.slipGarage=JSON.stringify({slot,paints})}catch{}
}
colorset.forEach(([name,color],i)=>{
 let b=document.createElement('button');b.setAttribute('aria-label',name);b.title=name
 b.style.setProperty('--color','#'+color.toString(16).padStart(6,'0'));b.onclick=()=>choose(0,i)
 $('paint').insertBefore(b,$('paintName'))
})
$('prev').onclick=()=>choose(-1);$('next').onclick=()=>choose(1)
const intro=$('copy').innerHTML,route=$('tag').innerHTML
$('garage').onclick=()=>{
 mode='menu';init();$('panel').hidden=false;$('go').innerHTML='DRIVE <span>❯❯</span>'
 $('tag').innerHTML=route;$('title').textContent='SLIPSTREAM';$('copy').innerHTML=intro
 $('reset').hidden=$('garage').hidden=true;C.fov=39;choose()
}
function setup(){
 choose()
 const colors=[0x19696b,0xd5c9ad,0xd59924,0x353342,0x475c73,0xe8e5df,0x244b43,0x711625]
 let fleet=colors.map((c,i)=>makeCar(c,[2,3,1,1,2,2,3,1][i],['6BN 042','2JB 951','7CT 142','4AG 095','2FV 496','8YR 242','8HR 722','4HG 729'][i]))
 let truck=truckModel();let distant=colors.map((c,i)=>car(c,[1,2,0,1,1,1,2,0][i]))
 traffic=Array.from({length:52},(_,i)=>{let j=(i*5+Math.floor(i/5))%8,isTruck=i%10===2,o=new T.Group(),hi=isTruck?truck.clone():fleet[j].clone(),lo=distant[j].clone();o.add(hi,lo);S.add(o);let blink=box(o,flat(0xffaa11),0,.807,2.49,.29,.084,.04);blink.visible=false;if(isTruck)blink.position.z=4.02;return {o,hi,lo,blink,roll:0,isTruck,opp:i>=36}})
 init();C.fov=39;$('go').disabled=false;$('go').innerHTML='DRIVE <span>❯❯</span>';tick(performance.now())
}
let player,traffic,glint,lamps=[]

let ac,main,engine,wind,noise,muted=false,gear=0,shift=0
let samples=[0,1,2].map(i=>fetch(i+'.mp3').then(r=>r.arrayBuffer()))
function audioStart(){if(ac){ac.resume();return}
try{ac=new (window.AudioContext||window.webkitAudioContext)();main=ac.createGain();main.gain.value=muted?0:.8;main.connect(ac.createDynamicsCompressor()).connect(ac.destination)
noise=ac.createBuffer(1,ac.sampleRate*2,ac.sampleRate);let a=noise.getChannelData(0);for(let i=0;i<a.length;i++)a[i]=rand()*2-1
wind=play(noise,.01,1,0,true,700)
samples.forEach(async(v,i)=>{samples[i]=await ac.decodeAudioData(await v);if(!i){engine=play(samples[0],.01,1,0,true);engine.s.loopStart=.27;engine.s.loopEnd=6.72}})
}catch{}}
function play(buffer,volume,rate=1,pan=0,loop=false,cut=0,duration=0){if(!ac||!buffer||buffer.then)return
let s=ac.createBufferSource(),g=ac.createGain(),p=ac.createStereoPanner(),f=ac.createBiquadFilter();s.buffer=buffer;s.loop=loop;s.playbackRate.value=rate;p.pan.value=clamp(pan,-1,1);f.frequency.value=cut||19000;g.gain.value=volume;s.connect(f).connect(p).connect(g).connect(main);s.start()
if(duration){let t=ac.currentTime;g.gain.setValueAtTime(.001,t);g.gain.linearRampToValueAtTime(volume,t+duration*.2);g.gain.exponentialRampToValueAtTime(.001,t+duration);s.stop(t+duration)}
return {s,g,f,p}}
function sound(dt){if(!ac)return;let t=ac.currentTime,active=mode==='drive',n=Math.floor(v/15)
if(n!==gear&&active){if(n>gear)play(noise,.17,1,0,false,450,.21);gear=n;shift=.11}shift-=dt
if(engine){engine.s.playbackRate.setTargetAtTime((slow>0?.54:1)*current.pitch*(.61+v/112+(v%15)*.028),t,.075);engine.g.gain.setTargetAtTime(active?(shift>0?.15:boost?.94:.65):0,t,.07)}
wind.g.gain.setTargetAtTime(active?v*.002:0,t,.12);wind.f.frequency.setTargetAtTime(boost?2400:400+v*14,t,.08)}
let smokeMat=flat(0xd6d1c7,{map:blob,transparent:true,depthWrite:false})
let cloud=texture(128,128,c=>{let g=c.createRadialGradient(64,64,0,64,64,62);g.addColorStop(0,'#fff');g.addColorStop(1,'#fff0');c.fillStyle=g;c.fillRect(0,0,128,128)});smokeMat.map=cloud
let effects=[],skids=[],ember=flat(0xffbd45),tar=flat(0x302c2a)
function particle(x,z,spark){let a=mesh(spark?cube:plane,spark?ember:smokeMat.clone(),S,x,.22,z)
a.scale.setScalar(spark?.052:1);if(spark)a.scale.z=.32
effects.push({a,spark,x:(rand()-.5)*(spark?17:3),y:rand()*(spark?7:2),z:rand()*9,life:1})}
function skid(x,z){let a=ground(S,tar,x,.021,z,.175,1.3);skids.push(a)}
function fx(dt,d){effects=effects.filter(q=>{let {a,spark}=q;q.life-=dt*(spark?1.8:1);a.position.z+=d*.55+q.z*dt;a.position.x+=q.x*dt;a.position.y+=q.y*dt
if(spark){q.y-=dt*16;a.rotation.y=q.x*.11}else{a.scale.setScalar(1+(1-q.life)*4);a.material.opacity=q.life*.61;a.quaternion.copy(C.quaternion)}
if(q.life<=0){S.remove(a);if(!spark)a.material.dispose();return false}return true})
skids=skids.filter(a=>{a.position.z+=d;if(a.position.z>15){S.remove(a);return false}return true})}
let nextChange=120,braking=false,mode='menu',keys={},v,x,vx,distance,health,fuel,boost,combo,points,slow,inv,spin,shake,notice,chain,camX,best=0,clock=0
try{best=+localStorage.rush68||0}catch{}
function spawn(t,z){let options=t.opp?[-19,-15,-11]:[-6,-2,2,6],possible
do{possible=options.filter(l=>!traffic.some(k=>k!==t&&k.opp===t.opp&&k.lane===l&&Math.abs(k.z-z)<(t.opp?15:22)));if(!possible.length)z-=12}while(!possible.length)
t.turn=0;t.blink.visible=false;t.lane=possible[Math.floor(rand()*possible.length)];t.z=z;t.speed=t.opp?-31:21+(6-t.lane)*.68;t.x=t.lane;t.vx=t.rot=0;t.passed=false;t.o.rotation.y=t.opp?PI:0}
function init(){x=camX=-2;vx=distance=slow=inv=spin=shake=notice=points=chain=0;nextChange=120;v=35;braking=false;fuel=66;health=3;combo=1;boost=false;gear=2;keys={};fx(10,100)
traffic.forEach(t=>t.z=999);traffic.forEach((t,i)=>spawn(t,t.opp?-(i-36)*17:-24-i*7.35))
;[-6,2,6,-2].forEach((l,i)=>{let t=traffic[i];t.lane=t.x=l;t.z=-[18,12,25,47][i];t.speed=21+(6-l)*.68})
$('best').textContent='Best  /  '+best.toLocaleString()+' pts';$('top').innerHTML='<i></i> Interstate Rush &nbsp; / &nbsp; 1990';$('msg').textContent='';$('flash').style.opacity=0}
function screen(m){mode=m;updateTape();$('picker').hidden=true;$('garage').hidden=m==='drive';keys={};let run=m==='drive';document.body.classList.toggle('playing',run);$('touch').hidden=!run||!matchMedia('(pointer:coarse),(max-width:800px)').matches
$('pause').hidden=$('hud').hidden=!run;$('reset').hidden=m!=='pause';$('msg').hidden=!run
if(!run){$('tag').textContent=m==='pause'?'INTERSTATE 68   /   RUN SUSPENDED':'INTERSTATE 68   /   '+(distance/1000).toFixed(2)+' KM';$('title').textContent=m==='pause'?'PAUSED':'WRECKED';$('copy').textContent=Math.floor(points).toLocaleString()+' points  ·  '+(distance/1609).toFixed(2)+' miles';$('go').innerHTML=(m==='pause'?'RESUME':'RETRY')+' <span>❯❯</span>';$('best').textContent='Best  /  '+best.toLocaleString()+' pts';$('flash').style.opacity=0}}
const deck=new Audio('fm.mp3')
deck.loop=true;deck.volume=.32
let enabled=true
try{enabled=localStorage.slipTape!=='off'}catch{}
function updateTape(){
 $('tape').setAttribute('aria-pressed',String(enabled))
 $('station').textContent=enabled?'SIDE A':'TAPE OFF'
 deck.muted=muted
 if(!enabled||mode==='pause'||document.hidden)deck.pause()
 else if(deck.paused)deck.play().catch(()=>{})
}
$('tape').setAttribute('aria-pressed',String(enabled));$('station').textContent=enabled?'SIDE A':'TAPE OFF'
$('tape').onclick=()=>{enabled=!enabled;try{localStorage.slipTape=enabled?'on':'off'}catch{}updateTape()}
document.addEventListener('visibilitychange',()=>{if(document.hidden)deck.pause();else if(mode==='drive')updateTape()})
function start(){if(!player)return;audioStart();if(mode!=='pause')init();screen('drive')}
$('go').onclick=start;$('reset').onclick=()=>{init();start()};$('pause').onclick=()=>screen('pause')
$('sound').onclick=()=>{muted=!muted;deck.muted=muted;if(ac)main.gain.value=muted?0:.8;$('wave').setAttribute('d',muted?'M16 9l6 6m0-6-6 6':'M15 8q4 4 0 8M18 5q7 7 0 14')}
onkeydown=e=>{
if(mode==='menu'&&['ArrowLeft','ArrowRight','KeyA','KeyD'].includes(e.code)){
 e.preventDefault();if(!e.repeat)choose(['ArrowLeft','KeyA'].includes(e.code)?-1:1);return}
if(e.code==='Enter'&&e.target.tagName==='BUTTON'&&e.target.offsetWidth)return
if(['Space','ArrowDown','ArrowLeft','ArrowRight','ArrowUp'].includes(e.code))e.preventDefault();if(e.repeat)return
if(['KeyP','Escape'].includes(e.code)){if(mode==='drive')screen('pause');else if(mode==='pause')start();return}
if(mode!=='drive'&&['Enter','Space'].includes(e.code)){start();return}keys[e.code]=true}
onkeyup=e=>keys[e.code]=false
onblur=()=>{if(mode==='drive')screen('pause')}
document.querySelectorAll('[data-k]').forEach(a=>{a.onpointerdown=e=>{a.setPointerCapture(e.pointerId);keys[a.dataset.k]=true;a.classList.add('down')};a.onlostpointercapture=()=>{keys[a.dataset.k]=false;a.classList.remove('down')}})
function say(s){$('msg').textContent=s;notice=1.12}
function hit(t,side){if(inv>0)return
health--;inv=2.55;slow=health?.52:1.24;shake=1;spin=side*(health?.48:1);combo=1;vx=-side*5;v=Math.max(16,v*.53)
if(t){t.vx=side*8;t.rot=side*(3+rand()*2);t.speed=v+7;t.passed=true}
for(let i=0;i<48;i++)particle(x+side,-1,i<34)
play(samples[2],.58,.86,side*.45);play(samples[1],1,.83+rand()*.22,side*.3);play(noise,.42,1,0,false,2400,.48);say(health?'IMPACT   /   '+health+' LEFT':'WRECKED')}
function advance(real){
slow-=real;let dt=real*(slow>0?.33:1);inv-=dt;shake=Math.max(0,shake-real*1.65);notice-=real;chain-=dt;if(chain<=0)combo=1
if(!health&&slow<=0){best=Math.max(best,Math.floor(points));try{localStorage.rush68=best}catch{}screen('end');return}
let steer=+(!!(keys.ArrowRight||keys.KeyD))-+(!!(keys.ArrowLeft||keys.KeyA)),brake=keys.ArrowDown||keys.KeyS
if(brake&&v>32&&!braking)play(samples[2],.37,1.16)
braking=brake
let was=boost;boost=!!(keys.Space||keys.ShiftLeft)&&!brake&&fuel>(was?0:4)&&inv<1.6
if(boost&&!was)play(noise,.41,1,0,false,2200,.75)
fuel=clamp(fuel+dt*(boost?-28:1.65),0,100)
let target=health?brake?15:boost?75:Math.min(59,44+distance*.0025):0
v+=clamp(target-v,-dt*(brake?current.brake:12),dt*(boost?21:current.accel))
let d=v*dt;distance+=d;if(health)points+=d*(boost?2:1)
vx+=(steer*current.steer-vx)*Math.min(1,dt*(steer?9:12));x+=vx*dt
if(Math.abs(x)>7.17){if(Math.abs(vx)>4)hit(null,Math.sign(x));x=clamp(x,-7.17,7.17);vx*=-.25}
camX+=(x-camX)*(1-Math.exp(-dt*6))
if(inv>1.65||brake&&v>27){for(let s of [-1,1]){skid(x+s*.87,1.42);if(rand()<.45)particle(x+s,1.8,false)}}
if(distance>nextChange){
nextChange=distance+85+rand()*70
let t=traffic.find(a=>!a.isTruck&&!a.opp&&!a.rot&&!a.turn&&a.z< -48&&a.z> -96)
if(t){let dest=t.lane+(t.lane===6?-4:t.lane===-6?4:rand()<.5?4:-4)
if(!traffic.some(a=>a!==t&&Math.abs(a.z-t.z)<24&&Math.abs(a.x-dest)<3)){
t.from=t.lane;t.lane=dest;t.turn=2.45;t.blink.position.x=Math.sign(dest-t.x)*.68
}}}
for(let t of traffic){let prev=t.z;
if(t.turn&&!t.rot){t.turn=Math.max(0,t.turn-dt);let u=clamp(1-t.turn/1.6,0,1);t.x=t.from+(t.lane-t.from)*u*u*(3-2*u);t.o.rotation.y=-Math.sin(u*PI)*.12*Math.sign(t.lane-t.from);t.blink.visible=t.turn>0&&t.turn%.46>.22}
else t.blink.visible=false
if(!t.opp&&!t.rot)for(let a of traffic)if(a!==t&&!a.rot&&a.lane===t.lane&&a.z<t.z&&t.z-a.z<10)t.speed=Math.min(t.speed,a.speed)

if(!t.opp&&t.rot&&Math.abs(t.z)<24){
for(let other of traffic)if(other!==t&&!other.rot&&!other.opp&&Math.abs(other.z-t.z)<4.2&&Math.abs(t.x-other.x)<1.91){
let side=Math.sign(other.x-t.x)||1;other.rot=side*2.8;other.vx=side*5;other.speed*=.6;other.passed=true
for(let j=0;j<14;j++)particle(other.x,other.z,j<10)
play(samples[1],.31,1.2,side*.6)
}}
t.z+=d-t.speed*dt;t.x+=t.vx*dt
if(t.rot){t.speed=Math.max(1,t.speed-dt*7);t.o.rotation.y+=t.rot*dt;t.vx*=1-dt*.85;t.x=clamp(t.x,-7,7)}
if(t.z>19||t.z< -370){spawn(t,-274-rand()*40);continue}
if(t.opp)continue
let dx=t.x-x,dist=Math.abs(dx)
if(!t.rot&&Math.abs(t.z)<(t.isTruck?6.16:4.52)&&dist<(t.isTruck?2.21:1.94)&&health)hit(t,Math.sign(dx)||1)
if(!t.passed&&prev<=1&&t.z>1){t.passed=true
if(dist<6){
let whoosh=play(noise,.68/(dist+.5),1,dx/4,false,1650,.59)
if(whoosh){whoosh.f.frequency.exponentialRampToValueAtTime(280,ac.currentTime+.55);whoosh.p.pan.linearRampToValueAtTime(Math.sign(dx),ac.currentTime+.42)}
}
if(dist<3.35&&inv<0&&health){let score=250*combo;points+=score;fuel=Math.min(100,fuel+22);say('CLOSE PASS   +'+score);chain=4;combo=Math.min(combo+1,8)}}
}
fx(dt,d);$('gear').textContent='D'+(1+Math.floor(v/15));$('rev').style.width=(35+60*(v%15)/15)+'%';$('speed').textContent=String(Math.round(v*2.237)).padStart(3,'0');$('fill').style.width=fuel+'%';$('status').textContent=boost?'BOOSTING':'BOOST';$('top').innerHTML='<strong>'+Math.floor(points).toLocaleString()+'</strong>  ×'+combo+'<br><span style="color:#ff562c">'+'▰ '.repeat(health)+'</span>'+'▱ '.repeat(3-health)
$('msg').style.opacity=clamp(notice*4,0,1);$('flash').style.opacity=shake*.64
}
function render(dt){
let menu=mode==='menu',portrait=C.aspect<1
if(menu){distance+=dt*8;clock+=dt}
road(distance)
for(let t of traffic){t.o.visible=t.z<8&&!(t.z>4.85&&Math.abs(t.x-camX)<2.5)&&t.z> -244;t.o.position.set(t.x,0,t.z)
t.hi.visible=(t.isTruck||t.z> -46);t.lo.visible=!t.hi.visible
if(t.hi.visible&&t.o.visible){t.roll=(t.roll+dt*Math.abs(t.speed)/.356*(slow>0?.33:1))%(PI*2);for(let a of t.hi.children)if(a.name==='rim')a.rotation.x=-t.roll}}
for(let a of player.children)if(a.name==='rim')a.rotation.x=-distance/.356
for(let lamp of lamps)lamp.material.opacity=braking?.94:.25
glint.material.opacity=menu?.055:Math.max(0,.68-Math.abs(vx)*.075)*(.77+.23*Math.cos(distance*.14))
glint.position.x=-.26+Math.sin(distance*.048)*.105
sun.target.position.set(0,0,-14);sun.position.set(-7,14,-47)
player.position.set(x,0,0)
player.rotation.y=menu?0:-vx*.019+spin*Math.sin(clamp((2.55-inv)/1.08,0,1)*PI)*(health?1.25:3.8)
player.rotation.z=-vx*.004
let f=menu?(portrait?49:39):portrait?65:boost?58:43+v*.08
C.fov+=(f-C.fov)*(1-Math.exp(-dt*6));C.updateProjectionMatrix()
let q=shake*.22
if(menu){C.position.set(x+(portrait?2.45:3.55)+Math.sin(clock*.26)*.32,portrait?2.6:1.87,portrait?Math.max(10,5.15/C.aspect):7.6);C.lookAt(x-(portrait?.36:3.32*C.aspect/1.77),portrait?2.38:1.29,0)}
else{C.position.set(camX+.58+Math.sin(distance*.02)*.17+(rand()-.5)*q,portrait?6:4.86+.017*Math.sin(distance*.27)+(rand()-.5)*q,portrait?11.8:11.1);C.lookAt(camX*.89-.31,0,portrait?-4.5:-5.9)}
sky.repeat.set(Math.min(1,C.aspect*.48),.68);sky.offset.set(.5-sky.repeat.x*.5+(menu?-.13:camX*.005),menu?.015:-.234)
R.render(S,C)}
let lag=0,last=performance.now()
function tick(t){let elapsed=t-last;if(mode!=='pause'&&elapsed>42&&elapsed<1200)lag++;else lag=Math.max(0,lag-.25);if(lag>12){if(sun.shadow.mapSize.x>1024){sun.shadow.mapSize.set(1024,1024);if(sun.shadow.map)sun.shadow.map.dispose();sun.shadow.map=null;}let ratio=R.getPixelRatio();if(ratio>.55)R.setPixelRatio(Math.max(.55,ratio*.76));lag=0}let dt=clamp(elapsed*.001,.001,.12);last=t;if(mode==='drive'){let n=Math.ceil(dt/.022);for(let i=0;i<n&&mode==='drive';i++)advance(dt/n)}sound(dt);if(mode!=='pause')render(dt);requestAnimationFrame(tick)}
$('go').disabled=true;$('go').textContent='LOADING…'
vehicles().then(setup).catch(e=>{$('copy').textContent=e.message;console.error(e)})
