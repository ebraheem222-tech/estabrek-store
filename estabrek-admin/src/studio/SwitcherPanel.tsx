/**
 * The page's look switcher (the shop draws it: pageTree/TreeSwitch.tsx, switcher.ts): the theme library's Dynamic
 * sites' trick for any page. 2–4 looks in a small dock; a shopper's press re-paints the whole page in that look with
 * a reveal (a circle from the press, ink, a camera iris, a cube, a page turning… pageTree/reveals.ts). A look is
 * three colours (ground, words, accent) or the store's own. Starts from a ready set, then every part is the owner's.
 */
import { useEffect, useRef, useState } from "react";
import type { PageDraftOp, PageTreeNode } from "../api/pages.api";
import type { Lang } from "../lib/lang";
import { say } from "./say";

type Ops = (label: string, ops: PageDraftOp[]) => void;
type Words = Partial<Record<Lang, string>>;
export type SwitchLookSpec = { name?: Words; bg?: string; text?: string; accent?: string; font?: string };
/** A family of the fonts library, as the picker lists it. */
export type LookFont = { slug: string; name: string };
export type PageSwitcherSpec = { looks: SwitchLookSpec[]; reveal?: string; place?: "side" | "bottom" | "top"; tour?: boolean; keys?: boolean; label?: Words };

/** The reveals, in the order the panel shows them (the shop's REVEALS), each with its name and a mark. */
export const REVEAL_CHOICES: Array<[string, string, string]> = [
  ["ripple", "◉", "دائرة من الكبسة|A circle from the press|עיגול מהלחיצה"],
  ["ink", "✺", "بقعة حبر|An ink blot|כתם דיו"],
  ["iris", "✲", "عدسة كاميرا|A camera iris|צמצם מצלמה"],
  ["mist", "≋", "ضباب|Mist|ערפל"],
  ["fade", "◐", "تلاشي ناعم|A soft fade|דהייה רכה"],
  ["drop", "⤓", "بتوقع وبتنط|Drops and bounces|נופל וקופץ"],
  ["turn", "📖", "صفحة كتاب|A book's page|דף בספר"],
  ["flip", "⇋", "بتنقلب متل كرت|Flips like a card|מתהפך כמו כרטיס"],
  ["cube", "◫", "مكعّب بيلف|A turning cube|קובייה מסתובבת"],
  ["drip", "💧", "دهان بيسيل|Dripping paint|צבע נוטף"],
  ["dither", "▦", "مربعات صغيرة|Tiny squares|ריבועים קטנים"],
  ["roller", "▥", "رولة دهان|A paint roller|רולר צבע"],
  ["crt", "📺", "تلفزيون قديم|An old TV|טלוויזיה ישנה"],
  ["wiper", "◜", "مسّاحة|A wiper|מגב"],
  ["slice", "☰", "شرائح|Slices|פרוסות"],
  ["flicker", "💡", "ضو بيرجف|A flickering light|אור מהבהב"],
  ["dive", "🌊", "خط الماي|A water line|קו מים"],
  ["sweep", "🕐", "عقرب ساعة|A clock hand|מחוג שעון"],
  ["doors", "🚪", "أبواب بتنفتح|Doors opening|דלתות נפתחות"],
  ["tiles", "▩", "بلاط|Tiles|אריחים"],
  ["pluck", "〰", "وتر|A plucked string|מיתר"],
  ["none", "•", "فوراً بلا حركة|At once, no motion|מיד, בלי תנועה"],
];
export const REVEAL_IDS = REVEAL_CHOICES.map(([k]) => k);

const w = (t: string): Words => { const [ar, en, he] = t.split("|"); return { ar, en, he: he ?? en }; };
const look = (name: string, bg?: string, text?: string, accent?: string): SwitchLookSpec => ({ name: w(name), ...(bg && text && accent ? { bg, text, accent } : {}) });

