(function(){
'use strict';
const $=s=>document.querySelector(s);
initCatalog();
const bodies=CATALOG;
const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;

// ---------- three setup ----------
const canvas=$('#c');
const renderer=new THREE.WebGLRenderer({canvas,antialias:true});
renderer.setPixelRatio(Math.min(devicePixelRatio||1,2));
renderer.setClearColor(0x03050b,1);
const scene=new THREE.Scene();
const camera=new THREE.PerspectiveCamera(45,1,0.05,80000);
const controls=new THREE.OrbitControls(camera,canvas);
controls.enableDamping=true;controls.dampingFactor=.08;controls.minDistance=.22;controls.maxDistance=12000;controls.rotateSpeed=.55;controls.zoomSpeed=1.15;controls.panSpeed=.8;
const HOME=()=>logScale?new THREE.Vector3(0,250,330):new THREE.Vector3(0,330,440);
let logScale=true;
camera.position.copy(HOME());

const sR=r=>logScale?40*Math.log(1+r/0.25):12*r;
function toS(p,out){out=out||new THREE.Vector3();const r=Math.hypot(p[0],p[1],p[2]);if(r<1e-12)return out.set(0,0,0);const s=sR(r)/r;return out.set(p[0]*s,p[2]*s,-p[1]*s);}
function ecl2s(x,y,z,R){return [x*R,z*R,-y*R];}

// ---------- textures ----------
function tex(draw,size){size=size||128;const c=document.createElement('canvas');c.width=c.height=size;draw(c.getContext('2d'),size);const t=new THREE.CanvasTexture(c);return t;}
function radial(g,s,stops){const r=s/2,gr=g.createRadialGradient(r,r,0,r,r,r);for(const [o,c] of stops)gr.addColorStop(o,c);g.fillStyle=gr;g.fillRect(0,0,s,s);}
const tGlow=tex((g,s)=>radial(g,s,[[0,'rgba(255,255,255,1)'],[.12,'rgba(255,255,255,1)'],[.19,'rgba(255,255,255,.55)'],[.42,'rgba(255,255,255,.1)'],[1,'rgba(255,255,255,0)']]));
const tDia=tex((g,s)=>{radial(g,s,[[0,'rgba(255,255,255,.4)'],[.5,'rgba(255,255,255,.06)'],[1,'rgba(255,255,255,0)']]);const r=s/2,d=s*.12;g.fillStyle='#fff';g.beginPath();g.moveTo(r,r-d);g.lineTo(r+d,r);g.lineTo(r,r+d);g.lineTo(r-d,r);g.closePath();g.fill();});
const tRing=tex((g,s)=>{g.strokeStyle='#fff';g.lineWidth=s*.03;g.beginPath();g.arc(s/2,s/2,s*.4,0,TAU);g.stroke();g.lineWidth=s*.05;for(let k=0;k<4;k++){const a=k*Math.PI/2;g.beginPath();g.moveTo(s/2+Math.cos(a)*s*.43,s/2+Math.sin(a)*s*.43);g.lineTo(s/2+Math.cos(a)*s*.49,s/2+Math.sin(a)*s*.49);g.stroke();}});
const tSun=tex((g,s)=>radial(g,s,[[0,'#ffffff'],[.07,'#fff8ea'],[.13,'rgba(255,214,150,.9)'],[.28,'rgba(255,165,80,.3)'],[.55,'rgba(255,120,50,.07)'],[1,'rgba(255,100,40,0)']]),256);

// ---------- sky ----------
const sky=new THREE.Group();scene.add(sky);
function rndUnit(){const u=Math.random()*2-1,t=Math.random()*TAU,s=Math.sqrt(1-u*u);return [s*Math.cos(t),s*Math.sin(t),u];}
function gauss(){return Math.sqrt(-2*Math.log(Math.random()+1e-9))*Math.cos(TAU*Math.random());}
function sph(l,b){l*=DEG;b*=DEG;return [Math.cos(b)*Math.cos(l),Math.cos(b)*Math.sin(l),Math.sin(b)];}
function pointsLayer(dirs,cols,size,op){const n=dirs.length,pos=new Float32Array(n*3),col=new Float32Array(n*3);
  for(let k=0;k<n;k++){const d=dirs[k],s=ecl2s(d[0],d[1],d[2],30000);pos.set(s,k*3);col.set(cols[k],k*3);}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(pos,3));g.setAttribute('color',new THREE.BufferAttribute(col,3));
  const m=new THREE.PointsMaterial({size,sizeAttenuation:false,vertexColors:true,transparent:true,opacity:op,depthWrite:false});const p=new THREE.Points(g,m);p.frustumCulled=false;return p;}
(function(){
  const starTint=()=>{const r=Math.random();return r<.15?[.75,.85,1]:r<.3?[1,.88,.72]:[1,.97,.92];};
  const d1=[],c1=[];for(let k=0;k<2600;k++){d1.push(rndUnit());const t=starTint(),b=.35+Math.pow(Math.random(),3)*.65;c1.push([t[0]*b,t[1]*b,t[2]*b]);}
  sky.add(pointsLayer(d1,c1,1.5,.95));
  const d2=[],c2=[];for(let k=0;k<180;k++){d2.push(rndUnit());const t=starTint();c2.push(t);}
  sky.add(pointsLayer(d2,c2,2.6,.9));
  // Milky Way: galactic north pole λ=180.0°, β=+29.8°; centre λ=266.8°, β=−5.5° (Sagittarius)
  const gp=sph(180.02,29.81),gc=sph(266.84,-5.54),v=cross(gp,gc);
  const d3=[],c3=[];for(let k=0;k<9000;k++){const ph=Math.random()<.45?gauss()*.9:Math.random()*TAU,bw=.07+.16*Math.exp(-ph*ph*1.6),b=gauss()*bw;
    const cx=Math.cos(ph),sx=Math.sin(ph),cb=Math.cos(b),sb=Math.sin(b);d3.push([cb*(cx*gc[0]+sx*v[0])+sb*gp[0],cb*(cx*gc[1]+sx*v[1])+sb*gp[1],cb*(cx*gc[2]+sx*v[2])+sb*gp[2]]);
    const br=.18+.22*Math.random()+.25*Math.exp(-ph*ph*2);c3.push([br*1.0,br*.93,br*.85]);}
  sky.add(pointsLayer(d3,c3,1.2,.55));
})();

// ---------- sun ----------
const sunCore=new THREE.Sprite(new THREE.SpriteMaterial({map:tSun,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending}));
const sunHalo=new THREE.Sprite(new THREE.SpriteMaterial({map:tSun,transparent:true,depthWrite:false,opacity:.28,blending:THREE.AdditiveBlending,color:0xffb070}));
scene.add(sunHalo,sunCore);
function sizeSun(){const s=logScale?16:4.5;sunCore.scale.set(s,s,1);sunHalo.scale.set(s*5,s*5,1);}
sizeSun();

// ---------- grid rings ----------
const gridGroup=new THREE.Group();scene.add(gridGroup);let ringLbls=[];
function buildGrid(){gridGroup.clear();ringLbls.forEach(l=>l.el.remove());ringLbls=[];
  const rs=logScale?[1,2,5,10,20,50,100,200,500,1000]:[1,5,10,20,30,50,100,150,200],named=logScale?[1,5,10,30,100,500]:[1,5,10,30,100];
  const mk=(r,col,op,dash)=>{const pts=[];for(let k=0;k<=256;k++){const a=k/256*TAU;pts.push(new THREE.Vector3(Math.cos(a)*sR(r),0,Math.sin(a)*sR(r)));}
    const g=new THREE.BufferGeometry().setFromPoints(pts);const m=dash?new THREE.LineDashedMaterial({color:col,transparent:true,opacity:op,dashSize:dash,gapSize:dash*.8,depthWrite:false}):new THREE.LineBasicMaterial({color:col,transparent:true,opacity:op,depthWrite:false});
    const l=new THREE.Line(g,m);if(dash)l.computeLineDistances();gridGroup.add(l);};
  for(const r of rs)mk(r,0x8a9bc4,.07);
  mk(120,0x2ff0b4,.22,logScale?1.2:6);
  const lab=(r,txt)=>{const el=document.createElement('div');el.className='lbl ring';el.textContent=txt;$('#labels').appendChild(el);ringLbls.push({el,r});};
  for(const r of named)if(r!==30||!logScale)lab(r,r+' AU');
  lab(120,'Heliopauza ≈ 120 AU');
  // vernal equinox direction
  const g=new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(sR(.5),0,0),new THREE.Vector3(sR(1000),0,0)]);
  gridGroup.add(new THREE.Line(g,new THREE.LineBasicMaterial({color:0x8a9bc4,transparent:true,opacity:.1})));
  const el=document.createElement('div');el.className='lbl ring';el.textContent='♈︎ jarný bod';$('#labels').appendChild(el);ringLbls.push({el,r:logScale?600:150,eq:true});
}

