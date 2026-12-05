/**
 * «الأساسي»: the settings changed all the time, first under the element's name (basics.ts says which, and why).
 * Each is the same setting the element's groups hold, changed the same way (while it shows here, its group's card
 * leaves it out); one the element has its own value for on this screen shows a dot and «رجّع» (back to the
 * design's), so what was touched shows. One line each: its name in a column, its box beside it.
 */
import { useState, type ReactNode } from "react";
import type { PageDraftOp, PageTreeNode, TreeScreen } from "../api/pages.api";
import { MediaLibraryModal } from "../components/media/MediaLibraryModal";
import { VideoPickerModal } from "../components/media/VideoPickerModal";
import type { Lang } from "../lib/lang";
import { tr } from "../lib/words";
import { PADS, SLIDE_FRAMES, WEIGHTS, backToDesign, basicsOf, lookKeyOf, ownValue, padSize, screenOf, withWords, wordsOf, type BasicId } from "./basics";
import { layoutOps, shownWidths, styleOp, type Ids } from "./columns";
import { startForm } from "./formFields";
import { Range } from "./LookPanels";
import { videoStart, withVideoStart, type VideoStart } from "./MediaPanels";
import { ColourDots } from "./ColourDots";
import { Choice, ColourPick, NumberField, SCREEN_LABEL, SplitPicker } from "./StudioTreePanels";
import type { ThumbColours } from "./templates/colours";
import { FontPicker } from "./TypePanels";
import { lookOf, shownLook } from "./look";
import { say } from "./say";

type Ops = (label: string, ops: PageDraftOp[]) => void;
const SAFE_LINK = /^(\/(?!\/)|#|https?:\/\/|mailto:|tel:)[^\s<>"'`\\]*$/i;
const btn = "rounded-lg bg-white/6 px-2 py-1 text-[11px] text-white/80 hover:bg-white/10 disabled:opacity-40";
const box = "w-full rounded-lg border border-white/10 bg-surface-925 px-2 py-1.5 text-xs text-white";

/** The words, in a box as tall as they are: kept when the box is left, or Ctrl+Enter. */
function Words({ label, value, busy, onSave, testId }: { label: string; value: string; busy: boolean; onSave: (v: string) => void; testId: string }) {
  const [v, setV] = useState(value);
  const [was, setWas] = useState(value);
  if (was !== value) {
    setWas(value);
    setV(value);
  }
  const save = () => v !== value && onSave(v);
  return (
    <textarea
      rows={1} value={v} disabled={busy} aria-label={label} onChange={(e) => setV(e.target.value)} onBlur={save} onKeyDown={(e) => { if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) save(); }}
      className={`field-sizing-content block max-h-40 min-h-[2rem] resize-y leading-5 ${box}`}
      data-testid={testId}
    />
  );
}
/** One line of words or a link: kept when the box is left, or Enter. */
function Line({ label, value, busy, onSave, testId, dir }: { label: string; value: string; busy: boolean; onSave: (v: string) => void; testId: string; dir?: "ltr" }) {
  const [v, setV] = useState(value);
  const [was, setWas] = useState(value);
  if (was !== value) {
    setWas(value);
    setV(value);
  }
  const save = () => v !== value && onSave(v);
  return <input value={v} dir={dir} disabled={busy} aria-label={label} onChange={(e) => setV(e.target.value)} onBlur={save} onKeyDown={(e) => e.key === "Enter" && save()} className={box} data-testid={testId} />;
}
/** A switch, as the element's own cards have them. */
function Check({ label, on, busy, onChange, testId }: { label: string; on: boolean; busy: boolean; onChange: (on: boolean) => void; testId: string }) {
  return <input type="checkbox" aria-label={label} checked={on} disabled={busy} onChange={(e) => onChange(e.target.checked)} className="h-4 w-4 accent-[#c86b98]" data-testid={testId} />;
}

