/* ═══════════════════════════════════════════════════════════════════════
   FORM COACH: SLOW-MOTION REVIEW
   Replays a clean copy of the set at 1×, ½× or ¼×, frame by frame, with the
   joint angles drawn on from the tracking data saved for every frame.
   Jump to each rep's start / bottom / end, compare best and worst reps,
   measure your own angles, and save a frozen frame or a slow-motion clip.
   index.html supplies the set (rv) and a few helpers through init().
   ═══════════════════════════════════════════════════════════════════════ */
(function(){
const D=180/Math.PI;
let H=null,rv=null,info=null,vid,cv,g,raf=0,tool=null,pts=[],marks=[],showAng=true,showSk=true,busy=false;
const $=s=>document.querySelector(s);
const esc=s=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));

function build(){
  if($('#review'))return;
  const css=document.createElement('style');css.textContent=`
#review{background:#0b0c10;color:#eef0f2;min-height:100vh;padding-bottom:30px}
#review .rvTop{display:flex;align-items:center;gap:10px;padding:10px 12px;position:sticky;top:0;background:#0b0c10;z-index:3}
#review .rvTop b{font:700 20px "Barlow Condensed",Impact,sans-serif;letter-spacing:.02em;flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
#review .rvStage{position:relative;width:100%;height:min(62vh,560px);background:#000;touch-action:none}
#review .rvStage video,#review .rvStage canvas{position:absolute;inset:0;width:100%;height:100%;object-fit:contain}
#review .rvStage canvas{cursor:crosshair}
#review .rvBody{max-width:900px;margin:0 auto;padding:0 12px}
#review input[type=range]{width:100%;margin:12px 0 4px;accent-color:#d61f3a}
#review .rvRow{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin-top:8px}
#review .rb{border:1px solid #2a3038;background:#1b2026;color:#eef0f2;border-radius:10px;font:600 15px Inter,sans-serif;min-height:44px;padding:8px 12px;cursor:pointer}
#review .rb[aria-pressed=true]{background:#d61f3a;border-color:#d61f3a}
#review .rb.red{background:#d61f3a;border-color:#d61f3a}
#review .rvTime{font:600 15px Inter,sans-serif;color:#9aa3ad;margin-left:auto;font-variant-numeric:tabular-nums}
#review .rvReps{display:flex;gap:6px;overflow-x:auto;padding:4px 0}
#review .rvReps button{flex:0 0 auto;min-width:54px;border:2px solid transparent;border-radius:10px;font:700 15px Inter,sans-serif;padding:6px 8px;cursor:pointer;color:#0b0c10}
#review .rvReps button.on{border-color:#fff}
#review .rvReps small{display:block;font-weight:600;font-size:11px}
#review .lbl{font:600 13px Inter,sans-serif;color:#9aa3ad;text-transform:uppercase;letter-spacing:.04em;margin-top:16px}
#review textarea{width:100%;min-height:64px;border-radius:12px;border:1px solid #2a3038;background:#1b2026;color:#eef0f2;font:15px Inter,sans-serif;padding:10px;box-sizing:border-box}
#review .rvCmp{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:10px}
#review .rvCmp canvas{width:100%;border-radius:10px;background:#000}
#review .rvCmp div{font:600 14px Inter,sans-serif}
#review .rvDiff{margin-top:8px;font:15px Inter,sans-serif;line-height:1.5}
#review .rvMsg{font:14px Inter,sans-serif;color:#9aa3ad;margin-top:8px;min-height:20px}
`;document.head.appendChild(css);
  const m=document.createElement('main');m.id='review';m.hidden=true;m.innerHTML=`
<div class="rvTop"><button class="rb" id="rvBack">← Results</button><b id="rvTitle"></b></div>
<div class="rvStage"><video id="rvVid" playsinline muted preload="auto"></video><canvas id="rvCv"></canvas></div>
<div class="rvBody">
  <input type="range" id="rvScrub" min="0" max="1000" step="1" value="0">
  <div class="rvRow">
    <button class="rb" id="rvPrev" title="Back one frame">◀︎ 1</button>
    <button class="rb red" id="rvPlay">▶ Play</button>
    <button class="rb" id="rvNext" title="Forward one frame">1 ▶︎</button>
    <span class="rvTime" id="rvTime">0.00 s</span>
  </div>
  <div class="rvRow" id="rvSpeed"><button class="rb" data-s="1">1×</button><button class="rb" data-s=".5">½×</button><button class="rb" data-s=".25" aria-pressed="true">¼×</button></div>
  <div class="lbl">Reps (tap to jump)</div>
  <div class="rvReps" id="rvReps"></div>
  <div class="rvRow"><button class="rb" id="rvStart">Rep start</button><button class="rb" id="rvTurn">Bottom</button><button class="rb" id="rvEnd">Rep end</button></div>
  <div class="lbl">Show</div>
  <div class="rvRow"><button class="rb" id="rvAng" aria-pressed="true">Joint angles</button><button class="rb" id="rvSk" aria-pressed="true">Skeleton</button></div>
  <div class="lbl">Measure it yourself (pause first, then tap the picture)</div>
  <div class="rvRow"><button class="rb" id="rvTAng">Angle: tap 3 points</button><button class="rb" id="rvTLine">Line: tap 2 points</button><button class="rb" id="rvClear">Clear</button></div>
  <div class="rvMsg" id="rvMsg"></div>
  <div class="lbl">Best rep vs worst rep</div>
  <div class="rvRow"><button class="rb" id="rvCmpBtn">Compare at the bottom</button></div>
  <div id="rvCmpWrap" hidden><div class="rvCmp"><div><canvas id="rvC1"></canvas><div id="rvC1t"></div></div><div><canvas id="rvC2"></canvas><div id="rvC2t"></div></div></div><div class="rvDiff" id="rvDiff"></div></div>
  <div class="lbl">Coaching note (goes on the saved picture)</div>
  <textarea id="rvNote" placeholder="e.g. Chest drops here. Keep it up as you come out of the hole."></textarea>
  <div class="rvRow"><button class="rb red" id="rvSaveF">Save this frame</button><button class="rb" id="rvSaveC">Save slow-mo clip of this rep</button><button class="rb" id="rvSaveCmp" hidden>Save comparison</button></div>
</div>`;
  document.body.appendChild(m);
  vid=$('#rvVid');cv=$('#rvCv');g=cv.getContext('2d');
  $('#rvBack').onclick=close;
  $('#rvPlay').onclick=()=>{if(vid.paused){if(vid.currentTime>=vid.duration-.05)vid.currentTime=0;vid.play()}else vid.pause()};
  vid.onplay=()=>{$('#rvPlay').textContent='❚❚ Pause';loop()};vid.onpause=()=>{$('#rvPlay').textContent='▶ Play';redraw()};
  vid.onseeked=redraw;vid.onloadeddata=()=>{vid.playbackRate=rate;redraw()};
  $('#rvPrev').onclick=()=>step(-1);$('#rvNext').onclick=()=>step(1);
  $('#rvScrub').oninput=e=>{vid.pause();const d=dur();vid.currentTime=d*e.target.value/1000};
  $('#rvSpeed').onclick=e=>{const b=e.target.closest('button');if(!b)return;rate=+b.dataset.s;vid.playbackRate=rate;$('#rvSpeed').querySelectorAll('button').forEach(x=>x.setAttribute('aria-pressed',x===b))};
  $('#rvReps').onclick=e=>{const b=e.target.closest('button');if(!b)return;goRep(+b.dataset.i,'t0')};
  $('#rvStart').onclick=()=>goRep(curRep(),'t0');$('#rvTurn').onclick=()=>goRep(curRep(),'tb');$('#rvEnd').onclick=()=>goRep(curRep(),'t1');
  $('#rvAng').onclick=e=>{showAng=!showAng;e.target.setAttribute('aria-pressed',showAng);redraw()};
  $('#rvSk').onclick=e=>{showSk=!showSk;e.target.setAttribute('aria-pressed',showSk);redraw()};
  $('#rvTAng').onclick=()=>setTool(tool==='ang'?null:'ang');$('#rvTLine').onclick=()=>setTool(tool==='line'?null:'line');
  $('#rvClear').onclick=()=>{marks=[];pts=[];redraw();say('')};
  cv.addEventListener('pointerdown',tap);
  $('#rvCmpBtn').onclick=compare;
  $('#rvSaveF').onclick=saveFrame;$('#rvSaveC').onclick=saveClip;$('#rvSaveCmp').onclick=saveCompare;
  window.addEventListener('resize',()=>{if(!$('#review').hidden)redraw()});
}
let rate=.25;
const dur=()=>Number.isFinite(vid.duration)&&vid.duration>0?vid.duration:(rv&&rv.frames.length?rv.frames[rv.frames.length-1].t/1000:1);
const say=t=>{$('#rvMsg').textContent=t};
function setTool(t){tool=t;pts=[];$('#rvTAng').setAttribute('aria-pressed',t==='ang');$('#rvTLine').setAttribute('aria-pressed',t==='line');
  if(t){vid.pause();say(t==='ang'?'Tap three points: the middle one is the joint.':'Tap two points to draw a line.');$('.rvStage').scrollIntoView({block:'start',behavior:'smooth'})}else say('');redraw()}
