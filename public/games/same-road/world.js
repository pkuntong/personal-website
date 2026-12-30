// Geometry builder: pos/normal/uv + col (albedo) + mat (gloss, spec, emissive|part id)
class Geo{
  constructor(){this.p=[];this.n=[];this.u=[];this.c=[];this.m=[]}
  add(g,col,mat,mx){g=g.index?g.toNonIndexed():g;if(mx)g.applyMatrix4(mx);const k=g.attributes.position.count;
    for(const v of g.attributes.position.array)this.p.push(v);for(const v of g.attributes.normal.array)this.n.push(v);
    if(g.attributes.uv)for(const v of g.attributes.uv.array)this.u.push(v);else for(let i=0;i<k*2;i++)this.u.push(0);
    for(let i=0;i<k;i++){this.c.push(...col);this.m.push(...mat)}return this}
  box(w,h,d,x,y,z,col,mat=[.1,.05,0],seg=1){return this.add(new THREE.BoxGeometry(w,h,d,1,1,seg),col,mat,new THREE.Matrix4().makeTranslation(x,y,z))}
  cyl(r1,r2,h,x,y,z,col,mat=[.1,.05,0],rot=null,n=14){const m=new THREE.Matrix4();if(rot)m.makeRotationFromEuler(new THREE.Euler(...rot));m.setPosition(x,y,z);return this.add(new THREE.CylinderGeometry(r1,r2,h,n),col,mat,m)}
  // extrude a polyline (x,y) along z; seg = tessellation for the road bend
  strip(pr,z0,z1,seg,col,mat,flip=1){const p=[],ix=[],n=pr.length;for(let i=0;i<=seg;i++)for(const q of pr)p.push(q[0],q[1],z0+(z1-z0)*i/seg);
    for(let i=0;i<seg;i++)for(let j=0;j<n-1;j++){const a=i*n+j,b=a+n;ix.push(a,b,a+1,b,b+1,a+1)}
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setIndex(ix);g.computeVertexNormals();return this.add(g,col,mat)}
  build(inst){const g=inst?new THREE.InstancedBufferGeometry():new THREE.BufferGeometry();
    const A=(k,a,n)=>g.setAttribute(k,new THREE.Float32BufferAttribute(a,n));
    A('position',this.p,3);A('normal',this.n,3);A('uv',this.u,2);A('col',this.c,3);A('mat',this.m,3);
    if(inst){g.setAttribute('iP',new THREE.InstancedBufferAttribute(new Float32Array(inst.flat()),4));g.instanceCount=inst.length}return g}
}
const lerp=(a,b,t)=>a+(b-a)*t,clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),sst=(a,b,x)=>{x=clamp((x-a)/(b-a),0,1);return x*x*(3-2*x)};
function rng(s){return()=>{s=s*16807%2147483647;return s/2147483647}}

// superellipse loft; stations [z,halfWidth,yBottom,yTop]
function loft(st,ex,tumble,nz=54,nv=44,caps=[.01,.12,.24,.36,.48,.6,.7,.78,.86,.92,.97]){
  const at=t=>{const f=t*(st.length-1),i=Math.min(st.length-2,Math.floor(f)),k=f-i,P=j=>st[clamp(j,0,st.length-1)];
    return [0,1,2,3].map(q=>{const a=P(i-1)[q],b=P(i)[q],c=P(i+1)[q],d=P(i+2)[q];const m1=(c-a)/2,m2=(d-b)/2;
      const v=b*(2*k**3-3*k*k+1)+m1*(k**3-2*k*k+k)+c*(-2*k**3+3*k*k)+m2*(k**3-k*k);return clamp(v,Math.min(b,c)-.01,Math.max(b,c)+.01)})};
  const pos=[],idx=[];const ring=(z,hw,a,b,sc)=>{for(let j=0;j<=nv;j++){const t=j/nv*Math.PI*2-Math.PI/2,c=Math.cos(t),s=Math.sin(t);
      const sx=Math.sign(c)*Math.abs(c)**ex*sc,sy=Math.sign(s)*Math.abs(s)**ex*sc,y=(a+b)/2+(b-a)/2*sy;
      pos.push(hw*sx*(1-tumble*(sy+1)/2),y,z)}};
  let R=0;
  {const s=at(0);for(const k of caps){ring(s[0]+.006*(1-k*k),s[1],s[2],s[3],k);R++}}
  for(let i=0;i<=nz;i++){ring(...at(i/nz),1);R++}
  {const s=at(1);for(const k of caps.slice().reverse()){ring(s[0]-.006*(1-k*k),s[1],s[2],s[3],k);R++}}
  for(let i=0;i<R-1;i++)for(let j=0;j<nv;j++){const a=i*(nv+1)+j,b=a+nv+1;idx.push(a,b,a+1,b,b+1,a+1)}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setIndex(idx);g.computeVertexNormals();
  // normals must point outward
  const n=g.attributes.normal,p=g.attributes.position,o=((caps.length+Math.floor(nz/2))*(nv+1))+Math.floor(nv/4);if(n.getX(o)*p.getX(o)<0)for(let i=0;i<n.array.length;i++)n.array[i]*=-1;
  // weld seam
  for(let i=0;i<R;i++){const a=i*(nv+1),b=a+nv;for(let k=0;k<3;k++){const v=(n.array[a*3+k]+n.array[b*3+k])/2;n.array[a*3+k]=n.array[b*3+k]=v}}
  return g}

// sculpt the plain loft into a saloon: raked tail, lipped boot, bumper shelf, shoulder crease, arches
function sculpt(g){const p=g.attributes.position,cur=(t,y)=>{for(let i=1;i<t.length;i++)if(y<=t[i][0]){const a=t[i-1],b=t[i];return lerp(a[1],b[1],sst(a[0],b[0],y))}return t[t.length-1][1]};
  const R=[[.20,-.16],[.30,-.05],[.40,.035],[.53,.05],[.575,-.005],[.62,-.030],[.74,-.030],[.84,-.012],[.93,.012],[.965,.035],[1.0,.0]],F=[[.2,-.10],[.30,.0],[.42,.03],[.56,.01],[.66,-.05],[.76,-.16]];
  for(let i=0;i<p.count;i++){let x=p.getX(i),y=p.getY(i),z=p.getZ(i);const ax=Math.abs(x),t=sst(1.95,2.32,z),f=sst(-1.95,-2.30,z);
    if(t>0)z+=t*(cur(R,y)-.17*(ax/.9)**4);if(f>0)z-=f*(cur(F,y)-.26*(ax/.9)**3);
    const side=sst(.6,.85,ax);x*=1+side*(.010*Math.exp(-(((y-.73)/.035)**2))-.012*Math.exp(-(((y-.60)/.10)**2)));
    for(const w of[1.40,-1.44]){const d=Math.hypot(z-w,y-.33);x*=1+side*.022*Math.exp(-(((d-.40)/.045)**2))}
    p.setXYZ(i,x,y,z)}
  g.computeVertexNormals();return g}
function carGeo(q){ // q=1 close up, 0 far away or in reflections
  const G=new Geo(),CP=q?undefined:[.01,.3,.6,.86];
  const body=loft([[2.36,.875,.27,.985],[2.30,.89,.25,1.0],[2.1,.905,.225,1.015],[1.9,.915,.21,1.02],[1.4,.925,.20,1.005],[.6,.93,.19,.965],[-.4,.93,.19,.945],[-1.1,.92,.19,.925],[-1.7,.905,.20,.865],[-2.0,.89,.21,.815],[-2.24,.87,.23,.755],[-2.34,.85,.25,.70]],.30,.045,q?66:20,q?56:20,CP);
  sculpt(body);G.add(body,[1,1,1],[1,.5,0]);
  G.add(loft([[1.96,.72,.86,.965],[1.7,.745,.86,1.055],[1.35,.76,.86,1.22],[1.0,.765,.86,1.35],[.65,.765,.86,1.425],[.2,.765,.86,1.45],[-.25,.765,.86,1.44],[-.58,.765,.86,1.385],[-.95,.77,.86,1.22],[-1.35,.78,.86,1.0],[-1.55,.78,.86,.91]],.40,.235,q?40:12,q?40:16,CP),[1,1,1],[1,.5,1]);
  for(const x of[-.815,.815])for(const z of[1.40,-1.44]){G.cyl(.33,.33,.20,x,.33,z,[1,1,1],[0,0,2],[0,0,Math.PI/2],q?26:10)}
  if(q)for(const s of[-1,1]){const m=new THREE.SphereGeometry(1,14,10);m.scale(.115,.075,.085);m.translate(s*1.0,1.0,-.70);G.add(m,[1,1,1],[1,.5,0]);G.box(.10,.022,.05,s*.905,.955,-.70,[1,1,1],[1,.5,0]);
    const e=new THREE.TorusGeometry(.036,.007,8,20);e.scale(1.5,.8,1);e.translate(s*.56,.335,2.385);G.add(e,[1,1,1],[0,0,2])}
  {const f=new THREE.ConeGeometry(.035,.075,8);f.scale(.45,1,1.6);f.translate(0,1.475,.72);G.add(f,[1,1,1],[1,.5,0])}
  return G.build()}

