import{a as ee,b as se,c as te,d as ae,e as oe,f as C,i as le,j as S,k as ne}from"./c/FDJCOFXB.js";import{f as Y,g as j,l as Q,r as U,s as J,u as Z,w as K}from"./c/OE4TMIBW.js";import{c as I,d as V,j as T,q as O,r as B}from"./c/CDSDU76V.js";import{a as N}from"./c/5QLTBRWN.js";import{G as D,Gc as L,Uh as W,V as H,Vh as X,b as h,c as de,d as ce,e as me,sg as G,xe as P,ze as F}from"./c/OW5MZXNL.js";var s=h(de(),1),g=h(ce(),1),m=h(me(),1);var e=h(X(),1),_=t=>Math.sin(t*.045)*5+Math.sin(t*.013)*9,fe=U+`
uniform vec4 u_w; uniform float u_pulse;
uniform vec3 u_skyTop; uniform vec3 u_skyHor; uniform vec3 u_sun; uniform vec3 u_g1; uniform vec3 u_g2; uniform vec3 u_rock;
uniform float u_sunEl; uniform float u_night; uniform float u_snow; uniform float u_wet; uniform float u_z; uniform float u_roll; uniform float u_shift; uniform vec2 u_look;
`+J+`
float roadX(float z){ return sin(z * 0.045) * 5.0 + sin(z * 0.013) * 9.0; }
float terrain(vec2 xz){
  float rx = xz.x - roadX(xz.y);
  float side = smoothstep(4.0, 11.0, abs(rx)), far = smoothstep(6.0, 24.0, abs(rx));
  vec2 q = xz * 0.05;
  float h = 0.0, tall = 0.0;
  if (u_w.x > 0.001) h += u_w.x * (vnoise(q) * 0.6 + vnoise(q * 2.1) * 0.3 + vnoise(q * 4.3) * 0.1) * 9.0;
  if (u_w.y > 0.001){ float c = vnoise(q * 0.8) * 0.7 + vnoise(q * 2.3) * 0.3; h += u_w.y * c * 3.0; tall += u_w.y * smoothstep(0.48, 0.55, c) * 16.0; }
  if (u_w.z > 0.001) h += u_w.z * vnoise(q * 1.5) * 2.0;
  if (u_w.w > 0.001){ float r = 1.0 - abs(vnoise(q * 0.7) * 2.0 - 1.0); h += u_w.w * vnoise(q * 3.0) * 3.0; tall += u_w.w * r * r * 24.0; }
  return h * side + tall * far - 0.02 * (1.0 - side);
}
vec3 sky(vec3 rd, vec3 sd){
  vec3 c = mix(u_skyHor, u_skyTop, pow(clamp(rd.y, 0.0, 1.0), 0.55));
  float s = max(dot(rd, sd), 0.0);
  c += u_sun * (pow(s, 600.0) * (6.0 - u_night * 4.5) + pow(s, 10.0) * 0.35 * (1.0 - u_night * 0.8));
  if (u_night > 0.01 && rd.y > 0.0){
    vec2 g = rd.xz / (rd.y + 0.3) * 70.0;
    float h = hash1(floor(g));
    c += step(0.98, h) * smoothstep(0.45, 0.0, length(fract(g) - 0.5)) * u_night;
    c += vec3(1.0, 0.55, 0.25) * exp(-rd.y * 14.0) * 0.35 * u_night * smoothstep(-0.2, 0.6, rd.z);
  }
  vec2 cq = rd.xz / (rd.y + 0.15) * 1.2 + vec2(0.0, u_z * 0.002);
  float cl = smoothstep(0.55, 0.85, vnoise(cq) * 0.6 + vnoise(cq * 2.5) * 0.4) * smoothstep(0.0, 0.25, rd.y);
  c = mix(c, mix(u_skyHor, vec3(1.0), 0.6 - u_night * 0.5) + u_sun * pow(s, 4.0) * 0.3, cl * 0.5);
  return c;
}
void main(){
  vec2 uv = (gl_FragCoord.xy * 2.0 - u_res) / u_res.y;
  uv.x -= u_shift;
  uv = rot(u_roll) * uv;
  float z = u_z;
  vec3 ro = vec3(roadX(z) + 1.5, 1.45, z);
  vec3 ta = vec3(roadX(z + 14.0) + 1.5 + u_look.x * 4.0, 1.0 + u_look.y * 2.0, z + 14.0);
  vec3 rd = camRay(uv, ro, ta, 1.4);
  vec3 sd = normalize(vec3(-0.4, sin(u_sunEl), 0.9));
  vec3 col = sky(rd, sd);
  float t = 0.2, hit = 0.0;
  for (int i = 0; i < 110; i++){
    vec3 p = ro + rd * t;
    float h = p.y - terrain(p.xz);
    if (h < 0.0015 * t){ hit = 1.0; break; }
    if (t > 140.0) break;
    t += max(h * 0.45, 0.02 * t);
  }
  if (hit > 0.5){
    vec3 p = ro + rd * t;
    vec2 e = vec2(0.08, 0.0);
    vec3 n = normalize(vec3(terrain(p.xz - e.xy) - terrain(p.xz + e.xy), 2.0 * e.x, terrain(p.xz - e.yx) - terrain(p.xz + e.yx)));
    float rx = p.x - roadX(p.z);
    float slope = 1.0 - n.y;
    vec3 alb = mix(u_g1, u_g2, vnoise(p.xz * 0.3) * 0.7 + vnoise(p.xz * 2.0) * 0.3);
    alb = mix(alb, u_rock, smoothstep(0.25, 0.5, slope));
    alb *= 1.0 - u_w.y * 0.25 * step(0.5, fract(p.y * 0.8));
    alb = mix(alb, vec3(0.94, 0.96, 1.0), u_snow * smoothstep(0.55, 0.3, slope));
    float spec = 0.0;
    float onRoad = smoothstep(3.4, 3.2, abs(rx));
    if (onRoad > 0.0){
      vec3 asphalt = vec3(0.11, 0.11, 0.12) * (0.85 + 0.3 * vnoise(p.xz * 6.0));
      float dash = step(abs(rx), 0.09) * step(0.5, fract(p.z * 0.12));
      float edge = step(abs(abs(rx) - 3.0), 0.08);
      asphalt = mix(asphalt, vec3(0.95, 0.85, 0.35), dash);
      asphalt = mix(asphalt, vec3(0.92), edge);
      asphalt = mix(asphalt, vec3(0.9, 0.93, 0.97), u_snow * smoothstep(2.2, 3.3, abs(rx)) * 0.8);
      alb = mix(alb, asphalt, onRoad);
      spec = u_wet * onRoad;
    }
    float dif = max(dot(n, sd), 0.0);
    float sunI = 1.0 - u_night * 0.85;
    vec3 c = alb * (mix(u_skyHor, u_skyTop, 0.5) * 0.45 + u_sun * dif * 1.1 * sunI);
    // street lights at night: pools of light on the road
    if (u_night > 0.01){
      float pool = 0.0;
      float z0 = floor(p.z / 12.0) * 12.0;
      for (int k = -1; k <= 1; k++){
        float lz = z0 + float(k) * 12.0 + 6.0;
        vec2 lp = vec2(roadX(lz) + 4.2, lz);
        pool += exp(-dot(p.xz - lp, p.xz - lp) * 0.06);
      }
      c += alb * vec3(1.0, 0.72, 0.4) * pool * 2.5 * u_night + vec3(1.0, 0.75, 0.45) * pool * spec * 0.6 * u_night;
    }
    if (spec > 0.0) c = mix(c, sky(reflect(rd, n), sd), spec * 0.35 * smoothstep(0.0, 1.0, 1.0 - max(dot(n, -rd), 0.0)));
    col = mix(c, u_skyHor, 1.0 - exp(-t * mix(0.012, 0.02, u_night)));
  }
  // the lamps themselves
  if (u_night > 0.01){
    vec3 fw = normalize(ta - ro), rt = normalize(cross(fw, vec3(0.0, 1.0, 0.0))), up = cross(rt, fw);
    float glow = 0.0;
    float zs = floor(z / 12.0) * 12.0;
    for (int k = 0; k < 9; k++){
      float lz = zs + float(k) * 12.0 + 6.0;
      vec3 v = vec3(roadX(lz) + 4.2, 5.0, lz) - ro;
      float dz = dot(v, fw);
      if (dz < 0.5) continue;
      vec2 sp = vec2(dot(v, rt), dot(v, up)) / dz * 1.4;
      vec2 d = uv - sp;
      glow += exp(-dot(d, d) * 9000.0 / (1.0 + dz * 0.05)) * 2.0 + exp(-length(d) * 40.0) * 0.25;
    }
    col += vec3(1.0, 0.78, 0.5) * glow * u_night;
  }
  // speed streaks while the mode changes
  col += u_skyHor * u_pulse * 0.25 * smoothstep(0.3, 1.2, length(uv)) * step(0.7, hash1(vec2(floor(atan(uv.y, uv.x) * 40.0), floor(length(uv) * 4.0 - u_time * 30.0))));
  col *= 1.0 - 0.22 * dot(uv * 0.5, uv * 0.5);
  gl_FragColor = vec4(col / (1.0 + col * 0.12), 1.0);
}`;function pe({live:t}){let f=(0,s.useLx)();return(0,e.jsx)(K,{className:"fixed inset-0",scale:.55,fallback:"bg-linear-to-b from-sky-300 to-green-200",label:f("Driving down a winding road through the landscape of the chosen drive mode."),setup:o=>{let{gl:i}=o,x=Y(i,Q,fe),d=le(),p=0,u=.3,y=0,r=(R,n)=>{t.step(n),d.step(n),p+=n*(t.cur.speed+t.pulse*40);let k=(_(p+16)-_(p))/16-(_(p)-_(p-16))/16;y=S(y,-k*1.6,n,3);let $=Math.min(1,window.scrollY/Math.max(1,window.innerHeight));u=S(u,o.cssW/o.cssH>1.15?.3*(1-$):0,n,3),i.useProgram(x),j(i,x,{...t.uniforms(),u_time:R,u_res:[o.w,o.h],u_z:p,u_roll:y,u_shift:u,u_look:[d.sx*.5,d.sy*.3]}),Z(i,x)};return r.dispose=()=>d.dispose(),r}})}var ie=[{id:"eco",name:"Eco",icon:W,light:!0,kmh:72,range:742,kw:90,swatch:"linear-gradient(135deg,#bbf7d0,#16a34a)",css:{bg:"#f1f7ee",fg:"#14261a",ac:"#16a34a",ac2:"#0ea5e9",sf:"#fafdf8",on:"#ffffff",font:"'Plus Jakarta Sans', Inter, sans-serif"},gl:{skyTop:"#5aa0e8",skyHor:"#d8ecf7",sun:"#fff4dc",g1:"#5c9e48",g2:"#9cc26a",rock:"#7d7a6a",sunEl:.8,night:0,snow:0,wet:0,speed:15},head:"Quiet miles.",sub:"Soft throttle, maximum regen and a route that avoids hills. 742 km on a charge, most of them in silence.",stats:[["0\u2013100","7.9 s"],["Range","742 km"],["Ride","Comfort"],["Regen","Max"]]},{id:"sport",name:"Sport",icon:L,light:!1,kmh:168,range:520,kw:480,swatch:"linear-gradient(135deg,#ffb020,#c2410c)",css:{bg:"#140705",fg:"#fff0e8",ac:"#ff4d1f",ac2:"#ffb020",sf:"#21100b",on:"#140705",font:"'Russo One', 'Space Grotesk', sans-serif"},gl:{skyTop:"#2a1a4a",skyHor:"#ff8a4c",sun:"#ffb070",g1:"#b4532a",g2:"#d9874a",rock:"#7a2e16",sunEl:.06,night:.1,snow:0,wet:0,speed:36},head:"Launch mode, engaged.",sub:"Both motors awake, the suspension drops 20 mm and 0\u2013100 takes 3.1 seconds. The canyon road is optional.",stats:[["0\u2013100","3.1 s"],["Range","520 km"],["Ride","\u221220 mm"],["Power","480 kW"]]},{id:"night",name:"Night",icon:P,light:!1,kmh:96,range:690,kw:220,swatch:"linear-gradient(135deg,#0f172a,#38e1ff)",css:{bg:"#05070f",fg:"#e6f0ff",ac:"#38e1ff",ac2:"#a78bfa",sf:"#0b1020",on:"#05070f",font:"'Orbitron', 'Space Grotesk', sans-serif"},gl:{skyTop:"#03050d",skyHor:"#18203c",sun:"#9fb4ff",g1:"#10141f",g2:"#1c2233",rock:"#1a1d26",sunEl:.32,night:1,snow:0,wet:1,speed:20},head:"Owns the dark.",sub:"Matrix headlights that carve around oncoming cars, a dimmed cabin and night vision on the dash. Wet roads, no problem.",stats:[["0\u2013100","4.6 s"],["Range","690 km"],["Lights","Matrix LED"],["Cabin","Dimmed"]]},{id:"snow",name:"Snow",icon:G,light:!0,kmh:54,range:610,kw:160,swatch:"linear-gradient(135deg,#ffffff,#93c5fd)",css:{bg:"#eef4fa",fg:"#0f2233",ac:"#2563eb",ac2:"#64748b",sf:"#f8fbfe",on:"#ffffff",font:"'Space Grotesk', Inter, sans-serif"},gl:{skyTop:"#8fb4d9",skyHor:"#e8f0f8",sun:"#ffffff",g1:"#e5ecf4",g2:"#c4d2e0",rock:"#5b6472",sunEl:.45,night:0,snow:1,wet:.35,speed:11},head:"Grip, on anything.",sub:"Torque split a thousand times a second, a heat pump that warms the battery and +30 mm of ground clearance.",stats:[["0\u2013100","5.8 s"],["Range","610 km"],["Ride","+30 mm"],["Traction","Ice"]]}],b=[["Glacier","#e5e7eb"],["Graphite","#374151"],["Ember","#c2410c"],["Lagoon","#0e7490"],["Moss","#4d7c0f"],["Midnight","#1e1b4b"]],z=[["Standard",0,560,54900],["Long Range",1,742,61900],["Performance",2,650,72900]],v="rounded-[1.75rem] border border-(--dy-line) bg-(--dy-glass) backdrop-blur-xl";function E(){let t=(0,s.useLx)(),f=ee(ie,{mode:"ripple"}),{t:o}=f,[i,x]=(0,g.useState)(2),[d,p]=(0,g.useState)(1),[u,y]=(0,g.useState)(1),[r,R]=(0,g.useState)(15),[n,k]=(0,g.useState)(80),[$,M]=(0,g.useState)(!1),re=Math.max(0,Math.round((n-r)/100*100/250*60*(n>80?1.35:1))),A=o.icon,q=(0,e.jsxs)("a",{href:"#top",className:"dy-display text-2xl font-bold tracking-[0.25em] text-(--dy-fg)",children:[(0,e.jsx)(s.T,{s:"VELA"}),(0,e.jsx)("span",{className:"text-(--dy-ac)",children:"\xB7"})]});return(0,e.jsxs)(se,{t:o,className:"font-sans",children:[(0,e.jsx)(pe,{live:f.live}),(0,e.jsx)("div",{className:"pointer-events-none fixed inset-0 z-[1] bg-linear-to-r from-(--dy-bg)/55 via-transparent to-transparent"}),(0,e.jsx)(I,{logo:q,links:[["Modes","modes"],["Configure","build"],["Charging","charge"],["Reserve","reserve"]],solid:"border-b border-(--dy-line) bg-(--dy-glass) backdrop-blur-xl",linkClass:"text-(--dy-mute) hover:text-(--dy-fg)",sheet:"bg-(--dy-bg) text-(--dy-fg)",cta:(0,e.jsx)("a",{href:"#reserve",className:"block rounded-full bg-(--dy-fg) px-4 py-2 text-sm font-semibold text-(--dy-bg)",children:(0,e.jsx)(s.T,{s:"Reserve \xB7 $500"})})}),(0,e.jsx)(te,{dyn:f,label:t("Mode"),icon:a=>(0,e.jsx)(a.icon,{className:"size-3.5 text-white drop-shadow"})}),(0,e.jsxs)("main",{className:"relative z-10",children:[(0,e.jsx)("header",{id:"top",className:"flex min-h-[100svh] items-end md:items-center",children:(0,e.jsx)("div",{className:"mx-auto w-full max-w-7xl px-5 pt-28 pb-24 sm:px-8",children:(0,e.jsxs)("div",{className:"max-w-xl",children:[(0,e.jsxs)("p",{className:"inline-flex items-center gap-2 rounded-full border border-(--dy-line) bg-(--dy-glass) px-3 py-1.5 font-mono text-xs tracking-widest uppercase backdrop-blur-xl",children:[(0,e.jsx)(A,{className:"size-3.5 text-(--dy-ac)"}),(0,e.jsx)(s.T,{s:"Vela Arc \xB7 "}),(0,e.jsx)(s.T,{s:o.name}),(0,e.jsx)(s.T,{s:" mode"})]}),(0,e.jsx)("h1",{className:"dy-display mt-5 text-6xl leading-[0.95] font-bold tracking-tight sm:text-7xl lg:text-8xl",children:(0,e.jsx)(oe,{text:o.head},o.id)}),(0,e.jsx)(m.motion.p,{initial:{opacity:0,y:12},animate:{opacity:1,y:0},transition:{duration:.7,delay:.3,ease:N},className:"mt-5 max-w-md text-lg text-(--dy-mute)",children:(0,e.jsx)(s.T,{s:o.sub})},`s-${(0,s.spell)(t,o.id,"tpl")}`),(0,e.jsx)("div",{className:`${(0,s.spell)(t,v,"tpl")} mt-8 grid max-w-md grid-cols-3 divide-x divide-(--dy-line) py-3`,children:(0,e.jsx)(s.T,{s:[["km/h",o.kmh],["km left",o.range],["kW",o.kw]].map(([a,l])=>(0,e.jsxs)("div",{className:"px-4",children:[(0,e.jsx)(m.motion.p,{initial:{opacity:0,y:-10,rotateX:90},animate:{opacity:1,y:0,rotateX:0},transition:{duration:.6,ease:N},className:"dy-display text-3xl font-bold tabular-nums",children:(0,e.jsx)(s.T,{s:l})},`${(0,s.spell)(t,o.id,"tpl")}${(0,s.spell)(t,a,"tpl")}`),(0,e.jsx)("p",{className:"text-xs text-(--dy-faint)",children:(0,e.jsx)(s.T,{s:a})})]},a))})}),(0,e.jsxs)("div",{className:"mt-8 flex flex-wrap gap-3",children:[(0,e.jsxs)("a",{href:"#reserve",className:"inline-flex items-center gap-2 rounded-full bg-(--dy-fg) px-6 py-3 font-semibold text-(--dy-bg) transition hover:gap-3",children:[(0,e.jsx)(s.T,{s:"Reserve yours "}),(0,e.jsx)(D,{className:"size-4"})]}),(0,e.jsx)("a",{href:"#build",className:"rounded-full border border-(--dy-line) bg-(--dy-glass) px-6 py-3 font-semibold backdrop-blur-xl",children:(0,e.jsx)(s.T,{s:"Configure"})})]})]})})}),(0,e.jsxs)("section",{id:"modes",className:"mx-auto max-w-7xl scroll-mt-20 px-5 py-24 sm:px-8",children:[(0,e.jsx)(m.motion.h2,{...C(),className:"dy-display text-5xl font-bold sm:text-6xl",children:(0,e.jsx)(s.T,{s:"One car, four characters."})}),(0,e.jsx)("div",{className:"mt-10 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4",children:(0,e.jsx)(s.T,{s:ie.map((a,l)=>(0,e.jsx)(m.motion.div,{...C(l*.07),children:(0,e.jsxs)(ae,{as:"button",onClick:c=>f.pick(l,c),"aria-pressed":f.i===l,className:`${(0,s.spell)(t,v,"tpl")} block h-full w-full p-6 text-left ${(0,s.spell)(t,f.i===l?"ring-2 ring-(--dy-ac)":"","tpl")}`,children:[(0,e.jsx)("span",{className:"dy-pop grid size-12 place-items-center rounded-2xl text-white shadow-lg",style:{background:(0,s.cv)(a.swatch)},children:(0,e.jsx)(a.icon,{className:"size-5 drop-shadow"})}),(0,e.jsx)("p",{className:"mt-6 text-3xl font-bold",style:{fontFamily:a.css.font},children:(0,e.jsx)(s.T,{s:a.name})}),(0,e.jsx)("dl",{className:"mt-4 grid grid-cols-2 gap-2 text-sm",children:(0,e.jsx)(s.T,{s:a.stats.map(([c,w])=>(0,e.jsxs)("div",{children:[(0,e.jsx)("dt",{className:"text-xs text-(--dy-faint)",children:(0,e.jsx)(s.T,{s:c})}),(0,e.jsx)("dd",{className:"font-semibold",children:(0,e.jsx)(s.T,{s:w})})]},c))})})]})},a.id))})})]}),(0,e.jsx)("section",{id:"build",className:"mx-auto max-w-7xl scroll-mt-20 px-5 py-12 sm:px-8",children:(0,e.jsxs)("div",{className:`${(0,s.spell)(t,v,"tpl")} grid grid-cols-1 gap-8 p-6 sm:p-10 lg:grid-cols-[1.4fr_1fr]`,children:[(0,e.jsxs)("div",{children:[(0,e.jsx)("h2",{className:"dy-display text-5xl font-bold",children:(0,e.jsx)(s.T,{s:"Make it yours"})}),(0,e.jsx)(m.motion.div,{initial:{x:-40,opacity:.4},animate:{x:0,opacity:1},transition:{duration:.6,ease:N},className:"mt-6",children:(0,e.jsx)(B,{paint:b[i][1],wheel:d,spin:!0,glow:o.css.ac,className:"w-full"})},i)]}),(0,e.jsxs)("div",{children:[(0,e.jsxs)("p",{className:"text-sm font-semibold",children:[(0,e.jsx)(s.T,{s:"Paint \xB7 "}),(0,e.jsx)(s.T,{s:b[i][0]})]}),(0,e.jsx)("div",{className:"mt-2 flex flex-wrap gap-2",children:(0,e.jsx)(s.T,{s:b.map(([a,l],c)=>(0,e.jsx)("button",{onClick:()=>x(c),"aria-label":t(a),className:`size-10 rounded-full ring-offset-2 ring-offset-(--dy-sf) transition hover:scale-110 ${(0,s.spell)(t,i===c?"ring-2 ring-(--dy-fg)":"ring-1 ring-(--dy-line)","tpl")}`,style:{background:(0,s.cv)(l)}},a))})}),(0,e.jsx)("p",{className:"mt-6 text-sm font-semibold",children:(0,e.jsx)(s.T,{s:"Wheels"})}),(0,e.jsx)("div",{className:"mt-2 grid grid-cols-3 gap-2",children:(0,e.jsx)(s.T,{s:['Aero 19"','Turbine 20"','Blade 21"'].map((a,l)=>(0,e.jsx)("button",{onClick:()=>p(l),className:`rounded-xl border py-2 text-sm font-semibold ${(0,s.spell)(t,d===l?"border-(--dy-ac) bg-(--dy-soft)":"border-(--dy-line)","tpl")}`,children:(0,e.jsx)(s.T,{s:a})},a))})}),(0,e.jsx)("p",{className:"mt-6 text-sm font-semibold",children:(0,e.jsx)(s.T,{s:"Battery"})}),(0,e.jsx)("div",{className:"mt-2 space-y-2",children:(0,e.jsx)(s.T,{s:z.map(([a,,l,c],w)=>(0,e.jsxs)("button",{onClick:()=>y(w),className:`flex w-full items-center justify-between rounded-xl border px-4 py-3 text-left text-sm ${(0,s.spell)(t,u===w?"border-(--dy-ac) bg-(--dy-soft)":"border-(--dy-line)","tpl")}`,children:[(0,e.jsxs)("span",{children:[(0,e.jsx)("b",{children:(0,e.jsx)(s.T,{s:a})}),(0,e.jsxs)("span",{className:"block text-(--dy-faint)",children:[(0,e.jsx)(s.T,{s:l}),(0,e.jsx)(s.T,{s:" km range"})]})]}),(0,e.jsx)("span",{className:"font-semibold",children:(0,e.jsx)(s.T,{s:T(c)})})]},a))})}),(0,e.jsxs)("div",{className:"mt-6 flex items-end justify-between border-t border-(--dy-line) pt-4",children:[(0,e.jsx)("span",{className:"text-(--dy-mute)",children:(0,e.jsx)(s.T,{s:"Total"})}),(0,e.jsx)(m.motion.span,{initial:{opacity:.4,y:-6},animate:{opacity:1,y:0},className:"dy-display text-4xl font-bold tabular-nums",children:(0,e.jsx)(s.T,{s:T(z[u][3]+d*1500+(i>1?1200:0))})},`${(0,s.spell)(t,u,"tpl")}${(0,s.spell)(t,d,"tpl")}${(0,s.spell)(t,i,"tpl")}`)]})]})]})}),(0,e.jsx)("section",{id:"charge",className:"mx-auto max-w-7xl scroll-mt-20 px-5 py-16 sm:px-8",children:(0,e.jsxs)("div",{className:`${(0,s.spell)(t,v,"tpl")} p-6 sm:p-10`,children:[(0,e.jsxs)("div",{className:"flex flex-wrap items-end justify-between gap-4",children:[(0,e.jsx)("h2",{className:"dy-display text-5xl font-bold",children:(0,e.jsx)(s.T,{s:"Charging"})}),(0,e.jsxs)("p",{className:"dy-display text-5xl font-bold tabular-nums",children:[(0,e.jsx)(s.T,{s:re})," ",(0,e.jsx)("span",{className:"text-xl",children:(0,e.jsx)(s.T,{s:"min"})})]})]}),(0,e.jsx)("p",{className:"mt-2 text-(--dy-mute)",children:(0,e.jsx)(s.T,{s:"On a 250 kW fast charger. Past 80% it slows down to look after the cells."})}),(0,e.jsxs)("div",{className:"relative mt-8 h-14 overflow-hidden rounded-2xl border border-(--dy-line) bg-(--dy-soft)",children:[(0,e.jsx)(m.motion.div,{className:"absolute inset-y-0 left-0 bg-(--dy-faint)/30",animate:{width:`${(0,s.spell)(t,r,"tpl")}%`}}),(0,e.jsx)(m.motion.div,{className:"absolute inset-y-0 bg-linear-to-r from-(--dy-ac) to-(--dy-ac2)",animate:{left:`${(0,s.spell)(t,r,"tpl")}%`,width:`${Math.max(0,n-r)}%`},transition:{type:"spring",stiffness:200,damping:26}}),(0,e.jsxs)("span",{className:"absolute inset-0 grid place-items-center text-sm font-bold mix-blend-difference text-white",children:[(0,e.jsx)(H,{className:"mr-2 inline size-4"}),(0,e.jsx)(s.T,{s:r}),"% \u2192 ",(0,e.jsx)(s.T,{s:n}),"%"]})]}),(0,e.jsxs)("div",{className:"mt-6 grid grid-cols-1 gap-6 sm:grid-cols-2",children:[(0,e.jsxs)("label",{className:"text-sm font-semibold",children:[(0,e.jsx)(s.T,{s:"Arrive with "}),(0,e.jsx)(s.T,{s:r}),"%",(0,e.jsx)("input",{type:"range",min:0,max:90,value:r,onChange:a=>{let l=+a.target.value;R(l),l>=n&&k(Math.min(100,l+5))},className:"mt-2 w-full accent-(--dy-ac)"})]}),(0,e.jsxs)("label",{className:"text-sm font-semibold",children:[(0,e.jsx)(s.T,{s:"Leave with "}),(0,e.jsx)(s.T,{s:n}),"%",(0,e.jsx)("input",{type:"range",min:10,max:100,value:n,onChange:a=>k(Math.max(r+5,+a.target.value)),className:"mt-2 w-full accent-(--dy-ac)"})]})]}),(0,e.jsxs)("p",{className:"mt-4 text-sm text-(--dy-mute)",children:[(0,e.jsx)(s.T,{s:"That's about "}),(0,e.jsx)(s.T,{s:Math.round((n-r)/100*o.range)}),(0,e.jsx)(s.T,{s:" km in "}),(0,e.jsx)(s.T,{s:o.name}),(0,e.jsx)(s.T,{s:" mode."})]})]})}),(0,e.jsx)("section",{id:"reserve",className:"mx-auto max-w-7xl scroll-mt-20 px-5 pt-16 pb-24 sm:px-8",children:(0,e.jsxs)("form",{onSubmit:a=>{a.preventDefault(),M(!0)},className:`${(0,s.spell)(t,v,"tpl")} grid max-w-3xl grid-cols-1 gap-4 p-6 sm:grid-cols-2 sm:p-10`,children:[(0,e.jsxs)("div",{className:"sm:col-span-2",children:[(0,e.jsx)("h2",{className:"dy-display text-5xl font-bold",children:(0,e.jsx)(s.T,{s:"Reserve a Vela Arc"})}),(0,e.jsx)("p",{className:"mt-2 text-(--dy-mute)",children:(0,e.jsx)(s.T,{s:"$500, fully refundable. First deliveries in spring."})})]}),(0,e.jsx)("input",{required:!0,placeholder:t("Full name"),className:"rounded-2xl border border-(--dy-line) bg-transparent px-4 py-3 outline-none placeholder:text-(--dy-faint) focus:border-(--dy-ac)"}),(0,e.jsx)("input",{required:!0,type:"email",placeholder:t("Email"),className:"rounded-2xl border border-(--dy-line) bg-transparent px-4 py-3 outline-none placeholder:text-(--dy-faint) focus:border-(--dy-ac)"}),(0,e.jsx)("input",{placeholder:t("Postcode"),className:"rounded-2xl border border-(--dy-line) bg-transparent px-4 py-3 outline-none placeholder:text-(--dy-faint) focus:border-(--dy-ac)"}),(0,e.jsx)("select",{className:"rounded-2xl border border-(--dy-line) bg-(--dy-sf) px-4 py-3 outline-none",defaultValue:"Long Range",children:(0,e.jsx)(s.T,{s:z.map(([a])=>(0,e.jsx)("option",{children:(0,e.jsx)(s.T,{s:a})},a))})}),(0,e.jsxs)("button",{className:"inline-flex items-center justify-center gap-2 rounded-full bg-(--dy-fg) px-6 py-3.5 font-semibold text-(--dy-bg) sm:col-span-2",children:[(0,e.jsx)(F,{className:"size-4"}),(0,e.jsx)(s.T,{s:"Reserve in "}),(0,e.jsx)(s.T,{s:b[i][0]})]})]})}),(0,e.jsx)(O,{logo:q,links:["Test drives","Charging map","Warranty","Press"],note:ne,className:"border-t border-(--dy-line) bg-(--dy-glass) backdrop-blur-xl"})]}),(0,e.jsx)(V,{open:$,onClose:()=>M(!1),className:"max-w-md",children:(0,e.jsxs)("div",{className:"rounded-[1.75rem] bg-(--dy-sf) p-8 text-center text-(--dy-fg) ring-1 ring-(--dy-line)",children:[(0,e.jsx)(A,{className:"mx-auto size-10 text-(--dy-ac)"}),(0,e.jsx)("p",{className:"dy-display mt-4 text-4xl font-bold",children:(0,e.jsx)(s.T,{s:"You're on the list."})}),(0,e.jsxs)("p",{className:"mt-2 text-(--dy-mute)",children:[(0,e.jsx)(s.T,{s:"A "}),(0,e.jsx)(s.T,{s:z[u][0]}),(0,e.jsx)(s.T,{s:" Vela Arc in "}),(0,e.jsx)(s.T,{s:b[i][0]}),(0,e.jsx)(s.T,{s:". We'll email you to book a test drive in "}),(0,e.jsx)(s.T,{s:o.name}),(0,e.jsx)(s.T,{s:" mode."})]}),(0,e.jsx)("button",{onClick:()=>M(!1),className:"mt-6 rounded-full bg-(--dy-fg) px-6 py-3 font-semibold text-(--dy-bg)",children:(0,e.jsx)(s.T,{s:"Done"})})]})})]})}var we=E;export{we as default};
