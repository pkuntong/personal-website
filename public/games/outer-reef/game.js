import { createRenderer } from './render.js';
const $=id=>document.getElementById(id);
const clamp=(v,a=0,b=1)=>v<a?a:v>b?b:v, mix=(a,b,t)=>a+(b-a)*t, ss=(a,b,v)=>{v=clamp((v-a)/(b-a));return v*v*(3-2*v)};
const R=(a=1,b)=>b===undefined?Math.random()*a:a+Math.random()*(b-a);

/* ---------- The three breaks ---------- */
const SPOTS=[
 {id:'peahi',name:'Peʻahi',place:'Maui',ft:45,H:13.72,c:13,curl:14.2,drag:.0060,hollow:1,chop:.34,wind:1.0,foam:.12,rough:1.0,fog:3200,
  about:'Trade winds, deep blue water and a thick, throwing lip. Good all-round wave.',
  sun:[.62,.50,-.60],sunE:[18.2,15.9,13.0],amb:[.60,.68,.84],deep:[.0030,.0135,.0270],mid:[.0050,.0420,.0600],glow:[.040,.255,.300],
  ex:.40,sat:1.06,lo:[.94,1.0,1.07],hi:[1.02,1.0,.985],plate:[-14,106,-.6,15]},
 {id:'teahupoo',name:'Teahupoʻo',place:'Tahiti',ft:28,H:8.55,c:10.5,curl:11.9,drag:.0074,hollow:1.12,chop:.10,wind:.55,foam:.045,rough:.80,fog:3600,
  about:'Smaller but the hollowest wave here. Stall early and sit deep in the barrel.',
  sun:[.42,.74,-.52],sunE:[18.7,17.1,14.9],amb:[.46,.58,.83],deep:[.0035,.0290,.0480],mid:[.0075,.0720,.1000],glow:[.075,.345,.415],
  ex:.38,sat:1.05,lo:[.95,1.0,1.06],hi:[1.01,1.0,.99],plate:[-14,126,-.6,26]},
 {id:'nazare',name:'Nazaré',place:'Portugal',ft:75,H:22.87,c:16,curl:16.8,drag:.0040,hollow:.5,chop:1.05,wind:.95,foam:.13,rough:1.05,fog:2600,
  about:'A mountain of water at last light. Pure speed: hold your line and keep running.',
  sun:[.72,.17,-.55],sunE:[14.8,11.3,7.6],amb:[.30,.36,.47],deep:[.0034,.0125,.0205],mid:[.0062,.0300,.0410],glow:[.060,.190,.170],
  ex:.52,sat:1.04,lo:[.92,1.0,1.06],hi:[1.05,1.0,.93],plate:[-14,106,-.6,17]}];


const store={get(){try{return JSON.parse(localStorage.getItem('outerreef.v2')||localStorage.getItem('outerreef.v1'))||{}}catch(e){return{}}},set(o){try{localStorage.setItem('outerreef.v2',JSON.stringify(o))}catch(e){}}};
const save=Object.assign({best:{},spot:0,snd:true,rides:0},store.get());if(!(save.view>=0&&save.view<3))save.view=0;save.cam=save.view;
let spotI=clamp(save.spot|0,0,2);

/* ---------- Wave shape ----------
   A cross-section is one sheet of water drawn as 29 control points, from the flat in front
   (index 0) up the face (6-13), round the lip (14-20, tip at 17) and down the back (21-28).
   Key sections run from open swell to broken foam; a table blends them along the wave, and
   both the GPU mesh and the rider's physics read that same table. z is toward shore, height is 1. */
const FR=[[30,0],[14,0],[7.5,0],[4.5,0],[3,0],[2.2,0]], BK=[[-3.6,.10],[-6,.02],[-12,0],[-30,0]];
const KEYS=[
 [...FR,[1.62,.01],[1.22,.05],[.9,.15],[.62,.31],[.38,.51],[.18,.71],[0,.87],[-.16,.97],[-.24,.995],[-.29,1],[-.33,1],[-.37,.999],[-.41,.995],[-.45,.99],[-.52,.975],[-.65,.94],[-.95,.83],[-1.5,.58],[-2.3,.3],...BK],
 [...FR.slice(0,5),[1.8,0],[1.15,.004],[.78,.025],[.47,.09],[.22,.24],[.06,.44],[-.02,.64],[.0,.82],[.08,.93],[.16,.965],[.24,.975],[.32,.97],[.4,.955],[.34,.995],[.24,1.02],[.1,1.035],[-.1,1.03],[-.5,.92],[-1.1,.65],[-2,.33],...BK],
 [...FR.slice(0,5),[1.6,0],[.95,.002],[.6,.015],[.3,.075],[.07,.22],[-.07,.42],[-.1,.62],[-.02,.81],[.14,.92],[.34,.925],[.54,.87],[.7,.76],[.81,.6],[.79,.77],[.65,.93],[.4,1.03],[.05,1.05],[-.42,.93],[-1.05,.66],[-1.95,.34],...BK],
 [...FR.slice(0,5),[1.5,0],[.8,0],[.46,.005],[.16,.06],[-.06,.2],[-.19,.4],[-.19,.61],[-.05,.8],[.2,.915],[.47,.9],[.72,.73],[.9,.42],[1,.0],[1.02,.45],[.86,.82],[.52,1.02],[.1,1.05],[-.35,.94],[-1,.67],[-1.9,.34],...BK],
 [...FR.slice(0,5),[1.55,0],[.82,0],[.5,.01],[.2,.07],[-.02,.2],[-.13,.38],[-.13,.56],[0,.73],[.22,.83],[.48,.82],[.74,.67],[.95,.38],[1.08,.0],[1.12,.42],[.95,.77],[.6,.95],[.15,.98],[-.32,.89],[-1,.64],[-1.9,.33],...BK],
 [...FR.slice(0,5),[1.95,0],[1.62,.02],[1.5,.13],[1.4,.26],[1.28,.38],[1.12,.47],[.94,.53],[.75,.57],[.57,.6],[.43,.62],[.31,.63],[.2,.635],[.1,.64],[0,.64],[-.1,.635],[-.22,.625],[-.4,.6],[-.75,.53],[-1.3,.4],[-2.1,.22],...BK],
 [...FR.slice(0,5),[2.5,0],[2.15,.02],[2.02,.09],[1.9,.18],[1.75,.25],[1.55,.3],[1.3,.33],[1.05,.35],[.8,.365],[.6,.37],[.45,.37],[.3,.37],[.15,.365],[0,.36],[-.15,.35],[-.3,.34],[-.5,.32],[-.85,.28],[-1.4,.21],[-2.2,.12],...BK]];
