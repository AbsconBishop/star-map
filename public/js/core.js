// ===== Ephemeris core: orbital mechanics + catalogue (no DOM) =====
const K=0.01720209895, MU=K*K, DEG=Math.PI/180, TAU=Math.PI*2, AU_KM=149597870.7, C_KMS=299792.458, J2000=2451545;
const jdOf=ms=>ms/864e5+2440587.5, msOf=jd=>(jd-2440587.5)*864e5;
const D=s=>jdOf(Date.parse(s.length===10?s+'T12:00:00Z':s+'Z'));
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const nrm=a=>Math.hypot(a[0],a[1],a[2]);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]);
const clamp1=x=>Math.max(-1,Math.min(1,x));

function rot(xp,yp,i,O,w){const cO=Math.cos(O),sO=Math.sin(O),cw=Math.cos(w),sw=Math.sin(w),ci=Math.cos(i),si=Math.sin(i);
  return [(cO*cw-sO*sw*ci)*xp+(-cO*sw-sO*cw*ci)*yp,(sO*cw+cO*sw*ci)*xp+(-sO*sw+cO*cw*ci)*yp,(sw*si)*xp+(cw*si)*yp];}
function solveE(M,e){M=((M+Math.PI)%TAU+TAU)%TAU-Math.PI;let E=e<0.8?M:Math.PI*(M<0?-1:1);
  for(let k=0;k<40;k++){const d=(E-e*Math.sin(E)-M)/(1-e*Math.cos(E));E-=d;if(Math.abs(d)<1e-12)break;}return E;}
function solveH(M,e){const s=M<0?-1:1,m=Math.abs(M);let H=Math.cbrt(6*m);
  for(let k=0;k<80;k++){const d=(e*Math.sinh(H)-H-m)/(e*Math.cosh(H)-1);H-=d;if(Math.abs(d)<1e-13)break;}return s*H;}
function ellXYZ(a,e,i,O,w,M){const E=solveE(M,e);return rot(a*(Math.cos(E)-e),a*Math.sqrt(1-e*e)*Math.sin(E),i,O,w);}
function kepXYZ(el,jd){const {q,e,i,O,w,tp}=el,a=q/(1-e);
  if(e<1){const n=K/Math.pow(a,1.5);return ellXYZ(a,e,i,O,w,n*(jd-tp));}
  const n=K/Math.pow(-a,1.5),H=solveH(n*(jd-tp),e);return rot(-a*(e-Math.cosh(H)),-a*Math.sqrt(e*e-1)*Math.sinh(H),i,O,w);}

// JPL "Approximate positions of the planets" (Standish), valid 1800–2050
const STD={
 mercury:[0.38709927,0.00000037,0.20563593,0.00001906,7.00497902,-0.00594749,252.25032350,149472.67411175,77.45779628,0.16047689,48.33076593,-0.12534081],
 venus:[0.72333566,0.00000390,0.00677672,-0.00004107,3.39467605,-0.00078890,181.97909950,58517.81538729,131.60246718,0.00268329,76.67984255,-0.27769418],
 earth:[1.00000261,0.00000562,0.01671123,-0.00004392,-0.00001531,-0.01294668,100.46457166,35999.37244981,102.93768193,0.32327364,0,0],
 mars:[1.52371034,0.00001847,0.09339410,0.00007882,1.84969142,-0.00813131,-4.55343205,19140.30268499,-23.94362959,0.44441088,49.55953891,-0.29257343],
 jupiter:[5.20288700,-0.00011607,0.04838624,-0.00013253,1.30439695,-0.00183714,34.39644051,3034.74612775,14.72847983,0.21252668,100.47390909,0.20469106],
 saturn:[9.53667594,-0.00125060,0.05386179,-0.00050991,2.48599187,0.00193609,49.95424423,1222.49362201,92.59887831,-0.41897216,113.66242448,-0.28867794],
 uranus:[19.18916464,-0.00196176,0.04725744,-0.00004397,0.77263783,-0.00242939,313.23810451,428.48202785,170.95427630,0.40805281,74.01692503,0.04240589],
 neptune:[30.06992276,0.00026291,0.00859048,0.00005105,1.77004347,0.00035372,-55.12002969,218.45945325,44.96476227,-0.32241464,131.78422574,-0.00508664],
 pluto:[39.48211675,-0.00031596,0.24882730,0.00005170,17.14001206,0.00004818,238.92903833,145.20780515,224.06891629,-0.04062942,110.30393684,-0.01183482]};
function stdEl(k,jd){const T=(jd-J2000)/36525,p=STD[k];const a=p[0]+p[1]*T,e=p[2]+p[3]*T,i=(p[4]+p[5]*T)*DEG,L=(p[6]+p[7]*T)*DEG,vp=(p[8]+p[9]*T)*DEG,O=(p[10]+p[11]*T)*DEG;
  return {a,e,i,O,w:vp-O,M:L-vp};}
function stdXYZ(k,jd){const s=stdEl(k,jd);return ellXYZ(s.a,s.e,s.i,s.O,s.w,s.M);}

