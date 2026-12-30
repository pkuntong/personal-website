// Rules, camera, interface and the main loop.
/* ---------- run state ---------- */
const G={mode:'demo',s:40,v:15,th:0,w:0,h:0,vh:0,duck:0,charge:100,close:0,score:0,next:0,obs:[],t:0,crash:0,shake:0,top:0,air:false,clock:0,streak:0};
const inp={on:false,x:0,kx:0,l:false,r:false};let exposure=1;
const kinds={
  cart:{geo:'cart',len:2.4,box:[-.88,.88,-4.4,-3.52],soft:1,ai:['jump',0],light:[.6,-3.6,.45,3,[1,.33,.04]]},
  barrier:{geo:'barrier',len:.45,box:[-1.6,1.6,-4.5,-3.6],soft:1,ai:['jump',0],light:[0,-3.5,-.1,2.5,[1,.1,.03]]},
  pipe:{geo:'pipe',len:.6,box:[-3.25,3.25,-3.56,-3.12],soft:1,ai:['duck',0],light:[0,-3.1,.1,3,[1,.33,.04]]},
  scaffL:{geo:'scaffL',len:3.7,box:[-4.6,-1.66,-4.3,1.9],ai:['go',.15],light:[-2.4,-.6,-.3,9,[1,.86,.65]]},
  scaffR:{geo:'scaffR',len:3.7,box:[1.66,4.6,-4.3,1.9],ai:['go',-.15],light:[2.4,-.6,-.3,9,[1,.86,.65]]},
  stop2:{geo:'stop2',len:31.5,box:[-HW,HW,-4.4,-.74],ai:['wall',.94],light:[0,-3.1,-.6,5,[1,.03,.015]]},
  stop3:{geo:'stop3',len:47.6,box:[-HW,HW,-4.4,-.74],ai:['wall',.94],light:[0,-3.1,-.6,5,[1,.03,.015]]},
  on:{geo:'on',len:63.7,box:[-HW,HW,-4.4,-.74],ai:['wall',.94],light:[0,-3.0,-.8,900,[1,.96,.88]],speed:13}};
function put(k,s,o={}){const K=kinds[k],m=add(GEO[K.geo],pMat);const ob={k,K,s,m,side:0,near:9,...o};G.obs.push(ob);return ob}
function cell(s,th){const m=add(GEO.cell,pMat);G.obs.push({k:'cell',s,th,m,K:{len:0}})}
const stStart=s=>{const m=mod(s,480);return m>468?s-m+480+372:s-m+372};
function spawn(){
  if(G.pick)return;
  while(G.next<G.s+260){
    let s=G.next;const run=Math.max(0,s-G.s0),lvl=clamp(run/3200,0,1),v=Math.max(G.v,17),gap=t=>v*t*mix(1.25,.82,lvl);
    const S0=stStart(s),inS=s>S0-8&&s<S0+100;
    if(!inS&&s>S0-75&&s<=S0-8){s=S0+8}
    if(s>S0-8&&s<S0+70){ // station: hug the track or take the left wall
      if(Math.random()<.65&&run>200){const o=put('stop2',S0+34,{side:-1});for(let i=0;i<4;i++)cell(S0+38+i*8,-.92)}
      else{cell(S0+22,0);cell(S0+30,0);if(run>120)put(pick(['cart','barrier']),S0+52);cell(S0+72,-.7)}
      G.next=S0+100+gap(1);continue}
    const bag=['cart','barrier','pipe','stop2','cell'];if(run>150)bag.push('scaff','stop2','on');if(run>500)bag.push('on','combo','stop3');if(run>1100)bag.push('combo','combo2','on','scaffs');
    let k=run<40?'cell':run<90?'cart':run<140?'stop2':pick(bag);if(k===G.last&&Math.random()<.7)k=pick(bag);if(k==='on'&&s+150>S0-8)k='cart';G.last=k;const sd=Math.random()<.5?-1:1;
    if(k==='cell'){const a=rnd(-.8,.8);for(let i=0;i<4;i++)cell(s+i*5,a*(1-i*.15));s+=15}
    else if(k==='cart'||k==='barrier'){put(k,s);if(Math.random()<.4)cell(s+1,sd*.85)}
    else if(k==='pipe'){put(k,s);cell(s+12,0)}
    else if(k==='stop2'||k==='stop3'){const o=put(k,s,{side:sd});const n=k==='stop2'?3:5;for(let i=0;i<n;i++)cell(s+5+i*9,sd*.92);s+=o.K.len}
    else if(k==='on'){put(k,s+66);for(let i=0;i<4;i++)cell(s+80+i*9,sd*(.9-i*.25));G.next=s+66+64+gap(.5)}
    else if(k==='scaff'){put(sd<0?'scaffL':'scaffR',s);cell(s+2,-sd*.7);s+=4}
    else if(k==='combo'){put(sd<0?'scaffL':'scaffR',s);put('cart',s+gap(1.05));s+=gap(1.05)}
    else if(k==='combo2'){const o=put('stop2',s,{side:sd});put(sd<0?'scaffR':'scaffL',s+8);for(let i=0;i<3;i++)cell(s+6+i*9,sd*.9);s+=o.K.len}
    else if(k==='scaffs'){put(sd<0?'scaffL':'scaffR',s);put(sd<0?'scaffR':'scaffL',s+gap(.95));s+=gap(.95)+4}
    if(k!=='on')G.next=s+gap(rnd(1.25,1.8))}
}
function reset(demo){G.obs.forEach(o=>o.m.removeFromParent());sparks.list.length=0;spray.list.length=0;const zone=demo?0:G.zone=((G.zone??-1)+1)%4;Object.assign(G,{obs:[],s:demo?150:zone*480+20,v:demo?14:16,th:0,w:0,h:0,vh:0,duck:0,charge:100,close:0,score:0,t:0,crash:0,shake:0,top:0,streak:0,last:'',dead:false});G.s0=G.s;G.next=G.s+(demo?38:55);inp.x=0;inp.on=false;U.uGlow.value=1}