KEYS.push(KEYS[6].map(([z,y])=>[z,y*.55]));
const STOPS=[[-130,7],[-70,6],[-43,5],[-30,4],[-3,3],[5,2],[14,1],[66,0],[90,0]];
const NC=160,NR=257,D0=-130,DS=1.5,NP=29;
const seg=i=>i<2?2:i<5?3.500:i<13?8:i<20?6:i<23?5:3; // columns are spent where the shape is tight
const TAU=(()=>{const w=[0];for(let i=0;i<NP-1;i++)w.push(w[i]+seg(i));const T=w[NP-1],o=new Float32Array(NC);for(let j=0,i=0;j<NC;j++){const v=j/(NC-1)*T;while(i<NP-2&&w[i+1]<v)i++;o[j]=i+(v-w[i])/(w[i+1]-w[i])}return o})();
const colOf=t=>{let j=0;while(j<NC-2&&TAU[j+1]<t)j++;return j+(t-TAU[j])/(TAU[j+1]-TAU[j])};
const cr=(a,b,c,d,t)=>.5*(2*b+(c-a)*t+(2*a-5*b+4*c-d)*t*t+(3*b-a-3*c+d)*t*t*t);
function keyAt(d){let i=0;while(i<STOPS.length-2&&STOPS[i+1][0]<d)i++;const g=j=>{if(j<1||j>STOPS.length-2)return 0;const a=(STOPS[j][1]-STOPS[j-1][1])/(STOPS[j][0]-STOPS[j-1][0]),b=(STOPS[j+1][1]-STOPS[j][1])/(STOPS[j+1][0]-STOPS[j][0]);return a*b<=0?0:2*a*b/(a+b)};
 const [x0,y0]=STOPS[i],[x1,y1]=STOPS[i+1],h=x1-x0,t=clamp((d-x0)/h),t2=t*t,t3=t2*t;return (2*t3-3*t2+1)*y0+(t3-2*t2+t)*h*g(i)+(3*t2-2*t3)*y1+(t3-t2)*h*g(i+1)}
let T1,T2;
function buildTable(sp){
  T1=new Float32Array(NR*NC*4);T2=new Float32Array(NR*NC*4);
  // a softer break spills rather than throws: pull the lip back toward the steep-face key
  const K=KEYS.map((k,i)=>k.map((p,j)=>{if(i<2||i>4)return p;const h=sp.hollow,q=KEYS[1][j];if(h>=1){const f=(h-1)*(j>13&&j<21?1:0);return[p[0]+f*1.2,p[1]]}return[mix(q[0],p[0],mix(1,h,j>8&&j<22?1:.4)),mix(q[1],p[1],mix(1,h,j>13&&j<21?.8:.2))]}));
  const m=K.length;
  for(let r=0;r<NR;r++){
    const d=D0+r*DS,k=keyAt(d),i=Math.min(m-2,Math.floor(k)),f=k-i,A=K[Math.max(0,i-1)],B=K[i],C=K[i+1],E=K[Math.min(m-1,i+2)];
    const tap=1-.55*ss(34,175,d),e=Math.max(0,d-18)/100,sw=-.9*e*e/(1+.45*e);
    const pts=B.map((p,j)=>[cr(A[j][0],p[0],C[j][0],E[j][0],f)+sw,cr(A[j][1],p[1],C[j][1],E[j][1],f)*tap]);
    let s=0,pz,py;
    for(let j=0;j<NC;j++){
      const t=TAU[j],a=Math.min(NP-2,Math.floor(t)),g=t-a,P=n=>pts[clamp(n,0,NP-1)];
      const z=cr(P(a-1)[0],P(a)[0],P(a+1)[0],P(a+2)[0],g),y=cr(P(a-1)[1],P(a)[1],P(a+1)[1],P(a+2)[1],g),o=(r*NC+j)*4;
      if(j)s+=Math.hypot(z-pz,y-py);else s=-z;
      pz=z;py=y;T1[o]=z;T1[o+1]=y;T1[o+2]=s;T1[o+3]=k;
    }
  }
  const at=(r,j,c)=>T1[(clamp(r,0,NR-1)*NC+clamp(j,0,NC-1))*4+c];
  for(let r=0;r<NR;r++)for(let j=0;j<NC;j++){
    const o=(r*NC+j)*4;let zu=at(r,j+1,0)-at(r,j-1,0),yu=at(r,j+1,1)-at(r,j-1,1);const l=Math.hypot(zu,yu)||1;
    T2[o]=zu/l;T2[o+1]=yu/l;T2[o+2]=(at(r+1,j,0)-at(r-1,j,0))/(2*DS);T2[o+3]=(at(r+1,j,1)-at(r-1,j,1))/(2*DS);
  }
}
// q: z,y,s,key, tangent-up z,y, slope along the wave z,y, metres(÷H) per column
function look(dn,col,q){
  const r=clamp((dn-D0)/DS,0,NR-1.001),i=r|0,f=r-i;col=clamp(col,0,NC-1.001);const j=col|0,g=col-j;
  const a=(i*NC+j)*4,b=a+4,c=a+NC*4,e=c+4,w0=(1-f)*(1-g),w1=(1-f)*g,w2=f*(1-g),w3=f*g;
  for(let n=0;n<4;n++){q[n]=T1[a+n]*w0+T1[b+n]*w1+T1[c+n]*w2+T1[e+n]*w3;q[n+4]=T2[a+n]*w0+T2[b+n]*w1+T2[c+n]*w2+T2[e+n]*w3}
  q[8]=Math.max(1e-4,(T1[b+2]-T1[a+2])*(1-f)+(T1[e+2]-T1[c+2])*f);return q}