function step(n){vid.pause();vid.currentTime=Math.max(0,Math.min(dur(),vid.currentTime+n/30))}
function goRep(i,k){const r=rv.reps[i];if(!r)return;vid.pause();vid.currentTime=Math.max(0,r[k]/1000+(k==='t0'?.02:k==='t1'?-.02:0))}
function curRep(){const t=vid.currentTime*1000;let best=0,bd=1e9;rv.reps.forEach((r,i)=>{const d=t<r.t0?r.t0-t:t>r.t1?t-r.t1:0;if(d<bd){bd=d;best=i}});return best}

// ── geometry: the stage shows the video "contained"; map video pixels to canvas pixels ──
function box(c=cv,w=vid.videoWidth||rv.w,h=vid.videoHeight||rv.h){
  const W=c.width,Hh=c.height,k=Math.min(W/w,Hh/h);return{k,ox:(W-w*k)/2,oy:(Hh-h*k)/2,w,h}}
function frameAt(ms){const F=rv.frames;if(!F.length)return null;let lo=0,hi=F.length-1;
  while(lo<hi){const m=(lo+hi)>>1;if(F[m].t<ms)lo=m+1;else hi=m}
  const a=F[Math.max(0,lo-1)],b=F[lo];const pick=Math.abs(a.t-ms)<Math.abs(b.t-ms)?a:b;return Math.abs(pick.t-ms)<250?pick:null}
