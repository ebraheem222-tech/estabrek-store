"use client";
import Link from "next/link";
import { usePathname } from "@/lib/shopPath";
import { createContext, useContext, useEffect, useRef, useState } from "react";
import { useCart, BAG_OPEN } from "@/store/cart";
import { SEARCH_OPEN } from "@/lib/shopEvents";
import { useStorefrontSettings } from "@/components/StorefrontFeaturesProvider";
import { useOptionalAccount } from "@/store/account";
import { useBodyScrollLock } from "@/lib/bodyScrollLock";
import { useLanguage } from "./Language";
import { Icon } from "./Icons";
import { RoseThemeProvider } from "./RoseThemeProvider";
import { RouteLoader } from "./RouteLoader";
import { SmoothScroll } from "./SmoothScroll";
import { RoseMiniBag } from "./RoseMiniBag";
import { RoseSecret } from "./RoseSecret";
import { FloatingDock } from "./FloatingDock";
import { RoseWave } from "./RoseWave";
import { PerfOverlay } from "./PerfOverlay";
import { useNames, useStoreIdentity } from "@/store/storeIdentity";
import { markOf, pick } from "@/lib/storeIdentity";
import { useStoreLook } from "@/store/storeLook";
import { say } from "@/storeThemes/words";
import { LanguageSwitch } from "./LanguageSwitch";
import { tr } from "@/lib/words";
import { dirOf } from "@/lib/i18n";
import { watchPageIdle } from "@/lib/pageIdle";
import { watchScrollingFlag } from "@/lib/pageRest";