const C_={F0:colOf(6),F1:colOf(7),F2:colOf(8),F3:colOf(9),F4:colOf(10),F5:colOf(11),F6:colOf(12),F7:colOf(13),L0:colOf(14),L1:colOf(15),TIP:colOf(17),L6:colOf(20),K0:colOf(21)};

/* ---------- Game state and physics ---------- */
const PER=512; // metres; every water pattern repeats on this
let sp=SPOTS[spotI];
const G={mode:'menu',t:0,H:sp.H,Ls:1,Xc:0,vc:12,W:0,time:0};
const S={};
const inp={x:0,y:0,on:false};
const q0=new Float64Array(9),q1=new Float64Array(9),q2=new Float64Array(9);
const ev=[]; // things the renderer and sound react to
function reset(mode){
  sp=SPOTS[spotI];G.H=sp.H;G.Ls=sp.H/12;G.time=0;G.vc=sp.curl;G.sec=0;G.secT=9;G.mode=mode;G.t=0;
  Object.assign(S,{x:G.Xc+(mode==='menu'?16:34)*G.Ls,col:mode==='menu'?C_.F4:C_.F4+4,th:-.3,v:sp.c*1.45,air:null,st:0,lean:0,crouch:.4,
    score:0,mult:1,multT:0,tube:0,tubeBest:0,tubeAll:0,airBest:0,vmax:0,carve:0,cdir:0,cut:0,fall:0,spin:0,tricks:0,wipeT:0,late:0,botT:0,botCol:C_.F3,first:true});
}
const vNow=()=>S.v*2.237;
function award(name,pts){pts=Math.round(pts*(G.H/12)/10)*10;const got=Math.round(pts*S.mult);S.score+=got;S.mult=Math.min(8,S.mult+.5);S.multT=6;S.tricks++;ev.push(['trick',name,got])}
function wipe(why){if(G.mode!=='ride')return;if(S.tube>1)S.tubeBest=Math.max(S.tubeBest,S.tube);G.mode='wipe';G.t=0;S.why=why;ev.push(['wipe'])}
function endTube(){if(S.tube>.7){const t=S.tube;award(t>5?'Spat out clean':t>2.500?'Deep barrel':'Barrel',260*t);ev.push(['spit',t])}S.tubeBest=Math.max(S.tubeBest,S.tube);S.tube=0}

function bot(dt){ // rides the menu, the tow-in and the tests
  S.botT-=dt;const dn=(S.x-G.Xc)/G.Ls;
  if(S.botT<0){S.botHi=!S.botHi;S.botT=S.botHi?R(1.6,2.300):R(1.4,2);S.botCol=S.botHi?mix(C_.F5,C_.F6,R()):mix(C_.F2,C_.F3,R())}
  let col=S.botCol;if(dn<7)col=C_.F3+1;if(G.mode==='tow')col=C_.F4;
  look(dn,S.col,q1);const w=flow(q1[1]);const want=clamp((col-S.col)*q1[8]*G.H*1.1,-9,9),thd=Math.asin(clamp((want-w)/Math.max(S.v,6),-.96,.96));
  inp.x=clamp((S.th-thd)*2.6,-1,1);inp.y=G.mode==='tow'?0:dn>20?.9:dn<9?-1:0;
}
const flow=y=>sp.c*mix(.82,.22,clamp(y)); // water drawn up the face, seen from the wave

