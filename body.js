/* ═══════════════════════════════════════════════════════════════════════
   FORM COACH: SCULPTED BODY (shared with Mobility Coach's cards.js)
   An anatomy-book mannequin: blue-grey skin, every muscle outlined with fibre
   lines, the muscles worked in red, a few bones in ivory. anatomy.js poses it,
   adds the equipment between its layers and draws the tracking points on top.
   Units are about twice anatomy.js's (trunk 52, thigh 44, shin 42, arm 30 + 26).
   ═══════════════════════════════════════════════════════════════════════ */
(()=>{
const R=d=>d*Math.PI/180,add=(a,b)=>[a[0]+b[0],a[1]+b[1]],mul=(a,k)=>[a[0]*k,a[1]*k],sub=(a,b)=>[a[0]-b[0],a[1]-b[1]],len=a=>Math.hypot(a[0],a[1]);
const dirA=t=>[Math.sin(R(t)),Math.cos(R(t))]; // absolute angle → unit vector (y down)
const f1=n=>Math.round(n*10)/10;
// smooth closed/open path through points (Catmull-Rom → cubic Bézier)
function curve(P,closed=true){const n=P.length;if(n<2)return'';const g=i=>P[closed?(i+n)%n:Math.max(0,Math.min(n-1,i))];
  let d=`M${f1(P[0][0])},${f1(P[0][1])}`;const m=closed?n:n-1;
  for(let i=0;i<m;i++){const p0=g(i-1),p1=g(i),p2=g(i+1),p3=g(i+2),c1=add(p1,mul(sub(p2,p0),1/6)),c2=sub(p2,mul(sub(p3,p1),1/6));
    d+=`C${f1(c1[0])},${f1(c1[1])} ${f1(c2[0])},${f1(c2[1])} ${f1(p2[0])},${f1(p2[1])}`}
  return d+(closed?'Z':'')}
const lerpProf=(pr,t)=>{t=Math.max(0,Math.min(1,t));const x=t*(pr.length-1),i=Math.min(pr.length-2,Math.floor(x)),f=x-i;return pr[i]+(pr[i+1]-pr[i])*f};

// limb profiles: half-widths along the bone at t=0,.2,.4,.6,.8,1 — [front, back]
const PROF={
  upper:[[5.4,4.9,5,4.6,3.9,3.4],[5.8,5.7,5.2,4.6,3.9,3.4]],
  fore:[[3.5,4.1,3.7,3.1,2.6,2.3],[3.5,3.9,3.5,2.9,2.5,2.3]],
  thigh:[[8.6,8.4,8,7.2,6,5.1],[8.8,8.4,7.4,6.5,5.6,5.1]],
  shin:[[5,4.3,3.7,3.2,2.8,2.7],[5.1,6.6,6.1,4.7,3.2,2.7]],
  // front/back views: [right-of-picture side, left-of-picture side] (mirrored per limb)
  upperF:[[5.6,5.2,4.8,4.4,3.8,3.4],[5.6,5,4.7,4.3,3.8,3.4]],
  foreF:[[3.6,3.9,3.5,3,2.6,2.4],[3.6,3.7,3.3,2.9,2.5,2.4]],
  thighF:[[8,8.2,7.6,6.8,5.8,5],[7.2,7.6,6.6,5.6,5,4.8]],
  shinF:[[4.6,5.2,4.8,3.8,3,2.8],[4.6,5.6,5,3.9,3,2.8]]};

let UID=0;
function Fig(){this.id='mc'+(++UID);this.s='';this.pts={}}
Fig.prototype={
  defs(){const i=this.id;return`<defs>
<linearGradient id="${i}k" x1="0" x2="1"><stop offset="0" stop-color="#c5d4df"/><stop offset=".42" stop-color="#eef3f7"/><stop offset="1" stop-color="#b3c6d4"/></linearGradient>
<linearGradient id="${i}f" x1="0" x2="1"><stop offset="0" stop-color="#aebfcc"/><stop offset=".5" stop-color="#d3dee6"/><stop offset="1" stop-color="#a3b6c4"/></linearGradient>
<linearGradient id="${i}m" x1="0" x2="1" y1="0" y2="1"><stop offset="0" stop-color="#8c1d24"/><stop offset=".5" stop-color="#c8443d"/><stop offset="1" stop-color="#e88b73"/></linearGradient>
<linearGradient id="${i}p" x1="0" x2="1" y1="0" y2="1"><stop offset="0" stop-color="#dde6ed"/><stop offset="1" stop-color="#f4f7fa"/></linearGradient>
<linearGradient id="${i}b" x1="0" x2="1"><stop offset="0" stop-color="#d6c393"/><stop offset=".5" stop-color="#f7eed4"/><stop offset="1" stop-color="#c9b483"/></linearGradient>
<filter id="${i}s" x="-20%" y="-20%" width="140%" height="140%"><feDropShadow dx="0" dy=".8" stdDeviation=".9" flood-color="#4d5d6a" flood-opacity=".35"/></filter></defs>`},
  skin(d,far){this.s+=`<path d="${d}" fill="url(#${this.id}${far?'f':'k'})" stroke="#3f4e5a" stroke-width=".9" stroke-linejoin="round" filter="url(#${this.id}s)"/>`},
  line(P,col='#6f8291',w=.7,op=.8,closed=false){this.s+=`<path d="${curve(P,closed)}" fill="none" stroke="${col}" stroke-width="${w}" stroke-opacity="${op}" stroke-linecap="round"/>`},
  // a muscle: outline + fibres. hot = one of the muscles that limit the test (red)
  muscle(outline,fibres,hot){const i=this.id;
    this.s+=`<path d="${curve(outline)}" fill="url(#${i}${hot?'m':'p'})" stroke="${hot?'#5b171b':'#7b8d9a'}" stroke-width="${hot?.8:.6}" stroke-linejoin="round"/>`;
    for(const f of fibres)this.s+=`<path d="${curve(f,false)}" fill="none" stroke="${hot?'#5e1015':'#8a9cab'}" stroke-opacity="${hot?.42:.4}" stroke-width="${hot?.5:.4}"/>`},
  bone(P,w=3.2){this.s+=`<path d="${curve(P,false)}" fill="none" stroke="url(#${this.id}b)" stroke-width="${w}" stroke-linecap="round"/><path d="${curve(P,false)}" fill="none" stroke="#a48f5f" stroke-width=".45" stroke-linecap="round"/>`},
  boneDot(c,rx,ry,rot=0){this.s+=`<ellipse cx="${f1(c[0])}" cy="${f1(c[1])}" rx="${rx}" ry="${ry}" transform="rotate(${rot} ${f1(c[0])} ${f1(c[1])})" fill="url(#${this.id}b)" stroke="#a48f5f" stroke-width=".5"/>`},
  raw(x){this.s+=x}};

// ── limb segment: outline, and muscles laid along it ──
function Seg(A,B,prof){this.A=A;this.B=B;this.L=len(sub(B,A))||1;this.d=mul(sub(B,A),1/this.L);this.n=[this.d[1],-this.d[0]];this.pf=prof[0];this.pb=prof[1]}
Seg.prototype={
  at(t,side,k=1){const w=side>0?lerpProf(this.pf,t):lerpProf(this.pb,t);return add(add(this.A,mul(this.d,t*this.L)),mul(this.n,side*w*k))},
  outline(capA=.6,capB=.6){const P=[];for(let t=0;t<=1.001;t+=.1)P.push(this.at(t,1));
    P.push(add(this.B,mul(this.d,lerpProf(this.pf,1)*capB)));for(let t=1;t>=-.001;t-=.1)P.push(this.at(t,-1));P.push(sub(this.A,mul(this.d,lerpProf(this.pb,0)*capA)));return curve(P)},
  // side +1/-1, from t0 to t1, inner edge at k of that side's width (negative = past the middle), spindle-shaped
  musc(side,t0,t1,k=.1,nf=6){const pin=t=>Math.sin(Math.PI*(t-t0)/(t1-t0)),O=[],I=[],F=[];
    for(let i=0;i<=10;i++){const t=t0+(t1-t0)*i/10;O.push(this.at(t,side,.97))}
    for(let i=10;i>=0;i--){const t=t0+(t1-t0)*i/10,kk=.97-(.97-k)*pin(t);I.push(this.at(t,side,kk))}
    for(let j=1;j<nf;j++){const fr=j/nf,L=[];for(let i=0;i<=10;i++){const t=t0+(t1-t0)*i/10,kk=.97-(.97-k)*pin(t)*fr;L.push(this.at(t,side,kk))}F.push(L)}
    return[O.concat(I),F]}};

// fan fibres from an apex to points along an edge
const fan=(apex,edge,n=8)=>{const F=[];for(let j=1;j<n;j++){const p=edge[Math.round(j/n*(edge.length-1))];F.push([apex,add(mul(apex,.5),mul(p,.5)),p])}return F};
// parallel fibres across a polygon given two opposite edges (same point count)
const across=(e1,e2,n=7)=>{const F=[];for(let j=1;j<n;j++){const k=j/n;F.push(e1.map((p,i)=>add(mul(p,1-k),mul(e2[i],k))))}return F};

/* ═════════════ SIDE VIEW BODY ═════════════ */
const TL=52;
function side(o){
  const g=new Fig(),hot=new Set(o.hot||[]),lean=o.lean||0,U=[Math.sin(R(lean)),-Math.cos(R(lean))],Fw=[Math.cos(R(lean)),Math.sin(R(lean))];
  const T=(a,off)=>add(add([0,0],mul(U,a*TL)),mul(Fw,off)); // trunk frame: a up the trunk (0 hip, 1 top), off forwards
  const hip=[0,0],sh=T(.92,-1.5);
  const ht=lean+(o.headTilt||0),HU=[Math.sin(R(ht)),-Math.cos(R(ht))],HF=[Math.cos(R(ht)),Math.sin(R(ht))];
  const neck=T(1,0),hc=add(add(neck,mul(HU,15)),mul(HF,2.5)),H=(x,y)=>add(add(hc,mul(HF,x)),mul(HU,y));
  // limbs
  const arm=(up,fo,dx=0,hd)=>{const s0=add(sh,mul(Fw,dx)),el=o.short&&dx===0?add(s0,[0,2]):add(s0,mul(dirA(up),30)),wr=add(el,mul(dirA(fo),26));return{s0,el,wr,fo:hd??fo}};
  const leg=(th,sn,ft,dx=0)=>{const h=add(hip,mul(Fw,dx)),kn=add(h,mul(dirA(th),44)),an=add(kn,mul(dirA(sn),42));return{h,kn,an,ft}};
  const nA=arm(o.upper??0,o.fore??0,0,o.hand),fA=arm(o.upper2??o.upper??0,o.fore2??o.fore??0,1.5,o.hand2??o.hand);
  const nL=leg(o.thigh??0,o.shin??0,o.foot??90),fL=leg(o.thigh2??o.thigh??0,o.shin2??o.shin??0,o.foot2??o.foot??90,1.5);
  g.pts={hip,sh,head:H(0,12),chin:H(6,-10),hc,nEl:nA.el,nWr:nA.wr,hand:add(nA.wr,mul(dirA(nA.fo),9)),nKn:nL.kn,nAn:nL.an,fKn:fL.kn,fAn:fL.an,toe:add(nL.an,mul(dirA(nL.ft),21)),heel:add(nL.an,mul(dirA(nL.ft),-6)),neck,
    T,glute:T(-.12,-12),fToe:add(fL.an,mul(dirA(fL.ft),21)),fEl:fA.el,fWr:fA.wr,handDir:dirA(nA.fo),fHandDir:dirA(fA.fo)};
  // feet: a heel, an arch and toes, in the foot's own frame (x along the foot, y down to the sole)
  const foot=(L,far)=>{const fx=dirA(L.ft),fy=[-fx[1],fx[0]].map(v=>v),down=fy[1]<0?mul(fy,-1):fy,Pt=(x,y)=>add(add(L.an,mul(fx,x)),mul(down,y));
    const d=curve([Pt(-6,-2),Pt(-7,3),Pt(-5,6.4),Pt(4,6.2),Pt(14,6),Pt(21,6),Pt(22.5,4.4),Pt(20,2.4),Pt(12,.6),Pt(5,-2.6),Pt(1,-3.4)]);g.skin(d,far);
    if(!far){g.boneDot(Pt(0,0),1.8,2.2);g.line([Pt(14,5.4),Pt(20,5.3)],'#7a8b98',.5,.7)}};
  const legDraw=(L,far)=>{const th=new Seg(L.h,L.kn,PROF.thigh),sn=new Seg(L.kn,L.an,PROF.shin);
    g.skin(sn.outline(.3,.2),far);foot(L,far);g.skin(th.outline(.3,.5),far);
    if(far)return;
    let[m,f]=th.musc(1,.08,.95,-.15,8);g.muscle(m,f,hot.has('quads'));[m,f]=th.musc(-1,.1,.92,-.05,7);g.muscle(m,f,hot.has('hamstrings'));
    [m,f]=sn.musc(-1,.04,.72,-.25,7);g.muscle(m,f,hot.has('calves'));[m,f]=sn.musc(1,.08,.7,.15,5);g.muscle(m,f,hot.has('shins'));
    g.boneDot(add(L.kn,mul(th.n,lerpProf(th.pf,1)*.75)),2.4,3.4,Math.atan2(th.d[1],th.d[0])*180/Math.PI);
    g.bone([sn.at(.12,1,.85),sn.at(.85,1,.75)],2.2);
    g.line([sn.at(.7,-1,.8),sn.at(.98,-1,.6),add(L.an,mul(sn.n,-3.6))],'#c2ad7b',1.6,.95)}; // Achilles tendon
  const armDraw=(A,far)=>{const up=new Seg(A.s0,A.el,PROF.upper),fo=new Seg(A.el,A.wr,PROF.fore),hd=new Seg(A.wr,add(A.wr,mul(dirA(A.fo),10)),o.flatHand?[[1.6,1.9,1.9,1.7,1.4,1],[1.6,1.9,1.9,1.7,1.4,1]]:[[2.6,3,3,2.6,2,1.4],[2.4,2.8,2.8,2.4,1.8,1.2]]);
    g.skin(hd.outline(.2,.8),far);g.skin(fo.outline(.4,.2),far);
    if(o.short&&!far){ // upper arm pointing at the camera: just the shoulder ball
      g.skin(curve([add(A.s0,[-5.5,-2]),add(A.s0,[0,-6]),add(A.s0,[5.5,-2]),add(A.el,[5,2.5]),add(A.el,[0,5]),add(A.el,[-5,2.5])]),far)}
    else g.skin(up.outline(.5,.3),far);
    if(far)return;
    let m,f;
    if(!o.short){[m,f]=up.musc(1,.18,.88,0,6);g.muscle(m,f,hot.has('biceps'));[m,f]=up.musc(-1,.12,.86,-.1,6);g.muscle(m,f,hot.has('triceps'))}
    [m,f]=fo.musc(1,.03,.72,.05,5);g.muscle(m,f,hot.has('forearm'));[m,f]=fo.musc(-1,.03,.7,.05,4);g.muscle(m,f,false);
    if(!o.short)g.boneDot(add(A.el,mul(up.n,-lerpProf(up.pb,1)*.6)),2,2.6)};
  const delt=(A)=>{ // deltoid cap round the shoulder, fibres running down the arm
    const d=o.short?dirA(0):sub(A.el,A.s0),u=mul(d,1/(len(d)||1)),n=[u[1],-u[0]],ks=o.short?.62:.85,P=(x,y)=>add(add(A.s0,mul(u,y*ks)),mul(n,x*ks));
    const out=[P(-7.2,-3),P(-3.5,-7),P(2.5,-7),P(7,-3),P(6.6,4),P(4.6,10),P(1.5,15),P(-2.2,12),P(-6,5)];
    const F=[];for(let k=-5;k<=5;k+=2)F.push([P(k*.8,-5.6),P(k*.75,3),P(k*.25+.4,13)]);
    g.muscle(out,F,hot.has('delts'))};

  // ── draw: far limbs, bench/wall props, trunk, head, near limbs ──
  if(o.props)g.raw(o.props(g.pts));
  armDraw(fA,true);legDraw(fL,true);
  g.cut1=g.s.length;
  // trunk outline (back side up, neck, front side down)
  const B=[[-.06,-9.6],[.1,-11],[.22,-9.2],[.36,-9.6],[.5,-11.2],[.66,-12.6],[.8,-12.8],[.92,-11.6],[1,-8.6]],Fr=[[1,7],[.92,10.8],[.8,13],[.7,12.4],[.56,10.6],[.4,10.6],[.26,10.4],[.12,9.2],[-.06,8.2]];
  const th0=new Seg(nL.h,nL.kn,PROF.thigh),unit=v=>mul(v,1/(len(v)||1)),gTop=T(.2,-9.6),gBot=th0.at(.2,-1);
  const gOut=unit(add(mul(Fw,-1),mul(th0.n,-1))),ao=0; // backwards: between the back of the trunk and the back of the thigh
  // the seat: a rounded arc around a point just behind the hip joint, from the back of the pelvis to the back of the thigh
  const gC=add(hip,mul(gOut,3.5)),ang=v=>Math.atan2(v[1],v[0]),a0=ang(sub(gTop,gC));let a1=ang(sub(gBot,gC));
  let d1=a1-a0;while(d1<=-Math.PI)d1+=2*Math.PI;while(d1>Math.PI)d1-=2*Math.PI;
  {const midDot=d=>{const m=a0+d/2;return Math.cos(m)*gOut[0]+Math.sin(m)*gOut[1]},alt=d1-Math.sign(d1)*2*Math.PI;if(midDot(alt)>midDot(d1))d1=alt} // sweep the way that passes behind the hip
  const r0=len(sub(gTop,gC)),r1=len(sub(gBot,gC)),arc=t=>{const a=a0+d1*t,r=Math.min(r0+(r1-r0)*t,9.5)+2.2*Math.sin(Math.PI*t);return add(gC,[Math.cos(a)*r,Math.sin(a)*r])};
  const trB=B.map(([a,x])=>T(a,x));trB[0]=arc(.55);trB[1]=arc(.25);
  const tr=[...trB,T(1.08,-5.5),add(neck,mul(HU,3)),T(1.08,3.5),...Fr.map(([a,x])=>T(a,x))];
  g.skin(curve(tr));
  // glute: the rounded seat between the back of the pelvis and the back of the thigh, so it follows the hip as it bends
  {const outer=[0,.12,.25,.38,.5,.62,.75,.88,1].map(arc),inner=outer.map((p,i)=>i===0||i===outer.length-1?p:add(gC,mul(sub(p,gC),.12+.5*Math.abs(i/(outer.length-1)-.5))));
   g.muscle([...outer,...inner.slice(1,-1).reverse()],across(outer,inner,6).map(f=>f.slice(1,-1)),hot.has('glutes'))}
  // lower back (erector), lat, serratus, oblique, pec, trap
  g.muscle([T(.44,-10.2),T(.3,-9.2),T(.16,-9.8),T(.16,-7.2),T(.3,-6.6),T(.44,-7.4)],across([T(.44,-9.8),T(.3,-9),T(.18,-9.6)],[T(.44,-7.6),T(.3,-6.8),T(.18,-7.4)],4),hot.has('back'));
  const latE=[T(.84,-12.5),T(.7,-12.4),T(.56,-11.4),T(.44,-10.4),T(.3,-9.1)],ap=T(.84,-3.5);
  g.muscle([T(.88,-6),...latE,T(.3,-6.4),T(.48,-4.2),T(.66,-3),T(.82,-2)],fan(ap,latE,10),hot.has('lats'));
  for(let i=0;i<3;i++){const a=.66-i*.07;g.muscle([T(a+.02,0),T(a+.03,5),T(a,9.6),T(a-.03,5),T(a-.025,0)],[],hot.has('serratus'))}
  const obO=[T(.52,10.4),T(.38,10.5),T(.24,10.2),T(.14,9)],obI=[T(.5,1),T(.36,1),T(.24,1.5),T(.16,3)];
  g.muscle([...obO,...obI.slice().reverse()],across(obO,obI,6),hot.has('abs'));
  const pE=[T(.92,9.6),T(.84,12.8),T(.76,12.6),T(.7,11.6)],pap=T(.86,-1.5);
  g.muscle([T(.92,1),...pE,T(.72,5),T(.8,0)],fan(pap,pE,8),hot.has('chest'));
  g.muscle([T(1,-8.4),T(1.08,-5.4),T(1.02,-2.4),T(.92,-4),T(.86,-9)],fan(T(1.06,-4.5),[T(.9,-10),T(.9,-6),T(.94,-4)],4),hot.has('traps'));
  g.bone([T(.97,-2),T(.99,3),T(.98,8)],2.6); // collarbone
  g.boneDot(T(.12,6),2,1.2,lean+20); // front of the pelvis
  // head: skull + face, ear, eye, hair
  const hd=[H(-9,2),H(-8.4,8),H(-3.5,12),H(3.5,11.6),H(8,7.6),H(8.8,3),H(10.8,-.6),H(8.8,-2.6),H(9.3,-5.2),H(8.4,-7.6),H(5.6,-10.4),H(1.4,-10.2),H(-3,-7),H(-6.4,-4.6)];
  g.skin(curve(hd));g.line([H(-8.6,4),H(-6.6,9.6),H(-1.4,12.2),H(4.6,11.4),H(7.2,8.6)],'#6a7b88',1.8,.9);
  g.raw(`<ellipse cx="${f1(H(-1.5,0)[0])}" cy="${f1(H(-1.5,0)[1])}" rx="2.1" ry="3.1" transform="rotate(${ht} ${f1(H(-1.5,0)[0])} ${f1(H(-1.5,0)[1])})" fill="none" stroke="#4a5a66" stroke-width=".7"/>`);
  g.line([H(5.2,3.4),H(7.4,3.2)],'#3f4e5a',.8,1);g.line([H(8.6,-4.6),H(7,-4.9)],'#3f4e5a',.6,.9);
  g.line([H(-2,-7.4),H(1.8,-12.6)],'#7a8b98',.6,.8); // neck muscle (SCM)
  legDraw(nL,false);
  g.cut2=g.s.length;
  armDraw(nA,false);delt(nA);
  return g}

/* ═════════════ FRONT / BACK VIEW BODY ═════════════ */
function frontBack(o,back){
  const g=new Fig(),hot=new Set(o.hot||[]),tb=o.tilt||0,U=[Math.sin(R(tb)),-Math.cos(R(tb))],Rt=[Math.cos(R(tb)),Math.sin(R(tb))];
  const T=(a,x)=>add(mul(U,a*TL),mul(Rt,x));
  const ht=tb+(o.headTilt||0),HU=[Math.sin(R(ht)),-Math.cos(R(ht))],HR=[Math.cos(R(ht)),Math.sin(R(ht))];
  const neck=T(1,0),hc=add(neck,mul(HU,15.5)),H=(x,y)=>add(add(hc,mul(HR,x)),mul(HU,y));
  const shL=T(.9,-15.5),shR=T(.9,15.5),hpL=[-8,2],hpR=[8,2];
  const arm=(s,up,fo)=>{const el=add(s,mul(dirA(up),30)),wr=add(el,mul(dirA(fo),26));return{s,el,wr,fo}};
  const aL=arm(shL,o.upperL??-8,o.foreL??(o.upperL??-8)),aR=arm(shR,o.upperR??8,o.foreR??(o.upperR??8));
  const leg=(h,th,sn)=>{const kn=add(h,mul(dirA(th),44)),an=add(kn,mul(dirA(sn),42));return{h,kn,an}};
  const lL=leg(hpL,o.thighL??-2,o.shinL??(o.thighL??-2)),lR=leg(hpR,o.thighR??2,o.shinR??(o.thighR??2));
  g.pts={shL,shR,hpL,hpR,hipC:[0,2],neck,hc,head:H(0,12.5),elL:aL.el,elR:aR.el,wrL:aL.wr,wrR:aR.wr,handL:add(aL.wr,mul(dirA(aL.fo),10)),handR:add(aR.wr,mul(dirA(aR.fo),10)),knL:lL.kn,knR:lR.kn,anL:lL.an,anR:lR.an,T,H,
    earL:H(-9.6,0),earR:H(9.6,0)};
  if(o.props)g.raw(o.props(g.pts));
  const mir=(p)=>[p[1],p[0]]; // swap the two profile sides
  const legDraw=(L,right)=>{const pT=right?PROF.thighF:mir(PROF.thighF),pS=right?PROF.shinF:mir(PROF.shinF);const th=new Seg(L.h,L.kn,pT),sn=new Seg(L.kn,L.an,pS),out=right?1:-1;
    g.skin(sn.outline(.3,.3));
    const fd=sn.d,fn=[fd[1],-fd[0]],F=(x,y)=>add(add(L.an,mul(fn,x)),mul(fd,y));g.skin(curve([F(-3.6,-1),F(3.6,-1),F(4.8,5),F(3.2,8.4),F(-3.2,8.4),F(-4.8,5)]));
    g.skin(th.outline(.2,.4));
    let m,f;
    if(back){[m,f]=th.musc(out,.12,.9,-.75,8);g.muscle(m,f,hot.has('hamstrings'));[m,f]=sn.musc(out,.04,.62,-.05,5);g.muscle(m,f,hot.has('calves'));[m,f]=sn.musc(-out,.04,.6,-.05,5);g.muscle(m,f,hot.has('calves'))}
    else{[m,f]=th.musc(out,.1,.95,-.45,8);g.muscle(m,f,hot.has('quads'));[m,f]=th.musc(-out,.02,.6,.0,6);g.muscle(m,f,hot.has('adductors'));
      [m,f]=sn.musc(out,.08,.7,.2,5);g.muscle(m,f,hot.has('shins'));g.boneDot(L.kn,3,3.6)}};
  const armDraw=(A,right)=>{const pU=right?PROF.upperF:mir(PROF.upperF),pF=right?PROF.foreF:mir(PROF.foreF);const up=new Seg(A.s,A.el,pU),fo=new Seg(A.el,A.wr,pF),hd=new Seg(A.wr,add(A.wr,mul(dirA(A.fo),10)),[[3,3.4,3.3,2.8,2.1,1.4],[3,3.4,3.3,2.8,2.1,1.4]]);
    g.skin(hd.outline(.2,.8));g.skin(fo.outline(.4,.2));g.skin(up.outline(.5,.3));
    let m,f;[m,f]=up.musc(1,.2,.88,-.7,6);g.muscle(m,f,hot.has(back?'triceps':'biceps'));[m,f]=fo.musc(1,.03,.7,-.6,5);g.muscle(m,f,hot.has('forearm'));
    // deltoid
    const d=sub(A.el,A.s),u=mul(d,1/(len(d)||1)),n=[u[1],-u[0]],P=(x,y)=>add(add(A.s,mul(u,y)),mul(n,x));
    const F=[];for(let k=-5;k<=5;k+=2)F.push([P(k*.85,-5.4),P(k*.8,3),P(k*.25,13.5)]);
    g.muscle([P(-6.6,-2.6),P(-3.2,-6.4),P(2.4,-6.4),P(6.4,-2.6),P(6,3.4),P(4.2,8.6),P(1.2,13),P(-2,10.6),P(-5.6,4.2)],F,hot.has('delts'))};
  // trunk
  const W=[[-.06,13.4],[.06,14.4],[.2,12.4],[.34,12],[.5,13.4],[.66,14.6],[.8,16.4],[.9,17.6],[.97,12],[1.02,5.4]];
  const tr=[...W.map(([a,x])=>T(a,x)),T(1.1,4.6),T(1.1,-4.6),...W.slice().reverse().map(([a,x])=>T(a,-x)),T(-.12,-9),T(-.16,0),T(-.12,9)];
  // legs behind the trunk edge at the hips
  legDraw(lL,false);legDraw(lR,true);
  g.skin(curve(tr));
  const both=(fn)=>{fn(1);fn(-1)};
  if(!back){
    both(s=>{const E=[T(.9,s*14.5),T(.8,s*15),T(.7,s*13),T(.66,s*6)],ap=T(.86,s*16);g.muscle([T(.9,s*2),T(.92,s*8),T(.9,s*14.5),T(.8,s*15),T(.7,s*13),T(.68,s*6),T(.72,s*1.6)],fan(ap,[T(.92,s*3),T(.86,s*2),T(.76,s*2),T(.7,s*5)],7),hot.has('chest'))});
    for(let r=0;r<4;r++)both(s=>{const a0=.62-r*.13;g.muscle([T(a0,s*.8),T(a0,s*5.4),T(a0-.11,s*5.6),T(a0-.11,s*.8)],[],hot.has('abs'))});
    both(s=>{const O=[T(.62,s*12.6),T(.46,s*12.6),T(.3,s*12),T(.16,s*12.4)],I=[T(.62,s*7),T(.46,s*6.6),T(.3,s*6.4),T(.16,s*6.2)];g.muscle([...O,...I.slice().reverse()],across(O,I,5),hot.has('obliques'))});
    both(s=>g.muscle([T(1.04,s*4.6),T(.97,s*11),T(.92,s*14.5),T(.95,s*8),T(1,s*4.4)],[],hot.has('traps')));
    both(s=>g.bone([T(.97,s*2),T(.98,s*8),T(.95,s*14)],2.6));
    both(s=>g.boneDot(T(.1,s*10.6),1.6,2.4,tb));
  }else{
    // traps diamond, shoulder blades with the rotator cuff, lats, lower back, glutes
    const tz=[T(1.08,0),T(1.02,s1(4.6)),T(.92,15),T(.86,9),T(.6,0),T(.86,-9),T(.92,-15),T(1.02,-4.6)];function s1(x){return x}
    g.muscle(tz,fan(T(.84,0),[T(1.05,-3),T(.98,-9),T(.92,-14),T(.92,14),T(.98,9),T(1.05,3)],8),hot.has('traps'));
    both(s=>{const sc=[T(.88,s*6),T(.88,s*14.6),T(.66,s*8.4)];g.muscle([T(.87,s*6.4),T(.87,s*14),T(.8,s*14.4),T(.68,s*9),T(.72,s*6.6)],fan(T(.84,s*14.5),[T(.86,s*6.6),T(.8,s*6.4),T(.74,s*7.2),T(.7,s*8.6)],5),hot.has('cuff'));g.bone([T(.9,s*5.6),T(.9,s*15)],2.2)});
    both(s=>{const E=[T(.76,s*15.4),T(.62,s*14.4),T(.46,s*13),T(.3,s*11.4)],ap=T(.8,s*15.6);g.muscle([T(.8,s*15.6),...E,T(.24,s*3),T(.46,s*4),T(.64,s*9)],fan(ap,[T(.62,s*9),T(.46,s*4.4),T(.3,s*3.4),T(.25,s*5)],8),hot.has('lats'))});
    both(s=>g.muscle([T(.6,s*.8),T(.6,s*4),T(.2,s*4.4),T(.16,s*.8)],across([T(.58,s*1.2),T(.18,s*1.2)],[T(.58,s*3.8),T(.18,s*4)],3),hot.has('back')));
    both(s=>g.muscle([T(.14,s*.8),T(.18,s*9),T(.08,s*14),T(-.1,s*13.6),T(-.22,s*8),T(-.18,s*.8)],across([T(.14,s*1.2),T(.02,s*1),T(-.16,s*1.2)],[T(.16,s*11),T(.02,s*13.8),T(-.14,s*12)],6),hot.has('glutes')));
    g.line([T(.94,0),T(.2,0)],'#7d8f9c',.8,.8);
  }
  armDraw(aL,false);armDraw(aR,true);
  if(o.behindL){} // (arm behind the back is drawn via props/after)
  // head
  g.skin(curve([H(0,-11.8),H(6.4,-9.4),H(8.8,-3),H(9.4,4),H(7.4,9.8),H(0,12.6),H(-7.4,9.8),H(-9.4,4),H(-8.8,-3),H(-6.4,-9.4)]));
  for(const s of[1,-1])g.raw(`<ellipse cx="${f1(H(s*9.4,0)[0])}" cy="${f1(H(s*9.4,0)[1])}" rx="1.7" ry="3" transform="rotate(${ht} ${f1(H(s*9.4,0)[0])} ${f1(H(s*9.4,0)[1])})" fill="url(#${g.id}k)" stroke="#4a5a66" stroke-width=".7"/>`);
  if(back)g.line([H(-8.6,1),H(-8,8),H(0,12.4),H(8,8),H(8.6,1),H(6,-4),H(0,-5.4),H(-6,-4),H(-8.6,1)],'#6a7b88',1.6,.8,true);
  else{g.line([H(-8.4,4),H(-6,10.4),H(0,12.4),H(6,10.4),H(8.4,4)],'#6a7b88',1.8,.9);for(const s of[1,-1])g.line([H(s*2.4,2.2),H(s*5.2,2.2)],'#3f4e5a',.8,1);g.line([H(0,1),H(-.8,-3.2),H(.6,-3.6)],'#5a6a76',.6,.9);g.line([H(-2.4,-6.6),H(2.4,-6.6)],'#3f4e5a',.7,.9)}
  if(o.extra)g.raw(o.extra(g.pts,g));
  return g}

/* ═════════════ OVERLAYS ═════════════ */

const api={side,frontBack,Fig};
if(typeof window!=='undefined')window.FormCoachBody=api;
if(typeof module!=='undefined')module.exports=api;
})();