// ---------- zodiac ring ----------
const zodGroup=new THREE.Group();zodGroup.visible=false;scene.add(zodGroup);let zodLbls=[];
const ZOD=[['♈','Baran'],['♉','Býk'],['♊','Blíženci'],['♋','Rak'],['♌','Lev'],['♍','Panna'],['♎','Váhy'],['♏','Škorpión'],['♐','Strelec'],['♑','Kozorožec'],['♒','Vodnár'],['♓','Ryby']];
const zodR=()=>logScale?sR(260):sR(55);
function buildZod(){zodGroup.clear();zodLbls.forEach(l=>l.el.remove());zodLbls=[];const R0=zodR(),R1=R0*1.06,cols=[0xff9f6e,0xc8c27a,0x9fd0ff,0x8f9dff];
  for(let k=0;k<12;k++){const pts=[];for(let j=0;j<=40;j++){const a=(k*30+j*30/40)*DEG;pts.push(new THREE.Vector3(Math.cos(a)*R0,0,-Math.sin(a)*R0));}
    zodGroup.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts),new THREE.LineBasicMaterial({color:cols[k%4],transparent:true,opacity:.55})));
    const a=k*30*DEG;zodGroup.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(Math.cos(a)*R0*.94,0,-Math.sin(a)*R0*.94),new THREE.Vector3(Math.cos(a)*R1,0,-Math.sin(a)*R1)]),new THREE.LineBasicMaterial({color:0x8a9bc4,transparent:true,opacity:.35})));
    const el=document.createElement('div');el.className='lbl zod';el.innerHTML='<i>'+ZOD[k][0]+'\uFE0E</i>'+ZOD[k][1];el.style.color='#'+cols[k%4].toString(16);el.style.display='none';$('#labels').appendChild(el);zodLbls.push({el,lon:k*30+15});}}
buildZod();

// ---------- belts ----------
const belts=[];
function makeBelt(n,gen,col,size,op){const P=new Float32Array(n*6),A=new Float32Array(n*4),pos=new Float32Array(n*3);
  for(let k=0;k<n;k++){const o=gen(k),i=o.i*DEG,O=o.O*DEG,w=o.w*DEG,cO=Math.cos(O),sO=Math.sin(O),cw=Math.cos(w),sw=Math.sin(w),ci=Math.cos(i),si=Math.sin(i);
    P.set([cO*cw-sO*sw*ci,sO*cw+cO*sw*ci,sw*si,-cO*sw-sO*cw*ci,-sO*sw+cO*cw*ci,cw*si],k*6);A.set([o.a,o.e,o.M0,o.n],k*4);}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(pos,3));
  const pts=new THREE.Points(g,new THREE.PointsMaterial({color:col,size,sizeAttenuation:false,transparent:true,opacity:op,depthWrite:false}));pts.frustumCulled=false;scene.add(pts);
  belts.push({n,P,A,pos,g,pts});}
const R=(a,b)=>a+Math.random()*(b-a);
makeBelt(2400,()=>{let a;do{a=R(2.06,3.3);}while(Math.abs(a-2.5)<.03||Math.abs(a-2.82)<.03||Math.abs(a-2.95)<.025);const n=K/Math.pow(a,1.5);return {a,e:Math.random()*.2,i:Math.abs(gauss())*8,O:R(0,360),w:R(0,360),M0:R(0,TAU),n};},0xb7b0a2,1.4,.5);
const nJ=3034.74612775*DEG/36525,LJ=34.39644051;
makeBelt(700,()=>{const side=Math.random()<.5?60:-60,lam=(LJ+side+gauss()*11)*DEG,O=R(0,360),w=R(0,360),vp=(O+w)*DEG;return {a:5.2029+gauss()*.05,e:Math.random()*.1,i:Math.abs(gauss())*11,O,w,M0:lam-vp,n:nJ};},0xd8b088,1.4,.55);
makeBelt(1600,()=>{const plut=Math.random()<.28,a=plut?39.4+gauss()*.25:R(42,47.8);return {a,e:plut?R(.05,.3):Math.random()*.1,i:plut?Math.abs(gauss())*11:Math.abs(gauss())*(Math.random()<.6?2.5:12),O:R(0,360),w:R(0,360),M0:R(0,TAU),n:K/Math.pow(a,1.5)};},0x9fb0d6,1.3,.42);
let beltJd=-1,beltLog=null;
function updateBelts(jd){if(jd===beltJd&&beltLog===logScale)return;beltJd=jd;beltLog=logScale;const dt=jd-J2000;
  for(const b of belts){const {n,P,A,pos}=b;for(let k=0;k<n;k++){const a=A[k*4],e=A[k*4+1],E=solveE(A[k*4+2]+A[k*4+3]*dt,e),xp=a*(Math.cos(E)-e),yp=a*Math.sqrt(1-e*e)*Math.sin(E),o=k*6;
      const x=P[o]*xp+P[o+3]*yp,y=P[o+1]*xp+P[o+4]*yp,z=P[o+2]*xp+P[o+5]*yp,r=Math.hypot(x,y,z),s=sR(r)/r;pos[k*3]=x*s;pos[k*3+1]=z*s;pos[k*3+2]=-y*s;}
    b.g.attributes.position.needsUpdate=true;}}

// ---------- orbit lines ----------
const VS='attribute float aT;attribute float aD;varying float vT;varying float vD;void main(){vT=aT;vD=aD;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}';
const FS='uniform float uNow;uniform float uP;uniform float uW;uniform float uOp;uniform float uDash;uniform vec3 uC;varying float vT;varying float vD;'+
 'void main(){float dt=uP>0.0?mod(vT-uNow+uP*0.5,uP)-uP*0.5:vT-uNow;float a;vec3 c=uC;'+
 'if(dt<=0.0){a=mix(1.0,0.05,smoothstep(0.0,uW,-dt));c=mix(uC,vec3(0.18,0.94,0.71),0.28);}'+
 'else{if(fract(vD*uDash)>0.55)discard;a=mix(0.95,0.06,smoothstep(0.0,uW,dt));c=mix(uC,vec3(0.77,0.71,1.0),0.5);}'+
 'gl_FragColor=vec4(c,a*uOp);}';
const lineGroup=new THREE.Group();scene.add(lineGroup);
function sampleBody(b,now){const pts=[],ts=[];let P=0,W=18*365.25;
  const ell=(a,e,i,O,w,Mnow,n)=>{const Enow=solveE(Mnow,e),Mn=Enow-e*Math.sin(Enow),N=Math.min(1400,Math.max(360,Math.round(300+e*900)));
    for(let k=0;k<=N;k++){const E=Enow+Math.PI+TAU*k/N,M=E-e*Math.sin(E);pts.push(rot(a*(Math.cos(E)-e),a*Math.sqrt(1-e*e)*Math.sin(E),i,O,w));ts.push(now+(M-Mn)/n);}
    P=TAU/n;W=P/2;};
  const J=JPL[b.id];
  if(J&&J.track&&(b.cat==='probe'||(J.el&&J.el.e>=1))){const s=J.track;for(let k=0;k<s.n;k++){const o=k*6;pts.push([s.v[o],s.v[o+1],s.v[o+2]]);ts.push(s.t0+k*s.dt);}
    W=b.cat==='probe'?(b.traj&&b.traj.after==='propagate'?16*365.25:4*365.25):25*365.25;return {pts,ts,P:0,W,at:now};}
  if(J&&J.elK&&J.el.e<1){const el=J.elK,a=el.q/(1-el.e),n=K/Math.pow(a,1.5);ell(a,el.e,el.i,el.O,el.w,n*(now-el.tp),n);}
  else if(b.src&&b.src.std){const s=stdEl(b.src.std,now);ell(s.a,s.e,s.i,s.O,s.w,s.M,K/Math.pow(s.a,1.5));}
  else if(b.el&&b.el.e<1){const el=b.el,a=el.q/(1-el.e),n=K/Math.pow(a,1.5);ell(a,el.e,el.i,el.O,el.w,n*(now-el.tp),n);}
  else if(b.el){const el=b.el,a=el.q/(1-el.e),n=K/Math.pow(-a,1.5),Hm=solveH(n*30*365.25,el.e),N=700;
    for(let k=0;k<=N;k++){const H=-Hm+2*Hm*k/N;pts.push(rot(-a*(el.e-Math.cosh(H)),-a*Math.sqrt(el.e*el.e-1)*Math.sinh(H),el.i,el.O,el.w));ts.push(el.tp+(el.e*Math.sinh(H)-H)/n);}
    W=25*365.25;}
  else if(b._tr){const L=b._tr.legs,end=D(b.traj.end);
    for(const g of L){const N=g.kind==='kep'&&g.t1-g.t0>3650?400:220;for(let k=0;k<N;k++){const t=g.t0+(g.t1-g.t0)*k/N;pts.push(legPos(g,t));ts.push(t);}}
    const t1=L[L.length-1].t1;for(let k=0;k<=320;k++){const t=t1+(end-t1)*k/320;pts.push(b.fn(t));ts.push(t);}
    W=b.traj.after==='propagate'?16*365.25:4*365.25;}
  else return null;
  return {pts,ts,P,W,at:now};}
function geomFrom(raw){const n=raw.pts.length,pos=new Float32Array(n*3),aT=new Float32Array(n),aD=new Float32Array(n),v=new THREE.Vector3(),pv=new THREE.Vector3();let d=0;
  for(let k=0;k<n;k++){toS(raw.pts[k],v);pos[k*3]=v.x;pos[k*3+1]=v.y;pos[k*3+2]=v.z;if(k)d+=v.distanceTo(pv);aD[k]=d;pv.copy(v);aT[k]=raw.ts[k]-J2000;}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(pos,3));g.setAttribute('aT',new THREE.BufferAttribute(aT,1));g.setAttribute('aD',new THREE.BufferAttribute(aD,1));return g;}