function step(dt){
  G.time+=dt;G.t+=dt;G.W=(G.W+sp.c*dt)%PER;
  const riding=G.mode==='ride';
  if(G.mode==='menu'||G.mode==='tow')bot(dt);
  // the curl: a steady run, with fast sections and lulls
  const dn=(S.x-G.Xc)/G.Ls;
  if(riding){G.secT-=dt;if(G.secT<0){const slow=G.sec>0;G.sec=slow?-1.300:R(1.7,2.700);G.secT=slow?R(5,8):R(2.6,4);if(!slow)ev.push(['section'])}
    G.H=sp.H*(1+.22*ss(0,75,G.t))}
  const grow=riding?Math.min(20,G.t*.15):0; // the wave speeds up until it beats you
  const vx=S.air?S.air.vx:S.v*Math.cos(S.th);
  let vt=sp.curl+grow+(G.sec||0)+(riding?.45*clamp(vx-sp.curl,0,12)+clamp((dn-13)*.24,-1.1,9):0);
  if(G.mode==='menu')vt=S.v*.93+(dn>24?2:dn<9?-3:0);
  if(G.mode==='tow')vt=S.v+(dn-25)*.8;
  if(G.mode==='wipe'||G.mode==='kick')vt=sp.curl;
  G.vc+=(vt-G.vc)*Math.min(1,dt*1.2);G.Xc+=G.vc*dt;
  if(G.mode==='wipe'||G.mode==='kick'||G.mode==='over'){S.wipeT+=dt;S.x+=S.v*.5*dt*Math.exp(-S.wipeT*1.2);return}
  if(S.air)return airStep(dt);

  look(dn,S.col,q0);const H=G.H,y=q0[1],ty=q0[5],k=q0[3],w=flow(y);
  const sx=clamp(inp.x,-1,1),st=inp.y>.25?clamp((inp.y-.25)/.6):0,tk=inp.y<-.25?clamp((-inp.y-.25)/.6):0;
  // steering, with a self-trim that holds the line when the stick is centred
  const rate=2.55*clamp(S.v/11,.45,1.15);
  let vsWant=S.col>C_.F6?-4:S.col<C_.F1?3:0;
  const thT=Math.asin(clamp((vsWant-w)/Math.max(S.v,5),-.95,.95));
  let dth=-sx*Math.abs(sx)**.3*rate*dt*(1-.25*tk)+(thT-S.th)*(1-Math.min(1,Math.abs(sx)*1.5))*2.1*dt;
  if(dth*S.th>0)dth*=1-.6*ss(1.2,1.6,Math.abs(S.th)); // turning back against the wave takes commitment
  const th0=S.th;S.th=clamp(S.th+dth,-2.2,2.2);dth=S.th-th0;
  const c=Math.cos(S.th),s=Math.sin(S.th),turn=Math.abs(dth/dt);
  // gravity along the board, water drag, rail scrub
  let a=-9.8*ty*s*1.05-sp.drag*(1-.32*tk)*(1+.9*ss(32,85,dn))*S.v*S.v-.35*Math.max(0,turn-1.1)*S.v*.22;
  a+=ty*1.7;                       // drive from the steep face
  a-=st*8.5*clamp((S.v-8)/4);           // hand in the wall, weight on the tail
  S.idle=riding&&Math.abs(inp.x)+Math.abs(inp.y)<.2?(S.idle||0)+dt:Math.max(0,(S.idle||0)-dt*4);if(S.idle>5&&!(S.idleH>G.time)){S.idleH=G.time+9;ev.push(['pump'])}
  a-=clamp(S.idle-4,0,9)*.30;       // a board nobody is working goes dead
  if(S.col<C_.F0)a-=1.2;           // bogging in the flats
  if(G.mode==='tow')a=(sp.c*1.5-S.v)*2;
  S.v=clamp(S.v+a*dt,3.5,42);S.vmax=Math.max(S.vmax,S.v);
  let vs=S.v*s+w;S.vs=vs;
  S.x+=S.v*c*dt;S.col+=vs*(vs>0&&k<.9&&S.col>C_.F6?mix(1,.4,ss(C_.F6,C_.F7,S.col)):1)*dt/(q0[8]*H);S.col=clamp(S.col,8,NC-2);
  S.lean+=((-dth/dt)*.36-S.lean)*Math.min(1,dt*7);S.turn=turn;S.st=st;S.tk=tk;
  S.k=k;S.dn=dn;

  if(G.mode==='menu'){S.col=clamp(S.col,C_.F1,C_.F6);if(dn<5)S.x+=(5-dn)*dt*3;return}
  if(G.mode==='tow'){S.col=clamp(S.col,C_.F2,C_.F6);if(G.t>3.300||(G.t>1.2&&inp.user)){G.mode='ride';G.t=0;S.th=-.6;ev.push(['drop'])}return}

  // --- lip, tube, foam ---
  const lipY=lipTip(dn),under=k>2.15&&k<4.35&&S.col>C_.F0-2&&S.col<C_.L0&&lipY<y*H+1.6;
  if(under){if(!S.tube)ev.push(['tubein']);S.tube+=dt;S.tubeAll+=dt;S.score+=170*dt*S.mult*(H/12);S.multT=6}
  else if(S.tube)endTube();
  S.lipY=lipY;
  if(S.col>C_.F7){
    if(k<.72){if(S.col>C_.L6){G.mode='kick';G.t=0;if(S.tube)endTube();ev.push(['kick']);return}}
    else if(k<1.75&&vs>3.2&&S.v>9){launch(vs);return}
    else if(k>=1.9&&S.col>C_.L0){wipe('The lip took you over the falls.');return}
    else{S.fall+=dt;S.th+=(-1-S.th)*Math.min(1,dt*6);if(S.fall>.55&&k>1.2){wipe('You hung up in the lip.');return}}
  }else S.fall=Math.max(0,S.fall-dt);
  const zl=q0[0];
  if(sp.hollow>.6&&k>2.75&&k<4.4&&zl>.84&&zl<1.2){wipe('The lip landed on you.');return}
  if(dn<-22){wipe(S.tube>.5?'The barrel shut before you got out.':'The whitewater ran you down.');return}
  if(zl<1.9&&dn<-19&&!under){wipe('The whitewater ran you down.');return}

  // --- turns ---
  const dir=dth>0?1:-1;
  if(turn>.55){if(dir!==S.cdir){finishTurn();S.cdir=dir;S.carve=0;S.hiv=S.v;S.tcol=S.col}S.carve+=Math.abs(dth);S.tcol=dir>0?Math.min(S.tcol,S.col):Math.max(S.tcol,S.col)}
  else if(S.carve&&turn<.3)finishTurn();
  if(Math.abs(S.th)>1.75&&S.v>9)S.cut=1;else if(S.cut&&Math.abs(S.th)<.9){S.cut=0;award('Roundhouse cutback',420)}
  if(S.multT>0){S.multT-=dt}else S.mult=Math.max(1,S.mult-dt*.8);
  // pocket points: closer to the curl pays more
  S.score+=dt*S.mult*(H/12)*(8+46*ss(34,4,dn));
}
function finishTurn(){const c=S.carve,v=S.hiv||0,dn=S.dn;S.carve=0;if(c<1.05||v<10.5)return;const pw=clamp(v/18,.6,1.6)*clamp(c/1.6,.7,1.7);
  if(S.cdir>0&&S.tcol<C_.F2+3)award(c>1.9?'Full rail bottom turn':'Bottom turn',90*pw);
  else if(S.cdir<0&&S.tcol>C_.F5)award(dn<15?'Under the lip snap':'Off the top',(dn<15?260:150)*pw)}
