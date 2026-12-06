/**
 * The colours a style names after the store's theme (its own now, drawn by the shop), shared by the settings' colour
 * list (StudioTreePanels ColourPick) and the dots the bar on the element opens (ColourDots).
 */
import { tr } from "../lib/words";

/** The colours named after the store's theme (its own now), as a style keeps them; "" is none. */
export const COLOURS: Array<[string, () => string]> = [
  ["", () => tr("بلا لون", "None")],
  ["surface", () => tr("لون السطح", "Surface")],
  ["bg", () => tr("لون الصفحة", "Page colour")],
  ["accent-soft", () => tr("لون الثيم الفاتح", "Light theme colour")],
  ["accent", () => tr("لون الثيم", "Theme colour")],
  ["text", () => tr("لون الكلام", "Text colour")],
  ["white", () => tr("أبيض", "White")],
  ["black", () => tr("أسود", "Black")],
];
