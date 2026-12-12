<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>A video's journey through GitHub repos</title>
<style>
html,body{margin:0;padding:0;width:1920px;height:1080px;overflow:hidden;background:#0d1117;}
canvas{display:block;width:1920px;height:1080px;}
</style>
</head>
<body>
<canvas id="c" width="1920" height="1080"></canvas>
<script>
(function(){
"use strict";
var W=1920,H=1080,DUR=8,LY=540;
var cv=document.getElementById('c'),ctx=cv.getContext('2d');

/* ---------- deterministic PRNG (fixed seed) ---------- */
function mulberry32(a){return function(){a|=0;a=a+0x6D2B79F5|0;var t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};}
var rnd=mulberry32(20240607);

var stars=[],i;
for(i=0;i<140;i++)stars.push({x:rnd()*W,y:rnd()*H,r:0.6+rnd()*1.8,ph:rnd()*6.283,sp:0.5+rnd()*1.5});
var sparks=[];
for(i=0;i<91;i++)sparks.push({ang:rnd()*6.283,spd:70+rnd()*180,life:0.5+rnd()*0.6,size:1.5+rnd()*2.5});
var COLS=48,ROWS=5,levels=[];
for(i=0;i<COLS*ROWS;i++)levels.push(1+Math.floor(rnd()*4));

/* ---------- helpers ---------- */
function clamp(v,a,b){a=a===undefined?0:a;b=b===undefined?1:b;return v<a?a:v>b?b:v;}
function lerp(a,b,k){return a+(b-a)*k;}
function easeIO(k){return k<0.5?4*k*k*k:1-Math.pow(-2*k+2,3)/2;}
function easeOut(k){return 1-Math.pow(1-k,3);}
function easeBack(k){var c1=1.70158,c3=c1+1;return 1+c3*Math.pow(k-1,3)+c1*Math.pow(k-1,2);}
function hexA(h,a){var n=parseInt(h.slice(1),16);return 'rgba('+(n>>16&255)+','+(n>>8&255)+','+(n&255)+','+a+')';}
function mix(h1,h2,k){var a=parseInt(h1.slice(1),16),b=parseInt(h2.slice(1),16);
  return 'rgb('+Math.round(lerp(a>>16&255,b>>16&255,k))+','+Math.round(lerp(a>>8&255,b>>8&255,k))+','+Math.round(lerp(a&255,b&255,k))+')';}
function rr(x,y,w,h,r){ctx.beginPath();ctx.moveTo(x+r,y);ctx.arcTo(x+w,y,x+w,y+h,r);ctx.arcTo(x+w,y+h,x,y+h,r);ctx.arcTo(x,y+h,x,y,r);ctx.arcTo(x,y,x+w,y,r);ctx.closePath();}
var SANS='"Segoe UI",Helvetica,Arial,sans-serif',MONO='ui-monospace,Consolas,"Courier New",monospace';

/* ---------- scene data ---------- */
var ST=[
 {n:'read',   c:'#58a6ff',repo:'repo/reader'},
 {n:'script', c:'#a371f7',repo:'repo/scriptgen'},
 {n:'voice',  c:'#f778ba',repo:'repo/tts-voice'},
 {n:'visuals',c:'#ffa657',repo:'repo/visual-kit'},
 {n:'scenes', c:'#e3b341',repo:'repo/scene-build'},
 {n:'render', c:'#3fb950',repo:'repo/renderer'}
];
for(i=0;i<ST.length;i++)ST[i].x=250+i*200;
var T0=0.7,T1=6.3,SEG=(T1-T0)/7,TS=40,TE=1450;
var PTS=[-90];for(i=0;i<6;i++)PTS.push(ST[i].x);PTS.push(1440);
function arrive(j){return T0+(j+1)*SEG;}
function linkX(t){
  if(t<=T0)return -90;
  if(t>=T1)return 1440;
  var k=(t-T0)/SEG,j=Math.min(6,Math.floor(k));
  return lerp(PTS[j],PTS[j+1],easeIO(k-j));
}

/* ---------- drawing parts ---------- */
function drawBg(t){
  var g=ctx.createLinearGradient(0,0,0,H);g.addColorStop(0,'#0a0e15');g.addColorStop(1,'#0d1117');
  ctx.fillStyle=g;ctx.fillRect(0,0,W,H);
  var rg=ctx.createRadialGradient(W/2,LY,50,W/2,LY,1100);
  rg.addColorStop(0,'rgba(56,139,253,0.10)');rg.addColorStop(1,'rgba(0,0,0,0)');
  ctx.fillStyle=rg;ctx.fillRect(0,0,W,H);
  ctx.strokeStyle='rgba(240,246,252,0.035)';ctx.lineWidth=1;ctx.beginPath();
  var off=(t*12)%60,x,y;
  for(x=-off;x<W;x+=60){ctx.moveTo(x+0.5,0);ctx.lineTo(x+0.5,H);}
  for(y=0;y<H;y+=60){ctx.moveTo(0,y+0.5);ctx.lineTo(W,y+0.5);}
  ctx.stroke();
  for(var k=0;k<stars.length;k++){var s=stars[k];
    var a=0.12+0.25*(0.5+0.5*Math.sin(s.ph+t*s.sp*2));
    ctx.fillStyle='rgba(200,220,255,'+a.toFixed(3)+')';ctx.beginPath();ctx.arc(s.x,s.y,s.r,0,6.283);ctx.fill();}
}

function drawContrib(t){
  var cell=14,gap=4,w=COLS*(cell+gap)-gap,x0=(W-w)/2,y0=870;
  var pal=['#161b22','#0e4429','#006d32','#26a641','#39d353'];
  var intro=easeOut(clamp((t-0.2)/0.6));
  ctx.save();ctx.globalAlpha=intro;
  ctx.font='400 18px '+MONO;ctx.fillStyle='#6e7681';ctx.textAlign='left';
  ctx.fillText('pipeline activity',x0,y0-16);
  for(var c=0;c<COLS;c++)for(var r=0;r<ROWS;r++){
    var lt=T0+(c/COLS)*(T1-T0)+r*0.03;
    var k=clamp((t-lt)/0.25);
    var lv=levels[c*ROWS+r];
    ctx.fillStyle=k>0?mix(pal[0],pal[lv],k):pal[0];
    rr(x0+c*(cell+gap),y0+r*(cell+gap),cell,cell,3);ctx.fill();
  }
  ctx.restore();
}

function drawTitle(t){
  var a=easeOut(clamp(t/0.8));
  ctx.save();ctx.globalAlpha=a;ctx.textAlign='center';
  ctx.fillStyle='#f0f6fc';ctx.font='600 58px '+SANS;
  ctx.fillText("A video's journey through GitHub repos",W/2,170-20*(1-a));
  var n=0;for(var j=0;j<6;j++)if(t>=arrive(j))n++;
  var txt,col='#8b949e';
  if(t<T0+0.15){txt='$ git clone https://github.com/you/your-video';}
  else if(t>=T1+0.2){txt='\u2713 render complete \u2192 video.mp4';col='#3fb950';}
  else if(n===0){txt='$ fetching link\u2026';}
  else{txt='$ '+ST[n-1].n+'  \u2713  ('+n+'/6)';col=ST[n-1].c;}
  ctx.font='400 28px '+MONO;ctx.fillStyle=col;
  ctx.fillText(txt,W/2,232-20*(1-a));
  ctx.restore();
}

function drawTrack(t,lx){
  var intro=easeOut(clamp((t-0.1)/0.6));
  ctx.save();ctx.globalAlpha=intro;ctx.lineCap='round';
  ctx.strokeStyle='#21262d';ctx.lineWidth=8;ctx.beginPath();ctx.moveTo(TS,LY);ctx.lineTo(TE,LY);ctx.stroke();
  ctx.setLineDash([4,22]);ctx.lineDashOffset=-t*60;ctx.strokeStyle='rgba(139,148,158,0.35)';ctx.lineWidth=3;
  ctx.beginPath();ctx.moveTo(TS,LY);ctx.lineTo(TE,LY);ctx.stroke();ctx.setLineDash([]);
  var end=Math.min(lx,TE);
  if(end>TS){
    var g=ctx.createLinearGradient(TS,0,TE,0);
    g.addColorStop(0,'#58a6ff');
    for(var j=0;j<6;j++)g.addColorStop((ST[j].x-TS)/(TE-TS),ST[j].c);
    g.addColorStop(1,'#3fb950');
    ctx.shadowColor='rgba(88,166,255,0.8)';ctx.shadowBlur=20;
    ctx.strokeStyle=g;ctx.lineWidth=8;ctx.beginPath();ctx.moveTo(TS,LY);ctx.lineTo(end,LY);ctx.stroke();
  }
  ctx.restore();
}

function drawIcon(j,c,t,a){
  ctx.strokeStyle=c;ctx.fillStyle=c;ctx.lineWidth=4;ctx.lineCap='round';ctx.lineJoin='round';
  var k;
  switch(j){
  case 0: /* read: document with scan line */
    rr(-20,-26,40,52,6);ctx.stroke();
    for(k=0;k<4;k++){var w=k===3?14:26;ctx.beginPath();ctx.moveTo(-13,-13+k*9);ctx.lineTo(-13+w,-13+k*9);ctx.stroke();}
    if(a>0){var sy=-24+48*((t*1.2)%1);ctx.save();ctx.globalAlpha*=0.8*a;ctx.strokeStyle='#58a6ff';ctx.lineWidth=3;
      ctx.beginPath();ctx.moveTo(-26,sy);ctx.lineTo(26,sy);ctx.stroke();ctx.restore();}
    break;
  case 1: /* script: pencil writing */
    ctx.save();ctx.translate(-2,-8);ctx.rotate(-Math.PI/4);
    rr(-8,-26,16,38,3);ctx.stroke();
    ctx.beginPath();ctx.moveTo(-8,12);ctx.lineTo(0,25);ctx.lineTo(8,12);ctx.stroke();
    ctx.beginPath();ctx.moveTo(-8,-16);ctx.lineTo(8,-16);ctx.stroke();
    ctx.restore();
    var lw=a>0?(0.3+0.7*a)*38:10;
    ctx.beginPath();ctx.moveTo(-26,28);ctx.lineTo(-26+lw,28);ctx.stroke();
    break;
  case 2: /* voice: audio bars */
    var base=[12,24,34,24,12];
    for(k=0;k<5;k++){
      var h=base[k]*(a>0?lerp(0.7,0.45+0.55*Math.abs(Math.sin(t*8+k*1.1)),a):0.7);
      ctx.beginPath();ctx.moveTo(-24+k*12,-h/2);ctx.lineTo(-24+k*12,h/2);ctx.stroke();}
    break;
  case 3: /* visuals: picture */
    rr(-28,-22,56,44,6);ctx.stroke();
    ctx.beginPath();ctx.arc(12,-8,6,0,6.283);ctx.fill();
    ctx.beginPath();ctx.moveTo(-22,16);ctx.lineTo(-8,0);ctx.lineTo(3,10);ctx.lineTo(11,3);ctx.lineTo(22,16);ctx.stroke();
    break;
  case 4: /* scenes: clapperboard */
    rr(-28,-8,56,34,4);ctx.stroke();
    ctx.save();ctx.translate(-28,-10);ctx.rotate(-0.35*(1-a));
    rr(0,-12,56,11,3);ctx.stroke();
    for(k=0;k<3;k++){ctx.beginPath();ctx.moveTo(12+k*15,-12);ctx.lineTo(6+k*15,-1);ctx.stroke();}
    ctx.restore();
    break;
  case 5: /* render: play + spinning ring */
    ctx.beginPath();ctx.moveTo(-10,-18);ctx.lineTo(20,0);ctx.lineTo(-10,18);ctx.closePath();ctx.fill();
    if(a>0){ctx.save();ctx.globalAlpha*=a;ctx.rotate(t*2.5);ctx.setLineDash([7,9]);ctx.lineWidth=3;
      ctx.beginPath();ctx.arc(0,0,38,0,6.283);ctx.stroke();ctx.restore();}
    break;
  }
}

function drawStation(j,t){
  var s=ST[j],ta=arrive(j),x=s.x,y=LY,R=64;
  var a=easeOut(clamp((t-ta+0.12)/0.35));
  var intro=easeOut(clamp((t-0.15-j*0.08)/0.5));
  if(intro<=0)return;
  var age=t-ta;
  ctx.save();ctx.globalAlpha=intro;ctx.translate(x,y);
  if(age>0&&age<1){ctx.strokeStyle=hexA(s.c,((1-age)*0.8).toFixed(3));ctx.lineWidth=4;
    ctx.beginPath();ctx.arc(0,0,R+age*95,0,6.283);ctx.stroke();}
  var bump=1+0.12*Math.sin(Math.PI*clamp((t-ta+0.12)/0.4));
  var sc=(0.85+0.15*intro)*bump;ctx.scale(sc,sc);
  if(a>0){var gg=ctx.createRadialGradient(0,0,R*0.5,0,0,R*2.4);
    gg.addColorStop(0,hexA(s.c,0.45*a));gg.addColorStop(1,hexA(s.c,0));
    ctx.fillStyle=gg;ctx.beginPath();ctx.arc(0,0,R*2.4,0,6.283);ctx.fill();}
  ctx.fillStyle='#161b22';ctx.beginPath();ctx.arc(0,0,R,0,6.283);ctx.fill();
  if(a>0){var fg=ctx.createRadialGradient(0,-R*0.4,4,0,0,R);
    fg.addColorStop(0,hexA(s.c,0.55*a));fg.addColorStop(1,hexA(s.c,0.12*a));
    ctx.fillStyle=fg;ctx.beginPath();ctx.arc(0,0,R,0,6.283);ctx.fill();}
  ctx.lineWidth=4;ctx.strokeStyle=mix('#30363d',s.c,a);ctx.beginPath();ctx.arc(0,0,R,0,6.283);ctx.stroke();
  drawIcon(j,mix('#6e7681','#ffffff',a),t,a);
  ctx.restore();

  ctx.save();ctx.textAlign='center';
  ctx.globalAlpha=intro;ctx.font='600 20px '+MONO;ctx.fillStyle=mix('#484f58',s.c,a);
  ctx.fillText(String(j+1).padStart(2,'0'),x,y-R-30);
  if(a<1){ctx.globalAlpha=intro*(1-a)*0.6;ctx.fillStyle='#21262d';rr(x-50,y+R+32,100,16,8);ctx.fill();}
  if(a>0){
    ctx.globalAlpha=intro*a;
    ctx.font='600 36px '+SANS;ctx.fillStyle='#f0f6fc';ctx.fillText(s.n,x,y+R+58+14*(1-a));
    ctx.font='400 17px '+MONO;ctx.fillStyle='#8b949e';ctx.fillText(s.repo,x,y+R+88+14*(1-a));
  }
  ctx.restore();
}

function drawSparks(t){
  for(var j=0;j<7;j++){
    var tb=j<6?arrive(j):T1+0.1,cx=j<6?ST[j].x:1462,col=j<6?ST[j].c:'#3fb950';
    var age0=t-tb;if(age0<0||age0>1.2)continue;
    for(var k=0;k<13;k++){
      var p=sparks[j*13+k],age=age0;if(age>p.life)continue;
      var d=p.spd*age*(1-age/(2*p.life));
      var px=cx+Math.cos(p.ang)*d,py=LY+Math.sin(p.ang)*d;
      ctx.fillStyle=hexA(col,(1-age/p.life).toFixed(3));
      ctx.beginPath();ctx.arc(px,py,p.size,0,6.283);ctx.fill();
    }
  }
}

function drawLink(t,lx){
  var alpha=1,sc=1;
  if(t>T1){var k=clamp((t-T1)/0.35);alpha=1-k;sc=1-0.6*k;}
  if(alpha<=0||lx<-140)return;
  var v=(lx-linkX(Math.max(0,t-0.1)))/0.1;
  var len=clamp(v*0.35,20,320);
  ctx.save();ctx.globalAlpha=alpha;
  var tg=ctx.createLinearGradient(lx-len,0,lx,0);
  tg.addColorStop(0,'rgba(88,166,255,0)');tg.addColorStop(1,'rgba(121,192,255,0.85)');
  ctx.fillStyle=tg;ctx.beginPath();ctx.moveTo(lx-len,LY);
  ctx.quadraticCurveTo(lx-len*0.3,LY-14,lx,LY-18);ctx.lineTo(lx,LY+18);
  ctx.quadraticCurveTo(lx-len*0.3,LY+14,lx-len,LY);ctx.fill();
  ctx.translate(lx,LY);ctx.scale(sc,sc);
  var gl=ctx.createRadialGradient(0,0,6,0,0,70);
  gl.addColorStop(0,'rgba(200,225,255,0.55)');gl.addColorStop(1,'rgba(88,166,255,0)');
  ctx.fillStyle=gl;ctx.beginPath();ctx.arc(0,0,70,0,6.283);ctx.fill();
  ctx.fillStyle='#0d1117';ctx.beginPath();ctx.arc(0,0,38,0,6.283);ctx.fill();
  ctx.strokeStyle='#79c0ff';ctx.lineWidth=3;ctx.stroke();
  ctx.save();ctx.rotate(-Math.PI/4+0.08*Math.sin(t*6));
  ctx.shadowColor='rgba(121,192,255,0.9)';ctx.shadowBlur=14;
  ctx.strokeStyle='#e6f1ff';ctx.lineWidth=6;
  rr(-30,-10,36,20,10);ctx.stroke();
  rr(-6,-10,36,20,10);ctx.stroke();
  ctx.restore();
  ctx.font='500 18px '+MONO;ctx.textAlign='center';ctx.fillStyle='#c9d1d9';
  ctx.fillText('github.com/\u2026',0,-56);
  ctx.restore();
}

function drawFinal(t){
  var k=clamp((t-6.15)/0.75);if(k<=0)return;
  var e=easeBack(k),al=clamp(k*1.6),cx=1670,cy=LY,w=400,h=225;
  ctx.save();ctx.globalAlpha=al;ctx.translate(cx,cy);var s=0.4+0.6*e;ctx.scale(s,s);
  ctx.shadowColor='rgba(63,185,80,0.7)';ctx.shadowBlur=50;ctx.fillStyle='#0d1117';
  rr(-w/2-10,-h/2-10,w+20,h+64,16);ctx.fill();ctx.shadowBlur=0;
  ctx.strokeStyle='#3fb950';ctx.lineWidth=3;ctx.stroke();
  ctx.save();rr(-w/2,-h/2,w,h,8);ctx.clip();
  var sky=ctx.createLinearGradient(0,-h/2,0,h/2);
  sky.addColorStop(0,'#1f6feb');sky.addColorStop(0.6,'#a371f7');sky.addColorStop(1,'#f778ba');
  ctx.fillStyle=sky;ctx.fillRect(-w/2,-h/2,w,h);
  var vt=Math.max(0,t-6.6);
  ctx.fillStyle='#ffd33d';ctx.beginPath();ctx.arc(-60+vt*40,10-vt*22,30,0,6.283);ctx.fill();
  var x;
  ctx.fillStyle='#3b2a6b';ctx.beginPath();ctx.moveTo(-w/2,h/2);
  for(x=-w/2;x<=w/2;x+=10)ctx.lineTo(x,40+18*Math.sin(x*0.02+vt*0.8));
  ctx.lineTo(w/2,h/2);ctx.closePath();ctx.fill();
  ctx.fillStyle='#161b22';ctx.beginPath();ctx.moveTo(-w/2,h/2);
  for(x=-w/2;x<=w/2;x+=10)ctx.lineTo(x,72+14*Math.sin(x*0.03+1-vt*1.2));
  ctx.lineTo(w/2,h/2);ctx.closePath();ctx.fill();
  ctx.restore();
  var pa=1-clamp((t-6.9)/0.4);
  if(pa>0){ctx.globalAlpha=al*pa;ctx.fillStyle='rgba(255,255,255,0.92)';
    ctx.beginPath();ctx.arc(0,0,34,0,6.283);ctx.fill();
    ctx.fillStyle='#0d1117';ctx.beginPath();ctx.moveTo(-10,-16);ctx.lineTo(18,0);ctx.lineTo(-10,16);ctx.closePath();ctx.fill();
    ctx.globalAlpha=al;}
  var prog=clamp((t-6.9)/1.1);
  ctx.fillStyle='#30363d';rr(-w/2,h/2+16,w,8,4);ctx.fill();
  if(prog>0){ctx.fillStyle='#3fb950';rr(-w/2,h/2+16,Math.max(8,w*prog),8,4);ctx.fill();
    ctx.fillStyle='#ffffff';ctx.beginPath();ctx.arc(-w/2+w*prog,h/2+20,7,0,6.283);ctx.fill();}
  ctx.font='500 18px '+MONO;ctx.fillStyle='#c9d1d9';ctx.textAlign='left';
  ctx.fillText('video.mp4',-w/2,h/2+46);
  ctx.textAlign='right';ctx.fillStyle='#8b949e';
  ctx.fillText('0:'+String(Math.floor(prog*8)).padStart(2,'0')+' / 0:08',w/2,h/2+46);
  ctx.restore();
  var la=easeOut(clamp((t-6.6)/0.5));
  if(la>0){ctx.save();ctx.globalAlpha=la;ctx.textAlign='center';
    ctx.font='600 30px '+SANS;ctx.fillStyle='#3fb950';
    ctx.fillText('\u2713 finished video',cx,cy-h/2-40-10*(1-la));ctx.restore();}
}

/* ---------- the single frame function ---------- */
function seek(t){
  t=Number(t);if(!isFinite(t))t=0;t=clamp(t,0,DUR);
  ctx.setTransform(1,0,0,1,0,0);ctx.globalAlpha=1;ctx.shadowBlur=0;ctx.shadowColor='rgba(0,0,0,0)';ctx.setLineDash([]);
  ctx.clearRect(0,0,W,H);
  var lx=linkX(t);
  drawBg(t);
  drawContrib(t);
  drawTitle(t);
  drawTrack(t,lx);
  for(var j=0;j<6;j++)drawStation(j,t);
  drawSparks(t);
  drawLink(t,lx);
  drawFinal(t);
}

var manual=false,autoCall=false;
window.seek=function(t){if(!autoCall)manual=true;seek(t);};
window.seek(0);manual=false;

/* ---------- real-time preview: call seek with wall-clock time ---------- */
var start=performance.now();
function tick(now){
  if(manual)return;
  autoCall=true;window.seek(((now-start)/1000)%DUR);autoCall=false;
  requestAnimationFrame(tick);
}
requestAnimationFrame(tick);
})();
</script>
</body>
</html>