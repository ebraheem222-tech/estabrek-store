import{a as fe,b as pe,c as ue,d as ge,e as ye,f as O,h as be,i as xe,j as R,k as ve}from"./c/FDJCOFXB.js";import{f as oe,g as ne,l as le,r as re,s as ie,t as ce,u as de,w as me}from"./c/OE4TMIBW.js";import{c as Z,f as ee,g as te,j as G,q as ae,z as se}from"./c/CDSDU76V.js";import{a as E}from"./c/5QLTBRWN.js";import{Ka as H,Oh as J,Te as Y,Vh as X,X as I,b as P,c as we,d as Ne,e as ke,eg as D,ff as Q,pe as U,qf as j,vg as K}from"./c/OW5MZXNL.js";var t=P(we(),1),u=P(Ne(),1),b=P(ke(),1);var e=P(X(),1),_e=re+`
#define STEPS 90
uniform vec4 u_w; uniform float u_pulse;
uniform vec3 u_fab; uniform vec3 u_cap; uniform vec3 u_led; uniform vec3 u_bg1; uniform vec3 u_bg2;
uniform float u_ex; uniform float u_shift; uniform float u_beat; uniform float u_play; uniform float u_rot;
`+ie+`
float sdRCyl(vec3 p, float r, float h, float e){ vec2 d = vec2(length(p.xz) - r + e, abs(p.y) - h + e); return min(max(d.x, d.y), 0.0) + length(max(d, 0.0)) - e; }
float tube(vec3 p){ vec2 d = vec2(abs(length(p.xz) - 0.55) - 0.016, abs(p.y) - 0.72); return min(max(d.x, d.y), 0.0) + length(max(d, 0.0)); }
float sdCappedCone(vec3 p, float h, float r1, float r2){
  vec2 q = vec2(length(p.xz), p.y);
  vec2 k1 = vec2(r2, h), k2 = vec2(r2 - r1, 2.0 * h);
  vec2 ca = vec2(q.x - min(q.x, (q.y < 0.0) ? r1 : r2), abs(q.y) - h);
  vec2 cb = q - k1 + k2 * clamp(dot(k1 - q, k2) / dot(k2, k2), 0.0, 1.0);
  float s = (cb.x < 0.0 && ca.y < 0.0) ? -1.0 : 1.0;
  return s * sqrt(min(dot(ca, ca), dot(cb, cb)));
}
vec3 local(vec3 p){
  p.xz = rot(u_rot) * p.xz;
  p.y /= 1.0 + u_beat * u_play * 0.03;
  return p;
}
vec2 map(vec3 p){
  p = local(p);
  float ex = u_ex;
  vec2 r = vec2(1e5, 0.0);
  float s = ex * 0.95;
  float a = max(tube(p - vec3(s, 0.0, 0.0)), -(p.x - s));
  float b = max(tube(p + vec3(s, 0.0, 0.0)), p.x + s);
  r = vec2(min(a, b), 1.0);
  float cap = sdRCyl(p - vec3(0.0, 0.76 + ex * 1.05, 0.0), 0.565, 0.065, 0.05);
  if (cap < r.x) r = vec2(cap, 2.0);
  float base = sdRCyl(p - vec3(0.0, -0.77 - ex * 0.38, 0.0), 0.56, 0.055, 0.04);
  if (base < r.x) r = vec2(base, 8.0);
  if (ex > 0.005){
    vec3 q = p - vec3(0.0, -0.22 - ex * 0.12, 0.0);
    float woof = min(abs(sdCappedCone(q, 0.07, 0.44, 0.13)) - 0.008, sdTorus(q - vec3(0.0, -0.06, 0.0), vec2(0.45, 0.035)));
    woof = min(woof, length(q - vec3(0.0, 0.06, 0.0)) - 0.11);
    if (woof < r.x) r = vec2(woof, 4.0);
    vec3 t = p - vec3(0.0, 0.3 + ex * 0.38, 0.0);
    float an = atan(t.z, t.x), sec = 6.2831 / 4.0;
    an = mod(an + sec * 0.5, sec) - sec * 0.5;
    vec3 tq = vec3(cos(an), 0.0, sin(an)) * length(t.xz); tq.y = t.y;
    float tw = min(length(tq - vec3(0.3, 0.0, 0.0)) - 0.075, sdCyl(tq - vec3(0.3, -0.04, 0.0), 0.09, 0.03));
    if (tw < r.x) r = vec2(tw, 5.0);
    float pcb = sdBox(p - vec3(0.0, 0.05 + ex * 0.14, 0.0), vec3(0.38, 0.012, 0.3));
    pcb = min(pcb, sdBox(p - vec3(0.1, 0.08 + ex * 0.14, 0.05), vec3(0.08, 0.02, 0.08)));
    if (pcb < r.x) r = vec2(pcb, 7.0);
    float bat = sdRoundBox(p - vec3(0.0, -0.53 - ex * 0.26, 0.0), vec3(0.3, 0.09, 0.2), 0.04);
    if (bat < r.x) r = vec2(bat, 6.0);
  }
  return r;
}
`+ce+`
vec3 env(vec3 d){
  vec3 c = mix(u_bg1, u_bg2, smoothstep(-0.6, 0.8, d.y)) * 0.9;
  c += vec3(2.4) * smoothstep(0.82, 0.96, dot(d, normalize(vec3(0.55, 0.75, 0.4))));
  c += u_bg2 * 1.4 * smoothstep(0.7, 0.95, dot(d, normalize(vec3(-0.9, 0.25, 0.3))));
  c += vec3(1.6) * smoothstep(0.85, 0.98, dot(d, normalize(vec3(0.1, 0.35, -1.0))));
  return c;
}
vec3 shade(vec3 p, vec3 rd, float m){
  vec3 n = calcNormal(p);
  vec3 q = local(p);
  vec3 nq = n; nq.xz = rot(u_rot) * nq.xz;
  vec3 L = normalize(vec3(0.55, 0.8, 0.45));
  float nv = max(dot(n, -rd), 0.0), fr = pow(1.0 - nv, 4.0);
  float dif = max(dot(n, L), 0.0), sh = softShadow(p + n * 0.01, L, 12.0), ao = calcAO(p, n);
  vec3 amb = mix(u_bg1, u_bg2, n.y * 0.5 + 0.5) * 0.55 + 0.08;
  vec3 alb = vec3(0.5); float spec = 0.2, gloss = 30.0; vec3 emi = vec3(0.0); float refl = 0.0;
  if (m < 1.5){
    float ang = atan(q.z, q.x);
    float wv = sin(ang * 150.0) * sin(q.y * 95.0);
    alb = u_fab * (0.84 + 0.12 * wv + 0.05 * sin(q.y * 9.0));
    vec3 film = 0.5 + 0.5 * cos(6.2831 * (nv * 1.3 + q.y * 0.35 + u_time * 0.04 + vec3(0.0, 0.33, 0.67)));
    alb = mix(alb, alb * 0.5 + film * 0.75, u_w.w);
    spec = 0.05; gloss = 8.0;
    // inside of the sleeve is darker
    if (length(q.xz) < 0.548) alb *= 0.35;
  } else if (m < 2.5){
    alb = u_cap; spec = 0.5; gloss = 60.0; refl = 0.12;
    float top = step(0.8, nq.y);
    float ring = smoothstep(0.022, 0.0, abs(length(q.xz) - 0.36)) * top;
    float glow = 0.7 + 0.3 * sin(u_time * 2.0) + 1.6 * u_beat * u_play + 1.2 * u_pulse;
    emi = u_led * ring * glow * 1.6;
    float btn = smoothstep(0.04, 0.03, length(q.xz - vec2(0.0, -0.16))) + smoothstep(0.04, 0.03, length(q.xz - vec2(0.0, 0.16)));
    alb *= 1.0 - 0.25 * btn * top;
  } else if (m < 4.5){ alb = vec3(0.07); spec = 0.6; gloss = 40.0; }
  else if (m < 5.5){ alb = vec3(0.6); refl = 0.8; spec = 1.0; gloss = 90.0; }
  else if (m < 6.5){ alb = u_led * 0.8 + 0.1; spec = 0.4; gloss = 40.0; }
  else if (m < 7.5){ alb = vec3(0.05, 0.16, 0.1) + vec3(0.8, 0.6, 0.2) * step(0.9, fract(q.x * 20.0)) * 0.5; spec = 0.5; }
  else { alb = u_cap * 0.6; spec = 0.3; gloss = 40.0; }
  vec3 c = alb * (amb * ao + vec3(1.1) * dif * sh);
  c += vec3(1.0) * pow(max(dot(n, normalize(L - rd)), 0.0), gloss) * spec * sh;
  c = mix(c, env(reflect(rd, n)) * alb * 1.5, refl);
  c += u_bg2 * fr * 0.45 * ao;
  return c + emi;
}
void main(){
  vec2 uv = (gl_FragCoord.xy * 2.0 - u_res) / u_res.y;
  vec2 cv = uv - vec2(u_shift, 0.1);
  vec3 bg = mix(u_bg2, u_bg1, smoothstep(0.0, 1.5, length(cv * vec2(0.8, 1.0))));
  uv.x -= u_shift;
  vec3 ro = orbitPos(u_cam, u_target), rd = camRay(uv, ro, u_target, 2.1);
  float fy = -1.25;
  float tg = rd.y < 0.0 ? (fy - ro.y) / rd.y : 1e5;
  vec2 h = march(ro, rd, min(tg, 16.0));
  vec3 col = bg;
  if (h.y > 0.0) col = shade(ro + rd * h.x, rd, h.y);
  else if (tg < 1e4){
    vec3 p = ro + rd * tg;
    float sh = softShadow(p + vec3(0.0, 0.01, 0.0), normalize(vec3(0.25, 1.0, 0.18)), 5.0);
    float ao = clamp(length(p.xz) * 0.9, 0.0, 1.0);
    col = bg * mix(0.55, 1.0, sh) * mix(0.75, 1.0, ao);
    float rr = length(p.xz);
    float ripple = max(sin(rr * 9.0 - u_time * 7.0), 0.0);
    col += u_led * pow(ripple, 6.0) * exp(-rr * 0.55) * u_play * 0.35 * smoothstep(0.5, 0.9, rr);
  }
  col = col / (1.0 + col * 0.12);
  gl_FragColor = vec4(col, 1.0);
}`;function Te({live:l,beat:g,playing:s}){let x=(0,t.useLx)();return(0,e.jsx)(me,{className:"fixed inset-0",scale:.7,fallback:"bg-(--dy-bg)",label:x("The Orra One speaker, turning slowly in the chosen colour."),setup:d=>{let{gl:f}=d,_=oe(f,le,_e),c=xe(),h=-.4,y=0,q=.6,N=4.6,C=.28,A=0,S=0,T=(o,n)=>{l.step(n),c.step(n);let i=document.getElementById("inside"),p=be(i),m=i?.getBoundingClientRect(),v=!!m&&m.top<window.innerHeight*.6&&m.bottom>window.innerHeight*.4,$=Math.min(1,window.scrollY/Math.max(1,window.innerHeight)),k=d.cssW/d.cssH>1.15;y=R(y,v?Math.min(1,p*1.5):0,n,4),q=R(q,k?v?0:$<1?.58:.62:0,n,3),N=R(N,v?6.6:d.cssW/d.cssH<.8?6.4:4.6,n,3),A=R(A,v?.42:d.cssW/d.cssH<.8?-.75:0,n,3),C=R(C,v?.22:.28,n,3),S=R(S,s.current?1:0,n,3),h+=n*(.25+(v?.1:0))+l.pulse*n*7;let M=Math.exp(-(performance.now()-g.current)/110);f.useProgram(_),ne(f,_,{...l.uniforms(),u_time:o,u_res:[d.w,d.h],u_cam:[.5+c.sx*.35,C-c.sy*.12,N],u_target:[0,A,0],u_rot:h,u_ex:y,u_shift:q,u_beat:M,u_play:S}),de(f,_)};return T.dispose=()=>c.dispose(),T}})}var he=l=>440*Math.pow(2,(l-69)/12),qe=[[57,60,64],[53,57,60],[48,52,55],[55,59,62]];function Se(l){let g=window.AudioContext||window.webkitAudioContext;if(!g)return()=>{};let s=new g,x=s.createGain();x.gain.value=.22;let d=s.createDynamicsCompressor();x.connect(d).connect(s.destination);let f=s.createBuffer(1,s.sampleRate*.2,s.sampleRate),_=f.getChannelData(0);for(let o=0;o<_.length;o++)_[o]=Math.random()*2-1;let c=60/108,h=s.currentTime+.08,y=0,q=[],N=o=>{let n=s.createOscillator(),i=s.createGain();n.frequency.setValueAtTime(140,o),n.frequency.exponentialRampToValueAtTime(42,o+.14),i.gain.setValueAtTime(1,o),i.gain.exponentialRampToValueAtTime(.001,o+.35),n.connect(i).connect(x),n.start(o),n.stop(o+.4)},C=(o,n)=>{let i=s.createBufferSource(),p=s.createBiquadFilter(),m=s.createGain();i.buffer=f,p.type="highpass",p.frequency.value=7e3,m.gain.setValueAtTime(n,o),m.gain.exponentialRampToValueAtTime(.001,o+.06),i.connect(p).connect(m).connect(x),i.start(o),i.stop(o+.08)},A=(o,n)=>{let i=s.createBiquadFilter(),p=s.createGain();i.type="lowpass",i.frequency.value=1100,p.gain.setValueAtTime(1e-4,o),p.gain.exponentialRampToValueAtTime(.09,o+.25),p.gain.exponentialRampToValueAtTime(1e-4,o+c*4),i.connect(p).connect(x);for(let $ of(0,t.spell)(null,n,"of")){let k=s.createOscillator();k.type="sawtooth",k.frequency.value=he($),k.detune.value=(Math.random()-.5)*12,k.connect(i),k.start(o),k.stop(o+c*4+.05)}let m=s.createOscillator(),v=s.createGain();m.type="triangle",m.frequency.value=he(n[0]-24),v.gain.setValueAtTime(.25,o),v.gain.exponentialRampToValueAtTime(.001,o+c*3.8),m.connect(v).connect(x),m.start(o),m.stop(o+c*4)},S=()=>{for(;h<s.currentTime+.12;){let o=y%4;N(h),C(h+c/2,.12),o===0&&A(h,qe[y/4%4|0]);let n=Math.max(0,(h-s.currentTime)*1e3);q.push(setTimeout(l,n)),h+=c,y++}},T=setInterval(S,25);return S(),()=>{clearInterval(T),q.forEach(clearTimeout),x.gain.setTargetAtTime(0,s.currentTime,.05),setTimeout(()=>s.close(),300)}}var V=[{id:"midnight",name:"Midnight",light:!1,swatch:"linear-gradient(135deg,#334155,#0b1020)",css:{bg:"#0a0e1a",fg:"#e6ecff",ac:"#7c9cff",ac2:"#38bdf8",sf:"#111830",on:"#0a0e1a",font:"'Unbounded', 'Space Grotesk', sans-serif"},gl:{fab:"#1f2a44",cap:"#141a2c",led:"#86a3ff",bg1:"#070a14",bg2:"#1d2850"},head:"Sound, after dark.",sub:"Deep navy knit, a soft blue light and bass that fills the room without waking the street."},{id:"coral",name:"Coral",light:!0,swatch:"linear-gradient(135deg,#fda4af,#f2603f)",css:{bg:"#fff1ec",fg:"#3b1610",ac:"#e8502e",ac2:"#f59e0b",sf:"#fff8f5",on:"#ffffff",font:"'Bricolage Grotesque', Inter, sans-serif"},gl:{fab:"#f0705a",cap:"#fde5dc",led:"#ffffff",bg1:"#fff1ec",bg2:"#ffc9b6"},head:"Loud, and warm with it.",sub:"Sunset-coloured knit and a cream cap. The one people ask about when they come round."},{id:"sage",name:"Sage",light:!0,swatch:"linear-gradient(135deg,#d9e4d1,#5d7f63)",css:{bg:"#eef2ea",fg:"#1e2a1f",ac:"#3f6d4c",ac2:"#8a9a5b",sf:"#f7faf4",on:"#ffffff",font:"'Fraunces', Georgia, serif"},gl:{fab:"#94ad93",cap:"#e6ece1",led:"#d9f99d",bg1:"#eef2ea",bg2:"#c9d8c2"},head:"Calm, at any volume.",sub:"Soft green knit made from recycled bottles, for a bookshelf, a kitchen or a quiet corner."},{id:"aurora",name:"Aurora",light:!1,swatch:"conic-gradient(from 45deg,#f0abfc,#22d3ee,#a78bfa,#f0abfc)",css:{bg:"#0c0716",fg:"#f5f0ff",ac:"#d08cff",ac2:"#22d3ee",sf:"#160d26",on:"#0c0716",font:"'Syne', 'Space Grotesk', sans-serif"},gl:{fab:"#a99bf0",cap:"#1c1430",led:"#f0abfc",bg1:"#0b0614",bg2:"#2a1650"},head:"Colour you can hear.",sub:"A limited iridescent knit that shifts from violet to cyan as you walk past it. Numbered, never restocked."}],ze=[["01","Cap & light ring","Touch controls and a ring of 24 LEDs that breathes with the music."],["02","Four tweeters","Aimed out at 90\xB0 for real 360\xB0 sound. No sweet spot to find."],["03","Brain","A quad-core board that tunes itself to your room every time you move it."],["04","Woofer","A 4-inch long-throw driver for bass you feel more than hear."],["05","Battery","24 hours of play, charges to full in two."],["06","Knit sleeve","Acoustically clear yarn, recycled, and it unzips for washing."]],Ce=[[j,"360\xB0 sound","Same mix wherever you sit, from four tweeters and one big woofer."],[U,"Ask it anything","Far-field mics hear you over the music. Mute is a real switch."],[J,"Stereo pair","Two Orras find each other and split left and right by themselves."],[I,"24-hour battery","Take it into the garden. Charge it on any USB-C."]],Ae=[["Drivers",'4 \xD7 20 mm tweeters, 1 \xD7 4" woofer'],["Battery","24 h, USB-C 30 W"],["Wireless","Wi-Fi 6, Bluetooth 5.3, AirPlay, Cast"],["Size","\xD8 112 \xD7 188 mm, 1.3 kg"],["Water","IP67, it floats"],["Fabric","100% recycled PET knit"]],Re=[["Ridiculous bass for the size.","The Audio Weekly"],["The Aurora one looks like a soap bubble.","Design Desk"],["Pair two and you'll forget the soundbar.","Home Tech"],["Best-sounding speaker under $300.","Listen Mag"],["The light ring is pure joy.","Gadget Gazette"]],F="rounded-[2rem] border border-(--dy-line) bg-(--dy-glass) backdrop-blur-xl";function W(){let l=(0,t.useLx)(),g=fe(V,{mode:"ripple"}),{t:s}=g,x=(0,u.useRef)(0),d=(0,u.useRef)(!1),[f,_]=(0,u.useState)(!1),[c,h]=(0,u.useState)(1),[y,q]=(0,u.useState)(!1),[N,C]=(0,u.useState)(0),[A,S]=ee("bg-(--dy-fg) text-(--dy-bg) font-semibold"),T=(0,u.useRef)(null),o=(0,u.useRef)(null),{scrollYProgress:n}=(0,b.useScroll)({target:o,offset:["start start","end end"]}),i=(0,b.useTransform)(n,a=>Math.min(6,Math.floor(a*1.5*7))),[p,m]=(0,u.useState)(0);(0,u.useEffect)(()=>i.on("change",a=>m(a)),[i]),(0,u.useEffect)(()=>()=>T.current?.(),[]);let v=()=>{f?(T.current?.(),T.current=null,d.current=!1,_(!1)):(T.current=Se(()=>x.current=performance.now()),d.current=!0,_(!0))},$=y?449:249,k=()=>{C(a=>a+c*(y?2:1)),S(`${c*(y?2:1)} \xD7 Orra One in ${(0,t.spell)(l,s.name,"tpl")} added to your bag`)},M=(0,e.jsxs)("a",{href:"#top",className:"dy-display text-2xl font-bold tracking-tight text-(--dy-fg)",children:[(0,e.jsx)(t.T,{s:"orra"}),(0,e.jsx)("span",{className:"text-(--dy-ac)",children:"."})]});return(0,e.jsxs)(pe,{t:s,className:"font-sans",children:[(0,e.jsx)(Te,{live:g.live,beat:x,playing:d}),(0,e.jsx)(Z,{logo:M,links:[["Colours","top"],["Inside","inside"],["Features","features"],["Specs","specs"],["Buy","buy"]],solid:"border-b border-(--dy-line) bg-(--dy-glass) backdrop-blur-xl",linkClass:"text-(--dy-mute) hover:text-(--dy-fg)",sheet:"bg-(--dy-bg) text-(--dy-fg)",extra:(0,e.jsxs)("a",{href:"#buy",className:"relative grid size-10 place-items-center rounded-full border border-(--dy-line)","aria-label":l(`Bag, ${(0,t.spell)(l,N,"tpl")} items`),children:[(0,e.jsx)(D,{className:"size-4"}),(0,e.jsx)(t.T,{s:N>0&&(0,e.jsx)(b.motion.span,{initial:{scale:0},animate:{scale:1},className:"absolute -top-1 -right-1 grid size-5 place-items-center rounded-full bg-(--dy-ac) text-[10px] font-bold text-(--dy-on)",children:(0,e.jsx)(t.T,{s:N})},N)})]}),cta:(0,e.jsx)("a",{href:"#buy",className:"block rounded-full bg-(--dy-fg) px-4 py-2 text-sm font-semibold text-(--dy-bg)",children:(0,e.jsx)(t.T,{s:"Buy \xB7 $249"})})}),(0,e.jsx)(ue,{dyn:g,label:l("Colour")}),(0,e.jsxs)("main",{className:"relative z-10",children:[(0,e.jsx)("header",{id:"top",className:"flex min-h-[100svh] items-end md:items-center",children:(0,e.jsx)("div",{className:"mx-auto w-full max-w-7xl px-5 pt-28 pb-24 sm:px-8",children:(0,e.jsxs)("div",{className:"max-w-xl",children:[(0,e.jsxs)("p",{className:"font-mono text-xs tracking-[0.3em] text-(--dy-ac) uppercase",children:[(0,e.jsx)(t.T,{s:"Orra One \xB7 "}),(0,e.jsx)(t.T,{s:s.name})]}),(0,e.jsx)("h1",{className:"dy-display mt-4 text-6xl leading-[0.95] font-bold tracking-tight sm:text-7xl lg:text-8xl",children:(0,e.jsx)(ye,{text:s.head},s.id)}),(0,e.jsx)(b.motion.p,{initial:{opacity:0,y:12},animate:{opacity:1,y:0},transition:{duration:.7,delay:.25,ease:E},className:"mt-5 max-w-md text-lg text-(--dy-mute)",children:(0,e.jsx)(t.T,{s:s.sub})},`s-${(0,t.spell)(l,s.id,"tpl")}`),(0,e.jsxs)("div",{className:"mt-7 flex items-center gap-3",children:[(0,e.jsx)(t.T,{s:V.map((a,r)=>(0,e.jsx)("button",{onClick:w=>g.pick(r,w),"aria-label":l(a.name),"aria-pressed":g.i===r,className:`size-10 rounded-full transition hover:scale-110 ${(0,t.spell)(l,g.i===r?"ring-2 ring-(--dy-fg) ring-offset-4 ring-offset-(--dy-bg)":"ring-1 ring-(--dy-line)","tpl")}`,style:{background:(0,t.cv)(a.swatch)}},a.id))}),(0,e.jsx)("span",{className:"ml-2 text-sm text-(--dy-mute)",children:(0,e.jsx)(t.T,{s:s.name})})]}),(0,e.jsxs)("div",{className:"mt-8 flex flex-wrap gap-3",children:[(0,e.jsx)("a",{href:"#buy",className:"rounded-full bg-(--dy-fg) px-6 py-3 font-semibold text-(--dy-bg)",children:(0,e.jsx)(t.T,{s:"Buy for $249"})}),(0,e.jsxs)("button",{onClick:v,className:"inline-flex items-center gap-2 rounded-full border border-(--dy-line) bg-(--dy-glass) px-5 py-3 font-semibold backdrop-blur-xl",children:[(0,e.jsx)(t.T,{s:f?(0,e.jsx)(Y,{className:"size-4"}):(0,e.jsx)(Q,{className:"size-4"})})," ",(0,e.jsx)(t.T,{s:f?"Pause":"Play something"}),(0,e.jsx)(t.T,{s:f&&(0,e.jsx)("span",{className:"flex h-3 items-end gap-0.5",children:(0,e.jsx)(t.T,{s:[0,1,2,3].map(a=>(0,e.jsx)("span",{className:"w-0.5 animate-pulse rounded bg-(--dy-ac)",style:{height:`${40+a*15}%`,animationDelay:`${a*.12}s`}},a))})})})]})]})]})})}),(0,e.jsx)("section",{id:"inside",ref:o,className:"relative h-[300vh] scroll-mt-0",children:(0,e.jsx)("div",{className:"sticky top-0 flex h-[100svh] items-center pt-16",children:(0,e.jsxs)("div",{className:"mx-auto grid w-full max-w-7xl grid-cols-2 gap-6 px-5 sm:px-8 lg:grid-cols-[1fr_1.3fr_1fr]",children:[(0,e.jsx)("p",{className:"dy-display absolute inset-x-0 top-20 text-center text-3xl font-bold sm:text-4xl",children:(0,e.jsx)(t.T,{s:"What's inside"})}),(0,e.jsx)(t.T,{s:[0,1].map(a=>(0,e.jsx)("ul",{className:`space-y-4 ${(0,t.spell)(l,a===1?"lg:col-start-3 lg:row-start-2":"lg:row-start-2","tpl")}`,children:(0,e.jsx)(t.T,{s:(0,t.spell)(l,ze,"slice").slice(a*3,a*3+3).map(([r,w,B],L)=>{let z=a*3+L;return(0,e.jsxs)(b.motion.li,{animate:{opacity:p>z?1:0,x:p>z?0:a?30:-30,rotateY:p>z?0:a?-40:40},transition:{duration:.6,ease:E},className:`${(0,t.spell)(l,F,"tpl")} rounded-2xl p-4`,style:{transformPerspective:900},children:[(0,e.jsx)("span",{className:"font-mono text-xs text-(--dy-ac)",children:(0,e.jsx)(t.T,{s:r})}),(0,e.jsx)("p",{className:"font-semibold",children:(0,e.jsx)(t.T,{s:w})}),(0,e.jsx)("p",{className:"text-sm text-(--dy-mute)",children:(0,e.jsx)(t.T,{s:B})})]},r)})})},a))})]})})}),(0,e.jsxs)("section",{id:"features",className:"mx-auto max-w-7xl scroll-mt-20 px-5 py-24 sm:px-8",children:[(0,e.jsx)(b.motion.h2,{...O(),className:"dy-display max-w-2xl text-5xl font-bold sm:text-6xl",children:(0,e.jsx)(t.T,{s:"Small speaker, big room."})}),(0,e.jsx)("div",{className:"mt-10 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4",children:(0,e.jsx)(t.T,{s:Ce.map(([a,r,w],B)=>(0,e.jsx)(b.motion.div,{...O(B*.07),children:(0,e.jsxs)(ge,{className:`${(0,t.spell)(l,F,"tpl")} h-full rounded-3xl p-6`,children:[(0,e.jsx)("span",{className:"dy-pop grid size-12 place-items-center rounded-2xl bg-(--dy-ac) text-(--dy-on) shadow-lg",children:(0,e.jsx)(a,{className:"size-5"})}),(0,e.jsx)("p",{className:"dy-display mt-5 text-xl font-bold",children:(0,e.jsx)(t.T,{s:r})}),(0,e.jsx)("p",{className:"mt-1 text-sm text-(--dy-mute)",children:(0,e.jsx)(t.T,{s:w})}),(0,e.jsx)("div",{className:"dy-pop-sm mt-6 flex h-10 items-end gap-1",children:(0,e.jsx)(t.T,{s:Array.from({length:16},(L,z)=>(0,e.jsx)(b.motion.span,{className:"flex-1 rounded-sm bg-(--dy-ac)/60",animate:{height:f?["20%",`${30+(z*37+B*11)%70}%`,"20%"]:`${15+(z*23+B*7)%40}%`},transition:f?{duration:.55,repeat:1/0,delay:z*.03}:{duration:.4}},z))})})]})},r))})})]}),(0,e.jsx)("section",{id:"specs",className:"mx-auto max-w-7xl scroll-mt-20 px-5 py-12 sm:px-8",children:(0,e.jsxs)("div",{className:`${(0,t.spell)(l,F,"tpl")} grid grid-cols-1 gap-8 p-6 sm:p-10 lg:grid-cols-[1fr_2fr]`,children:[(0,e.jsxs)("div",{children:[(0,e.jsx)("h2",{className:"dy-display text-4xl font-bold",children:(0,e.jsx)(t.T,{s:"Specs"})}),(0,e.jsx)("p",{className:"mt-2 text-(--dy-mute)",children:(0,e.jsx)(t.T,{s:"Same insides in every colour."})})]}),(0,e.jsx)("dl",{className:"grid grid-cols-1 sm:grid-cols-2",children:(0,e.jsx)(t.T,{s:Ae.map(([a,r],w)=>(0,e.jsxs)(b.motion.div,{...O(w*.05,20),className:"border-t border-(--dy-line) py-4 sm:pr-6",children:[(0,e.jsx)("dt",{className:"text-sm text-(--dy-faint)",children:(0,e.jsx)(t.T,{s:a})}),(0,e.jsx)("dd",{className:"mt-1 font-semibold",children:(0,e.jsx)(t.T,{s:r})})]},a))})})]})}),(0,e.jsx)("section",{className:"py-16",children:(0,e.jsx)(te,{duration:"40s",children:(0,e.jsx)(t.T,{s:Re.map(([a,r])=>(0,e.jsxs)("figure",{className:"flex shrink-0 items-center gap-4",children:[(0,e.jsxs)("blockquote",{className:"dy-display text-3xl font-bold whitespace-nowrap",children:["\u201C",(0,e.jsx)(t.T,{s:a}),"\u201D"]}),(0,e.jsxs)("figcaption",{className:"text-sm whitespace-nowrap text-(--dy-faint)",children:["\u2014 ",(0,e.jsx)(t.T,{s:r})]})]},r))})})}),(0,e.jsx)("section",{id:"buy",className:"mx-auto max-w-7xl scroll-mt-20 px-5 pb-24 sm:px-8",children:(0,e.jsxs)("div",{className:`${(0,t.spell)(l,F,"tpl")} grid grid-cols-1 gap-8 p-6 sm:p-10 lg:grid-cols-2`,children:[(0,e.jsxs)("div",{children:[(0,e.jsx)("h2",{className:"dy-display text-5xl font-bold",children:(0,e.jsx)(t.T,{s:"Make it yours."})}),(0,e.jsx)("p",{className:"mt-2 text-(--dy-mute)",children:(0,e.jsx)(t.T,{s:"Free delivery, free returns for 60 days, two-year warranty."})}),(0,e.jsxs)("p",{className:"mt-8 text-sm font-semibold",children:[(0,e.jsx)(t.T,{s:"Colour \xB7 "}),(0,e.jsx)(t.T,{s:s.name})]}),(0,e.jsx)("div",{className:"mt-3 flex gap-3",children:(0,e.jsx)(t.T,{s:V.map((a,r)=>(0,e.jsx)("button",{onClick:w=>g.pick(r,w),"aria-label":l(a.name),className:`size-11 rounded-full ${(0,t.spell)(l,g.i===r?"ring-2 ring-(--dy-fg) ring-offset-4 ring-offset-(--dy-sf)":"","tpl")}`,style:{background:(0,t.cv)(a.swatch)}},a.id))})}),(0,e.jsx)("p",{className:"mt-8 text-sm font-semibold",children:(0,e.jsx)(t.T,{s:"Set"})}),(0,e.jsx)("div",{className:"mt-3 grid grid-cols-2 gap-3",children:(0,e.jsx)(t.T,{s:[[!1,"One speaker",249],[!0,"Stereo pair",449]].map(([a,r,w])=>(0,e.jsxs)("button",{onClick:()=>q(a),className:`rounded-2xl border p-4 text-left transition ${(0,t.spell)(l,y===a?"border-(--dy-ac) bg-(--dy-soft)":"border-(--dy-line)","tpl")}`,children:[(0,e.jsxs)("b",{className:"flex items-center gap-2",children:[(0,e.jsx)(K,{className:"size-4"}),(0,e.jsx)(t.T,{s:r})]}),(0,e.jsxs)("span",{className:"text-sm text-(--dy-faint)",children:[(0,e.jsx)(t.T,{s:G(w)}),(0,e.jsx)(t.T,{s:a&&" \xB7 save $49"})]})]},r))})}),(0,e.jsxs)("div",{className:"mt-6 flex items-center gap-4 text-sm font-semibold",children:[(0,e.jsx)(t.T,{s:"Quantity "}),(0,e.jsx)(se,{value:c,onChange:h,min:1,max:5,btn:"grid size-9 place-items-center rounded-full border border-(--dy-line)",label:"speakers"})]})]}),(0,e.jsxs)("div",{className:"flex flex-col justify-between rounded-[1.5rem] bg-(--dy-soft) p-6",children:[(0,e.jsx)("ul",{className:"space-y-3 text-sm",children:(0,e.jsx)(t.T,{s:["Free next-day delivery","60-day home trial","Two-year warranty","Wall mount in the box"].map(a=>(0,e.jsxs)("li",{className:"flex items-center gap-2",children:[(0,e.jsx)(H,{className:"size-4 text-(--dy-ac)"}),(0,e.jsx)(t.T,{s:a})]},a))})}),(0,e.jsxs)("div",{className:"mt-8",children:[(0,e.jsxs)("div",{className:"flex items-end justify-between",children:[(0,e.jsxs)("span",{className:"text-(--dy-mute)",children:[(0,e.jsx)(t.T,{s:c})," \xD7 ",(0,e.jsx)(t.T,{s:y?"pair":"speaker"}),(0,e.jsx)(t.T,{s:" in "}),(0,e.jsx)(t.T,{s:s.name})]}),(0,e.jsx)(b.motion.span,{initial:{opacity:0,y:-8},animate:{opacity:1,y:0},className:"dy-display text-5xl font-bold tabular-nums",children:(0,e.jsx)(t.T,{s:G($*c)})},$*c)]}),(0,e.jsxs)("button",{onClick:k,className:"mt-5 flex w-full items-center justify-center gap-2 rounded-full bg-(--dy-fg) px-6 py-4 font-semibold text-(--dy-bg) transition hover:scale-[1.02]",children:[(0,e.jsx)(D,{className:"size-4"}),(0,e.jsx)(t.T,{s:"Add to bag"})]})]})]})]})}),(0,e.jsx)(ae,{logo:M,links:["Support","Orra app","Recycling","Press"],note:ve,className:"border-t border-(--dy-line) bg-(--dy-glass) backdrop-blur-xl"})]}),(0,e.jsx)(t.T,{s:A})]})}var Ge=W;export{Ge as default};
