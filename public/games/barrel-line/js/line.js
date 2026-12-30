// Track-side objects: trains, obstacles, boards. Geometry is authored with d running forward along the line.
const V3=THREE.Vector3,R=4.6;
const clamp=(x,a,b)=>x<a?a:x>b?b:x,mix=(a,b,t)=>a+(b-a)*t,rnd=(a,b)=>a+Math.random()*(b-a),pick=a=>a[Math.random()*a.length|0],mod=(a,b)=>((a%b)+b)%b;
/* ---------- geometry builder: d runs forward along the line ---------- */
class Geo{
  constructor(){this.p=[];this.n=[];this.u=[];this.c=[];this.m=[];this.i=[]}
  v(x,y,d,nx,ny,nd,u,v,o){this.p.push(x,y,-d);this.n.push(nx,ny,-nd);this.u.push(u,v);this.c.push(...o.c);this.m.push(o.r??.6,o.m??0,o.k??0,o.a??1);return this.p.length/3-1}
  q(a,b,c,d){this.i.push(a,b,c,a,c,d)}
  quad(P,n,o,uv=[0,0,1,1]){const[u0,v0,u1,v1]=uv,t=[[u0,v0],[u1,v0],[u1,v1],[u0,v1]];this.q(...P.map((p,i)=>this.v(...p,...n,...t[i],o)))}
  box(x0,x1,y0,y1,d0,d1,o){const sg=o.sg||1;for(let s=0;s<sg;s++){const a=mix(d0,d1,s/sg),b=mix(d0,d1,(s+1)/sg);
    this.quad([[x0,y0,a],[x0,y0,b],[x0,y1,b],[x0,y1,a]],[-1,0,0],o);this.quad([[x1,y0,a],[x1,y0,b],[x1,y1,b],[x1,y1,a]],[1,0,0],o);
    this.quad([[x0,y1,a],[x1,y1,a],[x1,y1,b],[x0,y1,b]],[0,1,0],o);this.quad([[x0,y0,a],[x1,y0,a],[x1,y0,b],[x0,y0,b]],[0,-1,0],o)}
    this.quad([[x0,y0,d0],[x1,y0,d0],[x1,y1,d0],[x0,y1,d0]],[0,0,-1],o);this.quad([[x0,y0,d1],[x1,y0,d1],[x1,y1,d1],[x0,y1,d1]],[0,0,1],o)}
  tube(pts,r,o,ns=8,cap=true){let prev;pts.forEach((p,k)=>{const a=pts[Math.max(k-1,0)],b=pts[Math.min(k+1,pts.length-1)],t=new V3(b[0]-a[0],b[1]-a[1],b[2]-a[2]).normalize();
    const e=Math.abs(t.y)<.9?new V3(0,1,0):new V3(1,0,0),x=new V3().crossVectors(t,e).normalize(),y=new V3().crossVectors(x,t);const ring=[],rr=Array.isArray(r)?r[k]:r;
    for(let i=0;i<=ns;i++){const w=i/ns*6.28318,n=x.clone().multiplyScalar(Math.cos(w)).addScaledVector(y,Math.sin(w));ring.push(this.v(p[0]+n.x*rr,p[1]+n.y*rr,p[2]+n.z*rr,n.x,n.y,n.z,i/ns,k,o))}
    if(prev)for(let i=0;i<ns;i++)this.q(prev[i],prev[i+1],ring[i+1],ring[i]);prev=ring;
    if(cap&&(k===0||k===pts.length-1)){const s=k?1:-1,c=this.v(...p,t.x*s,t.y*s,t.z*s,0,0,o);const rg=[];for(let i=0;i<=ns;i++){const j=ring[i]*3;rg.push(this.v(this.p[j],this.p[j+1],-this.p[j+2],t.x*s,t.y*s,t.z*s,0,0,o))}for(let i=0;i<ns;i++)this.i.push(c,rg[i],rg[i+1])}})}
  sweep(pr,d0,d1,sg,o){ // pr: [x,y,nx,ny,opts?]
    let prev;for(let s=0;s<=sg;s++){const d=mix(d0,d1,s/sg),row=[];for(let i=0;i<pr.length-1;i++){const oo=pr[i][4]||o;row.push([this.v(pr[i][0],pr[i][1],d,pr[i][2],pr[i][3],0,0,0,oo),this.v(pr[i+1][0],pr[i+1][1],d,pr[i+1][2],pr[i+1][3],0,0,0,oo)])}
      if(prev)row.forEach((e,i)=>this.q(prev[i][0],prev[i][1],e[1],e[0]));prev=row}}
  disc(x,y,d,r,nd,o,ns=18){const c=this.v(x,y,d,0,0,nd,0,0,o),a=[];for(let i=0;i<=ns;i++){const w=i/ns*6.28318;a.push(this.v(x+Math.cos(w)*r,y+Math.sin(w)*r,d,0,0,nd,0,0,o))}for(let i=0;i<ns;i++)this.i.push(c,a[i],a[i+1])}
  done(){const g=new THREE.BufferGeometry(),f=(a,n)=>new THREE.Float32BufferAttribute(a,n);g.setAttribute('position',f(this.p,3));g.setAttribute('normal',f(this.n,3));g.setAttribute('uv',f(this.u,2));g.setAttribute('col',f(this.c,3));g.setAttribute('mt',f(this.m,4));g.setIndex(this.i);return g}
}
const steel={c:[.56,.55,.53],r:.3,m:1},dark={c:[.05,.05,.055],r:.6,m:.3,a:.55},rubber={c:[.03,.03,.03],r:.55},galv={c:[.42,.43,.44],r:.45,m:.9};
const on=(o,x)=>({...o,...x});

