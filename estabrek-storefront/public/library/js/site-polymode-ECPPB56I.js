import{a as ae,b as oe,c as le,d as F,e as ie,f as v,g as ne,i as re,j as C,k as ce}from"./c/FDJCOFXB.js";import{f as V,g as K,l as X,r as Z,s as ee,u as te,w as se}from"./c/OE4TMIBW.js";import{c as U,d as A,l as L,q as Q}from"./c/CDSDU76V.js";import{a as J}from"./c/5QLTBRWN.js";import{Ed as $,Hh as H,I as P,Jf as M,Sh as O,Uh as B,Vg as j,Vh as Y,We as I,b as S,c as xe,d as ye,e as ue,ka as G,lb as W,og as T,ug as E}from"./c/OW5MZXNL.js";var t=S(xe(),1),p=S(ye(),1),i=S(ue(),1);var e=S(Y(),1),he=Z+`
uniform float u_style; uniform float u_spin; uniform float u_freq; uniform float u_thick; uniform float u_shift; uniform float u_pulse;
`+ee+`
float gyroid(vec3 p, float s){ p *= s; return dot(sin(p), cos(p.zxy)) / s; }
vec3 objP(vec3 p){ p.xz = rot(u_spin) * p.xz; p.xy = rot(0.35 + 0.15 * sin(u_time * 0.4)) * p.xy; return p; }
vec2 map(vec3 p){
  vec3 q = objP(p);
  float sph = length(q) - 1.0 - u_pulse * 0.08 * sin(length(q) * 20.0 - u_time * 10.0);
  float g = (abs(gyroid(q, u_freq)) - u_thick) * 0.55;
  float d = max(sph, g);
  d = min(d, length(q) - 0.34);
  vec3 r = q; r.xy = rot(0.9) * r.xy;
  float ring = sdTorus(r, vec2(1.45, 0.028));
  return d < ring ? vec2(d, 1.0) : vec2(ring, 2.0);
}
vec3 nrm(vec3 p){ vec2 e = vec2(0.002, 0.0); return normalize(vec3(map(p + e.xyy).x - map(p - e.xyy).x, map(p + e.yxy).x - map(p - e.yxy).x, map(p + e.yyx).x - map(p - e.yyx).x)); }
// march that also remembers how close the ray came to the object (for outlines)
vec4 trace(vec3 ro, vec3 rd){
  float t = 0.0, mind = 1e5; vec2 h = vec2(1.0, -1.0);
  for (int i = 0; i < 96; i++){
    h = map(ro + rd * t);
    mind = min(mind, h.x);
    if (h.x < 0.0008 * t + 0.0005 || t > 12.0) break;
    t += h.x * 0.9;
  }
  return vec4(t, t > 12.0 ? -1.0 : h.y, mind, 0.0);
}
float character(float n, vec2 p){
  p = floor(p * vec2(4.0, -4.0) + 2.5);
  if (clamp(p.x, 0.0, 4.0) == p.x && clamp(p.y, 0.0, 4.0) == p.y){
    float a = floor(p.x + 0.5) + 5.0 * floor(p.y + 0.5);
    if (mod(floor(n / exp2(a)), 2.0) == 1.0) return 1.0;
  }
  return 0.0;
}
float hline(vec2 fc, float ang, float sp, float w){
  float v = dot(fc, vec2(cos(ang), sin(ang))) / sp;
  return smoothstep(w, w * 0.3, abs(fract(v) - 0.5) * sp);
}
void main(){
  float style = u_style;
  vec2 fc = gl_FragCoord.xy;
  float cell = floor(u_res.y / 64.0);
  if (style > 0.5 && style < 1.5) fc = (floor(fc / cell) + 0.5) * cell;
  vec2 uv = (fc * 2.0 - u_res) / u_res.y;
  uv.x -= u_shift;
  vec3 ro = orbitPos(u_cam, u_target), rd = camRay(uv, ro, u_target, 2.0);
  vec4 h = trace(ro, rd);
  bool hit = h.y > 0.0;
  vec3 p = ro + rd * h.x, n = hit ? nrm(p) : vec3(0.0), q = objP(p);
  vec3 L = normalize(vec3(0.5, 0.8, 0.45));
  float dif = hit ? max(dot(n, L), 0.0) : 0.0;
  float nv = hit ? max(dot(n, -rd), 0.0) : 1.0;
  float lum = hit ? 0.12 + 0.75 * dif + 0.35 * pow(1.0 - nv, 3.0) + 0.4 * pow(max(dot(reflect(rd, n), L), 0.0), 30.0) : 0.0;
  if (hit) lum *= 0.55 + 0.45 * clamp(length(q) * 1.1, 0.0, 1.0);
  float px = u_res.y / 700.0;
  vec3 col;

  if (style < 0.5){
    // ink on paper
    vec2 w = gl_FragCoord.xy + 2.0 * vec2(vnoise(gl_FragCoord.xy * 0.02), vnoise(gl_FragCoord.yx * 0.02 + 3.0));
    vec3 paper = vec3(0.96, 0.94, 0.89) * (0.95 + 0.05 * vnoise(gl_FragCoord.xy * 0.4));
    vec3 ink = vec3(0.12, 0.1, 0.14);
    float a = 0.0, sp = 6.0 * px, lw = 1.1 * px;
    if (hit){
      if (lum < 0.8) a = max(a, hline(w, 0.785, sp, lw));
      if (lum < 0.55) a = max(a, hline(w, -0.785, sp, lw));
      if (lum < 0.35) a = max(a, hline(w, 0.0, sp * 0.8, lw));
      if (lum < 0.2) a = max(a, hline(w, 1.571, sp * 0.7, lw));
      a = max(a, smoothstep(0.32, 0.12, nv));
      if (h.y > 1.5) a = max(a, 0.85);
    } else {
      a = smoothstep(0.03, 0.012, h.z) * step(h.z, 0.04);
      // the shadow, hatched
      float rs = 2.0 / u_cam.z;
      float sh = length((uv - vec2(0.0, (-u_target.y - 1.3) * rs)) / vec2(rs * 0.95, rs * 0.17));
      if (sh < 1.0) a = max(a, hline(w, 0.785, sp * 1.3, lw) * smoothstep(1.0, 0.6, sh));
    }
    col = mix(paper, ink, a * 0.92);
    col = mix(col, vec3(0.76, 0.25, 0.05), u_pulse * 0.25 * a);
  } else if (style < 1.5){
    // ASCII terminal
    float g = hit ? clamp(pow(lum, 0.75) * 1.25, 0.0, 1.0) : 0.08 * step(0.9, hash1(floor(fc / cell) + floor(u_time * 2.0)));
    float c = 0.0;
    if (g > 0.05) c = 4096.0;
    if (g > 0.2) c = 65600.0;
    if (g > 0.3) c = 332772.0;
    if (g > 0.4) c = 15255086.0;
    if (g > 0.5) c = 23385164.0;
    if (g > 0.6) c = 15252014.0;
    if (g > 0.7) c = 13199452.0;
    if (g > 0.85) c = 11512810.0;
    vec2 lp = mod(gl_FragCoord.xy, cell) / cell * 2.0 - 1.0;
    float on = character(c, lp * 1.15);
    vec3 green = mix(vec3(0.15, 0.9, 0.35), vec3(0.75, 1.0, 0.45), step(1.5, h.y));
    col = vec3(0.005, 0.03, 0.01) + green * on * (0.6 + 0.9 * g);
    col *= 0.85 + 0.15 * sin(gl_FragCoord.y * 3.14159 / max(px * 2.0, 1.0));
    col *= 0.94 + 0.06 * sin(u_time * 60.0);
    col += vec3(0.1, 0.6, 0.2) * u_pulse * 0.2;
  } else if (style < 2.5){
    // synthwave neon
    vec2 su = uv - vec2(0.0, 0.32);
    col = mix(vec3(0.2, 0.01, 0.25), vec3(0.03, 0.0, 0.08), smoothstep(-0.2, 1.0, uv.y));
    float sun = length(su);
    if (sun < 0.62){
      float band = step(0.0, sin((su.y + u_time * 0.04) * 60.0)) + step(0.06, su.y);
      vec3 sc = mix(vec3(1.0, 0.2, 0.6), vec3(1.0, 0.85, 0.3), smoothstep(-0.5, 0.5, su.y));
      col = mix(col, sc, smoothstep(0.62, 0.6, sun) * min(band, 1.0));
    }
    col += vec3(1.0, 0.2, 0.7) * 0.25 * exp(-sun * 2.5);
    if (rd.y < 0.0){
      float t = (-1.5 - ro.y) / rd.y;
      vec3 f = ro + rd * t;
      vec2 gp = vec2(f.x, f.z + u_time * 0.8);
      vec2 gl2 = abs(fract(gp) - 0.5);
      float gline = smoothstep(0.035 + t * 0.004, 0.0, min(gl2.x, gl2.y));
      vec3 floorC = vec3(0.04, 0.0, 0.08) + mix(vec3(1.0, 0.15, 0.75), vec3(0.15, 0.85, 1.0), smoothstep(-3.0, 3.0, f.x)) * gline * 1.4;
      col = mix(floorC, col, 1.0 - exp(-t * 0.12) * 0.9);
    }
    if (hit){
      float gy = gyroid(q, u_freq);
      float iso = smoothstep(0.06, 0.0, abs(fract(gy * 4.0 + u_time * 0.3) - 0.5) - 0.38);
      vec3 rim = mix(vec3(0.1, 0.9, 1.0), vec3(1.0, 0.2, 0.8), 0.5 + 0.5 * n.y);
      col = vec3(0.04, 0.0, 0.08) + rim * pow(1.0 - nv, 2.0) * 1.6 + vec3(1.0, 0.25, 0.85) * iso * 0.8 + vec3(0.2, 0.05, 0.3) * dif;
      if (h.y > 1.5) col = vec3(0.3, 1.0, 1.0) * 1.4;
    } else col += vec3(0.2, 0.8, 1.0) * smoothstep(0.06, 0.0, h.z) * 0.6;
    col += vec3(1.0, 0.3, 0.8) * u_pulse * 0.15;
  } else {
    // blueprint
    vec3 paper = vec3(0.05, 0.2, 0.5) * (0.92 + 0.08 * vnoise(gl_FragCoord.xy * 0.01));
    float m1 = u_res.y / 40.0;
    vec2 gg = abs(fract(gl_FragCoord.xy / m1) - 0.5) * m1;
    vec2 gG = abs(fract(gl_FragCoord.xy / (m1 * 5.0)) - 0.5) * m1 * 5.0;
    float grid = max(smoothstep(0.8 * px, 0.0, min(gg.x, gg.y)) * 0.18, smoothstep(1.3 * px, 0.0, min(gG.x, gG.y)) * 0.32);
    col = paper + vec3(0.6, 0.75, 1.0) * grid;
    vec3 white = vec3(0.92, 0.96, 1.0);
    if (hit){
      float slice = smoothstep(0.455, 0.49, abs(fract(q.y * 9.0) - 0.5));
      float edge = smoothstep(0.35, 0.15, nv);
      col = mix(col, vec3(0.1, 0.32, 0.66), 0.55);
      col = mix(col, white, max(slice * 0.7, edge));
      if (h.y > 1.5){
        vec3 r = q; r.xy = rot(0.9) * r.xy;
        col = mix(paper, white, step(0.5, fract(atan(r.z, r.x) * 6.0)));
      }
    } else col = mix(col, white, smoothstep(0.022, 0.01, h.z) * step(h.z, 0.03));
    col = mix(col, white, u_pulse * 0.12);
  }
  gl_FragColor = vec4(col, 1.0);
}`;function ge({live:a,params:m}){let l=(0,t.useLx)();return(0,e.jsx)(se,{className:"fixed inset-0",scale:.85,fallback:"bg-(--dy-bg)",label:l("A lattice ball with a ring, drawn in the chosen style."),setup:r=>{let{gl:f}=r,u=V(f,X,he),x=re(),N=0,h=.6,g=0,c=4,y=.12,q=(k,d)=>{a.step(d),x.step(d);let b=m.current;c=C(c,b.freq,d,4),y=C(y,b.thick,d,4),N+=d*b.speed+a.pulse*d*4,g=C(g,ne(),d,3);let s=document.getElementById("lab")?.getBoundingClientRect(),o=!!s&&s.top<window.innerHeight*.6&&s.bottom>window.innerHeight*.4,n=Math.min(1,window.scrollY/Math.max(1,window.innerHeight)),_=r.cssW/r.cssH>1.15;h=C(h,_?o?.62:.55*(1-n)+(n>=1?.62:0):0,d,3),f.useProgram(u),K(f,u,{u_time:k,u_res:[r.w,r.h],u_cam:[x.sx*.5+g*1.5,.15-x.sy*.25,r.cssW/r.cssH<.8?7:5],u_target:[0,r.cssW/r.cssH<.8?-1:0,0],u_style:a.target,u_spin:N,u_freq:c,u_thick:y,u_shift:h,u_pulse:a.pulse}),te(f,u)};return q.dispose=()=>x.dispose(),q}})}var D=[{id:"ink",name:"Ink",icon:I,light:!0,swatch:"repeating-linear-gradient(45deg,#1f1a17 0 2px,#f4efe4 2px 6px)",css:{bg:"#f4efe4",fg:"#1f1a17",ac:"#c2410c",ac2:"#1e3a8a",sf:"#fbf8f1",on:"#ffffff",font:"'Instrument Serif', Georgia, serif"},head:"Drawn by hand.",sub:"Cross-hatched, live, at sixty frames a second. The same object you'll see in every other style, just held in a different hand."},{id:"terminal",name:"Terminal",icon:j,light:!1,swatch:"linear-gradient(135deg,#052e16,#39ff6a)",css:{bg:"#020803",fg:"#9dffb2",ac:"#39ff6a",ac2:"#d4ff3a",sf:"#061208",on:"#020803",font:"'JetBrains Mono', ui-monospace, monospace"},head:"Rendered in text.",sub:"Every pixel above is a character. Light becomes @, shadow becomes a full stop. Your 3D, readable in a log file."},{id:"neon",name:"Neon",icon:B,light:!1,swatch:"linear-gradient(135deg,#ff2bd6,#22e4ff)",css:{bg:"#0d0221",fg:"#ffe9ff",ac:"#ff2bd6",ac2:"#22e4ff",sf:"#1a0636",on:"#0d0221",font:"'Orbitron', 'Space Grotesk', sans-serif"},head:"Lit in neon.",sub:"Contour lines that crawl over the surface, a sunset made of stripes and a grid that runs to the horizon. Turn it up."},{id:"blueprint",name:"Blueprint",icon:M,light:!1,swatch:"linear-gradient(135deg,#0b2a6b,#93c5fd)",css:{bg:"#0b2a6b",fg:"#e6f0ff",ac:"#ffffff",ac2:"#93c5fd",sf:"#0f3580",on:"#0b2a6b",font:"'Chakra Petch', 'Space Grotesk', sans-serif"},head:"Drafted to spec.",sub:"Sliced into contour lines and dimensioned on a grid, the way an engineer would hand it to the workshop."}],be=[[G,"Real-time 3D","WebGL scenes that load fast and run smoothly on a five-year-old phone."],[H,"Shaders & NPR","Looks that aren't photoreal: ink, paper, pixels, neon, anything."],[E,"Installations","Walls, floors and windows that react to the people in front of them."],[$,"Brand systems","Identities designed to move, from favicon to stadium screen."]],w=[["Tidewater","Generative identity for a marine institute",["#082f49","#22d3ee","#a7f3d0"],"A logo that is a live simulation of the tide at the institute's pier. 40 million impressions, zero static files.",["Identity","Real-time data","WebGL"]],["Paper Planes","Sketch-shader game for a stationery brand",["#fef3c7","#f97316","#1e3a8a"],"A browser game drawn entirely in cross-hatching. 1.2 million plays in the first month.",["Game","NPR shader","Campaign"]],["Signal/Noise","ASCII music video",["#022c22","#39ff6a","#d4ff3a"],"A band's single rendered as 12,000 characters a frame, playable in a terminal.",["Music","ASCII","Open source"]],["Afterglow","Neon flagship store windows",["#2e1065","#ff2bd6","#22e4ff"],"Six windows that redraw themselves as people walk past.",["Retail","Installation","Sensors"]],["Gauge","Configurator for a bike maker",["#0b2a6b","#93c5fd","#ffffff"],"Every frame size in blueprint, then in paint, from the same 3D model.",["E-commerce","3D","Configurator"]],["Hearth","Weather-driven hotel site",["#431407","#fb923c","#fde68a"],"The homepage scene follows the live weather at each hotel.",["Hospitality","Live data","Web"]]],ve=[["Sketch","A week of quick, ugly prototypes in the browser."],["Shape","One direction, built for real and tested on phones."],["Shade","The look: lighting, materials and the style that makes it yours."],["Ship","Optimised, accessible, measured, and handed over with docs."]],z="rounded-[1.75rem] border border-(--dy-line) bg-(--dy-glass) backdrop-blur-xl";function we({on:a}){let{scrollY:m}=(0,i.useScroll)(),l=(0,i.useTransform)(m,[0,300],[1,0]);return(0,e.jsx)(i.motion.div,{style:{opacity:l},className:"pointer-events-none fixed inset-0 z-[2] hidden md:block","aria-hidden":!0,children:(0,e.jsx)(i.AnimatePresence,{children:(0,e.jsx)(t.T,{s:a&&(0,e.jsxs)(i.motion.svg,{initial:{opacity:0},animate:{opacity:1},exit:{opacity:0},transition:{duration:.6,delay:.3},className:"absolute",style:{left:"calc(50vw + 27.5vh - 26vh)",top:"24vh",width:"52vh",height:"52vh"},viewBox:"0 0 100 100",fill:"none",stroke:"white",strokeWidth:"0.3",fontFamily:"Chakra Petch, sans-serif",children:[(0,e.jsx)("line",{x1:"11",y1:"96",x2:"89",y2:"96"}),(0,e.jsx)("line",{x1:"11",y1:"93",x2:"11",y2:"99"}),(0,e.jsx)("line",{x1:"89",y1:"93",x2:"89",y2:"99"}),(0,e.jsx)("text",{x:"50",y:"94.5",fill:"white",stroke:"none",fontSize:"3",textAnchor:"middle",children:(0,e.jsx)(t.T,{s:"\xD8 2.000",svg:!0})}),(0,e.jsx)("line",{x1:"50",y1:"50",x2:"85",y2:"18",strokeDasharray:"1 1"}),(0,e.jsx)("text",{x:"86",y:"16",fill:"white",stroke:"none",fontSize:"3",children:(0,e.jsx)(t.T,{s:"R 1.450",svg:!0})}),(0,e.jsx)("circle",{cx:"50",cy:"50",r:"1.2"}),(0,e.jsx)("line",{x1:"46",y1:"50",x2:"54",y2:"50"}),(0,e.jsx)("line",{x1:"50",y1:"46",x2:"50",y2:"54"}),(0,e.jsx)("text",{x:"2",y:"6",fill:"white",stroke:"none",fontSize:"2.6",children:(0,e.jsx)(t.T,{s:"DWG PM-001 \xB7 GYROID SPHERE \xB7 SCALE 1:1",svg:!0})})]})})})})}function R(){let a=(0,t.useLx)(),m=ae(D,{mode:"ripple-all"}),{t:l}=m,r=(0,p.useRef)({freq:4,thick:.12,speed:.35}),[f,u]=(0,p.useState)(4),[x,N]=(0,p.useState)(.12),[h,g]=(0,p.useState)(.35),[c,y]=(0,p.useState)(null),[q,k]=(0,p.useState)(!1);r.current={freq:f,thick:x,speed:h};let d=l.icon,b=(0,e.jsxs)("a",{href:"#top",className:"dy-display flex items-center gap-2 text-2xl font-semibold text-(--dy-fg)",children:[(0,e.jsx)("span",{className:"grid size-8 place-items-center rounded-full border-2 border-current",children:(0,e.jsx)(d,{className:"size-3.5"})}),(0,e.jsx)(t.T,{s:"polymode"})]});return(0,e.jsxs)(oe,{t:l,className:l.id==="terminal"?"font-mono":"font-sans",children:[(0,e.jsx)(ge,{live:m.live,params:r}),(0,e.jsx)(we,{on:l.id==="blueprint"}),(0,e.jsx)(U,{logo:b,links:[["Capabilities","capabilities"],["Work","work"],["Style lab","lab"],["Process","process"],["Contact","contact"]],solid:"border-b border-(--dy-line) bg-(--dy-glass) backdrop-blur-xl",linkClass:"text-(--dy-mute) hover:text-(--dy-fg)",sheet:"bg-(--dy-bg) text-(--dy-fg)",cta:(0,e.jsx)("a",{href:"#contact",className:"block rounded-full bg-(--dy-fg) px-4 py-2 text-sm font-semibold text-(--dy-bg)",children:(0,e.jsx)(t.T,{s:"Start a project"})})}),(0,e.jsx)(le,{dyn:m,label:a("Style"),icon:s=>(0,e.jsx)(s.icon,{className:"size-3.5 text-white mix-blend-difference"})}),(0,e.jsxs)("main",{className:"relative z-10",children:[(0,e.jsx)("header",{id:"top",className:"flex min-h-[100svh] items-end md:items-center",children:(0,e.jsx)("div",{className:"mx-auto w-full max-w-7xl px-5 pt-28 pb-24 sm:px-8",children:(0,e.jsxs)("div",{className:"max-w-xl",children:[(0,e.jsxs)("p",{className:"inline-flex items-center gap-2 rounded-full border border-(--dy-line) bg-(--dy-glass) px-3 py-1.5 text-xs font-semibold backdrop-blur-xl",children:[(0,e.jsx)(d,{className:"size-3.5 text-(--dy-ac)"}),(0,e.jsx)(t.T,{s:" One object \xB7 four ways of seeing \xB7 now: "}),(0,e.jsx)(t.T,{s:l.name})]}),(0,e.jsxs)("h1",{className:`dy-display mt-5 text-6xl leading-[0.95] tracking-tight sm:text-7xl lg:text-8xl ${(0,t.spell)(a,l.id==="ink"?"font-normal italic":"font-bold","tpl")}`,children:[(0,e.jsx)(ie,{text:l.head},l.id),(0,e.jsx)(t.T,{s:l.id==="terminal"&&(0,e.jsx)("span",{className:"ml-3 inline-block h-[0.75em] w-[0.42em] animate-blink bg-(--dy-ac) align-baseline","aria-hidden":!0})})]}),(0,e.jsx)(i.motion.p,{initial:{opacity:0,y:12},animate:{opacity:1,y:0},transition:{duration:.6,delay:.25,ease:J},className:"mt-5 max-w-md text-lg text-(--dy-mute)",children:(0,e.jsx)(t.T,{s:l.sub})},`s-${(0,t.spell)(a,l.id,"tpl")}`),(0,e.jsxs)("div",{className:"mt-8 flex flex-wrap gap-3",children:[(0,e.jsxs)("a",{href:"#work",className:"inline-flex items-center gap-2 rounded-full bg-(--dy-fg) px-6 py-3 font-semibold text-(--dy-bg)",children:[(0,e.jsx)(t.T,{s:"See the work "}),(0,e.jsx)(P,{className:"size-4"})]}),(0,e.jsxs)("a",{href:"#lab",className:"inline-flex items-center gap-2 rounded-full border border-(--dy-line) bg-(--dy-glass) px-6 py-3 font-semibold backdrop-blur-xl",children:[(0,e.jsx)(T,{className:"size-4"}),(0,e.jsx)(t.T,{s:" Style lab"})]})]}),(0,e.jsx)("div",{className:"mt-10 grid max-w-md grid-cols-4 gap-2",children:(0,e.jsx)(t.T,{s:D.map((s,o)=>(0,e.jsxs)("button",{onClick:n=>m.pick(o,n),className:`rounded-2xl border p-2 text-left transition ${(0,t.spell)(a,m.i===o?"border-(--dy-ac) bg-(--dy-soft)":"border-(--dy-line) hover:bg-(--dy-soft)","tpl")}`,children:[(0,e.jsx)("span",{className:"block h-8 rounded-lg",style:{background:(0,t.cv)(s.swatch)}}),(0,e.jsx)("span",{className:"mt-1.5 block text-xs font-semibold",children:(0,e.jsx)(t.T,{s:s.name})})]},s.id))})})]})})}),(0,e.jsxs)("section",{id:"capabilities",className:"mx-auto max-w-7xl scroll-mt-20 px-5 py-24 sm:px-8",children:[(0,e.jsx)(i.motion.h2,{...v(),className:"dy-display max-w-2xl text-5xl font-semibold sm:text-6xl",children:(0,e.jsx)(t.T,{s:"What we make"})}),(0,e.jsx)("div",{className:"mt-10 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4",children:(0,e.jsx)(t.T,{s:be.map(([s,o,n],_)=>(0,e.jsx)(i.motion.div,{...v(_*.07),children:(0,e.jsxs)(F,{className:`${(0,t.spell)(a,z,"tpl")} h-full p-6`,children:[(0,e.jsx)(s,{className:"dy-pop size-8 text-(--dy-ac)"}),(0,e.jsx)("p",{className:"dy-display mt-8 text-2xl font-semibold",children:(0,e.jsx)(t.T,{s:o})}),(0,e.jsx)("p",{className:"mt-1 text-sm text-(--dy-mute)",children:(0,e.jsx)(t.T,{s:n})})]})},o))})})]}),(0,e.jsx)("section",{id:"work",className:"mx-auto max-w-7xl scroll-mt-20 px-5 py-12 sm:px-8",children:(0,e.jsxs)("div",{className:`${(0,t.spell)(a,z,"tpl")} p-6 sm:p-10`,children:[(0,e.jsx)("h2",{className:"dy-display text-5xl font-semibold",children:(0,e.jsx)(t.T,{s:"Selected work"})}),(0,e.jsx)("div",{className:"mt-8 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3",children:(0,e.jsx)(t.T,{s:w.map((s,o)=>(0,e.jsx)(i.motion.div,{...v(o*.06),children:(0,e.jsxs)(F,{as:"button",max:10,onClick:()=>y(o),className:"group block w-full overflow-hidden rounded-2xl border border-(--dy-line) bg-(--dy-soft) text-left",children:[(0,e.jsx)(L,{seed:o*13+5,colors:s[2],className:"aspect-[4/3]",children:(0,e.jsx)("span",{className:"dy-display dy-pop absolute bottom-4 left-4 text-3xl font-bold text-white mix-blend-difference",children:(0,e.jsx)(t.T,{s:s[0]})})}),(0,e.jsxs)("div",{className:"flex items-center justify-between gap-3 p-4",children:[(0,e.jsx)("span",{className:"text-sm text-(--dy-mute)",children:(0,e.jsx)(t.T,{s:s[1]})}),(0,e.jsx)(P,{className:"size-5 shrink-0 transition group-hover:translate-x-1 group-hover:-translate-y-1"})]})]})},s[0]))})})]})}),(0,e.jsx)("section",{id:"lab",className:"mx-auto max-w-7xl scroll-mt-20 px-5 py-24 sm:px-8",children:(0,e.jsxs)("div",{className:`${(0,t.spell)(a,z,"tpl")} max-w-lg p-6 sm:p-8`,children:[(0,e.jsxs)("p",{className:"flex items-center gap-2 font-mono text-xs tracking-[0.25em] text-(--dy-ac) uppercase",children:[(0,e.jsx)(T,{className:"size-3.5"}),(0,e.jsx)(t.T,{s:" Style lab"})]}),(0,e.jsx)("h2",{className:"dy-display mt-3 text-4xl font-semibold",children:(0,e.jsx)(t.T,{s:"Reshape it live."})}),(0,e.jsx)("p",{className:"mt-2 text-sm text-(--dy-mute)",children:(0,e.jsx)(t.T,{s:"These sliders feed straight into the shader drawing the object beside you."})}),(0,e.jsx)(t.T,{s:[["Density",f,u,2.5,7,.1,s=>s.toFixed(1)],["Thickness",x,N,.04,.32,.01,s=>s.toFixed(2)],["Spin",h,g,0,2,.05,s=>`${(0,t.spell)(a,s.toFixed(2),"tpl")} rad/s`]].map(([s,o,n,_,de,me,pe])=>(0,e.jsxs)("label",{className:"mt-6 block",children:[(0,e.jsxs)("span",{className:"flex justify-between text-sm font-semibold",children:[(0,e.jsx)(t.T,{s}),(0,e.jsx)("span",{className:"font-mono text-(--dy-mute)",children:(0,e.jsx)(t.T,{s:pe(o)})})]}),(0,e.jsx)("input",{type:"range",min:_,max:de,step:me,value:o,onChange:fe=>n(+fe.target.value),className:"mt-2 w-full accent-(--dy-ac)"})]},s))}),(0,e.jsx)("p",{className:"mt-6 text-sm font-semibold",children:(0,e.jsx)(t.T,{s:"Style"})}),(0,e.jsx)("div",{className:"mt-2 grid grid-cols-4 gap-2",children:(0,e.jsx)(t.T,{s:D.map((s,o)=>(0,e.jsxs)("button",{onClick:n=>m.pick(o,n),className:`flex flex-col items-center gap-1 rounded-xl border py-2 text-xs font-semibold ${(0,t.spell)(a,m.i===o?"border-(--dy-ac) bg-(--dy-soft)":"border-(--dy-line)","tpl")}`,children:[(0,e.jsx)(s.icon,{className:"size-4"}),(0,e.jsx)(t.T,{s:s.name})]},s.id))})}),(0,e.jsx)("button",{onClick:()=>{u(2.5+Math.random()*4.5),N(.05+Math.random()*.25),g(Math.random()*1.5)},className:"mt-6 w-full rounded-full bg-(--dy-fg) px-5 py-3 font-semibold text-(--dy-bg)",children:(0,e.jsx)(t.T,{s:"Surprise me"})})]})}),(0,e.jsxs)("section",{id:"process",className:"mx-auto max-w-7xl scroll-mt-20 px-5 py-12 sm:px-8",children:[(0,e.jsx)(i.motion.h2,{...v(),className:"dy-display text-5xl font-semibold",children:(0,e.jsx)(t.T,{s:"How we work"})}),(0,e.jsx)("ol",{className:"mt-10 grid grid-cols-1 gap-4 md:grid-cols-4",children:(0,e.jsx)(t.T,{s:ve.map(([s,o],n)=>(0,e.jsxs)(i.motion.li,{...v(n*.08),className:`${(0,t.spell)(a,z,"tpl")} p-6`,children:[(0,e.jsxs)("span",{className:"dy-display text-5xl font-bold text-(--dy-ac)",children:["0",(0,e.jsx)(t.T,{s:n+1})]}),(0,e.jsx)("p",{className:"dy-display mt-4 text-2xl font-semibold",children:(0,e.jsx)(t.T,{s})}),(0,e.jsx)("p",{className:"mt-1 text-sm text-(--dy-mute)",children:(0,e.jsx)(t.T,{s:o})})]},s))})})]}),(0,e.jsx)("section",{id:"contact",className:"mx-auto max-w-7xl scroll-mt-20 px-5 pt-20 pb-24 sm:px-8",children:(0,e.jsxs)("form",{onSubmit:s=>{s.preventDefault(),k(!0)},className:`${(0,t.spell)(a,z,"tpl")} grid max-w-3xl grid-cols-1 gap-4 p-6 sm:grid-cols-2 sm:p-10`,children:[(0,e.jsxs)("div",{className:"sm:col-span-2",children:[(0,e.jsx)("h2",{className:"dy-display text-5xl font-semibold",children:(0,e.jsx)(t.T,{s:"Tell us the idea."})}),(0,e.jsx)("p",{className:"mt-2 text-(--dy-mute)",children:(0,e.jsx)(t.T,{s:"We'll send back a quick prototype in whichever style you like best."})})]}),(0,e.jsx)("input",{required:!0,placeholder:a("Name"),className:"rounded-2xl border border-(--dy-line) bg-transparent px-4 py-3 outline-none placeholder:text-(--dy-faint) focus:border-(--dy-ac)"}),(0,e.jsx)("input",{required:!0,type:"email",placeholder:a("Email"),className:"rounded-2xl border border-(--dy-line) bg-transparent px-4 py-3 outline-none placeholder:text-(--dy-faint) focus:border-(--dy-ac)"}),(0,e.jsx)("textarea",{rows:4,placeholder:a("What should we make?"),className:"rounded-2xl border border-(--dy-line) bg-transparent px-4 py-3 outline-none placeholder:text-(--dy-faint) focus:border-(--dy-ac) sm:col-span-2"}),(0,e.jsxs)("button",{className:"inline-flex items-center justify-center gap-2 rounded-full bg-(--dy-fg) px-6 py-3.5 font-semibold text-(--dy-bg) sm:col-span-2",children:[(0,e.jsx)(W,{className:"size-4"}),(0,e.jsx)(t.T,{s:"Send it, in "}),(0,e.jsx)(t.T,{s:(0,t.spell)(a,l.name,"toLowerCase").toLowerCase()})]})]})}),(0,e.jsx)(Q,{logo:b,links:["Studio","Journal","Open source","Jobs"],note:ce,className:"border-t border-(--dy-line) bg-(--dy-glass) backdrop-blur-xl"})]}),(0,e.jsx)(A,{open:c!==null,onClose:()=>y(null),className:"max-w-2xl",children:(0,e.jsx)(t.T,{s:c!==null&&(0,e.jsxs)("div",{className:"overflow-hidden rounded-[1.75rem] bg-(--dy-sf) text-(--dy-fg) ring-1 ring-(--dy-line)",children:[(0,e.jsxs)(L,{seed:c*13+5,colors:w[c][2],className:"aspect-[2/1]",children:[(0,e.jsx)("button",{onClick:()=>y(null),className:"absolute top-3 right-3 grid size-9 place-items-center rounded-full bg-black/40 text-white","aria-label":a("Close"),children:(0,e.jsx)(O,{className:"size-4"})}),(0,e.jsx)("span",{className:"dy-display absolute bottom-5 left-6 text-5xl font-bold text-white mix-blend-difference",children:(0,e.jsx)(t.T,{s:w[c][0]})})]}),(0,e.jsxs)("div",{className:"p-6 sm:p-8",children:[(0,e.jsx)("p",{className:"text-(--dy-mute)",children:(0,e.jsx)(t.T,{s:w[c][1]})}),(0,e.jsx)("p",{className:"mt-4 text-lg",children:(0,e.jsx)(t.T,{s:w[c][3]})}),(0,e.jsx)("div",{className:"mt-5 flex flex-wrap gap-2",children:(0,e.jsx)(t.T,{s:w[c][4].map(s=>(0,e.jsx)("span",{className:"rounded-full border border-(--dy-line) px-3 py-1 text-xs",children:(0,e.jsx)(t.T,{s})},s))})})]})]})})}),(0,e.jsx)(A,{open:q,onClose:()=>k(!1),className:"max-w-md",children:(0,e.jsxs)("div",{className:"rounded-[1.75rem] bg-(--dy-sf) p-8 text-center text-(--dy-fg) ring-1 ring-(--dy-line)",children:[(0,e.jsx)(d,{className:"mx-auto size-10 text-(--dy-ac)"}),(0,e.jsx)("p",{className:"dy-display mt-4 text-4xl font-semibold",children:(0,e.jsx)(t.T,{s:"Got it."})}),(0,e.jsxs)("p",{className:"mt-2 text-(--dy-mute)",children:[(0,e.jsx)(t.T,{s:"Expect a "}),(0,e.jsx)(t.T,{s:(0,t.spell)(a,l.name,"toLowerCase").toLowerCase()}),(0,e.jsx)(t.T,{s:" prototype in your inbox within a week."})]}),(0,e.jsx)("button",{onClick:()=>k(!1),className:"mt-6 rounded-full bg-(--dy-fg) px-6 py-3 font-semibold text-(--dy-bg)",children:(0,e.jsx)(t.T,{s:"Close"})})]})})]})}var Te=R;export{Te as default};