const canvasTex=(w,h,fn)=>{const c=document.createElement('canvas');c.width=w;c.height=h;const x=c.getContext('2d');const t=new THREE.CanvasTexture(c);t.anisotropy=8;t.redraw=(...a)=>{fn(x,w,h,...a);t.needsUpdate=true};return t};
const FONT='Overpass,"Highway Gothic",Arial,sans-serif';
function plateTex(txt){const t=canvasTex(416,128,(x,w,h,s)=>{
  const g=x.createLinearGradient(0,0,0,h);g.addColorStop(0,'#cfd6df');g.addColorStop(.5,'#eeece4');g.addColorStop(1,'#e2ddcf');x.fillStyle=g;x.fillRect(0,0,w,h);
  x.strokeStyle='#26365e';x.lineWidth=5;x.strokeRect(5,5,w-10,h-10);x.textAlign='center';x.textBaseline='middle';x.fillStyle='#26365e';
  x.font='800 17px '+FONT;x.fillText('ROUTE 9',w/2,21);let z=66;do{x.font='800 '+z+'px '+FONT;z-=2}while(x.measureText(s).width>w-34);x.fillText(s,w/2,h/2+13);
  x.fillStyle='#777';for(const a of[30,w-30]){x.beginPath();x.arc(a,18,4,0,7);x.fill()}});t.redraw(txt);return t}

function noiseTex(){ // R fbm, GB normal; tileable
  const N=256,r=rng(77),H=new Float32Array(N*N);
  for(const[f,a]of[[4,.42],[8,.24],[16,.14],[32,.10],[64,.10],[128,.12]]){const L=Float32Array.from({length:f*f},r);
    for(let y=0;y<N;y++)for(let x=0;x<N;x++){const u=x/N*f,v=y/N*f,i=u|0,j=v|0,a1=sst(0,1,u-i),b1=sst(0,1,v-j),q=(m,n)=>L[(n%f)*f+m%f];
      H[y*N+x]+=a*lerp(lerp(q(i,j),q(i+1,j),a1),lerp(q(i,j+1),q(i+1,j+1),a1),b1)}}
  let lo=9,hi=-9;for(const v of H){lo=Math.min(lo,v);hi=Math.max(hi,v)}
  const D=new Uint8Array(N*N*4);for(let y=0;y<N;y++)for(let x=0;x<N;x++){const i=y*N+x,g=(a,b)=>H[((b+N)%N)*N+(a+N)%N];
    D[i*4]=(H[i]-lo)/(hi-lo)*255;D[i*4+1]=clamp(128+(g(x-1,y)-g(x+1,y))*1100,0,255);D[i*4+2]=clamp(128+(g(x,y-1)-g(x,y+1))*1100,0,255);D[i*4+3]=255}
  const t=new THREE.DataTexture(D,N,N);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.magFilter=THREE.LinearFilter;t.minFilter=THREE.LinearMipmapLinearFilter;t.generateMipmaps=true;t.anisotropy=8;t.needsUpdate=true;return t}


// 4 species in one atlas, each painted leaf by leaf with light from upper left
const TREES=4;
function treeTex(){const t=canvasTex(2048,1024,x=>{x.clearRect(0,0,2048,1024);x.lineCap='round';
  const cell=(i,seed,fn)=>{x.save();x.beginPath();x.rect(i*512+6,6,500,1018);x.clip();x.translate(i*512+256,1024);fn(rng(seed));x.restore()};
  const dab=(X,Y,w,h,a,c)=>{x.fillStyle=c;x.beginPath();x.ellipse(X,Y,w,h,a,0,7);x.fill()};
  const conifer=(H,W,gap)=>r=>{const lean=(r()-.5)*14;x.strokeStyle='#2b2219';for(let i=0;i<30;i++){x.lineWidth=13*(1-i/31)+1;x.beginPath();x.moveTo(lean*i/30,-H*i/30);x.lineTo(lean*(i+1)/30,-H*(i+1)/30);x.stroke()}
    for(let pass=0;pass<2;pass++)for(let y=H*.985;y>H*.09;y-=5+r()*3){const k=1-y/H,w=W*(k**.82)*(.62+.38*Math.sin(y*.11)*Math.sin(y*.047+1)+.25*r());if(r()<gap*(.4+k))continue;
      for(const s of[-1,1]){const L=w*(.55+.5*r()),dr=L*(.22+.20*r()),x0=lean*y/H;const n=Math.max(4,L/3.2|0);
        for(let i=0;i<n;i++){const u=i/n,px=x0+s*L*u,py=-y+dr*u*u*1.5-4*Math.sin(u*3);const sh=(pass?.62:.34)+.38*u+(s<0?.14:0)-.18*r();
          const G=(46+58*sh)|0;x.strokeStyle=`rgb(${G*.66|0},${G*.86|0},${G*.62|0})`;x.lineWidth=1.3+r();const l=5+9*(1-u)*r()+4;x.beginPath();x.moveTo(px,py);x.lineTo(px+s*l*.55,py+l*(.55+.5*r()));x.stroke();if(r()<.5){x.beginPath();x.moveTo(px,py);x.lineTo(px+s*l*.7,py-l*.18);x.stroke()}}}}};
  const broad=(H,W,leaf,pal)=>r=>{const tips=[];const br=(X,Y,a,l,w,d)=>{const x2=X+Math.cos(a)*l,y2=Y+Math.sin(a)*l,mx=(X+x2)/2+(r()-.5)*l*.18,my=(Y+y2)/2+(r()-.5)*l*.18;const k=44+r()*22|0;x.strokeStyle=`rgb(${k+8},${k},${k-9})`;x.lineWidth=w;x.beginPath();x.moveTo(X,Y);x.quadraticCurveTo(mx,my,x2,y2);x.stroke();
      if(d<=0||w<1){tips.push([x2,y2]);return}const n=d>4?3:2+(r()<.45);for(let i=0;i<n;i++){let na=a+(i-(n-1)/2)*(.62+r()*.25)+(r()-.5)*.34;na+=(-Math.PI/2-na)*.10;br(x2,y2,na,l*(.70+r()*.16),w*.64,d-1)}if(d<4)tips.push([x2,y2])};
    x.save();x.scale(W,H);br(0,0,-Math.PI/2+(r()-.5)*.1,205,24,6);x.restore();
    const lit=tips.map(p=>[p[0]*W,p[1]*H]);for(let pass=0;pass<3;pass++)for(const[X,Y]of lit){const n=leaf*(.5+r());for(let i=0;i<n;i++){const a=r()*6.3,q=r()**.6*(27-pass*5),lx=X+Math.cos(a)*q,ly=Y+Math.sin(a)*q*.75;if(Math.abs(lx)>244||ly<-1012)continue;const sh=.40+.22*pass-.35*Math.sin(a)*.5-.14*Math.cos(a)+.2*r();const c=pal[r()*pal.length|0];dab(lx,ly,2.1+r()*2.4,1.3+r()*1.5,r()*3,`rgb(${c[0]*sh|0},${c[1]*sh|0},${c[2]*sh|0})`)}}};
  cell(0,5,broad(.93,.86,7,[[122,96,52],[108,92,46],[92,84,46],[134,92,48]]));
  cell(1,41,conifer(985,250,.05));
  cell(2,97,broad(.98,.72,2.1,[[104,80,48],[90,72,46]]));
  cell(3,203,conifer(960,215,.16));
  });t.redraw();return t}
// one drooping bough, tip to the right; built up into whole trees below
function boughTex(){const t=canvasTex(1024,512,x=>{x.clearRect(0,0,1024,512);x.lineCap='round';for(let v=0;v<2;v++){const r=rng(31+v*8);x.save();x.beginPath();x.rect(0,v*256+3,1024,250);x.clip();x.translate(12,v*256+118);
  const twig=(X,Y,a,L,d)=>{const n=L/5|0;x.strokeStyle='#3a2f22';x.lineWidth=1+d*1.6;x.beginPath();x.moveTo(X,Y);x.lineTo(X+Math.cos(a)*L,Y+Math.sin(a)*L);x.stroke();
    for(let i=0;i<n;i++){const u=i/n,px=X+Math.cos(a)*L*u,py=Y+Math.sin(a)*L*u;for(const s of[-1,1])for(let k=0;k<2;k++){const b=a+s*(.55+.55*r()),l=(9+9*r())*(1-u*.35),g=56+70*r()+26*u|0;x.strokeStyle=`rgb(${g*.62|0},${g*.88|0},${g*.60|0})`;x.lineWidth=1.3+r()*.8;x.beginPath();x.moveTo(px,py);x.lineTo(px+Math.cos(b)*l,py+Math.sin(b)*l);x.stroke()}}};
  for(let i=0;i<46;i++){const u=i/46,X=960*u;for(const s of[-1,1]){if(r()<.10)continue;const L=(112*(1-u)**.75+16)*(.55+.6*r())*(u<.12?.35+u*5:1);twig(X,Math.sin(u*3)*4,s*(.62+.35*r()),L,1-u)}}twig(0,0,.01,985,2.2);x.restore()}});t.redraw();return t}