function textAtlas(){
  const c=document.createElement('canvas');c.width=c.height=1024;const g=c.getContext('2d'),F='Overpass,Arial,sans-serif';
  g.fillStyle='#000';g.fillRect(0,0,1024,1024);g.textBaseline='middle';g.textAlign='center';
  g.fillStyle='#ffab3a';g.font='900 84px '+F;g.fillText('DEPOT ONLY',512,70);g.fillStyle='#000';for(let i=0;i<1024;i+=6)g.fillRect(i,0,1.5,128);for(let i=0;i<128;i+=6)g.fillRect(0,i,1024,1.5);
  ['Marrow Street','Ninefold','Old Cistern','Harbour Cut'].forEach((n,i)=>{const y=128+i*128;g.fillStyle='#f3f1ea';g.fillRect(0,y,1024,128);g.fillStyle='#c22a12';g.fillRect(0,y,1024,16);g.fillStyle='#15130f';g.font='900 78px '+F;g.fillText(n,512,y+76)});
  const P=(x,bg,draw,t,s)=>{g.save();g.beginPath();g.rect(x,640,340,384);g.clip();g.fillStyle=bg;g.fillRect(x,640,340,384);draw(x);g.fillStyle='#f6f0e2';g.font='900 38px '+F;g.fillText(t,x+170,956);g.font='700 19px '+F;g.fillText(s,x+170,992);g.restore()};
  P(0,'#12324a',x=>{g.fillStyle='#f2b84b';g.beginPath();g.arc(x+170,790,86,0,7);g.fill();g.fillStyle='#0b1f2e';for(let i=0;i<5;i++){g.beginPath();g.ellipse(x+170,830+i*24,240-i*8,20,0,0,7);g.fillStyle=i%2?'#1d5a78':'#0b1f2e';g.fill()}},'Night ferry','Every hour until four');
  P(342,'#8f1f12',x=>{const k=['#f6dba0','#e9893b','#3b0d0a'];for(let i=0;i<9;i++){g.fillStyle=k[i%3];g.beginPath();g.moveTo(x+170,800);g.arc(x+170,800,150,i*.698,(i+.55)*.698);g.fill()}},'Paper lanterns','Winter market, platform 2');
  P(684,'#1f4a34',x=>{for(let i=0;i<7;i++){g.fillStyle=i%2?'#d8e0b8':'#79a366';g.beginPath();g.ellipse(x+60+i*38,900,17,60+((i*53)%130),0,0,7);g.fill()}},'Grow upward','Rooftop garden open days');
  const t=new THREE.CanvasTexture(c);t.flipY=false;t.anisotropy=8;t.generateMipmaps=true;t.minFilter=THREE.LinearMipmapLinearFilter;return t}

