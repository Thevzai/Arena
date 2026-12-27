/* VADİ — gölgelendiriciler. */
(function () {
'use strict';
const V = window.VADI;

/* ------------------------------------------------------------------ ortak */
const LIGHT = `
uniform vec3 uCam, uSun, uSunCol, uSkyAmb, uGndAmb, uHazeAmb, uBeacon;
uniform float uTime, uBeaconI;
uniform mat4 uSM0, uSM1;
uniform sampler2DShadow uShadow0, uShadow1;
uniform vec2 uShTexel;
uniform float uShRes;
uniform sampler2D uNoise2;
uniform sampler3D uNoise3;

float phaseHG(float c){ float d = 1.3844 - 1.24*c; return 0.6156/(d*sqrt(d)); }
vec3 hazeColor(vec3 dir){ return uHazeAmb + uSunCol*0.085*min(phaseHG(dot(dir,uSun)), 8.5); }

float farShadow(vec3 wp){
  vec3 c = (uSM1*vec4(wp,1.0)).xyz;
  vec3 a = abs(c*2.0-1.0);
  if(max(a.x,max(a.y,a.z)) > 0.985) return 1.0;
  return textureLod(uShadow1, c, 0.0);
}
float sunShadow(vec3 wp, vec3 n){
  vec3 c0 = (uSM0*vec4(wp + n*uShTexel.x*1.8, 1.0)).xyz;
  vec3 a0 = abs(c0*2.0-1.0);
  float w = smoothstep(0.80, 0.96, max(a0.x,max(a0.y,a0.z)));
  float px = 1.0/uShRes, s0 = 0.0, s1 = 0.0;
  if(w < 1.0){
    for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++)
      s0 += textureLod(uShadow0, vec3(c0.xy + vec2(float(x),float(y))*px*1.35, c0.z), 0.0);
    s0 /= 9.0;
  }
  if(w > 0.0){
    vec3 c1 = (uSM1*vec4(wp + n*uShTexel.y*1.6, 1.0)).xyz;
    vec3 a1 = abs(c1*2.0-1.0);
    float m = max(a1.x,max(a1.y,a1.z));
    if(m > 0.985) s1 = 1.0;
    else {
      s1 += textureLod(uShadow1, vec3(c1.xy + vec2( 0.6, 0.3)*px, c1.z), 0.0);
      s1 += textureLod(uShadow1, vec3(c1.xy + vec2(-0.3, 0.6)*px, c1.z), 0.0);
      s1 += textureLod(uShadow1, vec3(c1.xy + vec2(-0.6,-0.3)*px, c1.z), 0.0);
      s1 += textureLod(uShadow1, vec3(c1.xy + vec2( 0.3,-0.6)*px, c1.z), 0.0);
      s1 = mix(s1*0.25, 1.0, smoothstep(0.86,0.985,m));
    }
  }
  return mix(s0, s1, w);
}
vec3 ambientAt(vec3 n){
  vec3 a = mix(uGndAmb, uSkyAmb, n.y*0.5+0.5);
  vec3 sh = normalize(vec3(uSun.x, 0.25, uSun.z));
  a += uSunCol*0.055*max(dot(n,sh)*0.6+0.4, 0.0);
  a += uSunCol*vec3(1.0,0.78,0.52)*0.040*max(dot(n,-sh)*0.7+0.3, 0.0);
  return a;
}
vec3 beaconAt(vec3 wp, vec3 n){
  vec3 b = uBeacon + vec3(0.0,7.0,0.0) - wp; float d2 = dot(b,b);
  return vec3(0.52,0.13,1.0)*uBeaconI*max(dot(n,b/sqrt(d2+0.01))*0.65+0.35,0.0)/(1.0+d2/700.0);
}
vec3 shadeRough(vec3 alb, vec3 n, vec3 gn, float ao, vec3 wp){
  float ndl = max(dot(n,uSun),0.0)*smoothstep(-0.06,0.10,dot(gn,uSun));
  float dif = ndl > 0.0 ? pow(ndl, 0.86) : 0.0;
  float sh = dif > 0.0 ? sunShadow(wp, gn) : 0.0;
  return alb*(uSunCol*dif*sh*(0.55+0.45*ao) + ambientAt(n)*ao + beaconAt(wp,n)*ao);
}
`;

/* ------------------------------------------------------------------ tam ekran */
const FSV = z => `
out vec2 vUV;
void main(){ vec2 p = vec2(float((gl_VertexID<<1)&2), float(gl_VertexID&2)); vUV = p; gl_Position = vec4(p*2.0-1.0, ${z}, 1.0); }
`;

/* ------------------------------------------------------------------ doku üretimi */
const GEN = `
in vec2 vUV; out vec4 o;
float h21(vec2 p){ vec3 q = fract(vec3(p.xyx)*0.1031); q += dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
vec2 h22(vec2 p){ vec3 q = fract(vec3(p.xyx)*vec3(0.1031,0.1030,0.0973)); q += dot(q,q.yzx+33.33); return fract((q.xx+q.yz)*q.zy); }
float gr(vec2 i, vec2 f, vec2 c, vec2 per, float sd){
  float a = 6.2831853*h21(mod(i+c,per)+sd);
  return dot(vec2(cos(a),sin(a)), f-c);
}
float gn(vec2 p, vec2 per, float sd){
  vec2 i = floor(p), f = p-i; vec2 u = f*f*f*(f*(f*6.0-15.0)+10.0);
  return 1.4*mix(mix(gr(i,f,vec2(0.0,0.0),per,sd), gr(i,f,vec2(1.0,0.0),per,sd), u.x),
                 mix(gr(i,f,vec2(0.0,1.0),per,sd), gr(i,f,vec2(1.0,1.0),per,sd), u.x), u.y);
}
float fb(vec2 uv, vec2 f, float sd, int oct){
  float s = 0.0, a = 0.5;
  for(int i=0;i<oct;i++){ s += a*gn(uv*f, f, sd+float(i)*7.3); f *= 2.0; a *= 0.5; }
  return s;
}
vec3 wor(vec2 p, vec2 per, float sd){
  vec2 i = floor(p), f = p-i; float d1 = 9.0, d2 = 9.0, id = 0.0;
  for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){
    vec2 c = vec2(float(x),float(y)); vec2 k = mod(i+c,per)+sd;
    vec2 r = c + 0.1 + 0.8*h22(k) - f; float d = dot(r,r);
    if(d<d1){ d2 = d1; d1 = d; id = h21(k+17.0); } else if(d<d2) d2 = d;
  }
  return vec3(sqrt(d1), sqrt(d2), id);
}
`;
const rockGenF = GEN + `
uniform float uRes, uStr;
float H(vec2 uv){
  vec2 w = uv + 0.022*vec2(fb(uv,vec2(5.0),3.0,3), fb(uv,vec2(5.0),11.0,3));
  float h = 0.52 + 0.42*fb(w, vec2(4.0,5.0), 1.0, 7);
  /* katman çizgileri yalnız dik yüzeylerin dokusunda; zemin dokusunda uStr = 0 */
  h += uStr*0.10*gn(w*vec2(3.0,22.0), vec2(3.0,22.0), 5.0);
  h += uStr*0.05*gn(w*vec2(5.0,61.0), vec2(5.0,61.0), 8.0);
  vec3 a = wor(w*13.0, vec2(13.0), 2.0);
  float r = 0.12 + 0.30*fract(a.z*7.13);
  h -= 0.20*(1.0-smoothstep(r*0.35, r, a.x))*step(0.74, a.z);
  vec3 b = wor(w*37.0, vec2(37.0), 6.0);
  h -= 0.09*(1.0-smoothstep(0.10,0.34,b.x))*step(0.66,b.z);
  vec3 p = wor(uv*24.0, vec2(24.0), 9.0);
  h += 0.10*(1.0-smoothstep(0.12,0.36,p.x))*step(0.74,p.z);
  h += 0.020*gn(uv*150.0, vec2(150.0), 40.0);
  return clamp(h, 0.0, 1.0);
}
void main(){
  vec2 uv = fract(vUV); float e = 1.0/uRes;
  float h = H(uv), hx = H(uv+vec2(e,0.0))-h, hy = H(uv+vec2(0.0,e))-h;
  vec3 n = normalize(vec3(-hx*uRes*0.030, -hy*uRes*0.030, 1.0));
  vec3 p = wor(uv*24.0, vec2(24.0), 9.0);
  float v = 0.5 + 0.8*fb(uv, vec2(6.0), 55.0, 5) + 0.22*(1.0-smoothstep(0.12,0.36,p.x))*step(0.74,p.z)*(fract(p.z*31.0)-0.45);
  o = vec4(n.xy*0.5+0.5, h, clamp(v,0.0,1.0));
}
`;
const noiseGenF = GEN + `
void main(){
  vec2 uv = fract(vUV);
  float a = 0.5+0.95*fb(uv,vec2(4.0),1.0,6), b = 0.5+0.95*fb(uv,vec2(8.0),23.0,6), c = 0.5+0.95*fb(uv,vec2(16.0),47.0,5);
  float d = 0.5+0.7*gn(uv*96.0,vec2(96.0),71.0);
  o = clamp(vec4(a,b,c,d),0.0,1.0);
}
`;

/* ------------------------------------------------------------------ gökyüzü */
const skyF = LIGHT + `
uniform vec3 uFwd, uRX, uRY;
in vec2 vUV; out vec4 o;
float rn(float a, float f, float k){ return textureLod(uNoise2, vec2(a*f+k, k*0.37), 0.0).r; }
void main(){
  vec2 q = vUV*2.0-1.0;
  vec3 d = normalize(uFwd + q.x*uRX + q.y*uRY);
  float c = dot(d,uSun), el = d.y, aa = max(fwidth(el)*1.1, 0.0004);
  vec3 hz = hazeColor(d);
  vec3 zen = uSkyAmb*vec3(0.80,0.71,0.63) + uSunCol*0.014;
  float up = max(el,0.0);
  vec3 col = mix(hz, zen, 1.0-exp(-up*3.4));
  col += uSunCol*0.16*exp(-(1.0-c)*38.0)*exp(-up*1.2) + uSunCol*0.9*exp(-(1.0-c)*900.0);
  /* ince, yüksek bulutlar */
  vec2 cu = d.xz/(up+0.10);
  float n1 = texture(uNoise2, cu*vec2(0.050,0.019)+uTime*vec2(0.00035,0.00015)).r;
  float n2 = texture(uNoise2, cu*vec2(0.19,0.055)+0.31).g;
  float cl = smoothstep(0.50,0.84, n1*0.74+n2*0.36)*smoothstep(0.02,0.17,up);
  vec3 cc = hz*0.70 + uSunCol*(0.17 + 0.42*pow(max(c,0.0),5.0));
  col = mix(col, cc, cl*0.80);
  col += uSunCol*14.0*pow(smoothstep(0.99980,0.99998,c),1.6);
  /* Erciyes ve ufuk sırtları */
  float az = atan(d.x,-d.z);
  float da = az-0.46;
  float jag = rn(az,1.6,0.21)-0.5, jag2 = rn(az,5.0,0.63)-0.5;
  float hE = 0.098*exp(-pow(abs(da)/0.17,1.18)) + jag*0.010*exp(-abs(da)*2.0) + jag2*0.004;
  float dh = az+1.62;
  hE = max(hE, 0.060*exp(-pow(abs(dh)/0.15,1.2)) + jag*0.008);
  float mE = 1.0-smoothstep(hE-aa,hE+aa,el);
  float rib = textureLod(uNoise2, vec2(az*2.2+el*3.0, el*2.6), 0.0).g-0.5;
  float snow = smoothstep(0.046,0.060, el+rib*0.030);
  float lit = 1.0-smoothstep(-0.05,0.03, da+rib*0.16);
  vec3 mt = mix(vec3(0.30,0.24,0.19), vec3(0.84,0.77,0.69), snow)*(uSkyAmb*0.85 + uSunCol*0.34*lit);
  col = mix(col, mix(mt, hz, 0.50), mE);
  float h1 = 0.006+0.030*rn(az,0.42,0.13)+0.007*jag2;
  col = mix(col, mix(vec3(0.24,0.18,0.14)*uSkyAmb, hz, 0.70), 1.0-smoothstep(h1-aa,h1+aa,el));
  float h2 = -0.006+0.022*rn(az,0.75,0.71)+0.004*jag;
  col = mix(col, mix(vec3(0.20,0.15,0.11)*uSkyAmb, hz, 0.82), 1.0-smoothstep(h2-aa,h2+aa,el));
  col = mix(hz, col, smoothstep(-0.045,-0.004,el));
  o = vec4(col,1.0);
}
`;

/* ------------------------------------------------------------------ kaya */
const terrainV = `
layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in vec4 aX;
uniform mat4 uVP;
out vec3 vW; out vec3 vN; out vec4 vA; flat out vec4 vI;
void main(){ vW = aP; vN = aN; vA = aX; vI = vec4(0.5,-9999.0,0.5,0.0); gl_Position = uVP*vec4(aP,1.0); }
`;
const chimV = `
layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in vec4 aX;
layout(location=4) in vec4 iA; layout(location=5) in vec4 iB;
uniform mat4 uVP;
out vec3 vW; out vec3 vN; out vec4 vA; flat out vec4 vI;
void main(){
  float c = cos(iA.w), s = sin(iA.w);
  vec3 l = vec3(aP.x*iB.x, aP.y*iB.y, aP.z*iB.x);
  vW = vec3(c*l.x+s*l.z, l.y, -s*l.x+c*l.z) + iA.xyz;
  vec3 n = aN/vec3(iB.x,iB.y,iB.x);
  vN = normalize(vec3(c*n.x+s*n.z, n.y, -s*n.x+c*n.z));
  vA = aX; vI = vec4(iB.z, iA.y, iB.w, 0.0);
  gl_Position = uVP*vec4(vW,1.0);
}
`;
const rockF = kind => LIGHT + `
#define KIND ${kind}
uniform sampler2D uRockT, uGroundT; uniform vec3 uTunO, uTunF, uTunR;
in vec3 vW; in vec3 vN; in vec4 vA; flat in vec4 vI; out vec4 o;
void tri(vec3 q, vec3 dx, vec3 dy, vec3 bw, out vec3 dn, out vec2 ha){
  dn = vec3(0.0); ha = vec2(0.0);
  if(bw.x>0.02){ vec4 t = textureGrad(uRockT,q.zy,dx.zy,dy.zy); vec2 m = t.xy*2.0-1.0; dn += bw.x*vec3(0.0,m.y,m.x); ha += bw.x*t.zw; }
  if(bw.y>0.02){ vec4 t = textureGrad(uGroundT,q.xz,dx.xz,dy.xz); vec2 m = t.xy*2.0-1.0; dn += bw.y*vec3(m.x,0.0,m.y); ha += bw.y*t.zw; }
  if(bw.z>0.02){ vec4 t = textureGrad(uRockT,q.xy,dx.xy,dy.xy); vec2 m = t.xy*2.0-1.0; dn += bw.z*vec3(m.x,m.y,0.0); ha += bw.z*t.zw; }
}
void main(){
  vec3 gn = normalize(vN); vec3 dx = dFdx(vW), dy = dFdy(vW);
  float dist = length(uCam-vW);
  vec3 bw = pow(abs(gn),vec3(5.0)); bw /= bw.x+bw.y+bw.z;
  vec3 d1, d2, d3 = vec3(0.0); vec2 h1, h2, h3 = vec2(0.5);
  tri(vW/14.3, dx/14.3, dy/14.3, bw, d1, h1);
  tri(vW/3.37+vec3(0.31,0.17,0.53), dx/3.37, dy/3.37, bw, d2, h2);
  float cls = 1.0-smoothstep(9.0,34.0,dist);
  if(cls>0.0) tri(vW/0.83+vec3(0.13,0.71,0.29), dx/0.83, dy/0.83, bw, d3, h3);

  float nl = textureLod(uNoise3, vW*0.0051, 0.0).r;
  float nm = textureLod(uNoise3, vW*0.027+0.4, 0.0).r;
  vec4 gA = texture(uNoise2, vW.xz*0.0043), gB = texture(uNoise2, vW.xz*0.029), gC = texture(uNoise2, vW.xz*0.23);

  vec3 n = normalize(gn + d1*0.95 + d2*0.62 + d3*0.42*cls);

  /* tüf katmanları: yatay, hafif dalgalı bantlar */
  float st = vW.y + (nl-0.5)*26.0 + (nm-0.5)*4.0;
  float b1 = texture(uNoise2, vec2(st*0.0085, 0.31)).r;
  float b2 = texture(uNoise2, vec2(st*0.043, 0.73)).g;
  float b3 = texture(uNoise2, vec2(st*0.19, 0.12)).b;
  vec3 c = mix(vec3(0.640,0.545,0.420), vec3(0.575,0.405,0.240), smoothstep(0.36,0.66,b1));
  c = mix(c, vec3(0.540,0.330,0.225), smoothstep(0.52,0.76,b2)*0.72);
  c = mix(c, vec3(0.430,0.375,0.305), smoothstep(0.56,0.80,1.0-b1)*0.62);
  c *= 0.90+0.20*b3;

  /* yüzeyden aşağı inen koyu akıntı izleri */
  float steep = 1.0-smoothstep(0.35,0.75,abs(gn.y));
  float sx = texture(uNoise2, vec2(vW.z*0.038, vW.y*0.0045), 1.6).g, sz = texture(uNoise2, vec2(vW.x*0.038+0.4, vW.y*0.0045), 1.6).g;
  float str = (sx*bw.x + sz*bw.z)/max(bw.x+bw.z,0.001);
  c *= mix(vec3(1.0), vec3(0.62,0.56,0.52), smoothstep(0.52,0.78,str)*steep*0.60);
  c *= mix(vec3(1.0), vec3(1.14,1.10,1.02), (1.0-smoothstep(0.24,0.44,str))*steep*0.7);

  float hh = h1.x*0.55 + h2.x*0.45;
  c *= 0.52 + 0.90*hh;
  c *= 0.84 + 0.32*mix(h1.y,h2.y,0.5);
  c *= mix(1.0, 0.70+0.58*h3.x, cls*0.8);
  c *= vec3(1.0+0.16*(vI.x-0.5), 1.0, 1.0-0.18*(vI.x-0.5))*(0.88+0.24*vI.z);
  float ao = vA.x*mix(0.70,1.0,smoothstep(0.18,0.55,hh));

  /* kum, saman rengi kuru ot, ince çakıl */
  float gw = smoothstep(0.34,0.70,gA.r*0.62+gB.r*0.38);
  vec3 g = mix(vec3(0.560,0.430,0.290), vec3(0.355,0.290,0.150), gw);
  g = mix(g, vec3(0.460,0.275,0.165), smoothstep(0.46,0.74,gA.g)*0.55);
  g *= 0.74 + 0.52*gB.g;
  float tuft = texture(uNoise2, vW.xz*0.61).a*0.55 + gC.b*0.45;
  g = mix(g, vec3(0.330,0.265,0.120), smoothstep(0.53,0.66, tuft+(gw-0.5)*0.20)*0.72*(0.30+0.70*gw));
  g *= 0.66+0.62*h2.x; g *= mix(1.0, 0.66+0.68*h3.x, cls);
  float gm;
#if KIND == 0
  gm = smoothstep(0.70,0.90, gn.y + (h1.x-0.5)*0.30 + (nm-0.5)*0.12);
  g = mix(g, vec3(0.660,0.560,0.430)*(0.72+0.5*h2.x), vA.y*0.8);
  /* plato: sürülmüş, ekilmiş, nadasa bırakılmış tarlalar ve aralarında toprak yollar */
  float fw0 = max(vA.z, 0.62*smoothstep(0.945,0.985,gn.y)*(1.0-smoothstep(0.02,0.20,vA.y))*step(vW.y,250.0));
  if(fw0 > 0.01){
    float zs = vA.z>0.3 ? 1.0 : 2.3;   /* vadi tabanındaki bağlar daha küçük parsellerdir */
    vec2 q = zs*(mat2(0.88,0.47,-0.47,0.88)*(vW.xz + 34.0*(textureLod(uNoise2,vW.xz*0.0011,0.0).rg-0.5)));
    float rw = floor(q.y/118.0), hr = fract(sin(rw*12.9898)*43758.55);
    float wd = 90.0+130.0*hr, qx = q.x/wd + hr*7.0, cx = floor(qx);
    float id = fract(sin(dot(vec2(cx,rw),vec2(41.7,289.3)))*43758.55), id2 = fract(id*57.31);
    vec2 fr = vec2(fract(qx)*wd, fract(q.y/118.0)*118.0); vec2 ed = min(fr, vec2(wd,118.0)-fr);
    float e = min(ed.x,ed.y);
    vec3 fc = id<0.24 ? vec3(0.610,0.470,0.255) : id<0.44 ? vec3(0.370,0.250,0.155) : id<0.62 ? vec3(0.500,0.395,0.235) : id<0.80 ? vec3(0.640,0.520,0.345) : vec3(0.390,0.320,0.165);
    float ph = (id2<0.5?q.x:q.y)*2.6/zs, fw = fwidth(ph);
    fc *= 1.0 + 0.16*sin(ph)*(1.0-smoothstep(0.7,2.2,fw));
    fc *= (0.80+0.40*gB.g)*(0.80+0.36*h2.x);
    float aw = max(fwidth(q.y),0.4);
    fc = mix(fc, vec3(0.300,0.235,0.120)*(0.7+0.6*gC.b), (1.0-smoothstep(2.2,2.6+aw,e))*0.75);
    fc = mix(fc, vec3(0.670,0.560,0.410), (1.0-smoothstep(1.4,1.8+aw,abs(fr.y-5.0)))*step(0.55,hr)*0.9);
    float keep = smoothstep(0.24,0.44, gA.g*0.6+nm*0.4)*smoothstep(0.86,0.965,gn.y);
    g = mix(g, fc, fw0*keep*0.88);
  }
#elif KIND == 1
  c = mix(c, vec3(0.290,0.222,0.168)*(0.55+0.95*hh)*(0.80+0.4*b3), smoothstep(0.35,0.65,vA.y)*0.92);
  gm = (1.0-smoothstep(1.0,9.0, vW.y-vI.y-3.0+(nm-0.5)*9.0+(h1.x-0.5)*3.0))*0.9;
  gm = max(gm, smoothstep(0.72,0.95,n.y)*0.45);
#elif KIND == 3
  c = mix(c, vec3(0.470,0.375,0.275)*(0.50+0.95*hh), 0.55);
  gm = max(smoothstep(0.80,0.98,n.y)*0.40, (1.0-smoothstep(0.35,0.75,vA.x))*0.55);
#else
  gm = smoothstep(0.74,0.95,n.y)*0.72;
#endif
  vec3 alb = mix(c, g, gm);
  n = normalize(mix(n, normalize(gn + d2*0.45 + d3*0.4*cls), gm*0.6));
  vec3 lit = shadeRough(alb, n, gn, ao, vW);
#if KIND == 0 || KIND == 2
  /* tüneldeki kandillerin duvara, tavana ve yere vuran ışığı */
  vec3 tq = vW-uTunO; float tw = dot(tq,uTunF);
  if(abs(tw)<62.0 && abs(dot(tq,uTunR))<46.0){
    float lw = clamp(floor(tw/10.0+0.5),-3.0,3.0)*10.0;
    for(int k=-1;k<=1;k+=2) for(int j=-1;j<=1;j++){
      vec3 lp = uTunO + uTunF*clamp(lw+float(j)*10.0,-30.0,30.0) + uTunR*float(k)*21.0 + vec3(0.0,11.0,0.0);
      vec3 l = lp-vW; float d2 = dot(l,l); float fl = 0.84+0.16*sin(uTime*7.0+lw+float(j*3+k)*2.0);
      lit += alb*vec3(3.4,1.55,0.44)*fl*max(dot(n,l/sqrt(d2+0.01))*0.7+0.3,0.0)*7.0/(9.0+d2);
    }
  }
#endif
  o = vec4(lit, 1.0);
}
`;

/* ------------------------------------------------------------------ kaya oyma pencere */
const winV = `
layout(location=0) in vec2 aP; layout(location=4) in vec4 iA; layout(location=5) in vec4 iB;
uniform mat4 uVP; uniform vec3 uCam;
out vec2 vQ; out vec3 vT; out vec3 vW; flat out vec3 vNn; flat out float vL;
void main(){
  vec3 n = iB.xyz; vec3 r = normalize(cross(vec3(0.0,1.0,0.0),n)); vec3 u = cross(n,r);
  vQ = vec2(aP.x*1.3, aP.y*1.75+0.08);
  vW = iA.xyz + (r*vQ.x + u*vQ.y)*iA.w;
  vec3 v = uCam-vW; vT = vec3(dot(v,r),dot(v,u),dot(v,n));
  vNn = n; vL = iB.w;
  gl_Position = uVP*vec4(vW,1.0);
}
`;
const winF = LIGHT + `
in vec2 vQ; in vec3 vT; in vec3 vW; flat in vec3 vNn; flat in float vL; out vec4 o;
float arch(vec2 q){ float d = q.y>0.45 ? length(q-vec2(0.0,0.45))-0.92 : abs(q.x)-0.92; return max(d, -1.35-q.y); }
void main(){
  float d = arch(vQ);
  if(d > 0.24) discard;
  vec3 t = normalize(vT);
  vec3 amb = ambientAt(vNn);
  vec3 rock = vec3(0.56,0.44,0.31);
  vec3 col;
  float fl = 0.82+0.18*sin(uTime*7.0+vW.x*3.0)*sin(uTime*4.3+vW.y);
  vec3 lamp = vec3(3.0,1.45,0.42)*vL*fl;
  if(d > 0.0){
    float sh = sunShadow(vW,vNn);
    float bev = smoothstep(0.0,0.10,d);
    col = rock*mix(0.45,1.05,bev)*(uSunCol*max(dot(vNn,uSun),0.0)*sh + amb) + lamp*0.05*(1.0-bev);
  } else {
    vec2 h = vQ - t.xy/max(t.z,0.12)*1.9;
    float di = arch(h);
    if(di < 0.0) col = rock*(amb*0.05 + lamp*0.55*exp(-dot(h-vec2(0.2,-0.5),h-vec2(0.2,-0.5))*0.9));
    else {
      float dep = clamp(-d/max(-d+di,0.001),0.0,1.0);
      col = rock*(amb*mix(0.42,0.06,dep) + lamp*mix(0.08,0.38,dep));
    }
  }
  o = vec4(col,1.0);
}
`;

/* ------------------------------------------------------------------ balon */
const balloonV = `
layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in vec2 aX;
layout(location=4) in vec4 iA; layout(location=5) in vec4 iB;
uniform mat4 uVP; uniform float uTime;
out vec3 vW; out vec3 vN; out vec3 vL; out vec2 vG; flat out vec4 vI;
void main(){
  vec3 p = aP; float rip = sin(aP.y*9.0+aX.x*20.0+uTime*1.7+iB.w*20.0)*0.004*smoothstep(0.2,1.2,-aP.y);
  p.xz *= 1.0+rip;
  vW = p*iA.w + iA.xyz; vN = aN; vL = aP; vG = aX; vI = iB;
  gl_Position = uVP*vec4(vW,1.0);
}
`;
const balloonF = LIGHT + `
in vec3 vW; in vec3 vN; in vec3 vL; in vec2 vG; flat in vec4 vI; out vec4 o;
vec3 pal(float i){
  int k = int(mod(i,8.0));
  if(k==0) return vec3(0.76,0.64,0.46); if(k==1) return vec3(0.46,0.155,0.070);
  if(k==2) return vec3(0.66,0.390,0.090); if(k==3) return vec3(0.150,0.080,0.050);
  if(k==4) return vec3(0.60,0.445,0.285); if(k==5) return vec3(0.370,0.110,0.050);
  if(k==6) return vec3(0.78,0.510,0.150); return vec3(0.52,0.285,0.150);
}
void main(){
  float s = vI.x, g = floor(vG.x*24.0), f = fract(vG.x*24.0), v = vG.y;
  vec3 A = pal(floor(s*8.0)), B = pal(floor(s*8.0)+1.0+floor(fract(s*37.0)*5.0)), C = pal(floor(fract(s*91.0)*8.0));
  float kind = floor(fract(s*53.0)*5.0);
  vec3 alb;
  if(kind<1.0) alb = mod(floor(g/2.0),2.0)<1.0 ? A : B;
  else if(kind<2.0){ float z = v*9.0 + abs(f-0.5)*1.0 + mod(g,2.0)*0.0; alb = v>0.30&&v<0.70 ? (mod(floor(z),2.0)<1.0 ? B : C) : A; }
  else if(kind<3.0) alb = mod(floor((g + v*14.0)/4.0),2.0)<1.0 ? A : B;
  else if(kind<4.0){ alb = mod(g,6.0)<3.0 ? A : B; if(abs(v-0.50)<0.075) alb = C; if(abs(abs(v-0.50)-0.095)<0.010) alb = pal(3.0); }
  else { float dd = abs(f-0.5)+abs(fract(v*7.0)-0.5); alb = dd<0.34 ? B : A; if(v>0.80) alb = C; }
  if(v<0.055) alb = pal(3.0);
  float seam = 1.0-smoothstep(0.0,0.035,min(f,1.0-f));
  alb *= 1.0-0.35*seam;
  alb *= 1.0-0.10*(1.0-smoothstep(0.0,0.05,abs(fract(v*16.0)-0.5)*2.0));
  vec3 n = normalize(vN), V = normalize(uCam-vW);
  vec3 L = vec3(0.0);
  bool inside = dot(n,V) < 0.0; if(inside) n = -n;
  float ndl = dot(n,uSun), sh = sunShadow(vW + n*0.5, n);
  L += uSunCol*max(ndl,0.0)*sh;
  L += uSunCol*vec3(1.0,0.72,0.42)*0.20*(0.5+0.5*max(-ndl,0.0));
  L += ambientAt(n);
  float burn = vI.z;
  float gl = exp(-max(vL.y+1.35,0.0)*0.95);
  L += vec3(3.6,1.65,0.46)*burn*(gl*1.15+0.16);
  L += beaconAt(vW,n);
  vec3 col = alb*L;
  float fr = pow(1.0-max(dot(n,V),0.0),4.0);
  col += fr*hazeColor(reflect(-V,n))*0.10;
  o = vec4(col,1.0);
}
`;

/* ------------------------------------------------------------------ düz renkli örnekli nesne: sepet, insan, ip, flama */
const solidV = `
layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in vec4 aX;
layout(location=4) in vec4 iA;
uniform mat4 uVP; uniform float uTime;
out vec3 vW; out vec3 vN; out vec3 vC;
void main(){
  vec3 p = aP*iA.w + iA.xyz;
  float s = aX.w;
  p.x += s*0.5*sin(uTime*4.1+p.x*0.6); p.z += s*1.1*sin(uTime*5.3+p.x*0.9);
  vW = p; vN = aN; vC = aX.xyz*aX.xyz;
  gl_Position = uVP*vec4(vW,1.0);
}
`;
const solidF = LIGHT + `
in vec3 vW; in vec3 vN; in vec3 vC; out vec4 o;
void main(){
  vec3 n = normalize(vN); if(dot(n,uCam-vW)<0.0) n = -n;
  float nz = texture(uNoise2, vW.xy*0.9+vW.z*0.7).b;
  vec3 alb = vC*(0.75+0.5*nz);
  float ndl = dot(n,uSun);
  vec3 L = uSunCol*(max(ndl,0.0)+0.25*max(-ndl,0.0))*sunShadow(vW,n) + ambientAt(n) + beaconAt(vW,n);
  o = vec4(alb*L,1.0);
}
`;

/* ------------------------------------------------------------------ pilot ve paraşüt */
const pilotV = `
layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in vec4 aX;
uniform mat4 uVP, uM;
out vec3 vW; out vec3 vN; out vec4 vC; out vec3 vL;
void main(){
  vec4 w = uM*vec4(aP,1.0); vW = w.xyz; vL = aP;
  vN = mat3(uM[0].xyz,uM[1].xyz,uM[2].xyz)*aN;
  vC = vec4(aX.xyz*aX.xyz, aX.w);
  gl_Position = uVP*w;
}
`;
const pilotF = LIGHT + `
in vec3 vW; in vec3 vN; in vec4 vC; in vec3 vL; out vec4 o;
void main(){
  vec3 n = normalize(vN), V = normalize(uCam-vW);
  if(dot(n,V)<0.0) n = -n;
  float gloss = vC.a, cloth = 1.0-smoothstep(0.3,0.6,gloss);
  vec4 wr = texture(uNoise2, vL.xz*vec2(1.1,0.55)+vL.y*0.6);
  n = normalize(n + cloth*0.30*vec3(wr.r-0.5, 0.0, wr.g-0.5));
  float ndl = dot(n,uSun), sh = sunShadow(vW,n), ndv = max(dot(n,V),0.0);
  vec3 alb = vC.rgb*mix(1.0, 0.82+0.36*wr.b, cloth);
  vec3 L = uSunCol*(max(ndl,0.0) + cloth*0.30*max(-ndl,0.0))*sh + ambientAt(n) + beaconAt(vW,n);
  vec3 col = alb*L;
  float fr = pow(1.0-ndv,4.0);
  col += fr*hazeColor(reflect(-V,n))*mix(0.10,0.55,gloss);
  vec3 h = normalize(uSun+V);
  col += uSunCol*sh*pow(max(dot(n,h),0.0), mix(14.0,420.0,gloss))*mix(0.05,2.6,gloss*gloss)*step(0.0,ndl);
  col += hazeColor(reflect(-V,n))*gloss*gloss*0.22;
  o = vec4(col,1.0);
}
`;
const lineV = `
layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in float aX;
uniform mat4 uVP, uM; uniform vec2 uScr; out float vX, vH;
void main(){
  vec4 a = uVP*(uM*vec4(aP,1.0)), b = uVP*(uM*vec4(aN,1.0)); float asp = uScr.x/uScr.y;
  vec2 d = (b.xy/b.w-a.xy/a.w)*vec2(asp,1.0); d = length(d)>0.00001 ? normalize(d) : vec2(1.0,0.0);
  vH = max(0.0038*uScr.y/a.w, 0.55); vX = aX*(vH+1.0);
  a.xy += vec2(-d.y/asp,d.x)*vX*(2.0/uScr.y)*a.w; gl_Position = a;
}
`;
const lineF = `uniform vec4 uC; in float vX, vH; out vec4 o; void main(){ float a = clamp(vH+0.5-abs(vX),0.0,1.0)*uC.a; o = vec4(uC.rgb*a,a); }`;

/* ------------------------------------------------------------------ kavak ve çalı */
const treeV = `
layout(location=0) in vec4 aP; layout(location=1) in vec4 aN;
layout(location=4) in vec4 iA; layout(location=5) in vec4 iB;
uniform mat4 uVP; uniform float uTime;
out vec3 vW; out vec3 vN; out vec4 vQ; out float vO; flat out vec3 vC;
void main(){
  float a = iB.z*6.283, c = cos(a), s = sin(a);
  vec3 l = vec3(c*aP.x+s*aP.z, aP.y, -s*aP.x+c*aP.z);
  vec3 rt = normalize(vec3(uVP[0].x,uVP[1].x,uVP[2].x)), up = normalize(vec3(uVP[0].y,uVP[1].y,uVP[2].y));
  float sz = aP.w*iB.y, tr = aN.w; vec2 k = aN.xy; vec3 off;
  if(tr>0.5){ rt = normalize(vec3(rt.x,0.0,rt.z)+vec3(0.0001,0.0,0.0)); off = rt*k.x*sz*(0.085-0.030*k.y) + vec3(0.0,k.y*sz,0.0); }
  else { float b = aN.z*6.283, cb = cos(b), sb = sin(b); off = (rt*(cb*k.x-sb*k.y) + up*(sb*k.x+cb*k.y))*sz; }
  vW = l*vec3(iB.x,iB.y,iB.x) + iA.xyz + off;
  vW.x += sin(uTime*1.3+iA.x)*aP.y*aP.y*iB.y*0.012 + (1.0-tr)*sin(uTime*3.1+aN.z*40.0+iA.z)*sz*0.05;
  bool pop = abs(iB.w-1.0)<0.5;
  vN = normalize(normalize(vec3(l.x,(l.y-(pop?0.45:0.40))*(pop?0.5:1.7),l.z)+vec3(0.0,0.05,0.0)) + off/max(sz,0.001)*0.45);
  vO = mix(0.42,1.0,smoothstep(0.15,0.95,length(l.xz)+l.y*0.35))*mix(0.62,1.0,smoothstep(0.0,0.45,aP.y));
  vQ = vec4(k,aN.z,tr);
  vC = pop ? mix(vec3(0.400,0.290,0.075),vec3(0.270,0.225,0.080),iA.w) : iB.w>1.5 ? mix(vec3(0.215,0.195,0.085),vec3(0.330,0.225,0.085),iA.w) : mix(vec3(0.215,0.185,0.095),vec3(0.330,0.255,0.135),iA.w);
  gl_Position = uVP*vec4(vW,1.0);
}
`;
/* yaprak kartının kenarı: gürültüyle yırtılmış, kenar yumuşatmaya kapsama değeri verir */
const LEAF = `
float leafA(vec4 q){
  if(q.w>0.5) return 1.0;
  vec2 u = q.xy*0.12 + q.z*vec2(7.13,3.31);
  float n = texture(uNoise2,u).b*0.55 + texture(uNoise2,u*1.9+0.3).a*0.45;
  float v = n*1.5 + (1.0-length(q.xy))*0.85 - 0.93;
  return clamp(v/max(fwidth(v),0.02)+0.5,0.0,1.0);
}
`;
const treeF = LIGHT + LEAF + `
in vec3 vW; in vec3 vN; in vec4 vQ; in float vO; flat in vec3 vC; out vec4 o;
void main(){
  float a = leafA(vQ); if(a<0.25) discard;
  vec3 n = normalize(vN), V = normalize(uCam-vW);
  float lf = texture(uNoise2, vQ.xy*0.30+vQ.z*5.7).a, ndl = dot(n,uSun), sh = sunShadow(vW+uSun*0.45,n);
  if(vQ.w>0.5){ vec3 rt = normalize(cross(vec3(0.0,1.0,0.0),V)); n = normalize(rt*vQ.x + cross(rt,vec3(0.0,1.0,0.0))*sqrt(max(1.0-vQ.x*vQ.x,0.0))); ndl = dot(n,uSun); }
  vec3 alb = vQ.w>0.5 ? vec3(0.330,0.255,0.180)*(0.6+0.8*texture(uNoise2,vec2(vQ.x*0.10,vW.y*0.05)).b) : vC*(0.62+0.76*lf)*(0.80+0.40*vQ.z);
  vec3 L = uSunCol*(max(ndl*0.75+0.25,0.0) + (1.0-vQ.w)*0.55*pow(max(dot(-V,uSun),0.0),3.0))*sh*mix(0.55,1.0,vO) + (ambientAt(n)+beaconAt(vW,n))*vO;
  o = vec4(alb*L, a);
}
`;
const treeDF = `uniform sampler2D uNoise2;` + LEAF + `
in vec4 vQ; out vec4 o; void main(){ if(leafA(vQ)<0.5) discard; o = vec4(1.0); }
`;

/* ------------------------------------------------------------------ güvercinler */
const birdV = `
layout(location=0) in vec3 aP; layout(location=2) in float aX;
layout(location=4) in vec4 iA; layout(location=5) in vec4 iB;
uniform mat4 uVP; uniform float uTime;
out vec3 vW; out float vS;
void main(){
  vec3 f = normalize(iB.xyz), r = normalize(cross(f,vec3(0.0,1.0,0.0))), u = cross(r,f);
  float fl = sin(uTime*17.0+iA.w*6.283)*0.9+0.15;
  float x = aP.x*cos(fl*aX), y = aP.y + abs(aP.x)*sin(fl*aX);
  vW = iA.xyz + (r*x + u*y - f*aP.z)*iB.w; vS = aX;
  gl_Position = uVP*vec4(vW,1.0);
}
`;
const birdF = LIGHT + `
in vec3 vW; in float vS; out vec4 o;
void main(){
  vec3 n = normalize(cross(dFdx(vW),dFdy(vW))); if(dot(n,uCam-vW)<0.0) n = -n;
  float ndl = dot(n,uSun);
  o = vec4(vec3(0.62,0.54,0.46)*mix(0.6,1.0,vS)*(uSunCol*(max(ndl,0.0)+0.35*max(-ndl,0.0)) + ambientAt(n)),1.0);
}
`;

/* ------------------------------------------------------------------ hacimsel sis */
const fogF = LIGHT + `
uniform vec3 uFwd, uRX, uRY; uniform sampler2D uDepth; uniform vec2 uNF; uniform int uSteps; uniform float uFrame, uDark;
in vec2 vUV; out vec4 o;
float dens(vec3 p){
  float h = p.y - 0.066*clamp(p.z,-6500.0,0.0);
  float n = textureLod(uNoise3, p*vec3(0.0062,0.0125,0.0062)+vec3(uTime*0.0050,0.0,uTime*0.0036), 0.0).r;
  float n2 = textureLod(uNoise3, p*vec3(0.021,0.034,0.021)-vec3(uTime*0.009,0.0,0.0), 0.0).r;
  float m = 0.0135*exp(-max(h,-12.0)/16.0)*smoothstep(0.30,0.78,n*0.68+n2*0.32);
  float b = 0.00095*exp(-max(h,0.0)/75.0)*(0.35+1.3*n);
  return m + b + 0.00015*exp(-max(h,0.0)/420.0);
}
void main(){
  float z = textureLod(uDepth, vUV, 0.0).r; bool sky = z >= 1.0;
  float zl = 2.0*uNF.x*uNF.y/(uNF.y+uNF.x-(2.0*z-1.0)*(uNF.y-uNF.x));
  vec2 q = vUV*2.0-1.0; vec3 ray = uFwd + q.x*uRX + q.y*uRY; float rl = length(ray); vec3 dir = ray/rl;
  float dist = sky ? 1700.0 : zl*rl, dm = min(dist,1700.0);
  vec3 sunS = uSunCol*0.085*min(phaseHG(dot(dir,uSun)),8.5);
  vec3 ambS = uHazeAmb*uDark;
  float jit = fract(52.9829189*fract(dot(gl_FragCoord.xy + 5.588238*uFrame, vec2(0.06711056,0.00583715))));
  vec3 L = vec3(0.0); float T = 1.0, pr = 0.0, N = float(uSteps);
  for(int i=0;i<40;i++){
    if(i>=uSteps) break;
    float tb = dm*pow(float(i+1)/N,1.7), sg = tb-pr;
    vec3 p = uCam + dir*(pr+sg*jit);
    float a = exp(-dens(p)*sg);
    vec3 S = ambS + sunS*farShadow(p);
    float bd = length(p.xz-uBeacon.xz);
    S += vec3(0.52,0.13,1.0)*uBeaconI*(exp(-bd/14.0)*1.6+exp(-bd/70.0)*0.22)*exp(-max(p.y-uBeacon.y,0.0)/160.0);
    L += T*(1.0-a)*S; T *= a; pr = tb;
  }
  if(!sky && dist>1700.0){ float a = exp(-0.00017*(dist-1700.0)); L += T*(1.0-a)*hazeColor(dir); T *= a; }
  o = vec4(L,T);
}
`;
const fogBlurF = `
uniform sampler2D uTexA, uDepth; uniform vec2 uDir, uNF; in vec2 vUV; out vec4 o;
float lz(vec2 u){ float z = textureLod(uDepth,u,0.0).r; return 2.0*uNF.x*uNF.y/(uNF.y+uNF.x-(2.0*z-1.0)*(uNF.y-uNF.x)); }
void main(){
  float z0 = lz(vUV), ws = 1.0; vec4 s = textureLod(uTexA,vUV,0.0);
  for(int i=-3;i<=3;i++){ if(i==0) continue;
    vec2 u = vUV + uDir*float(i); float w = exp(-float(i*i)*0.14)*exp(-abs(lz(u)-z0)/(z0*0.04+0.6));
    s += textureLod(uTexA,u,0.0)*w; ws += w; }
  o = s/ws;
}
`;
const fogMixF = `
uniform sampler2D uTexA, uDepth; uniform vec2 uNF, uHalf; in vec2 vUV; out vec4 o;
float lz(vec2 u){ float z = textureLod(uDepth,u,0.0).r; return 2.0*uNF.x*uNF.y/(uNF.y+uNF.x-(2.0*z-1.0)*(uNF.y-uNF.x)); }
void main(){
  float z0 = lz(vUV); vec2 p = vUV*uHalf-0.5, b = floor(p), f = p-b; vec4 s = vec4(0.0); float ws = 0.0;
  for(int y=0;y<=1;y++) for(int x=0;x<=1;x++){
    vec2 c = vec2(float(x),float(y)); vec2 u = (clamp(b+c, vec2(0.0), uHalf-1.0)+0.5)/uHalf;
    float w = (mix(1.0-f.x,f.x,c.x)*mix(1.0-f.y,f.y,c.y)+0.002)/(0.02+abs(lz(u)-z0)/(z0*0.05+0.4));
    s += textureLod(uTexA,u,0.0)*w; ws += w; }
  o = s/ws;
}
`;

/* ------------------------------------------------------------------ saydam efektler */
const fxV = `
layout(location=0) in vec2 aP; uniform mat4 uVP; uniform vec3 uO, uA, uB; out vec2 vQ; out vec3 vW;
void main(){ vQ = aP; vW = uO + uA*aP.x + uB*aP.y; gl_Position = uVP*vec4(vW,1.0); }
`;
const fxF = `
uniform vec3 uC; uniform int uMode; uniform float uK, uTime; uniform sampler2D uNoise2; in vec2 vQ; in vec3 vW; out vec4 o;
void main(){
  float r = length(vQ), an = atan(vQ.y,vQ.x), I = 0.0;
  if(uMode==0){
    float R = 0.84; float w = r-R;
    float n = texture(uNoise2, vec2(an*0.477+uTime*0.02, r*0.7-uTime*0.05)).b;
    float n2 = texture(uNoise2, vec2(an*0.955-uTime*0.05, r*2.0)).a;
    I = exp(-w*w*9000.0)*(0.55+0.9*n) + exp(-abs(w)*20.0)*0.16*n*2.0;
    I += smoothstep(0.80,0.95,n2)*exp(-abs(w)*26.0)*1.8;
    I += (1.0-smoothstep(0.0,R,r))*0.012;
    I *= 1.0-smoothstep(0.93,1.0,r);
  } else if(uMode==1){
    float y = vQ.y*0.5+0.5;
    float n = texture(uNoise2, vec2(vQ.x*0.05, y*1.4-uTime*0.012)).r;
    I = (exp(-vQ.x*vQ.x*70.0)*0.9 + exp(-vQ.x*vQ.x*9.0)*0.30*(0.5+n))*pow(1.0-y,1.6)*smoothstep(0.0,0.004,y);
  } else {
    float px = max(fwidth(r),0.0005);
    float a = 0.0;
    for(int i=0;i<3;i++){ float R = i==0?0.95:(i==1?0.60:0.25); float t = abs(r-R); a += (1.0-smoothstep(0.010,0.010+px*1.5,t))*(i==0?1.0:0.55); a += exp(-t*34.0)*0.30; }
    float dots = smoothstep(0.975,0.985,cos(an*24.0))*exp(-abs(r-0.95)*60.0)*2.6;
    float pu = fract(-uTime*0.22); float tt = r-pu*0.95; a += exp(-tt*tt*700.0)*0.5*pu;
    a += (1.0-smoothstep(0.0,0.10,r))*0.8 + 0.10;
    float n = texture(uNoise2, vW.xz*0.05).b;
    I = (a*(0.7+0.6*n)+dots)*(1.0-smoothstep(0.985,1.0,r));
  }
  o = vec4(uC*I*uK, 0.0);
}
`;
const flameV = `
layout(location=0) in vec2 aP; layout(location=4) in vec4 iA; layout(location=5) in vec4 iB;
uniform mat4 uVP; uniform vec3 uCam; out vec2 vQ; flat out vec2 vI;
void main(){
  vec3 d = uCam-iA.xyz; vec3 r = normalize(vec3(d.z,0.0,-d.x)+vec3(0.0001,0.0,0.0));
  vQ = vec2(aP.x, aP.y*0.5+0.5); vI = vec2(iB.z,iB.w);
  float H = 7.5*(0.35+0.65*iB.z);
  vec3 w = vec3(iA.x, iA.y-iA.w*1.37-3.6, iA.z) + r*aP.x*1.25 + vec3(0.0,vQ.y*H,0.0);
  gl_Position = iB.z>0.01 ? uVP*vec4(w,1.0) : vec4(2.0,2.0,2.0,1.0);
}
`;
const flameF = `
uniform sampler2D uNoise2; uniform float uTime; in vec2 vQ; flat in vec2 vI; out vec4 o;
void main(){
  float n = texture(uNoise2, vec2(vQ.x*0.16+vI.y, vQ.y*0.32-uTime*1.1)).b-0.5;
  float x = vQ.x + n*0.75*vQ.y;
  float w = 0.42*pow(max(1.0-vQ.y,0.0),0.7)*smoothstep(0.0,0.06,vQ.y)+0.03;
  float b = exp(-x*x/(w*w)*1.6)*(1.0-smoothstep(0.6,1.0,vQ.y));
  float core = exp(-x*x/(w*w)*7.0)*(1.0-smoothstep(0.1,0.7,vQ.y));
  o = vec4((vec3(5.0,1.9,0.42)*b + vec3(6.0,4.4,2.4)*core)*vI.x, 0.0);
}
`;
/* havada asılı toz: ışığa girince parlar, hızla uzar */
/* gölge haritası köşe gölgelendiricisinde okunmaz: Direct3D sürücüsü derleyemeyip bağlantıyı düşürüyor */
const dustV = `
layout(location=0) in vec2 aP; layout(location=4) in vec4 iA;
uniform mat4 uVP; uniform vec3 uVel, uCam; uniform vec2 uScr; uniform float uBox, uStreak, uUp, uTime;
out float vA; out vec2 vQ; flat out vec3 vP;
void main(){
  vec3 off = vec3(uTime*0.7, uTime*(0.25+uUp*9.0), uTime*0.4) + vec3(sin(uTime*0.6+iA.x*40.0),cos(uTime*0.5+iA.y*40.0),sin(uTime*0.4+iA.z*40.0))*0.6;
  vec3 p = mod(iA.xyz*uBox + off - uCam, vec3(uBox)) - uBox*0.5 + uCam;
  vec3 p2 = p + uVel*uStreak;
  vec4 a = uVP*vec4(p,1.0), b = uVP*vec4(p2,1.0);
  vQ = aP; vA = 0.0; vP = p;
  if(a.w<0.4 || b.w<0.4){ gl_Position = vec4(2.0,2.0,2.0,1.0); return; }
  float asp = uScr.x/uScr.y;
  vec2 dd = (b.xy/b.w - a.xy/a.w)*vec2(asp,1.0); float l = length(dd);
  vec2 td = l>0.00001 ? dd/l : vec2(1.0,0.0), nn = vec2(-td.y,td.x);
  float dist = length(p-uCam);
  float want = (0.006+0.016*iA.w)/a.w*1.6, mn = 1.5/uScr.y, w = max(want,mn);
  vec4 c = mix(a,b,aP.y*0.5+0.5);
  c.xy += (nn*aP.x*w + td*aP.y*w)/vec2(asp,1.0)*c.w;
  float fd = smoothstep(4.0,10.0,dist)*(1.0-smoothstep(uBox*0.30,uBox*0.48,dist));
  vA = fd*min(want/mn,1.0)*clamp(w*3.0/(w*3.0+l),0.10,1.0);
  gl_Position = c;
}
`;
const dustF = LIGHT + `
in float vA; in vec2 vQ; flat in vec3 vP; out vec4 o;
void main(){
  vec3 c = uHazeAmb*0.35 + uSunCol*(0.10+0.16*min(phaseHG(dot(normalize(vP-uCam),uSun)),6.0))*farShadow(vP);
  o = vec4(c*vA*(1.0-abs(vQ.x))*1.5, 0.0);
}
`;
/* toz bulutları */
const puffV = `
layout(location=0) in vec2 aP; layout(location=4) in vec4 iA; layout(location=5) in vec4 iB; layout(location=6) in vec2 iC;
uniform mat4 uVP; uniform vec3 uRight, uUpv; out vec2 vQ; out vec4 vC; out float vS;
void main(){
  float c = cos(iC.x), s = sin(iC.x); vec2 q = vec2(c*aP.x-s*aP.y, s*aP.x+c*aP.y);
  vQ = aP; vC = iB; vS = iC.y;
  gl_Position = uVP*vec4(iA.xyz + (uRight*q.x + uUpv*q.y)*iA.w, 1.0);
}
`;
const puffF = `
uniform sampler2D uNoise2; in vec2 vQ; in vec4 vC; in float vS; out vec4 o;
void main(){
  float r = length(vQ), n = texture(uNoise2, vQ*0.11+vS).g*0.6 + texture(uNoise2, vQ*0.27+vS*1.7).b*0.4;
  float a = (1.0-smoothstep(0.15,1.0,r))*smoothstep(0.22,0.72, n+(1.0-r)*0.30)*vC.a;
  o = vec4(vC.rgb*(0.8+0.4*n)*a, a);
}
`;
const trailV = `
layout(location=0) in vec4 aP; uniform mat4 uVP; out float vA; void main(){ vA = aP.w; gl_Position = uVP*vec4(aP.xyz,1.0); }
`;
const trailF = `uniform vec3 uC; in float vA; out vec4 o; void main(){ o = vec4(uC*vA, vA*0.6); }`;

/* ------------------------------------------------------------------ parlama ve son görüntü */
const downF = `
uniform sampler2D uTexA; uniform vec2 uPx; uniform float uFirst; in vec2 vUV; out vec4 o;
vec3 g(vec2 d){ vec3 c = textureLod(uTexA,vUV+d*uPx,0.0).rgb;
  if(uFirst>0.5){ c = min(max(c,vec3(0.0)),vec3(24.0)); float l = max(c.r,max(c.g,c.b)); c *= smoothstep(0.9,2.6,l); c /= 1.0+0.12*l; } return c; }
void main(){ o = vec4((g(vec2(0.0))*4.0 + g(vec2(1.0,1.0)) + g(vec2(-1.0,1.0)) + g(vec2(1.0,-1.0)) + g(vec2(-1.0,-1.0)))/8.0,1.0); }
`;
const upF = `
uniform sampler2D uTexA; uniform vec2 uPx; in vec2 vUV; out vec4 o;
vec3 g(vec2 d){ return textureLod(uTexA,vUV+d*uPx,0.0).rgb; }
void main(){
  vec3 c = (g(vec2(-1.0,0.0))+g(vec2(1.0,0.0))+g(vec2(0.0,1.0))+g(vec2(0.0,-1.0)))
         + 2.0*(g(vec2(-0.5,0.5))+g(vec2(0.5,0.5))+g(vec2(0.5,-0.5))+g(vec2(-0.5,-0.5)));
  o = vec4(c/12.0,1.0);
}
`;
const finalF = `
uniform sampler2D uTexA, uBloom; uniform vec2 uScr, uFoc; uniform float uExp, uSpeed, uFade, uFrame, uStall, uBloomI; uniform vec3 uFadeC;
in vec2 vUV; out vec4 o;
vec3 aces(vec3 x){ return clamp((x*(2.51*x+0.03))/(x*(2.43*x+0.59)+0.14),0.0,1.0); }
void main(){
  vec2 uv = vUV, d = uv-uFoc;
  vec3 c = textureLod(uTexA,uv,0.0).rgb;
  float rad = smoothstep(0.16,0.95,length(d*vec2(uScr.x/uScr.y,1.0)));
  float k = uSpeed*0.075*rad;
  if(k>0.0008){
    float j = fract(52.9829189*fract(dot(gl_FragCoord.xy+uFrame*3.1, vec2(0.06711056,0.00583715))));
    vec3 s = c;
    for(int i=0;i<7;i++) s += textureLod(uTexA, uv-d*k*((float(i)+j)/7.0), 0.0).rgb;
    c = s/8.0;
  }
  c = max(c,vec3(0.0)) + textureLod(uBloom,uv,0.0).rgb*uBloomI;
  float lum = dot(c,vec3(0.3,0.55,0.15));
  c = mix(c, vec3(lum)*vec3(1.05,1.0,0.94), uStall*0.55);
  vec2 v = (uv-0.5)*vec2(1.0+0.25*(uScr.x/uScr.y-1.0),1.0);
  c *= 1.0-(0.42+0.35*uStall)*smoothstep(0.25,0.95,length(v)*1.12);
  c = aces(c*uExp);
  c = mix(c, c*c*(3.0-2.0*c), 0.42);
  c = c*(1.0-vec3(0.020,0.012,0.004)) + vec3(0.020,0.012,0.004);
  c = mix(c, uFadeC, uFade);
  c = pow(c, vec3(1.0/2.2));
  float g = fract(52.9829189*fract(dot(gl_FragCoord.xy+uFrame*7.7, vec2(0.06711056,0.00583715))));
  c += (g-0.5)*0.022;
  o = vec4(c,1.0);
}
`;
/* parlak gökyüzü önündeki koyu kenarların tırtığını siler */
const aaF = `
uniform sampler2D uTexA; uniform vec2 uPx; in vec2 vUV; out vec4 o;
float L(vec2 u){ return dot(textureLod(uTexA,u,0.0).rgb, vec3(0.299,0.587,0.114)); }
void main(){
  vec3 m = textureLod(uTexA,vUV,0.0).rgb; float lm = dot(m,vec3(0.299,0.587,0.114));
  float a = L(vUV+vec2(-1.0,-1.0)*uPx), b = L(vUV+vec2(1.0,-1.0)*uPx), c = L(vUV+vec2(-1.0,1.0)*uPx), d = L(vUV+vec2(1.0,1.0)*uPx);
  float mn = min(lm,min(min(a,b),min(c,d))), mx = max(lm,max(max(a,b),max(c,d)));
  if(mx-mn < max(0.045,mx*0.11)){ o = vec4(m,1.0); return; }
  vec2 dir = vec2(-((a+b)-(c+d)), (a+c)-(b+d));
  float k = 1.0/(min(abs(dir.x),abs(dir.y)) + max((a+b+c+d)*0.03125, 0.0078));
  dir = clamp(dir*k, vec2(-8.0), vec2(8.0))*uPx;
  vec3 p = 0.5*(textureLod(uTexA,vUV-dir/6.0,0.0).rgb + textureLod(uTexA,vUV+dir/6.0,0.0).rgb);
  vec3 q = p*0.5 + 0.25*(textureLod(uTexA,vUV-dir*0.5,0.0).rgb + textureLod(uTexA,vUV+dir*0.5,0.0).rgb);
  float lq = dot(q,vec3(0.299,0.587,0.114)); o = vec4(lq<mn||lq>mx ? p : q, 1.0);
}
`;
const depthF = `out vec4 o; void main(){ o = vec4(1.0); }`;

V.buildPrograms = function (G) {
  const P = {};
  const add = (n, v, f) => { P[n] = G.program(n, v, f); };
  add('rockGen', FSV('0.0'), rockGenF); add('noiseGen', FSV('0.0'), noiseGenF);
  add('sky', FSV('1.0'), skyF);
  add('terrain', terrainV, rockF(0)); add('chim', chimV, rockF(1)); add('mass', terrainV, rockF(2));
  add('win', winV, winF); add('balloon', balloonV, balloonF); add('solid', solidV, solidF);
  add('pilot', pilotV, pilotF); add('line', lineV, lineF); add('tree', treeV, treeF); add('bird', birdV, birdF);
  add('terrainD', terrainV, depthF); add('chimD', chimV, depthF); add('balloonD', balloonV, depthF);
  add('solidD', solidV, depthF); add('pilotD', pilotV, depthF); add('treeD', treeV, treeDF); add('stone', chimV, rockF(3));
  add('fog', FSV('0.0'), fogF); add('fogBlur', FSV('0.0'), fogBlurF); add('fogMix', FSV('0.0'), fogMixF);
  add('fx', fxV, fxF); add('flame', flameV, flameF); add('dust', dustV, dustF); add('puff', puffV, puffF); add('trail', trailV, trailF);
  add('down', FSV('0.0'), downF); add('up', FSV('0.0'), upF); add('final', FSV('0.0'), finalF); add('aa', FSV('0.0'), aaF);
  return P;
};
})();