/* ---------- stepping ---------- */
const P=r=>[Math.sin(G.th)*r,-Math.cos(G.th)*r];
function act(a){if(G.mode!=='run'||G.dead)return;if(a==='jump'&&G.h<=.02){G.vh=6.1;G.duck=0;snd.hop()}else if(a==='duck'){if(G.h>.1)G.vh=-7;G.duck=.85}}
function step(dt){
  G.t+=dt;const auto=G.mode==='demo'||G.auto,run=G.s-G.s0;
  if(!G.dead){const vt=G.mode==='demo'?15:Math.min(16+run*.0062,33);G.v+=(vt-G.v)*Math.min(dt*.6,1)}else G.v*=Math.exp(-dt*4);
  G.top=Math.max(G.top,G.v);G.s+=G.v*dt;const cur=curv(mod(G.s,LOOP)),cf=-cur*G.v*G.v;
  // input: a drag sets the angle to hold; gravity and the curve do the rest
  let hold=null;if(inp.on)hold=inp.x;const kd=(inp.r?1:0)-(inp.l?1:0);if(kd){inp.kx=clamp(inp.kx+kd*dt*3.6,-.98,.98);if(Math.sign(inp.kx)!==kd)inp.kx+=kd*dt*6;hold=inp.kx}else inp.kx=G.th*.8;
  if(auto&&!G.dead){hold=0;let bd=1e9;for(const o of G.obs){if(o.k==='cell')continue;const d=o.s-G.s,clo=G.v+(o.K.speed||0);if(d+o.K.len<-.5||d>clo*1.7||d>=bd)continue;bd=d;const[a,t]=o.K.ai;
      if(a==='wall'){let sd=o.side||1;for(const q of G.obs)if(q.k==='scaffL'&&q.s>o.s-12&&q.s<o.s+o.K.len+12)sd=1;else if(q.k==='scaffR'&&q.s>o.s-12&&q.s<o.s+o.K.len+12)sd=-1;const st0=stStart(G.s);if(o.s>st0-10&&o.s<st0+100)sd=-1;hold=sd*.94}
      else if(a==='go')hold=t;else{hold=0;if(a==='jump'&&d-RD-.45<clo*.27&&d>RD-.5&&G.h<=.02){G.vh=6.1}if(a==='duck'&&d-RD-.45<clo*.34)G.duck=.3}}}
  let acc;const air=G.h>.05?.45:1;
  if(G.dead)acc=(-12*Math.sin(G.th))/4.4-G.w*2;
  else if(hold!==null)acc=clamp(30*(hold-G.th),-30,30)*air-8.6*G.w+(-9.8*Math.sin(G.th)*.35+cf*Math.cos(G.th)*.6)/4.4;
  else acc=(-13*Math.sin(G.th)+cf*Math.cos(G.th))/4.4-1.9*G.w;
  G.w+=acc*dt;const oldTh=G.th;G.th=clamp(G.th+G.w*dt,-1.0,1.0);
  G.vh-=13*dt;G.h+=G.vh*dt;if(G.h<=0){if(G.vh<-3&&!G.dead){G.shake=Math.max(G.shake,.3);G.land=1;for(let i=0;i<26;i++){const p=P(R-.05);spray.emit(p[0]+rnd(-.12,.12),p[1],RD+rnd(-.4,.4),rnd(-1.6,1.6),rnd(.4,2.2),rnd(-1,3),rnd(.15,.4))}snd.land()}G.h=0;G.vh=0}
  G.duck=Math.max(0,G.duck-dt);G.dk=mix(G.dk||0,G.duck>0?1:0,1-Math.exp(-dt*13));
  // platform edge
  const S0=stStart(G.s),ds=G.s+RD+.3-S0;if(ds>0&&ds<96&&!G.dead){const lo=.30,hi=.84;if(G.th>lo&&G.th<hi){if(ds<G.v*dt*2.5+.4&&G.h<1)hit('platform',true);else{const up=oldTh>=.56;G.th=up?hi:lo;G.w=0;G.shake=Math.max(G.shake,.15)}}}
  // collisions: sample three points up the dog against each box
  const r0=R-.16-G.h,top=mix(1.26,.76,G.dk),pts=[r0,r0-top*.5,r0-top].map(P);
  for(let i=G.obs.length-1;i>=0;i--){const o=G.obs[i];if(o.K.speed&&o.s-G.s<130)o.s-=o.K.speed*dt;const d=o.s-G.s;
    if(d+o.K.len<-9){o.m.removeFromParent();G.obs.splice(i,1);continue}
    if(o.k==='cell'){if(d<RD+.6&&d>RD-.8&&!G.dead){const c=[Math.sin(o.th)*3.75,-Math.cos(o.th)*3.75];if(pts.some(p=>Math.hypot(p[0]-c[0],p[1]-c[1])<.62)){G.charge=Math.min(100,G.charge+9);burst(8,c[0],c[1],RD,.5,1,[.4,.8,1]);snd.cell();o.m.removeFromParent();G.obs.splice(i,1)}}continue}
    if(o.hit||G.dead)continue;
    if(d<RD+.45&&d+o.K.len>RD-.35){const b=o.K.box;let m=9;for(const p of pts){const x=Math.max(b[0]-p[0],p[0]-b[1]),y=Math.max(b[2]-p[1],p[1]-b[3]);m=Math.min(m,x>0&&y>0?Math.hypot(x,y):Math.max(x,y))}
      o.near=Math.min(o.near,m);if(m<.1){o.hit=true;if(auto&&G.mode==='demo')continue;hit(o.k,!o.K.soft)}}
    else if(d+o.K.len<=RD-.35&&!o.done){o.done=true;if(G.mode==='run'&&o.near<.55){G.close++;G.streak++;toast('Close pass +'+25*Math.min(G.streak,4));G.score+=25*Math.min(G.streak,4);snd.whoosh()}else G.streak=0}}
  if(G.mode==='run'&&!G.dead){G.charge-=dt*mix(2.6,4.2,clamp(run/2500,0,1));if(G.charge<=0){G.charge=0;die('The board ran flat. Pick up more charge cells next time.','Out of charge')}}
  G.shake*=Math.exp(-dt*6);
  if(G.h<.03&&!G.dead&&!inTun(G.s)){G.sp=(G.sp||0)+dt*(26+G.v*1.6+Math.abs(G.w)*30);while(G.sp>1){G.sp--;const e=Math.random()<.5?-.29:.29,p=P(R-.03),t=rnd(-.12,.12);spray.emit(p[0]+Math.cos(G.th)*t,p[1]+Math.sin(G.th)*t,RD+e,rnd(-.5,.5)-G.w*.3,rnd(.3,1.3),G.v*.18+rnd(-1,1),rnd(.10,.28))}}
  sparks.step(dt,G.v);spray.step(dt,G.v);
  if(G.dead)G.crash+=dt;spawn();
}
const ok=' The rider bailed out safely.',why={platform:'The camera drone hit the end of a platform.'+ok,on:'The camera drone met an oncoming train.'+ok,stop2:'The camera drone hit a parked train.'+ok,stop3:'The camera drone hit a parked train.'+ok,scaffL:'The camera drone hit the scaffolding.'+ok,scaffR:'The camera drone hit the scaffolding.'+ok};
function hit(k,fatal){const p=P(R-.5);burst(fatal?120:50,p[0],p[1],1.6,fatal?2:1.4);G.shake=fatal?1.6:1;if(fatal)G.v*=.12;snd.crash(fatal);navigator.vibrate?.(fatal?180:60);G.streak=0;
  if(fatal)die(why[k]||'The camera drone hit something solid.'+ok);else{G.v*=.72;G.charge-=28;G.score=Math.max(0,G.score);toast('Clipped it. Charge down');if(G.charge<=0){G.charge=0;die('That knock drained the last of the charge.','Out of charge')}}}
