import { COLOUR_STRENGTHS, SCENE_COLOUR_KEYS, type ColourStrength, type SceneColourKey } from "./colourEngine";
import { pointerFxOf, type PointerFxKind } from "../../../shared/pictureFx";
import { PERSONA_IDS } from "./personas";
import { miniBagById } from "./miniBagDesigns";
type SeasonalThemeMode = "auto" | "none" | "winter" | "ramadan" | "eid" | "black-friday" | "summer";
type LiveChatPosition = "bottom-left" | "bottom-right" | "bottom-center";
type ChatbotPosition = "bottom-left" | "bottom-right" | "bottom-center";
type ToastPosition = "top-right" | "top-left" | "bottom-right" | "bottom-left";
/** Where a colour the shopper picks shows: the whole store (bar, header, page, footer) or a product page's product area only. */
export type ColorFollow = "everything" | "product";

export type StorefrontSettings = {
  // Seasonal Effects
  seasonalEffectsEnabled: boolean;
  seasonalTheme: SeasonalThemeMode;
  seasonalEffectsDuration: number;
  seasonalEffectsInterval: number;
  seasonalParticleCount: number;

  // Product Page
  product360ViewEnabled: boolean;
  product360AutoRotate: boolean;
  product360RotateSpeed: number;
  productBadgesEnabled: boolean;
  productStockIndicator: boolean;
  productStockThreshold: number;
  productSizeRecommender: boolean;
  productRecentlyViewed: boolean;
  productRecentlyViewedCount: number;
  productRecommendations: boolean;
  productRecommendationsCount: number;
  productQuickView: boolean;
  productZoomEnabled: boolean;
  productCompareEnabled: boolean;
  /** The reviews section and the stars by the price (RoseReviews.tsx). */
  productReviews: boolean;
  /** «كمّلي اللبسة» without AI: pieces in colours that go with her pick (RoseCompleteLook.tsx). */
  productCompleteLook: boolean;
  /** Arrival dates and the delivery price for her city (RoseDeliveryCity.tsx). */
  productDeliveryCity: boolean;
  /** What the product page's big picture does under the pointer: the zoom ("none"), or a live effect the graphics
   *  card draws in its place (shared/pictureFx.ts; lib/usePictureFx.ts). */
  productPictureFx: "none" | PointerFxKind | "3d";

  // Search & Discovery
  voiceSearchEnabled: boolean;
  imageSearchEnabled: boolean;
  /** «تسوّق باللون»: the page that finds products by a colour, and its link. */
  colourShopEnabled: boolean;
  aiRecommendationsEnabled: boolean;
  searchSuggestionsEnabled: boolean;
  searchHistoryEnabled: boolean;

  // Chat & Support
  liveChatEnabled: boolean;
  liveChatPosition: LiveChatPosition;
  liveChatWelcomeMessage: string;
  liveChatOfflineMessage: string;
  chatbotEnabled: boolean;
  chatbotPosition: ChatbotPosition;
  chatbotDraggable: boolean;
  /** The personality the chat speaks as (lib/personas.ts); "" = the plain assistant. */
  assistantPersona: string;
  whatsappEnabled: boolean;
  whatsappNumber: string;

  // Visual Effects
  confettiOnAddToCart: boolean;
  heartBurstOnWishlist: boolean;
  scrollAnimationsEnabled: boolean;
  magneticButtonsEnabled: boolean;
  cardTiltEffectEnabled: boolean;
  parallaxEffectsEnabled: boolean;

  // Cart & Checkout
  miniCartEnabled: boolean;
  /** The small bag's design (lib/miniBagDesigns.ts); "" = the bag as it always was. */
  miniBagDesign: string;
  /** The bag icon in the header opens the small bag instead of the bag page. */
  miniBagOnIcon: boolean;
  cartAnimationsEnabled: boolean;
  cartShakeOnAdd: boolean;
  checkoutProgressEnabled: boolean;
  couponAnimationsEnabled: boolean;
  allowManualCheckoutWithPayments: boolean;

  // Navigation
  mobileBottomNavEnabled: boolean;
  scrollToTopEnabled: boolean;
  breadcrumbsEnabled: boolean;
  stickyHeaderEnabled: boolean;
  scrollProgressEnabled: boolean;
  accessibilityToolsEnabled: boolean;

  // Notifications
  toastNotificationsEnabled: boolean;
  toastPosition: ToastPosition;
  toastThemeId: string;
  stockAlertEnabled: boolean;
  priceDropAlertEnabled: boolean;

  // Social Proof
  recentPurchasesPopup: boolean;
  viewersCountEnabled: boolean;
  soldCountEnabled: boolean;

  // CMS Overrides (core pages)
  cmsOverrideHome: boolean;
  cmsOverrideShop: boolean;
  cmsOverrideAbout: boolean;
  cmsOverrideContact: boolean;
  cmsOverrideSearch: boolean;
  cmsOverrideCart: boolean;

  // Theme & Colors
  themeColorsEnabled: boolean;
  colorFollow: ColorFollow;
  /** Which scenes dress the page in their colour while they hold the screen (lib/colourEngine.ts). */
  colorScenes: Record<SceneColourKey, boolean>;
  /** How strongly a colour tints the page's surfaces. */
  colorStrength: ColourStrength;
  /** Colours tapped on the shop's cards blend into one, the header wearing them as a gradient mesh (lib/colourMix.ts). */
  colorBlend: boolean;
  /** The store's secret: holding the logo down opens a hidden coupon (RoseSecret). */
  secretEnabled: boolean;
  secretCode: string;
  secretText: string;
  accentColor: string;
  accentColor2: string;
  glassEffectsEnabled: boolean;
  darkModeEnabled: boolean;
  darkModeDefault: boolean;

  // Performance
  lazyLoadImages: boolean;
  skeletonLoadingEnabled: boolean;
  prefetchLinks: boolean;
  imageBlurEnabled: boolean;
};