const HW=1.46;
function trainGeo(cars,lead){
  const g=new Geo(),L=15.4,gap=.7,ss={c:[.62,.62,.61],r:.34,m:.7,k:3},pl={c:[.6,.6,.6],r:.3,m:.7},red={c:[.02,.22,.24],r:.3,a:.6};
  const pr=[[1.2,-3.62,.3,-1],[HW-.05,-3.55,.9,-.4],[HW,-3.4,1,0],[HW,-2.62,1,0],[HW,-2.54,1,0],[HW,-1.55,1,0],[HW-.03,-1.35,.96,.28],[HW-.14,-1.08,.8,.6],[HW-.42,-.86,.4,.92],[.55,-.76,.08,1],[0,-.74,0,1]];
  const kind=i=>i<3?ss:i===3?red:i===4?pl:i<7?ss:{c:[.3,.3,.3],r:.55,m:.6};
  const full=[...pr.map((p,i)=>[p[0],p[1],p[2],p[3],kind(i)])];const left=pr.map((p,i)=>[-p[0],p[1],-p[2],p[3],kind(i)]);
  for(let c=0;c<cars;c++){const a=c*(L+gap),b=a+L;g.sweep(full,a,b,12,ss);g.sweep(left,a,b,12,ss);
    g.box(-1.2,1.2,-3.72,-3.6,a,b,on(dark,{sg:6}));
    for(const e of[a+.001,b-.001]){const nd=e<(a+b)/2?-1:1,o={c:lead&&c===0&&nd<0?[.45,.45,.45]:[.3,.3,.3],r:.35,m:.7},ce=g.v(0,-2.2,e,0,0,nd,0,0,o),r=[...pr,...pr.slice().reverse().map(p=>[-p[0],p[1]])].map(p=>g.v(p[0],p[1],e,0,0,nd,0,0,o));for(let i=0;i<r.length;i++)g.i.push(ce,r[i],r[(i+1)%r.length])}
    for(const s of[-1,1]){const X=(o,d0,d1,y0,y1,k)=>{const x=s*(HW+o);g.quad([[x,y0,d0],[x,y0,d1],[x,y1,d1],[x,y1,d0]],[s,0,0],k)};
      const doors=[2.9,7.7,12.5];for(const d of doors){X(.004,d-.74,d+.74,-3.5,-1.33,{c:[.05,.05,.05],r:.5});
        for(const h of[-1,1]){const m=d+h*.345;X(.012,m-.325,m+.325,-3.46,-1.38,{c:[.6,.6,.6],r:.26,m:.7});X(.016,m-.2,m+.2,-2.5,-1.58,{c:[.03,.03,.03],r:.5});X(.02,m-.17,m+.17,-2.47,-1.61,{c:[1,1,1],r:.05,k:2})}
        X(.03,d-.12,d+.12,-1.27,-1.21,{c:[1,.25,.06],r:lead?0:1.5,k:1})}
      const wn=[[.75,1.95],[3.85,5.2],[5.4,6.75],[8.65,10],[10.2,11.55],[13.45,14.65]];for(const[p,q]of wn){X(.006,a+p-a-.05,a+q-a+.05,-2.5,-1.55,{c:[.03,.03,.03],r:.5});X(.014,p,q,-2.45,-1.6,{c:[1,1,1],r:.05,k:2})}
      if(a)0}
    // move this car's side panels into place
    if(c){const n=g.p.length/3;for(let i=g._mark||0;i<n;i++);}
    // running gear
    for(const m of[2.5,12.9]){g.box(-1.12,1.12,-4.12,-3.78,a+m-1.25,a+m+1.25,dark);for(const e of[-.85,.85])for(const s of[-1,1])g.tube([[s*.66,-4.06,a+m+e],[s*.79,-4.06,a+m+e]],.38,{c:[.3,.28,.26],r:.35,m:.9,a:.8},16)}
    g.box(-1.15,-.3,-4.1,-3.7,a+4.6,a+7,dark);g.box(.2,1.15,-4.05,-3.7,a+5,a+10,dark);g.box(-1.1,-.4,-4,-3.7,a+7.6,a+10.2,dark);
    if(c)g.box(-.75,.75,-3.45,-1.2,a-gap,a,rubber)}
  return g}
