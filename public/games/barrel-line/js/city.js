// Builds one 1920 m loop of city in 60 m blocks. Deterministic, so the lights baked onto walls match the signs.
const CITY=(()=>{
const CH=60,N=32,LOOP=1920;
function rng(a){return()=>{a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
const mix=(a,b,t)=>a+(b-a)*t,mod=(a,b)=>((a%b)+b)%b,clamp=(x,a,b)=>x<a?a:x>b?b:x;
class Buf{constructor(){this.p=[];this.n=[];this.u=[];this.f=[];this.g=[];this.i=[];this.lit=[]}
  v(x,y,s,n,u,v,f,g){this.p.push(x,y,s);this.n.push(n[0],n[1],-n[2]);this.u.push(u,v);this.f.push(...f);this.g.push(g?g[0]:0,g?g[1]:0,g?g[2]:0);this.lit.push(g?0:1);return this.p.length/3-1}
  q(a,b,c,d){this.i.push(a,b,c,a,c,d)}}
function build(){
  const R=rng(20481),rnd=(a,b)=>a+R()*(b-a),pick=a=>a[R()*a.length|0],B=[...Array(N)].map(()=>new Buf),signs=[],flames=[];const zone=s=>Math.floor(mod(s,LOOP)/480),m480=s=>mod(s,480);
  const buf=s=>B[Math.floor(mod(s,LOOP)/CH)];
  // rectangle spanned by two edges, split into cells so baked light varies across it
  function rect(b,o,eu,ev,n,f,cell,uv0,g,uvR){const lu=Math.hypot(...eu),lv=Math.hypot(...ev),nu=Math.max(1,Math.ceil(lu/cell)),nv=Math.max(1,Math.ceil(lv/cell));const id=[];for(let j=0;j<=nv;j++)for(let i=0;i<=nu;i++){const a=i/nu,c=j/nv;id.push(b.v(o[0]+eu[0]*a+ev[0]*c,o[1]+eu[1]*a+ev[1]*c,o[2]+eu[2]*a+ev[2]*c,n,uvR?mix(uvR[0],uvR[2],a):uv0[0]+lu*a,uvR?mix(uvR[1],uvR[3],c):uv0[1]+lv*c,f,g))}
    for(let j=0;j<nv;j++)for(let i=0;i<nu;i++){const k=j*(nu+1)+i;b.q(id[k],id[k+1],id[k+nu+2],id[k+nu+1])}}
  // box with only the faces the rider can ever see: the one towards the line, the one facing back down it, and the top
  function box(b,x0,x1,y0,y1,s0,s1,f,cell=50,o={}){const inn=o.inner??(Math.abs(x0)<Math.abs(x1)?x0:x1),sd=Math.sign(x0+x1)||1;
    if(!o.noSide)rect(b,[inn,y0,s0],[0,0,s1-s0],[0,y1-y0,0],[-sd,0,0],f,cell,[s0,y0+75],o.g);
    if(!o.noFront)rect(b,[x0,y0,s0],[x1-x0,0,0],[0,y1-y0,0],[0,0,-1],f,cell,[x0+400,y0+75],o.g);
    if(!o.noTop&&y1<40)rect(b,[x0,y1,s0],[x1-x0,0,0],[0,0,s1-s0],[0,1,0],o.g?f:[f[0]===5?5:1,0,f[2],0],cell*2,[0,0],o.g);
    if(o.under)rect(b,[x0,y0,s0],[x1-x0,0,0],[0,0,s1-s0],[0,-1,0],[1,0,f[2],0],cell,[0,0],o.g);
    if(o.both)rect(b,[-inn+x0+x1-0,y0,s0],[0,0,s1-s0],[0,y1-y0,0],[sd,0,0],f,cell,[s0,y0+75],o.g)}
  const MT=[2,0,0,0],CO=[1,0,0,0],AC=[6,0,0,0];
  function bar(b,a,c,r,f=MT,g){const d=[c[0]-a[0],c[1]-a[1],c[2]-a[2]],l=Math.hypot(...d);const t=d.map(v=>v/l);let u=Math.abs(t[1])<.9?[0,1,0]:[1,0,0];const x=[t[1]*u[2]-t[2]*u[1],t[2]*u[0]-t[0]*u[2],t[0]*u[1]-t[1]*u[0]],k=Math.hypot(...x);const X=x.map(v=>v/k),Y=[t[1]*X[2]-t[2]*X[1],t[2]*X[0]-t[0]*X[2],t[0]*X[1]-t[1]*X[0]];
    for(const[p,q]of[[1,1],[1,-1],[-1,-1],[-1,1]]){const w=[X.map((v,i)=>v*p*r+Y[i]*q*r),X.map((v,i)=>v*(p===q?p:-p*0+p)*r*1-Y[i]*0)];const A=X.map((v,i)=>v*p*r+Y[i]*q*r),np=q,nq=-p,C=X.map((v,i)=>v*np*r+Y[i]*nq*r),n=X.map((v,i)=>(A[i]+C[i])/r*.7071);rect(b,[a[0]+A[0],a[1]+A[1],a[2]+A[2]],[C[0]-A[0],C[1]-A[1],C[2]-A[2]],d,n,f,99,[0,0],g)}}
  function cyl(b,x,s,y0,y1,r0,r1,f=CO,ns=12,g){const id=[];for(let j=0;j<=6;j++)for(let i=0;i<=ns;i++){const t=j/6,a=i/ns*2*Math.PI,r=mix(r0,r1,t);id.push(b.v(x+Math.cos(a)*r,mix(y0,y1,t),s+Math.sin(a)*r,[Math.cos(a),0,Math.sin(a)],a*r,mix(y0,y1,t),f,g))}for(let j=0;j<6;j++)for(let i=0;i<ns;i++){const k=j*(ns+1)+i;b.q(id[k],id[k+1],id[k+ns+2],id[k+ns+1])}}
  const lamp=(x,y,s,c,area,dir=[0,0,-1],w=0,h=0)=>signs.push({x,y,s:mod(s,LOOP),c,a:area,d:dir,w,h});const XS=[96,182,330,560,676,806,1530,1626],hits=(s,y0,y1)=>XS.some(q=>s<q&&q-s<26&&y1>8.5&&y0<21);const used=[];const fresh=a=>{let i,n=0;do i=a[R()*a.length|0];while(used.includes(i)&&n++<20);used.push(i);if(used.length>7)used.shift();return i};
  // sign facing back down the line (normal -s), centre cx,cy
  function signAt(s,cx,cy,w,h,idx,pow,o={}){const b=buf(s),L=mod(s,CH),S=SIGNS.signs[idx],sd=signs.length*1.7+idx;const n=o.n||[0,0,-1],eu=o.eu||[w,0,0];
    const ox=cx-eu[0]/2,os=L-eu[2]/2;rect(b,[ox,cy-h/2,os],eu,[0,h,0],n,[3,idx,sd,pow],99,[0,0],[0,0,0],[S[0]+.002,S[1]+S[3]-.002,S[0]+S[2]-.002,S[1]+.002]);
    if(!o.flat){const g=[S[4],S[5],S[6]].map(v=>v*pow*.03),t=.28;box(b,cx-w/2-.08,cx+w/2+.08,cy-h/2-.08,cy+h/2+.08,L+.03,L+t,MT,99,{both:1,under:1,inner:cx-w/2-.08});}
    lamp(cx,cy,s,[S[4]*pow,S[5]*pow,S[6]*pow],w*h,n,o.flat?0:w,h);return S}
  function screen(s,x,cy,w,h,idx,pow,ang){const b=buf(s),L=mod(s,CH),sd=Math.sign(x),ca=Math.cos(ang),sa=Math.sin(ang);const eu=sd>0?[w*ca,0,-w*sa]:[w*ca,0,w*sa],n=[-sa*sd,0,-ca];const c=SIGNS.screens[idx],x0=x-eu[0]/2,s0=L-eu[2]/2;
    rect(b,[x0,cy-h/2,s0],eu,[0,h,0],n,[4,idx,s,pow],99,[0,0],[0,0,0],[idx*.25+.001,.999,idx*.25+.249,.001]);
    for(const[a,q,e]of[[-.5,0,.35],[.5,0,.35]])bar(b,[x+eu[0]*a,cy-h/2-.4,L+eu[2]*a+.2],[x+eu[0]*a,cy+h/2+.4,L+eu[2]*a+.2],e);for(const q of[-1,1])bar(b,[x0,cy+q*(h/2+.2),s0+.2],[x0+eu[0],cy+q*(h/2+.2),s0+eu[2]+.2],.35);
    for(const q of[-.3,.1,.4])bar(b,[x,cy+h*q,L+.4],[x+sd*w*.6,cy+h*q,L+3],.12);lamp(x+n[0]*2,cy,s+n[2]*2,c.map(v=>v*pow),w*h*.8,n,w*.8,h)}
  const BL=[0,1,3,5,7,0,1,3,5,7,2,4,6],HZ=[8,9,10,11,12,13,15],SQ=[16,17,18,19,20,21,22,23];
  // ---------- rows of buildings
  for(const sd of[-1,1]){let s=0;while(s<LOOP-6){const z=zone(s),m=m480(s);const tun=z!==2&&m>205&&m<292;let w=rnd(11,25);if(s+w>LOOP)w=LOOP-s;if(tun){s+=8;continue}const b=buf(s),L=mod(s,CH),sdv=rnd(1,900),st=sd>0&&m+w>366&&m<470;
    if(z===2){ // the flats: low roofs, nothing blocking the view
      const x=rnd(8,12)*sd,dep=rnd(10,26),top=R()<.3?rnd(-7,3):rnd(-22,-7),f=[0,pick([0,0,3,2]),sdv,0];box(b,x,x+dep*sd,-75,top,L,L+w-rnd(.5,4),f,7);clutter(b,x,x+dep*sd,top,L,L+w-4,sdv,1);
      if(R()<.62){const i=pick(R()<.5?SQ:HZ),k=SIGNS.signs[i][2]/SIGNS.signs[i][3],h=rnd(2.2,4.2);const cx=x+sd*(h*k/2+.6);signAt(s+1,cx,top+h/2+1.3,h*k,h,i,rnd(2.2,3.6));for(const q of[-.35,.35])bar(b,[cx+q*h*k,top,L+1.2],[cx+q*h*k,top+1.4,L+1.2],.07)}
      if(R()<.8){const x2=x+sd*rnd(26,75),t2=R()<.35?rnd(8,42):rnd(-20,2),w2=rnd(10,22);box(b,x2,x2+sd*rnd(14,26),-75,t2,L,L+w2,[0,pick([0,3,2]),sdv+3,0],11);clutter(b,x2,x2+14*sd,t2,L,L+w2,sdv,0)}
    }else{
      const x=(st?rnd(18,20):rnd(11.2,15))*sd,dep=rnd(14,24),ty=z===0?pick([0,0,0,2,1]):z===1?pick([1,1,1,2,0]):pick([3,3,2,3]),f=[0,ty,sdv,0];
      const top=z===3?rnd(6,46):R()<.22?rnd(3,16):rnd(24,z===1?150:105),e=L+w-(R()<.3?rnd(2,5.5):.02);
      const tiers=top>45&&R()<.6?[[top*.45,0],[top,rnd(2,4)]]:[[top,0]];let y0=-75;for(const[t,ins]of tiers){box(b,x+ins*sd,x+dep*sd,y0,t,L+ins,e,f,t<60&&y0<10?5:9,{});y0=t}
      details(b,x,sd,dep,L,e,Math.min(top,60),ty,sdv);clutter(b,x,x+dep*sd,top,L,e,sdv,1);
      if(z!==3||R()<.45){ // blades hung out over the street, facing the way you come
        const n=z===0?1+(R()*3|0):R()<.65?1:0;let yb=rnd(-5,2);for(let k=0;k<n;k++){const i=fresh(BL),bw=rnd(1.5,2.9),h=bw*4;if(yb+h>top-1)break;const cx=x-sd*(bw/2+.35),ss=s+rnd(.4,1.6)+k*.8;if(hits(ss,yb,yb+h)){yb+=h;continue}signAt(ss,cx,yb+h/2,bw,h,i,i===2||i===4||i===6?rnd(1.5,2.2):rnd(3.6,5.4));const LL=mod(ss,CH);for(const q of[.12,.5,.88])bar(buf(ss),[x+.1*sd,yb+h*q,LL+.15],[x-sd*.4,yb+h*q,LL+.15],.05);yb+=h+rnd(1,5)}
        if(R()<(z===0?.55:.3)){const i=fresh(HZ),h=rnd(1.5,2.6),y=rnd(-3,14);if(y+h<top){const cx=x+sd*(h+1.2);signAt(s-.12,cx,y,h*2,h,i,rnd(2.4,3.8))}}
        if(R()<.4){const i=fresh(SQ),h=rnd(1.2,2.),y=rnd(-2,18);if(y+h<top)signAt(s+rnd(2,w*.7),x-sd*(h/2+.3),y,h,h,i,rnd(2.4,4))}
        if(R()<.5){const i=24+(R()*8|0),h=rnd(.8,1.4),y=rnd(-6,10);const ss=s+rnd(2,5);signAt(ss,x-sd*.1,y,h*4,h,i,rnd(1.2,2),{flat:1,n:[-sd,0,0],eu:[0,0,-h*4*sd]})}}
      // rows behind, seen in the gaps and over the roofs
      if(R()<.9){const x2=x+sd*rnd(26,48),w2=rnd(14,30);box(b,x2,x2+sd*rnd(16,30),-75,rnd(40,z===3?80:170),L,L+w2,[0,z===3?pick([3,2]):pick([0,1,2]),sdv+7,0],14)}
      if(R()<.7){const x3=x+sd*rnd(70,190),w3=rnd(20,46);box(b,x3,x3+sd*rnd(20,40),-75,rnd(70,z===3?120:260),L,L+w3,[0,pick([1,2,0]),sdv+11,0],30)}
    }
    s+=w}}
  function clutter(b,x0,x1,y,s0,s1,sdv,full){const a=Math.min(x0,x1)+.8,c=Math.max(x0,x1)-.8;if(c-a<3||s1-s0<4)return;box(b,Math.min(x0,x1),Math.max(x0,x1),y,y+.9,s0,s0+.25,CO,9);if(!full)return;const n=2+R()*4|0;for(let k=0;k<n;k++){const x=rnd(a,c-2),s=rnd(s0+.6,s1-2),t=R();if(t<.4)box(b,x,x+rnd(1.2,2.4),y,y+rnd(.9,1.7),s,s+rnd(1,2.2),AC,9,{both:1});else if(t<.65){cyl(b,x+1,s+1,y+1.2,y+3.4,1.05,1.05,CO,10);for(const q of[-.7,.7])bar(b,[x+1+q,y,s+.4],[x+1+q,y+1.3,s+.4],.06)}else if(t<.85){const h=rnd(3,8);bar(b,[x,y,s],[x,y+h,s],.05);bar(b,[x-.6,y+h*.8,s],[x+.6,y+h*.8,s],.03);box(b,x-.07,x+.07,y+h,y+h+.14,s,s+.14,[5,0,s*3.1,1],9,{g:[5,.25,.1]})}else box(b,x,x+rnd(2,4),y,y+2.6,s,s+2.6,CO,9,{both:1})}
    if(R()<.35)box(b,a+.4,a+.9,y+1.9,y+2.1,s0+.3,s0+.36,[5,0,1,0],9,{g:pick([[3,1.9,.9],[2,2.6,3],[3,2.6,1.9]])})}
  function details(b,x,sd,dep,s0,s1,top,ty,sdv){const y0=-30;
    for(let y=Math.ceil((y0+75)/12)*12-75;y<top;y+=12)if(ty!==1)box(b,x-.28*sd,x+.01*sd,y-.16,y+.16,s0,s1,CO,6,{under:1});
    if(ty===0||ty===2){const g=ty?4:3;for(let u=Math.ceil(s0/g)*g;u<s1-g;u+=g)for(let y=Math.ceil((y0+75)/g)*g-75;y<Math.min(top-g,40);y+=g){const r=R();if(r<.17){const q=u+g*.77;box(b,x-.42*sd,x,y+g*.42,y+g*.42+.56,q-.38,q+.38,AC,9,{under:1})}else if(ty===0&&r<.27){ // balcony
          box(b,x-.95*sd,x,y+.62,y+.74,u+.25,u+g-.55,CO,9,{under:1});for(const h of[1.05,1.35,1.65])bar(b,[x-.93*sd,y+h,u+.25],[x-.93*sd,y+h,u+g-.55],.022);for(const q of[.25,1.3,2.45])bar(b,[x-.93*sd,y+.7,u+q],[x-.93*sd,y+1.66,u+q],.022);bar(b,[x-.93*sd,y+1.65,u+.25],[x,y+1.65,u+.25],.022);if(R()<.4)box(b,x-.9*sd,x-.86*sd,y+1.0,y+1.62,u+.6,u+1.5,[1,0,sdv,0],9)}}
      for(let q=Math.min(Math.abs(x),Math.abs(x)+dep)+1;q<Math.abs(x)+dep-1;q+=3)for(let y=Math.ceil((y0+75)/3)*3-75;y<Math.min(top-3,40);y+=3)if(R()<.13)box(b,q*sd-.38,q*sd+.38,y+1.26,y+1.82,s0-.42,s0,AC,9,{under:1,inner:q*sd-.38*sd})}
    if(ty===3){for(let k=0;k<3;k++){const y=rnd(-12,Math.min(top,30));bar(b,[x-.5*sd,y,s0-1],[x-.5*sd,y,s1+1],rnd(.14,.34),CO)}for(let k=0;k<2;k++){const s=rnd(s0+1,s1-1);bar(b,[x-.45*sd,-40,s],[x-.45*sd,top+rnd(0,6),s],rnd(.12,.3))}box(b,x-.3*sd,x-.1*sd,rnd(0,8),rnd(8.3,9),s0+1,s0+1.3,[5,0,1,0],9,{g:[3,1.7,.7]})}
    if(R()<.5)bar(b,[x-.12*sd,-40,s0+.5],[x-.12*sd,top,s0+.5],.09)}
  // ---------- things that cross over the line
  const cross=(s,y,h,dep,f)=>{const b=buf(s),L=mod(s,CH);rect(b,[-22,y,L],[44,0,0],[0,h,0],[0,0,-1],f,5,[378,y+75]);rect(b,[-22,y,L],[44,0,0],[0,0,dep],[0,-1,0],[1,0,f[2],0],6,[0,0]);for(let x=-20;x<=20;x+=4)bar(b,[x,y-.1,L-.06],[x,y+h+.1,L-.06],.09);bar(b,[-22,y-.12,L-.1],[22,y-.12,L-.1],.2);bar(b,[-22,y+h+.12,L-.1],[22,y+h+.12,L-.1],.2);for(let x=-20;x<=20;x+=8)box(b,x-.6,x+.6,y-.14,y-.06,L+dep*.4,L+dep*.4+.12,[5,0,1,0],9,{g:[2.4,2.1,1.6],under:1})};
  for(const[s,y,h,i,x]of[[96,10,3.6,8,-2.5],[182,15,4,12,3.4],[330,12,3.4,11,2],[560,17,4.2,14,0],[676,11,3.8,15,-3],[806,20,4,9,2.6],[1530,12,3.6,14,-2],[1626,18,4,13,3]]){cross(s,y,h,3.4,[0,1,s*.37,0]);const hh=rnd(2.6,3.3);signAt(s-.35,x,y+(i===14?-1.7:h/2),hh*2,hh,i,3.4)}
  for(let s=30;s<LOOP;s+=rnd(26,60)){const z=zone(s);if(z===2||inT(s))continue;const b=buf(s),L=mod(s,CH);for(let k=0;k<4;k++){const y=rnd(7,14)+k*.18,sg=rnd(1.2,2.6),q=rnd(-2,2);let p=null;for(let i=0;i<=12;i++){const t=i/12,c=[mix(-14,14,t),y-sg*4*t*(1-t),L+q*t];if(p)bar(b,p,c,.028);p=c}}}
  function inT(s){const m=m480(s);return zone(s)!==2&&m>215&&m<295}
  // ---------- the block of flats with a hole through it
  for(const z of[0,1,3]){const s=z*480+228,b=buf(s),L=mod(s,CH),f=[0,z===3?2:z===1?2:0,z*31+5,0],top=z===1?90:62,Rh=4.72,ns=48;
    for(let k=0;k<ns;k++){const a=k/ns*2*Math.PI,c=(k+1)/ns*2*Math.PI,P=t=>[Math.sin(t)*Rh,-Math.cos(t)*Rh],Q=t=>{const m=Math.max(Math.abs(Math.sin(t)),Math.abs(Math.cos(t)));return[Math.sin(t)/m*9,-Math.cos(t)/m*9]};const o=[P(a),P(c),Q(c),Q(a)].map(p=>b.v(p[0],p[1],L,[0,0,-1],p[0]+384,p[1]+75+9-9,[1,0,f[2],0]));b.q(...o);
      const w=[P(a),P(c)].flatMap(p=>[[p[0]*1.20,p[1]*1.20,L-1.5],[p[0],p[1],L-1.5],[p[0],p[1],L+.6]]);const n=[Math.sin((a+c)/2),-Math.cos((a+c)/2)];const i1=[w[0],w[3],w[4],w[1]].map(p=>b.v(p[0],p[1],p[2],[0,0,-1],p[0],p[1],CO));b.q(...i1);const i2=[w[1],w[4],w[5],w[2]].map(p=>b.v(p[0],p[1],p[2],[-n[0],-n[1],0],p[0],p[1],CO));b.q(...i2);const i3=[[w[0],0],[w[3],0],[w[3],1.6],[w[0],1.6]].map(([p,e])=>b.v(p[0],p[1],p[2]+e,[n[0],n[1],0],0,0,CO));b.q(...i3)}
    for(const[x0,x1,y0,y1]of[[-30,-9,-75,top],[9,30,-75,top],[-9,9,9,top],[-9,9,-75,-9]])rect(b,[x0,y0,L],[x1-x0,0,0],[0,y1-y0,0],[0,0,-1],f,5,[x0+384,y0+75]);
    rect(b,[-30,-75,L],[0,0,60],[0,top+75,0],[1,0,0],f,20,[0,0]);
    for(let x=-27;x<27;x+=3)for(let y=-24;y<Math.min(top-3,36);y+=3){if(Math.abs(x+1)<10&&Math.abs(y+1)<10.5)continue;if(R()<.22)box(b,x+.9,x+1.66,y+1.26,y+1.82,L-.42,L,AC,9,{under:1,inner:x>0?x+.9:x+1.66})}
    for(const[x0,x1,d,t,ty]of[[-17.5,-10.4,3.2,top*.72,2],[-30,-21,1.6,top*1.18,0],[11.2,15.4,2.4,top*1.12,2],[19,30,4.2,top*.62,0],[-6,-2.6,1.3,top*1.08,2]]){const y0=x0>-9&&x0<9?17:-75;box(b,x0,x1,y0,t,L-d,L,[0,ty,z*17+x0+90,0],6,{under:1,both:1,noTop:1});rect(b,[x0,t,L-d],[x1-x0,0,0],[0,0,d+8],[0,1,0],CO,12,[0,0]);box(b,x0-.15,x1+.15,t,t+.7,L-d-.15,L-d+.1,CO,9)}
    for(const[x,r0]of[[-9.6,.34],[9.9,.28],[17.4,.4],[-19.6,.3]]){bar(b,[x,-60,L-.7],[x,top*.9,L-.7],r0,CO);for(let y=-20;y<36;y+=6)box(b,x-r0-.1,x+r0+.1,y,y+.25,L-1.15,L,MT,9,{both:1,under:1})}
    for(const[x,h]of[[-14,5],[3,4],[13,6],[24,4]])cyl(b,x,L+4,(x<-10?top*.72:top)+.5,(x<-10?top*.72:top)+h,1.8,1.8,CO,12);
    signAt(s-1.9,-7.6,11.6,2.4,9.6,z===1?5:0,4.6);signAt(s-1.9,8.2,11,2.2,8.8,z===3?6:7,z===3?1.9:4.4);signAt(s-1.9,0,7.3,5.2,2.6,z===0?11:z===1?14:10,z===1?4:3);
    for(let k=0;k<9;k++){const a=(-.62+k*.155)*Math.PI*1,x=Math.sin(a)*5.2,y=Math.cos(a)*5.2;box(b,x-.16,x+.16,y-.16,y+.16,L-1.62,L-1.5,MT,9,{both:1,under:1});box(b,x-.09,x+.09,y-.09,y+.09,L-1.68,L-1.62,[5,0,0,0],9,{g:z===1?[1.2,2.8,3.4]:[4,1.5,.5]})}
    lamp(0,6,s-2,[1.2,.8,.5],8)}
  // ---------- big screens
  for(const[s,sd,x,y,w,h,i]of[[60,1,14.5,16,8,16,1],[150,-1,-13.5,13,7.5,15,3],[318,1,14,15,8,16,2],[520,-1,-15,19,11,22,2],[590,1,14.5,16,9,18,0],[650,-1,-14,14,7.5,15,1],[772,1,15.5,22,12,24,3],[836,-1,-14.5,16,9,18,0],[1008,-1,-34,3,13,26,3],[1250,1,40,6,14,28,1],[1500,1,15,17,8.5,17,0],[1600,-1,-15,16,8,16,2]])screen(s,x,y,w,h,i,s>480&&s<960?2.3:1.9,.5);
  // ---------- the flats: towers far off, stacks, pylons; the foundry: stacks and pipe racks
  for(let k=0;k<30;k++){const s=960+rnd(0,470),sd=R()<.5?-1:1,x=sd*rnd(120,420),w=rnd(18,46);box(buf(s),x,x+sd*rnd(20,44),-75,rnd(20,190),mod(s,CH),mod(s,CH)+w,[0,pick([0,1,2]),k*9.1,0],40)}
  for(let k=0;k<26;k++){const f=k<17,s=(f?1440:960)+rnd(6,460),sd=R()<.5?-1:1,x=sd*(f?rnd(17,58):rnd(46,190)),h=rnd(26,f?80:62),r=rnd(1.4,3.4),b=buf(s),L=mod(s,CH);if(f&&inT(s)&&Math.abs(x)<34)continue;cyl(b,x,L,-75,h,r*1.5,r,CO,14);for(const q of[h-1,h-14])for(const a of[0,2.1,4.2])box(b,x+Math.cos(a)*r*1.1-.2,x+Math.cos(a)*r*1.1+.2,q,q+.4,L-r*1.3,L-r*1.3+.3,[5,0,s,1],9,{g:[7,.4,.15]});
    if(R()<(f?.62:.4)){flames.push([x,h+.2,mod(s,LOOP),R()]);lamp(x,h+4,s,[7,2.8,.6],22,[0,-.6,-.6])}}
  for(const sd of[-1,1])for(let s=1446;s<1914;s+=12){if(inT(s)||(sd>0&&m480(s)>360&&m480(s)<470))continue;const b=buf(s),L=mod(s,CH);bar(b,[sd*8.4,-60,L],[sd*8.4,1.6,L],.16);bar(b,[sd*10,-60,L],[sd*10,1.6,L],.16);bar(b,[sd*8.1,1.2,L],[sd*10.4,1.2,L],.12);for(const[x,y,r]of[[8.6,1.75,.36],[9.6,1.65,.26],[9.2,.55,.3]])bar(b,[sd*x,y,L],[sd*x,y,L+12],r,CO);if(Math.round(s/12)%2===0){bar(b,[sd*8.4,1.6,L],[sd*8.4,5.6,L],.06);bar(b,[sd*8.4,5.5,L],[sd*7.4,5.7,L],.05);const cw=Math.round(s/12)%4===0?[7,9,10]:[10,6.4,3];box(b,sd*7.6-.35,sd*7.6+.35,5.5,5.62,L-.12,L+.1,[5,0,0,0],9,{g:cw,under:1});lamp(sd*7.6,5.2,s,cw.map(v=>v*.5),2.4,[0,-.7,-.7])}}
  // ---------- traffic lights far below, only ever glimpsed
  for(let k=0;k<900;k++){const s=rnd(0,LOOP),sd=R()<.5?-1:1,z=zone(s),x=sd*rnd(5,z===2?90:10.5),b=buf(s),L=mod(s,CH),y=-74+rnd(0,1),c=pick([[5,4.2,3],[5,.5,.2],[4.6,4.6,4.4],[5,2.6,.9]]);rect(b,[x,y,L],[rnd(.5,1.4),0,0],[0,0,rnd(.5,2)],[0,1,0],[5,0,0,0],99,[0,0],c)}
  // ---------- bake sign light into the walls
  const cells=[...Array(N)].map(()=>[]);signs.forEach(l=>{const c=Math.floor(l.s/CH);for(let k=-1;k<=1;k++)cells[mod(c+k,N)].push({...l,L:l.s-c*CH-k*CH+0})});
  let tot=0;const out=B.map((b,ci)=>{const nv=b.p.length/3,gi=new Float32Array(b.g);tot+=nv;for(let i=0;i<nv;i++){if(!b.lit[i])continue;const x=b.p[i*3],y=b.p[i*3+1],s=b.p[i*3+2],nx=b.n[i*3],ny=b.n[i*3+1],nz=-b.n[i*3+2];if(Math.abs(x)>75)continue;let r=0,g=0,bl=0;for(const l of cells[ci]){const dx=l.x-x,dy=l.y-y,ds=l.L-s,d2=dx*dx+dy*dy+ds*ds;if(d2>1700)continue;const d=Math.sqrt(d2)+.01,nl=(dx*nx+dy*ny+ds*nz)/d,em=-(dx*l.d[0]+dy*l.d[1]+ds*l.d[2])/d;const k=l.a*Math.max(nl*.85+.15,0)*(.18+.82*Math.max(em*.7+.3,0))/(d2+5)*.55;r+=l.c[0]*k;g+=l.c[1]*k;bl+=l.c[2]*k}gi[i*3]=r;gi[i*3+1]=g;gi[i*3+2]=bl}
    for(let i=0;i<nv;i++)b.p[i*3+2]*=-1;const G=new THREE.BufferGeometry,f=(a,n)=>new THREE.Float32BufferAttribute(a,n);G.setAttribute('position',f(b.p,3));G.setAttribute('normal',f(b.n,3));G.setAttribute('uv',f(b.u,2));G.setAttribute('aF',f(b.f,4));G.setAttribute('gi',new THREE.BufferAttribute(gi,3));G.setIndex(b.i);return G});
  return{geos:out,signs,flames,verts:tot}}
return{build,CH,N,LOOP}})();