export function BasicsCard({ node, screen, lang, busy, onOps, onEditPicture, ids, only, title, colours, testId = "studio-basics" }: {
  node: PageTreeNode; screen: TreeScreen; lang: Lang; busy: boolean; onOps: Ops;
  /** The picture's own editor (crop, turn, light: the element's «عدّل الصورة» tool). */
  onEditPicture?: () => void;
  /** New ids, for columns split anew (as their own card does). */
  ids?: () => Ids;
  /** Some of them only (the bar on the element opens its colours, or a button's link: ElementBar.tsx), named `title`. */
  only?: readonly BasicId[];
  title?: string;
  /** The store's theme colours now: its colours drawn as dots of them, a press each (ColourDots), not a list. */
  colours?: ThumbColours;
  testId?: string;
}) {
  const [library, setLibrary] = useState<"picture" | "video" | null>(null);
  const list = only ? basicsOf(node.type).filter((id) => only.includes(id)) : basicsOf(node.type);
  if (!list.length) return null;
  const p = (node.props ?? {}) as Record<string, unknown>;
  const on = screenOf(node, screen);
  const v = (k: string) => shownLook(node, on, k);
  const look = (label: string, patch: Record<string, unknown>) => onOps(label, [styleOp(node, on, patch)]);
  const props = (label: string, patch: Record<string, unknown>) => onOps(label, [{ op: "setProps", nodeId: node.id, props: { ...p, ...patch } }]);
  const edit = tr("تعديل", "Edit");
  /** A colour: dots of the store's colours, a line of their own (when `colours`), or the list beside its name. */
  const colour = (id: BasicId, name: string, value: unknown, onPick: (c: string | null) => void, testId: string, label = name) => colours
    ? row(id, name, <ColourDots label={label} value={value} busy={busy} onPick={onPick} colours={colours} testId={testId} />, true)
    : row(id, name, <ColourPick bare label={label} value={value} busy={busy} onPick={onPick} testId={testId} />);
  const anyLook = list.some((id) => lookKeyOf(id));

  /**
   * A setting's line: its name, a dot and «رجّع» under it when it is the element's own on this screen, and its box.
   * `stack`: a box with its own name above it (the words, a font, a split), the whole width.
   */
  const row = (id: BasicId, name: string, field: ReactNode, stack = false) => {
    const own = ownValue(node, screen, id);
    const back = own ? backToDesign(node, screen, id) : null;
    const mark = back ? (
      <span className="flex items-center gap-1">
        <span className="h-1.5 w-1.5 rounded-full bg-accent-300" aria-hidden="true" />
        <button type="button" disabled={busy} onClick={() => onOps(say("رجوع للتصميم|Back to the design|חזרה לעיצוב"), [back])} className="text-[10px] text-accent-200 hover:text-white disabled:opacity-40" title={say("رجّعه متل التصميم|Back to the design's|חזרה לעיצוב")} data-testid="studio-basic-back">
          {say("رجّع|Reset|איפוס")}
        </button>
      </span>
    ) : null;
    return stack ? (
      <div key={id} className="relative min-w-0 space-y-1" data-basic={id} data-own={own ? "" : undefined}>
        {name ? <div className="text-[11px] text-white/55">{name}</div> : null}
        {field}
        {mark ? <span className="absolute end-0 top-0">{mark}</span> : null}
      </div>
    ) : (
      <div key={id} className="grid min-w-0 grid-cols-[4.75rem_minmax(0,1fr)] items-center gap-x-2" data-basic={id} data-own={own ? "" : undefined}>
        <span className="min-w-0 text-[11px] leading-4 text-white/55">{name}{mark}</span>
        <div className="min-w-0">{field}</div>
      </div>
    );
  };

  const field = (id: BasicId): ReactNode => {
    switch (id) {
      case "words": {
        const name = node.type === "heading" ? tr("العنوان", "Heading") : tr("النص", "Text");
        return row(id, name, <Words label={name} value={wordsOf(p.text, lang)} busy={busy} onSave={(t) => props(edit, { text: withWords(p.text, lang, t) })} testId="studio-basic-words" />, true);
      }
      case "label": {
        const name = tr("كلامه", "Its words");
        return row(id, name, <Line label={name} value={wordsOf(p.label, lang)} busy={busy} onSave={(t) => props(edit, { label: withWords(p.label, lang, t) })} testId="studio-basic-label" />);
      }
      case "title": {
        const name = tr("العنوان", "Title");
        return row(id, name, <Line label={name} value={wordsOf(p.title, lang)} busy={busy} onSave={(t) => props(edit, { title: withWords(p.title, lang, t) })} testId="studio-basic-title" />);
      }
      case "alt": {
        const name = say("وصفها|What it shows|תיאור");
        return row(id, name, <Line label={say("وصف الصورة (لقارئ الشاشة ومحركات البحث)|What the picture shows (for screen readers and search)|תיאור התמונה (לקוראי מסך ולחיפוש)")} value={wordsOf(p.alt, lang)} busy={busy} onSave={(t) => props(edit, { alt: withWords(p.alt, lang, t) })} testId="studio-basic-alt" />);
      }
      case "href": {
        const name = say("الرابط|Link|קישור");
        return row(id, name, (
          <Line
            label={node.type === "image" ? say("رابط لما تنكبس (فاضي = ما بتعمل إشي)|Link when tapped (empty = nothing happens)|קישור בלחיצה (ריק = כלום)") : tr("الرابط (صفحة بالمتجر متل /shop، أو https://…)", "Link (a store page like /shop, or https://…)")}
            value={typeof p.href === "string" ? p.href : ""} busy={busy} dir="ltr" testId="studio-basic-href"
            onSave={(raw) => {
              const t = raw.trim();
              // A button keeps a link; a picture without one does nothing when tapped.
              if (!t) return node.type === "image" ? props(say("رابط الصورة|The picture's link|קישור התמונה"), { href: undefined, newTab: undefined }) : undefined;
              if (SAFE_LINK.test(t)) props(node.type === "image" ? say("رابط الصورة|The picture's link|קישור התמונה") : edit, { href: t });
            }}
          />
        ));
      }
      case "picture":
        return row(id, "", (
          <div className="flex items-center gap-2">
            {typeof p.src === "string" && p.src ? <img src={p.src} alt="" className="h-12 w-16 shrink-0 rounded-lg object-cover" /> : <span className="h-12 w-16 shrink-0 rounded-lg bg-white/6" />}
            <div className="flex min-w-0 flex-wrap gap-1">
              <button type="button" className={btn} disabled={busy} onClick={() => setLibrary("picture")} data-testid="studio-basic-picture">{say("غيّر الصورة|Change the picture|החלפת התמונה")}</button>
              {onEditPicture ? <button type="button" className={btn} disabled={busy} onClick={onEditPicture} data-testid="studio-basic-edit">✂ {say("قص وتعديل|Crop and edit|חיתוך ועריכה")}</button> : null}
            </div>
            {/* (Drawn only while it is open: the library is heavy, and the basics show on every pick.) */}
            {library === "picture" ? <MediaLibraryModal open onClose={() => setLibrary(null)} title={say("صورة|Picture|תמונה")} onSelect={(u) => { setLibrary(null); props(edit, { src: u }); }} /> : null}
          </div>
        ), true);
      case "edit":
        // With the picture (its own button beside "change").
        return null;
      case "font":
        return row(id, tr("الخط", "Font"), <FontPicker bare node={node} screen={on} busy={busy} onOps={onOps} />);
      case "size":
        return row(id, tr("الحجم", "Size"), <NumberField bare label={tr("الحجم", "Size")} suffix="px" value={typeof v("size") === "number" ? (v("size") as number) : undefined} min={8} max={200} onSave={(n) => look(tr("حجم الخط", "Font size"), { size: n })} testId="studio-basic-size" />);
      case "weight":
        return row(id, tr("السماكة", "Weight"), (
          <select className={box} aria-label={tr("السماكة", "Weight")} disabled={busy} value={String(v("weight") ?? "")} onChange={(e) => look(tr("سماكة الخط", "Weight"), { weight: e.target.value ? Number(e.target.value) : null })} data-testid="studio-basic-weight">
            {WEIGHTS.map(([k, name]) => <option key={k} value={k}>{name()}</option>)}
          </select>
        ));
      case "color":
        return colour(id, tr("لون الكلام", "Text colour"), v("color"), (c) => look(tr("لون الكلام", "Text colour"), { color: c }), "studio-basic-color");
      case "align":
        return row(id, tr("المحاذاة", "Alignment"), (
          <Choice
            bare label={tr("المحاذاة", "Alignment")} value={String(v("textAlign") ?? "")} busy={busy} testId="studio-basic-align"
            // (As designed: its «رجّع».)
            options={[["start", tr("أول", "Start")], ["center", tr("بالنص", "Centre")], ["end", tr("آخر", "End")]]}
            onPick={(a) => look(tr("المحاذاة", "Alignment"), { textAlign: a || null })}
          />
        ));
      case "iconSize":
        return row(id, tr("الحجم", "Size"), <Range bare label={tr("حجم الأيقونة", "Icon size")} min={12} max={200} unit="px" busy={busy} value={typeof v("iconSize") === "number" ? (v("iconSize") as number) : 24} onSave={(n) => look(tr("حجم الأيقونة", "Icon size"), { iconSize: n === 24 ? null : n })} testId="studio-basic-icon-size" />);
      case "buttonBg":
        return colour(id, tr("لون الزر", "Button colour"), v("bg"), (c) => look(tr("لون الزر", "Button colour"), { bg: c }), "studio-basic-button-bg");
      case "buttonColor":
        return colour(id, tr("لون الكلام", "Text colour"), v("color"), (c) => look(tr("لون الكلام", "Text colour"), { color: c }), "studio-basic-button-color");
      case "buttonShape": {
        const r = v("radius");
        return row(id, tr("الشكل", "Shape"), (
          <Choice
            bare label={tr("الشكل", "Shape")} value={r === 0 ? "square" : r === 12 ? "soft" : r === 999 ? "pill" : ""} busy={busy} testId="studio-basic-button-shape"
            options={[["square", tr("مربع", "Square")], ["soft", tr("ناعم", "Soft")], ["pill", tr("كبسولة", "Pill")]]}
            onPick={(s) => look(tr("شكل الزر", "The button's look"), { radius: s === "square" ? 0 : s === "soft" ? 12 : 999 })}
          />
        ));
      }
      case "buttonSize":
        return row(id, tr("الحجم", "Size"), (
          <Choice
            bare label={tr("الحجم", "Size")} value={padSize(v("pad"))} busy={busy} testId="studio-basic-button-size"
            options={[["s", tr("صغير", "Small")], ["m", tr("وسط", "Medium")], ["l", tr("كبير", "Large")]]}
            onPick={(s) => look(tr("حجم الزر", "Button size"), { pad: s ? PADS[s] : null })}
          />
        ));
      case "corners":
        return row(id, tr("الزوايا", "Corners"), <Range bare label={tr("استدارة الزوايا", "Corner rounding")} min={0} max={120} unit="px" busy={busy} value={typeof v("radius") === "number" ? (v("radius") as number) : 0} onSave={(r) => look(tr("الزوايا", "Corners"), { radius: r || null })} testId="studio-basic-corners" />);
      case "bg":
        return colour(id, tr("الخلفية", "Background"), lookOf(node, "base").bg, (c) => look(tr("لون القسم", "Section colour"), { bg: c }), "studio-basic-bg");
      case "pad": {
        const pad = lookOf(node, "base").pad;
        return row(id, tr("فوق وتحت", "Above, below"), <NumberField bare label={tr("المسافة فوق وتحت", "Space above and below")} suffix="px" value={Array.isArray(pad) ? Number(pad[0]) : undefined} min={0} max={240} onSave={(n) => look(tr("المسافة", "Spacing"), { pad: n === null ? null : [n, 0, n, 0] })} testId="studio-basic-pad" />);
      }
      case "width":
        return row(id, say("العرض|Width|רוחב"), (
          <Choice
            bare label={say("عرض المحتوى|The content's width|רוחב התוכן")} value={p.contained === true ? "page" : "screen"} busy={busy} testId="studio-basic-width"
            options={[["page", say("الصفحة|The page|הדף")], ["screen", say("الشاشة|The screen|המסך")]]}
            onPick={(w) => props(edit, { contained: w === "page" || undefined })}
          />
        ));
      case "boxBg":
        return colour(id, tr("الخلفية", "Background"), v("bg") ?? "", (c) => look(tr("الخلفية", "Background"), { bg: c }), "studio-basic-box-bg", tr("لون الخلفية", "Background colour"));
      case "boxRadius":
        return row(id, tr("الزوايا", "Corners"), <Range bare label={tr("استدارة الزوايا", "Corner rounding")} min={0} max={120} unit="px" busy={busy} value={typeof v("radius") === "number" ? (v("radius") as number) : 0} onSave={(n) => look(tr("الزوايا", "Corners"), { radius: n || null })} testId="studio-basic-box-radius" />);
      case "shadow":
        return row(id, tr("الظل", "Shadow"), (
          <Choice
            bare label={tr("ظل جاهز", "A ready shadow")} value={String(v("shadow") ?? "")} busy={busy} testId="studio-basic-shadow"
            options={[["none", tr("بلا", "None")], ["sm", tr("خفيف", "Light")], ["md", tr("وسط", "Medium")], ["lg", tr("قوي", "Strong")]]}
            onPick={(s) => look(tr("الظل", "Shadow"), { shadow: s || null })}
          />
        ));
      case "video": {
        const src = typeof p.src === "string" ? p.src : "";
        return row(id, "", (
          <div className="flex min-w-0 items-center gap-2">
            <span className="min-w-0 flex-1 truncate text-[11px] text-white/55" dir="ltr">{src ? src.split("/").pop() : say("بلا فيديو|No clip|אין סרטון")}</span>
            <button type="button" className={btn} disabled={busy} onClick={() => setLibrary("video")} data-testid="studio-basic-video">{say("غيّر الفيديو|Change the clip|החלפת הסרטון")}</button>
            {library === "video" ? <VideoPickerModal open onClose={() => setLibrary(null)} onPick={({ url, posterUrl }) => { setLibrary(null); props(edit, { src: url, ...(posterUrl ? { poster: posterUrl } : {}) }); }} /> : null}
          </div>
        ), true);
      }
      case "videoStart":
        return row(id, say("بيبدأ|It starts|מתחיל"), (
          <select
            className={box} aria-label={say("بيبدأ|It starts|מתחיל")} disabled={busy} value={videoStart(p)} data-testid="studio-basic-video-start"
            onChange={(e) => onOps(say("تشغيل الفيديو|Playing the clip|ניגון הסרטון"), [{ op: "setProps", nodeId: node.id, props: withVideoStart(p, e.target.value as VideoStart) }])}
          >
            <option value="press">{say("لما ينكبس|When it's pressed|בלחיצה")}</option>
            <option value="auto">{say("لحاله فوراً|By itself, at once|מעצמו, מיד")}</option>
            <option value="view">{say("لما يبيّن عالشاشة|Once it's seen|כשהוא נראה")}</option>
            <option value="hover">{say("والماوس فوقه|With the mouse over it|כשהעכבר מעליו")}</option>
          </select>
        ));
      case "videoLoop":
        return row(id, say("بيعيد|Loops|חוזר"), <Check label={say("بيعيد من الأول|Starts again when it ends|מתחיל שוב בסיומו")} on={p.loop === true} busy={busy} onChange={(o) => props(edit, { loop: o || undefined })} testId="studio-basic-video-loop" />);
      case "slideFrame":
        return row(id, tr("الإطار", "Frame"), (
          <select className={box} aria-label={tr("شكل الإطار", "The frame's shape")} disabled={busy} value={typeof p.aspect === "string" ? p.aspect : "16 / 9"} onChange={(e) => props(edit, { aspect: e.target.value })} data-testid="studio-basic-slide-frame">
            {SLIDE_FRAMES.map(([k, name]) => <option key={k} value={k}>{name()}</option>)}
          </select>
        ));
      case "slideAuto":
        return row(id, tr("بتقلب لحالها", "Turns itself"), <Check label={tr("بتقلب لحالها", "Turns by itself")} on={typeof p.autoplay === "number"} busy={busy} onChange={(o) => props(edit, { autoplay: o ? 5 : undefined })} testId="studio-basic-slide-auto" />);
      case "slideArrows":
        return row(id, tr("أسهم", "Arrows"), <Check label={tr("أسهم", "Arrows")} on={p.arrows === undefined ? true : p.arrows === true} busy={busy} onChange={(o) => props(edit, { arrows: o })} testId="studio-basic-slide-arrows" />);
      case "slideDots":
        return row(id, tr("نقاط", "Dots"), <Check label={tr("نقاط", "Dots")} on={p.dots === undefined ? true : p.dots === true} busy={busy} onChange={(o) => props(edit, { dots: o })} testId="studio-basic-slide-dots" />);
      case "limit":
        return row(id, tr("كم منتج", "How many"), <NumberField bare label={tr("كم منتج", "How many")} value={typeof p.limit === "number" ? p.limit : 8} min={1} max={48} onSave={(n) => props(edit, { limit: n ?? 8 })} testId="studio-basic-limit" />);
      case "perRow":
        return row(id, tr("بالصف", "In a row"), <NumberField bare label={tr("كم بالصف (فاضي = 4)", "How many in a row (empty = 4)")} value={typeof p.columns === "number" ? p.columns : undefined} min={1} max={6} onSave={(n) => props(edit, { columns: n ?? undefined })} testId="studio-basic-per-row" />);
      case "split":
        return row(id, tr("تقسيم الأعمدة", "Column split"), <SplitPicker current={shownWidths(node, "base")} busy={busy || !ids} onPick={(w) => ids && onOps(tr("تقسيم الأعمدة", "Column split"), layoutOps(node, w, ids()))} testId="studio-basic-split" />, true);
      case "gap":
        return row(id, tr("المسافة", "Space"), <NumberField bare label={tr("المسافة بين الأعمدة", "Space between the columns")} suffix="px" value={typeof lookOf(node, "base").gap === "number" ? (lookOf(node, "base").gap as number) : undefined} min={0} max={120} onSave={(n) => look(tr("المسافة", "Spacing"), { gap: n })} testId="studio-basic-gap" />);
      case "phone": {
        const phone = typeof p.phone === "string" ? p.phone : "stack";
        return row(id, tr("الموبايل", "On a phone"), (
          <select className={box} aria-label={tr("على الموبايل", "On a phone")} disabled={busy} value={phone} onChange={(e) => props(tr("الأعمدة على الموبايل", "Columns on a phone"), { phone: e.target.value === "stack" ? undefined : e.target.value })} data-testid="studio-basic-phone">
            <option value="stack">{tr("فوق بعض", "One under the other")}</option>
            <option value="reverse">{tr("فوق بعض بالعكس", "Under each other, last first")}</option>
            <option value="keep">{tr("جنب بعض", "Side by side")}</option>
          </select>
        ));
      }
      case "formKind":
        return row(id, tr("النوع", "Kind"), (
          <select className={box} aria-label={tr("النوع", "Kind")} disabled={busy} value={String(p.kind ?? "newsletter")} data-testid="studio-basic-form-kind"
            onChange={(e) => { const k = e.target.value; props(edit, k === "custom" && !Array.isArray(p.fields) ? { kind: k, ...startForm(lang) } : { kind: k }); }}
          >
            <option value="newsletter">{tr("النشرة البريدية", "Newsletter")}</option>
            <option value="contact">{tr("تواصل", "Contact")}</option>
            <option value="custom">{say("فورم من عندك|A form of your own|טופס משלך")}</option>
          </select>
        ));
    }
  };

  return (
    <section className={only ? "space-y-1.5" : "space-y-1.5 rounded-xl border border-accent-400/25 bg-accent-500/6 p-2.5"} aria-label={title ?? say("الأساسي|The basics|הבסיס")} data-testid={testId} data-kind={node.type}>
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-xs font-semibold text-white/85">{title ?? say("الأساسي|The basics|הבסיס")}</h3>
        {anyLook ? <span className="text-[10px] text-white/40" data-testid="studio-basics-screen">{SCREEN_LABEL[on]()}</span> : null}
      </div>
      {list.map(field)}
    </section>
  );
}
