const hunterSkin=material(`
attribute float part;varying float id;varying vec3 pos,n,eye;
vec3 bend(vec3 a){
float k=max(0.,(a.x+3.55)/8.55);
a.z+=k*k*1.26*sin(t*(2.76+run*2.8)-a.x*.75);
a.x-=.55*k*k*k;
if(part==5.||part>=8.){
float angle=-.58*(1.-openJaw);
vec2 j=a.xy+vec2(3.57,.16);
a.xy=mat2(cos(angle),sin(angle),-sin(angle),cos(angle))*j-vec2(3.57,.16);
}
return a;}
void main(){
pos=position;id=part;
vec3 a=bend(pos);
vec3 b=normalize(cross(normal,abs(normal.y)<.9?vec3(0,1,0):vec3(1,0,0)));
n=normalMatrix*normalize(cross(bend(pos+.004*b)-a,bend(pos+.004*cross(normal,b))-a));
vec4 v=modelViewMatrix*vec4(a,1.);eye=-v.xyz;
gl_Position=projectionMatrix*v;}`,noise+`
varying float id;varying vec3 pos,n,eye;
void main(){
vec3 N=normalize(n),V=normalize(eye);if(dot(N,V)<0.)N=-N;
float m=noise3(pos*5.),f=noise3(pos*52.);
float belly=1.-smoothstep(-.29,-.15,pos.y-.064*(m-.5)+.02*f);
vec3 c=mix(vec3(.117,.175,.19),vec3(.76,.775,.71),belly);
if(id>4.5)c=mix(vec3(.12,.055,.05),vec3(.56,.65,.66),smoothstep(.13,.39,abs(pos.z)+.23)*(1.-smoothstep(-.54,-.33,pos.y)));
if(id>5.5)c=vec3(.046,.009,.013);
if(id>6.5)c=vec3(.23,.064,.058);
if(abs(id-2.)<.4||abs(id-8.)<.4)c=vec3(.85,.82,.73);
if(id>.5&&id<1.5)c=vec3(.002,.006,.009);
if(id>3.5&&id<4.5){
for(int i=0;i<5;i++){
float x=pos.x+3.1-float(i)*.167-.42*pos.y*pos.y;
c*=1.-.91*(1.-smoothstep(.01,.046,abs(x)))*(1.-smoothstep(.25,.5,abs(pos.y-.055)));
}
float scar=abs(pos.x+3.91+.64*pos.y+.023*m);
c+=.18*(1.-smoothstep(.0,.018,scar))*smoothstep(.1,.48,pos.y);
}
vec3 l=normalize(vec3(-.22,.94,-.28));
float nd=max(dot(N,l),0.);
float rim=pow(1.-max(dot(N,V),0.),3.);
float nearLight=clamp(1.12-eye.z*.086,.06,1.)+.51*run;
vec3 lit=c*(.81+.19*m+.12*f)*(vec3(.04,.085,.095)+nd*vec3(.39,.92,.96)+nearLight*max(dot(N,V),0.)*vec3(.79,.78,.68));
lit+=vec3(.23,.75,.81)*(rim*(.05+.59*nd)+.15*pow(nd,16.));
lit+=vec3(.48,.145,.072)*max(0.,dot(N,normalize(vec3(.91,-.22,-.45))))*.29;
lit+=burst*c*1.5;
gl_FragColor=vec4(mix(lit,vec3(.008,.125,.144),smoothstep(3.,25.,eye.z)*(.84-.49*run)),1.);
}`,{side:T.DoubleSide})
function tone(start,end,len,level,delay=0){
 if(!soundOn||!audio)return
 let o=audio.createOscillator(),v=audio.createGain(),at=audio.currentTime+delay
 o.frequency.setValueAtTime(start,at);o.frequency.exponentialRampToValueAtTime(end,at+len)
 v.gain.setValueAtTime(.0001,at);v.gain.exponentialRampToValueAtTime(level,at+.018);v.gain.exponentialRampToValueAtTime(.0001,at+len)
 o.connect(v).connect(audio.destination);o.start(at);o.stop(at+len+.01)
}
let shark,muted=false,G,keys=new Set(),finger=null,firing=false
const fx=$('fx'),ctx=fx.getContext('2d'),combat=new T.Group()
scene.add(combat)
const hull=new T.Group();combat.add(hull)
const colors={}
function mesh(geometry,color,x,y,z,glow=false){
 let key=color+'-'+glow
 let m=colors[key]??=glow?new T.MeshBasicMaterial({color}):new T.MeshStandardMaterial({color,metalness:.52,roughness:.34})
 let obj=new T.Mesh(geometry,m);obj.position.set(x,y,z);hull.add(obj);return obj
}
function pod(x,y,z,a,b,c,color,glow){
 let obj=mesh(new T.SphereGeometry(1,32,18),color,x,y,z,glow);obj.scale.set(a,b,c);return obj
}
function tube(x,y,z,r,len,color,glow){
 let obj=mesh(new T.CylinderGeometry(r,r,len,18),color,x,y,z,glow);obj.rotation.z=Math.PI/2;return obj
}
const iron=0x273b41,gold=0xff841e,trim=0x92a4a7
pod(0,0,0,1.05,.39,.44,gold)
pod(.44,.1,0,.55,.376,.413,0x0c303b)
pod(.56,.29,.23,.23,.05,.06,0x62dcea,true)
for(let i=-1;i<=1;i++){
 let band=mesh(new T.TorusGeometry(.39,.035,10,32),iron,-.31+i*.23,0,0)
 band.rotation.y=1.57;band.scale.set(1.12,1,1)
}
for(let d of [-1,1]){
 tube(-.34,-.2,d*.355,.144,1.25,iron)
 tube(-.32,-.2,d*.355,.151,.77,gold)
 tube(-.97,-.2,d*.355,.15,.12,trim)
 tube(-1.043,-.2,d*.355,.128,.032,0x67ffff,true)
 pod(.84,-.1,d*.2,.121,.096,.096,0xf3ffed,true)
}
tube(-.18,.44,0,.11,.47,iron)
tube(0,.47,0,.046,1.72,trim)
pod(-.17,.53,0,.09,.065,.08,0xff4636,true)
mesh(new T.BoxGeometry(.46,.14,.58),iron,0,-.37,0)
let sun=new T.DirectionalLight(0xfff8e5,3.9);sun.position.set(4,8,5)
combat.add(sun,new T.HemisphereLight(0xc4faff,0x176384,2.1))
const rnd=(a,b)=>a+(b-a)*Math.random()
const motes=Array.from({length:165},()=>[Math.random(),Math.random(),rnd(.15,1.4)])
function setupHunt(){
 shark=animals[3];shark.material=hunterSkin;shark.frustumCulled=false
 $('menu').onclick=mainMenu;$('dive').onclick=startRun;$('hold').onclick=hold
 $('sound').addEventListener('click',()=>muted=!soundOn)
 $('fire').onpointerdown=e=>{e.currentTarget.setPointerCapture(e.pointerId);firing=true;G.queue=true}
 $('fire').onlostpointercapture=()=>firing=false
 $('dash').onpointerdown=()=>dash()
 canvas.addEventListener('pointerdown',e=>{
  if(mode!=='hunt'||finger)return
  canvas.setPointerCapture(e.pointerId);finger={id:e.pointerId,y:e.clientY,start:G.aim}
  if(e.pointerType==='mouse')firing=true
 })
 canvas.addEventListener('pointermove',e=>{
  if(mode!=='hunt')return
  if(e.pointerType==='mouse')G.aim=clamp(e.clientY/innerHeight,.21,.77)
  else if(finger?.id===e.pointerId)G.aim=clamp(finger.start+1.4*(e.clientY-finger.y)/innerHeight,.21,.77)
 })
 canvas.addEventListener('lostpointercapture',e=>{if(finger?.id===e.pointerId){finger=null;if(e.pointerType==='mouse')firing=false}})
 window.addEventListener('keyup',e=>keys.delete(e.code))
 window.addEventListener('blur',()=>{if(mode==='hunt')hold()})
 document.addEventListener('visibilitychange',()=>{if(document.hidden&&mode==='hunt')hold()})
}
function huntKey(e){
 if(mode==='home'){if(!e.repeat&&(e.code==='Enter'||e.code==='Space')){e.preventDefault();startRun()}return}
 if(e.code==='Space')G.queue=true
 if(e.code==='Escape'){hold();return}
 if(e.code==='Space'||e.code.startsWith('Arrow'))e.preventDefault()
 keys.add(e.code)
 if(!e.repeat&&['ShiftLeft','ShiftRight','KeyX'].includes(e.code))dash()
}
function clearControls(){keys.clear();finger=null;firing=false}
function mainMenu(){
 clearControls();activate(3);shoal.visible=combat.visible=false;shark.scale.setScalar(1);show('home');blackwater(0)
}
function startRun(){
 clearControls();if(!soundOn&&!muted)try{$('sound').click()}catch{}
 activate(3);shoal.visible=false;combat.visible=true;show('hunt')
 G={phase:0,tm:0,total:0,y:.51,aim:.51,x:.72,sy:.47,sx:.36,hp:6,max:18,hits:18,shot:0,heat:0,hot:false,inv:0,boost:0,cool:0,flash:0,pain:0,
 objects:[],bits:[],next:2.55,attack:3.15,rush:0,lock:.5,transition:0,notice:'',note:0,landed:0,shots:0}
 tone(220,56,.58,.18);blackwater(0)
}
function hold(){
 clearControls()
 review('Blackwater / Combat paused','Paused','Drag up and down or use W / S. Line up with the shark and hold Fire or Space. Dash with Shift into a bite to counter for 5 damage and cool the gun. Collect green repairs. Release Fire to cool the gun.',[],'Resume',()=>show('hunt'))
}
function dash(){
 if(mode!=='hunt'||G.cool>0)return
 G.boost=.66;G.cool=2.65;G.inv=Math.max(G.inv,.72);tone(90,640,.36,.21)
}
function endRun(won){
 clearControls();combat.visible=false
 let best=G.total
 if(won)try{best=Math.min(+localStorage.blackwaterTime||999,best);localStorage.blackwaterTime=best}catch{}
 tone(won?330:130,won?840:21,.87,.22)
 review('Blackwater / Stage '+(G.phase+1)+' of 3',won?'Predator defeated':'Hull destroyed',
 won?'Clear time '+G.total.toFixed(1)+' s · Best '+best.toFixed(1)+' s · '+G.landed+' hits':'You landed '+G.landed+' hits. Dash through red attack lanes and mines. Release Fire when the cannon gets hot.',[],'Fight again',startRun)
}
function sparks(x,y,color,count){
 for(let i=0;i<count;i++)G.bits.push({x,y,vx:rnd(-.31,.31),vy:rnd(-.37,.37),color,life:rnd(.15,.57)})
}
function hit(cost){
 if(G.inv>0)return
 G.hp=Math.max(0,G.hp-cost);G.inv=1.12;G.pain=.46;sparks(G.x,G.y,'#ff9f42',36);tone(178,31,.42,.32)
 if(!G.hp)endRun(false)
}
function stageWon(){
 let g=G
 sparks(g.sx,g.sy,'#afffff',62);tone(240,42,.65,.26)
 if(g.phase===2){endRun(true);return}
 g.phase++;g.max=g.hits=g.phase===1?22:30;g.transition=2;g.note=0;g.tm=0;g.next=.74;g.attack=1.55;g.rush=0;g.objects=[];g.hot=false;g.heat=g.cool=0;g.inv=2
}
function simulate(dt){
 let g=G,mirror=g.phase===1,dir=mirror?1:-1
 g.total+=dt
 for(let k of ['heat','cool','boost','flash','pain','shot','inv','note'])g[k]=Math.max(0,g[k]-dt*(k==='heat'?(g.hot?.68:.405):1))
 if(g.hot&&g.heat<=.02)g.hot=false
 let axis=+(keys.has('ArrowDown')||keys.has('KeyS'))-+(keys.has('ArrowUp')||keys.has('KeyW'))
 g.aim=clamp(g.aim+axis*.83*dt,.21,.77)
 g.y+=clamp(g.aim-g.y,-dt*1.13,dt*1.13)
 g.x+=((mirror?.28:.72)+(g.boost?dir*.115:0)-g.x)*dt*11
 for(let p of g.bits){p.x+=p.vx*dt;p.y+=p.vy*dt;p.life-=dt}
 g.bits=g.bits.filter(p=>p.life>0)
 if(g.transition>0){
  g.transition-=dt;g.sx+=((mirror?.67:.33)-g.sx)*dt*3;g.sy+=dt*(.5-g.sy)*4;return
 }
 g.tm+=dt;g.next-=dt;g.attack-=dt
 let speed=1+g.phase*.19
 if(g.next<=0){
  let repair=Math.random()<.24&&g.hp<6
  g.objects.push({type:repair?'repair':'mine',x:1.08,y:Math.random()<.58?g.y:rnd(.22,.76),vx:-rnd(.26,.32)*speed})
  g.next=rnd(1.46,2.21)/speed
 }
 if(g.attack<=0&&g.rush<=0){
  g.rush=1.66;g.lock=g.y;g.attack=rnd(4.38,5.52)/speed;tone(320,95,.4,.16);tone(350,110,.38,.13,.31)
 }
 let ahead=mirror?.67:.33
 if(g.rush>0){
  g.rush=Math.max(0,g.rush-dt);g.sy+=(g.lock-g.sy)*Math.min(1,9*dt)
  let lunge=Math.max(0,1-Math.abs(g.rush-.42)/.42)
  g.sx=ahead-dir*.46*lunge
  if(Math.abs(g.sx-g.x)<.082&&Math.abs(g.sy-g.y)<.092){
   if(g.boost>0){
    g.hits=Math.max(0,g.hits-5);g.flash=.29;g.rush=0;g.heat=0;g.hot=false;g.notice='COUNTER  −5';g.note=.82
    sparks(g.x,g.y,'#7dffff',45);tone(240,44,.54,.31)
    if(!g.hits){stageWon();return}
   }else hit(2)
  }
 }else{
  g.sy+=(.48+.153*sin(g.tm*1.55*speed)+.082*sin(g.tm*.76+1.12)-g.sy)*dt*4.7
  g.sx=ahead+.032*sin(g.tm*2.34)
 }
 if(mode!=='hunt')return
 if((g.queue||firing||keys.has('Space'))&&g.shot<=0&&!g.hot){
  g.queue=false;g.shot=.145;g.heat+=.153;g.shots++
  if(g.heat>=1){g.heat=1;g.hot=true;tone(244,63,.48,.11)}
  g.objects.push({type:'bolt',x:g.x+dir*.045,y:g.y-.023,vx:dir*1.6})
  tone(970,132,.145,.105)
 }
 for(let a of g.objects){
  a.x+=a.vx*dt
  if(a.type==='bolt'){
   if(Math.abs(g.sy-a.y)<clamp(.046*aspect,.053,.074)&&Math.abs(a.x-g.sx)<.082){
    a.dead=true;g.hits--;g.landed++;g.flash=.102;sparks(a.x,a.y,'#7dffff',12);tone(170,50,.11,.095)
    if(g.hits===0){stageWon();return}
   }
  }else if(Math.abs(a.x-g.x)<.062&&Math.abs(a.y-g.y)<.064){
   a.dead=true
   if(a.type==='repair'){g.hp=Math.min(6,g.hp+2);tone(480,920,.24,.11);sparks(a.x,a.y,'#6affae',20)}
   else{sparks(a.x,a.y,'#ff7643',23);hit(1);if(mode!=='hunt')return}
  }
 }
 g.objects=g.objects.filter(a=>!a.dead&&a.x>-.18&&a.x<1.18)
}
function overlay(){
 let w=innerWidth,h=innerHeight,g=G,unit=clamp(Math.min(w,h)/46,10,21)
 if(fx.width!==Math.round(w*1.5)||fx.height!==Math.round(h*1.5)){fx.width=Math.round(w*1.5);fx.height=Math.round(h*1.5)}
 let c=ctx;c.setTransform(1.5,0,0,1.5,0,0);c.clearRect(0,0,w,h)
 function line(x,y,x1,y1,color,n){
  c.strokeStyle=color;c.lineWidth=n;c.beginPath();c.moveTo(x,y);c.lineTo(x1,y1);c.stroke()
 }
 function disk(x,y,r,color){c.fillStyle=color;c.beginPath();c.arc(x,y,r,0,7);c.fill()}
 for(let [x,y,s] of motes){
  let a=((x-g.total*.36*s)%1+1)%1*w,b=(y+.01*sin(g.total*2+x*70))*h
  line(a,b,a+unit*s*(g.boost?3:.62),b,'rgba(166,247,255,'+(.17*s)+')',s)
 }
 // Near cables traverse faster than the suspended silt.
 for(let j=0;j<4;j++){
  let x=(1-((g.total*.23+j*.28)%1))*w*1.35-.13*w
  let y=j%2===0?0:h,dr=j%2===0?1:-1
  let len=h*(.14+.08*sin(j*7.9))
  line(x,y,x-len*.44,y+dr*len,'#010b10aa',unit*.21)
  for(let i=1;i<=7;i++){
   let f=i/7
   c.beginPath();c.ellipse(x-len*.44*f,y+dr*len*f,unit*.23,unit*.61,dr*.42,0,7);c.strokeStyle='#051218c2';c.lineWidth=unit*.15;c.stroke()
  }
 }
 let X=g.x*w,Y=g.y*h,enemy=g.sy*h
 let jet=Math.min(w*.058,h*.108)
 for(let i=0;i<30;i++){
  let f=(i/30+g.total*2)%1
  disk(X-jet*(.83+f*(g.boost?3:1.5)),Y+jet*(.17+.23*f*sin(i*67)),(1-f)*unit*.19+.4,'#a5fbff96')
 }
 if(g.rush>.84){
  let y=g.lock*h,r=h*.093
  c.fillStyle='#ff361638';c.fillRect(0,y-r,w,2*r)
  c.setLineDash([10,8]);for(let a of [-1,1])line(0,y+a*r,w,y+a*r,'#ff735d',1.6);c.setLineDash([])
 }
 if(g.inv>0&&g.transition<=0){
  c.strokeStyle=g.boost?'#62ffff':'#ff9368';c.lineWidth=2;c.beginPath();c.ellipse(X,Y,jet*1.45,jet*.84,0,0,7);c.stroke()
 }
 let ret=g.phase===1?1:-1
 line(X+ret*jet,Y-.023*h,g.sx*w,Y-.023*h,'#aaffff45',1)
 for(let a of g.objects){
  let x=a.x*w,y=a.y*h
  if(a.type==='bolt'){
   c.shadowBlur=16;c.shadowColor='#10dfff'
   line(x,y,x-ret*.042*w,y,'#4cfaff',5);line(x,y,x-ret*.038*w,y,'#efffff',2)
  }else if(a.type==='mine'){
   let r=unit*1.1
   for(let i=0;i<8;i++){let v=i*.785+t;line(x,y,x+r*1.46*sin(v),y+r*1.46*Math.cos(v),'#f57154',3)}
   c.shadowColor='#ff3615';c.shadowBlur=13
   disk(x,y,r,'#ff5120');disk(x,y,r*.87,'#291d21');disk(x,y,r*(.33+.12*sin(t*12)),'#ff7446')
  }else{
   c.shadowBlur=15;c.shadowColor='#45ffb4';disk(x,y,unit*1.1,'#063f32')
   line(x-unit*.63,y,x+unit*.63,y,'#62ffbb',5);line(x,y-unit*.63,x,y+unit*.63,'#62ffbb',5)
  }
  c.shadowBlur=0
 }
 for(let p of g.bits){c.globalAlpha=Math.min(1,p.life*4);disk(p.x*w,p.y*h,p.life*6,p.color)}c.globalAlpha=1
 if(g.heat>0)line(X-jet,Y+jet*.77,X+jet,Y+jet*.77,'#112832',5)
 line(X-jet,Y+jet*.77,X-jet+jet*2*g.heat,Y+jet*.77,g.heat>.76?'#ff5824':'#65fafe',4)
 if(g.pain>0){
  let v=c.createRadialGradient(w/2,h/2,0,w/2,h/2,Math.hypot(w,h)/2)
  v.addColorStop(0,'#ff000000');v.addColorStop(1,'rgba(255,35,0,'+g.pain*1.9+')');c.fillStyle=v;c.fillRect(0,0,w,h)
 }
 $('hp').textContent=g.hp+'/6';$('life').style.width=g.hp/6*100+'%';$('enemyHp').style.width=g.hits/g.max*100+'%'
 $('leg').textContent=['01 / ESCAPE','02 / PURSUIT','03 / FRENZY'][g.phase]
 $('call').textContent=g.transition>0?(g.phase===1?'HUNT IT DOWN':'FINAL ATTACK'):g.rush>.84?'DODGE!':g.note>0?g.notice:g.hot?'COOLING':g.boost?'BOOST':''
 $('call').style.color=g.rush>.84?'#ff856a':'#fff'
 $('dash').textContent=g.cool?g.cool.toFixed(1)+'s':'DASH'
 $('fire').classList.toggle('hot',g.hot);$('fire').textContent=g.hot?'HOT':'FIRE'
 $('tip2').textContent=g.rush>.84?'Dodge or dash into the bite':g.total<4?'Steer up or down · Hold Fire':g.hot?'Release Fire to cool down':g.total<12?'Dodge mines · Grab green repairs':g.phase===1?'Chase it · Fire forward':'Line up and fire backward'
}
function blackwater(dt){
 let home=mode==='home'
 t+=dt;u.t.value=t;u.wide.value=aspect;u.run.value=home?0:1
 cam.position.set(0,0,0);cam.zoom=1;cam.updateProjectionMatrix()
 shark.rotation.order='YXZ'
 if(home){
  let depth=5.2+4.71/Math.min(1,aspect)+.31*sin(.68*t)
  shark.position.set((.107+.02*sin(t*.37))*depth*.93*aspect,(-.021+.022*sin(.69*t))*depth*.93,-depth)
  shark.rotation.set(.093*sin(t*1.3),1.16+.08*sin(t*.45),-.036+.038*sin(t*1.3))
  u.openJaw.value=.71+.11*sin(1.42*t);u.burst.value=0;u.torch.value.set(.5,.5)
 }else{
  for(let rem=dt;rem>0&&mode==='hunt';rem-=1/90)simulate(Math.min(rem,1/90))
  if(mode!=='hunt')return
  let g=G,h=12*.9326,w=h*aspect,scale=Math.min(w*.042,h*.066)
  let size=scale*(1+.45*clamp(Math.min((1.66-g.rush)*3,g.rush/.42),0,1))
  if(g.transition>0)size*=.68+.32*Math.abs(1-g.transition)
  let reverse=g.phase===1?clamp(Math.min((1.66-g.rush)*3.7,g.rush*4),0,1):0
  let offset=g.phase===1?2.5:3.35
  shark.position.set((g.sx-.5)*w-size*offset,(.5-g.sy)*h,-12)
  shark.scale.setScalar(size)
  shark.rotation.set(.12*sin(t*3.3),Math.PI-.18-.08*sin(t*2),-.07*sin(t*3))
  if(g.phase===1&&g.rush>0){
   shark.rotation.y+=(.22-shark.rotation.y)*reverse
   shark.position.x=(g.sx-.5)*w+size*(-2.5+5.85*reverse)
  }
  hull.scale.setScalar(Math.min(.055*w,.105*h))
  hull.position.set((g.x-.5)*w,(.5-g.y)*h,-12)
  hull.rotation.set(.18+.07*sin(t*4),-.15,clamp((g.y-g.aim)*1.5,-.34,.34))
  u.openJaw.value=g.rush?.99:.37+.17*sin(3*t)
  u.torch.value.set(g.x,1-g.y);u.burst.value=g.flash*3.1
  cam.rotation.z=g.pain*.047*sin(t*66)
 }
 u.crop.value.set(.84*Math.min(1,aspect/1.777),.84*Math.min(1,1.777/aspect))
 u.shift.value.set(home?.011*sin(t*.37):.075*sin(.34*t),home?.012*sin(t*.63):(.5-G.y)*.21)
 ren.render(scene,cam);cam.rotation.z=0
 if(!home)overlay()
}