function pix(fr,w,h){const P=fr.P.map(([x,y,v])=>({x:x*w,y:y*h,v}));for(const[i,x,y]of fr.f.est||[])P[i]={x:x*w,y:y*h,v:1};return P}
const ang3=(a,b,c)=>{const u=[a.x-b.x,a.y-b.y],v=[c.x-b.x,c.y-b.y];const d=(u[0]*v[0]+u[1]*v[1])/((Math.hypot(...u)*Math.hypot(...v))||1);return Math.acos(Math.max(-1,Math.min(1,d)))*D};
const fromVert=(top,bot)=>Math.atan2(Math.abs(top.x-bot.x),Math.abs(bot.y-top.y))*D;

// which angles help for this lift
function angleSet(fr,P){
  const s=H.SIDE[fr.f.side||'l'],o=H.SIDE[(fr.f.side||'l')==='l'?'r':'l'],J=k=>P[s[k]],ok=(...k)=>k.every(x=>P[s[x]]&&P[s[x]].v>=.3);
  const out=[],part=info.part||'',arms=/Chest|Back|Shoulders|Arms/.test(part),legs=/Legs|Glutes|Conditioning|Core/.test(part)||!arms;
  if(fr.f.front){ // front/back view: knee angle seen from the front for each leg, plus hip and shoulder tilt
    for(const sd of['l','r']){const q=H.SIDE[sd];if([q.hip,q.kn,q.an].every(i=>P[i].v>=.3))out.push({type:'j',a:P[q.hip],b:P[q.kn],c:P[q.an],name:(sd==='l'?'L':'R')+' knee',val:ang3(P[q.hip],P[q.kn],P[q.an])})}
    const tilt=(a,b,nm)=>{if(P[a].v<.3||P[b].v<.3)return;const t=Math.atan2(P[b].y-P[a].y,P[b].x-P[a].x)*D,d=Math.abs(((t+90)%180+180)%180-90);out.push({type:'t',a:P[a],b:P[b],name:nm,val:d})};
    tilt(23,24,'Hips');tilt(11,12,'Shoulders');return out}
  if(legs&&ok('hip','kn','an'))out.push({type:'j',a:J('hip'),b:J('kn'),c:J('an'),name:'Knee',val:ang3(J('hip'),J('kn'),J('an'))});
  if(ok('sh','hip','kn'))out.push({type:'j',a:J('sh'),b:J('hip'),c:J('kn'),name:'Hip',val:ang3(J('sh'),J('hip'),J('kn'))});
  if(ok('sh','hip'))out.push({type:'v',top:J('sh'),bot:J('hip'),name:'Torso',val:fromVert(J('sh'),J('hip'))});
  if(legs&&ok('kn','an'))out.push({type:'v',top:J('kn'),bot:J('an'),name:'Shin',val:fromVert(J('kn'),J('an'))});
  if(ok('sh','el','wr')&&(arms||/push|row|swing|press|pull|ball|ski/i.test(info.exName)))out.push({type:'j',a:J('sh'),b:J('el'),c:J('wr'),name:'Elbow',val:ang3(J('sh'),J('el'),J('wr'))});
  if(arms&&ok('hip','sh','el'))out.push({type:'j',a:J('hip'),b:J('sh'),c:J('el'),name:'Shoulder',val:ang3(J('hip'),J('sh'),J('el'))});
  return out}