// panels are authored for car 0, so build cars separately and join them
function train(cars,lead){
  const out=new Geo(),L=16.1;for(let c=0;c<cars;c++){const g=trainGeo(1,lead&&c===0),b=out.p.length/3;for(let i=0;i<g.p.length;i+=3)out.p.push(g.p[i],g.p[i+1],g.p[i+2]-c*L);for(const k of['n','u','c','m'])for(const x of g[k])out[k].push(x);for(const i of g.i)out.i.push(i+b);if(c)out.box(-.75,.75,-3.45,-1.2,c*L-.7,c*L,rubber)}
  // cab face
  const f=-.02,o=out;const face=(x0,x1,y0,y1,d,k,uv)=>o.quad([[x0,y1,d],[x1,y1,d],[x1,y0,d],[x0,y0,d]],[0,0,-1],k,uv);
  face(-1.36,1.36,-2.62,-1.02,f,{c:[.035,.035,.04],r:.25});face(-1.4,1.4,-2.86,-2.66,f-.004,{c:[.02,.25,.27],r:.3});
  face(-1.24,-.5,-2.45,-1.5,f-.01,{c:[0,0,0],k:5});face(.5,1.24,-2.45,-1.5,f-.01,{c:[0,0,0],k:5});
  o.box(-.42,.42,-3.45,-1.32,f-.05,0,{c:[.38,.38,.38],r:.32,m:.9});face(-.27,.27,-2.4,-1.55,f-.056,{c:[0,0,0],k:5});
  face(-.62,.62,-1.27,-1.07,f-.012,{c:[1,1,1],k:6,a:2.6},[.2,0,.8,.125]);
  for(const s of[-1,1]){o.box(s*1.02-.24,s*1.02+.24,-3.24,-2.94,f-.05,0,{c:[.05,.05,.05],r:.3});
    if(lead){o.disc(s*1.12,-3.09,f-.056,.1,-1,{c:[1,.97,.9],r:60,k:1});o.disc(s*.9,-3.09,f-.056,.075,-1,{c:[1,.97,.9],r:34,k:1})}
    else{o.disc(s*1.12,-3.09,f-.056,.09,-1,{c:[1,.03,.015],r:14,k:1});o.disc(s*.9,-3.09,f-.056,.07,-1,{c:[.2,.2,.2],r:.2})}
    o.tube([[s*1.3,-2.9,f-.05],[s*1.3,-1.6,f-.05]],.018,{c:[.5,.4,.05],r:.4},6);o.tube([[s*.86,-2.42,f-.03],[s*.7,-1.75,f-.03]],.012,rubber,5)}
  o.box(-.17,.17,-3.95,-3.68,-.5,0,on(dark,{m:.7}));o.box(-1.3,1.3,-4.2,-3.72,-.1,.1,{c:[.06,.06,.06],r:.5,m:.4});for(const s of[-1,1])o.tube([[s*.4,-3.6,-.02],[s*.42,-3.95,-.25],[s*.5,-3.75,-.02]],.03,rubber,6);
  return o.done()}
function cartGeo(){const g=new Geo(),Y={c:[.62,.27,.03],r:.42,a:1};g.box(-.85,.85,-4.12,-4,0,2.4,Y);for(const s of[-1,1])for(const d of[.4,2])g.tube([[s*.67,-4.27,d],[s*.78,-4.27,d]],.19,{c:[.3,.28,.26],r:.4,m:.9},14);
  g.box(-.7,.05,-4,-3.62,.25,1,{c:[.42,.03,.02],r:.35});g.box(-.68,.03,-3.62,-3.58,.23,1.02,{c:[.1,.1,.1],r:.4});g.box(.15,.75,-4,-3.72,.2,1.5,{c:[.2,.22,.2],r:.5,m:.3});g.box(-.75,.7,-4,-3.8,1.4,2.2,{c:[.09,.09,.1],r:.5});
  for(let i=0;i<5;i++)g.tube([[-.6+i*.09,-3.76,1.05],[-.6+i*.09,-3.76,2.35]],.04,galv,7);g.tube([[-.8,-4,.05],[-.8,-3.5,.05],[.8,-3.5,.05],[.8,-4,.05]],.024,Y,7);g.box(-.85,.85,-4.14,-3.98,-.02,0,{c:[.4,.03,.02],r:.4,k:4});
  g.tube([[.6,-3.72,.45],[.6,-3.6,.45]],.06,{c:[1,.33,.02],r:16,m:.6,k:1},10);return g.done()}
