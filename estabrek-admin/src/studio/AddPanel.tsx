/**
 * The editor's Add panel (like Wix's): sections, ready blocks, words, pictures and clips,
 * drawings, 3D, the store's own blocks, and motions for what's selected. A click adds next
 * to the selection (before, after or inside it, as chosen at the top); dragging onto the
 * page puts it where it's dropped (between sections, inside a place, or over a section).
 * In the editor's one panel it stands behind doors (addDoors.ts): what is added most, then a door for each kind.
 */
import { useState, type ReactNode } from "react";
import type { PageTreeNode } from "../api/pages.api";
import { tr } from "../lib/words";
import { hasPreset, presetsFor, type Motion, type MotionPreset } from "./look";
import { SplitPicker } from "./StudioTreePanels";
import { typeLabel } from "./treeIndex";
import type { AddKind, Where } from "./insert";
import { REFERENCE_SECTIONS } from "./referenceSections";
import { LIVE_GROUPS, LIVE_SECTIONS } from "./liveSections";
import { adminLang } from "../lib/lang";
import { say } from "./say";
import { LIB_ITEMS, LIB_KIND_NAME, libName, type LibKind } from "./library";
import { libFilter } from "./LibraryBrowser";
import { ADD_DOORS, DOOR_FOR_THE_REST, NAMED_KINDS, addCounts, doorPicture, noteAdd, partKinds, quickAdds, recentAdds, type AddDoor, type DoorKey, type DoorPart } from "./addDoors";