function label(c,x,y,txt,sz,col='#fff'){c.font=`700 ${sz}px Inter,sans-serif`;const w=c.measureText(txt).width,p=sz*.35;
  c.fillStyle='rgba(0,0,0,.72)';c.beginPath();c.roundRect?c.roundRect(x-p,y-sz*.85,w+p*2,sz*1.25,sz*.3):c.rect(x-p,y-sz*.85,w+p*2,sz*1.25);c.fill();c.fillStyle=col;c.fillText(txt,x,y)}
// Labels are placed after all the lines are drawn, each one nudged up or down until it no longer overlaps a label
// already placed (the knee and shin readings sit close together at the bottom of a squat).
function placeLabels(c,Q){const boxes=[],W=c.canvas.width,Hh=c.canvas.height,hit=(a,b)=>a.x<b.x+b.w&&b.x<a.x+a.w&&a.y<b.y+b.h&&b.y<a.y+a.h;
  for(const q of Q){c.font=`700 ${q.sz}px Inter,sans-serif`;const w=c.measureText(q.txt).width+q.sz*.7,h=q.sz*1.25,gap=h*1.12;
    let x0=q.right?q.x:q.x-w;x0=Math.max(2,Math.min(W-w-2,x0));let best=null;
    for(let k=0;k<12&&!best;k++){const dy=(k%2?1:-1)*Math.ceil(k/2)*gap,y=q.y+dy,b={x:x0,y:y-q.sz*.85,w,h};
      if(b.y<2||b.y+h>Hh-2)continue;if(!boxes.some(o=>hit(b,o)))best={b,y}}
    if(!best)best={b:{x:x0,y:q.y-q.sz*.85,w,h},y:q.y};boxes.push(best.b);label(c,x0+q.sz*.35,best.y,q.txt,q.sz,q.col)}}