function die(m,h='Signal lost'){if(G.dead)return;G.dead=true;G.crash=0;G.msg=m;G.head=h}

/* ---------- drawing */
const $=id=>document.getElementById(id);const tmp=new V3;let roll=0,look=[0,0],fov=80,tilt=-9,camLow=0,demoK=1;
function draw(dt){
  const sm=mod(G.s,LOOP);U.uS.value=sm;U.uT.value=G.clock%600;U.uYaw.value=yawAt(sm);CUR.forEach(([A,w],i)=>U.uC.value[i].set(A,w,(w*sm)%(2*Math.PI),0));
  // the camera drone: behind and above, ducking its height to clear trains beside it
  const run=G.mode==='run',cr=G.dead?Math.min(G.crash,1.2):0,k=calm?.25:1,sk=(G.shake*.08+G.v*.00018)*k;let need=0;for(const o of G.obs)if(o.K.len>20&&o.s-G.s<3&&o.s+o.K.len-G.s>-1)need=1;camLow=mix(camLow,need,1-Math.exp(-dt*5));
  demoK=mix(demoK,G.mode==='demo'&&W<H?1:0,1-Math.exp(-dt*3));let hgt=mix(1.86-.16*(G.dk||0),1.02,demoK);if(camLow>.01&&Math.abs(G.th)>.2){const ok=R-.16-1.86/Math.sin(Math.abs(G.th));hgt=mix(hgt,clamp(ok,.75,1.86),camLow)}
  const r=R-.16-G.h*.72-hgt*(1-.45*cr),c=P(r);c[0]+=rnd(-1,1)*sk;c[1]+=rnd(-1,1)*sk+Math.sin(G.clock*1.7)*.012*k;const b=bend(26,sm);look[0]=mix(look[0],b[0],1-Math.exp(-dt*5));look[1]=mix(look[1],b[1],1-Math.exp(-dt*5));
  const th=G.th*.86,ux=-Math.sin(th),uy=Math.cos(th);roll=mix(roll,G.w*.05*k+cr*1.1,1-Math.exp(-dt*9));const cs=Math.cos(roll),sn=Math.sin(roll);
  cam.position.set(c[0],c[1],0);cam.up.set(ux*cs-uy*sn,ux*sn+uy*cs,0);const po=W<H;tilt=mix(tilt,G.mode==='demo'&&po?-10.5:po?.4:-1.6,1-Math.exp(-dt*3));cam.lookAt(c[0]*.80+look[0]+ux*tilt,c[1]*.88+look[1]+uy*tilt,-26);
  const fb=po?clamp(2*Math.atan(Math.tan(.52)/cam.aspect)*57.3,74,92):64;fov=mix(fov,fb+(calm?0:(G.v-15)*.45),1-Math.exp(-dt*3));cam.fov=fov;
  if(G.pick){const t=(calm?0:Math.sin(G.clock*.3)*.38)+.50,wide=W>H*1.1,ds=wide?3.0:3.5;cam.position.set(Math.cos(t)*ds*.94,-3.35,-RD-Math.sin(t)*ds);cam.up.set(0,1,0);cam.fov=wide?40:clamp(2*Math.atan(.235/cam.aspect)*57.3,34,60);const h=$('pick').firstElementChild.offsetHeight/H,vh=2*Math.tan(cam.fov/114.6)*ds;cam.lookAt(0,-3.86-(wide?.0:vh*h*.40),-RD)}
  cam.updateProjectionMatrix();cam.updateMatrixWorld();if(window.__cam){window.__cam(cam);cam.updateProjectionMatrix();cam.updateMatrixWorld()}
  U.uCam.value.copy(cam.position);const camZ=cam.position.z;
  stat.position.z=bore.position.z=mod(sm,3.75);for(const g of glass.children)g.position.z=stat.position.z;
  // the eight nearest signs ahead are mirrored in the wet track; each fades in and out with distance
  {const A=[];for(const l of SIGNL){const d=mod(l.s-sm+20,LOOP)-20;if(d>2&&d<150)A.push([d,l])}A.sort((a,b)=>a[0]-b[0]);const far=A[8]?A[8][0]:150;for(let i=0;i<8;i++){const q=A[i],g=U.uSg.value[i],c=U.uSc.value[i];if(!q){c.w=0;continue}const[d,l]=q,f=smooth(3,14,d)*(1-smooth(far*.72,far,d))*1.9;g.set(l.x,l.y,d,l.w);c.set(l.c[0]*f,l.c[1]*f,l.c[2]*f,l.h)}}
  poseRider(dt);const g0=P(R);U.uMe.value.set(g0[0],g0[1],-RD,G.h*.7);
  const hp=P(R-.42-G.h);U.uH.value.set(hp[0],hp[1],-RD-.55);U.uHead.value=G.dead?26*Math.max(0,1-G.crash)*(Math.random()<.7?1:.1):26;
  const S0=stStart(G.s-12);station.position.z=-(S0-G.s);station.visible=S0-G.s<235;stMat.uniforms.uRow.value=mod(Math.floor(S0/480),4);
  for(let i=0;i<CITY.N;i++){let d=mod(i*CITY.CH-sm+200,LOOP)-200;const vis=d>-75&&d<600;cityM[i].visible=vis;cityE[i].visible=d>-120&&d<230;cityM[i].position.z=cityE[i].position.z=-d}
  {const o=new THREE.Matrix4,q=new THREE.Quaternion,e=new THREE.Euler,p=new V3,s1=new V3(1,1,1);LANES.forEach((l,i)=>{let d=mod(l.o+l.v*G.clock-G.s*1,640)-20;const y=l.y+Math.sin(G.clock*.5+i)*.4,flat=1-smooth(1,1.35,Math.abs(mod(G.s+d,LOOP)/480-2.5)*2);p.set(l.x+Math.sin((G.s+d)*.02+l.c*5)*2,mix(y,y*.42-6+l.c*6,flat*.8),-d);e.set(0,l.k===0?Math.PI:0,Math.sin(G.clock*.7+i*2)*.06);o.compose(p,q.setFromEuler(e),s1);s1.set(...l.sc);if(d<70)s1.multiplyScalar(Math.max(.001,smooth(40,70,d)));o.compose(p,q,s1);cars.setMatrixAt(i,o)});cars.instanceMatrix.needsUpdate=true}
  {const m=1010+mod(G.clock*7,330),d=mod(m-sm+300,LOOP)-300;manta.visible=d>-20&&d<340;const b=G.clock*.12;manta.position.set(-34+Math.sin(b)*9,17+Math.sin(b*1.7)*4,-d);manta.rotation.set(.1,.35,.18*Math.sin(b*2))}
  // obstacles feed lights, glows and contact shadows
  const L=U.uPL.value,C=U.uPC.value;L.forEach(l=>l.w=0);const bx=[];let pl=[],fl=[];
  for(const o of G.obs){const d=o.s-G.s;o.m.position.z=-d;o.m.visible=d<232;if(!o.m.visible)continue;
    if(o.k==='cell'){const p=[Math.sin(o.th)*3.75,-Math.cos(o.th)*3.75];o.m.position.x=p[0];o.m.position.y=p[1];o.m.rotation.set(0,G.clock*2.5,o.th);if(d>-1){pl.push([d,p[0],p[1],d,1.5,[.35,.72,1]]);fl.push([d,p[0],p[1],d,[.10,.20,.30],.55])}continue}
    if(d+o.K.len>-3)bx.push([Math.abs(d),o.K.box,d,d+o.K.len]);const l=o.K.light;if(d+l[2]>-1){if(o.k==='on'){L[0].set(l[0],l[1],-(d+l[2]),l[3]*clamp(d/45,.22,1));C[0].set(...l[4]);for(const s of[-1.02,1.02])fl.push([0,s,-3.09,d-.15,[1.5,1.42,1.3],clamp(d*.024,.55,2.6)])}
      else{const on=o.K.soft?(((G.clock*1.4+.6)%1)>.5?1:.25):1;pl.push([d,l[0],l[1],d+l[2],l[3]*on,l[4]]);if(o.k.startsWith('stop'))for(const s of[-1.12,1.12])fl.push([d,s,-3.09,d-.12,[.5,.015,.008],.6]);else fl.push([d,l[0],l[1],d+l[2],l[4].map(x=>x*.45*on),.7])}}}
  pl.sort((a,b)=>a[0]-b[0]).slice(0,2).forEach((p,i)=>{L[i+1].set(p[1],p[2],-p[3],p[4]);C[i+1].set(...p[5])});
  bx.sort((a,b)=>a[0]-b[0]);for(let i=0;i<4;i++){const q=bx[i];if(q){U.uBx.value[i].set(...q[1]);U.uBd.value[i].set(q[2],q[3])}else{U.uBx.value[i].set(90,91,90,91);U.uBd.value[i].set(900,901)}}
  fl.sort((a,b)=>a[0]-b[0]);flares.forEach((f,i)=>{const q=fl[i];f.visible=!!q;if(q){f.position.set(q[1],q[2],-q[3]);f.material.uniforms.uF.value.set(...q[4],q[5])}});
  sparks.draw(G.v);spray.draw(G.v);rain.material.uniforms.uV.value=G.v;U.uGlow.value=.4+G.v*.14;const inT=inTun(G.s);rain.visible=!inT;
  // probe first (seen from the rider), then the frame
  const cp=U.uCam.value.clone();U.uCam.value.set(0,-2.4,0);U.uEnvOn.value=0;const w0=U.uPL.value[0].w;U.uPL.value[0].w=0;const te=U.tEnv.value;U.tEnv.value=null;drawEnv();U.tEnv.value=te;U.uPL.value[0].w=w0;U.uEnvOn.value=1;U.uCam.value.copy(cp);
  ren.setRenderTarget(rt);ren.setClearColor(0,1);ren.clear();ren.render(scene,cam);
  let src=rt.texture,sw=rt.width,shh=rt.height;for(let i=0;i<6;i++){const t=bl[i*2];mDown.uniforms.tA.value=src;mDown.uniforms.uPx.value.set(.5/sw,.5/shh);mDown.uniforms.uCa.value=i?0:.35;pass(mDown,t);src=t.texture;sw=t.width;shh=t.height}
  for(let i=4;i>=0;i--){const t=bl[i*2+1];mUp.uniforms.tA.value=src;mUp.uniforms.tB.value=bl[i*2].texture;mUp.uniforms.uPx.value.set(1/sw,1/shh);mUp.uniforms.uBl.value=.92;pass(mUp,t);src=t.texture;sw=t.width;shh=t.height}
  const inS=mod(G.s+14,480)>372&&mod(G.s+14,480)<474;exposure=mix(exposure,inS?1.05:inT?1.3:EXPO,1-Math.exp(-dt*1.6));
  const f=mFin.uniforms;f.tA.value=rt.texture;f.tB.value=src;f.uBl.value=calm?0:clamp((G.v-8)*.0060,0,.16);f.uTm.value=G.clock%97;f.uEx.value=exposure;f.uAsp.value=W/H;f.uWet.value=0;f.uSt.value=G.dead&&G.mode!=='demo'?clamp(G.crash*1.1-.15,0,1)*(calm?.6:1):0;
  tmp.set(look[0]*.7,look[1]*.7,-24).project(cam);f.uVp.value.set(clamp(tmp.x*.5+.5,.1,.9),clamp(tmp.y*.5+.5,.1,.9));if(G.pick){f.uVp.value.set(9,.5);f.uBl.value=calm?0:.005}pass(mFin,null)}
