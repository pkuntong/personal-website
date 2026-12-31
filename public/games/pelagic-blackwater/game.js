'use strict';
const T=THREE,$=s=>document.getElementById(s),canvas=$('ocean'),sin=Math.sin,clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const ren=new T.WebGLRenderer({canvas,antialias:true,alpha:false}),scene=new T.Scene(),cam=new T.PerspectiveCamera(50,1,.1,130)
const u={run:{value:0},t:{value:0},kind:{value:0},water:{value:null},crop:{value:new T.Vector2()},shift:{value:new T.Vector2()},haze:{value:0},openJaw:{value:0},wide:{value:1},torch:{value:new T.Vector2()},burst:{value:0}}
function material(v,f,opt={}){let common='uniform float run,t,kind,haze,openJaw,wide,burst;uniform vec2 torch;uniform vec2 crop,shift; uniform sampler2D water;\n';return new T.ShaderMaterial({uniforms:u,vertexShader:common+v,fragmentShader:common+f,...opt})}
const noise=`
float hash(vec3 p){p=fract(p*.1031);p+=dot(p,p.yzx+33.33);return fract((p.x+p.y)*p.z);}
float noise3(vec3 p){
vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
vec2 o=vec2(0,1);
return mix(mix(mix(hash(i),hash(i+o.yxx),f.x),mix(hash(i+o.xyx),hash(i+o.yyx),f.x),f.y),
mix(mix(hash(i+o.xxy),hash(i+o.yxy),f.x),mix(hash(i+o.xyy),hash(i+o.yyy),f.x),f.y),f.z);}
`
let bg=new T.Mesh(new T.PlaneGeometry(2,2),material(`varying vec2 v;
void main(){v=uv;gl_Position=vec4(position.xy,1.,1.);}`,noise+`
varying vec2 v;
void main(){
vec2 q=(v-.5)*crop+.5+shift;
vec3 c=texture2D(water,q).rgb;
float a=(q.x-(kind==0.?.68:.21))/(1.38-q.y);
float beam=noise3(vec3(a*38.,.13*t,1.))*.7+noise3(vec3(a*121.,.16*t,5.))*.3;
c+=vec3(.19,.6,.72)*(beam-.36)*.26*q.y*q.y;
if(kind>2.5){
 float r=length((v-torch)*vec2(wide,1.));
 c*=vec3(.67,.83,.91)*(.55+.27*run+1.42*exp(-r*r*19.)+burst*2.);
 c+=vec3(.045,.15,.17)*exp(-r*r*28.);
}
c*=1.-.48*dot(v-.5,v-.5);
gl_FragColor=vec4(c,1.);
}`,{depthWrite:false,depthTest:false}))
bg.frustumCulled=false;bg.renderOrder=-10;scene.add(bg)
const skin=material(`
attribute float part;
varying float id;varying vec3 p,n,w,eye,base;
vec3 swim(vec3 a){
if(kind==1.){
float d=max(0.,abs(a.z)-.72);
float phase=t*1.53-.48*d-a.x*.35;
a.y+=d*.61*sin(phase);
a.z*=1.-.19*pow(sin(phase),2.)*smoothstep(0.,3.,d);
a.y+=.076*sin(t*1.53-a.x)*max(0.,a.x);
}else{
float s=t*(kind==0.?1.85:2.44);
float b=max(0.,(a.x+3.8)/8.8);
a.z+=(.06+.91*b*b)*sin(s-.62*a.x);
a.x-=b*b*b*(.42-.1*cos(2.*s));
a.y+=.066*sin(t*1.4+a.z)*max(0.,abs(a.z)-.8);
}return a;}
void main(){
base=normal;id=part;p=position;vec3 a=swim(p);
vec3 r=normalize(cross(normal,abs(normal.y)<.9?vec3(0,1,0):vec3(1,0,0)));
n=normalMatrix*normalize(cross(swim(p+.005*r)-a,swim(p+.005*cross(normal,r))-a));
w=(modelMatrix*vec4(a,1.)).xyz;
vec4 view=modelViewMatrix*vec4(a,1.);eye=-view.xyz;gl_Position=projectionMatrix*view;
}`,noise+`
varying float id;varying vec3 p,n,w,eye,base;
float freckles(vec2 uv){
vec3 k=vec3(floor(uv),2.);
vec2 off=vec2(hash(k),hash(k+11.))-.5;
float r=length(fract(uv)-.5-off*.53);
float edge=min(.16,.034+.3*length(fwidth(uv)));
return (1.-smoothstep(.17-edge,.17+edge,r+off.y*.116))*(.5+.5*hash(k-12.));}
void main(){
vec3 N=normalize(n),V=normalize(eye);if(dot(N,V)<0.)N=-N;
vec3 L=normalize(vec3(.36,1.,.24));
float nl=max(dot(N,L),0.),rim=pow(1.-max(0.,dot(N,V)),3.);
float m=noise3(p*3.3),fine=noise3(p*31.);
vec3 col;
if(kind==1.){
float belly=1.-smoothstep(-.12,.025,p.y+.05*m);
col=mix(vec3(.037,.086,.13),vec3(.96,.99,.98),belly*(1.-smoothstep(2.6,4.9,abs(p.z)))*smoothstep(-1.52,-1.08,p.x));
col+=vec3(.38,.46,.47)*smoothstep(.68,.9,abs(p.z))*smoothstep(-.87,-.29,p.x)*(1.-smoothstep(-.3,.75,p.x+abs(p.z)*.35+.19*m));
if(id>3.5&&p.y<-.12){
 float b=abs(p.z);
 for(int j=0;j<5;j++){
 float i=float(j);
 float x=p.x+.93-.174*i+.10*sin((b-.16)*4.2);
 float mask=smoothstep(.17,.32,b)*(1.-smoothstep(.86-.035*i,.98-.035*i,b));
 col*=1.-.93*mask*(1.-smoothstep(.002,.049,abs(x)));
 col+=.1*mask*exp(-abs(x-.055)*42.);
 }
}
col*=1.-.88*belly*smoothstep(.665,.754,noise3(p*6.))*smoothstep(.08,.6,p.x);
}else{
float scale=kind==0.?1.:1.16;
vec3 q=p*vec3(4.8,6.4,6.4)*scale+.26*m+.03*fine+vec3(.23*sin(p.y*6.+p.x),.32*sin(p.x*3.),.24*cos(p.x*4.));
vec3 weights=pow(abs(normalize(base)),vec3(4.));
weights/=dot(weights,vec3(1.));
float spots=dot(weights,vec3(freckles(q.zy),freckles(q.xz),freckles(q.xy)));
float bands=1.-smoothstep(.01,.074,abs(fract(q.x*.25+.03*m)-.5));
float pale=1.-smoothstep(-.44,-.16,p.y+.099*m+.22*max(0.,p.x*.23)+1.1*smoothstep(.74,1.,abs(p.z))+.55*smoothstep(3.3,3.65,p.x));
if(kind==0.)col=mix(vec3(.063,.183,.237),vec3(.88,.91,.75),spots*.94+.13*bands+.05*sin(q.y*6.28)*smoothstep(-.1,.2,p.y));
else col=mix(vec3(.67,.62,.45),vec3(.07,.09,.1),min(1.,spots*1.4));
col=mix(col,vec3(.74,.83,.8),pale*(1.-smoothstep(2.9,3.4,p.x)));
}
if(id>3.5&&kind!=1.){
 vec3 a=kind==0.?p:vec3((p.x+1.1)/.78,p.yz/.77);
 float b=abs(a.z);
 if(a.x< -4.62){
 float slit=a.y+(kind==0.?.036+.085*b:.117+.093*b);
 float wide=kind==0.?.65:.51;
 float mask=1.-smoothstep(wide-.21,wide,b);
 col=mix(col,vec3(.015,.025,.04),mask*(1.-smoothstep(.008,.04,abs(slit))));
 col+=mask*exp(-abs(slit+.055)*52.)*.14;
 }
 if(b>.48){
 for(int j=0;j<5;j++){
 float i=float(j);
 float x=a.x+3.42-i*.217-.53*(a.y-.07)*(a.y-.07);
 float mask=1.-smoothstep(.24,.44-.018*i,abs(a.y-.067));
 col*=1.-.91*mask*(1.-smoothstep(.009,.057,abs(x)));
 col+=mask*exp(-abs(x+.063)*49.)*.115;
 }
 }
}
col*=.77+.32*m+.083*fine;
if(id>.5&&id<3.5)col=id<1.5?vec3(.008,.023,.032):id<2.5?vec3(.56,.44,.22):vec3(1.);
float caustic=abs(noise3(w*.89+vec3(t*.23,0.,t*.17))+.15*noise3(w*2.7)-.57);
vec3 lit=col*(vec3(.29,.44,.54)+vec3(.74,.94,1.)*nl*(.81+.46*exp(-caustic*16.)));
if(kind==1.)lit+=col*vec3(.33,.26,.21)*(1.-smoothstep(-.12,.0,p.y))*(1.-smoothstep(1.1,3.4,abs(p.z)));
lit+=vec3(.36,.74,.84)*(pow(max(dot(normalize(L+V),N),0.),24.)*.23+rim*(.11+.24*nl));
gl_FragColor=vec4(mix(lit,kind==2.?vec3(.02,.47,.56):vec3(.005,.32,.55),clamp(haze+(eye.z-16.)*.023,.08,.7)),1.);
}`,{side:T.DoubleSide})
async function model(i){
let data=new Float32Array(await (await fetch(i+'.bin')).arrayBuffer()),k=0,v=[],ind=[],parts=[]
while(k<data.length){
let a=data[k++],b=data[k++],id=data[k++],base=v.length/3
for(let j=0;j<a*3;j++)v.push(data[k++])
for(let j=0;j<a;j++)parts.push(id)
for(let j=0;j<b*3;j++)ind.push(base+data[k++])
}
let g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(v,3));g.setAttribute('part',new T.Float32BufferAttribute(parts,1));g.setIndex(ind);g.computeVertexNormals()
let obj=new T.Mesh(g,skin);scene.add(obj);obj.visible=false;return obj
}
let dustG=new T.BufferGeometry();dustG.setAttribute('position',new T.Float32BufferAttribute(Array.from({length:4800},()=>Math.random()),3))
let dust=new T.Points(dustG,material(`varying float opacity;
void main(){vec3 a=position; a.x=fract(a.x+t*.004+.008*sin(1.1*t+22.*a.y));a.y=fract(a.y+.007*t);
vec4 pos=modelViewMatrix*vec4((a-.5)*vec3(46.,36.,26.),1.);gl_Position=projectionMatrix*pos;gl_PointSize=clamp(25.*a.z/-pos.z,1.,12.);opacity=.17+a.x*.09;}`,`varying float opacity;void main(){gl_FragColor=vec4(.7,.94,1.,opacity*(1.-smoothstep(.0,.5,length(gl_PointCoord-.5))));}`,{transparent:true,depthWrite:false}))
dust.frustumCulled=false;scene.add(dust)
// Shoals are instanced meshes with individual caudal beats.
let shoalGeo=new T.InstancedBufferGeometry()
let outline=[[-1,0],[-.67,.21],[-.32,.28],[.06,.26],[.45,.1],[.63,.06],[.98,.33],[.89,0],[.98,-.31],[.63,-.05],[.19,-.16],[-.39,-.24],[-.81,-.14]]
let verts=[],indices=[]
for(let sign of [-1,1]){
let start=verts.length/3
verts.push(-.31,0,sign*.18)
outline.forEach(([x,y],i)=>{verts.push(x,y,0);indices.push(start,start+i+1,start+(i+1)%outline.length+1)})
}
shoalGeo.setAttribute('position',new T.Float32BufferAttribute(verts,3));shoalGeo.setIndex(indices)
let seed=178,rand=()=>((seed=seed*16807%2147483647)/2147483647)
shoalGeo.setAttribute('fry',new T.InstancedBufferAttribute(new Float32Array(Array.from({length:640},rand)),4))
let shoal=new T.Mesh(shoalGeo,material(`
attribute vec4 fry;varying vec3 f;varying float flash,group;
void main(){
vec3 a=position;f=a;float r=fry.w*99.;
group=floor(fry.z*3.);
float warm=step(group,.1);
float beat=sin(t*(7.+3.*fry.w)+r);
a.z+=.31*beat*max(0.,a.x);
a.x+=.11*beat*max(0.,a.x);
float ang=.38*sin(.9*t+r)+.3;
a.xz=mat2(cos(ang),-sin(ang),sin(ang),cos(ang))*a.xz;
a*=.09+.21*fry.w;
float dir=group==2.?-1.:1.;
float h=fry.x+fry.y-1.;
vec3 center=vec3(0.);
if(group==0.){
center=vec3(-8.+h*5.8+1.5*sin(t*.46+r),-2.+(fry.x-fry.y)*6.+.8*sin(t*.63+r),1.-fry.z*13.);
float turn=cos(t*.46+r);a.xz=mat2(-turn,sin(t*.46+r),sin(t*.46+r),turn)*a.xz;
}else{
center=vec3(dir*(19.-mod(t*(group==1.?.9:1.32)+h*8.+19.+group*9.,38.)),(group==1.?5.8:-5.1)+2.4*(fry.x-fry.y)+sin(t*.55+h*4.),-4.-6.*fry.z);
a.x*=dir;
}
center.y+=.18*sin(t*1.6+r);flash=.5+.5*sin(ang*4.+.25*beat);
gl_Position=projectionMatrix*modelViewMatrix*vec4(center+a,1.);
}`,`varying vec3 f;varying float flash,group;
void main(){
vec3 c=group==0.&&kind==0.?vec3(.98,.43,.115):mix(vec3(.015,.18,.31),vec3(.44,.71,.83),flash*.62);
c*=.58+.49*flash+f.y*1.4;
c+=.22*exp(-abs(f.y-.015)*48.);
c*=.22+.78*smoothstep(.04,.084,length(f.xy-vec2(-.68,.056)));
gl_FragColor=vec4(mix(c,vec3(.01,.35,.56),group==0.?.18:.42),1.);
}`,{side:T.DoubleSide}))
shoal.frustumCulled=false;scene.add(shoal)
let mode='home',stage=0,t=0,elapsed=0,px=0,py=0,mag=1,z=1,shots=[],album=[],animals,plates,selected,aspect,fit,measure
let names=['Whale shark','Oceanic manta','Zebra shark'],sites=['Sunrise reef','Blue wall','The grotto']
function resize(){aspect=innerWidth/innerHeight;fit=Math.min(1.6,aspect);ren.setPixelRatio(Math.min(devicePixelRatio,2,2300/Math.max(innerWidth,innerHeight)));ren.setSize(innerWidth,innerHeight,false);cam.aspect=aspect}
resize();window.onresize=resize
function draw(dt){
let home=mode==='home',fish=animals[stage],ray=stage===1
t+=dt;elapsed+=dt;u.t.value=t
let h=16,width=h*aspect
let phase=elapsed*(ray?.28:stage?.24:.18)-.79
let heading=Math.tanh(3.1*Math.cos(phase))
let x=home?.114+.028*sin(t*.28):-(ray?.34:.465)*sin(phase)
let y=home?-.043+.017*sin(t*.43):.113*sin(elapsed*.53+stage)
let distance=home?0:sin(elapsed*.48+stage-.32)
let size=home?(aspect<.8?.83:.715):.51+.125*distance
if(!home){
 // Keep some of the animal in view after a turn, even with a long lens.
 let reach=.36/z
 px=clamp(px,x-reach,x+reach);py=clamp(py,y-reach,y+reach)
}
fish.scale.setScalar(size*fit*h/10)
fish.position.set(width*x,h*y,0)
fish.rotation.order='YXZ'
fish.rotation.set(ray?.21*sin(phase)-.19*Math.cos(phase):-.06+.086*sin(t*.43),
ray?1.57-.64*Math.cos(phase):home?.38+.12*sin(t*.39):1.571-heading*(1.24+.18*sin(t*.39)),
ray?-.57+.23*sin(t*.51):home?.025+.066*sin(t*.52):-.133*Math.cos(elapsed*.53+stage))
u.haze.value=.16-distance*.07
z+=(mag-z)*(1-Math.exp(-dt*9))
cam.position.set(width*px,h*py,h/(2*Math.tan(25*Math.PI/180)));cam.zoom=z;cam.updateProjectionMatrix()
let cx=Math.min(1,aspect/1.777)*.89/z,cy=Math.min(1,1.777/aspect)*.89/z
u.crop.value.set(cx,cy)
u.shift.value.set(clamp((stage===0?-.145:stage===1?.11:0)*clamp((1.25-aspect)*1.25,0,1)+.21*px+.013*sin(t*.24),cx*.5-.498,.498-cx*.5),clamp(.19*py+.01*sin(t*.49),cy*.5-.498,.498-cy*.5))
fish.updateMatrixWorld();cam.updateMatrixWorld()
let mvp=new T.Matrix4().multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse).multiply(fish.matrixWorld)
let lo=1e5,hi=-1e5,top=-1e5,bot=1e5
let pos=fish.geometry.attributes.position,v=new T.Vector3()
for(let j=0;j<pos.count;j+=6){
 v.fromBufferAttribute(pos,j)
 if(ray){
 let d=Math.max(0,Math.abs(v.z)-.72),wave=sin(t*1.53-.48*d-v.x*.35)
 v.y+=d*.61*wave+.076*sin(t*1.53-v.x)*Math.max(0,v.x)
 let f=clamp(d/3,0,1);v.z*=1-.19*wave*wave*f*f*(3-2*f)
 }else{
 let b=Math.max(0,(v.x+3.8)/8.8),s=t*(stage?2.44:1.85)
 v.z+=(.06+.91*b*b)*sin(s-.62*v.x);v.x-=b*b*b*(.42-.1*Math.cos(2*s))
 }
 v.applyMatrix4(mvp)
 lo=Math.min(lo,v.x);hi=Math.max(hi,v.x);bot=Math.min(bot,v.y);top=Math.max(top,v.y)
}
let d=Math.hypot((lo+hi)/4,(bot+top)/4),span=Math.max(hi-lo,top-bot)*.5
let clipped=Math.max(0,hi-1,-lo-1,top-1,-bot-1)
$('help').textContent=hi<-.5?'←  Drag right to find your subject':lo>.5?'Drag left to find your subject  →':top<-.5?'Drag up to find your subject':bot>.5?'Drag down to find your subject':'Drag to aim · Frame the whole animal · Shoot'

