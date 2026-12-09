/* ═══════════════════════════════════════════════════════════════════════
   FORM COACH: ANATOMY FIGURES
   Draws each lift's card picture: an anatomy-style body built from one fixed set
   of human proportions, the muscles worked in red, the equipment as it looks from
   the side, and the app's tracking points on top. Pose data lives in exercises.js
   (each lift's `anatomy` block).

   Pose (side view, person faces right; angles in degrees):
     lean      torso from vertical: + leans forwards, -90 lying on the back (head left), +90 face down (head right)
     thigh, shin, foot, upper, fore   each segment's angle from straight down: + points forwards, 180 = straight up
     thigh2 … fore2   the far-side limbs, if they differ
     headTilt  extra head angle (+ chin towards the chest)
     floor     floor height (pose units below the hips) if the feet aren't on it; air: lift the feet off the floor
   Equipment items {type, at:'wr'|'sh'|'hip'|'kn'|'an'|'to'|'el'|'head', off:[x,y], …}:
     plate r · db r · dbv (dumbbell held vertically) · kb r · ball r · bar r · sandbag w h rot
     rect x y w h rot (dark pad / bench) · line from to (cable or pole) · post x (cable tower) · box w (step box to the floor)
     sled · rail (rower) · flywheel
   ═══════════════════════════════════════════════════════════════════════ */
