// The camera registry. Each camera is its own file in this folder; nothing about a camera is loaded until someone picks it.
// CATALOG (cameras/catalog.js) lists every model. CAMERAS loads, checks and hands out the ones that are built.
const CAMERAS=(()=>{const all={},bases={},loading={};
const need=['id','brand','model','sensor','shutters','isos','modes','release','meters','afModes','afAreas','af','wbs','qualities','sizes','pics','flashModes','bkt','dials','combos','lenses','defaults','menus','infoKeys','body','help'];
// objects merge key by key; lists and everything else are replaced whole
const plain=o=>o&&typeof o==='object'&&!Array.isArray(o),merge=(a,b)=>{const o={...a};for(const k in b)o[k]=plain(a?.[k])&&plain(b[k])?merge(a[k],b[k]):b[k];return o};
const full=c=>{let o=c;while(o.extends){const b=bases[o.extends]||all[o.extends];if(!b)throw Error('Camera '+c.id+' builds on '+o.extends+', which isn’t loaded');const{extends:_,...own}=o;o=merge(b,own)}return o};
function register(c){c=full(c);const miss=need.filter(k=>!(k in c));if(miss.length)throw Error('Camera '+(c.id||'?')+' is missing: '+miss.join(', '));
 for(const v of Object.values(c.body.views))for(const x of v.ctl)if(!c.help[x[0]])throw Error('Camera '+c.id+': no help text for control '+x[0]);
 for(const k of c.infoKeys)if(![...c.menus,{items:c.quick||[]}].some(m=>(function f(l){return l.some(i=>i[0]===k||Array.isArray(i[1])&&f(i[1]))})(m.items)))throw Error('Camera '+c.id+': quick setting '+k+' is not in its menus');
 all[c.id]=c}
const script=src=>loading[src]??=new Promise((ok,no)=>{const s=document.createElement('script');s.src=src;s.onload=ok;s.onerror=()=>{delete loading[src];s.remove();no(Error('Could not load '+src))};document.head.append(s)});
// a camera's files, in order: what it builds on first
const files=id=>[...(CATALOG.find(id)?.needs||[]),id].map(f=>'cameras/'+f+'.js');
async function load(id){if(all[id])return all[id];if(!CATALOG.find(id)?.ready)throw Error('No camera called '+id);for(const f of files(id))await script(f);if(!all[id])throw Error(id+' did not register');return all[id]}
return{register,base:(id,b)=>{bases[id]=b},load,files,get:id=>all[id],list:()=>Object.values(all),merge}})();
