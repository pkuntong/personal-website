const T=THREE,V=(...a)=>new T.Vector3(...a),scene=new T.Scene,camera=new T.PerspectiveCamera(55,1,.045,700),render=new T.WebGLRenderer({canvas:view,antialias:true}),{sin,cos,PI,abs,max,min,exp}=Math,clamp=T.MathUtils.clamp,tau=2*PI
const film=createLens(T,render)
let seed=34,rnd=()=>((seed=seed*16807%2147483647)/2147483647)
let performanceMode=false,scale=1,slow=0,fast=0;onresize=()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();render.setPixelRatio(scale*(performanceMode?.74:1)*min(devicePixelRatio,1.55,Math.sqrt(2500000/(innerWidth*innerHeight))));render.setSize(innerWidth,innerHeight)};onresize()
function tex(file){let t=new T.TextureLoader().load(file);t.colorSpace=T.SRGBColorSpace;t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=8;return t}
const sky=tex('sky.jpg');sky.mapping=T.EquirectangularReflectionMapping;scene.environment=scene.background=sky;scene.fog=new T.FogExp2(0xc8bcb1,.0063)
let sun=new T.DirectionalLight(0xffdfb3,3.85);scene.add(sun,sun.target,new T.HemisphereLight(0xc9dafc,0xc5906e,.83));render.shadowMap.enabled=sun.castShadow=true;render.shadowMap.type=T.PCFSoftShadowMap;Object.assign(sun.shadow.camera,{left:-17,right:17,top:17,bottom:-17,near:.2,far:95});sun.shadow.mapSize.set(innerWidth<850?1024:1536,innerWidth<850?1024:1536);sun.shadow.bias=-.00025;sun.shadow.normalBias=.012
function mesh(g,m,parent=scene){let o=new T.Mesh(g,m);parent.add(o);o.receiveShadow=true;return o}
let mat=c=>new T.MeshStandardMaterial({color:c,roughness:.72,side:T.DoubleSide})
function paint(w,h,fn){let a=document.createElement('canvas');a.width=w;a.height=h;fn(a.getContext('2d'));let t=new T.CanvasTexture(a);t.colorSpace=T.SRGBColorSpace;return t}
function label(str,bg,fg,w=512,h=128){return paint(w,h,c=>{c.fillStyle=bg;c.fillRect(0,0,w,h);c.fillStyle=fg;c.font='italic 1000 '+h*.83+'px Arial';c.textAlign='center';c.fillText(str,w/2,h*.8,w*.87)})}
const path=new T.CatmullRomCurve3([[0,0],[0,-85],[42,-126],[115,-95],[160,-129],[207,-102],[180,-38],[92,-50],[66,-12],[151,34],[127,92],[43,111],[-6,70]].map(([x,z])=>V(x,0,z)),true);path.arcLengthDivisions=3000
const L=path.getLength(),wrap=d=>(d%L+L)%L,pt=d=>path.getPointAt(wrap(d)/L),dir=d=>pt(d+.3).sub(pt(d-.3)).normalize(),right=f=>V(-f.z,0,f.x),curve=d=>dir(d+5).sub(dir(d-5)).dot(right(dir(d)))/10
let difficulty=1,storm=false
const classes=['CLUB','PRO','ELITE']
const turns=Float32Array.from({length:2048},(_,i)=>curve(i*L/2048))
function bend(d){return turns[Math.floor(wrap(d)*2048/L)]}
function approach(d,grip){
 let safe=1089
 for(let j=0;j<=32;j+=4)safe=min(safe,grip/(abs(bend(d+j))+.0007)+j*(storm?22:28))
 return Math.sqrt(safe)
}
function ground(d,x=0){let u=wrap(d),a=tau*u/L,y=3*sin(a*4)+1.8*sin(a*7)+.6*sin(a*12)
for(let [p,h,w] of [[52,3,9],[188,2.5,9],[277,4,11],[405,2,8],[428,2,8],[535,3,10],[673,4,12],[760,1.4,6],[775,1.4,6],[790,1.4,6],[895,3,10]])if(p<L-22)y+=h*exp(-(((u-p)/w)**2))
let rough=sin(a*113+x*.52)*sin(a*23+x*1.9)*.026+sin(a*199-x*1.3)*.013
let rut=sin(6.3*x+.83*sin(a*14)+.61*sin(a*4))
return y+rough+max(0,abs(x)-3)**2*.092-.054*max(0,rut)**3+.011*sin(a*222+x)*sin(x*4)}
function loc(d,x=0){let p=pt(d).addScaledVector(right(dir(d)),x);p.y=ground(d,x);return p}
render.toneMapping=T.ACESFilmicToneMapping;render.toneMappingExposure=1.02
let dirt=tex('dirt.jpg'),N=Math.round(L*1.24),M=60,positions=[],uv=[],route=[],rgb=[],idx=[]
function sideY(d,x){let w=max(0,abs(x)-6);return ground(d,clamp(x,-6,6))+w*(.18+.19*sin(d*.082)+.095*cos(x*.53))-.018*w*w-.085*max(0,w-6)**2}
for(let i=0;i<=N;i++){
 let d=L*i/N,p=pt(d),r=right(dir(d))
 for(let j=0;j<=M;j++){
 let x=(j-30)*.3;if(abs(x)>7)x+=Math.sign(x)*(abs(x)-7)**2*3.7
 let q=p.clone().addScaledVector(r,x),edge=abs(x)+.25*sin(d*.7)+rnd()*.44>6.4,h=sideY(d,x)+(edge?.19:.018)*rnd(),v=(.97+.13*sin(x*3+sin(d*.15))+.1*sin(d*.37+x)+rnd()*.11)*(edge?.84:1)
 positions.push(q.x,h,q.z);route.push(.5+x/12,i/N);uv.push(x/6+.027*sin(d*.22),i/N*Math.round(L/8));rgb.push(v,edge?v*1.21:v,edge?v*.83:v)
 let k=i*(M+1)+j;if(i*j)idx.push(k-M-2,k-M-1,k,k-M-2,k,k-1)
 }}
let geo=new T.BufferGeometry;for(let [a,b,n] of [['position',positions,3],['uv',uv,2],['route',route,2],['color',rgb,3]])geo.setAttribute(a,new T.Float32BufferAttribute(b,n));geo.setIndex(idx);geo.computeVertexNormals()
// Split the circuit into independent sections so distant bends do not submit their terrain.
// One 8-bit contact map per race. X is lateral tyre position, Y is course progress.
const tread=new Uint8Array(192*4096),marks=new T.DataTexture(tread,192,4096,T.RedFormat)
marks.wrapT=T.RepeatWrapping;marks.magFilter=marks.minFilter=T.LinearFilter;marks.needsUpdate=true
function imprint(r){
 let d=r.d-.72, x=r.x-r.dx*.024, gap=d-r.trackD
 if(r.air>.07||r.v<1||!Number.isFinite(gap)||gap>7){r.trackD=d;r.trackX=x;return}
 if(gap<.2)return
 let count=Math.ceil(gap/.19)
 for(let i=1;i<=count;i++){
  let t=i/count, row=Math.floor(wrap(r.trackD+gap*t)*4096/L),col=96+(r.trackX+(x-r.trackX)*t)*16
  for(let j=Math.floor(col)-1;j<=Math.ceil(col)+1;j++){
   let k=row*192+j
   tread[k]=min(255,tread[k]+Math.round((row%2?111:154)*max(0,1-abs(j-col)/1.85)))
  }
 }
 r.trackX=x;r.trackD=d;marks.needsUpdate=true
}

