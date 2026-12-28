// What film cameras have in common: rolls of film, dials without electronics, and pieces for drawing them.
const FILMCAM=(()=>{const{T}=KIT;
// id, name, speed, look, advice. con, sat, grain and lift shape the picture; K is the light the film is balanced for;
// lat is how much overexposure the lab can rescue (0 none, 1 all)
const STOCK={
 color200:['color200','Color negative 200',200,{con:.2,sat:1.12,grain:.042,K:5500,lat:.7},'Fine grain and gentle colors, for daylight.'],
 color400:['color400','Color negative 400',400,{con:.2,sat:1.08,grain:.058,K:5500,lat:.7},'A good all-round film. It forgives a little too much light.'],
 slide100:['slide100','Slide 100',100,{con:.36,sat:1.3,grain:.03,K:5500,lat:0},'Strong color and very fine grain. It forgives nothing, so meter with care.'],
 bw400:['bw400','Black and white 400',400,{con:.28,sat:0,bw:1,grain:.07,K:5500,lat:.6},'Classic grain, and it copes with most light.'],
 bw1600:['bw1600','Black and white 1600',1600,{con:.38,sat:0,bw:1,grain:.125,K:5500,lat:.4},'For the dark. Grainy, and that is part of its charm.']};
const roll=(o={})=>({length:36,start:1,wind:true,stocks:['color200','color400','slide100','bw400','bw1600'].map(k=>STOCK[k]),...o});
const ASA=[6,12,25,50,100,200,400,800,1600,3200,6400],THIRD=[6,8,10,12,16,20,25,32,40,50,64,80,100,125,160,200,250,320,400,500,640,800,1000,1250,1600,2000,2500,3200,4000,5000,6400];
const isos=(lo,hi)=>THIRD.filter(v=>v>=lo&&v<=hi).map(v=>[v,''+v]);
// shutter dials: whole steps, with B first
const shutters=(slow,fast)=>[[30,'B'],...[1,2,4,8,15,30,60,125,250,500,1000,2000,4000].filter(d=>d>=slow&&d<=fast).map(d=>[1/d,d===1?'1″':'1/'+d])];
// aperture rings: whole stops, and a click or two between them
const RING=[1.4,1.8,2,2.5,2.8,3.5,4,5,5.6,7.1,8,10,11,14,16,20,22,29,32],FULL=[1.4,2,2.8,4,5.6,8,11,16,22,32];
const stops=(f,min)=>[...new Set([f,...RING.filter(v=>v>f*1.05&&v<=min)])];
const lens=(id,name,mm,f,min,mfd,text)=>({id,name,f:[mm,mm],n:[[mm,f]],min,mfd,def:mm,stops:stops(f,min),text});
const DIST=[.3,.4,.45,.5,.6,.7,.8,.9,1,1.2,1.5,2,3,5,10,400];
// the parts you turn. opts lists what is written on them, at says which one is at the mark
const lcdName=t=>t.replace('1/','').replace('″','');
const knobs=(o={})=>({
 main:{set:'sec',opts:()=>[...C.shutters.map(s=>[s[0],lcdName(s[1])]),...(C.dialAuto?[['auto',C.dialAuto]]:[])],at:()=>S.dialA?C.shutters.length:near(C.shutters.map(s=>s[0]),S.sec),pick:v=>{if(v==='auto')S.dialA=true;else{S.dialA=false;S.sec=+v}ringMode()},turn:d=>SET[C.dialAuto?'spd':'sec'].turn(d),name:()=>'Shutter dial: '+(S.dialA?C.dialAuto:secName(S.sec)),tip:()=>secName(S.sec)==='B'&&!S.dialA?'The shutter stays open while you hold the button. Here it holds for 30 seconds.':''},
 sub:{set:'N',opts:()=>[...stopsFor().map(n=>[n,FULL.includes(n)||n===stopsFor()[0]?''+n:'·']),...(C.ringAuto?[['A','A']]:[])],at:()=>S.ringA?stopsFor().length:near(stopsFor(),S.N),pick:v=>{if(v==='A')S.ringA=true;else{S.ringA=false;S.N=+v}ringMode()},turn:d=>SET[C.ringAuto?'ring':'N'].turn(d),name:()=>'Aperture ring: '+(S.ringA?'A':'f/'+S.N)},
 focus:{set:'fd',opts:()=>DIST.filter(d=>d>=lens_().mfd*.99).map(d=>[d,d>99?'∞':''+d]),at:()=>near(DIST.filter(d=>d>=lens_().mfd*.99),S.fd),pos(){const l=DIST.filter(d=>d>=lens_().mfd*.99).map(d=>d>99?0:1/d),v=S.fd>99?0:1/S.fd;let i=0;while(i<l.length-2&&l[i+1]>v)i++;return clamp(i+(l[i]-v)/(l[i]-l[i+1]),0,l.length-1)},pick:v=>{S.fd=+v},turn:d=>SET.fd.turn(d),name:()=>'Focus: '+SET.fd.get()},
 isod:{set:'iso',opts:()=>C.isos.map(([v])=>[v,ASA.includes(v)?''+v:'·']),at:()=>near(C.isos.map(i=>i[0]),S.iso),pick:v=>{S.iso=+v},turn:d=>SET.iso.turn(d),name:()=>'Film speed: '+isoName(S.iso),tip:()=>filmInfo().iso===S.iso?'It matches the film.':'The film in the camera is ISO '+filmInfo().iso+'.'},...o});
const lens_=()=>C.lenses.find(l=>l.id===S.lens);
// the row of numbers under the picture. On a real one most of this is on the dials, not in the viewfinder
const bar=()=>`<span style="opacity:.6">Dials:</span><span>${S.dialA?C.dialAuto:secName(S.sec)}</span><span>${S.ringA?'A':'f/'+S.N}</span><span class="${S.iso!==filmInfo().iso?'bl':''}">ISO ${isoName(S.iso)}</span><span style="opacity:.6">${filmInfo().name}</span><span class="${S.wound?'':'dim'}">${S.wound?'frame '+S.frame:'not wound'}</span>`;
// ---- drawing. metal: 'chr' for chrome tops, 'blk' for black ones
const ink=m=>m==='chr'?'#1b1b1a':'#e9e9e6';
// the lens from above: focus scale and aperture ring. y is its front edge
const lensTop=(x,w=380,o={})=>{const f=o.fill||'#141415';return[['focus','band',x,o.y||74,w,92,{grip:44,size:24,gap:62,fill:f,ink:o.finkk||'#e7c34a'}],['sub','band',x,(o.y||74)+(o.gap||86),w*(o.r||.94),62,{size:27,gap:o.agap||30,fill:f,ink:'#f0f0ec',grip:-14}]]};
const plateTop=(w,h,m,o={})=>{const y=o.y||236,x0=60,x1=w-60;return`${o.lx?`<rect x="${o.lx-(o.lw||172)}" y="100" width="${(o.lw||172)*2}" height="${y-96}" rx="8" fill="#202123" stroke="#0a0a0a" stroke-width="2"/>`:''}<path d="M${x0+20} ${y}H${x1-20}Q${x1} ${y} ${x1} ${y+30}V${h-70}Q${x1} ${h-34} ${x1-40} ${h-34}H${x0+40}Q${x0} ${h-34} ${x0} ${h-70}V${y+30}Q${x0} ${y} ${x0+20} ${y}Z" fill="url(#${m})" stroke="#111" stroke-width="3"/><path d="M${x0+6} ${h-74}H${x1-6}" stroke="#0003" stroke-width="3"/>`};
const prismTop=(x,w,y,h,m)=>`<path d="M${x-w/2+18} ${y}H${x+w/2-18}L${x+w/2} ${y+h*.62}L${x+w*.3} ${y+h}H${x-w*.3}L${x-w/2} ${y+h*.62}Z" fill="url(#${m})" stroke="#0a0a0a" stroke-width="3"/>`;
const rewind=(x,y,r=52,m='chr')=>`<circle cx="${x}" cy="${y}" r="${r}" fill="url(#${m})" stroke="#111" stroke-width="3"/><circle cx="${x}" cy="${y}" r="${r*.72}" fill="url(#knl)" opacity=".5"/><path d="M${x-r*.7} ${y-9}h${r*1.4}q8 9 0 18h${-r*1.4}q-8-9 0-18z" fill="url(#chr)" stroke="#222" stroke-width="2"/><circle cx="${x+r*.6}" cy="${y}" r="8" fill="#222"/>`;
const counter=(x,y,m)=>`<circle cx="${x}" cy="${y}" r="19" fill="#0b0b0b" stroke="#777" stroke-width="3"/><text class="fcount" x="${x}" y="${y+8}" font-size="22" font-weight="700" text-anchor="middle" fill="#f2f2ee"></text>`;
// front and back of a 35 mm SLR. px: middle of the prism and the lens
const slrFront=(w,h,o)=>{const m=o.metal,x=o.px,ty=o.ty||212;return`<path d="M70 ${ty+20}Q72 ${ty} 96 ${ty}H${x-o.pw/2-6}L${x-o.pw*.36} ${o.py||88}Q${x-o.pw*.33} ${(o.py||88)-14} ${x-o.pw*.27} ${(o.py||88)-14}H${x+o.pw*.27}Q${x+o.pw*.33} ${(o.py||88)-14} ${x+o.pw*.36} ${o.py||88}L${x+o.pw/2+6} ${ty}H${w-96}Q${w-72} ${ty} ${w-70} ${ty+20}V${ty+110}H70Z" fill="url(#${m})" stroke="#111" stroke-width="3"/><path d="M64 ${ty+104}H${w-64}V${h-90}H64Z" fill="url(#lea)" stroke="#0a0a0a" stroke-width="2"/><path d="M70 ${h-92}H${w-70}V${h-58}Q${w-72} ${h-36} ${w-104} ${h-36}H104Q72 ${h-36} 70 ${h-58}Z" fill="url(#${m})" stroke="#111" stroke-width="3"/>${T(x,(o.py||88)+(o.ny||58),o.ns||46,o.name,'middle',ink(m),700)}${o.extra||''}${KIT.glass(x,o.ly||ty+300,o.R||268,{outer:'#17181a',edge:'#4b4c4e',size:20})}`};
const slrBack=(w,h,o)=>{const m=o.metal,x=o.px,ty=o.ty||212;return`<path d="M70 ${ty+20}Q72 ${ty} 96 ${ty}H${x-o.pw/2-6}L${x-o.pw*.36} ${o.py||100}Q${x-o.pw*.33} ${(o.py||100)-14} ${x-o.pw*.27} ${(o.py||100)-14}H${x+o.pw*.27}Q${x+o.pw*.33} ${(o.py||100)-14} ${x+o.pw*.36} ${o.py||100}L${x+o.pw/2+6} ${ty}H${w-96}Q${w-72} ${ty} ${w-70} ${ty+20}V${ty+96}H70Z" fill="url(#${m})" stroke="#111" stroke-width="3"/><path d="M64 ${ty+92}H${w-64}V${h-92}H64Z" fill="url(#lea)" stroke="#0a0a0a" stroke-width="2"/><path d="M${w*.17} ${ty+92}V${h-92}M${w*.86} ${ty+92}V${h-92}" stroke="#000" stroke-width="4"/><path d="M70 ${h-94}H${w-70}V${h-58}Q${w-72} ${h-36} ${w-104} ${h-36}H104Q72 ${h-36} 70 ${h-58}Z" fill="url(#${m})" stroke="#111" stroke-width="3"/>${KIT.eyepiece(x,(o.ey||ty-30),o.ew||200,120,16)}${o.memo===false?'':`<rect x="${w*.42}" y="${ty+230}" width="${w*.2}" height="${w*.17}" rx="6" fill="#111213" stroke="#5b5c5e" stroke-width="4"/>${T(w*.52,ty+230+w*.1,20,'film box lid here','middle','#77787a',500)}`}${o.extra||''}`};
const help={shutter:['Shutter button','Takes the photo. The camera has to be wound first.','Squeeze it slowly, and breathe out as you press.'],
 main:['Shutter speed dial','Sets how long the shutter stays open.','Use 1/500 for things that move and 1/125 for most other things. Below 1/60, watch your hands.'],
 sub:['Aperture ring','Sets the size of the opening in the lens. Small numbers are big openings.','A small number blurs the background. A large one keeps near and far sharp.'],
 focus:['Focus ring','Focuses the lens. Nothing on this camera focuses for you.','Turn it while you look at the middle of the viewfinder.'],
 isod:['Film speed dial','Tells the light meter how sensitive your film is. It doesn’t change the film.','Set it as soon as you load a roll. Forgetting is the classic mistake.'],
 wind:['Film advance lever','Moves the next piece of film into place and gets the shutter ready.','Wind right after each photo, so you’re ready for the next.'],
 rewind:['Rewind crank','Winds the finished film back into its can. Pulling it up opens the back.','Never open the back before you’ve rewound, or light ruins the roll.'],
 pv:['Depth-of-field preview','Closes the lens to the aperture you’ve set, so that the viewfinder shows what will be sharp.','The view gets darker. That’s normal.'],
 timer:['Self-timer','Wind it, then press the shutter button to be in the photo yourself.','It also avoids shaking the camera on a tripod.'],
 lensrel:['Lens release','Press it and turn the lens to take it off.','Changing lenses in the middle of a roll is fine. The film is behind the shutter.'],
 shoe:['Accessory shoe','Holds a flash.','The camera has no flash of its own.']};
const TIMER={do:()=>{S.rel=S.rel==='timer'?'S':'timer';say(S.rel==='timer'?'Self-timer wound. Press the shutter button to start it.':'Self-timer off.')}};
CAMERAS.base('film-slr',{kind:'film',style:'film',mf:true,auto:false,aid:'both',scale:2,evMax:0,isoAuto:false,noShared:false,
 film:roll(),shutters:shutters(1,1000),isos:isos(12,6400),noise:()=>.05,flash:{gn:0,minSec:1/60},fps:{CH:1},timer:10,fmtN:n=>'f/'+n,
 modes:[['M','M','Manual']],modeText:{M:'You set the shutter speed and the aperture.'},scenes:[],release:[['S','▢','One photo for each press.'],['timer','⏲︎','Self-timer, about 10 seconds.']],
 meters:[['center','Center-weighted','Averages the picture, with more weight in the middle.']],centerMm:12,
 afModes:[['AF-S','You focus by hand.']],afAreas:[['Center','▫','The middle of the viewfinder.','single']],af:[[.5,.5,true]],
 wbs:[['Auto','A',0]],wbName:{},qualities:['Film'],qualShort:['Film'],sizes:[['35 mm','','24 × 36 mm']],pics:{Standard:['S',.2,1]},flashModes:[['fill','⚡︎','None.']],bkt:{shots:[0],steps:[1]},
 dials:{M:['sec','N']},combos:{},dialNames:['Shutter dial','Aperture ring'],dialShort:['Shutter dial','Aperture ring'],
 menus:[],infoKeys:[],menuKeys:{},fixed:{'f9  Reverse indicators':'−0+'},vfbar:bar,knobs:knobs(),
 act:{wind:{film:'wind'},timer:TIMER,rewind:{},shoe:{}},sws:{timer:()=>S.rel==='timer'?1:0},
 words:{main:'shutter dial',sub:'aperture ring',pv:['preview lever','beside the lens']},path:{high:null,grid:null},
 defaults:{mode:'M',sec:1/125,N:5.6,iso:400,rel:'S',meter:'center',afMode:'AF-S',afArea:'Center',wb:'Auto',wbK:5500,quality:'Film',size:'35 mm',pic:'Standard',lens:'50'},help});
return{STOCK,roll,isos,shutters,stops,lens,knobs,bar,ink,lensTop,plateTop,prismTop,rewind,counter,slrFront,slrBack,help,TIMER,lcdName}})();
