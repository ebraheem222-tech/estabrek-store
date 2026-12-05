import{a as K,b as V,c as Z,d as ee,e as z,f as T,g as te,i as se,j as L,k as ae}from"./c/FDJCOFXB.js";import{f as J,g as U,l as X,r as B,s as O,u as H,w as Q}from"./c/OE4TMIBW.js";import{c as E,d as W,j as C,q as I,z as Y}from"./c/CDSDU76V.js";import{a as k}from"./c/5QLTBRWN.js";import{Df as S,G as A,Nf as M,Ub as D,Vh as G,Wg as j,b,c as oe,d as re,db as F,e as ie,ug as q,wh as P}from"./c/OW5MZXNL.js";var t=b(oe(),1),N=b(re(),1),c=b(ie(),1);var e=b(G(),1),le=B+`
uniform vec4 u_w; uniform float u_pulse;
uniform vec3 u_c1; uniform vec3 u_c2; uniform vec3 u_c3; uniform vec3 u_atm; uniform vec3 u_space;
uniform float u_tilt; uniform float u_rings; uniform float u_glow; uniform float u_shift; uniform float u_spin; uniform float u_scale;
`+O+`
float hash3(vec3 p){ p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float noise3(vec3 x){
  vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(hash3(i), hash3(i + vec3(1, 0, 0)), f.x), mix(hash3(i + vec3(0, 1, 0)), hash3(i + vec3(1, 1, 0)), f.x), f.y),
             mix(mix(hash3(i + vec3(0, 0, 1)), hash3(i + vec3(1, 0, 1)), f.x), mix(hash3(i + vec3(0, 1, 1)), hash3(i + vec3(1, 1, 1)), f.x), f.y), f.z);
}
float fbm3(vec3 p){ float v = 0.0, a = 0.5; for (int i = 0; i < 5; i++){ v += a * noise3(p); p = p * 2.03 + 1.7; a *= 0.5; } return v; }
vec2 sph(vec3 ro, vec3 rd, vec3 c, float r){
  vec3 oc = ro - c; float b = dot(oc, rd); float h = b * b - dot(oc, oc) + r * r;
  if (h < 0.0) return vec2(-1.0); h = sqrt(h); return vec2(-b - h, -b + h);
}
mat3 frame(){
  float ct = cos(u_tilt), st = sin(u_tilt), cs = cos(u_spin), ss = sin(u_spin);
  mat3 tz = mat3(ct, st, 0.0, -st, ct, 0.0, 0.0, 0.0, 1.0);
  mat3 ry = mat3(cs, 0.0, -ss, 0.0, 1.0, 0.0, ss, 0.0, cs);
  return ry * tz;
}
vec3 surf(vec3 q){
  vec3 c = vec3(0.0);
  if (u_w.x > 0.01){
    float h = fbm3(q * 3.0);
    vec3 m = mix(u_c1, u_c2, smoothstep(0.38, 0.72, h));
    m = mix(m, u_c3, smoothstep(0.55, 0.78, fbm3(q * 7.0 + 3.0)) * 0.55);
    float cr = smoothstep(0.08, 0.0, abs(noise3(q * 11.0) - 0.62)) * 0.25;
    m *= 1.0 - cr;
    m = mix(m, vec3(0.96, 0.95, 0.93), smoothstep(0.84, 0.9, abs(q.y) + 0.06 * h));
    c += u_w.x * m;
  }
  if (u_w.y > 0.01){
    float l1 = abs(noise3(q * 4.0) - 0.5), l2 = abs(noise3(q * 9.0 + 5.0) - 0.5), l3 = abs(noise3(q * 17.0 + 9.0) - 0.5);
    vec3 e = mix(u_c1, u_c3, fbm3(q * 2.5) * 0.7);
    e = mix(e, u_c2, smoothstep(0.025, 0.0, l1) * 0.85 + smoothstep(0.018, 0.0, l2) * 0.55 + smoothstep(0.012, 0.0, l3) * 0.3);
    c += u_w.y * e;
  }
  if (u_w.z > 0.01){
    float y = q.y + 0.035 * fbm3(q * vec3(2.0, 8.0, 2.0) + u_time * 0.02);
    vec3 s = mix(u_c1, u_c2, (sin(y * 22.0) * 0.5 + 0.5) * 0.7 + (sin(y * 57.0 + 1.0) * 0.5 + 0.5) * 0.3);
    s = mix(s, u_c3, smoothstep(0.6, 1.0, abs(q.y)) * 0.6);
    c += u_w.z * s;
  }
  if (u_w.w > 0.01){
    float y = q.y + 0.06 * fbm3(q * vec3(3.0, 10.0, 3.0) + u_time * 0.03);
    vec3 nb = mix(u_c1, u_c2, sin(y * 14.0) * 0.5 + 0.5);
    float spot = smoothstep(0.28, 0.1, length((q - normalize(vec3(0.6, -0.35, 0.7))) * vec3(1.0, 1.9, 1.0)));
    nb = mix(nb, u_c3, spot * 0.85);
    nb += vec3(0.85, 0.9, 1.0) * smoothstep(0.7, 0.8, fbm3(q * vec3(2.0, 14.0, 2.0) + 7.0)) * 0.55;
    c += u_w.w * nb;
  }
  return c;
}
float stars(vec2 uv){
  vec2 g = uv * 90.0, id = floor(g);
  float h = hash1(id);
  vec2 f = fract(g) - 0.5 - (vec2(hash1(id + 3.1), hash1(id + 7.7)) - 0.5) * 0.6;
  return step(0.972, h) * smoothstep(0.09, 0.0, length(f)) * (0.4 + 0.6 * hash1(id + 1.3));
}
void main(){
  vec2 uv0 = (gl_FragCoord.xy * 2.0 - u_res) / u_res.y;
  vec2 uv = uv0; uv.x -= u_shift;
  vec3 ro = orbitPos(u_cam, u_target), rd = camRay(uv, ro, u_target, 2.0);
  vec3 L = normalize(vec3(-0.85, 0.25, 0.5));
  float R = u_scale;

  // space: nebula + stars that stretch into warp streaks while arriving
  vec3 col = u_space * (0.15 + 0.55 * vnoise(uv0 * 1.3 + 4.0) * vnoise(uv0 * 3.1));
  float s = 0.0;
  for (int k = 0; k < 8; k++) s += stars(uv0 * (1.0 + float(k) * 0.03 * u_pulse));
  col += vec3(0.85, 0.9, 1.0) * s / (1.0 + 2.5 * u_pulse);

  // Jupiter hangs in Europa's sky
  if (u_w.y > 0.01){
    vec3 jc = vec3(3.0, 2.4, -11.0);
    vec2 jt = sph(ro, rd, jc, 3.6);
    if (jt.x > 0.0){
      vec3 jn = normalize(ro + rd * jt.x - jc);
      float y = jn.y + 0.05 * fbm3(jn * vec3(2.0, 9.0, 2.0));
      vec3 jb = mix(vec3(0.85, 0.72, 0.55), vec3(0.62, 0.38, 0.25), sin(y * 18.0) * 0.5 + 0.5);
      jb = mix(jb, vec3(0.75, 0.3, 0.2), smoothstep(0.18, 0.05, length((jn - normalize(vec3(0.6, -0.3, 0.75))) * vec3(1.0, 2.2, 1.0))));
      col = mix(col, jb * (0.08 + 0.9 * smoothstep(-0.1, 0.4, dot(jn, L))), u_w.y);
    }
  }

  mat3 F = frame();
  vec3 axis = F * vec3(0.0, 1.0, 0.0);
  vec2 pt = sph(ro, rd, vec3(0.0), R);
  // halo
  vec3 oc = ro;
  float b = dot(oc, rd), d = sqrt(max(dot(oc, oc) - b * b, 0.0));
  if (pt.x < 0.0 && b < 0.0){
    vec3 cp = normalize(ro + rd * (-b));
    col += u_atm * u_glow * exp(-(d - R) / R * 9.0) * smoothstep(-0.4, 0.5, dot(cp, L)) * 0.9;
  }
  // moon
  vec3 mc = vec3(cos(u_time * 0.12) * 2.2, 0.55 + sin(u_time * 0.12) * 0.3, sin(u_time * 0.12) * 2.2 - 0.6) * R;
  vec2 mt = sph(ro, rd, mc, 0.11 * R);
  float tPlanet = pt.x > 0.0 ? pt.x : 1e5;
  if (mt.x > 0.0 && mt.x < tPlanet){
    vec3 mn = normalize(ro + rd * mt.x - mc);
    col = vec3(0.55, 0.53, 0.5) * (0.6 + 0.4 * fbm3(mn * 6.0)) * (0.03 + max(dot(mn, L), 0.0));
  }
  if (pt.x > 0.0){
    vec3 p = ro + rd * pt.x, n = normalize(p);
    vec3 q = n * F;
    vec3 alb = surf(q);
    float nl = dot(n, L);
    float dif = smoothstep(-0.08, 0.35, nl) * (0.4 + 0.6 * max(nl, 0.0));
    // ring shadow on the planet
    if (u_rings > 0.01){
      float tr = -dot(p, axis) / dot(L, axis);
      if (tr > 0.0){
        float rr = length(p + L * tr) / R;
        dif *= 1.0 - u_rings * 0.75 * step(1.25, rr) * step(rr, 2.3) * (1.0 - step(1.95, rr) * step(rr, 2.03));
      }
    }
    float nv = max(dot(n, -rd), 0.0);
    vec3 c = alb * dif + alb * 0.015;
    c += u_atm * pow(1.0 - nv, 2.5) * smoothstep(-0.3, 0.4, nl) * u_glow * 1.2;
    c += vec3(1.0) * pow(max(dot(reflect(rd, n), L), 0.0), 40.0) * 0.08 * u_w.w;
    col = c;
  }
  // rings
  if (u_rings > 0.01){
    float tr = -dot(ro, axis) / dot(rd, axis);
    if (tr > 0.0 && (pt.x < 0.0 || tr < pt.x)){
      vec3 p = ro + rd * tr;
      float rr = length(p) / R;
      if (rr > 1.25 && rr < 2.3){
        float dens = (0.55 + 0.45 * sin(rr * 70.0)) * (0.6 + 0.4 * sin(rr * 13.0 + 1.0)) * smoothstep(1.25, 1.35, rr) * smoothstep(2.3, 2.15, rr);
        dens *= 1.0 - 0.9 * step(1.95, rr) * step(rr, 2.03);
        vec2 sh = sph(p, L, vec3(0.0), R);
        float lit = sh.x > 0.0 ? 0.12 : 1.0;
        vec3 rc = mix(vec3(0.85, 0.75, 0.58), vec3(0.6, 0.5, 0.38), sin(rr * 31.0) * 0.5 + 0.5) * lit * (0.35 + 0.65 * abs(dot(axis, L)));
        col = mix(col, rc, clamp(dens, 0.0, 1.0) * 0.85 * u_rings);
      }
    }
  }
  col *= 1.0 - 0.25 * dot(uv0 * 0.45, uv0 * 0.45);
  col = col / (1.0 + col * 0.15);
  gl_FragColor = vec4(pow(col, vec3(0.92)), 1.0);
}`;function ne({live:o}){let l=(0,t.useLx)();return(0,e.jsx)(Q,{className:"fixed inset-0",scale:.75,fallback:"bg-black",label:l("A planet turning in space, drawn live."),setup:a=>{let{gl:p}=a,u=J(p,X,le),d=se(),_=0,i=0,h=.55,x=(g,m)=>{o.step(m),d.step(m),i=L(i,te(),m,3);let y=Math.min(1,window.scrollY/Math.max(1,window.innerHeight)),s=a.cssW/a.cssH;h=L(h,s>1.15?.62*(1-y)+.35*y:0,m,3),_+=m*.07;let r=o.uniforms();p.useProgram(u),U(p,u,{...r,u_time:g,u_res:[a.w,a.h],u_cam:[.3+i*1.6+d.sx*.25,.18-d.sy*.12+i*.2,(s<.8?5.4:3.7)-i*1.1],u_target:[0,s<.8?-.75:0,0],u_shift:h,u_spin:_,u_scale:1-.6*o.pulse*o.pulse}),H(p,u)};return x.dispose=()=>d.dispose(),x}})}var $=[{id:"mars",name:"Mars",g:.38,swatch:"radial-gradient(circle at 35% 35%,#e6a372,#b4532a 55%,#5a1d0c)",css:{bg:"#140806",fg:"#ffe9dd",ac:"#ff7a45",ac2:"#ffb48a",sf:"#21100b",on:"#140806",font:"'Bebas Neue', Impact, sans-serif"},gl:{c1:"#b4532a",c2:"#6e2712",c3:"#e6a372",atm:"#ff9a6a",space:"#2a0f08",tilt:.44,rings:0,glow:.55},head:"Red dust, blue sunsets.",sub:"Seven months out, two years on the surface, and sunsets that turn blue. The trip most people start with.",stats:[["Flight","7 months"],["Gravity","0.38 g"],["Day","24 h 37 m"],["Surface","\u221263 \xB0C"]],mult:1,plan:[["Day 0","Launch from Kourou","Two weeks in the ring station while the transfer burn is timed."],["Month 7","Aerobrake & landing","Through the dust, down to Jezero Base."],["Week 2","Olympus Mons","A three-day rover climb to the rim of the tallest volcano we know."],["Month 26","Return window","Home when the planets line up again."]]},{id:"europa",name:"Europa",g:.13,swatch:"radial-gradient(circle at 35% 35%,#fff,#e9e4dc 50%,#8a4f2e)",css:{bg:"#060b10",fg:"#e8f4fb",ac:"#9fd8ff",ac2:"#d9b38c",sf:"#0c1620",on:"#060b10",font:"'Cormorant Garamond', Georgia, serif"},gl:{c1:"#ece7df",c2:"#8a4f2e",c3:"#c9b59c",atm:"#bfe6ff",space:"#081422",tilt:.05,rings:0,glow:.18},head:"An ocean under the ice.",sub:"Jupiter fills half the sky. Under twenty kilometres of cracked ice there is more water than all of Earth's oceans.",stats:[["Flight","2.1 years"],["Gravity","0.13 g"],["Day","3.5 days"],["Surface","\u2212160 \xB0C"]],mult:3.2,plan:[["Day 0","Launch & Mars flyby","A gravity assist past Mars to pick up speed."],["Year 2","Jupiter capture","Through the radiation belts behind a water shield."],["Week 1","Ice station Thera","Live in the ice, with Jupiter overhead every night."],["Week 3","The descent","A heated probe ride down to the ocean below."]]},{id:"saturn",name:"Saturn",g:1.07,swatch:"radial-gradient(circle at 35% 35%,#fff3d0,#c49a5a 55%,#5a4422)",css:{bg:"#0d0a05",fg:"#fff3dc",ac:"#f5c46b",ac2:"#e2a15a",sf:"#1a140a",on:"#0d0a05",font:"'Syne', 'Space Grotesk', sans-serif"},gl:{c1:"#ead6a6",c2:"#c39853",c3:"#8f7a5a",atm:"#ffe3a8",space:"#1a1306",tilt:.47,rings:1,glow:.45},head:"Live inside the rings.",sub:"A slow cruise through the Cassini gap and a month on Titan's methane shores, with the rings edge-on from the hotel bar.",stats:[["Flight","3.4 years"],["Gravity","1.07 g"],["Day","10 h 33 m"],["Clouds","\u2212139 \xB0C"]],mult:5,plan:[["Day 0","Launch & Jupiter assist","A slingshot round Jupiter halves the trip."],["Year 3","Ring plane crossing","The ship threads the Cassini division at walking pace."],["Month 1","Titan","Lakes of methane under an orange sky. Wings work here."],["Month 2","Enceladus geysers","Fly through ice fountains 200 km high."]]},{id:"neptune",name:"Neptune",g:1.14,swatch:"radial-gradient(circle at 35% 35%,#9cc2ff,#3f6fe0 55%,#0e1f55)",css:{bg:"#030716",fg:"#e3ecff",ac:"#5f8dff",ac2:"#7df0ff",sf:"#081030",on:"#030716",font:"'Unbounded', 'Space Grotesk', sans-serif"},gl:{c1:"#4a7ae8",c2:"#2a4fb8",c3:"#0e1f55",atm:"#6fb2ff",space:"#050d2a",tilt:.49,rings:0,glow:1},head:"The edge of the map.",sub:"The windiest place in the Solar System and the last stop before the dark. Nine years out, for the very few.",stats:[["Flight","9 years"],["Gravity","1.14 g"],["Day","16 h 6 m"],["Clouds","\u2212201 \xB0C"]],mult:9,plan:[["Day 0","Launch & sleep","Most of the trip in long sleep, waking every year."],["Year 9","Triton orbit","Nitrogen geysers on a moon that orbits backwards."],["Week 2","Storm watch","Front row for winds of 2,000 km/h."],["Week 4","The farside","Look back: the Sun is just a very bright star."]]}],v=[["Pod","A private sleep pod and shared lounges",18e4],["Berth","Your own cabin with a porthole",32e4],["Suite","Two rooms, a window wall and a chef",76e4]],ce=[S,M,F,j],w="rounded-[1.75rem] border border-(--dy-line) bg-(--dy-glass) backdrop-blur-xl";function R(){let o=(0,t.useLx)(),l=K($,{mode:"ripple-all"}),{t:a}=l,[p,u]=(0,N.useState)(70),[d,_]=(0,N.useState)(1),[i,h]=(0,N.useState)(2),[x,g]=(0,N.useState)(null),m=Math.round(v[d][2]*a.mult/1e3)*1e3,y=(0,e.jsxs)("a",{href:"#top",className:"dy-display flex items-center gap-2 text-2xl font-bold tracking-wide text-(--dy-fg)",children:[(0,e.jsx)("span",{className:"relative size-7 rounded-full",style:{background:(0,t.cv)(a.swatch)},children:(0,e.jsx)("span",{className:"absolute -inset-1 rounded-full border border-(--dy-ac)/60 [transform:rotateX(70deg)]"})}),(0,e.jsx)(t.T,{s:"FARSIDE"})]});return(0,e.jsxs)(V,{t:a,className:"font-sans",children:[(0,e.jsx)(ne,{live:l.live}),(0,e.jsx)(E,{logo:y,links:[["Destinations","worlds"],["Itinerary","itinerary"],["Your weight","weight"],["Cabins","book"]],solid:"border-b border-(--dy-line) bg-(--dy-glass) backdrop-blur-xl",linkClass:"text-(--dy-mute) hover:text-(--dy-fg)",sheet:"bg-(--dy-bg) text-(--dy-fg)",cta:(0,e.jsx)("a",{href:"#book",className:"block rounded-full bg-(--dy-fg) px-4 py-2 text-sm font-semibold text-(--dy-bg)",children:(0,e.jsx)(t.T,{s:"Reserve a seat"})})}),(0,e.jsx)(Z,{dyn:l,label:o("Destination")}),(0,e.jsxs)("main",{className:"relative z-10",children:[(0,e.jsx)("header",{id:"top",className:"flex min-h-[100svh] items-end md:items-center",children:(0,e.jsx)("div",{className:"mx-auto w-full max-w-7xl px-5 pt-28 pb-24 sm:px-8",children:(0,e.jsxs)("div",{className:"max-w-xl",children:[(0,e.jsxs)("p",{className:"flex items-center gap-2 font-mono text-xs tracking-[0.3em] text-(--dy-ac) uppercase",children:[(0,e.jsx)(D,{className:"size-3.5"}),(0,e.jsx)(t.T,{s:"Now boarding \xB7 "}),(0,e.jsx)(t.T,{s:a.name})]}),(0,e.jsx)("h1",{className:"dy-display mt-4 text-6xl leading-[0.95] font-bold tracking-tight sm:text-7xl lg:text-8xl",children:(0,e.jsx)(z,{text:a.head},a.id)}),(0,e.jsx)(c.motion.p,{initial:{opacity:0,y:12},animate:{opacity:1,y:0},transition:{duration:.7,delay:.3,ease:k},className:"mt-5 max-w-md text-lg text-(--dy-mute)",children:(0,e.jsx)(t.T,{s:a.sub})},`s-${(0,t.spell)(o,a.id,"tpl")}`),(0,e.jsxs)("div",{className:"mt-8 flex flex-wrap gap-3",children:[(0,e.jsxs)("a",{href:"#book",className:"inline-flex items-center gap-2 rounded-full bg-(--dy-fg) px-6 py-3 font-semibold text-(--dy-bg) transition hover:gap-3",children:[(0,e.jsx)(t.T,{s:"Book "}),(0,e.jsx)(t.T,{s:a.name})," ",(0,e.jsx)(A,{className:"size-4"})]}),(0,e.jsx)("a",{href:"#itinerary",className:"rounded-full border border-(--dy-line) bg-(--dy-glass) px-6 py-3 font-semibold backdrop-blur-xl",children:(0,e.jsx)(t.T,{s:"The itinerary"})})]}),(0,e.jsx)("dl",{className:"mt-10 grid max-w-lg grid-cols-2 gap-2 sm:grid-cols-4",children:(0,e.jsx)(t.T,{s:a.stats.map(([s,r],n)=>{let f=ce[n];return(0,e.jsxs)("div",{className:`${(0,t.spell)(o,w,"tpl")} rounded-2xl px-3 py-2.5`,children:[(0,e.jsxs)("dt",{className:"flex items-center gap-1 text-[11px] text-(--dy-faint)",children:[(0,e.jsx)(f,{className:"size-3"}),(0,e.jsx)(t.T,{s})]}),(0,e.jsx)(c.motion.dd,{initial:{opacity:0,rotateX:90},animate:{opacity:1,rotateX:0},transition:{delay:.1*n,ease:k},className:"mt-0.5 font-semibold",children:(0,e.jsx)(t.T,{s:r})},`${(0,t.spell)(o,a.id,"tpl")}${(0,t.spell)(o,r,"tpl")}`)]},s)})})})]})})}),(0,e.jsxs)("section",{id:"worlds",className:"mx-auto max-w-7xl scroll-mt-20 px-5 py-24 sm:px-8",children:[(0,e.jsx)(c.motion.h2,{...T(),className:"dy-display text-5xl font-bold sm:text-6xl",children:(0,e.jsx)(t.T,{s:"Four worlds, one ticket office."})}),(0,e.jsx)("div",{className:"mt-10 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4",children:(0,e.jsx)(t.T,{s:$.map((s,r)=>(0,e.jsx)(c.motion.div,{...T(r*.07),children:(0,e.jsxs)(ee,{as:"button",onClick:n=>l.pick(r,n),"aria-pressed":l.i===r,className:`${(0,t.spell)(o,w,"tpl")} block h-full w-full p-6 text-left ${(0,t.spell)(o,l.i===r?"ring-2 ring-(--dy-ac)":"","tpl")}`,children:[(0,e.jsx)("span",{className:"dy-pop block size-28 rounded-full shadow-[0_0_60px_-10px_rgba(255,255,255,0.35)]",style:{background:(0,t.cv)(s.swatch)}}),(0,e.jsx)("p",{className:"mt-6 text-3xl font-bold",style:{fontFamily:s.css.font},children:(0,e.jsx)(t.T,{s:s.name})}),(0,e.jsxs)("p",{className:"mt-1 text-sm text-(--dy-mute)",children:[(0,e.jsx)(t.T,{s:s.stats[0][1]})," \xB7 ",(0,e.jsx)(t.T,{s:s.stats[1][1]})]}),(0,e.jsxs)("p",{className:"mt-4 text-sm",children:[(0,e.jsx)(t.T,{s:"from "}),(0,e.jsx)("b",{className:"text-lg",children:(0,e.jsx)(t.T,{s:C(Math.round(v[0][2]*s.mult/1e3)*1e3)})})]})]})},s.id))})})]}),(0,e.jsxs)("section",{id:"itinerary",className:"mx-auto grid max-w-7xl scroll-mt-20 grid-cols-1 gap-10 px-5 py-16 sm:px-8 lg:grid-cols-[1fr_1.4fr]",children:[(0,e.jsxs)("div",{className:"lg:sticky lg:top-28 lg:self-start",children:[(0,e.jsx)("p",{className:"font-mono text-xs tracking-[0.3em] text-(--dy-ac) uppercase",children:(0,e.jsx)(t.T,{s:"Itinerary"})}),(0,e.jsx)("h2",{className:"dy-display mt-3 text-6xl leading-none font-bold",children:(0,e.jsx)(z,{text:`The ${(0,t.spell)(o,a.name,"tpl")} run`},`i-${(0,t.spell)(o,a.id,"tpl")}`)})]}),(0,e.jsx)("ol",{className:"relative space-y-3 border-l border-(--dy-line) pl-6 [perspective:1200px]",children:(0,e.jsx)(c.AnimatePresence,{mode:"popLayout",initial:!1,children:(0,e.jsx)(t.T,{s:a.plan.map(([s,r,n],f)=>(0,e.jsxs)(c.motion.li,{initial:{opacity:0,rotateX:-70,y:30},animate:{opacity:1,rotateX:0,y:0},exit:{opacity:0,rotateX:60},transition:{duration:.65,delay:f*.08,ease:k},className:`${(0,t.spell)(o,w,"tpl")} relative origin-top p-5`,children:[(0,e.jsx)("span",{className:"absolute top-6 -left-[31px] size-3 rounded-full bg-(--dy-ac) shadow-[0_0_12px_var(--dy-ac)]"}),(0,e.jsx)("span",{className:"font-mono text-xs text-(--dy-ac)",children:(0,e.jsx)(t.T,{s})}),(0,e.jsx)("p",{className:"dy-display text-2xl font-bold",children:(0,e.jsx)(t.T,{s:r})}),(0,e.jsx)("p",{className:"text-sm text-(--dy-mute)",children:(0,e.jsx)(t.T,{s:n})})]},`${(0,t.spell)(o,a.id,"tpl")}-${(0,t.spell)(o,r,"tpl")}`))})})})]}),(0,e.jsx)("section",{id:"weight",className:"mx-auto max-w-7xl scroll-mt-20 px-5 py-16 sm:px-8",children:(0,e.jsxs)("div",{className:`${(0,t.spell)(o,w,"tpl")} p-6 sm:p-10`,children:[(0,e.jsxs)("div",{className:"flex flex-wrap items-end justify-between gap-4",children:[(0,e.jsx)("h2",{className:"dy-display text-4xl font-bold sm:text-5xl",children:(0,e.jsx)(t.T,{s:"What you'd weigh"})}),(0,e.jsxs)("label",{className:"flex items-center gap-3 text-sm",children:[(0,e.jsx)(t.T,{s:"On Earth"}),(0,e.jsx)("input",{type:"number",min:20,max:250,value:p,onChange:s=>u(Math.max(0,+s.target.value||0)),className:"w-20 rounded-xl border border-(--dy-line) bg-transparent px-3 py-2 text-right font-semibold outline-none focus:border-(--dy-ac)"}),(0,e.jsx)(t.T,{s:" kg"})]})]}),(0,e.jsx)("div",{className:"mt-8 grid grid-cols-2 gap-3 sm:grid-cols-4",children:(0,e.jsx)(t.T,{s:$.map((s,r)=>(0,e.jsxs)("button",{onClick:n=>l.pick(r,n),className:`rounded-2xl border p-5 text-left transition ${(0,t.spell)(o,l.i===r?"border-(--dy-ac) bg-(--dy-soft)":"border-(--dy-line)","tpl")}`,children:[(0,e.jsx)("p",{className:"text-sm text-(--dy-mute)",children:(0,e.jsx)(t.T,{s:s.name})}),(0,e.jsxs)("p",{className:"dy-display text-4xl font-bold tabular-nums",children:[(0,e.jsx)(t.T,{s:(p*s.g).toFixed(1)}),(0,e.jsx)("span",{className:"text-base",children:(0,e.jsx)(t.T,{s:" kg"})})]}),(0,e.jsx)("div",{className:"mt-3 h-1.5 rounded-full bg-(--dy-soft)",children:(0,e.jsx)(c.motion.div,{className:"h-full rounded-full bg-(--dy-ac)",animate:{width:`${Math.min(100,s.g*80)}%`}})})]},s.id))})})]})}),(0,e.jsx)("section",{id:"book",className:"mx-auto max-w-7xl scroll-mt-20 px-5 pt-16 pb-24 sm:px-8",children:(0,e.jsxs)("div",{className:`${(0,t.spell)(o,w,"tpl")} grid grid-cols-1 gap-8 p-6 sm:p-10 lg:grid-cols-[1.3fr_1fr]`,children:[(0,e.jsxs)("div",{children:[(0,e.jsx)("h2",{className:"dy-display text-5xl font-bold",children:(0,e.jsx)(t.T,{s:"Choose a cabin"})}),(0,e.jsx)("p",{className:"mt-2 text-(--dy-mute)",children:(0,e.jsx)(t.T,{s:"Prices are per person, return, and grow with the distance."})}),(0,e.jsx)("div",{className:"mt-6 grid grid-cols-1 gap-3 sm:grid-cols-3",children:(0,e.jsx)(t.T,{s:v.map(([s,r,n],f)=>(0,e.jsxs)("button",{onClick:()=>_(f),className:`rounded-2xl border p-4 text-left transition ${(0,t.spell)(o,d===f?"border-(--dy-ac) bg-(--dy-soft)":"border-(--dy-line)","tpl")}`,children:[(0,e.jsx)("b",{className:"dy-display text-xl",children:(0,e.jsx)(t.T,{s})}),(0,e.jsx)("p",{className:"mt-1 text-xs text-(--dy-mute)",children:(0,e.jsx)(t.T,{s:r})}),(0,e.jsx)("p",{className:"mt-3 text-sm font-semibold",children:(0,e.jsx)(t.T,{s:C(Math.round(n*a.mult/1e3)*1e3)})})]},s))})}),(0,e.jsxs)("div",{className:"mt-6 flex items-center gap-4 text-sm font-semibold",children:[(0,e.jsx)(P,{className:"size-4"}),(0,e.jsx)(t.T,{s:"Travellers "}),(0,e.jsx)(Y,{value:i,onChange:h,min:1,max:6,btn:"grid size-9 place-items-center rounded-full border border-(--dy-line)",label:"travellers"})]})]}),(0,e.jsxs)("div",{className:"flex flex-col justify-between rounded-[1.5rem] bg-linear-to-br from-(--dy-ac) to-(--dy-ac2) p-6 text-(--dy-on)",children:[(0,e.jsxs)("div",{children:[(0,e.jsxs)("p",{className:"text-sm font-semibold opacity-75",children:[(0,e.jsx)(t.T,{s:a.name})," \xB7 ",(0,e.jsx)(t.T,{s:v[d][0]})," \xB7 ",(0,e.jsx)(t.T,{s:i})," ",(0,e.jsx)(t.T,{s:i===1?"traveller":"travellers"})]}),(0,e.jsx)(c.motion.p,{initial:{opacity:0,y:-8},animate:{opacity:1,y:0},className:"dy-display mt-3 text-5xl font-bold tabular-nums",children:(0,e.jsx)(t.T,{s:C(m*i)})},m*i),(0,e.jsx)("p",{className:"mt-2 text-sm opacity-80",children:(0,e.jsx)(t.T,{s:"10% deposit today, the rest at the launch window."})})]}),(0,e.jsxs)("button",{onClick:()=>g(`FS-${(0,t.spell)(o,(0,t.spell)(o,a.id,"slice").slice(0,2).toUpperCase(),"tpl")}${Math.floor(1e4+Math.random()*89999)}`),className:"mt-8 flex items-center justify-center gap-2 rounded-full bg-(--dy-on) px-6 py-3.5 font-bold text-(--dy-fg)",children:[(0,e.jsx)(S,{className:"size-4"}),(0,e.jsx)(t.T,{s:"Reserve seats"})]})]})]})}),(0,e.jsx)(I,{logo:y,links:["Safety","Training","Careers","Press"],note:ae,className:"border-t border-(--dy-line) bg-(--dy-glass) backdrop-blur-xl"})]}),(0,e.jsx)(W,{open:!!x,onClose:()=>g(null),className:"max-w-md",children:(0,e.jsxs)("div",{className:"rounded-[1.75rem] bg-(--dy-sf) p-8 text-center text-(--dy-fg) ring-1 ring-(--dy-line)",children:[(0,e.jsx)(q,{className:"mx-auto size-10 text-(--dy-ac)"}),(0,e.jsxs)("p",{className:"dy-display mt-4 text-4xl font-bold",children:[(0,e.jsx)(t.T,{s:"See you on "}),(0,e.jsx)(t.T,{s:a.name}),"."]}),(0,e.jsxs)("p",{className:"mt-3 text-(--dy-mute)",children:[(0,e.jsx)(t.T,{s:i})," \xD7 ",(0,e.jsx)(t.T,{s:v[d][0]}),(0,e.jsx)(t.T,{s:". Training starts eighteen months before launch."})]}),(0,e.jsx)("p",{className:"mt-4 font-mono text-sm text-(--dy-ac)",children:(0,e.jsx)(t.T,{s:x})}),(0,e.jsx)("button",{onClick:()=>g(null),className:"mt-6 rounded-full bg-(--dy-fg) px-6 py-3 font-semibold text-(--dy-bg)",children:(0,e.jsx)(t.T,{s:"Ad astra"})})]})})]})}var ye=R;export{ye as default};
