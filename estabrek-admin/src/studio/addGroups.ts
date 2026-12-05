/**
 * What the Add panel offers in its long list, group by group: each thing's kind, its name and its sign
 * (AddPanel.tsx draws it, behind its doors or as the list; the editor's one search finds it by name, commands.ts).
 */
import { tr } from "../lib/words";
import { adminLang } from "../lib/lang";
import { typeLabel } from "./treeIndex";
import type { AddKind } from "./insert";
import { REFERENCE_SECTIONS } from "./referenceSections";
import { LIVE_GROUPS, LIVE_SECTIONS } from "./liveSections";
import { say } from "./say";

export const ADD_GROUPS: Array<{ key: string; title: () => string; kinds: Array<[AddKind, () => string, string]> }> = [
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

/** Everything the long list offers, by name and sign, with its group (the editor's one search, commands.ts). */
export function addCatalog(): Array<{ kind: AddKind; name: string; mark: string; group: string; groupKey: string }> {
  return ADD_GROUPS.flatMap((g) => g.kinds.map(([kind, name, mark]) => ({ kind, name: name(), mark, group: g.title(), groupKey: g.key })));
}
