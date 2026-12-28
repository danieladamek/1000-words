// Pentax K1000 (1976). The plainest camera here: three settings and a needle.
(()=>{const{T}=KIT,F=FILMCAM,W=1430,H=740,m='chr';
CAMERAS.register({extends:'film-slr',id:'pentax-k1000',brand:'Pentax',model:'K1000',year:1976,
 about:'A mechanical 35 mm camera made from 1976 to 1997. It has a shutter dial, an aperture ring and a needle, and nothing else, which is why schools bought so many.',
 real:'Speeds and the meter follow published descriptions of the K1000. It has no self-timer, no preview and no meter switch.',
 sensor:{w:36,h:24,crop:1,px:[3600,2400],mp:8.6},shutters:F.shutters(1,1000),isos:F.isos(20,3200),sync:1/60,aid:'micro',meters:[['average','Averaging','Reads the whole picture equally. Bright skies fool it easily.']],meterArt:()=>needle({x:VW()-80}),release:[['S','▢','One photo for each press.']],
 lenses:[F.lens('50','SMC Pentax-M 50 mm f/2',50,2,22,.45,'The lens it was sold with. Sees about what your eye notices.'),F.lens('35','SMC Pentax-M 35 mm f/2',35,2,22,.3,'A little wider. For streets and people in their surroundings.'),F.lens('28','SMC Pentax-M 28 mm f/2.8',28,2.8,22,.3,'Wide. Makes near things big and far things small.'),F.lens('135','SMC Pentax-M 135 mm f/3.5',135,3.5,32,1.5,'For portraits and things you can’t walk up to.')],
 defaults:{meter:'average'},
 body:{start:'top',defs:KIT.defs,views:{
 top:{name:'Top',w:W,h:H,art:F.plateTop(W,H,m,{y:250,lx:694})+F.prismTop(694,410,232,336,m)+T(694,334,36,'PENTAX','middle','#1b1b1a',700)+KIT.shoe(694,476,130)+T(330,640,26,'K1000','middle','#1b1b1a',700)+F.counter(1170,640,m),
  ctl:[...F.lensTop(694,392),['rewind','zone',210,450,124,124,F.rewind(0,0,58,m)],['main','knob',1000,440,112,{size:19,at:.78}],['isod','band',1000,604,104,40,{size:20,gap:54,fill:'#0a0a0a',ink:'#fff'}],['wind','crank',1250,450,130,17,{ang:40}],['shutter','shut',1160,340,34]]},
 front:{name:'Front',w:W,h:970,art:F.slrFront(W,970,{metal:m,px:694,pw:436,name:'ASAHI PENTAX',ns:28,R:280,ly:524,extra:T(320,292,32,'K1000','middle','#1b1b1a',700)}),
  ctl:[['shutter','shut',250,196,30],['lensrel','btn',402,560,28]]},
 rear:{name:'Back',w:W,h:970,art:F.slrBack(W,970,{metal:m,px:736,pw:436,memo:false}),ctl:[['wind','crank',240,206,110,15,{ang:180}],['rewind','zone',1220,190,110,50,'<rect x="-46" y="-26" width="92" height="52" rx="8" fill="url(#chr)" stroke="#111" stroke-width="3"/>']]}}},
 words:{main:'shutter dial',meterSay:'until the needle is level in the middle of the gap',meterHow:'The needle is at the right of the viewfinder. Up is too much light, down is too little.'},
 path:{iso:{knob:'isod',name:'film speed ring'}},
 help:{main:['Shutter speed dial','From 1 second to 1/1000, and B.','Use 1/125 when you’re not sure.'],isod:['Film speed window','Lift the edge of the shutter dial and turn it until your film’s speed shows.','Set it as soon as you load a roll.'],wind:['Film advance lever','Winds the film and the shutter.','The meter never turns off, so keep the lens cap on when you put the camera away.']}})})();