function buildLine(b,now){const raw=sampleBody(b,now);if(!raw)return;b._raw=raw;
  if(b.line){b.line.geometry.dispose();b.line.geometry=geomFrom(raw);b.line.material.uniforms.uP.value=raw.P;b.line.material.uniforms.uW.value=raw.W;return;}
  const m=new THREE.ShaderMaterial({uniforms:{uNow:{value:0},uP:{value:raw.P},uW:{value:raw.W},uOp:{value:.4},uDash:{value:.42},uC:{value:new THREE.Color(b.col)}},vertexShader:VS,fragmentShader:FS,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending});
  const l=new THREE.Line(geomFrom(raw),m);l.frustumCulled=false;l.renderOrder=2;lineGroup.add(l);b.line=l;}
function rescaleLines(){for(const b of bodies)if(b.line&&b._raw){b.line.geometry.dispose();b.line.geometry=geomFrom(b._raw);}}

// ---------- markers, tails, labels ----------
const lblBox=$('#labels');
for(const b of bodies){
  if(b.id!=='sun'){const m=new THREE.Sprite(new THREE.SpriteMaterial({map:b.cat==='probe'?tDia:tGlow,color:new THREE.Color(b.col),transparent:true,depthWrite:false,depthTest:false,blending:THREE.AdditiveBlending,sizeAttenuation:false}));
    m.renderOrder=5;m.scale.set(b.size,b.size,1);scene.add(m);b.marker=m;}
  if(b.cat==='comet'||b.cat==='inter'){const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(new Float32Array(6),3));const c=new THREE.Color(b.col);
    g.setAttribute('color',new THREE.BufferAttribute(new Float32Array([c.r,c.g,c.b,0,0,0]),3));const t=new THREE.Line(g,new THREE.LineBasicMaterial({vertexColors:true,transparent:true,opacity:.9,blending:THREE.AdditiveBlending,depthWrite:false}));t.frustumCulled=false;scene.add(t);b.tail=t;}
  const el=document.createElement('div');el.className='lbl'+(b.cat==='planet'||b.cat==='star'?' big':'');el.textContent=b.name;el.style.color=b.col;
  el.addEventListener('click',e=>{e.stopPropagation();select(b.id,true);});lblBox.appendChild(el);b.lbl=el;
  b.pri={star:9,planet:8,inter:6,probe:5,dwarf:4,comet:3,small:2}[b.cat];
  b.s=new THREE.Vector3();
}
const selRing=new THREE.Sprite(new THREE.SpriteMaterial({map:tRing,color:0x2ff0b4,transparent:true,depthWrite:false,depthTest:false,sizeAttenuation:false}));selRing.renderOrder=6;selRing.visible=false;scene.add(selRing);

// ---------- state ----------
const SPEEDS=[[-31557600,'−1 rok / s'],[-2629800,'−1 mes. / s'],[-604800,'−1 týž. / s'],[-86400,'−1 deň / s'],[-3600,'−1 h / s'],[1,'1 s / s'],[3600,'1 h / s'],[86400,'1 deň / s'],[604800,'1 týž. / s'],[2629800,'1 mes. / s'],[31557600,'1 rok / s']];
const REAL=5;
let simMs=Date.now(),speedIdx=REAL,playing=true,sel=null,follow=false,flying=false,flyDist=0;
const show={orb:true,lbl:true,belt:true,grid:true,globe:true};
const catOn={star:true,planet:true,dwarf:true,small:true,comet:true,inter:true,probe:true};
const MIN_MS=Date.UTC(1900,0,1),MAX_MS=Date.UTC(2200,0,1);
let jd=jdOf(simMs),linesAt=jd;

const tmpV=new THREE.Vector3();
// ---------- planet bodies (procedural textures, lit by the Sun) ----------
// Radii are exaggerated scene units; real planets would be sub-pixel at this scale. Poles: approximate ecliptic lon/lat of the north pole.
const GLOBES={
 sun:{r:1.7,pole:[75.8,82.8],rot:609.1},mercury:{r:.15,pole:[318,83],rot:1407.6},venus:{r:.3,pole:[30,-87.4],rot:-5832.5},
 earth:{r:.32,pole:[90,66.56],rot:23.934},mars:{r:.21,pole:[352.9,63.3],rot:24.623},jupiter:{r:1.05,pole:[247.8,87.8],rot:9.925},
 saturn:{r:.9,pole:[79.5,61.9],rot:10.656,ring:true},uranus:{r:.55,pole:[257.6,-7.7],rot:-17.24},neptune:{r:.53,pole:[318,61.7],rot:16.11},pluto:{r:.12,pole:[223,-31],rot:-153.3}};
const light=new THREE.PointLight(0xfff4e0,1.45,0,0);scene.add(light,new THREE.AmbientLight(0x8899bb,.09));
function mkNoise(seed){const p=new Uint8Array(512);let s=seed*9301+49297;for(let i=0;i<256;i++){s=(s*9301+49297)%233280;p[i]=p[i+256]=(s/233280*256)|0;}
  const h=(x,y)=>p[(p[x&255]+y)&255]/255,sm=t=>t*t*(3-2*t);
  const n=(x,y,wrap)=>{const xi=Math.floor(x),yi=Math.floor(y),fx=sm(x-xi),fy=sm(y-yi),x0=((xi%wrap)+wrap)%wrap,x1=(x0+1)%wrap;
    return (h(x0,yi)*(1-fx)+h(x1,yi)*fx)*(1-fy)+(h(x0,yi+1)*(1-fx)+h(x1,yi+1)*fx)*fy;};
  return (u,v,f,oct)=>{let a=0,amp=.5,tot=0;for(let o=0;o<oct;o++){a+=amp*n(u*f,v*f/2,f);tot+=amp;amp*=.5;f*=2;}return a/tot;};} // u,v in 0..1, tiles in u
const mix=(a,b,t)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t],clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),sstep=(a,b,x)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t);};
function bands(stops,v){for(let i=1;i<stops.length;i++)if(v<=stops[i][0]){const a=stops[i-1],b=stops[i];return mix(a[1],b[1],sstep(0,1,(v-a[0])/(b[0]-a[0])));}return stops[stops.length-1][1];}
const PAINT={
 sun:(f)=>(u,v)=>{const g=f(u,v,48,3),c=f(u,v,6,4);return mix([255,150,40],[255,236,170],clamp(g*.9+c*.5-.15,0,1));},
 mercury:(f)=>(u,v)=>{const a=f(u,v,6,5),c=f(u+.3,v,40,2);const k=clamp(a*.9+(c>.62?.18:0)-(c<.3?.12:0),0,1);return mix([70,64,60],[176,166,154],k);},
 venus:(f)=>(u,v)=>{const w=f(u,v,3,4),s=f(u+w*.25,v+w*.1,5,5);return mix([196,160,104],[244,226,178],s);},
 earth:(f)=>(u,v)=>{const lat=Math.abs(v-.5)*2,l=f(u,v,5,6),m=f(u+.5,v,9,4),cl=f(u+.17,v+.4,7,5);
   let c=l>.535?mix(mix([52,104,58],[150,132,84],clamp((m-.35)*2.4+(.35-Math.abs(lat-.3))*.9,0,1)),[92,84,70],sstep(.6,.72,l)):mix([10,36,92],[26,84,150],sstep(.36,.535,l));
   c=mix(c,[240,246,250],sstep(.8,.9,lat+(l-.5)*.25));return mix(c,[250,252,255],sstep(.56,.72,cl)*.8);},
 mars:(f)=>(u,v)=>{const lat=Math.abs(v-.5)*2,a=f(u,v,4,6),b=f(u+.4,v,12,3);let c=mix([120,58,34],[214,132,84],clamp(a*1.2-.1,0,1));c=mix(c,[78,44,36],sstep(.58,.7,b)*.6);return mix(c,[244,238,232],sstep(.86,.93,lat+(a-.5)*.15));},
 jupiter:(f)=>(u,v)=>{const t=f(u,v,6,4),vv=v+(t-.5)*.045,s=f(u*2+vv*3,vv,20,3);
   let c=bands([[0,[150,128,110]],[.12,[196,170,140]],[.22,[226,206,176]],[.3,[176,118,80]],[.38,[234,220,196]],[.46,[236,226,206]],[.54,[200,150,104]],[.62,[168,104,70]],[.7,[232,214,186]],[.8,[190,160,128]],[.9,[160,140,124]],[1,[130,116,108]]],clamp(vv,0,1));
   c=mix(c,[c[0]*.86,c[1]*.84,c[2]*.82],s*.5);const dx=Math.min(Math.abs(u-.3),1-Math.abs(u-.3))/.05,dy=(v-.622)/.028,sp=dx*dx+dy*dy;return sp<1?mix(c,[196,84,56],(1-sp)*.9):c;},
 saturn:(f)=>(u,v)=>{const t=f(u,v,5,3),vv=v+(t-.5)*.02;return bands([[0,[150,140,112]],[.15,[196,180,138]],[.3,[226,208,160]],[.42,[212,188,138]],[.5,[236,222,178]],[.58,[214,192,142]],[.7,[228,210,164]],[.85,[190,174,134]],[1,[150,140,112]]],clamp(vv,0,1));},
 uranus:(f)=>(u,v)=>{const t=f(u,v,3,3);return mix([150,214,220],[188,236,236],clamp(t+.2*Math.cos((v-.5)*9),0,1));},
 neptune:(f)=>(u,v)=>{const t=f(u,v,4,4),b=.5+.5*Math.cos((v-.5)*14+t*3);let c=mix([36,70,190],[84,130,236],clamp(b*.6+t*.5,0,1));const dx=Math.min(Math.abs(u-.6),1-Math.abs(u-.6))/.06,dy=(v-.6)/.035,sp=dx*dx+dy*dy;return sp<1?mix(c,[24,40,120],(1-sp)*.8):c;},
 pluto:(f)=>(u,v)=>{const a=f(u,v,5,5);let c=mix([96,70,54],[206,176,146],clamp(a*1.3-.15,0,1));const dx=Math.min(Math.abs(u-.5),1-Math.abs(u-.5))/.13,dy=(v-.56)/.17,sp=dx*dx+dy*dy;return sp<1?mix(c,[240,228,208],(1-sp)*.85):c;}};
