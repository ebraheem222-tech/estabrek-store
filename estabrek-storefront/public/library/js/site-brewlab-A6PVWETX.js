import{a as ne,b as de,c as me,d as pe,e as fe,f as G,i as ue,j as O,k as xe}from"./c/FDJCOFXB.js";import{f as te,g as ae,l as se,r as oe,s as le,t as ie,u as re,w as ce}from"./c/OE4TMIBW.js";import{c as Z,f as J,j as $,q as ee}from"./c/CDSDU76V.js";import{a as T}from"./c/5QLTBRWN.js";import{$d as Y,Db as F,G as P,Id as V,Vh as X,b as S,c as ye,d as ge,db as U,e as he,eg as K,mb as j,pd as W,sg as Q}from"./c/OW5MZXNL.js";var t=S(ye(),1),b=S(ge(),1),x=S(he(),1);var e=S(X(),1),we=oe+`
#define STEPS 80
uniform vec4 u_w; uniform float u_pulse;
uniform vec3 u_liq; uniform vec3 u_top; uniform vec3 u_art; uniform vec3 u_table1; uniform vec3 u_table2; uniform vec3 u_bg1; uniform vec3 u_bg2;
uniform float u_level; uniform float u_foam; uniform float u_steam; uniform float u_ice; uniform float u_mallow;
uniform vec3 u_tilt; uniform float u_spin; uniform float u_shift; uniform float u_dark; uniform float u_milk;
`+le+`
float G = 0.0;
void opU(inout vec2 r, float d, float m){ if (d < r.x) r = vec2(d, m); }
float dot2(vec2 v){ return dot(v, v); }
float sdHeart(vec2 p){
  p.x = abs(p.x);
  if (p.y + p.x > 1.0) return sqrt(dot2(p - vec2(0.25, 0.75))) - sqrt(2.0) / 4.0;
  return sqrt(min(dot2(p - vec2(0.0, 1.0)), dot2(p - 0.5 * max(p.x + p.y, 0.0)))) * sign(p.x - p.y);
}
float sdRCyl(vec3 p, float r, float h, float e){ vec2 d = vec2(length(p.xz) - r + e, abs(p.y) - h + e); return min(max(d.x, d.y), 0.0) + length(max(d, 0.0)) - e; }
float hash3(vec3 p){ p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float noise3(vec3 x){
  vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(hash3(i), hash3(i + vec3(1, 0, 0)), f.x), mix(hash3(i + vec3(0, 1, 0)), hash3(i + vec3(1, 1, 0)), f.x), f.y),
             mix(mix(hash3(i + vec3(0, 0, 1)), hash3(i + vec3(1, 0, 1)), f.x), mix(hash3(i + vec3(0, 1, 1)), hash3(i + vec3(1, 1, 1)), f.x), f.y), f.z);
}
float level(){ return u_level - 0.85 * u_pulse; }
vec3 surfN(){ return normalize(vec3(-u_tilt.x, 1.0, -u_tilt.z)); }
float glassD(vec3 p){
  vec2 d = vec2(abs(length(p.xz) - 0.585) - 0.032, abs(p.y - 0.68) - 0.68);
  float wall = min(max(d.x, d.y), 0.0) + length(max(d, 0.0));
  return min(wall, sdCyl(p - vec3(0.0, 0.08, 0.0), 0.6, 0.08)) - 0.004;
}
vec2 map(vec3 p){
  float lv = level();
  vec2 r = vec2(max(max(length(p.xz) - 0.548, 0.165 - p.y), dot(p - vec3(0.0, lv, 0.0), surfN())), 1.0);
  float ice = max(u_ice, step(0.5, u_milk - 1.5));
  if (ice > 0.01){
    for (int i = 0; i < 3; i++){
      float fi = float(i), a = fi * 2.1 + u_spin;
      vec3 q = p - vec3(cos(a) * 0.24, lv - 0.04 + 0.025 * sin(u_time * 1.3 + fi * 2.0), sin(a) * 0.24);
      q.xz = rot(fi + u_spin) * q.xz; q.xy = rot(0.4 + fi) * q.xy;
      opU(r, sdRoundBox(q, vec3(0.13 * ice), 0.035), 2.0);
    }
  }
  if (u_mallow > 0.01){
    for (int i = 0; i < 4; i++){
      float fi = float(i), a = fi * 1.7 + u_spin + 0.5;
      vec3 q = p - vec3(cos(a) * (0.18 + 0.1 * mod(fi, 2.0)), lv + 0.02, sin(a) * (0.18 + 0.1 * mod(fi, 2.0)));
      q.xy = rot(0.3 * fi) * q.xy;
      opU(r, sdRCyl(q, 0.085 * u_mallow, 0.055 * u_mallow, 0.035), 3.0);
    }
  }
  if (u_pulse > 0.05) opU(r, sdCapsule(p, vec3(0.0, lv - 0.1, 0.0), vec3(0.06, 4.0, 0.0), 0.035 * smoothstep(0.05, 0.45, u_pulse)), 4.0);
  if (G > 0.5) opU(r, glassD(p), 5.0);
  return r;
}
`+ie+`
vec3 liqCol(){ return mix(u_liq * (1.0 - u_dark * 0.22), vec3(0.93, 0.88, 0.8), u_milk * 0.18); }
vec3 artTop(vec2 s){
  vec3 c = u_top;
  float heart = smoothstep(0.03, -0.02, sdHeart(s * 1.9 + vec2(0.0, 0.62)));
  float leaf = step(abs(s.x), 0.52 * (1.0 - (s.y + 0.8) / 1.6 * 0.7)) * step(-0.8, s.y) * step(s.y, 0.65);
  leaf *= smoothstep(0.24, 0.16, abs(fract((s.y + abs(s.x) * 0.9) * 5.0) - 0.5));
  leaf = max(leaf, step(abs(s.x), 0.025) * step(-0.85, s.y) * step(s.y, 0.7));
  float dust = smoothstep(0.62, 0.75, vnoise(s * 26.0)) * 0.7 + smoothstep(0.5, 0.2, length(s)) * 0.3;
  float pattern = u_w.x * heart + u_w.y * leaf + u_w.w * dust;
  c = mix(c, u_art, clamp(pattern, 0.0, 1.0));
  // crema tiger-striping on the espresso
  c *= 1.0 - u_w.x * 0.15 * smoothstep(0.4, 0.9, vnoise(s * 9.0 + 3.0));
  return c;
}
vec3 env(vec3 d){ return mix(u_bg2, u_bg1, smoothstep(-0.3, 0.8, d.y)) + vec3(1.6) * smoothstep(0.85, 0.98, dot(d, normalize(vec3(-0.6, 0.6, 0.5)))); }
vec3 shadeObj(vec3 p, vec3 rd, float m){
  vec3 n = calcNormal(p);
  vec3 L = normalize(vec3(-0.55, 0.9, 0.6));
  float dif = max(dot(n, L), 0.0), ao = calcAO(p, n);
  vec3 alb; float spec = 0.3;
  if (m < 1.5){
    float lv = level();
    vec3 nl = surfN();
    float depth = -dot(p - vec3(0.0, lv, 0.0), nl);
    if (dot(n, nl) > 0.8){
      vec2 s = rot(u_spin) * (p.xz / 0.55);
      alb = artTop(s);
      alb = mix(alb, liqCol(), u_w.z * 0.85);
      spec = 0.6;
    } else {
      vec3 body = liqCol() * (0.55 + 0.45 * smoothstep(0.0, 0.8, p.y));
      float swirl = smoothstep(0.35, 0.75, noise3(vec3(p.xz * 3.0, p.y * 2.0 + u_time * 0.15)) + (0.5 - p.y) * 0.6);
      body = mix(body, u_art, u_w.z * swirl * (0.6 + 0.3 * u_milk));
      alb = mix(body, u_top, smoothstep(u_foam + 0.01, u_foam - 0.01, depth) * step(0.001, u_foam));
    }
  } else if (m < 2.5){ alb = vec3(0.85, 0.93, 1.0); spec = 1.0; }
  else if (m < 3.5){ alb = vec3(1.0, 0.95, 0.9) * (0.9 + 0.1 * vnoise(p.xz * 30.0)); spec = 0.05; }
  else { alb = liqCol(); spec = 0.8; }
  vec3 c = alb * (mix(u_bg2, u_bg1, 0.5) * 0.45 * ao + vec3(1.05) * dif);
  c += vec3(1.0) * pow(max(dot(reflect(rd, n), L), 0.0), 50.0) * spec;
  if (m > 1.5 && m < 2.5) c += env(reflect(rd, n)) * pow(1.0 - max(dot(n, -rd), 0.0), 3.0) * 0.6;
  return c;
}
vec3 shadeTable(vec3 p, vec3 rd, float t){
  float wood = (sin(p.x * 7.0 + vnoise(p.xz * vec2(1.2, 6.0)) * 3.0) * 0.5 + 0.5) * 0.45 + vnoise(p.xz * vec2(3.0, 30.0)) * 0.2;
  float marble = smoothstep(0.04, 0.0, abs(vnoise(p.xz * 1.3 + vnoise(p.xz * 4.0) * 1.6) - 0.5));
  float k = (u_w.x + u_w.w) * wood + (u_w.y + u_w.z) * marble;
  vec3 alb = mix(u_table1, u_table2, k);
  vec3 L = normalize(vec3(-0.55, 0.9, 0.6));
  G = 1.0;
  float sh = softShadow(p + vec3(0.0, 0.01, 0.0), L, 8.0);
  G = 0.0;
  vec3 c = alb * (0.45 + 0.65 * sh);
  c *= 1.0 - 0.35 * exp(-length(p.xz) * 2.5);
  c += env(reflect(rd, vec3(0.0, 1.0, 0.0))) * 0.08;
  return mix(c, mix(u_bg2, u_bg1, 0.35), 1.0 - exp(-max(t - 2.5, 0.0) * 0.35));
}
void main(){
  vec2 uv = (gl_FragCoord.xy * 2.0 - u_res) / u_res.y;
  vec2 uv0 = uv;
  uv.x -= u_shift;
  vec3 ro = orbitPos(u_cam, u_target), rd = camRay(uv, ro, u_target, 2.1);
  vec3 col = mix(u_bg2, u_bg1, smoothstep(-0.8, 0.9, uv0.y)) + u_bg1 * 0.25 * exp(-length(uv - vec2(-0.3, 0.6)) * 1.5);
  float tg = rd.y < 0.0 ? -ro.y / rd.y : 1e5;
  G = 0.0;
  vec2 h = march(ro, rd, min(tg, 14.0));
  float tOp = 1e5;
  if (h.y > 0.0){ tOp = h.x; col = shadeObj(ro + rd * h.x, rd, h.y); }
  else if (tg < 1e4){ tOp = tg; col = shadeTable(ro + rd * tg, rd, tg); }
  // the glass, in front of whatever is behind it
  float t = 0.0;
  for (int i = 0; i < 48; i++){ float d = glassD(ro + rd * t); if (d < 0.001 || t > min(tOp, 14.0)) break; t += d; }
  if (t < min(tOp, 14.0)){
    vec3 p = ro + rd * t;
    vec2 e = vec2(0.002, 0.0);
    vec3 n = normalize(vec3(glassD(p + e.xyy) - glassD(p - e.xyy), glassD(p + e.yxy) - glassD(p - e.yxy), glassD(p + e.yyx) - glassD(p - e.yyx)));
    float fr = 0.06 + 0.94 * pow(1.0 - max(dot(n, -rd), 0.0), 4.0);
    vec3 L = normalize(vec3(-0.55, 0.9, 0.6));
    col = col * mix(vec3(0.93, 0.96, 0.97), vec3(0.85, 0.92, 0.96), u_w.z) + env(reflect(rd, n)) * fr * 0.7;
    col += vec3(1.0) * pow(max(dot(reflect(rd, n), L), 0.0), 90.0) * 1.4;
    float an = atan(p.z, p.x) + u_spin;
    vec2 g = vec2(an * 14.0, p.y * 22.0);
    float drop = step(0.9, hash1(floor(g))) * smoothstep(0.22, 0.05, length(fract(g) - 0.5));
    col += vec3(0.9, 0.97, 1.0) * drop * u_w.z * 0.35 * step(p.y, level());
  }
  // steam
  if (u_steam > 0.01){
    float a = 0.0;
    for (int i = 0; i < 14; i++){
      vec3 p = ro + rd * (min(tOp, 8.0) * float(i) / 14.0);
      if (p.y < 1.25 || p.y > 3.2) continue;
      float r = length(p.xz + vec2(sin(p.y * 2.0 + u_time) * 0.08, 0.0));
      float dens = smoothstep(0.55, 0.15, r) * smoothstep(1.25, 1.6, p.y) * smoothstep(3.2, 2.2, p.y);
      dens *= smoothstep(0.5, 0.85, noise3(vec3(p.x * 4.0, p.y * 2.0 - u_time * 0.9, p.z * 4.0)));
      a += dens * 0.08;
    }
    col = mix(col, vec3(1.0), clamp(a * u_steam, 0.0, 0.6));
  }
  col *= 1.0 - 0.15 * dot(uv0 * 0.5, uv0 * 0.5);
  gl_FragColor = vec4(col / (1.0 + col * 0.12), 1.0);
}`;function Ne({live:a,mix:p}){let l=(0,t.useLx)();return(0,e.jsx)(ce,{className:"fixed inset-0",scale:.65,fallback:"bg-(--dy-bg)",label:l("A glass of the chosen drink on the counter."),setup:r=>{let{gl:g}=r,f=te(g,se,we),n=ue(),m=.55,M=0,d=0,h=0,u=0,_=0,k=0,q=0,z=0,v=0,w=(C,i)=>{a.step(i),n.step(i);let D=i>0?(n.x-k)/i:0,L=i>0?(n.y-q)/i:0;k=n.x,q=n.y,u+=(-d*55-u*3.2+Math.max(-6,Math.min(6,D))*1.4+a.pulse*Math.sin(C*9)*3)*i,_+=(-h*55-_*3.2-Math.max(-6,Math.min(6,L))*1.4)*i,d=Math.max(-.4,Math.min(.4,d+u*i)),h=Math.max(-.4,Math.min(.4,h+_*i)),M+=i*.25,z=O(z,p.current.dark,i,4),v=O(v,p.current.milk,i,4);let s=Math.min(1,window.scrollY/Math.max(1,window.innerHeight)),o=document.getElementById("build")?.getBoundingClientRect(),c=!!o&&o.top<window.innerHeight*.55&&o.bottom>window.innerHeight*.45,y=r.cssW/r.cssH;m=O(m,y>1.15?c?.6:.55*(1-s)+.6*s:0,i,3),g.useProgram(f),ae(g,f,{...a.uniforms(),u_time:C,u_res:[r.w,r.h],u_cam:[.5+n.sx*.3,.6-n.sy*.1,y<.8?5:3.5],u_target:[0,y<.8?-.2:.5,0],u_tilt:[d,0,h],u_spin:M,u_shift:m,u_dark:z,u_milk:v}),re(g,f)};return w.dispose=()=>n.dispose(),w}})}var be=[{id:"espresso",name:"Espresso",icon:j,light:!1,price:3.2,swatch:"radial-gradient(circle,#c58b4f,#3b1d0e 70%)",css:{bg:"#1a110b",fg:"#f6e9dc",ac:"#d79a5c",ac2:"#f1dcc0",sf:"#251810",on:"#1a110b",font:"'Fraunces', Georgia, serif"},gl:{liq:"#3b1d0e",top:"#b97c43",art:"#f1dcc0",table1:"#5b3a24",table2:"#2f1d11",bg1:"#3a2516",bg2:"#140c07",level:.9,foam:.07,steam:1,ice:0,mallow:0},head:"Small cup, big opinion.",sub:"A double ristretto pulled short on our own roast, under a crema thick enough to draw on.",menu:[["Espresso",3.2],["Cortado",3.8],["Flat white",4.2],["Cappuccino",4.4]]},{id:"matcha",name:"Matcha",icon:V,light:!0,price:4.9,swatch:"radial-gradient(circle,#eef3df,#7da34a 70%)",css:{bg:"#eef3e6",fg:"#1f2b1a",ac:"#5b7f2c",ac2:"#a3b86c",sf:"#f8fbf3",on:"#ffffff",font:"'DM Serif Display', Georgia, serif"},gl:{liq:"#7da34a",top:"#eef0de",art:"#78a046",table1:"#f2f0ea",table2:"#b9b5ac",bg1:"#f4f8ec",bg2:"#cfdcbd",level:1.08,foam:.16,steam:1,ice:0,mallow:0},head:"Whisked, not stirred.",sub:"Ceremonial-grade matcha from Uji, whisked by hand and poured over steamed oat milk with a rosetta on top.",menu:[["Matcha latte",4.9],["Usucha",4.2],["Matcha tonic",5.4],["Hojicha latte",4.8]]},{id:"iced",name:"Iced",icon:Q,light:!0,price:4.6,swatch:"radial-gradient(circle,#f5ead8,#a8754c 70%)",css:{bg:"#eef6fb",fg:"#132531",ac:"#2f6f9a",ac2:"#c58b55",sf:"#f8fbfd",on:"#ffffff",font:"'Bricolage Grotesque', Inter, sans-serif"},gl:{liq:"#9b6640",top:"#c99a6c",art:"#f5ead8",table1:"#eaf2f7",table2:"#b7c9d6",bg1:"#f4f9fc",bg2:"#c6dbe8",level:1.12,foam:0,steam:0,ice:1,mallow:0},head:"Cold, clear, caffeinated.",sub:"Eighteen-hour cold brew over clear ice, with milk poured slow so it swirls down through the glass.",menu:[["Iced latte",4.6],["Cold brew",4.2],["Espresso tonic",4.9],["Iced mocha",5.2]]},{id:"cocoa",name:"Cocoa",icon:W,light:!1,price:4.4,swatch:"radial-gradient(circle,#f5d0c5,#4a2417 70%)",css:{bg:"#20120e",fg:"#fde9e0",ac:"#e58b6b",ac2:"#f5d0c5",sf:"#2c1913",on:"#20120e",font:"'Caveat', cursive"},gl:{liq:"#4a2417",top:"#6d3a28",art:"#d9a993",table1:"#6b3f2a",table2:"#3f2418",bg1:"#4a2418",bg2:"#160b07",level:1.04,foam:.05,steam:1,ice:0,mallow:1},head:"A hug in a mug.",sub:"70% single-origin chocolate melted into whole milk, a pinch of sea salt, and toasted marshmallows we make ourselves.",menu:[["Hot chocolate",4.4],["Salted cocoa",4.8],["Mocha",4.9],["Chai",4.3]]}],N=[["S",0],["M",.6],["L",1.1]],B=[["None",0,0],["Oat",1,.5],["Whole",1.2,.4],["Iced",2,.3]],_e=[["Huila, Colombia","Washed caturra",[80,45,70],["#7c2d12","#f59e0b"]],["Guji, Ethiopia","Natural heirloom",[55,90,60],["#9d174d","#f472b6"]],["Cerrado, Brazil","Pulped natural",[70,30,90],["#3f2a14","#d6a46a"]]],ke=[["Canal Street","07:00\u201319:00",7,19],["The Arcade","08:00\u201322:00",8,22],["Station Kiosk","05:30\u201311:00",5.5,11]],R="rounded-[1.75rem] border border-(--dy-line) bg-(--dy-glass) backdrop-blur-xl";function I(){let a=(0,t.useLx)(),p=ne(be,{mode:"ripple"}),{t:l}=p,[r,g]=(0,b.useState)(1),[f,n]=(0,b.useState)(0),[m,M]=(0,b.useState)(2),[d,h]=(0,b.useState)(1),[u,_]=(0,b.useState)(1),k=(0,b.useRef)({dark:0,milk:0});k.current={dark:m-1,milk:B[d][1]};let[q,z]=J("bg-(--dy-fg) text-(--dy-bg) font-semibold"),v=(s,o)=>{n(c=>c+1),z(`${(0,t.spell)(a,s,"tpl")} (${(0,t.spell)(a,N[r][0],"tpl")}) \xB7 ${(0,t.spell)(a,$(o,"$",2),"tpl")} added`)},w=l.price+(m-1)*.8+B[d][2]+N[r][1],C=`${(0,t.spell)(a,["Single","Double","Triple"][m-1],"tpl")} ${(0,t.spell)(a,d===0?"black":(0,t.spell)(a,B[d][0],"toLowerCase").toLowerCase(),"tpl")} ${(0,t.spell)(a,(0,t.spell)(a,l.name,"toLowerCase").toLowerCase(),"tpl")}${(0,t.spell)(a,u?`, ${(0,t.spell)(a,["","lightly","properly","very"][u],"tpl")} sweet`:"","tpl")}`,i=new Date().getHours()+new Date().getMinutes()/60,D=l.icon,L=(0,e.jsxs)("a",{href:"#top",className:"dy-display flex items-center gap-2 text-2xl font-bold text-(--dy-fg)",children:[(0,e.jsx)("span",{className:"grid size-8 place-items-center rounded-full border-2 border-current",children:(0,e.jsx)(D,{className:"size-4"})}),(0,e.jsx)(t.T,{s:"brewlab"})]});return(0,e.jsxs)(de,{t:l,className:"font-sans",children:[(0,e.jsx)(Ne,{live:p.live,mix:k}),(0,e.jsx)(Z,{logo:L,links:[["Menu","menu"],["Build your own","build"],["Beans","beans"],["Visit","visit"]],solid:"border-b border-(--dy-line) bg-(--dy-glass) backdrop-blur-xl",linkClass:"text-(--dy-mute) hover:text-(--dy-fg)",sheet:"bg-(--dy-bg) text-(--dy-fg)",extra:(0,e.jsxs)("a",{href:"#menu",className:"relative grid size-10 place-items-center rounded-full border border-(--dy-line)","aria-label":a(`Order, ${(0,t.spell)(a,f,"tpl")} items`),children:[(0,e.jsx)(K,{className:"size-4"}),(0,e.jsx)(t.T,{s:f>0&&(0,e.jsx)(x.motion.span,{initial:{scale:0},animate:{scale:1},className:"absolute -top-1 -right-1 grid size-5 place-items-center rounded-full bg-(--dy-ac) text-[10px] font-bold text-(--dy-on)",children:(0,e.jsx)(t.T,{s:f})},f)})]}),cta:(0,e.jsx)("a",{href:"#menu",className:"block rounded-full bg-(--dy-fg) px-4 py-2 text-sm font-semibold text-(--dy-bg)",children:(0,e.jsx)(t.T,{s:"Order ahead"})})}),(0,e.jsx)(me,{dyn:p,label:a("Drink"),icon:s=>(0,e.jsx)(s.icon,{className:"size-3.5 text-white drop-shadow"})}),(0,e.jsxs)("main",{className:"relative z-10",children:[(0,e.jsx)("header",{id:"top",className:"flex min-h-[100svh] items-end md:items-center",children:(0,e.jsx)("div",{className:"mx-auto w-full max-w-7xl px-5 pt-28 pb-24 sm:px-8",children:(0,e.jsxs)("div",{className:"max-w-xl",children:[(0,e.jsxs)("p",{className:"inline-flex items-center gap-2 rounded-full border border-(--dy-line) bg-(--dy-glass) px-3 py-1.5 text-xs font-semibold backdrop-blur-xl",children:[(0,e.jsx)(D,{className:"size-3.5 text-(--dy-ac)"}),(0,e.jsx)(t.T,{s:"Now pouring \xB7 "}),(0,e.jsx)(t.T,{s:l.name}),(0,e.jsx)(t.T,{s:" \xB7 from "}),(0,e.jsx)(t.T,{s:$(l.price,"$",2)})]}),(0,e.jsx)("h1",{className:"dy-display mt-5 text-6xl leading-[0.95] font-bold tracking-tight sm:text-7xl lg:text-8xl",children:(0,e.jsx)(fe,{text:l.head},l.id)}),(0,e.jsx)(x.motion.p,{initial:{opacity:0,y:12},animate:{opacity:1,y:0},transition:{duration:.7,delay:.3,ease:T},className:"mt-5 max-w-md text-lg text-(--dy-mute)",children:(0,e.jsx)(t.T,{s:l.sub})},`s-${(0,t.spell)(a,l.id,"tpl")}`),(0,e.jsxs)("div",{className:"mt-8 flex flex-wrap gap-3",children:[(0,e.jsxs)("button",{onClick:()=>v(l.menu[0][0],l.menu[0][1]+N[r][1]),className:"inline-flex items-center gap-2 rounded-full bg-(--dy-fg) px-6 py-3 font-semibold text-(--dy-bg) transition hover:gap-3",children:[(0,e.jsx)(t.T,{s:"Order a "}),(0,e.jsx)(t.T,{s:(0,t.spell)(a,l.menu[0][0],"toLowerCase").toLowerCase()})," ",(0,e.jsx)(P,{className:"size-4"})]}),(0,e.jsx)("a",{href:"#build",className:"rounded-full border border-(--dy-line) bg-(--dy-glass) px-6 py-3 font-semibold backdrop-blur-xl",children:(0,e.jsx)(t.T,{s:"Build your own"})})]}),(0,e.jsx)("p",{className:"mt-8 text-sm text-(--dy-faint)",children:(0,e.jsx)(t.T,{s:"Move your pointer to slosh it. Press 1\u20134 for another drink."})})]})})}),(0,e.jsx)("section",{id:"menu",className:"mx-auto max-w-7xl scroll-mt-20 px-5 py-20 sm:px-8",children:(0,e.jsxs)("div",{className:`${(0,t.spell)(a,R,"tpl")} p-6 sm:p-10`,children:[(0,e.jsxs)("div",{className:"flex flex-wrap items-end justify-between gap-4",children:[(0,e.jsx)("h2",{className:"dy-display text-5xl font-bold",children:(0,e.jsx)(t.T,{s:"The menu"})}),(0,e.jsx)("div",{className:"flex gap-1 rounded-full border border-(--dy-line) p-1",children:(0,e.jsx)(t.T,{s:N.map(([s],o)=>(0,e.jsx)("button",{onClick:()=>g(o),className:`grid size-9 place-items-center rounded-full text-sm font-bold transition ${(0,t.spell)(a,r===o?"bg-(--dy-fg) text-(--dy-bg)":"text-(--dy-mute)","tpl")}`,children:(0,e.jsx)(t.T,{s})},s))})})]}),(0,e.jsx)("div",{className:"mt-6 flex flex-wrap gap-2",children:(0,e.jsx)(t.T,{s:be.map((s,o)=>(0,e.jsxs)("button",{onClick:c=>p.pick(o,c),className:`flex items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold transition ${(0,t.spell)(a,p.i===o?"bg-(--dy-ac) text-(--dy-on)":"border border-(--dy-line) hover:bg-(--dy-soft)","tpl")}`,children:[(0,e.jsx)(s.icon,{className:"size-4"}),(0,e.jsx)(t.T,{s:s.name})]},s.id))})}),(0,e.jsx)("div",{className:"mt-8 grid grid-cols-1 gap-3 sm:grid-cols-2",children:(0,e.jsx)(t.T,{s:l.menu.map(([s,o],c)=>(0,e.jsxs)(x.motion.div,{initial:{opacity:0,rotateX:-60},animate:{opacity:1,rotateX:0},transition:{duration:.55,delay:c*.06,ease:T},style:{transformPerspective:900},className:"flex items-center justify-between gap-3 rounded-2xl border border-(--dy-line) bg-(--dy-soft) p-4",children:[(0,e.jsxs)("div",{children:[(0,e.jsx)("p",{className:"dy-display text-2xl font-bold",children:(0,e.jsx)(t.T,{s})}),(0,e.jsx)("p",{className:"text-sm text-(--dy-mute) tabular-nums",children:(0,e.jsx)(t.T,{s:$(o+N[r][1],"$",2)})})]}),(0,e.jsx)("button",{onClick:()=>v(s,o+N[r][1]),className:"rounded-full bg-(--dy-fg) px-4 py-2 text-sm font-semibold text-(--dy-bg)",children:(0,e.jsx)(t.T,{s:"Add"})})]},`${(0,t.spell)(a,l.id,"tpl")}${(0,t.spell)(a,s,"tpl")}`))})})]})}),(0,e.jsx)("section",{id:"build",className:"mx-auto max-w-7xl scroll-mt-20 px-5 py-20 sm:px-8",children:(0,e.jsxs)("div",{className:`${(0,t.spell)(a,R,"tpl")} max-w-lg p-6 sm:p-8`,children:[(0,e.jsx)("p",{className:"font-mono text-xs tracking-[0.3em] text-(--dy-ac) uppercase",children:(0,e.jsx)(t.T,{s:"Build your own"})}),(0,e.jsx)("h2",{className:"dy-display mt-2 text-4xl font-bold",children:(0,e.jsx)(t.T,{s:"Watch the glass change."})}),(0,e.jsxs)("label",{className:"mt-6 block text-sm font-semibold",children:[(0,e.jsxs)("span",{className:"flex justify-between",children:[(0,e.jsx)(t.T,{s:"Shots "}),(0,e.jsx)("span",{className:"text-(--dy-mute)",children:(0,e.jsx)(t.T,{s:m})})]}),(0,e.jsx)("input",{type:"range",min:1,max:3,value:m,onChange:s=>M(+s.target.value),className:"mt-2 w-full accent-(--dy-ac)"})]}),(0,e.jsx)("p",{className:"mt-5 text-sm font-semibold",children:(0,e.jsx)(t.T,{s:"Milk"})}),(0,e.jsx)("div",{className:"mt-2 grid grid-cols-4 gap-2",children:(0,e.jsx)(t.T,{s:B.map(([s],o)=>(0,e.jsx)("button",{onClick:()=>h(o),className:`rounded-xl border py-2 text-sm font-semibold transition ${(0,t.spell)(a,d===o?"border-(--dy-ac) bg-(--dy-soft)":"border-(--dy-line)","tpl")}`,children:(0,e.jsx)(t.T,{s})},s))})}),(0,e.jsxs)("label",{className:"mt-5 block text-sm font-semibold",children:[(0,e.jsxs)("span",{className:"flex justify-between",children:[(0,e.jsx)(t.T,{s:"Sweetness "}),(0,e.jsx)("span",{className:"text-(--dy-mute)",children:(0,e.jsx)(t.T,{s:["none","light","medium","sweet"][u]})})]}),(0,e.jsx)("input",{type:"range",min:0,max:3,value:u,onChange:s=>_(+s.target.value),className:"mt-2 w-full accent-(--dy-ac)"})]}),(0,e.jsxs)("div",{className:"mt-6 rounded-2xl bg-(--dy-soft) p-4",children:[(0,e.jsx)("p",{className:"text-sm text-(--dy-mute)",children:(0,e.jsx)(t.T,{s:"Your drink"})}),(0,e.jsx)("p",{className:"dy-display text-2xl font-bold first-letter:uppercase",children:(0,e.jsx)(t.T,{s:C})}),(0,e.jsxs)("div",{className:"mt-3 flex items-center justify-between",children:[(0,e.jsx)(x.motion.span,{initial:{opacity:.4,y:-6},animate:{opacity:1,y:0},className:"dy-display text-3xl font-bold tabular-nums",children:(0,e.jsx)(t.T,{s:$(w,"$",2)})},w),(0,e.jsx)("button",{onClick:()=>v(C,w),className:"rounded-full bg-(--dy-fg) px-5 py-2.5 text-sm font-semibold text-(--dy-bg)",children:(0,e.jsx)(t.T,{s:"Add to order"})})]})]})]})}),(0,e.jsxs)("section",{id:"beans",className:"mx-auto max-w-7xl scroll-mt-20 px-5 py-16 sm:px-8",children:[(0,e.jsx)(x.motion.h2,{...G(),className:"dy-display text-5xl font-bold",children:(0,e.jsx)(t.T,{s:"This month's beans"})}),(0,e.jsx)("div",{className:"mt-8 grid grid-cols-1 gap-5 md:grid-cols-3",children:(0,e.jsx)(t.T,{s:_e.map(([s,o,c,[y,A]],ve)=>(0,e.jsx)(x.motion.div,{...G(ve*.07),children:(0,e.jsxs)(pe,{className:`${(0,t.spell)(a,R,"tpl")} h-full overflow-hidden`,children:[(0,e.jsx)("div",{className:"relative grid h-36 place-items-center",style:{background:(0,t.cv)(`radial-gradient(circle at 30% 30%, ${(0,t.spell)(a,A,"tpl")}, ${(0,t.spell)(a,y,"tpl")})`)},children:(0,e.jsx)(F,{className:"dy-pop size-12 text-white/90"})}),(0,e.jsxs)("div",{className:"p-5",children:[(0,e.jsx)("p",{className:"dy-display text-2xl font-bold",children:(0,e.jsx)(t.T,{s})}),(0,e.jsx)("p",{className:"text-sm text-(--dy-mute)",children:(0,e.jsx)(t.T,{s:o})}),(0,e.jsx)(t.T,{s:["Sweetness","Acidity","Body"].map((H,E)=>(0,e.jsxs)("div",{className:"mt-3",children:[(0,e.jsxs)("div",{className:"flex justify-between text-xs text-(--dy-faint)",children:[(0,e.jsx)("span",{children:(0,e.jsx)(t.T,{s:H})}),(0,e.jsx)("span",{children:(0,e.jsx)(t.T,{s:c[E]})})]}),(0,e.jsx)("div",{className:"mt-1 h-1.5 rounded-full bg-(--dy-soft)",children:(0,e.jsx)(x.motion.div,{className:"h-full rounded-full bg-(--dy-ac)",initial:{width:0},whileInView:{width:`${(0,t.spell)(a,c[E],"tpl")}%`},viewport:{once:!0},transition:{duration:.9,delay:E*.1,ease:T}})})]},H))})]})]})},s))})})]}),(0,e.jsx)("section",{id:"visit",className:"mx-auto max-w-7xl scroll-mt-20 px-5 pt-16 pb-24 sm:px-8",children:(0,e.jsxs)("div",{className:`${(0,t.spell)(a,R,"tpl")} p-6 sm:p-10`,children:[(0,e.jsx)("h2",{className:"dy-display text-5xl font-bold",children:(0,e.jsx)(t.T,{s:"Come by"})}),(0,e.jsx)("div",{className:"mt-8 grid grid-cols-1 gap-3 md:grid-cols-3",children:(0,e.jsx)(t.T,{s:ke.map(([s,o,c,y])=>{let A=i>=c&&i<y;return(0,e.jsxs)("div",{className:"rounded-2xl border border-(--dy-line) bg-(--dy-soft) p-5",children:[(0,e.jsxs)("p",{className:"flex items-center gap-2 font-semibold",children:[(0,e.jsx)(Y,{className:"size-4 text-(--dy-ac)"}),(0,e.jsx)(t.T,{s})]}),(0,e.jsxs)("p",{className:"mt-2 flex items-center gap-2 text-sm text-(--dy-mute)",children:[(0,e.jsx)(U,{className:"size-3.5"}),(0,e.jsx)(t.T,{s:o})]}),(0,e.jsx)("span",{className:`mt-3 inline-block rounded-full px-2.5 py-0.5 text-xs font-bold ${(0,t.spell)(a,A?"bg-(--dy-ac) text-(--dy-on)":"border border-(--dy-line) text-(--dy-faint)","tpl")}`,children:(0,e.jsx)(t.T,{s:A?"Open now":"Closed"})})]},s)})})})]})}),(0,e.jsx)(ee,{logo:L,links:["Wholesale","Subscriptions","Careers","Allergens"],note:xe,className:"border-t border-(--dy-line) bg-(--dy-glass) backdrop-blur-xl"})]}),(0,e.jsx)(t.T,{s:q})]})}var Ae=I;export{Ae as default};