// state vector -> conic elements
function rv2el(r,v,jd){const rn=nrm(r),v2=dot(v,v),h=cross(r,v),hn=nrm(h),i=Math.acos(clamp1(h[2]/hn));
  const nv=[-h[1],h[0],0],nn=Math.hypot(nv[0],nv[1]),rv=dot(r,v);
  const ev=r.map((ri,k)=>((v2-MU/rn)*ri-rv*v[k])/MU),e=nrm(ev),a=1/(2/rn-v2/MU);
  let O=0,w;if(nn>1e-12){O=Math.atan2(nv[1],nv[0]);w=Math.acos(clamp1(dot(nv,ev)/(nn*e)));if(ev[2]<0)w=TAU-w;}else w=Math.atan2(ev[1],ev[0]);
  let nu=Math.acos(clamp1(dot(ev,r)/(e*rn)));if(rv<0)nu=TAU-nu;
  let tp;if(e<1){const E=2*Math.atan(Math.sqrt((1-e)/(1+e))*Math.tan(nu/2)),M=E-e*Math.sin(E);tp=jd-M/(K/Math.pow(a,1.5));}
  else{const H=2*Math.atanh(Math.sqrt((e-1)/(e+1))*Math.tan(nu/2)),M=e*Math.sinh(H)-H;tp=jd-M/(K/Math.pow(-a,1.5));}
  return {q:a*(1-e),e,i,O,w,tp};}

// Lambert (universal variables, prograde, zero-revolution)
function stC(z){if(z>1e-8){const s=Math.sqrt(z);return (1-Math.cos(s))/z;}if(z<-1e-8){const s=Math.sqrt(-z);return (Math.cosh(s)-1)/(-z);}return .5;}
function stS(z){if(z>1e-8){const s=Math.sqrt(z);return (s-Math.sin(s))/(s*s*s);}if(z<-1e-8){const s=Math.sqrt(-z);return (Math.sinh(s)-s)/(s*s*s);}return 1/6;}
function lambert(r1,r2,tof){const n1=nrm(r1),n2=nrm(r2),cd=clamp1(dot(r1,r2)/(n1*n2));let th=Math.acos(cd);if(r1[0]*r2[1]-r1[1]*r2[0]<0)th=TAU-th;
  const A=Math.sin(th)*Math.sqrt(n1*n2/(1-cd));if(!isFinite(A)||Math.abs(A)<1e-7)return null;
  const yf=z=>n1+n2+A*(z*stS(z)-1)/Math.sqrt(stC(z));
  const tf=z=>{const y=yf(z);if(y<0)return -1;const x=Math.sqrt(y/stC(z));return (x*x*x*stS(z)+A*Math.sqrt(y))/K;};
  let lo=-900,hi=TAU*TAU*0.99999;for(let k=0;k<220;k++){const z=(lo+hi)/2,t=tf(z);if(t<tof)lo=z;else hi=z;}
  const z=(lo+hi)/2,y=yf(z),t=tf(z);if(y<0||Math.abs(t-tof)/tof>1e-4)return null;
  const f=1-y/n1,g=A*Math.sqrt(y/MU);return [(r2[0]-f*r1[0])/g,(r2[1]-f*r1[1])/g,(r2[2]-f*r1[2])/g];}

function periodDays(a){return TAU/(K/Math.pow(a,1.5));}

// ---------- catalogue ----------
const CATS={star:{n:'Hviezda',c:'#ffcf7a'},planet:{n:'Planéty',one:'Planéta',c:'#e9e4d8'},dwarf:{n:'Trpasličie planéty',one:'Trpasličia planéta',c:'#d7b48e'},
 small:{n:'Asteroidy a TNO',one:'Asteroid',c:'#a7adb8'},comet:{n:'Kométy',one:'Kométa',c:'#86e0cc'},inter:{n:'Medzihviezdne',one:'Medzihviezdny objekt',c:'#ff8fb8'},probe:{n:'Sondy',one:'Sonda',c:'#ffd37a'}};

const K_=(o)=>({q:o.q!=null?o.q:o.a*(1-o.e),e:o.e,i:o.i*DEG,O:o.O*DEG,w:o.w*DEG,tp:typeof o.tp==='number'?o.tp:D(o.tp)});