function barrierGeo(){const g=new Geo();for(const x of[-1.55,-.52,.51]){g.box(x,x+1,-4.36,-3.66,0,.08,{c:[.5,.03,.015],r:.45,k:4});g.box(x+.04,x+.1,-4.5,-3.62,.02,.42,{c:[.4,.4,.4],r:.5});g.box(x+.9,x+.96,-4.5,-3.62,.02,.42,{c:[.4,.4,.4],r:.5});g.box(x+.2,x+.8,-4.5,-4.36,.02,.5,{c:[.05,.05,.05],r:.8})}
  for(const x of[-1.45,-.0,1.45]){g.tube([[x,-3.66,.04],[x,-3.6,.04]],.05,{c:[.1,.1,.1],r:.4},8);g.tube([[x,-3.6,.04],[x,-3.48,.04]],[.07,.055],{c:[1,.1,.02],r:15,m:.7,k:1},10)}return g.done()}
function pipeGeo(){const g=new Geo(),P={c:[.36,.33,.28],r:.5,m:.35,a:1};g.tube([[-3.2,-3.24,.35],[-1.1,-3.36,.3],[1.2,-3.4,.32],[3.25,-3.2,.28]],.17,P,18);for(const x of[-2.2,-.2,1.9]){const y=-3.32;g.tube([[x-.04,y,.32],[x+.04,y,.32]],.235,{c:[.2,.09,.045],r:.7,m:.3},18);for(let i=0;i<8;i++){const w=i*.785;g.tube([[x-.07,y+Math.cos(w)*.205,.32+Math.sin(w)*.205],[x+.07,y+Math.cos(w)*.205,.32+Math.sin(w)*.205]],.016,{c:[.3,.2,.12],r:.5,m:.6},6)}}
  for(const s of[-1,1]){g.tube([[s*1.5,-3.2,.32],[s*1.75,-1,.3],[s*2,1.8,.3],[s*2.6,3.75,.3]],.012,galv,5);g.tube([[s*3.0,-3.2,.3],[s*3.3,-3.05,.3]],.24,{c:[.22,.1,.05],r:.7},14)}
  for(let i=0;i<4;i++)g.tube([[-1.4+i*.22,-3.2,.2],[-1+i*.25,-3.52-.03*i,.12],[-.4+i*.3,-3.18,.2]],.014,{c:i%2?[.25,.03,.02]:[.04,.04,.04],r:.5},5);
  g.box(-1.2,-.7,-3.58,-3.2,.08,.1,{c:[.5,.03,.015],r:.5,k:4});g.box(.6,1.1,-3.62,-3.24,.08,.1,{c:[.5,.03,.015],r:.5,k:4});g.tube([[0,-3.2,.2],[0,-3.08,.2]],.055,{c:[1,.33,.02],r:16,m:.8,k:1},10);return g.done()}
function scaffGeo(s){const g=new Geo(),yb=x=>-Math.sqrt(Math.max(R*R-x*x,0)),T=on(galv,{a:.8}),L=3.6;
  for(const d of[0,1.8,L]){for(const x of[1.75,3.0,4.0]){const t=Math.min(1.9,-yb(x)-.1);g.tube([[s*x,yb(x),d],[s*x,t,d]],.028,T,8);g.box(s*x-.09,s*x+.09,yb(x),yb(x)+.03,d-.09,d+.09,{c:[.25,.16,.1],r:.8})}
    for(const y of[-2.9,-1.2,.5,1.5])g.tube([[s*1.65,y,d],[s*Math.sqrt(R*R-y*y)*.99,y,d]],.026,T,7)}
  for(const x of[1.75,3])for(const y of[-2.9,-1.2,.5,1.5])g.tube([[s*x,y-.05,-.15],[s*x,y-.05,L+.15]],.026,T,7);
  g.tube([[s*1.75,-2.9,0],[s*1.75,-1.2,1.8],[s*1.75,.5,L]],.022,T,6);g.tube([[s*1.75,-3.2,.03],[s*4,-1.2,.03]],.022,T,6);
  for(const y of[-1.14,.56])for(let i=0;i<8;i++)g.box(Math.min(s*(1.72+i*.27),s*(1.96+i*.27)),Math.max(s*(1.72+i*.27),s*(1.96+i*.27)),y,y+.045,-.1-.05*(i%3),L+.1,{c:[.3+.05*(i%3),.2+.03*(i%2),.1],r:.8,a:1});
  g.quad([[s*1.71,-2.85,0],[s*1.71,-2.85,L],[s*1.71,-1.3,L],[s*1.71,-1.3,0]],[-s,0,0],{c:[.03,.13,.2],r:.55,a:1});g.box(Math.min(s*1.68,s*4),Math.max(s*1.68,s*4),-3.02,-2.76,-.06,-.03,{c:[.5,.03,.015],r:.45,k:4});
  g.box(s*2.4-.2,s*2.4+.2,-.75,-.45,-.05,.03,{c:[.06,.06,.06],r:.5});g.quad([[s*2.4-.17,-.72,-.055],[s*2.4+.17,-.72,-.055],[s*2.4+.17,-.48,-.055],[s*2.4-.17,-.48,-.055]],[0,0,-1],{c:[1,.9,.72],r:24,k:1});
  g.tube([[s*3.4,-1.1,1],[s*3.4,-.75,1]],.16,{c:[.4,.1,.04],r:.5},14);g.box(s*3-.2,s*3+.2,-1.09,-.85,2,2.6,{c:[.3,.3,.28],r:.7});return g.done()}
