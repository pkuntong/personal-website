{
const $=i=>document.getElementById(i),T=THREE,cv=$('c');
let R;try{R=new T.WebGLRenderer({canvas:cv,antialias:true,powerPreference:'high-performance',preserveDrawingBuffer:!!window.__test});if(!R.capabilities.isWebGL2)throw 0}catch(e){$('err').hidden=false;$('start').hidden=true;$('fade').style.opacity=0;throw e}
R.autoClear=false;R.outputColorSpace=T.LinearSRGBColorSpace;
const W=makeWorld(),U=W.U,K=makeCockpit(W.tN),calm=matchMedia('(prefers-reduced-motion:reduce)').matches;

/* ---------- render targets ---------- */
const cam=new T.PerspectiveCamera(70,1,.1,900),icam=new T.PerspectiveCamera(70,1,.05,10),mcam=new T.PerspectiveCamera(15,3.8,1,900);
const rt=(s=0,d=true)=>new T.WebGLRenderTarget(4,4,{type:T.HalfFloatType,samples:s,depthBuffer:d});
const main=rt(4),refl=rt(),rb1=rt(0,false),rb2=rt(0,false),rb3=rt(0,false),b1=rt(0,false),b1b=rt(0,false),b2=rt(0,false),b2b=rt(0,false),mir=rt();mir.setSize(480,128);K.mirM.uniforms.map.value=mir.texture;
const qs=new T.Scene(),qc=new T.Camera(),q=new T.Mesh(new T.PlaneGeometry(2,2));q.frustumCulled=false;qs.add(q);
const QM=(f,u)=>new T.ShaderMaterial({vertexShader:QV,fragmentShader:f,uniforms:u,depthTest:false,depthWrite:false});
const mBr=QM(BRF,{t:{value:null},d:{value:new T.Vector2()}}),mBl=QM(BLF,{t:{value:null},d:{value:new T.Vector2()}}),mVB=QM(VBF,{t:{value:null},h:{value:.03}});
const C={t:{value:main.texture},b1:{value:b1.texture},b2:{value:b2.texture},tN:{value:W.tN}};for(const k of'uTime uA uRain uWT uWP uGlass uCrack uExp'.split(' '))C[k]={value:0};const mC=QM(CF,C);
const pass=(m,t)=>{q.material=m;R.setRenderTarget(t);R.render(qs,qc)};
let VW=1,VH=1,scale=1,portrait=true;
function size(){VW=innerWidth||1;VH=innerHeight||1;portrait=VW<VH;const dpr=Math.min(devicePixelRatio||1,2);R.setPixelRatio(dpr);R.setSize(VW,VH,false);
  let w=VW*dpr,h=VH*dpr;const k=Math.min(1,Math.sqrt(1.5e6/(w*h)))*scale;w=Math.max(2,w*k|0);h=Math.max(2,h*k|0);main.setSize(w,h);refl.setSize(w*.5|0,h*.5|0);rb1.setSize(w*.25|0,h*.25|0);rb2.setSize(w*.25|0,h*.25|0);rb3.setSize(w*.125|0,h*.125|0);
  b1.setSize(w>>2,h>>2);b1b.setSize(w>>2,h>>2);b2.setSize(w>>4,h>>4);b2b.setSize(w>>4,h>>4);
  for(const c of[cam,icam]){c.aspect=VW/VH;c.fov=portrait?80:56;c.updateProjectionMatrix()}
  K.mir.position.set(portrait?.045:.33,portrait?.375:.205,-.545);K.mir.lookAt(portrait?0:.14,portrait?.06:.05,0);W.roadU.uRes.value.set(w,h);C.uA.value=VW/VH}
addEventListener('resize',size);size();
function render(cockpit){
  U.uFlip.value=1;const lite=on=>{for(const o of W.thin)o.visible=!on;for(const c of W.cars)c.lod(on||Math.abs(c.g.position.z)>38)};lite(true);
  if(cockpit&&(frame&1||window.__test)){ // rear-view mirror
    W.roadU.uRefl.value=0;W.glU.uH.value=300;mcam.position.set(px,1.28,1.2);mcam.lookAt(px-.1,1.05,40);W.rain.visible=false;R.setRenderTarget(mir);R.clear();R.render(W.scene,mcam);W.rain.visible=rainAmt>.02}
  W.road.visible=false;W.rain.visible=false;U.uFlip.value=-1;W.glU.uH.value=refl.height/(2*Math.tan(cam.fov*Math.PI/360))*2;R.setRenderTarget(refl);R.clear();R.render(W.scene,cam);
  for(const[a,b,h]of[[refl,rb1,.020],[rb1,rb2,.075],[rb2,rb1,.030]]){mVB.uniforms.t.value=a.texture;mVB.uniforms.h.value=h;pass(mVB,b)}mVB.uniforms.t.value=rb1.texture;mVB.uniforms.h.value=.19;pass(mVB,rb3);W.roadU.tRB.value=rb1.texture;W.roadU.tRC.value=rb3.texture;
  lite(false);W.road.visible=true;W.rain.visible=rainAmt>.02;U.uFlip.value=1;W.roadU.uRefl.value=1;W.roadU.tR.value=refl.texture;W.glU.uH.value*=main.height/refl.height;R.setRenderTarget(main);R.clear();R.render(W.scene,cam);
  mBr.uniforms.t.value=main.texture;mBr.uniforms.d.value.set(1/main.width,1/main.height);pass(mBr,b1);
  const bl=(a,b,n)=>{for(let i=0;i<n;i++){mBl.uniforms.t.value=a.texture;mBl.uniforms.d.value.set(1/a.width,0);pass(mBl,b);mBl.uniforms.t.value=b.texture;mBl.uniforms.d.value.set(0,1/a.height);pass(mBl,a)}};
  bl(b1,b1b,1);mBl.uniforms.t.value=b1.texture;mBl.uniforms.d.value.set(0,0);pass(mBl,b2);bl(b2,b2b,2);
  C.uGlass.value=cockpit?1:0;pass(mC,null);if(cockpit){R.clearDepth();R.render(K.scene,icam)}}

/* ---------- the road, identical every hour ---------- */
const LX=[-3.7,0,3.7],LAPS=6;
const HZ=[[210,2,'car'],[340,0,'work'],[470,1,'truck'],[600,1,'work'],[606,2,'car'],[735,0,'car'],[865,0,'truck'],[990,2,'work'],[1100,0,'work'],[1106,1,'car'],[1225,1,'truck'],[1345,2,'car']];
const NIGHT=[ // speed m/s, rain, wet, fog, lamps, share of lamps dead, ambient, fog colour, day
 {v:31,rain:.30,wet:.85,fog:.0042,lamp:1,left:0,amb:[.020,.024,.036],fc:[.018,.020,.027],day:0},
 {v:34,rain:.55,wet:1,fog:.0055,lamp:1,left:.12,amb:[.018,.022,.034],fc:[.018,.020,.028],day:0},
 {v:37,rain:1,wet:1,fog:.0075,lamp:.85,left:.3,amb:[.014,.018,.030],fc:[.016,.019,.028],day:0},
 {v:39,rain:.12,wet:.9,fog:.0170,lamp:.9,left:.2,amb:[.020,.023,.030],fc:[.040,.040,.044],day:0},
 {v:39,rain:.45,wet:1,fog:.0060,lamp:0,left:0,amb:[.007,.009,.016],fc:[.006,.007,.011],day:0},
 {v:41,rain:.06,wet:.8,fog:.0048,lamp:.5,left:.5,amb:[.10,.10,.14],fc:[.13,.095,.10],day:.45},
 {v:30,rain:0,wet:.6,fog:.0034,lamp:0,left:0,amb:[.34,.29,.29],fc:[.52,.31,.20],day:1}];
const SIGN=[['Home','6 miles'],['Home','6 miles'],['Home','6 miles'],['You have passed','this sign 3 times'],['{P}','slow down',1],['Home','next exit']];
const SAY=[
 [0,40,'Midnight on 91.9. Light rain on Route 9, and hardly anyone out.'],[0,640,'If you’re heading home, take it steady. Somebody’s waiting up.'],[0,1300,'You may lose us in the tunnel.'],
 [1,60,'One o’clock. Light rain on Route 9, and hardly anyone out.'],[1,330,'We have a caller. There’s a car ahead of her that moves whenever she moved.'],[1,650,'She’d like you to read its plate.'],
 [2,50,'Two o’clock. We checked the cameras. You’re the only car on Route 9.'],[2,420,'They steer where you steered. They can’t see you.'],[2,960,'Drive carefully. You’ll meet this one later.'],
 [3,50,'Three o’clock. Visibility is poor.'],[3,420,'Count the tail lights. Then count the hours.'],[3,980,'None of them has ever looked back.'],
 [4,40,'Four o’clock. The power is out on Route 9.'],[4,430,'There’s nothing behind you.'],[4,860,'That one isn’t from earlier tonight.'],[4,1060,'That’s the one you haven’t driven yet.'],
 [5,50,'Five o’clock. Nearly light.'],[5,520,'Everyone on this road just wants to get home.'],[5,1120,'One more tunnel. Let them go with you.']];
const PAINTS=[['Oxblood',[.095,.006,.008]],['Midnight blue',[.008,.020,.085]],['Silver',[.20,.205,.21]],['Bottle green',[.007,.050,.028]]];

/* safe line through the obstacles, for ordinary traffic */
const free=(()=>{const a=[];for(const[s,l]of HZ){const g=a.find(o=>Math.abs(o.s-s)<20);if(g)g.b.add(l);else a.push({s,b:new Set([l])})}let last=1;return a.map(o=>{const f=[0,1,2].filter(l=>!o.b.has(l)).sort((x,y)=>Math.abs(x-last)-Math.abs(y-last))[0];last=f;return[o.s,LX[f]]})})();
const safeX=s=>{let p=[0,0];for(const n of free){if(s<n[0])return lerp(p[1],n[1],sst(p[0]+22,n[0]-34,s));p=n}return p[1]};

/* ---------- pools ---------- */
const me=W.newCar(),follow=W.newCar(),ghosts=Array.from({length:LAPS},()=>W.newCar()),movers=Array.from({length:3},()=>W.newCar()),opp=Array.from({length:6},()=>W.newCar()),wreckPool=Array.from({length:3},()=>W.newCar());
const hz=HZ.map(([s,l,k],i)=>{const o={s,x:LX[l],k,i};if(k=='car'){o.car=W.newCar();o.hw=.93;o.a=-2.4;o.b=2.4}else if(k=='truck'){o.m=W.newTruck();o.hw=1.25;o.a=-.6;o.b=11.4}else{o.m=W.newWork();o.m.scale.x=LX[l]>2?-1:1;o.hw=1.4;o.a=-3.2;o.b=1.6}return o});
const dull=[[.19,.19,.195],[.02,.02,.022],[.12,.13,.15],[.16,.10,.06]],strange=['7KD 402','BRV 118','M4T 9930','LQZ 551','2WN 874'].map(plateTex);
const paint=(c,p,t)=>{c.u.uPaint.value.setRGB(...p);c.pu.map.value=t};
hz.forEach(h=>h.car&&paint(h.car,dull[h.i%4],strange[h.i%5]));movers.forEach((c,i)=>paint(c,dull[(i+1)%4],strange[i]));opp.forEach((c,i)=>paint(c,dull[i%4],strange[i%5]));
let plate='HOME 24',col=0,myTex=plateTex(plate);
const dress=()=>[me,follow,...ghosts,...wreckPool].forEach(c=>paint(c,PAINTS[col][1],myTex));dress();

/* ---------- state ---------- */
let st='menu',t=0,frame=0,lap=0,ls=0,S=300,px=0,vx=0,tx=0,v=0,brake=0,rainAmt=.3,bend=0,flash=0,flashT=4,shake=0,crack=0,wt=0,said=0,capT=0,capS='',fade=1,fadeTo=0,endT=0,tunL=1,blackout=0,yaw=0,odd=0,folOn=0,exp=1,redNear=0,scr=0,tries=0;
let rec=[],cur=null,wrecks=[],stats;const cnd={rain:.3};
const reset=()=>{lap=0;rec=[];wrecks=[];stats={crash:0,pass:0,best:9,t:0}};reset();
function beginLap(n,fresh){lap=n;ls=fresh?0:ls-LAP;cur=new Float32Array(LAP+2);said=0;folOn=0;if(fresh){px=vx=tx=0;v=NIGHT[n].v*.8;crack=0}
  const nv=NIGHT[n].v;ghosts.forEach((c,j)=>{c.live=j<n&&n<LAPS;if(!c.live)return;const d=(n-j)*2.9,f=(n-j)/(n+1)*.92+.03;if(j<Math.floor(tries/2)&&n>1){c.live=false;return}c.lead=clamp(LAP*f*d/nv*(tries?.75+Math.random()*.5:1),34,330);c.vel=nv-d;{let m=c.lead*nv/d;for(const q of[603,1103])if(Math.abs(m-q)<105)m=q+(m<q?-105:105);c.lead=Math.max(34,m*d/nv)}c.gs=c.lead;c.passed=false;c.near=9});
  movers.forEach((c,i)=>{c.live=n==0;c.gs=[120,420,800][i];c.vel=[21,22,22][i];c.near=9});
  opp.forEach((c,i)=>{c.live=n<2;c.oz=-120-i*70});
  if(n<LAPS){const s=SIGN[n];W.sign.redraw(s[0].replace('{P}',plate),s[1],s[2])}
  if(n>0&&n<LAPS){blackout=.95;Snd.click()}}
const rpm=()=>{const m=v*2.237,g=m<18?0:m<34?1:m<50?2:3;return clamp([.10+m*.022,.10+m*.0115,.09+m*.0080,.055+m*.0033][g],.1,1)+(brake>.3?-.02:0)+Math.sin(t*1.3)*.002};
const clock=()=>{const m=clamp(Math.floor(ls/LAP*60),0,59);return st=='end'?'6:00 AM':((lap||12)+':'+String(m).padStart(2,'0')+' AM')};
function say(s){capS=s;capT=5.2;$('cap').textContent=s;$('cap').style.opacity=1;Snd.static_()}
function hit(who){if(st!='drive'||window.__god)return;st='dead';stats.crash++;tries++;shake=calm?0:1;crack=1;Snd.crash();const ca=clock();
  if(who=='you'){wrecks=[{s:ls+4,x:7.0-1.5},...wrecks].slice(0,3)}else wrecks=[{s:ls+2,x:5.6},...wrecks].slice(0,3);
  $('cap').style.opacity=0;
  $('dt').textContent=ca;$('dp').textContent=who=='you'?`You hit a car with the plate ${plate}. The driver’s seat was still warm.`:who=='truck'?'You hit the back of a parked truck.':who=='work'?'You drove into the road works.':who=='mover'?'You hit the car in front.':'You hit a stalled car.';
  setTimeout(()=>{if(st=='dead'){$('dead').hidden=false;$('again').focus({preventScroll:true})}},window.__test?0:1100)}

/* ---------- simulation ---------- */
const keys={};let drag=null;
function step(dt){
  t+=dt;frame++;const N=NIGHT[Math.min(lap,LAPS)],live=st=='drive'||st=='end';
  if(live){
    stats.t+=dt;const bk=keys.ArrowDown||keys.s||keys[' ']||(drag&&drag.b);brake=lerp(brake,bk?1:0,1-Math.exp(-dt*9));
    v=lerp(v,N.v*(1-.45*brake),1-Math.exp(-dt*(brake>.4?1.9:1.1)));
    if(st=='drive'){const k=(keys.ArrowRight||keys.d?1:0)-(keys.ArrowLeft||keys.a?1:0);if(k)tx=clamp(px+k*3.2,-5.1,5.1);else if(!drag&&(keys.was))tx=px+vx*.18;keys.was=!!k;
      tx=clamp(tx-bend*v*v*.9*dt,-5.1,5.1)}else tx=lerp(tx,0,dt);
    const ax=(tx-px)*34-vx*10.5;vx=clamp(vx+ax*dt,-8.2,8.2);px+=vx*dt;
    const o=ls;ls+=v*dt;S+=v*dt;
    if(st=='drive'){for(let i=Math.ceil(o);i<=ls&&i<=LAP;i++)cur[i]=px;
      if(ls>=LAP){rec[lap]=cur;tries=0;if(lap+1<LAPS)beginLap(lap+1);else finish()}}
  }else if(st=='dead'){v=lerp(v,0,1-Math.exp(-dt*5));S+=v*dt*.25;vx*=.9}
  // conditions ease toward this hour
  const k=1-Math.exp(-dt*(live?1.1:9)),E=(o,q)=>{o.value=lerp(o.value,q,k)};
  rainAmt=lerp(rainAmt,N.rain,k);E(U.uWet,N.wet);E(U.uFogD,N.fog);E(U.uLamp,N.lamp*(lap==4?0:1));U.uLeft.value=N.left;E(U.uDay,N.day);
  for(const[u,c]of[[U.uAmb,N.amb],[U.uFog,N.fc]]){u.value.r=lerp(u.value.r,c[0],k);u.value.g=lerp(u.value.g,c[1],k);u.value.b=lerp(u.value.b,c[2],k)}
  odd=lerp(odd,lap>0&&lap<LAPS?.3+lap*.14:0,dt*.5);
  const lapS=st=='menu'?300:ls,ang=lapS/LAP*Math.PI*2;bend=st=='menu'?0:(Math.sin(ang*3)*.00042+Math.sin(ang*5+1)*.00026)*sst(0,160,lapS)*sst(LAP,LAP-240,lapS)*(st=='end'?.3:1);yaw-=bend*v*dt*2;yaw*=1-dt*.02;
  blackout=Math.max(0,blackout-dt);tunL=blackout>.0?(blackout<.22?(Math.sin(t*90)>0?.8:0):0):lerp(tunL,1,dt*8);
  flash*=Math.exp(-dt*7);if((lap==2&&live)){flashT-=dt;if(flashT<0){flash=.9+Math.random()*.6;flashT=3.5+Math.random()*6;setTimeout(()=>Snd.thunder(),500)}else if(flash>.12&&flash<.3&&Math.random()<dt*9)flash=.9}
  const wp=rainAmt>.7?1.15:rainAmt>.4?1.7:2.6,o=wt;if(rainAmt>.1){wt+=dt/wp;if(Math.floor(wt)>Math.floor(o)||(wt%1>.25&&o%1<=.25))live&&Snd.wiper()}else if(wt%1>.02)wt+=dt/wp;
  C.uWT.value=wt;C.uWP.value=wp;shake*=Math.exp(-dt*3.2);
  // radio
  if(st=='drive'){const L=SAY.filter(q=>q[0]==lap);if(said<L.length&&ls>L[said][1])say(L[said++][2])}
  if(capT>0){capT-=dt;if(capT<=0)$('cap').style.opacity=0}
  place(dt);Snd.update(v,rainAmt,inTun(S),live,brake>.3,odd,rpm(),Math.abs(U.uBrZ.value)<6?1:0);
  if(live&&Math.floor((S-30)/63)!=Math.floor((S-v*dt-30)/63))Snd.joint(v)}
const inTun=s=>((s+TUN_A)%LAP+LAP)%LAP<TUN_A+TUN_B;
function tail(c,x,y,z,on,b){if(on<=.01)return;const k=.42*on+b*.75;for(const a of[-.68,.68])W.glow(x+a,y+.81,z+2.36,1.0*k,.03*k,.014*k,.8+b*.7,.2);
  const w=U.uWet.value*(inTun(S-z)?.15:1);if(w>.3&&st!='menu'&&z<1.5&&z>-150)for(let i=0;i<5;i++){const f=(t*(1.7+i*.13)+i*.37+x)%1,q=.017*w*(1-f)*Math.min(1,f*5),L=lampAt(S-z);for(const a of[-.8,.8])W.glow(x+a*(1+f*.5),.30+f*.75,z+2.7+f*7.5,q*(.75+L*1.5),q*(.50+L*.75),q*(.50+L*.3),1.2+f*2.4,-.2-((i*7+a)%5)*.1)}}
const lampAt=s=>{const d=Math.abs(s/LAMP-Math.round(s/LAMP))*2;return U.uLamp.value*(1-d*.7)};
function head(x,z,on,dir=1){for(const a of[-.66,.66])W.glow(x+a,.635,z+2.32*dir,2.5*on,2.6*on,2.8*on,1.5+Math.min(Math.abs(z)*.008,1.6),1.5)}
function amber(x,y,z,sz=1.7){W.glow(x,y,z,1.9,.56,.03,sz*.72,.6)}
function place(dt){
  W.gl.n=0;const menu=st=='menu',lapS=menu?300:ls,blink=(t*1.5%1)<.5,cap=st=='drive';
  U.uS.value=S;U.uBend.value=bend;U.uTime.value=t%600;U.uPX.value=menu?0:px;U.uFlash.value=flash;U.uYaw.value=yaw*.35;U.uTunL.value=tunL;U.uHL.value=st=='dead'?.4:menu?.9:1;U.uV.value=v;U.uRain.value=rainAmt;C.uRain.value=rainAmt;C.uTime.value=t%600;C.uCrack.value=crack;C.uExp.value=1.12;
  // lap-fixed things; wrap so next hour's copies are visible past the tunnel
  const rel=s=>{let d=s-lapS;if(d<-90)d+=LAP;return-d};
  W.tun.position.z=rel(LAP-TUN_A)<-400&&lapS<TUN_B+95?lapS+TUN_A:rel(LAP-TUN_A);if(lapS>LAP-TUN_A+85)W.tun.position.z=lapS-(LAP-TUN_A);
  W.tun.visible=!menu;W.tunL.visible=tunL>.3;
  if(W.tun.visible&&tunL>.3)for(let z=6;z<TUN_A+TUN_B;z+=12){const q=W.tun.position.z-z;if(q<2&&q>-190)for(const x of[-2.4,2.4])W.glow(x,5.9,q,.55,.44,.28,1.7,0)}
  W.gan.position.z=rel(790);W.gan.visible=!menu&&st!='end';W.brg.position.z=rel(1165);W.brg.visible=!menu&&W.brg.position.z>-520;U.uBrZ.value=W.brg.visible?W.brg.position.z:-9999;
  for(const o of W.signs){const z=rel(o.s);o.g.position.set(9.5,0,z);o.g.visible=!menu&&z<20&&z>-260}
  const n0=Math.ceil((S-60)/LAMP);for(let n=n0;n<n0+9;n++){const s=n*LAMP;if(inTun(s))continue;const h=(x=>x-Math.floor(x))(Math.sin(n*12.9898)*43758.547);if(h<U.uLeft.value)continue;const p=U.uLamp.value;if(p>.02)W.glow(4.82,8.80,S-s,3.2*p,1.62*p,.50*p,2.7+Math.min((s-S)*.016,2.4),1)}
  for(const h of hz){const z=rel(h.s),show=!menu&&z>-420&&st!='end'&&z<60;
    if(h.car){h.car.g.visible=show;h.car.g.position.set(h.x,0,z);h.car.g.rotation.y=(h.i%3-1)*.05;h.car.u.uTail.value=.10;h.car.u.uHead.value=0;h.car.u.uBlink.value=blink?1:0;if(show&&blink)for(const a of[-.79,.79])amber(h.x+a,.807,z+2.36,1.3)}
    else{h.m.visible=show;h.m.position.set(h.x,0,z);if(show){if(h.k=='truck'){if(blink)for(const a of[-1,1])amber(h.x+a,.95,z+.65);for(const a of[-1.1,1.1])W.glow(h.x+a,1.05,z+.65,.6,.022,.01,.7,.3)}
      else{const p=Math.floor(t*3)%4,dir=h.x<2?1:-1;for(let i=0;i<5;i++)if(p<3){amber(h.x+dir*(-.92+i*.37),2.15,z+.12,.9)}if(p<3)for(const y of[-.3,.3])amber(h.x+dir*.45,2.15+y,z+.12,.9)}}}
    if(cap&&z-h.a>-2.3&&z-h.b<2.3&&hitbox(h.x,h.hw))hit(h.k)}
  wreckPool.forEach((c,i)=>{const w=wrecks[i],z=w?rel(w.s):0,sh=!!w&&!menu&&st!='end'&&z>-300&&z<60&&Math.abs(w.s-lapS)>(st=='dead'?30:-1);c.g.visible=sh;if(sh){c.g.position.set(8.6-1.9+.0,0,z);c.g.rotation.y=.12;c.u.uTail.value=.1;c.u.uHead.value=0;c.u.uBlink.value=blink?1:0;if(blink)for(const a of[-.79,.79])amber(6.7+a,.807,z+2.36,1.3)}});
  // your earlier hours
  ghosts.forEach((c,j)=>{let z,x,yw=0,b=0,at;const r=rec[j];
    if(st=='end'){const row=[[-3.7,-16],[3.7,-24],[0,-36],[-3.7,-50],[3.7,-60],[0,-82]][j];z=row[0]*0+row[1]-sst(0,9,endT)*4;x=row[0]+Math.sin(t*.4+j)*.12;c.g.visible=true}
    else{c.g.visible=!!c.live&&!menu;if(!c.g.visible)return;if(cap)c.gs+=(lap==1&&ls>560&&ls<800&&c.gs-ls<11.5&&c.gs-ls>8?v:c.vel)*dt;at=s=>r?r[clamp(Math.round(s),1,LAP)]:safeX(s);
      const f=c.gs-Math.floor(c.gs);x=lerp(at(Math.floor(c.gs)),at(Math.floor(c.gs)+1),f);yw=-(at(c.gs+6)-at(c.gs-2))/8*.9;z=lapS-c.gs;if(z<-430||z>90||c.gs>LAP+60){c.g.visible=false;return}
      b=Math.abs(at(c.gs+14)-x)>1.1?1:0;near(c,z,x,true)}
    const lit=blackout>.25?0:1;c.g.position.set(x,0,z);c.g.rotation.y=yw;c.brk=lerp(c.brk||0,b*lit,1-Math.exp(-dt*22));b=c.brk;c.u.uTail.value=lit;c.u.uBrk.value=b;c.u.uHead.value=lit*.8;tail(c,x,0,z,lit,b);if(st=='drive'&&r&&blink){const d=at(c.gs+60)-x;if(Math.abs(d)>1.2){const q=Math.sign(d);amber(x+q*.79,.807,z+2.36,1.35)}}if(z>3)head(x,z,.8*lit,-1)});
  movers.forEach(c=>{const z=lapS-c.gs;c.g.visible=!!c.live&&!menu&&z>-420&&z<90;if(!c.live||menu)return;if(cap)c.gs+=c.vel*dt;if(!c.g.visible)return;const x=safeX(c.gs);c.g.position.set(x,0,z);c.g.rotation.y=-(safeX(c.gs+3)-safeX(c.gs-3))/6;const b=Math.abs(safeX(c.gs+14)-x)>.6?1:0;c.brk=lerp(c.brk||0,b,1-Math.exp(-dt*22));c.u.uTail.value=1;c.u.uBrk.value=c.brk;tail(c,x,0,z,1,c.brk);near(c,z,x,false)});
  opp.forEach((c,i)=>{const pz=c.oz;if(cap||st=='dead')c.oz+=(v+29)*dt;if(c.live&&cap&&pz<-22&&c.oz>=-22)Snd.pass(-.35,-.9,.42,1700,.8);if(c.oz>70)c.oz=-330-Math.random()*260;const z=c.oz,s=S-z;c.g.visible=!!c.live&&!menu&&!inTun(s)&&!inTun(s-20)&&z>-420;if(!c.g.visible)return;const x=i%2?-14.2:-18;c.g.position.set(x,0,z);c.g.rotation.y=Math.PI;c.u.uHead.value=1;c.u.uTail.value=1;if(z<2)head(x,z,1,1);else tail(c,x,0,z-4.84,1,0)});
  // the hour you have not driven yet
  {const on=lap==4&&st=='drive'&&ls>300;const z=lerp(26,8.2,sst(300,760,ls));follow.g.visible=on;if(on){const s=clamp(Math.round(ls-z*.9),1,LAP),x=cur[s]||px;follow.g.position.set(x,0,z);if(ls>770&&!folOn){folOn=1;Snd.dread();if(!calm)shake=.12}
    const f=ls>1330?Math.max(0,1-(ls-1330)/18):1;const h=folOn?((ls<785&&Math.sin(t*70)>0)?0:1)*f:0;follow.u.uHead.value=h;follow.u.uTail.value=0;if(h)head(x,z,h*1.25,-1);if(f==0)follow.g.visible=false}}
  me.g.visible=menu;if(menu){me.g.position.set(0,0,0);me.g.rotation.y=0;me.u.uTail.value=1;me.u.uHead.value=1;tail(me,0,0,0,1,0)}
  W.glowEnd();
  // cameras
  if(menu){const a=calm?.35:.35+Math.sin(t*.11)*.22;cam.position.set(Math.sin(a)*(portrait?6.6:5.6),1.35,Math.cos(a)*(portrait?6.6:5.6)+1.1);cam.lookAt(0,portrait?1.02:.95,0)}
  else{const j=shake*.10,r=()=>(Math.random()-.5)*j,bump=calm?0:(Math.sin(S*1.7)*.0016+Math.sin(S*.61)*.003);cam.position.set(px+r(),1.24+bump+r(),r());cam.rotation.set((portrait?-.012:-.045)-brake*.012+r()*.5,-vx/Math.max(v,12)*.55+bend*22,-vx*.0032+(st=='dead'?.05*(1-shake):0)+r()*.3,'YXZ');
    icam.position.set(0,0,0);icam.rotation.set((portrait?.10:.0)+bump*.6,0,r()*.1);
    K.rim.rotation.z=clamp(-(vx*.16)-bend*900*.4,-1.4,1.4);
    if(frame%6==0||window.__test){K.gauge.redraw(v*2.237,clock(),rpm(),st=='dead'?'Airbag':lap==4&&folOn?'Do not stop':'')}if(!portrait&&frame%8==0)K.radio.redraw(capT>0?'On air':'Route 9 overnight',t);
    const tn=inTun(S);K.u.uLs.value=S/LAMP+.5;K.u.uLp.value=tn?0:U.uLamp.value;K.u.uT.value=tn?tunL*(.34+.14*Math.cos(S*.5236)):0;K.u.uTailR.value=lerp(K.u.uTailR.value,redNear,.2);redNear=0;K.u.uDayI.value=U.uDay.value*.09;K.u.uFl.value=flash*.12}}
const hitbox=(x,hw)=>Math.abs(px-x)<hw+.86;
function near(c,z,x,you){if(st!='drive')return;const gap=Math.abs(px-x)-1.86;if(Math.abs(z)<4.5){if(gap<-.1){if(!c.side){hit(you?'you':'mover');return}
    const d=px>=x?1:-1;px=clamp(x+d*1.78,-5.9,5.9);vx=Math.max(vx*d,1.6)*d;tx=clamp(px+d*.5,-5.1,5.1);if(t-scr>.35){scr=t;if(!calm)shake=.3;Snd.burst('bandpass',1800,500,.3,.5,1.4)}}else c.side=true;c.near=Math.min(c.near,Math.max(gap,0))}
  else c.side=false;
  if(z<-3&&z>-22)redNear=Math.max(redNear,(1-(-z-3)/19)*.10*(1+(c.brk||0)*3));
  if(z>4.6&&!c.done&&c.near<9){c.done=true;if(c.near<1.2)Snd.pass(px>x?-.7:.7,px>x?-.5:.5,.85,1200,.6);if(you){stats.pass++;stats.best=Math.min(stats.best,c.near)}}if(z<0)c.done=false}
function finish(){st='end';endT=0;lap=LAPS;ls-=LAP;blackout=.7;Snd.click();say(`Good morning, ${plate}. All of you.`);capT=7}
function showEnd(){const inch=Math.round(stats.best*39.4);$('ep').textContent=`Every car you overtook tonight was you. You passed yourself ${stats.pass} times${stats.best<9?(inch<1?', once close enough to scrape paint':`, once by ${inch} ${inch==1?'inch':'inches'}`):''}, and ${stats.crash?`woke up at the wheel ${stats.crash} ${stats.crash==1?'time':'times'}`:'never once crashed'}.`;$('end').hidden=false;$('cap').style.opacity=0}

/* ---------- input ---------- */
cv.addEventListener('pointerdown',e=>{if(st!='drive')return;drag={id:e.pointerId,x:e.clientX,y:e.clientY,b:0};try{cv.setPointerCapture(e.pointerId)}catch(_){}});
cv.addEventListener('pointermove',e=>{if(!drag||e.pointerId!=drag.id)return;tx=clamp(tx+(e.clientX-drag.x)*13/Math.min(VW,620),-5.1,5.1);drag.x=e.clientX;drag.b=e.clientY-drag.y>46?1:0;if(e.clientY<drag.y)drag.y=e.clientY});
for(const k of['pointerup','pointercancel'])cv.addEventListener(k,e=>{if(drag&&e.pointerId==drag.id)drag=null});
addEventListener('keydown',e=>{if(e.target.tagName=='INPUT')return;keys[e.key.length==1?e.key.toLowerCase():e.key]=1;if(/^Arrow| /.test(e.key)&&st=='drive')e.preventDefault();if(e.key=='m')$('mute').click()});
addEventListener('keyup',e=>{keys[e.key.length==1?e.key.toLowerCase():e.key]=0});addEventListener('blur',()=>{for(const k in keys)keys[k]=0;drag=null});
for(const k of['pointerup','touchend','keydown'])addEventListener(k,()=>{if(Snd.ctx)Snd.unlock()},{passive:true});
document.addEventListener('visibilitychange',()=>{if(!Snd.ctx)return;if(document.hidden){Snd.ctx.suspend();Snd.el&&Snd.el.pause()}else Snd.unlock()});
document.addEventListener('contextmenu',e=>e.preventDefault());
const fadeThen=fn=>{fadeTo=1;setTimeout(()=>{fn();fadeTo=0},window.__test?0:650)};
const setPlate=s=>{plate=(s.toUpperCase().replace(/[^A-Z0-9 \-]/g,'').trim()||'HOME 24').slice(0,7);myTex.redraw(plate)};
$('plate').addEventListener('input',e=>setPlate(e.target.value));
$('paints').innerHTML=PAINTS.map((p,i)=>`<button type="button" aria-label="${p[0]}" aria-pressed="${i==0}" style="background:rgb(${p[1].map(c=>Math.round(255*Math.min(1,c*2.8)**.4545))})"></button>`).join('');
const pick=i=>{col=i;[...$('paints').children].forEach((x,j)=>x.setAttribute('aria-pressed',i==j));dress()};
[...$('paints').children].forEach((b,i)=>b.onclick=()=>pick(i));
$('form').addEventListener('submit',e=>{e.preventDefault();if(st!='menu'||fadeTo)return;$('plate').blur();setPlate($('plate').value);try{localStorage.setItem('sameroad',JSON.stringify([plate,col]))}catch(_){}Snd.start();Snd.ignite();fadeThen(()=>{$('start').hidden=true;$('mute').hidden=false;reset();tries=0;S=LAP*10;st='drive';beginLap(0,true)})});
$('again').onclick=()=>{Snd.start();fadeThen(()=>{$('dead').hidden=true;S=Math.round(S/LAP)*LAP;st='drive';beginLap(lap,true);blackout=0})};
$('replay').onclick=()=>fadeThen(()=>{$('end').hidden=true;$('start').hidden=false;$('mute').hidden=true;st='menu';lap=0;S=300;v=0;wt=Math.floor(wt)});
$('copy').onclick=async()=>{const s=`I drove home on Same Road and passed ${stats.pass} cars after midnight. Read the plates. (${stats.crash} ${stats.crash==1?'crash':'crashes'})`;try{await navigator.clipboard.writeText(s);$('copy').textContent='Copied'}catch(_){$('ep').textContent=s;$('copy').textContent='Select the text above'}};
$('mute').onclick=()=>{Snd.mute(!Snd.muted);Snd.unlock();$('mute').textContent=Snd.muted?'Unmute':'Mute'};
try{const s=JSON.parse(localStorage.getItem('sameroad'));if(s){$('plate').value=s[0];setPlate(s[0]);pick(clamp(s[1]|0,0,3))}}catch(_){}
document.fonts&&document.fonts.load('800 40px Overpass').then(()=>{myTex.redraw(plate);[...strange].forEach((t,i)=>t.redraw(['7KD 402','BRV 118','M4T 9930','LQZ 551','2WN 874'][i]))}).catch(()=>{});
window.claude?.hot?.snapshot?.(()=>({plate:$('plate').value,col}));window.claude?.hot?.ready?.(d=>{if(d&&d.plate){$('plate').value=d.plate;setPlate(d.plate);pick(d.col|0)}});

/* ---------- loop, with automatic quality ---------- */
let last=0,acc=0,cnt=0,tune=0,held=0,was=null;
function loop(n){requestAnimationFrame(loop);const raw=(n-last)/1000;last=n;if(document.hidden)return;let dt=Math.min(raw,.06);
  for(let r=dt;r>0;r-=.02)step(Math.min(r,.02));
  if(st=='end'){const o=endT;endT+=dt;if(o<8&&endT>=8)showEnd()}
  fade=lerp(fade,fadeTo,1-Math.exp(-dt*(fadeTo?9:3)));$('fade').style.opacity=fade<.01?0:fade;
  render(st!='menu');
  if(raw<.2){acc+=raw;if(++cnt==(tune?45:24)){const f=acc/cnt;tune++;
    // if dropping resolution bought nothing, the display itself is capped (low-power mode): go back and stay sharp
    if(was&&f>was.f*.93){scale=was.s;was=null;held=1;size()}
    else if(!held&&f>.0225&&scale>.5){was={f,s:scale};scale=Math.max(.5,scale*(f>.036?.70:.84));size()}else was=null;
    cnt=acc=0}}}
fadeTo=0;for(const k of['uAmb','uFog'])U[k].value.setRGB(...NIGHT[0][k=='uAmb'?'amb':'fc']);U.uFogD.value=NIGHT[0].fog;U.uLamp.value=1;U.uWet.value=.85;
if(window.__test)window.G={W,U,C,K,targets:{main,refl,mir},step,render,get s(){return{st,lap,ls,px,v,stats,ghosts,movers,hz,blackout}},set tx(x){tx=x},set brk(b){drag=b?{b:1,id:-9}:null},go(n,s){reset();for(let i=0;i<n;i++){rec[i]=Float32Array.from({length:LAP+2},(_,q)=>safeX(q)+Math.sin(q*.03+i*2)*.5)}$('start').hidden=$('dead').hidden=$('end').hidden=true;crack=0;$('fade').style.opacity=0;S=LAP*10;st='drive';beginLap(n,true);blackout=0;ls=s;S+=s;ghosts.forEach(c=>{if(c.live)c.gs=c.lead+s*c.vel/NIGHT[n].v});px=tx=safeX(s)},finish(){finish();blackout=0},showEnd,safeX,free,LX,get rec(){return rec}};
else requestAnimationFrame(n=>{last=n;loop(n)});
}
