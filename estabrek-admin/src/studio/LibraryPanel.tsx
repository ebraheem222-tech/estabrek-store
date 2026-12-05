/**
 * The owner's theme library in the editor (docs/themes-library-plan.ar.md): its pieces in the Add panel ("من
 * المكتبة"), and a piece's panel — the store's name for the piece's made-up one, the piece's words in the owner's
 * (each text as the library wrote it, in the language being edited), and its colours (a whole colour family from one
 * colour, or the store theme's accent; or one colour as the library wrote it), and where a part of it picked on the
 * page leads when pressed (its buttons lead nowhere as the library made them), and the owner's picture in place of a
 * drawing of it picked on the page (the library holds no picture: it draws them). And the piece in the languages of
 * the store being edited, with a press (plan 5.5), its direction following the language. The shop draws it (LibBlock.tsx).
 */
import { useEffect, useMemo, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { listPages } from "../api/pages.api";
import { pagesAiStatus, pieceWords } from "../api/ai.api";
import { getApiErrorMessage } from "../api/http";
import { languagesOf } from "../lib/storeLanguages";
import { useProducts } from "../hooks/useCatalog";
import type { PageDraftOp, PageTreeNode } from "../api/pages.api";
import type { Lang } from "../lib/lang";
import { MediaLibraryModal } from "../components/media/MediaLibraryModal";
import { useSettings } from "../hooks/useSettings";
import { libDirOf, libJobBatches, libLangState, libOwnWord, libTranslateJobs, withLibTranslations, withoutLibTranslations, type LibWordJob, type LibWordsStore, LIB_ACTIONS_LIMIT, libActionsOf, libBagButtons, withLibAction, type LibAction, LIB_KIND_NAME, LIB_LINKS_LIMIT, LIB_PICTURES_LIMIT, LIB_PRODUCTS_LIMIT, LIB_FORMS_LIMIT, guessLibCard, libFormPart, libFormsOf, libProductsOf, withLibForm, withLibProduct, type LibCardPart, type LibCatalogProduct, type LibFormBind, type LibProductBind, libDetails, libItemOf, libLinkPages, libLinkPart, libLinksOf, libName, libPicturePart, libPicturesOf, tidyLibLink, tidyLibPicture, withLibLink, withLibPicture, withLibWord, type LibDetails, type LibLinkPage, type LibPicture } from "./library";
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

/** The pages every shop has (the shop's own routes), a press away for a part's link; a store's own pages come after them (libLinkPages). */
const QUICK_LINKS: ReadonlyArray<readonly [string, string]> = [
  ["/", "الرئيسية|Home|בית"], ["/shop", "المتجر|Shop|חנות"], ["/cart", "السلة|Cart|עגלה"], ["/about", "عن المتجر|About|אודות"], ["/contact", "تواصل|Contact|צור קשר"],
];

/**
 * A part of the piece picked on the page (a text, a button, a canvas): the words it shows or draws, offered first,
 * so a click on them is one step from changing them (before: a canvas was only a "box"). And its place among the
 * piece's own elements (`path`: "~div.1.main.1.a.2"), by which the piece keeps where it leads, and the owner's
 * picture in place of it when it is a drawing or a picture.
 */
export type LibPart = {
  words: ReadonlyArray<{ src: string; shown: string }>;
  drawing?: "canvas" | "svg";
  path?: string;
  /** What the part picked is (a box: a card), and the parts inside it: a card takes one of the store's products. */
  kind?: LibCardPart["kind"];
  inside?: readonly LibCardPart[];
};

const QUICK_HREFS: ReadonlySet<string> = new Set(QUICK_LINKS.map(([href]) => href));

/**
 * The store being edited, for the piece in its languages: the languages that store offers and its main one (never a
 * fixed list: the editor serves any store), whether its words helper is on (the "page writer" AI switch; "wait":
 * still being asked), and the call that translates a batch of texts (the same keys back).
 */
export type LibStoreLangs = {
  langs: { enabled: readonly Lang[]; main: Lang };
  ai: "on" | "off" | "wait";
  ask: (body: { from: Lang; to: Lang; keep?: string[]; texts: Record<string, string> }) => Promise<Record<string, string>>;
};
const LANG_WORD: Record<Lang, string> = { ar: "العربي|Arabic|ערבית", en: "الإنجليزي|English|אנגלית", he: "العبري|Hebrew|עברית" };
type LangRun =
  | { state: "working"; to: Lang; done: number; total: number }
  | { state: "done"; added: number; left: number; unasked: number; error?: string; turned: boolean; put: Array<{ to: Lang; put: Array<{ job: LibWordJob; text: string }> }> };

/** This store's languages and its words helper, asked of the store. */
function useLibStoreLangs(): LibStoreLangs | undefined {
  const settings = useSettings().data;
  const ai = useQuery({ queryKey: ["ai-pages-status"], queryFn: pagesAiStatus, staleTime: 60_000, retry: false });
  const header = settings?.header;
  return useMemo(() => {
    if (!settings) return undefined;
    const l = languagesOf(header);
    return {
      langs: { enabled: l.enabled, main: l.default },
      ai: ai.isSuccess ? (ai.data.pageWriter ? "on" : "off") : ai.isError ? "off" : "wait",
      ask: async (body) => {
        try {
          return (await pieceWords(body)).texts;
        } catch (e) {
          throw new Error(getApiErrorMessage(e));
        }
      },
    };
  }, [settings, header, ai.isSuccess, ai.isError, ai.data?.pageWriter]);
}

/** The piece's own panel in the editor (the whole piece picked): with this store's languages for its words. */
export function LibraryPiecePanel(props: Omit<Parameters<typeof LibraryPanel>[0], "store">) {
  return <LibraryPanel {...props} store={useLibStoreLangs()} />;
}

/**
 * The piece's panel for a part picked on the page, in the editor: with this store's own pages for the part's link.
 * The editor serves any store, so its pages are asked of the store (the same list the pages screen shows).
 */
export function LibraryPartPanel(props: Omit<Parameters<typeof LibraryPanel>[0], "pages" | "catalog" | "accountsOn" | "store">) {
  const store = useLibStoreLangs();
  const pages = useQuery({ queryKey: ["pages"], queryFn: listPages, staleTime: 60_000, retry: false });
  const own = useMemo(() => libLinkPages(pages.data, QUICK_HREFS), [pages.data]);
  // This store's own products (the ones on sale), for a card of the piece to show.
  const products = useProducts("active");
  const catalog = useMemo<LibCatalogProduct[] | undefined>(() => products.data?.map((x) => ({ id: x.id, title: x.title, image: x.summary?.thumbUrl ?? null })), [products.data]);
  // Whether this store has shopper accounts at all (an account button leads nowhere in one that doesn't).
  const settings = useSettings().data;
  return <LibraryPanel {...props} pages={own} catalog={catalog} catalogFailed={products.isError} accountsOn={settings ? settings.customerAccountsEnabled === true : undefined} store={store} />;
}

export function LibraryPanel({ node, lang, busy, onOps, part, shopOrigin, pages, catalog, catalogFailed, accountsOn, store }: {
  node: PageTreeNode;
  lang: Lang;
  busy: boolean;
  onOps: Ops;
  part?: LibPart;
  /** The shop's address: a picture of the shop's own (/uploads/…) is shown from there. */
  shopOrigin?: string;
  /** This store's own pages, for a part's link (libLinkPages). */
  pages?: readonly LibLinkPage[];
  /** This store's own products, for a card to show one (undefined: still loading). */
  catalog?: readonly LibCatalogProduct[];
  catalogFailed?: boolean;
  /** This store has shopper accounts (undefined: not known yet). */
  accountsOn?: boolean;
  /** This store's languages and its words helper, for the piece in the store's languages (undefined: not offered). */
  store?: LibStoreLangs;
}) {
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
  // The piece in the store's languages: a run of translating, what it put (to take it back by), and the props as
  // they are when it ends (the owner may have changed the piece while it ran).
  const [run, setRun] = useState<LangRun | null>(null);
  const stopRun = useRef(false);
  const mounted = useRef(true);
  const propsNow = useRef(p);
  useEffect(() => { propsNow.current = p; });
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; stopRun.current = true; }; }, []);
  const wordsStore = useMemo<LibWordsStore | null>(() => (store ? { main: store.langs.main, edited: lang, brand: item?.brand || undefined } : null), [store, lang, item?.brand]);
  const ownWords = p.words, ownPictures = p.pictures, ownForms = p.forms;
  const langStates = useMemo(
    () => (store && wordsStore ? store.langs.enabled.map((l) => ({ lang: l, ...libLangState({ words: ownWords, pictures: ownPictures, forms: ownForms }, words, l, wordsStore) })) : []),
    [store, wordsStore, words, ownWords, ownPictures, ownForms],
  );
  // Where the part picked leads: kept on the button or the link that holds it (its words picked: the whole button leads).
  const linkAt = part?.path?.startsWith("~") ? libLinkPart(part.path) : null;
  const [linkNote, setLinkNote] = useState<"bad" | "full" | null>(null);
  useEffect(() => setLinkNote(null), [linkAt]);
  // What the button picked does of the store's own: choosing a product for "into the bag", and what went wrong.
  const [adding, setAdding] = useState(false);
  const [actQ, setActQ] = useState("");
  const [actNote, setActNote] = useState<"full" | null>(null);
  useEffect(() => { setAdding(false); setActQ(""); setActNote(null); }, [linkAt]);
  // The owner's picture in place of the drawing (or the picture) picked.
  const picAt = part?.path?.startsWith("~") ? libPicturePart(part.path) : null;
  const [picNote, setPicNote] = useState<"bad" | "full" | null>(null);
  const [picOpen, setPicOpen] = useState(false);
  useEffect(() => { setPicNote(null); setPicOpen(false); }, [picAt]);
  // The card picked: looking a product up for it, and what went wrong.
  const [cardQ, setCardQ] = useState("");
  const [picking, setPicking] = useState(false);
  const [cardNote, setCardNote] = useState<"full" | null>(null);
  useEffect(() => { setCardQ(""); setPicking(false); setCardNote(null); }, [part?.path]);
  const find2 = cardQ.trim().toLowerCase();
  // The form picked (or the one that holds the part picked): where it goes.
  const formAt = part?.path?.startsWith("~") ? libFormPart(part.path, part.kind, part.inside) : null;
  const [formNote, setFormNote] = useState<"full" | null>(null);
  useEffect(() => setFormNote(null), [formAt]);
  if (!item) return <p className="text-[11px] text-amber-200/80">{say("هالقطعة مش موجودة بالمكتبة.|This piece isn't in the library.|הפריט הזה לא נמצא בספרייה.")}</p>;

  const setProps = (patch: Record<string, unknown>, label = say("تعديل قطعة المكتبة|Edit the library piece|עריכת פריט הספרייה")) =>
    onOps(label, [{ op: "setProps", nodeId: node.id, props: { ...p, ...patch } }]);
  const setWord = (from: string, text: string) =>
    onOps(say("كلام قطعة المكتبة|The library piece's words|המילים של פריט הספרייה"), [{ op: "setProps", nodeId: node.id, props: withLibWord(p, from, lang, text) }]);
  const find = q.trim().toLowerCase();
  // A text's words in the language being edited: the owner's or a translation (the library's English kept beside a
  // translation is the library's still, not a change).
  const ownIn = (w: string) => libOwnWord(own[w], w, lang);
  const found = find ? words.filter((w) => w.toLowerCase().includes(find) || ownIn(w).toLowerCase().includes(find)) : words;
  // What the owner already changed comes first.
  const ordered = [...found.filter((w) => ownIn(w)), ...found.filter((w) => !ownIn(w))];
  const mine = ordered.filter((w) => ownIn(w));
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
    const led = withLibLink(p, linkAt, href ? { href, newTab } : null);
    // A button does one thing: given somewhere to lead, it no longer does one of the store's own.
    const next = led && href ? withLibAction(led, linkAt, null) : led;
    if (!next) return setLinkNote("full");
    setLinkNote(null);
    onOps(linkLabel, [{ op: "setProps", nodeId: node.id, props: next }]);
  };
  const pictures = libPicturesOf(p);
  const pictured = Object.keys(pictures).length;
  const picture = picAt ? pictures[picAt] : undefined;
  const setPicture = (next: LibPicture | null) => {
    if (!picAt) return;
    const props = withLibPicture(p, picAt, next);
    if (!props) return setPicNote("full");
    setPicNote(null);
    onOps(say("صورة مكان رسمة بقطعة المكتبة|A picture in place of a library piece's drawing|תמונה במקום ציור בפריט הספרייה"), [{ op: "setProps", nodeId: node.id, props }]);
  };
  const setPictureSrc = (text: string) => {
    if (!text.trim()) return picture ? setPicture(null) : setPicNote(null);
    const src = tidyLibPicture(text);
    if (!src) return setPicNote("bad");
    setPicture({ ...picture, src });
  };
  // One of the store's own products in the card picked (a box that holds words).
  const products = libProductsOf(p);
  const carded = Object.keys(products).length;
  const inside = part?.inside ?? [];
  const cardAt = part?.path?.startsWith("~") && part.kind === "box" && inside.some((x) => x.kind === "text" && x.text) ? part.path : null;
  const bound = cardAt ? products[cardAt] : undefined;
  // The card that holds the part picked, when it shows a product (its name picked, say).
  const holder = part?.path && !bound ? Object.keys(products).find((card) => part.path!.startsWith(`${card}.`)) : undefined;
  const titleOf = (id: string) => catalog?.find((x) => x.id === id)?.title;
  const setProduct = (next: LibProductBind | null) => {
    if (!cardAt) return;
    const props = withLibProduct(p, cardAt, next);
    if (!props) return setCardNote("full");
    setCardNote(null);
    setPicking(false);
    onOps(say("منتج من المتجر بكرت قطعة المكتبة|A store product in a library piece's card|מוצר מהחנות בכרטיס של פריט הספרייה"), [{ op: "setProps", nodeId: node.id, props }]);
  };
  const cardWords = find2 ? (catalog ?? []).filter((x) => x.title.toLowerCase().includes(find2)) : catalog ?? [];
  // What the button picked does of the store's own (its bag, its search, the account, a product into the bag).
  const actions = libActionsOf(p);
  const acted = Object.keys(actions).length;
  const action = linkAt ? actions[linkAt] : undefined;
  // The button picked is a card's own bag button: set with the card's product, and changed there.
  const cardOfAdd = linkAt ? Object.keys(products).find((card) => products[card].add === linkAt) : undefined;
  const setAction = (next: LibAction | null) => {
    if (!linkAt) return;
    if (!next && !action) return setAdding(false);
    const props = withLibAction(p, linkAt, next);
    if (!props) return setActNote("full");
    setActNote(null);
    setAdding(false);
    onOps(say("شغل المتجر على زر بقطعة المكتبة|What a library piece's button does in the store|מה כפתור בפריט הספרייה עושה בחנות"), [{ op: "setProps", nodeId: node.id, props }]);
  };
  const find3 = actQ.trim().toLowerCase();
  const actWords = find3 ? (catalog ?? []).filter((x) => x.title.toLowerCase().includes(find3)) : catalog ?? [];
  const shopSrc = (u: string) => (u.startsWith("/") && shopOrigin ? new URL(u, shopOrigin).toString() : u);
  const forms = libFormsOf(p);
  const formed = Object.keys(forms).length;
  const form = formAt ? forms[formAt] : undefined;
  const setForm = (next: LibFormBind | null) => {
    if (!formAt) return;
    const props = withLibForm(p, formAt, next);
    if (!props) return setFormNote("full");
    setFormNote(null);
    onOps(say("وين بتروح فورم قطعة المكتبة|Where a library piece's form goes|לאן נשלח טופס של פריט הספרייה"), [{ op: "setProps", nodeId: node.id, props }]);
  };
  const dir = libDirOf(p);
  const translate = async (targets: readonly Lang[]) => {
    if (!store || !wordsStore || run?.state === "working") return;
    const plan = targets.map((to) => ({ to, jobs: libTranslateJobs(p, words, to, wordsStore) })).filter((x) => x.jobs.length);
    const total = plan.reduce((n, x) => n + x.jobs.length, 0);
    if (!total) return;
    // Names that stay as written: the piece's made-up one, and the store's the owner put in its place.
    const keep = [...new Set([item.brand ?? "", ...Object.values(rec(p.brand)).map((x) => (typeof x === "string" ? x : ""))].map((x) => x.trim()).filter(Boolean))].slice(0, 6);
    stopRun.current = false;
    let done = 0;
    let error: string | undefined;
    const got: Array<{ to: Lang; jobs: LibWordJob[]; texts: Record<string, string> }> = [];
    outer: for (const { to, jobs } of plan) {
      const texts: Record<string, string> = {};
      got.push({ to, jobs, texts });
      for (const batch of libJobBatches(jobs)) {
        if (stopRun.current) break outer;
        setRun({ state: "working", to, done, total });
        try {
          Object.assign(texts, await store.ask({ from: batch.from, to, ...(keep.length ? { keep } : {}), texts: Object.fromEntries(batch.jobs.map((j) => [j.key, j.text])) }));
        } catch (e) {
          error = e instanceof Error && e.message ? e.message : say("ما زبطت: إعادة المحاولة بعد شوي.|It didn't work: try again in a moment.|לא הצליח: לנסות שוב בעוד רגע.");
          break outer;
        }
        done += batch.jobs.length;
      }
    }
    // The panel was closed meanwhile: nothing is put (the same press again costs nothing: the answers are kept a month).
    if (!mounted.current) return;
    let next = propsNow.current;
    const put: Array<{ to: Lang; put: Array<{ job: LibWordJob; text: string }> }> = [];
    for (const g of got) {
      const r = withLibTranslations(next, g.to, g.jobs, g.texts);
      next = r.props;
      if (r.put.length) put.push({ to: g.to, put: r.put });
    }
    const added = put.reduce((n, g) => n + g.put.length, 0);
    // In a store that reads right to left in some language, the piece turns with the language (unless the owner chose).
    const turned = added > 0 && next.dir === undefined && store.langs.enabled.some((l) => l !== "en");
    if (turned) next = { ...next, dir: "auto" };
    if (added) onOps(say("كلام قطعة المكتبة بلغات المتجر|The library piece's words in the store's languages|מילות פריט הספרייה בשפות החנות"), [{ op: "setProps", nodeId: node.id, props: next }]);
    setRun({ state: "done", added, left: done - added, unasked: total - done, error, turned, put });
  };
  const untranslate = () => {
    if (run?.state !== "done" || !run.put.length) return;
    let next = p;
    for (const g of run.put) next = withoutLibTranslations(next, g.to, g.put);
    if (run.turned && next.dir === "auto") next = { ...next, dir: undefined };
    onOps(say("تراجع عن ترجمة قطعة المكتبة|Take the library piece's translation back|ביטול תרגום פריט הספרייה"), [{ op: "setProps", nodeId: node.id, props: next }]);
    setRun(null);
  };
  const todoAll = langStates.reduce((n, s) => n + s.todo, 0);
  const working = run?.state === "working";
  const changed = Object.keys(own).length + Object.keys(families).length + Object.keys(colours).length + (p.brand ? 1 : 0) + (dir !== "ltr" ? 1 : 0) + (p.textSize ? 1 : 0) + (p.drawnSize ? 1 : 0) + parts + linked + pictured + carded + formed + acted;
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
              <Field label={w.src.length > 60 ? `${w.src.slice(0, 60)}…` : w.src} value={ownIn(w.src) || w.shown} multiline={w.src.length > 60} maxLength={600} onSave={(v) => setWord(w.src, v.trim() ? v : w.src)} />
            </div>
          ))}
          {part.drawing === "canvas" ? <p className="text-[10px] leading-4 text-white/40">{say("بتتغيّر بالرسم فوراً. حجمها من «الكلمة الكبيرة المرسومة» تحت.|They change in the drawing at once. Their size is «The big drawn words» below.|הן משתנות בציור מיד. הגודל שלהן ב«המילים הגדולות המצוירות» למטה.")}</p> : null}
        </section>
      ) : part?.drawing === "canvas" ? (
        <p className="rounded-xl border border-white/8 p-3 text-[11px] leading-5 text-white/55" data-testid="studio-lib-part-drawing">{say("هاد رسم متحرك من القطعة: ما بيرسم كلام هلق. ألوانه تحت، أو اختار القطعة كلها لإعداداتها.|This is a live drawing of the piece: it draws no words now. Its colours are below, or pick the whole piece for its settings.|זה ציור חי של הפריט: הוא לא מצייר מילים עכשיו. הצבעים שלו למטה, או בחירת הפריט כולו להגדרות שלו.")}</p>
      ) : null}
      {cardAt ? (
        <section className={box} aria-label={say("منتج من المتجر بهالكرت|A store product in this card|מוצר מהחנות בכרטיס הזה")} data-testid="studio-lib-product" data-part={cardAt} data-product={bound?.id}>
          <h4 className="text-[11px] font-medium text-white/70">🛍 {say("منتج من المتجر بهالكرت|A store product in this card|מוצר מהחנות בכרטיס הזה")}</h4>
          {bound && !picking ? (
            <>
              <div className="flex items-center gap-2" data-testid="studio-lib-product-bound">
                {catalog?.find((x) => x.id === bound.id)?.image ? <img src={(() => { const u = catalog.find((x) => x.id === bound.id)!.image!; return u.startsWith("/") && shopOrigin ? new URL(u, shopOrigin).toString() : u; })()} alt="" className="h-10 w-10 shrink-0 rounded-lg bg-white/5 object-cover" onError={(e) => { e.currentTarget.style.display = "none"; }} /> : null}
                <span className="min-w-0 flex-1 truncate text-xs text-white/85">{titleOf(bound.id) ?? bound.id}</span>
              </div>
              {catalog && !titleOf(bound.id) ? (
                <p className="text-[11px] leading-4 text-amber-200/90" role="alert" data-testid="studio-lib-product-missing">
                  {say("هالمنتج مش معروض بالمتجر هلق (انشال أو توقّف): الكرت بيبيّن متل ما المكتبة عملته لحد ما يرجع، أو لحد اختيار منتج تاني.|This product isn't on sale in the store now (removed or paused): the card shows as the library made it until it is back, or until another product is chosen.|המוצר הזה לא מוצע בחנות כרגע: הכרטיס מוצג כפי שהספרייה בנתה עד שיחזור, או עד בחירת מוצר אחר.")}
                </p>
              ) : null}
              {([["name", "اسم المنتج بيبيّن بـ|The product's name shows in|שם המוצר מוצג ב"], ["price", "سعره بيبيّن بـ|Its price shows in|המחיר מוצג ב"], ["picture", "صورته مكان|Its picture goes in place of|התמונה במקום"], ["add", "زر الكرت اللي بيضيفه للسلة|The card's button that adds it to the bag|כפתור הכרטיס שמוסיף אותו לסל"]] as const).map(([field, label]) => {
                const options = field === "picture" ? inside.filter((x) => /(?:^~|\.)(?:svg|img)\.[0-9]+$/.test(x.path)) : field === "add" ? libBagButtons(inside) : inside.filter((x) => x.kind === "text" && x.text);
                const named = (x: LibCardPart) => { const t = x.text ?? x.label ?? ""; return t ? `«${t.length > 36 ? `${t.slice(0, 36)}…` : t}»` : `${say("زر|Button|כפתור")} ${x.w}×${x.h}`; };
                return (
                  <label key={field} className="block text-[11px] text-white/55">
                    {say(label)}
                    <select className="mt-1 w-full rounded-lg border border-white/10 bg-surface-925 px-2 py-1.5 text-xs text-white" disabled={busy} value={bound[field] ?? ""} onChange={(e) => setProduct({ ...bound, [field]: e.target.value || undefined })} data-testid={`studio-lib-product-${field}`}>
                      <option value="">{say("ولا إشي (بيضل متل ما هو)|Nothing (it stays as it is)|שום דבר (נשאר כפי שהוא)")}</option>
                      {bound[field] && !options.some((x) => x.path === bound[field]) ? <option value={bound[field]}>{say("جزء مش ظاهر هلق|A part not showing now|חלק שלא מוצג כעת")}</option> : null}
                      {options.map((x) => (
                        <option key={x.path} value={x.path}>{field === "picture" ? `${x.drawing === "svg" || /svg\.[0-9]+$/.test(x.path) ? say("رسمة|Drawing|ציור") : say("صورة|Picture|תמונה")} ${x.w}×${x.h}` : named(x)}</option>
                      ))}
                    </select>
                  </label>
                );
              })}
              {!inside.some((x) => /(?:^~|\.)(?:svg|img)\.[0-9]+$/.test(x.path) && x.w >= 40 && x.h >= 40) ? (
                <p className="text-[10px] leading-4 text-amber-200/80" data-testid="studio-lib-product-nopicture">{say("ما في رسمة جوّا هالجزء. لو الكرت أكبر منه (فيه الرسمة كمان)، اختياره من المسار فوق بيربط الصورة كمان.|There's no drawing inside this part. If the card is bigger than it (the drawing too), picking it from the path above binds the picture as well.|אין ציור בתוך החלק הזה. אם הכרטיס גדול ממנו (כולל הציור), בחירתו מהנתיב למעלה תקשר גם את התמונה.")}</p>
              ) : null}
              <p className="text-[10px] leading-4 text-white/40">{say("الاسم والسعر والصورة بينقرأوا من المنتج كل مرة، فأي تغيير عليه بيبيّن لحاله. الكرت كله بيودّي لصفحة المنتج، وزر السلة (لو انختار) بيضيف المنتج لسلة الزبون. هاد بالمتجر، مش جوّا المحرر.|The name, price and picture are read from the product each time, so a change to it shows by itself. The whole card leads to the product's page, and its bag button (when one is chosen) puts the product in the shopper's bag. In the store, not inside the editor.|השם, המחיר והתמונה נקראים מהמוצר בכל פעם, כך ששינוי בו מופיע לבד. כל הכרטיס מוביל לעמוד המוצר, וכפתור הסל (אם נבחר) מוסיף את המוצר לסל הקונה. בחנות, לא בתוך העורך.")}</p>
              <div className="flex flex-wrap gap-1">
                <button type="button" className={small} disabled={busy} onClick={() => setPicking(true)} data-testid="studio-lib-product-change">{say("منتج تاني|Another product|מוצר אחר")}</button>
                <button type="button" className={small} disabled={busy} onClick={() => setProduct(null)} data-testid="studio-lib-product-remove">{say("فك الربط (الكرت متل ما المكتبة عملته)|Unlink (the card as the library made it)|ביטול הקישור (הכרטיס כפי שהספרייה בנתה)")}</button>
              </div>
            </>
          ) : (
            <>
              <p className="text-[10px] leading-4 text-white/40">{say("اختيار منتج من منتجات هالمتجر: اسمه وسعره وصورته بيجوا مكان المخترعين، والكرت بيودّي لصفحته.|Choose one of this store's products: its name, price and picture take the made-up ones' place, and the card leads to its page.|בחירת מוצר ממוצרי החנות: השם, המחיר והתמונה שלו מחליפים את המומצאים, והכרטיס מוביל לעמוד שלו.")}</p>
              <input type="search" value={cardQ} onChange={(e) => setCardQ(e.target.value)} placeholder={say("بحث عن منتج…|Find a product…|חיפוש מוצר…")} aria-label={say("بحث عن منتج|Find a product|חיפוש מוצר")} className="w-full rounded-lg border border-white/10 bg-surface-925 px-2 py-1.5 text-xs text-white" data-testid="studio-lib-product-search" />
              {!catalog ? (
                <p className="text-[11px] text-white/45" data-testid="studio-lib-product-loading">{catalogFailed ? say("ما تحمّلت منتجات المتجر.|The store's products didn't load.|מוצרי החנות לא נטענו.") : say("عم تتحمّل منتجات المتجر…|Loading the store's products…|טוען את מוצרי החנות…")}</p>
              ) : !catalog.length ? (
                <p className="text-[11px] text-white/45" data-testid="studio-lib-product-none">{say("ما في منتجات معروضة بهالمتجر لسا.|This store has no products on sale yet.|אין עדיין מוצרים למכירה בחנות הזו.")}</p>
              ) : (
                <ul className="max-h-56 space-y-1 overflow-auto">
                  {cardWords.slice(0, 12).map((x) => (
                    <li key={x.id}>
                      <button type="button" disabled={busy} onClick={() => setProduct({ ...(bound ?? guessLibCard(inside)), id: x.id })} className="flex w-full items-center gap-2 rounded-lg bg-white/4 px-2 py-1.5 text-start text-xs text-white/85 hover:bg-white/10 disabled:opacity-40" data-testid="studio-lib-product-pick" data-id={x.id}>
                        {x.image ? <img src={x.image.startsWith("/") && shopOrigin ? new URL(x.image, shopOrigin).toString() : x.image} alt="" className="h-8 w-8 shrink-0 rounded-md bg-white/5 object-cover" loading="lazy" onError={(e) => { e.currentTarget.style.display = "none"; }} /> : null}
                        <span className="min-w-0 flex-1 truncate">{x.title}</span>
                      </button>
                    </li>
                  ))}
                  {!cardWords.length ? <li className="text-[11px] text-white/45">{say("ما في منتج بهالاسم.|No product by that name.|אין מוצר בשם הזה.")}</li> : null}
                  {cardWords.length > 12 ? <li className="text-[10px] text-white/35">{say(`${cardWords.length - 12} غيرهم: البحث بيقرّبهم.|${cardWords.length - 12} more: search narrows them.|עוד ${cardWords.length - 12}: חיפוש מצמצם.`)}</li> : null}
                </ul>
              )}
              {bound ? <button type="button" className={small} onClick={() => setPicking(false)}>{say("رجوع|Back|חזרה")}</button> : null}
            </>
          )}
          {cardNote ? <p className="text-[11px] leading-4 text-amber-200/90" role="alert" data-testid="studio-lib-product-error">{say(`القطعة فيها ${LIB_PRODUCTS_LIMIT} كرت مربوط بمنتج، وهاد أكتر إشي.|The piece holds ${LIB_PRODUCTS_LIMIT} cards that show a product, the most it may.|בפריט ${LIB_PRODUCTS_LIMIT} כרטיסים שמציגים מוצר, המקסימום.`)}</p> : null}
        </section>
      ) : holder ? (
        <p className="rounded-xl border border-white/8 p-3 text-[11px] leading-5 text-white/55" data-testid="studio-lib-product-inside" data-card={holder}>
          {say(`هالجزء جوّا كرت بيعرض منتج من المتجر${titleOf(products[holder].id) ? ` («${titleOf(products[holder].id)}»)` : ""}: الاسم والسعر والصورة بيجوا من المنتج. للتغيير: اختيار الكرت نفسه من المسار فوق.|This part is inside a card that shows a store product${titleOf(products[holder].id) ? ` (“${titleOf(products[holder].id)}”)` : ""}: its name, price and picture come from the product. To change it, pick the card itself from the path above.|החלק הזה בתוך כרטיס שמציג מוצר מהחנות${titleOf(products[holder].id) ? ` (“${titleOf(products[holder].id)}”)` : ""}: השם, המחיר והתמונה מגיעים מהמוצר. לשינוי: בחירת הכרטיס עצמו מהנתיב למעלה.`)}
        </p>
      ) : null}
      {formAt ? (
        <section className={box} aria-label={say("وين بتروح هالفورم|Where this form goes|לאן הטופס הזה נשלח")} data-testid="studio-lib-form" data-part={formAt} data-to={form?.to}>
          <h4 className="text-[11px] font-medium text-white/70">📨 {say("وين بتروح هالفورم|Where this form goes|לאן הטופס הזה נשלח")}</h4>
          <div className="grid gap-1" role="group" aria-label={say("وين بتروح هالفورم|Where this form goes|לאן הטופס הזה נשלח")}>
            {([
              ["", "ولا مكان (تجربة المكتبة: بتقول «شكراً» بس)|Nowhere (the library's demo: it only says “thanks”)|לשום מקום (הדגמת הספרייה: רק אומר “תודה”)"],
              ["newsletter", "اشتراك بنشرة المتجر (الإيميل بينضاف لقائمة المشتركين)|The store's newsletter (the email joins its subscribers)|ניוזלטר החנות (האימייל מצטרף לרשימת המנויים)"],
              ["contact", "رسالة للمتجر (بتوصل مع رسائل «تواصل معنا»)|A message to the store (it arrives with the contact messages)|הודעה לחנות (מגיעה עם הודעות “צור קשר”)"],
            ] as const).map(([to, name]) => {
              const on = (form?.to ?? "") === to;
              return (
                <button key={to} type="button" disabled={busy} aria-pressed={on} onClick={() => !on && setForm(to ? { ...form, to } : null)} className={`rounded-lg px-2 py-1.5 text-start text-[11px] leading-4 ${on ? "bg-accent-500/30 text-white" : "bg-white/6 text-white/70 hover:bg-white/10"} disabled:opacity-40`} data-testid="studio-lib-form-to" data-to={to}>
                  {say(name)}
                </button>
              );
            })}
          </div>
          {formNote ? <p className="text-[11px] leading-4 text-amber-200/90" role="alert" data-testid="studio-lib-form-error">{say(`القطعة فيها ${LIB_FORMS_LIMIT} فورم بتوصل للمتجر، وهاد أكتر إشي.|The piece holds ${LIB_FORMS_LIMIT} forms that reach the store, the most it may.|בפריט ${LIB_FORMS_LIMIT} טפסים שמגיעים לחנות, המקסימום.`)}</p> : null}
          {form ? (
            <>
              <p className="text-[10px] leading-4 text-white/40" data-testid="studio-lib-form-how">
                {form.to === "newsletter"
                  ? say("الإيميل اللي بينكتب بالفورم بينضاف لمشتركين النشرة. إيميل مش صحيح ما بينبعت، والزائر بينقال له.|The email typed in the form joins the newsletter's subscribers. An address that isn't one isn't sent, and the visitor is told.|האימייל שנכתב בטופס מצטרף למנויי הניוזלטר. כתובת לא תקינה לא נשלחת, והמבקר מקבל הודעה.")
                  : say("كل اللي بينكتب بيوصل: الاسم، الإيميل، التلفون والرسالة بمحلاتهم، وأي خانة تانية باسمها. لازم إيميل أو تلفون عشان المتجر يرد.|Everything typed arrives: the name, email, phone and message in their places, any other box under its own name. An email or a phone is needed, for the store to reply.|כל מה שנכתב מגיע: שם, אימייל, טלפון והודעה במקומם, וכל שדה אחר בשמו. נדרש אימייל או טלפון כדי שהחנות תוכל לענות.")}
              </p>
              <Field
                label={say("شو بينقال للزائر بعد الإرسال؟ (اختياري، باللغة اللي عم تتعدّل)|What is the visitor told once it's sent? (optional, in the language being edited)|מה נאמר למבקר אחרי השליחה? (לא חובה, בשפה שעורכים)")}
                value={form.done?.[lang] ?? ""}
                maxLength={200}
                onSave={(v) => setForm({ ...form, done: { ...form.done, [lang]: v.trim() } })}
                testId="studio-lib-form-done"
              />
              <p className="text-[10px] leading-4 text-white/40">{say("بعد ما المتجر ياخدها، القطعة بتفضّي خاناتها وبتقول شكرها متل ما انعملت. جوّا المحرر ما بينبعت إشي.|Once the store has taken it, the piece empties its boxes and says its thanks as it was made. Nothing is sent from inside the editor.|אחרי שהחנות קיבלה, הפריט מרוקן את השדות ומודה כפי שנבנה. מתוך העורך לא נשלח דבר.")}</p>
            </>
          ) : null}
          {part?.path && formAt !== part.path ? <p className="text-[10px] leading-4 text-white/40" data-testid="studio-lib-form-holder">{say("هاد على الفورم كله، مش بس على هالجزء.|This is for the whole form, not only this part.|זה חל על כל הטופס, לא רק על החלק הזה.")}</p> : null}
        </section>
      ) : null}
      {picAt ? (
        <section className={box} aria-label={say("صورة من عندك مكانها|Your own picture in its place|תמונה משלך במקומה")} data-testid="studio-lib-picture" data-part={picAt} data-src={picture?.src}>
          <h4 className="text-[11px] font-medium text-white/70">🖼 {/(?:^~|\.)img\.\d+$/.test(picAt) ? say("صورة من عندك مكان هالصورة|Your own picture in place of this one|תמונה משלך במקום התמונה הזו") : say("صورة من عندك مكان هالرسمة|Your own picture in place of this drawing|תמונה משלך במקום הציור הזה")}</h4>
          {picture ? (
            <img src={picture.src.startsWith("/") && shopOrigin ? new URL(picture.src, shopOrigin).toString() : picture.src} alt="" className={`h-28 w-full rounded-lg bg-white/5 ${picture.fit === "contain" ? "object-contain" : "object-cover"}`} data-testid="studio-lib-picture-thumb" />
          ) : (
            <p className="text-[10px] leading-4 text-white/40">{say("هلق: متل ما المكتبة رسمتها. صورتك بتاخد مكانها وحجمها بالزبط.|Now: as the library drew it. Your picture takes its exact place and size.|כרגע: כפי שהספרייה ציירה. התמונה שלך תופסת בדיוק את המקום והגודל שלה.")}</p>
          )}
          <div className="flex flex-wrap gap-1">
            <button type="button" className={small} disabled={busy} onClick={() => setPicOpen(true)} data-testid="studio-lib-picture-pick">
              {picture ? say("غيّري الصورة|Change the picture|החלפת התמונה") : say("اختاري صورة من مكتبة صورك|Choose a picture from your media|בחירת תמונה מהמדיה שלך")}
            </button>
            {picture ? (
              <button type="button" className={small} disabled={busy} onClick={() => setPicture(null)} data-testid="studio-lib-picture-remove">
                {say("رجّعي الرسمة|Put the drawing back|החזרת הציור")}
              </button>
            ) : null}
          </div>
          <Field
            label={say("أو رابط الصورة (https://…)|Or the picture's address (https://…)|או כתובת התמונה (https://…)")}
            value={picture?.src ?? ""}
            maxLength={1000}
            onSave={setPictureSrc}
            testId="studio-lib-picture-src"
            dir="ltr"
          />
          {picNote ? (
            <p className="text-[11px] leading-4 text-amber-200/90" role="alert" data-testid="studio-lib-picture-error">
              {picNote === "bad"
                ? say("هاد مش رابط صورة بنقبله: لازم يبلّش بـ https:// أو يكون صورة من مكتبة صورك.|That isn't a picture address we take: it starts with https://, or is a picture from your media.|זו לא כתובת תמונה שמתקבלת: היא מתחילה ב-https://, או תמונה מהמדיה שלך.")
                : say(`القطعة فيها ${LIB_PICTURES_LIMIT} صورة، وهاد أكتر إشي. رجّعي رسمة لتحطّي صورة غيرها.|The piece holds ${LIB_PICTURES_LIMIT} pictures, the most it may. Put a drawing back to add another.|בפריט ${LIB_PICTURES_LIMIT} תמונות, המקסימום. החזירו ציור כדי להוסיף אחרת.`)}
            </p>
          ) : null}
          {picture ? (
            <>
              <div className="flex gap-1" role="group" aria-label={say("كيف بتقعد بالإطار|How it sits in its frame|איך היא יושבת במסגרת")} data-testid="studio-lib-picture-fit">
                {([["cover", "بتعبّي الإطار|Fills the frame|ממלאת את המסגרת"], ["contain", "كاملة جوّا الإطار|Whole, inside the frame|שלמה, בתוך המסגרת"]] as const).map(([fit, name]) => {
                  const on = (picture.fit === "contain" ? "contain" : "cover") === fit;
                  return (
                    <button key={fit} type="button" disabled={busy} aria-pressed={on} onClick={() => !on && setPicture({ ...picture, fit: fit === "contain" ? "contain" : undefined })} className={`flex-1 rounded-lg px-2 py-1 text-[11px] ${on ? "bg-accent-500/30 text-white" : "bg-white/6 text-white/70 hover:bg-white/10"} disabled:opacity-40`} data-fit={fit}>
                      {say(name)}
                    </button>
                  );
                })}
              </div>
              <Field
                label={say("شو بالصورة؟ (لمين ما بيشوفها، باللغة اللي عم تعدّليها)|What's in the picture? (for who can't see it, in the language you're editing)|מה בתמונה? (למי שלא רואה אותה, בשפה שעורכים)")}
                value={picture.alt?.[lang] ?? ""}
                maxLength={160}
                onSave={(v) => setPicture({ ...picture, alt: { ...picture.alt, [lang]: v.trim() } })}
                testId="studio-lib-picture-alt"
              />
            </>
          ) : null}
          {picOpen ? <MediaLibraryModal open onClose={() => setPicOpen(false)} title={say("صورة مكان الرسمة|A picture in place of the drawing|תמונה במקום הציור")} onSelect={(u) => { setPicOpen(false); setPictureSrc(u); }} /> : null}
        </section>
      ) : null}
      {linkAt ? (
        <section className={box} aria-label={say("شغل المتجر على هالزر|What this button does in the store|מה הכפתור הזה עושה בחנות")} data-testid="studio-lib-action" data-part={linkAt} data-do={cardOfAdd ? "add" : action?.do}>
          <h4 className="text-[11px] font-medium text-white/70">⚡ {say("شغل المتجر على هالزر|What this button does in the store|מה הכפתור הזה עושה בחנות")}</h4>
          {cardOfAdd ? (
            <p className="text-[11px] leading-5 text-white/55" data-testid="studio-lib-action-card" data-card={cardOfAdd}>
              {say(`هاد زر السلة لكرت بيعرض منتج من المتجر${titleOf(products[cardOfAdd].id) ? ` («${titleOf(products[cardOfAdd].id)}»)` : ""}: بيضيف المنتج لسلة الزبون. للتغيير: اختيار الكرت نفسه من المسار فوق.|This is the bag button of a card that shows a store product${titleOf(products[cardOfAdd].id) ? ` (“${titleOf(products[cardOfAdd].id)}”)` : ""}: it puts the product in the shopper's bag. To change it, pick the card itself from the path above.|זה כפתור הסל של כרטיס שמציג מוצר מהחנות${titleOf(products[cardOfAdd].id) ? ` (“${titleOf(products[cardOfAdd].id)}”)` : ""}: הוא מוסיף את המוצר לסל הקונה. לשינוי: בחירת הכרטיס עצמו מהנתיב למעלה.`)}
            </p>
          ) : (
            <>
              <div className="grid gap-1" role="group" aria-label={say("شغل المتجر على هالزر|What this button does in the store|מה הכפתור הזה עושה בחנות")}>
                {([
                  ["", "متل ما هو (رابط من تحت، أو متل ما المكتبة عملته)|As it is (a link below, or as the library made it)|כפי שהוא (קישור למטה, או כפי שהספרייה בנתה)"],
                  ["bag", "بيفتح سلة المتجر|Opens the store's bag|פותח את סל החנות"],
                  ["search", "بيفتح بحث المتجر|Opens the store's search|פותח את החיפוש בחנות"],
                  ["account", "بيودّي لحساب الزبون (دخول، أو حسابه وطلباته)|Leads to the shopper's account (sign in, or their account and orders)|מוביל לחשבון הקונה (כניסה, או החשבון וההזמנות)"],
                  ["add", "بيضيف منتج من المتجر للسلة|Puts one of the store's products in the bag|מוסיף מוצר מהחנות לסל"],
                ] as const).map(([to, name]) => {
                  const on = adding ? to === "add" : (action?.do ?? "") === to;
                  return (
                    <button key={to} type="button" disabled={busy} aria-pressed={on} onClick={() => (to === "add" ? setAdding(true) : on && !adding ? undefined : setAction(to ? { do: to } : null))} className={`rounded-lg px-2 py-1.5 text-start text-[11px] leading-4 ${on ? "bg-accent-500/30 text-white" : "bg-white/6 text-white/70 hover:bg-white/10"} disabled:opacity-40`} data-testid="studio-lib-action-do" data-do={to}>
                      {say(name)}
                    </button>
                  );
                })}
              </div>
              {actNote ? <p className="text-[11px] leading-4 text-amber-200/90" role="alert" data-testid="studio-lib-action-error">{say(`القطعة فيها ${LIB_ACTIONS_LIMIT} زر بيعمل شغل المتجر، وهاد أكتر إشي.|The piece holds ${LIB_ACTIONS_LIMIT} buttons that do the store's own things, the most it may.|בפריט ${LIB_ACTIONS_LIMIT} כפתורים שעושים את פעולות החנות, המקסימום.`)}</p> : null}
              {adding ? (
                <>
                  <input type="search" value={actQ} onChange={(e) => setActQ(e.target.value)} placeholder={say("بحث عن منتج…|Find a product…|חיפוש מוצר…")} aria-label={say("بحث عن منتج|Find a product|חיפוש מוצר")} className="w-full rounded-lg border border-white/10 bg-surface-925 px-2 py-1.5 text-xs text-white" data-testid="studio-lib-action-search" />
                  {!catalog ? (
                    <p className="text-[11px] text-white/45" data-testid="studio-lib-action-loading">{catalogFailed ? say("ما تحمّلت منتجات المتجر.|The store's products didn't load.|מוצרי החנות לא נטענו.") : say("عم تتحمّل منتجات المتجر…|Loading the store's products…|טוען את מוצרי החנות…")}</p>
                  ) : !catalog.length ? (
                    <p className="text-[11px] text-white/45" data-testid="studio-lib-action-none">{say("ما في منتجات معروضة بهالمتجر لسا.|This store has no products on sale yet.|אין עדיין מוצרים למכירה בחנות הזו.")}</p>
                  ) : (
                    <ul className="max-h-56 space-y-1 overflow-auto">
                      {actWords.slice(0, 12).map((x) => (
                        <li key={x.id}>
                          <button type="button" disabled={busy} onClick={() => setAction({ do: "add", product: x.id })} className="flex w-full items-center gap-2 rounded-lg bg-white/4 px-2 py-1.5 text-start text-xs text-white/85 hover:bg-white/10 disabled:opacity-40" data-testid="studio-lib-action-pick" data-id={x.id}>
                            {x.image ? <img src={shopSrc(x.image)} alt="" className="h-8 w-8 shrink-0 rounded-md bg-white/5 object-cover" loading="lazy" onError={(e) => { e.currentTarget.style.display = "none"; }} /> : null}
                            <span className="min-w-0 flex-1 truncate">{x.title}</span>
                          </button>
                        </li>
                      ))}
                      {!actWords.length ? <li className="text-[11px] text-white/45">{say("ما في منتج بهالاسم.|No product by that name.|אין מוצר בשם הזה.")}</li> : null}
                      {actWords.length > 12 ? <li className="text-[10px] text-white/35">{say(`${actWords.length - 12} غيرهم: البحث بيقرّبهم.|${actWords.length - 12} more: search narrows them.|עוד ${actWords.length - 12}: חיפוש מצמצם.`)}</li> : null}
                    </ul>
                  )}
                  <button type="button" className={small} onClick={() => setAdding(false)}>{say("رجوع|Back|חזרה")}</button>
                </>
              ) : action?.do === "add" ? (
                <>
                  <div className="flex items-center gap-2" data-testid="studio-lib-action-product" data-id={action.product}>
                    {catalog?.find((x) => x.id === action.product)?.image ? <img src={shopSrc(catalog.find((x) => x.id === action.product)!.image!)} alt="" className="h-10 w-10 shrink-0 rounded-lg bg-white/5 object-cover" onError={(e) => { e.currentTarget.style.display = "none"; }} /> : null}
                    <span className="min-w-0 flex-1 truncate text-xs text-white/85">{titleOf(action.product) ?? action.product}</span>
                    <button type="button" className={small} disabled={busy} onClick={() => setAdding(true)} data-testid="studio-lib-action-change">{say("منتج تاني|Another product|מוצר אחר")}</button>
                  </div>
                  {catalog && !titleOf(action.product) ? (
                    <p className="text-[11px] leading-4 text-amber-200/90" role="alert" data-testid="studio-lib-action-missing">
                      {say("هالمنتج مش معروض بالمتجر هلق (انشال أو توقّف): الزبون بينقال له «مش متوفر هلق» لما يكبس.|This product isn't on sale in the store now (removed or paused): the shopper is told “not available right now” when they press.|המוצר הזה לא מוצע בחנות כרגע: הקונה יקבל “לא זמין כרגע” בלחיצה.")}
                    </p>
                  ) : null}
                </>
              ) : null}
              {action && !adding ? (
                <p className="text-[10px] leading-4 text-white/40" data-testid="studio-lib-action-how">
                  {action.do === "bag"
                    ? say("متل أيقونة السلة بهيدر المتجر: بتفتح السلة الصغيرة لو مفعّلة (الإعدادات ← السلة والدفع)، وإلا صفحة السلة. والرقم اللي جوّا الزر بيصير عدد القطع بسلة الزبون.|Like the bag icon in the store's header: it opens the small bag when that is switched on (Settings → Bag and checkout), else the bag page. And the number inside the button becomes how many pieces are in the shopper's bag.|כמו סמל הסל בכותרת החנות: נפתח הסל הקטן אם הוא מופעל (הגדרות ← סל ותשלום), אחרת עמוד הסל. והמספר שבכפתור הופך למספר הפריטים בסל הקונה.")
                    : action.do === "search"
                    ? say("بيفتح مربع بحث المتجر، أو صفحة البحث لو هيدر المتجر ما فيه واحد.|It opens the store's search box, or the search page where the store's header has none.|פותח את תיבת החיפוש של החנות, או את עמוד החיפוש כשאין כזו בכותרת.")
                    : action.do === "account"
                    ? say("بيودّي لصفحة الحساب: دخول أو تسجيل، أو حساب الزبون وطلباته.|It leads to the account page: sign in or sign up, or the shopper's account and orders.|מוביל לעמוד החשבון: כניסה או הרשמה, או החשבון וההזמנות של הקונה.")
                    : say("بيضيف المنتج لسلة الزبون. منتج بأكتر من لون أو مقاس: بيفتح اختيارهم أول.|It puts the product in the shopper's bag. A product with more than one colour or size opens the choice first.|מוסיף את המוצר לסל הקונה. מוצר עם כמה צבעים או מידות: נפתחת הבחירה קודם.")}
                </p>
              ) : null}
              {action?.do === "account" && accountsOn === false ? (
                <p className="text-[11px] leading-4 text-amber-200/90" role="alert" data-testid="studio-lib-action-noaccounts">
                  {say("حسابات الزباين مش مفعّلة بهالمتجر (الزباين ← حسابات الزباين): لحد ما تتفعّل، الزر بيضل متل ما المكتبة عملته.|Shopper accounts are switched off in this store (Customers → Shopper accounts): until they are on, the button stays as the library made it.|חשבונות קונים כבויים בחנות הזו (לקוחות ← חשבונות קונים): עד שיופעלו, הכפתור נשאר כפי שהספרייה בנתה.")}
                </p>
              ) : null}
              {action && !adding ? <p className="text-[10px] leading-4 text-white/40">{say("بيشتغل بالمتجر، مش جوّا المحرر.|It works in the store, not inside the editor.|פועל בחנות, לא בתוך העורך.")}</p> : null}
            </>
          )}
          {part?.path && linkAt !== part.path ? <p className="text-[10px] leading-4 text-white/40" data-testid="studio-lib-action-holder">{say("هاد على الزر كله، مش بس على هالكلمة.|This is for the whole button, not only these words.|זה חל על כל הכפתור, לא רק על המילים האלה.")}</p> : null}
        </section>
      ) : null}
      {linkAt && !action && !adding && !cardOfAdd ? (
        <section className={box} aria-label={say("وين بيودّي لما ينكبس|Where it leads when pressed|לאן זה מוביל בלחיצה")} data-testid="studio-lib-link" data-part={linkAt} data-linked={link ? link.href : undefined}>
          <h4 className="text-[11px] font-medium text-white/70">🔗 {say("وين بيودّي لما ينكبس|Where it leads when pressed|לאן זה מוביל בלחיצה")}</h4>
          <Field
            label={say("الرابط: صفحة بمتجرك (/shop)، موقع، إيميل أو رقم تلفون|The link: a page of your store (/shop), a site, an email or a phone number|הקישור: עמוד בחנות (/shop), אתר, אימייל או מספר טלפון")}
            value={link?.href ?? ""}
            maxLength={500}
            onSave={(v) => setLink(v)}
            testId="studio-lib-link-href"
            dir="ltr"
          />
          <div className="flex flex-wrap gap-1" role="group" aria-label={say("صفحات المتجر|The store's pages|עמודי החנות")}>
            {QUICK_LINKS.map(([href, name]) => (
              <button key={href} type="button" disabled={busy} aria-pressed={link?.href === href} onClick={() => setLink(href)} className={`${small} ${link?.href === href ? "bg-accent-500/30 text-white" : ""}`} data-testid="studio-lib-link-quick" data-href={href}>
                {say(name)}
              </button>
            ))}
            {(pages ?? []).map((pg) => (
              <button key={pg.href} type="button" disabled={busy} aria-pressed={link?.href === pg.href} onClick={() => setLink(pg.href)} title={pg.draft ? say("هالصفحة لسا مش منشورة: الرابط بيشتغل بعد نشرها.|This page isn't published yet: the link works once it is.|העמוד עוד לא פורסם: הקישור יעבוד אחרי הפרסום.") : pg.href} className={`${small} ${link?.href === pg.href ? "bg-accent-500/30 text-white" : ""}`} data-testid="studio-lib-link-page" data-href={pg.href} data-draft={pg.draft ? "" : undefined}>
                {pg.name}{pg.draft ? ` · ${say("مسودة|draft|טיוטה")}` : ""}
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
          {link ? <p className="text-[10px] leading-4 text-white/40" data-testid="studio-lib-link-twin">{say("لو القطعة بترسم نفس الزر مرة تانية لشاشة الموبايل (قائمة غير)، بياخد نفس الرابط لحاله.|If the piece draws this same button again for a phone's screen (another menu), it takes the same link by itself.|אם הפריט מצייר את אותו כפתור שוב למסך טלפון (תפריט אחר), הוא מקבל את אותו קישור לבד.")}</p> : null}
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
            <button type="button" className={small} disabled={busy} onClick={() => setProps({ words: undefined, colours: undefined, families: undefined, brand: undefined, dir: undefined, textSize: undefined, drawnSize: undefined, partLooks: undefined, links: undefined, pictures: undefined, products: undefined, forms: undefined, actions: undefined }, say("رجّع القطعة متل ما كانت|Put the piece back as it was|החזרת הפריט כפי שהיה"))} data-testid="studio-lib-reset">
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
            {([["ltr", "متل ما انعملت (شمال ← يمين)|As made (left to right)|כפי שנבנה (שמאל לימין)"], ["rtl", "من اليمين للشمال|Right to left|מימין לשמאל"], ["auto", "مع اللغة|With the language|לפי השפה"]] as const).map(([d, name]) => {
              const on = dir === d;
              return (
                <button key={d} type="button" disabled={busy} aria-pressed={on} onClick={() => !on && setProps({ dir: d === "ltr" ? undefined : d })} className={`flex-1 rounded-lg px-2 py-1 text-[11px] ${on ? "bg-accent-500/30 text-white" : "bg-white/6 text-white/70 hover:bg-white/10"} disabled:opacity-40`} data-dir={d}>
                  {say(name)}
                </button>
              );
            })}
          </div>
          <p className="text-[10px] leading-4 text-white/35">
            {dir === "auto"
              ? say("مع اللغة: من اليمين للشمال بالعربي والعبري، ومتل ما انعملت بالإنجليزي. أغلب القطع بتنقلب منيح، والمعاينة بتبيّن.|With the language: right to left in Arabic and Hebrew, as made in English. Most pieces turn well; the preview shows it.|לפי השפה: מימין לשמאל בערבית ובעברית, וכפי שנבנה באנגלית. רוב הפריטים מתהפכים יפה; התצוגה מראה.")
              : say("أغلب القطع بتنقلب منيح؛ جرّب وشوف بالمعاينة.|Most pieces turn well; try it and look at the preview.|רוב הפריטים מתהפכים יפה; נסו ובדקו בתצוגה.")}
          </p>
        </div>
      </div>

      {store && words.length ? (
        <section className={box} aria-label={say("القطعة بلغات المتجر|The piece in the store's languages|הפריט בשפות החנות")} data-testid="studio-lib-langs" data-ai={store.ai}>
          <h4 className="text-[11px] font-medium text-white/70">🌐 {say("القطعة بلغات المتجر|The piece in the store's languages|הפריט בשפות החנות")}</h4>
          <p className="text-[10px] leading-4 text-white/40">{say("المكتبة كتبت كلامها بالإنجليزي. كبسة وحدة بتترجمه للغات هالمتجر، والكلام المكتوب باليد بيضل متل ما هو.|The library wrote its words in English. One press translates them into this store's languages; words written by hand stay as they are.|הספרייה כתבה את המילים באנגלית. לחיצה אחת מתרגמת אותן לשפות החנות; מילים שנכתבו ביד נשארות כפי שהן.")}</p>
          <ul className="space-y-1">
            {langStates.map((s) => (
              <li key={s.lang} className="flex items-center gap-2 rounded-lg bg-white/4 px-2 py-1.5" data-testid="studio-lib-lang" data-lang={s.lang} data-todo={s.todo} data-written={s.written}>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[11px] text-white/85">{say(LANG_WORD[s.lang])}{s.lang === store.langs.main && store.langs.enabled.length > 1 ? ` · ${say("الأساسية|main|ראשית")}` : ""}</span>
                  <span className="block text-[10px] leading-4 text-white/45">
                    {s.todo
                      ? say(`${s.todo} نص بدهم ترجمة${s.written ? ` · ${s.written} مكتوبين` : ""}|${s.todo} texts to translate${s.written ? ` · ${s.written} written` : ""}|${s.todo} טקסטים לתרגום${s.written ? ` · ${s.written} כתובים` : ""}`)
                      : s.lang === "en" && !s.written
                      ? say("متل ما المكتبة كتبتها|As the library wrote it|כפי שהספרייה כתבה")
                      : say("كل كلامها بهاللغة|All its words are in this language|כל המילים בשפה הזו")}
                  </span>
                </span>
                {s.todo ? (
                  <button type="button" className={small} disabled={busy || working || store.ai !== "on"} onClick={() => void translate([s.lang])} data-testid="studio-lib-lang-go" data-lang={s.lang}>
                    {say("ترجمة|Translate|תרגום")}
                  </button>
                ) : null}
              </li>
            ))}
          </ul>
          {langStates.filter((s) => s.todo).length > 1 ? (
            <button type="button" className="w-full rounded-lg bg-accent-500/25 px-2 py-1.5 text-[11px] text-white hover:bg-accent-500/35 disabled:opacity-40" disabled={busy || working || store.ai !== "on"} onClick={() => void translate(langStates.filter((s) => s.todo).map((s) => s.lang))} data-testid="studio-lib-langs-all">
              {say(`ترجمة لكل لغات المتجر (${todoAll} نص)|Translate into all the store's languages (${todoAll} texts)|תרגום לכל שפות החנות (${todoAll} טקסטים)`)}
            </button>
          ) : null}
          {store.ai === "off" ? (
            <p className="text-[11px] leading-5 text-amber-200/90" data-testid="studio-lib-langs-off">
              {say("الترجمة بالذكاء مطفية بهالمتجر. بتتفعّل من «الذكاء الاصطناعي» بلوحة التحكم ← «كاتب الصفحات». بدونها الكلام بينكتب باليد لكل لغة، من «الكلام» تحت.|Translating with AI is switched off in this store. It is turned on under «AI» in the admin → «Page writer». Without it, the words are written by hand for each language, under «The words» below.|התרגום עם AI כבוי בחנות הזו. מפעילים אותו תחת «AI» בניהול ← «כותב הדפים». בלעדיו כותבים את המילים ביד לכל שפה, תחת «המילים» למטה.")}{" "}
              <a className="underline" href="/admin/ai" data-testid="studio-lib-langs-settings">{say("فتح صفحة الذكاء|Open the AI page|פתיחת דף ה-AI")}</a>
            </p>
          ) : todoAll && !run ? (
            <p className="text-[10px] leading-4 text-white/40">{say("بالذكاء («كاتب الصفحات»): كل كبسة إلها كلفة صغيرة على حساب المتجر هناك. الترجمة بتنحط بمسودة الصفحة، وما بتوصل للمتجر إلا بالنشر.|With AI («Page writer»): each press has a small cost on the store's account there. The translation goes into the page's draft, and reaches the store only once published.|עם AI («כותב הדפים»): לכל לחיצה עלות קטנה בחשבון החנות שם. התרגום נכנס לטיוטת הדף, ומגיע לחנות רק בפרסום.")}</p>
          ) : null}
          {run?.state === "working" ? (
            <div className="flex items-center justify-between gap-2" data-testid="studio-lib-langs-working" data-lang={run.to}>
              <span className="text-[11px] text-white/70" role="status">{say(`عم تترجم لـ${say(LANG_WORD[run.to])}: ${run.done} من ${run.total}…|Translating into ${say(LANG_WORD[run.to])}: ${run.done} of ${run.total}…|מתרגם ל${say(LANG_WORD[run.to])}: ${run.done} מתוך ${run.total}…`)}</span>
              <button type="button" className={small} onClick={() => { stopRun.current = true; }} data-testid="studio-lib-langs-stop">{say("إيقاف|Stop|עצירה")}</button>
            </div>
          ) : null}
          {run?.state === "done" ? (
            <div className="space-y-1" data-testid="studio-lib-langs-done" data-added={run.added} data-left={run.left}>
              {run.added ? (
                <p className="text-[11px] leading-5 text-emerald-200/90" role="status">
                  {say(`انترجم ${run.added} نص، وصاروا بمسودة الصفحة.|${run.added} texts translated, now in the page's draft.|${run.added} טקסטים תורגמו, כעת בטיוטת הדף.`)}
                  {store.langs.enabled.length > 1 ? ` ${say("بيبيّنوا بالمعاينة عند تبديل «لغة الصفحة» من فوق.|They show in the preview when «Page language» is switched above.|הם מוצגים בתצוגה בהחלפת «שפת הדף» למעלה.")}` : ""}
                </p>
              ) : !run.error ? (
                <p className="text-[11px] leading-5 text-amber-200/90" role="status">{say("ما رجعت ترجمة: إعادة المحاولة بعد شوي.|No translation came back: try again in a little while.|לא חזר תרגום: לנסות שוב בעוד רגע.")}</p>
              ) : null}
              {run.error ? <p className="text-[11px] leading-5 text-amber-200/90" role="alert" data-testid="studio-lib-langs-error">{say("الترجمة وقفت:|The translation stopped:|התרגום נעצר:")} {run.error}</p> : null}
              {run.added && run.left ? <p className="text-[10px] leading-4 text-white/45" data-testid="studio-lib-langs-left">{say(`${run.left} ضلّوا متل ما هم (أسماء وأكواد، أو ترجمة ما رجعت سليمة): بينكتبوا باليد من «الكلام» تحت.|${run.left} stayed as they were (names and codes, or a translation that didn't come back whole): they can be written by hand under «The words» below.|${run.left} נשארו כפי שהיו (שמות וקודים, או תרגום שלא חזר שלם): אפשר לכתוב אותם ביד תחת «המילים» למטה.`)}</p> : null}
              {run.unasked ? <p className="text-[10px] leading-4 text-white/45" data-testid="studio-lib-langs-unasked">{say(`${run.unasked} لسا ما انترجموا: كبسة «ترجمة» بتكمّل من محل ما وقفت.|${run.unasked} are not translated yet: «Translate» carries on from where it stopped.|${run.unasked} עוד לא תורגמו: «תרגום» ממשיך מהמקום שבו נעצר.`)}</p> : null}
              {run.turned ? <p className="text-[10px] leading-4 text-white/45" data-testid="studio-lib-langs-turned">{say("والاتجاه صار «مع اللغة»: من اليمين للشمال بالعربي والعبري.|And its direction is now «With the language»: right to left in Arabic and Hebrew.|והכיוון כעת «לפי השפה»: מימין לשמאל בערבית ובעברית.")}</p> : null}
              {run.added ? (
                <button type="button" className={small} disabled={busy} onClick={untranslate} data-testid="studio-lib-langs-undo">
                  {say("تراجع عن الترجمة|Take the translation back|ביטול התרגום")}
                </button>
              ) : null}
            </div>
          ) : null}
        </section>
      ) : null}

      <section className="space-y-2 rounded-xl border border-accent-400/25 bg-accent-500/8 p-3" aria-label={say("عدّلي كل شي فيها|Edit anything in it|עריכת כל דבר בו")} data-testid="studio-lib-edit-hint">
        <h4 className="text-[11px] font-medium text-white/85">{say("عدّلي كل شي فيها عالصفحة نفسها|Edit anything in it, right on the page|עריכת כל דבר, ישר בדף")}</h4>
        <ul className="list-disc space-y-0.5 ps-4 text-[11px] leading-5 text-white/65">
          <li>{say("كبسة على أي إشي (عنوان، زر، كرت، رسمة) بتختاره.|A click on anything (a headline, a button, a card, a drawing) picks it.|לחיצה על כל דבר (כותרת, כפתור, כרטיס, ציור) בוחרת אותו.")}</li>
          <li>{say("اسحبيه لتحرّكيه، ومن أطرافه كبّريه وصغّريه، ومن الدائرة فوقه دوّريه.|Drag it to move it, pull its sides to size it, and turn it by the knob above it.|גררו כדי להזיז, משכו את הצדדים לשינוי גודל, וסובבו בידית שמעליו.")}</li>
          <li>{say("من هاللوحة: خطّه، حجمه، لونه، خلفيته، زواياه وحركته.|From this panel: its font, size, colour, background, corners and motion.|מהלוח הזה: גופן, גודל, צבע, רקע, פינות ותנועה.")}</li>
          <li>{say("دبل كليك على الكلام لتكتبي مكانه.|Double-click words to write over them.|לחיצה כפולה על מילים כדי לכתוב במקומן.")}</li>
          <li>{say("اختاري زر (أو صورة أو كرت) وحطّيله رابط: وين بيودّي لما ينكبس.|Pick a button (or a picture, or a card) and give it a link: where it leads when pressed.|בחרו כפתור (או תמונה, או כרטיס) ותנו לו קישור: לאן הוא מוביל בלחיצה.")}</li>
          <li>{say("اختاري رسمة وحطّي صورة من عندك مكانها.|Pick a drawing and put a picture of your own in its place.|בחרו ציור ושימו תמונה משלכם במקומו.")}</li>
          <li>{say("كرت منتج: اختياره بيعرض منتج من المتجر، باسمه وسعره وصورته.|A product's card: pick it to show one of the store's products, by its name, price and picture.|כרטיס מוצר: בחירתו מציגה מוצר מהחנות, בשמו, במחירו ובתמונתו.")}</li>
          <li>{say("فورم: اختيار زرها أو خانة منها بيحدّد وين بتروح (النشرة أو رسائل المتجر).|A form: picking its button or one of its boxes says where it goes (the newsletter or the store's messages).|טופס: בחירת הכפתור או אחד השדות קובעת לאן הוא נשלח (ניוזלטר או הודעות החנות).")}</li>
          <li>{say("زر السلة أو البحث أو الحساب: اختياره بيخلّيه يعمل شغل المتجر نفسه، أو يضيف منتج للسلة.|A bag, search or account button: pick it to make it do the store's own, or put a product in the bag.|כפתור סל, חיפוש או חשבון: בחירתו גורמת לו לעשות את פעולת החנות, או להוסיף מוצר לסל.")}</li>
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
        {acted ? (
          <div className="flex items-center justify-between gap-2 pt-1">
            <span className="text-[11px] text-white/60" data-testid="studio-lib-actions-count">{say(`${acted} أزرار بتعمل شغل المتجر|${acted} buttons do the store's own|${acted} כפתורים עושים את פעולות החנות`)}</span>
            <button type="button" className={small} disabled={busy} onClick={() => setProps({ actions: undefined }, say("أزرار القطعة متل ما المكتبة عملتها|The piece's buttons as the library made them|כפתורי הפריט כפי שהספרייה בנתה"))} data-testid="studio-lib-actions-reset">
              {say("رجوع لتجربة المكتبة|Back to the library's demo|חזרה להדגמת הספרייה")}
            </button>
          </div>
        ) : null}
        {formed ? (
          <div className="flex items-center justify-between gap-2 pt-1">
            <span className="text-[11px] text-white/60" data-testid="studio-lib-forms-count">{say(`${formed} فورمات بتوصل للمتجر|${formed} forms reach the store|${formed} טפסים מגיעים לחנות`)}</span>
            <button type="button" className={small} disabled={busy} onClick={() => setProps({ forms: undefined }, say("فورمات القطعة متل ما المكتبة عملتها|The piece's forms as the library made them|טפסי הפריט כפי שהספרייה בנתה"))} data-testid="studio-lib-forms-reset">
              {say("رجوع لتجربة المكتبة|Back to the library's demo|חזרה להדגמת הספרייה")}
            </button>
          </div>
        ) : null}
        {carded ? (
          <div className="flex items-center justify-between gap-2 pt-1">
            <span className="text-[11px] text-white/60" data-testid="studio-lib-products-count">{say(`${carded} كروت بتعرض منتجات المتجر|${carded} cards show store products|${carded} כרטיסים מציגים מוצרי חנות`)}</span>
            <button type="button" className={small} disabled={busy} onClick={() => setProps({ products: undefined }, say("فك ربط كروت القطعة بالمنتجات|Unlink the piece's cards from products|ביטול קישור כרטיסי הפריט למוצרים"))} data-testid="studio-lib-products-reset">
              {say("فك الكل|Unlink all|ביטול הכול")}
            </button>
          </div>
        ) : null}
        {pictured ? (
          <div className="flex items-center justify-between gap-2 pt-1">
            <span className="text-[11px] text-white/60" data-testid="studio-lib-pictures-count">{say(`${pictured} صور حطّيتيها|${pictured} pictures set|${pictured} תמונות הוגדרו`)}</span>
            <button type="button" className={small} disabled={busy} onClick={() => setProps({ pictures: undefined }, say("رجّعي رسومات القطعة|Put the piece's drawings back|החזרת ציורי הפריט"))} data-testid="studio-lib-pictures-reset">
              {say("رجّعي الرسومات|Put the drawings back|החזרת הציורים")}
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
              <Field label={w.length > 90 ? `${w.slice(0, 90)}…` : w} value={ownIn(w)} multiline={w.length > 60} maxLength={600} onSave={(v) => setWord(w, v)} />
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