/** Ready sets to start from: each the owner's to change. */
export const SWITCHER_PRESETS: Array<{ id: string; name: string; spec: PageSwitcherSpec }> = [
  { id: "day-night", name: "نهار وليل|Day and night|יום ולילה", spec: { reveal: "ripple", label: w("الوقت|Time|זמן"), looks: [look("نهار|Day|יום"), look("ليل|Night|לילה", "#0b1020", "#e8ecf8", "#8ab4ff")] } },
  { id: "seasons", name: "أربع فصول|Four seasons|ארבע עונות", spec: { reveal: "ink", label: w("الفصل|Season|עונה"), looks: [look("ربيع|Spring|אביב", "#fdf6f9", "#3b2530", "#e46a9a"), look("صيف|Summer|קיץ", "#fff8e7", "#3a2a12", "#e0900a"), look("خريف|Autumn|סתיו", "#2a1710", "#f6e7d8", "#e07a3f"), look("شتا|Winter|חורף", "#0e1726", "#e6eef8", "#7fc8ff")] } },
  { id: "moods", name: "ألوان المتجر ومزاجين|The store's colours and two moods|צבעי החנות ושני מצבי רוח", spec: { reveal: "iris", label: w("المزاج|Mood|מצב רוח"), looks: [look("متجري|My store|החנות שלי"), look("هادي|Calm|רגוע", "#f1f6f2", "#1f3a2e", "#4f9a7a"), look("جريء|Bold|נועז", "#111111", "#ffffff", "#ff3d6e")] } },
  { id: "colourways", name: "ألوان المنتج|A product's colourways|צבעי המוצר", spec: { reveal: "cube", label: w("اللون|Colour|צבע"), looks: [look("رملي|Sand|חול", "#f4efe6", "#2b2622", "#b8865a"), look("حبر|Ink|דיו", "#121418", "#eef0f4", "#5b8cff"), look("مريمية|Sage|מרווה", "#eef2ec", "#24302a", "#5f8a62")] } },
];

const HEX = /^#[0-9a-f]{6}$/i;
/** The page's switcher, or null when it has none. */
export function switcherOfPage(root: PageTreeNode): PageSwitcherSpec | null {
  const s = root.props?.switcher as PageSwitcherSpec | undefined;
  return s && typeof s === "object" && Array.isArray(s.looks) && s.looks.length >= 2 ? s : null;
}
export const switcherOp = (root: PageTreeNode, switcher: PageSwitcherSpec | null): PageDraftOp => ({ op: "setProps", nodeId: root.id, props: { switcher } });
/** A look is the store's own when it has no colours of its own. */
const ownColours = (l: SwitchLookSpec) => !(l.bg && l.text && l.accent && HEX.test(l.bg) && HEX.test(l.text) && HEX.test(l.accent));