function drawAngles(c,list,bx){const sz=Math.max(13,Math.min(c.canvas.width,c.canvas.height)/34),T=p=>({x:p.x*bx.k+bx.ox,y:p.y*bx.k+bx.oy}),Q=[];
  c.lineWidth=Math.max(2,sz/6);c.textBaseline='alphabetic';
  for(const m of list){
    if(m.type==='j'){const a=T(m.a),b=T(m.b),cc=T(m.c),r=sz*2.2,a1=Math.atan2(a.y-b.y,a.x-b.x),a2=Math.atan2(cc.y-b.y,cc.x-b.x);
      let d=a2-a1;while(d>Math.PI)d-=2*Math.PI;while(d<-Math.PI)d+=2*Math.PI;
      c.strokeStyle='#ffd23f';c.beginPath();c.arc(b.x,b.y,r,a1,a1+d,d<0);c.stroke();
      const mid=a1+d/2,lx=b.x+Math.cos(mid)*r*1.45;Q.push({x:lx,y:b.y+Math.sin(mid)*r*1.45+sz*.4,right:Math.cos(mid)>=0,txt:`${m.name} ${Math.round(m.val)}°`,sz,col:'#ffd23f'})}
    else if(m.type==='v'){const t=T(m.top),b=T(m.bot),L=Math.hypot(t.x-b.x,t.y-b.y)*.6;
      c.setLineDash([sz*.4,sz*.35]);c.strokeStyle='rgba(120,220,255,.9)';c.beginPath();c.moveTo(b.x,b.y);c.lineTo(b.x,b.y-L);c.stroke();c.setLineDash([]);
      const a0=-Math.PI/2,a1=Math.atan2(t.y-b.y,t.x-b.x),r=L*.55;c.beginPath();c.arc(b.x,b.y,r,a0,a1,a1<a0);c.stroke();
      Q.push({x:b.x+(t.x>b.x?sz*.6:-sz*.6),y:b.y-L*.55,right:t.x>b.x,txt:`${m.name} ${Math.round(m.val)}° from upright`,sz:sz*.9,col:'#78dcff'})}
    else if(m.type==='t'){const a=T(m.a),b=T(m.b);c.strokeStyle='#ffd23f';c.beginPath();c.moveTo(a.x,a.y);c.lineTo(b.x,b.y);c.stroke();
      Q.push({x:(a.x+b.x)/2+sz,y:(a.y+b.y)/2-sz*.6,right:true,txt:`${m.name} tilt ${m.val.toFixed(1)}°`,sz:sz*.9,col:'#ffd23f'})}}
  // joint angles first: they matter most, so they keep their spot and the reference angles move around them
  placeLabels(c,Q.filter(q=>q.col==='#ffd23f').concat(Q.filter(q=>q.col!=='#ffd23f')))}
function drawMarks(c,bx){const sz=Math.max(13,Math.min(c.canvas.width,c.canvas.height)/34),T=p=>({x:p.x*bx.k+bx.ox,y:p.y*bx.k+bx.oy});
  c.lineWidth=Math.max(2,sz/6);
  for(const m of [...marks,...(pts.length?[{kind:tool,p:pts,partial:true}]:[])]){const P=m.p.map(T);
    c.strokeStyle='#3ddc84';c.fillStyle='#3ddc84';P.forEach(p=>{c.beginPath();c.arc(p.x,p.y,sz*.35,0,7);c.fill()});
    if(P.length>=2){c.beginPath();c.moveTo(P[0].x,P[0].y);for(const p of P.slice(1))c.lineTo(p.x,p.y);c.stroke()}
    if(m.kind==='ang'&&P.length===3){const v=ang3(m.p[0],m.p[1],m.p[2]);label(c,P[1].x+sz,P[1].y-sz,`${Math.round(v)}°`,sz*1.1,'#3ddc84')}
    if(m.kind==='line'&&P.length===2){const v=fromVert(m.p[0].y<m.p[1].y?m.p[0]:m.p[1],m.p[0].y<m.p[1].y?m.p[1]:m.p[0]);
      label(c,(P[0].x+P[1].x)/2+sz,(P[0].y+P[1].y)/2,`${Math.round(v)}° from vertical · ${Math.round(90-v)}° from level`,sz*.9,'#3ddc84')}}}
function overlay(c,ms,bx,fr=frameAt(ms)){
  if(fr){const P=pix(fr,bx.w,bx.h);if(showSk)H.draw(c,P,fr.f,bx.k,bx.ox,bx.oy);if(showAng)drawAngles(c,angleSet(fr,P),bx)}
  drawMarks(c,bx)}