const GROUPS: Array<{ key: string; title: () => string; kinds: Array<[AddKind, () => string, string]> }> = [
  { key: "commerce", title: () => tr("المتجر والسلة", "Shop and cart"), kinds: [["shop", () => typeLabel("shop"), "▦"], ["cartItems", () => typeLabel("cartItems"), "▤"], ["cartSummary", () => typeLabel("cartSummary"), "Σ"], ["cartCheckout", () => typeLabel("cartCheckout"), "✓"]] },
  // Forty sections on the forty new drawn backgrounds (liveSections.ts), in three groups; their words carry their own Hebrew.
  ...LIVE_GROUPS.map(([group, title]) => ({ key: `live-${group}`, title: () => title[adminLang()], kinds: LIVE_SECTIONS.filter(s => s.group === group).map(s => [s.kind, () => s.name[adminLang()], "✺"] as [AddKind, () => string, string]) })),
  { key: "references", title: () => tr("إلهام القوالب", "Template inspiration"), kinds: REFERENCE_SECTIONS.map(reference => [reference.kind, () => tr(reference.name.ar, reference.name.en), "✦"]) },
  {
    key: "ready",
    title: () => tr("أقسام جاهزة", "Ready sections"),
    kinds: [
      ["section", () => tr("قسم فاضي", "Empty section"), "▭"],
      ["ready-intro", () => tr("عنوان ونص وزر", "Heading, text and button"), "☰"],
      ["ready-split", () => tr("صورة وكلام", "Picture and words"), "◧"],
      ["ready-video", () => tr("فيديو افتتاحي بطبقة وعنوان", "Video hero with overlay"), "▶"],
      ["ready-model3d", () => tr("عرض منتج ثلاثي الأبعاد", "3D product showcase"), "◇"],
      ["ready-lantern", () => tr("فانوس ثلاثي الأبعاد ويراعات", "3D lantern and fireflies"), "✺"],
      ["ready-gallery", () => tr("معرض صور", "Picture gallery"), "▦"],
      ["ready-header", () => tr("هيدر: الاسم والقائمة والبحث", "Header: name, menu, search"), "⎺"],
      ["ready-footer", () => tr("فوتر: عنّا وروابط", "Footer: about and links"), "⎽"],
      ["ready-scroll-video", () => say("فيديو بيمشي مع السكرول وفصول|Video that plays with the scroll, in chapters|וידאו שזז עם הגלילה, בפרקים"), "⏯"],
      ["ready-scroll-story", () => say("صورة ثابتة والبطاقات بتمر فوقها|Held picture with cards scrolling over|תמונה קבועה וכרטיסים שגוללים מעליה"), "▤"],
      ["ready-scroll-zoom", () => say("صورة بتقرّب وتغمق مع السكرول|Picture that zooms and darkens with the scroll|תמונה שמתקרבת ומתכהה בגלילה"), "⊕"],
      ["ready-cover", () => say("صورة بتثبت واللي بعدها بيغطيها|Picture that stays, then the next section covers it|תמונה שנשארת, והמקטע הבא מכסה אותה"), "⧉"],
      ["ready-portal", () => say("صورة من شبّاك بيكبر مع السكرول|Picture through a window that grows as you scroll|תמונה מבעד לחלון שגדל בגלילה"), "◯"],
      ["ready-orbit", () => say("حلقة بتلف مع السكرول|Ring that turns with the scroll|טבעת שמסתובבת בגלילה"), "↻"],
      ["ready-counters", () => say("أرقام بتعدّ مع السكرول|Numbers that count with the scroll|מספרים שסופרים בגלילה"), "#"],
      ["ready-paint", () => say("قسم بيلوّن الصفحة كلها|Section that colours the whole page|מקטע שצובע את כל הדף"), "◐"],
      ["ready-ring3d", () => say("حلقة كروت 3D بتلفّها بإيدك|3D ring of cards you turn by hand|טבעת קלפים בתלת ממד שמסובבים ביד"), "◎"],
      ["ready-book3d", () => say("كتاب بتقلب صفحاته|A book whose pages turn|ספר שדפיו מתהפכים"), "📖"],
      ["ready-phone3d", () => say("موبايل 3D بيلف مع السكرول|3D phone turning with the scroll|טלפון בתלת ממד שמסתובב בגלילה"), "▯"],
    ],
  },
  {
    key: "text",
    title: () => tr("كلام وأزرار", "Words and buttons"),
    kinds: [
      ["heading", () => typeLabel("heading"), "H"],
      ["text", () => typeLabel("text"), "¶"],
      ["button", () => typeLabel("button"), "⬭"],
    ],
  },
  {
    key: "media",
    title: () => tr("صور وفيديو", "Pictures and video"),
    kinds: [
      ["image", () => typeLabel("image"), "▣"],
      ["video", () => typeLabel("video"), "▶"],
      ["slider", () => typeLabel("slider"), "⇆"],
      ["showcase", () => typeLabel("showcase"), "▥"],
      ["filterGallery", () => typeLabel("filterGallery"), "▦"],
      ["deck", () => typeLabel("deck"), "▣"],
      ["scrollScene", () => typeLabel("scrollScene"), "⏯"],
      ["instrument", () => typeLabel("instrument"), "♫"],
      ["chart", () => typeLabel("chart"), "▤"],
      ["clock", () => typeLabel("clock"), "◷"],
    ],
  },
  {
    key: "shapes",
    title: () => tr("رسومات وزينة", "Drawings and decoration"),
    kinds: [
      ["svg", () => tr("رسمة أو شكل", "Drawing or shape"), "✿"],
      ["icon", () => typeLabel("icon"), "♥"],
      ["lottie", () => typeLabel("lottie"), "◎"],
      ["rive", () => typeLabel("rive"), "◈"],
      ["divider", () => typeLabel("divider"), "—"],
      ["spacer", () => typeLabel("spacer"), "↕"],
    ],
  },
  {
    key: "more",
    title: () => tr("3D والمتجر", "3D and the store"),
    kinds: [
      ["glScene", () => typeLabel("glScene"), "✨"],
      ["game", () => typeLabel("game"), "🎮"],
      ["model3d", () => typeLabel("model3d"), "◆"],
      ["product360", () => typeLabel("product360"), "⟳"],
      ["columns", () => typeLabel("columns"), "▥"],
      ["stack", () => tr("حاوية للعناصر", "Container for objects"), "▣"],
      ["products", () => typeLabel("products"), "▦"],
      ["storyBar", () => typeLabel("storyBar"), "◎"],
      ["scratchCard", () => typeLabel("scratchCard"), "🎟"],
      ["memoryGame", () => typeLabel("memoryGame"), "🃏"],
      ["giftCard", () => typeLabel("giftCard"), "🎁"],
      ["configurator", () => typeLabel("configurator"), "🎨"],
      ["bookingCalendar", () => typeLabel("bookingCalendar"), "📅"],
      ["categories", () => typeLabel("categories"), "▤"],
      ["form", () => typeLabel("form"), "✉"],
    ],
  },
  {
    key: "blocks",
    title: () => tr("بلوكات محتوى", "Content blocks"),
    kinds: [
      ["accordion", () => typeLabel("accordion"), "☰"],
      ["testimonials", () => typeLabel("testimonials"), "❝"],
      ["pricing", () => typeLabel("pricing"), "₪"],
      ["schedule", () => typeLabel("schedule"), "◷"],
      ["comparison", () => typeLabel("comparison"), "▤"],
      ["team", () => typeLabel("team"), "☺"],
      ["logos", () => typeLabel("logos"), "◎"],
      ["alert", () => typeLabel("alert"), "!"],
      ["marquee", () => typeLabel("marquee"), "⇢"],
    ],
  },
  {
    key: "interactive",
    title: () => tr("تفاعلية", "Interactive"),
    kinds: [
      ["tabs", () => typeLabel("tabs"), "▭"],
      ["countdown", () => typeLabel("countdown"), "⏱"],
      ["beforeAfter", () => typeLabel("beforeAfter"), "◧"],
      ["hotspots", () => typeLabel("hotspots"), "◉"],
      ["map", () => typeLabel("map"), "⌖"],
      ["popup", () => typeLabel("popup"), "▣"],
      ["search", () => typeLabel("search"), "⌕"],
      ["menu", () => typeLabel("menu"), "≡"],
      ["flipBox", () => typeLabel("flipBox"), "⟲"],
      ["headline", () => typeLabel("headline"), "✎"],
      ["toc", () => typeLabel("toc"), "☷"],
      ["share", () => typeLabel("share"), "⤴"],
      ["progress", () => typeLabel("progress"), "▬"],
    ],
  },
];