const CATALOG=[
 {id:'sun',name:'Slnko',cat:'star',col:'#ffd9a0',size:0,src:{sun:1},
  desc:'Hviezda spektrálneho typu G2V, ktorá drží 99,86 % hmotnosti celej sústavy. Je stredom tejto mapy: všetky polohy sú heliocentrické, v rovine ekliptiky J2000.',
  facts:[['Polomer','696 000 km'],['Teplota povrchu','≈ 5 772 K'],['Vek','≈ 4,6 mld. rokov']]},
 {id:'mercury',name:'Merkúr',cat:'planet',col:'#c7bfb4',size:.026,src:{std:'mercury'},
  desc:'Najmenšia planéta a Slnku najbližšia. Má najvýstrednejšiu dráhu z planét a jej perihélium sa stáča rýchlejšie, než dovoľuje Newton. Práve tento rozdiel vysvetlila až Einsteinova všeobecná relativita. Teraz k nemu prilieta BepiColombo.',
  facts:[['Obežná doba','88 dní'],['Priemer','4 879 km'],['Mesiace','0']]},
 {id:'venus',name:'Venuša',cat:'planet',col:'#ecd29c',size:.03,src:{std:'venus'},
  desc:'Najhorúcejšia planéta s hustou atmosférou CO₂ a tlakom 92-krát vyšším ako na Zemi. Otáča sa opačne a pomalšie, než obieha, takže jej deň je dlhší než rok. Sondy ju využívajú na gravitačné manévre.',
  facts:[['Obežná doba','225 dní'],['Priemer','12 104 km'],['Povrch','≈ 465 °C']]},
 {id:'earth',name:'Zem',cat:'planet',col:'#7fb2ff',size:.032,src:{std:'earth'},
  desc:'Naša planéta. Bod na mape je ťažisko sústavy Zem–Mesiac, ktoré leží asi 4 700 km od stredu Zeme. Od Zeme sa počíta vzdialenosť a čas letu svetla v paneli každého objektu.',
  facts:[['Obežná doba','365,256 dňa'],['Priemer','12 742 km'],['Mesiace','1']]},
 {id:'mars',name:'Mars',cat:'planet',col:'#e5835c',size:.028,src:{std:'mars'},
  desc:'Studená púštna planéta s najvyššou sopkou sústavy, Olympus Mons. Gravitačný prelet okolo Marsu využili na ceste k cieľu Hera aj Europa Clipper.',
  facts:[['Obežná doba','687 dní'],['Priemer','6 779 km'],['Mesiace','2 · Phobos, Deimos']]},
 {id:'jupiter',name:'Jupiter',cat:'planet',col:'#dcb68c',size:.044,src:{std:'jupiter'},
  desc:'Najväčšia planéta, hmotnejšia než všetky ostatné spolu. Jej gravitácia formuje pás asteroidov a v bodoch L4 a L5 drží tisíce Trójanov; na mape sú to dva zhluky 60° pred a za Jupiterom. Mieria k nej JUICE a Europa Clipper.',
  facts:[['Obežná doba','11,86 roka'],['Priemer','139 820 km'],['Mesiace','viac ako 90']]},
 {id:'saturn',name:'Saturn',cat:'planet',col:'#ead39a',size:.041,src:{std:'saturn'},
  desc:'Plynný obor s najvýraznejšími prstencami v sústave. Jeho mesiac Titan má hustú dusíkovú atmosféru a jazerá tekutého metánu. Saturn minuli Pioneer 11 aj obidva Voyagery.',
  facts:[['Obežná doba','29,46 roka'],['Priemer','116 460 km'],['Mesiace','viac ako 270']]},
 {id:'uranus',name:'Urán',cat:'planet',col:'#a6e3e3',size:.035,src:{std:'uranus'},
  desc:'Ľadový obor s osou naklonenou o 98°, takže obieha prakticky na boku. Zblízka ho videla jediná sonda, Voyager 2, v januári 1986.',
  facts:[['Obežná doba','84 rokov'],['Priemer','50 724 km'],['Mesiace','28']]},
 {id:'neptune',name:'Neptún',cat:'planet',col:'#7d97ff',size:.035,src:{std:'neptune'},
  desc:'Najvzdialenejšia planéta s najsilnejšími vetrami v sústave. Jej polohu v roku 1846 najprv vypočítali z porúch dráhy Uránu a až potom ju uvideli ďalekohľadom. Voyager 2 ju minul v auguste 1989.',
  facts:[['Obežná doba','164,8 roka'],['Priemer','49 244 km'],['Mesiace','16']]},
 {id:'pluto',name:'Pluto',cat:'dwarf',col:'#d8c0a6',size:.024,src:{std:'pluto'},
  desc:'Trpasličia planéta Kuiperovho pása v rezonancii 3 : 2 s Neptúnom, takže sa s ním nikdy nezrazí, hoci mu križuje dráhu. V júli 2015 ju zblízka nafotila sonda New Horizons a objavila ľadovú planinu v tvare srdca.',
  facts:[['Obežná doba','248 rokov'],['Priemer','2 377 km'],['Mesiace','5 · najväčší Cháron']]},
 {id:'ceres',name:'Ceres',cat:'dwarf',col:'#cfc4b6',size:.02,src:{kep:{a:2.7675,e:.0785,i:10.587,O:80.27,w:73.64,tp:'2022-12-07'}},
  desc:'Najväčšie teleso pása asteroidov a jediná trpasličia planéta vnútornej sústavy. Sonda Dawn na nej našla jasné škvrny solí v kráteri Occator, stopy po slanej vode pod povrchom.',
  facts:[['Obežná doba','4,6 roka'],['Priemer','939 km']]},
 {id:'eris',name:'Eris',cat:'dwarf',col:'#e6e0d8',size:.02,src:{kep:{a:67.86,e:.4361,i:44.04,O:35.95,w:151.64,tp:'2257-02-28'}},
  desc:'Takmer rovnako veľká ako Pluto, ale o štvrtinu hmotnejšia. Jej objav v roku 2005 viedol o rok neskôr k novej definícii planéty. Dnes je ďaleko pri aféliu, okolo 96 AU od Slnka.',
  facts:[['Obežná doba','≈ 559 rokov'],['Priemer','2 326 km']]},
 {id:'haumea',name:'Haumea',cat:'dwarf',col:'#d9d3ea',size:.018,src:{kep:{a:43.13,e:.1913,i:28.21,O:122.17,w:238.78,tp:'2133-01-01'}},
  desc:'Pretiahnuté teleso, ktoré sa otočí raz za 3,9 hodiny, najrýchlejšie zo všetkých veľkých objektov sústavy. Má prstenec a dva mesiace.',
  facts:[['Obežná doba','≈ 284 rokov'],['Rozmer','≈ 2 100 × 1 700 km']]},
 {id:'makemake',name:'Makemake',cat:'dwarf',col:'#e7b49c',size:.018,src:{kep:{a:45.43,e:.161,i:28.98,O:79.62,w:294.8,tp:'1881-01-01'}},
  desc:'Jasná trpasličia planéta Kuiperovho pása s povrchom z metánového ľadu. Pomenovaná po stvoriteľovi v mytológii Veľkonočného ostrova.',
  facts:[['Obežná doba','≈ 306 rokov'],['Priemer','≈ 1 430 km']]},
 {id:'sedna',name:'Sedna',cat:'small',col:'#e08f74',size:.018,src:{kep:{a:506,e:.8496,i:11.93,O:144.25,w:311.35,tp:'2076-03-01'}},
  desc:'Jedno z najvzdialenejších známych telies. Perihéliom prejde okolo roku 2076 a potom sa vzdiali až na približne 937 AU. Jej odtrhnutá dráha je jedným z argumentov pre hypotetickú deviatu planétu.',
  facts:[['Obežná doba','≈ 11 400 rokov'],['Priemer','≈ 1 000 km']]},
 {id:'chiron',name:'Chirón',alt:'2060 · kentaur',cat:'small',col:'#c9b6ff',size:.018,src:{kep:{a:13.692,e:.379,i:6.93,O:209.30,w:339.25,tp:2468559.42}},
  desc:'Kentaur, teda teleso medzi Saturnom a Uránom na nestabilnej dráhe s obehom 50,4 roka. Má kómu aj prstence, takže je zároveň kométou aj planétkou. V astrológii symbolizuje „zraneného liečiteľa“. Perihéliom prejde v auguste 2046.',
  facts:[['Obežná doba','50,4 roka'],['Priemer','≈ 200 km'],['Objav','1. 11. 1977']]},
 {id:'vesta',name:'Vesta',cat:'small',col:'#c6c1b9',size:.017,src:{kep:{a:2.3615,e:.0887,i:7.142,O:103.81,w:151.2,tp:'2021-12-26'}},
  desc:'Druhé najhmotnejšie teleso pása asteroidov s obrovským kráterom Rheasilvia na južnom póle. Úlomky z tohto nárazu padajú na Zem ako meteority typu HED.',
  facts:[['Obežná doba','3,63 roka'],['Priemer','525 km']]},
 {id:'pallas',name:'Pallas',cat:'small',col:'#b4b9c2',size:.016,src:{kep:{a:2.7724,e:.2302,i:34.93,O:172.89,w:310.87,tp:'2022-09-30'}},
  desc:'Veľký asteroid s nezvyčajne strmou dráhou, sklonenou takmer o 35° k ekliptike. Pre sondy je preto ťažko dosiahnuteľný.',
  facts:[['Obežná doba','4,6 roka'],['Priemer','≈ 512 km']]},
 {id:'apophis',name:'Apophis',alt:'99942',cat:'small',col:'#ffa577',size:.017,src:{kep:{a:.9224,e:.1912,i:3.339,O:203.96,w:126.65,tp:J2000},calib:{to:'earth',at:'2029-04-13T21:46'}},
  desc:'Asteroid s priemerom asi 340 m, ktorý 13. apríla 2029 preletí len ≈ 32 000 km nad povrchom Zeme, nižšie než geostacionárne družice. Z Európy bude viditeľný voľným okom. Zrážka je na najbližších 100 rokov vylúčená.',
  facts:[['Priemer','≈ 340 m'],['Najbližšie k Zemi','13. 4. 2029'],['Fáza dráhy','kalibrovaná na prelet 2029']]},
 {id:'didymos',name:'Didymos',alt:'65803 · Dimorphos',cat:'small',col:'#d6c6ff',size:.016,src:{kep:{a:1.6427,e:.3838,i:3.414,O:73.20,w:319.32,tp:J2000},calib:{to:'earth',at:'2022-10-04'}},
  desc:'Dvojitý asteroid. Do jeho mesiačika Dimorphos 26. septembra 2022 narazila sonda DART a skrátila jeho obeh o 33 minút. Bol to prvý test odklonenia asteroidu. Následky teraz preskúma sonda Hera.',
  facts:[['Priemer','780 m · Dimorphos ≈ 160 m'],['Náraz DART','26. 9. 2022']]},
 {id:'arrokoth',name:'Arrokoth',alt:'486958',cat:'small',col:'#e0a088',size:.015,src:{kep:{a:44.58,e:.0417,i:2.451,O:158.99,w:174.4,tp:J2000},calib:{to:'newhorizons',at:'2019-01-01T05:33'}},
  desc:'Najvzdialenejšie teleso, ktoré kedy navštívila sonda. New Horizons ho minula 1. januára 2019. Tvarom pripomína sploštený snehuliak z dvoch zlepených lalokov, nedotknutý pozostatok zo vzniku sústavy.',
  facts:[['Rozmer','36 km'],['Prelet','1. 1. 2019']]},
 {id:'halley',name:'Halleyho kométa',alt:'1P/Halley',cat:'comet',col:'#8fe8d4',size:.019,src:{kep:{q:.5871,e:.96714,i:162.26,O:58.42,w:111.33,tp:'1986-02-09'}},
  desc:'Najslávnejšia periodická kométa, vracia sa každých ≈ 76 rokov a obieha proti smeru planét. Afélium za dráhou Neptúna prešla v decembri 2023 a teraz už znova padá k Slnku. Perihéliom prejde v júli 2061.',
  facts:[['Obežná doba','≈ 76 rokov'],['Ďalšie perihélium','28. 7. 2061']]},
 {id:'cg67p',name:'Čurjumov–Gerasimenko',alt:'67P',cat:'comet',col:'#7fd8c4',size:.016,src:{kep:{q:1.2108,e:.649,i:3.87,O:36.33,w:22.15,tp:'2021-11-02'}},
  desc:'Kométa, ktorú dva roky sprevádzala sonda Rosetta a na ktorej v novembri 2014 pristál modul Philae. Tvarom pripomína gumenú kačičku.',
  facts:[['Obežná doba','6,4 roka'],['Rozmer','4,1 × 3,3 km']]},
 {id:'encke',name:'Enckeho kométa',alt:'2P/Encke',cat:'comet',col:'#9ae6d0',size:.015,src:{kep:{q:.3393,e:.8471,i:11.35,O:334.2,w:186.6,tp:'2023-10-22'}},
  desc:'Kométa s najkratšou známou obežnou dobou, len 3,3 roka. Prach z nej tvorí meteorický roj Tauridy, ktorý vrcholí každú jeseň.',
  facts:[['Obežná doba','3,3 roka'],['Roj','Tauridy']]},
 {id:'halebopp',name:'Hale–Bopp',alt:'C/1995 O1',cat:'comet',col:'#a8f0dc',size:.017,src:{kep:{q:.914,e:.9951,i:89.43,O:282.47,w:130.59,tp:'1997-04-01'}},
  desc:'Veľká kométa roku 1997, viditeľná voľným okom rekordných 18 mesiacov. Jej dráha je kolmá na ekliptiku a vráti sa až o viac ako 2 000 rokov.',
  facts:[['Obežná doba','≈ 2 500 rokov'],['Jadro','≈ 60 km']]},
 {id:'ponsbrooks',name:'Pons–Brooks',alt:'12P',cat:'comet',col:'#7ee0c0',size:.015,src:{kep:{q:.781,e:.9546,i:74.19,O:255.86,w:198.99,tp:'2024-04-21'}},
  desc:'Kométa známa náhlymi výbuchmi jasnosti, po ktorých jej kóma pripomínala rožky. Perihéliom prešla v apríli 2024 a vráti sa okolo roku 2095.',
  facts:[['Obežná doba','≈ 71 rokov'],['Perihélium','21. 4. 2024']]},
 {id:'tsuchinshan',name:'Tsuchinshan–ATLAS',alt:'C/2023 A3',cat:'comet',col:'#b2f5e2',size:.015,src:{kep:{q:.3914,e:1.0001,i:139.11,O:21.56,w:308.49,tp:'2024-09-27T17:00'}},
  desc:'Jasná kométa jesene 2024, ktorá na večernej oblohe ukázala aj zriedkavý protichvost. Jej dráha je prakticky parabolická, takže sa už možno nikdy nevráti.',
  facts:[['Perihélium','27. 9. 2024'],['Dráha','takmer parabolická']]},
 {id:'oumuamua',name:'ʻOumuamua',alt:'1I/2017 U1',cat:'inter',col:'#ff9fc4',size:.018,src:{kep:{q:.2556,e:1.2011,i:122.74,O:24.597,w:241.81,tp:'2017-09-09T11:46'}},
  desc:'Prvý potvrdený medzihviezdny objekt, objavený v októbri 2017 na Havaji. Bol nezvykle pretiahnutý a mierne zrýchľoval bez viditeľnej kómy, čo vyvoláva diskusie dodnes.',
  facts:[['Objav','19. 10. 2017'],['Rýchlosť v nekonečne','≈ 26 km/s']]},
 {id:'borisov',name:'Borisov',alt:'2I/2019 Q4',cat:'inter',col:'#ff8db6',size:.018,src:{kep:{q:2.0066,e:3.3565,i:44.053,O:308.149,w:209.124,tp:'2019-12-08T13:12'}},
  desc:'Druhý medzihviezdny objekt a prvá jasne aktívna medzihviezdna kométa. Objavil ju v auguste 2019 astronóm amatér Gennadij Borisov vlastným ďalekohľadom.',
  facts:[['Objav','30. 8. 2019'],['Rýchlosť v nekonečne','≈ 32 km/s']]},
 {id:'atlas3i',name:'3I/ATLAS',alt:'C/2025 N1',cat:'inter',col:'#ff6fa8',size:.024,src:{kep:{q:1.356062963,e:6.137369906,i:175.1128861,O:322.1527182,w:128.0120842,tp:2460977.98337}},
  desc:'Tretí známy medzihviezdny objekt, objavený 1. júla 2025 prehliadkou ATLAS v Čile. Má zďaleka najvyššiu výstrednosť (e ≈ 6,14) a letí takmer presne v rovine planét, ale proti smeru ich obehu (sklon 175°). Perihéliom prešiel 29. októbra 2025 vo vzdialenosti 1,36 AU, vnútri dráhy Marsu. Teraz opúšťa sústavu rýchlosťou okolo 58 km/s a už sa nevráti.',
  facts:[['Objav','1. 7. 2025 · ATLAS, Río Hurtado'],['Perihélium','29. 10. 2025 · 1,36 AU'],['Rýchlosť v nekonečne','≈ 58 km/s']]},
 // ---- spacecraft ----
 {id:'voyager1',name:'Voyager 1',cat:'probe',col:'#ffd37a',size:.022,launch:'1977-09-05',
  traj:{wps:[['earth','1977-09-05T12:56'],['jupiter','1979-03-05T12:05'],['saturn','1980-11-12T23:46'],['far','2025-01-01',166.4,256.0,34.9]],after:'propagate',end:'2060-01-01'},
  desc:'Najvzdialenejší objekt, aký kedy človek vyrobil. Po preletoch okolo Jupitera (1979) a Saturnu s Titanom (1980) opustil rovinu planét a v auguste 2012 prekročil heliopauzu. Okolo novembra 2026 bude od Zeme jeden svetelný deň.',
  facts:[['Štart','5. 9. 1977'],['Heliopauza','25. 8. 2012 · ≈ 121 AU'],['Rýchlosť','≈ 17 km/s od Slnka']]},
 {id:'voyager2',name:'Voyager 2',cat:'probe',col:'#ffc861',size:.022,launch:'1977-08-20',
  traj:{wps:[['earth','1977-08-20T14:29'],['jupiter','1979-07-09T22:29'],['saturn','1981-08-25T03:24'],['uranus','1986-01-24T17:59'],['neptune','1989-08-25T03:56'],['far','2025-01-01',138.6,289.9,-37.3]],after:'propagate',end:'2060-01-01'},
  desc:'Jediná sonda, ktorá navštívila Urán (1986) a Neptún (1989). Heliopauzu prekročila v novembri 2018. Letí na juh pod rovinu ekliptiky, kde s ňou dokáže komunikovať len anténa DSS-43 v Austrálii.',
  facts:[['Štart','20. 8. 1977'],['Heliopauza','5. 11. 2018 · ≈ 119 AU'],['Planéty','Jupiter, Saturn, Urán, Neptún']]},
 {id:'newhorizons',name:'New Horizons',cat:'probe',col:'#ffe08f',size:.02,launch:'2006-01-19',
  traj:{wps:[['earth','2006-01-19T19:00'],['jupiter','2007-02-28T05:43'],['pluto','2015-07-14T11:49'],['far','2025-01-01',61.1,291.1,1.8]],after:'propagate',end:'2060-01-01'},
  desc:'Sonda vypustená najvyššou rýchlosťou v histórii. V júli 2015 preletela okolo Pluta, 1. januára 2019 okolo Arrokothu a dnes meria prostredie vonkajšej heliosféry v Kuiperovom páse.',
  facts:[['Štart','19. 1. 2006'],['Pluto','14. 7. 2015'],['Arrokoth','1. 1. 2019']]},
 {id:'pioneer10',name:'Pioneer 10',cat:'probe',col:'#e8c27a',size:.018,launch:'1972-03-03',
  traj:{wps:[['earth','1972-03-03T01:49'],['jupiter','1973-12-04T02:26'],['far','2025-01-01',136.0,78.1,3.1]],after:'propagate',end:'2060-01-01'},
  desc:'Prvá sonda, ktorá preletela pásom asteroidov a navštívila Jupiter (december 1973). Posledný slabý signál prišiel v januári 2003, odvtedy letí potichu smerom k Aldebaranu. Nesie zlatú plaketu s odkazom pre prípadných nálezcov.',
  facts:[['Štart','3. 3. 1972'],['Stav','bez spojenia od 2003'],['Poloha','extrapolovaná']]},
 {id:'pioneer11',name:'Pioneer 11',cat:'probe',col:'#e2b86c',size:.018,launch:'1973-04-06',
  traj:{wps:[['earth','1973-04-06T02:11'],['jupiter','1974-12-03'],['saturn','1979-09-01T16:31'],['far','2025-01-01',116.7,282.8,14.9]],after:'propagate',end:'2060-01-01'},
  desc:'Prvá sonda pri Saturne (september 1979). Gravitácia Jupitera ju predtým prehodila naprieč sústavou vysoko nad rovinou planét. Spojenie sa skončilo v roku 1995.',
  facts:[['Štart','6. 4. 1973'],['Stav','bez spojenia od 1995'],['Poloha','extrapolovaná']]},
 {id:'parker',name:'Parker Solar Probe',cat:'probe',col:'#ffb36b',size:.018,launch:'2018-08-12',src:{kep:{a:.3874,e:.8942,i:3.4,O:76.7,w:210,tp:'2024-12-24T11:53'}},
  desc:'Sonda, ktorá sa najviac priblížila k Slnku. V perihéliu letí ≈ 6,1 mil. km nad jeho povrchom rýchlosťou okolo 190 km/s, ako najrýchlejší objekt vyrobený človekom. Od decembra 2024 je na finálnej 88-dňovej dráhe; na mape je táto dráha zobrazená aj pre staršie dátumy.',
  facts:[['Štart','12. 8. 2018'],['Perihélium','≈ 0,041 AU'],['Orientácia dráhy','približná']]},
 {id:'bepi',name:'BepiColombo',cat:'probe',col:'#9fd0ff',size:.019,launch:'2018-10-20',
  traj:{wps:[['earth','2018-10-20T01:45'],['earth','2020-04-10T04:25'],['venus','2020-10-15T03:58'],['venus','2021-08-10T13:51'],['mercury','2021-10-01T23:34'],['mercury','2022-06-23T09:44'],['mercury','2023-06-19T19:34'],['mercury','2024-09-04T21:48'],['mercury','2024-12-01T14:23'],['mercury','2025-01-08T05:59'],['mercury','2026-11-21']],after:'mercury',end:'2028-01-01'},
  desc:'Spoločná misia ESA a JAXA k Merkúru. Po deviatich gravitačných preletoch okolo Zeme, Venuše a Merkúra ju 21. novembra 2026 zachytí gravitácia Merkúra. Prenosový modul sa od dvoch orbiterov oddelil 3. septembra 2026.',
  facts:[['Štart','20. 10. 2018'],['Zachytenie','21. 11. 2026'],['Orbitery','MPO (ESA) · Mio (JAXA)']]},
 {id:'juice',name:'JUICE',cat:'probe',col:'#b9c7ff',size:.019,launch:'2023-04-14',
  traj:{wps:[['earth','2023-04-14T12:14'],['earth','2024-08-20T21:56'],['venus','2025-08-31'],['earth','2026-09-29'],['earth','2029-01-15'],['jupiter','2031-07-15']],after:'jupiter',end:'2035-01-01'},
  desc:'Európska sonda k ľadovým mesiacom Jupitera: Ganymedu, Európe a Kallisto. Cestou využíva sériu gravitačných preletov (Zem a Mesiac 2024, Venuša 2025, Zem 2026 a 2029). K Jupiteru dorazí v júli 2031.',
  facts:[['Štart','14. 4. 2023'],['Jupiter','júl 2031'],['Cieľ','obežná dráha Ganymedu, 2034']]},
 {id:'clipper',name:'Europa Clipper',cat:'probe',col:'#a6e8ff',size:.019,launch:'2024-10-14',
  traj:{wps:[['earth','2024-10-14T16:06'],['mars','2025-03-01T17:57'],['earth','2026-12-03'],['jupiter','2030-04-11']],after:'jupiter',end:'2034-01-01'},
  desc:'Najväčšia planetárna sonda NASA. Bude skúmať, či oceán pod ľadom Európy môže hostiť život. Po prelete okolo Marsu (marec 2025) a Zeme (december 2026) dorazí k Jupiteru v apríli 2030.',
  facts:[['Štart','14. 10. 2024'],['Prelet Zeme','3. 12. 2026'],['Jupiter','11. 4. 2030']]},
 {id:'hera',name:'Hera',cat:'probe',col:'#e3c8ff',size:.018,launch:'2024-10-07',
  traj:{wps:[['earth','2024-10-07T14:52'],['mars','2025-03-12T11:51'],['didymos','2026-11-15']],after:'didymos',end:'2027-06-01'},
  desc:'Európska misia planetárnej obrany. Zmapuje asteroid Didymos a jeho mesiačik Dimorphos, ktorý v roku 2022 zasiahla sonda DART, a zmeria, ako veľmi náraz zmenil jeho dráhu. Prílet je naplánovaný na november 2026.',
  facts:[['Štart','7. 10. 2024'],['Mars','12. 3. 2025'],['Prílet','november 2026']]},
 {id:'jwst',name:'James Webb',alt:'JWST',cat:'probe',col:'#ffe6a8',size:.016,launch:'2021-12-25',attachL2:true,
  desc:'Vesmírny ďalekohľad obiehajúci okolo Lagrangeovho bodu L2, 1,5 mil. km od Zeme v smere od Slnka. Na tejto mierke takmer splýva so Zemou.',
  facts:[['Štart','25. 12. 2021'],['Poloha','Slnko–Zem L2'],['Zrkadlo','6,5 m']]}
];

