/* ═══════════════════════════════════════════════════════════════════════
   FORM COACH: EXERCISE LIBRARY
   Every lift in the app is defined in this file. To add one, copy a block
   (the hip thrust at the bottom is a good template), give it a new key,
   and adjust the numbers. Save and refresh, and it appears on the home screen.

   ── Fields ──
   name, view        card title, and a filming tip (also shown while setting up)
   part              body-part section on the Gym tab (Legs, Glutes & hamstrings, Chest, Back, Shoulders, Arms, Conditioning)
   group, order      which tab it sits in ('gym' is the default, or 'hyrox') and its position in that tab
   rir               false to switch off the reps-in-reserve estimate (conditioning moves)
   front             optional front/back-view version of the lift (see the block at the end of this file)
   travel            true for stations that move across the floor (offers pass-by / follow filming)
   still             on a check: only valid with a still phone (dropped in follow mode, weights rescaled)
   unit              what one "rep" is called on screen, e.g. 'strides' or 'strokes' (default 'reps')
   figure            stick figure for the card on a 100×100 grid:
                     lines = polylines of [x,y] points (first one is drawn red),
                     head = [x,y], floor = y of the floor line, thin = line indexes drawn thinner (bars)
   signal(f)         one number that STARTS HIGH, DROPS during the rep, then RETURNS.
                     A rep counts when it drops by `enter` degrees and the total drop is ≥ `minRange`.
                     (Lifts that start bent, e.g. a press, use 180 - angle.)
   tail              ms to keep recording after the rep returns (default 350; longer to catch a jump)
   ecc               'down' = lowering happens while the signal drops (squat);
                     'up'   = lowering happens on the way back (curl, press, hip thrust)
   show(f)           live text under the lift name
   classify(R)       optional: label a rep that isn't a full rep, e.g. {label:'Nearly', why:'chin just short of the bar'}
   criteria          the checks; a score that returns NaN means 'couldn't measure' and is left out (others rescaled); the weights (w) must add up to 100.
                     score(R) returns 0–1; lin(x, good, bad) gives 1 at `good`, 0 at `bad`, a straight line between
                     val(R)  short text of what was measured (shown in the results)
                     cue     a few words, spoken after a bad rep (can be a function of R)
                     fix, drill   coaching text shown in "What to fix first"

   ── What R holds for each rep ──
   R.F      every frame of the rep (array of f)       R.T    their times in ms
   R.bf     the frame at the bottom of the signal     R.after frames from that point on
   R.ecc    lowering time in seconds
   R.gap    seconds since the previous rep finished (cycle time; NaN on the first rep)
   efficiency(m)   (Hyrox tab) optional race tips for the results page; m has rate, unit, dur, n, gMean, cv, crit(id) = average 0–1 score for a check
   R.ctx    {allow, allowL}: personal squat / lunge lean limits from your limb lengths;
            {heel, heelB, neck, shFlex, hipY}: values measured in your start position

   ── What each frame f holds (side-on view, side nearest the camera) ──
   knee, kneeB     knee angle, near / far leg (180 = straight)
   hip             shoulder-hip-knee angle (180 = standing tall)
   elbow           shoulder-elbow-wrist angle
   shFlex          hip-shoulder-elbow angle (0 = arm by side, 180 = overhead)
   lean            torso angle from vertical; + forward, − leaning back
   thigh           thigh angle from horizontal; + = hip above knee, 0 = parallel
   shFoot, wrFoot  shoulder / wrist ahead of mid-foot, as a fraction of leg length (NaN when the foot is hidden)
   wrLeg           wrist in front of the leg line (thigh above the knee, shin below), in thigh lengths; needs no foot
   wrKnee          wrist ahead of the knee, fraction of leg length
   noseUp          nose height above the wrists (the bar in a pull-up), in torso lengths
   ankleEst        true when the ankle was hidden and estimated from the knee
   hidden          near-side upper joints that couldn't be seen this frame ('sh','el','wr'); values that need them arrive as NaN
   heel, heelB     heel height above toe (fraction of shin length)
   sag             hip below (+) or above (−) the shoulder-ankle line, fraction of torso
   wrSh            wrist ahead of shoulder, fraction of upper-arm length
   neck            ear-shoulder-hip angle
   hipY            hip height in the picture (in torso lengths; smaller = higher)
   shWr            wrist below shoulder, in upper-arm lengths (≈0 = chest on the floor in a push-up)
   foreV           forearm angle from vertical (0 = wrist stacked over elbow)
   shin            shin angle from vertical; + = knee ahead of ankle
   knY, knYB, anY, anYB   knee / ankle heights in the picture (near / far leg, in shin lengths; bigger = lower)
   hipX            hip position across the picture (in torso lengths), for measuring jumps and travel
   seg             raw segment lengths {torso, femur, tibia, arm}
   ═══════════════════════════════════════════════════════════════════════ */