export const DEFAULT_STOREFRONT_SETTINGS: StorefrontSettings = {
  // Seasonal Effects
  seasonalEffectsEnabled: true,
  seasonalTheme: "auto",
  seasonalEffectsDuration: 15,
  seasonalEffectsInterval: 60,
  seasonalParticleCount: 25,

  // Product Page
  product360ViewEnabled: true,
  product360AutoRotate: false,
  product360RotateSpeed: 100,
  productBadgesEnabled: true,
  productStockIndicator: true,
  productStockThreshold: 20,
  productSizeRecommender: true,
  productRecentlyViewed: true,
  productRecentlyViewedCount: 6,
  productRecommendations: true,
  productRecommendationsCount: 8,
  productQuickView: true,
  productZoomEnabled: true,
  productCompareEnabled: true,
  productReviews: true,
  productCompleteLook: true,
  productDeliveryCity: true,
  productPictureFx: "none",

  // Search & Discovery
  voiceSearchEnabled: true,
  imageSearchEnabled: true,
  colourShopEnabled: true,
  aiRecommendationsEnabled: true,
  searchSuggestionsEnabled: true,
  searchHistoryEnabled: true,

  // Chat & Support
  liveChatEnabled: true,
  liveChatPosition: "bottom-left",
  liveChatWelcomeMessage: "مرحباً! كيف يمكنني مساعدتك؟",
  liveChatOfflineMessage: "نحن غير متصلين حالياً",
  chatbotEnabled: true,
  chatbotPosition: "bottom-left",
  chatbotDraggable: false,
  assistantPersona: "",
  whatsappEnabled: false,
  whatsappNumber: "",

  // Visual Effects
  confettiOnAddToCart: true,
  heartBurstOnWishlist: true,
  scrollAnimationsEnabled: true,
  magneticButtonsEnabled: true,
  cardTiltEffectEnabled: true,
  parallaxEffectsEnabled: true,

  // Cart & Checkout
  miniCartEnabled: true,
  miniBagDesign: "",
  miniBagOnIcon: false,
  cartAnimationsEnabled: true,
  cartShakeOnAdd: true,
  checkoutProgressEnabled: true,
  couponAnimationsEnabled: true,
  allowManualCheckoutWithPayments: false,

  // Navigation
  mobileBottomNavEnabled: true,
  scrollToTopEnabled: true,
  breadcrumbsEnabled: true,
  stickyHeaderEnabled: true,
  scrollProgressEnabled: true,
  accessibilityToolsEnabled: true,

  // Notifications
  toastNotificationsEnabled: true,
  toastPosition: "top-right",
  toastThemeId: "default",
  stockAlertEnabled: true,
  priceDropAlertEnabled: true,

  // Social Proof
  recentPurchasesPopup: false,
  viewersCountEnabled: false,
  soldCountEnabled: true,

  // CMS Overrides (core pages)
  cmsOverrideHome: true,
  cmsOverrideShop: true,
  cmsOverrideAbout: true,
  cmsOverrideContact: true,
  cmsOverrideSearch: true,
  cmsOverrideCart: true,

  // Theme & Colors
  themeColorsEnabled: true,
  colorFollow: "everything",
  colorScenes: Object.fromEntries(SCENE_COLOUR_KEYS.map((key) => [key, true])) as Record<SceneColourKey, boolean>,
  colorStrength: "normal",
  colorBlend: true,
  secretEnabled: true,
  secretCode: "",
  secretText: "",
  accentColor: "#8b5cf6",
  accentColor2: "#f59e0b",
  glassEffectsEnabled: true,
  darkModeEnabled: true,
  darkModeDefault: true,

  // Performance
  lazyLoadImages: true,
  skeletonLoadingEnabled: true,
  prefetchLinks: true,
  imageBlurEnabled: false,
};