function redraw(){
  if(!rv)return;const r=cv.getBoundingClientRect(),dpr=Math.min(2,window.devicePixelRatio||1);
  if(cv.width!==Math.round(r.width*dpr)||cv.height!==Math.round(r.height*dpr)){cv.width=Math.round(r.width*dpr);cv.height=Math.round(r.height*dpr)}
  g.clearRect(0,0,cv.width,cv.height);const ms=vid.currentTime*1000;overlay(g,ms,box());
  $('#rvTime').textContent=`${vid.currentTime.toFixed(2)} s`;if(document.activeElement!==$('#rvScrub'))$('#rvScrub').value=Math.round(vid.currentTime/dur()*1000);
  const ci=curRep();$('#rvReps').querySelectorAll('button').forEach((b,i)=>b.classList.toggle('on',i===ci))}
function loop(){cancelAnimationFrame(raf);const f=()=>{redraw();if(!vid.paused)raf=vid.requestVideoFrameCallback?vid.requestVideoFrameCallback(f):requestAnimationFrame(f)};f()}
function tap(e){if(!tool)return;const r=cv.getBoundingClientRect(),dpr=cv.width/r.width,bx=box();
  const p={x:((e.clientX-r.left)*dpr-bx.ox)/bx.k,y:((e.clientY-r.top)*dpr-bx.oy)/bx.k};pts.push(p);
  const need=tool==='ang'?3:2;if(pts.length===need){marks.push({kind:tool,p:pts});pts=[];
    if(tool==='ang'){const v=ang3(marks[marks.length-1].p[0],marks[marks.length-1].p[1],marks[marks.length-1].p[2]);say(`Measured ${Math.round(v)}°. Tap three more points for another, or Clear.`)}
    else say('Line drawn. Tap two more points for another, or Clear.')}
  redraw()}

// ── render a frozen frame (video + overlay + caption) to a canvas at full resolution ──
function seekTo(s){return new Promise(res=>{if(Math.abs(vid.currentTime-s)<.002)return res();const on=()=>{vid.removeEventListener('seeked',on);res()};vid.addEventListener('seeked',on);vid.currentTime=s})}
function still(c,ms,caption,note){
  const w=vid.videoWidth||rv.w,h=vid.videoHeight||rv.h,s=Math.min(1,1600/Math.max(w,h));c.width=Math.round(w*s);c.height=Math.round(h*s);
  const x=c.getContext('2d');x.drawImage(vid,0,0,c.width,c.height);overlay(x,ms,{k:s,ox:0,oy:0,w,h});
  const u=Math.max(c.width,c.height)/45,F=sz=>`700 ${Math.round(sz)}px "Barlow Condensed",Impact,sans-serif`;
  x.fillStyle='rgba(0,0,0,.55)';x.fillRect(0,0,c.width,u*3);x.fillStyle='#fff';x.font=F(u*1.5);x.textBaseline='middle';x.textAlign='left';x.fillText(caption.toUpperCase(),u*.7,u*1.5);
  x.textAlign='right';x.font=F(u*.9);x.fillStyle='rgba(255,255,255,.8)';x.fillText('FORM COACH',c.width-u*.7,u*1.5);
  if(note){x.font=`500 ${Math.round(u*1.05)}px Inter,sans-serif`;const words=note.split(/\s+/),lines=[];let l='';
    for(const wd of words){const t=l?l+' '+wd:wd;if(x.measureText(t).width>c.width-u*2.4&&l){lines.push(l);l=wd}else l=t}if(l)lines.push(l);
    const lh=u*1.45,bh=lines.length*lh+u*1.2;x.fillStyle='rgba(214,31,58,.92)';x.fillRect(0,c.height-bh,c.width,bh);x.fillStyle='#fff';x.textAlign='left';
    lines.forEach((t,i)=>x.fillText(t,u*1.2,c.height-bh+u*.6+lh*(i+.5)))}
  return c}