function globeTex(id){const W=512,Hh=256,c=document.createElement('canvas');c.width=W;c.height=Hh;const g=c.getContext('2d'),im=g.createImageData(W,Hh),d=im.data,fn=PAINT[id](mkNoise(id.length*7+id.charCodeAt(0)));
  for(let y=0;y<Hh;y++){for(let x=0;x<W;x++){const col=fn(x/W,y/Hh),o=(y*W+x)*4;d[o]=col[0];d[o+1]=col[1];d[o+2]=col[2];d[o+3]=255;}
    const k=sstep(.72,.97,Math.abs(y/Hh-.5)*2); // pri póloch sa mapa zbieha: tlmíme pozdĺžnu štruktúru k priemeru riadku
    if(k>0){let r=0,gg=0,bb=0;for(let x=0;x<W;x++){const o=(y*W+x)*4;r+=d[o];gg+=d[o+1];bb+=d[o+2];}r/=W;gg/=W;bb/=W;
      for(let x=0;x<W;x++){const o=(y*W+x)*4;d[o]+=(r-d[o])*k;d[o+1]+=(gg-d[o+1])*k;d[o+2]+=(bb-d[o+2])*k;}}}
  g.putImageData(im,0,0);const t=new THREE.CanvasTexture(c);t.anisotropy=4;return t;}
function ringTex(){const c=document.createElement('canvas');c.width=256;c.height=4;const g=c.getContext('2d'),f=mkNoise(11);
  for(let x=0;x<256;x++){const u=x/256,n=f(u,.5,40,3);let a=u<.04?0:u<.3?.35+n*.3:u<.34?.08:u<.62?.75+n*.25:u<.66?.03:u<.96?.55+n*.3:0;const k=200+n*40;g.fillStyle=`rgba(${k|0},${(k*.92)|0},${(k*.74)|0},${a.toFixed(3)})`;g.fillRect(x,0,1,4);}
  return new THREE.CanvasTexture(c);}
const UP=new THREE.Vector3(0,1,0),globeQ=new THREE.Quaternion();
function ensureGlobe(b){if(b.globe||!GLOBES[b.id])return b.globe;const G=GLOBES[b.id],grp=new THREE.Group(),sun=b.id==='sun';
  const mat=sun?new THREE.MeshBasicMaterial({map:globeTex(b.id)}):new THREE.MeshLambertMaterial({map:globeTex(b.id)});
  const mesh=new THREE.Mesh(new THREE.SphereGeometry(G.r,56,36),mat);const l=G.pole[0]*DEG,la=G.pole[1]*DEG;
  const pole=new THREE.Vector3(Math.cos(la)*Math.cos(l),Math.sin(la),-Math.cos(la)*Math.sin(l));grp.quaternion.setFromUnitVectors(UP,pole);grp.add(mesh);
  if(G.ring){const ri=G.r*1.24,ro=G.r*2.28,geo=new THREE.RingGeometry(ri,ro,128,1),uv=geo.attributes.uv,pos=geo.attributes.position;
    for(let i=0;i<uv.count;i++){const rr=Math.hypot(pos.getX(i),pos.getY(i));uv.setXY(i,(rr-ri)/(ro-ri),.5);}
    const ring=new THREE.Mesh(geo,new THREE.MeshBasicMaterial({map:ringTex(),transparent:true,side:THREE.DoubleSide,depthWrite:false,opacity:.92}));ring.rotation.x=-Math.PI/2;grp.add(ring);}
  if(b.id==='earth'){const atm=new THREE.Mesh(new THREE.SphereGeometry(G.r*1.045,40,24),new THREE.MeshBasicMaterial({color:0x6fb4ff,transparent:true,opacity:.13,side:THREE.BackSide,depthWrite:false}));grp.add(atm);}
  grp.visible=false;scene.add(grp);b.globe=grp;b.globeMesh=mesh;return grp;}
const globeScale=()=>logScale?1:.42;
function updateGlobe(b,h){const G=GLOBES[b.id];if(!G)return false;const s=globeScale(),pos=b.id==='sun'?tmpV.set(0,0,0):b.s,dist=camera.position.distanceTo(pos);
  if(b.id==='sun'){const k=clamp(dist/(G.r*s*40),.1,1);sunHalo.material.opacity=.28*k;sunCore.material.opacity=k;}
  const px=G.r*s/dist*(h/2)/Math.tan(camera.fov*DEG/2);
  if(!show.globe||!b.vis||px<1.6){if(b.globe)b.globe.visible=false;return false;}
  const g=ensureGlobe(b);g.visible=true;g.position.copy(pos);g.scale.setScalar(s);b.globeMesh.rotation.y=((jd*24/G.rot)%1)*TAU;return px;}

// ---------- JPL Horizons live layer ----------
const JPL={};
const jpl={mode:'loading',ok:0,fail:0,total:0,oldest:null};
function herm(s,t,want){if(!s||s.error||!s.v)return null;const u=(t-s.t0)/s.dt;if(!(u>=0&&u<=s.n-1))return null;
  const k=Math.min(s.n-2,Math.floor(u)),f=u-k,h=s.dt,v=s.v,o=k*6,q=o+6,f2=f*f,f3=f2*f;
  if(want==='v'){const a=(6*f2-6*f)/h,b=3*f2-4*f+1,c=(-6*f2+6*f)/h,d=3*f2-2*f;return [a*v[o]+b*v[o+3]+c*v[q]+d*v[q+3],a*v[o+1]+b*v[o+4]+c*v[q+1]+d*v[q+4],a*v[o+2]+b*v[o+5]+c*v[q+2]+d*v[q+5]];}
  const a=2*f3-3*f2+1,b=(f3-2*f2+f)*h,c=-2*f3+3*f2,d=(f3-f2)*h;
  return [a*v[o]+b*v[o+3]+c*v[q]+d*v[q+3],a*v[o+1]+b*v[o+4]+c*v[q+1]+d*v[q+4],a*v[o+2]+b*v[o+5]+c*v[q+2]+d*v[q+5]];}
const SRC_TXT={live:'JPL Horizons · živé efemeridy',win:'JPL Horizons · presné okno',track:'JPL Horizons · vzorka trajektórie',el:'JPL Horizons · oskulačné elementy',model:'Analytický model'};
function locate(b,t){const J=JPL[b.id];
  if(J){let p=herm(J.live,t);if(p)return {p,s:J.live,k:'live'};
    for(const w of J.wins){p=herm(w,t);if(p)return {p,s:w,k:'win'};}
    p=herm(J.track,t);if(p)return {p,s:J.track,k:'track'};
    if(J.elK&&b.el===J.elK)return {p:b.fn(t),s:null,k:'el'};}
  return {p:b.fn(t),s:null,k:'model'};}
const posAt=(b,t)=>locate(b,t).p;
function elFromJpl(e){return {q:e.q,e:e.e,i:e.i*DEG,O:e.O*DEG,w:e.w*DEG,tp:e.tp};}
const API=(location.protocol==='https:'||location.protocol==='http:')?'/api/body':null;
async function getJson(u){const r=await fetch(u);const ct=r.headers.get('content-type')||'';if(!ct.includes('json'))throw new Error('no api');const j=await r.json();if(!r.ok&&!j.live&&!j.track)throw new Error(j.error||('HTTP '+r.status));return j;}
function ingest(b,j){const J=JPL[b.id]||(JPL[b.id]={wins:[],req:new Set()});
  for(const k of ['live','track','el'])if(j[k]&&!j[k].error)J[k]=j[k];
  J.name=j.name||J.name;J.source=j.source||J.source;J.fetched=j.fetched;
  if(J.el&&b.cat!=='probe'){J.elK=elFromJpl(J.el);if(!(b.src&&b.src.std))b.el=J.elK;}
  const f=Date.parse(j.fetched);if(f&&(!jpl.oldest||f<jpl.oldest))jpl.oldest=f;
  if(b.line||!b.attachL2&&b.id!=='sun')buildLine(b,jd);
  if(sel===b)fillInfo();}