const qt=new Float64Array(9);
function lipTip(dn){look(dn,C_.TIP,qt);return qt[1]*G.H}
function pt(dn,col,out){look(dn,col,q2);out.z=q2[0]*G.H;out.y=q2[1]*G.H;return out}
function launch(vs){const a=S.air={y:q0[1]*G.H+.2,z:q0[0]*G.H,vy:Math.max(5.2,vs*.95),vz:2.6+Math.max(0,q0[4])*vs*.5,vx:S.v*Math.cos(S.th),t:0,rot:0,y0:q0[1]*G.H};S.carve=0;ev.push(['launch']);S.airTh=S.th;a.vx=Math.max(a.vx,G.vc*.8)}
function faceCol(dn,z){let lo=0;for(let c=C_.F6|0;c>4;c-=2){look(dn,c,q2);if(q2[0]*G.H>=z){lo=c;break}}return lo||8}
function airStep(dt){const a=S.air,dn=(S.x-G.Xc)/G.Ls;a.t+=dt;a.vy-=8.8*dt;a.y+=a.vy*dt;a.z+=a.vz*dt;S.x+=a.vx*dt;S.dn=dn;
  a.rot+=-inp.x*5.6*dt;if(Math.abs(inp.x)<.15){const n=Math.round(a.rot/Math.PI)*Math.PI;a.rot+=(n-a.rot)*Math.min(1,dt*5)}
  S.spin=a.rot;S.lean*=1-dt*3;S.turn=0;S.st=0;S.tk=0;S.airBest=Math.max(S.airBest,a.t);S.th+=(-.55-S.th)*dt*2;
  if(a.vy<0){const col=faceCol(dn,a.z);look(dn,col,q0);if(a.y<=q0[1]*G.H+.15){
    const half=Math.round(a.rot/Math.PI),off=Math.abs(a.rot-half*Math.PI);S.air=null;S.spin=0;S.col=clamp(col,C_.F0-6,C_.F6);S.v=clamp(Math.hypot(a.vx,a.vy)*.96,8,26);S.th=-.6;S.fall=0;
    ev.push(['land']);if(dn<-4){wipe('You came down behind the curl.');return}
    if(off>.95){wipe('You landed sideways.');return}
    const deg=Math.abs(half)*180;award(deg?deg+' air':a.t>1.5?'Huge air':'Air',300+deg*2.2+a.t*160)}}}

/* ---------- Sound: all synthesised ---------- */
const snd={ctx:null,start(){if(this.ctx){this.ctx.resume();return}try{const c=this.ctx=new (window.AudioContext||webkitAudioContext)(),b=c.createBuffer(1,c.sampleRate*4,c.sampleRate),d=b.getChannelData(0);let l=0;for(let i=0;i<d.length;i++){l=l*.97+R(-1,1)*.03;d[i]=l*4+R(-.12,.12)}
  this.out=c.createGain();this.out.gain.value=save.snd?.8:0;this.out.connect(c.destination);
  const lay=(type,f,q)=>{const s=c.createBufferSource();s.buffer=b;s.loop=true;s.start(0,Math.random()*3);const fl=c.createBiquadFilter();fl.type=type;fl.frequency.value=f;fl.Q.value=q;const g=c.createGain();g.gain.value=0;s.connect(fl).connect(g).connect(this.out);return{f:fl.frequency,g:g.gain}};
  this.roar=lay('lowpass',300,.4);this.hiss=lay('bandpass',2600,.6);this.wind=lay('bandpass',700,.8)}catch(e){this.ctx=null}},
 tick(){if(!this.ctx||!this.roar)return;const t=this.ctx.currentTime,on=!paused&&G.mode!=='menu',dn=S.dn??30,n=ss(45,-10,dn),tb=S.tube>0?1:0,w=G.mode==='wipe'||G.mode==='over';const s=(p,v)=>p.setTargetAtTime(v,t,.12);
  s(this.roar.g,on?(w?.9:.22+.75*n):0);s(this.roar.f,w?140:tb?170+60*Math.sin(t*3):240+520*n);s(this.hiss.g,on&&!w&&!S.air?clamp((S.turn||0)*.13+S.v*.003+(S.st||0)*.12,0,.4):0);s(this.hiss.f,1700+S.v*70);s(this.wind.g,on&&!w?clamp(S.v/60)*.5+(S.air?.25:0):0);s(this.wind.f,400+S.v*30)},
 blip(f,l=.18,g=.13,to){if(!this.ctx||!this.out)return;const c=this.ctx,o=c.createOscillator(),a=c.createGain(),t=c.currentTime;o.type='triangle';o.frequency.setValueAtTime(f,t);if(to)o.frequency.exponentialRampToValueAtTime(to,t+l);a.gain.setValueAtTime(g,t);a.gain.exponentialRampToValueAtTime(.001,t+l);o.connect(a).connect(this.out);o.start(t);o.stop(t+l)},
 set(){if(this.out)this.out.gain.value=save.snd?.8:0;$('sndw').setAttribute('d',save.snd?'M15.5 9a4.2 4.2 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11':'M16 10l5 5M21 10l-5 5')}};