function cellGeo(){const g=new Geo(),b=(y,r)=>[0,y,0];g.tube([[0,-.2,0],[0,.2,0]],.085,{c:[.08,.085,.09],r:.25,m:.8},18);for(const y of[-.2,.2])g.tube([[0,y-.035,0],[0,y+.035,0]],.105,{c:[.6,.6,.6],r:.2,m:1},18);for(const y of[-.09,0,.09])g.tube([[0,y-.024,0],[0,y+.024,0]],.09,{c:[.35,.72,1],r:11,k:1},18,false);return g.done()}
function truck(g,d,h,w,rw,o){g.box(-.036,.036,h-.030,h-.012,d-.05,d+.05,{c:[.10,.10,.10],r:.6});g.box(-.028,.028,rw+.006,h-.028,d-.022,d+.022,steel);g.tube([[-w,rw,d],[w,rw,d]],.011,steel,10);g.box(-w*.62,w*.62,rw-.010,rw+.014,d-.013,d+.013,{c:[.5,.5,.5],r:.28,m:1});
  for(const s of[-1,1]){const a=s*(w-.004),b=s*(w-.05);g.tube([[a,rw,d],[a-s*.006,rw,d],[b+s*.006,rw,d],[b,rw,d]],[rw*.86,rw,rw,rw*.86],o,22);g.tube([[a+s*.002,rw,d],[a+s*.007,rw,d]],rw*.36,steel,14);g.tube([[a+s*.006,rw,d],[a+s*.013,rw,d]],rw*.16,{c:[.12,.12,.12],r:.4,m:.6},6)}
  for(const x of[-.021,.021])for(const e of[-.032,.032])g.tube([[x,h+.0005,d+e],[x,h+.003,d+e]],.0048,steel,8)}
function skateGeo(){const g=new Geo(),h=.106,L=.54,c0=.0,N=36,M=10,T=.0125,Wd=t=>.132*Math.pow(Math.max(1-Math.pow(Math.abs(t),5.5),0),.5),K=t=>.085*Math.pow(Math.max(Math.abs(t)-.62,0)/.38,1.6),pt=(i,j,dn)=>{const t=(i/N*2-1)*.9995,e=j/M*2-1,w=Wd(t);return[e*w,h+K(t)+.007*e*e-(dn?T:0),c0+t*L]};
  const nn=(i,j,u)=>{const a=pt(Math.max(i-1,0),j),b=pt(Math.min(i+1,N),j),sl=(b[1]-a[1])/(b[2]-a[2]||1),e=j/M*2-1,m=Math.hypot(1,sl,.1*e);return[-.1*e/m*u,1/m*u,-sl/m*u]};
  const cols=[[.60,.045,.02],[.70,.63,.48],[.02,.16,.19],[.70,.63,.48]];
  for(let i=0;i<N;i++){for(let j=0;j<M;j++)for(const u of[1,-1]){const o=u>0?{c:[.05,.05,.054],r:.62,k:11}:{c:cols[Math.floor((i*1.0+j*.9)/5)%4],r:.32,a:.9};g.q(...[[i,j],[i,j+1],[i+1,j+1],[i+1,j]].map(([a,b])=>g.v(...pt(a,b,u<0),...nn(a,b,u),0,0,o)))}
    for(const j of[0,M])for(let k=0;k<5;k++){const s=j?1:-1,a=pt(i,j),b=pt(i+1,j),y0=-T*k/5,y1=-T*(k+1)/5,dx=(b[0]-a[0]),dz=b[2]-a[2],m=Math.hypot(dx,dz)||1;g.quad([[a[0],a[1]+y0,a[2]],[b[0],b[1]+y0,b[2]],[b[0],b[1]+y1,b[2]],[a[0],a[1]+y1,a[2]]],[s*Math.abs(dz)/m,0,-s*dx/m*s],{c:k===1?[.55,.04,.02]:k===3?[.02,.17,.2]:[.58,.37,.18],r:.5,a:.6})}}
  for(const d of[c0-.29,c0+.29])truck(g,d,h-.006,.118,.034,{c:[.74,.70,.60],r:.42,a:.9});return g.done()}
