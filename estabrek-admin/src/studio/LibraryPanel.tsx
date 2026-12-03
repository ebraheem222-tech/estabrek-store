/**
 * The owner's theme library in the editor (docs/themes-library-plan.ar.md): its pieces in the Add panel ("من
 * المكتبة"), and a piece's panel — the store's name for the piece's made-up one, the piece's words in the owner's
 * (each text as the library wrote it, in the language being edited), and its colours (a whole colour family from one
 * colour, or the store theme's accent; or one colour as the library wrote it), and where a part of it picked on the
 * page leads when pressed (its buttons lead nowhere as the library made them). The shop draws it (LibBlock.tsx).
 */
import { useEffect, useMemo, useRef, useState } from "react";
import type { PageDraftOp, PageTreeNode } from "../api/pages.api";
import type { Lang } from "../lib/lang";
import { LIB_KIND_NAME, LIB_LINKS_LIMIT, libDetails, libItemOf, libLinkPart, libLinksOf, libName, tidyLibLink, withLibLink, withLibWord, type LibDetails } from "./library";
import { Field } from "./StudioPanels";
import { Range } from "./LookPanels";
import { say } from "./say";

type Ops = (label: string, ops: PageDraftOp[]) => void;
type Local = Partial<Record<Lang, string>>;

const FAMILY_NAME: Record<string, string> = {
  slate: "رمادي مزرق|Slate|אפור כחלחל", gray: "رمادي|Gray|אפור", zinc: "رمادي معدني|Zinc|אבץ", neutral: "محايد|Neutral|ניטרלי",
  stone: "حجري|Stone|אבן", red: "أحمر|Red|אדום", orange: "برتقالي|Orange|כתום", amber: "كهرماني|Amber|ענבר", yellow: "أصفر|Yellow|צהוב",
  lime: "ليموني|Lime|ליים", green: "أخضر|Green|ירוק", emerald: "زمردي|Emerald|ברקת", teal: "تركوازي غامق|Teal|כחול-ירקרק",
  cyan: "سماوي|Cyan|טורקיז", sky: "أزرق سماوي|Sky|תכלת", blue: "أزرق|Blue|כחול", indigo: "نيلي|Indigo|אינדיגו",
  violet: "بنفسجي|Violet|סגול", purple: "أرجواني|Purple|ארגמן", fuchsia: "فوشيا|Fuchsia|פוקסיה", pink: "زهري|Pink|ורוד", rose: "وردي|Rose|ורד",
};
/** Tailwind's own 500 of each family: what a family looks like before the owner changes it. */
const FAMILY_500: Record<string, string> = {
  slate: "#64748b", gray: "#6b7280", zinc: "#71717a", neutral: "#737373", stone: "#78716c", red: "#ef4444", orange: "#f97316", amber: "#f59e0b",
  yellow: "#eab308", lime: "#84cc16", green: "#22c55e", emerald: "#10b981", teal: "#14b8a6", cyan: "#06b6d4", sky: "#0ea5e9", blue: "#3b82f6",
  indigo: "#6366f1", violet: "#8b5cf6", purple: "#a855f7", fuchsia: "#d946ef", pink: "#ec4899", rose: "#f43f5e",
};

const HEX6 = /^#[0-9a-f]{6}$/i;
const box = "space-y-3 rounded-xl border border-white/8 p-3";
const small = "rounded-lg bg-white/6 px-2 py-1 text-[11px] text-white/75 hover:bg-white/10 disabled:opacity-40";
const rec = (v: unknown): Record<string, unknown> => (v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {});
const inLang = (v: unknown, lang: Lang) => (typeof v === "string" ? v : typeof rec(v)[lang] === "string" ? String(rec(v)[lang]) : "");
const withLang = (v: unknown, lang: Lang, text: string): Local | undefined => {
  const out = { ...(rec(v) as Local) };
  if (text.trim()) out[lang] = text;
  else delete out[lang];
  return Object.keys(out).length ? out : undefined;
};