/* ---------- Interface ---------- */
const VIEWS=['Water view: up climbs, down drops','Chase view: left climbs, right drops','Board view: left climbs, right drops'];
let paused=false,toastT=0,hintT=0,hintQ=[];
const fmt=n=>Math.round(n).toLocaleString('en-US');
function toast(a,b='',t=1.7){const e=$('toast');e.firstElementChild.textContent=a;e.lastElementChild.textContent=b;e.classList.remove('pop');void e.offsetWidth;e.classList.add('pop');toastT=t}
function hint(t,s=4){$('hint').textContent=t;hintT=s}
function spotsUI(){$('spots').innerHTML=SPOTS.map((s,i)=>`<button id="spot-${s.id}" aria-pressed="${i===spotI}" data-i="${i}"><b>${s.name}</b><span><span class="big">${s.ft} ft</span><small>${s.place}</small></span></button>`).join('');$('about').textContent=sp.about;const b=save.best[sp.id];$('best').textContent=b?`Best at ${sp.name}: ${fmt(b)}`:'Slide your thumb anywhere to steer. Arrow keys work too.'}
function pick(i){spotI=i;save.spot=i;store.set(save);sp=SPOTS[i];reset('menu');R3?.setSpot();spotsUI()}
function show(id){for(const s of ['menu','hud','over','paused'])$(s).hidden=!id.includes(s)}
function menu(){paused=false;S.why='';$('under').classList.remove('on');show(['menu']);reset('menu');R3.snap();spotsUI()}
function play(){$('hud').classList.remove('gone');S.idle=S.idleH=0;snd.start();snd.set();paused=false;$('under').classList.remove('on');$('edge').style.opacity=0;S.why='';reset('tow');S.why='';inp.x=inp.y=0;inp.user=false;show(['hud']);R3.snap();toast(sp.name,sp.ft+' ft and building',2);save.rides++;store.set(save);const g=save.rides<4;const w=save.cam===0;hintQ=g?[[3.2,w?'Slide down to drop, up to climb the face':'Slide right to drop, left to climb the face'],[9,'Climb, then turn back down before the lip. Turns score'],[16,w?'Slide left to stall. Let the curl catch you for the barrel':'Pull back to stall. Let the curl catch you for the barrel'],[24,w?'Slide right to tuck and race out':'Push forward to tuck and race out'],[33,'Fly up the face at speed to launch. Slide to spin']]:[];hint(g?'Hold on, the ski has you':'',3)}
function finish(){const clean=!S.why;G.mode='over';let sc=Math.round(S.score*(clean?1.25:1));const old=save.best[sp.id]||0,nb=sc>old;if(nb){save.best[sp.id]=sc;store.set(save)}
  $('otitle').textContent=clean?'Clean exit':'Wiped out';$('owhy').textContent=clean?'You kicked out over the shoulder. 25% bonus for getting off standing up.':S.why;$('final').textContent=fmt(sc);
  $('res').innerHTML=[[Math.round(S.vmax*2.237)+' mph','Top speed'],[S.tubeBest.toFixed(1)+' s','Best barrel'],[Math.round(G.H*3.281)+' ft','Wave face'],[nb?'New':fmt(old),'Best score']].map(r=>`<div><b>${r[0]}</b>${r[1]}</div>`).join('');show(['over']);$('stick').hidden=true}
function setPause(p){if(!['ride','tow'].includes(G.mode))return;paused=p;show(p?['hud','paused']:['hud']);$('stick').hidden=true;inp.x=inp.y=0}
$('spots').onclick=e=>{const b=e.target.closest('button');if(b)pick(+b.dataset.i)};
$('go').onclick=play;$('again').onclick=play;$('omenu').onclick=$('pmenu').onclick=menu;$('resume').onclick=()=>setPause(false);$('bpause').onclick=()=>setPause(!paused);
$('bsnd').onclick=()=>{save.snd=!save.snd;store.set(save);snd.set()};$('bcam').onclick=()=>{save.cam=save.view=(save.cam+1)%3;store.set(save);R3.camS.snap=true;S.skiX=S.skiX;hint(VIEWS[save.cam],2.6)};
addEventListener('visibilitychange',()=>{if(document.hidden)setPause(true)});

