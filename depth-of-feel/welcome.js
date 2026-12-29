// The welcome page, in front of the camera like the photo app's. The address alone decides if it shows: no #section, or #welcome.
// So links such as #match go straight in, a reload stays where you were, and the browser's Back button leads here again.
// It runs before the camera has loaded and works without it: everything on it is a plain link, apart from How it works.
(()=>{const root=document.documentElement,w=document.getElementById('welcome'),how=document.getElementById('how'),go=document.getElementById('wgo'),KEY='camsim-welcomed';
const get=k=>{try{return localStorage.getItem(k)}catch{return null}},set=(k,v)=>{try{localStorage.setItem(k,v)}catch{}};
const here=()=>!location.hash||location.hash==='#'||location.hash==='#welcome';
// Loading the page already saves a camera and a lesson, so those alone don't show that someone has been in. Before this page existed, they did.
let been=get(KEY)?get(KEY)==='1':!!get('camsim-'+get('camsim-camera'));if(!get(KEY))set(KEY,been?'1':'0');
function words(){const id=typeof C!=='undefined'&&C?C.id:get('camsim-camera'),c=been&&typeof CATALOG!=='undefined'&&CATALOG.find(id);go.textContent=been?'Carry on':'Pick up a camera';document.getElementById('wgot').textContent=!been?'It starts with a short lesson':c?`with the ${c.brand} ${c.model}`:'where you left off'}
function show(first){const on=here(),was=!first&&root.classList.contains('greet');root.classList.toggle('greet',on);
 if(on){words();if(!first&&!was){w.scrollTop=0;go.focus({preventScroll:true})}}
 else{if(!been){been=true;set(KEY,'1')}if(first||was){scrollTo(0,0);if(first)addEventListener('load',()=>scrollTo(0,0),{once:true})}}}
addEventListener('hashchange',()=>{if(how.open)how.close();show()});
// the camera's keys (Space takes a photo) wait while this page is up
addEventListener('keydown',e=>{if(root.classList.contains('greet')||how.open)e.stopPropagation()},true);
document.getElementById('whow').onclick=()=>{how.showModal();how.scrollTop=0};document.getElementById('howx').onclick=()=>how.close();how.onclick=e=>{if(e.target===how)how.close()};
// core/sections.js would open a section without changing the address when it thinks it is already there, so links in here stay plain links
for(const e of[w,how])e.addEventListener('click',x=>{if(x.target.closest('a[href^="#"]')){x.stopPropagation();if(how.open)how.close()}});
show(true)})();