/** A colour that is kept when its picker closes (not on every move inside it). */
function Swatch({ value, was, busy, label, onPick, testId, data }: { value: string; was: string; busy: boolean; label: string; onPick: (v: string) => void; testId: string; data: Record<string, string> }) {
  const input = useRef<HTMLInputElement>(null);
  const [hex, setHex] = useState(value);
  useEffect(() => setHex(value), [value]);
  const latest = useRef({ value, onPick });
  latest.current = { value, onPick };
  useEffect(() => {
    const el = input.current;
    if (!el) return;
    const done = () => { if (el.value.toLowerCase() !== latest.current.value.toLowerCase()) latest.current.onPick(el.value.toLowerCase()); };
    el.addEventListener("change", done);
    return () => el.removeEventListener("change", done);
  }, []);
  const changed = value.toLowerCase() !== was.toLowerCase();
  return (
    <label className={`relative block h-8 w-8 shrink-0 cursor-pointer overflow-hidden rounded-lg border ${changed ? "border-accent-400" : "border-white/12"}`} title={label} style={{ background: hex }}>
      <input ref={input} type="color" className="absolute inset-0 h-full w-full cursor-pointer opacity-0" aria-label={label} disabled={busy} value={hex} onChange={(e) => setHex(e.target.value)} data-testid={testId} {...Object.fromEntries(Object.entries(data).map(([k, v]) => [`data-${k}`, v]))} />
      {changed ? <span className="pointer-events-none absolute bottom-0 inset-e-0 h-2.5 w-2.5 rounded-tl" style={{ background: was }} aria-hidden="true" /> : null}
    </label>
  );
}

const SHOWN = 40;

/** The shop's own pages, a press away for a part's link. */
const QUICK_LINKS: ReadonlyArray<readonly [string, string]> = [
  ["/", "الرئيسية|Home|בית"], ["/shop", "المتجر|Shop|חנות"], ["/cart", "السلة|Cart|עגלה"], ["/about", "عن المتجر|About|אודות"], ["/contact", "تواصل|Contact|צור קשר"],
];

/**
 * A part of the piece picked on the page (a text, a button, a canvas): the words it shows or draws, offered first,
 * so a click on them is one step from changing them (before: a canvas was only a "box"). And its place among the
 * piece's own elements (`path`: "~div.1.main.1.a.2"), by which the piece keeps where it leads.
 */
export type LibPart = { words: ReadonlyArray<{ src: string; shown: string }>; drawing?: "canvas" | "svg"; path?: string };