function pineGeo(seed){const r=rng(seed),G=new Geo(),P=[],Nn=[],Uv=[],C=[];const tri=(a,b,c)=>{for(const q of[a,b,c]){P.push(...q.p);Nn.push(...q.n);Uv.push(...q.u);C.push(q.c)}};
  const whorls=15;for(let w=0;w<whorls;w++){const h=.10+.86*(w/(whorls-1))**.93,k=1-h,R=.30*(k**.78)*(.80+.4*r())+.012,n=w<2?3:w>11?3:4+(r()<.5);const a0=r()*6.3;for(let i=0;i<n;i++){if(r()<.07)continue;const a=a0+i/n*6.283+(r()-.5)*.7,L=R*(.72+.5*r()),y=h+(r()-.5)*.03,dr=L*(.10+.35*r()+(w<4?.18:0)),v=r()<.5?0:.5,W=L*.46+.012,ca=Math.cos(a),sa=Math.sin(a),tw=(r()-.5)*.8;
      const pt=(u,s)=>{const d=L*u,yy=y+.02*Math.sin(u*2.6)-dr*u*u,o=s*W*(1-.15*u);return{p:[ca*d-sa*o,yy+o*tw*.5-Math.abs(s)*W*.20,sa*d+ca*o],n:[ca*.75+(-sa)*s*.35,.62,sa*.75+ca*s*.35],u:[u,1-(v+.25-s*.245)],c:.22+.95*u*(.75+.25*h)}};
      for(const[u0,u1]of[[0,.5],[.5,1]]){for(const[s0,s1]of[[-1,0],[0,1]]){const A=pt(u0,s0),B=pt(u1,s0),D=pt(u1,s1),E=pt(u0,s1);tri(A,B,D);tri(A,D,E)}}}}
  // leader
  for(const a of[0,1.05,2.1]){const s=.022,ca=Math.cos(a)*s,sa=Math.sin(a)*s,q=(x,y,u,v)=>({p:[ca*x,y,sa*x],n:[ca*20*x,.5,sa*20*x],u:[u,v],c:.9});tri(q(-1,.90,.62,.60),q(1,.90,.62,.90),q(0,1.02,.99,.75))}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(Nn,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(Uv,2));G.add(g,[1,1,1],[0,0,0]);for(let i=0;i<C.length;i++)for(let k=0;k<3;k++)G.c[i*3+k]=C[i];
  // trunk samples the painted stem
  const tr=new THREE.CylinderGeometry(.003,.0145,.95,6,1,true);tr.translate(0,.475,0);const uv=tr.attributes.uv;for(let i=0;i<uv.count;i++)uv.setXY(i,.02+uv.getY(i)*.5,.768+uv.getX(i)*.004);G.add(tr,[.55,.5,.45],[0,0,0]);return G}
// a dense strip of far woodland
function woodTex(){const t=canvasTex(1024,256,x=>{x.clearRect(0,0,1024,256);const r=rng(19);const blob=(X,Y,R,k)=>{for(let i=0;i<R*2.2;i++){const a=r()*6.3,q=Math.sqrt(r())*R;x.fillStyle=k;x.beginPath();x.ellipse(X+Math.cos(a)*q,Y+Math.sin(a)*q*.9,1.2+r()*2.6,1+r()*2,r()*3,0,7);x.fill()}};
  for(let pass=0;pass<3;pass++){const g=46+pass*12;for(let X=-20;X<1044;X+=13+r()*20){const h=(118+70*Math.sin(X*.0123+pass)*Math.sin(X*.031+pass*2)+r()*42)*(1-pass*.20);const kk=`rgb(${g*.86|0},${g|0},${g*.72|0})`;
     if(r()<.42){for(let y=0;y<h;y+=3){const w=(1-y/h)*(15+7*r())+1.5;x.strokeStyle=kk;x.lineWidth=2;x.beginPath();x.moveTo(X-w,256-y+3);x.lineTo(X,256-y-3);x.lineTo(X+w,256-y+3);x.stroke()}}
     else{x.fillStyle=kk;x.fillRect(X-2,256-h*.7,4,h*.7);for(let i=0;i<7;i++)blob(X+(r()-.5)*36,256-h*(.5+.45*r()),11+r()*13,kk)}}
     x.fillStyle=`rgb(${g*.86|0},${g|0},${g*.72|0})`;x.fillRect(0,256-54*(1-pass*.3),1024,60)}
  });t.wrapS=THREE.RepeatWrapping;t.redraw();return t}
// roadside grass, weeds and scrub: 4 cells
function vergeTex(){const t=canvasTex(1024,256,x=>{x.clearRect(0,0,1024,256);const r=rng(61);for(let c=0;c<4;c++){x.save();x.beginPath();x.rect(c*256+4,4,248,252);x.clip();x.translate(c*256+128,256);
  const n=c<2?520:260;for(let i=0;i<n;i++){const X=(r()+r()+r()-1.5)*150,h=(c<2?60+110*r():40+70*r())*Math.max(.15,1-Math.abs(X)/132),b=(r()-.5)*70;const k=58+r()*74|0,dry=r();x.strokeStyle=`rgb(${k*(.86+.3*dry)|0},${k*(.92+.05*dry)|0},${k*(.50+.12*dry)|0})`;x.lineWidth=1.2+r()*1.5;x.beginPath();x.moveTo(X,2);x.quadraticCurveTo(X+b*.2,-h*.6,X+b,-h);x.stroke();if(c==1&&r()<.12){x.fillStyle=`rgb(${k*1.1|0},${k*.86|0},${k*.55|0})`;x.beginPath();x.ellipse(X+b,-h,2.4,8,b*.01,0,7);x.fill()}}
  if(c>1)for(let i=0;i<1500;i++){const a=-r()*3.14,q=Math.sqrt(r())*(c==2?118:100),X=Math.cos(a)*q,Y=Math.sin(a)*q*(c==2?1.3:.95)-8;const k=38+56*r()+20*(-Y/150)|0;x.fillStyle=`rgb(${k*.80|0},${k*.92|0},${k*.58|0})`;x.beginPath();x.ellipse(X+(r()-.5)*18,Y+(r()-.5)*18,2+r()*3.2,1.5+r()*2,r()*3,0,7);x.fill()}
  x.restore()}});t.redraw();return t}