const BODY={};
for(const b of CATALOG)BODY[b.id]=b;

function trajPos(b,jd){const tr=b._tr,L=tr.legs;if(jd<L[0].t0)return null;
  for(const g of L){if(jd<=g.t1)return legPos(g,jd);}
  const last=L[L.length-1];
  if(tr.after==='propagate')return last.kind==='kep'?kepXYZ(last.el,jd):legPos(last,last.t1);
  return BODY[tr.after].fn(jd);}
function legPos(g,jd){if(g.kind==='kep')return kepXYZ(g.el,jd);
  const s=Math.max(0,Math.min(1,(jd-g.t0)/(g.t1-g.t0))),sm=s*s*(3-2*s),th=g.th1+g.dth*s,r=g.r1+(g.r2-g.r1)*sm;
  return [r*Math.cos(th),r*Math.sin(th),g.z1+(g.z2-g.z1)*s];}
function buildTraj(b){const wps=b.traj.wps.map(w=>{const jd=D(w[1]);let p;
    if(w[0]==='far'){const r=w[2],l=w[3]*DEG,be=w[4]*DEG;p=[r*Math.cos(be)*Math.cos(l),r*Math.cos(be)*Math.sin(l),r*Math.sin(be)];}else p=BODY[w[0]].fn(jd);
    return {jd,p,at:w[0]};});
  const legs=[];
  for(let k=0;k<wps.length-1;k++){const A=wps[k],B=wps[k+1],tof=B.jd-A.jd,n1=nrm(A.p),n2=nrm(B.p),P=periodDays((n1+n2)/2);let leg=null;
    if(tof<1.3*P){const v=lambert(A.p,B.p,tof);if(v){const el=rv2el(A.p,v,A.jd);if(dist(kepXYZ(el,B.jd),B.p)<0.01*n2+0.002)leg={t0:A.jd,t1:B.jd,kind:'kep',el};}}
    if(!leg){const t1=Math.atan2(A.p[1],A.p[0]),t2=Math.atan2(B.p[1],B.p[0]),d=((t2-t1)%TAU+TAU)%TAU,kk=Math.max(0,Math.round(tof/P-d/TAU));
      leg={t0:A.jd,t1:B.jd,kind:'interp',th1:t1,dth:d+TAU*kk,r1:Math.hypot(A.p[0],A.p[1]),r2:Math.hypot(B.p[0],B.p[1]),z1:A.p[2],z2:B.p[2]};}
    legs.push(leg);}
  b._tr={legs,wps,after:b.traj.after};}

