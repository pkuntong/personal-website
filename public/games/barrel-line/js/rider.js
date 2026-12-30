// The rider: one skinned mesh whose rest pose is the riding stance itself, so the simulated cloth folds stay true.
const RD=2.75;
const LOOKS={
  overcast:{name:'Overcast',sw:'#c9cfcf',pal:{0:[.46,.48,.48],1:[.045,.05,.062],4:[.42,.060,.025],5:[.50,.075,.028],6:[.62,.60,.54],7:[.62,.60,.55],8:[.030,.105,.115],13:[.05,.055,.06]},trim:[.5,.07,.03]},
  signal:{name:'Signal',sw:'#d2461c',pal:{0:[.52,.095,.022],1:[.10,.105,.11],4:[.05,.05,.055],5:[.55,.54,.50],6:[.60,.58,.52],7:[.05,.05,.055],8:[.045,.047,.052],13:[.05,.05,.05]},trim:[.03,.3,.32]},
  midnight:{name:'Midnight',sw:'#20304f',pal:{0:[.028,.050,.105],1:[.030,.032,.038],4:[.50,.38,.06],5:[.04,.042,.05],6:[.60,.58,.52],7:[.45,.44,.40],8:[.40,.33,.20],13:[.02,.02,.03]},trim:[.05,.45,.55]},
  moss:{name:'Moss',sw:'#5d6b45',pal:{0:[.105,.135,.065],1:[.20,.155,.095],4:[.55,.52,.44],5:[.30,.20,.09],6:[.55,.50,.40],7:[.50,.47,.40],8:[.42,.085,.025],13:[.05,.05,.04]},trim:[.55,.25,.03]}};
const PALB={2:[.028,.028,.031],3:[.36,.205,.135],9:[.022,.022,.025],10:[.8,.8,.8],11:[.050,.054,.060],12:[.5,.5,.5],14:[1,1,1],15:[.2,.2,.2]};
const RIDES={skate:{name:'Skateboard',h:.108,spin:'flip'},surf:{name:'Surfboard',h:.150,spin:'yaw'}};
const skin={look:'overcast',ride:'skate',r:RIDES.skate},made={};let riderMesh,rideMesh;
const uRd={uPal:{value:[...Array(16)].map(()=>new V3)},uEye:{value:new V3},uTrim:{value:new V3},uWind:{value:1},uBn:{value:[...Array(19)].map(()=>new THREE.Matrix4)}};
function setLook(l,k){if(!LOOKS[l])l='overcast';if(!RIDES[k])k='skate';Object.assign(skin,{look:l,ride:k,r:RIDES[k]});const p={...PALB,...LOOKS[l].pal};for(let i=0;i<16;i++)uRd.uPal.value[i].set(...(p[i]||[.1,.1,.1]));uRd.uTrim.value.set(...LOOKS[l].trim);rideMesh.geometry=made[k]||=k==='skate'?skateGeo():surfGeo()}
const RG={T:[],B:null};
function riderGeo(){const m=RIDER,b=atob(m.bin),u=new Uint8Array(b.length);for(let i=0;i<b.length;i++)u[i]=b.charCodeAt(i);const n=m.nv,a=u.buffer,g=new THREE.BufferGeometry,q=o=>{const s=new Int16Array(a,o,n*3),f=new Float32Array(n*3);for(let i=0;i<f.length;i++)f[i]=s[i]*1.6/32767;return f};
  const rest=q(6*n),nr=new Int8Array(a,12*n,3*n),ao=new Uint8Array(a,15*n,n),mt=new Uint8Array(a,24*n,n),fl=new Uint8Array(a,25*n,n),x=new Float32Array(n*4),N=new Float32Array(n*3);for(let i=0;i<n;i++){x[i*4]=ao[i]/255;x[i*4+1]=mt[i];x[i*4+2]=fl[i]/255;x[i*4+3]=rest[i*3+1]<-.4?1:0;if(mt[i]===9)rest[i*3+1]+=3.7;const l=Math.hypot(nr[i*3],nr[i*3+1],nr[i*3+2])||1;for(let k=0;k<3;k++)N[i*3+k]=nr[i*3+k]/l}
  g.setAttribute('position',new THREE.BufferAttribute(q(0),3));g.setAttribute('normal',new THREE.BufferAttribute(N,3));g.setAttribute('rest',new THREE.BufferAttribute(rest,3));g.setAttribute('aX',new THREE.BufferAttribute(x,4));g.setAttribute('bi',new THREE.BufferAttribute(Uint8Array.from(new Uint8Array(a,16*n,4*n)),4));g.setAttribute('bw',new THREE.BufferAttribute(Uint8Array.from(new Uint8Array(a,20*n,4*n)),4,true));g.setIndex(new THREE.BufferAttribute(new Uint16Array(a.slice(26*n,26*n+m.nf*6)),1));
  uRd.uEye.value.set(...m.eye);m.bin='';RG.T=m.T.map(t=>new V3(...t));return g}
