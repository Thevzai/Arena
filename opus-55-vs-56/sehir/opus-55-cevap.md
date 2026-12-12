**Şehrin adı Lale Adası.** Gökyüzünde asılı duran, İstanbul esintili bir liman kasabası. Ortasından geçen kanal adanın iki kenarından şelale olup boşluğa dökülüyor. Merkezde cam kuleler var, dışa doğru pastel balkonlu apartmanlar, kiremit çatılı evler, servi ağaçları, tarlalar, yel değirmenleri ve kırmızı-beyaz bir deniz feneri geliyor.
**30 saniyede bir gün geçiyor:** 05:00 şafak, öğle, turuncu gün batımı ve gece. Güneş alçalırken uzun gölgeler düşüyor, bulutların gölgeleri de şehrin üstünden kayıyor. Akşam olunca pencereler tek tek yanıyor, gece yarısından sonra çoğu yeniden sönüyor.
**Gündüz ile gece farklı yaşıyor.** Gündüz sarı taksiler, otobüsler ve kalabalık yayalar var. Gece trafik ve kalabalık azalıyor, farlar ve stop lambaları parlıyor, sokak lambaları yere sıcak ışık halkaları bırakıyor.
**Hep hareket eden şeyler:** adanın çevresinde dönen yükseltilmiş bir halka tren, kanalda süzülen tekneler, kuyruğunu çeviren bir inşaat vinci, ışıklı bir dönme dolap ve martı sürüsü. Gece kuleler ile vincin tepesinde kırmızı uyarı lambaları yanıp sönüyor, fener ışığı karanlığı tarıyor.
**Sürprizler:** Meydandaki saat kulesinin akrep ve yelkovanı günün gerçek saatini gösteriyor. Etrafta üstünde minik ağaç olan uçan kayalar ve geceleri ateşi parlayan bir sıcak hava balonu süzülüyor. Gece kanaldan havai fişekler fırlatılıyor. Yağmurlu havada yayaların şemsiyeleri açılıyor.
Kod bu cevapta yazıldı; çalıştırılmadı ve tarayıcıda denenmedi. Konsolda hata çıkmaması, 60 fps ve 1 saniyeden kısa yeniden oluşturma da bu yüzden ölçülmedi. Sağ üstteki panelden hava durumu, havai fişek ve tilt-shift seçilebiliyor.

```html
<!DOCTYPE html>
<html lang="tr"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1">
<title>Bir Şehrin Bir Günü</title>
<style>html,body{margin:0;height:100%;overflow:hidden;background:#000}canvas{display:block;touch-action:none}
.hud{position:fixed;left:10px;color:#fff;font-family:system-ui,sans-serif;pointer-events:none;text-shadow:0 1px 3px #000}
#sig{bottom:8px;font-size:11px;opacity:.38}#clk{top:8px;font-size:15px;font-weight:600;opacity:.75}</style>
<script type="importmap">{"imports":{"three":"https://unpkg.com/three@0.184.0/build/three.module.js","three/addons/":"https://unpkg.com/three@0.184.0/examples/jsm/"}}</script>
</head><body>
<script type="module">
import * as THREE from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import GUI from 'three/addons/libs/lil-gui.module.min.js';
import {EffectComposer} from 'three/addons/postprocessing/EffectComposer.js';
import {RenderPass} from 'three/addons/postprocessing/RenderPass.js';
import {ShaderPass} from 'three/addons/postprocessing/ShaderPass.js';
import {UnrealBloomPass} from 'three/addons/postprocessing/UnrealBloomPass.js';
import {OutputPass} from 'three/addons/postprocessing/OutputPass.js';
import {HorizontalTiltShiftShader} from 'three/addons/shaders/HorizontalTiltShiftShader.js';
import {VerticalTiltShiftShader} from 'three/addons/shaders/VerticalTiltShiftShader.js';
import {VignetteShader} from 'three/addons/shaders/VignetteShader.js';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';

const Q=new URLSearchParams(location.search),VIDEO=Q.has('t'),MOB=matchMedia('(pointer:coarse)').matches;
let seed=parseInt(Q.get('seed'));if(!Number.isFinite(seed))seed=1923;
const params={seed,size:6,density:.75,cars:170,peds:280,speed:1,play:true,hour:5,shadows:true,weather:'Açık',fireworks:true,tilt:true};
const B=12,W=4,S=16,WEATHER=['Açık','Bulutlu','Yağmurlu'],Q4=[[-1,-1],[1,-1],[-1,1],[1,1]];
const mulberry=a=>()=>{a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};
let R=mulberry(1);const rr=(a,b)=>a+(b-a)*R(),ri=(a,b)=>Math.floor(rr(a,b+1)),pick=a=>a[Math.floor(R()*a.length)];
const sm=(a,b,x)=>{x=Math.min(Math.max((x-a)/(b-a),0),1);return x*x*(3-2*x);};

// ---------- renderer / post ----------
const renderer=new THREE.WebGLRenderer({antialias:false,powerPreference:'high-performance',preserveDrawingBuffer:VIDEO});
renderer.setPixelRatio(Math.min(devicePixelRatio,VIDEO?2:1.5));renderer.setSize(innerWidth,innerHeight);
renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFShadowMap;
document.body.appendChild(renderer.domElement);
const scene=new THREE.Scene();scene.fog=new THREE.Fog(0x000000,100,400);
const camera=new THREE.PerspectiveCamera(32,innerWidth/innerHeight,.5,1600);
const pm=new THREE.PMREMGenerator(renderer);scene.environment=pm.fromScene(new RoomEnvironment(),.04).texture;pm.dispose();
const hemi=new THREE.HemisphereLight(0xffffff,0x6b5a45,1);
const sun=new THREE.DirectionalLight(0xffffff,3);sun.castShadow=true;const SMZ=MOB?2048:4096;sun.shadow.mapSize.set(SMZ,SMZ);sun.shadow.bias=-.0003;sun.shadow.normalBias=.04;
scene.add(hemi,sun,sun.target);
const composer=new EffectComposer(renderer,new THREE.WebGLRenderTarget(innerWidth,innerHeight,{type:THREE.HalfFloatType,samples:MOB?0:4}));
composer.addPass(new RenderPass(scene,camera));
const bloom=new UnrealBloomPass(new THREE.Vector2(innerWidth,innerHeight),.4,.45,1);composer.addPass(bloom);
const hT=new ShaderPass(HorizontalTiltShiftShader),vT=new ShaderPass(VerticalTiltShiftShader);composer.addPass(hT);composer.addPass(vT);
const vig=new ShaderPass(VignetteShader);vig.uniforms.offset.value=.85;vig.uniforms.darkness.value=1.05;composer.addPass(vig);
composer.addPass(new OutputPass());
function sizeAll(){const w=innerWidth,h=innerHeight;camera.aspect=w/h;camera.updateProjectionMatrix();renderer.setSize(w,h);composer.setSize(w,h);hT.uniforms.h.value=5/w;vT.uniforms.v.value=5/h;hT.uniforms.r.value=vT.uniforms.r.value=.52;}
sizeAll();

// ---------- procedural textures ----------
function canvasTex(w,h,draw,rep){const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'));const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;if(rep)t.wrapS=t.wrapT=THREE.RepeatWrapping;return t;}
const RT=canvasTex(64,64,g=>{const gr=g.createRadialGradient(32,32,0,32,32,32);gr.addColorStop(0,'#fff');gr.addColorStop(.4,'rgba(255,255,255,.5)');gr.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=gr;g.fillRect(0,0,64,64);});
const FT=canvasTex(32,128,g=>{const r=mulberry(7);g.fillStyle='rgba(255,255,255,.3)';g.fillRect(0,0,32,128);for(let i=0;i<70;i++){g.fillStyle=`rgba(255,255,255,${.3+r()*.7})`;g.fillRect(r()*32,r()*128,1+r()*2,8+r()*40);}},true);FT.repeat.set(2,3);
const BT=canvasTex(128,8,g=>{const c=['#e8413a','#f6c445','#2f7fd0','#f4f1ea'];for(let i=0;i<16;i++){g.fillStyle=c[i%4];g.fillRect(i*8,0,8,8);}});

// ---------- sky ----------
const skyU={top:{value:new THREE.Color()},hor:{value:new THREE.Color()},sunDir:{value:new THREE.Vector3()},sunCol:{value:new THREE.Color()}};
const skyG=new THREE.Group();scene.add(skyG);
skyG.add(new THREE.Mesh(new THREE.SphereGeometry(900,32,16),new THREE.ShaderMaterial({uniforms:skyU,side:THREE.BackSide,depthWrite:false,
vertexShader:`varying vec3 vD;void main(){vD=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
fragmentShader:`uniform vec3 top,hor,sunDir,sunCol;varying vec3 vD;void main(){vec3 d=normalize(vD);float y=max(d.y,0.);vec3 c=mix(hor,top,pow(y,.5));c=mix(c,hor*.35,clamp(-d.y*2.5,0.,1.));float s=max(dot(d,sunDir),0.);c+=sunCol*(pow(s,6.)*.4+pow(s,1200.)*8.);gl_FragColor=vec4(c,1.);}`})));
const sp=[],r9=mulberry(99);for(let i=0;i<1500;i++){const a=r9()*6.283,y=r9()*.95+.03,q=Math.sqrt(1-y*y);sp.push(Math.cos(a)*q*850,y*850,Math.sin(a)*q*850);}
const sgeo=new THREE.BufferGeometry();sgeo.setAttribute('position',new THREE.Float32BufferAttribute(sp,3));
const mStar=new THREE.PointsMaterial({size:1.5,sizeAttenuation:false,transparent:true,depthWrite:false,fog:false,color:'#dfe8ff'});skyG.add(new THREE.Points(sgeo,mStar));
const moon=new THREE.Mesh(new THREE.SphereGeometry(16,24,12),new THREE.MeshBasicMaterial({color:new THREE.Color(2.2,2.1,1.9),fog:false}));skyG.add(moon);

