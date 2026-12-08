/**
 * Isolated browser regression fixture. This renders the actual admin StudioPage and
 * the actual storefront StudioBridge, while every admin API stays in this module.
 * Its only write over HTTP is to the existing, local catalog-server test endpoint.
 * Start catalog-server:4100, storefront:3000 (ADMIN_ORIGIN includes admin:5178),
 * and admin Vite:5178. Never point this fixture at a merchant backend.
 */
import { createRoot } from "react-dom/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { AxiosError, type InternalAxiosRequestConfig } from "axios";
import StudioPage from "../../src/studio/StudioPage";
import { ADDABLE, newElement } from "../../src/studio/columns";
import { NEEDS, makeNode, type AddKind } from "../../src/studio/insert";
import { simulate } from "../../src/studio/draft";
import { newFooter, newHeader } from "../../src/studio/blockDefaults";
import { buildTemplate } from "../../src/studio/templates/catalog";
import VisualControlsPage from "../../src/features/settings/VisualControlsPage";
import type { PageDraft, PageDraftOp, PageTreeNode } from "../../src/api/pages.api";
import { api } from "../../src/api/http";
import { expandComponents, variantsOf } from "../../../estabrek-store-backend/src/lib/componentTree";
import { expandLists } from "../../../estabrek-store-backend/src/lib/collectionTree";
import { env } from "../../src/config/env";
import { authStore } from "../../src/store/auth.store";
import { applySkin, readSkin } from "../../src/theme/skin";
import "../../src/index.css";
import "../../src/App.css";
import "../../src/theme/skins.css";

const PAGE_ID = "editor-controls-fixture";
// The test API: :4100, or VITE_FIXTURE_API beside another session's run (catalog-server.mjs with CATALOG_PORT).
const FIXTURE = (import.meta.env.VITE_FIXTURE_API as string | undefined) || "http://127.0.0.1:4100";
// The shop's own address: :3000 unless this PC can't open it (VITE_FIXTURE_SHOP, e.g. http://127.0.0.1:3900).
const SHOP = (import.meta.env.VITE_FIXTURE_SHOP as string | undefined) || "http://127.0.0.1:3000";
env.VITE_API_BASE_URL = `${FIXTURE}/v1`;
env.VITE_STOREFRONT_BASE_URL = SHOP;
api.defaults.baseURL = `${FIXTURE}/v1`;
applySkin(readSkin());
authStore.setAdmin({ id: "local-canvas-owner", email: "owner@example.test", role: "SUPERADMIN", owner: true } as never);

// The editor's tests use the inspector docked with every setting listed (as they were written); ?beside turns on
// what a new browser gets: the inspector beside the element, one section of settings at a time.
// ?basics: docked, one group at a time, as a new browser's one panel has it (the basics first and the groups as
// lines under them, src/studio/basics.ts).
const besideFixture = new URLSearchParams(location.search).has("beside");
const basicsFixture = new URLSearchParams(location.search).has("basics");
// ?fresh: none of that, nor anything this browser kept from the editor: what a new account meets the first time.
// ?kept: none of that either, but what this browser kept stays (the editor again after a ?fresh visit).
const freshFixture = new URLSearchParams(location.search).has("fresh");
const keptFixture = new URLSearchParams(location.search).has("kept");
if (keptFixture) {
  // As this browser left it.
} else if (freshFixture) {
  for (const key of Object.keys(localStorage)) if (/^(estabrek\.)?studio\./.test(key)) localStorage.removeItem(key);
} else {
  localStorage.setItem("estabrek.studio.dock", besideFixture ? "beside" : "side");
  localStorage.setItem("estabrek.studio.sections", besideFixture || basicsFixture ? "sections" : "all");
  // …and on the editor's two side columns (the Add panel and the layers on one side, the settings on the other): they
  // keep them. ?onePanel shows what a new browser gets: one panel beside a rail of actions (src/studio/ActRail.tsx).
  localStorage.setItem("studio.panels", new URLSearchParams(location.search).has("onePanel") ? "one" : "two");
  // …and on the Add panel's long list. ?onePanel and ?addDoors show it behind its doors, as a new browser gets it in
  // either layout (src/studio/addDoors.ts).
  localStorage.setItem("studio.add", ["onePanel", "addDoors"].some((k) => new URLSearchParams(location.search).has(k)) ? "doors" : "list");
  // …and on the tools under the page all out, the first-time card seen (src/studio/editorMode.ts, plan ر7: ?fresh
  // shows them as a new account meets them).
  localStorage.setItem("studio.canvasTools", "out");
  localStorage.setItem("studio.welcomed", "1");
}