(()=>{
// helpers, no need to edit
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
const lin=(x,good,bad)=>clamp((x-bad)/(good-bad),0,1);
// max / min / mean skip frames where the value couldn't be measured (a joint hidden); NaN if none were
const vals=(F,k)=>F.map(f=>f[k]).filter(Number.isFinite);
const spread=(F,k)=>{const v=vals(F,k).sort((a,b)=>a-b);if(v.length<5)return NaN;const q=p=>v[Math.round((v.length-1)*p)];return q(.9)-q(.1)}; // range without the odd glitchy frame
const mx=(F,k)=>{const v=vals(F,k);return v.length?Math.max(...v):NaN}, mn=(F,k)=>{const v=vals(F,k);return v.length?Math.min(...v):NaN};
// ignores frames where a value couldn't be measured (e.g. foot hidden); NaN if none
// Rowing ratio: at steady rates the recovery should take about twice as long as the drive, but as the stroke rate
// rises the recovery has to shorten, so at sprint rates (36+ a minute) about 1.2× is good rowing.
const rowAim=R=>{const spm=Number.isFinite(R.gap)&&R.gap>.8&&R.gap<6?60/R.gap:24;return 2-.8*Math.max(0,Math.min(1,(spm-24)/12))};
const mxF=(F,k)=>{const v=F.map(f=>f[k]).filter(Number.isFinite);return v.length?Math.max(...v):NaN};
// Heel lift, cross-checked with the ankle. When the heel really comes up, the foot pivots on the ball
// and the ankle rises with it. The tracker sometimes "tips" the foot instead (heel point slides up the
// back of the ankle while the toe point drops) as the shin angles forward; then the ankle stays at floor height.
// So a heel only counts as lifted as far as the ankle rose too (ankle rises ~0.7× the heel; 0.6 allows slack).
const medV=a=>{const s=a.filter(Number.isFinite).sort((x,y)=>x-y);return s.length?s[s.length>>1]:NaN};
const heelLift=R=>{const F=R.F,tb=medV(F.map(f=>f.tibPx)),a0=medV(F.slice(0,5).map(f=>f.anRaw));
  // the ankle must clearly rise (past a small dead band for camera shake / tracker wobble) before a heel lift counts
  const v=F.map(f=>{const h=f.heel-R.ctx.heel;if(!Number.isFinite(h))return NaN;const a=(a0-f.anRaw)/tb;return Number.isFinite(a)?Math.min(h,Math.max(0,a-.02)/.7):h}).filter(Number.isFinite).sort((x,y)=>x-y);
  return v.length?v[Math.floor((v.length-1)*.9)]:NaN}; // 90th percentile: one glitchy frame can't fail the rep
const plankFrames=R=>{const G=R.F.filter(f=>Math.abs(f.lean)>65);return G.length?G:[R.bf]};
const durS=R=>(R.T[R.T.length-1]-R.T[0])/1000;
const jumpH=R=>Number.isFinite(R.ctx.hipY)?R.ctx.hipY-mn(R.after,'hipY'):NaN;
const iMax=(F,k)=>{let j=0;F.forEach((f,i)=>{if(f[k]>F[j][k])j=i});return j};
const gapTxt=(R,what)=>Number.isFinite(R.gap)?`${R.gap.toFixed(1)} s per ${what}`:`first ${what}, not timed`;
const mean=(F,k)=>{const v=vals(F,k);return v.length?v.reduce((a,b)=>a+b,0)/v.length:NaN};
const backKneeH=R=>{const f=R.bf,nearFront=f.knee<f.kneeB;return nearFront?f.anY-f.knYB:f.anYB-f.knY};
const holdTime=(R,test)=>{let d=0;for(let i=1;i<R.F.length;i++)if(test(R.F[i]))d+=(R.T[i]-R.T[i-1])/1000;return d};
const r0=x=>Math.round(x);
const tempo=(good,bad)=>({id:'tempo',label:'Control on the way down',w:0,score:R=>lin(R.ecc,good,bad),val:R=>`${R.ecc.toFixed(1)} s lowering (aim ≥ ${good} s)`,cue:'Slow the lowering',
  fix:`Rushed eccentrics bounce out of position and hide weak points. Count "one-and-two" on the way down.`,drill:'Tempo sets: 3 s down, 1 s pause, normal up, at 60–70% of your usual load.'});
const W=(c,w)=>({...c,w});

window.EXERCISES={
 squat:{part:'Legs',order:1,armsIdle:true,figure:{lines:[[[50,32],[30,58],[58,61],[50,86],[63,88]],[[50,32],[61,42],[67,35]],[[36,32],[66,32]]],head:[52,23],floor:92,thin:[2]},
  name:'Squat',view:'Side-on, phone at hip height',signal:f=>f.knee,enter:20,minRange:30,ecc:'down',show:f=>`Knee ${r0(f.knee)}° · Lean ${r0(f.lean)}°`,
  criteria:[
   {id:'depth',label:'Depth',w:30,score:R=>lin(mn(R.F,'thigh'),5,30),val:R=>{const x=mn(R.F,'thigh');return x<=0?`${r0(-x)}° below parallel`:`${r0(x)}° above parallel`},cue:'Sit deeper',
    fix:'Get the hip crease level with or just below the top of the knee. If you stall above that, it is usually ankle mobility, hip mobility or confidence at the bottom — not strength.',drill:'Pause goblet squats (3 s in the hole) and knee-to-wall ankle mobilisations, 2 × 10 each side before squatting.'},
   {id:'lean',label:'Torso angle for your build',w:25,score:R=>lin(mx(R.F,'lean'),R.ctx.allow,R.ctx.allow+25),val:R=>`${r0(mx(R.F,'lean'))}° forward lean (your limit ${R.ctx.allow}°)`,cue:'Chest up, brace',
    fix:'Your lean limit is set from your thigh-to-torso ratio — longer thighs earn more lean. Going past it usually means hips rising first or losing your brace.',drill:'Front-loaded squats (goblet or front squat) and heel-elevated squats to teach an upright torso; big breath and brace before every rep.'},
   {id:'balance',label:'Balance over mid-foot',w:15,score:R=>Number.isFinite(R.bf.shFoot)?lin(Math.abs(R.bf.shFoot),.12,.35):NaN,val:R=>`shoulders ${r0(Math.abs(R.bf.shFoot)*100)}% of leg length ${R.bf.shFoot>0?'ahead of':'behind'} mid-foot at the bottom`,cue:'Weight on mid-foot',
    fix:'The bar (your shoulders) should stay stacked over the middle of the foot. Drifting forward loads the lower back; sitting back too far tips you onto your heels.',drill:'Squat with toes lightly lifted for a set to feel mid-foot pressure, then grip the floor with the whole foot.'},
   {id:'heels',label:'Heels down',w:10,score:R=>lin(heelLift(R),.03,.12),val:R=>heelLift(R)>.05?'heels lifting':'heels stayed down',cue:'Keep heels down',
    fix:'Heels rising means the ankles have run out of range, so the knees can’t travel forward enough.',drill:'Knee-to-wall ankle drill, calf stretching, or squat with small plates / squat shoes under the heels while you build range.'},
   W(tempo(1.2,.4),10),
   {id:'lockout',label:'Full lockout',w:10,score:R=>lin(Math.min(mx(R.after,'knee'),mx(R.after,'hip')),170,150),val:R=>`hips ${r0(mx(R.after,'hip'))}°, knees ${r0(mx(R.after,'knee'))}° at the top`,cue:'Stand all the way up',
    fix:'Finish each rep by squeezing the glutes and standing tall so every rep has the same full range.',drill:'Pause 1 s at the top of each rep.'}]},
 deadlift:{part:'Glutes & hamstrings',order:3,figure:{lines:[[[62,38],[34,46],[48,66],[44,88],[56,88]],[[62,38],[61,55],[60,70]],[[46,74],[74,74]]],head:[71,33],floor:90,thin:[2]},
  name:'Deadlift / RDL',view:'Side-on, start standing',signal:f=>f.hip,enter:25,minRange:40,ecc:'down',show:f=>`Hip ${r0(f.hip)}° · Knee ${r0(f.knee)}°`,
  criteria:[
   {id:'hinge',label:'Hinge, not squat',w:15,score:R=>lin(R.bf.knee,110,85),val:R=>`knees ${r0(R.bf.knee)}° at the bottom`,cue:'Push hips back',
    fix:'A deadlift is a hip hinge: hips travel back, shins stay fairly vertical. Knees bending too much turns it into a squat and pushes the bar round the knees.',drill:'Dowel hip hinge (dowel touching head, upper back and tailbone) and wall hinges — push your bum back to touch a wall 15–20 cm behind you.'},
   {id:'path',label:'Bar close to the body',w:25,score:R=>{const G=R.F.filter(f=>f.hip<150);return lin(Math.max(...(G.length?G:[R.bf]).map(f=>f.wrLeg))-R.ctx.wrLeg,.15,.4)},
    val:R=>{const G=R.F.filter(f=>f.hip<150),x=Math.max(...(G.length?G:[R.bf]).map(f=>f.wrLeg))-R.ctx.wrLeg;return x<=.12?'hands stayed close to the legs':`hands drifted ${r0(x*100)}% of a thigh length away from the legs`},cue:'Keep the bar close',
    fix:'The bar should travel in a straight line over mid-foot, dragging up the shins and thighs. Every centimetre it drifts forward adds load to the lower back.',drill:'Lats on: "squeeze oranges in your armpits". Paused deadlifts just below the knee.'},
   {id:'together',label:'Hips and chest rise together',w:20,score:R=>{const kb=R.bf.knee,j=R.after.find(f=>f.knee>=kb+15);return j?lin(R.bf.lean-j.lean,8,0):1},val:R=>{const kb=R.bf.knee,j=R.after.find(f=>f.knee>=kb+15);return j?`chest rose ${r0(R.bf.lean-j.lean)}° while knees straightened 15°`:'stiff-leg pattern'},cue:'Chest and hips together',
    fix:'If the hips shoot up first, the lift turns into a stiff-leg pull with your back doing the work.',drill:'“Push the floor away” cue; paused deadlifts 2 cm off the floor; tempo pulls.'},
   {id:'lockout',label:'Lockout without leaning back',w:20,score:R=>lin(mx(R.after,'hip'),170,150)*lin(-mn(R.after,'lean'),8,20),val:R=>`hips ${r0(mx(R.after,'hip'))}° at the top, ${r0(Math.max(0,-mn(R.after,'lean')))}° lean back`,cue:'Squeeze glutes, stand tall',
    fix:'Finish with glutes, standing tall — don’t hyperextend the lower back at the top.',drill:'Banded hip thrusts and pull-throughs; 1 s glute squeeze at lockout.'},
   {id:'neck',label:'Neutral neck',w:10,score:R=>lin(R.ctx.neck-mn(R.F,'neck'),12,35),val:R=>`${r0(Math.max(0,R.ctx.neck-mn(R.F,'neck')))}° of head tilt`,cue:'Tuck the chin',
    fix:'Cranking the head up to look in the mirror kinks the neck. Keep a long neck, eyes on the floor a couple of metres ahead.',drill:'Make a "double chin" before each pull.'},
   W(tempo(1,.3),10)]},
 pushup:{part:'Chest',order:11,figure:{lines:[[[72,56],[44,63],[28,67],[12,71]],[[72,56],[73,67],[72,78]]],head:[81,50],floor:80},
  name:'Push-up',view:'Side-on, phone at floor level',straightLegs:true,signal:f=>f.elbow,enter:20,minRange:30,ecc:'down',show:f=>`Elbow ${r0(f.elbow)}°`,
  criteria:[
   {id:'depth',label:'Depth',w:30,score:R=>lin(mn(R.F,'elbow'),90,130),val:R=>`elbows ${r0(mn(R.F,'elbow'))}° at the bottom`,cue:'Chest to the floor',
    fix:'Lower until the elbows are at 90° or less — chest a fist from the floor.',drill:'Eccentric push-ups (5 s down) or hands-elevated push-ups through full range.'},
   {id:'line',label:'Straight body line',w:30,score:R=>lin(Math.max(q85(R.F,'sag'),-q15(R.F,'sag')),.08,.22),val:R=>q85(R.F,'sag')>=-q15(R.F,'sag')?`hips sagged ${r0(q85(R.F,'sag')*100)}% of torso`:`hips piked ${r0(-q15(R.F,'sag')*100)}% of torso`,cue:R=>q85(R.F,'sag')>=-q15(R.F,'sag')?'Squeeze glutes, hips up':'Drop the hips into line',
    fix:'Ears, shoulders, hips and ankles should stay in one line, like a moving plank.',drill:'Plank holds with glutes and quads squeezed, 3 × 30 s; then push-ups from a raised surface.'},
   {id:'lockout',label:'Full lockout',w:15,score:R=>lin(mx(R.after,'elbow'),165,145),val:R=>`elbows ${r0(mx(R.after,'elbow'))}° at the top`,cue:'Lock out at the top',
    fix:'Press all the way until the arms are straight and the shoulder blades spread.',drill:'Push-up plus: push the floor away at the top for 1 s.'},
   {id:'hands',label:'Hands under shoulders',w:10,score:R=>lin(Math.abs(R.bf.wrSh),.3,.7),val:R=>`hands ${Math.abs(R.bf.wrSh)<.3?'stacked under':R.bf.wrSh>0?'ahead of':'behind'} shoulders`,cue:'Stack hands under shoulders',
    fix:'At the bottom, wrists should be roughly under the elbows and just below the shoulders.',drill:'Set up in a plank first, then lower straight down.'},
   W(tempo(1,.3),15)]},
 press:{part:'Shoulders',order:5,figure:{lines:[[[48,32],[48,58],[48,74],[48,90],[58,90]],[[48,32],[49,19],[49,6]],[[34,6],[64,6]]],head:[52,22],floor:92,thin:[2]},
  name:'Overhead press',view:'Side-on, whole body in shot',signal:f=>180-f.elbow,enter:20,minRange:45,ecc:'up',show:f=>`Elbow ${r0(f.elbow)}° · Arm ${r0(f.shFlex)}°`,
  criteria:[
   {id:'lockout',label:'Arms locked out',w:25,score:R=>lin(mx(R.F,'elbow'),168,145),val:R=>`elbows ${r0(mx(R.F,'elbow'))}° at the top`,cue:'Punch to lockout',
    fix:'Finish every rep with straight arms.',drill:'Pin presses or Z-press at a lighter load.'},
   {id:'overhead',label:'Bar over the head, not in front',w:25,score:R=>lin(mx(R.F,'shFlex'),165,140),val:R=>`arms ${r0(mx(R.F,'shFlex'))}° from the torso`,cue:'Head through at the top',
    fix:'At lockout the bar should sit over the back of the head and mid-foot, biceps by the ears. Stopping short means tight lats or thoracic spine.',drill:'Wall slides, lat stretches and thoracic extensions over a foam roller.'},
   {id:'lean',label:'No leaning back',w:25,score:R=>lin(-mn(R.F,'lean'),8,25),val:R=>`${r0(Math.max(0,-mn(R.F,'lean')))}° lean back`,cue:'Squeeze glutes, ribs down',
    fix:'Leaning back turns it into an incline press and loads the lower back.',drill:'Half-kneeling single-arm press; squeeze glutes hard on every rep.'},
   {id:'range',label:'Full range at the bottom',w:15,score:R=>lin(Math.min(mn(R.F.slice(0,5),'elbow'),mn(R.F.slice(-6),'elbow')),95,125),val:R=>`elbows ${r0(Math.min(mn(R.F.slice(0,5),'elbow'),mn(R.F.slice(-6),'elbow')))}° at the bottom`,cue:'Bring it back to your chin',
    fix:'Lower the bar to chin or collarbone height each rep.',drill:'Pause 1 s at the bottom.'},
   W(tempo(1,.3),10)]},
 lunge:{part:'Legs',order:9,figure:{lines:[[[48,28],[48,54],[70,57],[70,82],[80,84]],[[48,54],[36,74],[18,74]],[[48,28],[54,42],[52,54]]],head:[50,18],floor:92},
  name:'Lunge / split squat',view:'Side-on, start standing',signal:f=>Math.min(f.knee,f.kneeB),enter:25,minRange:35,ecc:'down',show:f=>`Knees ${r0(f.knee)}° / ${r0(f.kneeB)}°`,
  criteria:[
   {id:'depth',label:'Front leg depth',w:25,score:R=>lin(Math.min(R.bf.knee,R.bf.kneeB),100,135),val:R=>`front knee ${r0(Math.min(R.bf.knee,R.bf.kneeB))}°`,cue:'Drop the back knee lower',
    fix:'Aim for the front thigh roughly parallel, front knee around 90°.',drill:'Split squats with the back knee touching a pad or folded mat each rep.'},
   {id:'back',label:'Back knee towards the floor',w:15,score:R=>lin(Math.max(R.bf.knee,R.bf.kneeB),115,150),val:R=>`back knee ${r0(Math.max(R.bf.knee,R.bf.kneeB))}°`,cue:'Back knee down',
    fix:'Sink straight down between your feet rather than lunging forward over the front foot.',drill:'Static split squats before walking lunges.'},
   {id:'torso',label:'Tall torso for your build',w:25,score:R=>lin(mx(R.F,'lean'),R.ctx.allowL,R.ctx.allowL+25),val:R=>`${r0(mx(R.F,'lean'))}° lean (your limit ${R.ctx.allowL}°)`,cue:'Stay tall',
    fix:'A slight forward lean is fine (and loads the glutes); folding over the front leg isn’t.',drill:'Goblet-hold split squats to keep the chest up.'},
   {id:'heel',label:'Front heel down',w:15,score:R=>{const h=R.bf.knee<R.bf.kneeB?R.bf.heel-R.ctx.heel:R.bf.heelB-R.ctx.heelB;return Number.isFinite(h)?lin(h,.04,.14):NaN},val:R=>((R.bf.knee<R.bf.kneeB?R.bf.heel-R.ctx.heel:R.bf.heelB-R.ctx.heelB)>.06)?'front heel lifting':'front heel stayed down',cue:'Drive through the front heel',
    fix:'A lifting front heel means the stance is too short or the ankle is tight.',drill:'Lengthen the stance slightly; ankle mobility work.'},
   W(tempo(1,.3),10),
   {id:'lockout',label:'Stand tall between reps',w:10,score:R=>lin(mx(R.after.map(f=>({v:Math.min(f.knee,f.kneeB)})),'v'),165,145),val:R=>`knees ${r0(mx(R.after.map(f=>({v:Math.min(f.knee,f.kneeB)})),'v'))}° when standing`,cue:'Finish tall',
    fix:'Return to fully straight legs between reps.',drill:'Pause 1 s standing.'}]},
 curl:{part:'Arms',order:12,figure:{lines:[[[48,28],[48,56],[48,73],[48,90],[58,90]],[[48,28],[48,44],[60,35]]],head:[50,18],floor:92},
  name:'Bicep curl',view:'Side-on, curling arm nearest camera',signal:f=>f.elbow,enter:25,minRange:30,partialEnd:true,
  // short curls are counted and labelled (and capped) rather than ignored, so half reps show up as half reps
  classify:R=>{const top=mn(R.F,'elbow'),bot=Math.min(mx(R.F.slice(0,6),'elbow'),mx(R.F.slice(-6),'elbow'));
    const upShort=top>95,downShort=bot<120;
    if(upShort&&downShort)return{label:'Partial rep',why:'only the middle of the curl',cap:40};
    if(upShort)return{label:'Half rep',why:'didn’t curl past halfway',cap:50};
    if(downShort)return{label:'Half rep',why:'didn’t lower past halfway',cap:50};
    if(top>80)return{label:'Nearly',why:'not quite curled to the top',cap:75};
    return null},ecc:'up',show:f=>`Elbow ${r0(f.elbow)}°`,
  criteria:[
   {id:'ext',label:'Full stretch at the bottom',w:25,score:R=>lin(Math.min(mx(R.F.slice(0,6),'elbow'),mx(R.F.slice(-6),'elbow')),155,130),val:R=>`elbow opens to ${r0(Math.min(mx(R.F.slice(0,6),'elbow'),mx(R.F.slice(-6),'elbow')))}°`,cue:'Straighten fully',
    fix:'Lower until the arm is nearly straight — the stretched range is where a lot of the growth comes from.',drill:'Drop the weight 10–20% and own the bottom 1/3.'},
   {id:'top',label:'Full squeeze at the top',w:20,score:R=>lin(mn(R.F,'elbow'),50,80),val:R=>`elbow closes to ${r0(mn(R.F,'elbow'))}°`,cue:'Curl all the way up',
    fix:'Bring the forearm up until it meets the bicep and squeeze.',drill:'1 s squeeze at the top of each rep.'},
   {id:'elbow',label:'Elbows pinned',w:25,score:R=>lin(mx(R.F,'shFlex')-mn(R.F,'shFlex'),15,40),val:R=>`upper arm swung ${r0(mx(R.F,'shFlex')-mn(R.F,'shFlex'))}°`,cue:'Pin your elbows',
    fix:'If the elbow drifts forward the front delt takes over. Upper arm stays by your side.',drill:'Back against a wall, or preacher / spider curls.'},
   {id:'swing',label:'No body swing',w:20,score:R=>lin(mx(R.F,'lean')-mn(R.F,'lean'),5,18),val:R=>`torso rocked ${r0(mx(R.F,'lean')-mn(R.F,'lean'))}°`,cue:'No swinging',
    fix:'Rocking the torso means the weight is too heavy for strict reps.',drill:'Drop the load; seated or wall curls.'},
   W(tempo(1.5,.5),10)]},
 // ── Worked example of adding a lift: copy this block, rename the key, change the numbers ──
 hipthrust:{part:'Glutes & hamstrings',order:13,figure:{lines:[[[22,52],[52,48],[72,52],[72,80],[82,80]],[[12,58],[32,58]],[[22,58],[22,80]]],head:[13,48],floor:80,thin:[1,2]},
  name:'Hip thrust / glute bridge',view:'Side-on, phone at bench height',
  signal:f=>180-f.hip,      // starts high at the bottom, drops as the hips extend
  enter:20,minRange:40,ecc:'up',show:f=>`Hip ${r0(f.hip)}° · Knee ${r0(f.knee)}°`,
  criteria:[
   {id:'lockout',label:'Full hip extension',w:35,score:R=>lin(mx(R.F,'hip'),172,150),val:R=>`hips reach ${r0(mx(R.F,'hip'))}°`,cue:'Drive the hips all the way up',
    fix:'Finish with shoulders, hips and knees in one straight line — the last few degrees are where the glutes work hardest.',drill:'Banded glute bridges with a 2 s squeeze, 2 × 15.'},
   {id:'shin',label:'Shins vertical at the top',w:20,score:R=>lin(Math.abs(R.bf.knee-90),10,30),val:R=>`knees ${r0(R.bf.knee)}° at the top (aim ~90°)`,cue:R=>R.bf.knee>90?'Bring your feet closer':'Move your feet further out',
    fix:'Feet too far away turns it into a hamstring exercise; too close and the quads take over. Shins vertical at lockout.',drill:'Film one set and shift the feet until the knees sit at 90° at the top.'},
   {id:'pause',label:'Hold the squeeze',w:20,score:R=>lin(holdTime(R,f=>f.hip>=165),.8,.1),val:R=>`${holdTime(R,f=>f.hip>=165).toFixed(1)} s at the top`,cue:'Pause and squeeze at the top',
    fix:'Bouncing off the top skips the strongest contraction.',drill:'1 s pause on every rep; drop the load if you can’t hold it.'},
   {id:'range',label:'Full range',w:15,score:R=>lin(Math.min(mn(R.F.slice(0,5),'hip'),mn(R.F.slice(-6),'hip')),110,140),val:R=>`hips lower to ${r0(Math.min(mn(R.F.slice(0,5),'hip'),mn(R.F.slice(-6),'hip')))}°`,cue:'Lower the hips further',
    fix:'Lower until the hips are just off the floor between reps.',drill:'Tap the plates to the floor each rep.'},
   W(tempo(1,.3),10)]},

 // ───────────── Strength ─────────────
 row:{part:'Back',order:10,figure:{lines:[[[64,40],[36,48],[46,68],[42,88],[54,88]],[[64,40],[62,56],[62,70]],[[50,72],[76,72]]],head:[72,35],floor:90,thin:[2]},
  name:'Bent-over row',view:'Side-on, phone at hip height',signal:f=>f.elbow,enter:25,minRange:45,ecc:'up',show:f=>`Elbow ${r0(f.elbow)}° · Torso ${r0(f.lean)}°`,
  criteria:[
   {id:'still',label:'Torso stays still',w:25,score:R=>lin(mx(R.F,'lean')-mn(R.F,'lean'),5,18),val:R=>`torso moved ${r0(mx(R.F,'lean')-mn(R.F,'lean'))}° during the rep`,cue:'Lock the torso, no heaving',
    fix:'If the chest swings up as you pull, the lower back and momentum are doing the work instead of the lats and mid-back.',drill:'Chest-supported rows (incline bench) to feel a strict pull; then drop the barbell load 10–15%.'},
   {id:'hinge',label:'Hinged far enough',w:15,score:R=>lin(R.F[0].lean,45,20),val:R=>`torso ${r0(R.F[0].lean)}° from vertical (aim 45°+)`,cue:'Hinge further over',
    fix:'Too upright and it becomes a shrug. Aim for the torso at least 45° from vertical; closer to parallel trains more back.',drill:'RDL to the start position, hold it, then row.'},
   {id:'pull',label:'Pull all the way in',w:25,score:R=>lin(mn(R.F,'elbow'),80,110),val:R=>`elbows close to ${r0(mn(R.F,'elbow'))}°`,cue:'Pull to your belly button',
    fix:'Bring the bar or bells to the lower ribs / belly button with the elbows driving back past the torso.',drill:'1 s squeeze with the shoulder blades together at the top of every rep.'},
   {id:'stretch',label:'Full stretch at the bottom',w:15,score:R=>lin(Math.min(mx(R.F.slice(0,6),'elbow'),mx(R.F.slice(-6),'elbow')),160,135),val:R=>`arms open to ${r0(Math.min(mx(R.F.slice(0,6),'elbow'),mx(R.F.slice(-6),'elbow')))}°`,cue:'Straighten the arms fully',
    fix:'Let the arms go straight and the shoulder blades spread at the bottom of each rep.',drill:'Dead-stop (Pendlay) rows from the floor.'},
   {id:'knees',label:'Legs stay still',w:10,score:R=>lin(mx(R.F,'knee')-mn(R.F,'knee'),8,20),val:R=>`knees moved ${r0(mx(R.F,'knee')-mn(R.F,'knee'))}°`,cue:'No leg drive',
    fix:'Knees bouncing means you’re using leg drive to start the bar.',drill:'Soft fixed knees; lighter load.'},
   W(tempo(1,.3),10)]},

 kbswing:{part:'Glutes & hamstrings',order:14,figure:{lines:[[[48,30],[48,56],[48,73],[48,90],[58,90]],[[48,30],[66,35],[82,38]],[[82,38],[86,46],[78,46],[82,38]]],head:[50,20],floor:92},
  name:'Kettlebell swing',view:'Side-on, whole body and bell in shot',signal:f=>f.hip,enter:25,minRange:40,ecc:'down',show:f=>`Hip ${r0(f.hip)}° · Knee ${r0(f.knee)}°`,
  criteria:[
   {id:'hinge',label:'Hinge, not squat',w:20,score:R=>lin(R.bf.knee,130,100),val:R=>`knees ${r0(R.bf.knee)}° at the bottom`,cue:'Hips back, not down',
    fix:'A swing is a hinge: hips go back, shins stay near vertical, knees only soft. Squatting the swing turns it into a front-raise.',drill:'Wall hinges, then kettlebell deadlifts and hike-passes before swinging.'},
   {id:'snap',label:'Hip snap to lockout',w:25,score:R=>lin(mx(R.after,'hip'),172,155),val:R=>`hips reach ${r0(mx(R.after,'hip'))}° at the top`,cue:'Snap the hips, squeeze glutes',
    fix:'Every swing finishes in a vertical plank: hips fully open, glutes and quads tight.',drill:'Standing plank holds (squeeze everything for 10 s), then sets of 5 hard swings with a full pause.'},
   {id:'lean',label:'No leaning back',w:15,score:R=>lin(-mn(R.after,'lean'),5,15),val:R=>`${r0(Math.max(0,-mn(R.after,'lean')))}° lean back at the top`,cue:'Stand tall, don’t lean back',
    fix:'Leaning back at the top over-extends the lower back. Finish stacked: shoulders over hips over ankles.',drill:'Film side-on and stop each rep as a "standing plank".'},
   {id:'height',label:'Bell floats to chest height',w:15,score:R=>lin(mx(R.after,'shFlex'),80,50),val:R=>`arms reach ${r0(mx(R.after,'shFlex'))}° (90° = chest height)`,cue:'Drive harder with the hips',
    fix:'In a Russian swing the hip drive alone should float the bell to about chest height.',drill:'Heavier bell for fewer reps, focusing on a violent hip snap.'},
   {id:'hike',label:'Hike it back between the legs',w:15,score:R=>lin(R.bf.wrKnee,-.02,.2),val:R=>R.bf.wrKnee<=0?'bell went back between the legs':'bell stayed in front of the knees',cue:'Hike the bell back',
    fix:'Let the bell travel back high between the thighs ("attack the zip") so the hips load before each snap.',drill:'Hike-passes to a partner or dead-stop swings from the floor.'},
   {id:'arms',label:'Arms stay long',w:10,score:R=>lin(mn(R.F,'elbow'),150,120),val:R=>`elbows bend to ${r0(mn(R.F,'elbow'))}°`,cue:'Arms are ropes',
    fix:'Don’t lift the bell with the arms or shoulders; they just connect you to the bell.',drill:'Towel swings (grip a towel looped through the handle).'}]},

 bench:{part:'Chest',order:7,figure:{lines:[[[28,56],[58,56],[74,58],[76,80],[84,80]],[[28,56],[30,40],[30,26]],[[18,26],[42,26]],[[18,62],[66,62]],[[24,62],[24,80]],[[60,62],[60,80]]],head:[18,53],floor:80,thin:[2,3,4,5]},
  name:'Bench press',view:'Bench height, whole body in shot. With a barbell, stand 20–40° towards the feet so the far arm shows above the plate',signal:f=>f.elbow,enter:20,minRange:40,ecc:'down',show:f=>`Elbow ${r0(f.elbow)}° · Forearm ${r0(f.foreV)}°`,
  criteria:[
   {id:'depth',label:'Touch the chest',w:25,score:R=>lin(mn(R.F,'elbow'),90,120),val:R=>`elbows ${r0(mn(R.F,'elbow'))}° at the bottom`,cue:'Touch your chest',
    fix:'Bring the bar to the lower chest / sternum on every rep, under control.',drill:'1 s paused bench (competition-style) at 70–75%.'},
   {id:'forearm',label:'Forearms vertical at the bottom',w:20,score:R=>lin(R.bf.foreV,15,35),val:R=>`forearms ${r0(R.bf.foreV)}° off vertical`,cue:'Stack wrists over elbows',
    fix:'At the bottom the wrists should sit directly over the elbows. If not, the grip is too wide or narrow, or the bar is touching too high/low.',drill:'Adjust grip a finger-width at a time while filming side-on.'},
   {id:'top',label:'Finish over the shoulders',w:15,score:R=>lin(Math.abs(R.after[iMax(R.after,'elbow')].wrSh),.3,.7),val:R=>`bar ${Math.abs(R.after[iMax(R.after,'elbow')].wrSh)<.3?'over':'away from'} the shoulders at lockout`,cue:'Press back over your shoulders',
    fix:'The bar should travel slightly back from the chest to finish above the shoulder joint.',drill:'Cue "push yourself away from the bar"; light tempo sets.'},
   {id:'lockout',label:'Full lockout',w:15,score:R=>lin(mx(R.after,'elbow'),165,145),val:R=>`elbows ${r0(mx(R.after,'elbow'))}° at the top`,cue:'Lock it out',
    fix:'Finish every rep with straight arms.',drill:'Board or pin press lockouts.'},
   {id:'glutes',label:'Glutes stay on the bench',w:15,score:R=>lin(spread(R.F,'hipSh'),.07,.17),val:R=>spread(R.F,'hipSh')>.1?'hips lifted off the bench':'hips stayed down',cue:'Keep glutes on the bench',
    fix:'Drive through the legs but keep the glutes in contact with the bench.',drill:'Set feet a little further back and practise leg drive with an empty bar.'},
   W(tempo(1,.3),10)]},

 // ───────────── Conditioning ─────────────
 burpee:{part:'Conditioning',order:15,rir:false,figure:{lines:[[[48,32],[48,56],[46,72],[48,86]],[[48,32],[42,18],[40,6]],[[48,32],[56,18],[58,6]]],head:[49,23],floor:94},
  name:'Burpee',view:'Side-on, room to jump in shot',tail:800,signal:f=>90-Math.abs(f.lean),enter:30,minRange:60,ecc:'down',show:f=>`Torso ${r0(Math.abs(f.lean))}°`,
  criteria:[
   {id:'plank',label:'Straight plank',w:25,score:R=>{const G=plankFrames(R);return lin(Math.max(mx(G,'sag'),-mn(G,'sag')),.08,.22)},val:R=>{const G=plankFrames(R);return mx(G,'sag')>=-mn(G,'sag')?`hips sagged ${r0(mx(G,'sag')*100)}% of torso`:`hips piked ${r0(-mn(G,'sag')*100)}% of torso`},cue:'Hold a straight plank',
    fix:'Land the kick-back in a solid plank, not with hips sagging or piked.',drill:'Plank holds and slow squat-thrusts before adding pace.'},
   {id:'kick',label:'Legs kicked all the way back',w:15,score:R=>lin(mx(plankFrames(R),'knee'),160,130),val:R=>`knees ${r0(mx(plankFrames(R),'knee'))}° in the plank`,cue:'Kick the feet right back',
    fix:'Feet go all the way back so the legs are straight in the plank.',drill:'Squat-thrusts with a 1 s plank hold.'},
   {id:'stand',label:'Stand up fully',w:15,score:R=>lin(mx(R.after,'hip'),165,145),val:R=>`hips reach ${r0(mx(R.after,'hip'))}°`,cue:'Open the hips at the top',
    fix:'Come all the way up before jumping — hips and knees straight.',drill:'Step-up burpees to practise the stand.'},
   {id:'jump',label:'Jump',w:20,score:R=>lin(jumpH(R),.15,.03),val:R=>Number.isFinite(jumpH(R))?`hips rose ${r0(jumpH(R)*100)}% of torso length`:'jump not measured',cue:'Jump and clap overhead',
    fix:'A small jump at the top completes the rep.',drill:'Pogo jumps 3 × 10 to make the jump automatic.'},
   {id:'arms',label:'Hands overhead',w:10,score:R=>lin(mx(R.after,'shFlex'),150,100),val:R=>`arms reach ${r0(mx(R.after,'shFlex'))}°`,cue:'Clap above your head',
    fix:'Reach the hands overhead on the jump.',drill:'—'},
   {id:'pace',label:'Pace',w:15,score:R=>lin(durS(R),4,8),val:R=>`${durS(R).toFixed(1)} s per rep`,cue:'Keep the pace up',
    fix:'Under ~4 s per rep keeps it a conditioning drill. If form breaks at pace, slow down first.',drill:'EMOM: 8–12 burpees each minute for 6–10 minutes.'}]},

 c2fburpee:{part:'Conditioning',order:16,rir:false,figure:{lines:[[[70,74],[42,76],[26,77],[10,78]],[[70,74],[78,68],[80,78]]],head:[80,71],floor:80},
  name:'Chest-to-floor burpee',view:'Side-on, phone at floor level',tail:800,signal:f=>90-Math.abs(f.lean),enter:30,minRange:60,ecc:'down',show:f=>`Torso ${r0(Math.abs(f.lean))}°`,
  criteria:[
   {id:'chest',label:'Chest touches the floor',w:30,score:R=>lin(mn(plankFrames(R),'shWr'),.5,1.2),val:R=>mn(plankFrames(R),'shWr')<=.5?'chest reached the floor':`shoulders stayed ${r0(mn(plankFrames(R),'shWr')*100)}% of upper arm above the hands`,cue:'Chest all the way down',
    fix:'Chest and thighs make contact with the floor on every rep — a common no-rep in competition.',drill:'Drop to the floor deliberately, then push up; speed comes later.'},
   {id:'extend',label:'Full hip and knee extension',w:20,score:R=>lin(Math.min(mx(R.after,'hip'),mx(R.after,'knee')),165,145),val:R=>`hips ${r0(mx(R.after,'hip'))}°, knees ${r0(mx(R.after,'knee'))}° at the top`,cue:'Stand tall at the top',
    fix:'Stand all the way up — hips and knees fully open — before you jump.',drill:'Pause 1 s standing on the first few reps.'},
   {id:'jump',label:'Feet leave the floor',w:15,score:R=>lin(jumpH(R),.12,.02),val:R=>Number.isFinite(jumpH(R))?`hips rose ${r0(jumpH(R)*100)}% of torso length`:'jump not measured',cue:'Small jump at the top',
    fix:'A small jump is required; it doesn’t need to be high.',drill:'Pogo jumps 3 × 10.'},
   {id:'clap',label:'Clap overhead',w:15,score:R=>lin(mx(R.after,'shFlex'),155,110),val:R=>`arms reach ${r0(mx(R.after,'shFlex'))}°`,cue:'Clap above your head',
    fix:'Hands meet above the head on the jump.',drill:'—'},
   {id:'pace',label:'Pace',w:20,score:R=>lin(durS(R),4.5,9),val:R=>`${durS(R).toFixed(1)} s per rep`,cue:'Faster pop-up',
    fix:'The pop-up is where time goes: push up and jump the feet in, rather than stepping.',drill:'Burpee EMOMs; pop-up practice from lying.'}]},

 rowerg:{efficiency:m=>{const t=[];
   if(m.crit('sequence')<.8||m.crit('arms')<.8)t.push({h:'Legs, body, arms',p:'Drive with the legs first, keep the arms long, then swing back and pull. Pulling with the arms early wastes your strongest muscles.'});
   if(m.crit('ratio')<.8)t.push({h:'Slow the slide',p:'Rushing back up the slide raises your heart rate without adding speed. A quick drive and a calmer recovery (about 1:2) rows faster for the same effort.'});
   if(m.crit('catch')<.8||m.crit('body')<.8)t.push({h:'Use the full stroke',p:'Get compressed at the catch with the body rocked over, so each stroke is long and fewer strokes are needed.'});
   t.push({h:'Station plan: 1000 m row',p:'Treat it as active recovery after the burpees. Hold a steady split you could keep for 2000 m, then build over the last 200 m.'});return t},
  group:'hyrox',order:5,unit:'strokes',figure:{lines:[[[32,44],[40,70],[60,66],[80,62],[84,54]],[[32,44],[28,58],[44,60]],[[8,74],[92,74]],[[82,46],[88,68]]],head:[30,34],floor:92,thin:[2,3]},
  name:'Row erg',view:'Side-on to the rower, whole body in shot',tail:200,signal:f=>f.knee,enter:30,minRange:60,ecc:'down',show:f=>`Knee ${r0(f.knee)}° · Body ${r0(f.lean)}°`,
  criteria:[
   {id:'catch',label:'Full compression at the catch',w:15,score:R=>lin(R.bf.knee,65,95),val:R=>`knees ${r0(R.bf.knee)}° at the catch`,cue:'Come further up the slide',
    fix:'Slide all the way forward until the shins are vertical — a short catch throws away length on every stroke.',drill:'Pause at the catch for 2 s every 5th stroke at light pressure.'},
   {id:'shins',label:'Shins vertical at the catch',w:10,score:R=>R.bf.ankleEst?NaN:lin(Math.abs(R.bf.shin),10,30),val:R=>`shins ${r0(Math.abs(R.bf.shin))}° off vertical`,cue:R=>R.bf.shin>0?'Don’t over-compress':'Shins to vertical',
    fix:'Shins vertical is the strongest catch; past vertical lifts the heels and jams the hips.',drill:'Set the foot stretcher so the strap crosses the widest part of the foot.'},
   {id:'body',label:'Body rocked over at the catch',w:15,score:R=>lin(R.bf.lean,20,0)*lin(R.bf.lean,40,55),val:R=>`body ${r0(R.bf.lean)}° forward (aim 20–35°, "1 o’clock")`,cue:'Rock over from the hips',
    fix:'Hinge forward from the hips during recovery so you arrive at the catch at about "1 o’clock".',drill:'Arms-and-body only rowing (legs straight) for 20 strokes.'},
   {id:'finish',label:'Slight layback at the finish',w:15,score:R=>{const x=-mn(R.after,'lean');return lin(x,10,0)*lin(x,30,45)},val:R=>`${r0(Math.max(0,-mn(R.after,'lean')))}° behind vertical (aim 10–30°, "11 o’clock")`,cue:'Lean back to 11 o’clock',
    fix:'Finish leaning back slightly, core braced — not upright, not lying back.',drill:'Pick drill: arms only → arms + body → full slide.'},
   {id:'sequence',label:'Legs first, then body',w:15,score:R=>{const j=R.after.find(f=>f.knee>=R.bf.knee+40);return j?lin(R.bf.lean-j.lean,10,25):1},val:R=>{const j=R.after.find(f=>f.knee>=R.bf.knee+40);return j?`body opened ${r0(R.bf.lean-j.lean)}° in the first part of the drive`:'—'},cue:'Legs, then swing',
    fix:'Push with the legs first while the body angle stays fixed; swing the back open as the legs finish.',drill:'Legs-only strokes, then legs + body.'},
   {id:'arms',label:'Arms straight until the legs are down',w:10,score:R=>{const j=R.after.find(f=>f.knee>=R.bf.knee+40);return j?lin(j.elbow,160,130):1},val:R=>{const j=R.after.find(f=>f.knee>=R.bf.knee+40);return j?`elbows ${r0(j.elbow)}° mid-drive`:'—'},cue:'Hang off the handle',
    fix:'Bending the arms early wastes the legs. Arms are hooks until the handle passes the knees.',drill:'Hang off the handle: straight-arm legs-only drive.'},
   {id:'draw',label:'Handle to the lower ribs',w:10,score:R=>lin(mn(R.after,'elbow'),95,130),val:R=>`elbows close to ${r0(mn(R.after,'elbow'))}°`,cue:'Draw to the ribs',
    fix:'Finish with the handle at the lower ribs, elbows past the body.',drill:'Arms-only drill.'},
   {id:'ratio',label:'Ratio: quick drive, slow recovery',w:10,score:R=>{const d=(R.T[R.b+iMax(R.after,'knee')]-R.T[R.b])/1000||.01,a=rowAim(R);return lin(R.ecc/d,.8*a,.4*a)},val:R=>{const d=(R.T[R.b+iMax(R.after,'knee')]-R.T[R.b])/1000||.01;return `recovery ${(R.ecc/d).toFixed(1)}× the drive (aim ${rowAim(R).toFixed(1)}× at ${Number.isFinite(R.gap)&&R.gap>.8?Math.round(60/R.gap)+' strokes a minute':'this rate'})`},cue:'Slow down the slide',
    fix:'Rushing the recovery cuts your rest and your length. Aim for the recovery to take about twice as long as the drive.',drill:'Rate-capped pieces: 20 spm at a strong pace.'}]},

 skierg:{efficiency:m=>{const t=[];
   if(m.crit('hinge')<.8)t.push({h:'Let your body weight do the work',p:'Most of each pull should come from dropping your hips and crunching your abs, with the arms just finishing it. Arm-led pulls fry the triceps and shoulders before the sled push.'});
   if(m.crit('ratio')<.8)t.push({h:'Recover on the way up',p:'Rise back up a bit slower than you pull down. The recovery is your breather in every stroke.'});
   if(m.crit('reach')<.8)t.push({h:'Longer strokes, fewer of them',p:'Reaching tall gives every pull more length, so you cover the 1000 m with fewer strokes at the same effort.'});
   t.push({h:'Station plan: 1000 m SkiErg',p:'It comes straight after the first run, so settle into a pace you could hold for twice as long. Going out hard here costs you on the sleds.'});return t},
  group:'hyrox',order:1,unit:'strokes',figure:{lines:[[[58,40],[36,50],[46,70],[42,90],[54,90]],[[58,40],[60,56],[56,70]],[[82,2],[82,92]],[[82,10],[56,70]]],head:[66,34],floor:92,thin:[2,3]},
  name:'Ski erg',view:'Side-on to the ski erg, whole body in shot',signal:f=>f.hip,enter:25,minRange:40,ecc:'down',show:f=>`Hip ${r0(f.hip)}° · Arm ${r0(f.shFlex)}°`,
  criteria:[
   {id:'reach',label:'Reach tall at the top',w:15,score:R=>lin(Math.max(mx(R.F.slice(0,8),'shFlex'),mx(R.F.slice(-8),'shFlex')),150,120),val:R=>`arms reach ${r0(Math.max(mx(R.F.slice(0,8),'shFlex'),mx(R.F.slice(-8),'shFlex')))}° overhead`,cue:'Reach up tall',
    fix:'Start each pull long and tall, hands high, slightly up on the toes.',drill:'Pause tall for 1 s at the top every few strokes.'},
   {id:'hinge',label:'Drive from the hips',w:20,score:R=>lin(mn(R.F,'hip'),110,140),val:R=>`hips close to ${r0(mn(R.F,'hip'))}°`,cue:'Hinge and crunch',
    fix:'Power comes from snapping the hips into a hinge and crunching the abs, not just pulling with the arms.',drill:'Body-weight hinge strokes at a low rate.'},
   {id:'knees',label:'Soft knees, not a squat',w:15,score:R=>Math.min(lin(R.bf.knee,150,170),lin(R.bf.knee,120,100)),val:R=>`knees ${r0(R.bf.knee)}° at the bottom`,cue:R=>R.bf.knee>150?'Soften the knees':'Less squat, more hinge',
    fix:'A small knee bend lets the hips load; dropping into a squat wastes energy.',drill:'Film side-on; aim knees around 130–150°.'},
   {id:'follow',label:'Follow through to the thighs',w:15,score:R=>lin(R.bf.shFlex,40,80),val:R=>`arms finish ${r0(R.bf.shFlex)}° from the torso`,cue:'Finish past the hips',
    fix:'Pull the handles all the way down past the hips each stroke.',drill:'Arms-only strokes finishing by the thighs.'},
   {id:'elbow',label:'Fixed, slightly bent elbows',w:10,score:R=>lin(mn(R.F,'elbow'),100,70),val:R=>`elbows bend to ${r0(mn(R.F,'elbow'))}°`,cue:'Lock the elbow angle',
    fix:'Elbows hold a fixed soft bend; a big tricep push-down turns it into an arm exercise.',drill:'Straight-arm pulldowns to feel lats driving.'},
   {id:'stand',label:'Return to full extension',w:15,score:R=>lin(mx(R.after,'hip'),165,145),val:R=>`hips open to ${r0(mx(R.after,'hip'))}°`,cue:'Stand all the way up',
    fix:'Get back to fully upright between strokes so the next pull has full range.',drill:'—'},
   {id:'ratio',label:'Rhythm',w:10,score:R=>{const d=R.ecc||.01,rec=(R.T[R.T.length-1]-R.T[R.b])/1000;return lin(rec/d,1.3,.7)},val:R=>{const d=R.ecc||.01,rec=(R.T[R.T.length-1]-R.T[R.b])/1000;return `recovery ${(rec/d).toFixed(1)}× the pull`},cue:'Quick pull, controlled return',
    fix:'Fast, powerful pull down and a smoother rise back up.',drill:'Rate-capped intervals.'}]},

 pullup:{part:'Back',order:10.5,classify:R=>{const x=mx(R.F,'noseUp');if(!Number.isFinite(x)||x>=.2)return null;return x>=-.1?{label:'Nearly',why:'chin just short of the bar'}:{label:'Half rep',why:'chin well short of the bar'}},figure:{lines:[[[50,30],[50,56],[52,74],[50,92]],[[50,30],[44,18],[42,6]],[[50,30],[56,18],[58,6]],[[20,6],[80,6]]],head:[50,22],floor:99,thin:[3]},
  name:'Pull-up / chin-up',view:'Side-on, portrait, 3–4 m back so the bar and feet are in shot',signal:f=>f.elbow,enter:25,minRange:50,ecc:'up',show:f=>`Elbow ${r0(f.elbow)}°`,
  criteria:[
   {id:'chin',label:'Chin over the bar',w:30,score:R=>lin(mx(R.F,'noseUp'),.2,-.1),val:R=>{const x=mx(R.F,'noseUp');return x>=.2?'chin cleared the bar':x>=0?'nose reached the bar but chin stayed below':'chin stayed below the bar'},cue:'Chin over the bar',
    fix:'A full rep finishes with the chin above the bar. Stopping short usually means the top range is the weak point.',drill:'Top-position holds (chin over the bar for 5–10 s) and slow negatives from the top.'},
   {id:'hang',label:'Full hang at the bottom',w:20,score:R=>lin(Math.min(mx(R.F.slice(0,6),'elbow'),mx(R.F.slice(-6),'elbow')),160,135),val:R=>`elbows open to ${r0(Math.min(mx(R.F.slice(0,6),'elbow'),mx(R.F.slice(-6),'elbow')))}° at the bottom`,cue:'Straighten the arms at the bottom',
    fix:'Start and finish each rep with the arms straight (shoulders still engaged). Half reps from a bent-arm hang skip the hardest part.',drill:'Dead hangs and scapular pull-ups to own the bottom position.'},
   {id:'swing',label:'No swinging or kipping',w:20,score:R=>lin(mx(R.F,'lean')-mn(R.F,'lean'),8,25),val:R=>`body swung ${r0(mx(R.F,'lean')-mn(R.F,'lean'))}°`,cue:'Stay still, no swing',
    fix:'Swinging uses momentum instead of the lats. Brace the core and squeeze the glutes so the body stays in one line.',drill:'Hollow-body holds, and pause 1 s at the bottom of each rep to kill the swing.'},
   {id:'legs',label:'Legs quiet',w:10,score:R=>lin(mx(R.F,'hip')-mn(R.F,'hip'),10,35),val:R=>`hips moved ${r0(mx(R.F,'hip')-mn(R.F,'hip'))}°`,cue:'Keep the legs still',
    fix:'Driving the knees up is a kip. Keep the legs straight or crossed and still.',drill:'Legs-together pull-ups with glutes and quads squeezed.'},
   {id:'tempo',label:'Control on the way down',w:20,score:R=>lin(R.ecc,1.5,.5),val:R=>`${R.ecc.toFixed(1)} s lowering (aim ≥ 1.5 s)`,cue:'Lower slowly',
    fix:'Dropping off the top wastes the strongest part of the rep for building strength.',drill:'3 s negatives; if you can’t do full reps yet, band-assisted pull-ups with slow lowering.'}]},

 inclinebench:{part:'Chest',order:8.5,figure:{lines:[[[32,42],[54,66],[70,60],[74,84],[82,84]],[[32,42],[34,27],[30,12]],[[20,12],[42,12]],[[28,48],[58,74]],[[56,74],[56,86]]],head:[26,35],floor:86,thin:[2,3,4]},
  name:'Incline bench press',view:'Side-on at bench height. Dumbbells film best; with a barbell stand 30–40° towards the feet',signal:f=>f.elbow,enter:20,minRange:40,ecc:'down',show:f=>`Elbow ${r0(f.elbow)}° · Incline ${r0(90-Math.abs(f.lean))}°`,
  criteria:[
   {id:'depth',label:'Lower to the upper chest',w:25,score:R=>lin(mn(R.F,'elbow'),90,120),val:R=>`elbows ${r0(mn(R.F,'elbow'))}° at the bottom`,cue:'Touch the upper chest',
    fix:'Bring the bar or dumbbells down to the upper chest, just below the collarbones, every rep.',drill:'1 s paused incline presses at a moderate weight.'},
   {id:'forearm',label:'Forearms vertical at the bottom',w:20,score:R=>lin(R.bf.foreV,15,35),val:R=>`forearms ${r0(R.bf.foreV)}° off vertical`,cue:'Stack wrists over elbows',
    fix:'At the bottom the wrists should sit straight above the elbows. On an incline, a bar touching too low (mid-chest) tips the forearms.',drill:'Film side-on and move the touch point up towards the collarbones.'},
   {id:'top',label:'Finish over the shoulders',w:15,score:R=>lin(Math.abs(R.after[iMax(R.after,'elbow')].wrSh),.3,.7),val:R=>`${Math.abs(R.after[iMax(R.after,'elbow')].wrSh)<.3?'finished over':'finished away from'} the shoulders`,cue:'Press up over your shoulders',
    fix:'Press straight up so the weight finishes above the shoulder joints, not out over the face or the stomach.',drill:'Light tempo sets focusing on the finishing position.'},
   {id:'lockout',label:'Full lockout',w:15,score:R=>lin(mx(R.after,'elbow'),165,145),val:R=>`elbows ${r0(mx(R.after,'elbow'))}° at the top`,cue:'Lock it out',
    fix:'Finish every rep with straight arms.',drill:'Pause 1 s at the top.'},
   {id:'glutes',label:'Glutes and back stay on the bench',w:10,score:R=>lin(spread(R.F,'hipSh'),.07,.17),val:R=>spread(R.F,'hipSh')>.1?'hips lifted off the bench':'hips stayed down',cue:'Keep glutes on the bench',
    fix:'Lifting the hips flattens the incline and turns it into a flat press.',drill:'Set the feet, squeeze the glutes into the seat, then press.'},
   {id:'tempo',label:'Control on the way down',w:15,score:R=>lin(R.ecc,1.2,.4),val:R=>`${R.ecc.toFixed(1)} s lowering (aim ≥ 1.2 s)`,cue:'Slow the lowering',
    fix:'Lower under control rather than bouncing off the chest.',drill:'2 s lowering on every rep.'}]},

 cablerow:{part:'Back',order:10.2,figure:{lines:[[[32,44],[30,72],[54,62],[74,72],[78,64]],[[32,44],[22,54],[40,56]],[[40,56],[94,56]],[[80,54],[84,78]],[[16,78],[44,78]]],head:[34,34],floor:86,thin:[2,3,4]},
  name:'Seated cable row',view:'Side-on, phone level with the athlete’s chest, cable stack out of the way',signal:f=>f.elbow,enter:25,minRange:45,ecc:'up',show:f=>`Elbow ${r0(f.elbow)}° · Torso ${r0(f.lean)}°`,
  criteria:[
   {id:'still',label:'Torso stays still',w:25,score:R=>lin(mx(R.F,'lean')-mn(R.F,'lean'),8,20),val:R=>`torso rocked ${r0(mx(R.F,'lean')-mn(R.F,'lean'))}° during the rep`,cue:'Sit tall, stop rocking',
    fix:'Rocking back and forth uses momentum and the lower back instead of the lats and mid-back. A little forward reach at the start is fine; a big swing isn’t.',drill:'Drop the weight 10–20% and pause 1 s with the handle at the stomach.'},
   {id:'sittall',label:'No leaning back at the finish',w:15,score:R=>lin(-mn(R.F,'lean'),5,20),val:R=>`${r0(Math.max(0,-mn(R.F,'lean')))}° behind vertical at the finish`,cue:'Don’t lean back',
    fix:'Finish sitting tall with the chest up. Leaning back to finish the pull means the weight is too heavy.',drill:'Chest-supported rows to learn the pull without the lean.'},
   {id:'pull',label:'Pull all the way in',w:20,score:R=>lin(mn(R.F,'elbow'),80,110),val:R=>`elbows close to ${r0(mn(R.F,'elbow'))}°`,cue:'Pull to your belly button',
    fix:'Bring the handle to the lower ribs or belly button with the elbows driving back past the body and the shoulder blades squeezed.',drill:'1 s squeeze at the finish of every rep.'},
   {id:'stretch',label:'Full stretch',w:15,score:R=>lin(Math.min(mx(R.F.slice(0,6),'elbow'),mx(R.F.slice(-6),'elbow')),160,135),val:R=>`arms open to ${r0(Math.min(mx(R.F.slice(0,6),'elbow'),mx(R.F.slice(-6),'elbow')))}°`,cue:'Let the arms straighten fully',
    fix:'Let the arms straighten and the shoulder blades move forward at the start of each rep for full range.',drill:'Slow 2 s return to the stretch.'},
   {id:'legs',label:'Legs stay still',w:10,score:R=>lin(mx(R.F,'knee')-mn(R.F,'knee'),8,20),val:R=>`knees moved ${r0(mx(R.F,'knee')-mn(R.F,'knee'))}°`,cue:'Don’t push with the legs',
    fix:'Pushing through the legs to start the pull turns it into a rowing stroke. Keep the knees softly bent and fixed.',drill:'Lighter weight; brace before each pull.'},
   {id:'tempo',label:'Controlled return',w:15,score:R=>lin(R.ecc,1.2,.4),val:R=>`${R.ecc.toFixed(1)} s on the return (aim ≥ 1.2 s)`,cue:'Control the return',
    fix:'Don’t let the stack yank the arms forward; control the weight back to the stretch.',drill:'2 s return on every rep.'}]},

 stepup:{part:'Legs',order:9.5,figure:{lines:[[[52,26],[52,52],[66,58],[70,70],[78,70]],[[52,52],[46,72],[42,90],[50,92]],[[52,26],[56,40],[54,52]],[[60,70],[90,70],[90,92],[60,92],[60,70]]],head:[54,16],floor:92,thin:[3]},
  name:'Step-up',view:'Side-on, whole body and box in shot',signal:f=>f.hipY*100,enter:15,minRange:25,ecc:'up',show:f=>`Knees ${r0(f.knee)}° / ${r0(f.kneeB)}°`,
  criteria:[
   {id:'tall',label:'Stand tall on the box',w:35,score:R=>lin(Math.min(R.bf.hip,Math.max(R.bf.knee,R.bf.kneeB)),168,148),val:R=>`hips ${r0(R.bf.hip)}°, standing knee ${r0(Math.max(R.bf.knee,R.bf.kneeB))}° at the top`,cue:'Stand all the way up on the box',
    fix:'Finish each rep standing tall on the box: hip and knee of the working leg fully straight, glute squeezed.',drill:'Pause 1 s standing tall on the box before stepping down.'},
   {id:'torso',label:'Chest up, leg does the work',w:30,score:R=>lin(mx(R.F,'lean'),R.ctx.allowL+12,R.ctx.allowL+35),val:R=>`${r0(mx(R.F,'lean'))}° forward lean (your limit ${R.ctx.allowL+12}°)`,cue:'Chest up, drive through the front heel',
    fix:'A small forward lean helps the glutes, but folding over and swinging up means the back leg or momentum is doing the work.',drill:'Lower box height until they can drive up with the chest tall; push through the heel of the foot on the box.'},
   {id:'lower',label:'Controlled step down',w:35,score:R=>lin(R.ecc,1.5,.5),val:R=>`${R.ecc.toFixed(1)} s stepping down (aim ≥ 1.5 s)`,cue:'Step down slowly',
    fix:'Lowering slowly on the working leg builds as much strength as the step up. Dropping off the box wastes it and is hard on the knee.',drill:'Step-downs: 3 s lowering, lightly tapping the floor with the other heel.'}]},

 // ───────────── Dumbbell versions (film straight side-on, or up to ~15° off) ─────────────
 dbgoblet:{part:'Legs',order:2,figure:{lines:[[[50,32],[30,58],[58,61],[50,86],[63,88]],[[50,32],[60,40],[58,33]],[[52,26],[62,26],[62,36],[52,36],[52,26]]],head:[52,23],floor:92,thin:[2]},
  name:'Goblet squat',view:'Side-on (0–15°), one dumbbell held at the chest',signal:f=>f.knee,enter:20,minRange:30,ecc:'down',show:f=>`Knee ${r0(f.knee)}° · Lean ${r0(f.lean)}°`,
  criteria:[
   {id:'depth',label:'Depth',w:30,score:R=>lin(mn(R.F,'thigh'),0,25),val:R=>{const x=mn(R.F,'thigh');return x<=0?`${r0(-x)}° below parallel`:`${r0(x)}° above parallel`},cue:'Sit deeper',
    fix:'The front-loaded dumbbell makes full depth easier, so aim for hip crease below the knee on every rep.',drill:'Pause goblet squats, 3 s in the bottom, elbows pushing the knees out.'},
   {id:'lean',label:'Upright torso',w:25,score:R=>lin(mx(R.F,'lean'),Math.max(25,R.ctx.allow-10),Math.max(25,R.ctx.allow-10)+22),val:R=>`${r0(mx(R.F,'lean'))}° forward lean (goblet limit ${Math.max(25,R.ctx.allow-10)}°)`,cue:'Chest up, bell tight to the chest',
    fix:'A goblet squat should stay more upright than a back squat because the weight is in front. Folding forward usually means the bell has drifted away from the chest or the ankles are tight.',drill:'Hold the bell against the sternum with elbows down; heel-elevated goblet squats if ankles limit you.'},
   {id:'close',label:'Bell kept close',w:10,score:R=>lin(mx(R.F,'wrSh'),.6,1.2),val:R=>`hands up to ${r0(Math.max(0,mx(R.F,'wrSh'))*100)}% of an upper-arm length in front of the shoulders`,cue:'Keep the bell on your chest',
    fix:'If the bell drifts forward it pulls the chest down with it.',drill:'Squeeze the bell into the sternum; lighter bell until it stays put.'},
   {id:'heels',label:'Heels down',w:10,score:R=>lin(heelLift(R),.03,.12),val:R=>heelLift(R)>.05?'heels lifting':'heels stayed down',cue:'Keep heels down',
    fix:'Heels rising means the ankles have run out of range.',drill:'Knee-to-wall ankle drill; small plates under the heels while you build range.'},
   {id:'tempo',label:'Control on the way down',w:15,score:R=>lin(R.ecc,1.5,.5),val:R=>`${R.ecc.toFixed(1)} s lowering (aim ≥ 1.5 s)`,cue:'Slow the lowering',
    fix:'Goblet squats are ideal for slow, controlled reps that groove the pattern.',drill:'3-1-1 tempo: 3 s down, 1 s pause, 1 s up.'},
   {id:'lockout',label:'Full lockout',w:10,score:R=>lin(Math.min(mx(R.after,'knee'),mx(R.after,'hip')),170,150),val:R=>`hips ${r0(mx(R.after,'hip'))}°, knees ${r0(mx(R.after,'knee'))}° at the top`,cue:'Stand all the way up',
    fix:'Finish each rep standing tall.',drill:'Pause 1 s at the top.'}]},

 dbrdl:{part:'Glutes & hamstrings',order:4,figure:{lines:[[[64,40],[34,46],[44,68],[42,88],[54,88]],[[64,40],[62,56],[60,68]],[[56,66],[64,66],[64,74],[56,74],[56,66]]],head:[72,35],floor:90,thin:[2]},
  name:'Dumbbell RDL',view:'Side-on (0–15°), dumbbells in front of the thighs',signal:f=>f.hip,enter:25,minRange:35,ecc:'down',show:f=>`Hip ${r0(f.hip)}° · Knee ${r0(f.knee)}°`,
  criteria:[
   {id:'knees',label:'Soft knees, hips back',w:15,score:R=>lin(R.bf.knee,145,115),val:R=>`knees ${r0(R.bf.knee)}° at the bottom (aim about 145–170°)`,cue:'Push the hips back, don’t squat it',
    fix:'In an RDL the knees stay softly bent and almost fixed while the hips travel back. Bending the knees a lot turns it into a deadlift or squat.',drill:'Wall RDLs: reach your bum back to touch a wall 20–30 cm behind you.'},
   {id:'path',label:'Dumbbells close to the legs',w:25,score:R=>{const G=R.F.filter(f=>f.hip<150);return lin(mx(G.length?G:[R.bf],'wrLeg')-R.ctx.wrLeg,.15,.4)},val:R=>{const G=R.F.filter(f=>f.hip<150),x=mx(G.length?G:[R.bf],'wrLeg')-R.ctx.wrLeg;return x<=.12?'dumbbells stayed close to the legs':`dumbbells drifted ${r0(x*100)}% of a thigh length away from the legs`},cue:'Slide the dumbbells down your legs',
    fix:'Keep the dumbbells brushing the thighs and shins; letting them swing forward loads the lower back.',drill:'Lats on (“squeeze oranges in your armpits”) and a slow 3 s lowering.'},
   {id:'range',label:'Hinge range',w:15,score:R=>lin(mx(R.F,'lean'),60,35),val:R=>`torso reaches ${r0(mx(R.F,'lean'))}° from vertical (aim 60°+ if the back stays flat)`,cue:'Hinge further, hips back',
    fix:'Most people can hinge until the dumbbells reach mid-shin with a flat back. Stop short of where the back starts to round. The camera can’t see rounding, so watch for it.',drill:'Hamstring mobility and slow RDLs to a box at mid-shin height.'},
   {id:'lockout',label:'Lockout without leaning back',w:20,score:R=>lin(mx(R.after,'hip'),170,150)*lin(-mn(R.after,'lean'),8,20),val:R=>`hips ${r0(mx(R.after,'hip'))}° at the top, ${r0(Math.max(0,-mn(R.after,'lean')))}° lean back`,cue:'Squeeze glutes, stand tall',
    fix:'Finish with the glutes, standing tall, without leaning back.',drill:'1 s glute squeeze at the top of each rep.'},
   {id:'neck',label:'Neutral neck',w:10,score:R=>lin(R.ctx.neck-mn(R.F,'neck'),12,35),val:R=>`${r0(Math.max(0,R.ctx.neck-mn(R.F,'neck')))}° of head tilt`,cue:'Tuck the chin',
    fix:'Keep a long neck, eyes on the floor a couple of metres ahead.',drill:'Make a “double chin” before each rep.'},
   {id:'tempo',label:'Slow lowering',w:15,score:R=>lin(R.ecc,2,.8),val:R=>`${R.ecc.toFixed(1)} s lowering (aim ≥ 2 s)`,cue:'Slow the lowering',
    fix:'The lowering is where an RDL builds the hamstrings; 2–3 s down is the sweet spot.',drill:'3 s eccentric RDLs at a lighter load.'}]},

 dbpress:{part:'Shoulders',order:6,figure:{lines:[[[48,32],[48,58],[48,74],[48,90],[58,90]],[[48,32],[49,19],[49,8]],[[44,0],[54,0],[54,7],[44,7],[44,0]]],head:[53,22],floor:92,thin:[2]},
  name:'Dumbbell overhead press',view:'Side-on (0–15°), standing',signal:f=>180-f.elbow,enter:20,minRange:45,ecc:'up',show:f=>`Elbow ${r0(f.elbow)}° · Arm ${r0(f.shFlex)}°`,
  criteria:[
   {id:'lockout',label:'Arms locked out',w:25,score:R=>lin(mx(R.F,'elbow'),168,145),val:R=>`elbows ${r0(mx(R.F,'elbow'))}° at the top`,cue:'Punch to lockout',
    fix:'Finish every rep with straight arms.',drill:'Pause 1 s at lockout.'},
   {id:'overhead',label:'Dumbbells over the head',w:25,score:R=>lin(mx(R.F,'shFlex'),165,140),val:R=>`arms ${r0(mx(R.F,'shFlex'))}° from the torso`,cue:'Finish over your head, not in front',
    fix:'At lockout the dumbbells should sit over the shoulders and mid-foot, biceps by the ears. Stopping in front usually means tight lats or a stiff upper back.',drill:'Wall slides, lat stretches, thoracic extensions over a foam roller.'},
   {id:'lean',label:'No leaning back',w:25,score:R=>lin(-mn(R.F,'lean'),8,25),val:R=>`${r0(Math.max(0,-mn(R.F,'lean')))}° lean back`,cue:'Squeeze glutes, ribs down',
    fix:'Leaning back turns it into an incline press and loads the lower back.',drill:'Half-kneeling or seated dumbbell press with glutes squeezed.'},
   {id:'range',label:'Full range at the bottom',w:15,score:R=>lin(Math.min(mn(R.F.slice(0,5),'elbow'),mn(R.F.slice(-6),'elbow')),85,115),val:R=>`elbows ${r0(Math.min(mn(R.F.slice(0,5),'elbow'),mn(R.F.slice(-6),'elbow')))}° at the bottom`,cue:'Lower to shoulder height',
    fix:'Dumbbells can come down to shoulder level, a little deeper than a barbell; use that range.',drill:'Pause 1 s with the dumbbells at the shoulders.'},
   {id:'tempo',label:'Control on the way down',w:10,score:R=>lin(R.ecc,1.2,.4),val:R=>`${R.ecc.toFixed(1)} s lowering (aim ≥ 1.2 s)`,cue:'Slow the lowering',
    fix:'Control the dumbbells down rather than dropping them.',drill:'2 s lowering on every rep.'}]},

 dbbench:{part:'Chest',order:8,figure:{lines:[[[28,56],[58,56],[74,58],[76,80],[84,80]],[[28,56],[30,40],[30,28]],[[24,20],[36,20],[36,28],[24,28],[24,20]],[[18,62],[66,62]],[[24,62],[24,80]],[[60,62],[60,80]]],head:[18,53],floor:80,thin:[2,3,4,5]},
  name:'Dumbbell bench press',view:'Side-on (0–15°) at bench height',signal:f=>f.elbow,enter:20,minRange:40,ecc:'down',show:f=>`Elbow ${r0(f.elbow)}° · Forearm ${r0(f.foreV)}°`,
  criteria:[
   {id:'depth',label:'Full depth',w:25,score:R=>lin(mn(R.F,'elbow'),80,115),val:R=>`elbows ${r0(mn(R.F,'elbow'))}° at the bottom`,cue:'Lower to chest level',
    fix:'Dumbbells let you go a little deeper than a barbell: bring them down to chest level, elbows just below the bench line.',drill:'2 s paused dumbbell bench at a moderate weight.'},
   {id:'forearm',label:'Forearms vertical at the bottom',w:20,score:R=>lin(R.bf.foreV,15,35),val:R=>`forearms ${r0(R.bf.foreV)}° off vertical`,cue:'Stack wrists over elbows',
    fix:'Keep the dumbbells directly over the elbows at the bottom.',drill:'Film side-on and adjust how wide the dumbbells travel.'},
   {id:'top',label:'Finish over the shoulders',w:15,score:R=>lin(Math.abs(R.after[iMax(R.after,'elbow')].wrSh),.3,.7),val:R=>`dumbbells ${Math.abs(R.after[iMax(R.after,'elbow')].wrSh)<.3?'over':'away from'} the shoulders at lockout`,cue:'Press back over your shoulders',
    fix:'Finish with the dumbbells above the shoulder joints.',drill:'Light tempo sets focusing on the finishing position.'},
   {id:'lockout',label:'Full lockout',w:15,score:R=>lin(mx(R.after,'elbow'),165,145),val:R=>`elbows ${r0(mx(R.after,'elbow'))}° at the top`,cue:'Lock it out',
    fix:'Finish every rep with straight arms.',drill:'Pause 1 s at the top.'},
   {id:'glutes',label:'Glutes stay on the bench',w:15,score:R=>lin(spread(R.F,'hipSh'),.07,.17),val:R=>spread(R.F,'hipSh')>.1?'hips lifted off the bench':'hips stayed down',cue:'Keep glutes on the bench',
    fix:'Drive through the legs but keep the glutes on the bench.',drill:'Set the feet first, then press.'},
   {id:'tempo',label:'Control on the way down',w:10,score:R=>lin(R.ecc,1.2,.4),val:R=>`${R.ecc.toFixed(1)} s lowering (aim ≥ 1.2 s)`,cue:'Slow the lowering',
    fix:'Lower the dumbbells under control.',drill:'2 s lowering on every rep.'}]},

 // ───────────── Machines, cables and accessories ─────────────
 pushdown:{part:'Arms',order:12.1,figure:{lines:[[[48,30],[48,58],[48,74],[48,90],[58,90]],[[48,30],[50,46],[53,62]],[[53,62],[74,6]],[[74,4],[88,4],[88,92]]],head:[50,20],floor:92,thin:[2,3]},
  name:'Tricep pushdown',view:'Side-on, cable machine to one side of the athlete',signal:f=>180-f.elbow,enter:20,minRange:45,ecc:'up',show:f=>`Elbow ${r0(f.elbow)}°`,
  criteria:[
   {id:'lockout',label:'Full lockout',w:25,score:R=>lin(mx(R.F,'elbow'),165,145),val:R=>`elbows straighten to ${r0(mx(R.F,'elbow'))}°`,cue:'Lock the arms out',
    fix:'Push all the way down until the arms are straight and squeeze the triceps.',drill:'1 s squeeze at the bottom of each rep.'},
   {id:'pinned',label:'Elbows pinned to the sides',w:25,score:R=>lin(mx(R.F,'shFlex')-mn(R.F,'shFlex'),10,30),val:R=>`upper arms moved ${r0(mx(R.F,'shFlex')-mn(R.F,'shFlex'))}°`,cue:'Pin your elbows',
    fix:'If the elbows drift forward and back, the shoulders and lats take over. Only the forearms should move.',drill:'Lighter weight; imagine a towel trapped under each armpit.'},
   {id:'range',label:'Full range at the top',w:15,score:R=>lin(mn(R.F,'elbow'),90,120),val:R=>`elbows bend to ${r0(mn(R.F,'elbow'))}° at the top`,cue:'Let the hands come up higher',
    fix:'Let the hands come up to about chest height so the triceps work through a full range.',drill:'Slow return to 90° or less each rep.'},
   {id:'still',label:'Torso still',w:20,score:R=>lin(mx(R.F,'lean')-mn(R.F,'lean'),5,15),val:R=>`torso rocked ${r0(mx(R.F,'lean')-mn(R.F,'lean'))}°`,cue:'Stay still, no leaning in',
    fix:'Leaning over the bar to push it down uses body weight instead of triceps.',drill:'Stand tall with a slight forward lean you hold the whole set.'},
   {id:'tempo',label:'Control on the way back',w:15,score:R=>lin(R.ecc,1.2,0.4),val:R=>`${R.ecc.toFixed(1)} s on the way up (aim ≥ 1.2 s)`,cue:'Slow it down',fix:'Control the weight back rather than letting the cable or dumbbell pull you.',drill:'2 s on the way back for every rep.'}]},

 facepull:{part:'Shoulders',order:6.5,figure:{lines:[[[48,30],[48,58],[48,74],[48,90],[58,90]],[[48,30],[38,24],[52,18]],[[52,18],[94,22]],[[94,4],[94,92]]],head:[47,17],floor:92,thin:[2,3]},
  name:'Cable face pull',view:'Side-on, rope at upper-chest to face height',signal:f=>f.elbow,enter:25,minRange:45,ecc:'up',show:f=>`Elbow ${r0(f.elbow)}° · Arm ${r0(f.shFlex)}°`,
  criteria:[
   {id:'high',label:'Elbows high',w:25,score:R=>lin(R.bf.shFlex,75,50),val:R=>`upper arm ${r0(R.bf.shFlex)}° from the torso at the finish (aim ~90°)`,cue:'Elbows up, level with the shoulders',
    fix:'Keep the elbows high, around shoulder height, so the rear delts and upper back do the work. Dropping them turns it into a row.',drill:'Lighter weight; pause with elbows high and hands by the ears.'},
   {id:'face',label:'Pull to the face',w:20,score:R=>lin(R.bf.shWr,-.1,.4),val:R=>R.bf.shWr<=0?'hands reached face height':'hands finished below face height',cue:'Pull the rope to your forehead',
    fix:'Pull the rope towards the forehead, hands finishing beside the ears.',drill:'Cue “show your biceps” at the finish.'},
   {id:'pull',label:'Full pull',w:20,score:R=>lin(mn(R.F,'elbow'),80,110),val:R=>`elbows bend to ${r0(mn(R.F,'elbow'))}°`,cue:'Pull all the way back',
    fix:'Finish with the shoulder blades squeezed and hands back level with the ears.',drill:'1 s squeeze at the finish.'},
   {id:'still',label:'Torso still',w:20,score:R=>lin(mx(R.F,'lean')-mn(R.F,'lean'),5,15),val:R=>`torso rocked ${r0(mx(R.F,'lean')-mn(R.F,'lean'))}°`,cue:'Don’t lean back',
    fix:'Leaning back to pull uses body weight; the shoulders should do the work.',drill:'Staggered stance, brace, and drop the weight.'},
   {id:'tempo',label:'Control on the way back',w:15,score:R=>lin(R.ecc,1.2,0.4),val:R=>`${R.ecc.toFixed(1)} s on the way back (aim ≥ 1.2 s)`,cue:'Slow it down',fix:'Control the weight back rather than letting the cable or dumbbell pull you.',drill:'2 s on the way back for every rep.'}]},

 legcurl:{part:'Glutes & hamstrings',order:4.5,figure:{lines:[[[20,56],[52,58],[72,58],[64,36]],[[14,64],[80,64]],[[22,64],[22,84]],[[72,64],[72,84]]],head:[12,53],floor:84,thin:[1,2,3]},
  name:'Lying leg curl',view:'Side-on to the machine, phone at pad height',signal:f=>f.knee,enter:25,minRange:45,ecc:'up',show:f=>`Knee ${r0(f.knee)}°`,
  criteria:[
   {id:'curl',label:'Full curl',w:30,score:R=>lin(mn(R.F,'knee'),70,100),val:R=>`knees bend to ${r0(mn(R.F,'knee'))}°`,cue:'Curl all the way up',
    fix:'Bring the pad as close to the glutes as you can and squeeze the hamstrings.',drill:'1 s squeeze at the top; drop the weight if you can’t reach it.'},
   {id:'ext',label:'Full extension',w:20,score:R=>lin(Math.min(mx(R.F.slice(0,6),'knee'),mx(R.F.slice(-6),'knee')),160,135),val:R=>`knees open to ${r0(Math.min(mx(R.F.slice(0,6),'knee'),mx(R.F.slice(-6),'knee')))}°`,cue:'Straighten the legs fully',
    fix:'Let the legs straighten (without slamming the stack) for the full stretch.',drill:'Slow 2 s lowering to straight.'},
   {id:'hips',label:'Hips pressed into the pad',w:25,score:R=>lin(mx(R.F,'hip')-mn(R.F,'hip'),8,20),val:R=>`hips moved ${r0(mx(R.F,'hip')-mn(R.F,'hip'))}°`,cue:'Keep your hips down',
    fix:'Hips lifting off the pad means the lower back and momentum are helping. Keep the hips pinned.',drill:'Squeeze the glutes into the pad and lighten the load.'},
   {id:'tempo',label:'Slow lowering',w:25,score:R=>lin(R.ecc,1.5,.5),val:R=>`${R.ecc.toFixed(1)} s lowering (aim ≥ 1.5 s)`,cue:'Lower slowly',
    fix:'The lowering builds the hamstrings as much as the curl.',drill:'3 s lowering on every rep.'}]},

 legext:{part:'Legs',order:4.5,figure:{lines:[[[40,30],[40,60],[62,60],[84,54]],[[30,66],[64,66]],[[38,66],[38,88]],[[33,22],[33,66]]],head:[42,20],floor:88,thin:[1,2,3]},
  name:'Seated leg extension',view:'Side-on to the machine, phone at seat height',signal:f=>180-f.knee,enter:20,minRange:45,ecc:'up',show:f=>`Knee ${r0(f.knee)}°`,
  criteria:[
   {id:'lockout',label:'Full extension',w:30,score:R=>lin(mx(R.F,'knee'),170,150),val:R=>`knees straighten to ${r0(mx(R.F,'knee'))}°`,cue:'Straighten the legs fully',
    fix:'Extend until the legs are straight and squeeze the quads.',drill:'1 s squeeze at the top.'},
   {id:'squeeze',label:'Squeeze at the top',w:15,score:R=>lin(holdTime(R,f=>f.knee>=162),.5,.05),val:R=>`${holdTime(R,f=>f.knee>=162).toFixed(1)} s at the top`,cue:'Hold the squeeze',
    fix:'Pausing at the top makes the quads do the work instead of momentum.',drill:'Pause 1 s at full extension.'},
   {id:'range',label:'Full range at the bottom',w:15,score:R=>lin(mn(R.F,'knee'),95,115),val:R=>`knees bend to ${r0(mn(R.F,'knee'))}°`,cue:'Lower all the way',
    fix:'Let the pad come back to about 90° each rep.',drill:'Slow lowering to the start position.'},
   {id:'seat',label:'Stay back in the seat',w:20,score:R=>lin(mx(R.F,'hip')-mn(R.F,'hip'),8,20),val:R=>`hips moved ${r0(mx(R.F,'hip')-mn(R.F,'hip'))}°`,cue:'Sit back, no swinging',
    fix:'Hips lifting or the body rocking means momentum is doing the work.',drill:'Hold the handles and keep the back on the pad.'},
   {id:'tempo',label:'Slow lowering',w:20,score:R=>lin(R.ecc,1.5,.5),val:R=>`${R.ecc.toFixed(1)} s lowering (aim ≥ 1.5 s)`,cue:'Lower slowly',
    fix:'Don’t let the stack drop.',drill:'2–3 s lowering.'}]},

 lateral:{part:'Shoulders',order:6.3,frontOnly:true,figure:{lines:[[[50,30],[50,58],[46,74],[46,90]],[[50,58],[54,74],[54,90]],[[50,30],[26,30]],[[50,30],[74,30]],[[20,27],[26,27],[26,33],[20,33],[20,27]],[[74,27],[80,27],[80,33],[74,33],[74,27]]],head:[50,20],floor:92,thin:[4,5]},
  name:'Lateral raise',view:'front or back on, square to the phone, arms in shot',signal:f=>180-(f.abdL+f.abdR)/2,enter:15,minRange:40,ecc:'up',show:f=>`Arms ${r0(f.abdL)}° / ${r0(f.abdR)}°`,
  front:{view:'square-on, arms and whole body in shot',signal:f=>180-(f.abdL+f.abdR)/2,enter:15,minRange:40,ecc:'up',show:f=>`Arms ${r0(f.abdL)}° / ${r0(f.abdR)}°`,criteria:[
   {id:'height',label:'Raise to shoulder height',w:25,score:R=>{const x=mx(R.F.map(f=>({v:(f.abdL+f.abdR)/2})),'v');return lin(x,80,55)*lin(x,105,125)},val:R=>`arms reach ${r0(mx(R.F.map(f=>({v:(f.abdL+f.abdR)/2})),'v'))}° (aim 80–100°)`,cue:'Raise to shoulder height',
    fix:'Raise until the arms are about level with the shoulders. Going much higher shifts the work to the traps.',drill:'Lighter dumbbells; pause 1 s at shoulder height.'},
   {id:'even',label:'Both arms even',w:25,score:R=>lin(Math.max(...R.F.map(f=>Math.abs(f.abdL-f.abdR))),8,22),val:R=>{const j=R.F.reduce((b,f)=>Math.abs(f.abdL-f.abdR)>Math.abs(b.abdL-b.abdR)?f:b,R.F[0]),d=j.abdL-j.abdR,front=R.ctx.view==='front',low=(d>0)===front?'left':'right';return Math.abs(d)<6?'arms stayed level':`${low} arm lagged by ${r0(Math.abs(d))}°`},cue:'Raise both arms evenly',
    fix:'One arm lagging is usually a strength or shoulder-mobility difference between sides.',drill:'Single-arm lateral raises starting with the weaker side; match its reps on the other side.'},
   {id:'still',label:'No swinging',w:20,score:R=>{const v=R.F.map(f=>f.tlen).filter(Number.isFinite);return v.length?lin((Math.max(...v)-Math.min(...v))/((Math.max(...v)+Math.min(...v))/2),.06,.18):NaN},val:R=>{const v=R.F.map(f=>f.tlen).filter(Number.isFinite),x=v.length?(Math.max(...v)-Math.min(...v))/((Math.max(...v)+Math.min(...v))/2):0;return x<=.06?'body stayed still':'body bobbed or swung to lift the weights'},cue:'No swinging, stand still',
    fix:'Swinging the body or bending the knees to start the raise uses momentum instead of the side delts.',drill:'Seated or chest-supported lateral raises with a lighter weight.'},
   {id:'elbow',label:'Soft, fixed elbows',w:15,score:R=>lin(Math.min(mn(R.F,'elbL'),mn(R.F,'elbR')),150,120),val:R=>`elbows bend to ${r0(Math.min(mn(R.F,'elbL'),mn(R.F,'elbR')))}°`,cue:'Keep a soft, fixed elbow',
    fix:'A slight fixed bend is ideal. Bending the elbows more as you lift shortens the lever and turns it into an upright row.',drill:'Lead with the elbows and keep the angle locked.'},
   {id:'tempo',label:'Slow lowering',w:15,score:R=>lin(R.ecc,1.5,.5),val:R=>`${R.ecc.toFixed(1)} s lowering (aim ≥ 1.5 s)`,cue:'Lower slowly',fix:'Control the dumbbells down.',drill:'2–3 s lowering.'}]},
  criteria:[]},

 pulldown:{part:'Back',order:10.3,figure:{lines:[[[48,40],[46,66],[68,64],[68,86]],[[48,40],[38,30],[42,18]],[[28,18],[62,18]],[[45,18],[45,2]],[[62,58],[76,58]]],head:[50,30],floor:90,thin:[2,3,4]},
  name:'Lat pulldown',view:'Side-on, phone at chest height',signal:f=>f.elbow,enter:25,minRange:50,ecc:'up',show:f=>`Elbow ${r0(f.elbow)}° · Lean ${r0(f.lean)}°`,
  criteria:[
   {id:'chest',label:'Bar to the upper chest',w:25,score:R=>lin(R.bf.shWr,0,-.5),val:R=>R.bf.shWr>=0?'hands reached upper-chest height':'bar stopped above the chest',cue:'Pull to your upper chest',
    fix:'Pull until the bar reaches the top of the chest, elbows driving down to the sides.',drill:'1 s pause with the bar at the chest.'},
   {id:'stretch',label:'Full stretch at the top',w:20,score:R=>lin(Math.min(mx(R.F.slice(0,6),'elbow'),mx(R.F.slice(-6),'elbow')),160,135),val:R=>`arms open to ${r0(Math.min(mx(R.F.slice(0,6),'elbow'),mx(R.F.slice(-6),'elbow')))}°`,cue:'Let the arms go straight',
    fix:'Let the arms straighten and the lats stretch at the top of every rep.',drill:'Slow 2 s return to a full stretch.'},
   {id:'lean',label:'Limited lean back',w:20,score:R=>lin(-mn(R.F,'lean'),20,35),val:R=>`${r0(Math.max(0,-mn(R.F,'lean')))}° behind vertical`,cue:'Don’t lean back so far',
    fix:'A slight lean back (up to about 20°) is fine; much more turns it into a row.',drill:'Lighter weight, chest up, lean set before the pull.'},
   {id:'still',label:'No swinging',w:20,score:R=>lin(mx(R.F,'lean')-mn(R.F,'lean'),10,25),val:R=>`torso rocked ${r0(mx(R.F,'lean')-mn(R.F,'lean'))}°`,cue:'Stay still, no momentum',
    fix:'Rocking back to start each rep uses momentum.',drill:'Hold your lean fixed for the whole set.'},
   {id:'tempo',label:'Control on the way back',w:15,score:R=>lin(R.ecc,1.5,0.5),val:R=>`${R.ecc.toFixed(1)} s on the way up (aim ≥ 1.5 s)`,cue:'Slow it down',fix:'Control the weight back rather than letting the cable or dumbbell pull you.',drill:'2 s on the way back for every rep.'}]},

 situp:{part:'Core',order:20,figure:{lines:[[[30,52],[46,78],[62,62],[76,80],[84,80]],[[30,52],[38,58],[34,48]]],head:[24,44],floor:82},
  name:'Sit-up',view:'Side-on, phone at floor level',signal:f=>f.hip,enter:20,minRange:40,ecc:'up',show:f=>`Hip ${r0(f.hip)}°`,
  criteria:[
   {id:'up',label:'All the way up',w:30,score:R=>lin(mn(R.F,'hip'),70,100),val:R=>`hips close to ${r0(mn(R.F,'hip'))}° at the top`,cue:'Come all the way up',
    fix:'Sit up until the chest is close to the knees.',drill:'If you can’t reach the top yet, use assisted sit-ups (arms reaching forward) or a decline.'},
   {id:'down',label:'All the way down',w:20,score:R=>lin(Math.min(Math.abs(R.F[0].lean),Math.abs(R.F[R.F.length-1].lean)),75,55),val:R=>`shoulders lowered to ${r0(Math.min(Math.abs(R.F[0].lean),Math.abs(R.F[R.F.length-1].lean)))}° from upright`,cue:'Lower all the way down',
    fix:'Lower until the shoulders reach the floor for a full rep.',drill:'Slow 2 s lowering.'},
   {id:'neck',label:'No pulling on the neck',w:20,score:R=>lin(mx(R.F,'neck')-mn(R.F,'neck'),15,35),val:R=>`head moved ${r0(mx(R.F,'neck')-mn(R.F,'neck'))}° relative to the trunk`,cue:'Don’t pull on your neck',
    fix:'Yanking the head forward strains the neck. Keep the chin tucked and lead with the chest.',drill:'Arms crossed on the chest, or fingertips lightly behind the ears without pulling.'},
   {id:'feet',label:'Feet stay down',w:10,score:R=>lin(mx(R.F,'knee')-mn(R.F,'knee'),10,25),val:R=>`knees moved ${r0(mx(R.F,'knee')-mn(R.F,'knee'))}°`,cue:'Keep the feet planted',
    fix:'Feet lifting means momentum or hip flexors are taking over.',drill:'Anchor the feet or slow the reps down.'},
   {id:'tempo',label:'Controlled lowering',w:20,score:R=>lin(R.ecc,1.2,.4),val:R=>`${R.ecc.toFixed(1)} s lowering (aim ≥ 1.2 s)`,cue:'Lower slowly',
    fix:'Dropping back down skips half the work.',drill:'2 s lowering on every rep.'}]},

 frenchpress:{part:'Arms',order:12.2,figure:{lines:[[[48,32],[48,58],[48,74],[48,90],[58,90]],[[48,32],[50,14],[40,22]],[[33,18],[41,18],[41,26],[33,26],[33,18]]],head:[54,26],floor:92,thin:[2]},
  name:'French press (dumbbell)',view:'Side-on, standing or seated, dumbbell overhead',signal:f=>f.elbow,enter:25,minRange:50,ecc:'down',show:f=>`Elbow ${r0(f.elbow)}° · Arm ${r0(f.shFlex)}°`,
  criteria:[
   {id:'depth',label:'Full stretch behind the head',w:25,score:R=>lin(mn(R.F,'elbow'),60,90),val:R=>`elbows bend to ${r0(mn(R.F,'elbow'))}°`,cue:'Lower further behind your head',
    fix:'Lower the dumbbell behind the head until the elbows are well bent; the stretched position is where the long head of the triceps grows.',drill:'Lighter weight with a 1 s pause in the stretch.'},
   {id:'lockout',label:'Full lockout',w:20,score:R=>lin(mx(R.F,'elbow'),165,145),val:R=>`elbows straighten to ${r0(mx(R.F,'elbow'))}°`,cue:'Lock out overhead',
    fix:'Straighten the arms fully at the top.',drill:'Squeeze 1 s at the top.'},
   {id:'elbows',label:'Elbows up and still',w:25,score:R=>lin(mn(R.F,'shFlex'),150,125)*lin(mx(R.F,'shFlex')-mn(R.F,'shFlex'),12,30),val:R=>`upper arms ${r0(mn(R.F,'shFlex'))}–${r0(mx(R.F,'shFlex'))}° from the torso`,cue:'Keep the elbows pointing up',
    fix:'The upper arms should stay vertical by the head; only the forearms move. Elbows dropping forward turns it into a pullover.',drill:'Seated with back support; lighter dumbbell.'},
   {id:'lean',label:'No arching back',w:15,score:R=>lin(-mn(R.F,'lean'),5,15),val:R=>`${r0(Math.max(0,-mn(R.F,'lean')))}° lean back`,cue:'Ribs down, don’t arch',
    fix:'Leaning back to get the weight up loads the lower back.',drill:'Brace, squeeze the glutes, or sit with back support.'},
   {id:'tempo',label:'Slow lowering',w:15,score:R=>lin(R.ecc,1.5,.5),val:R=>`${R.ecc.toFixed(1)} s lowering (aim ≥ 1.5 s)`,cue:'Lower slowly',fix:'Control the dumbbell into the stretch.',drill:'2–3 s lowering.'}]},

 cableohext:{part:'Arms',order:12.3,figure:{lines:[[[52,32],[48,58],[46,74],[42,90],[52,90]],[[52,32],[52,16],[66,12]],[[66,12],[10,30]],[[8,4],[8,92]]],head:[57,24],floor:92,thin:[2,3]},
  name:'Cable overhead tricep extension (rope)',view:'Side-on, facing away from the cable',signal:f=>180-f.elbow,enter:20,minRange:45,ecc:'up',show:f=>`Elbow ${r0(f.elbow)}° · Arm ${r0(f.shFlex)}°`,
  criteria:[
   {id:'lockout',label:'Full lockout',w:25,score:R=>lin(mx(R.F,'elbow'),165,145),val:R=>`elbows straighten to ${r0(mx(R.F,'elbow'))}°`,cue:'Lock the arms out',
    fix:'Extend until the arms are straight and spread the rope ends at the finish.',drill:'1 s squeeze at full extension.'},
   {id:'stretch',label:'Full stretch',w:20,score:R=>lin(mn(R.F,'elbow'),60,90),val:R=>`elbows bend to ${r0(mn(R.F,'elbow'))}° behind the head`,cue:'Let the hands go back further',
    fix:'Let the rope travel back behind the head for a deep triceps stretch.',drill:'Slow 2 s return into the stretch.'},
   {id:'elbows',label:'Elbows still by the head',w:25,score:R=>lin(mx(R.F,'shFlex')-mn(R.F,'shFlex'),12,30),val:R=>`upper arms moved ${r0(mx(R.F,'shFlex')-mn(R.F,'shFlex'))}°`,cue:'Pin the elbows by your head',
    fix:'The upper arms should stay fixed beside the head; only the forearms move.',drill:'Lighter weight; staggered stance and brace.'},
   {id:'still',label:'Torso still',w:15,score:R=>lin(mx(R.F,'lean')-mn(R.F,'lean'),5,15),val:R=>`torso rocked ${r0(mx(R.F,'lean')-mn(R.F,'lean'))}°`,cue:'Stay still, don’t lunge forward',
    fix:'Leaning forward with each rep uses body weight.',drill:'Set a staggered stance and hold the lean.'},
   {id:'tempo',label:'Control on the way back',w:15,score:R=>lin(R.ecc,1.5,0.5),val:R=>`${R.ecc.toFixed(1)} s on the way back (aim ≥ 1.5 s)`,cue:'Slow it down',fix:'Control the weight back rather than letting the cable or dumbbell pull you.',drill:'2 s on the way back for every rep.'}]},

 // ───────────── Hyrox stations (race order) ─────────────
 sledpush:{travel:true,efficiency:m=>{const t=[];
   if(m.crit('low')<.8||m.crit('line')<.8)t.push({h:'Lower and longer',p:'A lower body angle with a straight line from head to driving heel sends your force forward into the sled instead of down into the floor. Same effort, more distance.'});
   if(m.crit('arms')<.8)t.push({h:'Stiffen the arms',p:'Bending arms soak up leg drive like a spring. Lock them or hold them firmly bent so every stride reaches the sled.'});
   if(m.crit('cadence')<.8)t.push({h:'Keep it moving',p:'Getting a stopped sled going again is the hardest part. Short, quick, continuous steps beat big strides with pauses.'});
   t.push({h:'Station plan: 4 × 12.5 m',p:'Aim for no stops inside each length. Use the turnaround to reset your grip and breathe, and drive the first two steps of each length hard.'});return t},
  group:'hyrox',order:2,unit:'strides',
  figure:{lines:[[[66,44],[40,56],[24,74],[12,88],[6,90]],[[40,56],[52,72],[50,88]],[[66,44],[76,46],[84,44]],[[84,38],[84,72],[98,72]]],head:[72,37],floor:90,thin:[3]},
  name:'Sled push',view:'Side-on, 4–5 m away so a few strides stay in shot',signal:f=>f.knee,enter:25,minRange:35,ecc:'down',show:f=>`Body ${r0(f.lean)}° · Knee ${r0(f.knee)}°`,
  criteria:[
   {id:'low',label:'Low body angle',w:25,score:R=>{const x=mean(R.F,'lean');return lin(x,45,25)*lin(x,72,85)},val:R=>`body ${r0(mean(R.F,'lean'))}° from vertical (aim 45–70°)`,cue:'Get lower behind the sled',
    fix:'A low, forward-leaning body angle sends your force horizontally into the sled instead of down into the floor.',drill:'Heavy sled pushes over 10 m focusing on chest low, hips level with or just above the shoulders.'},
   {id:'drive',label:'Full leg drive',w:25,score:R=>lin(mx(R.F,'knee'),165,145),val:R=>`drive leg straightens to ${r0(mx(R.F,'knee'))}°`,cue:'Drive the back leg straight',
    fix:'Push each stride through until the back leg is almost straight; short, choppy half-strides waste energy.',drill:'Wall-drive drill: hands on a wall, body at 45°, march with full knee drive and full extension.'},
   {id:'arms',label:'Strong arms',w:20,score:R=>lin(mean(R.F,'elbow'),150,110),val:R=>`elbows average ${r0(mean(R.F,'elbow'))}°`,cue:'Lock the arms out',
    fix:'Straight (or firmly fixed) arms pass leg power into the sled. Arms that bend and collapse soak it up.',drill:'Plank on the sled poles, then push with arms locked for 5 m bursts.'},
   {id:'line',label:'Straight line, head to heel',w:20,score:R=>{const j=iMax(R.F,'knee');return lin(R.F[j].hip,160,130)},val:R=>`hips ${r0(R.F[iMax(R.F,'knee')].hip)}° at full leg drive`,cue:'Hips through, body in one line',
    fix:'At the end of each stride you should be one straight line from head to the driving heel; a bent-over hip leaks force.',drill:'Same wall-drive drill, holding the straight line for 3 s per leg.'},
   {id:'cadence',label:'Quick, steady steps',w:10,score:R=>lin(R.gap,1.1,2.2),val:R=>gapTxt(R,'stride'),cue:'Short, quick steps',
    fix:'Keep the sled moving with steady, quick steps; stopping and restarting a heavy sled costs the most time.',drill:'Race-weight sled, 4 × 12.5 m with a constant step rhythm.'}]},

 sledpull:{efficiency:m=>{const t=[];
   if(m.crit('sitback')<.8||m.crit('stance')<.8)t.push({h:'Pull with your body weight, not just your arms',p:'Sit back into an athletic stance so your body weight and legs help each pull. Your arms will last much longer.'});
   if(m.crit('reach')<.8)t.push({h:'Longer pulls',p:'Reach further down the rope each time. Fewer, longer pulls cover the same distance with fewer grip changes.'});
   if(m.crit('rhythm')<.8)t.push({h:'Steady hand-over-hand',p:'An even rhythm keeps the sled sliding. Once it stops, you pay to restart it.'});
   t.push({h:'Station plan: 4 × 12.5 m',p:'Keep the rope tidy behind you as you pull, and walk back between lengths to breathe rather than rushing.'});return t},
  group:'hyrox',order:3,unit:'pulls',
  figure:{lines:[[[40,32],[46,58],[60,70],[58,90],[68,90]],[[40,32],[56,40],[72,44]],[[72,44],[98,80]]],head:[36,24],floor:92,thin:[2]},
  name:'Sled pull',view:'Side-on, whole body in shot, pulling arm nearest',signal:f=>f.elbow,enter:25,minRange:45,ecc:'up',show:f=>`Elbow ${r0(f.elbow)}° · Body ${r0(f.lean)}°`,
  criteria:[
   {id:'stance',label:'Athletic stance',w:20,score:R=>lin(mean(R.F,'knee'),160,175),val:R=>`knees average ${r0(mean(R.F,'knee'))}°`,cue:'Sit into an athletic stance',
    fix:'Knees bent and hips back gives you a strong base and lets the legs and body weight help each pull.',drill:'Rope pulls from a half-squat stance with a light sled.'},
   {id:'sitback',label:'Sit back into the pull',w:20,score:R=>lin(-mean(R.F,'lean'),10,-5),val:R=>{const x=-mean(R.F,'lean');return x>=0?`leaning ${r0(x)}° back`:`leaning ${r0(-x)}° forward`},cue:'Sit back, use your body weight',
    fix:'Lean back slightly so your body weight works with the pull instead of pulling only with the arms.',drill:'Pull with a hip-hinge rock: sit back as each arm pulls.'},
   {id:'reach',label:'Full reach forward',w:20,score:R=>lin(mx(R.F,'elbow'),160,130),val:R=>`arm opens to ${r0(mx(R.F,'elbow'))}°`,cue:'Reach further down the rope',
    fix:'Reach long down the rope each time; short grabs mean more pulls for the same distance.',drill:'Count pulls over 12.5 m and try to lower the number.'},
   {id:'finish',label:'Pull through to the hip',w:15,score:R=>lin(mn(R.F,'elbow'),80,110),val:R=>`elbow closes to ${r0(mn(R.F,'elbow'))}°`,cue:'Pull right through to your hip',
    fix:'Finish each pull with the hand by your hip and the elbow behind you.',drill:'Single-arm cable or band rows with a full finish.'},
   {id:'base',label:'Stable base',w:15,score:R=>lin(mx(R.F,'lean')-mn(R.F,'lean'),10,25),val:R=>`torso moved ${r0(mx(R.F,'lean')-mn(R.F,'lean'))}° per pull`,cue:'Brace and stay stable',
    fix:'Some body rock is fine, but big swings mean your trunk is taking over from the lats.',drill:'Half-kneeling rope pulls to train the arms and back without the body swing.'},
   {id:'rhythm',label:'Rhythm',w:10,score:R=>lin(R.gap,1.0,2.0),val:R=>gapTxt(R,'pull'),cue:'Keep a steady hand-over-hand rhythm',
    fix:'Fast, even hand-over-hand keeps the sled moving instead of stalling between pulls.',drill:'Race-weight pulls with a metronome feel: one pull per second.'}]},

 bbj:{travel:true,efficiency:m=>{const t=[];
   if(m.crit('distance')<.8)t.push({h:'A slightly bigger jump saves reps',p:'Every extra bit of distance means fewer burpees over 80 m. Swing the arms hard and drive the hips, but keep the jump repeatable, not a max effort.'});
   if(m.crit('pace')<.8)t.push({h:'Smooth, not fast',p:'Step or jump the feet up to the hands, stand into the jump and land ready to drop straight into the next rep. No pause on the floor or after landing.'});
   if(m.crit('chest')<.8)t.push({h:'Avoid no-reps',p:'A no-rep costs you a whole extra burpee. Make chest contact every time.'});
   t.push({h:'Station plan: 80 m',p:`At this pace (${Number.isFinite(m.gMean)?m.gMean.toFixed(1)+' s':'about '+(m.dur/Math.max(1,m.n)).toFixed(1)+' s'} a rep), steady beats sprinting. Most athletes lose more time recovering from a fast start than they gain.`});return t},
  group:'hyrox',order:4,unit:'reps',tail:900,
  figure:{lines:[[[58,38],[42,56],[30,48],[24,62]],[[58,38],[72,32],[82,30]],[[16,88],[84,88]],[[76,84],[84,88],[76,92]]],head:[64,31],floor:92,thin:[2,3]},
  name:'Burpee broad jump',view:'Side-on, 4–5 m back so the jump stays in shot',signal:f=>90-Math.abs(f.lean),enter:30,minRange:60,ecc:'down',show:f=>`Torso ${r0(Math.abs(f.lean))}°`,
  criteria:[
   {id:'chest',label:'Chest touches the floor',w:25,score:R=>lin(mn(plankFrames(R),'shWr'),.5,1.2),val:R=>mn(plankFrames(R),'shWr')<=.5?'chest reached the floor':'chest stayed off the floor',cue:'Chest all the way down',
    fix:'Chest to the floor on every rep, or the judge can no-rep it.',drill:'Controlled drop to the floor, then hands-and-feet pop-up; build speed once it’s automatic.'},
   {id:'distance',still:true,label:'Jump distance',w:20,score:R=>lin(mx(R.after,'hipX')-mn(R.after,'hipX'),2,.6),val:R=>`travelled about ${(mx(R.after,'hipX')-mn(R.after,'hipX')).toFixed(1)} torso lengths`,cue:'Jump further forward',
    fix:'A longer jump means fewer reps over the 80 m. Most athletes do best with a moderate, repeatable jump, not a max effort.',drill:'Broad jumps, 4 × 5, focusing on a repeatable distance and soft landing.'},
   {id:'extend',label:'Full extension in the jump',w:20,score:R=>lin(mx(R.after,'hip'),165,140),val:R=>`hips open to ${r0(mx(R.after,'hip'))}° in the jump`,cue:'Drive the hips through',
    fix:'Extend hips, knees and ankles together as you take off.',drill:'Kettlebell swings and box jumps for hip power.'},
   {id:'arms',label:'Arm swing',w:15,score:R=>lin(mx(R.after,'shFlex'),100,40),val:R=>`arms swing to ${r0(mx(R.after,'shFlex'))}°`,cue:'Swing the arms forward',
    fix:'A strong arm swing adds distance for free.',drill:'Standing broad jumps with an exaggerated arm swing.'},
   {id:'pace',label:'Pace',w:20,score:R=>lin(Number.isFinite(R.gap)?R.gap:durS(R),5,9),val:R=>Number.isFinite(R.gap)?`${R.gap.toFixed(1)} s per rep`:`${durS(R).toFixed(1)} s for the first rep`,cue:'Keep it moving',
    fix:'A steady 5–7 s per rep beats sprinting the first 10 and stopping later.',drill:'EMOM: 6–8 burpee broad jumps per minute for 6 minutes.'}]},

 farmers:{travel:true,efficiency:m=>{const t=[];
   if(m.crit('cadence')<.8)t.push({h:'Quicker, shorter steps',p:'Fast, short steps keep the bells still and get you to 200 m before your grip goes.'});
   if(m.crit('tall')<.8||m.crit('brace')<.8)t.push({h:'Stand tall and brace',p:'Leaning or swaying makes your trunk fight the bells every stride. Tall posture and a braced core make the same weight feel lighter.'});
   if(m.crit('arms')<.8||m.crit('sides')<.8)t.push({h:'Relax the arms',p:'Straight, relaxed arms with the bells by your sides save your biceps and grip for the lunges and wall balls.'});
   t.push({h:'Station plan: 200 m',p:'Go unbroken if your grip allows. If not, plan one short put-down before your grip fails rather than several forced ones.'});return t},
  group:'hyrox',order:6,unit:'strides',
  figure:{lines:[[[48,30],[48,56],[54,73],[50,90],[60,90]],[[48,56],[42,73],[38,90]],[[48,30],[48,46],[48,60]],[[44,60],[52,60],[52,68],[44,68],[44,60]]],head:[50,20],floor:92,thin:[3]},
  name:'Farmers carry',view:'Side-on, 4–5 m away so a few strides stay in shot',signal:f=>f.knee,enter:20,minRange:30,ecc:'down',show:f=>`Torso ${r0(f.lean)}°`,
  criteria:[
   {id:'tall',label:'Stand tall',w:30,score:R=>lin(Math.abs(mean(R.F,'lean')),5,15),val:R=>`torso ${r0(Math.abs(mean(R.F,'lean')))}° ${mean(R.F,'lean')>=0?'forward':'back'}`,cue:'Stand tall, shoulders back',
    fix:'Stay upright with the shoulders back and down. Leaning forward lets the bells pull you over and tires the lower back.',drill:'Heavy farmers holds for 30 s focusing on standing tall.'},
   {id:'arms',label:'Arms long',w:15,score:R=>lin(mean(R.F,'elbow'),165,145),val:R=>`elbows average ${r0(mean(R.F,'elbow'))}°`,cue:'Arms long, don’t curl the bells',
    fix:'Let the arms hang straight; bent elbows burn the biceps and grip faster.',drill:'Suitcase carries with relaxed, straight arms.'},
   {id:'sides',label:'Bells by your sides',w:15,score:R=>lin(mean(R.F,'shFlex'),15,35),val:R=>`arms ${r0(mean(R.F,'shFlex'))}° from the body`,cue:'Keep the bells by your sides',
    fix:'Bells swinging out in front pull you forward and bang your legs.',drill:'Squeeze the handles and pin the arms to your sides.'},
   {id:'brace',label:'No torso sway',w:20,score:R=>lin(mx(R.F,'lean')-mn(R.F,'lean'),4,12),val:R=>`torso swayed ${r0(mx(R.F,'lean')-mn(R.F,'lean'))}° per stride`,cue:'Brace and stop the sway',
    fix:'A braced trunk keeps the bells steady and saves energy.',drill:'Dead bugs and Pallof presses; carries with a single bell (suitcase carry).'},
   {id:'cadence',label:'Quick, short steps',w:20,score:R=>lin(R.gap,.9,1.5),val:R=>gapTxt(R,'stride'),cue:'Quicker, shorter steps',
    fix:'Fast, short steps keep the bells stable and get the 200 m done before your grip goes.',drill:'Race-weight carries, 4 × 50 m, holding a brisk rhythm.'}]},

 sandbaglunge:{travel:true,efficiency:m=>{const t=[];
   if(m.crit('pace')<.8)t.push({h:'Find a rhythm you can hold',p:'A steady, continuous rhythm with no pauses standing up is quicker over 100 m than fast bursts with rests.'});
   if(m.crit('stand')<.8||m.crit('touch')<.8)t.push({h:'No-reps cost the most time',p:'Every missed knee touch or half stand can mean repeating the rep. Full range at a steady pace beats rushing.'});
   if(m.crit('torso')<.8)t.push({h:'Bag high, chest up',p:'Keep the bag high on the upper back and the chest proud, so the legs work and the lower back doesn’t.'});
   t.push({h:'Station plan: 100 m',p:'Breathe out as you stand and in as you step and lower. Short, consistent steps beat lunging for distance.'});return t},
  group:'hyrox',order:7,
  figure:{lines:[[[48,28],[48,54],[70,57],[70,82],[80,84]],[[48,54],[36,74],[18,74]],[[48,28],[44,22],[54,22]],[[38,18],[60,18],[60,26],[38,26],[38,18]]],head:[50,14],floor:92,thin:[3]},
  name:'Sandbag lunges',view:'Side-on, 4–5 m away',signal:f=>Math.min(f.knee,f.kneeB),enter:25,minRange:35,ecc:'down',show:f=>`Knees ${r0(f.knee)}° / ${r0(f.kneeB)}°`,
  criteria:[
   {id:'touch',label:'Back knee touches the floor',w:30,score:R=>lin(backKneeH(R),.15,.5),val:R=>backKneeH(R)<=.15?'back knee reached the floor':`back knee stopped ${r0(backKneeH(R)*100)}% of a shin length short`,cue:'Back knee to the floor',
    fix:'The back knee must touch the ground on every rep or it’s a no-rep.',drill:'Split squats with the knee touching a folded mat, then walking lunges.'},
   {id:'stand',label:'Stand fully between reps',w:20,score:R=>lin(mx(R.after.map(f=>({v:Math.min(f.knee,f.kneeB)})),'v'),165,145),val:R=>`knees ${r0(mx(R.after.map(f=>({v:Math.min(f.knee,f.kneeB)})),'v'))}° at the top`,cue:'Stand tall between reps',
    fix:'Hips and knees must reach full extension at the top of each lunge. Judges watch for this.',drill:'Walking lunges with a 1 s pause standing on each rep.'},
   {id:'torso',label:'Chest up under the bag',w:20,score:R=>lin(mx(R.F,'lean'),R.ctx.allowL+5,R.ctx.allowL+30),val:R=>`${r0(mx(R.F,'lean'))}° lean (your limit ${R.ctx.allowL+5}°)`,cue:'Chest up under the bag',
    fix:'Folding forward under the bag loads the lower back and shortens your stride.',drill:'Front-rack or goblet walking lunges.'},
   {id:'heel',label:'Front heel down',w:15,score:R=>{const h=R.bf.knee<R.bf.kneeB?R.bf.heel-R.ctx.heel:R.bf.heelB-R.ctx.heelB;return Number.isFinite(h)?lin(h,.04,.14):NaN},val:R=>((R.bf.knee<R.bf.kneeB?R.bf.heel-R.ctx.heel:R.bf.heelB-R.ctx.heelB)>.06)?'front heel lifting':'front heel stayed down',cue:'Longer stride, drive through the heel',
    fix:'A lifting front heel means the stride is too short.',drill:'Lengthen the step slightly.'},
   {id:'pace',label:'Pace',w:15,score:R=>lin(R.gap,2.5,4.5),val:R=>gapTxt(R,'rep'),cue:'Keep moving',
    fix:'A steady 2.5–3.5 s per lunge is a strong race pace for most athletes.',drill:'Sandbag lunge intervals: 4 × 20 m at race weight.'}]},

 wallball:{efficiency:m=>{const t=[];
   if(m.timed&&m.rate>0){const sec=100/m.rate*60;t.push({h:`100 wall balls at this pace: about ${m.fmt(sec)}`,p:`You managed ${m.rate} a minute. Held unbroken, that is roughly ${m.fmt(sec)} for the station. Real races add breaks, so plan them: for example 4 × 25 with 5–10 s rests, or 5 × 20 if this set faded.`})}
   if(m.crit('rhythm')<.8)t.push({h:'Catch into the squat',p:'Let the catch carry you straight down into the next squat in one movement. Standing and pausing with the ball wastes energy.'});
   if(m.crit('extend')<.8)t.push({h:'Throw with the legs',p:'Drive tall through the hips so the legs launch the ball and the arms only guide it. Your shoulders will last far longer.'});
   if(m.crit('depth')<.8)t.push({h:'Depth costs reps',p:'Squats that don’t get below parallel risk no-reps, and every no-rep is a free extra rep. Get full depth from rep 1.'});
   return t},
  group:'hyrox',order:8,tail:600,
  figure:{lines:[[[48,32],[48,58],[48,74],[48,90],[58,90]],[[48,32],[54,18],[58,8]],[[54,0],[63,0],[63,8],[54,8],[54,0]]],head:[44,24],floor:92,thin:[2]},
  name:'Wall balls',view:'Side-on to the wall, whole body in shot',signal:f=>f.knee,enter:20,minRange:30,ecc:'down',show:f=>`Knee ${r0(f.knee)}° · Thigh ${r0(f.thigh)}°`,
  criteria:[
   {id:'depth',label:'Hip crease below the knee',w:30,score:R=>lin(mn(R.F,'thigh'),-2,15),val:R=>{const x=mn(R.F,'thigh');return x<=0?`${r0(-x)}° below parallel`:`${r0(x)}° above parallel`},cue:'Squat below parallel',
    fix:'The hip crease must go below the top of the knee on every rep or it’s a no-rep.',drill:'Wall-ball squats holding the ball, pausing 1 s below parallel.'},
   {id:'extend',label:'Drive tall through the hips',w:20,score:R=>lin(Math.min(mx(R.after,'hip'),mx(R.after,'knee')),170,150),val:R=>`hips ${r0(mx(R.after,'hip'))}°, knees ${r0(mx(R.after,'knee'))}° on the throw`,cue:'Drive tall through the hips',
    fix:'The legs throw the ball. Fully extend hips and knees so the arms only guide it.',drill:'Thrusters with a light bar or dumbbells.'},
   {id:'follow',label:'Follow through to the target',w:15,score:R=>lin(mx(R.after,'shFlex'),150,110),val:R=>`arms reach ${r0(mx(R.after,'shFlex'))}°`,cue:'Follow through to the target',
    fix:'Finish with arms high towards the target so the ball goes up, not out.',drill:'Throws to the target from a half squat, focusing on the release.'},
   {id:'chest',label:'Chest up, ball high',w:15,score:R=>lin(mx(R.F,'lean'),R.ctx.allow,R.ctx.allow+20),val:R=>`${r0(mx(R.F,'lean'))}° lean (your limit ${R.ctx.allow}°)`,cue:'Chest up, ball under the chin',
    fix:'Leaning forward drops the ball in front of you and makes every throw harder.',drill:'Front squats or goblet squats to hold an upright torso.'},
   {id:'rhythm',label:'Rhythm',w:20,score:R=>lin(R.gap,2.5,4),val:R=>gapTxt(R,'rep'),cue:'Catch straight into the next squat',
    fix:'Catch and absorb into the next squat in one motion. Short planned breaks beat long unplanned ones.',drill:'Race-style sets: 25 reps, 10 s rest, repeated 4 times.'}]},
};

// ───────────── Front / back view (left–right imbalances) ─────────────
// Picked when Camera view is set to Front or Back. Each lift's `front` block replaces its side-view
// signal and checks. Frame values: shift, hipTilt, shTilt, lean, wrTilt, valgL, valgR, hipH, shH, wrUp.
// R.ctx.view is 'front' or 'back'; dev() compares against the athlete's own standing position.
const X=window.EXERCISES;
// Left/right checks use a held position, not the single worst frame: 85% of the rep's frames are within this value,
// so one jumpy frame (common from behind, where the hips and knees are covered at the bottom) can't fail a rep.
const held=(R,k,b)=>{const d=R.F.map(f=>f[k]-(R.ctx[b]||0)).filter(Number.isFinite).sort((x,y)=>Math.abs(x)-Math.abs(y));return d.length?d[Math.floor((d.length-1)*.85)]:0};
const dev=(R,k,b)=>Math.abs(held(R,k,b));
const sgn=(R,k,b)=>held(R,k,b);
const q15=(F,k)=>{const v=vals(F,k).sort((x,y)=>x-y);return v.length?v[Math.floor((v.length-1)*.15)]:NaN};
const q85=(F,k)=>{const v=vals(F,k).sort((x,y)=>x-y);return v.length?v[Math.floor((v.length-1)*.85)]:NaN};
const toward=(R,d)=>((d>0)===(R.ctx.view==='front'))?'left':'right';
const lowSide=(R,d)=>toward(R,-d);
const worstKnee=R=>{const L=q85(R.F,'valgL')-(R.ctx.fVL||0),Rr=q85(R.F,'valgR')-(R.ctx.fVR||0),front=R.ctx.view==='front';return L>=Rr?{v:L,side:front?'right':'left'}:{v:Rr,side:front?'left':'right'}};
const FV={
 shift:w=>({id:'shift',label:'Hips centred (no hip shift)',w,score:R=>lin(dev(R,'shift','fShift'),.08,.25),
   val:R=>{const d=sgn(R,'shift','fShift');return Math.abs(d)<.05?'hips stayed centred':`hips shifted ${r0(Math.abs(d)*100)}% of hip width to the athlete’s ${toward(R,d)}`},
   cue:R=>`Stay centred, you drift ${toward(R,sgn(R,'shift','fShift'))}`,
   fix:'The hips drifting to one side, usually out of the bottom, means one side is doing more of the work. Common causes are a mobility difference (ankle or hip) or a strength difference between legs.',
   drill:'Tempo goblet squats facing a mirror, split squats and single-leg work starting with the weaker side, plus ankle and hip mobility on the tighter side.'}),
 knees:w=>({id:'knees',label:'Knees track over the toes',w,score:R=>lin(worstKnee(R).v,.08,.25),
   val:R=>{const k=worstKnee(R);return k.v<.05?'both knees tracked well':`${k.side} knee caved in ${r0(k.v*100)}% of hip width`},
   cue:R=>`Push the ${worstKnee(R).side} knee out`,
   fix:'Knees should track in line with the feet. Caving in (valgus) often comes from weak or under-used glutes, tight ankles, or a stance that doesn’t suit the athlete.',
   drill:'Mini-band squats (band above the knees), lateral band walks and side planks; try a slightly wider stance with toes a little more turned out.'}),
 hips:w=>({id:'hips',label:'Hips level',w,score:R=>lin(dev(R,'hipTilt','fHip'),.08,.22),
   val:R=>{const d=sgn(R,'hipTilt','fHip');return Math.abs(d)<.05?'hips stayed level':`${lowSide(R,d)} hip dropped ${r0(Math.abs(d)*100)}% of hip width`},
   cue:'Keep the hips level',fix:'One hip dropping means the pelvis is tilting sideways, often a hip strength or mobility difference.',drill:'Single-leg RDLs, step-downs and Copenhagen planks; work the weaker side first.'}),
 shoulders:w=>({id:'shoulders',label:'Shoulders level',w,score:R=>lin(dev(R,'shTilt','fSh'),.05,.14),
   val:R=>{const d=sgn(R,'shTilt','fSh');return Math.abs(d)<.03?'shoulders stayed level':`${lowSide(R,d)} shoulder dropped ${r0(Math.abs(d)*100)}% of shoulder width`},
   cue:'Keep the shoulders level',fix:'A dropping shoulder can mean the trunk is twisting or one side of the back is working harder.',drill:'Suitcase carries and single-arm rows on each side; brace before every rep.'}),
 lean:w=>({id:'lean',label:'No side lean',w,score:R=>lin(dev(R,'lean','fLean'),3,10),
   val:R=>{const d=sgn(R,'lean','fLean');return Math.abs(d)<2?'trunk stayed upright':`leaned ${r0(Math.abs(d))}° to the ${toward(R,d)}`},
   cue:'Stay upright, no side lean',fix:'Leaning to one side shifts load off the weaker side.',drill:'Offset-loaded goblet squats or single-arm carries holding the weight on the side they lean away from.'}),
 bar:w=>({id:'bar',label:'Bar level, arms even',w,score:R=>lin(dev(R,'wrTilt','fWr'),.05,.15),
   val:R=>{const d=sgn(R,'wrTilt','fWr');return Math.abs(d)<.03?'hands stayed level':`${lowSide(R,d)} hand lower by ${r0(Math.abs(d)*100)}% of torso length`},
   cue:'Press both arms evenly',fix:'One arm lagging usually means a strength or shoulder-mobility difference between sides.',drill:'Single-arm dumbbell presses starting with the weaker arm; check overhead mobility on the lagging side.'})
};
const tempoOf=k=>X[k].criteria.find(c=>c.id==='tempo');
X.squat.front={view:'square-on, phone at hip height, 3 m away',signal:f=>f.hipH,enter:15,minRange:25,ecc:'down',show:f=>`Shift ${r0(f.shift*100)}%`,
  criteria:[FV.shift(30),FV.knees(30),FV.hips(15),FV.lean(15),{...tempoOf('squat'),w:10}]};
X.deadlift.front={view:'square-on, start standing',signal:f=>f.shH,enter:20,minRange:35,ecc:'down',show:f=>`Shift ${r0(f.shift*100)}%`,
  criteria:[FV.shift(30),FV.hips(20),FV.shoulders(20),FV.knees(20),{...tempoOf('deadlift'),w:10}]};
X.lunge.front={view:'square-on, split squat or static lunge',signal:f=>f.hipH,enter:12,minRange:18,ecc:'down',show:f=>`Lean ${r0(f.lean)}°`,
  criteria:[FV.knees(35),FV.hips(25),FV.lean(25),{...tempoOf('lunge'),w:15}]};
X.press.front={view:'square-on, whole body in shot',signal:f=>100-f.wrUp,enter:20,minRange:50,ecc:'up',show:f=>`Lean ${r0(f.lean)}°`,
  criteria:[FV.bar(30),FV.lean(25),FV.shift(20),FV.shoulders(15),{...tempoOf('press'),w:10}]};
X.kbswing.front={view:'square-on, whole body in shot',signal:f=>f.shH,enter:15,minRange:25,ecc:'down',show:f=>`Shift ${r0(f.shift*100)}%`,
  criteria:[FV.shift(30),FV.hips(20),FV.shoulders(20),FV.knees(15),FV.lean(15)]};
X.dbgoblet.front={...X.squat.front,view:'square-on, goblet hold, phone at hip height'};
X.dbrdl.front={...X.deadlift.front,view:'square-on, dumbbells in front of the thighs'};
X.dbpress.front={...X.press.front,view:'square-on, standing',criteria:X.press.front.criteria.map(c=>c.id==='bar'?{...c,label:'Dumbbells level, arms even'}:c)};
FV.centred=w=>({id:'centred',label:'Body centred under the bar',w,score:R=>lin(dev(R,'shiftBar','fBar'),.1,.3),
   val:R=>{const d=sgn(R,'shiftBar','fBar');return Math.abs(d)<.06?'body stayed centred':`body drifted ${r0(Math.abs(d)*100)}% of hip width to the athlete’s ${toward(R,d)}`},
   cue:R=>`Stay centred, you pull to the ${toward(R,sgn(R,'shiftBar','fBar'))}`,fix:'Drifting to one side means one arm (or lat) is doing more of the work.',drill:'Single-arm lat pulldowns and single-arm rows starting with the weaker side; slow pull-ups watching your chin stay central.'});
X.pullup.front={view:'square-on, front or back, portrait, bar and feet in shot',signal:f=>f.wrUp,enter:20,minRange:50,ecc:'up',show:f=>`Tilt ${r0(f.shTilt*100)}%`,
  criteria:[{...FV.shoulders(30),label:'Shoulders level (pulling evenly)'},FV.centred(25),FV.lean(25),{...X.pullup.criteria.find(c=>c.id==='tempo'),w:20}]};
X.stepup.front={view:'square-on, box and whole body in shot',signal:f=>f.hipYF,enter:15,minRange:25,ecc:'up',show:f=>`Hip tilt ${r0(f.hipTilt*100)}%`,
  criteria:[{...FV.knees(35),label:'Working knee tracks over the foot'},{...FV.hips(35),label:'Hips level (glute medius control)'},FV.lean(15),{...X.stepup.criteria.find(c=>c.id==='lower'),w:15}]};
X.pulldown.front={view:'square-on, facing the phone, bar and body in shot',signal:f=>f.wrUp,enter:20,minRange:50,ecc:'up',show:f=>`Tilt ${r0(f.shTilt*100)}%`,
  criteria:[{...FV.bar(30),label:'Bar level, pulling evenly'},FV.shoulders(30),FV.lean(25),{...X.pulldown.criteria.find(c=>c.id==='tempo'),w:15}]};
X.wallball.front={view:'square-on, facing the wall target behind the phone',signal:f=>f.hipH,enter:15,minRange:25,ecc:'down',show:f=>`Shift ${r0(f.shift*100)}%`,
  criteria:[FV.shift(30),FV.knees(30),FV.hips(15),FV.lean(15),{...X.wallball.criteria.find(c=>c.id==='rhythm'),w:10}]};

// ───────────── Card pictures (drawn by anatomy.js) ─────────────
// p = pose (see the top of anatomy.js), t = muscles shown in red, e = equipment, m = "muscles worked" text.
// Muscles available: quads, hamstrings, glutes, calves, chest, back, abs, delts, biceps, triceps, forearms (front view adds traps).
const PL={type:'plate',r:11.5}, DB={type:'db',r:6};
const A={
 squat:{p:{lean:42,thigh:88,shin:-28,foot:92,upper:-25,fore:150},t:['quads','glutes'],e:[{...PL,at:'sh',off:[-1.5,-2],op:.78}],m:'Quads · glutes'},
 dbgoblet:{p:{lean:22,thigh:90,shin:-30,foot:92,upper:28,fore:165},t:['quads','glutes'],e:[{type:'dbv',at:'hd',off:[2.5,1],len:8}],m:'Quads · glutes'},
 legext:{p:{lean:-6,thigh:90,shin:0,foot:92,upper:18,fore:60},t:['quads'],e:[{type:'rect',at:'hip',x:-9,y:5.5,w:28,h:4,layer:'back'},{type:'rect',at:'hip',x:-13,y:-30,w:4.5,h:36,rot:-10,layer:'back'},{type:'leg',at:'hip',off:[5,9.5],layer:'back'},{type:'db',at:'an',off:[3.2,-4.5],r:2.8}],m:'Quads'},
 lunge:{p:{lean:3,thigh:82,shin:-6,foot:90,thigh2:-24,shin2:-88,foot2:40,upper:0,fore:0},t:['quads','glutes'],e:[{...DB,at:'hd',off:[0,2]}],m:'Quads · glutes'},
 stepup:{p:{lean:12,thigh:72,shin:-12,foot:90,thigh2:-6,shin2:-8,foot2:90,upper:4,fore:0},t:['quads','glutes'],e:[{type:'box',at:'an',off:[0,2.4],x:-6,w:24,layer:'back'}],m:'Quads · glutes'},
 deadlift:{p:{lean:60,thigh:70,shin:-8,foot:92,upper:-2,fore:0},t:['glutes','hamstrings','back'],e:[{...PL,at:'hd',op:.82}],m:'Glutes · hamstrings · back'},
 dbrdl:{p:{lean:58,thigh:32,shin:-4,foot:92,upper:-16,fore:-14},t:['hamstrings','glutes'],e:[{...DB,at:'hd',off:[0,2]}],m:'Hamstrings · glutes'},
 legcurl:{p:{lean:90,thigh:-92,shin:-170,foot:-100,upper:30,fore:80,floor:24},t:['hamstrings'],e:[{type:'rect',at:'hip',x:-26,y:5.5,w:55,h:4,layer:'back'},{type:'leg',at:'hip',off:[-10,9.5],layer:'back'},{type:'leg',at:'hip',off:[18,9.5],layer:'back'},{type:'db',at:'an',off:[2.5,1],r:2.8}],m:'Hamstrings'},
 hipthrust:{p:{lean:-86,thigh:92,shin:-4,foot:90,upper:112,fore:62,hand:60},t:['glutes','hamstrings'],e:[{type:'rect',at:'sh',x:-12,y:6,w:16,h:3.5,layer:'back'},{type:'leg',at:'sh',off:[-4,9.5],layer:'back'},{...PL,at:'hip',off:[0,-6],op:.8}],m:'Glutes · hamstrings'},
 kbswing:{p:{lean:-2,thigh:0,shin:0,foot:90,upper:88,fore:92},t:['glutes','hamstrings'],e:[{type:'kb',at:'hd',off:[2,3],r:5.6}],m:'Glutes · hamstrings'},
 bench:{p:{lean:-90,thigh:78,shin:-8,foot:100,upper:180,fore:180},t:['chest','triceps','delts'],e:[{...PL,at:'hd',op:.85},{type:'rect',at:'hip',x:-34,y:7.5,w:40,h:3.4,layer:'back'},{type:'leg',at:'hip',off:[-28,10.9],layer:'back'},{type:'leg',at:'hip',off:[1,10.9],layer:'back'}],m:'Chest · triceps · front delts'},
 dbbench:{p:{lean:-90,thigh:78,shin:-8,foot:100,upper:170,fore:175},t:['chest','triceps','delts'],e:[{...DB,at:'hd',r:6.4},{type:'rect',at:'hip',x:-34,y:7.5,w:40,h:3.4,layer:'back'},{type:'leg',at:'hip',off:[-28,10.9],layer:'back'},{type:'leg',at:'hip',off:[1,10.9],layer:'back'}],m:'Chest · triceps · front delts'},
 inclinebench:{p:{lean:-58,thigh:82,shin:-6,foot:96,upper:178,fore:180},t:['chest','delts','triceps'],e:[{...PL,at:'hd',op:.85},{type:'rect',at:'hip',x:-6,y:5.5,w:4.5,h:34,rot:122,layer:'back'},{type:'rect',at:'hip',x:-6,y:6,w:18,h:3.6,layer:'back'},{type:'leg',at:'hip',off:[3,9.6],layer:'back'}],m:'Upper chest · front delts · triceps'},
 pushup:{p:{lean:72.5,thigh:-72.5,shin:-72.5,foot:-12,upper:2,fore:0,hand:90,flatHand:true},t:['chest','triceps','abs'],e:[],m:'Chest · triceps · core'},
 row:{p:{lean:70,thigh:28,shin:-10,foot:92,upper:-62,fore:-6},t:['back','biceps'],e:[{...PL,at:'hd',op:.82}],m:'Lats · upper back · biceps'},
 cablerow:{p:{lean:-4,thigh:84,shin:96,foot:178,upper:-38,fore:86,floor:9},t:['back','biceps'],e:[{type:'line',from:{at:'hd'},to:{at:'an',off:[10,-6]},w:.6},{type:'rect',at:'hip',x:-10,y:4.5,w:22,h:4.5,layer:'back'},{type:'leg',at:'hip',off:[1,9],layer:'back'},{type:'rect',at:'an',x:2,y:-8,w:3,h:12,layer:'back'},{type:'bar',at:'hd',r:1.6}],m:'Lats · mid-back · biceps'},
 pulldown:{p:{lean:-12,thigh:88,shin:-4,foot:92,upper:8,fore:163,floor:28},t:['back','biceps'],e:[{type:'line',from:{at:'hd'},to:{at:'hd',off:[0,-30]},w:.6},{type:'bar',at:'hd',r:1.7},{type:'rect',at:'hip',x:-9,y:5,w:22,h:4,layer:'back'},{type:'leg',at:'hip',off:[2,9],layer:'back'},{type:'rect',at:'kn',x:-6,y:-9,w:12,h:4,layer:'front'}],m:'Lats · biceps'},
 pullup:{p:{lean:-6,thigh:12,shin:-14,foot:40,upper:166,fore:176,air:10},t:['back','biceps'],e:[{type:'bar',at:'hd',off:[0,-1],r:1.9},{type:'line',from:{at:'hd',off:[-30,-1]},to:{at:'hd',off:[30,-1]},w:.9,color:'#8a939b',layer:'back'}],m:'Lats · biceps · upper back'},
 press:{p:{lean:-3,thigh:0,shin:0,foot:90,upper:170,fore:184},t:['delts','triceps'],e:[{...PL,at:'hd',op:.85}],m:'Shoulders · triceps'},
 dbpress:{p:{lean:-2,thigh:0,shin:0,foot:90,upper:166,fore:184},t:['delts','triceps'],e:[{...DB,at:'hd',r:6.4}],m:'Shoulders · triceps'},
 lateral:{front:true,abd:85,t:['delts','traps'],m:'Side delts · traps'},
 facepull:{p:{lean:-8,thigh:0,shin:0,foot:90,upper:-95,fore:178},t:['delts','back'],e:[{type:'post',x:34,top:-42,py:-30},{type:'line',from:{at:'hd'},to:[34,-30],w:.6}],m:'Rear delts · upper back'},
 curl:{p:{lean:0,thigh:0,shin:0,foot:90,upper:2,fore:140},t:['biceps','forearms'],e:[{...DB,at:'hd',r:6}],m:'Biceps · forearms'},
 pushdown:{p:{lean:10,thigh:0,shin:0,foot:90,upper:4,fore:30},t:['triceps'],e:[{type:'post',x:18,top:-46,py:-43},{type:'line',from:{at:'hd'},to:[18,-43],w:.6},{type:'bar',at:'hd',r:1.5}],m:'Triceps'},
 frenchpress:{p:{lean:-4,thigh:0,shin:0,foot:90,upper:172,fore:-28,headTilt:8},t:['triceps'],e:[{type:'dbv',at:'hd',off:[-1,1],len:8,rot:-28}],m:'Triceps (long head)'},
 cableohext:{p:{lean:24,thigh:16,shin:-6,foot:92,thigh2:-22,shin2:-12,foot2:90,upper:150,fore:168},t:['triceps'],e:[{type:'post',x:-34,top:-38,py:-26},{type:'line',from:{at:'hd'},to:[-34,-26],w:.6}],m:'Triceps (long head)'},
 situp:{p:{lean:-42,thigh:136,shin:12,foot:90,upper:100,fore:96},t:['abs'],e:[],m:'Abs · hip flexors'},
 burpee:{p:{lean:2,thigh:10,shin:-16,foot:70,upper:174,fore:182,air:9},t:['quads','glutes','chest'],e:[],m:'Full body · conditioning'},
 c2fburpee:{p:{lean:90,thigh:-90,shin:-90,foot:-8,upper:-140,fore:-8,hand:90,flatHand:true,floor:7.4},t:['chest','triceps','quads'],e:[],m:'Full body · conditioning'},
 skierg:{p:{lean:48,thigh:24,shin:-12,foot:92,upper:12,fore:4},t:['back','triceps','abs'],e:[{type:'post',x:44,top:-50,py:-46},{type:'line',from:{at:'hd'},to:[44,-46],w:.6}],m:'Lats · triceps · core'},
 sledpush:{p:{lean:62,thigh:-34,shin:-44,foot:60,thigh2:62,shin2:-18,foot2:92,upper:80,fore:84},t:['quads','glutes','calves'],e:[{type:'sled',at:'hd'}],m:'Quads · glutes · calves'},
 sledpull:{p:{lean:-18,thigh:62,shin:-22,foot:92,upper:78,fore:86},t:['back','biceps','hamstrings'],e:[{type:'line',from:{at:'hd'},to:[56,22],w:.6,color:'#8a6a3a'}],m:'Back · biceps · hamstrings'},
 bbj:{p:{lean:34,thigh:74,shin:-38,foot:60,upper:62,fore:72,air:8},t:['quads','glutes','calves'],e:[],m:'Quads · glutes · conditioning'},
 rowerg:{p:{lean:-26,thigh:90,shin:94,foot:176,upper:-48,fore:82,floor:14},t:['quads','back','biceps'],e:[{type:'rail',x1:-12,x2:54,h:8},{type:'rect',at:'hip',x:-6,y:5,w:12,h:3,layer:'back'},{type:'flywheel',at:'an',off:[10,-2],r:7,layer:'back'},{type:'line',from:{at:'hd'},to:{at:'an',off:[10,-2]},w:.6}],m:'Legs · back · biceps'},
 farmers:{p:{lean:0,thigh:18,shin:-4,foot:90,thigh2:-14,shin2:-22,foot2:90,upper:0,fore:0},t:['forearms','back','abs'],e:[{type:'kb',at:'hd',off:[0,5.5],r:5.6}],m:'Grip · traps · core'},
 sandbaglunge:{p:{lean:5,thigh:82,shin:-6,foot:90,thigh2:-24,shin2:-88,foot2:40,upper:-30,fore:160},t:['quads','glutes'],e:[{type:'sandbag',at:'sh',off:[-2,-2.5],w:18,h:8,rot:-8}],m:'Quads · glutes'},
 wallball:{p:{lean:24,thigh:90,shin:-28,foot:92,upper:30,fore:162},t:['quads','glutes','delts'],e:[{type:'ball',at:'hd',off:[4,-2],r:7}],m:'Quads · glutes · shoulders'}
};
for(const k in A)if(X[k])X[k].anatomy=A[k];
})();