function makeWorld(){
  const W={};
  const U=W.U={};for(const k of'uS uBend uTime uFogD uLamp uHL uPX uFlash uDay uTunL uWet uLeft uYaw uV uRain uBrZ'.split(' '))U[k]={value:0};
  U.uFlip={value:1};U.uAmb={value:new THREE.Color()};U.uFog={value:new THREE.Color()};
  const tN=W.tN=noiseTex();U.tN={value:tN};
  const M=(def,extra={})=>new THREE.ShaderMaterial({vertexShader:UV,fragmentShader:UF,uniforms:{...U,...extra},defines:def,side:THREE.DoubleSide});
  const sc=W.scene=new THREE.Scene();
  const add=(g,m,p=sc)=>{const o=new THREE.Mesh(g,m);o.frustumCulled=false;p.add(o);return o};
  // sky
  const sky=add(new THREE.SphereGeometry(1,32,20),new THREE.ShaderMaterial({vertexShader:SKYV,fragmentShader:SKYF,uniforms:{...U},side:THREE.DoubleSide,depthWrite:false,depthTest:false}));sky.renderOrder=-10;
  // ground
  {const zs=[];for(let i=0;i<=40;i++)zs.push(100-i*2.5);for(let i=1;i<=130;i++)zs.push(-560*(i/130)**1.9);
   const p=[],ix=[];zs.forEach((z,i)=>{p.push(-160,0,z,160,0,z);if(i){const a=i*2-2;ix.push(a,a+1,a+2,a+1,a+3,a+2)}});
   const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setIndex(ix);
   W.roadU={tR:{value:null},tRB:{value:null},tRC:{value:null},uRes:{value:new THREE.Vector2()},uRefl:{value:1}};
   W.road=add(g,new THREE.ShaderMaterial({vertexShader:RV,fragmentShader:RF,uniforms:{...U,...W.roadU},side:THREE.DoubleSide}))}
  // guard rails (W-beam) + concrete barrier, tessellated so they follow the bend
  {const G=new Geo(),z0=90,z1=-560,W1=[[.0,.74],[.035,.725],[.055,.70],[.055,.665],[.0,.63],[.0,.60],[.055,.565],[.055,.53],[.035,.505],[.0,.49]];
   {const Q=new Geo();for(const[x,s]of[[7.28,-1],[-23.4,1]])Q.strip(W1.map(q=>[x+s*q[0],q[1]]),z0,z1,260,[.20,.205,.21],[.45,.28,0]);add(Q.build(),M({NOTUN:1}))}
   G.strip([[-7.42,0],[-7.45,.08],[-7.62,.33],[-7.70,.84],[-7.72,.86],[-7.88,.86],[-7.90,.84],[-7.98,.33],[-8.15,.08],[-8.18,0]],z0,z1,260,[.105,.102,.095],[.08,.035,0]);
   add(G.build(),M({}))}
  const inst=(G,list,P,def={},ex={})=>add(G.build(list),M({INST:1,...def},{uP:{value:P},...ex}));
  {const G=new Geo();G.box(.09,.78,.13,7.38,.36,0,[.17,.17,.175],[.3,.15,0]);G.box(.12,.30,.15,7.33,.615,0,[.11,.085,.06]);G.box(.012,.035,.035,7.215,.615,0,[.09,.09,.09],[.6,.3,0]);
   inst(G,Array.from({length:180},(_,i)=>[0,i*3,1,0]),540);
   {const B=new Geo();B.strip([[7.277,.745],[7.241,.727],[7.219,.70],[7.219,.665],[7.274,.63],[7.274,.60],[7.219,.565],[7.219,.53],[7.241,.505],[7.277,.485]],-.17,.17,1,[.17,.175,.18],[.45,.28,0]);for(const z of[-.12,-.04,.04,.12])for(const y of[.685,.548])B.box(.014,.026,.026,7.214,y,z,[.07,.07,.07],[.6,.3,0]);inst(B,Array.from({length:135},(_,i)=>[0,i*4+1.4,1,0]),540)}
   const H=new Geo();H.box(.015,.07,.075,7.20,.79,0,[.62,.50,.22],[0,0,.18]);H.box(.02,.06,.075,-7.66,.90,0,[.62,.36,.06],[0,0,.15]);H.box(.04,.05,.09,7.215,.735,0,[.1,.1,.1]);
   inst(H,Array.from({length:30},(_,i)=>[0,i*18,1,0]),540);
   // barrier joints
   const J=new Geo();J.strip([[-7.442,.08],[-7.612,.33],[-7.692,.84]],-.006,.006,1,[.030,.030,.030],[0,0,0]);inst(J,Array.from({length:90},(_,i)=>[0,i*6,1,0]),540)}
  // lamp posts
  {const G=new Geo(),c=[.13,.135,.14];G.cyl(.065,.115,8.3,8.35,4.15,0,c,[.4,.3,0],null,10);
   {const cv=new THREE.QuadraticBezierCurve3(new THREE.Vector3(8.35,8.25,0),new THREE.Vector3(8.2,8.95,0),new THREE.Vector3(5.1,8.93,0));G.add(new THREE.TubeGeometry(cv,14,.045,7),c,[.4,.3,0])}
   {const h=new THREE.SphereGeometry(1,14,8,0,6.29,0,1.75);h.scale(.42,.13,.17);h.translate(4.85,8.86,0);G.add(h,[.18,.185,.19],[.4,.3,0]);const l=new THREE.CircleGeometry(1,14);l.rotateX(Math.PI/2);l.scale(.27,1,.11);l.translate(4.82,8.835,0);G.add(l,[.5,.45,.35],[0,0,0])}
   G.cyl(.17,.19,.5,8.35,.25,0,c,[.3,.2,0]);G.box(.13,.42,.05,8.35,.95,.10,[.05,.05,.05]);
   inst(G,Array.from({length:12},(_,i)=>[0,i*LAMP,1,0]),540)}
  // woodland: near trees, verge growth, and a far wall of trees
  {const r=rng(11),quad=(n,k,ang)=>{const G=new Geo();for(const a of ang){const g=new THREE.PlaneGeometry(1,1);g.translate(0,.5,0);g.rotateY(a);const uv=g.attributes.uv;for(let i=0;i<uv.count;i++)uv.setX(i,(k+.012+uv.getX(i)*.976)/n);G.add(g,[1,1,1],[0,0,0])}return G};
   const mt=(tex,n)=>{const m=M({MAP:1,TREE:n},{map:{value:tex},uEm:{value:0}});m.alphaToCoverage=true;return m};
   const inst2=(G,list,P,m)=>{const m2=m.clone();m2.alphaToCoverage=true;m2.uniforms={...m.uniforms,uP:{value:P}};m2.defines={...m.defines,INST:1};return add(G.build(list),m2)};
   const tm=mt(treeTex(),4),vm=mt(vergeTex(),4),wm=mt(woodTex(),1);const bm=mt(boughTex(),1);bm.defines={...bm.defines,SOLID:1};
   const cnt=[105,150,75,140];for(let k=0;k<4;k++){const L=[];for(let i=0;i<cnt[k];i++){const R=r()<.58,far=r()**1.35*34,sz=(k==1?13:k==3?11:k==0?11.5:10.5)*(.66+.7*r());L.push([R?12.6+far:-27.5-far,r()*540,sz,r()*3.1])}
     if(k%2){const nr=L.slice().sort((a,b)=>Math.abs(a[0])-Math.abs(b[0]));for(let q=0;q<2;q++){const o=inst2(pineGeo(7+k*13+q*5),nr.filter((_,i)=>i%2==q),540,bm);if(q)(W.thin=W.thin||[]).push(o)}continue}
     const G=quad(4,k,[0,1.05,2.1]);for(let i=0;i<G.p.length;i+=3){G.p[i]*=.5;G.p[i+2]*=.5}inst2(G,L,540,tm)}
   for(let k=0;k<4;k++){const L=[];for(let i=0;i<(k<2?430:85);i++){const R=r()<.62;const d=k<2?r()**2.2*8+(r()<.3?-.25:0):1.5+r()*9;L.push([R?8.75+d:-24.4-d,r()*360,k<2?.28+r()**1.6*.95:1.0+r()*1.5,r()*3])}inst2(quad(4,k,[0,1.05,2.1]),L,360,vm)}
   {const G=new Geo();for(const sx of[1,-1]){const g=new THREE.PlaneGeometry(52,13);g.translate(sx*(sx>0?64:73),6.2,0);const uv=g.attributes.uv;for(let i=0;i<uv.count;i++)uv.setX(i,uv.getX(i)+(sx>0?0:.37));G.add(g,[.8,.8,.8],[0,0,0])}inst2(G,Array.from({length:30},(_,i)=>[(r()-.5)*14,i*18,1,0]),540,wm)}}
  // tunnel
  {const g=W.tun=new THREE.Group();sc.add(g);const G=new Geo(),len=TUN_A+TUN_B;
   const p=[],ix=[],pr=[[-7.4,0],[-7.5,1.2],[-7.4,2.4]];for(let i=0;i<=18;i++){const a=Math.PI-i/18*Math.PI;pr.push([Math.cos(a)*7.4,2.4+Math.sin(a)*4.2])}pr.push([7.5,1.2],[7.4,0]);const n=pr.length;
   for(let i=0;i<=60;i++)for(const q of pr)p.push(q[0],q[1],-i/60*len);
   for(let i=0;i<60;i++)for(let j=0;j<n-1;j++){const a=i*n+j,b=a+n;ix.push(a,b,a+1,b,b+1,a+1)}
   const t=new THREE.BufferGeometry();t.setAttribute('position',new THREE.Float32BufferAttribute(p,3));t.setIndex(ix);t.computeVertexNormals();G.add(t,[.17,.168,.155],[.35,.10,0]);
   for(const s of[-1,1]){G.strip([[s*7.35,.02],[s*6.75,.20],[s*6.75,.22],[s*7.4,.23]],0,-len,60,[.13,.128,.12],[.1,.05,0]);G.strip([[s*7.33,3.0],[s*7.16,3.0],[s*7.16,3.09],[s*7.33,3.09]],0,-len,60,[.05,.05,.055],[.3,.2,0]);G.strip([[s*7.37,.95],[s*7.35,1.0],[s*7.35,2.35],[s*7.34,2.40]],0,-len,60,[.33,.33,.31],[.75,.30,0])}
   for(const x of[-7.32,7.32])G.box(.03,.09,len,x,2.44,-len/2,[.45,.30,.03],[.4,.2,0],60);
   for(let z=4;z<len;z+=4)for(const s of[-1,1])G.box(.012,1.35,.03,s*7.345,1.67,-z,[.02,.02,.02]);
   for(let z=20;z<len;z+=50){G.box(.05,2.1,.95,7.33,1.27,-z,[.030,.055,.042],[.3,.2,0]);G.box(.03,.9,.04,7.29,1.2,-z-.34,[.2,.2,.2],[.8,.4,0]);G.box(.04,.34,.66,7.31,2.66,-z,[.02,.02,.02])}
   for(let z=6;z<len;z+=6)for(const x of[-2.4,2.4])G.box(.34,.12,2.9,x,6.0,-z,[.07,.07,.07]);G.box(.22,.05,len,0,6.36,-len/2,[.09,.09,.09],[.3,.15,0],60);G.box(.06,.06,len,-1.1,6.30,-len/2,[.10,.10,.10],[.3,.15,0],60)
   add(G.build(),M({}),g);
   {const t=canvasTex(256,128,(x,w,h)=>{x.fillStyle='#0a7a3c';x.fillRect(0,0,w,h);x.strokeStyle=x.fillStyle='#eafff0';x.lineCap='round';x.lineJoin='round';x.beginPath();x.arc(82,26,12,0,7);x.fill();x.lineWidth=13;const P=a=>{x.beginPath();a.forEach((q,i)=>i?x.lineTo(...q):x.moveTo(...q));x.stroke()};P([[78,46],[66,74]]);x.lineWidth=9;P([[78,46],[98,58],[112,50]]);P([[76,46],[56,50],[48,66]]);P([[66,74],[86,88],[80,112]]);P([[66,74],[52,92],[30,94]]);x.lineWidth=11;P([[150,64],[222,64]]);P([[198,40],[224,64],[198,88]])});t.redraw();const E=new Geo();for(let z=20;z<len;z+=50){const g=new THREE.PlaneGeometry(.60,.29);g.rotateY(-Math.PI/2);g.translate(7.285,2.66,-z);E.add(g,[1,1,1],[0,0,0]);const f=new THREE.PlaneGeometry(.60,.29);f.translate(6.98,2.66,-z);E.add(f,[1,1,1],[0,0,0])}add(E.build(),M({MAP:1},{map:{value:t},uEm:{value:.9}}),g)}
   const L=new Geo();for(let z=6;z<len;z+=6)for(const x of[-2.4,2.4])L.box(.20,.03,2.5,x,5.93,-z,[1,.84,.60],[0,0,2.6]);
   W.tunLight=M({});W.tunL=add(L.build(),W.tunLight,g);
   const sh=new THREE.Shape([[-34,0],[40,0],[40,9.5],[-34,9.5]].map(a=>new THREE.Vector2(...a)));
   const hole=cx=>{const h=new THREE.Path();h.moveTo(cx-7.4,0);h.lineTo(cx-7.4,2.4);for(let i=1;i<=18;i++){const a=Math.PI-i/18*Math.PI;h.lineTo(cx+Math.cos(a)*7.4,2.4+Math.sin(a)*4.2)}h.lineTo(cx+7.4,0);return h};sh.holes.push(hole(0),hole(-16));
   for(const z of[.05,-len-.05]){const P=new Geo();P.add(new THREE.ShapeGeometry(sh),[.115,.112,.10],[.08,.05,0]);P.box(74,.42,.9,3,9.6,0,[.10,.098,.09]);for(let x=-33;x<40;x+=3)P.box(.05,9.5,.03,x,4.75,z>0?.02:-.02,[.05,.05,.045]);for(const cx of[0,-16]){const h=new THREE.TorusGeometry(7.55,.22,8,30,Math.PI);h.scale(1,.565,1);h.translate(cx,2.4,0);P.add(h,[.15,.147,.135],[.1,.05,0])}P.box(15.4,7,.05,-16,3.5,z>0?-1.5:1.5,[0,0,0],[0,0,0]);const m=add(P.build(),M({}),g);m.position.z=z}}
  // overpass: a moment of dry road
  {const g=W.brg=new THREE.Group();sc.add(g);const G=new Geo(),c=[.12,.118,.108];G.box(70,1.1,9,-2,6.6,0,c,[.08,.04,0]);for(const z of[-4.6,4.6]){G.box(70,.95,.22,-2,7.55,z,[.14,.137,.125],[.08,.04,0]);for(let x=-36;x<34;x+=2.4)G.box(.04,.7,.05,x,8.35,z,[.10,.10,.10]);G.box(70,.05,.05,-2,8.7,z,[.10,.10,.10])}
   for(let i=-3;i<=3;i++)G.box(70,.55,.5,-2,5.85,i*1.35,[.085,.083,.075],[.08,.04,0]);for(const x of[-8,9.6,-25.2])for(const z of[-3,0,3])G.cyl(.42,.42,6.1,x,3.0,z,c,[.08,.04,0],null,16);for(const x of[-8,9.6,-25.2])G.box(1.1,.7,8,x,5.45,0,c);
   for(const s of[1,-1]){const e=new THREE.ExtrudeGeometry(new THREE.Shape([[11.5,0],[22.5,6.2],[60,6.2],[60,0]].map(a=>new THREE.Vector2(...a))),{depth:26,bevelEnabled:false});e.translate(0,0,-13);const pp=e.attributes.position;for(let i=0;i<pp.count;i++)if(Math.abs(pp.getZ(i))>12&&pp.getY(i)>1){pp.setY(i,pp.getY(i)*.25);pp.setX(i,pp.getX(i)+6)}e.computeVertexNormals();if(s<0){e.scale(-1,1,1);e.translate(-15.6,0,0)}G.add(e,[.022,.023,.012],[0,0,0])}add(G.build(),M({}),g)}
  // small signs on posts: [s, kind]
  W.signs=[];{const mk=(w,h,cw,ch,dr)=>{const g=new THREE.Group();sc.add(g);const t=canvasTex(cw,ch,dr);t.redraw();const P=new Geo();P.box(.06,2.6,.05,0,1.3,-.03,[.16,.16,.165],[.4,.25,0]);add(P.build(),M({}),g);const Q=new Geo();Q.add(new THREE.PlaneGeometry(w,h),[.55,.55,.55],[.1,.05,0]);const m=add(Q.build(),M({MAP:1},{map:{value:t},uEm:{value:.10}}),g);m.position.set(0,2.6,.02);return g};
   const F='Overpass,Arial,sans-serif',rr=(x,w,h,bg,fg)=>{x.fillStyle=bg;x.fillRect(0,0,w,h);x.strokeStyle=fg;x.lineWidth=7;x.beginPath();x.roundRect(9,9,w-18,h-18,16);x.stroke();x.fillStyle=fg;x.textAlign='center';x.textBaseline='middle'};
   const lim=mk(.78,.98,200,250,(x,w,h)=>{rr(x,w,h,'#d9d8d2','#141414');x.font='800 40px '+F;x.fillText('SPEED',w/2,50);x.fillText('LIMIT',w/2,92);x.font='800 112px '+F;x.fillText('65',w/2,178)});
   const nine=mk(.80,.80,220,220,(x,w,h)=>{x.fillStyle='#0c0c0c';x.fillRect(0,0,w,h);x.fillStyle='#dcdbd5';x.beginPath();x.ellipse(110,110,96,88,0,0,7);x.fill();x.fillStyle='#111';x.textAlign='center';x.textBaseline='middle';x.font='800 150px '+F;x.fillText('9',110,122)});
   const mile=mk(.36,.86,100,240,(x,w,h)=>{rr(x,w,h,'#0d5a3c','#e9e9e2');x.font='600 30px '+F;x.fillText('MILE',w/2,44);x.font='800 84px '+F;x.fillText('9',w/2,110);x.fillText('9',w/2,190)});
   const deer=mk(.95,.95,240,240,(x,w,h)=>{x.fillStyle='#0a0a0a';x.fillRect(0,0,w,h);x.fillStyle='#c99a12';x.beginPath();x.moveTo(120,6);x.lineTo(234,120);x.lineTo(120,234);x.lineTo(6,120);x.fill();x.strokeStyle='#111';x.lineWidth=6;x.beginPath();x.moveTo(120,20);x.lineTo(220,120);x.lineTo(120,220);x.lineTo(20,120);x.closePath();x.stroke();x.fillStyle='#111';x.font='800 27px '+F;x.textAlign='center';x.fillText('ROAD',120,96);x.fillText('SLICK',120,128);x.fillText('WHEN WET',120,160)});
   for(const[s,g]of[[95,lim],[275,deer],[560,mile],[935,nine]])W.signs.push({s,g})}
  // gantry sign
  {const g=W.gan=new THREE.Group();sc.add(g);const G=new Geo(),c=[.22,.22,.23];for(const x of[-7.75,8.6])G.cyl(.14,.17,7.2,x,3.6,0,c,[.4,.3,0]);for(const y of[6.3,7.1])G.box(16.4,.12,.12,.4,y,0,c,[.4,.3,0]);for(let i=0;i<14;i++){G.box(.06,.95,.06,-7+i*1.15,6.7,0,c)}G.box(8.9,3.3,.06,.8,6.75,.18,[.05,.05,.05]);add(G.build(),M({}),g);
   W.sign=canvasTex(1024,372,(x,w,h,a,b,warn)=>{x.fillStyle=warn?'#101010':'#0b6240';x.fillRect(0,0,w,h);x.strokeStyle=warn?'#e8a020':'#f2f2ea';x.lineWidth=9;x.beginPath();x.roundRect(14,14,w-28,h-28,30);x.stroke();x.fillStyle=warn?'#ffb52e':'#f5f5ee';x.textAlign='center';x.textBaseline='middle';const put=(s,y,z)=>{do{x.font='800 '+z+'px '+FONT;z-=3}while(x.measureText(s).width>w-90);x.fillText(s,w/2,y)};if(b){put(a,h*.34,118);put(b,h*.71,118)}else put(a,h*.53,150)});
   const Q=new Geo();Q.add(new THREE.PlaneGeometry(8.7,3.16),[.7,.7,.7],[.1,.05,0]);const m=add(Q.build(),M({MAP:1},{map:{value:W.sign},uEm:{value:.42}}),g);m.position.set(.8,6.75,.24)}
  // cars
  const cg=carGeo(1),cl=carGeo(0),pg=new Geo().add(new THREE.PlaneGeometry(.46,.142),[.20,.20,.20],[.2,.03,0]).build();
  W.cars=[];const shG=new THREE.PlaneGeometry(3.0,6.6);shG.rotateX(-Math.PI/2);const shM=new THREE.ShaderMaterial({uniforms:{...U},vertexShader:COMMON+`varying vec2 vU;void main(){vU=uv*2.-1.;vec3 w=(modelMatrix*vec4(position,1.)).xyz;w.x+=uBend*w.z*w.z;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);if(uFlip<0.)gl_Position=vec4(9.);}`,fragmentShader:`precision highp float;varying vec2 vU;void main(){vec2 d=max(abs(vU)-vec2(.46,.62),0.)/vec2(.54,.38);float a=1.-.80*pow(clamp(1.-length(d),0.,1.),1.6);gl_FragColor=vec4(vec3(a),1.);}`,blending:THREE.CustomBlending,blendSrc:THREE.DstColorFactor,blendDst:THREE.ZeroFactor,depthWrite:false,transparent:true});
  W.newCar=()=>{const g=new THREE.Group();sc.add(g);{const s=add(shG,shM,g);s.position.y=.012;s.renderOrder=1}const u={uPaint:{value:new THREE.Color(.1,.1,.1)},uTail:{value:1},uHead:{value:1},uBlink:{value:0},uBrk:{value:0}};
    const bd=add(cg,M({CAR:1},u),g);const pu={map:{value:null},uEm:{value:.85}};const pl=add(pg,M({MAP:1},pu),g);pl.position.set(0,.655,2.352);pl.rotation.x=-.03;g.visible=false;
    const c={g,u,pu,on:1,lod:f=>{bd.geometry=f?cl:cg}};W.cars.push(c);return c};
  // truck, road works
  {const G=new Geo(),w=[.24,.245,.25];G.box(2.5,2.75,9.5,0,2.55,-4.2,w,[.3,.1,0]);G.box(2.52,.12,9.5,0,1.2,-4.2,[.1,.1,.1]);G.box(.04,2.6,.03,0,2.55,.57,[.12,.12,.12]);for(const x of[-.18,.18])G.box(.05,2.6,.05,x,2.55,.6,[.5,.5,.5],[.5,.4,0]);
   for(const s of[-1,1]){for(let z=.4;z>-9;z-=.61)G.box(.012,2.62,.035,s*1.253,2.56,z,[.17,.172,.175],[.3,.1,0]);G.box(.03,.10,9.5,s*1.25,1.27,-4.2,[.11,.11,.115],[.4,.2,0]);G.box(.03,.10,9.5,s*1.25,3.90,-4.2,[.15,.15,.155],[.4,.2,0]);for(let i=0;i<14;i++)G.box(.012,.05,.30,s*1.268,1.27,.3-i*.68,i%2?[.5,.5,.48]:[.45,.012,.012],[.2,.1,.05]);for(const z of[.35,-4.2,-8.8])G.box(.02,.05,.10,s*1.27,3.92,z,[.9,.36,.03],[0,0,.9]);G.box(.03,.55,.9,s*.86,.45,.02,[.012,.012,.012]);G.box(.05,.45,3.4,s*1.12,.82,-4.6,[.14,.14,.145],[.3,.15,0])}G.box(2.2,.18,9.2,0,1.05,-4.2,[.03,.03,.03]);
   G.box(2.4,.16,.1,0,.62,.5,[.16,.16,.16]);for(let i=0;i<8;i++)G.box(.3,.1,.02,-1.05+i*.3,.62,.56,i%2?[.5,.5,.48]:[.5,.015,.015],[.2,.1,.10]);
   for(const x of[-.85,.85])for(const z of[-.9,-2.1])G.cyl(.5,.5,.55,x,.5,z,[.012,.012,.012],[.1,.05,0],[0,0,Math.PI/2],18);
   {const R=[.085,.012,.014],K=[.012,.012,.013],m=[.8,.4,0];G.box(2.3,1.35,2.1,0,1.35,-10.4,R,m);G.box(2.24,1.25,1.7,0,2.55,-10.15,R,m);{const f=new THREE.BoxGeometry(2.1,.75,1.5);f.rotateX(.28);f.translate(0,3.35,-9.9);G.add(f,R,m)}
     G.box(2.0,.85,.05,0,2.62,-11.02,[.004,.005,.006],[1,.6,0]);G.box(.05,.85,.06,0,2.62,-11.04,K);G.box(1.25,.85,.05,0,1.42,-11.47,K,[.5,.3,0]);for(let i=0;i<7;i++)G.box(1.15,.025,.03,0,1.08+i*.115,-11.50,[.30,.30,.31],[.8,.6,0]);G.box(2.35,.36,.3,0,.62,-11.45,[.22,.22,.23],[.7,.5,0]);
     for(const s of[-1,1]){G.box(.34,.20,.04,s*.86,1.02,-11.47,[.25,.25,.26],[.9,.6,0]);G.box(.21,.42,.07,s*1.42,2.62,-10.95,K,[.5,.25,0]);G.box(.17,.37,.01,s*1.42,2.62,-10.91,[.02,.022,.025],[1,.8,0]);for(const y of[2.46,2.78])G.box(.30,.025,.025,s*1.27,y,-10.95,K,[.4,.2,0]);G.box(.03,.8,.95,s*1.14,2.6,-10.2,[.004,.005,.006],[1,.6,0]);G.cyl(.075,.075,2.6,s*1.05,3.0,-9.1,[.28,.28,.29],[.9,.6,0],null,10);for(const z of[-10.7,-9.0])G.cyl(.5,.5,.4,s*.95,.5,z,[.012,.012,.012],[.1,.05,0],[0,0,Math.PI/2],18)}for(let i=-2;i<3;i++)G.box(.10,.05,.05,i*.42,3.78,-10.5,[.9,.42,.05],[0,0,.7])}W.truckG=G.build();W.truckM=M({})}
  W.newTruck=()=>{const m=add(W.truckG,W.truckM);m.visible=false;return m};
  {const G=new Geo(),O=[.62,.125,.012],Wt=[.60,.60,.57],K=[.03,.03,.03];for(const[x,z]of[[-1.35,13],[-.85,10],[-.35,7.2],[.15,4.8],[.65,2.9],[1.2,1.4]]){G.cyl(.32,.35,.09,x,.05,z,[.015,.015,.015]);[[.2,O],[.38,Wt],[.56,O],[.74,Wt],[.90,O]].forEach(([y,c],i)=>G.cyl(.268-i*.011,.278-i*.011,.18,x,y,z,c,[.2,.12,c==Wt?.06:.02],null,20));G.cyl(.15,.215,.05,x,1.01,z,O,[.2,.1,.02],null,18);G.box(.16,.05,.03,x,1.06,z,O)}
   G.box(2.45,1.22,.08,0,2.15,0,[.008,.008,.008],[.3,.1,0]);for(const y of[1.52,2.78])G.box(2.5,.045,.10,0,y,0,[.10,.10,.10],[.4,.2,0]);for(const x of[-1.24,1.24])G.box(.045,1.3,.10,x,2.15,0,[.10,.10,.10],[.4,.2,0]);
   for(const x of[-.55,.55])G.box(.08,1.7,.08,x,1.05,-.12,[.30,.13,.02],[.4,.2,0]);G.box(1.5,.10,2.3,0,.52,-.7,[.30,.13,.02],[.4,.2,0]);G.box(.9,.42,.8,0,.78,-.95,[.26,.11,.018],[.4,.2,0]);G.box(.07,.07,1.6,0,.50,-2.5,[.2,.09,.015],[.4,.2,0]);
   for(const x of[-.88,.88]){G.cyl(.31,.31,.17,x,.31,-.75,[.012,.012,.012],[.1,.05,0],[0,0,Math.PI/2],20);G.cyl(.15,.15,.18,x,.31,-.75,[.12,.12,.125],[.5,.2,0],[0,0,Math.PI/2],14);G.box(.24,.04,.85,x,.68,-.75,[.24,.10,.016],[.4,.2,0])}for(const x of[-.7,.7])for(const z of[.35,-1.7])G.box(.05,.5,.05,x,.26,z,K);W.workG=G.build();W.workM=M({})}
  W.newWork=()=>{const m=add(W.workG,W.workM);m.visible=false;return m};
  // glow sprites
  {const N=420,g=new THREE.BufferGeometry();W.gl={N,n:0,p:new Float32Array(N*3),c:new Float32Array(N*4),s:new Float32Array(N)};
   g.setAttribute('position',new THREE.BufferAttribute(W.gl.p,3).setUsage(35048));g.setAttribute('pc',new THREE.BufferAttribute(W.gl.c,4).setUsage(35048));g.setAttribute('ps',new THREE.BufferAttribute(W.gl.s,1).setUsage(35048));
   W.glU={uH:{value:800}};const o=new THREE.Points(g,new THREE.ShaderMaterial({vertexShader:PV,fragmentShader:PF,uniforms:{...U,...W.glU},blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneFactor,depthWrite:false,transparent:true}));o.frustumCulled=false;o.renderOrder=5;sc.add(o);
   W.glow=(x,y,z,r,gg,b,size,core=1)=>{const G=W.gl;if(G.n>=N)return;const i=G.n++;G.p.set([x,y,z],i*3);G.c.set([r,gg,b,core],i*4);G.s[i]=size};
   W.glowEnd=()=>{g.setDrawRange(0,W.gl.n);for(const k of['position','pc','ps'])g.attributes[k].needsUpdate=true}}
  // rain streaks
  {const N=4600,r=rng(3),a=[];for(let i=0;i<N;i++){const s=[r(),r(),r()];a.push(...s,0,...s,.5,...s,.5,...s,1)}const g=new THREE.BufferGeometry();g.setAttribute('seed',new THREE.Float32BufferAttribute(a,4));g.setAttribute('position',new THREE.Float32BufferAttribute(new Float32Array(N*12),3));
   const o=W.rain=new THREE.LineSegments(g,new THREE.ShaderMaterial({vertexShader:RNV,fragmentShader:RNF,uniforms:{...U},blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneFactor,depthWrite:false,transparent:true}));o.frustumCulled=false;o.renderOrder=6;sc.add(o)}
  return W}

