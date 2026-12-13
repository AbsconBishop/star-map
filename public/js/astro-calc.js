// ===== Ephemeris · astro engine (tropical, geocentric, true ecliptic & equinox of date) =====
// Needs global `Astronomy` (astronomy-engine). No DOM.
const AstroCalc=(function(){
'use strict';
const A=(typeof Astronomy!=='undefined')?Astronomy:require('astronomy-engine');
const R=Math.PI/180, n360=x=>((x%360)+360)%360, n180=x=>{x=n360(x);return x>180?x-360:x;};
const sind=x=>Math.sin(x*R),cosd=x=>Math.cos(x*R),tand=x=>Math.tan(x*R),asind=x=>Math.asin(Math.max(-1,Math.min(1,x)))/R,atan2d=(y,x)=>Math.atan2(y,x)/R;

const BODIES=[
 {id:'sun',body:'Sun'},{id:'moon',body:'Moon'},{id:'mercury',body:'Mercury'},{id:'venus',body:'Venus'},{id:'mars',body:'Mars'},
 {id:'jupiter',body:'Jupiter'},{id:'saturn',body:'Saturn'},{id:'uranus',body:'Uranus'},{id:'neptune',body:'Neptune'},{id:'pluto',body:'Pluto'}];

// Chiron: heliocentric ecliptic J2000 vectors from JPL when available (setChironSource), else osculating elements (JPL, epoch 2026-Oct)
let chironSrc=null;
const CHIRON_EL={a:13.692,e:0.3790,i:6.93,O:209.30,w:339.25,tp:2468559.42}; // JPL SBDB (epoch 2026), fallback only; JPL vectors preferred
function setChironSource(fn){chironSrc=fn;}
function kepler(el,jd){const K=0.01720209895,n=K/Math.pow(el.a,1.5);let M=n*(jd-el.tp);M=((M+Math.PI)%(2*Math.PI)+2*Math.PI)%(2*Math.PI)-Math.PI;let E=M;
  for(let k=0;k<50;k++){const d=(E-el.e*Math.sin(E)-M)/(1-el.e*Math.cos(E));E-=d;if(Math.abs(d)<1e-13)break;}
  const xp=el.a*(Math.cos(E)-el.e),yp=el.a*Math.sqrt(1-el.e*el.e)*Math.sin(E),O=el.O*R,w=el.w*R,i=el.i*R,cO=Math.cos(O),sO=Math.sin(O),cw=Math.cos(w),sw=Math.sin(w),ci=Math.cos(i),si=Math.sin(i);
  return [(cO*cw-sO*sw*ci)*xp+(-cO*sw-sO*cw*ci)*yp,(sO*cw+cO*sw*ci)*xp+(-sO*sw+cO*cw*ci)*yp,(sw*si)*xp+(cw*si)*yp];}

const ECL_EQJ=A.Rotation_ECL_EQJ();
function eclOfDateFromEclJ2000(v,time){ // v: J2000 ecliptic [x,y,z] -> true ecliptic of date lon/lat
  const eq=A.RotateVector(ECL_EQJ,new A.Vector(v[0],v[1],v[2],time));const e=A.Ecliptic(eq);return {lon:e.elon,lat:e.elat,dist:Math.hypot(v[0],v[1],v[2])};}

function lonOf(id,time){
  if(id==='moon'){const m=A.EclipticGeoMoon(time);return {lon:n360(m.lon),lat:m.lat,dist:m.dist};}
  if(id==='sun'){const s=A.SunPosition(time);return {lon:n360(s.elon),lat:s.elat,dist:s.vec.Length()};}
  if(id==='chiron'){const jd=time.tt+2451545;let h=chironSrc&&chironSrc(jd);if(!h)h=kepler(CHIRON_EL,jd);
    const e=A.HelioVector(A.Body.Earth,time),ee=A.RotateVector(A.Rotation_EQJ_ECL(),e);return eclOfDateFromEclJ2000([h[0]-ee.x,h[1]-ee.y,h[2]-ee.z],time);}
  const b=BODIES.find(x=>x.id===id).body;const e=A.Ecliptic(A.GeoVector(A.Body[b],time,true));return {lon:n360(e.elon),lat:e.elat,dist:e.vec.Length()};}

function lunarArgs(T){ // Meeus ch.47, degrees
  return {D:297.8501921+445267.1114034*T-0.0018819*T*T+T*T*T/545868-T*T*T*T/113065000,
   M:357.5291092+35999.0502909*T-0.0001536*T*T+T*T*T/24490000,
   Mp:134.9633964+477198.8675055*T+0.0087414*T*T+T*T*T/69699-T*T*T*T/14712000,
   F:93.2720950+483202.0175233*T-0.0036539*T*T-T*T*T/3526000+T*T*T*T/863310000};}
function meanNode(T){return n360(125.0445479-1934.1362891*T+0.0020754*T*T+T*T*T/467441-T*T*T*T/60616000);}
function trueNode(T){const a=lunarArgs(T);return n360(meanNode(T)-1.4979*sind(2*(a.D-a.F))-0.1500*sind(a.M)-0.1226*sind(2*a.D)+0.1176*sind(2*a.F)-0.0801*sind(2*(a.Mp-a.F)));}

function oscNode(time){const st=A.GeoMoonState(time),rot=A.Rotation_EQJ_ECT(time);
  const r=A.RotateVector(rot,new A.Vector(st.x,st.y,st.z,time)),v=A.RotateVector(rot,new A.Vector(st.vx,st.vy,st.vz,time));
  const hx=r.y*v.z-r.z*v.y,hy=r.z*v.x-r.x*v.z;return n360(atan2d(hx,-hy));}
function meanLilith(T){return n360(83.3532465+4069.0137287*T-0.0103200*T*T-T*T*T/80053+T*T*T*T/18999000+180);}

const POINTS=['sun','moon','mercury','venus','mars','jupiter','saturn','uranus','neptune','pluto','chiron','node','lilith'];
function rawLon(id,time,dpsi){const T=time.tt/36525;
  if(id==='node')return {lon:oscNode(time),lat:0};
  if(id==='lilith'){const L=meanLilith(T),O=meanNode(T),u=L-O,i=5.1453964;return {lon:n360(O+atan2d(sind(u)*cosd(i),cosd(u))+dpsi),lat:asind(sind(u)*sind(i))};}
  return lonOf(id,time);}

function positions(date){const time=A.MakeTime(date),tilt=A.e_tilt(time),dpsi=tilt.dpsi/3600,out={};
  const h=1/24,t0=time.AddDays(-h),t1=time.AddDays(h);
  for(const id of POINTS){const p=rawLon(id,time,dpsi),a=rawLon(id,t0,dpsi).lon,b=rawLon(id,t1,dpsi).lon;
    out[id]={id,lon:p.lon,lat:p.lat||0,dist:p.dist,speed:n180(b-a)/(2*h)};}
  return {time,tilt,pos:out};}

// ---------- houses ----------
function ascFromRamc(ramc,eps,phi){return n360(atan2d(cosd(ramc),-(sind(ramc)*cosd(eps)+tand(phi)*sind(eps))));}
function mcFromRamc(ramc,eps){return n360(atan2d(sind(ramc),cosd(ramc)*cosd(eps)));}
function lonFromRa(ra,eps){return n360(atan2d(sind(ra),cosd(ra)*cosd(eps)));}
function placidusCusp(ramc,eps,phi,f,below){let ra=ramc+(below?180-f*90:f*90);
  for(let k=0;k<60;k++){const lam=lonFromRa(ra,eps),dec=asind(sind(eps)*sind(lam)),x=tand(phi)*tand(dec);if(Math.abs(x)>=1)return null;const ad=asind(x);
    const nra=below?ramc+180-f*(90-ad):ramc+f*(90+ad);if(Math.abs(n180(nra-ra))<1e-9){ra=nra;break;}ra=nra;}
  return lonFromRa(ra,eps);}
function houses(date,lat,lonE,system){const time=A.MakeTime(date),tilt=A.e_tilt(time),eps=tilt.tobl;
  const ramc=n360(A.SiderealTime(time)*15+lonE),mc=mcFromRamc(ramc,eps);let asc=ascFromRamc(ramc,eps,lat);
  let sys=system||'P',c=new Array(13),note=null;
  const polar=Math.abs(lat)>=90-eps;
  if((sys==='P'||sys==='K')&&polar){sys='O';note='Nad polárnym kruhom Placidus a Koch nie sú definované, použité sú domy Porphyry.';}
  if(sys==='P'){c[10]=mc;c[1]=asc;c[11]=placidusCusp(ramc,eps,lat,1/3,false);c[12]=placidusCusp(ramc,eps,lat,2/3,false);c[2]=placidusCusp(ramc,eps,lat,2/3,true);c[3]=placidusCusp(ramc,eps,lat,1/3,true);
    if([11,12,2,3].some(k=>c[k]==null)){sys='O';note='Placidus pre túto polohu nekonverguje, použité sú domy Porphyry.';}}
  if(sys==='K'){const sina=sind(mc)*sind(eps)/cosd(lat);
    if(Math.abs(sina)>=1){sys='O';note='Koch pre túto polohu nie je definovaný, použité sú domy Porphyry.';}
    else{const cosa=Math.sqrt(1-sina*sina),cc=Math.atan(tand(lat)/cosa)/R,ad3=asind(sind(cc)*sina)/3,A1=x=>ascFromRamc(x-90,eps,lat);
      c[10]=mc;c[1]=asc;c[11]=A1(ramc+30-2*ad3);c[12]=A1(ramc+60-ad3);c[2]=A1(ramc+120+ad3);c[3]=A1(ramc+150+2*ad3);}}
  if(sys==='O'){c[1]=asc;c[10]=mc;const q1=n360(asc-mc),q2=n360(mc+180-asc);c[11]=n360(mc+q1/3);c[12]=n360(mc+2*q1/3);c[2]=n360(asc+q2/3);c[3]=n360(asc+2*q2/3);}
  if(sys==='E'){for(let k=1;k<=12;k++)c[k]=n360(asc+30*(k-1));}
  if(sys==='W'){const s=Math.floor(asc/30)*30;for(let k=1;k<=12;k++)c[k]=n360(s+30*(k-1));}
  if(sys==='P'||sys==='K'||sys==='O'){c[4]=n360(c[10]+180);c[5]=n360(c[11]+180);c[6]=n360(c[12]+180);c[7]=n360(c[1]+180);c[8]=n360(c[2]+180);c[9]=n360(c[3]+180);}
  return {cusps:c,asc,mc,ramc,eps,system:sys,requested:system,note,vertexLat:lat};}
function houseOf(lon,cusps){for(let k=1;k<=12;k++){const a=cusps[k],b=cusps[k%12+1],w=n360(b-a),d=n360(lon-a);if(d<w||w===0&&d===0)return k;}return 1;}

// ---------- aspects ----------
const ASPECTS=[
 {id:'conj',angle:0,orb:8,major:true},{id:'opp',angle:180,orb:8,major:true},{id:'tri',angle:120,orb:7,major:true},{id:'sq',angle:90,orb:7,major:true},{id:'sext',angle:60,orb:5,major:true},
 {id:'qx',angle:150,orb:3},{id:'ssx',angle:30,orb:2},{id:'ssq',angle:45,orb:2},{id:'sesq',angle:135,orb:2},{id:'quin',angle:72,orb:1.5},{id:'bq',angle:144,orb:1.5}];
const ORB_FACTOR={sun:1.25,moon:1.25,mercury:1,venus:1,mars:1,jupiter:1,saturn:1,uranus:.85,neptune:.85,pluto:.85,chiron:.6,node:.6,lilith:.5,asc:.8,mc:.8};
function aspectBetween(a,b,opts){const sep=Math.abs(n180(a.lon-b.lon));let best=null;
  for(const asp of ASPECTS){if(opts.majorOnly&&!asp.major&&asp.id!=='qx')continue;
    const orbMax=opts.transit?opts.transitOrb(a,asp):asp.orb*Math.max(ORB_FACTOR[a.id]||1,ORB_FACTOR[b.id]||1),orb=Math.abs(sep-asp.angle);
    if(orb<=orbMax&&(!best||orb<best.orb))best={asp,orb,orbMax};}
  if(!best)return null;
  // applying: separation moving toward exact angle
  const dt=0.01,va=a.speed||0,vb=b.speed||0,sep2=Math.abs(n180((a.lon+va*dt)-(b.lon+vb*dt))),orb2=Math.abs(sep2-best.asp.angle);
  return {a:a.id,b:b.id,type:best.asp.id,angle:best.asp.angle,orb:best.orb,orbMax:best.orbMax,applying:orb2<best.orb,exactness:1-best.orb/best.orbMax};}
function natalAspects(pts){const ids=Object.keys(pts),out=[];
  for(let i=0;i<ids.length;i++)for(let j=i+1;j<ids.length;j++){const a=pts[ids[i]],b=pts[ids[j]];if((a.id==='node'&&b.id==='lilith')||(a.id==='asc'&&b.id==='mc'))continue;
    const x=aspectBetween(a,b,{});if(x)out.push(x);}
  return out.sort((p,q)=>p.orb-q.orb);}
const TRANSIT_ORB={moon:2,sun:1.5,mercury:1.5,venus:1.5,mars:1.5,jupiter:2,saturn:2,uranus:2,neptune:2,pluto:2,chiron:1.5,node:1.5,lilith:1};
function transitAspects(tr,natal){const out=[];
  for(const a of Object.values(tr)){if(a.id==='lilith')continue;for(const b of Object.values(natal)){
    const x=aspectBetween(a,{...b,speed:0},{transit:true,majorOnly:true,transitOrb:(p,asp)=>(TRANSIT_ORB[p.id]||1.5)*(asp.major?1:.5)});
    if(x){x.transit=true;out.push(x);}}}
  return out;}

// ---------- timing of a transit (enter / exact / leave) ----------
// Signed deviation: an aspect of angle a is exact when (L - natal) == +a or -a. Each branch is tracked separately,
// which also gives exact hits for conjunctions and oppositions (an unsigned |sep|-a never changes sign there).
const STEP={moon:1/24,sun:.25,mercury:.25,venus:.25,mars:.5,jupiter:1,saturn:1,chiron:2,node:2,uranus:2,neptune:3,pluto:3};
const SPAN={moon:2,sun:40,mercury:60,venus:60,mars:120,jupiter:400,saturn:700,chiron:900,node:200,uranus:1400,neptune:1400,pluto:1400};
function trLon(id,time){return id==='node'?oscNode(time):lonOf(id,time).lon;}
function transitWindow(trId,natalLon,angle,orb,date){const step=STEP[trId]||1,span=SPAN[trId]||400,t0=A.MakeTime(date);
  const L0=trLon(trId,t0),sig=(angle===0||angle===180)?1:(Math.abs(n180(L0-natalLon-angle))<=Math.abs(n180(L0-natalLon+angle))?1:-1);
  const g=t=>n180(trLon(trId,t0.AddDays(t))-natalLon-sig*angle);
  let start=null,end=null;const exact=[];
  for(let t=-step;t>=-span;t-=step){if(Math.abs(g(t))>orb){start=t+step;break;}}
  for(let t=step;t<=span;t+=step){if(Math.abs(g(t))>orb){end=t-step;break;}}
  const lo=start==null?-span:start,hi=end==null?span:end;let pd=g(lo);
  for(let t=lo+step;t<=hi+1e-9;t+=step){const d=g(t);if((pd<0)!==(d<0)&&Math.abs(pd-d)<90){let a=t-step,b=t,fa=pd;for(let k=0;k<30;k++){const m=(a+b)/2,fm=g(m);if((fa<0)===(fm<0)){a=m;fa=fm;}else b=m;}exact.push((a+b)/2);}pd=d;}
  const ms=d=>new Date(date.getTime()+d*864e5);
  return {start:start==null?null:ms(lo),end:end==null?null:ms(hi),exact:exact.map(ms)};}

// ---------- forecast: slow transits to natal points over a period ----------
const FC_PLANETS=['jupiter','saturn','uranus','neptune','pluto'];
const FC_ASPECTS=[['conj',0],['sext',60],['sq',90],['tri',120],['opp',180]];
function sampleLons(ids,start,days){const t0=A.MakeTime(start),out={};for(const id of ids)out[id]=new Float64Array(days+1);
  for(let d=0;d<=days;d++){const t=t0.AddDays(d);for(const id of ids)out[id][d]=trLon(id,t);}return out;}
function forecast(natalPts,start,days,orb){orb=orb||2;const S=sampleLons(FC_PLANETS,start,days),ev=[],dayMs=864e5,t0=start.getTime();
  const targets=['sun','moon','mercury','venus','mars','jupiter','saturn','asc','mc'].filter(k=>natalPts[k]);
  for(const a of FC_PLANETS){const L=S[a];for(const b of targets){const nl=natalPts[b].lon;if(a===b)continue;
    for(const [type,ang] of FC_ASPECTS){for(const sig of (ang===0||ang===180)?[1]:[1,-1]){
      let seg=null;const close=(endIdx,open)=>{seg.end=open?null:new Date(t0+endIdx*dayMs);ev.push(seg);seg=null;};
      let pg=null;
      for(let d=0;d<=days;d++){const g=n180(L[d]-nl-sig*ang),inside=Math.abs(g)<=orb;
        if(inside){if(!seg)seg={a,b,type,angle:ang,start:d===0?null:new Date(t0+d*dayMs),exact:[],minOrb:99,i0:d};
          if(Math.abs(g)<seg.minOrb)seg.minOrb=Math.abs(g);
          if(pg!=null&&(pg<0)!==(g<0)&&Math.abs(pg-g)<10){const f=pg/(pg-g);seg.exact.push(new Date(t0+(d-1+f)*dayMs));}
          seg.i1=d;}
        else if(seg)close(d-1,false);
        pg=inside?g:null;}
      if(seg)close(days,true);}}}}
  return ev;}
function stations(start,days){const ids=['mercury','venus','mars','jupiter','saturn'],S=sampleLons(ids,start,days+1),out=[],t0=start.getTime();
  for(const id of ids){const L=S[id];let pv=n180(L[1]-L[0]);const retro=[];let cur=pv<0?{id,start:null}:null;
    for(let d=1;d<=days;d++){const v=n180(L[d+1]-L[d]);
      if((pv<0)!==(v<0)){const when=new Date(t0+d*864e5);out.push({id,date:when,dir:v<0?'R':'D',lon:L[d]});}pv=v;}}
  return out.sort((p,q)=>p.date-q.date);}
function ingresses(start,days){const S=sampleLons(FC_PLANETS,start,days),out=[],t0=start.getTime();
  for(const id of FC_PLANETS){const L=S[id];for(let d=1;d<=days;d++){const s0=Math.floor(L[d-1]/30),s1=Math.floor(L[d]/30);if(s0!==s1)out.push({id,date:new Date(t0+d*864e5),sign:s1,retro:n180(L[d]-L[d-1])<0});}}
  return out.sort((p,q)=>p.date-q.date);}
function houseTrack(ids,cusps,start,days){const S=sampleLons(ids,start,days),out=[],t0=start.getTime(),at=d=>new Date(t0+d*864e5);
  for(const id of ids){let h=houseOf(S[id][0],cusps),from=0;for(let d=1;d<=days;d++){const k=houseOf(S[id][d],cusps);if(k!==h){out.push({id,house:h,from:from?at(from):null,to:at(d)});h=k;from=d;}}
    out.push({id,house:h,from:from?at(from):null,to:null});}return out;}
function lunations(start,days){const out=[],end=start.getTime()+days*864e5;let q=A.SearchMoonQuarter(start);
  const sol=[],lun=[];try{let e=A.SearchGlobalSolarEclipse(start);while(e.peak.date.getTime()<end+864e5){sol.push(e);e=A.NextGlobalSolarEclipse(e.peak);}
    let l=A.SearchLunarEclipse(start);while(l.peak.date.getTime()<end+864e5){lun.push(l);l=A.NextLunarEclipse(l.peak);}}catch(e){}
  while(q.time.date.getTime()<end){const d=q.time.date,m=A.EclipticGeoMoon(q.time);const o={date:d,quarter:q.quarter,lon:n360(m.lon)};
    if(q.quarter===0){const e=sol.find(x=>Math.abs(x.peak.date-d)<864e5);if(e)o.eclipse=e.kind;}
    if(q.quarter===2){const e=lun.find(x=>Math.abs(x.peak.date-d)<864e5);if(e)o.eclipse=e.kind;}
    out.push(o);q=A.NextMoonQuarter(q);}
  return out;}
// Moon + Sun longitudes sampled hourly for one local day (25 samples) - feeds the daily scan
function moonDay(t0,hours){const m=new Float64Array(hours+1),s=new Float64Array(hours+1);for(let h=0;h<=hours;h++){const x=moonSun(new Date(t0.getTime()+h*36e5));m[h]=x.moon;s[h]=x.sun;}return {m,s};}

// ---------- traditional doctrine ----------
const SIGN_RULER=['mars','venus','mercury','moon','sun','mercury','venus','mars','jupiter','saturn','saturn','jupiter'];
const MODERN_RULER=['mars','venus','mercury','moon','sun','mercury','venus','pluto','jupiter','uranus','neptune','neptune'];
const EXALT={sun:[0,19],moon:[1,3],mercury:[5,15],venus:[11,27],mars:[9,28],jupiter:[3,15],saturn:[6,21]};
const TRIP={fire:['sun','jupiter','saturn'],earth:['venus','moon','mars'],air:['saturn','mercury','jupiter'],water:['venus','mars','moon']};
const ELEMENT=['fire','earth','air','water'],MODALITY=['cardinal','fixed','mutable'];
// Egyptian terms (bounds): per sign [planet, end degree]
const TERMS=[[['jupiter',6],['venus',12],['mercury',20],['mars',25],['saturn',30]],[['venus',8],['mercury',14],['jupiter',22],['saturn',27],['mars',30]],[['mercury',6],['jupiter',12],['venus',17],['mars',24],['saturn',30]],[['mars',7],['venus',13],['mercury',19],['jupiter',26],['saturn',30]],[['jupiter',6],['venus',11],['saturn',18],['mercury',24],['mars',30]],[['mercury',7],['venus',17],['jupiter',21],['mars',28],['saturn',30]],
 [['saturn',6],['mercury',14],['jupiter',21],['venus',28],['mars',30]],[['mars',7],['venus',11],['mercury',19],['jupiter',24],['saturn',30]],[['jupiter',12],['venus',17],['mercury',21],['saturn',26],['mars',30]],[['mercury',7],['jupiter',14],['venus',22],['saturn',26],['mars',30]],[['mercury',7],['venus',13],['jupiter',20],['mars',25],['saturn',30]],[['venus',12],['jupiter',16],['mercury',19],['mars',28],['saturn',30]]];
const CHALDEAN=['saturn','jupiter','mars','sun','venus','mercury','moon'];
function faceRuler(lon){const k=Math.floor(n360(lon)/10);return CHALDEAN[(k+2)%7];} // 0° Aries = Mars
function dignities(id,lon,isDay){const s=Math.floor(n360(lon)/30),deg=n360(lon)-s*30,r=[];let score=0;
  const trad=['sun','moon','mercury','venus','mars','jupiter','saturn'].includes(id);
  if(SIGN_RULER[s]===id||MODERN_RULER[s]===id){r.push('domicile');score+=5;}
  if(SIGN_RULER[(s+6)%12]===id||MODERN_RULER[(s+6)%12]===id){r.push('detriment');score-=5;}
  if(EXALT[id]&&EXALT[id][0]===s){r.push('exaltation');score+=4;}
  if(EXALT[id]&&(EXALT[id][0]+6)%12===s){r.push('fall');score-=4;}
  if(trad){const t=TRIP[ELEMENT[s%4]];if(t[isDay?0:1]===id||t[2]===id){r.push('triplicity');score+=3;}
    if(TERMS[s].find(([p,e])=>deg<e)[0]===id){r.push('term');score+=2;}
    if(faceRuler(lon)===id){r.push('face');score+=1;}
    if(!r.length||r.every(x=>x==='detriment'||x==='fall')){r.push('peregrine');score-=5;}}
  return {list:r,score};}

// ---------- patterns ----------
function patterns(pts,asps,cusps){const out=[],has=(a,b,t)=>asps.some(x=>x.type===t&&((x.a===a&&x.b===b)||(x.a===b&&x.b===a)));
  const ids=Object.keys(pts).filter(i=>!['lilith','node','chiron'].includes(i));
  for(let i=0;i<ids.length;i++)for(let j=i+1;j<ids.length;j++)for(let k=j+1;k<ids.length;k++){const [a,b,c]=[ids[i],ids[j],ids[k]];
    if(has(a,b,'tri')&&has(b,c,'tri')&&has(a,c,'tri'))out.push({type:'grandTrine',pts:[a,b,c]});
    for(const [x,y,z] of [[a,b,c],[a,c,b],[b,c,a]]){
      if(has(x,y,'opp')&&has(x,z,'sq')&&has(y,z,'sq'))out.push({type:'tSquare',pts:[x,y,z],apex:z});
      if(has(x,y,'sext')&&has(x,z,'qx')&&has(y,z,'qx'))out.push({type:'yod',pts:[x,y,z],apex:z});}}
  for(const g of out.filter(p=>p.type==='grandTrine'))for(const d of ids){if(g.pts.includes(d))continue;const opp=g.pts.find(p=>has(p,d,'opp'));
    if(opp&&g.pts.filter(p=>p!==opp).every(p=>has(p,d,'sext')))out.push({type:'kite',pts:[...g.pts,d],apex:d});}
  const ts=out.filter(p=>p.type==='tSquare');
  for(const t of ts)for(const d of ids){if(t.pts.includes(d))continue;if(has(d,t.apex,'opp')&&has(d,t.pts[0],'sq')&&has(d,t.pts[1],'sq')){const key=[...t.pts,d].sort().join();if(!out.some(o=>o.type==='grandCross'&&o.key===key))out.push({type:'grandCross',pts:[...t.pts,d],key});}}
  const personal=['sun','moon','mercury','venus','mars','jupiter','saturn','uranus','neptune','pluto'];
  const bySign={};for(const id of personal){const s=Math.floor(pts[id].lon/30);(bySign[s]=bySign[s]||[]).push(id);}
  for(const [s,l] of Object.entries(bySign))if(l.length>=3)out.push({type:'stellium',pts:l,sign:+s});
  if(cusps){const byH={};for(const id of personal){const h=houseOf(pts[id].lon,cusps);(byH[h]=byH[h]||[]).push(id);}
    for(const [h,l] of Object.entries(byH))if(l.length>=3)out.push({type:'stelliumHouse',pts:l,house:+h});}
  // dedupe identical sets
  const seen=new Set();return out.filter(p=>{const k=p.type+':'+[...p.pts].sort().join();if(seen.has(k))return false;seen.add(k);return true;});}

function balance(pts,hasTime){const el={fire:0,earth:0,air:0,water:0},mo={cardinal:0,fixed:0,mutable:0},w={sun:3,moon:3,asc:3,mercury:2,venus:2,mars:2,jupiter:1,saturn:1,uranus:.5,neptune:.5,pluto:.5,mc:1};
  for(const [id,p] of Object.entries(pts)){if(!w[id]||(!hasTime&&(id==='asc'||id==='mc')))continue;const s=Math.floor(p.lon/30);el[ELEMENT[s%4]]+=w[id];mo[MODALITY[s%3]]+=w[id];}
  return {el,mo};}

function moonPhase(sunLon,moonLon){const e=n360(moonLon-sunLon),idx=Math.floor(((e+22.5)%360)/45);return {elong:e,idx,illum:(1-cosd(e))/2};}

// ---------- local time -> UTC with historical tz rules (Intl) ----------
function tzOffsetMin(ms,tz){const f=new Intl.DateTimeFormat('en-US',{timeZone:tz,hourCycle:'h23',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit'});
  const p={};for(const x of f.formatToParts(new Date(ms)))p[x.type]=x.value;return (Date.UTC(+p.year,+p.month-1,+p.day,+p.hour%24,+p.minute,+p.second)-Math.floor(ms/1000)*1000)/60000;}
function localToUtc(y,mo,d,h,mi,s,tz){const guess=Date.UTC(y,mo-1,d,h,mi,s||0);let off=tzOffsetMin(guess,tz),utc=guess-off*60000;const off2=tzOffsetMin(utc,tz);if(off2!==off)utc=guess-off2*60000;return {date:new Date(utc),offsetMin:off2};}

// ---------- full chart ----------
function chart(date,lat,lonE,system,hasTime){const P=positions(date),pts={};
  for(const [k,v] of Object.entries(P.pos))pts[k]=v;
  let H=null;if(hasTime!==false&&lat!=null){H=houses(date,lat,lonE,system);pts.asc={id:'asc',lon:H.asc,speed:0};pts.mc={id:'mc',lon:H.mc,speed:0};}
  const sunAlt=H?(n360(pts.sun.lon-H.asc+360)%360):null; // day chart: Sun above horizon (houses 7-12)
  const isDay=H?(houseOf(pts.sun.lon,H.cusps)>=7):true;
  const asps=natalAspects(pts);
  return {date,lat,lonE,houses:H,pts,aspects:asps,isDay,patterns:patterns(pts,asps,H&&H.cusps),balance:balance(pts,!!H),
    dign:Object.fromEntries(['sun','moon','mercury','venus','mars','jupiter','saturn','uranus','neptune','pluto'].map(id=>[id,dignities(id,pts[id].lon,isDay)])),
    phase:moonPhase(pts.sun.lon,pts.moon.lon)};}

// ---------- life cycles: generational returns, Saturn chapters, yearly pressure/support ----------
const LIFE_IDS=['jupiter','saturn','uranus','neptune','pluto','chiron'];
const LIFE_W={pluto:3,neptune:2.6,uranus:2.2,saturn:1.8,jupiter:1.2,chiron:1,node:.8};
const LIFE_T={sun:1,moon:1,asc:1,mc:.7,mercury:.45,venus:.5,mars:.5};
function lifeEpisodes(L,target,orb,step,t0){const segs=[];let seg=null,pg=null;target=n360(target);
  for(let i=0;i<L.length;i++){const g=n180(L[i]-target),ins=Math.abs(g)<=orb;
    if(ins){if(!seg)seg={i0:i,i1:i,exact:[],min:99};seg.i1=i;if(Math.abs(g)<seg.min)seg.min=Math.abs(g);
      if(pg!=null&&(pg<0)!==(g<0))seg.exact.push(i-1+pg/(pg-g));}
    else if(seg){segs.push(seg);seg=null;}
    pg=ins?g:null;}
  if(seg)segs.push(seg);
  const out=[];for(const x of segs){const l=out[out.length-1];if(l&&(x.i0-l.i1)*step<=330){l.i1=x.i1;l.exact.push(...x.exact);l.min=Math.min(l.min,x.min);}else out.push(x);}
  const ms=i=>new Date(t0+i*step*864e5);
  return out.map(x=>({i0:x.i0,start:ms(x.i0),end:ms(x.i1),exact:x.exact.map(ms),minOrb:x.min}));}
function lifeline(pts,birth,years){const step=5,n=Math.ceil(years*365.25/step),tm=A.MakeTime(birth),t0=birth.getTime(),S={};
  for(const id of LIFE_IDS)S[id]=new Float64Array(n+1);S.node=new Float64Array(n+1);
  for(let i=0;i<=n;i++){const t=tm.AddDays(i*step);for(const id of LIFE_IDS)S[id][i]=lonOf(id,t).lon;S.node[i]=meanNode(t.tt/36525);}
  const yr=365.2422*864e5,ageOf=d=>(d.getTime()-t0)/yr,bins={hard:new Float64Array(Math.ceil(years)+1),soft:new Float64Array(Math.ceil(years)+1)};
  const spread=(e,kind,w)=>{const a=ageOf(e.start),b=Math.max(ageOf(e.end),a+.08);for(let y=Math.floor(a);y<=Math.floor(b)&&y<bins.hard.length;y++){const ov=Math.min(b,y+1)-Math.max(a,y);if(ov>0)bins[kind][y]+=w*Math.min(1,ov);}};
  const each=(ang,fn)=>{for(const sig of (ang===0||ang===180)?[1]:[1,-1])fn(sig*ang);};
  // milestones: a planet returning to / squaring / opposing its own natal place
  const miles=[],MS=[['jupiter','conj',0,3,'soft',.8],['saturn','conj',0,3,'hard',.8],['saturn','sq',90,3,'hard',.6],['saturn','opp',180,3,'hard',.7],
    ['uranus','sq',90,2,'hard',.6],['uranus','opp',180,2,'hard',.8],['uranus','conj',0,2,'hard',.5],['neptune','sq',90,2,'hard',.7],['neptune','opp',180,2,'hard',.5],
    ['pluto','sq',90,2,'hard',.8],['chiron','conj',0,2,'hard',.5],['node','conj',0,2,null,0],['node','opp',180,2,null,0]];
  for(const [id,type,ang,orb,kind,w] of MS){const base=id==='node'?S.node[0]:S[id][0],list=[];
    each(ang,off=>{for(const e of lifeEpisodes(S[id],base+off,orb,step,t0)){if(ang===0&&e.i0===0)continue;list.push(e);}});
    list.sort((a,b)=>a.start-b.start);list.forEach((e,k)=>{const m={id,type,n:k+1,start:e.start,end:e.end,exact:e.exact,age:ageOf(e.exact[0]||e.start),kind};miles.push(m);if(kind)spread(e,kind,LIFE_W[id]*w);});}
  miles.sort((a,b)=>a.start-b.start);
  // slow transits to personal points over the whole life
  const trans=[],targets=Object.keys(LIFE_T).filter(k=>pts[k]);
  for(const a of ['jupiter','saturn','uranus','neptune','pluto'])for(const b of targets)for(const [type,ang] of FC_ASPECTS){
    const hard=type==='conj'||type==='sq'||type==='opp',kind=a==='jupiter'?(type==='sq'||type==='opp'?null:'soft'):(hard?'hard':'soft');if(!kind)continue;
    const w=LIFE_W[a]*LIFE_T[b]*(kind==='soft'&&a!=='jupiter'?.6:1);
    each(ang,off=>{for(const e of lifeEpisodes(S[a],pts[b].lon+off,2,step,t0)){trans.push({a,b,type,kind,w,start:e.start,end:e.end,exact:e.exact});spread(e,kind,w);}});}
  trans.sort((a,b)=>a.start-b.start);
  // Saturn over the four angles: ~7-year chapters
  let chapters=null;
  if(pts.asc&&pts.mc){const asc=pts.asc.lon,mc=pts.mc.lon,ANG=[asc,mc+180,asc+180,mc],cross=[];
    ANG.forEach((l,q)=>{for(const e of lifeEpisodes(S.saturn,l,1,step,t0)){if(e.i0===0)continue;cross.push({q,date:e.exact[0]||e.start});}});
    cross.sort((a,b)=>a.date-b.date);
    const a0=n360(S.saturn[0]-asc),ic=n360(mc+180-asc),m=n360(mc-asc);let q=a0<ic?0:a0<180?1:a0<m?2:3,from=birth;chapters=[];
    for(const c of cross){if(c.q===q)continue;chapters.push({q,from,to:c.date});q=c.q;from=c.date;}
    chapters.push({q,from,to:new Date(t0+n*step*864e5),open:true});}
  return {birth,years,miles,trans,chapters,hard:Array.from(bins.hard),soft:Array.from(bins.soft),end:new Date(t0+n*step*864e5)};}

function moonSun(date){const t=A.MakeTime(date);return {moon:n360(A.EclipticGeoMoon(t).lon),sun:n360(A.SunPosition(t).elon)};}
return {houseTrack,lifeline,forecast,stations,ingresses,lunations,moonDay,moonSun,positions,houses,houseOf,chart,natalAspects,transitAspects,transitWindow,dignities,moonPhase,localToUtc,setChironSource,ASPECTS,SIGN_RULER,MODERN_RULER,ELEMENT,MODALITY,n360,n180,POINTS};
})();
if(typeof module!=='undefined')module.exports=AstroCalc;