let verge=tex('stubble.webp')
let gravel=tex('loam.webp')
let trail=new T.MeshStandardMaterial({map:dirt,bumpMap:dirt,bumpScale:.115,vertexColors:true,roughness:.86,side:T.DoubleSide})
trail.onBeforeCompile=shader=>{
 shader.uniforms.rain={get value(){return storm?1:0}}
 shader.uniforms.marks={value:marks}
 shader.vertexShader='attribute vec2 route; varying vec2 imprintUV;\n'+shader.vertexShader.replace('#include <uv_vertex>','#include <uv_vertex>\n imprintUV=route;')
 shader.uniforms.verge={value:verge}
 shader.uniforms.gravel={value:gravel}
 shader.fragmentShader='uniform float rain; varying vec2 imprintUV; uniform sampler2D marks; uniform sampler2D gravel; uniform sampler2D verge;\n'+shader.fragmentShader
 shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
 #include <map_fragment>
 float rutShade=texture2D(marks,imprintUV).r;
 float lip=texture2D(marks,imprintUV+vec2(.0052,0.)).r-texture2D(marks,imprintUV-vec2(.0052,0.)).r;
 diffuseColor.rgb*=1.-rutShade*.37+lip*.24;
 vec3 fleck=texture2D(gravel,vMapUv*vec2(2.57,3.71)).rgb;
 float bank=smoothstep(.38,1.02,abs(vMapUv.x)+.085*sin(vMapUv.y*2.769));
 vec3 loose=texture2D(gravel,vMapUv*vec2(1.52,1.86)).rgb;
 diffuseColor.rgb=mix(diffuseColor.rgb,loose*.84,bank*.94);
 float patches=texture2D(map,vMapUv*.26).g;
 diffuseColor.rgb*=clamp(vec3(.69)+fleck*1.67+patches*.92,vec3(.58),vec3(1.52));
 float shoulder=smoothstep(.99,1.25,abs(vMapUv.x)+.1*sin(vMapUv.y*2.01)+.24*(fleck.g-.1));
 vec3 hedge=texture2D(verge,vMapUv*vec2(1.7,2.4)).rgb;
 diffuseColor.rgb=mix(diffuseColor.rgb,hedge*(.52+patches*1.8),shoulder);
 float slick=(1.-shoulder)*smoothstep(.045,.18,patches+rutShade*.07);
 float puddle=rain*(1.-shoulder)*smoothstep(.105,.161,patches+.056*rutShade+.023*fleck.g+.028*sin(vMapUv.x*38.+vMapUv.y));
 diffuseColor.rgb*=1.-slick*.25;
 diffuseColor.rgb*=mix(vec3(1.),vec3(.46,.55,.61),rain)*(1.-.27*puddle);
 `).replace('#include <roughnessmap_fragment>',`
 float roughnessFactor=mix(clamp(.95-.37*slick+fleck.g*.16,.48,1.),.46-.31*puddle+.17*shoulder,rain);
 `).replace('#include <normal_fragment_maps>',`
 #include <normal_fragment_maps>
 normal=normalize(mix(normal,normalize(vNormal),.88*puddle)); normal=perturbNormalArb(-vViewPosition,normal,vec2(dFdx(rutShade),dFdy(rutShade))*(-.015),faceDirection);


 `)
}
for(let start=0;start<N;start+=46){
 let tile=new T.BufferGeometry(),offset=start*(M+1),end=(min(start+46,N)+1)*(M+1)
 for(let key in geo.attributes){let a=geo.attributes[key],k=a.itemSize;tile.setAttribute(key,new T.BufferAttribute(a.array.slice(offset*k,end*k),k))}
 tile.setIndex(idx.slice(start*M*6,(start+46)*M*6).map(n=>n-offset));mesh(tile,trail)
}
// Fit the foothill mesh beneath the entire course, including between adjacent turns.
const groundGrid=new T.PlaneGeometry(660,630,218,210);groundGrid.rotateX(-PI/2);groundGrid.translate(92,0,-12)
const forestSites=[]
const corridor=Array.from({length:480},(_,i)=>loc(L*i/480))
const hg=groundGrid.attributes.position,albedo=[]
for(let i=0;i<hg.count;i++){
 let x=hg.getX(i),z=hg.getZ(i),near=Infinity,shelf=-8
 for(let j=0;j<corridor.length;j++){
  let p=corridor[j],r=(x-p.x)**2+(z-p.z)**2
  if(r<near){near=r;shelf=p.y}
 }
 near=Math.sqrt(near)
 let roll=sin(x*.095+z*.023)*cos(z*.1)*2.6+sin(x*.044-z*.081)*2.4+sin(.036*z+.035*x)*3+rnd()*.8
 let shoulder=clamp((near-8)/13,0,1)
 let hill=-3+roll+min(18,near*.12)*(1+.38*sin(x*.063)+.51*cos(z*.054))
 hg.setY(i,shelf-4+shoulder*(hill-shelf+4))
 if(near>17&&near<166&&i%3===0&&sin(x*.115+z*.013)+sin(z*.172-x*.1)+.87*cos(x*.287-z*.28)>-.46)forestSites.push(V(x,hg.getY(i),z))
 let k=.41+sin(x*.144+z*.11)*.073+roll*.026+.17*rnd()
 albedo.push(k,k*.92,k*.71)
}
groundGrid.setAttribute('color',new T.Float32BufferAttribute(albedo,3));groundGrid.computeVertexNormals()
let fallow=tex('stubble.webp');fallow.repeat.set(94,90)
const base=mesh(groundGrid,new T.MeshLambertMaterial({map:fallow,vertexColors:true}))
let scenery=[]
function batch(g,m,n,fn,shadow=false){
 let tiles=new Map
 for(let i=0;i<n;i++){
  let a=new T.Object3D,c=fn(a,i);a.updateMatrix()
  let key=Math.floor(a.position.x/40)+','+Math.floor(a.position.z/40)
  if(!tiles.has(key))tiles.set(key,[])
  tiles.get(key).push([a.matrix,c])
 }
 for(let tile of tiles.values()){
  let o=new T.InstancedMesh(g,m,tile.length);scene.add(o);o.castShadow=shadow;o.receiveShadow=true
  tile.forEach(([matrix,c],i)=>{o.setMatrixAt(i,matrix);if(c)o.setColorAt(i,new T.Color(c))})
  o.computeBoundingSphere();o.userData.range=n==11600?36:n==forestSites.length?223:n>=7500?44:n==6200?74:160;scenery.push(o)
 }}
function place(a,d,x,h){a.position.copy(loc(d,x));a.position.y=sideY(d,x)+h;let f=dir(d);a.rotation.y=Math.atan2(-f.x,-f.z)}
let box=new T.BoxGeometry()
const marker=mat(0xffffff)
marker.map=paint(64,512,c=>{
 c.fillStyle='#fff';c.fillRect(0,0,64,512)
 c.fillStyle='#33271e';for(let j of [48,82])c.fillRect(0,j,64,15)
 for(let i=0;i<2400;i++){let y=(i*.618%1)*512;c.fillStyle='rgba(58,28,10,'+(.05+.64*(y/512)**3)+')';c.fillRect((i*13.46)%64,y,2,2+i%11)}
})
batch(new T.CylinderGeometry(.37,.49,1,10),marker,Math.floor(L/4)*2,(a,i)=>{place(a,Math.floor(i/2)*4,(i%2?1:-1)*5.85,.276+.05*sin(i*15));a.scale.set(.083,.74,.083);a.rotation.z=(i%2?-1:1)*(.14+.13*sin(i*11));a.rotation.x=.09*sin(i*7);return i%6<2?0xff4812:0xffdd46},true)
batch(new T.IcosahedronGeometry(1,0),mat(0xffffff),8000,(a,i)=>{
 let d=rnd()*L,x=(rnd()**.34*7.2)*(i%2?1:-1),h=.012+rnd()**4*(abs(x)>5.3?.106:.038)
 place(a,d,x,.002);a.rotation.y+=rnd()*4;a.scale.set(h,h*.65,h*1.54);return [0x492b1d,0x6f4730,0x955d39,0x46291b][~~(rnd()*4)]})
// Vary each tree's trunk and scaffold, with leaf clusters at the branch tips.
const limbs=[],sprigs=[],Y=V(0,1,0)
function limb(a,b,r){
 const len=a.distanceTo(b)
 limbs.push([a.clone().lerp(b,.5),V().subVectors(b,a).normalize(),len,r])
}
for(let j=0;j<148;j++){
 const d=(j+rnd()*.85)*L/148,x=(j%2?1:-1)*(10.3+rnd()*4.7)
 if([0,15,33,74,150,205,252,309,397,457,520,585,639,696,774,841,902].some(k=>abs(d-k)<6))continue
 const root=loc(d,x);root.y=sideY(d,x)-.69
 const h=4.2+rnd()*5.9,trunk=root.clone().add(V(h*.075*(rnd()-.5),h*.27,h*.06*(rnd()-.5)))
 const fork=trunk.clone().add(V(h*.12*(rnd()-.5),h*.165,h*.15*(rnd()-.5)))
 limb(root,trunk,h*.046);limb(trunk,fork,h*.033)
 const rotation=rnd()*tau
 for(let k=0;k<7;k++){
  let a=rotation+k*2.4,w=h*(.165+rnd()*.21),start=k<2?trunk:fork
  let knuckle=start.clone().add(V(cos(a)*w*.65,h*(.115+.15*rnd()),sin(a)*w*.65))
  limb(start,knuckle,h*.019)
  for(let s of [-1,1]){
   let a2=a+s*.71,tip=knuckle.clone().add(V(cos(a2)*w*.54,h*(.12+rnd()*.15),sin(a2)*w*.54))
   limb(knuckle,tip,h*.011)
   for(let l=0;l<3;l++){
    let size=h*(.299+rnd()*.158)
    let pos=tip.clone().add(V((rnd()-.5)*size*.35,l*.043*h,(rnd()-.5)*size*.39))
    sprigs.push([pos,size,a2+l*2.13,rnd()*.73-.35, .31+.18*l+.27*rnd()])
   }
  }
 }
}
const trunkMaterial=mat(0x705340);trunkMaterial.roughness=1
trunkMaterial.map=tex('loam.webp');trunkMaterial.map.repeat.set(1,3);trunkMaterial.color.set(0xb2a7a0)
batch(new T.CylinderGeometry(.57,1,1,7,1,true),trunkMaterial,limbs.length,(o,i)=>{
 let [p,n,l,r]=limbs[i];o.position.copy(p);o.quaternion.setFromUnitVectors(Y,n);o.scale.set(r,l+1.18*r,r)
},true)
const frond=tex('branch.webp');frond.wrapS=frond.wrapT=T.ClampToEdgeWrapping;frond.anisotropy=2
const crown=new T.MeshLambertMaterial({map:frond,side:T.DoubleSide,alphaTest:.39,emissive:0x211e09})
const leaf=new T.PlaneGeometry(1,1,3,3),lv=leaf.attributes.position
for(let i=0;i<lv.count;i++)lv.setZ(i,.6*lv.getX(i)**2+.37*lv.getY(i)**2)
leaf.computeVertexNormals()
batch(leaf,crown,sprigs.length,(o,i)=>{
 let [p,size,a,b,k]=sprigs[i];o.position.copy(p);o.rotation.set(b+.32,a,b,'YXZ');o.scale.setScalar(size)
 return new T.Color(k*1.22,k*1.13,k*.85)
},true)
// Distant hills use the cheaper skyline silhouettes.
let treeMat=new T.MeshLambertMaterial({map:tex("oak.png"),alphaTest:.44,side:T.DoubleSide})
treeMat.onBeforeCompile=shader=>{
 shader.fragmentShader=shader.fragmentShader.replace('#include <fog_fragment>',`
 #ifdef USE_FOG
 float haze=1.-exp(-fogDensity*fogDensity*vFogDepth*vFogDepth);
 gl_FragColor.rgb=mix(gl_FragColor.rgb,fogColor*vec3(.78,.80,.84),haze);
 #endif
 `)
}
batch(new T.PlaneGeometry(),treeMat,188,(a,i)=>{let d=rnd()*L,x=(15+rnd()*2.3)*(rnd()<.5?1:-1),h=6+rnd()*10;place(a,d,x,h*.45-1.3);a.rotation.y+=PI/2+(rnd()-.5)*1.2;a.scale.set(h*(1+rnd()*.35),h,1)})
const groveSeed=seed
batch(new T.PlaneGeometry(),treeMat,forestSites.length,(a,i)=>{
 let p=forestSites[i],h=3+rnd()*7
 a.position.copy(p).add(V(rnd()*3-1.5,h*.5-.8,rnd()*3-1.5))
 a.scale.set(h*(1.15+rnd()*.68),h,1)
 a.rotation.y=Math.atan2(p.x-90,p.z+10)+rnd()*.95-.475
 return [0xe7cc9a,0xb3af99,0xcfbd87,0xffedbb][i%4]
})
seed=groveSeed
// Curved tussocks with warm tips and nearly black roots on the bank.
let blades=[],tints=[],faces=[]
for(let i=0;i<14;i++){
 const a=i*2.4,dx=sin(a),dz=cos(a),x=rnd()*.29*dx,z=rnd()*.29*dz,h=.15+rnd()*.45,w=.006+rnd()*.009,l=.11+rnd()*.25,b=blades.length/3
 for(let [u,v] of [[0,-1],[0,1],[.58,-.58],[.58,.58],[1,0]]){
  blades.push(x+l*dx*u*u+v*w*dz,h*u,z+l*dz*u*u-v*w*dx)
  let k=.22+u*.78;tints.push(k,k*.82,k*.43)
 }
 faces.push(b,b+1,b+2,b+2,b+1,b+3,b+2,b+3,b+4)
}
let tuft=new T.BufferGeometry;tuft.setAttribute('position',new T.Float32BufferAttribute(blades,3));tuft.setAttribute('color',new T.Float32BufferAttribute(tints,3));tuft.setIndex(faces);tuft.computeVertexNormals()
batch(tuft,new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide,emissive:0x33250f}),11600,(o,i)=>{
 let d=rnd()*L,x=(6.03+rnd()**1.4*4.6)*(i%2?1:-1);place(o,d,x,.014);o.rotation.y+=rnd()*tau;o.scale.setScalar(.35+rnd()*.81)
 return [0xcea060,0xc79b68,0xb4a960,0xc9ad7c][i%4]
})
function barrier(d,x,h,w,t,l,m){let a=mesh(new T.BoxGeometry(w,t,l),m);place(a,d,x,h);a.castShadow=true;a.rotation.order="YXZ";a.rotation.x=Math.atan((sideY(d+.7,x)-sideY(d-.7,x))/1.4);return a}
let signs=['REDLINE','SIERRA','MX  450'].map((s,i)=>new T.MeshBasicMaterial({map:label(s,['#ec3816','#17171b','#f3f1e4'][i],i==2?'#161616':'white')}))
for(let i=24;i<L-20;i+=92)for(let j=0;j<7;j++)barrier(i+j*3.1,(i-24)%184?6.35:-6.35,.51,.28,.91,3,signs[~~(j/3)])

const gatePanel=new T.MeshBasicMaterial({map:label('REDLINE   /   MX','#161619','white',960)})
const gateBody=mat(0x141419)
barrier(0,0,6.1,13,1.65,.58,[gateBody,gateBody,gateBody,gateBody,gatePanel,gatePanel])
for(let side of [-1,1]){
 const g=barrier(0,side*6,2.65,.75,5.4,.75,gateBody)
 g.rotation.x=0
 for(let k of [-1,1]){
  let strip=mesh(new T.PlaneGeometry(.56,4.62),new T.MeshStandardMaterial({map:paint(128,1024,c=>{
   c.fillStyle='#18181b';c.fillRect(0,0,128,1024);c.fillStyle='#dc3715'
   for(let j=0;j<4;j++){
    c.beginPath();c.moveTo(0,80*j+80);c.lineTo(128,80*j+20);c.lineTo(128,80*j+58);c.lineTo(0,80*j+118);c.fill()
   }
   c.translate(93,705);c.rotate(-PI/2);c.fillStyle='#eee';c.textAlign='center';c.font='italic 1000 88px Arial';c.fillText('SIERRA',0,0,460)
  })}),g)
  strip.position.set(0,0,.379*k);if(k<0)strip.rotation.y=PI
 }
}
for(let i=0;i<24;i++)for(let j=0;j<2;j++)barrier(.27*j,i*.46-5.3,.048,.46,.024,.27,mat((i+j)%2?0xe0cbb3:0x382721))
// Trackside spectator zones and pop-up team awnings.
const fanSites=[[-17,-1],[-15,1],[11,-1],[13,1],[35,-1],[73,1],[153,-1],[205,1],[252,-1],[309,1],[397,-1],[457,1],[520,-1],[585,-1],[639,1],[696,-1],[774,1],[841,-1],[902,1]]
const steel=mat(0x55555a),cloth=[mat(0xde3611),mat(0x22242c),mat(0xf1e6d6)]
const fans=buildCrowd()
let tents=[]
for(let [n,[d,s]] of fanSites.entries()){
 let x=s*8.25
 if(n%3!=2){
  let tent=group(scene);place(tent,d,s*10.2,.16)
  let shade=mesh(new T.CylinderGeometry(.61,3.4,1.27,4,1,true,Math.PI*.25),cloth[n%3],tent)
  shade.position.y=3;shade.castShadow=true
  let fascia=mesh(new T.BoxGeometry(4.82,.34,4.82),cloth[n%3],tent);fascia.position.y=2.24
  let peak=mesh(new T.BoxGeometry(.89,.07,.89),cloth[n%3],tent);peak.position.y=3.63
  for(let i of [-1,1])for(let j of [-1,1]){
   let pole=mesh(new T.CylinderGeometry(.027,.032,4.1,5),steel,tent)
   pole.position.set(i*2.29,.27,j*2.29)
  }
  tents.push(tent)
 }
}
const fenceTexture=paint(512,128,g=>{
 g.fillStyle='#cc3e0f'
 for(let i=0;i<512;i+=16)g.fillRect(i,0,2,128)
 for(let j=0;j<128;j+=11)g.fillRect(0,j,512,2)
 g.fillRect(0,0,512,6);g.fillRect(0,122,512,6)
});fenceTexture.wrapS=T.RepeatWrapping
const fenceMaterial=new T.MeshBasicMaterial({map:fenceTexture,transparent:true,depthWrite:false,side:T.DoubleSide})
for(let [d,s] of fanSites){
 let geom=new T.PlaneGeometry(12,.96,16,1),attr=geom.attributes.position
 for(let i=0;i<attr.count;i++){
  let dist=d+attr.getX(i),p=loc(dist,s*7.12)
  p.y=sideY(dist,s*7.12)+attr.getY(i)+.64-.08*sin((dist-d)*PI/3)**2
  attr.setXYZ(i,p.x,p.y,p.z);geom.attributes.uv.setX(i,geom.attributes.uv.getX(i)*3)
 }
 mesh(geom,fenceMaterial)
}
batch(box,steel,fanSites.length*5,(a,i)=>{
 const [d,s]=fanSites[~~(i/5)];place(a,d+(i%5-2)*3,s*7.12,.52);a.scale.set(.055,1.41,.055)
})

function livery(c,num,helmet){
return paint(1536,768,g=>{
 const white='#f5f3e9',dark='#12141c',red='#'+c
 g.fillStyle=red;g.fillRect(0,0,768,768)
 function shape(fill,...a){g.fillStyle=fill;g.beginPath();for(let i=0;i<a.length;i+=2)g.lineTo(a[i],a[i+1]);g.closePath();g.fill()}
 for(let mirror of [false,true]){
 g.save();if(mirror){g.translate(768,0);g.scale(-1,1)}
 shape(dark,0,0,236,0,331,189,255,183,328,368,240,278,214,505,0,642)
 shape(white,0,32,209,0,311,167,189,115,209,180,0,310)
 shape(red,0,66,179,43,255,122,157,93,0,159)
 shape(dark,0,501,307,608,151,477,387,585,387,768,0,768)
 shape(white,0,389,273,551,210,544,387,656,387,682,0,525)
 shape(red,0,570,387,703,387,717,0,612)
 for(let j=0;j<7;j++)shape(white,110+j*14,332+j*12,116+j*14,332+j*12,167+j*14,306+j*12)
 g.restore()}
 g.fillStyle=dark;g.fillRect(0,0,768,42)
 g.textAlign='center';g.font='italic 1000 38px Arial';g.fillStyle=white;g.fillText('R E D L I N E',384,146,196)
 g.font='italic 1000 '+(helmet?106:300)+'px Arial';g.lineWidth=24;g.strokeStyle=dark
 g.strokeText(num,378,helmet?315:473,244);g.fillText(num,378,helmet?315:473,244)
 g.font='italic 1000 29px Arial';g.fillText('MX   //   450',384,637,126)
 g.save();g.translate(768,0);g.fillStyle=red;g.fillRect(0,0,768,768)
 shape(dark,0,0,768,0,768,249,384,390,0,249)
 shape(white,0,112,384,259,768,112,768,149,384,299,0,149)
 shape(dark,0,450,384,574,768,450,768,768,0,768)
 g.fillStyle=white;g.font='italic 1000 65px Arial';g.fillText('MX',384,203)
 g.restore()
 for(let j=0;j<26000;j++){let y=Math.sqrt(rnd())*768;g.fillStyle='rgba(46,25,12,'+(.1+rnd()*.48)+')';let w=rnd()**6*5+.45;g.fillRect(rnd()*1536,y,w,w*1.3)}
 for(let j=0;j<768;j+=3){g.fillStyle='#00000012';g.fillRect(0,j,768,1)}
})}
function finishPart(m,c,name,color,i){
 m.vertexColors=true
 if(c=='ed2819'||c=='b8010a'){let helmet=c=='b8010a';m.color.set(0xffffff);m.map=livery(color,nums[i],helmet);m.roughness=helmet?.21:.83}

}
const soil=paint(512,512,g=>{
 g.fillStyle='#fff';g.fillRect(0,0,512,512)
 for(let i=0;i<19000;i++){let rad=.2+rnd()**7*3;g.fillStyle='rgba(48,21,7,'+(rnd()*.7)+')';g.beginPath();g.arc(rnd()*512,rnd()*512,rad,0,tau);g.fill()}
});soil.wrapS=soil.wrapT=T.RepeatWrapping

let colors=['ff3214','1482ff','ffd02c','54da37','f7f7ff','b753ff','ff7600','08cbb4'],nums=[27,14,93,5,81,38,62,19],parts=[]
for(let [name,m] of Object.entries(model))for(let [c,[p,k,ao]] of Object.entries(m)){let g=new T.BufferGeometry;g.setAttribute('position',new T.Float32BufferAttribute(p,3));let uv=[],tint=[]
for(let i=0;i<p.length;i+=3){
 let x=p[i],y=p[i+1],z=p[i+2],a=ao[i/3],helmet=c=='b8010a'
 if(c=='ed2819'||helmet)uv.push(.5+Math.asin(clamp(x/Math.max(.001,Math.hypot(x,z-(helmet?-.175:.18-(y-1.045)*.55))),-1,1))/tau,helmet?(y-1.597)/.321:(y-1.045)/.52)
 else uv.push(x*2+z,y*2+z*.26)
 let stain=clamp((1.22-y)*.39,0,.37)*(.55+rnd())
 tint.push(a*(1-stain*.18),a*(1-stain*.55),a*(1-stain*.85))}
 g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setAttribute('color',new T.Float32BufferAttribute(tint,3))
g.setIndex(k);g.computeVertexNormals()
if(c=='ed2819'||c=='b8010a'){
 g=g.toNonIndexed();let pos=g.attributes.position,uv=g.attributes.uv
 for(let j=0;j<pos.count;j+=3){
  let z=0
  for(let l=j;l<j+3;l++)z+=pos.getZ(l)-(c=='b8010a'?-.175:.18-(pos.getY(l)-1.045)*.55)
  for(let l=j;l<j+3;l++)uv.setX(l,z<0?1-uv.getX(l)*.5:uv.getX(l)*.5)
 }}
parts.push({name,c,g})}
// Pack roughness, metalness and team-colour weight per vertex. One draw per rigid segment.
let groups={}, shellParts=[],bodyParts=[]
for(let {name,c,g} of parts){
 if(c=='ed2819'||c=='b8010a'){shellParts.push({name,c,g});continue}
 let part=groups[name]??={points:[],uv:[],tint:[],index:[],orm:[],normal:[]}
 let {position,uv,color,normal}=g.attributes,offset=part.points.length/3
 const gloss=['9ea3aa','efac43','78695a','8d6945','79624c','949291','75716c','515054'].includes(c)
 const glass=c=='164254',team=c=='ff3214',metal=glass?.88:gloss?.78:.01
 const leather=/thigh|upper|lower|body/.test(name)
 const rough=glass?.12:gloss?.295:leather?.87:(team||c=='f6f6f0')?.32:.71
 let albedo=new T.Color(team?'#ffffff':glass?'#ff850c':'#'+c)
 if(c=='17181c'||c=='08090d')albedo.multiplyScalar(1.62)
 for(let i=0;i<position.count;i++){
  const x=position.getX(i),y=position.getY(i),z=position.getZ(i)
  const shadow=clamp(1-.35*max(0,.84-y),.56,1)
  let mud=clamp((.81-y)*(.22+.5*rnd())+.045*(rnd()-.5),0,.36)
  part.points.push(x,y,z);part.normal.push(normal.getX(i),normal.getY(i),normal.getZ(i))
  part.uv.push(uv.getX(i),uv.getY(i))
  part.tint.push((albedo.r*shadow+.083*mud)*color.getX(i),(albedo.g*shadow+.035*mud)*color.getY(i),(albedo.b*shadow+.016*mud)*color.getZ(i))
  part.orm.push(rough,metal,team?1:0,leather?1:((name=="frame"||name=="helmet"||name=="slide")&&team?2:glass?3:0))
 }
 for(let j of g.index.array)part.index.push(j+offset)
}
for(let [name,o] of Object.entries(groups)){
 let g=new T.BufferGeometry()
 for(let [key,a,count] of [['position',o.points,3],['normal',o.normal,3],['color',o.tint,3],['uv',o.uv,2],['finishData',o.orm,4]])g.setAttribute(key,new T.Float32BufferAttribute(a,count))
 g.setIndex(o.index);bodyParts.push({g,name})
}
const vinyl=tex('graphic.webp'),ripstop=tex('ripstop.webp')
const kitFabric=tex('kit.webp')
function riderPaint(color){
 const m=new T.MeshStandardMaterial({vertexColors:true,map:soil,roughness:.75,metalness:.03,side:T.DoubleSide})
 m.onBeforeCompile=s=>{
  s.uniforms.vinylMap={value:vinyl};s.uniforms.fabricMap={value:ripstop}
  s.uniforms.racePaint={value:new T.Color('#'+color)}
  s.vertexShader='attribute vec4 finishData;varying vec4 treatment;varying vec3 localP;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n treatment=finishData;localP=position;')
  s.fragmentShader='uniform sampler2D vinylMap,fabricMap; uniform vec3 racePaint; varying vec4 treatment;varying vec3 localP;\n'+s.fragmentShader.replace('#include <color_fragment>',`
  #include <color_fragment>
  diffuseColor.rgb*=mix(vec3(1.),racePaint,treatment.z);
  if(treatment.w>.5&&treatment.w<1.5){
    vec3 weave=texture2D(fabricMap,vec2(localP.x*1.7+localP.z*1.8,localP.y*2.7)).rgb;
    diffuseColor.rgb*=clamp(.6+weave.r*5.6,.56,1.55);
    diffuseColor.rgb+=weave.rgb*.129;
  }else if(treatment.w>1.5&&treatment.w<2.5){
    vec2 coords=vec2(-localP.z*1.22+abs(localP.x)*1.4,localP.y*2.03);
    vec3 ink=texture2D(vinylMap,coords).rgb;
    vec3 color=racePaint*max(0.,ink.r-ink.g)+vec3(ink.g);
    diffuseColor.rgb=mix(diffuseColor.rgb,color*.88,.91);
  }else if(treatment.w>2.5){
    diffuseColor.rgb=mix(vec3(.04,.025,.16),vec3(1.,.39,.016),smoothstep(1.68,1.746,localP.y));
  }
  `).replace('#include <roughnessmap_fragment>','float roughnessFactor = treatment.x;').replace('#include <metalnessmap_fragment>','float metalnessFactor = treatment.y;')
 }
 return m
}
function clothDetail(m){
 m.onBeforeCompile=s=>{
  s.uniforms.textile={value:kitFabric}
  s.fragmentShader='uniform sampler2D textile;\n'+s.fragmentShader.replace('#include <map_fragment>',`
  #include <map_fragment>
  vec2 pattern=vec2((fract(vMapUv.x*2.)-.5)*1.96+.5,vMapUv.y);
  vec3 folds=texture2D(textile,pattern).rgb;
  diffuseColor.rgb*=clamp(.47+1.31*folds.r,.35,1.36);
  float accent=smoothstep(.17,.34,abs(pattern.x-.5));
  diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.028+.81*folds.b),accent*.52);
  `)
 }
}
function plateArt(num,color){
 return paint(384,320,c=>{
  c.fillStyle='#ebeae0';c.fillRect(0,0,384,320)
  c.fillStyle='#14151b';c.fillRect(0,0,384,58)
  c.fillStyle='white';c.textAlign='center';c.font='italic 1000 37px Arial';c.fillText('REDLINE',192,44)
  c.fillStyle='#14141a';c.font='italic 1000 225px Arial';c.fillText(num,187,249,313)
  c.fillStyle='#'+color;c.fillRect(0,273,384,22)
  c.fillStyle='#1a1a1c';c.fillRect(0,295,384,25)
  for(let k=0;k<900;k++){c.fillStyle='rgba(83,43,18,'+rnd()*.63+')';c.fillRect(rnd()*384,rnd()*320,rnd()*3,rnd()*4)}
  for(let x of [18,366]){c.fillStyle='#bbb';c.beginPath();c.arc(x,84,8,0,tau);c.fill()}
 })
}

const flags=[]
for(let j=0;j<16;j++){
 const d=[16,51,186,272,410,534,670,887][j>>1],x=j%2?-6.9:6.9
 let mast=barrier(d,x,1.88,.044,4.2,.044,mat(0x1e1916))
 let g=new T.PlaneGeometry(.84,3.05,4,18),t=paint(128,512,c=>{c.fillStyle=j%4<2?'#111214':'#f43b0b';c.fillRect(0,0,128,512);c.translate(86,255);c.rotate(-PI/2);c.fillStyle='white';c.font='italic 1000 80px Arial';c.textAlign='center';c.fillText('REDLINE',0,0,438)})
 let clothMat=new T.MeshLambertMaterial({map:t,side:T.DoubleSide,emissiveMap:t,emissive:0x999999})
 clothMat.onBeforeCompile=sh=>{sh.fragmentShader=sh.fragmentShader.replace('#include <map_fragment>',`
 vec2 bannerUV=vMapUv;
 if(!gl_FrontFacing)bannerUV.y=1.-bannerUV.y;
 diffuseColor*=texture2D(map,bannerUV);
 `).replace('#include <emissivemap_fragment>','totalEmissiveRadiance*=texture2D(emissiveMap,bannerUV).rgb;')}
 let flag=mesh(g,clothMat);flag.position.copy(mast.position);flag.position.y+=.49;flag.rotation.y=mast.rotation.y+.47;g.translate(.42,0,0);flags.push(flag)
}
function wind(){
 for(let [i,flag] of flags.entries()){
  let p=flag.geometry.attributes.position
  for(let j=0;j<p.count;j++){let x=p.getX(j);p.setZ(j,x*.19*sin(x*6+clock*5+p.getY(j)*1.5+i))}
  p.needsUpdate=true;flag.geometry.computeVertexNormals()
 }}

function group(p){let g=new T.Group;p.add(g);return g}
let soft=paint(128,128,c=>{let g=c.createRadialGradient(64,64,0,64,64,64);g.addColorStop(0,'white');g.addColorStop(.4,'#ffffff85');g.addColorStop(1,'#ffffff00');c.fillStyle=g;c.fillRect(0,0,128,128)})
const cushion=paint(1024,256,c=>{
 c.fillStyle='#141519';c.fillRect(0,0,1024,256)
 for(let x of [0,835])for(let j=0;j<4;j++){
  c.fillStyle=j===3?'#faf7ee':'#fe4212'
  c.beginPath();c.moveTo(x+j*43-58,256);c.lineTo(x+j*43+20,0);c.lineTo(x+j*43+48,0);c.lineTo(x+j*43-30,256);c.fill()
 }
 c.textAlign='center';c.fillStyle='#f4f2eb';c.font='italic 1000 145px Arial';c.fillText('REDLINE',512,172,590)
 c.fillStyle='#fc4a17';c.font='bold 29px Arial';c.fillText('F A C T O R Y    /    4 5 0',512,216)
 for(let i=0;i<9400;i++){c.fillStyle=i%2?'#ffffff23':'#08060655';c.fillRect((i*79.76)%1024,(i*28.373)%256,1+i%3,2)}
})
cushion.anisotropy=8
const padFace=new T.PlaneGeometry(.227,.075,2,24),pv=padFace.attributes.position
for(let i=0;i<pv.count;i++){
 let a=pv.getY(i)/.04+.78
 pv.setY(i,.0404*sin(a));pv.setZ(i,.0404*cos(a))
}
padFace.computeVertexNormals()
const padInk=new T.MeshStandardMaterial({map:cushion,roughness:.51})
const racers=colors.map((color,i)=>{
let root=group(scene),body=group(root),rear=group(root),front=group(root),map={frame:root,body,'0.72':rear,'-0.74':front}
const pivot=(name,x,y,z)=>{let node=map[name]=group(root);node.position.set(x,y,z);return node}
const wrapPad=mesh(padFace,padInk,root);wrapPad.position.set(0,1.226,-.375)
let head=pivot('helmet',0,1.585,-.108),fork=pivot('slide',0,.36,-.74),swing=pivot('swing',0,.46,.15)
const arms=[]
function link(name,a,b){return {bone:pivot(name,a.x,a.y,a.z),axis:b.clone().sub(a).normalize()}}
for(let s of [-1,1]){
 const shoulder=V(.18*s,1.493,-.025),elbow=V(.335*s,1.29,.011),hand=V(.335*s,1.233,-.342),knee=V(.16*s,.728,-.1),hip=V(.0864*s,1.028,.22)
 arms.push({s,shoulder,hand,knee,hip,upper:link('upper'+s,shoulder,elbow),lower:link('lower'+s,elbow,hand),leg:link('thigh'+s,knee,hip)})
}
body.position.set(0,1.05,.19);rear.position.set(0,.33,.72);front.position.set(0,.36,-.74)
const finish=riderPaint(color)
for(let {name,g} of bodyParts){let o=mesh(g,finish,map[name]);o.position.copy(map[name].position).negate();o.castShadow=true}
for(let {name,c,g} of shellParts){
 let parent=map[name],m=mat(0xffffff),o=mesh(g,m,parent);o.position.copy(parent.position).negate()
 o.castShadow=true;finishPart(m,c,name,color,i);m.map.anisotropy=6
 if(name=='body')clothDetail(m)
 else{
  m.onBeforeCompile=s=>{
   s.uniforms.stripe={value:vinyl};s.uniforms.brand={value:new T.Color('#'+color)}
   s.fragmentShader='uniform sampler2D stripe; uniform vec3 brand;\n'+s.fragmentShader.replace('#include <map_fragment>',`
   #include <map_fragment>
   vec2 q=vec2(fract(vMapUv.x*2.),vMapUv.y);
   vec3 ink=texture2D(stripe,q*vec2(1.78,1.16)).rgb;
   float strength=smoothstep(.105,.16,abs(q.x-.5));
   diffuseColor.rgb=mix(diffuseColor.rgb,brand*max(0.,ink.r-ink.g)+vec3(ink.g),strength*.9);
   `)
  }
 }
}
let plateMat=new T.MeshStandardMaterial({map:plateArt(nums[i],color),roughness:.42})
let bib=mesh(new T.PlaneGeometry(.193,.181),plateMat,root)
bib.position.set(0,1.109,-.636);bib.rotation.x=.45;bib.rotateY(PI)
for(let side of [-1,1]){
 let badge=mesh(new T.PlaneGeometry(.222,.147),plateMat,root)
 badge.position.set(side*.176,.801,.269);badge.rotation.y=side*PI/2;badge.rotation.z=side*.169
 let decal=mesh(new T.PlaneGeometry(.134,.044),new T.MeshStandardMaterial({map:label('R / MX','#111216','#fff')}),root)
 decal.position.set(side*.214,.891,-.225);decal.rotation.y=side*PI/2;decal.rotation.z=-side*.28
}
let shade=mesh(new T.PlaneGeometry(1.32,2.9),new T.MeshBasicMaterial({map:soft,color:0x170900,transparent:true,depthWrite:false}));shade.rotation.x=-PI/2
return {root,body,rear,front,shade,i,head,fork,swing,arms}})
const plume=paint(256,256,g=>{
 for(let i=0;i<900;i++){
 let a=rnd()*tau,r=rnd()**.68*94,x=128+cos(a)*r,y=128+sin(a)*r,w=4+rnd()*28,h=g.createRadialGradient(x,y,0,x,y,w)
 h.addColorStop(0,'rgba(255,248,226,'+(.14*(1-r/95))+')');h.addColorStop(1,'#fff0');g.fillStyle=h;g.fillRect(x-w,y-w,2*w,2*w)
 }})
const clods=new T.InstancedMesh(new T.IcosahedronGeometry(1,0),mat(0x4b2a14),440),grit=[],tmp=new T.Object3D
scene.add(clods);clods.frustumCulled=false
function spray(p,f,v,force){
 for(let j=0;j<4+6*force;j++){
 let pos=p.clone().addScaledVector(f,-.83);pos.y+=.09
 let vel=f.clone().multiplyScalar(-v*(.04+rnd()*.32)).addScaledVector(right(f),rnd()*3-1.5);vel.y=rnd()**2*(4+force*4.7)+.7
 grit.push({pos,vel,age:0,size:.01+rnd()**3*.038})
 }}
function fly(dt){
 let n=0
 for(let i=grit.length-1;i>=0;i--){let a=grit[i];a.age+=dt;if(n>=440||a.age>.68){grit.splice(i,1);continue}
 a.vel.y-=dt*17;a.pos.addScaledVector(a.vel,dt);tmp.position.copy(a.pos);tmp.rotation.set(a.age*13,i,a.age*23);tmp.scale.setScalar(a.size*(1-a.age));tmp.scale.z*=1.6;tmp.updateMatrix();clods.setMatrixAt(n++,tmp.matrix)}
 clods.count=n;clods.instanceMatrix.needsUpdate=true}

// Use one instanced draw for the entire roost. Space emissions in metres.
const dustCount=610,dust=Array.from({length:dustCount},()=>({visible:false,position:V(),velocity:V()}))
let di=0
const smokeQuad=new T.PlaneGeometry(1,1)
let fades=new T.InstancedBufferAttribute(new Float32Array(dustCount),1)
smokeQuad.setAttribute('fade',fades)
const smokeMat=new T.MeshBasicMaterial({map:plume,color:0xc59165,transparent:true,depthWrite:false,opacity:.84})
smokeMat.onBeforeCompile=s=>{
 s.vertexShader='attribute float fade;varying float attenuation;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n attenuation=fade;')
 s.fragmentShader='varying float attenuation;\n'+s.fragmentShader.replace('#include <map_fragment>','#include <map_fragment>\n diffuseColor.a*=attenuation;')
}
const haze=new T.InstancedMesh(smokeQuad,smokeMat,dustCount)
scene.add(haze);haze.frustumCulled=false;haze.renderOrder=3
function roost(r,p,f,dt){
 let point=p.clone().addScaledVector(f,-.85)
 point.y=ground(r.d-.85,r.x)+.089
 if(!r.trail||r.air>.12||r.finish||r.v<3||point.distanceToSquared(r.trail)>36){r.trail=point;return}
 let travel=point.distanceTo(r.trail)
 if(travel<.32)return
 let force=clamp(.19+.066*r.drive+abs(r.dx)*.12+abs(r.lean)*.68,.14,1)
 let n=Math.ceil(travel/.42)
 for(let j=1;j<=n;j++){
  let s=dust[di++%dustCount]
  s.position.copy(r.trail).lerp(point,j/n)
  s.velocity.copy(f).multiplyScalar(-1.05-rnd()*3.1).addScaledVector(right(f),(rnd()-.5)*2.06)
  s.velocity.y=.63+rnd()**2*(1.3+force*2.6);s.velocity.addScaledVector(right(f),-r.dx*.6)
  s.age=dt*(1-j/n);s.visible=true;s.size=.64+rnd()*.63;s.angle=rnd()*tau
  s.life=storm?.41+rnd()*.31:.91+rnd()*.97
  if(storm){s.size*=.61;s.velocity.y*=1.38}
  s.strength=min(.365,.125+r.v*.0065+abs(r.lean)*.09)*(.66+.56*rnd())*(.86+force*.64)
 }
 if(rnd()<travel*(storm?2.6:1.72))spray(p,f,r.v,force)
 r.trail=point
}
function particulate(dt){
 let n=0
 for(let i=0;i<dustCount;i++){
  let s=dust[(i+di)%dustCount];if(!s.visible)continue
  s.age+=dt
  if(s.age>s.life){s.visible=false;continue}
  s.position.addScaledVector(s.velocity,dt);s.velocity.multiplyScalar(exp(-dt*1.24));s.position.x+=dt*(.58+.37*sin(s.position.z*.21+clock));s.position.y+=dt*.165
  let u=s.age/s.life,size=s.size*(.48+u*3.25)
  tmp.position.copy(s.position);tmp.scale.set(size*1.32,size,1);tmp.quaternion.copy(camera.quaternion);tmp.rotateZ(s.angle+.37*u);tmp.updateMatrix()
  fades.setX(n,s.strength*(1-u)**1.65)
  let rim=max(0,tmp.position.subVectors(camera.position,s.position).normalize().dot(keyDirection)*(-.022))
  let light=.49+.67*u+(golden?1.46:.82)*rim**4
  haze.setColorAt(n,new T.Color(light,light*(golden?.84:1),light*(golden?.73:1.1)))
  haze.setMatrixAt(n++,tmp.matrix)
 }
 if(n)haze.instanceColor.needsUpdate=true;haze.count=n;haze.instanceMatrix.needsUpdate=fades.needsUpdate=true
}

let featured=null,featuredTime=0,lastCamera="",targetPoint=V(),lens=50;let mode='home',watch=false,time=0,clock=0,camID=0,keys={},me=racers[0],laps=3,touch=matchMedia('(pointer:coarse)').matches,cut=-1,trackSide=1,anchor,ac,vol,muted=true,engines=[]
let windLevel,landing,groundBus,gameMixer
const rawEngine=fetch('engine.wav').then(res=>res.arrayBuffer())
function audio(){
 if(!ac){
  ac=new AudioContext;vol=ac.createGain();gameMixer=ac.createDynamicsCompressor()
  gameMixer.threshold.value=-15;gameMixer.knee.value=9;gameMixer.ratio.value=4
  vol.connect(gameMixer).connect(ac.destination)
  let noise=ac.createBuffer(1,ac.sampleRate*2,ac.sampleRate),x=noise.getChannelData(0)
  for(let i=0;i<x.length;i++)x[i]=Math.random()*2-1
  function noiseBus(freq){
   let n=ac.createBufferSource(),f=ac.createBiquadFilter(),gain=ac.createGain()
   gain.gain.value=0;f.frequency.value=freq;n.buffer=noise;n.loop=true
   n.connect(f).connect(gain).connect(vol);n.start();return gain.gain
  }
  windLevel=noiseBus(820);groundBus=noiseBus(3700);landing=noiseBus(170)
  rawEngine.then(x=>ac.decodeAudioData(x)).then(buffer=>{
   racers.forEach((r,i)=>{
    let src=ac.createBufferSource(),filter=ac.createBiquadFilter(),gain=ac.createGain(),pan=ac.createStereoPanner()
    src.buffer=buffer;src.loop=true;gain.gain.value=0;filter.type='lowpass'
    src.connect(filter).connect(pan).connect(gain).connect(vol);src.start(0,i*.603)
    engines.push({src,filter,pan,gain,r,prev:0})
   })
  })
 }
 ac.resume();sound.innerText=muted?'SOUND OFF':'SOUND ON';volume()
}
function soundField(current,dt,hard){
 const t=ac.currentTime,axis=V(1,0,0).applyQuaternion(camera.quaternion)
 for(let sound of engines){
  const {src,filter,pan,gain,r}=sound
  const rel=r.root.position.clone().sub(camera.position),dist=max(1,rel.length())
  const radial=hard||!sound.prev?0:clamp((dist-sound.prev)/max(.001,dt),-36,36)
  sound.prev=dist
  const gear=r.v>24.7?4:r.v>19.2?3:r.v>13.2?2:r.v>7.8?1:0
  const throttle=clamp(r.drive*.065+.42,.06,1)
  const speed=r.v*[.15,.108,.079,.065,.054][gear]
  const note=time<0?.48+.33*max(0,sin(clock*6+r.i*2))**4:max(.43,speed)+throttle*.18
  const rpm=note*(1+.026*sin(r.i*1.6)+.009*sin(clock*28+r.i))*(343/(343+radial))
  src.playbackRate.setTargetAtTime(rpm*(replay?.74:1),t,.065)
  const lead=current===r,level=(lead?.99:.54)*min(1,5/dist)**.81*(.58+throttle*.46)
  gain.gain.setTargetAtTime(r.root.visible?level:0,t,.042)
  pan.pan.setTargetAtTime(clamp(rel.dot(axis)/dist,-.93,.93),t,.052)
  filter.frequency.setTargetAtTime(1050+throttle*6800/(1+dist*.032),t,.075)
 }
 let proximity=clamp(12/camera.position.distanceTo(current.root.position),.1,1)
 windLevel.setTargetAtTime((storm?.069:0)+.125*proximity*(current.v/29)**2,t,.23)
 groundBus.setTargetAtTime(current.air>.08?0:.031*proximity*current.v/26,t,.04)
 if(current.bumpSpeed>1.2&&current.air<.04){
  landing.cancelScheduledValues(t);landing.setTargetAtTime(.55*proximity,t,.006);landing.setTargetAtTime(0,t+.032,.055)
 }
}
function volume(){if(vol)vol.gain.setTargetAtTime(muted||mode!='run'?0:.74,ac.currentTime,.04)}
sound.onclick=()=>{muted=!muted;audio()}
function reset(){racers.forEach((r,i)=>{Object.assign(r,{d:i?-(~~((i-1)/4))*3-2:-6,x:i?((i-1)%4-1.5)*2.45:0,v:0,dx:0,air:0,whip:0,vy:0,trail:null,slide:0,errors:0,lock:0,impact:0,peak:0,lapStart:0,lapCount:1,best:0,bump:0,bumpSpeed:0,pitchSpeed:0,drive:0,rollF:0,rollR:0,lean:0,pace:Math.random()*2.8-1.4,finish:0});r.lastSurface=r.y=(ground(r.d+.74,r.x)+ground(r.d-.72,r.x))/2;r.pitch=Math.atan2(ground(r.d+.74,r.x)-ground(r.d-.72,r.x),1.46)});grit.length=0;dust.forEach(o=>o.visible=false);cut=-1}
const evening=tex('evening.webp'),keyDirection=V(),skyButton=document.getElementById('skyChoice')
evening.mapping=T.EquirectangularReflectionMapping
const clouds=tex('storm.webp')
clouds.mapping=T.EquirectangularReflectionMapping
let golden=true
const rainfall=new T.BufferGeometry(),streaks=new T.BufferAttribute(new Float32Array(5400*6),3)
rainfall.setAttribute('position',streaks)
const shower=new T.LineSegments(rainfall,new T.LineBasicMaterial({color:0xdce8ee,transparent:true,opacity:.195,depthWrite:false}))
shower.frustumCulled=false;shower.renderOrder=4;scene.add(shower)
const drops=Array.from({length:5400},()=>[rnd()*36,rnd()*19,rnd()*36,rnd()*.15+.048])
function weather(){
 shower.visible=storm
 if(!storm)return
 const q=camera.position,n=performanceMode?2100:drops.length
 rainfall.setDrawRange(0,2*n)
 for(let i=0;i<n;i++){
  const a=drops[i],x=q.x+((a[0]+clock*3.8-q.x)%36+36)%36-18,y=q.y+((a[1]-clock*18-q.y)%19+19)%19-9.5,z=q.z+((a[2]+clock*1.1-q.z)%36+36)%36-18
  streaks.setXYZ(i*2,x,y,z);streaks.setXYZ(i*2+1,x+a[3]*.21,y-a[3],z+a[3]*.06)
 }
 streaks.needsUpdate=true
}
function lighting(){
 let fill=scene.children.find(o=>o.isHemisphereLight)
 scene.background=scene.environment=golden?evening:sky
 scene.fog.color.setHex(golden?0xc09282:0xc8bcb1)
 scene.fog.density=golden?.007:.0063
 keyDirection.set(...(golden?[21,10,-39]:[32,21,-22]))
 sun.color.setHex(golden?0xffb16e:0xffdfb3);sun.intensity=golden?4.2:3.85
 fill.color.setHex(golden?0xabc2f2:0xc9dafc);fill.groundColor.setHex(golden?0xb87566:0xc5906e)
 fill.intensity=golden?1.16:.83
 render.toneMappingExposure=golden?1.12:1.02
 if(storm){
  scene.environment=scene.background=clouds
  scene.fog.color.setHex(0x8697aa);scene.fog.density=.0108
  keyDirection.set(-28,19,-24);sun.color.setHex(0xd6e5ff);sun.intensity=1.28
  fill.color.setHex(0xd4e4ff);fill.groundColor.setHex(0x835f49);fill.intensity=1.37
  render.toneMappingExposure=1.14
 }
 smokeMat.color.setHex(storm?0xb0b6ba:0xc59165)
 skyButton.textContent=storm?'STORM':golden?'SUNSET':'DAYLIGHT'
}
lighting()
skyButton.onclick=()=>{if(golden){golden=false;storm=true}else if(storm)storm=false;else golden=true;lighting()}
const qualityButton=document.getElementById('quality')
qualityButton.onclick=()=>{
 performanceMode=!performanceMode
 qualityButton.textContent=performanceMode?'FAST':'CINEMATIC'
 scale=1;slow=fast=0
 render.shadowMap.enabled=!performanceMode
 onresize()
}
// Record physical state, keeping the camera independent of playback.
const fields='d x v dx y vy air whip bump bumpSpeed pitch pitchSpeed drive rollF rollR lean finish lastSurface slide errors lock impact peak lapStart best'.split(' ')
let tape=[],replay=null
function snapshot(){
 return {time,rows:racers.map(b=>fields.map(k=>b[k]))}
}
function record(){
 if(time<0||tape.length&&time-tape[tape.length-1].time<.029&&mode!='end')return
 tape.push(snapshot())
 while(tape.length>2&&time-tape[1].time>8)tape.shift()
}
function seek(a,b=a,u=0){
 racers.forEach((r,i)=>fields.forEach((k,j)=>{
  let v=a.rows[i][j]
  r[k]=k==='finish'?v:v+u*(b.rows[i][j]-v)
 }))
}
function clearTrace(){
 cut=-1;featured=null;featuredTime=0;lastCamera=''
 for(let b of racers){b.trail=null;b.trackD=NaN}
 grit.length=0;dust.forEach(o=>o.visible=false)
}
function playReplay(){
 if(replay||tape.length<2)return
 replay={state:snapshot(),mode,watch,camID,index:0,clock}
 watch=true;camID=0;clearTrace();time=tape[0].time;seek(tape[0])
 showMenu('run');pause.textContent='EXIT'
}
function restore(){
 const old=replay
 seek(old.state);time=old.state.time;watch=old.watch;camID=old.camID;clock=old.clock
 replay=null;clearTrace();pause.textContent='â…¡';showMenu(old.mode)
}
function advanceReplay(dt){
 time+=dt
 if(time>=replay.state.time){restore();return false}
 while(replay.index<tape.length-1&&tape[replay.index+1].time<=time)replay.index++
 let a=tape[replay.index],b=tape[replay.index+1]||replay.state
 seek(a,b,clamp((time-a.time)/max(.00001,b.time-a.time),0,1))
 return true
}
const levels=document.getElementById('levels'),advice=document.getElementById('advice')
function setLevel(level){
 difficulty=level
 for(let [i,b] of Array.from(levels.children).entries())b.setAttribute('aria-pressed',i===level)
}
setLevel(1)
const cinema=document.getElementById('cinema')
cinema.onclick=()=>document.body.classList.toggle('clean')
view.onclick=()=>document.body.classList.remove('clean')
function showMenu(m){levels.hidden=m==="run"||m==="pause";advice.hidden=true;cam.textContent=camID===3?"HELMET":"CAM";skyButton.hidden=m=="run"||m==="pause";qualityButton.hidden=m=="pause"||m=="end";cinema.hidden=m!='run'||!watch;document.body.classList.remove('clean');mode=m;document.body.classList.toggle("home",m=="home");let run=m=='run';menu.hidden=shade.hidden=run;pause.hidden=cam.hidden=hud.hidden=!run;pad.hidden=!touch||watch||!run;speed.textContent=center.textContent='';document.getElementById("board").innerHTML='';keys={};volume()
if(run)return
let home=m=='home',stop=m=='pause',winner=order()[0]
tag.innerText=home?'SIERRA RIDGE   /   450 MX':stop?'SIERRA RIDGE   /   '+classes[difficulty]:classes[difficulty]+'   /   FINAL'
document.getElementById('title').innerHTML=home?'REDLINE<br><em>MX</em>':stop?'PAUSED':watch?'#'+nums[winner.i]+' <em>WINS</em>':'P'+(order().indexOf(me)+1)+' <em>/ 8</em>'
buttons.innerHTML=(stop?'<button class="hot" onclick="showMenu(\'run\')">RESUME</button>':'')+'<button class="hot" onclick="start(false)"> '+(home?'START RACE':'RACE AGAIN')+' &nbsp; â†—</button><button onclick="start(true)">â–¶ &nbsp; WATCH RACE</button>'
if(home)buttons.innerHTML+='<button onclick="start(true,3)">â—‰ &nbsp; ONBOARD #27</button>'
if(!home&&tape.length>1)buttons.innerHTML+='<button onclick="playReplay()">â†¶ &nbsp; Â½Ã— REPLAY</button>'
hint.innerText=home?'3 laps   Â·   8 riders   Â·   '+(touch?'Touch controls':'WASD or arrows to ride  Â·  V helmet'):stop?'C cameras  Â·  V helmet  Â·  P pause':'Race time  '+stamp((watch?winner:me).finish)+'   Â·   Best lap  '+stamp((watch?winner:me).best)+'   Â·   '+(watch?'Winner  #'+nums[winner.i]:me.errors+' mistakes')}
function start(w,camStart=0){tape=[];replay=null;featured=null;featuredTime=0;tread.fill(0);marks.needsUpdate=true;for(let r of racers)r.trackD=NaN;lastCamera="";watch=w;camID=camStart;reset();time=-3;showMenu('run');if(!ac){muted=false;audio()}}
pause.onclick=()=>{if(replay)return restore();if(mode=='run'||mode=='pause')showMenu(mode=='pause'?'run':'pause')}
cam.onclick=()=>{camID=[3,2,0,1][camID];cam.textContent=camID===3?"HELMET":"CAM";cut=-1}
onkeydown=e=>{let k=e.key.toLowerCase();keys[k]=true;if(e.repeat)return;if(k=='p'||k=='escape')pause.onclick();if(k=='c')cam.onclick();if(k=='v'&&mode==='run'){camID=camID===3?2:0;cam.onclick()};if(k=='h'&&watch&&mode=='run')cinema.onclick();if(k=='enter'&&mode!='run')mode=='pause'?pause.onclick():start(false)}
onkeyup=e=>keys[e.key.toLowerCase()]=false
onblur=()=>{if(mode=='run')pause.onclick()}
for(let b of pad.querySelectorAll('button')){b.onpointerdown=e=>{b.setPointerCapture(e.pointerId);keys[b.dataset.k]=true};b.onlostpointercapture=()=>keys[b.dataset.k]=false}
function order(){return [...racers].sort((a,b)=>a.finish&&b.finish?a.finish-b.finish:b.d-a.d)}
function stamp(t){return Math.floor(t/60)+':'+(t%60).toFixed(2).padStart(5,'0')}
function step(dt){time+=dt;if(time<0)return
for(let r of racers){if(r.finish)continue;let {i,d,x,v}=r,k=bend(d),turn=bend(d+14),bot=i||watch||r.finish,steer=+!!(keys.d||keys.arrowright)-!!(keys.a||keys.arrowleft),gas=keys.w||keys.arrowup,brake=keys.s||keys.arrowdown
let grip=([22,16.8,15.9][difficulty])*(storm?.79:1)
let target=clamp(((i+3)%4-1.5)*1.62+sin(d*.037+i*7)*1.26+bend(d+6)*59-turn*14,-4.15,4.15)
if(bot)for(let b of racers)if(b!=r&&!b.finish&&b.d>d&&b.d-d<8&&abs(b.x-target)<1.32)
 target=clamp(b.x+(x>b.x?1.59:-1.59),-4.55,4.55)
let lim=bot?min([23,26.1,27.2][difficulty]+r.pace*.77+sin(i*73)*.43+sin(d*.051+i*18)*.88,approach(d,[11.7,13.6,14.45][difficulty]*(storm?.76:1))):29
let accel=bot?clamp((lim-v)*4,-16,10+i%3-.22*v):brake?storm?-14:-18:gas?12-.31*v:-4.2
let grounded=r.air<.105
let load=abs(k)*v*v/grip
r.lock=max(0,r.lock-dt);r.impact=max(0,r.impact-dt)
let slip=!bot&&grounded?clamp((load-1)*1.75,0,1):0
r.slide+=(slip-r.slide)*dt*(slip>r.slide?8:4)
if(r.slide>.57&&r.lock<=0){r.errors++;r.lock=.9}
if(!bot&&r.lock>0)accel=min(accel,-4)
if(abs(x)>4.8)accel-=v*.61
if(grounded)accel-=r.slide*21
else accel*=.09
r.drive+=dt*8*(accel-r.drive);r.v=clamp(v+dt*accel,0,bot?31:29)
let drift=bot?0:-k*v*v*.105-Math.sign(k)*r.slide*5.4
r.dx+=((bot?clamp((target-x)*2,-4,4):steer*(8-r.slide*2.6)+drift)*min(1,v*.24)-r.dx)*dt*(grounded?(storm?5.4:7):1.2)
r.x=clamp(x+r.dx*dt,-5.35,5.35);r.d+=dt*r.v/clamp(1-k*x,.75,1.3)
r.lean+=dt*6*(clamp(-k*v*v*.033-r.dx*.085,-.69,.69)-r.lean)
if(r.d>=(r.lapCount||1)*L){let split=time-r.lapStart;r.best=min(r.best||Infinity,split);r.lapStart=time;r.lapCount=(r.lapCount||1)+1}
if(r.d>=L*laps&&!r.finish)r.finish=time
}
for(let a of racers)for(let b of racers)if(a.i<b.i&&abs(a.d-b.d)<1.9&&abs(a.x-b.x)<.91){let s=(a.x>b.x?1:-1)*(.91-abs(a.x-b.x))*.51;a.x=clamp(a.x+s,-5.4,5.4);b.x=clamp(b.x-s,-5.4,5.4)}
for(let r of racers)if(!r.finish)suspension(r,dt)
if(watch?racers.some(r=>r.finish):me.finish)showMenu('end')}
function suspension(r,dt){
 const a=ground(r.d+.74,r.x),b=ground(r.d-.72,r.x)
 const surface=(a+b)*.5,gradient=Math.atan2(a-b,1.46)
 let old=r.air,rate=(surface-r.lastSurface)/dt
 r.lastSurface=surface
 r.vy-=dt*12.7
 let h=r.y+r.vy*dt
 if(h<=surface){
  if(r.peak>.55&&rate-r.vy>7&&abs(r.dx)>3.5&&difficulty>0){
   r.v*=.86;r.errors++;r.impact=.94
  }
  r.peak=0
  if(old>.008)r.bumpSpeed+=clamp((rate-r.vy)*.31,0,4.4)
  r.vy=clamp(rate,-12,11);r.y=surface
 }else r.y=h
 r.air=max(0,r.y-surface);r.peak=max(r.peak,r.air)
 let style=sin(r.i*4.47+1.69)
 let flight=clamp((r.air-.035)*1.6,0,1)*clamp((r.vy+8)/5,0,1)
 r.whip+=(style*flight-r.whip)*(1-exp(-dt*(flight>.15?8:22)))
 let touch=1-clamp(r.air/.13,0,1)
 let desired=touch*gradient+(1-touch)*clamp(Math.atan2(r.vy,max(6,r.v))*.72,-.46,.44)
 r.pitchSpeed+=((desired-r.pitch)*320-r.pitchSpeed*30)*dt
 r.pitch+=r.pitchSpeed*dt
 let bias=touch*clamp((ground(r.d,r.x)-surface)*.56,-.022,.035)-(1-touch)*.041
 r.bumpSpeed+=((bias-r.bump)*355-r.bumpSpeed*23)*dt
 r.bump=clamp(r.bump+r.bumpSpeed*dt,-.058,.126)
 r.rollF=clamp(r.bump+touch*(gradient-r.pitch)*.73-r.drive*.0019,-.065,.139)
 r.rollR=clamp(r.bump-touch*(gradient-r.pitch)*.73+r.drive*.0019,-.065,.139)
}
function aim(link,a,b){
 link.bone.position.copy(a)
 link.bone.quaternion.setFromUnitVectors(link.axis,b.clone().sub(a).normalize())
}
const belt=V(0,1.05,.19)
function articulate(r){
 const {body,head,arms,front,rear,swing,fork,lean,air,bump,v,d}=r
 let stand=clamp(air*(.75+.24*cos(r.i*4))+v*.01+abs(r.pitch)*.64+.24*max(0,curve(d+4)*20),0,1)
 let pedal=.003*sin(d*1.8)*min(1,v*.12)
 let tilt=clamp(-.213-(.183+.073*sin(r.i*2.3))*stand-r.drive*.006-.45*bump,-.50,.02)
 body.rotation.set(tilt,-r.dx*.014-r.whip*.285,-lean*.61-r.whip*.23,'ZXY')
 body.position.set(.066*lean+.07*r.whip,1.05+(.115+.033*sin(r.i*3.7))*stand+.62*bump+pedal,.19-.055*stand-.022*min(v/18,1))
 const move=p=>p.clone().sub(belt).applyQuaternion(body.quaternion).add(body.position)
 head.position.copy(move(V(0,1.585,-.108)))
 head.rotation.set(tilt*.26-r.pitch*.39,-clamp(curve(d+6)*4.3+r.dx*.022,-.43,.43)-r.whip*.36,-lean*.78-r.whip*.32,'ZXY')
 for(let {s,shoulder,hand,upper,lower,knee,hip,leg} of arms){
  let a=move(shoulder),axis=hand.clone().sub(a),len=axis.length()
  axis.normalize()
  let elbowAxis=V(s*.75,-.74,.49)
  elbowAxis.addScaledVector(axis,-axis.dot(elbowAxis)).normalize()
  let projection=(.262**2-.353**2+len*len)/(2*len)
  let elbow=a.clone().addScaledVector(axis,projection).addScaledVector(elbowAxis,Math.sqrt(max(.002,.262**2-projection**2)))
  aim(upper,a,elbow);aim(lower,elbow,hand);aim(leg,knee,move(hip))
 }
 swing.rotation.x=-r.rollR/.57
 rear.position.copy(V(0,-.13,.57).applyQuaternion(swing.quaternion).add(swing.position))
 front.position.set(0,.36+r.rollF,-.74+.368*r.rollF)
 fork.position.copy(front.position)
}
function pose(r,dt){let {d,x,y,root,air,front,rear,body,v}=r,p=loc(d,x),f=dir(d)
root.position.copy(p);root.position.y=y+.018-r.bump+.055*(1-cos(r.lean))
root.rotation.set(r.pitch,Math.atan2(-f.x,-f.z)-r.dx*.031+Math.sign(r.lean)*r.slide*.21+r.whip*.37,r.lean+r.whip*.38,'YXZ')
front.rotation.x-=dt*v/.36;rear.rotation.x-=dt*v/.33
articulate(r)
r.shade.position.copy(p);r.shade.position.y+=.07;r.shade.quaternion.copy(root.quaternion);r.shade.rotateX(-PI/2);r.shade.material.opacity=.91/(1+air*4)
roost(r,p,f,dt)}
function frame(dt){
if(replay){dt*=.5;if(!advanceReplay(dt))return}
else if(mode=='run'){for(let n=Math.ceil(dt*110),j=0;j<n&&mode=='run';j++){step(dt/n);record()}}
clock+=dt
if(mode=='end')return;let rank=order(),home=mode=='home'
let leader=rank[0]
// Maintain the subject during close passes, then cut to the new leader.
if(!featured||featured===leader){featured=leader;featuredTime=0}
else if(watch&&!camID){
 featuredTime+=dt
 if(leader.d-featured.d>4.8||featuredTime>.92||Math.floor(max(0,time)/3.6)!==cut){
  featured=leader;featuredTime=0
 }
}
let r=camID===3||replay&&!replay.watch?me:watch?(camID?leader:featured):me
const helmetView=camID===3
for(let b of racers){
 b.head.visible=b.body.visible=!helmetView||r!==b
 for(let arm of b.arms)arm.upper.bone.visible=b.body.visible
 b.root.visible=b.shade.visible=(!home||b==me)&&(!b.finish||mode=="end");if(b.root.visible){
 let separation=abs(b.d-r.d)%L
 b.root.visible=b.shade.visible=min(separation,L-separation)<(performanceMode?77:135)
 if(b.root.visible)pose(b,dt)
}if(!replay)imprint(b)}
fly(dt)
let {d,x,v}=r,p=r.root.position.clone(),f=dir(d),side=right(f),look=p.clone(),eye,wide=camera.aspect>1,angle=58
if(home){let z=wide?1:1.55;eye=p.clone().addScaledVector(side,3.65*z).addScaledVector(f,-1.86*z+sin(clock*.32)*.24);eye.y+=1.04;look.y+=wide?.91: .24;look.addScaledVector(f,wide?-1.03:0);angle=wide?42:50}
else if(watch&&!camID){
 let id=Math.floor(max(0,time)/3.6),shot=id%6,u=max(0,time)%3.6/3.6
 if(id!=cut){cut=id;trackSide=x>0?-1:1;anchor=loc(d+clamp(v*1.64,15,40),id%2?5.7:-5.7);anchor.y+=4.2}
 let line=trackSide
 look.y+=1.01
 if(shot===0){
  eye=loc(d+11+u*6,3.85-u*2);eye.y=max(eye.y+2.25,p.y+1.9+u*1.25);angle=41-u*10;look.addScaledVector(side,-x*(1-u)*.85)
 }else if(shot===1||shot===4){
  eye=anchor.clone()
  let gap=eye.distanceTo(look)
  eye.y+=max(0,(gap-18)*.34)
  angle=clamp(445/eye.distanceTo(look),11,78)
 }else if(shot===2){
  eye=loc(d-4.1-u*1.85,clamp(x+3.7*trackSide,-4.8,4.8));eye.y=max(p.y+1.3,eye.y+1.21);angle=36
 }else if(shot===3){
  eye=loc(d-8,6*sin(u*PI-.65));eye.y+=8.5+u*4;look=loc(d+1.4,x*.6);angle=48
 }else{
  eye=loc(d+4-u*8,clamp(x+line*4.35,-5.25,5.25));eye.y=max(eye.y+.88,p.y+1.46);angle=clamp(220/eye.distanceTo(look),24,84)
 }
 if(id===1){eye=loc(d+9.5-u*17,clamp(x+5.4*trackSide,-5.45,5.45));eye.y=max(eye.y+1.15,p.y+.65+u*1.6);angle=clamp(301/eye.distanceTo(look),20,76)}
 if(r===leader&&rank[1]&&leader.d-rank[1].d<3.8&&shot!==3&&time>.3){
 let duel=clamp((3.8-leader.d+rank[1].d)/3.2,0,1)
 let rival=r===leader?rank[1]:leader
 let gap=rival.root.position.clone().sub(p)
 look.addScaledVector(gap,.24*duel);angle+=duel*min(13,gap.length()*3.1)
}
angle+=wide?0:17
}
else if(helmetView){
 const shake=min(1,v/16),bob=.004*sin(clock*39)*shake+clamp(r.bumpSpeed*.004,-.022,.022)
 eye=V(.04*r.lean,1.61+.025*min(1,r.air)+.52*r.bump+bob,.052-.017*r.drive/10).applyQuaternion(r.root.quaternion).add(p)
 eye.addScaledVector(side,.48*r.lean+.18*r.whip)
 let slope=Math.atan2(ground(d+6,x)-ground(d-.5,x),6.5)
 let aim=.34*r.pitch+.66*slope-.248+.006*sin(clock*25)*shake
 look=eye.clone().addScaledVector(f,9).addScaledVector(side,clamp(curve(d+5)*24+r.dx*.136,-1.5,1.5))
 look.y+=9*Math.tan(aim)
 angle=(wide?79:90)+.17*v
}
else if(camID==2){eye=loc(d-12,x*.5);eye.y+=11;look=loc(d+9,x*.6);angle=54}
else{let back=camID?3.46:5.55;eye=loc(d-back,x*.86);eye.y=max(eye.y+.95,p.y*.64+eye.y*.36+(camID?1.74:2.28));look=loc(d+4,x*.83);look.y=p.y*.64+look.y*.36+1.03;angle=(camID?53:47)+v*.26+(wide?0:14)}
if(watch&&!camID){
 // Clear crests between the camera and rider on long-lens shots.
 let segment=eye.clone().sub(look),along=segment.dot(f),across=segment.dot(side),rise=0
 for(let n=1;n<=9;n++){
  let t=n/10,lat=clamp(x+across*t,-6,6)
  rise=max(rise,(ground(d+along*t,lat)+.32-look.y-segment.y*t)/t)
 }
 eye.y+=min(8,rise)
}
let shot=watch+":"+camID+":"+cut+":"+(watch&&!camID?r.i:0)
if(helmetView)shot+=":"+r.i;let hard=lastCamera!==shot
lastCamera=shot
let a=hard?1:1-exp(-dt*(watch&&!camID?18:24))
if(helmetView){
 targetPoint.sub(camera.position).lerp(look.clone().sub(eye),hard?1:1-exp(-dt*16)).add(eye)
 camera.position.copy(eye)
}else{camera.position.lerp(eye,a);targetPoint.lerp(look,a)}
camera.lookAt(targetPoint);camera.rotateZ(helmetView?r.lean*.42+r.whip*.16:watch&&!camID?.004*sin(clock*2):r.lean*.063)
lens+=(angle-lens)*(hard?1:1-exp(-dt*11));camera.fov=lens;camera.updateProjectionMatrix();sun.position.copy(p).add(keyDirection);sun.target.position.copy(p)
if(mode=='run'){center.innerText=time<0?Math.ceil(-time):time<.7?'GO!':'';hud.innerHTML='<strong>'+(watch?(replay?'Â½Ã— REPLAY  #':'â— LIVE  #')+nums[r.i]:'P'+(rank.indexOf(me)+1)+' / 8')+'</strong>LAP '+clamp(1+Math.floor(d/L),1,3)+'/3 &nbsp; '+stamp(max(0,time))
if(watch&&mode=="run")document.getElementById("board").innerHTML=rank.slice(0,4).map((b,j)=>'<div>'+(j+1)+'<i style="background:#'+colors[b.i]+'"></i>#'+nums[b.i]+'<span>'+(j?'+'+(rank[0].d-b.d).toFixed(1)+' m':'LEADER')+'</span></div>').join('')
speed.style.setProperty('--rpm',v/29*100+'%');speed.innerHTML=Math.round(v*2.237)+' <small>MPH</small>'
if(!watch&&time>0){
 let caution=approach(d+v*.35,[22,16.8,15.9][difficulty]*(storm?.79:1))
 let tip=r.impact>0?'HARD LANDING':r.lock>0?'SLIDE  /  EASE OFF':abs(x)>4.8?'LOOSE EDGE':r.air>.52&&abs(r.dx)>2.7?'STRAIGHTEN UP':v>caution+.25&&r.air<.15?'BRAKE  '+(bend(d+v*.64)>0?'â€º':'â€¹'):''
 advice.hidden=!tip;advice.textContent=tip
}
if(ac)soundField(r,dt,hard)}
fans(eye,clock);weather();wind();particulate(dt)
for(let o of scenery)o.visible=o.boundingSphere.center.distanceTo(eye)<o.userData.range*(performanceMode?.56:1)+o.boundingSphere.radius
for(let tent of tents)tent.visible=tent.position.distanceTo(eye)<126
if(performanceMode)render.render(scene,camera)
else film(scene,camera,helmetView?look:p.clone().add(V(0,1,0)),v,watch&&!camID,clock,dt,hard,keyDirection,golden,helmetView,storm)}
reset();showMenu('home');let last=performance.now()
function loop(t){let dt=min(.16,(t-last)/1000);last=t;if(mode=="run"){
 if(dt>.045){slow++;fast=0}else if(dt<.021){fast++;slow=0}
 if(slow>5&&scale>.57){scale=max(.56,scale*.8);slow=0;onresize()}
 if(fast>135&&scale<1){scale=min(1,scale+.1);fast=0;onresize()}
 frame(dt)};requestAnimationFrame(loop)}requestAnimationFrame(loop)