let pid=null,ox=0,oy=0;const stick=$('stick'),knob=stick.firstElementChild;
const cv=$('gl');cv.addEventListener('pointerdown',e=>{if(pid!==null||!['ride','tow'].includes(G.mode)||paused)return;pid=e.pointerId;try{cv.setPointerCapture(pid)}catch(_){}ox=e.clientX;oy=e.clientY;stick.style.left=ox+'px';stick.style.top=oy+'px';stick.hidden=false;knob.style.transform='';});
cv.addEventListener('pointermove',e=>{if(e.pointerId!==pid)return;let dx=e.clientX-ox,dy=e.clientY-oy;const l=Math.hypot(dx,dy),m=62;if(l>m*1.35){ox+=dx*(1-m*1.35/l);oy+=dy*(1-m*1.35/l);stick.style.left=ox+'px';stick.style.top=oy+'px';dx=e.clientX-ox;dy=e.clientY-oy}
  if(G.mode==='tow'&&Math.hypot(dx,dy)<25)return;inp.user=true;const dz=v=>Math.sign(v)*Math.max(0,Math.abs(v)-.08)/.92;aim(dz(dx/m),dz(dy/m));const k=Math.min(1,m/Math.max(1,Math.hypot(dx,dy)));knob.style.transform=`translate(${dx*k}px,${dy*k}px)`});
const lift=e=>{if(e.pointerId!==pid)return;pid=null;inp.x=inp.y=0;stick.hidden=true};cv.addEventListener('pointerup',lift);cv.addEventListener('pointercancel',lift);cv.addEventListener('contextmenu',e=>e.preventDefault());
document.addEventListener('touchmove',e=>{if(e.target===cv)e.preventDefault()},{passive:false});
function aim(x,y){x=clamp(x,-1,1);y=clamp(y,-1,1);if(save.cam===0&&!S.air){inp.x=y;inp.y=-x}else{inp.x=x;inp.y=y}}
const keys={};const kmap={ArrowLeft:'l',a:'l',A:'l',ArrowRight:'r',d:'r',D:'r',ArrowUp:'u',w:'u',W:'u',ArrowDown:'d',s:'d',S:'d'};
addEventListener('keydown',e=>{const k=kmap[e.key];if(k){keys[k]=1;inp.user=true;inp.kb=true;if(G.mode!=='menu')e.preventDefault()}else if(e.key==='p'||e.key==='P'||e.key==='Escape')setPause(!paused);else if(e.key==='c'||e.key==='C')$('bcam').click();else if((e.key===' '||e.key==='Enter')&&e.target.tagName!=='BUTTON'){if(G.mode==='menu'&&!$('go').disabled||G.mode==='over')play()}});
addEventListener('keyup',e=>{const k=kmap[e.key];if(k)keys[k]=0});

function events(){for(const e of ev.splice(0)){const n=e[0];
  if(n==='trick'){toast(e[1],'+'+fmt(e[2]));snd.blip(520+S.mult*60,.2,.12,880+S.mult*90)}
  else if(n==='drop'){toast('Drop in','',1.1);R3.shake(.4)}
  else if(n==='pump')hint('Keep it moving. Climb and drop to hold your speed',2.4);
  else if(n==='section')hint('Fast section coming. Tuck and run',2.4);
  else if(n==='tubein'){toast('In the barrel','',1.2);snd.blip(300,.5,.1,150)}
  else if(n==='spit'){if(e[1]>1.5)R3.spit()}
  else if(n==='launch')snd.blip(280,.35,.1,620);
  else if(n==='land'){R3.splash(16);R3.shake(.8)}
  else if(n==='kick'){hint('',0);toast('Kicked out','',1.6)}
  else if(n==='wipe'){R3.crash();R3.shake(2);snd.blip(160,.9,.3,40);hint('',0);toast('','',.1);stick.hidden=true;$('hud').classList.add('gone');navigator.vibrate?.(180)}}}
let hudT=0;
function hud(dt){toastT-=dt;if(toastT<0&&$('toast').firstElementChild.textContent)toast('','',99);hintT-=dt;if(hintT<0&&$('hint').textContent)$('hint').textContent='';
  if(S.tube>.4&&G.mode==='ride'){const e=$('toast');e.firstElementChild.textContent=S.tube.toFixed(1)+' s';e.lastElementChild.textContent='in the barrel';toastT=.3}
  if(G.mode==='ride'&&hintQ.length&&G.t+3.3>hintQ[0][0]&&hintT<=0)hint(hintQ.shift()[1],5);
  hudT-=dt;if(hudT<0){hudT=.08;$('score').textContent=fmt(S.score);$('mult').textContent=S.mult>1.05?'×'+S.mult.toFixed(1):'';$('mph').textContent=Math.round(vNow());$('ft').textContent=Math.round(G.H*3.281);
    const g=clamp(((S.dn??40)+22)/62);$('gap').style.setProperty('--g',g.toFixed(3));$('gap').classList.toggle('hot',g<.3);$('edge').style.opacity=G.mode==='ride'?(ss(.2,.02,g)*.8).toFixed(2):0}}

let last=0,slow=0,frames=0,kx=0,ky=0;
function tick(now){requestAnimationFrame(tick);if(window.game.hold)return;let dt=Math.min(.05,(now-last)/1000||.016);last=now;if(document.hidden)return;
  if(++frames>40){slow=slow*.95+dt*.05;if(slow>.0225&&frames>130){const n=slow>.045?3:slow>.032?2:1;for(let i=0;i<n;i++)R3.lower();save.q=Math.min(9,(save.q||0)+n);store.set(save);frames=70;slow=.016}}
  advance(dt)}