let EXPO=1.85;const smooth=(a,b,x)=>{x=clamp((x-a)/(b-a),0,1);return x*x*(3-2*x)};
const burst=(n,x,y,d,sp=1,up=1)=>{for(let i=0;i<n;i++)sparks.emit(x,y,d,rnd(-2.5,2.5)*sp,rnd(.2,3.6)*sp*up,rnd(-3,5)*sp,rnd(.18,.6))};
/* ---------- interface ---------- */
let paused=false,tt=0;const save=(k,v)=>{try{localStorage.setItem(k,v)}catch(e){}},load=k=>{try{return localStorage.getItem(k)}catch(e){return null}};
let best=+load('barrel-best')||0;const fmt=n=>Math.round(n).toLocaleString('en-US'),bestLine=()=>best?'Best score on this device: '+fmt(best):'';
$('best').textContent=bestLine();
function toast(m){$('toast').textContent=m;$('toast').classList.add('on');clearTimeout(tt);tt=setTimeout(()=>$('toast').classList.remove('on'),700)}
function begin(){snd.init();G.pick=false;reset(false);G.mode='run';paused=false;for(const i of['start','over','paused'])$(i).hidden=true;$('hud').hidden=false;$('bgo').blur();setTimeout(()=>G.mode==='run'&&toast('Drag to carve up the glass'),500)}
// skins: built the first time each is chosen, then kept
let from='start';
function openPick(id){from=id;$(id).hidden=true;reset(true);G.mode='demo';G.pick=true;G.s=40;G.s0=40;G.obs.forEach(o=>o.m.removeFromParent());G.obs=[];$('pick').hidden=false;$('bdone').focus({preventScroll:true})}
function closePick(){G.pick=false;G.next=G.s+70;$('pick').hidden=true;$('start').hidden=false;$('bgo').focus({preventScroll:true})}
$('bpick').onclick=()=>openPick('start');$('bpick2').onclick=()=>openPick('over');$('bdone').onclick=closePick;
function drawOpts(){const f=(box,list,cur,set)=>{$(box).innerHTML=Object.entries(list).map(([k,o])=>`<button id="o-${k}" data-k="${k}" aria-pressed="${k===cur}">${o.sw?`<i style="background:${o.sw}"></i>`:''}${o.name}</button>`).join('');for(const b of $(box).children)b.onclick=()=>{for(const x of $(box).children)x.setAttribute('aria-pressed',x===b);setTimeout(()=>set(b.dataset.k),20)}};
  f('olook',LOOKS,skin.look,k=>{setLook(k,skin.ride);save('barrel-look',k)});f('oride',RIDES,skin.ride,k=>{setLook(skin.look,k);save('barrel-ride2',k)})}