function calibrate(el,jd,target){const a=el.q/(1-el.e),P=periodDays(a),T=target(jd);let best=0,bd=1e9;
  const f=tp=>dist(kepXYZ({...el,tp},jd),T);
  for(let k=0;k<1440;k++){const tp=jd-P*k/1440,d=f(tp);if(d<bd){bd=d;best=tp;}}
  let lo=best-P/1440,hi=best+P/1440;for(let k=0;k<60;k++){const m1=lo+(hi-lo)/3,m2=hi-(hi-lo)/3;if(f(m1)<f(m2))hi=m2;else lo=m1;}
  el.tp=(lo+hi)/2;return el;}

function initCatalog(){const deferred=[];
  for(const b of CATALOG){
    if(b.src&&b.src.sun)b.fn=()=>[0,0,0];
    else if(b.src&&b.src.std){const k=b.src.std;b.fn=jd=>stdXYZ(k,jd);b.period=periodDays(STD[k][0]);}
    else if(b.src&&b.src.kep){b.el=K_(b.src.kep);const el=b.el;
      if(b.launch){const L=D(b.launch);b.fn=jd=>jd<L?null:kepXYZ(b.el,jd);}else b.fn=jd=>kepXYZ(b.el,jd);
      if(el.e<1)b.period=periodDays(el.q/(1-el.e));
      if(b.src.calib)deferred.push(b);}
    else if(b.attachL2){const L=D(b.launch);b.fn=jd=>{if(jd<L)return null;const p=BODY.earth.fn(jd),r=nrm(p),s=1+0.01/r;return [p[0]*s,p[1]*s,p[2]*s];};}
  }
  const cal=b=>{const c=b.src.calib;calibrate(b.el,D(c.at),jd=>BODY[c.to].fn(jd));};
  for(const b of deferred)if(BODY[b.src.calib.to].fn)cal(b);
  for(const b of CATALOG)if(b.traj){buildTraj(b);b.fn=jd=>trajPos(b,jd);}
  for(const b of deferred)if(b.src.calib.to==='newhorizons')cal(b);
}