function capName(ms){const i=curRepAt(ms),r=rv.reps[i];return `${info.exName} · rep ${i+1}${r?` · ${r.total}/100${r.tag?' ('+r.tag+')':''}`:''} · ${(ms/1000).toFixed(2)} s`}
function curRepAt(ms){let best=0,bd=1e9;rv.reps.forEach((r,i)=>{const d=ms<r.t0?r.t0-ms:ms>r.t1?ms-r.t1:0;if(d<bd){bd=d;best=i}});return best}
async function shareBlob(blob,name,title){const file=new File([blob],name,{type:blob.type});
  try{if(navigator.canShare&&navigator.canShare({files:[file]})){await navigator.share({files:[file],title});return}}catch(e){if(e&&e.name==='AbortError')return}
  const u=URL.createObjectURL(blob),a=document.createElement('a');a.href=u;a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),4000)}
const stamp=()=>{const d=new Date();return `${d.getFullYear()}${String(d.getMonth()+1).padStart(2,'0')}${String(d.getDate()).padStart(2,'0')}-${String(d.getHours()).padStart(2,'0')}${String(d.getMinutes()).padStart(2,'0')}`};
async function saveFrame(){vid.pause();const ms=vid.currentTime*1000,c=still(document.createElement('canvas'),ms,capName(ms),$('#rvNote').value.trim());
  const b=await new Promise(r=>c.toBlob(r,'image/png'));await shareBlob(b,`FormCoach-${info.key}-frame-${stamp()}.png`,'Form Coach frame')}

// ── best vs worst rep at the bottom ──
let cmpData=null;
async function compare(){if(busy)return;const R=rv.reps.filter(r=>Number.isFinite(r.tb));if(R.length<2){say('Need at least two reps to compare.');return}
  busy=true;vid.pause();const best=R.reduce((a,b)=>b.total>a.total?b:a),worst=R.reduce((a,b)=>b.total<a.total?b:a),bi=rv.reps.indexOf(best),wi=rv.reps.indexOf(worst);
  const w0=vid.currentTime,one=async(r,i,c,lab)=>{await seekTo(r.tb/1000);still(c,r.tb,`${lab}: rep ${i+1} · ${r.total}/100`,'');const fr=frameAt(r.tb);return fr?angleSet(fr,pix(fr,vid.videoWidth||rv.w,vid.videoHeight||rv.h)):[]};
  const A=await one(best,bi,$('#rvC1'),'Best'),B=await one(worst,wi,$('#rvC2'),'Worst');await seekTo(w0);
  $('#rvC1t').textContent=`Best: rep ${bi+1} (${best.total})`;$('#rvC2t').textContent=`Worst: rep ${wi+1} (${worst.total})`;
  const rows=A.map(a=>{const b=B.find(x=>x.name===a.name);if(!b)return null;const d=b.val-a.val;
    return Math.abs(d)<3?`<b>${esc(a.name)}</b>: ${Math.round(a.val)}° vs ${Math.round(b.val)}° (about the same)`:`<b>${esc(a.name)}</b>: ${Math.round(a.val)}° on the best rep, ${Math.round(b.val)}° on the worst (${Math.abs(Math.round(d))}° ${d>0?'more':'less'})`}).filter(Boolean);
  $('#rvDiff').innerHTML=rows.length?rows.join('<br>'):'Angles could not be measured on one of these frames.';$('#rvCmpWrap').hidden=false;$('#rvSaveCmp').hidden=false;
  cmpData={bi,wi,best,worst,rows};busy=false;redraw()}
async function saveCompare(){if(!cmpData)return;const a=$('#rvC1'),b=$('#rvC2'),gap=Math.round(a.width*.02),c=document.createElement('canvas');
  const k=b.height?a.height/b.height:1;c.width=a.width+Math.round(b.width*k)+gap;c.height=a.height;const x=c.getContext('2d');x.fillStyle='#0b0c10';x.fillRect(0,0,c.width,c.height);
  x.drawImage(a,0,0);x.drawImage(b,a.width+gap,0,b.width*k,b.height*k);
  const note=$('#rvNote').value.trim();if(note){const u=c.height/40;x.font=`500 ${Math.round(u*1.05)}px Inter,sans-serif`;x.fillStyle='rgba(214,31,58,.92)';x.fillRect(0,c.height-u*2.6,c.width,u*2.6);x.fillStyle='#fff';x.textBaseline='middle';x.fillText(note.slice(0,140),u,c.height-u*1.3)}
  const bl=await new Promise(r=>c.toBlob(r,'image/png'));await shareBlob(bl,`FormCoach-${info.key}-best-vs-worst-${stamp()}.png`,'Form Coach comparison')}

