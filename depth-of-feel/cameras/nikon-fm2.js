// Nikon FM2 (1982). All mechanical, with three small lights for the meter.
(()=>{const{T}=KIT,F=FILMCAM,W=1424,H=720,m='blk';
CAMERAS.register({extends:'film-slr',id:'nikon-fm2',brand:'Nikon',model:'FM2',year:1982,
 about:'A mechanical 35 mm camera from 1982 with a top speed of 1/4000. The battery only runs the light meter, so the camera works without one.',
 real:'Speeds, the meter and its lights follow Nikon’s FM2 manual. Real lens rings and film have more variety than the simulator shows.',
 sensor:{w:36,h:24,crop:1,px:[3600,2400],mp:8.6},shutters:F.shutters(1,4000),isos:F.isos(12,6400),sync:1/200,aid:'both',meterWake:true,
 meters:[['center','Center-weighted','Gives 60% of its attention to the 12 mm circle in the middle.']],
 meterArt:()=>lights()+plate(18,430,170,140)+vt(103,518,secName(S.sec).replace('1/','').replace('″',''),{s:56})+plate(VW()/2-70,8,140,62)+vt(VW()/2,54,S.N,{s:46}),
 lenses:[F.lens('50','Nikkor 50 mm f/1.4',50,1.4,16,.45,'The usual lens. Sees about what your eye notices.'),F.lens('35','Nikkor 35 mm f/2',35,2,22,.3,'A little wider. For streets and people in their surroundings.'),F.lens('24','Nikkor 24 mm f/2.8',24,2.8,22,.3,'Wide. Makes near things big and far things small.'),F.lens('105','Nikkor 105 mm f/2.5',105,2.5,22,1,'A famous portrait lens.')],
 dialShort:['Shutter dial','Aperture ring'],
 body:{start:'top',defs:KIT.defs,views:{
 top:{name:'Top',w:W,h:H,art:F.plateTop(W,H,m,{y:250,lx:690})+F.prismTop(690,400,232,330,m)+T(690,330,40,'Nikon','middle','#eee',700)+KIT.shoe(690,470,130)+T(300,330,24,'FM2','middle','#eee',700)+F.counter(1150,620),
  ctl:[...F.lensTop(690,392),['rewind','zone',210,440,124,124,F.rewind(0,0,58,m)],['main','knob',990,430,116,{size:18,at:.78}],['isod','band',990,596,104,40,{size:20,gap:54,fill:'#0a0a0a',ink:'#fff'}],['wind','crank',1236,440,130,17,{ang:40}],['shutter','shut',1150,330,34],['multi','btn',1316,330,18]]},
 front:{name:'Front',w:W,h:960,art:F.slrFront(W,960,{metal:m,px:690,pw:430,name:'Nikon',R:280,ly:520,extra:T(330,290,38,'FM2','middle','#eee',700)}),
  ctl:[['shutter','shut',250,196,30],['pv','btn',392,470,26],['timer','sw',360,610,26,[[90,''],[180,'']],{len:60,arm:'url(#chr)'}],['lensrel','btn',1030,560,30]]},
 rear:{name:'Back',w:W,h:960,art:F.slrBack(W,960,{metal:m,px:734,pw:430}),ctl:[['wind','crank',240,206,110,15,{ang:180}],['rewind','zone',1210,190,110,50,'<rect x="-46" y="-26" width="92" height="52" rx="8" fill="url(#chr)" stroke="#111" stroke-width="3"/>']]}}},
 act:{multi:{do:()=>say('Multiple exposure isn’t simulated. On the real camera, hold this lever while you wind and the shutter is cocked but the film stays where it is.')}},
 words:{main:'shutter dial',meterSay:'until only the red <b>o</b> is lit',meterHow:'The three lights are at the right of the viewfinder. + means too much light, − too little, and o is right.',meterWhy:'The three lights at the right of the viewfinder stay on for about 30 seconds.'},
 path:{iso:{knob:'isod',name:'film speed ring'}},
 help:{main:['Shutter speed dial','From 1 second to 1/4000, and B. The slower side of the scale needs a tripod.','1/4000 lets you use a wide aperture even in sun.'],isod:['Film speed ring','Lift the edge of the shutter dial and turn it until your film’s speed shows in the window.','Set it as soon as you load a roll.'],
 multi:['Multiple-exposure lever','Lets you wind the shutter without moving the film, to put two pictures on one frame.','For double exposures on purpose.'],timer:['Self-timer lever','Push it down toward the lens, then press the shutter button. About 10 seconds.','It also lifts the mirror early, for sharper tripod shots.'],wind:['Film advance lever','Winds the film and the shutter. Pulled out a little it also unlocks the shutter button.','Push it flat against the camera to lock everything in your bag.']}})})();