function buildRider(){const m=new THREE.ShaderMaterial({vertexShader:GL.common+GL.riderVS,fragmentShader:GL.common+GL.light+GL.riderFS,side:THREE.DoubleSide});m.uniforms={...U,...uRd};riderMesh=add(riderGeo(),m);riderMesh.matrixAutoUpdate=false;riderMesh.renderOrder=-5;rideMesh=add(new THREE.BufferGeometry,mat({BOARD:1},{uHead:{value:0},uFill:{value:.42}}));rideMesh.matrixAutoUpdate=false;rideMesh.renderOrder=-4;let a,b;try{a=localStorage.getItem('barrel-look');b=localStorage.getItem('barrel-ride2')}catch(e){}setLook(a,b)}
const Qt=[...Array(19)].map(()=>new THREE.Quaternion),Tt=[...Array(19)].map(()=>new V3),qa=new THREE.Quaternion,qb=new THREE.Quaternion,va=new V3,vb=new V3,vc=new V3,vd=new V3,ve=new V3,mA=new THREE.Matrix4,mB=new THREE.Matrix4,mC=new THREE.Matrix4,eul=new THREE.Euler,ONE=new V3(1,1,1);
const rp={cr:0,air:0,lean:0,lv:0,dy:0,dv:0,arm:0,av:0,yaw:0,flip:0,look:0,t:0};
const frameQ=(()=>{const x=new V3,y=new V3,z=new V3,m=new THREE.Matrix4;return(q,d,p)=>{y.copy(d).normalize();z.copy(p).addScaledVector(y,-p.dot(y)).normalize();x.crossVectors(y,z);m.makeBasis(x,y,z);return q.setFromRotationMatrix(m)}})();
const axq=(q,x,y,z,a)=>q.setFromAxisAngle(vd.set(x,y,z).normalize(),a);
function poseRider(dt){
  const q=rp,s=Math.sin,T0=RG.T,k=1-Math.exp(-dt*13),stop=G.dead?clamp(G.crash*4,0,1):0,rise=clamp(G.vh/6,-1,1);q.t+=dt;const t=q.t,v=G.v/30;
  q.air=mix(q.air,G.h>.04?1:0,k);q.cr=mix(q.cr,Math.max(G.dk||0,stop*.5),k);
  // springs: the body lags the board, then catches up
  const spr=(x,xv,target,st,da)=>{q[xv]+=((target-q[x])*st-q[xv]*da)*dt;q[x]+=q[xv]*dt};
  spr('lean','lv',clamp(-G.w*.16,-.42,.42),90,13);spr('arm','av',clamp(-G.w*.35+G.vh*.05,-.8,.8),60,9);const bump=((s(t*31)*.5+s(t*47+1)*.5)*.0050+s(t*5.3)*.012+s(t*8.9+2)*.007)*v*(1-q.air);spr('dy','dv',-(G.land||0)*.16-Math.abs(G.w)*.018,140,15);G.land=Math.max(0,(G.land||0)-dt*4);
  q.look=mix(q.look,clamp(G.w*.14,-.35,.35),1-Math.exp(-dt*6));
  const c=clamp(.18+.05*s(t*2.7)+.04*s(t*4.3+1)+.82*q.cr+q.air*(.42-.25*rise)*(1-q.cr),0,1),br=s(t*2.1)*.006;
  const h=skin.r.h,fly=q.air*clamp((6.1-G.vh)/12.2,0,1),lift=q.air*(.10+.12*s(Math.PI*fly));
  // spine: folding forward means tipping towards the toes (+x), leaning follows the carve
  const L=q.lean;const fold=c*1.0;
  axq(Qt[0],0,0,1,-fold*.16+L*.35);qa.setFromAxisAngle(vd.set(0,1,0),-L*.25);Qt[0].premultiply(qa);
  Tt[0].copy(T0[0]).add(va.set(-L*.10-fold*.035,-c*.265+q.dy+br+bump+lift,.0+s(t*1.3)*.006));
  const kid=(b,p,ax,ay,az)=>{Tt[b].copy(T0[b]).sub(T0[p]).applyQuaternion(Qt[p]).add(Tt[p]);qa.setFromEuler(eul.set(ax,ay,az,'YXZ'));Qt[b].copy(Qt[p]).multiply(qa)};
  const sw=s(t*1.7)*.05+s(t*3.1+1)*.02;
  kid(1,0,0,sw,-fold*.30+L*.25);kid(2,1,-fold*.05,sw+q.arm*.10,-fold*.40+L*.25+br*2);kid(3,2,0,q.look*.4,fold*.36-L*.45);kid(4,3,fold*.10,q.look*.8-sw*2,fold*.42-L*.45);kid(5,2,0,0,q.arm*.05);kid(9,2,0,0,-q.arm*.05);
  // arms: out for balance, tucked in a crouch, flung up off a jump
  const arm=(u,f,hd,sg,up,out)=>{Tt[u].copy(T0[u]).sub(T0[u-1]).applyQuaternion(Qt[u-1]).add(Tt[u-1]);va.copy(T0[f]).sub(T0[u]).normalize();ve.crossVectors(va,vb.set(0,1,0)).normalize();qa.setFromAxisAngle(ve,up);Qt[u].copy(Qt[u-1]).multiply(qa);Tt[f].copy(T0[f]).sub(T0[u]).applyQuaternion(Qt[u]).add(Tt[u]);va.copy(T0[hd]).sub(T0[f]).normalize();ve.crossVectors(va,vb.set(0,1,0)).normalize();qa.setFromAxisAngle(ve,out);Qt[f].copy(Qt[u]).multiply(qa);Tt[hd].copy(T0[hd]).sub(T0[f]).applyQuaternion(Qt[f]).add(Tt[f]);qa.setFromEuler(eul.set(s(t*2.3+sg)*.08,0,s(t*1.9+sg*2)*.07-out*.3));Qt[hd].copy(Qt[f]).multiply(qa)};
  arm(6,7,8,1,.20+q.arm*.55+q.air*(.35+.25*rise)-c*.12*(1-q.air)+s(t*2.6)*.09+s(t*9.1)*.015,q.arm*.3+c*.45+s(t*2.1)*.09);arm(10,11,12,-1,.26-q.arm*.55+q.air*(.40+.25*rise)+c*.10*(1-q.air)+s(t*2.3+2)*.10+s(t*8.3+1)*.015,-q.arm*.25+c*.35+s(t*1.9+1)*.09);
  // legs: ankles belong to the board, knees are solved
  const tip=q.air*rise*.30;axq(qb,1,0,0,tip);
  for(const o of[13,16]){va.copy(T0[o]).sub(T0[0]).applyQuaternion(Qt[0]).add(Tt[0]);Tt[o].copy(va);const an=Tt[o+2].copy(T0[o+2]).applyQuaternion(qb);an.y+=lift*.92;const l1=T0[o].distanceTo(T0[o+1]),l2=T0[o+1].distanceTo(T0[o+2]);vb.copy(an).sub(va);let d=vb.length(),M=(l1+l2)*.995;if(d>M){va.y-=0;d=M}const u=vb.clone().normalize();
    const pr=T0[o+1].clone().sub(T0[o]),ur=T0[o+2].clone().sub(T0[o]).normalize();pr.addScaledVector(ur,-pr.dot(ur)).normalize();const p=pr.clone().add(vc.set(.0,.25*c,(o===13?-.35:.45)*c));p.addScaledVector(u,-p.dot(u)).normalize();const ca=clamp((l1*l1+d*d-l2*l2)/(2*l1*d),-1,1);Tt[o+1].copy(va).addScaledVector(u,l1*ca).addScaledVector(p,l1*Math.sqrt(1-ca*ca));
    frameQ(qa,vc.copy(T0[o+1]).sub(T0[o]),pr).invert();const r1=qa.clone();frameQ(qa,vc.copy(Tt[o+1]).sub(va),p);Qt[o].copy(qa).multiply(r1);frameQ(qa,vc.copy(T0[o+2]).sub(T0[o+1]),pr).invert();r1.copy(qa);frameQ(qa,vc.copy(an).sub(Tt[o+1]),p);Qt[o+1].copy(qa).multiply(r1);Qt[o+2].copy(qb)}
  for(let b=0;b<19;b++){mA.makeRotationFromQuaternion(Qt[b]);mA.setPosition(Tt[b]);mB.makeTranslation(-T0[b].x,-T0[b].y,-T0[b].z);uRd.uBn.value[b].multiplyMatrices(mA,mB)}
  uRd.uWind.value=.9+G.v*.065+q.air*.8;
  const bp=P(R-.012-G.h),turn=clamp(G.w*.16,-.4,.4);mC.makeRotationFromEuler(eul.set(0,-turn*.55,G.th+clamp(G.w*.05,-.18,.18),'ZYX'));mC.setPosition(bp[0],bp[1],-RD);mA.makeTranslation(0,h,0);riderMesh.matrix.multiplyMatrices(mC,mA);riderMesh.matrixWorldNeedsUpdate=true;
  const sp=clamp((fly-.12)/.66,0,1),e=sp*sp*(3-2*sp)*6.28318*(G.h>.04?1:0);mB.makeTranslation(0,h*.5+q.air*.02,0);rideMesh.matrix.copy(mC).multiply(mB);mB.makeRotationFromEuler(eul.set(tip*(1-sp)*.8,skin.r.spin==='yaw'?e:0,(skin.r.spin==='flip'?e:0)+clamp(-G.w*.05,-.14,.14),'YXZ'));rideMesh.matrix.multiply(mB);mB.makeTranslation(0,-h*.5,0);rideMesh.matrix.multiply(mB);rideMesh.matrixWorldNeedsUpdate=true}