const WHERE: Array<[Where, () => string]> = [
  ["before", () => tr("قبله", "Before")],
  ["after", () => tr("بعده", "After")],
  ["inside", () => tr("جوّاه / فوقه", "Inside / over it")],
];

/** A kind's name and sign, wherever the long list keeps it. */
const KIND_INFO = new Map<string, readonly [name: () => string, mark: string]>(GROUPS.flatMap((g) => g.kinds.map(([k, name, mark]) => [k, [name, mark] as const] as const)));

export function AddPanel({ where, canWhere, target, busy, can, onWhere, onAdd, onDragKind, onSplit, motionNode, motion, onMotion, onBrowse, onDynamic, doors = false, onDoors, onTemplates, extraStore, extraMine }: {
  where: Where;
  /** Which places are open for the selection. */
  canWhere: Record<Where, boolean>;
  /** What it's added next to ("Seasons", or "the end of the page"). */
  target: string;
  busy: boolean;
  /** Whether a kind can go where chosen. */
  can: (kind: AddKind) => boolean;
  onWhere: (w: Where) => void;
  onAdd: (kind: AddKind) => void;
  onDragKind: (kind: AddKind | null) => void;
  /** A new section with columns (`widths`). */
  onSplit: (widths: number[]) => void;
  /** What a motion goes on (the selected element, or a piece of a section), and its motion now. */
  motionNode: PageTreeNode | null;
  motion: Motion | undefined;
  onMotion: (p: MotionPreset) => void;
  /** Opens the theme library to browse (LibraryBrowser). */
  onBrowse?: () => void;
  /** Opens the dynamic theme maker (DynamicThemeDialog). */
  onDynamic?: () => void;
  /**
   * The panel behind doors (addDoors.ts): it opens on what is added most, what was added last and the doors, each
   * showing its own things. Without it, the long list as it was. `onDoors`: the owner asks for the other one.
   */
  doors?: boolean;
  onDoors?: (on: boolean) => void;
  /** Opens the templates gallery (the «قوالب كاملة» door). */
  onTemplates?: () => void;
  /** What the editor adds of the store's own beside the lists: behind «منتجات ومتجر», and behind «بلوكاتي المحفوظة». */
  extraStore?: ReactNode;
  extraMine?: ReactNode;
}) {
  const [q, setQ] = useState("");
  const [door, setDoor] = useState<DoorKey | null>(null);
  const [whereOpen, setWhereOpen] = useState(false);
  const [part, setPart] = useState<string | null>(null);
  const [recent, setRecent] = useState<string[]>(recentAdds);
  const [counts, setCounts] = useState<Record<string, number>>(addCounts);
  const find = q.trim().toLowerCase();
  const groups = GROUPS.map(g => ({ ...g, kinds: find ? g.kinds.filter(([k, name]) => name().toLowerCase().includes(find) || k.toLowerCase().includes(find) || g.title().toLowerCase().includes(find)) : g.kinds })).filter(g => g.kinds.length);
  // A search finds the theme library's pieces too (the first ones; the library shows them all).
  const libFound = find.length >= 2 ? libFilter(LIB_ITEMS, "all", "", find) : [];
  if (libFound.length) groups.unshift({ key: "library", title: () => say(`من المكتبة (${libFound.length})|From the library (${libFound.length})|מהספרייה (${libFound.length})`), kinds: libFound.slice(0, 16).map(i => [`lib:${i.id}` as LibKind, () => `${libName(i)} · ${say(LIB_KIND_NAME[i.kind] ?? i.kind)}`, i.kind === "site" ? "◈" : "❖"] as [AddKind, () => string, string]) });
  const sites = LIB_ITEMS.filter(i => i.kind === "site").length;
  const add = (kind: AddKind) => {
    // What this browser adds is remembered either way (the doors' first screen is made of it).
    setRecent(noteAdd(kind));
    setCounts(addCounts());
    onAdd(kind);
  };

  const whereButtons = (
    <div className="flex gap-1" role="group" aria-label={tr("مكان الإضافة", "Where it's added")} data-testid="studio-add-where">
      {WHERE.map(([w, name]) => (
        <button
          key={w}
          type="button"
          disabled={!canWhere[w]}
          aria-pressed={where === w}
          onClick={() => onWhere(w)}
          className={`flex-1 rounded-lg px-1.5 py-1 text-[11px] disabled:opacity-30 ${where === w ? "bg-accent-500/30 text-white" : "bg-white/6 text-white/70 hover:bg-white/10"}`}
          data-where={w}
        >
          {name()}
        </button>
      ))}
    </div>
  );
  const whereHint = <p className="text-[10px] leading-4 text-white/35">{tr("كبسة بتضيف هون، أو اسحب لأي مكان بالصفحة: بين قسمين، لجوّا خلية، أو فوق قسم.", "Click to add here, or drag anywhere on the page: between two sections, into a cell, or over a section.")}</p>;
  const libraryButton = onBrowse ? (
    <button type="button" disabled={busy} onClick={onBrowse} className="flex w-full items-center gap-2 rounded-xl border border-fuchsia-400/30 bg-linear-to-r from-fuchsia-500/15 to-cyan-500/10 px-3 py-2.5 text-start text-xs text-white hover:from-fuchsia-500/25 disabled:opacity-40" data-testid="studio-lib-browse">
      <span className="text-base" aria-hidden="true">◈</span>
      <span className="min-w-0 flex-1">
        <span className="block font-medium">{say("مكتبة الثيمات|The theme library|ספריית העיצובים")}</span>
        <span className="block text-[10px] text-white/55">{say(`${sites} موقع كامل و${LIB_ITEMS.length - sites} قسم، كلامها وألوانها إلك|${sites} whole websites and ${LIB_ITEMS.length - sites} sections, their words and colours yours|${sites} אתרים שלמים ו-${LIB_ITEMS.length - sites} מקטעים, המילים והצבעים שלך`)}</span>
      </span>
    </button>
  ) : null;
  const dynamicButton = onDynamic ? (
    <button type="button" disabled={busy} onClick={onDynamic} className="flex w-full items-center gap-2 rounded-xl border border-amber-300/30 bg-linear-to-r from-amber-400/15 to-fuchsia-500/10 px-3 py-2.5 text-start text-xs text-white hover:from-amber-400/25 disabled:opacity-40" data-testid="studio-dynamic-open">
      <span className="text-base" aria-hidden="true">◐</span>
      <span className="min-w-0 flex-1">
        <span className="block font-medium">{say("اعملي ثيم ديناميكي|Make a dynamic theme|יצירת ערכה דינמית")}</span>
        <span className="block text-[10px] text-white/55">{say("صفحة بتغيّر شكلها كله بكبسة: جاهزة أو مولّدة، وكل شي فيها بيتعدّل|A page that changes its whole look in a press: ready or generated, all of it editable|דף שמחליף את כל המראה בלחיצה: מוכן או נוצר, והכול ניתן לעריכה")}</span>
      </span>
    </button>
  ) : null;
  const searchBox = <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={tr("دوّر على قسم أو عنصر…", "Find a section or element…")} aria-label={tr("دوّر على قسم أو عنصر", "Find a section or element")} className="w-full rounded-lg border border-white/10 bg-surface-925 px-2.5 py-1.5 text-xs text-white placeholder:text-white/35" data-testid="studio-add-search" />;
  /** One thing to add: pressed, it is added where chosen; dragged, where it is dropped. */
  const item = (k: AddKind, name: () => string, mark: string, look: "row" | "tile" = "row", testId = "studio-add-item") => {
    const ok = !busy && can(k);
    return (
      <button
        key={k}
        type="button"
        disabled={!ok}
        draggable={!busy}
        onDragStart={(e) => {
          e.dataTransfer.setData("text/plain", k);
          e.dataTransfer.effectAllowed = "copy";
          onDragKind(k);
        }}
        onDragEnd={() => onDragKind(null)}
        onClick={() => add(k)}
        className={look === "tile"
          ? "flex cursor-grab flex-col items-center gap-0.5 rounded-xl border border-white/10 bg-white/4 px-1 py-1.5 text-[11px] text-white/85 hover:bg-white/8 disabled:cursor-not-allowed disabled:opacity-35"
          : "flex cursor-grab items-center gap-1.5 truncate rounded-lg border border-white/8 px-2 py-2 text-start text-[11px] text-white/80 hover:bg-white/6 disabled:cursor-not-allowed disabled:opacity-35"}
        data-testid={testId}
        data-kind={k}
        title={name()}
      >
        <span className={look === "tile" ? "text-base leading-5 text-accent-200" : "w-4 shrink-0 text-center text-white/45"} aria-hidden="true">{mark}</span>
        <span className="max-w-full truncate">{name()}</span>
      </button>
    );
  };
  const groupSection = (g: (typeof groups)[number]) => (
    <section key={g.key} className="space-y-1.5" aria-label={g.title()} data-add-group={g.key}>
      <h3 className="text-[11px] font-medium text-white/60">{g.title()}</h3>
      <div className="grid grid-cols-2 gap-1">
        {g.kinds.map(([k, name, mark]) => item(k, name, mark))}
      </div>
      {g.key === "ready" ? (
        <div className="space-y-1 pt-1">
          <div className="text-[10px] text-white/40">{tr("قسم بأعمدة", "A section with columns")}</div>
          <SplitPicker busy={busy || !can("section")} onPick={onSplit} testId="studio-add-split" />
        </div>
      ) : null}
    </section>
  );
  const motionSection = (
    <section className="space-y-1.5" aria-label={tr("حركة", "Motion")} data-testid="studio-add-motion">
      <h3 className="text-[11px] font-medium text-white/60">{tr("حركة للمحدد", "Motion for the selection")}</h3>
      {motionNode ? (
        <div className="grid grid-cols-2 gap-1">
          {presetsFor(motionNode.type, motionNode).map((p) => {
            const on = hasPreset(motion, p);
            return (
              <button key={p.key} type="button" disabled={busy} aria-pressed={on} onClick={() => onMotion(p)} className={`truncate rounded-lg border px-2 py-1.5 text-start text-[11px] ${on ? "border-accent-400/70 bg-accent-500/15 text-white" : "border-white/8 text-white/75 hover:bg-white/5"} disabled:opacity-40`} data-preset={p.key} title={p.label()}>
                {p.label()}
              </button>
            );
          })}
        </div>
      ) : (
        <p className="text-[11px] leading-5 text-white/40">{tr("اختار عنصر بالصفحة لتعطيه حركة.", "Select something on the page to give it motion.")}</p>
      )}
    </section>
  );

  /** The long list and the doors, a press away from each other (kept by the editor for this browser). */
  const styleSwitch = (to: "doors" | "list") => (onDoors ? (
    <button type="button" onClick={() => onDoors(to === "doors")} className="w-full rounded-lg px-2 py-1.5 text-center text-[11px] text-white/50 hover:bg-white/6 hover:text-white" data-testid="studio-add-style" data-to={to}>
      {to === "doors"
        ? say("▦ رجوع للأبواب (القليل أول)|▦ Back to the doors (a few things first)|▦ חזרה לדלתות (מעט קודם)")
        : say("☰ كل شي بقائمة وحدة طويلة|☰ Everything in one long list|☰ הכול ברשימה ארוכה אחת")}
    </button>
  ) : null);

  if (!doors) {
    return (
      <div className="space-y-4" data-testid="studio-add-panel">
        {styleSwitch("doors")}
        <div className="space-y-1.5 rounded-xl border border-white/8 p-2">
          <div className="text-[11px] text-white/50">
            {tr("بينضاف", "Adds")} <span className="text-white/80">{target}</span>
          </div>
          {whereButtons}
          {whereHint}
        </div>
        {libraryButton}
        {dynamicButton}
        {searchBox}
        {find && !groups.length ? <p className="text-[11px] text-white/45">{tr("ما في نتائج.", "No results.")}</p> : null}
        {groups.map(groupSection)}
        {motionSection}
      </div>
    );
  }

  // Behind doors: where it goes in one line, the search, then the first screen, a door's own, or what was found.
  const open = door ? ADD_DOORS.find((d) => d.key === door) ?? null : null;
  const choices = WHERE.filter(([w]) => canWhere[w]).length;
  const known = (k: string) => KIND_INFO.get(k) ?? null;
  const groupKinds = (g: string) => GROUPS.find((x) => x.key === g)?.kinds.map(([k]) => k as string) ?? [];
  const listOf = (p: DoorPart) => partKinds(p, groupKinds, NAMED_KINDS).filter((k) => known(k));
  // Whatever of the long list no door claims (a thing added to it later): behind one door, under its own heading.
  const claimed = new Set(ADD_DOORS.flatMap((d) => d.parts.flatMap(listOf)));
  const rest = [...KIND_INFO.keys()].filter((k) => !claimed.has(k));
  const countOf = (d: AddDoor) => d.parts.reduce((n, p) => n + listOf(p).length, 0) + (d.key === DOOR_FOR_THE_REST ? rest.length : 0);
  const kindItems = (list: readonly string[], look: "row" | "tile" = "row", testId?: string) => list.map((k) => { const info = known(k)!; return item(k as AddKind, info[0], info[1], look, testId); });
  const quick = quickAdds((k) => Boolean(known(k)), counts);
  const lately = recent.filter((k) => known(k) && !quick.includes(k)).slice(0, 4);
  const shownPart = open ? open.parts.find((p) => p.key === part) ?? open.parts[0] ?? null : null;
  return (
    <div className="space-y-3" data-testid="studio-add-panel" data-doors="" data-door={open?.key} data-part={open && open.parts.length > 1 ? shownPart?.key : undefined}>
      <div className="space-y-1.5 rounded-xl bg-white/4 px-2 py-1.5" data-testid="studio-add-where-line">
        <div className="flex items-center justify-between gap-2 text-[11px] text-white/55">
          <span className="min-w-0 truncate">{tr("بينضاف", "Adds")} <span className="text-white/85">{target}</span></span>
          {choices > 1 ? (
            <button type="button" aria-expanded={whereOpen} onClick={() => setWhereOpen((v) => !v)} className="shrink-0 rounded-md px-1.5 py-0.5 text-accent-200 hover:bg-white/8" data-testid="studio-add-where-change">
              {whereOpen ? say("تمام|Done|סיום") : say("تغيير|Change|שינוי")}
            </button>
          ) : null}
        </div>
        {whereOpen ? <>{whereButtons}{whereHint}</> : null}
      </div>
      {searchBox}
      {find ? (
        <>
          {!groups.length ? <p className="text-[11px] text-white/45">{tr("ما في نتائج.", "No results.")}</p> : null}
          {groups.map(groupSection)}
        </>
      ) : open ? (
        <>
          <div className="flex items-center gap-1">
            <button type="button" onClick={() => setDoor(null)} className="rounded-lg px-1.5 py-1 text-[11px] text-white/60 hover:bg-white/6 hover:text-white" data-testid="studio-add-doors-back">
              <span className="inline-block ltr:-scale-x-100" aria-hidden="true">→</span> {say("كل الأبواب|All the doors|כל הדלתות")}
            </button>
            <h3 className="min-w-0 flex-1 truncate text-xs font-semibold text-white/85">{say(open.name)}</h3>
          </div>
          {open.parts.length > 1 ? (
            // A door with much behind it: one part of it at a time.
            <div className="flex flex-wrap gap-1" role="tablist" aria-label={say(open.name)}>
              {open.parts.map((p) => (
                <button key={p.key} type="button" role="tab" aria-selected={shownPart?.key === p.key} onClick={() => setPart(p.key)} className={`rounded-full px-2 py-1 text-[11px] ${shownPart?.key === p.key ? "bg-accent-500 text-white" : "bg-white/6 text-white/70 hover:bg-white/10"}`} data-testid="studio-add-part" data-part={p.key}>
                  {say(p.name)} <span className="opacity-60">{listOf(p).length}</span>
                </button>
              ))}
            </div>
          ) : null}
          {open.key === "library" ? <>{libraryButton}{dynamicButton}</> : null}
          {shownPart ? (
            <section className="space-y-1.5" aria-label={say(shownPart.name)} data-add-part={shownPart.key}>
              <div className="grid grid-cols-2 gap-1">{kindItems(listOf(shownPart))}</div>
              {shownPart.key === "ready" ? (
                <div className="space-y-1 pt-1">
                  <div className="text-[10px] text-white/40">{tr("قسم بأعمدة", "A section with columns")}</div>
                  <SplitPicker busy={busy || !can("section")} onPick={onSplit} testId="studio-add-split" />
                </div>
              ) : null}
            </section>
          ) : null}
          {open.key === DOOR_FOR_THE_REST && rest.length ? (
            <section className="space-y-1.5" aria-label={say("غيره|Other|אחר")} data-add-part="rest">
              <h3 className="text-[11px] font-medium text-white/60">{say("غيره|Other|אחר")}</h3>
              <div className="grid grid-cols-2 gap-1">{kindItems(rest)}</div>
            </section>
          ) : null}
          {open.key === "decor" ? motionSection : null}
          {open.key === "store" ? extraStore : null}
          {open.key === "mine" ? extraMine : null}
        </>
      ) : (
        <>
          <section className="space-y-1.5" aria-label={say("الأكثر استعمالاً|Added most|הנפוצים ביותר")} data-testid="studio-add-quick">
            <h3 className="text-[11px] font-medium text-white/60">{say("الأكثر استعمالاً|Added most|הנפוצים ביותר")}</h3>
            <div className="grid grid-cols-3 gap-1">{kindItems(quick, "tile")}</div>
          </section>
          {lately.length ? (
            <section className="space-y-1.5" aria-label={say("آخر شي انضاف|Added last|נוספו לאחרונה")} data-testid="studio-add-recent">
              <h3 className="text-[11px] font-medium text-white/60">{say("آخر شي انضاف|Added last|נוספו לאחרונה")}</h3>
              <div className="grid grid-cols-2 gap-1">{kindItems(lately, "row", "studio-add-recent-item")}</div>
            </section>
          ) : null}
          <section className="space-y-1.5" aria-label={say("كل شي، بأبواب|Everything, by door|הכול, לפי דלתות")} data-testid="studio-add-doors">
            <h3 className="text-[11px] font-medium text-white/60">{say("كل شي، بأبواب|Everything, by door|הכול, לפי דלתות")}</h3>
            <div className="grid grid-cols-2 gap-1">
              {ADD_DOORS.map((d) => {
                const count = countOf(d);
                const act = d.key === "templates" ? onTemplates : undefined;
                const picture = doorPicture(d.key, adminLang());
                if (d.key === "templates" && !onTemplates) return null;
                if (d.key === "library" && !onBrowse && !onDynamic) return null;
                if (d.key === "mine" && !extraMine) return null;
                return (
                  <button
                    key={d.key} type="button" disabled={busy && Boolean(act)} title={`${say(d.name)}: ${say(d.hint)}`} onClick={() => { if (act) return act(); setPart(null); setDoor(d.key); }}
                    className="overflow-hidden rounded-xl border border-white/10 bg-white/5 text-start hover:border-accent-400/60 disabled:opacity-40"
                    data-testid="studio-add-door" data-door={d.key}
                  >
                    {/* (The picture keeps its shape where the panel is wider: a phone's sheet.) */}
                    <span className="relative block aspect-[11/4] bg-white/6">
                      {/* Its sign shows until (and unless) its picture does. */}
                      <span className="absolute inset-0 grid place-items-center text-lg text-accent-200" aria-hidden="true">{d.icon}</span>
                      {picture ? <img src={picture} alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover" onError={(e) => { e.currentTarget.style.display = "none"; }} data-testid="studio-add-door-picture" /> : null}
                      {/* (Its own colours, whatever the picture and the admin's skin: it sits on the picture.) */}
                      {count ? <span className="absolute end-1 top-1 rounded-full px-1.5 text-[10px] leading-4" style={{ background: "rgba(20,16,24,.72)", color: "#fff" }} data-testid="studio-add-door-count">{count}</span> : null}
                    </span>
                    <span className="block truncate px-2 py-1 text-[11px] font-medium leading-4 text-white/85">{say(d.name)}</span>
                  </button>
                );
              })}
            </div>
          </section>
          {styleSwitch("list")}
        </>
      )}
    </div>
  );
}