async function loadJpl(){if(!API){jpl.mode='offline';return;}
  const order=['atlas3i','earth'].concat(bodies.filter(b=>b.cat==='planet').map(b=>b.id),bodies.filter(b=>b.cat==='probe').map(b=>b.id),bodies.map(b=>b.id));
  const ids=[...new Set(order)].filter(id=>id!=='sun');
  jpl.total=ids.length;jpl.ok=0;jpl.fail=0;jpl.mode='loading';jpl.oldest=null;
  try{ingest(BODY[ids[0]],await getJson(API+'?id='+ids[0]));jpl.ok++;}catch(e){jpl.mode=(e.message==='no api'||e instanceof TypeError)?'offline':'error';if(jpl.mode==='offline')return;jpl.fail++;}
  let i=1;const worker=async()=>{while(i<ids.length){const id=ids[i++];try{ingest(BODY[id],await getJson(API+'?id='+id));jpl.ok++;}catch(e){jpl.fail++;console.warn('JPL',id,e.message);}}};
  await Promise.all([worker(),worker(),worker()]);
  jpl.mode=jpl.ok?'ready':'error';}
let winT=null,winKey=null;
function wantWindow(){const b=sel;if(!b||!API||jpl.mode==='offline'||!JPL[b.id]||b.attachL2)return;
  const L=locate(b,jd);if(L.k==='live'||L.k==='win'||!L.p)return;
  if(playing&&Math.abs(SPEEDS[speedIdx][0])>86400)return;
  const c=Math.round(jd*2)/2,J=JPL[b.id];if(J.req.has(c))return;
  const key=b.id+'@'+c;if(winKey===key)return;winKey=key;
  clearTimeout(winT);winT=setTimeout(async()=>{winKey=null;if(J.req.has(c))return;J.req.add(c);
    try{const j=await getJson(API+'?id='+b.id+'&at='+c);if(j.win&&!j.win.error){J.wins.push(j.win);if(J.wins.length>12)J.wins.shift();}}catch(e){}},450);}
setInterval(()=>{if(jpl.mode!=='offline')loadJpl();},2*3600e3);

function buildAllLines(){for(const b of bodies)if(b.id!=='sun'&&!b.attachL2)buildLine(b,jd);linesAt=jd;}
buildAllLines();buildGrid();

// ---------- formatting ----------
const fmt=(x,d)=>x.toLocaleString('sk-SK',{minimumFractionDigits:d,maximumFractionDigits:d});
const fAU=r=>(r<.1?fmt(r,4):r<10?fmt(r,3):r<100?fmt(r,2):fmt(r,1))+' AU';
const fKm=r=>{const km=r*AU_KM;return km<1e6?fmt(km,0)+' km':km<1e9?fmt(km/1e6,km<1e8?2:1)+' mil. km':fmt(km/1e9,2)+' mld. km';};
const fLt=s=>{if(s<60)return fmt(s,1)+' s';if(s<3600)return Math.floor(s/60)+' min '+Math.round(s%60)+' s';if(s<86400)return Math.floor(s/3600)+' h '+String(Math.floor(s%3600/60)).padStart(2,'0')+' min';return Math.floor(s/86400)+' d '+Math.floor(s%86400/3600)+' h';};
const fDur=d=>d<730?fmt(d,1)+' dňa':fmt(d/365.25,d<36525?2:0)+' roka';
const fDate=jd=>new Date(msOf(jd)).toLocaleDateString('sk-SK',{day:'numeric',month:'numeric',year:'numeric'});

// ---------- selection & camera ----------
function setHash(h){try{history.replaceState(null,'',h?'#'+h:location.pathname+location.search);}catch(e){}}
function select(id,fly){sel=id?BODY[id]:null;
  for(const b of bodies)b.lbl.classList.toggle('sel',b===sel);
  if(!document.body.classList.contains('astro-open'))setHash(sel?sel.id:'');
  if(!sel){$('#info').hidden=true;selRing.visible=false;follow=false;syncFollow();renderRows();return;}
  $('#aClose').hidden=!GLOBES[sel.id];
  if(fly){follow=true;flying=!reduce;const p=sel.p||[0,0,0],r=nrm(p);flyDist=sel.id==='sun'?(logScale?80:40):Math.max(2.5,Math.min(140,sR(r)*.32));
    if(reduce){toS(p,controls.target);const off=camera.position.clone().sub(controls.target).setLength(flyDist);camera.position.copy(controls.target).add(off);}}
  syncFollow();fillInfo();$('#info').hidden=false;if(fly&&innerWidth<=820)$('#info').classList.remove('open');renderRows();
}
function syncFollow(){$('#aFollow').setAttribute('aria-pressed',follow?'true':'false');$('#aFollow').lastChild.textContent=follow?'Sleduje sa':'Sledovať';}
controls.addEventListener('start',()=>{flying=false;});

let down=null;
canvas.addEventListener('pointerdown',e=>{down={x:e.clientX,y:e.clientY,t:performance.now()};});
canvas.addEventListener('pointerup',e=>{if(!down)return;const dx=e.clientX-down.x,dy=e.clientY-down.y;if(dx*dx+dy*dy<49&&performance.now()-down.t<600)pick(e.clientX,e.clientY);down=null;});
function pick(x,y){let best=null,bd=30*30;const w=innerWidth,h=innerHeight;
  for(const b of bodies){if(!b.vis)continue;tmpV.copy(b.s).project(camera);if(tmpV.z>1)continue;const sx=(tmpV.x*.5+.5)*w,sy=(-tmpV.y*.5+.5)*h,d=(sx-x)**2+(sy-y)**2;if(d<bd){bd=d;best=b;}}
  if(best)select(best.id,true);}

// ---------- info panel ----------
const legName=id=>id==='far'?'známa poloha 2025':(BODY[id]?BODY[id].name:id);
function fillInfo(){const b=sel;const c=CATS[b.cat];
  $('#iCat').style.setProperty('--c',c.c);$('#iCat span').textContent=b.cat==='star'?c.n:c.one;
  $('#iName').textContent=b.name;$('#iAlt').textContent=b.alt||'';$('#iAlt').hidden=!b.alt;
  $('#iDesc').textContent=b.desc;
  $('#iFacts').innerHTML='';for(const [k,v] of b.facts||[]){const dt=document.createElement('dt');dt.textContent=k;const dd=document.createElement('dd');dd.textContent=v;$('#iFacts').append(dt,dd);}
  const pb=$('#aPeri');pb.hidden=!(b.el||(b.src&&b.src.std))||b.cat==='probe';pb.textContent='Prejsť na perihélium';
  updateInfo(true);}
function periOf(el){if(el.e>=1)return el.tp;const P=periodDays(el.q/(1-el.e));return el.tp+Math.round((jd-el.tp)/P)*P;}
function periJd(b){const J=JPL[b.id];if(J&&J.elK)return periOf(J.elK);if(b.src&&b.src.std){const s=stdEl(b.src.std,jd),n=K/Math.pow(s.a,1.5);let M=((s.M%TAU)+TAU)%TAU;if(M>Math.PI)M-=TAU;return jd-M/n;}
  const el=b.el;if(el.e>=1)return el.tp;const P=periodDays(el.q/(1-el.e));return el.tp+Math.round((jd-el.tp)/P)*P;}
function elRows(rows){$('#iEl').innerHTML=rows.map(([k,v])=>'<tr><td>'+k+'</td><td>'+v+'</td></tr>').join('');}
function showEl(el,extra){const a=el.q/(1-el.e),rows=[['Perihélium q',fAU(el.q)],['Výstrednosť e',fmt(el.e,el.e>1.5?3:4)],['Sklon i',fmt(el.i/DEG,2)+'°']];
  if(el.e<1){rows.push(['Hlavná poloos a',fAU(a)],['Obežná doba',fDur(periodDays(a))]);}
  else rows.push(['Dráha','hyperbolická, otvorená'],['Rýchlosť v nekonečne',fmt(Math.sqrt(MU/-a)*AU_KM/86400,1)+' km/s']);
  if(extra)rows.push(...extra);elRows(rows);}