function finish(){G.mode='over';const d=G.s-G.s0,sc=Math.round(d+G.score),nw=sc>best;if(nw){best=sc;save('barrel-best',best)}$('hud').hidden=true;$('paused').hidden=true;$('ohead').textContent=G.head||'Signal lost';$('owhy').textContent=G.msg||'';$('rs').textContent=fmt(sc);$('rd').textContent=fmt(d)+' m';$('rc').textContent=G.close;$('obest').textContent=nw?'That is a new best on this device.':bestLine();$('over').hidden=false;$('bagain').focus({preventScroll:true})}
function pause(p){if(G.mode!=='run'||G.dead)return;paused=p;$('paused').hidden=!p;if(p)$('bres').focus({preventScroll:true})}
$('bgo').onclick=begin;$('bagain').onclick=begin;$('bpause').onclick=()=>pause(true);$('bres').onclick=()=>pause(false);$('bquit').onclick=()=>{paused=false;G.dead=true;G.msg='You ended the run.';G.head='Run over';finish()};
const setSnd=v=>{snd.set(v);$('wave').style.display=v?'':'none';$('bsnd').setAttribute('aria-label',v?'Turn sound off':'Turn sound on');save('barrel-snd',v?1:0)};$('bsnd').onclick=()=>setSnd(!snd.on);if(load('barrel-snd')==='0')setSnd(false);
let pt=null;
cv.addEventListener('pointerdown',e=>{if(G.mode!=='run'||pt)return;try{cv.setPointerCapture(e.pointerId)}catch(_){ }pt={id:e.pointerId,x:e.clientX,y:e.clientY,ax:e.clientX,ay:e.clientY,t:performance.now(),th:G.th,used:false,car:false}});
cv.addEventListener('pointermove',e=>{if(!pt||e.pointerId!==pt.id)return;const x=e.clientX,y=e.clientY,dx=x-pt.x,dy=y-pt.ay;
  if(Math.abs(dx)>9||pt.car){pt.car=true;inp.on=true;inp.x=clamp(pt.th+dx/Math.min(innerWidth*.3,150)*.95,-1.0,1.0);if(Math.abs(inp.x)>=1.0)pt.x=x-(inp.x-pt.th)/.95*Math.min(innerWidth*.3,150)}
  if(Math.abs(dy)>34&&Math.abs(dy)>Math.abs(x-pt.ax)*1.15){act(dy<0?'jump':'duck');pt.ay=y;pt.ax=x;pt.used=true}
  else if(performance.now()-pt.t>160){pt.t=performance.now();pt.ay=mix(pt.ay,y,.6);pt.ax=mix(pt.ax,x,.6)}});