// ---------- materials ----------
const U={lit:{value:0},seed:{value:0}};
const M=o=>new THREE.MeshStandardMaterial(o),Bm=o=>new THREE.MeshBasicMaterial(o);
const mFac=M({roughness:.82});
mFac.onBeforeCompile=s=>{s.uniforms.uLit=U.lit;s.uniforms.uSeed=U.seed;
s.vertexShader='varying vec3 vWP,vWN;\n'+s.vertexShader.replace('#include <worldpos_vertex>',`#include <worldpos_vertex>
vec4 qp=vec4(transformed,1.);vec3 qn=objectNormal;
#ifdef USE_INSTANCING
qp=instanceMatrix*qp;qn=mat3(instanceMatrix)*qn;
#endif
vWP=(modelMatrix*qp).xyz;vWN=mat3(modelMatrix)*qn;`);
s.fragmentShader='uniform float uLit,uSeed;varying vec3 vWP,vWN;\nfloat hs(vec3 p){return fract(sin(dot(p,vec3(12.9898,78.233,37.719))+uSeed)*43758.5453);}\n'+s.fragmentShader
.replace('#include <color_fragment>',`#include <color_fragment>
float win=0.,wh=0.;vec3 nw=normalize(vWN);
if(abs(nw.y)<.5){bool ax=abs(nw.x)>abs(nw.z);float u=ax?vWP.z:vWP.x;float fy=vWP.y/1.1;float fu=fract(u),fv=fract(fy);
win=step(.2,fu)*step(fu,.8)*step(.3,fv)*step(fv,.85);wh=hs(vec3(floor(u),floor(fy),floor((ax?vWP.x:vWP.z)*2.)+(ax?.5:0.)));}
diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.05,.07,.1)+diffuseColor.rgb*.12,win*.85);`)
.replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,.12,win);')
.replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
float on=win*step(wh,uLit);vec3 wc=mix(vec3(1.,.6,.28),vec3(.7,.85,1.),step(.82,fract(wh*7.31)));totalEmissiveRadiance+=on*wc*(1.4+fract(wh*13.7)*1.8);`);};
const mPlain=M({roughness:.85}),mRoof=M({roughness:.7}),mTree=M({roughness:.95,flatShading:true}),mWater=M({color:'#2a7792',roughness:.05,metalness:.4}),
mGrass=M({color:'#79a955',roughness:1}),mDirt=M({color:'#7a5a3e',roughness:1}),mRock=M({vertexColors:true,roughness:1,flatShading:true}),mRockS=M({color:'#6e5a48',roughness:1,flatShading:true}),
mCloud=M({roughness:1,flatShading:true}),mFace=M({color:'#f4efe2',roughness:.5}),mCrane=M({color:'#e7a91f',roughness:.6}),mWhite=M({color:'#f1f1ee',roughness:.5}),
mDark=M({color:'#4d5560',roughness:.6}),mGlass=M({color:'#1b2430',roughness:.15,metalness:.6}),mConc=M({color:'#cfc9bd',roughness:.9}),mBal=M({map:BT,roughness:.8});
const mBulb=Bm({}),mHead=Bm({}),mTail=Bm({}),mTW=Bm({}),mLights=Bm({}),mAvi=Bm({}),mBird=Bm({color:'#f4f4f4',side:THREE.DoubleSide}),
mPool=Bm({map:RT,color:'#ffb066',transparent:true,blending:THREE.AdditiveBlending,depthWrite:false}),
mBeam=Bm({color:'#fff0c0',transparent:true,blending:THREE.AdditiveBlending,depthWrite:false,side:THREE.DoubleSide,fog:false}),
mFall=Bm({map:FT,color:'#d8f2fa',transparent:true,side:THREE.DoubleSide,depthWrite:false}),
mFW=new THREE.PointsMaterial({size:2.4,map:RT,vertexColors:true,transparent:true,blending:THREE.AdditiveBlending,depthWrite:false,fog:false});
const rainMat=new THREE.ShaderMaterial({uniforms:{uT:{value:0},uO:{value:.4}},transparent:true,depthWrite:false,
vertexShader:`attribute vec4 aD;uniform float uT;void main(){vec3 p=vec3(aD.x,48.-mod(uT*30.+aD.z*48.,48.)+aD.w*1.2,aD.y);gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`,
fragmentShader:`uniform float uO;void main(){gl_FragColor=vec4(.65,.7,.8,uO);}`});

const TOW=['#8fa9c4','#a9b9c9','#cfd6dc','#6f88a3','#d9cfbf','#9fb3a8'],APT=['#e8b4a0','#f2d39b','#cfe0c3','#a9c6de','#e6a57e','#f4e3c8','#d9a7b8','#c9ab8f','#ece4d6'],
HSE=['#f3ead8','#efd9b4','#e7c7a8','#dfe7ea','#f1cfc4'],RF=['#b5522f','#9c4529','#c46a3b','#7a5a4a','#53707d'],GRN=['#4f8a3c','#6aa84f','#3d7a3a','#86b14a','#5c9a4a'],
CARC=['#d94f3d','#3d7dd9','#efefef','#2b2b2b','#4caf7a','#f28c28','#8a5cd1','#9aa3ab'],CLO=['#e94f37','#3f88c5','#f6ae2d','#44af69','#a14ebf','#f2f2f2','#2d3047','#e86a92'],SKIN=['#f1c27d','#e0ac69','#c68642','#8d5524','#ffdbac'];
const PAL={nT:new THREE.Color('#040816'),nH:new THREE.Color('#16223f'),dT:new THREE.Color('#33407a'),dH:new THREE.Color('#ff8f5a'),yT:new THREE.Color('#3d7fd6'),yH:new THREE.Color('#cfe6ff'),sD:new THREE.Color('#ff9a4d'),sY:new THREE.Color('#fff4e2')};

const dummy=new THREE.Object3D(),col=new THREE.Color(),tmp=new THREE.Color(),o={x:0,z:0,r:0};
function setM(m,i,x,y,z,ry,sx,sy,sz){dummy.position.set(x,y,z);dummy.rotation.set(0,ry,0);dummy.scale.set(sx,sy,sz);dummy.updateMatrix();m.setMatrixAt(i,dummy.matrix);}
function inst(geo,mat,list,cast=true,recv=true){const m=new THREE.InstancedMesh(geo,mat,Math.max(1,list.length));m.count=list.length;
 list.forEach((q,i)=>{setM(m,i,q[0],q[1],q[2],q[6]||0,q[3],q[4],q[5]);m.setColorAt(i,col.set(q[7]||'#ffffff'));});m.castShadow=cast;m.receiveShadow=recv;city.add(m);return m;}
function dyn(geo,mat,n,cast=true){const m=new THREE.InstancedMesh(geo,mat,n);m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);m.castShadow=cast;m.frustumCulled=false;city.add(m);return m;}
function loop(x0,z0,x1,z1,s,dir,off){const w=x1-x0,h=z1-z0,P=2*(w+h);s=((s%P)+P)%P;if(dir<0)s=P-s;let x,z,dx,dz;
 if(s<w){x=x0+s;z=z0;dx=1;dz=0}else if(s<w+h){x=x1;z=z0+s-w;dx=0;dz=1}else if(s<2*w+h){x=x1-(s-w-h);z=z1;dx=-1;dz=0}else{x=x0;z=z1-(s-2*w-h);dx=0;dz=-1}
 if(dir<0){dx=-dx;dz=-dz}o.x=x-dz*off;o.z=z+dx*off;o.r=Math.atan2(-dz,dx);}

let city=null,D={},N,G,RI,Rt,zc,xe,cw,T=VIDEO?(parseFloat(Q.get('t'))||0):2,cinematic=true,controls=null;

// ---------- city generation ----------
function build(){
 if(city){city.traverse(q=>{if(q.geometry)q.geometry.dispose();if(q.isInstancedMesh)q.dispose();});scene.remove(city);}
 R=mulberry((seed*2654435761)>>>0);R();U.seed.value=(seed%997)*.731;
 city=new THREE.Group();scene.add(city);D={hands:[],mills:[],rocks:[]};
 N=params.size|0;G=N*S/2+W/2;RI=G*1.75;Rt=G*1.55;cw=B*.62;
 const k=ri(1,N-2);zc=(k-(N-1)/2)*S;xe=Math.sqrt(RI*RI-(Math.abs(zc)+cw/2)**2)-.4;
 const dn=params.density,hm=.55+.6*dn;
 const gBox=new THREE.BoxGeometry(1,1,1).translate(0,.5,0),gCyl=new THREE.CylinderGeometry(.5,.5,1,18).translate(0,.5,0),
  gPyr=new THREE.ConeGeometry(.7071,1,4).rotateY(Math.PI/4).translate(0,.5,0),gIco=new THREE.IcosahedronGeometry(.5,0).translate(0,.5,0),gSph=new THREE.SphereGeometry(1,8,6);
 const plain=[],fac=[],cylF=[],cylP=[],roofs=[],crowns=[],bulbs=[],pools=[],avi=[],water=[];
 const tree=(x,z,s=1,y=.15)=>{plain.push([x,y,z,.16*s,.75*s,.16*s,0,'#6b4a33']);if(R()<.14)crowns.push([x,y+.45*s,z,.6*s,2.6*s,.6*s,0,'#2f5e33']);else crowns.push([x,y+.6*s,z,1.25*s,1.15*s,1.25*s,R()*3,R()<.07?'#d9892b':pick(GRN)]);};
 const lamp=(x,z)=>{plain.push([x,.15,z,.07,1.75,.07,0,'#34363b']);bulbs.push([x,1.9,z,.14,.14,.14,0]);pools.push([x,.165,z,6,1,6,0]);};
 const house=(x,z,w,d,h,ry=0,y=.15)=>{fac.push([x,y,z,w,h,d,ry,pick(HSE)]);roofs.push([x,y+h,z,w*1.1,rr(.7,1.3),d*1.1,ry,pick(RF)]);if(R()<.4)plain.push([x+w*.22,y+h,z+d*.1,.22,.95,.22,0,'#8a6a5a']);};
 const apt=(x,z,w,d,h)=>{fac.push([x,.15,z,w,h,d,0,pick(APT)]);const t=h+.15;
  if(R()<.35)roofs.push([x,t,z,w*1.06,rr(.8,1.4),d*1.06,0,pick(RF)]);
  else{plain.push([x,t,z,w+.16,.22,d+.16,0,'#e2dccf']);if(R()<.6)plain.push([x+rr(-.25,.25)*w,t+.22,z+rr(-.25,.25)*d,.6,.7,.6,0,'#98a1a8']);if(R()<.25)crowns.push([x,t+.22,z,w*.55,.5,d*.55,0,'#5f9a48']);}
  if(R()<.5)for(let f=2.35;f<h-.4;f+=2.2)plain.push([x,f,z+d/2,w*.8,.08,.5,0,'#efeae0']);};
 const tower=(x,z,w,d,h)=>{const c=pick(TOW),s=R();let tp=h+.15;
  if(s<.2){cylF.push([x,.15,z,w,h,w,0,c]);plain.push([x,tp,z,w*.6,.6,w*.6,0,'#9aa1a8']);tp+=.6;}
  else if(s<.45){fac.push([x,.15,z,w,h*.6,d,0,c],[x,.15+h*.6,z,w*.75,h*.25,d*.75,0,c],[x,.15+h*.85,z,w*.5,h*.15,d*.5,0,c]);}
  else{fac.push([x,.15,z,w,h,d,0,c]);plain.push([x,tp,z,w+.2,.35,d+.2,0,'#e4e6e8']);tp+=.35;if(R()<.5)plain.push([x+w*.2,tp,z,w*.35,1,d*.3,0,'#a0a6ab']);}
  if(h>18&&R()<.6){const sh=rr(2,6);plain.push([x,tp,z,.14,sh,.14,0,'#d0d0d0']);avi.push([x,tp+sh,z]);}else if(h>14)avi.push([x,tp+.15,z]);};
 const grid=(cx,cz,m,f)=>{const ls=(B-1)/m;for(let a=0;a<m;a++)for(let b=0;b<m;b++)f(cx-(B-1)/2+ls*(a+.5),cz-(B-1)/2+ls*(b+.5),ls);};

 // island
 const isl=new THREE.Mesh(new THREE.CylinderGeometry(RI,RI*.985,1.2,128),[mDirt,mGrass,mDirt]);isl.position.y=-.6;isl.receiveShadow=true;city.add(isl);
 const rg=new THREE.ConeGeometry(RI*.985,RI*.95,72,12);rg.rotateX(Math.PI);rg.translate(0,-1.2-RI*.475,0);
 const pa=rg.attributes.position,cc=[],o1=R()*6,o2=R()*6;
 for(let i=0;i<pa.count;i++){const x=pa.getX(i),y=pa.getY(i),z=pa.getZ(i),f=Math.min(1,(-1.2-y)/(RI*.95)),a=Math.atan2(z,x);
  const n=Math.sin(a*5+o1)*.5+Math.sin(a*11+o2+y*.15)*.35+Math.sin(a*23+y*.4)*.15,s=1+n*.22*Math.sin(f*Math.PI*.9);
  pa.setXYZ(i,x*s,y+n*RI*.05*f,z*s);col.setRGB(.42,.3,.2).lerp(tmp.setRGB(.33,.31,.3),Math.min(1,f*1.4+n*.15)).multiplyScalar(.85+.15*Math.sin(y*1.3));cc.push(col.r,col.g,col.b);}
 rg.setAttribute('color',new THREE.Float32BufferAttribute(cc,3));rg.computeVertexNormals();city.add(new THREE.Mesh(rg,mRock));
 for(let i=0;i<6;i++){const a=R()*6.283,r=RI*rr(1.12,1.45),s=rr(1.5,4),m=new THREE.Mesh(new THREE.DodecahedronGeometry(s,0),mRockS);m.scale.y=1.4;m.position.set(Math.cos(a)*r,rr(-14,4),Math.sin(a)*r);m.castShadow=true;m.userData={y:m.position.y,p:R()*6};
  if(R()<.65){const g=new THREE.Mesh(new THREE.CylinderGeometry(s*.6,s*.6,.25,7),mGrass);g.position.y=s*.7;const t=new THREE.Mesh(new THREE.IcosahedronGeometry(s*.3,0),mGrass);t.position.y=s*1.05;t.scale.y=.8;m.add(g,t);}city.add(m);D.rocks.push(m);}

 // roads, canal, bridges
 plain.push([0,0,0,2*G,.04,2*G,0,'#3a3d43']);
 const lines=[];for(let i=0;i<=N;i++)lines.push((i-N/2)*S);
 for(const L of lines)for(let s=-G+1;s<G-1;s+=2.2){const dd=((s+N/2*S)%S+S)%S;if(dd<W/2+.4||dd>S-W/2-.4)continue;
  if(Math.abs(s-zc)>B/2+.3)plain.push([L,.04,s,.12,.012,1,0,'#e9e2c9']);plain.push([s,.04,L,1,.012,.12,0,'#e9e2c9']);}
 water.push([0,0,zc,2*xe,.06,cw,0,'#ffffff']);
 const qw=(B-cw)/2;for(const sz of[-1,1])plain.push([0,0,zc+sz*(cw/2+qw/2),2*(xe-.6),.15,qw,0,'#b9ae9c']);
 for(const L of lines){plain.push([L,0,zc,W+.6,.17,B+.2,0,'#8d8478']);for(const sx of[-1,1])plain.push([L+sx*(W/2+.2),.17,zc,.15,.35,B,0,'#6d655c']);}
 for(let x=-xe+3;x<xe-3;x+=7)if(lines.every(L=>Math.abs(L-x)>3))for(const sz of[-1,1])lamp(x,zc+sz*(cw/2+.45));
 const fg=new THREE.PlaneGeometry(cw*.98,40);for(const sx of[-1,1]){const f=new THREE.Mesh(fg,mFall);f.position.set(sx*xe,-19.94,zc);f.rotation.y=sx*Math.PI/2;city.add(f);}

 // blocks
 const bl=[];for(let i=0;i<N;i++)for(let j=0;j<N;j++){if(j===k)continue;const cx=(i-(N-1)/2)*S,cz=(j-(N-1)/2)*S;bl.push({cx,cz,d:Math.hypot(cx,cz)/G});}
 bl.sort((a,b)=>a.d-b.d);bl[0].t='plaza';const mid=bl.filter(b=>!b.t&&b.d>.3&&b.d<.85);if(mid.length)pick(mid).t='ferris';pick(bl.filter(b=>!b.t)).t='site';
 const plaza=(cx,cz)=>{plain.push([cx,.15,cz,B-1.2,.03,B-1.2,0,'#e3d6bc'],[cx,.18,cz,3,.6,3,0,'#b9a888'],[cx,.18,cz,2.1,11.4,2.1,0,'#dcc9a4'],[cx,11.58,cz,2.6,.3,2.6,0,'#b9a888']);
  roofs.push([cx,11.88,cz,2.3,2.6,2.3,0,'#3f6475']);avi.push([cx,14.6,cz]);
  const gF=new THREE.CylinderGeometry(.82,.82,.08,28).rotateX(Math.PI/2),gH=new THREE.BoxGeometry(.11,.48,.05).translate(0,.22,0),gM=new THREE.BoxGeometry(.07,.72,.05).translate(0,.33,0);
  for(let q=0;q<4;q++){const g=new THREE.Group();g.position.set(cx,9.8,cz);g.rotation.y=q*Math.PI/2;const f=new THREE.Mesh(gF,mFace);f.position.z=1.08;const hp=new THREE.Mesh(gH,mDark),mp=new THREE.Mesh(gM,mDark);hp.position.z=mp.position.z=1.14;g.add(f,hp,mp);city.add(g);D.hands.push([hp,mp]);}
  for(const [ox,oz] of Q4){tree(cx+ox*4.2,cz+oz*4.2,1.2,.18);plain.push([cx+ox*2.6,.18,cz+oz*4.2,1.2,.3,.4,0,'#7b5a3c']);}};
 const park=(cx,cz,big)=>{plain.push([cx,.15,cz,B-1,.03,B-1,0,'#6fa352']);const pond=!big&&R()<.6;if(pond)water.push([cx,.15,cz,rr(3.5,5),.05,rr(3,4),0,'#ffffff']);
  const n=big?7:ri(7,13);for(let i=0;i<n;i++){const x=rr(-5,5),z=rr(-5,5);if(big&&Math.hypot(x,z)<4.6)continue;if(pond&&Math.abs(x)<3&&Math.abs(z)<2.6)continue;tree(cx+x,cz+z,rr(.8,1.4),.18);}};
 const ferris=(cx,cz)=>{const g=new THREE.Group();g.position.set(cx,.18,cz);g.rotation.y=R()*Math.PI;city.add(g);const Rw=4.3,hy=5.3;
  const lg=new THREE.BoxGeometry(.18,hy*1.07,.18).translate(0,hy*.535,0);
  for(const sx of[-1,1])for(const sz of[-1,1]){const l=new THREE.Mesh(lg,mDark);l.position.set(sx*1.6,0,sz);l.rotation.set(-sz*.18,0,sx*.29);l.castShadow=true;g.add(l);}
  const wh=new THREE.Group();wh.position.y=hy;g.add(wh);const rim=new THREE.TorusGeometry(Rw,.07,6,56);for(const z of[-.5,.5]){const r=new THREE.Mesh(rim,mWhite);r.position.z=z;r.castShadow=true;wh.add(r);}
  const sg=new THREE.BoxGeometry(.06,Rw*2,.06);for(let i=0;i<6;i++){const s=new THREE.Mesh(sg,mWhite);s.rotation.z=i*Math.PI/6;wh.add(s);}
  const li=new THREE.InstancedMesh(new THREE.SphereGeometry(.11,6,4),mLights,36);for(let i=0;i<36;i++){const a=i/36*Math.PI*2;setM(li,i,Math.cos(a)*Rw,Math.sin(a)*Rw,.55,0,1,1,1);li.setColorAt(i,col.setHSL(i/36,1,.6));}wh.add(li);
  const cab=new THREE.InstancedMesh(new THREE.BoxGeometry(.75,.7,.8).translate(0,-.5,0),mPlain,12);cab.instanceMatrix.setUsage(THREE.DynamicDrawUsage);cab.castShadow=true;cab.frustumCulled=false;
  for(let i=0;i<12;i++)cab.setColorAt(i,col.set(CLO[i%8]));g.add(cab);D.ferris={wh,cab,Rw,hy};};
 const site=(cx,cz)=>{plain.push([cx,.15,cz,B-1,.03,B-1,0,'#a88f6c']);const h=rr(4,9);fac.push([cx-1.5,.18,cz-1,6,h,6,0,'#cdbfa6']);
  for(let i=0;i<4;i++)plain.push([cx-1.5+(i%2?3.2:-3.2),.18,cz-1+(i<2?3.2:-3.2),.1,h+1.5,.1,0,'#8b8f94']);
  const Hc=h+rr(9,14),X=cx+3.6,Z=cz+3.6;plain.push([X,.18,Z,1.2,.3,1.2,0,'#777777'],[X,.18,Z,.7,Hc,.7,0,'#e7a91f']);
  const g=new THREE.Group();g.position.set(X,Hc+.18,Z);city.add(g);
  const bx=(w,hh,d,x,y,z,m=mCrane)=>{const q=new THREE.Mesh(new THREE.BoxGeometry(w,hh,d),m);q.position.set(x,y,z);q.castShadow=true;g.add(q);return q;};
  bx(15,.45,.45,4.5,.4,0);bx(1.2,1,1,0,.5,.9,mWhite);bx(1.5,1,1,-2.6,.2,0,mDark);bx(.12,1.6,.12,0,1.2,0);
  const tr=bx(.6,.25,.6,6,0,0,mDark),cb=bx(.04,1,.04,6,-.5,0,mDark),hook=bx(.5,.35,.5,6,-1,0,mDark);
  const load=new THREE.Mesh(new THREE.BoxGeometry(1.4,.4,.8),mCrane);load.position.y=-.45;hook.add(load);
  D.crane={g,tr,cab:cb,hook,max:Hc-h-3};avi.push([X,Hc+2.2,Z]);};
 for(const b of bl){const {cx,cz,d}=b;plain.push([cx,.04,cz,B,.11,B,0,'#cfc8bb']);for(const [sx,sz] of Q4)lamp(cx+sx*(B/2-.35),cz+sz*(B/2-.35));
  const t=b.t||(R()<.08+.1*d?'park':d<.5?'tower':d<.95?'apt':'house');
  if(t==='plaza')plaza(cx,cz);else if(t==='ferris'){park(cx,cz,true);ferris(cx,cz);}else if(t==='site')site(cx,cz);else if(t==='park')park(cx,cz,false);
  else if(t==='tower'){if(R()<.3)tower(cx,cz,rr(6,8.5),rr(6,8.5),rr(22,42)*hm*(1.2-d));else for(const [ox,oz] of Q4){if(R()<dn+.15)tower(cx+ox*3,cz+oz*3,rr(3.6,4.8),rr(3.6,4.8),rr(9,30)*hm*(1.25-d));else tree(cx+ox*3,cz+oz*3,1.3);}}
  else if(t==='apt')grid(cx,cz,3,(x,z,ls)=>R()<dn+.1?apt(x,z,ls*rr(.78,.95),ls*rr(.78,.95),rr(3,9.5)*hm*(1.15-d*.4)):tree(x,z,1.1));
  else grid(cx,cz,3,(x,z,ls)=>R()<dn+.05?house(x,z,ls*rr(.6,.8),ls*rr(.6,.8),rr(1.5,2.8)):tree(x+rr(-1,1),z+rr(-1,1),rr(.9,1.3)));}

 // outskirts
 const occ=[];const spot=(r,rmin)=>{for(let a=0;a<50;a++){const ang=R()*Math.PI*2,rad=Math.sqrt(rr((rmin/RI)**2,.86))*RI,x=Math.cos(ang)*rad,z=Math.sin(ang)*rad;
  if(Math.max(Math.abs(x),Math.abs(z))<G+r+.5||Math.abs(z-zc)<B/2+r||Math.abs(Math.hypot(x,z)-Rt)<r+1.4)continue;if(occ.some(q=>Math.hypot(q[0]-x,q[1]-z)<q[2]+r))continue;occ.push([x,z,r]);return[x,z];}return null;};
 for(let a=0;a<40;a++){const ang=R()*6.283,x=Math.cos(ang)*RI*.955,z=Math.sin(ang)*RI*.955;if(Math.abs(z-zc)<B)continue;occ.push([x,z,2.5]);
  for(let i=0;i<6;i++)cylP.push([x,i*1.3,z,2.2-i*.17,1.3,2.2-i*.17,0,i%2?'#f2f2f2':'#d23b2f']);cylP.push([x,7.8,z,2.2,.2,2.2,0,'#333333']);roofs.push([x,8.85,z,1.4,1,1.4,0,'#d23b2f']);
  const lm=new THREE.Mesh(new THREE.SphereGeometry(.5,12,8),mBulb);lm.position.set(x,8.4,z);city.add(lm);
  const bg=new THREE.Group();bg.position.set(x,8.4,z);const cg=new THREE.ConeGeometry(4,45,24,1,true).translate(0,-22.5,0).rotateZ(Math.PI/2-.06);
  for(const r of[0,Math.PI]){const b=new THREE.Mesh(cg,mBeam);b.rotation.y=r;bg.add(b);}city.add(bg);D.beam=bg;break;}
 for(let i=0;i<2;i++){const p=spot(2.5,G*1.15);if(!p)continue;const [x,z]=p;cylP.push([x,0,z,2,4.6,2,0,'#efe6d2']);roofs.push([x,4.6,z,2.3,1.6,2.3,0,'#7a4b33']);
  const hub=new THREE.Group();hub.position.set(x,4.9,z);hub.rotation.y=Math.atan2(x,z);city.add(hub);const bld=new THREE.Group();bld.position.z=1.25;hub.add(bld);
  const bg=new THREE.BoxGeometry(.5,3.6,.06).translate(0,1.9,0);for(let q=0;q<4;q++){const m=new THREE.Mesh(bg,mWhite);m.rotation.z=q*Math.PI/2;m.castShadow=true;bld.add(m);}D.mills.push(bld);}
 for(let i=0;i<N-1;i++){const p=spot(4.2,G*1.1);if(!p)continue;const [x,z]=p,ry=R()*3.14,cs=[pick(['#c9b458','#9cb653','#d6a85a','#7fa34a']),pick(['#b5c96a','#8c6e46','#a8c25a'])];
  for(let s=0;s<6;s++){const q=(s-2.5)*1.15;plain.push([x+Math.cos(ry)*q,0,z-Math.sin(ry)*q,1.05,.06,6,ry,cs[s%2]]);}}
 for(let i=0;i<N*7;i++){const p=spot(1.8,G*1.05);if(p)house(p[0],p[1],rr(1.6,2.4),rr(1.6,2.4),rr(1.4,2.2),R()*3,0);}
 for(let i=0;i<N*24;i++){const p=spot(.8,G*1.02);if(p)tree(p[0],p[1],rr(.8,1.5),0);}

 // ring railway
 const sh=new THREE.Shape();sh.absarc(0,0,Rt+.9,0,Math.PI*2,false);const hl=new THREE.Path();hl.absarc(0,0,Rt-.9,0,Math.PI*2,true);sh.holes.push(hl);
 const deck=new THREE.Mesh(new THREE.ExtrudeGeometry(sh,{depth:.35,bevelEnabled:false,curveSegments:160}).rotateX(-Math.PI/2),mConc);deck.position.y=2.4;deck.castShadow=deck.receiveShadow=true;city.add(deck);
 const rail=new THREE.TorusGeometry(1,.05,4,200).rotateX(Math.PI/2);for(const d of[-.35,.35]){const r=new THREE.Mesh(rail,mDark);r.scale.set(Rt+d,1,Rt+d);r.position.y=2.8;city.add(r);}
 const np=Math.floor(Math.PI*2*Rt/8);for(let i=0;i<np;i++){const a=i/np*Math.PI*2,x=Math.cos(a)*Rt,z=Math.sin(a)*Rt;if(Math.abs(z-zc)<cw/2+.6)continue;plain.push([x,0,z,.6,2.4,.6,0,'#bdb7aa']);}

 // static instancing
 inst(gBox,mPlain,plain);inst(gBox,mFac,fac);inst(gCyl,mFac,cylF);inst(gCyl,mPlain,cylP);inst(gPyr,mRoof,roofs);inst(gIco,mTree,crowns);
 inst(gBox,mWater,water,false,true);inst(gSph,mBulb,bulbs,false,false);inst(gSph,mAvi,avi.map(a=>[a[0],a[1],a[2],.2,.2,.2]),false,false);
 inst(new THREE.PlaneGeometry(1,1).rotateX(-Math.PI/2),mPool,pools,false,false);

 // dynamic: cars
 D.cars=[];for(let i=0;i<400;i++){const a=ri(0,N);let b2=ri(0,N);while(b2===a)b2=ri(0,N);const c=ri(0,N);let d=ri(0,N);while(d===c)d=ri(0,N);const bus=R()<.07;
  D.cars.push({x0:lines[Math.min(a,b2)],x1:lines[Math.max(a,b2)],z0:lines[Math.min(c,d)],z1:lines[Math.max(c,d)],dir:R()<.5?1:-1,sp:rr(3,6.5)*(bus?.7:1),ph:R()*500,h:R(),bus,len:bus?2.6:rr(1.2,1.5),hg:bus?.85:.42});}
 D.carB=dyn(gBox,mPlain,400);D.carC=dyn(gBox,mGlass,400,false);D.carH=dyn(gBox,mHead,400,false);D.carT=dyn(gBox,mTail,400,false);
 D.cars.forEach((c,i)=>D.carB.setColorAt(i,col.set(c.bus?(R()<.5?'#d8432f':'#2f6fb3'):R()<.25?'#f5c400':pick(CARC))));
 // pedestrians
 D.peds=[];for(let i=0;i<600;i++){const b=pick(bl);D.peds.push({cx:b.cx,cz:b.cz,hw:B/2-.3,dir:R()<.5?1:-1,sp:rr(.5,1.1),ph:R()*60,h:R()});}
 D.pB=dyn(new THREE.CylinderGeometry(.09,.12,.42,6).translate(0,.21,0),mPlain,600);D.pH=dyn(new THREE.SphereGeometry(.085,6,5).translate(0,.5,0),mPlain,600,false);
 D.pU=dyn(new THREE.ConeGeometry(.32,.14,8).translate(0,.74,0),mPlain,600);
 for(let i=0;i<600;i++){D.pB.setColorAt(i,col.set(pick(CLO)));D.pH.setColorAt(i,col.set(pick(SKIN)));D.pU.setColorAt(i,col.set(pick(CLO)));}
 // train, boats
 D.trB=dyn(gBox,mPlain,6);D.trW=dyn(gBox,mTW,6,false);for(let i=0;i<6;i++)D.trB.setColorAt(i,col.set(i===0?'#c8372d':'#eeeeea'));
 D.boats=[];for(let i=0;i<7;i++){const v=rr(1.4,3)*(R()<.5?1:-1);D.boats.push({x0:rr(-xe,xe),v,z:zc+(v>0?-1:1)*cw*.2,l:rr(1.6,2.8)});}
 D.bH=dyn(gBox,mPlain,7);D.bC=dyn(gBox,mWhite,7);D.boats.forEach((b,i)=>D.bH.setColorAt(i,col.set(pick(['#9c4a2f','#2f5f8a','#e8e2d0','#3a7a4f','#c23b30']))));
 // birds, clouds
 const bgeo=new THREE.BufferGeometry();bgeo.setAttribute('position',new THREE.Float32BufferAttribute([0,0,-.2,0,0,.25,-1,.35,-.1,0,0,-.2,1,.35,-.1,0,0,.25],3));
 D.birds=[];for(let i=0;i<28;i++)D.birds.push({ox:rr(-7,7),oy:rr(-2,3),oz:rr(-7,7),p:R()*6.28});D.bd=dyn(bgeo,mBird,28,false);
 D.clouds=[];for(let c=0;c<18;c++){const p=[],n=ri(4,7);for(let i=0;i<n;i++)p.push([rr(-4,4),rr(-.6,1),rr(-2.5,2.5),rr(1.6,3.4)]);D.clouds.push({x0:rr(-1,1)*RI*2.6,z:rr(-1.2,1.2)*RI,y:rr(30,42),v:rr(1,2.4),p});}
 D.cl=dyn(new THREE.IcosahedronGeometry(1,1),mCloud,D.clouds.reduce((a,c)=>a+c.p.length,0));
 // balloon
 const bg=new THREE.Group(),env=new THREE.Mesh(new THREE.SphereGeometry(2,20,14),mBal);env.scale.y=1.2;env.position.y=3.4;env.castShadow=true;
 const fl=new THREE.Mesh(new THREE.SphereGeometry(.22,8,6),mHead);fl.position.y=.9;bg.add(env,new THREE.Mesh(new THREE.BoxGeometry(.7,.55,.7),mDark),fl);city.add(bg);D.bal={g:bg,fl,p:R()*6};
 // rain
 const RN=MOB?2500:5000,ra=new Float32Array(RN*8);for(let i=0;i<RN;i++){const x=rr(-RI,RI),z=rr(-RI,RI),p=R();ra.set([x,z,p,0,x,z,p,1],i*8);}
 const rgeo=new THREE.BufferGeometry();rgeo.setAttribute('position',new THREE.BufferAttribute(new Float32Array(RN*6),3));rgeo.setAttribute('aD',new THREE.BufferAttribute(ra,4));
 D.rain=new THREE.LineSegments(rgeo,rainMat);D.rain.frustumCulled=false;city.add(D.rain);
 // fireworks
 D.bursts=[];for(let b=0;b<14;b++){const d=new Float32Array(270);for(let p=0;p<90;p++){const u=R()*2-1,a=R()*Math.PI*2,q=Math.sqrt(1-u*u);d.set([Math.cos(a)*q,u,Math.sin(a)*q],p*3);}
  col.setHSL(R(),1,.6);D.bursts.push({ts:18.6+b*.78+R()*.4,x:rr(-xe*.6,xe*.6),z:zc,y:rr(22,36),v:rr(5,9),c:[col.r,col.g,col.b],d});}
 const fgeo=new THREE.BufferGeometry();fgeo.setAttribute('position',new THREE.BufferAttribute(new Float32Array(3780),3).setUsage(THREE.DynamicDrawUsage));
 fgeo.setAttribute('color',new THREE.BufferAttribute(new Float32Array(3780),3).setUsage(THREE.DynamicDrawUsage));D.fw=new THREE.Points(fgeo,mFW);D.fw.frustumCulled=false;city.add(D.fw);

 const sc=sun.shadow.camera;sc.left=sc.bottom=-RI*1.15;sc.right=sc.top=RI*1.15;sc.near=20;sc.far=320;sc.updateProjectionMatrix();
 scene.fog.near=RI*3;scene.fog.far=RI*10;if(controls)controls.maxDistance=RI*6;
}

// ---------- time update (pure function of t + seed) ----------
const sunDir=new THREE.Vector3(),cTop=new THREE.Color(),cHor=new THREE.Color(),cSun=new THREE.Color(),camTgt=new THREE.Vector3();
function update(t){
 t=((t%30)+30)%30;const hr=(5+t/30*24)%24,th=(hr-6)/24*Math.PI*2;
 sunDir.set(Math.cos(th),Math.sin(th)*.85,.42).normalize();const e=sunDir.y;
 const k1=sm(-.25,0,e),k2=sm(.02,.35,e),L=1-sm(-.1,.12,e),wx=Math.max(0,WEATHER.indexOf(params.weather)),rain=wx===2;
 const act=sm(5.5,8,hr)*(1-sm(21,23.9,hr)),late=sm(.5,2.5,hr)*(1-sm(3.5,5,hr));
 cTop.copy(PAL.nT).lerp(PAL.dT,k1).lerp(PAL.yT,k2);cHor.copy(PAL.nH).lerp(PAL.dH,k1).lerp(PAL.yH,k2);
 if(wx){tmp.setRGB(.4,.43,.48).multiplyScalar(.06+.94*k1);cTop.lerp(tmp,wx*.36);cHor.lerp(tmp,wx*.3);}
 cSun.copy(PAL.sD).lerp(PAL.sY,k2);
 skyU.top.value.copy(cTop);skyU.hor.value.copy(cHor);skyU.sunDir.value.copy(sunDir);skyU.sunCol.value.copy(cSun).multiplyScalar(k1*(1-wx*.4));
 scene.fog.color.copy(cHor);moon.position.copy(sunDir).multiplyScalar(-780);moon.visible=e<.1;mStar.opacity=(1-k1)*(1-wx*.45);
 const wS=[1,.6,.3][wx];
 if(e>-.06){sun.position.copy(sunDir).multiplyScalar(150);sun.color.copy(cSun);sun.intensity=sm(-.06,.15,e)*(2.2+1.1*k2)*wS;}
 else{sun.position.copy(sunDir).multiplyScalar(-150);sun.color.set(0x9db2ff);sun.intensity=(1-sm(-.3,-.06,e))*.55*(.5+.5*wS);}
 hemi.color.copy(cHor).lerp(cTop,.5);hemi.color.multiplyScalar(1/Math.max(hemi.color.r,hemi.color.g,hemi.color.b,1e-4));hemi.intensity=.3+.4*k1+.45*k2;
 scene.environmentIntensity=.06+.25*k1+.3*k2;renderer.toneMappingExposure=1+.35*(1-k1);
 bloom.strength=.18+.7*L;bloom.threshold=.95+1.2*k2;
 U.lit.value=Math.min(.95,L*(.8-.5*late)+(rain?.1:0));
 mBulb.color.setRGB(1,.72,.42).multiplyScalar(.35+4.5*L);mPool.opacity=.6*L;
 mHead.color.setRGB(1,.93,.75).multiplyScalar(.6+4*L);mTail.color.setRGB(1,.06,.04).multiplyScalar(.4+3*L);
 mTW.color.setRGB(1,.82,.55).multiplyScalar(.25+3*L);mLights.color.setScalar(.35+3*L);
 mAvi.color.setRGB(1,.04,.02).multiplyScalar((Math.sin(t*5.5)>.3?3.5:.12)*(.4+.6*L));
 mFace.emissive.setRGB(1,.88,.6).multiplyScalar(1.3*L);mBeam.opacity=.2*L;
 mCloud.color.setRGB(1,1,1).lerp(tmp.setRGB(1,.7,.55),k1*(1-k2)).multiplyScalar((.12+.88*k1)*(1-wx*.22));

 const cf=.15+.85*act,pf=.05+.95*act,nC=Math.min(400,params.cars|0),nP=Math.min(600,params.peds|0);
 for(let i=0;i<nC;i++){const c=D.cars[i];loop(c.x0,c.z0,c.x1,c.z1,c.ph+c.sp*t,c.dir,.85);
  const s=c.h<cf?1:0,fx=Math.cos(o.r),fz=-Math.sin(o.r),y=Math.abs(o.z-zc)<B/2?.17:.1,l=c.len;
  setM(D.carB,i,o.x,y,o.z,o.r,l*s,c.hg*s,.68*s);
  if(c.bus)setM(D.carC,i,o.x,y+c.hg*.45,o.z,o.r,l*1.01*s,c.hg*.32*s,.7*s);else setM(D.carC,i,o.x-fx*.1,y+c.hg,o.z-fz*.1,o.r,l*.55*s,.28*s,.6*s);
  setM(D.carH,i,o.x+fx*l/2,y+.14,o.z+fz*l/2,o.r,.05*s,.1*s,.56*s);setM(D.carT,i,o.x-fx*l/2,y+.18,o.z-fz*l/2,o.r,.05*s,.08*s,.56*s);}
 for(const m of[D.carB,D.carC,D.carH,D.carT]){m.count=nC;m.instanceMatrix.needsUpdate=true;}
 for(let i=0;i<nP;i++){const p=D.peds[i];loop(p.cx-p.hw,p.cz-p.hw,p.cx+p.hw,p.cz+p.hw,p.ph+p.sp*t,p.dir,0);
  const s=p.h<pf?1:0,y=.15+Math.abs(Math.sin(t*9*p.sp+p.ph))*.05,u=rain?s:0;
  setM(D.pB,i,o.x,y,o.z,0,s,s,s);setM(D.pH,i,o.x,y,o.z,0,s,s,s);setM(D.pU,i,o.x,y,o.z,0,u,u,u);}
 for(const m of[D.pB,D.pH,D.pU]){m.count=nP;m.instanceMatrix.needsUpdate=true;}
 const ta=t*Math.PI*2/14;for(let i=0;i<6;i++){const a=ta-i*3.5/Rt,x=Math.cos(a)*Rt,z=Math.sin(a)*Rt,ry=Math.atan2(-Math.cos(a),-Math.sin(a));
  setM(D.trB,i,x,2.85,z,ry,3.3,1.05,1);setM(D.trW,i,x,3.3,z,ry,3.02,.3,1.03);}
 D.trB.instanceMatrix.needsUpdate=D.trW.instanceMatrix.needsUpdate=true;
 const span=2*(xe-3);D.boats.forEach((b,i)=>{const x=((b.x0+b.v*t+xe-3)%span+span)%span-(xe-3),f=sm(xe-3,xe-6,Math.abs(x)),dr=b.v>0?1:-1;
  setM(D.bH,i,x,-.08,b.z,b.v>0?0:Math.PI,b.l*f,.3*f,.7*f);setM(D.bC,i,x-dr*.2,.22,b.z,0,b.l*.4*f,.35*f,.5*f);});
 D.bH.instanceMatrix.needsUpdate=D.bC.instanceMatrix.needsUpdate=true;
 const bv=L>.75?0:1,cxb=Math.cos(t*.21)*G*.6,czb=Math.sin(t*.33)*G*.5+zc*.5;
 D.birds.forEach((b,i)=>{const a=t*.6+b.p;dummy.position.set(cxb+b.ox+Math.cos(a)*3,14+b.oy+Math.sin(t*.8+b.p),czb+b.oz+Math.sin(a)*3);
  dummy.rotation.set(0,Math.atan2(-Math.sin(a),Math.cos(a)),0);dummy.scale.set(bv*.7,bv*.7*Math.sin(t*14+b.p*3),bv*.7);dummy.updateMatrix();D.bd.setMatrixAt(i,dummy.matrix);});
 D.bd.instanceMatrix.needsUpdate=true;
 const Lc=RI*2.6,nCl=[7,14,18][wx];let ci=0;
 D.clouds.forEach((cl,c)=>{const x=((cl.x0+cl.v*t+Lc)%(2*Lc)+2*Lc)%(2*Lc)-Lc,f=c<nCl?sm(Lc,Lc*.75,Math.abs(x)):0;
  for(const p of cl.p)setM(D.cl,ci++,x+p[0],cl.y+p[1],cl.z+p[2],0,p[3]*f,p[3]*.6*f,p[3]*f);});
 D.cl.instanceMatrix.needsUpdate=true;
 const pos=D.fw.geometry.attributes.position.array,cl=D.fw.geometry.attributes.color.array;let n=0;
 if(params.fireworks&&!rain)for(const b of D.bursts){const a=t-b.ts;if(a<0||a>3.4)continue;
  if(a<.9){pos.set([b.x,b.y*(1-(1-a/.9)**2),b.z],n*3);cl.set([2,1.5,.8],n*3);n++;}
  else{const s=a-.9,f=Math.max(0,1-s/2.5),r=b.v*(1-Math.exp(-2.4*s));
   for(let p=0;p<90;p++){const j=p*3,q=n*3,tw=f*f*(2.2+Math.sin(s*25+p)*.8);pos[q]=b.x+b.d[j]*r;pos[q+1]=b.y+b.d[j+1]*r-1.1*s*s;pos[q+2]=b.z+b.d[j+2]*r;
    cl[q]=b.c[0]*tw;cl[q+1]=b.c[1]*tw;cl[q+2]=b.c[2]*tw;n++;}}}
 D.fw.geometry.setDrawRange(0,n);D.fw.geometry.attributes.position.needsUpdate=D.fw.geometry.attributes.color.needsUpdate=true;
 if(D.crane){const c=D.crane;c.g.rotation.y=.8+Math.sin(t*.33)*1.4;c.tr.position.x=c.cab.position.x=c.hook.position.x=3+7*(.5+.5*Math.sin(t*.5));
  const l=1.5+c.max*(.5+.5*Math.sin(t*.41+1));c.cab.scale.y=l;c.cab.position.y=-l/2;c.hook.position.y=-l-.2;}
 if(D.ferris){const f=D.ferris;f.wh.rotation.z=t*.3;for(let i=0;i<12;i++){const a=t*.3+i*Math.PI/6;setM(f.cab,i,Math.cos(a)*f.Rw,f.hy+Math.sin(a)*f.Rw,0,0,1,1,1);}f.cab.instanceMatrix.needsUpdate=true;}
 for(const [hp,mp] of D.hands){hp.rotation.z=-(hr%12)/12*Math.PI*2;mp.rotation.z=-(hr%1)*Math.PI*2;}
 D.mills.forEach((m,i)=>m.rotation.z=t*1.8+i);if(D.beam)D.beam.rotation.y=t*1.5;
 const ba=t/30*Math.PI*2+D.bal.p;D.bal.g.position.set(Math.cos(ba)*RI*1.08,21+3*Math.sin(t*.4),Math.sin(ba)*RI*1.08);D.bal.fl.scale.setScalar(.5+.5*Math.abs(Math.sin(t*11)));
 D.rocks.forEach(m=>{m.position.y=m.userData.y+Math.sin(t*.5+m.userData.p)*.8;m.rotation.y=m.userData.p+t*.04;});
 FT.offset.y=(t*1.4)%1;D.rain.visible=rain;rainMat.uniforms.uT.value=t;rainMat.uniforms.uO.value=.25+.25*k1;
}

function camPath(t){const a=t/30*Math.PI*2*.6+.7,k=camera.aspect<1?1.25/camera.aspect**.7:1;
 const r=RI*2.35*k*(1+.06*Math.sin(t*.23)),y=RI*(.85+.12*Math.sin(t*.19+1))*k;
 camera.position.set(Math.cos(a)*r,y,Math.sin(a)*r);camTgt.set(0,-RI*.06,0);camera.lookAt(camTgt);if(controls)controls.target.copy(camTgt);}
function renderAt(t){T=t;update(t);if(VIDEO||cinematic)camPath(t);skyG.position.copy(camera.position);hT.enabled=vT.enabled=params.tilt;composer.render();}
window.renderAt=renderAt;

build();
addEventListener('resize',()=>{sizeAll();if(VIDEO)renderAt(T);});
if(VIDEO){renderAt(T);}
else{
 controls=new OrbitControls(camera,renderer.domElement);controls.enableDamping=true;controls.minDistance=10;controls.maxDistance=RI*6;controls.maxPolarAngle=Math.PI*.85;
 controls.addEventListener('start',()=>{cinematic=false;});
 const mk=(id,txt)=>{const e=document.createElement('div');e.id=id;e.className='hud';e.textContent=txt;document.body.appendChild(e);return e;};
 mk('sig','Sahne: Claude Opus 5.5');const clk=mk('clk','');
 const gui=new GUI({title:'Bir Şehrin Bir Günü'});
 gui.add({f:()=>{seed=((Math.imul(seed,48271)+12345)>>>0)%1000000;params.seed=seed;build();}},'f').name('🎲 Yeniden oluştur');
 gui.add(params,'seed').name('Tohum').listen().onFinishChange(v=>{seed=Math.abs(Math.floor(v))||1;params.seed=seed;build();});
 const f1=gui.addFolder('Şehir');
 f1.add(params,'size',4,9,1).name('Şehir büyüklüğü').onFinishChange(build);
 f1.add(params,'density',.3,1,.05).name('Bina yoğunluğu').onFinishChange(build);
 f1.add(params,'cars',0,400,1).name('Araç sayısı');f1.add(params,'peds',0,600,1).name('Yaya sayısı');
 const f2=gui.addFolder('Zaman');
 f2.add(params,'speed',0,4,.05).name('Gün hızı');
 f2.add({f:()=>{params.play=!params.play;}},'f').name('⏯ Oynat / Duraklat');
 f2.add(params,'hour',0,24,.01).name('Günün saati').listen().onChange(v=>{T=((v-5+24)%24)/24*30;});
 const f3=gui.addFolder('Görünüm');
 f3.add(params,'shadows').name('Gölgeler').onChange(v=>{sun.castShadow=v;});
 f3.add(params,'weather',WEATHER).name('Hava durumu');
 f3.add(params,'fireworks').name('Havai fişek');
 f3.add(params,'tilt').name('Tilt-shift');
 gui.add({f:()=>{cinematic=true;}},'f').name('🎥 Sinematik kamera');
 if(innerWidth<700)gui.close();
 let last=performance.now();
 const frame=now=>{const dt=Math.min(.1,(now-last)/1000);last=now;if(params.play)T=(T+dt*params.speed)%30;
  const hr=(5+T/30*24)%24;params.hour=hr;clk.textContent=String(Math.floor(hr)).padStart(2,'0')+':'+String(Math.floor(hr%1*60)).padStart(2,'0');
  if(!cinematic)controls.update();renderAt(T);requestAnimationFrame(frame);};
 requestAnimationFrame(frame);
}
</script></body></html>
```