function updateInfo(full){const b=sel;if(!b)return;const p=b.p;
  if(!p){$('#rSun').textContent='—';$('#rSun2').textContent=b.launch?'pred štartom '+fDate(D(b.launch)):'';$('#rEarth').textContent='—';$('#rEarth2').textContent='';$('#rV').textContent='—';$('#rLt').textContent='—';}
  else{const r=nrm(p),E=BODY.earth.p,de=b.id==='earth'?0:dist(p,E),L=b.loc||locate(b,jd),hv=L.s?herm(L.s,jd,'v'):null,pa=hv?null:posAt(b,jd-.02),pb=hv?null:posAt(b,jd+.02),vk=hv?nrm(hv)*AU_KM/86400:(pa&&pb?dist(pa,pb)/.04*AU_KM/86400:null);
    $('#rSun').textContent=b.id==='sun'?'—':fAU(r);$('#rSun2').textContent=b.id==='sun'?'stred mapy':fKm(r);
    $('#rEarth').textContent=b.id==='earth'?'—':fAU(de);$('#rEarth2').textContent=b.id==='earth'?'pozorovateľ':fKm(de);
    $('#rV').textContent=b.id==='sun'||vk==null?'—':fmt(vk,2)+' km/s';
    $('#rLt').textContent=b.id==='earth'?'—':fLt(de*AU_KM/C_KMS);}
  if(!full)return;
  let meth='';const J=JPL[b.id],Lc=b.loc||locate(b,jd);
  $('#iSrc').dataset.k=b.id==='sun'?'':Lc.k;$('#iSrc span').textContent=b.id==='sun'?'':SRC_TXT[Lc.k]+(J&&J.source&&Lc.k!=='model'?' · '+J.source:'');
  if(b.id!=='sun'&&J&&Lc.k!=='model'&&p){
    const tag=J.name?[['Cieľ v Horizons',J.name]]:[];
    if(J.elK&&b.cat!=='probe')showEl(J.elK,[['Perihélium',fDate(periOf(J.elK))],['Epocha elementov',fDate(J.el.epoch)],...tag]);
    else if(Lc.s){const v=herm(Lc.s,jd,'v');showEl(rv2el(p,v,jd),[['Typ','oskulačná kužeľosečka k dátumu'],...tag]);}
    meth={live:'Stavové vektory z JPL Horizons v okne ±3 dni s krokom 2 h, medzi bodmi Hermiteova interpolácia. Odchýlka od JPL je pod jeden kilometer.',
      win:'Presné okno z JPL Horizons okolo zvoleného dátumu, krok 2 h.',
      track:'Vzorka trajektórie z JPL Horizons každých '+fmt(Lc.s?Lc.s.dt:0,1)+' dňa. Keď zastavíš čas, stránka pre vybraný objekt dotiahne presné okno s krokom 2 h.',
      el:'Mimo rozsahu vzoriek: propagácia oskulačných elementov z JPL Horizons problémom dvoch telies.'}[Lc.k];
  }
  else if(b.id==='sun'){elRows([['Hmotnosť','1,989 × 10³⁰ kg'],['Svietivosť','3,83 × 10²⁶ W']]);meth='Stred heliocentrickej sústavy súradníc.';}
  else if(b.src&&b.src.std){const s=stdEl(b.src.std,jd);showEl({q:s.a*(1-s.e),e:s.e,i:s.i});meth='JPL aproximácia Standish so sekulárnymi zmenami elementov, epocha J2000.';}
  else if(b.el){showEl(b.el,[['Perihélium',fDate(periJd(b))]]);meth=b.cat==='probe'?'Súčasná 88-dňová dráha z Keplerových elementov; orientácia je odhad.':'Keplerove elementy, problém dvoch telies.'+(b.src.calib?' Fáza dráhy je kalibrovaná na známe priblíženie ('+fDate(D(b.src.calib.at))+').':'');}
  else if(b._tr){const L=b._tr.legs,W=b._tr.wps;let k=L.findIndex(g=>jd<=g.t1);
    if(!p){elRows([['Štart',fDate(L[0].t0)]]);meth='Sonda ešte neodštartovala.';}
    else if(k<0){const g=L[L.length-1];if(b._tr.after==='propagate'&&g.kind==='kep'){showEl(g.el,[['Úsek','po prelete '+legName(W[W.length-2].at)]]);meth='Za poslednou známou polohou extrapolácia po rovnakej hyperbole ako zvyšok cesty.';}
      else{elRows([['Pri telese',legName(b._tr.after)],['Od',fDate(g.t1)]]);meth='Sonda je pri cieli a pohybuje sa spolu s ním.';}}
    else{const g=L[k];if(g.kind==='kep')showEl(g.el,[['Úsek',legName(W[k].at)+' → '+legName(W[k+1].at)]]);else elRows([['Úsek',legName(W[k].at)+' → '+legName(W[k+1].at)],['Typ','rezonančný, viac obehov']]);
      meth=(g.kind==='kep'?'Lambertov oblúk medzi skutočnými dátumami preletov ':'Interpolácia viacobehového rezonančného úseku ')+fDate(g.t0)+' – '+fDate(g.t1)+'.';}}
  else if(b.attachL2){elRows([['Bod','Slnko–Zem L2'],['Od Zeme','≈ 1,5 mil. km']]);meth='Poloha bodu L2 na spojnici Slnko–Zem; skutočná halo dráha okolo L2 má rozmer stoviek tisíc km.';}
  $('#iMeth').textContent=meth;}

// ---------- list & events ----------
const rows=$('#rows'),chips=$('#chips');
for(const [k,c] of Object.entries(CATS)){if(k==='star')continue;const b=document.createElement('button');b.className='chip';b.style.setProperty('--c',c.c);b.innerHTML='<i></i>'+c.n;b.setAttribute('aria-pressed','true');
  b.onclick=()=>{catOn[k]=!catOn[k];b.setAttribute('aria-pressed',String(catOn[k]));renderRows();};chips.appendChild(b);}
function renderRows(){const q=$('#q').value.trim().toLowerCase();rows.innerHTML='';
  for(const [k,c] of Object.entries(CATS)){const list=bodies.filter(b=>b.cat===k&&(!q||(b.name+' '+(b.alt||'')).toLowerCase().includes(q)));if(!list.length)continue;
    const h=document.createElement('div');h.className='grp';h.textContent=c.n+(catOn[k]?'':' · skryté');rows.appendChild(h);
    for(const b of list){const r=document.createElement('button');r.className='row'+(b.cat==='probe'?' probe':'');r.style.setProperty('--c',b.col);if(sel===b)r.setAttribute('aria-current','true');
      r.innerHTML='<span class="dot"></span><span style="min-width:0"><b></b><small></small></span><span class="v"></span>';
      r.querySelector('b').textContent=b.name;r.querySelector('small').textContent=b.alt||(b.cat==='star'?'G2V':c.one);b.rowV=r.querySelector('.v');
      r.onclick=()=>{select(b.id,true);if(innerWidth<=820)togglePanel('list',false);};rows.appendChild(r);}}
  updateRowVals();}
function updateRowVals(){for(const b of bodies)if(b.rowV&&b.rowV.isConnected)b.rowV.textContent=b.id==='sun'?'':b.p?fAU(nrm(b.p)):'—';}
$('#q').addEventListener('input',renderRows);
function renderEvents(){const ep=$('#evPane');ep.innerHTML='';let nextMarked=false;
  for(const [d,id,t] of EVENTS){const ej=D(d),fut=ej>jdOf(Date.now());const b=document.createElement('button');b.className='ev'+(fut?' fut':'');
    if(fut&&!nextMarked){b.classList.add('now');nextMarked=true;}
    const tm=document.createElement('time');tm.textContent=new Date(msOf(ej)).toLocaleDateString('sk-SK',{month:'numeric',year:'numeric'});const sp=document.createElement('span');sp.textContent=t;b.append(tm,sp);
    b.onclick=()=>{simMs=msOf(ej);playing=false;syncPlay();select(id,true);if(innerWidth<=820)togglePanel('list',false);};ep.appendChild(b);}}
renderEvents();
$('#tabObj').onclick=()=>{$('#tabObj').setAttribute('aria-pressed','true');$('#tabEv').setAttribute('aria-pressed','false');$('#objPane').style.display='flex';$('#evPane').hidden=true;};
$('#tabEv').onclick=()=>{$('#tabEv').setAttribute('aria-pressed','true');$('#tabObj').setAttribute('aria-pressed','false');$('#objPane').style.display='none';$('#evPane').hidden=false;};
function togglePanel(name,force){const p=$('#'+name),btn=name==='list'?$('#bList'):$('#bLayers'),open=force!=null?force:p.hidden;
  p.hidden=!open;btn.setAttribute('aria-pressed',String(open));
  const other=name==='list'?'layers':'list';if(open){$('#'+other).hidden=true;(other==='list'?$('#bList'):$('#bLayers')).setAttribute('aria-pressed','false');}
  if(open&&name==='list')renderRows();}
$('#bList').onclick=()=>togglePanel('list');$('#bLayers').onclick=()=>togglePanel('layers');
document.querySelectorAll('[data-close]').forEach(b=>b.onclick=()=>togglePanel(b.dataset.close,false));
$('#bHome').onclick=()=>{follow=false;flying=false;syncFollow();controls.target.set(0,0,0);camera.position.copy(HOME());};
$('#iClose').onclick=()=>select(null);
$('#aFollow').onclick=()=>{follow=!follow;if(follow)flying=false;syncFollow();};
$('#aPeri').onclick=()=>{if(!sel)return;simMs=Math.max(MIN_MS,Math.min(MAX_MS,msOf(periJd(sel))));playing=false;syncPlay();follow=true;syncFollow();};
$('#handle').onclick=()=>$('#info').classList.toggle('open');
$('#info .info-h').addEventListener('click',e=>{if(innerWidth<=820&&!e.target.closest('button'))$('#info').classList.toggle('open');});
function sw(id,fn){const el=$('#'+id);el.onclick=()=>{const v=el.getAttribute('aria-checked')!=='true';el.setAttribute('aria-checked',String(v));fn(v);};}
sw('swLog',v=>{logScale=v;sizeSun();rescaleLines();buildGrid();buildZod();zodGroup.visible=!!show.zod;zodLbls.forEach(l=>l.el.style.display=show.zod?'':'none');gridGroup.visible=show.grid;ringLbls.forEach(l=>l.el.style.display=show.grid?'':'none');
  if(!follow){controls.target.set(0,0,0);camera.position.copy(HOME());}else if(sel){const r=sel.p?nrm(sel.p):0;flyDist=Math.max(2.5,Math.min(140,sR(r)*.32));flying=true;}});
sw('swZod',v=>{show.zod=v;zodGroup.visible=v;zodLbls.forEach(l=>l.el.style.display=v?'':'none');});
sw('swGlobe',v=>{show.globe=v;});sw('swOrb',v=>{show.orb=v;});sw('swLbl',v=>{show.lbl=v;});sw('swBelt',v=>{show.belt=v;belts.forEach(b=>b.pts.visible=v);});
sw('swGrid',v=>{show.grid=v;gridGroup.visible=v;ringLbls.forEach(l=>l.el.style.display=v?'':'none');});