// Cockpit, in eye space. Near-black: what you see is edges and dials.
function makeCockpit(tN){
  const K={scene:new THREE.Scene()},S=K.scene;
  const u=K.u={};for(const k of'uLs uLp uT uDayI uFl uMx uTailR'.split(' '))u[k]={value:0};u.tN={value:tN};
  const M=(mode,map)=>new THREE.ShaderMaterial({vertexShader:IV,fragmentShader:IFR,uniforms:{...u,uMode:{value:mode},map:{value:map||null}},side:THREE.DoubleSide});
  const mesh=(g,m,p=S)=>{const o=new THREE.Mesh(g,m);o.frustumCulled=false;p.add(o);return o};
  const mt=M(0),blk=[.030,.030,.032],soft=[.034,.033,.033];
  // sweep a (y,z) profile across x; f(x,j,[y,z]) bends it
  const sweep=(G,pr,x0,x1,nx,col,mat,f)=>{const p=[],ix=[],n=pr.length;for(let i=0;i<=nx;i++){const x=x0+(x1-x0)*i/nx;pr.forEach((q,j)=>{const[a,b]=f?f(x,j,q):q;p.push(x,a,b)})}
    for(let i=0;i<nx;i++)for(let j=0;j<n-1;j++){const a=i*n+j,b=a+n;ix.push(a,b,a+1,b,b+1,a+1)}const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setIndex(ix);g.computeVertexNormals();G.add(g,col,mat)};
  const smooth=(pr,n)=>{const c=new THREE.CatmullRomCurve3(pr.map(q=>new THREE.Vector3(0,q[0],q[1])));return c.getPoints(n).map(v=>[v.y,v.z])};
  {const G=new Geo();
   // dash top rolling over to a stitched knee roll
   sweep(G,smooth([[-.275,-1.35],[-.246,-1.05],[-.236,-.82],[-.238,-.70],[-.248,-.63],[-.270,-.592],[-.296,-.580]],40),-1.05,1.35,120,soft,[.18,.10,0],(x,j,[y,z])=>{const h=Math.exp(-((x/.175)**10))*sst(-.84,-.68,z);return[y-.020*x*x-.075*h,z-.09*h]});
   sweep(G,smooth([[-.292,-.578],[-.302,-.592],[-.345,-.590],[-.372,-.555],[-.42,-.52],[-.56,-.47],[-.8,-.40]],36),-1.05,1.35,120,blk,[.15,.07,0],(x,j,[y,z])=>{const h=Math.exp(-((x/.175)**10))*sst(-.42,-.30,y);return[y-.020*x*x-.035*h,z-.075*h]});
   G.strip([[0,0]],0,0,1,blk,[0,0,0]);
   // brightwork line
   for(const[a,b]of[[-1.05,-.185],[.185,1.35]])sweep(G,[[-.302,-.572],[-.3045,-.570],[-.307,-.572]],a,b,40,[.13,.125,.12],[.8,.4,0],(x,j,[y,z])=>[y-.020*x*x,z]);
   // binnacle cowl
   {const p=[],ix=[],nu=48,nv=8;for(let i=0;i<=nu;i++){const t=i/nu*2-1,x=t*.176;const top=-.176-.085*Math.abs(t)**5-.010*t*t;for(let j=0;j<=nv;j++){const v=j/nv,z=-.560-.17*v;p.push(x*(1+.05*Math.sin(v*3)),top+.010*Math.sin(v*2.6)-.035*v*v,z)}}
    for(let i=0;i<nu;i++)for(let j=0;j<nv;j++){const a=i*(nv+1)+j,b=a+nv+1;ix.push(a,b,a+1,b,b+1,a+1)}const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setIndex(ix);g.computeVertexNormals();G.add(g,soft,[.18,.10,0]);
    const c=new THREE.CatmullRomCurve3(Array.from({length:49},(_,i)=>{const t=i/24-1;return new THREE.Vector3(t*.176,-.176-.085*Math.abs(t)**5-.010*t*t,-.560)}));G.add(new THREE.TubeGeometry(c,80,.0055,8),soft,[.25,.16,0])}
   // vents
   for(const x of[-.40,.335,.63]){const y=-.335-.02*x*x;G.box(.15,.046,.03,x,y,-.585,[.004,.004,.004]);for(let i=0;i<4;i++)G.box(.146,.0028,.022,x,y-.016+i*.0107,-.566,blk,[.5,.22,0]);G.box(.004,.044,.018,x+.02,y,-.558,blk,[.5,.25,0])}
   // stalks
   for(const s of[-1,1]){const c=new THREE.CylinderGeometry(.0065,.0085,.13,10);c.rotateZ(Math.PI/2+s*.16);c.translate(s*.105,-.300,-.515);G.add(c,blk,[.4,.22,0])}
   // pillars and headlining
   const tube=(a,b,c,w,d)=>{const cv=new THREE.QuadraticBezierCurve3(new THREE.Vector3(...a),new THREE.Vector3(...b),new THREE.Vector3(...c)),n=16,p=[],ix=[];for(let i=0;i<=n;i++){const q=cv.getPoint(i/n);for(let j=0;j<=10;j++){const t=j/10*6.283;p.push(q.x+Math.cos(t)*w,q.y+Math.sin(t)*d*.3,q.z+Math.sin(t)*d)}}for(let i=0;i<n;i++)for(let j=0;j<10;j++){const e=i*11+j,f=e+11;ix.push(e,f,e+1,f,f+1,e+1)}const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setIndex(ix);g.computeVertexNormals();G.add(g,[.036,.034,.032],[.05,.03,0])};
   tube([-.84,-.46,-1.20],[-.70,.18,-.86],[-.50,.52,-.42],.036,.05);tube([1.46,-.46,-1.20],[1.32,.18,-.86],[1.12,.52,-.42],.036,.05);
   sweep(G,smooth([[.562,-.600],[.549,-.575],[.549,-.545],[.565,-.50],[.58,-.30],[.59,.1]],20),-1.1,1.5,50,[.034,.032,.030],[.04,.02,0],(x,j,[y,z])=>[y-.05*(x-.3)**2,z+.05*(x-.3)**2]);
   mesh(G.build(),mt)}
  // steering wheel
  {const w=K.wheel=new THREE.Group();w.position.set(0,-.322,-.470);w.rotation.x=-.40;S.add(w);const r=K.rim=new THREE.Group();w.add(r);const G=new Geo();
   {const g=new THREE.TorusGeometry(.186,.0142,20,110),p=g.attributes.position;for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i),a=Math.atan2(y,x),R=Math.hypot(x,y);let k=1;const gr=Math.exp(-(((Math.abs(a-Math.PI/2)-1.05)/.22)**2))*.16;const d=R-.186;p.setX(i,Math.cos(a)*(.186+d*(1+gr)));p.setY(i,Math.sin(a)*(.186+d*(1+gr))*(y<-.12?1-.06*sst(-.12,-.186,y):1));p.setZ(i,p.getZ(i)*(1+gr))}g.computeVertexNormals();G.add(g,[.030,.029,.029],[.26,.20,0])}
   {const s=new THREE.Shape();s.moveTo(-.058,.034);s.quadraticCurveTo(0,.050,.058,.034);s.quadraticCurveTo(.066,.0,.044,-.036);s.quadraticCurveTo(0,-.056,-.044,-.036);s.quadraticCurveTo(-.066,0,-.058,.034);const g=new THREE.ExtrudeGeometry(s,{depth:.010,bevelEnabled:true,bevelSize:.010,bevelThickness:.012,bevelSegments:6,curveSegments:20});g.computeVertexNormals();G.add(g,[.028,.028,.029],[.22,.14,0])}
   const spoke=(pts,w0,w1)=>{const a=new THREE.Vector2(...pts[0]),b=new THREE.Vector2(...pts[1]),d=b.clone().sub(a),n=new THREE.Vector2(-d.y,d.x).normalize();const s=new THREE.Shape();s.moveTo(a.x+n.x*w0,a.y+n.y*w0);s.lineTo(b.x+n.x*w1,b.y+n.y*w1);s.lineTo(b.x-n.x*w1,b.y-n.y*w1);s.lineTo(a.x-n.x*w0,a.y-n.y*w0);G.add(new THREE.ExtrudeGeometry(s,{depth:.004,bevelEnabled:true,bevelSize:.003,bevelThickness:.004,bevelSegments:3}),[.030,.030,.031],[.45,.20,0])};
   spoke([[-.05,.008],[-.179,.016]],.021,.013);spoke([[.05,.008],[.179,.016]],.021,.013);spoke([[0,-.04],[0,-.172]],.017,.024);
   for(const s of[-1,1])for(let i=0;i<3;i++)G.box(.011,.0075,.003,s*(.084+i*.017),.010,.0135,[.05,.05,.052],[.5,.25,i==1?.05:.02]);
   {const g=new THREE.TorusGeometry(.0135,.0014,8,28);g.scale(1.25,.8,1);g.translate(0,0,.0235);G.add(g,[.20,.20,.20],[.9,.7,0])}
   mesh(G.build(),mt,r)}
  // gauges: two real dials and a small trip screen
  const face=(x,cx,cy,R,n,maj,lab,red)=>{for(let i=0;i<=n;i++){const a=2.42+i/n*4.58,M=i%maj==0,hot=red&&i>=red;x.strokeStyle=hot?'#ff3a22':M?'#e9eef2':'#7c868f';x.lineWidth=M?3.4:1.6;const r0=R-(M?19:11);x.beginPath();x.moveTo(cx+Math.cos(a)*R,cy+Math.sin(a)*R);x.lineTo(cx+Math.cos(a)*r0,cy+Math.sin(a)*r0);x.stroke();if(M&&lab[i/maj]!==undefined){x.fillStyle=hot?'#ff5a42':'#dfe6ea';x.font='600 '+(R*.19|0)+'px '+FONT;x.fillText(lab[i/maj],cx+Math.cos(a)*(R-38),cy+Math.sin(a)*(R-38)+2)}}};
  const base=document.createElement('canvas');base.width=1024;base.height=400;
  K.dial=()=>{const x=base.getContext('2d');x.fillStyle='#020303';x.fillRect(0,0,1024,400);x.textAlign='center';x.textBaseline='middle';for(const cx of[192,832]){const g=x.createRadialGradient(cx,200,20,cx,200,176);g.addColorStop(0,'#0b0d10');g.addColorStop(.8,'#07080a');g.addColorStop(1,'#020303');x.fillStyle=g;x.beginPath();x.arc(cx,200,176,0,7);x.fill();x.strokeStyle='#23272b';x.lineWidth=5;x.stroke();x.strokeStyle='#0c0e10';x.lineWidth=2;x.beginPath();x.arc(cx,200,168,0,7);x.stroke()}
    face(x,192,200,160,56,8,['0','20','40','60','80','100','120','140']);face(x,832,200,160,40,5,['0','1','2','3','4','5','6','7','8'],32);x.fillStyle='#98a3ac';x.font='600 27px '+FONT;x.fillText('mph',192,300);x.fillText('x1000',832,300)};
  K.dial();
  K.gauge=canvasTex(1024,400,(x,w,h,mph,clock,rad,warn)=>{x.drawImage(base,0,0);x.textAlign='center';x.textBaseline='middle';
    const nd=(cx,f)=>{const a=2.42+clamp(f,0,1)*4.58;x.save();x.translate(cx,200);x.rotate(a);x.shadowColor='#ff3a18';x.shadowBlur=10;x.fillStyle='#ff4a2c';x.beginPath();x.moveTo(-26,-3.6);x.lineTo(132,-1.4);x.lineTo(132,1.4);x.lineTo(-26,3.6);x.fill();x.shadowBlur=0;x.fillStyle='#14171a';x.beginPath();x.arc(0,0,19,0,7);x.fill();x.strokeStyle='#2c3136';x.lineWidth=2;x.stroke();x.restore()};
    nd(192,mph/140);nd(832,rad);
    x.fillStyle='#06090c';x.beginPath();x.roundRect(400,70,224,260,14);x.fill();x.fillStyle='#eef3f6';x.font='800 92px '+FONT;x.fillText(Math.round(mph),512,142);x.fillStyle='#a9c7dc';x.font='600 45px '+FONT;x.fillText(clock,512,222);x.strokeStyle='#26313a';x.lineWidth=2;x.beginPath();x.moveTo(424,258);x.lineTo(600,258);x.stroke();x.font='700 '+(warn?33:27)+'px '+FONT;x.fillStyle=warn?'#ff5a35':'#86a596';x.fillText(warn||'Route 9 home',512,292);
    x.fillStyle='#1f9d57';x.globalAlpha=.13;x.beginPath();x.moveTo(392,42);x.lineTo(408,33);x.lineTo(408,51);x.fill();x.beginPath();x.moveTo(632,42);x.lineTo(616,33);x.lineTo(616,51);x.fill();x.globalAlpha=1;x.fillStyle='#2f7bff';x.font='800 32px '+FONT;x.fillText('D',512,42)});
  {const sh=new THREE.Shape(),w=.138,hh=.0539,rr=.030;sh.moveTo(-w+rr,-hh);sh.lineTo(w-rr,-hh);sh.quadraticCurveTo(w,-hh,w,-hh+rr);sh.lineTo(w,hh-rr);sh.quadraticCurveTo(w,hh,w-rr,hh);sh.lineTo(-w+rr,hh);sh.quadraticCurveTo(-w,hh,-w,hh-rr);sh.lineTo(-w,-hh+rr);sh.quadraticCurveTo(-w,-hh,-w+rr,-hh);const sg=new THREE.ShapeGeometry(sh,8),su=sg.attributes.uv,sp=sg.attributes.position;for(let i=0;i<su.count;i++)su.setXY(i,sp.getX(i)/(2*w)+.5,sp.getY(i)/(2*hh)+.5);const g=new Geo().add(sg,[1,1,1],[0,0,0]).build();const m=mesh(g,M(1,K.gauge));m.position.set(0,-.259,-.585);m.rotation.x=-.36}
  // centre screen
  K.radio=canvasTex(640,360,(x,w,h,a,t)=>{x.fillStyle='#040608';x.fillRect(0,0,w,h);x.textAlign='left';x.textBaseline='alphabetic';x.fillStyle='#7f9bb0';x.font='600 26px '+FONT;x.fillText('FM',34,52);x.fillStyle='#e6ecef';x.font='800 34px '+FONT;x.fillText('91.9',78,53);x.fillStyle='#1b242b';x.fillRect(34,74,w-68,2);x.fillStyle='#dfe6ea';x.font='600 33px '+FONT;let l='',y=126;for(const q of(a||'').split(' ')){if(x.measureText(l+q).width>w-72){x.fillText(l,34,y);y+=43;l=''}l+=q+' '}x.fillText(l,34,y);x.fillStyle='#c4472c';for(let i=0;i<48;i++){const q=3+Math.abs(Math.sin(i*1.7+t*5)*Math.sin(i*.6+t*3))*30*(a&&a!='Route 9 overnight'?1:.35);x.fillRect(34+i*12,h-30-q/2,5,q)}});K.radio.redraw('',0);
  {const g=new Geo().add(new THREE.PlaneGeometry(.255,.1434),[1,1,1],[0,0,0]).build();const p=K.scr=new THREE.Group();S.add(p);p.position.set(.405,-.212,-.515);p.rotation.set(-.20,-.42,0);mesh(g,M(1,K.radio),p);
   const s=new THREE.Shape(),W=.136,H=.080,r=.009;s.moveTo(-W+r,-H);s.lineTo(W-r,-H);s.quadraticCurveTo(W,-H,W,-H+r);s.lineTo(W,H-r);s.quadraticCurveTo(W,H,W-r,H);s.lineTo(-W+r,H);s.quadraticCurveTo(-W,H,-W,H-r);s.lineTo(-W,-H+r);s.quadraticCurveTo(-W,-H,-W+r,-H);const e=new THREE.ExtrudeGeometry(s,{depth:.008,bevelEnabled:true,bevelSize:.002,bevelThickness:.002,bevelSegments:3});e.translate(0,0,-.013);mesh(new Geo().add(e,[.012,.012,.013],[.8,.35,0]).build(),mt,p)}
  // mirror: rounded housing, glass set into it
  {const g=K.mir=new THREE.Group();S.add(g);const RR=(W,H,r,k)=>{const s=new THREE.Shape(),f=(x,y)=>[x*(1-k*(y<0?1:0)*.0),y];s.moveTo(-W+r,-H);s.lineTo(W-r,-H);s.quadraticCurveTo(W*1.02,-H,W,-H+r);s.lineTo(W*.985,H-r);s.quadraticCurveTo(W*.97,H,W-r*1.4,H);s.quadraticCurveTo(0,H*1.10,-W+r*1.4,H);s.quadraticCurveTo(-W*.97,H,-W*.985,H-r);s.lineTo(-W,-H+r);s.quadraticCurveTo(-W*1.02,-H,-W+r,-H);return s};
   const e=new THREE.ExtrudeGeometry(RR(.122,.0335,.016,0),{depth:.012,bevelEnabled:true,bevelSize:.005,bevelThickness:.007,bevelSegments:6,curveSegments:14});e.translate(0,0,-.0195);const G=new Geo().add(e,[.020,.020,.021],[.45,.20,0]);
   const st=new THREE.CylinderGeometry(.0085,.0065,.10,10);st.rotateX(-.35);st.scale(1,1.7,1);st.translate(0,.088,-.050);G.add(st,[.020,.020,.021],[.3,.15,0]);mesh(G.build(),mt,g);
   K.mirM=M(2);const gg=new THREE.ShapeGeometry(RR(.119,.0305,.014,0),14),uv=gg.attributes.uv,p=gg.attributes.position;for(let i=0;i<uv.count;i++)uv.setXY(i,p.getX(i)/.238+.5,p.getY(i)/.064+.5);mesh(new Geo().add(gg,[1,1,1],[0,0,0]).build(),K.mirM,g)}
  return K}