const text = (en: string, ar: string = en) => ({ en, ar, he: en });
const savedTheme = new URLSearchParams(location.search).has("theme") ? { id: "circuit", mode: "dark", custom: { palette: { dark: { accent: "#22cc88" } } } } : undefined;
const at = "2026-11-06T00:00:00.000Z";
const publishingFixture = new URLSearchParams(location.search).has("publishing");
const blockRegionFixture = new URLSearchParams(location.search).has("blockRegion");
const commerceFixture = new URLSearchParams(location.search).get("commerce");
const publicationSlug = blockRegionFixture ? "/__block/fixture-header" : commerceFixture === "cart" || commerceFixture === "shop" ? `/${commerceFixture}` : publishingFixture ? `/publication-fixture-${new URLSearchParams(location.search).get("lang") === "ar" ? "ar" : "en"}` : "/editor-controls";
let publicationStatus = publishingFixture ? "DRAFT" : "PUBLISHED";
let hasDraft = true;
let publicationDelivery: Record<string, unknown> | null = null;
const publication = () => ({ status: publicationStatus, slug: publicationSlug, publishAt: null, unpublishAt: null, state: publicationStatus === "PUBLISHED" ? "live" : "draft", public: publicationStatus === "PUBLISHED" });
const initial: PageDraft = {
  version: 1, rev: 0, baseHash: "isolated-editor-fixture", sections: [], trash: [], startedAt: at, updatedAt: at,
  tree: { version: 1, root: { id: "page", type: "page", props: {}, children: [
    { id: "objects", type: "section", name: "Objects section", props: { contained: false }, style: { base: { pad: [24, 24, 24, 24], minHeight: "700px", bg: "#f5f7fc" } }, children: [
      { id: "drawing", type: "svg", name: "Editable drawing", props: { art: { viewBox: "0 0 100 100", nodes: [{ t: "circle", a: { cx: "50", cy: "50", r: "40", fill: "#ff3366" } }] } }, style: { base: { width: "180px", height: "180px" } } },
      { id: "model", type: "model3d", name: "Editable model", props: { model: "sneaker", height: 220, drag: false, anim: { type: "none" } }, style: { base: { width: "320px", height: "220px" } } },
      { id: "questions", type: "accordion", name: "Questions", props: { items: [{ q: text("Question"), a: text("Answer") }] } },
    ] },
  ] } },
};
if (commerceFixture === "cart" || commerceFixture === "shop") {
  initial.tree.root.children = [{ id: "objects", type: "section", name: "Commerce section", props: { contained: true }, style: { base: { pad: [24, 24, 24, 24] } }, children: commerceFixture === "shop"
    ? [{ id: "commerce-shop", type: "shop", props: { columns: 3, mobileColumns: 2, showFilters: true, showSearch: true } }]
    : [{ id: "commerce-cartItems", type: "cartItems", props: {} }, { id: "commerce-cartSummary", type: "cartSummary", props: {} }, { id: "commerce-cartCheckout", type: "cartCheckout", props: {} }],
  }];
}
if (new URLSearchParams(location.search).has("editingRegression")) {
  initial.tree.root.children = [{ id: "objects", type: "section", props: {}, style: { base: { minHeight: "850px", pad: [30, 30, 30, 30] } }, children: [
    { id: "headline", type: "heading", props: { text: text("[b]Editable headline[/b]"), rich: true, level: 2 }, style: { base: { width: "400px" } } },
    { id: "body-copy", type: "text", props: { text: text("[i]Editable body[/i]"), rich: true }, style: { base: { width: "400px" } } },
    { id: "action", type: "button", props: { label: text("[b]Editable action[/b]"), href: "/shop", rich: true }, style: { base: { width: "240px" } } },
    { id: "reviews", type: "testimonials", name: "Movable reviews", props: { items: [{ quote: text("A nested customer quote"), name: text("Customer name"), role: text("Customer role") }], columns: 1 }, style: { base: { width: "500px", layer: { x: 10, y: 45, anchor: "top-start" } } } },
    { id: "links", type: "menu", props: { items: [{ label: text("First link"), href: "/shop" }, { label: text("Second link"), href: "/about" }] } },
  ] }];
}
if (new URLSearchParams(location.search).has("partTypes")) {
  initial.tree.root.children = [{ id: "objects", type: "section", props: {}, style: { base: { pad: [24, 24, 24, 24] } }, children: [
    { id: "timer", type: "countdown", props: { until: "2099-12-31T23:59:00Z", look: "boxes" } },
    { id: "links", type: "menu", props: { items: [{ label: text("First link", "الرابط الأول"), href: "/shop" }, { label: text("Second link", "الرابط الثاني"), href: "/about" }] } },
    { id: "comparison", type: "beforeAfter", props: { before: "/templates/photo-1.svg", after: "/templates/photo-2.svg" }, style: { base: { width: "400px", height: "220px" } } },
  ] }];
}
if (new URLSearchParams(location.search).has("catalogEquality")) {
  initial.tree.root.children![0].children = [{ id: "category-equality", type: "categories", props: { title: text("فساتين"), ids: ["dresses"] } }];
}
if (new URLSearchParams(location.search).has("scaledPart")) {
  const reviews = initial.tree.root.children![0].children!.find(node => node.id === "reviews")!;
  reviews.style = { base: { width: "500px", scale: 1.4, layer: { x: 50, y: 55, anchor: "center" } } };
}
if (new URLSearchParams(location.search).has("legacyParts")) {
  initial.sections = [{ id: "old", type: "CUSTOM_HTML", order: 0, isVisible: true, data: { html: '<p>Legacy copy</p><div><span>Nested legacy text</span></div>' } }] as any;
  initial.tree.root.children = [{ id: "old-node", type: "legacy", props: { sectionId: "old" } }];
}
// Pieces of the theme library on the page, as the library puts them (?lib=site-solsticeisle,faq-classic).
const libFixture = new URLSearchParams(location.search).get("lib");
if (libFixture) initial.tree.root.children = libFixture.split(",").filter(Boolean).slice(0, 6).map((item, i) => ({ id: `lib-${i + 1}`, type: "lib", props: { item } }));
if (new URLSearchParams(location.search).has("deepWidgets")) {
  initial.tree.root.children = [
    { id: "widgets", type: "section", props: { contained: true }, style: { base: { pad: [24, 24, 24, 24], minHeight: "500px" } }, children: [
      { id: "reviews", type: "testimonials", name: "Customer stories", props: { items: [{ quote: text("A nested customer quote"), name: text("Customer name"), role: text("Customer role"), stars: 5 }], columns: 1 }, style: { base: { rotateZ: 5 } } },
      { id: "questions", type: "accordion", name: "Questions", props: { items: [{ q: text("Nested question"), a: text("Nested answer"), open: true }] } },
    ] },
    { id: "overlap-section", type: "section", props: {}, style: { base: { minHeight: "350px" } }, children: [
      { id: "over-back", type: "alert", name: "Behind widget", props: { text: text("Behind message") }, style: { base: { width: "320px", layer: { x: 10, y: 10, anchor: "top-start" }, z: 1 } } },
      { id: "over-front", type: "alert", name: "Front widget", props: { text: text("Front message") }, style: { base: { width: "320px", layer: { x: 10, y: 10, anchor: "top-start" }, z: 5 } } },
    ] },
  ];
}
if (new URLSearchParams(location.search).has("objectEdges")) {
  const art = { viewBox: "0 0 200 40", nodes: [{ t: "path", a: { d: "M0 20L100 0L200 20V40H0Z", fill: "currentColor" } }] };
  const edges = { top: { art, height: 24, color: "accent", front: true }, bottom: { art, height: 32, phone: 16, color: "accent-soft", flip: true, front: true } };
  const seeds: Array<[string, Record<string, unknown>]> = [
    ["heading", { text: text("Heading") }], ["text", { text: text("Copy") }],
    ["button", { label: text("Shop"), href: "/shop" }],
    ["image", { src: "/templates/photo-1.svg", href: "/shop", alt: text("Photo") }],
    ["video", { src: "/templates/fixture.mp4", controls: true }],
    ["svg", { art }], ["model3d", { model: "sneaker" }],
    ["accordion", { items: [{ q: text("Question"), a: text("Answer") }] }],
    ["pricing", { billing: true, items: [{ name: text("Plan"), price: text("10"), features: text("Feature") }] }],
    ["filterGallery", { items: [{ title: text("Gallery"), image: "/templates/photo-1.svg" }] }],
    ["marquee", { items: [text("Words")] }], ["icon", { name: "heart" }],
    ["divider", {}], ["spacer", { size: 40 }], ["stack", {}],
    ["chart", { kind: "bar", items: [] }], ["clock", {}], ["instrument", { kind: "piano" }],
  ];
  initial.tree!.root.children![0].children = seeds.map(([type, props]) => ({ id: `edge-${type}`, type, props: { ...props, edges }, style: { base: { width: "240px", height: "140px" } } }));
}
// A heading for words on a curve, and a slider whose slides are its parts (focus mode, A6).
if (new URLSearchParams(location.search).has("kinds")) {
  initial.tree!.root.children![0].children!.unshift(
    { id: "curved", type: "heading", name: "Curved heading", props: { text: text("Summer sale on every scarf"), level: 2 }, style: { base: { width: "520px" } } },
    { id: "slides", type: "slider", name: "Slides", props: { slides: [
      { src: "/editorial/scarves.webp", kind: "image", caption: { en: "Scarves" } },
      { src: "/editorial/hijab-campaign.webp", kind: "image", caption: { en: "Hijabs" } },
      { src: "/editorial/rose-campaign-poster.webp", kind: "image" },
    ] }, style: { base: { width: "420px", height: "260px" } } },
  );
}
// Tiny and turned things for the canvas's picking (smart-selection.spec.ts): an 8 px dot placed over a card, and a
// box turned by 25°.
if (new URLSearchParams(location.search).has("tiny")) {
  initial.tree!.root.children = [
    { id: "objects", type: "section", name: "Tiny things", props: {}, style: { base: { minHeight: "520px", pad: [30, 30, 30, 30] } }, children: [
      { id: "card", type: "stack", name: "Card", props: {}, style: { base: { width: "360px", height: "240px", bg: "surface", layer: { x: 6, y: 10, anchor: "top-start" } } }, children: [] },
      { id: "dot", type: "svg", name: "Dot", props: { art: { viewBox: "0 0 10 10", nodes: [{ t: "circle", a: { cx: "5", cy: "5", r: "5", fill: "#e11d48" } }] } }, style: { base: { width: "8px", height: "8px", layer: { x: 18, y: 30, anchor: "top-start" } } } },
      { id: "tilted", type: "stack", name: "Tilted", props: {}, style: { base: { width: "180px", height: "100px", bg: "accent", rotateZ: 25, layer: { x: 62, y: 34, anchor: "top-start" } } }, children: [] },
    ] },
  ];
}
// One of every kind the Add panel makes, as it makes them (every-kind.spec.ts): what corners, a look and the other
// settings do on each. `?everyKind=40` rounds every one's corners by that much.
if (new URLSearchParams(location.search).has("everyKind")) {
  const radius = Number(new URLSearchParams(location.search).get("everyKind")) || 0;
  let n = 0;
  const ids = (prefix: string) => `${prefix}-${++n}`;
  const media: Record<string, string> = { image: "/templates/photo-1.svg", slider: "/templates/photo-1.svg", beforeAfter: "/templates/photo-1.svg", hotspots: "/templates/photo-1.svg", video: "/editorial/rose-campaign-mobile.mp4" };
  const kinds = ADDABLE.filter((k) => !["popup", "scrollScene", "product360", "lottie", "rive", "shop", "cartItems", "cartSummary", "cartCheckout"].includes(k));
  initial.tree!.root.children = [{ id: "objects", type: "section", name: "Every kind", props: {}, style: { base: { pad: [24, 24, 24, 24], gap: 24 } }, children: kinds.map((kind) => {
    const node = newElement(kind, "en", ids, media[kind]);
    const style = (node.style ?? {}) as Record<string, Record<string, unknown>>;
    return { ...node, id: `kind-${kind}`, style: { ...style, base: { ...(style.base ?? {}), ...(radius ? { radius } : {}) } } } as PageTreeNode;
  }) }];
}
// `?doorThumb=heading,text,button&lang=ar`: a page of just these, each made as the editor makes it when it is added
// in that language (insert.ts makeNode). The Add panel's door pictures are taken from it
// (estabrek-storefront/scripts/add-door-thumbs.mjs). `&doorBg=<colour>` paints behind the loose ones.
const doorThumb = new URLSearchParams(location.search).get("doorThumb");
if (doorThumb) {
  const q = new URLSearchParams(location.search);
  const lang = (["ar", "en", "he"].includes(q.get("lang") ?? "") ? q.get("lang") : "en") as "ar" | "en" | "he";
  let n = 0;
  const ids = (prefix: string) => `${prefix}-${++n}`;
  const photos = ["/templates/photo-1.svg", "/templates/photo-2.svg", "/templates/photo-3.svg"];
  // (A name with a colon is a whole template of the gallery's, `p:home-fashion-editorial`: its sections.)
  const made = doorThumb.split(",").filter(Boolean).flatMap((kind, i) => kind.includes(":")
    ? buildTemplate(kind, { lang, fam: "fashion", ids }) ?? []
    : [makeNode(kind as AddKind, lang, ids, NEEDS[kind as AddKind] === "video" ? "/editorial/rose-campaign-mobile.mp4" : NEEDS[kind as AddKind] ? photos[i % photos.length] : undefined)]) as PageTreeNode[];
  const loose = made.filter((node) => node.type !== "section");
  initial.tree!.root.children = [
    ...(loose.length ? [{ id: "door", type: "section", name: "Door", props: { contained: true }, style: { base: { pad: [20, 20, 20, 20], gap: 14, ...(q.get("doorBg") ? { bg: q.get("doorBg") } : {}) } }, children: loose } as PageTreeNode] : []),
    ...made.filter((node) => node.type === "section"),
  ];
}
// A small button in the middle of the page (so it needn't slide out from under the panel) and a headline, in a
// section taller than the screen: picking and dragging while the canvas comes closer (select-after-zoom.spec.ts).
if (new URLSearchParams(location.search).has("middle")) {
  initial.tree!.root.children = [
    { id: "objects", type: "section", name: "Middle", props: {}, style: { base: { minHeight: "1500px", pad: [30, 30, 30, 30] } }, children: [
      { id: "headline", type: "heading", props: { text: text("Editable headline"), level: 2 }, style: { base: { width: "400px" } } },
      { id: "action", type: "button", props: { label: text("Shop now"), href: "/shop" }, style: { base: { width: "160px", layer: { x: 50, y: 20, anchor: "center" } } } },
    ] },
  ];
}
// Two tall parts, the second out of sight at first, each with a small place to drop into: every part's boundaries,
// dragging into another part (the page scrolls by itself at the frame's edge) and the view coming to that part
// (canvas-bounds.spec.ts).
if (new URLSearchParams(location.search).has("twoParts")) {
  initial.tree!.root.children = [
    { id: "first", type: "section", name: "First part", props: {}, style: { base: { minHeight: "1100px", pad: [30, 30, 30, 30] } }, children: [
      { id: "headline", type: "heading", props: { text: text("First headline"), level: 2 }, style: { base: { width: "400px" } } },
      { id: "action", type: "button", props: { label: text("Carry me"), href: "/shop" }, style: { base: { width: "160px", layer: { x: 30, y: 30, anchor: "center" } } } },
      { id: "tray", type: "stack", name: "Tray", props: {}, style: { base: { width: "320px", minHeight: "220px", pad: [16, 16, 16, 16], bg: "#e8eefc", layer: { x: 70, y: 30, anchor: "center" } } }, children: [
        { id: "tray-text", type: "text", props: { text: text("On the tray") } },
      ] },
    ] },
    { id: "second", type: "section", name: "Second part", props: {}, style: { base: { minHeight: "900px", pad: [30, 30, 30, 30], bg: "#f3f0ff" } }, children: [
      { id: "second-headline", type: "heading", props: { text: text("Second headline"), level: 2 }, style: { base: { width: "400px" } } },
      { id: "shelf", type: "stack", name: "Shelf", props: {}, style: { base: { width: "320px", minHeight: "220px", pad: [16, 16, 16, 16], bg: "#ffffff" } }, children: [
        { id: "shelf-text", type: "text", props: { text: text("On the shelf") } },
      ] },
    ] },
  ];
}
// The ready header and footer from the Add panel, as they are added (name, menu and search; about and links), with
// a part between them: editing a header's menu or search, and moving and sizing what is in them (header-nav.spec.ts).
if (new URLSearchParams(location.search).has("header")) {
  let n = 0;
  const ids = (prefix: string) => `${prefix}-${++n}`;
  initial.tree!.root.children = [
    { ...newHeader("en", ids), id: "head" },
    { id: "middle", type: "section", name: "Middle part", props: {}, style: { base: { minHeight: "420px", pad: [30, 30, 30, 30] } }, children: [
      { id: "middle-headline", type: "heading", props: { text: text("Between the header and the footer"), level: 2 }, style: { base: { width: "520px" } } },
    ] },
    { ...newFooter("en", ids), id: "foot" },
  ];
  // `?header&row`: the name, the menu and the search in one row (a stack), as an owner builds a header by hand.
  if (new URLSearchParams(location.search).has("row")) initial.tree!.root.children![0] = {
    id: "head", type: "section", name: "Header", props: { tag: "header", contained: true }, style: { base: { pad: [16, 0, 16, 0] } }, children: [
      { id: "bar", type: "stack", name: "Bar", props: {}, style: { base: { direction: "row", justify: "center", align: "center", gap: 32 } }, children: [
        { id: "brand", type: "heading", props: { level: 3, text: text("Store name") } },
        { id: "nav", type: "menu", props: { items: [{ label: text("Everything"), href: "/shop" }, { label: text("New in"), href: "/shop?sort=new" }, { label: text("About us"), href: "/about" }], layout: "row", phone: "fold" } },
        { id: "find", type: "search", props: { look: "pill" }, style: { base: { width: "260px" } } },
      ] },
    ],
  };
  // `&axes`: the name moves only sideways and the search only up and down (two that can't be carried together).
  if (new URLSearchParams(location.search).has("axes")) {
    const bar = initial.tree!.root.children![0].children![0];
    bar.children![0].style = { base: { movement: "horizontal" } };
    bar.children![2].style = { base: { width: "260px", movement: "vertical" } };
  }
}
// A header from the template library, as the gallery adds it (`?libraryHeader=s:dna-header-mega-heavy:plain`): the
// name, the menu and the search side by side in rows (header-nav.spec.ts).
const libraryHeader = new URLSearchParams(location.search).get("libraryHeader");
if (libraryHeader) {
  let n = 0;
  const built = buildTemplate(libraryHeader, { lang: "en", fam: "fashion", ids: (prefix: string) => `${prefix}-${++n}` });
  if (!built) throw new Error(`No library template ${libraryHeader}`);
  initial.tree!.root.children = [
    { ...built[0], id: "head" },
    { id: "middle", type: "section", name: "Middle part", props: {}, style: { base: { minHeight: "420px", pad: [30, 30, 30, 30] } }, children: [
      { id: "middle-headline", type: "heading", props: { text: text("Under the header"), level: 2 }, style: { base: { width: "520px" } } },
    ] },
  ];
}
// Places that used to leave an element unmovable (canvas-stuck.spec.ts): a part with a perspective of its own (its
// own CSS) holding a button placed freely and one turned into depth, and a holder with no height holding a button.
if (new URLSearchParams(location.search).has("stuck")) {
  initial.tree!.root.children = [
    { id: "deep", type: "section", name: "Deep part", props: { code: { css: "perspective: 900px;", out: ".pt-deep{perspective: 900px;}" } }, style: { base: { minHeight: "420px", pad: [30, 30, 30, 30] } }, children: [
      { id: "flat", type: "button", name: "Flat button", props: { label: text("Flat"), href: "/shop" }, style: { base: { width: "160px", layer: { x: 30, y: 30, anchor: "center" } } } },
      { id: "tipped", type: "button", name: "Tipped button", props: { label: text("Tipped"), href: "/shop" }, style: { base: { width: "160px", rotateX: 35, layer: { x: 70, y: 60, anchor: "center" } } } },
    ] },
    { id: "plain", type: "section", name: "Plain part", props: {}, style: { base: { minHeight: "320px", pad: [30, 30, 30, 30] } }, children: [
      { id: "thin", type: "stack", name: "Thin holder", props: {}, style: { base: { width: "400px", height: "0px" } }, children: [
        { id: "lost", type: "button", name: "Lost button", props: { label: text("Lost"), href: "/shop" }, style: { base: { width: "160px", layer: { x: 20, y: 0, anchor: "top-start" } } } },
      ] },
      { id: "free", type: "button", name: "Free button", props: { label: text("Free"), href: "/shop" }, style: { base: { width: "160px", layer: { x: 50, y: 60, anchor: "center" } } } },
    ] },
  ];
}
// Words on their grounds, for the contrast note (contrast-note.spec.ts): pale words and dark words on a light part,
// a button, and pale words inside a dark card (its own ground, not the part's).
if (new URLSearchParams(location.search).has("contrast")) {
  initial.tree!.root.children = [
    { id: "light", type: "section", name: "Light part", props: {}, style: { base: { minHeight: "520px", pad: [30, 30, 30, 30], bg: "#fbf7f4" } }, children: [
      { id: "faint", type: "heading", name: "Faint words", props: { text: text("Pale words on a light ground"), level: 3 }, style: { base: { width: "460px", color: "#e8b7cf", size: 16 } } },
      { id: "clear", type: "heading", name: "Clear words", props: { text: text("Dark words on a light ground"), level: 3 }, style: { base: { width: "460px", color: "#1d1a1f", size: 16 } } },
      { id: "cta", type: "button", name: "Call", props: { label: text("Shop now"), href: "/shop" }, style: { base: { width: "200px" } } },
      { id: "card", type: "stack", name: "Dark card", props: {}, style: { base: { width: "460px", pad: [20, 20, 20, 20], bg: "#1d1a1f" } }, children: [
        { id: "carded", type: "text", name: "Words on the card", props: { text: text("Pale words on a dark card") }, style: { base: { color: "#e8b7cf", size: 16 } } },
      ] },
    ] },
  ];
}
// A card and a button for shapes by equations and an element's own CSS (G, C).
if (new URLSearchParams(location.search).has("shapes")) {
  initial.tree!.root.children = [
    { id: "objects", type: "section", name: "Shapes", props: {}, style: { base: { pad: [32, 32, 32, 32] } }, children: [
      { id: "card", type: "stack", name: "Card", props: {}, style: { base: { width: "320px", height: "200px", bg: "accent" } }, children: [] },
      { id: "cta", type: "button", name: "Call", props: { label: text("Shop now"), href: "/shop" }, style: { base: { width: "200px" } } },
    ] },
  ];
}
// A physics world with three bodies (one hung from a rope), and a heading of its own physics (I1, I2, I4).
if (new URLSearchParams(location.search).has("physics")) {
  initial.tree!.root.children = [
    { id: "world", type: "section", name: "World", props: { world: { start: "drop", walls: "open", bounce: 0.5, on: "view" } }, style: { base: { minHeight: "520px", pad: [24, 24, 24, 24] } }, children: [
      { id: "ball", type: "button", name: "Ball", props: { label: text("Ball"), href: "/shop" }, style: { base: { width: "120px", height: "120px", radius: 999 } } },
      { id: "card", type: "heading", name: "Card", props: { text: text("Sale"), level: 3 }, style: { base: { width: "200px" } } },
      { id: "tag", type: "button", name: "Tag", props: { label: text("Tag"), href: "/shop", body: { hang: "rope" } }, style: { base: { width: "120px" } } },
    ] },
    { id: "own", type: "section", name: "Own", props: {}, style: { base: { pad: [24, 24, 24, 24] } }, children: [
      { id: "falls", type: "heading", name: "Falls", props: { text: text("Falls in"), level: 2 }, style: { base: { width: "320px" } } },
    ] },
  ];
}
// A real video (the shop's own campaign clip) for the video editor (focus mode, A4).
if (new URLSearchParams(location.search).has("video")) {
  initial.tree!.root.children![0].children!.unshift({ id: "clip", type: "video", name: "Clip", props: { src: "/editorial/rose-campaign-mobile.mp4", muted: true, controls: true }, style: { base: { width: "240px", height: "420px" } } });
}
// A real photo (the shop's own, so the frame can read its pixels) for the sparkling stars (focus mode, A3).
if (new URLSearchParams(location.search).has("sparkle")) {
  initial.tree!.root.children![0].children!.unshift({ id: "photo", type: "image", name: "Photo", props: { src: "/editorial/scarves.webp", alt: text("Scarves") }, style: { base: { width: "360px", height: "260px" } } });
}
// A drawn picture whose subject is off the middle (a red disc and a navy one, bottom right, on a pale ground):
// its colours and its subject are known, for what the editor reads from a picture's pixels.
if (new URLSearchParams(location.search).has("subject")) {
  initial.tree!.root.children![0].children!.unshift({ id: "target", type: "image", name: "Target", props: { src: "/templates/fixture-subject.svg", alt: text("A red disc") }, style: { base: { width: "360px", height: "270px" } } });
}
if (new URLSearchParams(location.search).has("narrow")) {
  initial.tree!.root.children![0].style = { base: { width: "160px", minHeight: "900px", pad: [0, 0, 0, 0] } };
}
if (new URLSearchParams(location.search).has("padded")) {
  const drawing = initial.tree!.root.children![0].children![0];
  drawing.props.art = { viewBox: "0 0 200 100", nodes: [{ t: "rect", a: { width: "200", height: "100", fill: "#3366ff" } }] };
  drawing.style = { base: { width: "200px", pad: [20, 20, 20, 20], border: { width: 5, color: "#ff0000" } } };
}
// The test server's own home page (old sections and the rose scenes, like a converted store's home) for trying the
// editor on what a real store has.
if (new URLSearchParams(location.search).has("home")) {
  const page = await fetch(`${FIXTURE}/v1/storefront/page?slug=${encodeURIComponent("/")}`).then((r) => r.json()).catch(() => null) as { sections?: Array<{ id: string; order?: number }> } | null;
  if (page?.sections?.length) {
    initial.sections = page.sections as never;
    initial.tree.root.children = page.sections.slice().sort((a, b) => (a.order ?? 0) - (b.order ?? 0)).map((s) => ({ id: `s-${s.id}`, type: "legacy", props: { sectionId: s.id } }));
  }
}
let draft = structuredClone(initial);
const writes: Array<{ ops: PageDraftOp[]; rev: number }> = [];
const requests: Array<{ method: string; path: string }> = [];
let globalVisualControls: any = { version: 1, revision: 0 };
let lastLayout: unknown = null;
let layoutSource: MessageEventSource | null = null;
const clone = <T,>(v: T): T => JSON.parse(JSON.stringify(v));
function locate(nodeId: string, node = draft.tree.root, parent: PageTreeNode | null = null): { node: PageTreeNode; parent: PageTreeNode | null; index: number } | null {
  if (node.id === nodeId) return { node, parent, index: parent?.children?.findIndex((n) => n.id === nodeId) ?? 0 };
  for (const child of node.children ?? []) { const found = locate(nodeId, child, node); if (found) return found; }
  return null;
}
// Matching the draft API's replacement semantics is essential for real undo/redo.
function applyOps(ops: PageDraftOp[]) {
  for (const op of ops) {
    if (op.op === "setLookStyle" || op.op === "setLookMotion") { draft.tree = simulate(draft, op).tree; continue; }
    const found = "nodeId" in op ? locate(op.nodeId) : null;
    if (op.op === "setStyle" && found) {
      const style = { ...found.node.style };
      if (op.style && Object.keys(op.style).length) style[op.screen] = clone(op.style);
      else delete style[op.screen];
      if (Object.keys(style).length) found.node.style = style; else delete found.node.style;
    } else if (op.op === "setProps" && found) found.node.props = clone(op.props);
    else if (op.op === "setName" && found) { if (op.name) found.node.name = op.name; else delete found.node.name; }
    else if (op.op === "setMotion" && found) { if (op.motion) found.node.motion = clone(op.motion); else delete found.node.motion; }
    else if (op.op === "move" && found?.parent) {
      const target = locate(op.parentId ?? draft.tree.root.id)?.node;
      if (!target || locate(target.id, found.node)) throw new Error("Invalid or cyclic fixture move");
      found.parent.children!.splice(found.index, 1);
      const children = target.children ??= [];
      children.splice(Math.max(0, Math.min(children.length, op.index)), 0, found.node);
    } else if (op.op === "insert") {
      const target = locate(op.parentId)?.node;
      if (!target) throw new Error("Unknown fixture insert target");
      const children = target.children ??= [];
      children.splice(Math.max(0, Math.min(children.length, op.index)), 0, clone(op.node));
    } else if (op.op === "remove" && found?.parent) found.parent.children!.splice(found.index, 1);
    else throw new Error(`Unsupported fixture operation: ${op.op}`);
  }
  draft.rev++;
  draft.updatedAt = new Date().toISOString();
}
// A blog with two items (?collections): lists drawn in the preview like the API draws them.
const fixtureCollections = new URLSearchParams(location.search).has("collections") ? [{
  id: "col-blog", slug: "blog", name: { ar: "المدونة", en: "Blog", he: "בלוג" }, templateId: null, items: 2, published: 2, createdAt: at, updatedAt: at,
  fields: [{ id: "title", type: "text", name: { en: "Title", ar: "العنوان" }, required: true }, { id: "cover", type: "image", name: { en: "Cover" } }, { id: "excerpt", type: "longText", name: { en: "Summary" } }],
}] : [];
const fixtureItems = [
  { id: "it-1", slug: "spring", data: { title: { en: "Spring notes", ar: "ملاحظات الربيع" }, cover: "/templates/photo-2.svg", excerpt: { en: "Light colours for warm days" } }, publishedAt: "2026-03-01", createdAt: "2026-03-01", sort: 1 },
  { id: "it-2", slug: "autumn", data: { title: { en: "Autumn edit", ar: "تشكيلة الخريف" }, cover: "/templates/photo-3.svg" }, publishedAt: "2026-09-01", createdAt: "2026-09-01", sort: 2 },
];
// Main components made in this page's editor: drawn in the preview like the API draws them.
const components: Array<{ id: string; name: string; tree: any }> = [];
const componentInfo = (c: { id: string; name: string; tree: any }) => ({ id: c.id, name: c.name, updatedAt: at, hasDraft: false, variants: variantsOf(c.tree).map((v: any) => ({ id: v.id, name: v.name ?? null, type: v.type, node: v })), uses: 1 });
let tokenState: { tokens: Record<string, unknown>; draft: Record<string, unknown> | null } = { tokens: { version: 1, colors: [], fonts: [], spaces: [], radii: [], shadows: [] }, draft: null };
async function syncPreview() {
  const response = await fetch(`${FIXTURE}/__test/preview-draft`, {
    method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...draft, tree: expandLists(expandComponents(draft.tree as any, new Map(components.map((c) => [c.id, variantsOf(c.tree)]))), new Map(fixtureCollections.map((c) => [c.id, { collection: c as any, items: fixtureItems as any }])), { preview: true }), pageId: PAGE_ID, ...(commerceFixture || blockRegionFixture ? { slug: publicationSlug } : {}), siteStyles: [], designTokens: tokenState.draft ?? tokenState.tokens }), credentials: "omit",
  });
  if (!response.ok) throw new Error(`Local fixture update failed: ${response.status}`);
}
function response(config: InternalAxiosRequestConfig, data: unknown) { return { data: clone(data), status: 200, statusText: "OK", headers: {}, config }; }
api.defaults.adapter = async (config) => {
  const method = (config.method ?? "get").toUpperCase();
  const path = new URL(config.url ?? "", `${FIXTURE}/v1/`).pathname.replace(/^\/v1/, "");
  requests.push({ method, path });
  const body = typeof config.data === "string" ? JSON.parse(config.data) : config.data;
  const shared = /^\/admin\/pages\/(owned-header|owned-footer)(?:\/(.*))?$/.exec(path);
  if (shared) {
    const docId = shared[1], route = shared[2] ?? "";
    const region = docId === "owned-header" ? "header" : "footer";
    const sharedDraft: PageDraft = { version: 1, rev: 0, baseHash: docId, sections: [], trash: [], startedAt: at, updatedAt: at,
      tree: { version: 1, root: { id: "page", type: "page", props: {}, children: [{ id: `shared-${region}`, type: "section", props: { tag: region }, children: [{ id: `shared-${region}-label`, type: "heading", props: { level: 2, text: text(`Shared ${region} document`) } }] }] } } };
    if (!route && method === "GET") return response(config, { id: docId, name: `Shared ${region}`, kind: "block", slug: `/__block/${region}`, format: 2, status: "PUBLISHED", sections: [] });
    if (route === "draft" && method === "GET") return response(config, { draft: sharedDraft, main: "ar" });
    if (route === "tree" && method === "GET") return response(config, { format: 2, tree: sharedDraft.tree, saved: true });
    if (route === "preview-token" && method === "POST") {
      const token = `good-${docId}`;
      const saved = await fetch(`${FIXTURE}/__test/preview-draft`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...sharedDraft, pageId: docId, slug: `/__block/${region}`, previewToken: token, siteStyles: [] }) });
      if (!saved.ok) throw new Error("Shared local preview failed");
      return response(config, { token, expiresAt: new Date(Date.now() + 1_800_000).toISOString() });
    }
    throw new Error(`Unexpected shared-document request: ${method} ${path}`);
  }
  // The words helper: the store's switch (off with ?aiOff), and answers made of what was asked (kept for the specs).
  if (path === "/admin/ai-pages/status" && method === "GET") return response(config, { pageWriter: !new URLSearchParams(location.search).has("aiOff") });
  if (path === "/admin/ai-pages/words" && method === "POST") {
    ((window as unknown as { __aiAsked?: unknown[] }).__aiAsked ??= []).push(clone(body));
    const said = String(body.text ?? "");
    const options = body.action === "write" ? [`${body.about}: made for you`, `Meet ${body.about}`, `${body.about}, your way`]
      : body.action === "translate" ? [`[${body.to}] ${said}`]
        : [`${said} (${body.action} 1)`, `${said} (${body.action} 2)`, `${said} (${body.action} 3)`];
    return response(config, { options });
  }
  // A theme library piece's words in another of the store's languages: each text back under its key, in that
  // language's letters (so the preview shows its faces and its direction), but for one that "doesn't come back".
  if (path === "/admin/ai-pages/piece" && method === "POST") {
    ((window as unknown as { __aiAsked?: unknown[] }).__aiAsked ??= []).push(clone(body));
    const mark: Record<string, string> = { ar: "عربي", he: "עברית", en: "English" };
    const texts = Object.fromEntries(Object.entries(body.texts as Record<string, string>).filter(([, v]) => v !== "Menu").map(([k, v]) => [k, `${mark[body.to]} ${v}`]));
    return response(config, { texts });
  }
  if (path === "/admin/ai-pages/alt" && method === "POST") {
    ((window as unknown as { __aiAsked?: unknown[] }).__aiAsked ??= []).push(clone(body));
    return response(config, { alt: "A red disc beside a navy one on a pale ground" });
  }
  // The background maker's words: one take, as the server sends it cleaned (a base, a palette and its four colours).
  if (path === "/admin/ai-pages/background" && method === "POST") {
    ((window as unknown as { __aiAsked?: unknown[] }).__aiAsked ??= []).push(clone(body));
    return response(config, { options: [{ layers: { base: "marble", palette: "metal" }, colours: { bg: "#0b0618", c1: "#8b5cf6", c2: "#c084fc", c3: "#f0abfc" } }] });
  }
  // The scene maker's words: one take, as the server sends it cleaned (a shape, where they stand, and its two colours).
  if (path === "/admin/ai-pages/scene" && method === "POST") {
    ((window as unknown as { __aiAsked?: unknown[] }).__aiAsked ??= []).push(clone(body));
    return response(config, { options: [{ layers: { shape: "spark", layout: "frame" }, colours: { color: "#e8c35a", secondary: "#fff3d0" } }] });
  }
  // The particle-scene maker's words: one take, as the server sends it cleaned (what they make, how each looks, three colours).
  if (path === "/admin/ai-pages/particles" && method === "POST") {
    ((window as unknown as { __aiAsked?: unknown[] }).__aiAsked ??= []).push(clone(body));
    return response(config, { options: [{ pieces: { subject: "rose", look: "sparkle" }, colours: { c1: "#ff5fa2", c2: "#ffd1e6", c3: "#ffffff" }, colouring: "three" }] });
  }
  // The motion maker's words: one take, as the server sends it cleaned (how things come in, how fast, in what order).
  if (path === "/admin/ai-pages/motion" && method === "POST") {
    ((window as unknown as { __aiAsked?: unknown[] }).__aiAsked ??= []).push(clone(body));
    return response(config, { options: [{ pieces: { entrance: "fade", pace: "slow", order: "wave" } }] });
  }
  // The design variables: the draft lives here, and the preview gets it like the API sends it.
  if (path === "/admin/collections" && method === "GET") return response(config, fixtureCollections);
  // The store's pages (the editor's one search lists them): this one, and two others.
  if (path === "/admin/pages" && method === "GET") return response(config, [
    { id: PAGE_ID, name: "Direct canvas local fixture", slug: publicationSlug, status: publicationStatus, kind: "page" },
    { id: "page-about", name: "من نحن", slug: "/about", status: "PUBLISHED", kind: "page" },
    { id: "page-faq", name: "أسئلة متكررة", slug: "/faq", status: "DRAFT", kind: "page" },
    { id: "block-hero", name: "Saved hero", slug: "/__block/hero", status: "DRAFT", kind: "block" },
  ]);
  if (path === "/admin/pages/components" && method === "GET") return response(config, components.map(componentInfo));
  if (path === "/admin/pages/components" && method === "POST") {
    const made = { id: `comp-${components.length + 1}`, name: String(body.name), tree: { version: 1, root: { id: "page", type: "page", props: {}, children: [{ id: "variants", type: "section", props: { contained: true }, children: [{ ...clone(body.node), name: body.node.name || body.name }] }] } } };
    components.unshift(made);
    return response(config, componentInfo(made));
  }
  if (path === "/admin/design-tokens" && method === "GET") return response(config, tokenState);
  if (path === "/admin/design-tokens/draft" && method === "PUT") { tokenState = { ...tokenState, draft: clone(body.tokens) }; await syncPreview(); return response(config, tokenState); }
  if (path === "/admin/design-tokens/draft" && method === "DELETE") { tokenState = { ...tokenState, draft: null }; await syncPreview(); return response(config, tokenState); }
  if (path === "/admin/design-tokens/publish" && method === "POST") { tokenState = { tokens: tokenState.draft ?? tokenState.tokens, draft: null }; await syncPreview(); return response(config, tokenState); }
  if (path === "/admin/visual-controls" && method === "GET") return response(config, globalVisualControls);
  if (path === "/admin/visual-controls" && method === "PUT") {
    if (body.revision !== globalVisualControls.revision) throw new AxiosError("Conflict", "409", config, undefined, { ...response(config, {}), status: 409 });
    globalVisualControls = { ...clone(body), revision: body.revision + 1 }; return response(config, globalVisualControls);
  }
  if (path === "/admin/media/models/sign") throw new AxiosError("Local fixture upload", "409", config, undefined, { ...response(config, {}), status: 409 });
  if (method === "GET" && path === "/admin/media/models") return response(config, { items: [], maxBytes: 25_000_000, cloudinary: false });
  // A video made in the editor (focus mode, A4): the same clip with a mark (the making is the backend's, tested there).
  if (method === "POST" && path === "/admin/media/videos/edit") return response(config, { url: `/editorial/rose-campaign-mobile.mp4?made=${body.project.clips.length}`, poster: null, width: 720, height: 1280, length: 6 });
  // A picture's edit (focus mode): the copy is the same photo with a mark (the edit itself is the backend's, tested there).
  if (method === "POST" && path === "/admin/uploads/edit") {
    if (!String(body?.url ?? "").startsWith("/editorial/")) return Promise.reject(new AxiosError("The picture has to be in the media library to be edited", "404", config, null, { status: 404, statusText: "Not Found", headers: {}, config, data: { error: "NOT_IN_LIBRARY", message: "The picture has to be in the media library to be edited" } } as any));
    return response(config, { file: { url: `/editorial/scarves.webp?edit=${encodeURIComponent(JSON.stringify(body.recipe)).length}` }, width: 640, height: 480 });
  }
  if (method === "POST" && path === "/admin/media/models/local") {
    if (!(body instanceof FormData) || !(body.get("file") instanceof File)) throw new Error("Expected multipart GLB");
    return response(config, { id: "uploaded", url: "/templates/fixture.glb", displayName: "Uploaded model", size: 100, provider: "LOCAL", createdAt: at });
  }
  if (path === `/admin/pages/${PAGE_ID}/preview-token` && method === "POST") return response(config, { token: "good-draft", expiresAt: new Date(Date.now() + 1_800_000).toISOString() });
  if (method === "GET" && path === `/admin/pages/${PAGE_ID}/publication`) return response(config, { publication: publication(), delivery: publicationDelivery, hasDraft });
  if (method === "GET" && path === `/admin/pages/${PAGE_ID}/publication/check`) return response(config, { state: publicationStatus === "PUBLISHED" ? "shown" : "not_public", checkedAt: new Date().toISOString(), targets: [] });
  if (method === "POST" && path === `/admin/pages/${PAGE_ID}/draft/publish` && publishingFixture) {
    if (body.rev !== draft.rev || body.expectedPublication?.status !== publicationStatus) throw new Error("Stale publishing fixture confirmation");
    const id = `publication-${Date.now()}`;
    const result = await fetch(`${FIXTURE}/__test/published-page`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ slug: publicationSlug, page: { id: PAGE_ID, name: "Published fixture", slug: publicationSlug, status: "PUBLISHED", format: 2, tree: draft.tree, sections: [], publicationRevision: id } }) });
    if (!result.ok) throw new Error("Local publication failed");
    publicationStatus = "PUBLISHED"; hasDraft = false;
    publicationDelivery = { version: 1, id, state: "delivered", attempts: 1, createdAt: at, checkedAt: at, retryAt: null, targets: [{ origin: SHOP, ok: true }] };
    return response(config, { ok: true, format: 2, publication: publication(), delivery: publicationDelivery });
  }
  if (path === `/admin/pages/${PAGE_ID}/draft/ops` && method === "POST") {
    if (body.rev !== undefined && body.rev !== draft.rev) throw new AxiosError("Fixture revision conflict", "409", config, undefined, { ...response(config, {}), status: 409 });
    const previous = clone(draft);
    try { applyOps(body.ops); hasDraft = true; await syncPreview(); }
    catch (error) { draft = previous; throw error; }
    writes.push({ ops: clone(body.ops), rev: draft.rev });
    return response(config, { draft });
  }
  if (method === "GET" && path === `/admin/pages/${PAGE_ID}/draft`) return response(config, { draft: hasDraft ? draft : null, main: "ar" });
  if (method === "GET" && path === `/admin/pages/${PAGE_ID}/tree`) return response(config, { format: 2, tree: draft.tree, saved: true });
  if (method === "GET" && path === `/admin/pages/${PAGE_ID}`) return response(config, { id: PAGE_ID, name: "Direct canvas local fixture", slug: publicationSlug, format: 2, status: publicationStatus, sections: [] });
  if (method === "GET" && path === "/admin/settings") return response(config, { id: "fixture", siteName: "Local canvas regression", header: { ...(new URLSearchParams(location.search).has("ownedRegions") ? { storeDesign: { mode: "cms", homeId: PAGE_ID, headerId: "owned-header", footerId: "owned-footer" } } : {}), storeTheme: savedTheme, languages: { enabled: ["en", "ar"], default: "ar" }, identity: { name: text("Canvas fixture"), industry: "fashion", audience: "all" }, storefront: { mobileBottomNavEnabled: false, liveChatEnabled: false } } });
  if (method === "GET" && path === "/admin/site-styles") return response(config, { styles: [], draft: null });
  // The store's catalog as the admin lists it (the test shop's own first category and products), for the pickers
  // of a products block and a categories block.
  if (method === "GET" && path === "/admin/catalog/categories") return response(config, [{ id: "dresses", name: "Dresses", slug: "dresses" }, { id: "hijabs", name: "Hijabs", slug: "hijabs" }]);
  if (method === "GET" && path === "/admin/catalog/products") return response(config, [{ id: "coat", title: "Rose dress", slug: "rose-dress", isActive: true, categoryId: "dresses" }, { id: "bag", title: "Rose hijab", slug: "rose-hijab", isActive: true, categoryId: "hijabs" }]);
  if (method === "GET" && ["/admin/pages/blocks", "/admin/pages/templates"].includes(path)) return response(config, []);
  throw new Error(`Unmocked admin request (blocked): ${method} ${path}`);
};
window.addEventListener("message", (event) => {
  const frame = document.querySelector<HTMLIFrameElement>('[data-testid="studio-frame"]');
  if (event.origin === SHOP && event.source === frame?.contentWindow && event.data?.source === "estabrek-studio" && event.data.type === "layout") {
    lastLayout = clone(event.data);
    layoutSource = event.source;
  }
});
Object.assign(window, { __canvasHarness: {
  getDraft: () => clone(draft), getWrites: () => clone(writes), getRequests: () => clone(requests),
  getLayout: () => layoutSource === document.querySelector<HTMLIFrameElement>('[data-testid="studio-frame"]')?.contentWindow ? clone(lastLayout) : null,
  getNode: (id: string) => clone(locate(id)),
  // Reset by opening a fresh harness page; this also resets the real editor history.
} });
const client = new QueryClient({ defaultOptions: { queries: { retry: false, refetchOnWindowFocus: false } } });
client.setQueryData(["store-themes", "full"], { themes: ["circuit", "ink-library"].map(id => ({ id, name: text(id), blurb: text(id), family: "general", mode: "dark", modes: ["light", "dark"], swatch: ["#111111", "#222222", "#3344ff", "#4455ff"], hero: "split", motion: "soft" })), models: [], fonts: [], defaults: {} });
try {
  if (publishingFixture) {
    const cleared = await fetch(`${FIXTURE}/__test/published-page`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ slug: publicationSlug, page: null }) });
    if (!cleared.ok) throw new Error("Local publication reset failed");
  }
  await syncPreview();
  createRoot(document.getElementById("root")!).render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[`/studio/${PAGE_ID}`]}>
        <Routes><Route path="/studio/:id" element={new URLSearchParams(location.search).has("visualControls") ? <VisualControlsPage /> : <StudioPage />} /></Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
} catch (error) {
  document.getElementById("root")!.textContent = `Local canvas harness failed: ${String(error)}`;
  throw error;
}