export function LibraryPanel({ node, lang, busy, onOps, part }: { node: PageTreeNode; lang: Lang; busy: boolean; onOps: Ops; part?: LibPart }) {
  const p = rec(node.props);
  const item = libItemOf(p.item);
  const [q, setQ] = useState("");
  const [all, setAll] = useState(false);
  const own = rec(p.words);
  // Its words and colours: a small file of its own, fetched when its panel opens.
  const [details, setDetails] = useState<LibDetails | null>(null);
  useEffect(() => {
    let live = true;
    setDetails(null);
    if (item) void libDetails(item.id).then((d) => live && setDetails(d ?? { words: [], families: [], hexes: [] }));
    return () => { live = false; };
  }, [item?.id]);
  const words = useMemo(() => (details?.words ?? []).filter((w) => w.length <= 400), [details]);
  // Where the part picked leads: kept on the button or the link that holds it (its words picked: the whole button leads).
  const linkAt = part?.path?.startsWith("~") ? libLinkPart(part.path) : null;
  const [linkNote, setLinkNote] = useState<"bad" | "full" | null>(null);
  useEffect(() => setLinkNote(null), [linkAt]);
  if (!item) return <p className="text-[11px] text-amber-200/80">{say("هالقطعة مش موجودة بالمكتبة.|This piece isn't in the library.|הפריט הזה לא נמצא בספרייה.")}</p>;

  const setProps = (patch: Record<string, unknown>, label = say("تعديل قطعة المكتبة|Edit the library piece|עריכת פריט הספרייה")) =>
    onOps(label, [{ op: "setProps", nodeId: node.id, props: { ...p, ...patch } }]);
  const setWord = (from: string, text: string) =>
    onOps(say("كلام قطعة المكتبة|The library piece's words|המילים של פריט הספרייה"), [{ op: "setProps", nodeId: node.id, props: withLibWord(p, from, lang, text) }]);
  const find = q.trim().toLowerCase();
  const found = find ? words.filter((w) => w.toLowerCase().includes(find) || inLang(own[w], lang).toLowerCase().includes(find)) : words;
  // What the owner already changed comes first.
  const ordered = [...found.filter((w) => inLang(own[w], lang)), ...found.filter((w) => !inLang(own[w], lang))];
  const mine = ordered.filter((w) => inLang(own[w], lang));
  const shown = find ? ordered.slice(0, all ? ordered.length : SHOWN) : all ? ordered : mine;

  const families = rec(p.families);
  const colours = rec(p.colours);
  const setFamily = (family: string, to: string | null) => {
    const next = { ...families };
    if (to) next[family] = to;
    else delete next[family];
    setProps({ families: Object.keys(next).length ? next : undefined }, say("ألوان قطعة المكتبة|The library piece's colours|הצבעים של פריט הספרייה"));
  };
  const setColour = (hex: string, to: string | null) => {
    const next = { ...colours };
    if (to && to.toLowerCase() !== `#${hex}`) next[hex] = to.toLowerCase();
    else delete next[hex];
    setProps({ colours: Object.keys(next).length ? next : undefined }, say("ألوان قطعة المكتبة|The library piece's colours|הצבעים של פריט הספרייה"));
  };
  // The parts the owner moved, sized or restyled on the page (their looks, kept on the piece).
  const parts = Object.keys(rec(p.partLooks)).length;
  const links = libLinksOf(p);
  const linked = Object.keys(links).length;
  const link = linkAt ? links[linkAt] : undefined;
  const linkLabel = say("رابط جزء من قطعة المكتبة|A library piece part's link|קישור של חלק בפריט הספרייה");
  const setLink = (text: string, newTab = link?.newTab === true) => {
    if (!linkAt) return;
    const href = text.trim() ? tidyLibLink(text) : null;
    if (text.trim() && !href) return setLinkNote("bad");
    if (!href && !link) return setLinkNote(null);
    const next = withLibLink(p, linkAt, href ? { href, newTab } : null);
    if (!next) return setLinkNote("full");
    setLinkNote(null);
    onOps(linkLabel, [{ op: "setProps", nodeId: node.id, props: next }]);
  };
  const changed = Object.keys(own).length + Object.keys(families).length + Object.keys(colours).length + (p.brand ? 1 : 0) + (p.dir === "rtl" ? 1 : 0) + (p.textSize ? 1 : 0) + (p.drawnSize ? 1 : 0) + parts + linked;
  // A size as a percentage of the piece's own (100 = as made: no setting at all).
  const pct = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? Math.round(v * 100) : 100);
  const setSize = (key: "textSize" | "drawnSize", v: number) => setProps({ [key]: v === 100 ? undefined : Math.min(2, Math.max(0.5, v / 100)) }, say("حجم كلام قطعة المكتبة|The library piece's words size|גודל המילים של פריט הספרייה"));

  return (
    <div className="space-y-3" data-testid="studio-lib-panel" data-item={item.id}>
      {part?.words.length ? (
        <section className={box} aria-label={part.drawing === "canvas" ? say("الكلام المرسوم هون|The words drawn here|המילים המצוירות כאן") : say("كلام هالجزء|This part's words|המילים של החלק הזה")} data-testid="studio-lib-part-words">
          <h4 className="text-[11px] font-medium text-white/70">{part.drawing === "canvas" ? say("الكلام المرسوم هون|The words drawn here|המילים המצוירות כאן") : say("كلام هالجزء|This part's words|המילים של החלק הזה")}</h4>
          {part.words.map((w) => (
            <div key={w.src} data-testid="studio-lib-part-word" data-src={w.src}>
              <Field label={w.src.length > 60 ? `${w.src.slice(0, 60)}…` : w.src} value={inLang(own[w.src], lang) || w.shown} multiline={w.src.length > 60} maxLength={600} onSave={(v) => setWord(w.src, v.trim() ? v : w.src)} />
            </div>
          ))}
          {part.drawing === "canvas" ? <p className="text-[10px] leading-4 text-white/40">{say("بتتغيّر بالرسم فوراً. حجمها من «الكلمة الكبيرة المرسومة» تحت.|They change in the drawing at once. Their size is «The big drawn words» below.|הן משתנות בציור מיד. הגודל שלהן ב«המילים הגדולות המצוירות» למטה.")}</p> : null}
        </section>
      ) : part?.drawing === "canvas" ? (
        <p className="rounded-xl border border-white/8 p-3 text-[11px] leading-5 text-white/55" data-testid="studio-lib-part-drawing">{say("هاد رسم متحرك من القطعة: ما بيرسم كلام هلق. ألوانه تحت، أو اختار القطعة كلها لإعداداتها.|This is a live drawing of the piece: it draws no words now. Its colours are below, or pick the whole piece for its settings.|זה ציור חי של הפריט: הוא לא מצייר מילים עכשיו. הצבעים שלו למטה, או בחירת הפריט כולו להגדרות שלו.")}</p>
      ) : null}
      {linkAt ? (
        <section className={box} aria-label={say("وين بيودّي لما ينكبس|Where it leads when pressed|לאן זה מוביל בלחיצה")} data-testid="studio-lib-link" data-part={linkAt} data-linked={link ? link.href : undefined}>
          <h4 className="text-[11px] font-medium text-white/70">🔗 {say("وين بيودّي لما ينكبس|Where it leads when pressed|לאן זה מוביל בלחיצה")}</h4>
          <Field
            label={say("الرابط: صفحة بمتجرك (/shop)، موقع، إيميل أو رقم تلفون|The link: a page of your store (/shop), a site, an email or a phone number|הקישור: עמוד בחנות (/shop), אתר, אימייל או מספר טלפון")}
            value={link?.href ?? ""}
            maxLength={500}
            onSave={(v) => setLink(v)}
            testId="studio-lib-link-href"
          />
          <div className="flex flex-wrap gap-1" role="group" aria-label={say("صفحات متجرك|Your store's pages|עמודי החנות")}>
            {QUICK_LINKS.map(([href, name]) => (
              <button key={href} type="button" disabled={busy} aria-pressed={link?.href === href} onClick={() => setLink(href)} className={`${small} ${link?.href === href ? "bg-accent-500/30 text-white" : ""}`} data-testid="studio-lib-link-quick" data-href={href}>
                {say(name)}
              </button>
            ))}
          </div>
          {linkNote ? (
            <p className="text-[11px] leading-4 text-amber-200/90" role="alert" data-testid="studio-lib-link-error">
              {linkNote === "bad"
                ? say("هاد مش رابط بنعرفه. جرّبي: /shop، أو https://instagram.com/…، أو إيميل، أو رقم تلفون.|That isn't a link we know. Try: /shop, https://instagram.com/…, an email or a phone number.|זה לא קישור מוכר. נסו: /shop, https://instagram.com/…, אימייל או מספר טלפון.")
                : say(`القطعة فيها ${LIB_LINKS_LIMIT} رابط، وهاد أكتر إشي. شيلي رابط لتحطّي غيره.|The piece holds ${LIB_LINKS_LIMIT} links, the most it may. Remove one to add another.|בפריט ${LIB_LINKS_LIMIT} קישורים, המקסימום. הסירו אחד כדי להוסיף אחר.`)}
            </p>
          ) : null}
          {link ? (
            <>
              <label className="flex items-center justify-between gap-2 text-xs">
                <span className="text-white/75">{say("بيفتح بصفحة جديدة|Opens in a new tab|נפתח בלשונית חדשה")}</span>
                <input type="checkbox" disabled={busy} checked={link.newTab === true} onChange={(e) => setLink(link.href, e.target.checked)} data-testid="studio-lib-link-newtab" />
              </label>
              <button type="button" className={small} disabled={busy} onClick={() => setLink("")} data-testid="studio-lib-link-remove">
                {say("شيلي الرابط|Remove the link|הסרת הקישור")}
              </button>
            </>
          ) : (
            <p className="text-[10px] leading-4 text-white/40">{say("هلق ما بيودّي لمكان (متل ما المكتبة عملته). الرابط بيشتغل بالمتجر، مش جوّا المحرر.|It leads nowhere now (as the library made it). The link works in the store, not inside the editor.|כרגע זה לא מוביל לשום מקום (כפי שהספרייה בנתה). הקישור פועל בחנות, לא בתוך העורך.")}</p>
          )}
          {part?.path && linkAt !== part.path ? <p className="text-[10px] leading-4 text-white/40" data-testid="studio-lib-link-holder">{say("الرابط على الزر كله، مش بس على هالكلمة.|The link is on the whole button, not only on these words.|הקישור על כל הכפתור, לא רק על המילים האלה.")}</p> : null}
        </section>
      ) : null}
      <div className={box}>
        <div className="flex items-start justify-between gap-2">
          <div>
            <div className="text-xs font-medium text-white/85">{libName(item)}</div>
            <div className="text-[10px] text-white/45">{say(LIB_KIND_NAME[item.kind] ?? item.kind)}</div>
            <div className="text-[10px] text-white/40">{say("من المكتبة: كل كلمة ولون فيها إلك تغيّرها|From the library: every word and colour in it is yours to change|מהספרייה: כל מילה וצבע בה שלך לשנות")}</div>
          </div>
          {changed ? (
            <button type="button" className={small} disabled={busy} onClick={() => setProps({ words: undefined, colours: undefined, families: undefined, brand: undefined, dir: undefined, textSize: undefined, drawnSize: undefined, partLooks: undefined, links: undefined }, say("رجّع القطعة متل ما كانت|Put the piece back as it was|החזרת הפריט כפי שהיה"))} data-testid="studio-lib-reset">
              {say("رجّعها متل ما كانت|As it was|כפי שהיה")}
            </button>
          ) : null}
        </div>
        {item.brand ? (
          <Field
            label={say(`اسم متجرك مكان «${item.brand}»|Your store's name in place of “${item.brand}”|שם החנות שלך במקום “${item.brand}”`)}
            value={inLang(p.brand, lang)}
            maxLength={80}
            onSave={(v) => setProps({ brand: withLang(p.brand, lang, v.trim()) })}
            testId="studio-lib-brand"
          />
        ) : null}
        <div className="space-y-1">
          <div className="text-[11px] text-white/55">{say("الاتجاه|Direction|כיוון")}</div>
          <div className="flex gap-1" role="group" aria-label={say("الاتجاه|Direction|כיוון")} data-testid="studio-lib-dir">
            {([["ltr", "متل ما انعملت (شمال ← يمين)|As made (left to right)|כפי שנבנה (שמאל לימין)"], ["rtl", "من اليمين للشمال|Right to left|מימין לשמאל"]] as const).map(([d, name]) => {
              const on = (p.dir === "rtl" ? "rtl" : "ltr") === d;
              return (
                <button key={d} type="button" disabled={busy} aria-pressed={on} onClick={() => !on && setProps({ dir: d === "rtl" ? "rtl" : undefined })} className={`flex-1 rounded-lg px-2 py-1 text-[11px] ${on ? "bg-accent-500/30 text-white" : "bg-white/6 text-white/70 hover:bg-white/10"} disabled:opacity-40`} data-dir={d}>
                  {say(name)}
                </button>
              );
            })}
          </div>
          <p className="text-[10px] leading-4 text-white/35">{say("أغلب القطع بتنقلب منيح؛ جرّب وشوف بالمعاينة.|Most pieces turn well; try it and look at the preview.|רוב הפריטים מתהפכים יפה; נסו ובדקו בתצוגה.")}</p>
        </div>
      </div>

      <section className="space-y-2 rounded-xl border border-accent-400/25 bg-accent-500/8 p-3" aria-label={say("عدّلي كل شي فيها|Edit anything in it|עריכת כל דבר בו")} data-testid="studio-lib-edit-hint">
        <h4 className="text-[11px] font-medium text-white/85">{say("عدّلي كل شي فيها عالصفحة نفسها|Edit anything in it, right on the page|עריכת כל דבר, ישר בדף")}</h4>
        <ul className="list-disc space-y-0.5 ps-4 text-[11px] leading-5 text-white/65">
          <li>{say("كبسة على أي إشي (عنوان، زر، كرت، رسمة) بتختاره.|A click on anything (a headline, a button, a card, a drawing) picks it.|לחיצה על כל דבר (כותרת, כפתור, כרטיס, ציור) בוחרת אותו.")}</li>
          <li>{say("اسحبيه لتحرّكيه، ومن أطرافه كبّريه وصغّريه، ومن الدائرة فوقه دوّريه.|Drag it to move it, pull its sides to size it, and turn it by the knob above it.|גררו כדי להזיז, משכו את הצדדים לשינוי גודל, וסובבו בידית שמעליו.")}</li>
          <li>{say("من هاللوحة: خطّه، حجمه، لونه، خلفيته، زواياه وحركته.|From this panel: its font, size, colour, background, corners and motion.|מהלוח הזה: גופן, גודל, צבע, רקע, פינות ותנועה.")}</li>
          <li>{say("دبل كليك على الكلام لتكتبي مكانه.|Double-click words to write over them.|לחיצה כפולה על מילים כדי לכתוב במקומן.")}</li>
          <li>{say("اختاري زر (أو صورة أو كرت) وحطّيله رابط: وين بيودّي لما ينكبس.|Pick a button (or a picture, or a card) and give it a link: where it leads when pressed.|בחרו כפתור (או תמונה, או כרטיס) ותנו לו קישור: לאן הוא מוביל בלחיצה.")}</li>
        </ul>
        {parts ? (
          <div className="flex items-center justify-between gap-2 pt-1">
            <span className="text-[11px] text-white/60" data-testid="studio-lib-parts-count">{say(`${parts} أجزاء غيّرتيها|${parts} parts changed|${parts} חלקים שונו`)}</span>
            <button type="button" className={small} disabled={busy} onClick={() => setProps({ partLooks: undefined }, say("رجّعي أجزاء القطعة لمكانها|Put the piece's parts back|החזרת חלקי הפריט למקומם"))} data-testid="studio-lib-parts-reset">
              {say("رجّعي الأجزاء لمكانها|Put the parts back|החזרת החלקים")}
            </button>
          </div>
        ) : null}
        {linked ? (
          <div className="flex items-center justify-between gap-2 pt-1">
            <span className="text-[11px] text-white/60" data-testid="studio-lib-links-count">{say(`${linked} روابط حطّيتيها|${linked} links set|${linked} קישורים הוגדרו`)}</span>
            <button type="button" className={small} disabled={busy} onClick={() => setProps({ links: undefined }, say("شيلي روابط القطعة|Remove the piece's links|הסרת קישורי הפריט"))} data-testid="studio-lib-links-reset">
              {say("شيلي الروابط|Remove the links|הסרת הקישורים")}
            </button>
          </div>
        ) : null}
      </section>

      <section className={box} aria-label={say("حجم الكلام|Words size|גודל המילים")} data-testid="studio-lib-sizes">
        <h4 className="text-[11px] font-medium text-white/70">{say("حجم الكلام|Words size|גודל המילים")}</h4>
        <Range label={say("كل الكلام بالقطعة|All its words|כל המילים בפריט")} value={pct(p.textSize)} min={50} max={200} step={5} unit="%" busy={busy} onSave={(v) => setSize("textSize", v)} testId="studio-lib-text-size" />
        {details?.draws ? (
          <>
            <Range label={say("الكلمة الكبيرة المرسومة|The big drawn words|המילים הגדולות המצוירות")} value={pct(p.drawnSize)} min={50} max={200} step={5} unit="%" busy={busy} onSave={(v) => setSize("drawnSize", v)} testId="studio-lib-drawn-size" />
            <p className="text-[10px] leading-4 text-white/35" data-testid="studio-lib-drawn-hint">{say("هالقطعة بترسم كلام (متل كلمة من نقاط): بتتصغّر لحالها لتوسع بعرضها. لتغيّرها دبل كليك عليها بالمعاينة، أو دوّر عليها تحت بالكلام.|This piece draws words (like a word made of dots): they shrink by themselves to fit its width. To change them, double-click them in the preview, or find them below in the words.|הפריט הזה מצייר מילים (כמו מילה מנקודות): הן מתכווצות לבד כדי להיכנס ברוחב. כדי לשנות אותן, לחיצה כפולה עליהן בתצוגה, או חיפוש למטה במילים.")}</p>
          </>
        ) : null}
        {p.textSize || p.drawnSize ? (
          <button type="button" className={small} disabled={busy} onClick={() => setProps({ textSize: undefined, drawnSize: undefined }, say("حجم كلام قطعة المكتبة|The library piece's words size|גודל המילים של פריט הספרייה"))} data-testid="studio-lib-sizes-reset">
            {say("رجّع الحجم|Put the size back|החזרת הגודל")}
          </button>
        ) : null}
      </section>

      <section className={box} aria-label={say("الكلام|The words|המילים")} data-testid="studio-lib-words">
        <div className="flex items-center justify-between gap-2">
          <h4 className="text-[11px] font-medium text-white/70">{say("الكلام|The words|המילים")} <span className="text-white/35">({words.length})</span></h4>
        </div>
        <p className="rounded-lg bg-accent-500/10 px-2 py-1.5 text-[11px] leading-4 text-white/80" data-testid="studio-lib-write-hint">
          {say("دبل كليك على أي كلمة بالمعاينة واكتب مكانها، Enter بتحفظ وEsc بترجّع.|Double-click any words in the preview and write over them; Enter keeps them, Esc puts them back.|לחיצה כפולה על מילים בתצוגה וכתיבה במקומן; Enter שומר, Esc מחזיר.")}
        </p>
        <input
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder={say("دوّر على كلمة…|Find a word…|חיפוש מילה…")}
          aria-label={say("دوّر على كلمة|Find a word|חיפוש מילה")}
          className="w-full rounded-lg border border-white/10 bg-surface-925 px-2 py-1.5 text-xs text-white"
          data-testid="studio-lib-search"
        />
        <p className="text-[10px] leading-4 text-white/35">{say("فوق كل خانة الكلام الأصلي؛ اكتب مكانه كلامك باللغة اللي عم تعدّلها. فاضية = بيضل الأصلي.|Above each box is the original; write yours in the language you're editing. Empty keeps the original.|מעל כל תיבה המקור; כתבו את שלכם בשפה שאתם עורכים. ריק = נשאר המקור.")}</p>
        <div className="space-y-2">
          {shown.map((w) => (
            <div key={w} data-testid="studio-lib-word" data-word={w}>
              <Field label={w.length > 90 ? `${w.slice(0, 90)}…` : w} value={inLang(own[w], lang)} multiline={w.length > 60} maxLength={600} onSave={(v) => setWord(w, v)} />
            </div>
          ))}
          {!shown.length ? <p className="text-[11px] text-white/45">{find ? say("ما في كلمة هيك.|No such word.|אין מילה כזו.") : say("لسا ما غيّرت ولا كلمة: دوّر على وحدة، أو دبل كليك عليها بالمعاينة.|No words changed yet: look one up, or double-click it in the preview.|עוד לא שונו מילים: חפשו מילה, או לחיצה כפולה עליה בתצוגה.")}</p> : null}
        </div>
        {!all && (find ? ordered.length > SHOWN : ordered.length > mine.length) ? (
          <button type="button" className={small} onClick={() => setAll(true)} data-testid="studio-lib-more">
            {say(`ورجيني الكل (${ordered.length})|Show all (${ordered.length})|הצג הכול (${ordered.length})`)}
          </button>
        ) : null}
      </section>

      {!details ? <p className="text-[11px] text-white/45" data-testid="studio-lib-loading">{say("عم تتحمّل كلماتها وألوانها…|Loading its words and colours…|טוען מילים וצבעים…")}</p> : null}

      {details?.families.length ? (
        <section className={box} aria-label={say("عائلات الألوان|Colour families|משפחות צבעים")} data-testid="studio-lib-families">
          <h4 className="text-[11px] font-medium text-white/70">{say("عائلات الألوان|Colour families|משפחות צבעים")}</h4>
          <p className="text-[10px] leading-4 text-white/35">{say("كل عائلة بتتلوّن كلها (فاتحها وغامقها) من لون واحد، أو من لون ثيم متجرك.|Each family takes all its shades, light to dark, from one colour, or from your store theme's colour.|כל משפחה מקבלת את כל גווניה מצבע אחד, או מצבע ערכת החנות.")}</p>
          {details.families.map((f) => {
            const to = families[f];
            const theme = to === "theme";
            return (
              <div key={f} className="flex items-center gap-2" data-testid="studio-lib-family" data-family={f}>
                <Swatch value={typeof to === "string" && HEX6.test(to) ? to : FAMILY_500[f] ?? "#888888"} was={FAMILY_500[f] ?? "#888888"} busy={busy} label={say(FAMILY_NAME[f] ?? f)} onPick={(v) => setFamily(f, v)} testId="studio-lib-family-colour" data={{ family: f }} />
                <span className="min-w-0 flex-1 truncate text-[11px] text-white/70">{say(FAMILY_NAME[f] ?? f)}</span>
                <button type="button" className={`${small} ${theme ? "bg-accent-500/30 text-white" : ""}`} aria-pressed={theme} disabled={busy} onClick={() => setFamily(f, theme ? null : "theme")} data-testid="studio-lib-family-theme">
                  {say("من الثيم|From the theme|מהערכה")}
                </button>
                {to ? (
                  <button type="button" className={small} disabled={busy} onClick={() => setFamily(f, null)} aria-label={say("رجّع اللون|Put the colour back|החזרת הצבע")}>↺</button>
                ) : null}
              </div>
            );
          })}
        </section>
      ) : null}

      {details?.hexes.length ? (
        <section className={box} aria-label={say("ألوانها|Its colours|הצבעים שלה")} data-testid="studio-lib-colours">
          <h4 className="text-[11px] font-medium text-white/70">{say("ألوانها|Its colours|הצבעים שלה")} <span className="text-white/35">({details.hexes.length})</span></h4>
          <p className="text-[10px] leading-4 text-white/35">{say("كبسة على لون بتغيّره وين ما إجا بالقطعة.|Click a colour to change it wherever the piece uses it.|לחיצה על צבע משנה אותו בכל מקום בפריט.")}</p>
          <div className="flex flex-wrap gap-1.5">
            {details.hexes.map((h) => {
              const to = colours[h];
              return (
                <Swatch key={h} value={typeof to === "string" && HEX6.test(to) ? to : `#${h}`} was={`#${h}`} busy={busy} label={`#${h}`} onPick={(v) => setColour(h, v)} testId="studio-lib-colour" data={{ hex: h }} />
              );
            })}
          </div>
          {Object.keys(colours).length ? (
            <button type="button" className={small} disabled={busy} onClick={() => setProps({ colours: undefined })} data-testid="studio-lib-colours-reset">
              {say("رجّع ألوانها|Put its colours back|החזרת הצבעים")}
            </button>
          ) : null}
        </section>
      ) : null}
    </div>
  );
}