export function PageSwitcherPanel({ root, lang, busy, onOps, fonts, onPreview }: {
  root: PageTreeNode;
  lang: Lang;
  busy: boolean;
  onOps: Ops;
  /** The fonts library (a look's headings' font); none: no font choice. */
  fonts?: LookFont[];
  /** Shows a look on the editor's page (to see it, and to edit what shows in it alone). */
  onPreview?: (index: number) => void;
}) {
  const sw = switcherOfPage(root);
  const [shown, setShown] = useState(0);
  const save = (next: PageSwitcherSpec | null, label = say("مبدّل الشكل|Look switcher|מחליף מראה")) => onOps(label, [switcherOp(root, next)]);
  const setLook = (i: number, patch: Partial<SwitchLookSpec> | null) => {
    if (!sw) return;
    // The store's own colours: the look keeps only its name and font.
    const looks = sw.looks.map((l, k) => (k !== i ? l : patch === null ? { ...(l.name ? { name: l.name } : {}), ...(l.font ? { font: l.font } : {}) } : { ...l, ...patch }));
    save({ ...sw, looks });
  };
  const nameOf = (l: SwitchLookSpec) => l.name?.[lang] ?? "";
  return (
    <div className="space-y-2.5 rounded-xl border border-white/8 p-3" data-testid="studio-page-switcher">
      <div className="text-xs text-white/75">
        <span className="flex items-center gap-1.5"><span aria-hidden="true">◐</span>{say("مبدّل الشكل للصفحة|The page's look switcher|מחליף המראה של הדף")}</span>
        <span className="block text-[10px] text-white/40">{say("لوحة صغيرة فيها 2–4 أشكال. الزبون بيكبس وبتتلوّن الصفحة كلها بحركة حلوة (دائرة، حبر، عدسة، مكعّب…). الأرقام 1–4 كمان.|A small dock of 2–4 looks. A shopper presses one and the whole page re-paints with a reveal (a circle, ink, an iris, a cube…). Keys 1–4 too.|לוח קטן עם 2–4 מראות. לוחצים והדף כולו נצבע מחדש עם אנימציה (עיגול, דיו, צמצם, קובייה…). גם מקשים 1–4.")}</span>
      </div>

      {!sw ? (
        <div className="grid grid-cols-2 gap-1.5" role="group" aria-label={say("ابدأ من|Start from|התחילו מ")}>
          {SWITCHER_PRESETS.map((p) => (
            <button key={p.id} type="button" disabled={busy} onClick={() => save(p.spec)} data-switch-preset={p.id} className="rounded-lg bg-white/5 p-2 text-start text-[11px] text-white/80 hover:bg-white/10 disabled:opacity-40">
              <span className="mb-1.5 flex gap-1" aria-hidden="true">
                {p.spec.looks.map((l, k) => <span key={k} className="size-4 rounded-full ring-1 ring-white/20" style={{ background: ownColours(l) ? "linear-gradient(135deg,#fff 0 50%,#c86b98 50%)" : `linear-gradient(135deg,${l.bg} 0 50%,${l.accent} 50%)` }} />)}
              </span>
              {say(p.name)}
            </button>
          ))}
        </div>
      ) : (
        <>
          <div className="space-y-1.5" data-testid="studio-switch-looks">
            {sw.looks.map((l, i) => {
              const own = ownColours(l);
              return (
                <div key={i} className="space-y-1.5 rounded-lg bg-white/[0.04] p-2" data-switch-look={i}>
                  <div className="flex items-center gap-1.5">
                    <span className="grid size-5 shrink-0 place-items-center rounded bg-white/10 text-[10px] text-white/60" title={say("رقمه على الكيبورد|Its key|המקש שלו")}>{i + 1}</span>
                    <input
                      type="text" maxLength={24} disabled={busy} defaultValue={nameOf(l)} key={`${i}:${lang}:${nameOf(l)}`}
                      onBlur={(e) => { const v = e.target.value.trim(); if (v !== nameOf(l)) setLook(i, { name: { ...(l.name ?? {}), [lang]: v || undefined } }); }}
                      aria-label={say("اسم الشكل|The look's name|שם המראה")}
                      className="min-w-0 flex-1 rounded-md border border-white/10 bg-surface-925 px-2 py-1 text-xs text-white"
                    />
                    {sw.looks.length > 2 ? (
                      <button type="button" disabled={busy} onClick={() => save({ ...sw, looks: sw.looks.filter((_, k) => k !== i) })} className="grid size-6 place-items-center rounded-md text-white/50 hover:bg-white/10 hover:text-white" aria-label={say("شيل هالشكل|Remove this look|הסרת המראה")}>✕</button>
                    ) : null}
                  </div>
                  <label className="flex items-center gap-1.5 text-[11px] text-white/60">
                    <input type="checkbox" disabled={busy} checked={own} onChange={(e) => setLook(i, e.target.checked ? null : { bg: "#ffffff", text: "#1f1f24", accent: "#7d2448" })} />
                    {say("ألوان المتجر نفسها|The store's own colours|הצבעים של החנות")}
                  </label>
                  {!own ? (
                    <div className="grid grid-cols-3 gap-1">
                      {([["bg", "الأرضية|Ground|רקע"], ["text", "الكلام|Words|מילים"], ["accent", "اللون البارز|Accent|הדגשה"]] as const).map(([k, label]) => (
                        <label key={k} className="flex flex-col items-center gap-1 rounded-md bg-white/[0.04] p-1 text-[10px] text-white/55">
                          <ColourBox value={l[k] ?? "#000000"} busy={busy} onSave={(v) => setLook(i, { [k]: v })} testId={k} />
                          {say(label)}
                        </label>
                      ))}
                    </div>
                  ) : null}
                  {fonts?.length ? (
                    <label className="flex items-center gap-1.5 text-[11px] text-white/60">
                      <span className="shrink-0">{say("خط العناوين|Headings' font|גופן הכותרות")}</span>
                      <select
                        disabled={busy} value={l.font ?? ""} data-switch-font={i}
                        onChange={(e) => setLook(i, { font: e.target.value || undefined })}
                        className="min-w-0 flex-1 rounded-md border border-white/10 bg-surface-925 px-1.5 py-1 text-xs text-white"
                      >
                        <option value="">{say("خط المتجر|The store's font|הגופן של החנות")}</option>
                        {fonts.map((f) => <option key={f.slug} value={f.slug}>{f.name}</option>)}
                      </select>
                    </label>
                  ) : null}
                </div>
              );
            })}
            {sw.looks.length < 4 ? (
              <button type="button" disabled={busy} onClick={() => save({ ...sw, looks: [...sw.looks, look(`شكل ${sw.looks.length + 1}|Look ${sw.looks.length + 1}|מראה ${sw.looks.length + 1}`, "#f6f1ea", "#2a2420", "#c2410c")] })} className="w-full rounded-lg border border-dashed border-white/15 py-1.5 text-[11px] text-white/65 hover:bg-white/5" data-testid="studio-switch-add">
                + {say("شكل كمان|Another look|מראה נוסף")}
              </button>
            ) : null}
          </div>

          {onPreview ? (
            <div className="space-y-1" data-testid="studio-switch-preview">
              <div className="text-[11px] text-white/60">{say("فرجيني بالمحرر|Show on the editor's page|הצג בעורך")}</div>
              <div className="flex flex-wrap gap-1">
                {sw.looks.map((l, i) => (
                  <button key={i} type="button" aria-pressed={shown === i} data-switch-show={i} onClick={() => { setShown(i); onPreview(i); }} className={`rounded-full px-2.5 py-1 text-[11px] ${shown === i ? "bg-accent-500/30 text-white ring-1 ring-accent-400" : "bg-white/5 text-white/70 hover:bg-white/10"}`}>
                    {i + 1}. {nameOf(l) || say("شكل|Look|מראה")}
                  </button>
                ))}
              </div>
              <span className="block text-[10px] text-white/35">{say("بالمحرر الشكل بيتغيّر بلا حركة. العنصر اللي بيبيّن بأشكال معيّنة بس بتختاريه من إعداداته (بيبيّن بأي شكل).|On the editor's page the look changes without its reveal. An element shown in some looks only is set in its own settings (Shows in which looks).|בעורך המראה מתחלף בלי אנימציה. רכיב שמופיע רק בחלק מהמראות נקבע בהגדרות שלו.")}</span>
            </div>
          ) : null}

          <div className="space-y-1">
            <div className="text-[11px] text-white/60">{say("الحركة لما يتغيّر الشكل|How the new look shows|איך המראה החדש מופיע")}</div>
            <div className="grid grid-cols-3 gap-1" role="group" aria-label={say("الحركة|The reveal|האנימציה")} data-testid="studio-switch-reveals">
              {REVEAL_CHOICES.map(([k, mark, name]) => {
                const on = (sw.reveal ?? "ripple") === k;
                return (
                  <button key={k} type="button" disabled={busy} aria-pressed={on} data-reveal={k} onClick={() => save({ ...sw, reveal: k })} className={`flex items-center gap-1 rounded-md px-1.5 py-1 text-start text-[10px] ${on ? "bg-accent-500/30 text-white ring-1 ring-accent-400" : "bg-white/5 text-white/70 hover:bg-white/10"} disabled:opacity-40`}>
                    <span aria-hidden="true">{mark}</span><span className="min-w-0 truncate">{say(name)}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-1">
            <div className="text-[11px] text-white/60">{say("وين اللوحة|Where the dock sits|איפה הלוח")}</div>
            <div className="grid grid-cols-3 gap-1" role="group" aria-label={say("وين اللوحة|Where the dock sits|איפה הלוח")}>
              {([["side", "عالجنب|At the side|בצד"], ["bottom", "تحت|At the bottom|למטה"], ["top", "فوق|At the top|למעלה"]] as const).map(([k, name]) => (
                <button key={k} type="button" disabled={busy} aria-pressed={(sw.place ?? "side") === k} data-switch-place={k} onClick={() => save({ ...sw, place: k })} className={`rounded-md py-1 text-[11px] ${(sw.place ?? "side") === k ? "bg-accent-500/30 text-white ring-1 ring-accent-400" : "bg-white/5 text-white/70 hover:bg-white/10"}`}>{say(name)}</button>
              ))}
            </div>
          </div>

          <label className="flex items-center gap-1.5 text-[11px] text-white/60">
            <span className="shrink-0">{say("كلمة اللوحة|The dock's word|מילת הלוח")}</span>
            <input
              type="text" maxLength={24} disabled={busy} defaultValue={sw.label?.[lang] ?? ""} key={`label:${lang}:${sw.label?.[lang] ?? ""}`}
              onBlur={(e) => { const v = e.target.value.trim(); if (v !== (sw.label?.[lang] ?? "")) save({ ...sw, label: { ...(sw.label ?? {}), [lang]: v || undefined } }); }}
              placeholder={say("مثلاً: الفصل، المزاج|e.g. Season, Mood|למשל: עונה")}
              className="min-w-0 flex-1 rounded-md border border-white/10 bg-surface-925 px-2 py-1 text-xs text-white placeholder:text-white/30"
            />
          </label>
          <div className="flex flex-wrap gap-3 text-[11px] text-white/65">
            <label className="flex items-center gap-1.5"><input type="checkbox" disabled={busy} checked={sw.tour !== false} onChange={(e) => save({ ...sw, tour: e.target.checked ? undefined : false })} />{say("زر ▶ بيلف عليهم|A ▶ button that tours them|כפתור ▶ שעובר ביניהם")}</label>
            <label className="flex items-center gap-1.5"><input type="checkbox" disabled={busy} checked={sw.keys !== false} onChange={(e) => save({ ...sw, keys: e.target.checked ? undefined : false })} />{say("الأرقام 1–4|Keys 1–4|מקשים 1–4")}</label>
          </div>
          <button type="button" disabled={busy} onClick={() => save(null, say("شيل مبدّل الشكل|Remove the look switcher|הסרת מחליף המראה"))} className="w-full rounded-lg bg-white/5 py-1.5 text-[11px] text-white/60 hover:bg-red-500/15 hover:text-red-200" data-testid="studio-switch-remove">
            {say("شيل مبدّل الشكل|Remove the look switcher|הסרת מחליף המראה")}
          </button>
        </>
      )}
    </div>
  );
}

/** A colour box that saves once the owner stops dragging (not on every step of the picker). */
function ColourBox({ value, busy, onSave, testId }: { value: string; busy: boolean; onSave: (v: string) => void; testId: string }) {
  const [v, setV] = useState(value);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => setV(value), [value]);
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);
  return (
    <input
      type="color" disabled={busy} value={v} data-switch-colour={testId}
      onChange={(e) => {
        const next = e.target.value;
        setV(next);
        if (timer.current) clearTimeout(timer.current);
        timer.current = setTimeout(() => { if (next !== value) onSave(next); }, 350);
      }}
      className="h-6 w-full cursor-pointer rounded border-0 bg-transparent"
    />
  );
}

/**
 * Which of the page's looks an element shows in (props.onLooks; the shop hides it in the others: css.ts). So each look
 * can have its own headline, picture or section, as the theme library's Dynamic sites do. Only on a page with a look
 * switcher; every look ticked = always shown.
 */
export function ElementLooksPanel({ node, root, lang, busy, onOps, onPreview }: { node: PageTreeNode; root: PageTreeNode; lang: Lang; busy: boolean; onOps: Ops; onPreview?: (index: number) => void }) {
  const sw = switcherOfPage(root);
  if (!sw) return null;
  const n = sw.looks.length;
  const raw = Array.isArray(node.props?.onLooks) ? (node.props.onLooks as unknown[]) : [];
  const on = raw.filter((k): k is number => Number.isInteger(k) && (k as number) >= 0 && (k as number) < n);
  const all = !on.length;
  const save = (next: number[]) => {
    const list = [...new Set(next)].filter((k) => k < n).sort((a, b) => a - b);
    const props = { ...node.props, onLooks: list.length && list.length < n ? list : undefined };
    onOps(say("بيبيّن بأي شكل|Shows in which looks|מופיע באילו מראות"), [{ op: "setProps", nodeId: node.id, props }]);
    // Seen on the editor's page in a look it shows in.
    if (list.length && list.length < n) onPreview?.(list[0]);
  };
  return (
    <div className="space-y-1.5 rounded-xl border border-white/8 p-3 text-xs" data-testid="studio-element-looks">
      <div className="text-white/75">
        {say("بيبيّن بأي شكل من أشكال الصفحة|Shows in which of the page's looks|מופיע באילו ממראות הדף")}
        <span className="block text-[10px] text-white/40">{say("مثلاً عنوان للربيع وعنوان للصيف: كل واحد بشكله، وبيتبدّلوا لما الزبون يغيّر الشكل.|For example a headline for spring and another for summer: each in its look, swapped when the shopper changes the look.|למשל כותרת לאביב וכותרת לקיץ: כל אחת במראה שלה.")}</span>
      </div>
      <div className="flex flex-wrap gap-1" role="group" aria-label={say("الأشكال|The looks|המראות")}>
        <button type="button" disabled={busy} aria-pressed={all} onClick={() => save([])} className={`rounded-full px-2.5 py-1 text-[11px] ${all ? "bg-accent-500/30 text-white ring-1 ring-accent-400" : "bg-white/5 text-white/70 hover:bg-white/10"}`} data-element-look="all">
          {say("كل الأشكال|Every look|כל המראות")}
        </button>
        {sw.looks.map((l, k) => {
          const ticked = !all && on.includes(k);
          return (
            <button key={k} type="button" disabled={busy} aria-pressed={ticked} onClick={() => save(ticked ? on.filter((x) => x !== k) : [...on, k])} className={`rounded-full px-2.5 py-1 text-[11px] ${ticked ? "bg-accent-500/30 text-white ring-1 ring-accent-400" : "bg-white/5 text-white/70 hover:bg-white/10"}`} data-element-look={k}>
              {k + 1}. {l.name?.[lang] || say("شكل|Look|מראה")}
            </button>
          );
        })}
      </div>
    </div>
  );
}