function surfGeo(){const g=new Geo(),h=.148,L=.86,c0=.0,N=44,M=16,Th=t=>.044*Math.pow(Math.max(1-Math.pow(Math.abs(t),3.2),0),.6)+.004,Wd=t=>.225*Math.pow(Math.max(1-Math.pow(Math.abs(t),t>0?2.1:3.6),0),t>0?.72:.5)*(1-.10*t),K=t=>.13*Math.pow(Math.max(t,0),2.6)+.03*Math.pow(Math.max(-t,0),3);
  const pt=(i,j,u)=>{const t=(i/N*2-1)*.999,e=j/M*2-1,x=Math.sin(e*1.5708),q=Math.sqrt(Math.max(1-x*x,0));return[x*Wd(t),h+K(t)+(u>0?-Th(t)*.35+Th(t)*.35*Math.pow(q,.6):-Th(t)*.35-Th(t)*.65*Math.pow(q,.55)),c0+t*L]};
  const cr=(j)=>{const e=Math.abs(Math.sin((( j+.5)/M*2-1)*1.5708));return e};
  for(const u of[1,-1])for(let i=0;i<N;i++)for(let j=0;j<M;j++){const e=cr(j),t=(i+.5)/N*2-1;let o={c:[.76,.73,.64],r:.13,a:.4};if(e>.5&&e<.72)o={c:[.03,.21,.24],r:.13,a:.4};else if(e>=.72&&e<.85)o={c:[.72,.20,.03],r:.13,a:.4};if(u<0)o={c:e<.4?[.72,.20,.03]:[.03,.21,.24],r:.15,a:.4};if(u>0&&t<-.55&&t>-.9&&e<.62)o={c:[.045,.045,.05],r:.9,a:.9};
    const P=[[i,j],[i,j+1],[i+1,j+1],[i+1,j]];g.q(...P.map(([a,b])=>{const p=pt(a,b,u),e1=pt(Math.min(a+1,N),b,u),e0=pt(Math.max(a-1,0),b,u),f1=pt(a,Math.min(b+1,M),u),f0=pt(a,Math.max(b-1,0),u),A=[e1[0]-e0[0],e1[1]-e0[1],e1[2]-e0[2]],B=[f1[0]-f0[0],f1[1]-f0[1],f1[2]-f0[2]];let n=[A[1]*B[2]-A[2]*B[1],A[2]*B[0]-A[0]*B[2],A[0]*B[1]-A[1]*B[0]];const m=Math.hypot(...n)||1,sg=(n[1]*u<0?-1:1)/m;n=n.map(v=>v*sg);if(m<1e-9)n=[0,u,0];return g.v(...p,...n,0,0,o)}))}
  for(let i=5;i<N-3;i++){const a=(i/N*2-1),b=((i+1)/N*2-1);if(b<-.52)continue;g.quad([[-.0035,h+K(a)+.0012,a*L],[.0035,h+K(a)+.0012,a*L],[.0035,h+K(b)+.0012,b*L],[-.0035,h+K(b)+.0012,b*L]],[0,1,0],{c:[.16,.07,.03],r:.3})}
  for(let i=0;i<7;i++)g.box(-.10,.10,h+.001,h+.006,-.72+i*.032,-.705+i*.032,{c:[.03,.03,.034],r:.9});
  for(const d of[-.42,.40])truck(g,d,h-.036,.150,.046,{c:[.60,.045,.02],r:.42,a:.9});return g.done()}
