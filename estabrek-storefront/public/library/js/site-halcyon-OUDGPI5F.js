import{a as ce,b as de,c as me,d as _,e as pe,f as A,g as fe,i as ue,j as y,k as xe}from"./c/FDJCOFXB.js";import{f as te,g as ae,l as se,r as oe,s as le,t as re,u as ne,w as ie}from"./c/OE4TMIBW.js";import{c as J,d as X,j as q,q as ee}from"./c/CDSDU76V.js";import{a as F}from"./c/5QLTBRWN.js";import{$a as R,Ea as M,G as P,Kh as j,Lg as K,Mg as W,Ng as V,Sb as Y,Vh as Q,Y as $,b as D,c as he,d as Ne,e as we,gh as Z,rb as O,xe as U}from"./c/OW5MZXNL.js";var t=D(he(),1),u=D(Ne(),1),n=D(we(),1);var e=D(Q(),1),ve=36,ke=.13,Se=oe+`
#define STEPS 100
#define NF 36.0
#define FH 0.13
#define TW 0.045
uniform float u_sunA; uniform float u_shift; uniform float u_hi; uniform float u_hiK; uniform vec3 u_acc;
`+le+`
vec3 SD; vec3 SUNC; vec3 ZEN; vec3 HOR; vec3 MD; float DAY; float NIGHT; float LIGHTS; float DUSK;

vec2 floorD(vec3 p, float id){
  float s = 1.0 - id / NF * 0.3;
  vec3 q = p - vec3(0.0, 0.1 + id * FH, 0.0);
  q.xz = rot(id * TW) * q.xz;
  float slab = sdBox(q - vec3(0.0, 0.011, 0.0), vec3(0.62 * s, 0.011, 0.42 * s));
  float glass = sdBox(q - vec3(0.0, FH * 0.5, 0.0), vec3(0.53 * s, FH * 0.5, 0.34 * s));
  return slab < glass ? vec2(slab, 1.0) : vec2(glass, 2.0);
}
vec2 map(vec3 p){
  vec2 r = vec2(sdBox(p - vec3(0.0, 0.05, 0.1), vec3(1.3, 0.05, 1.0)), 5.0);
  float top = 0.1 + NF * FH;
  float b = sdBox(p - vec3(0.0, top * 0.5 + 0.2, 0.0), vec3(0.8, top * 0.5 + 0.45, 0.8));
  if (b < 0.1){
    float id = clamp(floor((p.y - 0.1) / FH), 0.0, NF - 1.0);
    vec2 a = floorD(p, id); if (a.x < r.x) r = a;
    a = floorD(p, max(id - 1.0, 0.0)); if (a.x < r.x) r = a;
    a = floorD(p, min(id + 1.0, NF - 1.0)); if (a.x < r.x) r = a;
    vec3 q = p - vec3(0.0, top, 0.0); q.xz = rot(NF * TW) * q.xz;
    float roof = sdBox(q - vec3(0.0, 0.02, 0.0), vec3(0.44, 0.02, 0.29));
    if (roof < r.x) r = vec2(roof, 1.0);
    float sp = sdCapsule(p, vec3(0.0, top, 0.0), vec3(0.0, top + 0.55, 0.0), 0.012);
    if (sp < r.x) r = vec2(sp, 3.0);
    float bl = length(p - vec3(0.0, top + 0.57, 0.0)) - 0.025;
    if (bl < r.x) r = vec2(bl, 4.0);
  } else r.x = min(r.x, b);
  vec3 tp = vec3(abs(p.x) - 1.22, p.y, p.z);
  for (int i = 0; i < 3; i++){
    vec3 q = tp - vec3(0.0, 0.0, 1.4 + float(i) * 0.6);
    float tr = min(sdCapsule(q, vec3(0.0), vec3(0.0, 0.3, 0.0), 0.016), length(q - vec3(0.0, 0.37, 0.0)) - 0.14);
    if (tr < r.x) r = vec2(tr, 8.0);
  }
  return r;
}
`+re+`
vec3 skyBase(vec3 rd){ return mix(HOR, ZEN, pow(clamp(rd.y, 0.0, 1.0), 0.5)); }
vec3 background(vec3 rd){
  vec3 c = skyBase(rd);
  float s = max(dot(rd, SD), 0.0), up = smoothstep(-0.1, 0.03, SD.y);
  c += mix(vec3(1.0, 0.55, 0.3), vec3(1.0, 0.95, 0.85), DAY) * (pow(s, 8.0) * 0.4 * (1.0 - DAY * 0.6) + pow(s, 900.0) * 7.0) * up;
  if (rd.y > 0.0){
    vec2 cq = rd.xz / (rd.y + 0.12) * 1.4 + vec2(u_time * 0.012, 0.0);
    float cl = smoothstep(0.5, 0.85, vnoise(cq) * 0.6 + vnoise(cq * 2.7) * 0.3 + vnoise(cq * 6.0) * 0.1);
    vec3 cc = mix(HOR * 0.9 + SUNC * 0.25, vec3(1.0), DAY * 0.7) * (0.35 + 0.65 * max(DAY, 0.15));
    c = mix(c, cc + SUNC * pow(s, 4.0) * 0.6, cl * 0.75 * smoothstep(0.0, 0.25, rd.y));
    if (NIGHT > 0.01){
      vec2 g = rd.xz / (rd.y + 0.35) * 80.0;
      float h = hash1(floor(g));
      c += step(0.983, h) * smoothstep(0.45, 0.0, length(fract(g) - 0.5)) * NIGHT * (0.55 + 0.45 * sin(u_time * 2.0 + h * 70.0)) * (1.0 - cl);
      float m = dot(rd, MD);
      c += vec3(0.95, 0.95, 1.0) * (smoothstep(0.99935, 0.9996, m) * 1.4 + pow(max(m, 0.0), 60.0) * 0.12) * NIGHT;
    }
  }
  float az = atan(rd.x, rd.z);
  float cell = floor(az * 46.0);
  float hb = 0.006 + 0.04 * pow(hash1(vec2(cell, 3.1)), 2.2);
  if (abs(az - 0.0) > 0.35 && rd.y < hb && rd.y > -0.01){
    vec3 b = mix(HOR * 0.45, vec3(0.03, 0.04, 0.07), NIGHT * 0.8);
    vec2 w = vec2(az * 700.0, rd.y * 700.0);
    float on = step(0.62, hash1(floor(w))) * step(0.2, fract(w.x)) * step(0.3, fract(w.y));
    b += vec3(1.0, 0.75, 0.42) * on * LIGHTS * 0.8;
    c = mix(c, b, 0.85);
  }
  return c;
}
vec3 fogIt(vec3 c, float d){ return mix(c, HOR, 1.0 - exp(-max(d - 4.0, 0.0) * 0.022)); }
vec3 light(vec3 p, vec3 n, vec3 rd, vec3 alb, float spec){
  float dif = max(dot(n, SD), 0.0);
  float sh = dif > 0.0 && SD.y > -0.05 ? softShadow(p + n * 0.01, SD, 14.0) : 0.0;
  float ao = calcAO(p, n);
  vec3 amb = mix(HOR * 0.5, ZEN, n.y * 0.5 + 0.5) * 0.65 + vec3(0.02, 0.025, 0.04);
  vec3 c = alb * (amb * ao + SUNC * dif * sh + vec3(0.12, 0.15, 0.26) * max(dot(n, MD), 0.0) * NIGHT);
  c += SUNC * pow(max(dot(n, normalize(SD - rd)), 0.0), 50.0) * spec * sh;
  return c;
}
vec3 shadeObj(vec3 p, vec3 rd, float m, float dist){
  vec3 n = calcNormal(p);
  if (m < 2.5){
    float id = clamp(floor((p.y - 0.1) / FH), 0.0, NF - 1.0);
    float hi = u_hiK * smoothstep(0.6, 0.4, abs(id - u_hi)) * (0.7 + 0.3 * sin(u_time * 5.0));
    if (m > 1.5){
      vec3 q = p - vec3(0.0, 0.1 + id * FH, 0.0); q.xz = rot(id * TW) * q.xz;
      float s = 1.0 - id / NF * 0.3;
      float u = abs(q.x) / (0.53 * s) > abs(q.z) / (0.34 * s) ? q.z * 9.0 + sign(q.x) * 3.0 : q.x * 9.0 + sign(q.z) * 7.0;
      float hh = hash1(vec2(floor(u), id + 0.5));
      float vy = q.y / FH;
      float pane = smoothstep(0.02, 0.07, fract(u)) * smoothstep(0.98, 0.93, fract(u)) * smoothstep(0.1, 0.2, vy);
      float nv = max(dot(n, -rd), 0.0), fr = 0.06 + 0.94 * pow(1.0 - nv, 5.0);
      vec3 c = vec3(0.025, 0.035, 0.05) + background(reflect(rd, n)) * (0.3 + 0.7 * fr) * 0.85;
      c += SUNC * pow(max(dot(reflect(rd, n), SD), 0.0), 120.0) * 2.0;
      c += mix(vec3(1.0, 0.7, 0.38), vec3(0.8, 0.88, 1.0), step(0.86, hh)) * step(0.4 + 0.25 * (1.0 - LIGHTS), hh) * LIGHTS * pane * 1.4;
      c *= mix(0.35, 1.0, pane);
      c += u_acc * hi * pane * 1.6;
      return fogIt(c, dist);
    }
    return fogIt(light(p, n, rd, vec3(0.86, 0.84, 0.8), 0.25) + u_acc * hi * 0.7, dist);
  }
  if (m < 3.5) return fogIt(light(p, n, rd, vec3(0.55), 0.8), dist);
  if (m < 4.5) return vec3(1.0, 0.15, 0.1) * (0.3 + 1.7 * step(0.5, fract(u_time * 0.8))) * (0.25 + LIGHTS);
  if (m < 5.5){
    vec3 c = light(p, n, rd, vec3(0.62, 0.6, 0.57), 0.1);
    c += vec3(1.0, 0.75, 0.45) * LIGHTS * 0.9 * step(0.04, p.y) * step(p.y, 0.08) * step(0.5, fract(p.x * 6.0)) * step(0.95, n.z);
    return fogIt(c, dist);
  }
  vec3 alb = mix(vec3(0.3, 0.2, 0.12), vec3(0.18, 0.42, 0.2) * (0.8 + 0.4 * vnoise(p.xz * 30.0 + p.y * 10.0)), smoothstep(0.2, 0.26, p.y));
  return fogIt(light(p, n, rd, alb, 0.05), dist);
}
vec3 shadeGround(vec3 p, vec3 rd, float t){
  vec3 n = vec3(0.0, 1.0, 0.0);
  float r = length(p.xz);
  bool pool = abs(p.x) < 0.88 && p.z > 1.25 && p.z < 2.75;
  if (pool || r > 7.5){
    vec2 w = p.xz * (pool ? 9.0 : 2.0) + u_time * vec2(0.3, 0.5);
    n = normalize(vec3((vnoise(w) - 0.5) * 0.08, 1.0, (vnoise(w + 7.0) - 0.5) * 0.08));
    vec3 rr = reflect(rd, n);
    vec3 refl;
    if (pool){
      vec2 h = march(p + n * 0.01, rr, 16.0);
      refl = h.y > 0.0 ? shadeObj(p + rr * h.x, rr, h.y, t + h.x) : background(rr);
    } else refl = background(rr);
    float fr = 0.04 + 0.96 * pow(1.0 - max(dot(n, -rd), 0.0), 5.0);
    vec3 deep = pool ? vec3(0.05, 0.2, 0.25) : vec3(0.02, 0.07, 0.1);
    return fogIt(mix(deep * (0.3 + DAY), refl, pool ? 0.55 + 0.4 * fr : 0.3 + 0.7 * fr), t);
  }
  vec3 alb;
  if (abs(p.x) < 2.3 && p.z > -1.8 && p.z < 3.2){
    vec2 g = fract(p.xz * 2.5);
    alb = vec3(0.68, 0.66, 0.62) * (0.92 + 0.08 * step(0.06, g.x) * step(0.06, g.y));
    if (abs(p.x) > 0.9 && abs(p.x) < 1.55 && p.z > 1.0) alb = vec3(0.24, 0.45, 0.22);
  } else alb = vec3(0.22, 0.38, 0.2) * (0.85 + 0.3 * vnoise(p.xz * 3.0));
  if (r > 7.0) alb = mix(alb, vec3(0.6, 0.56, 0.5), smoothstep(7.0, 7.5, r));
  vec3 c = light(p, n, rd, alb, 0.05);
  c += vec3(1.0, 0.78, 0.5) * LIGHTS * 0.25 * exp(-r * 0.9);
  return fogIt(c, t);
}
void main(){
  vec2 uv = (gl_FragCoord.xy * 2.0 - u_res) / u_res.y;
  uv.x -= u_shift;
  SD = normalize(vec3(cos(u_sunA), sin(u_sunA) * 0.85, -0.45));
  MD = normalize(vec3(-0.45, 0.55, -0.6));
  float e = SD.y;
  DAY = smoothstep(-0.12, 0.32, e);
  NIGHT = 1.0 - smoothstep(-0.16, 0.05, e);
  LIGHTS = 1.0 - smoothstep(-0.02, 0.3, e);
  DUSK = smoothstep(0.25, -0.25, SD.x);
  float gold = exp(-pow(e / 0.16, 2.0));
  ZEN = mix(vec3(0.008, 0.015, 0.05), vec3(0.2, 0.46, 0.85), DAY);
  HOR = mix(vec3(0.035, 0.06, 0.14), vec3(0.72, 0.84, 0.95), DAY);
  ZEN = mix(ZEN, mix(vec3(0.42, 0.44, 0.74), vec3(0.3, 0.2, 0.5), DUSK), gold * 0.75);
  HOR = mix(HOR, mix(vec3(1.0, 0.64, 0.62), vec3(1.0, 0.5, 0.22), DUSK), gold);
  SUNC = mix(vec3(1.0, 0.42, 0.18), vec3(1.0, 0.95, 0.88), smoothstep(0.0, 0.45, e)) * smoothstep(-0.04, 0.06, e) * 1.35;
  vec3 ro = orbitPos(u_cam, u_target), rd = camRay(uv, ro, u_target, 1.8);
  float tg = rd.y < 0.0 ? -ro.y / rd.y : 1e5;
  vec2 h = march(ro, rd, min(tg, 30.0));
  vec3 col;
  if (h.y > 0.0) col = shadeObj(ro + rd * h.x, rd, h.y, h.x);
  else if (tg < 1e4) col = shadeGround(ro + rd * tg, rd, tg);
  else col = background(rd);
  col *= 1.0 - 0.2 * dot(uv * 0.45, uv * 0.45);
  col = col / (1.0 + col * 0.18);
  gl_FragColor = vec4(pow(col, vec3(0.92)), 1.0);
}`;function De({live:s,focus:r}){let l=(0,t.useLx)();return(0,e.jsx)(ie,{className:"fixed inset-0",scale:.6,fallback:"bg-linear-to-b from-sky-300 to-orange-100",label:l("A twisting glass residential tower by the harbour, lit for the time of day."),setup:d=>{let{gl:o}=d,f=te(o,se,Se),x=ue(),g=w[s.target].sunA,p=0,v=.55,k=.55,b=1.8,m=7.2,h=.06,N=0,T=0,a=(i,c)=>{s.step(c),x.step(c);let S=w[s.target].sunA;for(;S<g-.02;)S+=Math.PI*2;g=y(g,S,c,1.05),p=y(p,fe(),c,2.6);let ye=Math.min(1,window.scrollY/Math.max(1,window.innerHeight)),C=document.getElementById("residences")?.getBoundingClientRect(),G=!!C&&C.top<window.innerHeight*.55&&C.bottom>window.innerHeight*.45&&r.current!=null,be=d.cssW/d.cssH>1.15,B=2.3+p*2.8,L=8.6-p*4,E=.04+p*.2;G&&(B=.1+(r.current-.5)*ke,L=3.4,E=.06),b=y(b,B,c,2.2),m=y(m,L,c,2.2),h=y(h,E,c,2.2),v=y(v,be?G?.62:.6*(1-ye):0,c,2.5),N=y(N,r.current!=null?1:0,c,3),r.current!=null&&(T=r.current-1),k+=c*.035,o.useProgram(f),ae(o,f,{...s.uniforms(),u_time:i,u_res:[d.w,d.h],u_cam:[k+p*2.6+x.sx*.25,h-x.sy*.05,d.cssW/d.cssH<.8?m*1.45:m],u_target:[0,b,0],u_sunA:g,u_shift:v,u_hi:T,u_hiK:N}),ne(o,f)};return a.dispose=()=>x.dispose(),a}})}var w=[{id:"dawn",name:"Dawn",clock:"06:12",icon:W,light:!0,sunA:.16,swatch:"linear-gradient(135deg,#fecdd3,#fdba74)",css:{bg:"#fbf1ec",fg:"#2e1d22",ac:"#d9546f",ac2:"#e98a3c",sf:"#fff8f5",on:"#ffffff",font:"'Cormorant Garamond', Georgia, serif"},gl:{acc:"#ff8fa3"},head:"First light, every morning.",sub:"The sun comes up over the harbour and straight into every east-facing living room. Coffee tastes better up here."},{id:"noon",name:"Noon",clock:"12:30",icon:K,light:!0,sunA:1.45,swatch:"linear-gradient(135deg,#bae6fd,#2563eb)",css:{bg:"#f3f7fb",fg:"#0f1b2b",ac:"#2563eb",ac2:"#0891b2",sf:"#ffffff",on:"#ffffff",font:"'Plus Jakarta Sans', Inter, sans-serif"},gl:{acc:"#60a5fa"},head:"Sun on every floor.",sub:"Every floor turns 2.6\xB0 on the one below, so no flat is ever in another's shadow for long. Floor-to-ceiling glass, all the way up."},{id:"dusk",name:"Dusk",clock:"19:48",icon:V,light:!1,sunA:2.98,swatch:"linear-gradient(135deg,#fb923c,#7e22ce)",css:{bg:"#1a0f1f",fg:"#fdeee6",ac:"#fb7c4c",ac2:"#c084fc",sf:"#26162c",on:"#1a0f1f",font:"'DM Serif Display', Georgia, serif"},gl:{acc:"#ff8a4c"},head:"Golden hour, forty floors up.",sub:"The sun sets behind the old town, the glass turns copper and the windows come on one by one. Best seat in the city."},{id:"night",name:"Night",clock:"23:05",icon:U,light:!1,sunA:3.75,swatch:"linear-gradient(135deg,#1e293b,#facc15)",css:{bg:"#060a16",fg:"#eef2ff",ac:"#facc15",ac2:"#60a5fa",sf:"#0d1324",on:"#060a16",font:"'Syne', 'Space Grotesk', sans-serif"},gl:{acc:"#facc15"},head:"The city, switched on.",sub:"Stars over the harbour, the skyline lit up across the water and a concierge awake until morning. Halcyon never really sleeps."}],H=[{id:"studio",name:"Studio",area:42,beds:0,base:52e4,from:2,plan:[["Living & sleep",0,0,62,44],["Kitchen",62,0,38,22],["Bath",62,22,38,22],["Balcony",0,44,100,16]]},{id:"one",name:"One bed",area:64,beds:1,base:78e4,from:2,plan:[["Living",0,0,55,40],["Bedroom",55,0,45,28],["Bath",55,28,22,16],["Kitchen",77,28,23,16],["Hall",0,40,55,4],["Balcony",0,44,100,16]]},{id:"two",name:"Two bed",area:96,beds:2,base:115e4,from:6,plan:[["Living & dining",0,0,50,44],["Main bedroom",50,0,50,24],["Bedroom 2",50,24,28,20],["Bath",78,24,22,20],["Balcony",0,44,100,16]]},{id:"pent",name:"Penthouse",area:210,beds:3,base:39e5,from:33,plan:[["Great room",0,0,58,36],["Kitchen",0,36,30,14],["Main suite",58,0,42,26],["Bedroom 2",58,26,22,18],["Bedroom 3",80,26,20,18],["Study",30,36,28,14],["Sky terrace",0,50,100,10]]}],He=[[j,"Sky pool","25 m, heated, on the 30th floor with the harbour at the end of your lane."],[Y,"Gym & spa","Open all hours, with a sauna, steam room and treatment rooms."],[R,"Screening room","Twelve seats, bookable from the residents' app."],[O,"Concierge","Parcels, dry cleaning, dinner tables and dog walks."],[Z,"Podium garden","An acre of planting, the reflecting pool and a kids' lawn."],[M,"Parking","Valet, EV charging in every bay and bike storage."]],ze=s=>s<8?"Garden & pool view":s<18?"Harbour glimpses":s<30?"Full harbour view":"Sky view, both coasts",ge=(s,r)=>Math.round(s.base*(1+(r-1)*.014)/1e3)*1e3,z="rounded-[2rem] border border-(--dy-line) bg-(--dy-glass) backdrop-blur-xl";function Te(){let{scrollYProgress:s}=(0,n.useScroll)(),r=(0,n.useTransform)(s,[0,1],[0,ve]),[l,d]=(0,u.useState)(0);return(0,n.useMotionValueEvent)(r,"change",o=>d(Math.round(o))),(0,e.jsxs)("div",{className:"pointer-events-none fixed top-1/2 left-4 z-30 hidden -translate-y-1/2 flex-col items-center gap-3 lg:flex",children:[(0,e.jsx)("span",{className:"font-mono text-[10px] tracking-[0.3em] text-(--dy-faint) uppercase [writing-mode:vertical-rl] rotate-180",children:(0,e.jsx)(t.T,{s:"Lift"})}),(0,e.jsx)("div",{className:"relative h-48 w-px bg-(--dy-line)",children:(0,e.jsx)(n.motion.span,{className:"absolute -left-[3px] size-[7px] rounded-full bg-(--dy-ac)",style:{bottom:(0,n.useTransform)(s,[0,1],["0%","100%"])}})}),(0,e.jsx)("span",{className:"dy-display w-10 text-center text-2xl font-semibold tabular-nums",children:(0,e.jsx)(t.T,{s:l===0?"G":l})})]})}function Ae({unit:s}){let r=(0,t.useLx)(),[l,d]=(0,u.useState)(null);return(0,e.jsxs)("div",{children:[(0,e.jsx)("svg",{viewBox:"-2 -2 104 64",className:"w-full",children:(0,e.jsx)(t.T,{s:s.plan.map(([o,f,x,g,p],v)=>(0,e.jsxs)("g",{onPointerEnter:()=>d(v),onPointerLeave:()=>d(null),className:"cursor-pointer",children:[(0,e.jsx)(n.motion.rect,{x:f,y:x,width:g,height:p,rx:"0.6",initial:{opacity:0,scale:.9},animate:{opacity:1,scale:1},transition:{delay:v*.05,duration:.5,ease:F},style:{transformOrigin:`${f+g/2}px ${x+p/2}px`,fill:(0,t.cv)(l===v?"var(--dy-ac)":o.includes("Balcony")||o.includes("terrace")?"color-mix(in oklab, var(--dy-ac2) 18%, transparent)":"var(--dy-soft)"),stroke:(0,t.cv)("var(--dy-fg)"),strokeWidth:.6,transition:"fill .25s"}}),(0,e.jsx)("text",{x:f+g/2,y:x+p/2+1,textAnchor:"middle",fontSize:"2.6",className:"pointer-events-none select-none",style:{fill:(0,t.cv)(l===v?"var(--dy-on)":"var(--dy-fg)")},children:(0,e.jsx)(t.T,{s:o,svg:!0})})]},o))})}),(0,e.jsx)("p",{className:"mt-3 h-5 text-sm text-(--dy-mute)",children:(0,e.jsx)(t.T,{s:l!=null?`${(0,t.spell)(r,s.plan[l][0],"tpl")}: about ${Math.round(s.plan[l][3]*s.plan[l][4]*s.area/6e3)} m\xB2`:"Point at a room to see its size."})})]})}function I(){let s=(0,t.useLx)(),r=ce(w,{mode:"glide"}),{t:l}=r,d=(0,u.useRef)(null),[o,f]=(0,u.useState)(H[1]),[x,g]=(0,u.useState)(18),[p,v]=(0,u.useState)(!1),[k,b]=(0,u.useState)(null),m=Math.max(x,o.from);(0,u.useEffect)(()=>{d.current=p?m:null},[m,p]);let h=l.icon,N=(0,e.jsxs)("a",{href:"#top",className:"dy-display flex items-center gap-2 text-2xl font-semibold tracking-wide text-(--dy-fg)",children:[(0,e.jsx)("span",{className:"relative grid size-8 place-items-center overflow-hidden rounded-lg bg-(--dy-fg) text-(--dy-bg)",children:(0,e.jsx)("span",{className:"absolute inset-x-1.5 bottom-1 h-5 rounded-t-sm border-2 border-current [transform:skewX(-8deg)]"})}),(0,e.jsx)(t.T,{s:"HALCYON"})]}),T=a=>{a.preventDefault(),b(new FormData(a.currentTarget).get("name")||"there")};return(0,e.jsxs)(de,{t:l,className:"dy-slow font-sans",children:[(0,e.jsx)(De,{live:r.live,focus:d}),(0,e.jsx)("div",{className:"pointer-events-none fixed inset-0 z-[1] bg-linear-to-r from-(--dy-bg)/70 via-(--dy-bg)/10 to-transparent"}),(0,e.jsx)(Te,{}),(0,e.jsx)(J,{logo:N,links:[["Residences","residences"],["Plans","plans"],["Amenities","amenities"],["Enquire","enquire"]],solid:"border-b border-(--dy-line) bg-(--dy-glass) backdrop-blur-xl",linkClass:"text-(--dy-mute) hover:text-(--dy-fg)",sheet:"bg-(--dy-bg) text-(--dy-fg)",cta:(0,e.jsx)("a",{href:"#enquire",className:"block rounded-full bg-(--dy-fg) px-4 py-2 text-sm font-semibold text-(--dy-bg)",children:(0,e.jsx)(t.T,{s:"Book a viewing"})})}),(0,e.jsx)(me,{dyn:r,label:s("Time"),icon:a=>(0,e.jsx)(a.icon,{className:"size-3.5 text-white drop-shadow"})}),(0,e.jsxs)("main",{className:"relative z-10",children:[(0,e.jsx)("header",{id:"top",className:"flex min-h-[100svh] items-end md:items-center",children:(0,e.jsx)("div",{className:"mx-auto w-full max-w-7xl px-5 pt-28 pb-24 sm:px-8 lg:pl-20",children:(0,e.jsxs)("div",{className:"max-w-xl",children:[(0,e.jsxs)("p",{className:"flex items-center gap-3 font-mono text-xs tracking-[0.25em] text-(--dy-mute) uppercase",children:[(0,e.jsxs)("span",{className:"inline-flex items-center gap-1.5 rounded-full border border-(--dy-line) bg-(--dy-glass) px-2.5 py-1 text-(--dy-fg) backdrop-blur",children:[(0,e.jsx)(h,{className:"size-3.5 text-(--dy-ac)"}),(0,e.jsx)(n.motion.span,{initial:{opacity:0,y:-6},animate:{opacity:1,y:0},children:(0,e.jsx)(t.T,{s:l.clock})},l.clock)]}),(0,e.jsx)(t.T,{s:"Harbourside \xB7 36 floors"})]}),(0,e.jsx)("h1",{className:"dy-display mt-5 text-6xl leading-[0.95] font-semibold tracking-tight sm:text-7xl lg:text-8xl",children:(0,e.jsx)(pe,{text:l.head},l.id)}),(0,e.jsx)(n.motion.p,{initial:{opacity:0},animate:{opacity:1},transition:{duration:1,delay:.3},className:"mt-5 max-w-md text-lg text-(--dy-mute)",children:(0,e.jsx)(t.T,{s:l.sub})},`s-${(0,t.spell)(s,l.id,"tpl")}`),(0,e.jsxs)("div",{className:"mt-8 flex flex-wrap gap-3",children:[(0,e.jsxs)("a",{href:"#residences",className:"inline-flex items-center gap-2 rounded-full bg-(--dy-fg) px-6 py-3 font-semibold text-(--dy-bg) transition hover:gap-3",children:[(0,e.jsx)(t.T,{s:"Find your floor "}),(0,e.jsx)(P,{className:"size-4"})]}),(0,e.jsx)("button",{onClick:()=>r.setAuto(!r.auto),className:"rounded-full border border-(--dy-line) bg-(--dy-glass) px-6 py-3 font-semibold backdrop-blur-xl",children:(0,e.jsx)(t.T,{s:r.auto?"Stop the time-lapse":"Play a day in 30 s"})})]}),(0,e.jsx)("div",{className:"mt-10 flex gap-1.5",children:(0,e.jsx)(t.T,{s:w.map((a,i)=>(0,e.jsxs)("button",{onClick:c=>r.pick(i,c),className:`flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition ${(0,t.spell)(s,r.i===i?"bg-(--dy-ac) text-(--dy-on)":"text-(--dy-mute) hover:bg-(--dy-soft)","tpl")}`,children:[(0,e.jsx)(a.icon,{className:"size-3.5"})," ",(0,e.jsx)(t.T,{s:a.name})]},a.id))})})]})})}),(0,e.jsx)("section",{className:"mx-auto max-w-7xl px-5 py-16 sm:px-8 lg:pl-20",children:(0,e.jsx)("div",{className:"grid max-w-3xl grid-cols-2 gap-3 sm:grid-cols-4",children:(0,e.jsx)(t.T,{s:[["36","floors"],["2.6\xB0","twist per floor"],["212","homes"],["94%","glass fa\xE7ade"]].map(([a,i],c)=>(0,e.jsxs)(n.motion.div,{...A(c*.06),className:`${(0,t.spell)(s,z,"tpl")} rounded-3xl p-5`,children:[(0,e.jsx)("p",{className:"dy-display text-4xl font-semibold",children:(0,e.jsx)(t.T,{s:a})}),(0,e.jsx)("p",{className:"text-sm text-(--dy-mute)",children:(0,e.jsx)(t.T,{s:i})})]},i))})})}),(0,e.jsx)("section",{id:"residences",className:"mx-auto max-w-7xl scroll-mt-20 px-5 py-20 sm:px-8 lg:pl-20",children:(0,e.jsxs)("div",{className:`${(0,t.spell)(s,z,"tpl")} max-w-2xl p-6 sm:p-10`,children:[(0,e.jsx)("h2",{className:"dy-display text-5xl font-semibold",children:(0,e.jsx)(t.T,{s:"Pick a home, then a floor."})}),(0,e.jsx)("p",{className:"mt-2 text-(--dy-mute)",children:(0,e.jsx)(t.T,{s:"Move the slider and the camera flies to that floor and lights it up."})}),(0,e.jsx)("div",{className:"mt-8 grid grid-cols-2 gap-3 sm:grid-cols-4",children:(0,e.jsx)(t.T,{s:H.map(a=>(0,e.jsxs)(_,{as:"button",max:16,onClick:()=>f(a),className:`rounded-2xl border p-4 text-left ${(0,t.spell)(s,o.id===a.id?"border-(--dy-ac) bg-(--dy-soft)":"border-(--dy-line)","tpl")}`,children:[(0,e.jsx)($,{className:"dy-pop-sm size-5 text-(--dy-ac)"}),(0,e.jsx)("p",{className:"mt-3 font-semibold",children:(0,e.jsx)(t.T,{s:a.name})}),(0,e.jsxs)("p",{className:"text-xs text-(--dy-faint)",children:[(0,e.jsx)(t.T,{s:a.area}),(0,e.jsx)(t.T,{s:" m\xB2 \xB7 from floor "}),(0,e.jsx)(t.T,{s:a.from})]})]},a.id))})}),(0,e.jsxs)("label",{className:"mt-8 block",children:[(0,e.jsxs)("span",{className:"flex items-baseline justify-between text-sm font-semibold",children:[(0,e.jsx)(t.T,{s:"Floor "}),(0,e.jsx)("span",{className:"dy-display text-4xl tabular-nums",children:(0,e.jsx)(t.T,{s:m})})]}),(0,e.jsx)("input",{type:"range",min:o.from,max:ve,value:m,onChange:a=>{g(+a.target.value),v(!0)},className:"mt-3 w-full accent-(--dy-ac)"})]}),(0,e.jsxs)("div",{className:"mt-6 flex flex-wrap items-end justify-between gap-4 rounded-3xl bg-(--dy-soft) p-5",children:[(0,e.jsxs)("div",{children:[(0,e.jsxs)("p",{className:"text-sm text-(--dy-mute)",children:[(0,e.jsx)(t.T,{s:o.name}),(0,e.jsx)(t.T,{s:" on floor "}),(0,e.jsx)(t.T,{s:m})," \xB7 ",(0,e.jsx)(t.T,{s:ze(m)})]}),(0,e.jsx)(n.motion.p,{initial:{opacity:.3,y:6},animate:{opacity:1,y:0},className:"dy-display text-4xl font-semibold tabular-nums",children:(0,e.jsx)(t.T,{s:q(ge(o,m))})},`${(0,t.spell)(s,o.id,"tpl")}-${(0,t.spell)(s,m,"tpl")}`)]}),(0,e.jsx)("a",{href:"#enquire",className:"rounded-full bg-(--dy-fg) px-5 py-2.5 text-sm font-semibold text-(--dy-bg)",children:(0,e.jsx)(t.T,{s:"Enquire"})})]})]})}),(0,e.jsx)("section",{id:"plans",className:"mx-auto max-w-7xl scroll-mt-20 px-5 py-20 sm:px-8 lg:pl-20",children:(0,e.jsxs)("div",{className:`${(0,t.spell)(s,z,"tpl")} grid grid-cols-1 gap-8 p-6 sm:p-10 lg:grid-cols-[1fr_1.4fr]`,children:[(0,e.jsxs)("div",{children:[(0,e.jsx)("h2",{className:"dy-display text-5xl font-semibold",children:(0,e.jsx)(t.T,{s:"Floor plans"})}),(0,e.jsx)("p",{className:"mt-2 text-(--dy-mute)",children:(0,e.jsx)(t.T,{s:"Every home is dual-aspect, with a balcony that faces the water."})}),(0,e.jsx)("div",{className:"mt-6 flex flex-wrap gap-2",children:(0,e.jsx)(t.T,{s:H.map(a=>(0,e.jsx)("button",{onClick:()=>f(a),className:`rounded-full px-4 py-2 text-sm font-semibold transition ${(0,t.spell)(s,o.id===a.id?"bg-(--dy-fg) text-(--dy-bg)":"border border-(--dy-line) hover:bg-(--dy-soft)","tpl")}`,children:(0,e.jsx)(t.T,{s:a.name})},a.id))})}),(0,e.jsx)("dl",{className:"mt-8 grid grid-cols-3 gap-3 text-sm",children:(0,e.jsx)(t.T,{s:[["Area",`${(0,t.spell)(s,o.area,"tpl")} m\xB2`],["Bedrooms",o.beds||"Open"],["From",q(ge(o,o.from))]].map(([a,i])=>(0,e.jsxs)("div",{children:[(0,e.jsx)("dt",{className:"text-(--dy-faint)",children:(0,e.jsx)(t.T,{s:a})}),(0,e.jsx)("dd",{className:"mt-1 font-semibold",children:(0,e.jsx)(t.T,{s:i})})]},a))})})]}),(0,e.jsx)(n.AnimatePresence,{mode:"wait",children:(0,e.jsx)(n.motion.div,{initial:{opacity:0,rotateY:-25,transformPerspective:1200},animate:{opacity:1,rotateY:0},exit:{opacity:0,rotateY:25},transition:{duration:.55,ease:F},children:(0,e.jsx)(Ae,{unit:o})},o.id)})]})}),(0,e.jsxs)("section",{id:"amenities",className:"mx-auto max-w-7xl scroll-mt-20 px-5 py-20 sm:px-8 lg:pl-20",children:[(0,e.jsx)(n.motion.h2,{...A(),className:"dy-display text-5xl font-semibold sm:text-6xl",children:(0,e.jsx)(t.T,{s:"Everything, downstairs."})}),(0,e.jsx)("div",{className:"mt-10 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3",children:(0,e.jsx)(t.T,{s:He.map(([a,i,c],S)=>(0,e.jsx)(n.motion.div,{...A(S*.06),children:(0,e.jsxs)(_,{className:`${(0,t.spell)(s,z,"tpl")} h-full rounded-3xl p-6`,children:[(0,e.jsx)("span",{className:"dy-pop grid size-12 place-items-center rounded-2xl bg-linear-to-br from-(--dy-ac) to-(--dy-ac2) text-(--dy-on) shadow-lg",children:(0,e.jsx)(a,{className:"size-5"})}),(0,e.jsx)("p",{className:"dy-display mt-5 text-2xl font-semibold",children:(0,e.jsx)(t.T,{s:i})}),(0,e.jsx)("p",{className:"mt-1 text-sm text-(--dy-mute)",children:(0,e.jsx)(t.T,{s:c})})]})},i))})})]}),(0,e.jsx)("section",{id:"enquire",className:"mx-auto max-w-7xl scroll-mt-20 px-5 pt-12 pb-24 sm:px-8 lg:pl-20",children:(0,e.jsxs)("form",{onSubmit:T,className:`${(0,t.spell)(s,z,"tpl")} grid max-w-3xl grid-cols-1 gap-4 p-6 sm:grid-cols-2 sm:p-10`,children:[(0,e.jsxs)("div",{className:"sm:col-span-2",children:[(0,e.jsx)("h2",{className:"dy-display text-5xl font-semibold",children:(0,e.jsx)(t.T,{s:"Book a viewing"})}),(0,e.jsx)("p",{className:"mt-2 text-(--dy-mute)",children:(0,e.jsx)(t.T,{s:"Viewings run from dawn till late, so you can see your floor at the time of day you love."})})]}),(0,e.jsx)("input",{name:"name",required:!0,placeholder:s("Full name"),className:"rounded-2xl border border-(--dy-line) bg-transparent px-4 py-3 outline-none placeholder:text-(--dy-faint) focus:border-(--dy-ac)"}),(0,e.jsx)("input",{name:"email",type:"email",required:!0,placeholder:s("Email"),className:"rounded-2xl border border-(--dy-line) bg-transparent px-4 py-3 outline-none placeholder:text-(--dy-faint) focus:border-(--dy-ac)"}),(0,e.jsx)("select",{value:o.id,onChange:a=>f(H.find(i=>i.id===a.target.value)),className:"rounded-2xl border border-(--dy-line) bg-(--dy-sf) px-4 py-3 outline-none",children:(0,e.jsx)(t.T,{s:H.map(a=>(0,e.jsx)("option",{value:a.id,children:(0,e.jsx)(t.T,{s:a.name})},a.id))})}),(0,e.jsx)("select",{value:l.id,onChange:a=>r.pick(w.findIndex(i=>i.id===a.target.value)),className:"rounded-2xl border border-(--dy-line) bg-(--dy-sf) px-4 py-3 outline-none",children:(0,e.jsx)(t.T,{s:w.map(a=>(0,e.jsxs)("option",{value:a.id,children:[(0,e.jsx)(t.T,{s:"Viewing at "}),(0,e.jsx)(t.T,{s:(0,t.spell)(s,a.name,"toLowerCase").toLowerCase()})]},a.id))})}),(0,e.jsxs)("button",{className:"rounded-full bg-(--dy-fg) px-6 py-3.5 font-semibold text-(--dy-bg) transition hover:scale-[1.01] sm:col-span-2",children:[(0,e.jsx)(t.T,{s:"Request a "}),(0,e.jsx)(t.T,{s:(0,t.spell)(s,l.name,"toLowerCase").toLowerCase()}),(0,e.jsx)(t.T,{s:" viewing"})]})]})}),(0,e.jsx)(ee,{logo:N,links:["The building","Sustainability","Press","Residents"],note:xe,className:"border-t border-(--dy-line) bg-(--dy-glass) backdrop-blur-xl"})]}),(0,e.jsx)(X,{open:!!k,onClose:()=>b(null),className:"max-w-md",children:(0,e.jsxs)("div",{className:"rounded-[2rem] bg-(--dy-sf) p-8 text-center text-(--dy-fg) ring-1 ring-(--dy-line)",children:[(0,e.jsx)(h,{className:"mx-auto size-10 text-(--dy-ac)"}),(0,e.jsxs)("p",{className:"dy-display mt-4 text-4xl font-semibold",children:[(0,e.jsx)(t.T,{s:"Thank you, "}),(0,e.jsx)(t.T,{s:k}),"."]}),(0,e.jsxs)("p",{className:"mt-3 text-(--dy-mute)",children:[(0,e.jsx)(t.T,{s:"We'll call within a day to book your "}),(0,e.jsx)(t.T,{s:(0,t.spell)(s,l.name,"toLowerCase").toLowerCase()}),(0,e.jsx)(t.T,{s:" viewing of a "}),(0,e.jsx)(t.T,{s:(0,t.spell)(s,o.name,"toLowerCase").toLowerCase()}),(0,e.jsx)(t.T,{s:" around floor "}),(0,e.jsx)(t.T,{s:m}),"."]}),(0,e.jsx)("button",{onClick:()=>b(null),className:"mt-6 rounded-full bg-(--dy-fg) px-6 py-3 font-semibold text-(--dy-bg)",children:(0,e.jsx)(t.T,{s:"Close"})})]})})]})}var Ee=I;export{Ee as default};