// ---------- time dock ----------
const tl=$('#tl');let dragging=false;
const yearOf=ms=>1970+ms/31557600000,msOfYear=y=>(y-1970)*31557600000;
function setTicks(){const t=$('#ticks');t.innerHTML='';const lo=+tl.min,hi=+tl.max,ny=yearOf(Date.now());
  for(const y of [1980,2000,2040,2060]){const s=document.createElement('span');s.style.left=((y-lo)/(hi-lo)*100)+'%';s.textContent=y;t.appendChild(s);}
  const s=document.createElement('span');s.className='today';s.style.left=((ny-lo)/(hi-lo)*100)+'%';s.textContent='dnes';t.appendChild(s);}
setTicks();
tl.addEventListener('input',()=>{dragging=true;simMs=msOfYear(+tl.value);});
tl.addEventListener('change',()=>{dragging=false;});
function syncPlay(){$('#play').setAttribute('aria-label',playing?'Pozastaviť':'Spustiť');
  $('#playIco').innerHTML=playing?'<rect x="4" y="3.5" width="3.4" height="11" rx="1"/><rect x="10.6" y="3.5" width="3.4" height="11" rx="1"/>':'<path d="M5 3.2v11.6L15 9z"/>';
  const s=SPEEDS[speedIdx];$('#spd').innerHTML=s[1]+'<small>'+(speedIdx===REAL?'reálny čas':s[0]<0?'dozadu':'zrýchlene')+'</small>';}
$('#play').onclick=()=>{playing=!playing;syncPlay();};
$('#slower').onclick=()=>{speedIdx=Math.max(0,speedIdx-1);playing=true;syncPlay();};
$('#faster').onclick=()=>{speedIdx=Math.min(SPEEDS.length-1,speedIdx+1);playing=true;syncPlay();};
$('#now').onclick=()=>{simMs=Date.now();speedIdx=REAL;playing=true;syncPlay();};
addEventListener('keydown',e=>{const tg=e.target;if(tg&&(/^(INPUT|TEXTAREA|SELECT|BUTTON)$/.test(tg.tagName)||tg.isContentEditable))return;if(e.metaKey||e.ctrlKey||e.altKey)return;if(document.body.classList.contains('astro-open'))return;if(e.code==='Space'){e.preventDefault();playing=!playing;syncPlay();}else if(e.key==='.')$('#faster').click();else if(e.key===',')$('#slower').click();else if(e.key==='h'||e.key==='H')$('#bHome').click();else if(e.key==='/'){e.preventDefault();openPal('');}else if(e.key==='Escape'){if(!$('#pal').hidden)closePal();else if(sel)select(null);}});
syncPlay();

// ---------- resize ----------
function resize(){const w=innerWidth,h=innerHeight;renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();}
addEventListener('resize',resize);resize();

// ---------- frame ----------
let last=performance.now(),uiT=0,rowT=0;const tail0=new THREE.Vector3(),tail1=new THREE.Vector3();
let paused=false;
function frame(t){requestAnimationFrame(frame);const raw=(t-last)/1000,dt=speedIdx===REAL?Math.min(3600,raw):Math.min(.1,raw);last=t;
  if(playing&&!dragging)simMs+=dt*1000*SPEEDS[speedIdx][0];
  if(paused)return;
  if(simMs<MIN_MS||simMs>MAX_MS){simMs=Math.max(MIN_MS,Math.min(MAX_MS,simMs));playing=false;syncPlay();}
  jd=jdOf(simMs);
  if(Math.abs(jd-linesAt)>365.25*25)buildAllLines();
  const now=jd-J2000;
  for(const b of bodies){const L=locate(b,jd),p=L.p;b.p=p;b.loc=L;b.vis=!!p&&catOn[b.cat];if(p)toS(p,b.s);
    if(b.marker){b.marker.visible=b.vis;if(b.vis){b.marker.position.copy(b.s);const k=sel===b?1.25:1;b.marker.scale.set(b.size*k,b.size*k,1);}}
    if(b.line){b.line.visible=show.orb&&catOn[b.cat]&&(b.cat!=='probe'||!!p||jd<D(b.launch));b.line.material.uniforms.uNow.value=now;b.line.material.uniforms.uOp.value=sel===b?1:(sel?.26:.42);}
    if(b.tail){const r=p?nrm(p):99;b.tail.visible=b.vis&&r<6;if(b.tail.visible){const len=Math.min(sR(r)*.35,(logScale?7:2.2)/(r*r)+.4);tail0.copy(b.s);tail1.copy(b.s).setLength(b.s.length()+len);
      const a=b.tail.geometry.attributes.position.array;a[0]=tail0.x;a[1]=tail0.y;a[2]=tail0.z;a[3]=tail1.x;a[4]=tail1.y;a[5]=tail1.z;b.tail.geometry.attributes.position.needsUpdate=true;}}
  }
  BODY.sun.vis=true;
  {const h=innerHeight;for(const id in GLOBES){const b=BODY[id],px=updateGlobe(b,h);
      if(id==='sun'){const k=px?Math.max(.18,1-px/60):1;sunCore.material.opacity=k;}
      else if(b.marker&&px){b.marker.visible=px<5;}}}
  if(show.belt)updateBelts(jd);
  // follow
  if(sel&&follow&&sel.p){const d=tmpV.copy(sel.s).sub(controls.target);
    if(flying){d.multiplyScalar(.12);const off=camera.position.clone().sub(controls.target),L=off.length(),nl=L+(flyDist-L)*.1;camera.position.add(d);controls.target.add(d);off.setLength(nl);camera.position.copy(controls.target).add(off);
      if(tmpV.copy(sel.s).sub(controls.target).length()<.02&&Math.abs(nl-flyDist)<.05*flyDist)flying=false;}
    else{camera.position.add(d);controls.target.add(d);}}
  if(sel&&sel.vis&&!(sel.globe&&sel.globe.visible&&camera.position.distanceTo(sel.globe.position)<GLOBES[sel.id].r*globeScale()*40)){selRing.visible=true;selRing.position.copy(sel.id==='sun'?sel.s.set(0,0,0):sel.s);const s=(sel.id==='sun'?.09:Math.max(.05,sel.size*2.2))*(1+.06*Math.sin(t/400));selRing.scale.set(s,s,1);}else selRing.visible=false;
  controls.update();sky.position.copy(camera.position);
  placeLabels();
  renderer.render(scene,camera);
  if(t-uiT>120){uiT=t;updateClock();updateSrc();wantWindow();if(sel&&sel.loc&&sel.loc.k!==sel._lk){sel._lk=sel.loc.k;updateInfo(true);}if(!dragging){tl.value=yearOf(simMs);}tl.style.setProperty('--p',((yearOf(simMs)-tl.min)/(tl.max-tl.min)*100)+'%');updateInfo(false);}
  if(t-rowT>1000){rowT=t;if(!$('#list').hidden)updateRowVals();if(sel)updateInfo(true);}
}
function ago(ms){const m=Math.round((Date.now()-ms)/60000);return m<1?'práve teraz':m<60?'pred '+m+' min':'pred '+Math.round(m/60)+' h';}
function updateSrc(){const el=$('#src'),tx=$('#src span');
  if(jpl.mode==='offline'){el.dataset.k='model';tx.textContent='Offline · analytický model';}
  else if(jpl.mode==='loading'){el.dataset.k='track';tx.textContent='JPL Horizons · načítava '+(jpl.ok+jpl.fail)+'/'+jpl.total;}
  else if(jpl.mode==='error'){el.dataset.k='model';tx.textContent='JPL nedostupné · analytický model';}
  else{el.dataset.k='live';tx.innerHTML='JPL Horizons · '+jpl.ok+'/'+jpl.total+(jpl.oldest?'<span class="utc"> · '+ago(jpl.oldest)+'</span>':'');}}
function updateClock(){const d=new Date(simMs);$('#cDate').textContent=d.toLocaleDateString('sk-SK',{day:'numeric',month:'long',year:'numeric'});
  $('#cTime').innerHTML=d.toLocaleTimeString('sk-SK',{hour:'2-digit',minute:'2-digit',second:'2-digit'})+'<span class="utc"> · UTC '+d.toISOString().slice(11,16)+'</span>';
  const m=$('#mode'),live=playing&&speedIdx===REAL&&Math.abs(simMs-Date.now())<5000;
  m.className='pill '+(live?'live':'sim');m.textContent=live?'Naživo':playing?'Simulácia':'Pozastavené';}