type RoseNavLink = { href: string; label: string; children?: RoseNavLink[] };
export type RoseStoreData = {
  siteName?: string | null;
  logoUrl?: string | null;
  navLinks?: RoseNavLink[];
  footerDescription?: string;
  instagram?: string;
  contactPhone?: string | null;
  whatsappNumber?: string | null;
  contactEmail?: string | null;
  announcement?: string;
  announcementHref?: string;
  footerEnabled?: boolean;
  /** Where a picked colour shows (header.storefront.colorFollow): the whole store, or the product area only. */
  colorFollow?: "everything" | "product";
  /** The store's secret (header.storefront.secret*): holding the logo down opens it. */
  secret?: { enabled: boolean; code?: string; text?: string };
  /** Free delivery from this subtotal (header.delivery.freeOver), for the small bag's progress line. */
  freeOver?: number | null;
};
const StoreContext = createContext<RoseStoreData>({});
export function useRoseStore() { return useContext(StoreContext); }
function Brand() {
  const store = useContext(StoreContext);
  const { language: lang } = useLanguage();
  const ar = lang === "ar";
  const id = useStoreIdentity();
  const n = useNames();
  const tagline = pick(id.tagline, lang);
  return (
    <Link href="/" className="atelier-brand" aria-label={`${markOf(id, "en")} home`}>
      {store.logoUrl ? (
        <img
          className="brand-logo"
          src={store.logoUrl}
          alt=""
          width="45"
          height="45"
        />
      ) : (
        <Icon name="spark" />
      )}
      <span>
        <span className="brand-arabic">{n.store}</span>
        {tagline ? <span className="brand-english">{tagline}</span> : null}
      </span>
    </Link>
  );
}
function Header() {
  const { language } = useLanguage();
  const lang = language;
  const ar = lang === "ar";
  const id = useStoreIdentity();
  // The rose design's own words (its fabric story, its greeting) belong to the store that wears it.
  const look = useStoreLook();
  const rose = look.rose;
  // A store on a theme: its header takes the shape its theme's design gives it (store-themes.css, "the header").
  const headerKind = !rose ? look.theme?.design?.header : undefined;
  const n = useNames();
  const { count } = useCart();
  // Admin → الإعدادات → السلة والدفع: the bag icon opens the small bag instead of the bag page.
  const bagOnIcon = useStorefrontSettings().miniBagOnIcon;
  // Shopper accounts are an admin switch (Settings → حسابات الزبائن); off = visitors only.
  const accountsOn = useOptionalAccount() !== null;
  const store = useContext(StoreContext);
  const [menuOpen, setMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const menuButton = useRef<HTMLButtonElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const open = menuOpen || searchOpen;
  useBodyScrollLock(open);
  const links: RoseNavLink[] = store.navLinks?.length
    ? store.navLinks
    : [
        { href: "/#arrivals", label: tr(lang, "وصل حديثاً", "New arrivals") },
        { href: "/#collections", label: tr(lang, "المجموعات", "Collections") },
        rose ? { href: "/#craft", label: tr(lang, "عالم الأقمشة", "The fabric story") } : { href: "/shop", label: tr(lang, "كل المنتجات", "All products") },
      ];
  // A theme piece's own search button asks for the shop's search (library/actions.ts): this header's, taken.
  useEffect(() => {
    const ask = (event: Event) => {
      event.preventDefault();
      setMenuOpen(false);
      setSearchOpen(true);
    };
    window.addEventListener(SEARCH_OPEN, ask);
    return () => window.removeEventListener(SEARCH_OPEN, ask);
  }, []);
  useEffect(() => {
    if (!open) return;
    const previousFocus = document.activeElement as HTMLElement | null;
    (searchOpen
      ? searchRef.current
      : dialogRef.current?.querySelector<HTMLElement>("a, button")
    )?.focus();
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setMenuOpen(false);
        setSearchOpen(false);
      }
      if (event.key !== "Tab" || !dialogRef.current) return;
      const elements = Array.from(
        dialogRef.current.querySelectorAll<HTMLElement>(
          "a[href], button, input",
        ),
      );
      const first = elements[0];
      const last = elements[elements.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last?.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first?.focus();
      }
    }
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      previousFocus?.focus();
    };
  }, [open, searchOpen]);
  return (
    <>
      <div className="atelier-announcement" dir={dirOf(lang)}>
        <span>
          {store.announcement ? (
            <Link href={store.announcementHref || "/shop"}>
              {store.announcement}
            </Link>
          ) : (
            rose ? tr(lang, "أناقة تليق بكِ، وراحة ترافق يومكِ.", "Modern modesty. Beautifully yours.") : pick(id.tagline, lang) || tr(lang, "أهلاً فيكم بمتجرنا", "Welcome to our store")
          )}
        </span>
        <span className="announcement-right">
          {ar ? (rose ? `مرحباً بكِ في ${n.store}` : `أهلاً وسهلاً في ${n.store}`) : tr(lang, "", "Welcome to {0}", [n.store])}
          <Icon name="spark" width="11" height="11" />
        </span>
      </div>
      <header data-studio-region="header" className="atelier-header" data-th-header={headerKind} dir={dirOf(lang)}>
        <Brand />
        <nav
          className="atelier-desktop-nav"
          aria-label={tr(lang, "القائمة الرئيسية", "Main navigation")}
        >
          {links.map((link) => (
            <div key={link.href} className="rose-nav-item">
              <Link href={link.href}>{link.label}</Link>
              {link.children?.length ? (
                <div className="rose-nav-dropdown">
                  {link.children
                    .flatMap((c) => [c, ...(c.children || [])])
                    .map((child, i) => (
                      <Link key={`${child.href}-${i}`} href={child.href}>
                        {child.label}
                      </Link>
                    ))}
                </div>
              ) : null}
            </div>
          ))}
        </nav>
        <div className="atelier-actions">
          <LanguageSwitch />
          <span className="action-divider" />
          <button
            className="atelier-icon-button"
            aria-label={tr(lang, "البحث", "Search")}
            onClick={() => setSearchOpen(true)}
          >
            <Icon name="search" />
          </button>
          <Link
            className="atelier-icon-button wishlist-link"
            href="/wishlist"
            aria-label={tr(lang, "المفضلة", "Wishlist")}
          >
            <Icon name="heart" />
          </Link>
          {accountsOn ? (
            <Link
              className="atelier-icon-button account-link"
              href="/account"
              aria-label={tr(lang, "حسابي", "My account")}
            >
              <Icon name="user" />
            </Link>
          ) : null}
          <Link
            className="atelier-icon-button cart-link"
            href="/cart"
            onClick={(event) => {
              if (!bagOnIcon || event.metaKey || event.ctrlKey || event.shiftKey || /(^|\/)cart$/.test(window.location.pathname)) return;
              event.preventDefault();
              window.dispatchEvent(new CustomEvent(BAG_OPEN));
            }}
            aria-label={`${tr(lang, "حقيبة التسوق", "Shopping bag")}${count ? ` (${count})` : ""}`}
          >
            <Icon name="bag" />
            {count > 0 && <span className="atelier-cart-count">{count}</span>}
          </Link>
          <button
            ref={menuButton}
            className="atelier-icon-button menu-toggle"
            aria-label={tr(lang, "فتح القائمة", "Open menu")}
            aria-expanded={menuOpen}
            aria-controls="atelier-menu"
            onClick={() => setMenuOpen(true)}
          >
            <Icon name="menu" />
          </button>
        </div>
      </header>
      {open && (
        <div
          className="atelier-overlay"
          onClick={() => {
            setMenuOpen(false);
            setSearchOpen(false);
          }}
        >
          <div
            ref={dialogRef}
            id="atelier-menu"
            className={`atelier-dialog ${searchOpen ? "search-dialog" : ""}`}
            role="dialog"
            aria-modal="true"
            aria-label={
              searchOpen
                ? tr(lang, "البحث", "Search")
                : tr(lang, "القائمة", "Navigation")
            }
            dir={dirOf(lang)}
            onClick={(event) => event.stopPropagation()}
          >
            <div className="dialog-top">
              <Brand />
              <button
                className="atelier-icon-button"
                aria-label={tr(lang, "إغلاق", "Close")}
                onClick={() => {
                  setMenuOpen(false);
                  setSearchOpen(false);
                }}
              >
                <Icon name="close" />
              </button>
            </div>
            {searchOpen ? (
              <form action="/search" className="atelier-search-form">
                <label htmlFor="atelier-search">
                  {tr(lang, "ابحثي عن قطعتكِ القادمة.", "Find your next favourite.")}
                </label>
                <div>
                  <input
                    id="atelier-search"
                    ref={searchRef}
                    type="search"
                    name="q"
                    required
                    placeholder={
                      tr(lang, "عمّ تبحثين؟", "What are you looking for?")
                    }
                  />
                  <button
                    className="atelier-icon-button"
                    type="submit"
                    aria-label={tr(lang, "ابحثي", "Submit search")}
                  >
                    <Icon name="arrow" />
                  </button>
                </div>
              </form>
            ) : (
              <nav className="atelier-mobile-nav">
                {[
                  ...links.flatMap((link) => [
                    link,
                    ...(link.children || []).flatMap((child) => [
                      child,
                      ...(child.children || []),
                    ]),
                  ]),
                  {
                    href: "/shop",
                    label: tr(lang, "تسوّقي كل المنتجات", "Shop all"),
                  },
                  {
                    href: "/contact",
                    label: tr(lang, "تواصلي معنا", "Get in touch"),
                  },
                ]
                  .filter(
                    (link, index, all) =>
                      all.findIndex((item) => item.href === link.href) ===
                      index,
                  )
                  .map((link, index) => (
                    <Link
                      key={link.href}
                      href={link.href}
                      onClick={() => setMenuOpen(false)}
                    >
                      <span className="menu-index">0{index + 1}</span>
                      {link.label}
                      <Icon name="arrow" />
                    </Link>
                  ))}
              </nav>
            )}
            <p className="dialog-footnote">
              {tr(lang, "قطعتكِ القادمة تبدأ هنا.", "Good things start with a little curiosity.")}
            </p>
          </div>
        </div>
      )}
    </>
  );
}
function Footer() {
  const store = useContext(StoreContext);
  const { language } = useLanguage();
  const lang = language;
  const ar = lang === "ar";
  const id = useStoreIdentity();
  const look = useStoreLook();
  const rose = look.rose;
  // A store on a theme: its footer takes the kind its theme's design gives it (store-themes.css, "the footer"):
  // a big invitation or a "what's new" band over it, a block of its strong colour, or just a line.
  const theme = !rose ? look.theme : null;
  const footerKind = theme?.design?.footer;
  const n = useNames();
  const accountsOn = useOptionalAccount() !== null;
  if (store.footerEnabled === false) return null;
  return (
    <footer data-studio-region="footer" className="atelier-footer" data-th-footer={footerKind} dir={dirOf(lang)}>
      {/* The page flows into the footer on a wave (rose-showcase.css). */}
      <RoseWave className="rose-footer-wave" />
      {theme && (footerKind === "bigcta" || footerKind === "newsletter") ? (
        <div className="th-footer-band" data-kind={footerKind}>
          <p className="th-footer-band-title">{footerKind === "bigcta" ? say(theme.copy.title, lang).replace(/\n/g, " ") : tr(lang, "كل جديد عنّا بمكان واحد", "Everything new from us, in one place")}</p>
          <Link href="/shop" className="th-footer-band-cta">{footerKind === "bigcta" ? say(theme.copy.cta, lang) : tr(lang, "شوفوا الجديد", "See what's new")}</Link>
        </div>
      ) : null}
      <div className="footer-main">
        <div>
          <Brand />
          <p>
            {store.footerDescription ||
              (rose
                ? tr(lang, `اختيارات تجمع الاحتشام والراحة والأناقة. من ${n.store}، لكل تفاصيلكِ الجميلة.`, "Modest pieces. Beautiful details. Made for every side of you.")
                : pick(id.about, lang))}
          </p>
          <div className="footer-socials">
            {store.instagram && (
              <a href={store.instagram} target="_blank" rel="noreferrer">
                Instagram ↗
              </a>
            )}
            {store.contactPhone && (
              <a href={`tel:${store.contactPhone}`} dir="ltr">
                {store.contactPhone}
              </a>
            )}
            {store.contactEmail && (
              <a href={`mailto:${store.contactEmail}`}>{store.contactEmail}</a>
            )}
          </div>
        </div>
        <div className="footer-links">
          <div>
            <span>{tr(lang, "اكتشفي", "Explore")}</span>
            <Link href="/shop">
              {tr(lang, "تسوّقي كل القطع", "Shop the collection")}
            </Link>
            <Link href="/wishlist">{tr(lang, "المفضلة", "Your wishlist")}</Link>
            {accountsOn ? <Link href="/account">{tr(lang, "حسابي وطلباتي", "My account & orders")}</Link> : null}
            <Link href="/cart">
              {tr(lang, "حقيبة التسوق", "Your shopping bag")}
            </Link>
          </div>
          <div>
            <span>{tr(lang, "نحن هنا", "Here for you")}</span>
            <Link href="/contact">{tr(lang, "تواصلي معنا", "Contact us")}</Link>
            <Link href="/about">{tr(lang, "قصتنا", "Our story")}</Link>
          </div>
        </div>
      </div>
      <div className="footer-wordmark" aria-hidden="true" dir={dirOf(lang)}>
        {n.store}
      </div>
      <div className="footer-bottom">
        <span>© {new Date().getFullYear()} {n.store}</span>
        <span>
          {tr(lang, `صُنع بعناية في ${n.store}.`, "Made with care at {0}.", [n.store])}
        </span>
        <a href="#main-content" className="back-top">
          {tr(lang, "للأعلى", "Back to top")}
          <Icon name="arrow" />
        </a>
      </div>
    </footer>
  );
}
export function StorefrontChrome({
  children,
  legacyHeader,
  legacyFooter,
  enabled,
  storeData = {},
}: {
  children: React.ReactNode;
  legacyHeader: React.ReactNode;
  legacyFooter: React.ReactNode;
  enabled: boolean;
  storeData?: RoseStoreData;
}) {
  const pathname = usePathname();
  // The admin's editor shows a page at /studio-frame: the home there looks as the home does
  // (the frame marks it), and the shopper's picked colour stays out of it.
  const studio = /(^|\/)studio-frame$/.test(pathname);
  // The template gallery (app/[lang]/design-frame) shows a template on its own, with its own header and footer.
  const bare = /(^|\/)design-frame$/.test(pathname);
  const [studioHome, setStudioHome] = useState(false);
  const [standalone, setStandalone] = useState(studio);
  useEffect(() => setStandalone(studio && Boolean(document.querySelector('[data-studio-document-kind="block"]'))), [studio, pathname]);
  useEffect(() => setStudioHome(studio && Boolean(document.querySelector("[data-studio-home]"))), [studio, pathname]);
  const home = pathname === "/" || studioHome;
  // The page at rest stops drawing what only moves for show (lib/pageIdle.ts); not in the editor's frame.
  useEffect(() => { if (!studio && !bare) { watchPageIdle(); watchScrollingFlag(); } }, [studio, bare]);
  useEffect(() => {
    document.documentElement.dataset.cinematicHome =
      enabled && home ? "true" : "false";
    document.documentElement.dataset.cinematicStorefront = enabled
      ? "true"
      : "false";
    return () => {
      delete document.documentElement.dataset.cinematicHome;
      delete document.documentElement.dataset.cinematicStorefront;
    };
  }, [enabled, home]);
  if (bare || studio && standalone) return <>{children}</>;
  if (!enabled)
    return (
      <>
        {legacyHeader}
        {children}
        {legacyFooter}
      </>
    );
  return (
      <StoreContext.Provider value={storeData}>
        {/* Outside the page's shell (it is new on every page): the logo that fills while the next page loads. */}
        {studio ? null : <RouteLoader logoUrl={storeData.logoUrl} />}
        {studio ? null : <SmoothScroll on={home} />}
        {studio ? null : <RoseMiniBag freeOver={storeData.freeOver ?? null} />}
        {studio ? null : <FloatingDock />}
        {studio ? null : <RoseSecret enabled={storeData.secret?.enabled !== false} code={storeData.secret?.code} text={storeData.secret?.text} />}
        <RoseThemeProvider key={pathname}
          restoreSelection={!pathname.startsWith("/about") && !studio}
          colorScope={storeData.colorFollow === "product" ? "product" : "everything"}
          className={`cinematic-shell ${home ? "cinematic-home-shell" : "cinematic-interior-shell"}`}
        >
          {bare ? null : <Header />}
          {children}
          {bare ? null : <Footer />}
          {bare ? null : <PerfOverlay />}
        </RoseThemeProvider>
      </StoreContext.Provider>
  );
}
