// What you look through. Glass viewfinders with focusing aids, rangefinder windows, a waist-level screen, and electronic viewfinders.
// A camera chooses with finder ('evf', 'rf', 'wl', or nothing for a glass SLR viewfinder) and aid ('split', 'micro', 'both', 'patch').
const evf=()=>C.finder==='evf'&&S.power,liveNow=()=>S.lv||evf(),mirrored=()=>C.finder==='wl'&&!S.prism;
// frame width of the drawing over the picture; its height is always 1000
const VW=()=>Math.abs(C.sensor.w/C.sensor.h-1.51)<.03?1510:Math.round(1000*C.sensor.w/C.sensor.h);
const aidAt=()=>C.aidAt||[.5,.5];
// how far apart the two halves of the focusing aid are, as a part of the picture's width. 0 is in focus
function aidShift(d=Optics.at(...aidAt()).d){const def=1/S.fd-1/Math.max(.1,d);return clamp(C.aid==='patch'?.16*def:60*(S.fl/1000)**2*def*36/C.sensor.w,-.07,.07)}
const inFocus=()=>Math.abs(aidShift())<.0021||S.fd>150&&Optics.at(...aidAt()).d>60;
function drawAid(){const c=$('aid'),show=C.aid&&S.mf&&S.power&&S.screen==='off'&&!S.lv;c.hidden=!show;if(!show)return;const g=$('gl'),G=g.width,H=g.height,R=C.aid==='patch'?.052:C.aid==='split'?.062:.085,r0=C.aid==='both'?.05:0,[u,v]=aidAt();const w=c.width=Math.round(R*2*G),x=c.getContext('2d'),h=c.height=C.aid==='patch'?Math.round(w*.62):w;Object.assign(c.style,{width:R*200+'%',left:u*100+'%',top:v*100+'%'});
 const s=aidShift()*G,ox=u*G-w/2,oy=v*H-h/2,put=(dx,a=1)=>{x.globalAlpha=a;x.drawImage(g,ox-dx,oy,w,h,0,0,w,h);x.globalAlpha=1};
 if(C.aid==='patch'){put(0);x.fillStyle='#fff';x.globalAlpha=.14;x.fillRect(0,0,w,h);put(s,.5);x.strokeStyle='#fff5';x.strokeRect(.5,.5,w-1,h-1);return}
 x.save();x.beginPath();x.arc(w/2,h/2,w/2-1,0,7);x.clip();put(0);
 if(C.aid!=='split'){const n=Math.max(4,Math.round(G/200)),k=Math.min(1,Math.abs(s)/(G*.008));if(k>.05)for(let j=0;j<h;j+=n)for(let i=0;i<w;i+=n){const q=((i*7+j*13)/n|0)%4;x.drawImage(g,ox+i+[1,-1,0,0][q]*k*n*2.4,oy+j+[0,0,1,-1][q]*k*n*2.4,n,n,i,j,n,n)}}
 if(C.aid!=='micro'){const r=C.aid==='both'?r0*G:w/2-1;x.beginPath();x.arc(w/2,h/2,r,0,7);x.clip();x.save();x.beginPath();x.rect(0,0,w,h/2);x.clip();put(s/1);x.restore();x.save();x.beginPath();x.rect(0,h/2,w,h/2);x.clip();put(-s/1);x.restore();x.strokeStyle='#0006';x.beginPath();x.moveTo(0,h/2);x.lineTo(w,h/2);x.arc(w/2,h/2,r,0,7);x.stroke()}
 x.restore();x.strokeStyle='#0005';x.beginPath();x.arc(w/2,h/2,w/2-1,0,7);x.stroke()}
// rangefinder: the lines that show what each lens takes in
function frameLines(){const sets=C.rf.pairs,cur=S.peek||sets.find(p=>p.includes(lens().f[0]))||sets[0],V=VW();return cur.map(f=>{const k=C.rf.fl/f,w=V*k,h=1000*k,x=(V-w)/2,y=(1000-h)/2,c=Math.min(w,h)*.16;return`<path d="M${x} ${y+c}V${y}H${x+c}M${x+w-c} ${y}H${x+w}V${y+c}M${x+w} ${y+h-c}V${y+h}H${x+w-c}M${x+c} ${y+h}H${x}V${y+h-c}" fill="none" stroke="#fff" stroke-width="7" opacity="${f===lens().f[0]?.95:.6}"/>`}).join('')}
// ---- meters. Each returns drawing for the overlay, on a frame VW() wide and 1000 high
// off: how many stops brighter than the meter suggests
const meterLive=()=>S.power&&!(C.meterSwitch&&!S.meterOn)&&!(C.meterWake&&!S.half&&performance.now()-(S.awake||-1e9)>30000);
const plate=(x,y,w,h)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="8" fill="#0b0b0b" opacity=".82"/>`,vt=(x,y,t,o={})=>`<text x="${x}" y="${y}" font-size="${o.s||40}" font-weight="600" text-anchor="${o.a||'middle'}" fill="${o.f||'#eee'}" ${o.o?`opacity="${o.o}"`:''}>${t}</text>`;
const needle=(o={})=>{const x=o.x??VW()-70,on=meterLive(),off=on?clamp(expo().off,-3,3):-3.6,y=500-off*70;return plate(x-46,215,92,570)+vt(x,265,'+',{s:52})+vt(x,775,'−',{s:58})+`<path d="M${x-30} 470H${x+30}V530H${x-30}Z" fill="none" stroke="#bbb" stroke-width="5"/><path d="M${x-40} ${y}H${x+40}" stroke="#ff8a2a" stroke-width="9"/>`};
// three lights: + over, o correct, − under. Two lit means in between
const lights=()=>{const x=VW()-62,on=meterLive(),v=expo().off,a=[v>.2,Math.abs(v)<1,v<-.2];if(Math.abs(v)<=.2){a[0]=a[2]=false}return plate(x-40,340,80,320)+['+','o','−'].map((t,i)=>vt(x,420+i*100,t,{s:70,f:on&&a[i]?'#ff3b30':'#4a2320'})).join('')};
// Leica: two arrows, equally bright when right
const arrows=()=>{const m=VW()/2,on=meterLive(),v=expo().off,l=on&&v<.45,r=on&&v>-.45,b=(k,x)=>k?(Math.abs(v)>=.45||Math.abs(v)<.2?1:x?.45:1):.12;return plate(m-90,905,180,78)+`<path d="M${m-60} 925l44 20-44 20z" fill="#ff3b30" opacity="${b(l,v>.2)}"/><path d="M${m+60} 925l-44 20 44 20z" fill="#ff3b30" opacity="${b(r,v<-.2)}"/>`};
