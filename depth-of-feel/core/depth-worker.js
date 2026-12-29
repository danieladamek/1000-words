// Works out how near each part of a photo is, for the preview in Match a photo. Runs beside the page, so the page stays usable.
// The model and the program that runs it come from vendor/depth/ on this site, once, and are then kept in this browser.
import * as ort from '../vendor/depth/ort.mjs';
// replacing either file needs a new name in KEEP, or people who have the old one keep it
const at=f=>new URL('../vendor/depth/'+f,import.meta.url).href,KEEP='depth-of-feel-model-1';let ready=null;
async function fetchKept(file,got){const url=at(file);let c=null;try{c=await caches.open(KEEP);const hit=await c.match(url);if(hit){const b=await hit.arrayBuffer();return b}}catch{}
 const r=await fetch(url);if(!r.ok)throw Error(file+' '+r.status);const parts=[],rd=r.body.getReader();let n=0;for(;;){const{done,value}=await rd.read();if(done)break;parts.push(value);n+=value.length;got(n)}
 const blob=new Blob(parts);try{await c?.put(url,new Response(blob))}catch{}return blob.arrayBuffer()}
// both files are stored packed (gzip)
const unpack=b=>new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
const start=async files=>{const n={},tell=f=>v=>{n[f]=v;postMessage({got:Object.values(n).reduce((a,b)=>a+b,0)})};const[wasm,model]=await Promise.all(files.map(f=>fetchKept(f,tell(f)).then(unpack)));
 ort.env.wasm.numThreads=1;ort.env.wasm.wasmBinary=wasm;postMessage({step:'start'});return ort.InferenceSession.create(new Uint8Array(model),{executionProviders:['wasm'],graphOptimizationLevel:'all'})};
onmessage=async({data:{id,rgba,w,h,files}})=>{try{const s=await(ready??=start(files).catch(e=>{ready=null;throw e}));postMessage({step:'look'});
 const x=new Float32Array(3*w*h),M=[.485,.456,.406],D=[.229,.224,.225];for(let c=0;c<3;c++)for(let i=0,o=c*w*h;i<w*h;i++)x[o+i]=(rgba[i*4+c]/255-M[c])/D[c];
 const out=(await s.run({[s.inputNames[0]]:new ort.Tensor('float32',x,[1,3,h,w])}))[s.outputNames[0]],d=Float32Array.from(out.data),[oh,ow]=out.dims.slice(-2);postMessage({id,d,w:ow,h:oh},[d.buffer])}
 catch(e){postMessage({id,error:String(e?.message||e)})}};