const up=e=>{if(!pt||e.pointerId!==pt.id)return;if(!pt.car&&!pt.used)act('jump');pt=null;inp.on=false};cv.addEventListener('pointerup',up);cv.addEventListener('pointercancel',up);
addEventListener('keydown',e=>{const k=e.key;if(e.repeat&&k!=='ArrowUp')return;if(k==='ArrowLeft'||k==='a')inp.l=true;else if(k==='ArrowRight'||k==='d')inp.r=true;else if(k==='ArrowUp'||k==='w'||k===' '){if(G.mode==='run'&&!paused){act('jump');e.preventDefault()}}else if(k==='ArrowDown'||k==='s')act('duck');else if(k==='Escape'&&G.pick)closePick();else if(k==='Escape'||k==='p')pause(!paused);else if(k==='m')setSnd(!snd.on);else return;if(k.startsWith('Arrow'))e.preventDefault()});
addEventListener('keyup',e=>{const k=e.key;if(k==='ArrowLeft'||k==='a')inp.l=false;if(k==='ArrowRight'||k==='d')inp.r=false});
document.addEventListener('visibilitychange',()=>{if(document.hidden)pause(true)});addEventListener('blur',()=>{inp.l=inp.r=false});
let rz=0;addEventListener('resize',()=>{clearTimeout(rz);rz=setTimeout(size,80)});
document.addEventListener('gesturestart',e=>e.preventDefault());

