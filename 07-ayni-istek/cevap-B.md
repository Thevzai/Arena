```html
<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>A video's journey through GitHub repos</title>
<style>
html,body{margin:0;padding:0;width:1920px;height:1080px;overflow:hidden;background:#F4E2CF;}
canvas{display:block;width:1920px;height:1080px;}
</style>
</head>
<body>
<canvas id="c" width="1920" height="1080"></canvas>
<script>
(function(){
const W=1920,H=1080;
const PAPER='#F4E2CF',INK='#181313',ACC='#6E0DB0';
const HEAD='"Rowan", "Nunito", sans-serif';
const LAB='"Futura", "Century Gothic", sans-serif';
const c=document.getElementById('c');
const ctx=c.getContext('2d');
let B=0; /* line-boil frame index, derived from t only */

/* ---------- deterministic helpers ---------- */
function hash(n){const x=Math.sin(n*12.9898+78.233)*43758.5453;return x-Math.floor(x);}
function j(s){return hash(s+B*17.17)-0.5;}
function mulberry(a){return function(){a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};}
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const prog=(t,a,b)=>clamp((t-a)/(b-a),0,1);
const eo=x=>1-Math.pow(1-x,3);
const eio=x=>x<0.5?4*x*x*x:1-Math.pow(-2*x+2,3)/2;
const back=x=>{const k=1.70158,k3=k+1;return 1+k3*Math.pow(x-1,3)+k*Math.pow(x-1,2);};
function pulse(t,t0,d,amt){const p=(t-t0)/d;if(p<0||p>1)return 1;return 1+amt*Math.sin(Math.PI*p);}
function font(f){ctx.font=f;ctx.letterSpacing='0px';}

/* ---------- hand-drawn geometry ---------- */
function densify(pts,closed,step){
  const out=[],n=pts.length,segs=closed?n:n-1;
  for(let i=0;i<segs;i++){
    const a=pts[i],b=pts[(i+1)%n];
    const d=Math.hypot(b[0]-a[0],b[1]-a[1]);
    const m=Math.max(1,Math.ceil(d/step));
    for(let k=0;k<m;k++){const u=k/m;out.push([a[0]+(b[0]-a[0])*u,a[1]+(b[1]-a[1])*u]);}
  }
  const e=closed?pts[0]:pts[n-1];
  out.push([e[0],e[1]]);
  return out;
}
function jitter(pts,amp,seed){return pts.map((p,i)=>[p[0]+amp*j(seed+i*1.7),p[1]+amp*j(seed+i*2.3+99)]);}
function trace(pts,frac){
  let L=0;const ls=[0];
  for(let i=1;i<pts.length;i++){L+=Math.hypot(pts[i][0]-pts[i-1][0],pts[i][1]-pts[i-1][1]);ls.push(L);}
  const target=L*frac;
  ctx.moveTo(pts[0][0],pts[0][1]);
  for(let i=1;i<pts.length;i++){
    if(ls[i]<=target){ctx.lineTo(pts[i][0],pts[i][1]);}
    else{const u=(target-ls[i-1])/((ls[i]-ls[i-1])||1);
      ctx.lineTo(pts[i-1][0]+(pts[i][0]-pts[i-1][0])*u,pts[i-1][1]+(pts[i][1]-pts[i-1][1])*u);break;}
  }
}
function sk(pts,o){
  o=o||{};const frac=o.frac==null?1:o.frac;if(frac<=0)return;
  const closed=!!o.closed,w=o.w||4,amp=o.amp==null?1.6:o.amp,seed=o.seed||1;
  const d=densify(pts,closed,o.step||16);
  ctx.strokeStyle=o.color||INK;ctx.lineCap='round';ctx.lineJoin='round';
  for(let pass=0;pass<2;pass++){
    const q=jitter(d,amp*(pass?1.5:1),seed+pass*71.3);
    if(closed)q[q.length-1]=q[0];
    ctx.beginPath();trace(q,frac);
    ctx.lineWidth=pass?Math.max(1.2,w*0.45):w;ctx.stroke();
  }
}
function fillPts(pts,color,seed,amp){
  const q=jitter(densify(pts,true,18),amp==null?1.4:amp,seed);q[q.length-1]=q[0];
  ctx.beginPath();q.forEach((p,i)=>i?ctx.lineTo(p[0],p[1]):ctx.moveTo(p[0],p[1]));
  ctx.closePath();ctx.fillStyle=color;ctx.fill();
}
function circ(cx,cy,r,n){n=n||Math.max(14,Math.round(r*0.6));const a=[];
  for(let i=0;i<n;i++){const t=i/n*Math.PI*2-Math.PI/2;a.push([cx+Math.cos(t)*r,cy+Math.sin(t)*r]);}return a;}
function rrect(x,y,w,h,r){const a=[];
  const cs=[[x+w-r,y+r,-Math.PI/2],[x+w-r,y+h-r,0],[x+r,y+h-r,Math.PI/2],[x+r,y+r,Math.PI]];
  for(const q of cs){for(let k=0;k<=6;k++){const t=q[2]+k/6*Math.PI/2;a.push([q[0]+Math.cos(t)*r,q[1]+Math.sin(t)*r]);}}
  return a;}
/* soft paper shadow made only of a small dot pattern */
function dotShadow(pts,dx,dy,seed,sp){
  sp=sp||8;let x0=1e9,y0=1e9,x1=-1e9,y1=-1e9;
  for(const p of pts){x0=Math.min(x0,p[0]);y0=Math.min(y0,p[1]);x1=Math.max(x1,p[0]);y1=Math.max(y1,p[1]);}
  ctx.save();
  const q=jitter(densify(pts,true,18),1.4,seed);q[q.length-1]=q[0];
  ctx.beginPath();q.forEach((p,i)=>i?ctx.lineTo(p[0]+dx,p[1]+dy):ctx.moveTo(p[0]+dx,p[1]+dy));
  ctx.closePath();ctx.clip();
  ctx.beginPath();
  for(let y=Math.floor((y0+dy)/sp)*sp;y<=y1+dy+sp;y+=sp){
    const odd=(Math.round(y/sp)&1)?sp/2:0;
    for(let x=Math.floor((x0+dx)/sp)*sp-odd;x<=x1+dx+sp;x+=sp){ctx.moveTo(x+1.6,y);ctx.arc(x,y,1.6,0,6.2832);}
  }
  ctx.fillStyle=INK;ctx.fill();ctx.restore();
}
function slideText(text,x,y,p,f,align,size,ls){
  if(p<=0)return;
  ctx.save();ctx.font=f;ctx.letterSpacing=ls||'0px';ctx.textAlign=align;ctx.textBaseline='alphabetic';
  const w=ctx.measureText(text).width;
  const lx=align==='right'?x-w:(align==='center'?x-w/2:x);
  ctx.beginPath();ctx.rect(lx-14,y-size*1.15,w+28,size*1.5);ctx.clip();
  ctx.fillStyle=INK;ctx.fillText(text,x,y+(1-eo(p))*size*1.5);
  ctx.restore();
}
function tag(x,y,text,sc,seed,px){
  if(sc<=0.01)return;
  ctx.save();ctx.translate(x,y);ctx.scale(sc,sc);
  font('700 '+px+'px '+LAB);
  const w=ctx.measureText(text).width+46,h=px+26;
  const R=rrect(-w/2,-h/2,w,h,h/2);
  dotShadow(R,7,7,seed);fillPts(R,PAPER,seed+1);sk(R,{closed:true,w:3.5,seed:seed+2});
  ctx.fillStyle=INK;ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(text,0,2);
  ctx.restore();
}

/* ---------- scene data ---------- */
const ST=[{k:'read',n:'01'},{k:'script',n:'02'},{k:'voice',n:'03'},{k:'visuals',n:'04'},{k:'scenes',n:'05'},{k:'render',n:'06'}];
const NODES=[[-140,560],[300,604],[496,516],[692,604],[888,516],[1084,604],[1280,516],[1640,560]];
const FX=1640,FY=560,FW=380,FH=214;
const TR=densify(NODES,false,4);const TL=[0];
for(let i=1;i<TR.length;i++)TL.push(TL[i-1]+Math.hypot(TR[i][0]-TR[i-1][0],TR[i][1]-TR[i-1][1]));
const NL=[0];for(let i=1;i<NODES.length;i++)NL.push(NL[i-1]+Math.hypot(NODES[i][0]-NODES[i-1][0],NODES[i][1]-NODES[i-1][1]));
const LTOT=NL[NL.length-1];
const A=[1.7,2.45,3.2,3.95,4.7,5.45]; /* arrival time at each station */
const KEYS=[[1.0,0]];
for(let i=0;i<6;i++){KEYS.push([A[i],NL[i+1]]);KEYS.push([A[i]+0.25,NL[i+1]]);}
KEYS.push([6.2,NL[7]]);
const CAPS=['a link drops in from the left','read: the repo gets studied','script: the story gets written','voice: the script is spoken','visuals: pictures get drawn','scenes: shots are cut together','render: every frame is baked','done: a finished video'];
const CT=[1.0].concat(A,[6.25]);
const rng=mulberry(20261201);const GR=[];
for(let i=0;i<4200;i++)GR.push([rng()*W,rng()*H,rng()<0.85?1:2,rng()<0.42?0:1]);

function linkS(t){
  if(t<=KEYS[0][0])return KEYS[0][1];
  for(let k=1;k<KEYS.length;k++){
    if(t<=KEYS[k][0]){const a=KEYS[k-1],b=KEYS[k];const u=(t-a[0])/(b[0]-a[0]);return a[1]+(b[1]-a[1])*eio(u);}
  }
  return KEYS[KEYS.length-1][1];
}
function pointAt(s){
  s=clamp(s,0,TL[TL.length-1]);let lo=0,hi=TL.length-1;
  while(hi-lo>1){const m=(lo+hi)>>1;if(TL[m]<=s)lo=m;else hi=m;}
  const a=TR[lo],b=TR[hi];const u=(s-TL[lo])/((TL[hi]-TL[lo])||1);
  return[a[0]+(b[0]-a[0])*u,a[1]+(b[1]-a[1])*u];
}

/* ---------- layers ---------- */
function drawGrid(){
  ctx.beginPath();
  for(let y=-44;y<H+60;y+=44)for(let x=-44;x<W+60;x+=44){ctx.moveTo(x+1.3,y);ctx.arc(x,y,1.3,0,6.2832);}
  ctx.fillStyle=INK;ctx.fill();
}
function drawGrain(){
  ctx.fillStyle=INK;for(const g of GR)if(!g[3])ctx.fillRect(g[0],g[1],g[2],g[2]);
  ctx.fillStyle=PAPER;for(const g of GR)if(g[3])ctx.fillRect(g[0],g[1],g[2],g[2]);
}
function drawTitle(t){
  slideText('FIG. 07 \u2014 A LINK BECOMES A VIDEO',110,95,prog(t,0,0.45),'700 24px '+LAB,'left',24,'4px');
  slideText('A video\u2019s journey',110,170,prog(t,0.1,0.6),'800 74px '+HEAD,'left',74);
  slideText('through GitHub repos.',110,250,prog(t,0.22,0.72),'800 74px '+HEAD,'left',74);
  const up=prog(t,0.7,1.2);
  if(up>0){
    font('800 74px '+HEAD);
    const x0=110+ctx.measureText('through ').width,w=ctx.measureText('GitHub repos').width;
    const pts=[];for(let k=0;k<=12;k++)pts.push([x0+w*k/12,286+Math.sin(k*1.4)*4]);
    sk(pts,{w:6,color:ACC,frac:eio(up),seed:900,step:12});
  }
}
function drawCounter(t){
  const ap=prog(t,0.25,0.75);if(ap<=0)return;
  let n=0,lastA=-9;A.forEach(a=>{if(t>=a){n++;lastA=a;}});
  slideText('STATIONS LIT',1810,95,ap,'700 24px '+LAB,'right',24,'4px');
  ctx.save();const s=pulse(t,lastA,0.4,0.25);ctx.translate(1810,170);ctx.scale(s,s);
  slideText(n+'/6',0,0,prog(t,0.35,0.85),'800 74px '+HEAD,'right',74);ctx.restore();
  for(let i=0;i<6;i++){
    const bs=back(prog(t,0.45+i*0.05,0.8+i*0.05));if(bs<=0.01)continue;
    const bx=1610+i*34,by=200;
    ctx.save();ctx.translate(bx+13,by+13);ctx.scale(bs,bs);
    const R=rrect(-13,-13,26,26,5);
    if(t>=A[i]){const fp=back(prog(t,A[i],A[i]+0.3));if(fp>0.01){ctx.save();ctx.scale(fp,fp);fillPts(R,ACC,700+i);ctx.restore();}}
    sk(R,{closed:true,w:3,seed:710+i,step:8});
    ctx.restore();
  }
}
function drawTrack(t,ls){
  const dp=eio(prog(t,0.2,1.5));if(dp<=0)return;
  if(ls>1)sk(NODES,{w:10,color:ACC,frac:ls/LTOT,seed:41,amp:1});
  sk(NODES,{w:3,frac:dp,seed:42,amp:1.4});
  ctx.strokeStyle=INK;ctx.lineWidth=2.5;ctx.lineCap='round';ctx.beginPath();
  for(let s=20;s<dp*LTOT;s+=38){
    const p=pointAt(s),pa=pointAt(s-3),pb=pointAt(s+3);
    const ang=Math.atan2(pb[1]-pa[1],pb[0]-pa[0]);const nx=-Math.sin(ang),ny=Math.cos(ang);
    const k=s*0.37,a=9+j(k)*2;
    ctx.moveTo(p[0]+nx*a+j(k+1)*2,p[1]+ny*a+j(k+2)*2);
    ctx.lineTo(p[0]-nx*a+j(k+3)*2,p[1]-ny*a+j(k+4)*2);
  }
  ctx.stroke();
}
function drawLink(t,ls){
  if(t<0.95||t>6.25)return;
  const p=pointAt(ls),pa=pointAt(ls-24),pb=pointAt(ls+24);
  const ang=Math.atan2(pb[1]-pa[1],pb[0]-pa[0]);
  const v=(ls-linkS(t-0.04))/0.04;const mv=clamp(v/400,0,1);
  ctx.save();ctx.translate(p[0],p[1]+Math.sin(t*14)*2*mv);ctx.rotate(ang+Math.sin(t*7)*0.05);
  if(v>120){
    const len=Math.min(110,v*0.12);
    ctx.strokeStyle=INK;ctx.lineWidth=3;ctx.lineCap='round';ctx.beginPath();
    [-16,0,16].forEach((yy,k)=>{const off=k===1?0:14,l=k===1?len:len*0.7;ctx.moveTo(-82-off,yy);ctx.lineTo(-82-off-l,yy);});
    ctx.stroke();
  }
  const L1=rrect(-64,-18,76,36,18),L2=rrect(-12,-18,76,36,18);
  [L1,L2].forEach((L,k)=>{
    sk(L,{closed:true,w:15,seed:70+k*5,amp:1});
    ctx.beginPath();L.forEach((q,i)=>i?ctx.lineTo(q[0],q[1]):ctx.moveTo(q[0],q[1]));ctx.closePath();
    ctx.strokeStyle=ACC;ctx.lineWidth=7;ctx.lineJoin='round';ctx.stroke();
  });
  ctx.restore();
}
function drawIcon(i,t,lit){
  const sd=100+i*20;const o={w:4,seed:sd,amp:1.1,step:8};
  ctx.save();
  if(i===0){
    sk([[0,-13],[-30,-19],[-30,17],[0,23]],Object.assign({},o,{closed:true}));
    sk([[0,-13],[30,-19],[30,17],[0,23]],Object.assign({},o,{closed:true,seed:sd+5}));
    sk([[-24,-7],[-7,-4]],Object.assign({},o,{w:3,seed:sd+9}));
    sk([[-24,3],[-7,6]],Object.assign({},o,{w:3,seed:sd+11}));
    sk([[24,-7],[7,-4]],Object.assign({},o,{w:3,seed:sd+13}));
    sk([[24,3],[7,6]],Object.assign({},o,{w:3,seed:sd+15}));
  }else if(i===1){
    sk(rrect(-20,-27,40,54,5),Object.assign({},o,{closed:true}));
    [[-11,11,-13],[-11,11,-3],[-11,11,7],[-11,3,17]].forEach((l,k)=>sk([[l[0],l[2]],[l[1],l[2]]],Object.assign({},o,{w:3,seed:sd+k*7})));
  }else if(i===2){
    sk(rrect(-10,-32,20,34,10),Object.assign({},o,{closed:true}));
    const u=[];for(let k=0;k<=10;k++){const a=k/10*Math.PI;u.push([18*Math.cos(a),-8+18*Math.sin(a)]);}
    sk(u,Object.assign({},o,{seed:sd+3}));
    sk([[0,10],[0,22]],Object.assign({},o,{seed:sd+5}));
    sk([[-11,23],[11,23]],Object.assign({},o,{seed:sd+7}));
    if(lit>0){
      ctx.strokeStyle=INK;ctx.lineWidth=3;ctx.lineCap='round';
      for(let k=0;k<2;k++){const ph=(t*2.5+k*0.5)%1,r=24+ph*16;
        ctx.beginPath();ctx.arc(0,-14,r,-0.6,0.6);ctx.stroke();
        ctx.beginPath();ctx.arc(0,-14,r,Math.PI-0.6,Math.PI+0.6);ctx.stroke();}
    }
  }else if(i===3){
    sk(rrect(-28,-22,56,44,5),Object.assign({},o,{closed:true}));
    sk([[-22,16],[-8,-4],[1,7],[10,-1],[22,16]],Object.assign({},o,{w:3.5,seed:sd+3}));
    sk(circ(11,-11,5,10),Object.assign({},o,{closed:true,w:3,seed:sd+6}));
  }else if(i===4){
    sk(rrect(-26,-4,52,30,4),Object.assign({},o,{closed:true}));
    sk([[-26,6],[26,6]],Object.assign({},o,{w:3,seed:sd+2}));
    [[-18,-12],[-4,2],[10,16]].forEach((s,k)=>sk([[s[0],-4],[s[1],6]],Object.assign({},o,{w:3,seed:sd+4+k})));
    const open=lit>0?-0.38*(0.5+0.5*Math.cos(t*10)):-0.38;
    ctx.save();ctx.translate(-26,-6);ctx.rotate(open);
    sk(rrect(0,-11,52,11,3),Object.assign({},o,{closed:true,w:3.5,seed:sd+9}));
    [8,22,36].forEach((x,k)=>sk([[x,-11],[x+6,0]],Object.assign({},o,{w:3,seed:sd+11+k})));
    ctx.restore();
  }else{
    ctx.rotate(t*(0.5+2.5*lit));
    sk(circ(0,0,15,18),Object.assign({},o,{closed:true}));
    sk(circ(0,0,5,10),Object.assign({},o,{closed:true,w:3,seed:sd+4}));
    ctx.strokeStyle=INK;ctx.lineWidth=7;ctx.lineCap='round';ctx.beginPath();
    for(let k=0;k<8;k++){const a=k*Math.PI/4;ctx.moveTo(Math.cos(a)*18,Math.sin(a)*18);ctx.lineTo(Math.cos(a)*26,Math.sin(a)*26);}
    ctx.stroke();
  }
  ctx.restore();
}
function drawStation(i,t){
  const n=NODES[i+1],up=(i%2===1);
  const ap=prog(t,0.35+i*0.12,0.8+i*0.12);if(ap<=0)return;
  const s=back(ap)*pulse(t,A[i],0.45,0.22);if(s<=0.01)return;
  const bob=Math.sin(t*2.2+i*1.3)*3;
  const lit=prog(t,A[i]-0.05,A[i]+0.25);
  ctx.save();ctx.translate(n[0],n[1]+bob);ctx.scale(s,s);
  const C=circ(0,0,60,36);
  dotShadow(C,9,9,i*10+1);fillPts(C,PAPER,i*10+2);
  if(lit>0)sk(circ(0,0,78,44),{closed:true,w:9,color:ACC,frac:lit,seed:i*10+3,amp:1.2});
  sk(C,{closed:true,w:4.5,seed:i*10+4});
  drawIcon(i,t,lit);
  font('700 22px '+LAB);ctx.fillStyle=INK;ctx.textAlign='center';ctx.textBaseline='middle';
  ctx.fillText(ST[i].n,0,up?102:-102);
  ctx.restore();
  if(t>=A[i])tag(n[0],n[1]+bob+(up?-120:120),ST[i].k,back(prog(t,A[i],A[i]+0.4)),300+i*10,30);
}
function drawPlaceholder(t){
  const ph=prog(t,0.9,1.4),out=prog(t,5.35,5.55);
  if(ph<=0||out>=1)return;
  const s=back(ph)*(1-eio(out));if(s<=0.01)return;
  ctx.save();ctx.translate(FX,FY);ctx.scale(s,s);
  const R=rrect(-FW/2,-FH/2,FW,FH,14);
  fillPts(R,PAPER,530);
  ctx.setLineDash([16,13]);sk(R,{closed:true,w:3,seed:531});ctx.setLineDash([]);
  ctx.save();ctx.translate(0,-8);ctx.rotate(Math.sin(t*3)*0.1);
  font('800 96px '+HEAD);ctx.fillStyle=INK;ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText('?',0,0);
  ctx.restore();
  font('700 24px '+LAB);ctx.fillStyle=INK;ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText('final cut',0,72);
  ctx.restore();
}
function drawFrame(t){
  const fp=prog(t,5.5,5.95);if(fp<=0)return;
  const s=back(fp)*pulse(t,6.25,0.45,0.1);
  const lf=-FW/2,rt=FW/2,top=-FH/2,bot=FH/2;
  if(s>0.01){
    ctx.save();ctx.translate(FX,FY);ctx.scale(s,s);
    const R=rrect(lf,top,FW,FH,14);
    dotShadow(R,12,12,501);fillPts(R,PAPER,502);
    ctx.fillStyle=INK;
    for(let x=lf+16;x<rt-24;x+=28){ctx.fillRect(x,top+7,12,10);ctx.fillRect(x,bot-17,12,10);}
    sk([[lf,top+24],[rt,top+24]],{w:3,seed:510});
    sk([[lf,bot-24],[rt,bot-24]],{w:3,seed:511});
    ctx.save();ctx.beginPath();ctx.rect(lf+3,top+26,FW-6,FH-52);ctx.clip();
    const cp=prog(t,5.85,6.45);
    const hills=[[lf+4,55],[lf+70,20],[lf+140,45],[lf+200,8],[lf+270,38],[lf+330,18],[rt-4,40]];
    const hp=prog(t,6.3,6.75);
    if(hp>0){ctx.save();ctx.beginPath();ctx.rect(lf,top,FW*hp,FH);ctx.clip();
      dotShadow(hills.concat([[rt-4,90],[lf+4,90]]),0,0,512,10);ctx.restore();}
    sk(hills,{w:3.5,frac:cp,seed:513});
    const ss=back(prog(t,6.0,6.4));
    if(ss>0.01){
      ctx.save();ctx.translate(lf+290,-40-12*prog(t,7,8));ctx.scale(ss,ss);
      sk(circ(0,0,17,16),{closed:true,w:3.5,seed:514});
      ctx.rotate(t*0.6);ctx.strokeStyle=INK;ctx.lineWidth=3;ctx.lineCap='round';ctx.beginPath();
      for(let k=0;k<8;k++){const a=k*Math.PI/4;ctx.moveTo(Math.cos(a)*24,Math.sin(a)*24);ctx.lineTo(Math.cos(a)*31,Math.sin(a)*31);}
      ctx.stroke();ctx.restore();
    }
    if(t>7.0){
      const bx=lf+40+(t-7)*200,by=-48+Math.sin(t*6)*4,f=Math.sin(t*20)*3;
      sk([[bx-11,by-5+f],[bx,by+2],[bx+11,by-5+f]],{w:3,seed:515,step:6});
    }
    ctx.restore();
    sk(R,{closed:true,w:6,seed:520});
    const pb=prog(t,6.2,6.55),pbo=prog(t,6.95,7.2);
    if(pb>0&&pbo<1){
      const ps=back(pb)*(1-eio(pbo));
      if(ps>0.01){
        ctx.save();ctx.scale(ps,ps);
        const P=circ(0,0,40,28);
        fillPts(P,ACC,521);sk(P,{closed:true,w:4,seed:522});
        const T=[[-12,-18],[20,0],[-12,18]];
        fillPts(T,PAPER,523,0.8);sk(T,{closed:true,w:3.5,seed:524,step:8});
        ctx.restore();
      }
    }
    ctx.restore();
  }
  /* burst on arrival */
  const bp=prog(t,6.22,6.7);
  if(bp>0&&bp<1){
    const e=Math.sin(Math.PI*bp);
    ctx.strokeStyle=INK;ctx.lineWidth=4;ctx.lineCap='round';ctx.beginPath();
    for(let k=0;k<14;k++){
      const a=k/14*Math.PI*2+0.2,rx=FW/2+34+bp*40,ry=FH/2+30+bp*40;
      const ox=FX+Math.cos(a)*rx,oy=FY+Math.sin(a)*ry,L=34*e;
      ctx.moveTo(ox,oy);ctx.lineTo(ox+Math.cos(a)*L,oy+Math.sin(a)*L);
    }
    ctx.stroke();
  }
  /* progress bar + timecode */
  const ba=prog(t,5.95,6.4);
  if(ba>0){
    const by=FY+FH/2+36,x0=FX-FW/2;
    sk(rrect(x0,by-9,FW,18,9),{closed:true,w:3,frac:eio(ba),seed:540});
    const pp=prog(t,7.0,7.95);
    if(pp>0){
      const R=rrect(x0+4,by-5,Math.max(10,(FW-8)*pp),10,5);
      ctx.beginPath();R.forEach((q,i)=>i?ctx.lineTo(q[0],q[1]):ctx.moveTo(q[0],q[1]));ctx.closePath();
      ctx.fillStyle=ACC;ctx.fill();
    }
    if(ba>=0.5){
      font('700 22px '+LAB);ctx.fillStyle=INK;ctx.textBaseline='middle';
      ctx.textAlign='left';ctx.fillText('0:0'+Math.min(8,Math.floor(pp*8))+' / 0:08',x0,by+36);
      ctx.textAlign='right';ctx.fillText('final.mp4',x0+FW,by+36);
    }
  }
}
function drawStamp(t){
  const sp=prog(t,7.15,7.4);if(sp<=0)return;
  const s=(1.8-0.8*eo(sp))*pulse(t,7.6,0.35,0.12);
  const sx=FX+110,sy=FY-FH/2-40;
  ctx.save();ctx.translate(sx,sy);ctx.rotate(-0.14);ctx.scale(s,s);
  const R=rrect(-95,-36,190,72,16);
  dotShadow(R,8,8,601);fillPts(R,PAPER,602);
  sk(R,{closed:true,w:5,seed:603});
  sk(rrect(-84,-26,168,52,10),{closed:true,w:2,seed:604});
  font('800 44px '+HEAD);ctx.fillStyle=INK;ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText('DONE!',0,2);
  ctx.restore();
  const bp=prog(t,7.33,7.7);
  if(bp>0&&bp<1){
    const e=Math.sin(Math.PI*bp);
    ctx.strokeStyle=INK;ctx.lineWidth=4;ctx.lineCap='round';ctx.beginPath();
    for(let k=0;k<9;k++){
      const a=-Math.PI*0.95+k/8*Math.PI*0.9,r=118+bp*30,L=26*e;
      const ox=sx+Math.cos(a)*r,oy=sy+Math.sin(a)*r*0.6;
      ctx.moveTo(ox,oy);ctx.lineTo(ox+Math.cos(a)*L,oy+Math.sin(a)*L*0.6);
    }
    ctx.stroke();
  }
}
function drawCaption(t){
  if(t<1.0)return;
  let cur=0;for(let k=0;k<CT.length;k++)if(t>=CT[k])cur=k;
  const p=eo(prog(t,CT[cur],CT[cur]+0.35));
  const ap=prog(t,1.0,1.3);
  sk([[110,913],[150,913]],{w:4,seed:800,frac:ap,step:8});
  if(ap>=1)sk([[137,901],[151,913],[137,925]],{w:4,seed:801,step:6});
  ctx.save();ctx.beginPath();ctx.rect(160,872,1300,68);ctx.clip();
  font('700 36px '+LAB);ctx.fillStyle=INK;ctx.textAlign='left';ctx.textBaseline='alphabetic';
  ctx.fillText(CAPS[cur],172,926+(1-p)*64);
  if(cur>0&&p<1)ctx.fillText(CAPS[cur-1],172,926-p*64);
  ctx.restore();
}
function drawRuler(t){
  const p=eio(prog(t,0.3,1.3));if(p<=0)return;
  const x0=110,x1=1810,y=1000;
  sk([[x0,y],[x1,y]],{w:3,frac:p,seed:950,step:20});
  ctx.strokeStyle=INK;ctx.lineWidth=2.5;ctx.lineCap='round';ctx.beginPath();
  for(let k=0;k<=32;k++){
    if(k/32>p)break;const x=x0+(x1-x0)*k/32,hh=k%4===0?16:7;
    ctx.moveTo(x+j(k*3.1)*1.5,y);ctx.lineTo(x+j(k*3.1+1)*1.5,y-hh);
  }
  ctx.stroke();
  font('700 20px '+LAB);ctx.fillStyle=INK;ctx.textAlign='center';ctx.textBaseline='top';
  for(let k=0;k<=8;k++){if(k/8>p)break;ctx.fillText(k+'s',x0+(x1-x0)*k/8,y+12);}
  ctx.beginPath();
  A.forEach(a=>{if(a/8<=p){const x=x0+(x1-x0)*a/8;ctx.moveTo(x+4,y-28);ctx.arc(x,y-28,4,0,6.2832);}});
  ctx.fill();
  const mx=x0+(x1-x0)*clamp(t/8,0,1);
  ctx.beginPath();ctx.moveTo(mx-11,y-36);ctx.lineTo(mx+11,y-36);ctx.lineTo(mx,y-13);ctx.closePath();
  ctx.fillStyle=ACC;ctx.fill();ctx.strokeStyle=INK;ctx.lineWidth=2.5;ctx.lineJoin='round';ctx.stroke();
}

/* ---------- the single frame function ---------- */
function render(t){
  t=clamp(+t||0,0,8);B=Math.floor(t*10);
  ctx.setTransform(1,0,0,1,0,0);ctx.setLineDash([]);ctx.globalAlpha=1;
  ctx.fillStyle=PAPER;ctx.fillRect(0,0,W,H);
  const ls=linkS(t),lp=pointAt(ls);
  const z=(1.035-0.035*eo(prog(t,0,1.4)))*pulse(t,6.25,0.5,0.03);
  const cx=-(clamp(lp[0],0,1650)-825)*0.02+Math.sin(t*0.8)*3,cy=Math.sin(t*1.1+1)*3;
  ctx.translate(W/2,H/2);ctx.scale(z,z);ctx.translate(-W/2+cx,-H/2+cy);
  drawGrid();drawTitle(t);drawCounter(t);drawTrack(t,ls);drawPlaceholder(t);drawLink(t,ls);
  for(let i=0;i<6;i++)drawStation(i,t);
  drawFrame(t);drawStamp(t);drawCaption(t);drawRuler(t);
  ctx.setTransform(1,0,0,1,0,0);drawGrain();
}

/* seek(t) draws the exact frame for t (0..8 s). External calls stop the preview loop. */
let playing=true,internal=false,start=null;
window.seek=function(t){if(!internal)playing=false;render(t);};
function loop(now){
  if(!playing)return;
  if(start===null)start=now;
  internal=true;window.seek(((now-start)/1000)%8);internal=false;
  requestAnimationFrame(loop);
}
render(0);
requestAnimationFrame(loop);
})();
</script>
</body>
</html>
```