(()=>{
const LEN={torso:25,neck:7.5,head:5.9,thigh:22.5,shin:22,foot:8.5,upper:16,fore:13.5};
const R=d=>d*Math.PI/180;
const P=(o,deg,len)=>[o[0]+Math.sin(R(deg))*len,o[1]+Math.cos(R(deg))*len];
function buildSide(p){
  const hip=[0,0],up=p.lean??0,sh=[Math.sin(R(up))*LEN.torso,-Math.cos(R(up))*LEN.torso];
  const nl=Math.hypot(sh[0],sh[1]),ha=Math.atan2(sh[0]/nl,-sh[1]/nl)*180/Math.PI+(p.headTilt??0);
  const head=[sh[0]+Math.sin(R(ha))*(LEN.neck+LEN.head),sh[1]-Math.cos(R(ha))*(LEN.neck+LEN.head)];
  const leg=(t,s,f)=>{const kn=P(hip,t,LEN.thigh),an=P(kn,s,LEN.shin),to=P(an,f??90,LEN.foot);return{kn,an,to}};
  const arm=(u,f,h)=>{const el=P(sh,u,LEN.upper),wr=P(el,f,LEN.fore),ha=h??f;return{el,wr,hd:P(wr,ha,3.3),ht:P(wr,ha,6.2)}};
  return{hip,sh,head,...leg(p.thigh??0,p.shin??0,p.foot),...arm(p.upper??0,p.fore??0,p.hand),
    far:{...leg(p.thigh2??p.thigh??0,p.shin2??p.shin??0,p.foot2??p.foot),...arm(p.upper2??p.upper??0,p.fore2??p.fore??0,p.hand2??p.hand)}};
}
let GID=0;
const BODY=()=>(typeof window!=='undefined'&&window.FormCoachBody)||(typeof require!=='undefined'?(()=>{try{return require('./body.js')}catch(e){return null}})():null);
const HOTMAP={forearms:'forearm'};
function anatomySVG(a){
  if(!a)return'';
  if(a.front)return frontSVG(a);
  const p=a.p,targets=a.t||[],equip=a.e||[],J=buildSide(p),id='an'+(++GID),B=BODY();
  let gb=null;
  if(B){gb=B.side({...p,hot:targets.map(t=>HOTMAP[t]||t)});const q=gb.pts,h=v=>[v[0]*.5,v[1]*.5],at=(w,d,l)=>[w[0]+d[0]*l,w[1]+d[1]*l];
    Object.assign(J,{hip:[0,0],sh:h(q.sh),head:h(q.hc),kn:h(q.nKn),an:h(q.nAn),to:h(q.toe),el:h(q.nEl),wr:h(q.nWr)});J.hd=at(J.wr,q.handDir,2.6);J.ht=at(J.wr,q.handDir,5);
    const fw=h(q.fWr);J.far={kn:h(q.fKn),an:h(q.fAn),to:h(q.fToe),el:h(q.fEl),wr:fw,hd:at(fw,q.fHandDir,2.6),ht:at(fw,q.fHandDir,5)}}
  const off=gb?[0,0]:[1.6,-1.2],F={};for(const k in J.far)F[k]=[J.far[k][0]+off[0],J.far[k][1]+off[1]];
  const fsh=[J.sh[0]+off[0],J.sh[1]+off[1]],fhip=[J.hip[0]+off[0],J.hip[1]+off[1]];
  const pt=s=>Array.isArray(s)?s:[(J[s.at]||[0,0])[0]+((s.off||[0,0])[0]),(J[s.at]||[0,0])[1]+((s.off||[0,0])[1])];
  const feetY=Math.max(J.an[1]+(gb?3.1:0),J.to[1],F.an[1]+(gb?3.1:0),F.to[1],J.ht[1]-.4,F.ht[1]-.4)+(gb?.6:2.4); // hands count too (push-ups)
  const floorY=p.floor??(feetY+(p.air||0));
  // bounding box: body, equipment, floor
  const bpts=[J.head,J.sh,J.hip,J.kn,J.an,J.to,J.el,J.wr,J.ht,F.kn,F.an,F.to,F.el,F.wr,F.ht];
  const epts=[];for(const e of equip){
    if(e.type==='rect'){const c=pt(e);epts.push([c[0]+e.x,c[1]+e.y],[c[0]+e.x+e.w,c[1]+e.y+e.h])}
    else if(e.type==='line'){epts.push(pt(e.from),pt(e.to))}
    else if(e.type==='post'){epts.push([e.x,floorY],[e.x,e.top??-45])}
    else if(e.type==='box'){const c=pt(e);epts.push([c[0]+(e.x??-8),c[1]],[c[0]+(e.x??-8)+(e.w??22),floorY])}
    else if(e.type==='sled'){const c=pt(e);epts.push([c[0]-4,floorY-12],[c[0]+20,floorY])}
    else if(e.type==='leg'){const c=pt(e);epts.push(c,[c[0],floorY])}
    else if(e.type==='rail'){epts.push([e.x1,floorY-e.h],[e.x2,floorY])}
    else{const c=pt(e),r=e.r||e.w||4;epts.push([c[0]-r,c[1]-r],[c[0]+r,c[1]+r])}}
  if(gb){const T0=gb.pts.T;bpts.push(...[[.3,-12],[.7,-13],[.75,13],[-.15,-12.6]].map(([u,o])=>{const v=T0(u,o);return[v[0]*.5,v[1]*.5]}))}
  const all=[...bpts,...epts],xs=all.map(q=>q[0]),ys=all.map(q=>q[1]);
  const minX=Math.min(...xs)-7,maxX=Math.max(...xs)+7,minY=Math.min(...ys,J.head[1]-LEN.head)-4,maxY=floorY;
  const k=Math.min(90/(maxX-minX),82/(maxY-minY)),tx=50-(minX+maxX)/2*k,ty=90-maxY*k,T=q=>[q[0]*k+tx,q[1]*k+ty];
  const V=(a,b)=>{const dx=b[0]-a[0],dy=b[1]-a[1],L=Math.hypot(dx,dy)||1;return{dx,dy,L,ux:dx/L,uy:dy/L}};
  let defs=`<linearGradient id="${id}m" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#ea6a4f"/><stop offset=".55" stop-color="#c63a2d"/><stop offset="1" stop-color="#8f1f1b"/></linearGradient>
<radialGradient id="${id}h" cx=".38" cy=".35" r=".75"><stop offset="0" stop-color="#fbf7f3"/><stop offset=".7" stop-color="#e2d8cf"/><stop offset="1" stop-color="#bfb2a6"/></radialGradient>
<radialGradient id="${id}p" cx=".4" cy=".35" r=".8"><stop offset="0" stop-color="#4a525b"/><stop offset=".75" stop-color="#262b31"/><stop offset="1" stop-color="#14171a"/></radialGradient>
<radialGradient id="${id}b" cx=".38" cy=".32" r=".8"><stop offset="0" stop-color="#f1d27a"/><stop offset=".7" stop-color="#d9a32c"/><stop offset="1" stop-color="#9c7012"/></radialGradient>`;
  let gi=0;
  const cyl=(a,b,w1,w2,dark)=>{a=T(a);b=T(b);w1*=k;w2*=k;const v=V(a,b),nx=-v.uy,ny=v.ux,g=`${id}c${gi++}`,mx=(a[0]+b[0])/2,my=(a[1]+b[1])/2,w=(w1+w2)/2;
    const c=dark?['#a89c92','#cfc5bc','#b5a99f','#8d8279']:['#c9bdb2','#f4efea','#e3d9d0','#b3a69b'];
    defs+=`<linearGradient id="${g}" gradientUnits="userSpaceOnUse" x1="${mx+nx*w}" y1="${my+ny*w}" x2="${mx-nx*w}" y2="${my-ny*w}"><stop offset="0" stop-color="${c[0]}"/><stop offset=".32" stop-color="${c[1]}"/><stop offset=".7" stop-color="${c[2]}"/><stop offset="1" stop-color="${c[3]}"/></linearGradient>`;
    const shp=`<path d="M${a[0]+nx*w1},${a[1]+ny*w1}L${b[0]+nx*w2},${b[1]+ny*w2}L${b[0]-nx*w2},${b[1]-ny*w2}L${a[0]-nx*w1},${a[1]-ny*w1}Z"/><circle cx="${a[0]}" cy="${a[1]}" r="${w1}"/><circle cx="${b[0]}" cy="${b[1]}" r="${w2}"/>`;
    return{shp,fill:`<g fill="url(#${g})">${shp}</g>`}};
  const group=(parts,edge)=>`<g fill="${edge}" stroke="${edge}" stroke-width="${1.1*k}" stroke-linejoin="round">${parts.map(q=>q.shp).join('')}</g>${parts.map(q=>q.fill).join('')}`;
  const on=m=>targets.includes(m);
  const belly=(a,b,t,len,offv,thick,front,name)=>{a=T(a);b=T(b);const v=V(a,b),fx=v.uy*front,fy=-v.ux*front,cx=a[0]+v.dx*t+fx*offv*k,cy=a[1]+v.dy*t+fy*offv*k,rx=v.L*len/2,ry=thick*k,ang=Math.atan2(v.dy,v.dx)*180/Math.PI,hot=on(name);
    const fill=hot?`url(#${id}m)`:'rgba(176,160,148,.28)',st=hot?'#6e1714':'rgba(120,105,95,.35)';
    return`<g transform="translate(${cx},${cy}) rotate(${ang})"><ellipse rx="${rx}" ry="${ry}" fill="${fill}" stroke="${st}" stroke-width="${.35*k}"/>${hot?[-.5,-.15,.2,.55].map(q=>`<path d="M${-rx*.8},${q*ry} Q0,${q*ry*1.35} ${rx*.8},${q*ry}" fill="none" stroke="#f6b0a4" stroke-width="${.22*k}" opacity=".75"/>`).join('')+`<ellipse rx="${rx*.55}" ry="${ry*.35}" cx="${-rx*.15}" cy="${-ry*.35}" fill="#fff" opacity=".18"/>`:''}</g>`};
  const fy=T([0,floorY])[1];
  const metal='#2b3036',metal2='#3a4047';
  const eq=where=>equip.filter(e=>(e.layer||'front')===where).map(e=>{
    const c=['rect','line','post','sled','rail','box','leg'].includes(e.type)?null:T(pt(e)),r=(e.r||0)*k;
    switch(e.type){
      case'plate':{const see=(e.layer||'front')!=='back'&&(e.layer||'front')!=='behind'; // a plate in front of the body is see-through, so the muscles still show
        return`<circle cx="${c[0]}" cy="${c[1]}" r="${r}" fill="url(#${id}p)" opacity="${e.op??(see?.42:.85)}"/><circle cx="${c[0]}" cy="${c[1]}" r="${r}" fill="none" stroke="#2a3036" stroke-width="${.7*k}" opacity="${see?.7:0}"/><circle cx="${c[0]}" cy="${c[1]}" r="${r*.92}" fill="none" stroke="#5d6670" stroke-width="${.5*k}" opacity=".8"/><circle cx="${c[0]}" cy="${c[1]}" r="${r*.2}" fill="#7d868f"/><circle cx="${c[0]}" cy="${c[1]}" r="${r*.09}" fill="#1b1f23"/>`;}
      case'db':return`<circle cx="${c[0]}" cy="${c[1]}" r="${r}" fill="url(#${id}p)"/><circle cx="${c[0]}" cy="${c[1]}" r="${r*.55}" fill="none" stroke="#5d6670" stroke-width="${.45*k}"/><circle cx="${c[0]}" cy="${c[1]}" r="${r*.16}" fill="#8a939b"/>`;
      case'bar':return`<circle cx="${c[0]}" cy="${c[1]}" r="${r||1.6*k}" fill="#8a939b" stroke="#2b3036" stroke-width="${.5*k}"/>`;
      case'ball':return`<circle cx="${c[0]}" cy="${c[1]}" r="${r}" fill="url(#${id}b)" stroke="#7a560e" stroke-width="${.4*k}"/><path d="M${c[0]-r},${c[1]} Q${c[0]},${c[1]+r*.45} ${c[0]+r},${c[1]}" fill="none" stroke="#7a560e" stroke-width="${.35*k}" opacity=".6"/>`;
      case'kb':return`<path d="M${c[0]-r*.55},${c[1]-r*.4} Q${c[0]-r*.6},${c[1]-r*1.35} ${c[0]},${c[1]-r*1.35} Q${c[0]+r*.6},${c[1]-r*1.35} ${c[0]+r*.55},${c[1]-r*.4}" fill="none" stroke="${metal}" stroke-width="${.9*k}"/><circle cx="${c[0]}" cy="${c[1]+r*.25}" r="${r*.85}" fill="url(#${id}p)"/>`;
      case'dbv':{const L=(e.len||9)*k,hw=3.4*k,hh=3.1*k,ang=e.rot||0;return`<g transform="translate(${c[0]},${c[1]}) rotate(${ang})"><rect x="${-.6*k}" y="${-L/2}" width="${1.2*k}" height="${L}" fill="#8a939b"/><rect x="${-hw}" y="${-L/2-hh}" width="${hw*2}" height="${hh}" rx="${.6*k}" fill="url(#${id}p)"/><rect x="${-hw}" y="${L/2}" width="${hw*2}" height="${hh}" rx="${.6*k}" fill="url(#${id}p)"/></g>`}
      case'sandbag':{const w=(e.w||16)*k,h=(e.h||8)*k;return`<g transform="translate(${c[0]},${c[1]}) rotate(${e.rot||0})"><rect x="${-w/2}" y="${-h/2}" width="${w}" height="${h}" rx="${h*.45}" fill="#3b4a3a" stroke="#1f281f" stroke-width="${.5*k}"/><path d="M${-w*.3},${-h*.5} v${h} M${w*.3},${-h*.5} v${h}" stroke="#596d57" stroke-width="${.5*k}"/></g>`}
      case'rect':{const o=T(pt(e)),x=o[0]+e.x*k,y=o[1]+e.y*k;return`<rect x="${x}" y="${y}" width="${e.w*k}" height="${e.h*k}" rx="${(e.rx??1)*k}" fill="${e.fill||metal}" transform="rotate(${e.rot||0} ${x} ${y})"/>`}
      case'line':{const a1=T(pt(e.from)),b1=T(pt(e.to));return`<line x1="${a1[0]}" y1="${a1[1]}" x2="${b1[0]}" y2="${b1[1]}" stroke="${e.color||'#4a525b'}" stroke-width="${(e.w||.7)*k}" stroke-linecap="round"/>`}
      case'post':{const x=T([e.x,0])[0],top=T([0,e.top??-45])[1];return`<rect x="${x-1.6*k}" y="${top}" width="${3.2*k}" height="${fy-top}" fill="${metal2}"/><circle cx="${x}" cy="${T([0,e.py??(e.top??-45)+3])[1]}" r="${1.8*k}" fill="#8a939b" stroke="${metal}" stroke-width="${.5*k}"/>`}
      case'box':{const o=T(pt(e)),x=o[0]+(e.x??-8)*k,w=(e.w??22)*k;return`<rect x="${x}" y="${o[1]}" width="${w}" height="${fy-o[1]}" rx="${.8*k}" fill="#5a4635" stroke="#3a2c20" stroke-width="${.5*k}"/><rect x="${x}" y="${o[1]}" width="${w}" height="${2*k}" fill="#7a604a"/>`}
      case'sled':{const h=T(pt(e)),x=h[0]-3*k,w=22*k;return`<line x1="${h[0]}" y1="${h[1]}" x2="${x+4*k}" y2="${fy-4*k}" stroke="${metal}" stroke-width="${1.3*k}" stroke-linecap="round"/><path d="M${x},${fy} h${w} l${-3*k},${-4*k} h${-w+6*k}Z" fill="${metal}"/><rect x="${x+6*k}" y="${fy-9*k}" width="${w-10*k}" height="${5*k}" rx="${1*k}" fill="url(#${id}p)"/>`}
      case'leg':{const o=T(pt(e)),w=(e.w||2.4)*k;return`<rect x="${o[0]-w/2}" y="${o[1]}" width="${w}" height="${Math.max(0,fy-o[1])}" fill="${metal2}"/><rect x="${o[0]-w*1.6}" y="${fy-1.2*k}" width="${w*3.2}" height="${1.2*k}" fill="${metal}"/>`}
      case'rail':{const a1=T([e.x1,floorY-e.h]),b1=T([e.x2,floorY-e.h]);return`<rect x="${a1[0]}" y="${a1[1]}" width="${b1[0]-a1[0]}" height="${1.8*k}" fill="${metal2}"/><rect x="${a1[0]+2*k}" y="${a1[1]}" width="${1.6*k}" height="${fy-a1[1]}" fill="${metal2}"/><rect x="${b1[0]-3.6*k}" y="${a1[1]}" width="${1.6*k}" height="${fy-a1[1]}" fill="${metal2}"/>`}
      case'flywheel':return`<circle cx="${c[0]}" cy="${c[1]}" r="${r}" fill="url(#${id}p)"/><circle cx="${c[0]}" cy="${c[1]}" r="${r*.35}" fill="#5d6670"/>`;
    }return''}).join('');
  // ── body outlines: smooth profiles along each segment (front / back half-widths at stations u) ──
  const PROF={
    torso:[[-0.1,4.15,6.59],[0.04,6.10,8.91],[0.2,6.71,7.6],[0.4,7.08,7.1],[0.6,7.93,7.5],[0.79,9.15,8.05],[0.93,8.17,7.44],[1.04,4.39,5.12]],
    thigh:[[-0.06,5.72,6.60],[0.15,6.49,6.27],[0.45,5.83,5.61],[0.75,4.84,4.62],[0.95,3.96,3.74],[1.05,3.30,3.30]],
    shin:[[-0.05,3.46,3.56],[0.12,3.35,4.32],[0.3,3.02,4.64],[0.55,2.59,3.24],[0.85,2.05,2.05],[1.03,1.94,2.05]],
    upper:[[-0.06,4.07,4.29],[0.14,4.40,4.40],[0.45,3.63,3.85],[0.7,3.30,3.52],[0.92,2.75,2.86],[1.04,2.53,2.64]],
    fore:[[-0.05,2.52,2.62],[0.2,3.04,2.62],[0.5,2.42,2.10],[0.85,1.78,1.68],[1.03,1.68,1.58]]};
  const wAt=(st,u,side)=>{const i=side>0?1:2;if(u<=st[0][0])return st[0][i];for(let j=1;j<st.length;j++)if(u<=st[j][0]){const t=(u-st[j-1][0])/(st[j][0]-st[j-1][0]);return st[j-1][i]+(st[j][i]-st[j-1][i])*t}return st[st.length-1][i]};
  const frame=(a,b,sg)=>{const A=T(a),B=T(b),v=V(A,B);return{A,v,fx:v.uy*sg,fy:-v.ux*sg,at:(u,off)=>[A[0]+v.dx*u+v.uy*sg*off*k,A[1]+v.dy*u-v.ux*sg*off*k]}};
  const smooth=pts=>{const n=pts.length;let d=`M${pts[0][0].toFixed(2)},${pts[0][1].toFixed(2)}`;for(let i=0;i<n;i++){const p0=pts[(i-1+n)%n],p1=pts[i],p2=pts[(i+1)%n],p3=pts[(i+2)%n];
    d+=`C${(p1[0]+(p2[0]-p0[0])/6).toFixed(2)},${(p1[1]+(p2[1]-p0[1])/6).toFixed(2)} ${(p2[0]-(p3[0]-p1[0])/6).toFixed(2)},${(p2[1]-(p3[1]-p1[1])/6).toFixed(2)} ${p2[0].toFixed(2)},${p2[1].toFixed(2)}`}return d+'Z'};
  const outline=(a,b,st,sg,dark)=>{const f=frame(a,b,sg),U=[];for(let i=0;i<=14;i++)U.push(st[0][0]+(st[st.length-1][0]-st[0][0])*i/14);
    const u0=U[0],u1=U[U.length-1],cap=(u,dir)=>{const wf=wAt(st,u,1),wb=wAt(st,u,-1),L=Math.max(.02,(wf+wb)/2/((V(T(a),T(b)).L)/k));return f.at(u+dir*L*.55,(wf-wb)/2)};
    const pts=[...U.map(u=>f.at(u,wAt(st,u,1))),cap(u1,1),...U.slice().reverse().map(u=>f.at(u,-wAt(st,u,-1))),cap(u0,-1)],g=`${id}c${gi++}`,m=f.at(.5,0),w=(wAt(st,.5,1)+wAt(st,.5,-1))/2*k;
    const c=dark?['#a89c92','#cfc5bc','#b5a99f','#8d8279']:['#c4b7ab','#f5f0eb','#e2d8ce','#ac9e92'];
    defs+=`<linearGradient id="${g}" gradientUnits="userSpaceOnUse" x1="${m[0]+f.fx*w}" y1="${m[1]+f.fy*w}" x2="${m[0]-f.fx*w}" y2="${m[1]-f.fy*w}"><stop offset="0" stop-color="${c[0]}"/><stop offset=".3" stop-color="${c[1]}"/><stop offset=".7" stop-color="${c[2]}"/><stop offset="1" stop-color="${c[3]}"/></linearGradient>`;
    const shp=`<path d="${smooth(pts)}"/>`;return{shp,fill:`<g fill="url(#${g})">${shp}</g>`}};
  // muscles follow the outline: a fusiform shape between the skin edge and the segment's middle
  const MUS=[];
  const muscle=(a,b,st,sg,side,u0,u1,name,o={})=>{const f=frame(a,b,sg),hot=on(name),N=12,inner=o.inner??.12,inset=o.inset??.86,pw=o.pw??.55;
    const edge=(u,t)=>{const w=wAt(st,u,side),taper=Math.pow(Math.sin(Math.PI*t),pw);return w*(inner+(inset-inner)*taper)};
    const out=[],inn=[];for(let i=0;i<=N;i++){const t=i/N,u=u0+(u1-u0)*t;out.push(f.at(u,side*edge(u,t)));inn.push(f.at(u,side*wAt(st,u,side)*inner))}
    const pts=[...out,...inn.slice(1,-1).reverse()];
    let fib='';if(hot)for(const q of[.3,.55,.78]){const line=[];for(let i=1;i<N;i++){const t=i/N,u=u0+(u1-u0)*t,w=wAt(st,u,side),e=edge(u,t),ii=w*inner;line.push(f.at(u,side*(ii+(e-ii)*q)))}fib+=`<path d="M${line.map(p=>p.map(x=>x.toFixed(2)).join(',')).join(' L')}" fill="none" stroke="#f4a79a" stroke-width="${.22*k}" opacity=".7"/>`}
    let extra='';if(o.segments&&hot)for(const su of o.segments){const p1=f.at(su,side*wAt(st,su,side)*inner),p2=f.at(su,side*wAt(st,su,side)*inset*.95);extra+=`<line x1="${p1[0]}" y1="${p1[1]}" x2="${p2[0]}" y2="${p2[1]}" stroke="#7a1c17" stroke-width="${.35*k}" opacity=".7"/>`}
    MUS.push(`<path d="${smooth(pts)}" fill="${hot?`url(#${id}m)`:'rgba(171,150,136,.2)'}" stroke="${hot?'#6e1714':'rgba(110,92,80,.5)'}" stroke-width="${(hot?.4:.32)*k}" stroke-linejoin="round"/>${fib}${extra}`);
    const r=MUS.pop();return r};
  const capDelt=(sh,el)=>{const f=frame(sh,el,1),st=PROF.upper,hot=on('delts'),pts=[];
    for(let i=0;i<=10;i++){const u=-.08+.42*i/10;pts.push(f.at(u,wAt(st,u,1)*(.95-.55*(i/10)**2)))}
    for(let i=10;i>=0;i--){const u=-.08+.42*i/10;pts.push(f.at(u,-wAt(st,u,-1)*(.95-.55*(i/10)**2)))}
    const c=T(sh);return`<path d="${smooth(pts)}" fill="${hot?`url(#${id}m)`:'rgba(171,150,136,.16)'}" stroke="${hot?'#6e1714':'rgba(120,100,88,.42)'}" stroke-width="${.4*k}"/>`+(hot?[-.35,0,.35].map(q=>{const p1=f.at(-.02,q*3),p2=f.at(.3,q*1.2);return`<path d="M${p1} L${p2}" stroke="#f4a79a" stroke-width="${.22*k}" opacity=".7"/>`}).join(''):'')};
  // ── assemble ──
  const farParts=[outline(fhip,F.kn,PROF.thigh,1,1),outline(F.kn,F.an,PROF.shin,1,1),cyl(F.an,F.to,1.9,1.3,1),outline(fsh,F.el,PROF.upper,1,1),outline(F.el,F.wr,PROF.fore,1,1),cyl(F.wr,F.ht,2.0,1.5,1),...(p.flatHand?[]:[cyl(F.hd,F.hd,2.3,2.3,1)])];
  const nd=V(J.sh,J.head),nb=[J.sh[0]+nd.ux*1.5,J.sh[1]+nd.uy*1.5],nt=[J.head[0]-nd.ux*3.6,J.head[1]-nd.uy*3.6];
  const trunk=[outline(J.hip,J.sh,PROF.torso,-1),cyl(nb,nt,3.3,2.8),outline(J.hip,J.kn,PROF.thigh,1),outline(J.kn,J.an,PROF.shin,1),cyl(J.an,J.to,2.0,1.4)];
  const armN=[outline(J.sh,J.el,PROF.upper,1),outline(J.el,J.wr,PROF.fore,1),cyl(J.wr,J.ht,2.15,1.6),...(p.flatHand?[]:[cyl(J.hd,J.hd,2.45,2.45)])];
  // head in profile: cranium, forehead, soft nose, lips, chin and jaw; ear and brow
  const hc=T(J.head),hr=LEN.head*k,up=V(T(J.sh),T(J.head)),fw=[-up.uy,up.ux],fwd=(J.to[0]-J.an[0])>=0||p.lean<-45?1:1;
  const F2=[fw[0]*fwd,fw[1]*fwd],M=`matrix(${F2[0]*hr},${F2[1]*hr},${-up.ux*hr},${-up.uy*hr},${hc[0]},${hc[1]})`;
  const headPath='M-.5,.95 C-1,.62 -1.06,-.4 -.62,-.86 C-.22,-1.16 .52,-1.08 .78,-.62 C.88,-.42 .86,-.26 .9,-.12 C.95,-.04 1.04,.05 1.04,.14 C1.04,.22 .96,.25 .9,.27 C.93,.33 .92,.38 .89,.42 C.92,.48 .9,.55 .84,.58 C.88,.64 .86,.74 .72,.78 C.48,.84 .22,.78 .08,.7 C-.06,.78 -.26,.92 -.5,.95Z';
  defs+=`<radialGradient id="${id}hd" cx=".35" cy=".3" r=".85"><stop offset="0" stop-color="#fbf7f3"/><stop offset=".65" stop-color="#e5dbd2"/><stop offset="1" stop-color="#b9ab9f"/></radialGradient>`;
  const headSVG=`<g transform="${M}"><path d="${headPath}" fill="url(#${id}hd)" stroke="#5f5650" stroke-width="${.55/LEN.head}" stroke-linejoin="round"/><path d="M-.2,-.08 C-.32,-.06 -.36,.14 -.26,.24 C-.18,.3 -.1,.22 -.12,.1" fill="#d9ccc0" stroke="#8a7e74" stroke-width="${.35/LEN.head}"/><path d="M.5,-.24 C.62,-.3 .74,-.28 .82,-.22" fill="none" stroke="#8a7e74" stroke-width="${.4/LEN.head}" stroke-linecap="round"/><path d="M.62,-.11 l.13,.01" stroke="#6f655d" stroke-width="${.45/LEN.head}" stroke-linecap="round"/><path d="M.84,.48 l-.1,0" stroke="#9a8d82" stroke-width="${.3/LEN.head}" stroke-linecap="round"/></g>`;
  let s;
  if(gb){const G=str=>`<g transform="translate(${tx.toFixed(2)},${ty.toFixed(2)}) scale(${(k*.5).toFixed(4)})">${str}</g>`;
    s=gb.defs()+eq('back')+G(gb.s.slice(0,gb.cut1))+eq('behind')+G(gb.s.slice(gb.cut1,gb.cut2))+eq('mid')+G(gb.s.slice(gb.cut2))+eq('front')}
  else{
  s=eq('back')+group(farParts,'#6f665f')+eq('behind')+group(trunk,'#5f5650')+headSVG;
  s+=muscle(J.hip,J.sh,PROF.torso,-1,-1,-.08,.26,'glutes',{inner:.15,inset:.9,pw:.45})
    +muscle(J.hip,J.sh,PROF.torso,-1,-1,.3,.92,'back',{inner:.1,inset:.86,pw:.6})
    +muscle(J.hip,J.sh,PROF.torso,-1,1,.56,.98,'chest',{inner:.08,inset:.92,pw:.35})
    +muscle(J.hip,J.sh,PROF.torso,-1,1,.12,.6,'abs',{inner:.12,inset:.84,pw:.3,segments:[.24,.36,.48]});
  s+=muscle(J.hip,J.kn,PROF.thigh,1,1,.08,.94,'quads',{inner:.1,inset:.88,pw:.5})+muscle(J.hip,J.kn,PROF.thigh,1,-1,.12,.9,'hamstrings',{inner:.1,inset:.86,pw:.55})
    +muscle(J.kn,J.an,PROF.shin,1,-1,.06,.6,'calves',{inner:.1,inset:.9,pw:.5});
  s+=eq('mid')+group(armN,'#5f5650');
  s+=muscle(J.sh,J.el,PROF.upper,1,1,.24,.9,'biceps',{inner:.1,inset:.86,pw:.6})+muscle(J.sh,J.el,PROF.upper,1,-1,.18,.9,'triceps',{inner:.1,inset:.86,pw:.55})
    +muscle(J.el,J.wr,PROF.fore,1,1,.04,.62,'forearms',{inner:.08,inset:.86,pw:.5})+capDelt(J.sh,J.el);
  s+=eq('front');
  }
  const tk=[J.sh,J.el,J.wr,J.hip,J.kn,J.an,J.to].map(T),bn=[[0,1],[1,2],[0,3],[3,4],[4,5],[5,6]];
  s+=bn.map(([a1,b1])=>`<line x1="${tk[a1][0]}" y1="${tk[a1][1]}" x2="${tk[b1][0]}" y2="${tk[b1][1]}" stroke="#ff3b55" stroke-width="1" stroke-linecap="round"/>`).join('');
  s+=tk.map(q=>`<circle cx="${q[0]}" cy="${q[1]}" r="1.55" fill="#fff" stroke="#14171a" stroke-width=".55"/>`).join('');
  const sx=T(J.hip)[0];
  return`<svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><defs>${defs}</defs><ellipse cx="${sx}" cy="${fy+.6}" rx="30" ry="2.2" fill="#000" opacity=".07"/><line x1="4" y1="${fy}" x2="96" y2="${fy}" stroke="#d6dade" stroke-width="1.2"/>${s}</svg>`;
}
// front view (used for the lateral raise): symmetric figure, arms raised to `abd` degrees
function frontSVG(a){
  const B=BODY();if(B&&!a.oldFront)return frontSculpt(a,B);
  return frontOld(a)}
function frontSculpt(a,B){
  const abd=a.abd??85,targets=(a.t||[]).map(t=>HOTMAP[t]||t),g=B.frontBack({hot:targets,upperL:-abd,upperR:abd,foreL:-abd,foreR:abd},false),q=g.pts;
  const hd=[q.handL,q.handR],pts=[q.head,q.wrL,q.wrR,...hd,q.anL,q.anR,[q.T(1,-22)[0],q.head[1]],[q.T(1,22)[0],q.head[1]]];
  const minX=Math.min(...pts.map(v=>v[0]))-12,maxX=Math.max(...pts.map(v=>v[0]))+12,minY=Math.min(...pts.map(v=>v[1]))-6,maxY=Math.max(q.anL[1],q.anR[1])+9;
  const k=Math.min(92/(maxX-minX),84/(maxY-minY)),tx=50-(minX+maxX)/2*k,ty=91-maxY*k,T=v=>[v[0]*k+tx,v[1]*k+ty],id='an'+(++GID);
  const dbs=a.noDb?'':hd.map((c,i)=>{const p=T(c),r=7.2*k;return`<g><rect x="${p[0]-r*.28}" y="${p[1]-r*1.25}" width="${r*.56}" height="${r*2.5}" rx="${r*.2}" fill="#3a4148"/><circle cx="${p[0]}" cy="${p[1]-r}" r="${r*.62}" fill="url(#${id}p)"/><circle cx="${p[0]}" cy="${p[1]+r}" r="${r*.62}" fill="url(#${id}p)"/></g>`}).join('');
  const tk=[q.shL,q.elL,q.wrL,q.shR,q.elR,q.wrR,q.hpL,q.knL,q.anL,q.hpR,q.knR,q.anR].map(T),bn=[[0,1],[1,2],[3,4],[4,5],[0,3],[0,6],[3,9],[6,9],[6,7],[7,8],[9,10],[10,11]];
  const fy=T([0,maxY-4])[1];
  return`<svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><defs><radialGradient id="${id}p" cx=".4" cy=".35" r=".8"><stop offset="0" stop-color="#4a525b"/><stop offset=".75" stop-color="#262b31"/><stop offset="1" stop-color="#14171a"/></radialGradient></defs>${g.defs()}
<ellipse cx="50" cy="${fy+.6}" rx="22" ry="2" fill="#000" opacity=".07"/><line x1="4" y1="${fy}" x2="96" y2="${fy}" stroke="#d6dade" stroke-width="1.2"/>
<g transform="translate(${tx.toFixed(2)},${ty.toFixed(2)}) scale(${k.toFixed(4)})">${g.s}</g>${dbs}
${bn.map(([a1,b1])=>`<line x1="${tk[a1][0]}" y1="${tk[a1][1]}" x2="${tk[b1][0]}" y2="${tk[b1][1]}" stroke="#ff3b55" stroke-width="1" stroke-linecap="round"/>`).join('')}${tk.map(v=>`<circle cx="${v[0]}" cy="${v[1]}" r="1.55" fill="#fff" stroke="#14171a" stroke-width=".55"/>`).join('')}</svg>`}
function frontOld(a){
  const id='an'+(++GID),abd=a.abd??85,targets=a.t||[],on=m=>targets.includes(m),k=.88,cx=50,hy=90-47*.88;
  const T=q=>[cx+q[0]*k,hy+q[1]*k];
  const shL=[-8.5,-25],shR=[8.5,-25],hL=[-5.2,0],hR=[5.2,0],kL=[-5.6,22.5],kR=[5.6,22.5],aL=[-5.9,44.5],aR=[5.9,44.5];
  const arm=(sh,sg)=>{const el=[sh[0]+sg*Math.sin(R(abd))*16,sh[1]+Math.cos(R(abd))*16],wr=[el[0]+sg*Math.sin(R(abd))*13.5,el[1]+Math.cos(R(abd))*13.5];return{el,wr}};
  const AL=arm(shL,-1),AR=arm(shR,1);
  const V=(p1,p2)=>{const dx=p2[0]-p1[0],dy=p2[1]-p1[1],L=Math.hypot(dx,dy)||1;return{dx,dy,L,ux:dx/L,uy:dy/L}};
  let defs=`<linearGradient id="${id}m" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#ea6a4f"/><stop offset=".55" stop-color="#c63a2d"/><stop offset="1" stop-color="#8f1f1b"/></linearGradient><radialGradient id="${id}h" cx=".4" cy=".35" r=".75"><stop offset="0" stop-color="#fbf7f3"/><stop offset=".7" stop-color="#e2d8cf"/><stop offset="1" stop-color="#bfb2a6"/></radialGradient><radialGradient id="${id}p" cx=".4" cy=".35" r=".8"><stop offset="0" stop-color="#4a525b"/><stop offset=".75" stop-color="#262b31"/><stop offset="1" stop-color="#14171a"/></radialGradient>`;let gi=0;
  const cyl=(p1,p2,w1,w2)=>{p1=T(p1);p2=T(p2);w1*=k;w2*=k;const v=V(p1,p2),nx=-v.uy,ny=v.ux,g=`${id}c${gi++}`,mx=(p1[0]+p2[0])/2,my=(p1[1]+p2[1])/2,w=(w1+w2)/2;
    defs+=`<linearGradient id="${g}" gradientUnits="userSpaceOnUse" x1="${mx+nx*w}" y1="${my+ny*w}" x2="${mx-nx*w}" y2="${my-ny*w}"><stop offset="0" stop-color="#c9bdb2"/><stop offset=".32" stop-color="#f4efea"/><stop offset=".7" stop-color="#e3d9d0"/><stop offset="1" stop-color="#b3a69b"/></linearGradient>`;
    const shp=`<path d="M${p1[0]+nx*w1},${p1[1]+ny*w1}L${p2[0]+nx*w2},${p2[1]+ny*w2}L${p2[0]-nx*w2},${p2[1]-ny*w2}L${p1[0]-nx*w1},${p1[1]-ny*w1}Z"/><circle cx="${p1[0]}" cy="${p1[1]}" r="${w1}"/><circle cx="${p2[0]}" cy="${p2[1]}" r="${w2}"/>`;return{shp,fill:`<g fill="url(#${g})">${shp}</g>`}};
  const torsoPath=`<path d="M${T([-10.5,-26])} L${T([10.5,-26])} L${T([7.2,1])} L${T([-7.2,1])}Z"/>`;
  const parts=[cyl([0,-26],[0,-32],2.8,2.6),cyl(hL,kL,5.6,4),cyl(kL,aL,3.6,2.2),cyl(hR,kR,5.6,4),cyl(kR,aR,3.6,2.2),cyl(shL,AL.el,3.7,2.9),cyl(AL.el,AL.wr,2.9,1.9),cyl(shR,AR.el,3.7,2.9),cyl(AR.el,AR.wr,2.9,1.9)];
  defs+=`<linearGradient id="${id}t" x1="0" x2="1"><stop offset="0" stop-color="#c9bdb2"/><stop offset=".45" stop-color="#f4efea"/><stop offset="1" stop-color="#b3a69b"/></linearGradient>`;
  let s=`<g fill="#5f5650" stroke="#5f5650" stroke-width="${1.1*k}" stroke-linejoin="round">${parts.map(q=>q.shp).join('')}${torsoPath}</g>${parts.map(q=>q.fill).join('')}<g fill="url(#${id}t)">${torsoPath}</g>`;
  const hc=T([0,-38.5]);s+=`<ellipse cx="${hc[0]}" cy="${hc[1]}" rx="${5*k}" ry="${6.1*k}" fill="url(#${id}h)" stroke="#5f5650" stroke-width="${.55*k}"/>`;
  const mus=(c,rx,ry,name,rot=0)=>{const q=T(c),hot=on(name);return`<ellipse cx="${q[0]}" cy="${q[1]}" rx="${rx*k}" ry="${ry*k}" transform="rotate(${rot} ${q[0]} ${q[1]})" fill="${hot?`url(#${id}m)`:'rgba(176,160,148,.28)'}" stroke="${hot?'#6e1714':'rgba(120,105,95,.35)'}" stroke-width="${.35*k}"/>`};
  s+=mus([-4.6,-19],4.2,3.4,'chest')+mus([4.6,-19],4.2,3.4,'chest')+mus([0,-8],3.4,5.5,'abs')+mus([-4,10],2.6,7,'quads',8)+mus([4,10],2.6,7,'quads',-8);
  s+=mus([-9.2,-24.5],3.6,3.2,'delts')+mus([9.2,-24.5],3.6,3.2,'delts')+mus([-4.5,-27.5],3.6,1.6,'traps',-14)+mus([4.5,-27.5],3.6,1.6,'traps',14);
  const db=q=>{const c=T(q);return`<circle cx="${c[0]}" cy="${c[1]}" r="${3.6*k}" fill="url(#${id}p)"/><circle cx="${c[0]}" cy="${c[1]}" r="${1.9*k}" fill="none" stroke="#5d6670" stroke-width="${.45*k}"/>`};
  s+=db([AL.wr[0]-1.5,AL.wr[1]])+db([AR.wr[0]+1.5,AR.wr[1]]);
  const tk=[shL,AL.el,AL.wr,shR,AR.el,AR.wr,hL,kL,aL,hR,kR,aR].map(T),bn=[[0,1],[1,2],[3,4],[4,5],[0,3],[0,6],[3,9],[6,9],[6,7],[7,8],[9,10],[10,11]];
  s+=bn.map(([a1,b1])=>`<line x1="${tk[a1][0]}" y1="${tk[a1][1]}" x2="${tk[b1][0]}" y2="${tk[b1][1]}" stroke="#ff3b55" stroke-width="1" stroke-linecap="round"/>`).join('');
  s+=tk.map(q=>`<circle cx="${q[0]}" cy="${q[1]}" r="1.55" fill="#fff" stroke="#14171a" stroke-width=".55"/>`).join('');
  const fy=T([0,47])[1];
  return`<svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><defs>${defs}</defs><ellipse cx="50" cy="${fy+.6}" rx="22" ry="2" fill="#000" opacity=".07"/><line x1="4" y1="${fy}" x2="96" y2="${fy}" stroke="#d6dade" stroke-width="1.2"/>${s}</svg>`;
}
const api={anatomySVG,LEN,buildSide};
if(typeof window!=='undefined')window.FormCoachAnatomy=api;
if(typeof module!=='undefined')module.exports=api;
})();
