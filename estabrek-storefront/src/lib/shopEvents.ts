/**
 * What a part of a page asks of the shop around it, sent on window. Who can do it takes it (preventDefault on a
 * cancelable one), so the asker knows whether anything did, and falls back to the page for it otherwise.
 */

/** Sent when a piece is added to the bag ({ variantId, quantity }): the small bag (RoseMiniBag) opens on it. */
export const BAG_ADDED = "estabrek:bag-added";
/** Open the small bag as it is (the header's bag icon, when the owner chose so; a theme piece's own bag button). */
export const BAG_OPEN = "estabrek:bag-open";
/** Open the shop's search (its header's): a theme piece's own search button. */
export const SEARCH_OPEN = "estabrek:search-open";