/* ---------- loop */
let last=0,acc=0,slow=0,frames=0,hudN={};const setT=(id,v)=>{if(hudN[id]!==v){hudN[id]=v;$(id).textContent=v}};
function advance(dt){G.clock+=dt;if(!paused&&G.mode!=='over'){const n=Math.ceil(dt/.0125);for(let i=0;i<n;i++)step(dt/n)}else if(G.mode==='over')G.crash+=dt;if(G.mode==='run'&&G.dead&&G.crash>1.25)finish()}
function frame(t){requestAnimationFrame(frame);const raw=(t-last)/1000||.016;last=t;const dt=Math.min(raw,.05);if(paused&&frames%4){frames++;return}
  // hold the frame rate by lowering internal resolution, never by dropping effects
  frames++;if(raw<.2&&!paused){acc+=raw;slow++;if(slow===50){const f=acc/50;if(f>.0215&&quality>.45){quality=Math.max(.45,quality*(f>.032?.78:.88));size()}slow=0;acc=0}}
  advance(dt);draw(dt);snd.frame();if(G.mode==='run'){setT('dnum',fmt(G.s-G.s0));setT('spd',Math.round(G.v*3.6)+' km/h');$('cbar').style.transform='scaleX('+(G.charge/100).toFixed(3)+')';$('charge').classList.toggle('low',G.charge<25)}}
