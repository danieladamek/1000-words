// The optics: takes a 3D place and a set of camera settings and makes a viewfinder image or a finished photograph.
// A photo is an average of many renders spread across the lens opening and across the time the shutter is open,
// so depth of field, motion blur and camera shake come out of the settings and are never painted on.
const Optics=(()=>{
const T=THREE;let W=1208,H=800,gl,cam,scene=null,place=null,pv,small,smallD,rt,sum=[],quad,ortho,qs,fType=T.FloatType,look={x:0,y:0,z:0,yaw:0,pitch:0};
const mats={};
const VS='varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}';
const sm=(fs,u)=>new T.ShaderMaterial({vertexShader:VS,fragmentShader:fs,uniforms:u,depthTest:false,depthWrite:false});
const COMMON=`varying vec2 v;uniform sampler2D a;
float h(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
vec3 toS(vec3 c){c=clamp(c,0.,1.);return mix(c*12.92,1.055*pow(c,vec3(1./2.4))-.055,step(.0031308,c));}
float lum(vec3 c){return dot(c,vec3(.2126,.7152,.0722));}
vec3 look(vec3 c,vec3 wb,float con,float sat,float mono,float adl){
 c*=wb;float l=lum(c);if(adl>0.){float g=1.+adl*1.6*exp(-l*7.);c*=g;c=c/(1.+adl*.25*c);}
 c=1.-exp(-c*(1.+c*.9)*1.02);c=toS(c);c=clamp(c,0.,1.);
 c=mix(c,c*c*(3.-2.*c),con);float y=dot(c,vec3(.299,.587,.114));c=mix(vec3(y),c,mono>.5?0.:sat);return clamp(c,0.,1.);}`;
function init(canvas){
 gl=new T.WebGLRenderer({canvas,antialias:false,preserveDrawingBuffer:true,powerPreference:'high-performance'});gl.setPixelRatio(1);gl.setSize(W,H,false);
 gl.shadowMap.enabled=true;gl.shadowMap.type=T.PCFSoftShadowMap;gl.toneMapping=T.NoToneMapping;
 if(!gl.extensions.has('EXT_color_buffer_float'))fType=T.HalfFloatType;gl.extensions.has('OES_texture_float_linear');
 const o={type:T.HalfFloatType,minFilter:T.LinearFilter,magFilter:T.LinearFilter};
 pv=new T.WebGLRenderTarget(W,H,{...o,samples:4});pv.depthTexture=new T.DepthTexture(W,H,T.UnsignedIntType);
 rt=new T.WebGLRenderTarget(W,H,{...o,samples:0});
 sum=[0,1].map(()=>new T.WebGLRenderTarget(W,H,{type:fType,minFilter:T.NearestFilter,magFilter:T.NearestFilter,depthBuffer:false}));
 small=new T.WebGLRenderTarget(48,32,{type:fType,minFilter:T.NearestFilter,magFilter:T.NearestFilter,depthBuffer:false});
 cam=new T.PerspectiveCamera(40,W/H,.05,1500);ortho=new T.OrthographicCamera(-1,1,1,-1,0,1);quad=new T.Mesh(new T.PlaneGeometry(2,2));quad.frustumCulled=false;qs=new T.Scene();qs.add(quad);
 mats.small=sm(`varying vec2 v;uniform sampler2D a,d;uniform float n,f;void main(){vec3 s=vec3(0.);for(int i=0;i<6;i++)for(int j=0;j<6;j++)s+=min(texture2D(a,v+(vec2(float(i),float(j))-2.5)/6./vec2(48.,32.)).rgb,vec3(60.));
  float z=texture2D(d,v).r;float dist=n*f/(f-z*(f-n));gl_FragColor=vec4(s/36.,dist);}`,{a:{value:null},d:{value:null},n:{value:1},f:{value:1}});
 mats.avg=sm('varying vec2 v;uniform sampler2D a,b;uniform float w;void main(){gl_FragColor=vec4(mix(texture2D(a,v).rgb,min(texture2D(b,v).rgb,vec3(900.)),w),1.);}',{a:{value:null},b:{value:null},w:{value:1}});
 mats.add=sm('varying vec2 v;uniform sampler2D a,b;uniform float w;void main(){gl_FragColor=vec4(texture2D(a,v).rgb+texture2D(b,v).rgb*w,1.);}',{a:{value:null},b:{value:null},w:{value:1}});
 mats.view=sm(COMMON+`uniform sampler2D d;uniform float n,f,fl,ap,fd,e,vg,sw,ww;uniform vec3 wb;uniform vec4 pc;uniform vec2 px;
  float dist(vec2 u){float z=texture2D(d,u).r;return n*f/(f-z*(f-n));}
  float coc(float z){return clamp(ap*fl*abs(z-fd)/(z*max(fd-fl,.01))/sw*ww*.5,0.,46.);}
  void main(){float z=dist(v),c0=coc(z);vec3 s=min(texture2D(a,v).rgb,vec3(80.));float w=1.;float an=h(gl_FragCoord.xy)*6.283;
   for(int i=1;i<44;i++){float r=sqrt(float(i)/44.)*46.;float t=float(i)*2.39996+an*.25;vec2 u=v+vec2(cos(t),sin(t))*r*px;float zz=dist(u),c=coc(zz);if(zz>z)c=min(c,c0*1.6);float k=smoothstep(r-2.5,r+1.,c)/(1.+c*c*.04)*(1.+c0*c0*.04);s+=min(texture2D(a,u).rgb,vec3(80.))*k;w+=k;}
   vec3 c=s/w*e;vec2 q=v-.5;c*=1.-vg*dot(q,q)*1.6;gl_FragColor=vec4(look(c,wb,pc.x,pc.y,pc.z,pc.w),1.);}`,{a:{value:null},d:{value:null},sw:{value:.0236},ww:{value:1208},n:{value:1},f:{value:1},fl:{value:.05},ap:{value:.01},fd:{value:2},e:{value:1},vg:{value:.3},wb:{value:new T.Vector3(1,1,1)},pc:{value:new T.Vector4(.2,1,0,0)},px:{value:new T.Vector2(1/W,1/H)}});
 mats.dev=sm(COMMON+`uniform float e,ns,vg,soft,seed;uniform vec3 wb;uniform vec4 pc;uniform vec2 px;
  float g(vec2 p){return (h(p)+h(p+17.3)+h(p+41.9)+h(p+77.7)-2.)*1.7;}
  void main(){vec3 c=texture2D(a,v).rgb;if(soft>.05){vec3 s=c;float w=1.;for(int i=0;i<8;i++){float t=float(i)*.7854;s+=texture2D(a,v+vec2(cos(t),sin(t))*px*soft).rgb*.8;w+=.8;}c=s/w;}
   vec2 q=v-.5;c*=e*(1.-vg*dot(q,q)*1.6);vec2 p=gl_FragCoord.xy+seed;
   vec3 nn=vec3(g(p),g(p+101.),g(p+203.));vec2 pb=floor(p*.5);vec3 nb=vec3(g(pb+301.),g(pb+401.),g(pb+503.));
   c+=(nn*.75+nb*.6)*vec3(1.25,.8,1.5)*sqrt(max(c,0.)*ns*ns*.02+ns*ns*.0009);c=max(c,0.);
   c=min(c,vec3(3.2));gl_FragColor=vec4(look(c,wb,pc.x,pc.y,pc.z,pc.w),1.);}`,{a:{value:null},e:{value:1},ns:{value:0},vg:{value:.3},soft:{value:0},seed:{value:0},wb:{value:new T.Vector3(1,1,1)},pc:{value:new T.Vector4(.2,1,0,0)},px:{value:new T.Vector2(1/W,1/H)}});
}
const pass=(m,target)=>{quad.material=m;gl.setRenderTarget(target||null);gl.render(qs,ortho)};
function aim(fl,sw,sh,o={}){ // fl in mm, sensor in mm, o: lens offset (m), focus distance, sub-pixel jitter, shake angles
 cam.position.set(look.x,look.y,look.z);cam.rotation.set(look.pitch+(o.sp||0),look.yaw+(o.sy||0),0,'YXZ');
 const n=.05,f=place?.far||1500,hw=sw/2/fl*n,hh=sh/2/fl*n,dx=(o.dx||0),dy=(o.dy||0),fd=o.fd||1e4,ox=-dx*n/fd+(o.jx||0)*2*hw/W,oy=-dy*n/fd+(o.jy||0)*2*hh/H;
 cam.near=n;cam.far=f;cam.projectionMatrix.makePerspective(-hw+ox,hw+ox,hh+oy,-hh+oy,n,f,gl.coordinateSystem);cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
 if(dx||dy)cam.position.add(new T.Vector3(dx,dy,0).applyQuaternion(cam.quaternion));cam.updateMatrixWorld(true)}
// colour of a light at K kelvin, linear, relative to daylight at 5200 K
const bb=K=>{const t=K/100;let r=t<=66?255:329.7*Math.pow(t-60,-.1332),g=t<=66?99.47*Math.log(t)-161.12:288.12*Math.pow(t-60,-.0755),b=t>=66?255:t<=19?0:138.52*Math.log(t-10)-305.04;return[r,g,b].map(x=>Math.pow(Math.min(255,Math.max(1,x))/255,2.2))};
const D=bb(5200);const kelvin=(K,i=1)=>{const c=bb(K).map((v,k)=>v/D[k]),l=.2126*c[0]+.7152*c[1]+.0722*c[2];return new T.Color(...c.map(v=>v/l*i))};
const wbGain=(K,tint=0)=>{const c=kelvin(K);const g=[1/c.r,1/c.g*(1+tint),1/c.b],l=.2126*g[0]+.7152*g[1]+.0722*g[2];return new T.Vector3(...g.map(v=>v/l))};
const shake=(t,k)=>k?[(Math.sin(t*7.1+1)*.5+Math.sin(t*17.3)*.32+Math.sin(t*41+2)*.12)*k*.0021,(Math.sin(t*6.3)*.5+Math.sin(t*19.7+1)*.3+Math.sin(t*37)*.13)*k*.0021]:[0,0];
async function open(p){const old=scene;scene=p.scene;place=p;Object.assign(look,p.start);if(old)old.traverse(o=>{if(o.geometry)o.geometry.dispose();if(o.material)for(const m of[].concat(o.material)){for(const k in m)if(m[k]?.isTexture&&!m[k].userData.keep)m[k].dispose();m.dispose()}if(o.isInstancedMesh)o.dispose()});gl.shadowMap.needsUpdate=true}
// s: {fl,sw,sh,N (opening used for the view),fd,e (brightness),wb,pc,time,shake}
const map=new Float32Array(48*32*4);let haveMap=false;
function view(s){if(!scene)return;place.update(s.time,0);const[sy,sp]=shake(s.time,s.shake||0);aim(s.fl,s.sw,s.sh,{sy,sp});gl.shadowMap.autoUpdate=!!place.live;gl.setRenderTarget(pv);gl.render(scene,cam);
 if(s.measure){const m=mats.small.uniforms;m.a.value=pv.texture;m.d.value=pv.depthTexture;m.n.value=cam.near;m.f.value=cam.far;pass(mats.small,small);gl.readRenderTargetPixels(small,0,0,48,32,fType===T.FloatType?map:half);if(fType!==T.FloatType)for(let i=0;i<map.length;i++)map[i]=T.DataUtils.fromHalfFloat(half[i]);haveMap=true}
 const u=mats.view.uniforms;u.a.value=pv.texture;u.d.value=pv.depthTexture;u.n.value=cam.near;u.f.value=cam.far;u.fl.value=s.fl/1000;u.sw.value=s.sw/1000;u.ap.value=s.fl/1000/s.N;u.fd.value=s.fd;u.e.value=s.e;u.wb.value.copy(s.wb);u.pc.value.set(...s.pc);u.vg.value=s.vg??.35;pass(mats.view,null)}
const half=new Uint16Array(48*32*4);
// brightness (grey card = .18) and distance at a spot, u and v from the top left, 0 to 1
const at=(u,v)=>{const x=Math.min(47,Math.max(0,u*48|0)),y=Math.min(31,Math.max(0,(1-v)*32|0)),i=(y*48+x)*4;return{l:.2126*map[i]+.7152*map[i+1]+.0722*map[i+2],d:map[i+3],rgb:[map[i],map[i+1],map[i+2]]}};
const cells=()=>haveMap?map:null;
const halton=(i,b)=>{let f=1,r=0;while(i>0){f/=b;r+=f*(i%b);i=Math.floor(i/b)}return r};
const blade=(i,n)=>{const r=Math.sqrt((i+.5)/n),t=i*2.399963;const a=t%(Math.PI*2/7)-Math.PI/7;const k=Math.cos(Math.PI/7)/Math.cos(a);return[Math.cos(t)*r*Math.min(1,k*1.02),Math.sin(t)*r*Math.min(1,k*1.02)]};
let quality=1;const setQuality=q=>quality=q;
// slower computers draw the viewfinder with fewer pixels; photos stay full size unless p is given (the tests use it)
let vk=1,pk=1;const px2=k=>[Math.round(W*k),Math.round(H*k)];function setScale(v,p=1){vk=v;if(p!==pk){pk=p;rt.setSize(...px2(p));sum.forEach(t=>t.setSize(...px2(p)))}pv.setSize(...px2(v));gl.setSize(...px2(v),false)}
// photo shape: 3:2, 4:3 or square, always about the same number of pixels
function setShape(sw,sh){const a=sw/sh,film=Math.abs(a-1.51)<.03,w=film?1208:Math.round(Math.sqrt(1208*800*a)/2)*2,h=film?800:Math.round(w/a/2)*2;if(w===W&&h===H)return;W=w;H=h;cam.aspect=W/H;for(const m of[mats.view,mats.dev])m.uniforms.px.value.set(1/W,1/H);mats.view.uniforms.ww.value=W;rt.setSize(...px2(pk));sum.forEach(t=>t.setSize(...px2(pk)));setScale(vk,pk)}
// s adds: sec (shutter), exp (light multiplier), ns (noise), soft (diffraction), flash {power,rear}, follow
async function shoot(s,onStep){const move=s.sec>1/500&&place.live;const blurA=s.fl/1000/s.N;let n=Math.round(Math.min(180,(28+Math.min(80,blurA*4200)+(place.live?Math.min(90,Math.log2(1+s.sec*400)*10):0)+(s.shake&&s.sec>1/200?24:0)))*quality*(s.q||1));n=Math.max(6,n);
 const t0=s.time,ext=place.live;let p=0,last=performance.now();gl.shadowMap.autoUpdate=!!ext;const seed=Math.random()*50;
 const one=(i,m,t,dt)=>{place.update(t,dt);const[bx,by]=blade((i*7919)%m,m),[sy,sp]=shake(t,s.shake||0),r=blurA/2;aim(s.fl,s.sw,s.sh,{dx:bx*r,dy:by*r,fd:s.fd,jx:halton(i+1,2)-.5,jy:halton(i+1,3)-.5,sy:sy+(s.pan?s.pan(t)[0]:0),sp:sp+(s.pan?s.pan(t)[1]:0)});gl.setRenderTarget(rt);gl.render(scene,cam)};
 const breathe=async()=>{if(performance.now()-last>24){await new Promise(r=>{const c=setTimeout(r,60);requestAnimationFrame(()=>{clearTimeout(c);r()})});last=performance.now()}};
 for(let i=0;i<n;i++){one(i,n,t0+s.sec*(i+(s.sec>1/30?.5:halton(i+1,5)))/n,s.sec/n);const u=mats.avg.uniforms;u.a.value=sum[p].texture;u.b.value=rt.texture;u.w.value=1/(i+1);pass(mats.avg,sum[1-p]);p=1-p;onStep?.(i/n);await breathe()}
 if(s.flash){const m=Math.max(6,Math.round(20*quality)),tf=s.flash.rear?t0+s.sec:t0,env=scene.environmentIntensity;const off=[];scene.traverse(o=>{if(o.isLight&&o.visible){off.push(o);o.visible=false}if(o.userData.glow&&o.visible){off.push(o);o.visible=false}});const bg=scene.background,fog=scene.fog?.color.clone();scene.environmentIntensity=0;scene.fog?.color.setRGB(0,0,0);const L=new T.PointLight(0xffffff,s.flash.power,0,2);scene.add(L);
  for(let i=0;i<m;i++){const up=new T.Vector3(0,.1,0).applyEuler(new T.Euler(look.pitch,look.yaw,0,'YXZ'));L.position.set(look.x+up.x,look.y+up.y,look.z+up.z);one(i,m,tf,0);const u=mats.add.uniforms;u.a.value=sum[p].texture;u.b.value=rt.texture;u.w.value=1/m;pass(mats.add,sum[1-p]);p=1-p;await breathe()}
  scene.remove(L);L.dispose();off.forEach(o=>o.visible=true);scene.environmentIntensity=env;if(fog)scene.fog.color.copy(fog);scene.background=bg}
 const u=mats.dev.uniforms;u.a.value=sum[p].texture;const develop=(o={})=>{if(vk!==pk)gl.setSize(...px2(pk),false);u.e.value=o.exp??s.exp;u.ns.value=s.ns;u.soft.value=s.soft||0;u.seed.value=seed;u.vg.value=s.vg??.35;u.wb.value.copy(o.wb||s.wb);u.pc.value.set(...(o.pc||s.pc));pass(mats.dev,null);const c=document.createElement('canvas');c.width=W;c.height=H;c.getContext('2d').drawImage(gl.domElement,0,0,W,H);if(vk!==pk)gl.setSize(...px2(vk),false);return c};
 return develop()}
const project=(p,fl,sw,sh)=>{aim(fl,sw,sh);const v=p.clone().applyMatrix4(cam.matrixWorldInverse),d=-v.z;v.applyMatrix4(cam.projectionMatrix);return{u:(v.x+1)/2,v:(1-v.y)/2,d}};
const env=(build,intensity=1)=>{const g=new T.PMREMGenerator(gl),s=new T.Scene();build(s);const r=g.fromScene(s,.03,.1,2000);g.dispose();s.traverse(o=>{o.geometry?.dispose();o.material?.dispose?.()});r.texture.userData={keep:0};return r.texture};
return{init,open,view,shoot,at,cells,project,env,kelvin,wbGain,look,setQuality,setScale,setShape,get quality(){return quality},shake,get place(){return place},get canvas(){return gl?.domElement},get W(){return W},get H(){return H},get gl(){return gl}}})();