const seasonalThemes = ["auto", "none", "winter", "ramadan", "eid", "black-friday", "summer"] as const;
const liveChatPositions = ["bottom-left", "bottom-right", "bottom-center"] as const;
const chatbotPositions = ["bottom-left", "bottom-right", "bottom-center"] as const;
const toastPositions = ["top-right", "top-left", "bottom-right", "bottom-left"] as const;
const colorFollows = ["everything", "product"] as const;
const enumKeys = new Set(["seasonalTheme", "liveChatPosition", "chatbotPosition", "toastPosition", "colorFollow", "colorStrength", "productPictureFx", "miniBagDesign"]);

const boolKeys = Object.entries(DEFAULT_STOREFRONT_SETTINGS)
  .filter(([, value]) => typeof value === "boolean")
  .map(([key]) => key);
const numberKeys = Object.entries(DEFAULT_STOREFRONT_SETTINGS)
  .filter(([, value]) => typeof value === "number")
  .map(([key]) => key);
const stringKeys = Object.entries(DEFAULT_STOREFRONT_SETTINGS)
  .filter(([key, value]) => typeof value === "string" && !enumKeys.has(key))
  .map(([key]) => key);

const parseMaybeJson = (value: unknown) => {
  if (typeof value !== "string") return value;
  try {
    return JSON.parse(value);
  } catch {
    return value;
  }
};

const toBool = (value: unknown, fallback: boolean) => {
  if (typeof value === "boolean") return value;
  if (typeof value === "number") return value === 0 ? false : value === 1 ? true : fallback;
  if (typeof value === "string") {
    const normalized = value.trim().toLowerCase();
    if (normalized === "true" || normalized === "1" || normalized === "yes") return true;
    if (normalized === "false" || normalized === "0" || normalized === "no") return false;
  }
  return fallback;
};

const toNumber = (value: unknown, fallback: number) => {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
};

const toEnum = <T extends string>(value: unknown, allowed: readonly T[], fallback: T) => {
  if (typeof value !== "string") return fallback;
  return (allowed as readonly string[]).includes(value) ? (value as T) : fallback;
};

export function normalizeStorefrontSettings(
  input: unknown,
  base: StorefrontSettings = DEFAULT_STOREFRONT_SETTINGS
): StorefrontSettings {
  const parsed = parseMaybeJson(input);
  const raw = parsed && typeof parsed === "object" ? (parsed as Record<string, unknown>) : {};
  const next: StorefrontSettings = { ...base };

  for (const key of boolKeys) {
    (next as any)[key] = toBool(raw[key], (base as any)[key]);
  }
  for (const key of numberKeys) {
    (next as any)[key] = toNumber(raw[key], (base as any)[key]);
  }
  for (const key of stringKeys) {
    const value = raw[key];
    (next as any)[key] = typeof value === "string" ? value : (base as any)[key];
  }

  next.seasonalTheme = toEnum(raw.seasonalTheme, seasonalThemes, base.seasonalTheme);
  next.liveChatPosition = toEnum(raw.liveChatPosition, liveChatPositions, base.liveChatPosition);
  next.chatbotPosition = toEnum(raw.chatbotPosition, chatbotPositions, base.chatbotPosition);
  next.toastPosition = toEnum(raw.toastPosition, toastPositions, base.toastPosition);
  next.colorFollow = toEnum(raw.colorFollow, colorFollows, base.colorFollow);
  // One of the personalities, or none.
  next.assistantPersona = typeof raw.assistantPersona === "string" && PERSONA_IDS.includes(raw.assistantPersona) ? raw.assistantPersona : "";
  // One of the small bag's designs, or none.
  next.miniBagDesign = miniBagById(raw.miniBagDesign)?.id ?? "";
  next.colorStrength = toEnum(raw.colorStrength, COLOUR_STRENGTHS, base.colorStrength);
  next.productPictureFx = raw.productPictureFx === "none" || raw.productPictureFx === "3d" ? raw.productPictureFx : pointerFxOf(raw.productPictureFx) ?? base.productPictureFx;
  const scenes = raw.colorScenes && typeof raw.colorScenes === "object" ? (raw.colorScenes as Record<string, unknown>) : {};
  next.colorScenes = Object.fromEntries(SCENE_COLOUR_KEYS.map((key) => [key, typeof scenes[key] === "boolean" ? (scenes[key] as boolean) : base.colorScenes[key]])) as Record<SceneColourKey, boolean>;

  return next;
}