function advance(dt){if(paused)return R3.draw(0);
  if(inp.kb&&pid===null&&['ride','tow'].includes(G.mode)&&!window.game.bot){const x=(keys.r?1:0)-(keys.l?1:0),y=(keys.d?1:0)-(keys.u?1:0);kx+=(x-kx)*Math.min(1,dt*9);ky+=(y-ky)*Math.min(1,dt*9);aim(kx,ky)}
  if(window.game.bot&&G.mode==='ride')window.game.bot(dt);
  const n=Math.max(1,Math.ceil(dt/.0125));for(let i=0;i<n;i++)step(dt/n);
  events();if(G.mode!=='menu')hud(dt);snd.tick();
  if(G.mode==='wipe'&&G.t>2)finish();if(G.mode==='kick'&&G.t>1.900)finish();
  R3.draw(dt)}

const QUIET={v:false};let R3;
window.game={quiet(v){QUIET.v=v},lens(l){QUIET.lens=l},G,S,inp,C_,bot:null,hold:false,advance,play,pick,menu,step,look,get R3(){return R3},get paused(){return paused},get ev(){return ev},auto:bot,save};

spotsUI();reset('menu');

/* ---------- Loading ---------- */
const fail=t=>{$('go').textContent='Cannot start';$('about').textContent=t};
const A={},PR={},SIZE={"board.jpg":53375,"board.json":616788,"burst1a.webp":851090,"burst1b.webp":86148,"burst2a.webp":836928,"burst2b.webp":93998,"coast_nazare.webp":77042,"coast_peahi.webp":137430,"coast_teahupoo.webp":290354,"foam.jpg":170923,"helmet.json":58785,"ocean.webp":151712,"rib.webp":71720,"s_base.jpg":170425,"s_driver.jpg":61498,"s_norm.jpg":83039,"s_orm.jpg":146758,"ski.json":508522,"sky_nazare.jpg":250833,"sky_peahi.jpg":356794,"sky_teahupoo.jpg":383112,"splash.jpg":113215,"surfer.json":2177477,"swell.png":9507};let got=0,want=0,loader,texl;
const bar=()=>{if($('go').disabled)$('go').textContent='Loading the swell '+Math.min(99,Math.round(got/want*100))+'%'};
async function bytes(f){const k=SIZE[f]||2e5;want+=k;const res=await fetch('assets/'+f);if(!res.ok)throw Error(f+' '+res.status);const rd=res.body?.getReader?.();if(!rd){const t=await res.text();got+=k;bar();return unpack(t)}
  const c=[];let n=0,e=0;for(;;){const{done,value}=await rd.read();if(done)break;c.push(value);n+=value.length;const g=Math.min(k,n);got+=g-e;e=g;bar()}got+=k-e;const o=new Uint8Array(n);let p=0;for(const x of c){o.set(x,p);p+=x.length}return unpack(new TextDecoder().decode(o))}
// models travel as text so that they open for anyone the game is shared with
function unpack(t){const b=atob(JSON.parse(t).base64),u=new Uint8Array(b.length);for(let i=0;i<u.length;i++)u[i]=b.charCodeAt(i);return u.buffer}
const asset=f=>PR[f]||=(async()=>{if(f.endsWith('.json')){const b=await bytes(f);if(f==='surfer.json')A.driver=await loader.parseAsync(b.slice(0),'');return A[f]=await loader.parseAsync(b,'')}const k=SIZE[f]||2e5;want+=k;const t=await texl.loadAsync('assets/'+f);got+=k;bar();return A[f]=t})();
const CORE=['surfer.json','board.json','ski.json','helmet.json','s_base.jpg','s_norm.jpg','s_orm.jpg','s_driver.jpg','board.jpg','ocean.webp','rib.webp','foam.jpg','splash.jpg','swell.png','burst1a.webp','burst1b.webp','burst2a.webp','burst2b.webp'];
const place=id=>Promise.all(['sky_'+id+'.jpg','coast_'+id+'.webp'].map(asset));
(async()=>{let T;try{T=await import('three');const{GLTFLoader}=await import('three/addons/loaders/GLTFLoader.js');loader=new GLTFLoader();texl=new T.TextureLoader()}catch(e){console.error(e);return fail('The 3D engine did not load. Check your connection, or update your phone if it is a few years behind.')}
  try{await Promise.all([...CORE.map(asset),place(sp.id)])}catch(e){console.error(e);return fail('Some of the game did not load. Check your connection and reopen the page.')}
  try{R3=createRenderer(T,A,{G,S,C_,TAU,NC,NR,D0,DS,PER,look,pt,faceCol,flow,save,buildTable,tables:()=>[T1,T2],spot:()=>sp,canvas:$('gl'),get noRender(){return QUIET.v},get lens(){return QUIET.lens}});for(let i=0;i<Math.min(8,(save.q||0)-1);i++)R3.lower();R3.setSpot()}catch(e){console.error(e);return fail('This browser could not start 3D graphics. Try a recent Chrome or Safari.')}
  $('go').disabled=false;$('go').textContent='Tow me in';requestAnimationFrame(tick);
  for(const x of SPOTS)place(x.id).then(()=>{if(x===sp)R3.dress()}).catch(()=>{})})();
snd.set();
window.claude?.hot?.snapshot?.(()=>({spot:spotI}));