const EVENTS=[
 ['1977-09-05','voyager1','Štart sondy Voyager 1'],
 ['1979-03-05','voyager1','Voyager 1 pri Jupiteri'],
 ['1986-01-24','voyager2','Voyager 2 pri Uráne'],
 ['1989-08-25','voyager2','Voyager 2 pri Neptúne'],
 ['1997-04-01','halebopp','Hale–Bopp v perihéliu'],
 ['2015-07-14','newhorizons','New Horizons pri Plute'],
 ['2017-09-09','oumuamua','ʻOumuamua v perihéliu'],
 ['2019-12-08','borisov','2I/Borisov v perihéliu'],
 ['2024-09-27','tsuchinshan','Tsuchinshan–ATLAS v perihéliu'],
 ['2025-10-29T11:36','atlas3i','3I/ATLAS v perihéliu'],
 ['2026-11-15','hera','Hera prilieta k Didymu'],
 ['2026-11-21','bepi','Merkúr zachytí BepiColombo'],
 ['2026-12-03','clipper','Europa Clipper preletí okolo Zeme'],
 ['2029-01-15','juice','JUICE naposledy pri Zemi'],
 ['2029-04-13T21:46','apophis','Apophis tesne pri Zemi'],
 ['2030-04-11','clipper','Europa Clipper pri Jupiteri'],
 ['2031-07-15','juice','JUICE pri Jupiteri'],
 ['2061-07-28','halley','Halleyho kométa v perihéliu'],
 ['2076-03-01','sedna','Sedna v perihéliu']];

if(typeof module!=='undefined')module.exports={CATALOG,BODY,initCatalog,D,jdOf,nrm,dist,kepXYZ,rv2el,lambert,AU_KM};
