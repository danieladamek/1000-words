// Checks every camera in the catalog, or the ones named: node tools/check-profile.mjs [camera ids]
import fs from 'fs';import vm from 'vm';const d=new URL('..',import.meta.url),read=f=>fs.readFileSync(new URL(f,d),'utf8');
const only=process.argv.slice(2);let bad=0;const head=read('cameras/catalog.js')+';\n'+read('cameras/index.js')+';\n';
const ids=vm.runInNewContext(head+'({ready:CATALOG.ready().map(c=>c.id),built:CATALOG.BUILT_IN})');for(const b of ids.built)if(!ids.ready.includes(b)){bad++;console.log('FAIL built-in camera not ready:',b)}
for(const id of ids.ready.filter(i=>!only.length||only.includes(i))){try{const files=vm.runInNewContext(head+`CAMERAS.files(${JSON.stringify(id)})`);const src=head+files.map(read).join(';\n');
 const r=vm.runInNewContext(src+`;(()=>{const c=CAMERAS.get('${id}'),e=[];if(!c)return['did not register'];const m=CATALOG.find('${id}');if(m.model!==c.model||m.brand!==c.brand||m.year!==c.year||m.kind!==c.kind)e.push('catalog and camera file disagree on name, year or kind');
  const D=c.defaults;if(!c.isos.some(i=>i[0]===D.iso))e.push('default ISO');if(!c.lenses.length)e.push('lenses');if(!c.qualities.includes(D.quality))e.push('default quality');if(!c.pics[D.pic])e.push('default picture');if(!c.release.some(x=>x[0]===D.rel))e.push('default drive');if(!c.afAreas.some(x=>x[0]===D.afArea))e.push('default AF area');if(!c.film&&!c.modes.some(x=>x[0]===D.mode)&&!c.ringModes)e.push('default mode');
  if(!c.af.some(p=>p[0]===.5&&p[1]===.5))e.push('no center focus point');const seen=new Set();const w=l=>l.forEach(i=>{if(seen.has(i[0]))e.push('two menu items called '+i[0]);seen.add(i[0]);if(Array.isArray(i[1]))w(i[1]);else if(!i[3])e.push('no explanation for '+i[0])});[...c.menus,{items:c.quick||[]}].forEach(m=>w(m.items));
  const all=Object.values(c.body.views).flatMap(v=>v.ctl);if(!all.length)e.push('no controls');for(const[k,t]of all){if(t==='knob'||t==='band'){if(!c.knobs?.[k]&&!c.act?.[k])e.push('no knob for '+k)}}
  return e.concat(['ok '+[c.modes.length+' modes',c.af.length+' focus points',c.shutters.length+' speeds',seen.size+' menu items',all.length+' controls'].join(', ')])})()`,{console});
 for(const x of r){if(!x.startsWith('ok'))bad++;console.log((x.startsWith('ok')?'ok   ':'FAIL ')+id+': '+x.replace(/^ok /,''))}}catch(e){bad++;console.log('FAIL '+id+': '+e.message)}}
process.exit(bad?1:0);