// ── slow-motion clip of the current rep, angles burned in ──
async function saveClip(){if(busy)return;const i=curRep(),r=rv.reps[i];if(!r){say('No rep here to save.');return}
  const mime=['video/mp4;codecs=avc1','video/mp4','video/webm;codecs=vp9','video/webm'].find(m=>{try{return window.MediaRecorder&&MediaRecorder.isTypeSupported(m)}catch{return false}});
  const c0=document.createElement('canvas');if(!mime||!c0.captureStream){say('This phone can’t record a clip here. Save a frame instead.');return}
  busy=true;vid.pause();const sp=rate<1?rate:.5,a=Math.max(0,r.t0/1000-.3),z=Math.min(dur(),r.t1/1000+.3);
  await seekTo(a);const note=$('#rvNote').value.trim(),cap=`${info.exName} · rep ${i+1} · ${r.total}/100 · ${sp===.5?'½':sp===.25?'¼':sp}× speed`;
  still(c0,a*1000,cap,note);const st=c0.captureStream(30),mr=new MediaRecorder(st,{mimeType:mime,videoBitsPerSecond:5e6}),ch=[];mr.ondataavailable=e=>{if(e.data&&e.data.size)ch.push(e.data)};
  const done=new Promise(res=>mr.onstop=res);mr.start(500);vid.playbackRate=sp;
  say(`Recording rep ${i+1} at ${sp===.5?'½':'¼'} speed… ${Math.ceil((z-a)/sp)} s`);
  await vid.play();await new Promise(res=>{const f=()=>{still(c0,vid.currentTime*1000,cap,note);redraw();
      if(vid.currentTime>=z||vid.paused||vid.ended){res();return}vid.requestVideoFrameCallback?vid.requestVideoFrameCallback(f):requestAnimationFrame(f)};f()});
  vid.pause();vid.playbackRate=rate;mr.stop();await done;let b=new Blob(ch,{type:mime.split(';')[0]});
  if(window.FormCoachMP4)b=await window.FormCoachMP4.fixBlob(b).catch(()=>b);busy=false;say('');
  await shareBlob(b,`FormCoach-${info.key}-rep${i+1}-slowmo-${stamp()}.${mime.includes('mp4')?'mp4':'webm'}`,'Form Coach slow motion')}

function open(set,meta){build();rv=set;info=meta;marks=[];pts=[];setTool(null);cmpData=null;$('#rvCmpWrap').hidden=true;$('#rvSaveCmp').hidden=true;
  $('#rvTitle').textContent=`${meta.exName}${meta.view?` · ${meta.view}`:''} · slow-motion review`;$('#rvTurn').textContent=meta.ecc==='down'?'Bottom':'Top';
  $('#rvCmpBtn').textContent=`Compare at the ${meta.ecc==='down'?'bottom':'top'}`;
  const col=v=>v>=85?'#3ddc84':v>=65?'#ffb020':'#ff4d63';
  $('#rvReps').innerHTML=set.reps.map((r,i)=>`<button data-i="${i}" style="background:${col(r.total)}">${r.total}<small>rep ${i+1}${r.tag?' · '+esc(r.tag):''}</small></button>`).join('')||'<span class="rvMsg">No reps were scored in this set.</span>';
  H.screen('review');vid.src=set.url;vid.playbackRate=rate;vid.load();
  if(set.reps.length)vid.addEventListener('loadeddata',()=>goRep(0,'tb'),{once:true})}
function close(){vid.pause();cancelAnimationFrame(raf);H.back()}
window.FormCoachReview={init(h){H=h},open,close};
})();