const next=()=>new Promise(r=>setTimeout(r,16)),say=m=>$('bgo').textContent=m,fail=m=>say(m);
(async()=>{try{await next();U.tNoise.value=bake(512,0,2);const pics=Promise.all([image('assets/signs.webp'),image('assets/screens.webp')]);
  U.tG0.value=bake(1024,0,0);U.tGn0.value=bake(1024,0,1);for(let i=0;i<4;i++){say('Raising towers '+(i*15+15)+'%');await next();U['tF'+i].value=bake(1024,i+1,0);U['tFn'+i].value=bake(1024,i+1,1)}
  [U.tSign.value,U.tScr.value]=await pics;try{await Promise.race([document.fonts.load('900 40px Overpass'),new Promise(r=>setTimeout(r,1200))])}catch(e){}
  U.tText.value=textAtlas();say('Wiring the signs 80%');await next();buildLine();buildProps();buildCity();say('Starting the rain 95%');await next();buildMovers();buildRider();drawOpts();buildPost();size();reset(true);
  window.barrel={G,U,advance,draw,begin,size,reset,put,inp,setLook,skin,openPick,closePick,cam,ren,scene,set expo(v){EXPO=v},poseRider};
  if(!window.__hold){draw(.016);requestAnimationFrame(frame)}$('bgo').disabled=false;say('Start')}catch(e){console.error(e);fail('Could not load. Reload to retry')}})();
cv.addEventListener('webglcontextlost',e=>{e.preventDefault();G.mode='over';$('hud').hidden=true;$('over').hidden=true;$('start').hidden=false;$('bgo').disabled=true;fail('Graphics stopped. Reload to retry')});
