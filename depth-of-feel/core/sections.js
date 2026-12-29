// The parts of the page. One section shows at a time, chosen by the tabs at the top or by its #address, so old links keep working.
// Also: your photo in place of the viewfinder, and bringing things on the camera page into view.
const SECTIONS={practice:['camera','Camera'],lessons:['learn','Lessons'],guide:['learn','Photo guide'],projects:['learn','Projects'],match:['match','Match a photo'],recipes:['lookup','Starting settings'],controls:['lookup','Every control']};
let viewNow='practice',shotShown=false;const spot={},small=matchMedia('(max-width:900px)'),calm=matchMedia('(prefers-reduced-motion:reduce)');
const still=()=>({behavior:calm.matches?'auto':'smooth'});
// from: where a button on another section sent someone to the camera, so that the lesson card can offer the way back
function openView(id,{push=true,from=null,spotted=false}={}){if(!SECTIONS[id])id='practice';const was=viewNow;spot[was]=scrollY;viewNow=id;const[group]=SECTIONS[id];
 for(const s in SECTIONS)$(s).hidden=s!==id;document.querySelectorAll('.subnav').forEach(n=>n.hidden=n.dataset.group!==group);
 document.querySelectorAll('#tabs a').forEach(a=>a.dataset.tabFor===group?a.setAttribute('aria-current',group==='camera'||group==='match'?'page':'true'):a.removeAttribute('aria-current'));document.querySelectorAll('.subnav a').forEach(a=>a.hash==='#'+id?a.setAttribute('aria-current','page'):a.removeAttribute('aria-current'));
 if(id==='practice')wayBack(from);
 if(push&&was!==id)try{history.pushState(null,'','#'+id)}catch{}
 if(was!==id){const top=$('tabs').previousElementSibling.getBoundingClientRect().bottom+scrollY;scrollTo(0,spotted&&spot[id]!=null?spot[id]:Math.min(scrollY,top));poke()}locateSoon()}
function wayBack(from){const b=$('backto'),t=from&&from!=='lessons'&&SECTIONS[from];b.hash=t?from:'lessons';b.textContent=t?'Back to '+t[1]:'All lessons'}
const toCamera=()=>viewNow==='practice'?bring($('sim')):openView('practice',{from:viewNow});
// ---- your photo, in the place where you were aiming. Touching the camera again brings the viewfinder back
function showShot(v){v=!!v&&S.photos.length>0;if(v===shotShown)return;shotShown=v;$('shot').hidden=!v;$('sim').classList.toggle('photo',v);$('stageh').innerHTML=v?'Your photo <span>Change a setting or drag it to go on</span>':'Viewfinder <span>What the camera sees</span>'}
const STAYS=new Set(['photo','shot','developed','film','photos','note','deleted','format','focus','nofire','reading','match']);
on((e,x)=>{if(e==='photo'){if(!hidden(x)){showShot(true);bring($('stage'))}}else if(e==='developed'){showShot(true);bring(small.matches?$('after'):$('stage'),small.matches)}else if(shotShown&&!STAYS.has(e)&&!(e==='half'&&!x))showShot(false)});
// ---- bringing things into view. The free space is what the tabs, a phone's fixed picture and the step at the bottom leave over
// what is wanted at any time sits on the picture: developing, and the shutter button while the real one is out of sight
function paintOnPic(){const n=C.film?undeveloped().length:0,d=$('devpic'),f=$('full'),s=$('snap');d.hidden=!n;d.textContent=`Develop ${n} photo${n>1?'s':''}`;if(f){s.textContent=f.innerHTML.replace(/<br>/g,' ');s.className=f.className;s.hidden=!stuck()||inView(f)}}
const stuck=()=>getComputedStyle($('stage')).position==='sticky';
const free4=el=>[$('tabs').offsetHeight+(stuck()&&!$('stagebox').querySelector('#scene').contains(el)&&!$('stage').contains(el)&&el!==$('sim')&&(small.matches?$('sim'):$('stagebox')).contains(el)?$('stage').offsetHeight:0),innerHeight-($('mini').hidden?0:$('mini').offsetHeight)];
const inView=(el,part=.7)=>{const r=el.getBoundingClientRect(),[a,b]=free4(el);if(!r.height)return true;return Math.min(r.bottom,b)-Math.max(r.top,a)>=Math.min(r.height,b-a)*part};
function bring(el,always){if(viewNow!=='practice'||!always&&inView(el,el===$('sim')?.5:.7))return;const r=el.getBoundingClientRect(),[a,b]=free4(el),y=r.height>b-a-20?r.top-a-10:r.top-a-(b-a-r.height)/(always&&r.height<200?2:4);scrollBy({top:y,...still()})}
// a step can point at a control that is out of sight: offer the way there
const offstage=()=>viewNow!=='practice'?null:hints.map(hintEl).filter(e=>e&&e.getBoundingClientRect().height).find((e,i,l)=>!l.some(x=>inView(x))&&!inView(e))||null;
let locT=0;function locateSoon(){if(!locT)locT=requestAnimationFrame(()=>{locT=0;const o=!offstage();if($('goto').hidden!==o)$('goto').hidden=o;if($('minigoto').hidden!==o)$('minigoto').hidden=o;if(viewNow==='practice'&&C)paintOnPic()})}
function wireSections(){try{history.scrollRestoration='manual'}catch{}
 document.addEventListener('click',e=>{const a=e.target.closest?.('a[href^="#"]');if(!a||!SECTIONS[a.hash.slice(1)]||e.ctrlKey||e.metaKey||e.shiftKey)return;e.preventDefault();openView(a.hash.slice(1),{spotted:a.id==='backto'})});
 addEventListener('popstate',()=>openView(location.hash.slice(1)||'practice',{push:false,spotted:true}));
 $('snap').onclick=()=>fire();$('devpic').onclick=develop;$('mininext').onclick=()=>$('next').click();$('goto').onclick=$('minigoto').onclick=()=>{const o=offstage();if(o)bring(o,true)};
 addEventListener('scroll',locateSoon,{passive:true});addEventListener('resize',locateSoon);
 // Match a photo: on a small screen the answer is below the questions, so it follows along at the bottom
 const j=document.createElement('button');j.id='mjump';j.className='go';j.hidden=true;$('match').append(j);const draw=()=>{const r=MATCH.rec;j.hidden=viewNow!=='match'||$('mout').getBoundingClientRect().top<innerHeight-90||!r||$('mask').hidden;if(r)j.innerHTML=`<b>f/${r.N}, ${secName2(r.sec)}, ISO ${r.iso}</b> <span>See your settings</span>`};
 addEventListener('scroll',draw,{passive:true});addEventListener('resize',draw);new MutationObserver(draw).observe($('mout'),{childList:true});j.onclick=()=>$('mout').scrollIntoView(still());
 openView(location.hash.slice(1)||'practice',{push:false})}
