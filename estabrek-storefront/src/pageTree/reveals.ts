/**
 * How a page shows its new look when a shopper switches it (the look switcher, TreeSwitch.tsx): the theme
 * library's Dynamic sites' reveals (Themes/Templates/src/dynamic.jsx TRANSITIONS), each animating the old and the
 * new picture of the page that the browser keeps during a View Transition. The CSS that goes with them is the
 * page tree's (css.ts, html[data-pt-vt]). No libraries; a browser without View Transitions just changes the colours.
 */
export const REVEALS = [
  "fade", "ripple", "ink", "iris", "mist", "drop", "turn", "flip", "cube", "drip", "dither", "roller",
  "crt", "wiper", "slice", "flicker", "dive", "sweep", "doors", "tiles", "pluck", "none",
] as const;
export type Reveal = (typeof REVEALS)[number];

const OLD = "::view-transition-old(root)";
const NEW = "::view-transition-new(root)";
type Root = HTMLElement;
const W = () => window.innerWidth;
const H = () => window.innerHeight;
const both = (o: KeyframeAnimationOptions): KeyframeAnimationOptions => ({ fill: "both", ...o });

const easeIO2 = (p: number) => (p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2);
const easeIO3 = (k: number) => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2);

/** Each reveal: it animates the old and new pictures; (x, y) is where the shopper pressed. */
export const REVEAL_PLAYS: Record<Exclude<Reveal, "fade" | "none">, (root: Root, x: number, y: number) => void> = {
  /** A circle that grows from the press. */
  ripple(root, x, y) {
    const r = Math.hypot(Math.max(x, W() - x), Math.max(y, H() - y));
    root.animate({ clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${r}px at ${x}px ${y}px)`] }, both({ duration: 1100, easing: "cubic-bezier(0.7, 0, 0.25, 1)", pseudoElement: NEW }));
  },
  /** An ink blot spreads from the press, its edge wobbling as it soaks in. */
  ink(root, x, y) {
    const R = Math.hypot(Math.max(x, W() - x), Math.max(y, H() - y)) * 1.25, n = 56;
    const ph = Array.from({ length: 3 }, () => Math.random() * 6.3), frames: Keyframe[] = [];
    for (let f = 0; f <= 22; f++) {
      const k = f / 22, e = 1 - Math.pow(1 - k, 2.4), wob = 0.32 * (1 - e * 0.8), pts: string[] = [];
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2, nz = 0.5 * Math.sin(a * 3 + ph[0]) + 0.3 * Math.sin(a * 7 + ph[1] + k * 2) + 0.2 * Math.sin(a * 13 + ph[2]);
        const r = R * e * (1 + wob * nz);
        pts.push(`${(x + Math.cos(a) * r).toFixed(1)}px ${(y + Math.sin(a) * r).toFixed(1)}px`);
      }
      frames.push({ clipPath: `polygon(${pts.join(", ")})` });
    }
    root.animate(frames, both({ duration: 1300, easing: "linear", pseudoElement: NEW }));
  },
  /** A camera iris closes on the old page with turning blades and opens on the new one. */
  iris(root) {
    const R = Math.hypot(W(), H()) * 0.62, cx = W() / 2, cy = H() / 2, blades = 7;
    const poly = (r: number, rot: number) => `polygon(${Array.from({ length: blades }, (_, i) => { const a = rot + (i / blades) * Math.PI * 2; return `${(cx + Math.cos(a) * r).toFixed(1)}px ${(cy + Math.sin(a) * r).toFixed(1)}px`; }).join(", ")})`;
    const shut: Keyframe[] = [], open: Keyframe[] = [];
    for (let f = 0; f <= 14; f++) {
      const k = f / 14;
      shut.push({ clipPath: poly(R * (1 - k) * 1.15, k * 1.4) });
      open.push({ clipPath: poly(R * k * 1.15, 1.4 + k * 1.4) });
    }
    root.animate(shut, { duration: 520, easing: "cubic-bezier(0.6, 0, 0.9, 0.5)", pseudoElement: OLD, fill: "forwards" });
    root.animate(open, both({ duration: 620, delay: 560, easing: "cubic-bezier(0.1, 0.5, 0.3, 1)", pseudoElement: NEW }));
  },
  /** The old page dissolves into a blur and the new one condenses out of it. */
  mist(root) {
    root.animate({ opacity: [1, 0], filter: ["blur(0px)", "blur(30px)"], transform: ["scale(1)", "scale(1.06)"] }, { duration: 1000, easing: "cubic-bezier(0.4, 0, 0.2, 1)", pseudoElement: OLD, fill: "forwards" });
    root.animate({ opacity: [0, 1], filter: ["blur(30px)", "blur(0px)"], transform: ["scale(0.96)", "scale(1)"] }, both({ duration: 1300, delay: 120, easing: "cubic-bezier(0.2, 0.8, 0.2, 1)", pseudoElement: NEW }));
  },
  /** The old page falls away and the new one drops in from above and bounces. */
  drop(root) {
    root.animate([{ transform: "translateY(0) rotate(0deg)" }, { transform: "translateY(115vh) rotate(7deg)" }], { duration: 750, easing: "cubic-bezier(0.55, 0, 0.9, 0.45)", pseudoElement: OLD, fill: "forwards" });
    root.animate(
      [
        { transform: "translateY(-105vh)", easing: "cubic-bezier(0.5, 0, 0.9, 0.5)" },
        { transform: "translateY(0)", offset: 0.55, easing: "cubic-bezier(0.1, 0.6, 0.4, 1)" },
        { transform: "translateY(-6vh)", offset: 0.72, easing: "cubic-bezier(0.6, 0, 0.9, 0.4)" },
        { transform: "translateY(0)", offset: 0.86, easing: "cubic-bezier(0.1, 0.6, 0.4, 1)" },
        { transform: "translateY(-1.6vh)", offset: 0.93, easing: "ease-in" },
        { transform: "translateY(0)" },
      ],
      both({ duration: 1350, delay: 100, pseudoElement: NEW }),
    );
  },
  /** The page turns over like a page of a book, hinged at its side. */
  turn(root) {
    root.animate(
      [{ transform: "perspective(2400px) rotateY(0deg)", filter: "brightness(1)" }, { transform: "perspective(2400px) rotateY(-35deg)", filter: "brightness(0.92)", offset: 0.35 }, { transform: "perspective(2400px) rotateY(-93deg)", filter: "brightness(0.5)" }],
      { duration: 1150, easing: "cubic-bezier(0.5, 0.05, 0.35, 1)", pseudoElement: OLD, fill: "forwards" },
    );
    root.animate({ filter: ["brightness(0.55)", "brightness(1)"], transform: ["scale(0.985)", "scale(1)"] }, both({ duration: 1150, easing: "ease-out", pseudoElement: NEW }));
  },
  /** The whole page flips over like a card. */
  flip(root) {
    root.animate([{ transform: "perspective(1800px) rotateY(0deg) scale(1)" }, { transform: "perspective(1800px) rotateY(90deg) scale(0.86)" }], { duration: 430, easing: "cubic-bezier(0.55, 0, 0.9, 0.5)", pseudoElement: OLD, fill: "forwards" });
    root.animate([{ transform: "perspective(1800px) rotateY(-90deg) scale(0.86)" }, { transform: "perspective(1800px) rotateY(8deg) scale(0.99)", offset: 0.7 }, { transform: "perspective(1800px) rotateY(0deg) scale(1)" }], both({ duration: 620, delay: 430, easing: "cubic-bezier(0.1, 0.5, 0.3, 1)", pseudoElement: NEW }));
  },
  /** The page is one face of a cube that turns to the next face. */
  cube(root) {
    const o = `50% 50% -${Math.round(W() / 2)}px`;
    root.animate([{ transform: "perspective(2400px) rotateY(0deg)", transformOrigin: o, filter: "brightness(1)" }, { transform: "perspective(2400px) rotateY(90deg)", transformOrigin: o, filter: "brightness(0.45)" }], { duration: 950, easing: "cubic-bezier(0.65, 0, 0.35, 1)", pseudoElement: OLD, fill: "forwards" });
    root.animate([{ transform: "perspective(2400px) rotateY(-90deg)", transformOrigin: o, filter: "brightness(0.45)" }, { transform: "perspective(2400px) rotateY(0deg)", transformOrigin: o, filter: "brightness(1)" }], both({ duration: 950, easing: "cubic-bezier(0.65, 0, 0.35, 1)", pseudoElement: NEW }));
  },
  /** Fresh paint runs down from the top of the screen, drips first. */
  drip(root) {
    const w = W(), h = H(), cols = 22, cw = w / cols;
    const drips = Array.from({ length: cols }, () => ({ amp: Math.random() < 0.45 ? 0.12 + Math.random() * 0.32 : Math.random() * 0.03, wd: 0.18 + Math.random() * 0.22, lag: Math.random() * 0.05 }));
    const frames: Keyframe[] = [];
    for (let f = 0; f <= 24; f++) {
      const k = f / 24, grow = Math.min(1, k * 1.8);
      let d = `M0 0 L${w} 0`;
      for (let c = cols - 1; c >= 0; c--) {
        const { amp, wd, lag } = drips[c];
        const base = (-0.3 + k * 1.55 - lag) * h, tip = base + amp * grow * h, x0 = c * cw, x1 = x0 + cw, xm = x0 + cw / 2, hw = cw * wd;
        const pts = [[x1, base], [xm + hw, base + (tip - base) * 0.15], [xm + hw * 0.9, tip - hw * 0.6], [xm, tip], [xm - hw * 0.9, tip - hw * 0.6], [xm - hw, base + (tip - base) * 0.15], [x0, base]];
        for (const [px, py] of pts) d += ` L${px.toFixed(1)} ${Math.max(0, py).toFixed(1)}`;
      }
      frames.push({ clipPath: `path("${d} Z")` });
    }
    root.animate(frames, both({ duration: 1500, easing: "cubic-bezier(0.4, 0, 0.25, 1)", pseudoElement: NEW }));
  },
  /** The new page appears square by square, in a dither. */
  dither(root) {
    const cols = 30, rows = Math.max(8, Math.round((cols * H()) / W()));
    const order = Array.from({ length: cols * rows }, (_, i) => Math.random() * 0.75 + (Math.floor(i / cols) / rows) * 0.25);
    const frames: Keyframe[] = [];
    for (let f = 0; f <= 18; f++) {
      const k = f / 18;
      let rects = "";
      order.forEach((v, i) => { if (v <= k) rects += `<rect x="${i % cols}" y="${Math.floor(i / cols)}" width="1.04" height="1.04"/>`; });
      const url = `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${cols} ${rows}" preserveAspectRatio="none" shape-rendering="crispEdges">${rects}</svg>`)}")`;
      frames.push({ maskImage: url, WebkitMaskImage: url } as Keyframe);
    }
    root.animate(frames, both({ duration: 1000, easing: "linear", pseudoElement: NEW }));
  },
  /** A paint roller lays the new page down in strokes, down and up, with ragged ends. */
  roller(root) {
    const h = H(), n = 5, sw = W() / n, rag = Array.from({ length: n }, () => [Math.random(), Math.random(), Math.random()]);
    const frames: Keyframe[] = [];
    for (let f = 0; f <= 26; f++) {
      const k = f / 26;
      let d = "";
      for (let i = 0; i < n; i++) {
        const e = easeIO2(Math.min(1, Math.max(0, (k - i * 0.1) / 0.55)));
        const len = e * (h + 60), x0 = i * sw - 2, x1 = x0 + sw + 4, j = (r: number) => (r - 0.5) * 28 * (1 - e * 0.6);
        const [a, b, c] = rag[i];
        if (i % 2 === 0) d += `M${x0} -30 L${x1} -30 L${x1} ${len + j(a) - 30} L${(x0 + x1) / 2} ${len + j(b) - 30} L${x0} ${len + j(c) - 30} Z `;
        else d += `M${x0} ${h + 30} L${x1} ${h + 30} L${x1} ${h + 30 - len - j(a)} L${(x0 + x1) / 2} ${h + 30 - len - j(b)} L${x0} ${h + 30 - len - j(c)} Z `;
      }
      frames.push({ clipPath: `path("${d.trim()}")` });
    }
    root.animate(frames, both({ duration: 1500, easing: "linear", pseudoElement: NEW }));
  },
  /** An old TV: the picture collapses to a line and a dot, and the new one bursts back out. */
  crt(root) {
    root.animate(
      [{ transform: "scale(1, 1)", filter: "brightness(1)" }, { transform: "scale(1, 0.006)", filter: "brightness(3)", offset: 0.55 }, { transform: "scale(0, 0.006)", filter: "brightness(6)" }],
      { duration: 480, easing: "cubic-bezier(0.7, 0, 0.9, 0.6)", pseudoElement: OLD, fill: "forwards" },
    );
    root.animate(
      [{ transform: "scale(0, 0.006)", filter: "brightness(6)" }, { transform: "scale(1, 0.006)", filter: "brightness(3)", offset: 0.35 }, { transform: "scale(1, 1.04)", filter: "brightness(1.4)", offset: 0.8 }, { transform: "scale(1, 1)", filter: "brightness(1)" }],
      both({ duration: 620, delay: 520, easing: "cubic-bezier(0.2, 0.7, 0.3, 1)", pseudoElement: NEW }),
    );
  },
  /** A windscreen wiper sweeps the old page away from below the screen. */
  wiper(root) {
    const px = W() / 2, py = H() * 1.25, R = Math.hypot(W(), H()) * 1.4, n = 28, a0 = -Math.PI * 0.96, a1 = -Math.PI * 0.04, frames: Keyframe[] = [];
    for (let f = 0; f <= 22; f++) {
      const aEnd = a0 + (a1 - a0) * easeIO3(f / 22), pts = [`${px}px ${py}px`];
      for (let i = 0; i <= n; i++) { const a = a0 + ((aEnd - a0) * i) / n; pts.push(`${(px + Math.cos(a) * R).toFixed(1)}px ${(py + Math.sin(a) * R).toFixed(1)}px`); }
      frames.push({ clipPath: `polygon(${pts.join(", ")})` });
    }
    root.animate(frames, both({ duration: 1100, easing: "linear", pseudoElement: NEW }));
  },
  /** The new page slides in as slices, from alternate sides, like type being set. */
  slice(root) {
    const w = W(), n = 9, sh = H() / n, frames: Keyframe[] = [];
    for (let f = 0; f <= 24; f++) {
      const k = f / 24;
      let d = "";
      for (let i = 0; i < n; i++) {
        const p = Math.min(1, Math.max(0, (k - i * 0.045) / 0.6)), e = 1 - Math.pow(1 - p, 3), y0 = i * sh - 1, y1 = y0 + sh + 2, ww = e * w;
        const [x0, x1] = i % 2 ? [w - ww, w] : [0, ww];
        d += `M${x0.toFixed(1)} ${y0.toFixed(1)} L${x1.toFixed(1)} ${y0.toFixed(1)} L${x1.toFixed(1)} ${y1.toFixed(1)} L${x0.toFixed(1)} ${y1.toFixed(1)} Z `;
      }
      frames.push({ clipPath: `path("${d.trim()}")` });
    }
    root.animate(frames, both({ duration: 1000, easing: "linear", pseudoElement: NEW }));
  },
  /** The lights go out, and the new page flickers on like a tube light. */
  flicker(root) {
    root.animate({ opacity: [1, 0], filter: ["brightness(1)", "brightness(0.2)"] }, { duration: 260, easing: "ease-in", pseudoElement: OLD, fill: "forwards" });
    root.animate(
      [{ opacity: 0 }, { opacity: 0.85, offset: 0.08 }, { opacity: 0, offset: 0.14 }, { opacity: 0.55, offset: 0.22 }, { opacity: 0.05, offset: 0.27 }, { opacity: 1, offset: 0.38 }, { opacity: 0.7, offset: 0.46 }, { opacity: 1, offset: 0.55 }, { opacity: 1 }],
      both({ duration: 1100, delay: 320, easing: "steps(1, end)", pseudoElement: NEW }),
    );
  },
  /** The new page rises behind a rolling water line (or sinks, when the look before it was later in the list). */
  dive(root) {
    const w = W(), h = H(), up = root.dataset.ptDir === "up", n = 26, frames: Keyframe[] = [], ph = Math.random() * 6;
    for (let f = 0; f <= 24; f++) {
      const k = f / 24, e = easeIO3(k), amp = 46 * Math.sin(Math.PI * k) + 2;
      const base = up ? -60 + e * (h + 120) : h + 60 - e * (h + 120), edge: string[] = [];
      for (let i = 0; i <= n; i++) {
        const yy = base + amp * (0.6 * Math.sin(i * 0.55 + ph + k * 9) + 0.4 * Math.sin(i * 1.3 - k * 14));
        edge.push(`${((i / n) * w).toFixed(1)}px ${yy.toFixed(1)}px`);
      }
      frames.push({ clipPath: up ? `polygon(0px -80px, ${w}px -80px, ${edge.reverse().join(", ")})` : `polygon(${edge.join(", ")}, ${w}px ${h + 80}px, 0px ${h + 80}px)` });
    }
    root.animate(frames, both({ duration: 1250, easing: "linear", pseudoElement: NEW }));
    root.animate([{ transform: "translateY(0)", filter: "brightness(1)" }, { transform: `translateY(${up ? 7 : -7}%)`, filter: "brightness(0.6)" }], { duration: 1250, easing: "ease-in-out", pseudoElement: OLD, fill: "forwards" });
  },
  /** A clock hand sweeps once round from twelve, wiping the new page in. */
  sweep(root) {
    const cx = W() / 2, cy = H() / 2, R = Math.hypot(cx, cy) * 1.5, n = 40, frames: Keyframe[] = [];
    for (let f = 0; f <= 30; f++) {
      const th = easeIO2(f / 30) * Math.PI * 2, pts = [`${cx}px ${cy}px`];
      for (let i = 0; i <= n; i++) {
        const a = Math.min(th, (i / n) * Math.PI * 2) - Math.PI / 2;
        pts.push(`${(cx + Math.cos(a) * R).toFixed(1)}px ${(cy + Math.sin(a) * R).toFixed(1)}px`);
      }
      frames.push({ clipPath: `polygon(${pts.join(", ")})` });
    }
    root.animate(frames, both({ duration: 1050, easing: "linear", pseudoElement: NEW }));
  },
  /** The lock gives, then two doors slide apart from the middle onto the new page. */
  doors(root) {
    root.animate(
      [{ transform: "translateX(0) scale(1)", filter: "brightness(1)" }, { transform: "translateX(-5px) scale(1)", offset: 0.06 }, { transform: "translateX(5px) scale(1)", offset: 0.12 }, { transform: "translateX(0) scale(1)", offset: 0.18 }, { transform: "translateX(0) scale(0.94)", filter: "brightness(0.35)" }],
      { duration: 1100, easing: "ease-in-out", pseudoElement: OLD, fill: "forwards" },
    );
    root.animate([{ clipPath: "inset(0 50% 0 50%)" }, { clipPath: "inset(0 50% 0 50%)", offset: 0.2 }, { clipPath: "inset(0 0% 0 0%)" }], both({ duration: 1100, easing: "cubic-bezier(0.7, 0, 0.2, 1)", pseudoElement: NEW }));
  },
  /** Square tiles pop in along a diagonal wave until they cover the page. */
  tiles(root) {
    const w = W(), h = H(), cols = Math.max(4, Math.round(w / 128)), cw = w / cols, rows = Math.ceil(h / cw), frames: Keyframe[] = [];
    for (let f = 0; f <= 20; f++) {
      const k = f / 20;
      let d = "";
      for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
        const p = Math.min(1, Math.max(0, (k - ((i + j) / (cols + rows)) * 0.62) / 0.38)), e = 1 - Math.pow(1 - p, 3), hh = (cw / 2 + 1) * e, x = (i + 0.5) * cw, y = (j + 0.5) * cw;
        d += `M${(x - hh).toFixed(1)} ${(y - hh).toFixed(1)} L${(x + hh).toFixed(1)} ${(y - hh).toFixed(1)} L${(x + hh).toFixed(1)} ${(y + hh).toFixed(1)} L${(x - hh).toFixed(1)} ${(y + hh).toFixed(1)} Z `;
      }
      frames.push({ clipPath: `path("${d.trim()}")` });
    }
    root.animate(frames, both({ duration: 1000, easing: "linear", pseudoElement: NEW }));
  },
  /** The new page's edge crosses the screen as a plucked string, ringing less and less. */
  pluck(root) {
    const w = W(), h = H(), n = 30, frames: Keyframe[] = [];
    for (let f = 0; f <= 32; f++) {
      const k = f / 32, e = 1 - Math.pow(1 - k, 2.2), A = 130 * Math.pow(1 - k, 1.4) + 3, X = -A + e * (w + 2 * A), edge: string[] = [];
      for (let i = 0; i <= n; i++) {
        const t = i / n, xx = X + A * Math.sin(Math.PI * t) * Math.cos(k * 34) + A * 0.35 * Math.sin(Math.PI * 3 * t) * Math.cos(k * 71);
        edge.push(`${xx.toFixed(1)}px ${(t * h).toFixed(1)}px`);
      }
      frames.push({ clipPath: `polygon(-200px 0px, ${edge.join(", ")}, -200px ${h}px)` });
    }
    root.animate(frames, both({ duration: 1150, easing: "linear", pseudoElement: NEW }));
  },
};

type VtDocument = Document & { startViewTransition?: (update: () => void) => { ready: Promise<void>; finished: Promise<void> } };
let busy = false;

/**
 * Changes the page (`apply`) with a reveal from (x, y): the browser keeps a picture of the page as it was, applies
 * the change in one step, and the reveal plays between the two. Without View Transitions (or for whoever asked for
 * less motion, or during another reveal) the change just happens. `dir` says which way a dive goes.
 */
export function revealChange(reveal: Reveal, apply: () => void, x = W() / 2, y = H() / 2, dir: "up" | "down" = "down") {
  const doc = document as VtDocument;
  const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  if (reveal === "none" || busy || reduce || typeof doc.startViewTransition !== "function") {
    apply();
    return;
  }
  const root = document.documentElement;
  busy = true;
  root.dataset.ptVt = reveal;
  root.dataset.ptDir = dir;
  const done = () => { delete root.dataset.ptVt; delete root.dataset.ptDir; busy = false; };
  let vt: ReturnType<NonNullable<VtDocument["startViewTransition"]>>;
  try {
    vt = doc.startViewTransition(apply);
  } catch {
    done();
    apply();
    return;
  }
  if (reveal !== "fade") vt.ready.then(() => REVEAL_PLAYS[reveal](root, x, y)).catch(() => {});
  vt.finished.then(done, done);
}

/** The reveals' own CSS (html[data-pt-vt]): no plain cross-fade under a reveal, and a dark stage behind the 3D ones. */
export const REVEAL_CSS = [
  "html[data-pt-vt]:not([data-pt-vt=fade])::view-transition-old(root),html[data-pt-vt]:not([data-pt-vt=fade])::view-transition-new(root){animation:none;mix-blend-mode:normal}",
  "html[data-pt-vt=fade]::view-transition-old(root),html[data-pt-vt=fade]::view-transition-new(root){animation-duration:.7s}",
  "html[data-pt-vt=turn]::view-transition-old(root){z-index:2;transform-origin:0 50%;backface-visibility:hidden;box-shadow:30px 0 60px rgb(0 0 0/.35)}html[data-pt-vt=turn]::view-transition-new(root){z-index:1}",
  "html[data-pt-vt=dither]::view-transition-new(root){mask-size:100% 100%;mask-repeat:no-repeat;-webkit-mask-size:100% 100%;-webkit-mask-repeat:no-repeat}",
  "html:is([data-pt-vt=iris],[data-pt-vt=crt],[data-pt-vt=flip],[data-pt-vt=cube],[data-pt-vt=flicker],[data-pt-vt=doors],[data-pt-vt=dive])::view-transition{background:#050505}",
].join("");