const placed=[];
function placeLabels(){const w=innerWidth,h=innerHeight;placed.length=0;const items=[];
  for(const b of bodies){const el=b.lbl;if(!b.vis||!show.lbl&&b!==sel){el.style.visibility='hidden';continue;}
    tmpV.copy(b.id==='sun'?tmpV.set(0,0,0):b.s).project(camera);if(tmpV.z>1||tmpV.x<-1.1||tmpV.x>1.1||tmpV.y<-1.1||tmpV.y>1.1){el.style.visibility='hidden';continue;}
    if(!b.lw)b.lw=el.offsetWidth||60;items.push({b,x:(tmpV.x*.5+.5)*w,y:(-tmpV.y*.5+.5)*h,p:b===sel?99:b.pri});}
  items.sort((a,b)=>b.p-a.p);
  for(const it of items){const off=it.b.id==='sun'?16:9,r={x:it.x+off,y:it.y-9,w:it.b.lw,h:18};let hit=false;
    for(const q of placed)if(r.x<q.x+q.w&&r.x+r.w>q.x&&r.y<q.y+q.h&&r.y+r.h>q.y){hit=true;break;}
    if(hit){it.b.lbl.style.visibility='hidden';continue;}placed.push(r);it.b.lbl.style.visibility='visible';it.b.lbl.style.transform='translate('+r.x.toFixed(1)+'px,'+r.y.toFixed(1)+'px)';}
  if(show.zod)for(const l of zodLbls){const R0=zodR()*1.1,a=l.lon*DEG;tmpV.set(Math.cos(a)*R0,0,-Math.sin(a)*R0).project(camera);if(tmpV.z>1){l.el.style.visibility='hidden';continue;}
    l.el.style.visibility='visible';l.el.style.transform='translate('+((tmpV.x*.5+.5)*w-20).toFixed(1)+'px,'+((-tmpV.y*.5+.5)*h-9).toFixed(1)+'px)';}
  if(show.grid)for(const l of ringLbls){const s=l.eq?tmpV.set(sR(l.r),0,0):tmpV.set(Math.cos(-.62)*sR(l.r),0,Math.sin(-.62)*sR(l.r));s.project(camera);
    if(s.z>1){l.el.style.visibility='hidden';continue;}const x=(s.x*.5+.5)*w,y=(-s.y*.5+.5)*h;let hit=false;const r={x:x+4,y:y-6,w:90,h:12};
    for(const q of placed)if(r.x<q.x+q.w&&r.x+r.w>q.x&&r.y<q.y+q.h&&r.y+r.h>q.y){hit=true;break;}
    l.el.style.visibility=hit?'hidden':'visible';l.el.style.transform='translate('+r.x.toFixed(1)+'px,'+r.y.toFixed(1)+'px)';}}

// ---------- actions on the info panel ----------
$('#aClose').onclick=()=>{if(!sel||!GLOBES[sel.id])return;follow=true;flyDist=GLOBES[sel.id].r*globeScale()*4.4;flying=true;if(reduce){const off=camera.position.clone().sub(controls.target).setLength(flyDist);camera.position.copy(controls.target).add(off);flying=false;}syncFollow();};
let toastT=null;function toast(msg){const t=$('#toast');t.textContent=msg;t.hidden=false;clearTimeout(toastT);toastT=setTimeout(()=>{t.hidden=true;},2600);}
if(window.top!==window.self)$('#aLink').hidden=true; // inside an embedding frame the address is not the shareable one
$('#aLink').onclick=()=>{if(!sel)return;const url=location.origin+location.pathname+'#'+sel.id;
  try{navigator.clipboard.writeText(url).then(()=>toast('Odkaz na '+sel.name+' je skopírovaný'),()=>toast(url));}catch(e){toast(url);}};
function setTime(ms,stop){simMs=Math.max(MIN_MS,Math.min(MAX_MS,ms));if(stop){playing=false;}syncPlay();}

// ---------- command palette ----------
const norm=s=>s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'');
let palItems=[],palIdx=0;
function parseDate(q){let m=q.match(/^(\d{1,2})\s*[.\/]\s*(\d{1,2})\s*[.\/]\s*(\d{4})$/);if(m)return Date.UTC(+m[3],+m[2]-1,+m[1],12);
  m=q.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);if(m)return Date.UTC(+m[1],+m[2]-1,+m[3],12);
  m=q.match(/^(\d{1,2})\s*[.\/]\s*(\d{4})$/);if(m)return Date.UTC(+m[2],+m[1]-1,1,12);
  m=q.match(/^(\d{4})$/);if(m)return Date.UTC(+m[1],0,1,12);return null;}
function palBuild(q){const n=norm(q.trim()),out=[];
  const d=parseDate(q.trim());if(d!=null&&d>=MIN_MS&&d<=MAX_MS)out.push({ico:'◷',t:'Skočiť na '+new Date(d).toLocaleDateString('sk-SK',{day:'numeric',month:'long',year:'numeric'}),s:'Časová os',run:()=>setTime(d,true)});
  for(const b of bodies){const hay=norm(b.name+' '+(b.alt||'')+' '+(CATS[b.cat].one||CATS[b.cat].n));if(!n||hay.includes(n))out.push({dot:b.col,t:b.name,s:(b.alt?b.alt+' · ':'')+(b.cat==='star'?'Hviezda':CATS[b.cat].one),rank:n&&norm(b.name).startsWith(n)?0:1,run:()=>select(b.id,true)});}
  out.sort((a,b)=>(a.rank||0)-(b.rank||0));
  if(n)for(const [dd,id,t] of EVENTS){if(norm(t).includes(n))out.push({ico:'◆',t,s:'Udalosť · '+new Date(msOf(D(dd))).toLocaleDateString('sk-SK',{day:'numeric',month:'numeric',year:'numeric'}),run:()=>{setTime(msOf(D(dd)),true);select(id,true);}});}
  const cmds=[['Horoskop: dnes','horoskop dnes astrologia denny',()=>window.EPH_ASTRO&&EPH_ASTRO.open('today')],['Horoskop: obdobie (12 mesiacov)','horoskop obdobie tranzity rok',()=>window.EPH_ASTRO&&EPH_ASTRO.open('period')],['Horoskop: môj horoskop','natal kruh planety domy aspekty',()=>window.EPH_ASTRO&&EPH_ASTRO.open('me')],['Horoskop: sprievodca','chat sprievodca otazka',()=>window.EPH_ASTRO&&EPH_ASTRO.open('chat')],
    ['Teraz (naživo)','teraz nazivo dnes live',()=>$('#now').click()],['Celkový pohľad','domov celkovy pohlad home',()=>$('#bHome').click()],['Zverokruh: zapnúť alebo vypnúť','zverokruh znamenia vrstva',()=>$('#swZod').click()],['Mierka: logaritmická alebo lineárna','mierka logaritmicka linearna',()=>$('#swLog').click()]];
  for(const [t,k,run] of cmds)if(!n?false:norm(t+' '+k).includes(n))out.push({ico:'↵',t,s:'Príkaz',run});
  if(!n)for(const [t,k,run] of cmds.slice(0,5))out.push({ico:'↵',t,s:'Príkaz',run});
  return out.slice(0,40);}
function palRender(){const L=$('#palList');palItems=palBuild($('#palIn').value);palIdx=Math.min(palIdx,Math.max(0,palItems.length-1));L.innerHTML='';
  if(!palItems.length){L.innerHTML='<div class="pal-empty">Nič som nenašiel. Skús názov objektu alebo dátum v tvare 13. 4. 2029.</div>';return;}
  palItems.forEach((it,i)=>{const b=document.createElement('button');b.className='pal-row'+(i===palIdx?' on':'');b.setAttribute('role','option');
    const ic=document.createElement('span');ic.className='pal-ico';if(it.dot){ic.style.background=it.dot;ic.classList.add('dot');}else ic.textContent=it.ico;
    const tx=document.createElement('span');tx.className='pal-t';tx.textContent=it.t;const sm=document.createElement('small');sm.textContent=it.s;b.append(ic,tx,sm);
    b.onclick=()=>{closePal();it.run();};L.appendChild(b);});
  const on=L.querySelector('.on');if(on)on.scrollIntoView({block:'nearest'});}
function openPal(q){togglePanel('list',false);togglePanel('layers',false);$('#pal').hidden=false;const i=$('#palIn');i.value=q||'';palIdx=0;palRender();i.focus();}
function closePal(){$('#pal').hidden=true;}
$('#palIn').addEventListener('input',()=>{palIdx=0;palRender();});
$('#palIn').addEventListener('keydown',e=>{if(e.key==='ArrowDown'){e.preventDefault();palIdx=Math.min(palItems.length-1,palIdx+1);palRender();}else if(e.key==='ArrowUp'){e.preventDefault();palIdx=Math.max(0,palIdx-1);palRender();}
  else if(e.key==='Enter'){e.preventDefault();const it=palItems[palIdx];if(it){closePal();it.run();}}else if(e.key==='Escape'){e.preventDefault();closePal();}});
$('#pal').addEventListener('pointerdown',e=>{if(e.target.id==='pal')closePal();});
$('#bSearch').onclick=()=>openPal('');$('#cDate').onclick=()=>openPal('');
addEventListener('keydown',e=>{if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='k'&&!document.body.classList.contains('astro-open')){e.preventDefault();openPal('');}});

window.EPH={getSimMs:()=>simMs,goLive:()=>$('#now').click(),setPaused:v=>{paused=!!v;if(!v)last=performance.now();},select,setTime};
if(window.AstroCalc)AstroCalc.setChironSource(t=>{const J=JPL.chiron;return J?(herm(J.live,t)||herm(J.track,t)):null;});
for(const b of bodies){const L=locate(b,jd);b.p=L.p;b.loc=L;if(L.p)toS(L.p,b.s);}
function mapHash(){const h=location.hash.slice(1);if(BODY[h]&&(!sel||sel.id!==h))select(h,true);}
addEventListener('hashchange',mapHash);mapHash();

loadJpl();
requestAnimationFrame(frame);
})();