measure={d,span,clipped,score:Math.round(100*clamp(1-Math.max(0,d-.027)*1.86-clipped*.54,0,1)*clamp(1-Math.max(0,Math.abs(span-.68)-.035)*1.42,0,1))}
$('focus').style.color=measure.score>74?'#86ffdd':'#fffc'
ren.render(scene,cam)
}
let last=0
function frame(ms){let dt=Math.min(mode==='hunt'?.12:.08,(ms-last)/1000);last=ms;if(mode==='home'||mode==='hunt')blackwater(dt);else if(mode==='play')draw(dt);requestAnimationFrame(frame)}
function activate(i){
stage=i;u.kind.value=i;u.water.value=plates[i];animals.forEach((a,j)=>a.visible=i===j)
elapsed=px=py=0;mag=z=1;shots=[];$('zoom').textContent='1×'
$('species').textContent=names[i];$('location').textContent='0'+(i+1)+' / '+sites[i]
$('count').textContent='3 / 3'
}
function show(m){mode=m;for(let s of ['play','home','review','hunt'])$(s).hidden=m!==s}
$('begin').onclick=()=>{album=[];activate(0);shoal.visible=true;show('play')}
let drag
canvas.onpointerdown=e=>{if(mode==='play'){canvas.setPointerCapture(e.pointerId);drag=[e.clientX,e.clientY,px,py]}}
canvas.onpointermove=e=>{if(drag&&mode==='play'){px=clamp(drag[2]+(drag[0]-e.clientX)/innerWidth/z,-.68,.68);py=clamp(drag[3]+(e.clientY-drag[1])/innerHeight/z,-.35,.35)}}
canvas.onlostpointercapture=()=>drag=null
function zoom(value){mag=value;$('zoom').textContent=value+'×'}
$('zoom').onclick=()=>zoom(mag>=2?1:mag+.5)
canvas.onwheel=e=>{if(mode==='play')zoom(clamp(mag-Math.sign(e.deltaY)*.5,1,2))}
function review(label,result,tip,items,action,fn){
show('review');$('label').textContent=label;$('result').textContent=result;$('tip').textContent=tip;$('next').textContent=action;$('next').onclick=fn
$('photos').replaceChildren();$('save').hidden=!items.length;$('save').style.display=items.length?'':'none'
items.forEach((item,i)=>{let img=new Image();img.src=item.src;img.alt=item.name+' '+item.score;img.onclick=()=>{selected=item;$('save').href=item.src;$('save').download='Pelagic-'+item.name+'.jpg';for(let p of $('photos').children)p.className=p===img?'selected':'';if(items.length>1)$('tip').textContent=item.name+' · '+item.score+' / 100'};$('photos').append(img);if(!i)img.click()})
}
function finish(){
let total=album.reduce((a,b)=>a+b.score,0),best=total
try{best=Math.max(total,+localStorage.pelagic||0);localStorage.pelagic=best}catch{}
review('Expedition complete   /   Best '+best,'Portfolio · '+total+' / 300','',album,'Dive again',mainMenu)
}
$('snap').onclick=()=>{
if(mode!=='play')return
let ratio=ren.getPixelRatio()
ren.setPixelRatio(Math.max(ratio,2160/Math.max(innerWidth,innerHeight)))
draw(0);let photo={...measure,src:canvas.toDataURL('image/jpeg',.96),name:names[stage]}
ren.setPixelRatio(ratio);draw(0)
$('flash').animate([{opacity:.75},{opacity:0}],220);shots.push(photo)
let left=3-shots.length;$('count').textContent=left+' / 3'
let tip=photo.score>=95?'Exceptional framing.':photo.clipped>.03?'Leave room around the whole animal.':photo.d>.19?'Aim closer to the center.':photo.span<.56?'Zoom in or wait for a closer pass.':photo.span>.81?'Zoom out to leave room around the fins.':'Beautiful framing. Hold that distance.'
let best=shots.reduce((a,b)=>a.score>b.score?a:b)
review(names[stage]+'   /   Shot '+shots.length+' of 3',photo.score+' / 100',tip+'  Best shot '+best.score+'.',[photo],left?'Keep shooting':stage===2?'View portfolio':'Next dive',()=>{if(!left){album.push(best);if(stage===2)return finish();activate(stage+1)}show('play')})
}
$('pause').onclick=()=>review('Dive paused',names[stage],'Drag or use the arrow keys to aim. Zoom with Z or the lens button. Shoot when the corners turn green. Your best of three counts.',[],'Resume dive',()=>show('play'))
onkeydown=e=>{if(mode==='hunt'||mode==='home'){huntKey(e);return}if(e.repeat&&!e.key.startsWith('Arrow'))return;if(e.code==='Space'){e.preventDefault();$(mode==='play'?'snap':mode==='review'?'next':'begin').click()}if(mode==='play'&&e.key==='Escape')$('pause').click()
if(mode==='play'&&e.key.toLowerCase()==='z')$('zoom').click()
if(mode==='play'&&e.key.startsWith('Arrow')){
 e.preventDefault()
 px+=.04*((e.key==='ArrowRight')-(e.key==='ArrowLeft'))/z
 py+=.04*((e.key==='ArrowUp')-(e.key==='ArrowDown'))/z
}}
let soundOn=false,audio
$('sound').onclick=()=>{
soundOn=!soundOn;if(!audio){
audio=new AudioContext();let buf=audio.createBuffer(1,audio.sampleRate*8,audio.sampleRate),data=buf.getChannelData(0)
for(let i=0;i<data.length;i++)data[i]=(Math.random()-.5)*.55
let src=audio.createBufferSource(),filter=audio.createBiquadFilter();filter.frequency.value=280;
let lfo=audio.createOscillator(),gain=audio.createGain()
gain.gain.value=96;lfo.frequency.value=.14;lfo.connect(gain).connect(filter.frequency);lfo.start()
src.buffer=buf;src.loop=true;src.connect(filter).connect(audio.destination);src.start()
}else if(!soundOn)audio.suspend();else audio.resume()
$('waves').setAttribute('d',soundOn?'M17 10q4 4 0 8m4-11q7 7 0 14':'m18 11 6 6m0-6-6 6')
}
async function init(){
let ids=[0,1,2,3],loader=new T.TextureLoader()
;[animals,plates]=await Promise.all([Promise.all(ids.map(model)),Promise.all(ids.map(i=>loader.loadAsync(i+'.jpg')))])
setupHunt();mainMenu();$('dive').disabled=false;$('dive').textContent='Start chase';$('begin').disabled=false;requestAnimationFrame(frame)
}
window.addEventListener('load',()=>init().catch(e=>{$('begin').textContent='Retry';$('begin').disabled=false;$('begin').onclick=()=>location.reload();console.error(e)}))
